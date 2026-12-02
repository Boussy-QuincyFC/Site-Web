/* =========================================================
   BQFC – Worker Cloudflare
   - /api/instagram-feed : flux Instagram (remplace la fonction Netlify)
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
    console.error('Unable to load Instagram posts:', error);
    return jsonResponse(502, {error: 'Impossible de récupérer les publications Instagram.'});
  }
}

export default {
  async fetch(request, env, ctx){
    const {pathname} = new URL(request.url);

    // Nouvelle adresse, et ancienne adresse Netlify gardée pour que script.js fonctionne sans modification
    if(pathname === '/api/instagram-feed' || pathname === '/.netlify/functions/instagram-feed'){
      return handleInstagramFeed(request, env, ctx);
    }

    // Tout le reste : les fichiers du site
    return env.ASSETS.fetch(request);
  },
};
