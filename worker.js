/* =========================================================
   BQFC – Worker Cloudflare
   - /api/instagram-feed : flux Instagram (remplace la fonction Netlify)
   - /api/contact        : formulaire de contact (remplace Netlify Forms)
   - tout le reste : fichiers statiques du site (index.html, images, data…)
   ========================================================= */

const INSTAGRAM_MEDIA_FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
const CACHE_SECONDS = 300; // l'API Instagram n'est interrogée qu'une fois toutes les 5 minutes au maximum

function jsonResponse(status, payload, cacheControl = 'no-store'){
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  });
}

function isHttpsUrl(value){
  if(typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

async function loadInstagramPosts(accessToken){
  const instagramUrl = new URL('https://graph.instagram.com/me/media');
  instagramUrl.searchParams.set('fields', INSTAGRAM_MEDIA_FIELDS);
  instagramUrl.searchParams.set('limit', '100');
  instagramUrl.searchParams.set('access_token', accessToken);

  const media = [];
  const visitedPages = new Set();
  let pageUrl = instagramUrl;
  while(pageUrl){
    const pageKey = pageUrl.toString();
    if(visitedPages.has(pageKey)){
      throw new Error('Instagram returned a repeated pagination URL.');
    }
    visitedPages.add(pageKey);

    const response = await fetch(pageUrl, {
      headers: {Accept: 'application/json'},
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json();
    if(!response.ok || result.error){
      throw new Error(result.error?.message || `Instagram returned status ${response.status}.`);
    }
    if(!Array.isArray(result.data)){
      throw new Error('Instagram returned an invalid media list.');
    }
    media.push(...result.data);

    const nextPage = result.paging?.next;
    if(!nextPage){
      pageUrl = null;
      continue;
    }
    const nextPageUrl = new URL(nextPage);
    if(nextPageUrl.protocol !== 'https:' ||
      nextPageUrl.hostname !== 'graph.instagram.com' ||
      !nextPageUrl.pathname.endsWith('/media')){
      throw new Error('Instagram returned an unexpected pagination URL.');
    }
    pageUrl = nextPageUrl;
  }

  return media
    .filter(post =>
      post && typeof post.permalink === 'string' && isHttpsUrl(post.permalink) &&
      typeof post.timestamp === 'string' &&
      isHttpsUrl(post.media_type === 'VIDEO' ? post.thumbnail_url : post.media_url)
    )
    .map(post => ({
      id: String(post.id),
      caption: typeof post.caption === 'string' ? post.caption : '',
      mediaType: typeof post.media_type === 'string' ? post.media_type : 'IMAGE',
      mediaUrl: post.media_type === 'VIDEO' ? post.thumbnail_url : post.media_url,
      permalink: post.permalink,
      timestamp: post.timestamp,
    }));
}

async function handleInstagramFeed(request, env, ctx){
  if(request.method !== 'GET'){
    return jsonResponse(405, {error: 'Méthode non autorisée.'});
  }
  if(!env.INSTAGRAM_ACCESS_TOKEN){
    console.error('Instagram feed is not configured: INSTAGRAM_ACCESS_TOKEN is missing.');
    return jsonResponse(503, {error: 'Le flux Instagram n’est pas configuré.'});
  }

  // Cache Cloudflare : une seule entrée, quelle que soit l'adresse utilisée pour appeler le flux
  const cache = caches.default;
  const cacheKey = new Request(new URL('/api/instagram-feed', request.url).toString());
  const cached = await cache.match(cacheKey);
  if(cached) return cached;

  try {
    const posts = await loadInstagramPosts(env.INSTAGRAM_ACCESS_TOKEN);
    const response = jsonResponse(200, {posts}, `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}`);
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch(error) {
    console.error(`Unable to load Instagram posts: ${error?.message || error}`);
    return jsonResponse(502, {error: 'Impossible de récupérer les publications Instagram.'});
  }
}

/* ---------- Formulaire de contact ---------- */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function callAppsScript(appsScriptUrl, payload){
  // Google Apps Script répond par une redirection vers googleusercontent.com : on la suit à la main
  const response = await fetch(appsScriptUrl, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
    redirect: 'manual',
  });
  if(response.status < 300 || response.status >= 400) return response;

  const location = response.headers.get('location');
  if(!location) throw new Error('Google Apps Script returned a redirect without a location.');
  const redirectUrl = new URL(location, appsScriptUrl);
  if(redirectUrl.protocol !== 'https:' || !redirectUrl.hostname.endsWith('.googleusercontent.com')){
    throw new Error('Google Apps Script returned an unexpected redirect destination.');
  }
  return fetch(redirectUrl);
}

async function handleContact(request, env){
  if(request.method !== 'POST'){
    return jsonResponse(405, {error: 'Méthode non autorisée.'});
  }
  const origin = request.headers.get('origin');
  if(!origin || origin !== new URL(request.url).origin){
    return jsonResponse(403, {error: 'Origine de la requête non autorisée.'});
  }

  let submission;
  try {
    submission = await request.json();
  } catch {
    return jsonResponse(400, {error: 'Requête invalide.'});
  }

  const fields = submission?.fields;
  const clean = key => (typeof fields?.[key] === 'string' ? fields[key].trim() : '');
  const email = clean('email');
  const prenom = clean('prenom');
  const nom = clean('nom');
  const sujet = clean('sujet');
  const message = clean('message');

  // Champ piège anti-robots : rempli = robot. On répond « OK » sans rien envoyer.
  if(submission?.botField){
    return jsonResponse(200, {sent: true, confirmationSent: false});
  }
  if(!email || email.length > 254 || !EMAIL_PATTERN.test(email) ||
    !prenom || prenom.length > 100 || !nom || nom.length > 100 ||
    !sujet || sujet.length > 150 || !message || message.length > 5000){
    return jsonResponse(400, {error: 'Les informations du formulaire de contact sont invalides.'});
  }

  if(!env.GOOGLE_APPS_SCRIPT_URL || !env.GOOGLE_APPS_SCRIPT_TOKEN){
    console.error('Contact form is not configured: GOOGLE_APPS_SCRIPT_URL or GOOGLE_APPS_SCRIPT_TOKEN is missing.');
    return jsonResponse(503, {error: 'Le formulaire de contact est temporairement indisponible.'});
  }

  try {
    const scriptUrl = new URL(env.GOOGLE_APPS_SCRIPT_URL);
    if(scriptUrl.protocol !== 'https:' || scriptUrl.hostname !== 'script.google.com' ||
      !scriptUrl.pathname.startsWith('/macros/s/') || !scriptUrl.pathname.endsWith('/exec')){
      throw new Error('GOOGLE_APPS_SCRIPT_URL must be a Google Apps Script web app /exec URL.');
    }

    const response = await callAppsScript(scriptUrl.toString(), {
      action: 'contact',
      token: env.GOOGLE_APPS_SCRIPT_TOKEN,
      fields: {email, prenom, nom, sujet, message},
    });
    if(!response.ok){
      throw new Error(`Google Apps Script returned status ${response.status}: ${(await response.text()).slice(0, 500)}`);
    }
    const result = await response.json();
    if(result.saved === true){
      return jsonResponse(200, {sent: true, confirmationSent: result.emailSent === true});
    }
    if(result.error === 'rate_limited'){
      return jsonResponse(429, {error: 'Un message vient déjà d’être envoyé depuis cette adresse. Patientez une minute.'});
    }
    throw new Error(`Google Apps Script did not deliver the message: ${result.error || 'unknown error'}`);
  } catch(error) {
    // On écrit le texte de l'erreur (et pas l'objet) pour qu'il soit lisible dans les journaux Cloudflare
    console.error(`Unable to deliver contact message: ${error?.message || error}`);
    // Secret DEBUG_CONTACT = 1 : affiche la cause dans le formulaire (à retirer une fois le problème réglé)
    return jsonResponse(502, {error: env.DEBUG_CONTACT
      ? `Détail technique : ${error?.message || error}`
      : 'Votre message n’a pas pu être transmis. Réessayez dans quelques instants.'});
  }
}

export default {
  async fetch(request, env, ctx){
    const {pathname} = new URL(request.url);

    // Nouvelle adresse, et ancienne adresse Netlify gardée pour que script.js fonctionne sans modification
    if(pathname === '/api/instagram-feed' || pathname === '/.netlify/functions/instagram-feed'){
      return handleInstagramFeed(request, env, ctx);
    }

    if(pathname === '/api/contact'){
      return handleContact(request, env);
    }

    // Tout le reste : les fichiers du site
    return env.ASSETS.fetch(request);
  },
};
