/* =========================================================
   BQFC – Pont d'aperçu du CMS
   Chargé par index.html AVANT script.js. Ne fait rien sur le site normal.
   Quand le site est affiché dans l'aperçu du CMS (?cms-preview), les
   fichiers /data/*.json et /data/pages/*.json sont remplacés par le contenu en cours de saisie.
   ========================================================= */
(function(){
  const inCmsPreview = window.top !== window &&
    new URLSearchParams(window.location.search).has('cms-preview');
  if(!inCmsPreview) return;

  const originalFetch = window.fetch.bind(window);

  function previewStore(){
    try {
      return window.top.__BQFC_CMS_PREVIEW__ || {};
    } catch {
      return {};
    }
  }

  window.fetch = function(input, init){
    const url = new URL(typeof input === 'string' ? input : input.url, window.location.href);
    const method = (init?.method || (typeof input === 'object' && input.method) || 'GET').toUpperCase();

    // Données en cours d'édition dans le CMS
    const match = url.origin === window.location.origin && url.pathname.match(/^\/data\/((?:[\w-]+\/)?[\w-]+)\.json$/);
    const store = previewStore();
    if(match && store[match[1]] !== undefined){
      return Promise.resolve(new Response(JSON.stringify(store[match[1]]), {
        status: 200,
        headers: {'Content-Type': 'application/json; charset=utf-8'},
      }));
    }

    // Sécurité : aucun formulaire n'est réellement envoyé depuis l'aperçu
    if(method !== 'GET'){
      return Promise.resolve(new Response(JSON.stringify({error: 'Envoi désactivé dans l’aperçu du CMS.'}), {
        status: 403,
        headers: {'Content-Type': 'application/json; charset=utf-8'},
      }));
    }
    return originalFetch(input, init);
  };

  // Petit bandeau pour rappeler qu'il s'agit d'un aperçu
  document.addEventListener('DOMContentLoaded', () => {
    const banner = document.createElement('div');
    banner.textContent = 'Aperçu – les modifications ne sont pas encore publiées';
    banner.setAttribute('style',
      'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:99999;' +
      'background:#111;color:#f1c40f;font:600 13px/1.2 system-ui,sans-serif;' +
      'padding:8px 14px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.35);pointer-events:none;');
    document.body.appendChild(banner);
  });
})();
