/* =========================================================
   BQFC – Modèles d'aperçu du CMS
   Chaque écran du CMS affiche, à droite, la vraie page du site
   avec les données en cours de saisie (via admin/preview-bridge.js).
   ========================================================= */
(function(){
  const h = window.h;
  const createClass = window.createClass;
  if(!window.CMS || typeof h !== 'function' || typeof createClass !== 'function'){
    throw new Error('Impossible d’initialiser les aperçus du CMS.');
  }

  // Écran du CMS (nom du fichier dans config.yml) → fichier de données et page à afficher
  const PREVIEWS = {
    // Accueil, Actualités
    'accueil':              {data: 'pages/accueil',              page: '/'},
    'actualites':           {data: 'pages/actualites',           page: '/actualites'},
    // Le Club
    'club-entete':          {data: 'pages/club',                 page: '/club/histoire'},
    'histoire':             {data: 'pages/histoire',             page: '/club/histoire'},
    'direction':            {data: 'organigramme',               page: '/club/direction'},
    'planning':             {data: 'pages/planning',             page: '/club/planning'},
    'agenda':               {data: 'pages/agenda',               page: '/club/agenda'},
    'adhesion':             {data: 'adhesion',                   page: '/club/adhesion'},
    'merci-preinscription': {data: 'pages/merci-preinscription', page: '/merci-preinscription.html'},
    'terrains':             {data: 'pages/terrains',             page: '/club/terrains'},
    'buvette':              {data: 'buvette',                    page: '/club/buvette'},
    'partenaires':          {data: 'pages/partenaires',          page: '/club/partenaires'},
    'documents':            {data: 'documents',                  page: '/club/documents'},
    // Les Équipes, Résultats, Boutique
    'convocations':         {data: 'convocations',               page: '/equipes/convocations'},
    'equipes':              {data: 'equipes',                    page: '/equipes/u6u7'},
    'resultats':            {data: 'resultats',                  page: '/resultats/championnat/seniors1'},
    'boutique':             {data: 'pages/boutique',             page: '/boutique'},
    // Contact
    'contacts':             {data: 'contacts',                   page: '/contact'},
    'merci-contact':        {data: 'pages/merci-contact',        page: '/merci-contact.html'},
    // En-tête et pied de page
    'site':                 {data: 'pages/site',                 page: '/'},
  };

  const RELOAD_DELAY = 600; // ms d'attente après la dernière frappe avant de rafraîchir l'aperçu
  window.__BQFC_CMS_PREVIEW__ = window.__BQFC_CMS_PREVIEW__ || {};

  // Les images ou fichiers ajoutés mais pas encore publiés sont remplacés par leur version locale
  function resolveAssets(value, getAsset){
    if(Array.isArray(value)) return value.map(item => resolveAssets(item, getAsset));
    if(value && typeof value === 'object'){
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveAssets(item, getAsset)]));
    }
    if(typeof value === 'string' && /^\/(images|documents)\//.test(value)){
      try {
        const asset = getAsset(value);
        const url = asset && asset.toString();
        if(url) return url;
      } catch { /* on garde le chemin d'origine */ }
    }
    return value;
  }

  function makePreview(config){
    return createClass({
      componentDidMount(){
        this.publish(true);
      },
      componentDidUpdate(){
        this.publish(false);
      },
      componentWillUnmount(){
        clearTimeout(this.timer);
      },
      publish(firstRender){
        const raw = this.props.entry.getIn(['data']);
        const data = raw && raw.toJS ? raw.toJS() : {};
        window.__BQFC_CMS_PREVIEW__[config.data] = resolveAssets(data, this.props.getAsset);
        if(firstRender) return;
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.reload(), RELOAD_DELAY);
      },
      reload(){
        const frame = this.frame;
        if(!frame || !frame.contentWindow) return;
        let path = config.page;
        let scrollY = 0;
        try {
          // On reste sur la page où se trouve l'utilisateur dans l'aperçu (ex. une autre équipe)
          path = frame.contentWindow.location.pathname || config.page;
          scrollY = frame.contentWindow.scrollY || 0;
        } catch { /* aperçu pas encore chargé */ }
        frame.onload = () => {
          setTimeout(() => {
            try { frame.contentWindow.scrollTo(0, scrollY); } catch { /* rien */ }
          }, 400);
        };
        frame.src = `${path}?cms-preview=${Date.now()}`;
      },
      render(){
        return h('iframe', {
          ref: element => { this.frame = element; },
          src: `${config.page}?cms-preview=1`,
          title: 'Aperçu de la page',
          style: {width: '100%', height: '100vh', border: '0', display: 'block'},
        });
      },
    });
  }

  Object.entries(PREVIEWS).forEach(([name, config]) => {
    window.CMS.registerPreviewTemplate(name, makePreview(config));
  });
})();
