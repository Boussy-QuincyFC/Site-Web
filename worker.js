/* =========================================================
   BQFC – Worker Cloudflare
   - /api/instagram-feed : flux Instagram (remplace la fonction Netlify)
   - /api/contact        : formulaire de contact (remplace Netlify Forms)
   - /api/preinscription : formulaire de préinscription (remplace Netlify Forms)
   - /api/fff/…          : relais vers les données de la FFF (classements, calendriers, résultats)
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

/* ---------- Formulaire de préinscription (nouveaux licenciés) ---------- */
const REGISTRATION_FIELDS = ['genre', 'nom', 'prenom', 'naissance', 'paysNaissance', 'paysNationalite', 'clubEtranger', 'habiteEtranger', 'email'];

async function handlePreinscription(request, env){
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

  // Champ piège anti-robots : rempli = robot. On répond « OK » sans rien enregistrer.
  if(submission?.botField){
    return jsonResponse(200, {sheetSaved: true, confirmationSent: false});
  }
  const fields = submission?.fields;
  const clean = key => (typeof fields?.[key] === 'string' ? fields[key].trim() : '');
  const email = clean('email');
  if(!email || email.length > 254 || !EMAIL_PATTERN.test(email) || !clean('prenom') || !clean('nom') ||
    REGISTRATION_FIELDS.some(key => typeof fields?.[key] !== 'string' || fields[key].length > 200)){
    return jsonResponse(400, {error: 'Les informations de préinscription sont invalides.'});
  }

  if(!env.GOOGLE_APPS_SCRIPT_URL || !env.GOOGLE_APPS_SCRIPT_TOKEN){
    console.error('Pre-registration is not configured: GOOGLE_APPS_SCRIPT_URL or GOOGLE_APPS_SCRIPT_TOKEN is missing.');
    return jsonResponse(503, {error: 'La préinscription est temporairement indisponible.'});
  }

  try {
    const scriptUrl = new URL(env.GOOGLE_APPS_SCRIPT_URL);
    if(scriptUrl.protocol !== 'https:' || scriptUrl.hostname !== 'script.google.com' ||
      !scriptUrl.pathname.startsWith('/macros/s/') || !scriptUrl.pathname.endsWith('/exec')){
      throw new Error('GOOGLE_APPS_SCRIPT_URL must be a Google Apps Script web app /exec URL.');
    }
    // Sans « action », le script Google traite une préinscription (tableau + e-mails)
    const response = await callAppsScript(scriptUrl.toString(), {
      token: env.GOOGLE_APPS_SCRIPT_TOKEN,
      fields: Object.fromEntries(REGISTRATION_FIELDS.map(key => [key, clean(key)])),
    });
    if(!response.ok){
      throw new Error(`Google Apps Script returned status ${response.status}: ${(await response.text()).slice(0, 500)}`);
    }
    const result = await response.json();
    if(result.saved !== true){
      throw new Error(`Google Apps Script did not save the pre-registration: ${result.error || 'unknown error'}`);
    }
    return jsonResponse(200, {sheetSaved: true, confirmationSent: result.emailSent === true});
  } catch(error) {
    console.error(`Unable to process pre-registration: ${error?.message || error}`);
    return jsonResponse(502, {error: env.DEBUG_CONTACT
      ? `Détail technique : ${error?.message || error}`
      : 'Votre préinscription n’a pas pu être transmise. Réessayez dans quelques instants.'});
  }
}

/* ---------- Données de la FFF (API « DOFA », non officielle) ---------- */
const FFF_API = 'https://api-dofa.fff.fr/api/';
const FFF_CACHE_SECONDS = 3600; // la FFF n'est interrogée qu'une fois par heure et par adresse
// Seules ces adresses de l'API peuvent être relayées
const FFF_ALLOWED_PATHS = [
  /^clubs\/\d+(\.json)?$/,
  /^clubs\/\d+\/(equipes|calendrier|resultat|matchs)(\.json)?$/,
  /^clubs\/\d+\/equipes\/[\w-]+\/(calendrier|resultat|matchs|engagements)(\.json)?$/,
  /^compets\/\d+(\.json)?$/,
  /^compets\/\d+\/phases\/\d+\/poules\/\d+\/(classement_journees|resultat|calendrier|matchs)(\.json)?$/,
];
const FFF_ALLOWED_QUERY = ['filter', 'page', 'limit', 'itemsPerPage'];

async function handleFff(request, ctx, pathname){
  if(request.method !== 'GET'){
    return jsonResponse(405, {error: 'Méthode non autorisée.'});
  }
  const path = pathname.replace(/^\/api\/fff\//, '');
  if(!FFF_ALLOWED_PATHS.some(pattern => pattern.test(path))){
    return jsonResponse(404, {error: 'Adresse FFF non autorisée.'});
  }

  const upstream = new URL(path, FFF_API);
  const incoming = new URL(request.url).searchParams;
  FFF_ALLOWED_QUERY.forEach(key => {
    if(incoming.has(key)) upstream.searchParams.set(key, incoming.get(key));
  });

  const cache = caches.default;
  const cacheKey = new Request(upstream.toString());
  const cached = await cache.match(cacheKey);
  if(cached) return cached;

  try {
    // L'API refuse les requêtes qui ne ressemblent pas à celles du site fff.fr
    const response = await fetch(upstream, {
      headers: {
        Accept: 'application/json, application/ld+json',
        Origin: 'https://www.fff.fr',
        Referer: 'https://www.fff.fr/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(10000),
    });
    const body = await response.text();
    if(!response.ok){
      console.error(`FFF API ${response.status} for ${upstream.pathname}: ${body.slice(0, 200)}`);
      return jsonResponse(502, {error: `La FFF a répondu avec le statut ${response.status}.`});
    }
    try {
      JSON.parse(body);
    } catch {
      console.error(`FFF API returned non-JSON content for ${upstream.pathname}: ${body.slice(0, 200)}`);
      return jsonResponse(502, {error: 'La FFF n’a pas renvoyé de données exploitables.'});
    }
    const result = new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=300, s-maxage=${FFF_CACHE_SECONDS}`,
      },
    });
    ctx.waitUntil(cache.put(cacheKey, result.clone()));
    return result;
  } catch(error) {
    console.error(`Unable to reach the FFF API: ${error?.message || error}`);
    return jsonResponse(502, {error: 'Les données de la FFF sont momentanément indisponibles.'});
  }
}

export default {
  async fetch(request, env, ctx){
    const {pathname} = new URL(request.url);

    // Nouvelle adresse, et ancienne adresse Netlify gardée pour que script.js fonctionne sans modification
    if(pathname === '/api/instagram-feed' || pathname === '/.netlify/functions/instagram-feed'){
      return handleInstagramFeed(request, env, ctx);
    }

    if(pathname.startsWith('/api/fff/')){
      return handleFff(request, ctx, pathname);
    }

    if(pathname === '/api/contact'){
      return handleContact(request, env);
    }

    if(pathname === '/api/preinscription'){
      return handlePreinscription(request, env);
    }

    // Tout le reste : les fichiers du site
    return env.ASSETS.fetch(request);
  },
};