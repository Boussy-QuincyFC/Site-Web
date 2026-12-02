/* =========================================================
   BQFC – Contenu modifiable depuis le CMS
   Remplit les textes, images et liens marqués dans le HTML
   à partir des fichiers /data/*.json.

   Attributs utilisés dans le HTML (le design reste dans le code) :
     data-c="fichier:chemin"        texte de l'élément
     data-c-format="inline|rich|accent"
                                     inline : **gras**, *italique*, [lien](url), retours à la ligne
                                     rich   : comme inline + paragraphes et listes « - »
                                     accent : *mot* mis en couleur (balise data-c-accent-tag, em par défaut)
     data-c-src / data-c-alt / data-c-href / data-c-title="fichier:chemin"
     data-c-list="fichier:chemin"   liste répétée à partir du <template> enfant
       dans le modèle : data-ci, data-ci-format, data-ci-src, data-ci-alt,
                        data-ci-href, data-ci-title, data-ci-toggle="champ:classe"
     data-c-hide-empty               masque l'élément si la valeur est vide

   Un champ laissé vide dans le CMS garde le texte d'origine écrit dans le HTML.
   ========================================================= */
(function(){
  const IFRAME_HOSTS = [
    'www.google.com', 'google.com', 'calendar.google.com', 'maps.google.com',
    'www.helloasso.com', 'helloasso.com',
  ];
  const files = new Map();

  function load(file){
    if(!files.has(file)){
      files.set(file, fetch(`/data/${file}.json`, {cache: 'no-cache'})
        .then(response => (response.ok ? response.json() : null))
        .catch(() => null));
    }
    return files.get(file);
  }

  function splitRef(ref){
    const index = ref.indexOf(':');
    return index < 0 ? null : {file: ref.slice(0, index), path: ref.slice(index + 1)};
  }

  function pick(data, path){
    return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), data);
  }

  /* ---------- Mise en forme sécurisée ---------- */
  function escapeHtml(value){
    return String(value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeUrl(url, {iframe = false} = {}){
    const value = String(url || '').trim();
    if(!value) return '';
    if(!iframe && (/^\/(?!\/)/.test(value) || value.startsWith('#'))) return value;
    if(!iframe && /^(mailto:|tel:)/i.test(value)) return value;
    if(!iframe && !/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith('//')) return value; // chemin relatif (images/x.jpg)
    try {
      const parsed = new URL(value);
      if(parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && !iframe)) return '';
      if(iframe && !IFRAME_HOSTS.includes(parsed.hostname)) return '';
      return parsed.href;
    } catch {
      return '';
    }
  }

  function inlineMarkdown(text){
    let html = escapeHtml(text);
    html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
      const href = safeUrl(url.replace(/&amp;/g, '&'));
      if(!href) return label;
      const external = /^https?:/i.test(href);
      return `<a href="${escapeHtml(href)}"${external ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
    });
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');
    return html.replace(/\r?\n/g, '<br>');
  }

  function richMarkdown(text){
    return String(text).trim().split(/\r?\n\s*\r?\n/).map(block => {
      const lines = block.split(/\r?\n/);
      if(lines.every(line => /^\s*-\s+/.test(line))){
        return `<ul>${lines.map(line => `<li>${inlineMarkdown(line.replace(/^\s*-\s+/, ''))}</li>`).join('')}</ul>`;
      }
      return `<p>${inlineMarkdown(block)}</p>`;
    }).join('');
  }

  function accent(text, tag){
    const safeTag = ['em', 'span', 'strong'].includes(tag) ? tag : 'em';
    return escapeHtml(text).replace(/\*(.+?)\*/g, `<${safeTag}>$1</${safeTag}>`);
  }

  /* ---------- Application des valeurs ---------- */
  function setText(element, value, format, accentTag){
    if(value === undefined || value === null) return;
    const text = String(value);
    if(format === 'rich') element.innerHTML = richMarkdown(text);
    else if(format === 'inline') element.innerHTML = inlineMarkdown(text);
    else if(format === 'accent') element.innerHTML = accent(text, accentTag);
    else element.textContent = text;
  }

  function setAttr(element, attribute, value){
    if(value === undefined || value === null) return;
    if(attribute === 'src' || attribute === 'href'){
      const url = safeUrl(value, {iframe: element.tagName === 'IFRAME'});
      if(!url){
        if(element.hasAttribute('data-c-hide-empty')) element.hidden = true;
        return;
      }
      element.hidden = false;
      if(element.getAttribute(attribute) !== url) element.setAttribute(attribute, url);
      return;
    }
    element.setAttribute(attribute, String(value));
  }

  function hideIfEmpty(element, value){
    if(element.hasAttribute('data-c-hide-empty')){
      element.hidden = value === undefined || value === null || String(value).trim() === '';
    }
  }

  function fillItem(root, item){
    const nodes = [root, ...root.querySelectorAll('*')];
    nodes.forEach(node => {
      const field = node.getAttribute('data-ci');
      if(field){
        const value = pick(item, field);
        setText(node, value ?? '', node.getAttribute('data-ci-format'), node.getAttribute('data-c-accent-tag'));
        hideIfEmpty(node, value);
      }
      [['data-ci-src', 'src'], ['data-ci-alt', 'alt'], ['data-ci-href', 'href'], ['data-ci-title', 'title']]
        .forEach(([attr, target]) => {
          const key = node.getAttribute(attr);
          if(key){
            const value = pick(item, key);
            setAttr(node, target, value ?? '');
            if(target !== 'alt' && target !== 'title') hideIfEmpty(node, value);
          }
        });
      const toggle = node.getAttribute('data-ci-toggle');
      if(toggle){
        const [key, className] = toggle.split(':');
        node.classList.toggle(className, Boolean(pick(item, key)));
      }
    });
  }

  const isEmpty = value => value === undefined || value === null || (typeof value === 'string' && !value.trim());

  async function bind(element, attribute, apply, {keepDefaultWhenEmpty = true} = {}){
    const ref = splitRef(element.getAttribute(attribute));
    if(!ref) return;
    const data = await load(ref.file);
    if(!data) return; // en cas de problème, le texte d'origine du HTML reste affiché
    const value = pick(data, ref.path);
    if(keepDefaultWhenEmpty && isEmpty(value)) return; // champ vide = texte d'origine conservé
    apply(value);
  }

  function run(root = document){
    root.querySelectorAll('[data-c]').forEach(element => bind(element, 'data-c', value => {
      setText(element, value, element.getAttribute('data-c-format'), element.getAttribute('data-c-accent-tag'));
    }));
    [['data-c-src', 'src'], ['data-c-alt', 'alt'], ['data-c-href', 'href'], ['data-c-title', 'title']]
      .forEach(([attribute, target]) => {
        root.querySelectorAll(`[${attribute}]`).forEach(element => bind(element, attribute, value => {
          setAttr(element, target, value);
        }));
      });
    root.querySelectorAll('[data-c-list]').forEach(container => bind(container, 'data-c-list', items => {
      const template = container.querySelector(':scope > template');
      if(!template || !Array.isArray(items) || items.length === 0) return;
      [...container.children].forEach(child => { if(child !== template) child.remove(); });
      items.forEach(item => {
        const fragment = template.content.cloneNode(true);
        [...fragment.children].forEach(child => fillItem(child, item || {}));
        container.appendChild(fragment);
      });
    }));
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => run());
  else run();
})();
