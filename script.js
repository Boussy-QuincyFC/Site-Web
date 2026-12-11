/* =========================================================
   FC BOUSSY-QUINCY - script.js
   Gère : navigation principale, sous-onglets, et génération
   dynamique des pages "Les équipes" et "Résultats" à partir
   d'une seule liste de catégories (facile à modifier).
   ========================================================= */

/* Catégories utilisées pour la navigation; leurs informations sont gérées dans le CMS Équipes. */
const CATEGORIES = [
  {id: "u6u7", label: "U6 - U7", full: "U6 - U7"},
  {id: "u8", label: "U8", full: "U8"},
  {id: "u9", label: "U9", full: "U9"},
  {id: "u10", label: "U10", full: "U10"},
  {id: "u11", label: "U11", full: "U11"},
  {id: "u12", label: "U12", full: "U12"},
  {id: "u13F", label: "U13 F", full: "U13 F"},
  {id: "u13", label: "U13", full: "U13"},
  {id: "u14", label: "U14", full: "U14"},
  {id: "u15F", label: "U15 F", full: "U15 F"},
  {id: "u16", label: "U16", full: "U16"},
  {id: "u18", label: "U18", full: "U18"},
  {id: "seniorsF", label: "Séniors F", full: "Séniors F"},
  {id: "seniors", label: "Séniors", full: "Séniors"},
  {id: "veterans35", label: "Vétérans +35", full: "Vétérans +35"},
  {id: "veterans55", label: "Vétérans +55", full: "Vétérans +55"},
];

const CONVOCATION_CATEGORIES = [
  { id: "u6u7", label: "U6/U7", teams: 4 },
  { id: "u8u9", label: "U8/U9", teams: 4 },
  { id: "u10", label: "U10", teams: 2 },
  { id: "u11", label: "U11", teams: 2 },
  { id: "u11F", label: "U11 F", teams: 1 },
  { id: "u12", label: "U12", teams: 2 },
  { id: "u13", label: "U13", teams: 2 },
  { id: "u13F", label: "U13 F", teams: 1 },
];

/* Équipes affichées dans l'onglet Résultats (données importées de la FFF :
   data/fff/resultats.json, mis à jour automatiquement par la tâche planifiée).
   -> "division" sert seulement à la fiche de l'équipe dans « Les Équipes ». */
const RESULTAT_TEAMS = [
  { id: "u14", label: "U14", division: "D3 Poule C" },
  { id: "u15F", label: "U15 F", division: "D1 Poule B" },
  { id: "u16", label: "U16", division: "D4 Poule B" },
  { id: "u18", label: "U18", division: "D2 Poule A" },
  { id: "seniorsF", label: "Séniors F", division: "D1" },
  { id: "seniors1", label: "Séniors 1", division: "D2 Poule B" },
  { id: "seniors2", label: "Séniors 2", division: "D5 Poule A" },
  { id: "veterans35", label: "Vétérans +35", division: "Vétérans D3 Poule C" },
  { id: "veterans55", label: "Vétérans +55", division: "Critérium 55 ans Poule A" },
];

/* Onglets proposés pour chaque équipe */
const RESULTAT_VIEWS = [
  { id: "calendrier", label: "Résultats & calendrier" },
  { id: "classement", label: "Classement" },
  { id: "saison", label: "Saison" },
];

function findResultatTeam(teamId){
  const wanted = String(teamId || '').toLowerCase();
  return RESULTAT_TEAMS.find(team => team.id.toLowerCase() === wanted) || null;
}

/* ---------- 2. Navigation principale (onglets + sous-onglets) ---------- */
function routeFromPage(pageId, subId){
  if(pageId === 'club'){
    const subPage = subId ? subId.replace(/^club-/, '') : 'histoire';
    if(subPage === 'organigramme') return 'club/direction';
    return `club/${subPage}`;
  }
  if(pageId === 'equipes'){
    const category = subId ? subId.replace(/^eq-/, '') : 'convocations';
    return `equipes/${category}`;
  }
  if(pageId === 'resultats'){
    return `resultats/${RESULTAT_TEAMS[0].id}`;
  }
  return pageId;
}

function navigateToRoute(route){
  const pathname = `/${route.split('/').map(encodeURIComponent).join('/')}`;
  if(window.location.pathname === pathname){
    renderCurrentRoute();
  } else {
    window.history.pushState(null, '', `${pathname}${window.location.search}`);
    renderCurrentRoute();
  }
}

function getCurrentRoute(){
  try{
    return window.location.pathname
      .replace(/^\/+|\/+$/g, '')
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent);
  } catch(error){
    console.error('Unable to decode the current page URL:', error);
    return [];
  }
}

function renderCurrentRoute(){
  const [pageId, sectionId, detailId] = getCurrentRoute();

  if(pageId === 'actualites' || pageId === 'boutique' || pageId === 'contact'){
    showPage(pageId);
    return;
  }

  if(pageId === 'club'){
    const section = sectionId === 'organigramme' ? 'direction' : (sectionId || 'histoire');
    if(sectionId === 'organigramme'){
      window.history.replaceState(null, '', `/club/direction${window.location.search}${window.location.hash}`);
    }
    const subId = section === 'direction' ? 'club-organigramme' : `club-${section}`;
    const panel = document.getElementById(subId);
    if(!panel){
      showPage('accueil');
      return;
    }
    showPage('club', subId);
    if(section === 'adhesion'){
      showAdhesionPanel(detailId === 'ancien' ? 'ancien' : 'nouveau');
    }
    return;
  }

  if(pageId === 'equipes'){
    const isConvocations = !sectionId || sectionId === 'convocations';
    const subId = isConvocations ? 'eq-convocations' : `eq-${sectionId}`;
    if(!document.getElementById(subId)){
      showPage('accueil');
      return;
    }
    showPage('equipes', subId);
    if(isConvocations && detailId){
      showConvocationCategory(detailId);
    }
    return;
  }

  if(pageId === 'resultats'){
    // Anciennes adresses (/resultats/championnat/u14, /resultats/coupe/u14) redirigées
    let teamId = sectionId;
    let viewId = detailId;
    if(sectionId === 'championnat' || sectionId === 'coupe'){
      teamId = detailId;
      viewId = sectionId === 'coupe' ? 'saison' : 'calendrier';
    }
    const team = findResultatTeam(teamId) || RESULTAT_TEAMS[0];
    const view = RESULTAT_VIEWS.find(item => item.id === viewId) || RESULTAT_VIEWS[0];
    const canonical = `/resultats/${team.id}/${view.id}`;
    if(window.location.pathname !== canonical){
      window.history.replaceState(null, '', `${canonical}${window.location.search}${window.location.hash}`);
    }
    showPage('resultats');
    showResultatTeam(team.id, view.id);
    return;
  }

  showPage('accueil');
}

function showPage(pageId, subId){
  const previousPage = document.querySelector('.page.active');
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = document.getElementById(pageId);
  if(page) page.classList.add('active');
 
  document.querySelectorAll('.main-nav [data-page]').forEach(link=>{
    link.closest('li').classList.toggle('active', link.dataset.page === pageId);
  });
 
  if(subId){ showSubPanel(pageId, subId); }
 
  // ferme le menu mobile après un clic
  document.getElementById('mainNav').classList.remove('open');
  document.querySelectorAll('.main-nav li.open').forEach(li=>li.classList.remove('open'));
 
  if(previousPage !== page){
    window.scrollTo({top:0, behavior:'smooth'});
  }
}
 
function showSubPanel(pageId, subId){
  const page = document.getElementById(pageId);
  if(!page) return;
  page.querySelectorAll('.subpanel').forEach(p=>p.classList.remove('active'));
  const panel = page.querySelector('#'+subId);
  if(panel) panel.classList.add('active');
  page.querySelectorAll('.subtabs[data-page] button').forEach(b=>{
    b.classList.toggle('active', b.dataset.target === subId);
  });
  if(pageId === 'club' && subId === 'club-adhesion') showAdhesionPanel('nouveau');
}
 
/* ---------- 3. Génération dynamique : Les Équipes ---------- */
function openPhotoLightbox(src, alt){
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-lightbox';
  dialog.setAttribute('aria-label', `Photo agrandie : ${alt}`);

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'photo-lightbox-close';
  closeButton.setAttribute('aria-label', 'Fermer la photo agrandie');
  closeButton.textContent = '×';

  const image = document.createElement('img');
  image.src = src;
  image.alt = alt;
  dialog.append(closeButton, image);
  dialog.addEventListener('click', event=>{
    if(event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', ()=>dialog.remove(), {once: true});
  closeButton.addEventListener('click', ()=>dialog.close());
  document.body.appendChild(dialog);
  dialog.showModal();
}

function createTeamPhoto(src, category, teamNumber){
  const photo = document.createElement('div');
  photo.className = 'team-photo-slot';
  if(!src){
    setTeamPhotoPlaceholder(photo, category, teamNumber);
    return photo;
  }

  const zoomButton = document.createElement('button');
  zoomButton.type = 'button';
  zoomButton.className = 'team-photo-zoom';
  zoomButton.setAttribute('aria-label', `Agrandir la photo de l'équipe ${category} ${teamNumber}`);
  const image = document.createElement('img');
  image.src = src;
  image.alt = `Photo de l'équipe ${category} ${teamNumber}`;
  image.loading = 'lazy';
  image.addEventListener('error', ()=>{
    setTeamPhotoPlaceholder(photo, category, teamNumber);
  }, {once: true});
  zoomButton.appendChild(image);
  zoomButton.addEventListener('click', ()=>{
    openPhotoLightbox(image.currentSrc || image.src, image.alt);
  });
  photo.appendChild(zoomButton);
  return photo;
}

function setTeamPhotoPlaceholder(photo, category, teamNumber){
  photo.classList.add('team-photo-slot-empty');
  photo.setAttribute('role', 'img');
  photo.setAttribute('aria-label', `Photo de l'équipe ${category} ${teamNumber} indisponible`);
  photo.innerHTML = '<svg viewBox="0 0 24 16" aria-hidden="true"><rect x="1" y="1" width="22" height="14" rx="1.5"></rect><circle cx="7" cy="5.5" r="1.4"></circle><path d="m22 12-5-5-10 8"></path></svg>';
}

function createCoachCard(coach, teamNumber, withCaption){
  const card = document.createElement('article');
  card.className = 'team-coach-card';
  const coachName = coach?.name || `Coach de l'équipe ${teamNumber}`;
  if(coach?.photo){
    const zoomButton = document.createElement('button');
    zoomButton.type = 'button';
    zoomButton.className = 'team-coach-photo-zoom';
    zoomButton.setAttribute('aria-label', `Agrandir la photo de ${coachName}`);
    const photo = document.createElement('img');
    photo.className = 'team-coach-portrait';
    photo.src = coach.photo;
    photo.alt = `Photo de ${coachName}`;
    photo.loading = 'lazy';
    photo.addEventListener('error', ()=>{
      const placeholder = createEmptyCoachPortrait(coachName);
      zoomButton.replaceWith(placeholder);
    }, {once: true});
    zoomButton.appendChild(photo);
    zoomButton.addEventListener('click', ()=>{
      openPhotoLightbox(photo.currentSrc || photo.src, photo.alt);
    });
    card.appendChild(zoomButton);
  } else {
    card.appendChild(createEmptyCoachPortrait(coachName));
  }
  // Texte écrit dans le CMS sous la photo (« Coach U14 »…) : rien n'est affiché s'il est vide
  const roleText = coach?.caption || '';
  if(withCaption){
    const caption = document.createElement('div');
    caption.className = 'team-coach-caption';
    if(coach?.name){
      const firstName = document.createElement('p');
      firstName.className = 'team-coach-first-name';
      firstName.textContent = coach.name;
      caption.appendChild(firstName);
    }
    if(roleText){
      const role = document.createElement('p');
      role.className = 'team-coach-name team-coach-role';
      role.textContent = roleText;
      caption.appendChild(role);
    }
    if(caption.childElementCount) card.appendChild(caption);
  } else if(coach?.name){
    const name = document.createElement('p');
    name.className = 'team-coach-name';
    name.textContent = coach.name;
    card.appendChild(name);
    if(roleText){
      const role = document.createElement('p');
      role.className = 'team-coach-name team-coach-role';
      role.textContent = roleText;
      card.appendChild(role);
    }
    if(coach.phone){
      const phone = document.createElement('a');
      phone.className = 'team-coach-phone';
      phone.href = `tel:${coach.phone.replace(/[^\d+]/g, '')}`;
      phone.textContent = coach.phone;
      card.appendChild(phone);
    } else {
      const missingPhone = document.createElement('span');
      missingPhone.className = 'team-coach-phone team-coach-phone-missing';
      missingPhone.textContent = 'Numéro à renseigner';
      card.appendChild(missingPhone);
    }
  }
  return card;
}

function createEmptyCoachPortrait(label){
  return createEmptyPersonPortrait(label, 'team-coach-portrait', 'team-coach-portrait-empty');
}

function createEmptyPersonPortrait(label, className, emptyClassName){
  const placeholder = document.createElement('div');
  placeholder.className = `${className} ${emptyClassName}`;
  placeholder.setAttribute('role', 'img');
  placeholder.setAttribute('aria-label', `Aucune photo pour ${label}`);
  placeholder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path></svg>';
  return placeholder;
}

function appendTeamMeta(container, team, division){
  const meta = document.createElement('div');
  meta.className = 'team-meta';
  const entries = [
    ['Génération', team?.years || 'À renseigner'],
    ['Entraînements', team?.schedule || 'À renseigner'],
    ['Nombre d’équipes', Number.isInteger(team?.teamCount) ? String(team.teamCount) : 'À renseigner'],
  ];
  if(division) entries.push(['Championnat', division]);
  entries.forEach(([label, value])=>{
    const item = document.createElement('div');
    const key = document.createElement('div');
    key.className = 'k';
    key.textContent = label;
    const content = document.createElement('div');
    content.className = 'v';
    content.textContent = value;
    item.append(key, content);
    meta.appendChild(item);
  });
  container.appendChild(meta);
}

function buildEquipes(teamCategories){
  const subtabs = document.getElementById('equipes-subtabs');
  const panels  = document.getElementById('equipes-panels');
  const teamsByCategory = new Map(teamCategories.map(team => [team.id, team]));
 
  CATEGORIES.forEach(cat=>{
    const btn = document.createElement('button');
    btn.textContent = cat.label;
    btn.dataset.target = 'eq-'+cat.id;
    btn.addEventListener('click', ()=>navigateToRoute(`equipes/${cat.id}`));
    subtabs.appendChild(btn);

    const panel = document.createElement('div');
    panel.className = 'subpanel';
    panel.id = 'eq-'+cat.id;
    const resultTeamId = cat.id === 'seniors' ? 'seniors1' : cat.id;
    const hasResults = RESULTAT_TEAMS.some(team => team.id === resultTeamId);
    const championshipTeams = cat.id === 'seniors'
      ? RESULTAT_TEAMS.filter(team => team.id === 'seniors1' || team.id === 'seniors2')
      : RESULTAT_TEAMS.filter(team => team.id === cat.id);
    const team = teamsByCategory.get(cat.id);
    const teamPhotos = team?.teamPhotos.length ? team.teamPhotos : (team?.teamPhoto ? [team.teamPhoto] : []);
    // Un coach sans nom est gardé s'il a un texte sous sa photo (ex. « Coach U11 » en attendant le nom)
    const coaches = team ? team.coaches.filter(coach => coach.name.trim() || coach.caption) : [];
    const teamCard = document.createElement('div');
    teamCard.className = `team-card${['u6u7', 'u8', 'u9'].includes(cat.id) ? ' team-card-foundation' : ''}`;

    if(['u6u7', 'u8', 'u9'].includes(cat.id)){
      const photoCount = Math.max(team?.teamCount || 0, teamPhotos.length);
      const teamPhotosSection = document.createElement('section');
      teamPhotosSection.className = 'team-gallery-section';
      const teamPhotosGallery = document.createElement('div');
      teamPhotosGallery.className = 'team-gallery team-gallery-teams';
      for(let index = 0; index < photoCount; index++){
        const photoCaption = team?.teamPhotoCaptions?.[index] || '';
        if(photoCaption){
          const figure = document.createElement('figure');
          figure.className = 'team-photo-figure';
          figure.appendChild(createTeamPhoto(teamPhotos[index], cat.full, index + 1));
          const label = document.createElement('figcaption');
          label.className = 'team-photo-card-label';
          label.textContent = photoCaption;
          figure.appendChild(label);
          teamPhotosGallery.appendChild(figure);
        } else {
          teamPhotosGallery.appendChild(createTeamPhoto(teamPhotos[index], cat.full, index + 1));
        }
      }
      teamPhotosSection.appendChild(teamPhotosGallery);

      const coachesSection = document.createElement('section');
      coachesSection.className = 'team-gallery-section';
      const coachesTitle = document.createElement('h3');
      coachesTitle.textContent = 'Portraits des coachs du pôle foot à 5';
      const coachesGallery = document.createElement('div');
      coachesGallery.className = 'team-gallery team-gallery-coaches';
      coaches.forEach((coach, index)=>coachesGallery.appendChild(createCoachCard(coach, index + 1)));
      coachesSection.append(coachesTitle, coachesGallery);

      const info = document.createElement('div');
      info.className = 'team-foundation-info';
      appendTeamMeta(info, team);
      teamCard.append(teamPhotosSection, coachesSection, info);
    } else {
      const rowCount = Math.max(team?.teamCount || 0, 1);
      const roster = document.createElement('div');
      roster.className = 'team-roster';
      for(let index = 0; index < rowCount; index++){
        const row = document.createElement('div');
        row.className = 'team-row';
        const teamPhotoCard = document.createElement('article');
        teamPhotoCard.className = 'team-photo-card';
        teamPhotoCard.appendChild(createTeamPhoto(teamPhotos[index], cat.full, index + 1));
        const photoCaption = team?.teamPhotoCaptions?.[index] || '';
        if(photoCaption){
          const teamLabel = document.createElement('p');
          teamLabel.className = 'team-photo-card-label';
          teamLabel.textContent = photoCaption;
          teamPhotoCard.appendChild(teamLabel);
        }
        row.append(teamPhotoCard, createCoachCard(coaches[index], index + 1, true));
        roster.appendChild(row);
      }
      const info = document.createElement('div');
      info.className = 'team-info';
      appendTeamMeta(info, team, championshipTeams.map(championship => championship.division).join(', '));
      teamCard.append(roster, info);
    }

    panel.appendChild(teamCard);
    const teamActions = document.createElement('div');
    teamActions.className = 'team-actions';
    if(hasResults){
      const resultsLink = document.createElement('a');
      resultsLink.className = 'btn btn-primary team-results-link';
      resultsLink.href = '#';
      resultsLink.dataset.page = 'resultats';
      resultsLink.dataset.team = resultTeamId;
      resultsLink.textContent = 'Voir les résultats';
      teamActions.appendChild(resultsLink);
    }
    const contactLink = document.createElement('a');
    contactLink.className = 'btn btn-primary team-contact-link';
    contactLink.href = '#';
    contactLink.dataset.page = 'contact';
    contactLink.textContent = 'Contacter le(s) coach(s)';
    teamActions.appendChild(contactLink);
    panel.appendChild(teamActions);
    panels.appendChild(panel);
  });

  const convocationsButton = document.createElement('button');
  convocationsButton.textContent = 'Convocations';
  convocationsButton.dataset.target = 'eq-convocations';
  convocationsButton.classList.add('active');
  convocationsButton.addEventListener('click', ()=>navigateToRoute('equipes/convocations'));
  subtabs.insertBefore(convocationsButton, subtabs.firstChild);

  const convocationsPanel = document.createElement('div');
  convocationsPanel.className = 'subpanel active';
  convocationsPanel.id = 'eq-convocations';
  convocationsPanel.innerHTML = `
    <h3>Convocations de l'école de foot</h3>
    <p class="form-note" id="convocations-load-status" role="status" aria-live="polite">Chargement des convocations…</p>
    <div class="subtabs subtabs-nested" role="tablist" aria-label="Catégories des convocations"></div>
    <div class="convocation-category-panels"></div>`;

  const categoryTabs = convocationsPanel.querySelector('.subtabs-nested');
  const categoryPanels = convocationsPanel.querySelector('.convocation-category-panels');

  CONVOCATION_CATEGORIES.forEach((category, categoryIndex)=>{
    const categoryTab = document.createElement('button');
    categoryTab.type = 'button';
    categoryTab.textContent = category.label;
    categoryTab.classList.toggle('active', categoryIndex === 0);
    categoryTab.dataset.category = category.id;
    categoryTab.setAttribute('role', 'tab');
    categoryTab.setAttribute('aria-selected', String(categoryIndex === 0));

    const categoryPanel = document.createElement('div');
    categoryPanel.className = `convocation-category-panel${categoryIndex === 0 ? ' active' : ''}`;
    categoryPanel.setAttribute('role', 'tabpanel');
    categoryPanel.setAttribute('aria-label', `Convocations ${category.label}`);
    categoryPanel.id = `convocation-${category.id}`;

    categoryTab.addEventListener('click', ()=>navigateToRoute(`equipes/convocations/${category.id}`));

    categoryTabs.appendChild(categoryTab);
    categoryPanels.appendChild(categoryPanel);
  });

  panels.insertBefore(convocationsPanel, panels.firstChild);
  renderConvocations({});
  loadConvocations();
}

function renderConvocations(data){
  CONVOCATION_CATEGORIES.forEach(category=>{
    const categoryPanel = document.getElementById(`convocation-${category.id}`);
    if(!categoryPanel) return;
    categoryPanel.replaceChildren();
    const teams = Array.isArray(data?.[category.id]?.teams) ? data[category.id].teams : [];
    const hasPublishedConvocation = teams.some(team =>
      team && typeof team === 'object' && (
        ['opponent', 'date', 'location', 'meetingTime', 'matchTime'].some(field =>
          typeof team[field] === 'string' && team[field].trim()
        ) ||
        (Array.isArray(team.players) && team.players.some(player =>
          typeof player === 'string' && player.trim()
        ))
      )
    );

    if(!hasPublishedConvocation){
      const unavailable = document.createElement('p');
      unavailable.textContent = 'Les convocations ne sont pas disponibles pour le moment.';
      categoryPanel.appendChild(unavailable);
      return;
    }

    for(let teamIndex = 0; teamIndex < Math.max(category.teams, teams.length); teamIndex++){
      const team = teams[teamIndex] && typeof teams[teamIndex] === 'object' ? teams[teamIndex] : {};
      const text = value => typeof value === 'string' ? value.trim() : '';
      const opponent = text(team.opponent);
      const location = text(team.location);
      const players = Array.isArray(team.players) ? team.players.map(text).filter(Boolean) : [];
      const us = {name: 'Boussy-Quincy FC', logo: '/images/logo.png', us: true};
      const them = {name: opponent || 'Adversaire à venir', logo: text(team.opponentLogo)};

      const card = document.createElement('article');
      card.className = 'fff-match convocation-match-card';
      card.innerHTML = `
        <div class="fff-match-meta">
          <span>${escapeHTML(text(team.date) || 'Date à venir')}</span>
          <span>${escapeHTML(category.label)} · Équipe ${teamIndex + 1}</span>
        </div>
        <div class="fff-match-teams">
          ${fffSide(us, 'home')}
          <span class="fff-score fff-score-time">${escapeHTML(text(team.matchTime) || '–')}</span>
          ${fffSide(them, 'away')}
        </div>
        <div class="fff-match-foot">
          <span class="convocation-meeting"><strong>Rendez-vous</strong> ${escapeHTML(text(team.meetingTime) || 'à venir')}</span>
          ${location
            ? `<a class="fff-place" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}" target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>
                <span>${escapeHTML(location)}</span><strong>Itinéraire ↗</strong>
              </a>`
            : '<span class="fff-place"><span>Lieu à venir</span></span>'}
        </div>
        <div class="convocation-squad">
          <h5>Joueurs convoqués${players.length ? ` <span>(${players.length})</span>` : ''}</h5>
          ${players.length
            ? `<ul>${players.map(player => `<li>${escapeHTML(player)}</li>`).join('')}</ul>`
            : '<p class="fff-empty">La liste sera publiée prochainement.</p>'}
        </div>`;
      card.querySelectorAll('.fff-logo img').forEach(image=>{
        image.addEventListener('error', ()=>{
          const holder = image.parentElement;
          holder.textContent = holder.dataset.initials || '?';
        }, {once: true});
      });
      categoryPanel.appendChild(card);
    }
  });
}

function showConvocationCategory(categoryId){
  const categoryTabs = document.querySelector('#eq-convocations .subtabs-nested');
  const categoryPanels = document.querySelector('#eq-convocations .convocation-category-panels');
  if(!categoryTabs || !categoryPanels) return;
  const selectedTab = [...categoryTabs.querySelectorAll('button')]
    .find(tab=>tab.dataset.category === categoryId);
  const selectedPanel = document.getElementById(`convocation-${categoryId}`);
  if(!selectedTab || !selectedPanel) return;

  categoryTabs.querySelectorAll('button').forEach(tab=>{
    const selected = tab === selectedTab;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-selected', String(selected));
  });
  categoryPanels.querySelectorAll('.convocation-category-panel').forEach(panel=>{
    panel.classList.toggle('active', panel === selectedPanel);
  });
}

async function loadConvocations(){
  const status = document.getElementById('convocations-load-status');
  try {
    const response = await fetch('/data/convocations.json', { cache: 'no-cache' });
    if(!response.ok) throw new Error(`Chargement des convocations impossible (${response.status}).`);
    const data = await response.json();
    if(!data || typeof data !== 'object' || Array.isArray(data) ||
       !data.categories || typeof data.categories !== 'object' || Array.isArray(data.categories)){
      throw new Error('Le fichier de convocations a un format invalide.');
    }
    renderConvocations(data.categories);
    status.textContent = 'Les convocations affichées sont à jour.';
  } catch(error) {
    console.error('Unable to load published convocations:', error);
    status.textContent = 'Les convocations publiées ne sont pas accessibles actuellement.';
    status.setAttribute('role', 'alert');
  }
}

function buildContacts(data){
  const equipesWrap = document.getElementById('contacts-equipes');
  const directionWrap = document.getElementById('contacts-direction');
  if(!equipesWrap || !directionWrap) return;
  equipesWrap.replaceChildren();
  directionWrap.replaceChildren();

  function contactCard(role, name, phone){
    const card = document.createElement('article');
    card.className = 'contact-card';
    const heading = document.createElement('h5');
    heading.textContent = role;
    const contactName = document.createElement('p');
    contactName.textContent = name || 'Prochainement';
    card.append(heading, contactName);

    const phoneNumbers = (Array.isArray(phone) ? phone : [phone])
      .filter(value => typeof value === 'string')
      .flatMap(value => value.split(/[,\n;]+/))
      .map(value => value.trim())
      .filter(Boolean);
    if(phoneNumbers.length){
      phoneNumbers.forEach(number=>{
        const phoneLink = document.createElement('a');
        phoneLink.className = 'contact-phone';
        phoneLink.href = `tel:${number.replace(/[^\d+]/g, '')}`;
        phoneLink.textContent = `📞 ${number}`;
        card.appendChild(phoneLink);
      });
    } else {
      const missing = document.createElement('span');
      missing.className = 'contact-missing';
      missing.textContent = 'Prochainement';
      card.appendChild(missing);
    }
    return card;
  }

  const categoryContacts = new Map(
    data.categoryContacts.map(contact => [contact.id, contact])
  );
  CATEGORIES.forEach(cat=>{
    const contact = categoryContacts.get(cat.id) || {};
    equipesWrap.appendChild(contactCard(
      cat.full,
      contact.name,
      contact.phone
    ));
  });

  data.clubContacts.forEach(contact=>{
    directionWrap.appendChild(contactCard(contact.role, contact.name, contact.phone));
  });
}

async function loadContactData(){
  const status = document.getElementById('contact-load-status');
  try {
    const response = await fetch('/data/contacts.json');
    if(!response.ok) throw new Error(`Échec du chargement des coordonnées (${response.status}).`);
    const data = await response.json();
    if(!data || !data.details || !Array.isArray(data.categoryContacts) || !Array.isArray(data.clubContacts) ||
      data.categoryContacts.some(contact =>
        !contact || typeof contact.id !== 'string' ||
        typeof contact.name !== 'string' || typeof contact.phone !== 'string'
      ) ||
      data.clubContacts.some(contact =>
        !contact || typeof contact.role !== 'string' ||
        typeof contact.name !== 'string' || typeof contact.phone !== 'string'
      )){
      throw new Error('Le fichier des coordonnées a un format invalide.');
    }

    const {address, email, mapEmbedUrl, mapLinkUrl} = data.details;
    if(![address, email, mapEmbedUrl, mapLinkUrl].every(value =>
      typeof value === 'string' && value.trim()
    )){
      throw new Error('Les coordonnées ou les liens de la carte sont incomplets.');
    }
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())){
      throw new Error('L’adresse e-mail de contact est invalide.');
    }
    const mapEmbed = new URL(mapEmbedUrl);
    const mapLink = new URL(mapLinkUrl);
    if(mapEmbed.protocol !== 'https:' || mapLink.protocol !== 'https:'){
      throw new Error('Les liens de la carte doivent utiliser HTTPS.');
    }

    const addressElement = document.getElementById('contact-address');
    const emailElement = document.getElementById('contact-email');
    const mapElement = document.getElementById('contact-map');
    const mapLinkElement = document.getElementById('contact-map-link');
    if(addressElement) addressElement.textContent = address.trim();
    if(emailElement){
      emailElement.textContent = email.trim();
      emailElement.href = `mailto:${email.trim()}`;
    }
    if(mapElement) mapElement.src = mapEmbed.href;
    if(mapLinkElement) mapLinkElement.href = mapLink.href;
    const footerAddress = document.getElementById('footer-address');
    const footerEmail = document.getElementById('footer-email');
    if(footerAddress) footerAddress.textContent = address.trim();
    if(footerEmail) footerEmail.textContent = email.trim();
    buildContacts(data);
    if(status) status.hidden = true;
  } catch(error) {
    console.error('Unable to load club contact details:', error);
    if(status){
      status.textContent = 'Les coordonnées et les responsables ne sont pas accessibles actuellement.';
      status.setAttribute('role', 'alert');
    }
  }
}

function validateTeamDetails(data){
  if(!data || !Array.isArray(data.categories)){
    throw new Error('Le fichier des équipes ne contient pas de liste de catégories valide.');
  }
  const allowedIds = new Set(CATEGORIES.map(category => category.id));
  const categoryIds = new Set();
  for(const category of data.categories){
    if(!category || typeof category.id !== 'string' || !allowedIds.has(category.id) ||
      categoryIds.has(category.id) ||
      (category.teamPhoto !== undefined && category.teamPhoto !== null && typeof category.teamPhoto !== 'string') ||
      (category.teamPhotos !== undefined && (!Array.isArray(category.teamPhotos) ||
        category.teamPhotos.some(photo =>
          typeof photo !== 'string' &&
          (!photo || typeof photo !== 'object' || Array.isArray(photo) ||
            (photo.photo !== undefined && photo.photo !== null && typeof photo.photo !== 'string') ||
            (photo.caption !== undefined && photo.caption !== null && typeof photo.caption !== 'string'))
        ))) ||
      typeof category.years !== 'string' || typeof category.schedule !== 'string' ||
      !Number.isInteger(category.teamCount) || category.teamCount < 0 ||
      !Array.isArray(category.coaches) ||
      category.coaches.some(coach =>
        !coach || typeof coach.name !== 'string' ||
        (coach.photo !== undefined && coach.photo !== null && typeof coach.photo !== 'string') ||
        (coach.phone !== undefined && typeof coach.phone !== 'string') ||
        (coach.caption !== undefined && coach.caption !== null && typeof coach.caption !== 'string')
      )){
      throw new Error('Une catégorie contient des informations invalides dans le fichier des équipes.');
    }
    categoryIds.add(category.id);
  }
  if(categoryIds.size !== CATEGORIES.length){
    throw new Error('Le fichier des équipes doit contenir une fiche pour chaque catégorie du site.');
  }
  return data.categories.map(category=>({
    ...category,
    teamPhoto: typeof category.teamPhoto === 'string' ? category.teamPhoto : '',
    teamPhotos: Array.isArray(category.teamPhotos)
      ? category.teamPhotos.map(photo =>
        typeof photo === 'string' ? photo : (typeof photo.photo === 'string' ? photo.photo : '')
      )
      : (typeof category.teamPhoto === 'string' && category.teamPhoto ? [category.teamPhoto] : []),
    // Texte facultatif sous chaque photo d'équipe (ex. « Équipe U14 A »)
    teamPhotoCaptions: Array.isArray(category.teamPhotos)
      ? category.teamPhotos.map(photo =>
        photo && typeof photo === 'object' && typeof photo.caption === 'string' ? photo.caption.trim() : ''
      )
      : [],
    coaches: category.coaches.map(coach=>({
      ...coach,
      photo: typeof coach.photo === 'string' ? coach.photo : '',
      phone: typeof coach.phone === 'string' ? coach.phone : '',
      // Texte facultatif sous la photo du coach (ex. « Coach U14 »)
      caption: typeof coach.caption === 'string' ? coach.caption.trim() : '',
    })),
  }));
}

function buildTrainingSchedule(categories){
  const planningBody = document.getElementById('planning-body');
  if(!planningBody) return;
  planningBody.replaceChildren();
  categories.forEach(category=>{
    const team = CATEGORIES.find(item => item.id === category.id);
    if(!team) return;
    const row = document.createElement('tr');
    [team.label, category.years, category.schedule].forEach(value=>{
      const cell = document.createElement('td');
      cell.textContent = value.trim();
      row.appendChild(cell);
    });
    planningBody.appendChild(row);
  });
}

async function loadTeamDetails(){
  const status = document.getElementById('equipes-load-status');
  const planningStatus = document.getElementById('planning-load-status');
  try {
    const response = await fetch('/data/equipes.json');
    if(!response.ok) throw new Error(`Échec du chargement des équipes (${response.status}).`);
    const categories = validateTeamDetails(await response.json());
    buildEquipes(categories);
    bindNavLinks();
    buildTrainingSchedule(categories);
    if(status) status.hidden = true;
    if(planningStatus) planningStatus.hidden = true;
    if(getCurrentRoute()[0] === 'equipes') renderCurrentRoute();
  } catch(error) {
    console.error('Unable to load team details:', error);
    buildEquipes([]);
    bindNavLinks();
    buildTrainingSchedule([]);
    if(status){
      status.textContent = 'Les informations des équipes ne sont pas accessibles actuellement.';
      status.setAttribute('role', 'alert');
    }
    if(planningStatus){
      planningStatus.textContent = 'Le planning des entraînements n’est pas accessible actuellement.';
      planningStatus.setAttribute('role', 'alert');
    }
    if(getCurrentRoute()[0] === 'equipes') renderCurrentRoute();
  }
}

async function loadOrganigramme(){
  const grid = document.getElementById('organigramme-grid');
  const status = document.getElementById('organigramme-load-status');
  if(!grid || !status) return;

  try {
    const response = await fetch('/data/organigramme.json');
    if(!response.ok) throw new Error(`Échec du chargement de l'organigramme (${response.status}).`);
    const data = await response.json();
    if(!data || !Array.isArray(data.roles)){
      throw new Error('Le fichier de l’organigramme a un format invalide.');
    }

    grid.replaceChildren();
    const roles = data.roles.filter(item =>
      item && typeof item.role === 'string' && item.role.trim() &&
      typeof item.name === 'string' && item.name.trim() &&
      (item.photo === undefined || typeof item.photo === 'string')
    );
    roles.forEach(item => {
      const card = document.createElement('article');
      card.className = 'org-card';

      const avatar = document.createElement('div');
      avatar.className = 'org-avatar';
      if(typeof item.photo === 'string' && item.photo.trim()){
        const image = document.createElement('img');
        image.src = item.photo;
        image.alt = item.name ? `Photo de ${item.name}` : `Photo - ${item.role}`;
        image.loading = 'lazy';
        image.addEventListener('error', ()=>{
          avatar.replaceChildren(createEmptyPersonPortrait(item.name, 'org-avatar', 'org-avatar-empty'));
        }, {once:true});
        avatar.appendChild(image);
      } else {
        avatar.appendChild(createEmptyPersonPortrait(item.name, 'org-avatar', 'org-avatar-empty'));
      }
      card.appendChild(avatar);

      const role = document.createElement('div');
      role.className = 'role';
      role.textContent = item.role.trim();
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = item.name.trim();

      card.append(role, name);
      grid.appendChild(card);
    });

    status.hidden = true;
    if(!roles.length){
      status.hidden = false;
      status.textContent = 'L’organigramme sera bientôt disponible.';
    }
  } catch(error) {
    console.error('Unable to load club organigramme:', error);
    status.textContent = 'L’organigramme n’est pas accessible actuellement.';
    status.setAttribute('role', 'alert');
  }
}

async function loadDocuments(){
  const list = document.getElementById('documents-list');
  const status = document.getElementById('documents-load-status');
  if(!list || !status) return;

  try {
    const response = await fetch('/data/documents.json');
    if(!response.ok) throw new Error(`Échec du chargement des documents (${response.status}).`);
    const data = await response.json();
    if(!data || !Array.isArray(data.documents)){
      throw new Error('Le fichier des documents a un format invalide.');
    }

    const documents = data.documents;
    if(documents.some(item =>
      !item || typeof item.title !== 'string' || !item.title.trim() ||
      typeof item.file !== 'string' || !item.file.trim()
    )){
      throw new Error('Un document ne contient pas de titre ou de fichier valide.');
    }
    list.replaceChildren();
    documents.forEach(item => {
      const filePath = item.file.trim().replace(/\\/g, '/');
      const normalizedPath = filePath.startsWith('/') || /^[a-z][a-z\d+.-]*:/i.test(filePath)
        ? filePath
        : filePath.includes('/')
          ? `/${filePath}`
          : `/documents/${filePath}`;
      const fileUrl = new URL(normalizedPath, window.location.origin);
      if(fileUrl.origin !== window.location.origin || !/\.pdf$/i.test(fileUrl.pathname)){
        throw new Error(`Le document "${item.title}" doit être un fichier PDF du site.`);
      }

      const card = document.createElement('article');
      card.className = 'document-card';
      const title = document.createElement('h4');
      title.textContent = item.title.trim();
      card.appendChild(title);

      const link = document.createElement('a');
      link.className = 'btn btn-primary';
      link.href = fileUrl.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Consulter le PDF';
      card.appendChild(link);
      list.appendChild(card);
    });

    status.hidden = documents.length > 0;
    if(!documents.length){
      status.textContent = 'Aucun document disponible pour le moment.';
    }
  } catch(error) {
    console.error('Unable to load club documents:', error);
    status.textContent = 'Les documents ne sont pas accessibles actuellement.';
    status.setAttribute('role', 'alert');
  }
}

async function loadBuvetteProducts(){
  const list = document.getElementById('buvette-products');
  const status = document.getElementById('buvette-load-status');
  if(!list || !status) return;

  try{
    const response = await fetch('/data/buvette.json', {cache: 'no-cache'});
    if(!response.ok) throw new Error(`Chargement des produits de la buvette impossible (${response.status}).`);
    const data = await response.json();
    if(!data || !Array.isArray(data.categories)){
      throw new Error('Le fichier de la buvette ne contient pas de liste de catégories valide.');
    }

    data.categories.forEach((category, categoryIndex)=>{
      if(!category || typeof category.name !== 'string' || !category.name.trim() || !Array.isArray(category.products)){
        throw new Error(`La catégorie numéro ${categoryIndex + 1} contient un nom ou une liste de produits invalide.`);
      }
      category.products.forEach((product, productIndex)=>{
        if(
          !product || typeof product.name !== 'string' || !product.name.trim() ||
          typeof product.price !== 'string' || !product.price.trim() ||
          (product.detail !== undefined && typeof product.detail !== 'string')
        ){
          throw new Error(`Le produit ${productIndex + 1} de la catégorie "${category.name}" est invalide.`);
        }
      });
    });

    const columns = Array.from({length: 3}, ()=>{
      const column = document.createElement('div');
      column.className = 'buvette-column';
      return column;
    });
    const formula = [];

    data.categories.forEach(category=>{
      const section = document.createElement('section');
      section.className = 'buvette-category';
      const heading = document.createElement('h4');
      heading.textContent = category.name.trim();
      const table = document.createElement('table');
      table.className = 'buvette-products';
      table.setAttribute('aria-label', `${category.name.trim()} : produits et prix`);
      table.innerHTML = '<thead><tr><th scope="col">Produit</th><th scope="col">Prix</th></tr></thead>';
      const body = document.createElement('tbody');

      category.products.forEach(product=>{
        const row = document.createElement('tr');
        const name = document.createElement('td');
        const price = document.createElement('td');
        name.textContent = product.name.trim();
        if(product.detail?.trim()){
          const detail = document.createElement('small');
          detail.className = 'buvette-product-detail';
          detail.textContent = product.detail.trim();
          name.appendChild(detail);
        }
        price.textContent = product.price.trim();
        row.append(name, price);
        body.appendChild(row);
      });

      table.appendChild(body);
      section.append(heading, table);

      const normalizedName = category.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
      if(normalizedName === 'formule'){
        section.classList.add('buvette-formula');
        formula.push(section);
      } else if(normalizedName === 'boissons fraiches'){
        columns[0].appendChild(section);
      } else if(normalizedName === 'viennoiseries (le matin)' || normalizedName === 'barres chocolatees & bonbons'){
        columns[2].appendChild(section);
      } else {
        columns[1].appendChild(section);
      }
    });

    list.replaceChildren(...columns, ...formula);
    const productCount = data.categories.reduce((total, category)=>total + category.products.length, 0);
    status.hidden = productCount > 0;
    if(!productCount){
      status.textContent = 'Aucun produit disponible pour le moment.';
    }
  } catch(error){
    console.error('Unable to load buvette products:', error);
    status.textContent = 'Les produits de la buvette ne sont pas accessibles actuellement.';
    status.setAttribute('role', 'alert');
  }
}
 
function escapeHTML(value){
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

/* ---------- 4. Résultats : données de la FFF (data/fff/resultats.json) ----------
   Le fichier est produit par scripts/fff-sync.mjs (tâche planifiée sur un PC du club).
   Pour chaque équipe : Résultats & calendrier, Classement, Saison. */
const FFF_RESULT_LABELS = { V: 'Victoire', N: 'Nul', D: 'Défaite' };
const FFF_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const FFF_FULL_DATE_FORMAT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function fffSafeUrl(value){
  if(typeof value === 'string' && /^\/[^/\\]/.test(value)) return value; // image du site (ex. /images/logo.png)
  try{
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch{
    return '';
  }
}

function fffDate(value, format = FFF_DATE_FORMAT){
  if(typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? '' : format.format(date).replace(/\.(?=\s|$)/g, '');
}

function fffToday(){
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function fffInitials(name){
  return String(name || '?').replace(/\b(FC|F\.C\.|AS|US|ES)\b/g, '').trim().split(/[\s-]+/)
    .filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase() || '?';
}

function fffLogo(side, size = ''){
  const logo = fffSafeUrl(side?.logo);
  const initials = escapeHTML(fffInitials(side?.name));
  return `<span class="fff-logo${size ? ` fff-logo-${size}` : ''}" data-initials="${initials}">${logo
    ? `<img src="${escapeHTML(logo)}" alt="" loading="lazy" referrerpolicy="no-referrer">`
    : initials}</span>`;
}

function fffMapsUrl(terrain){
  const query = [terrain.name, terrain.address, `${terrain.zip || ''} ${terrain.city || ''}`.trim()].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/* Le score affiché au centre de la carte d'un match */
function fffScore(match){
  if(match.homeForfeit || match.awayForfeit){
    const who = match.homeForfeit && match.awayForfeit ? 'Double forfait'
      : `Forfait ${(match.homeForfeit ? match.home : match.away)?.us ? 'BQFC' : 'adverse'}`;
    return `<span class="fff-score fff-score-text">${escapeHTML(who)}</span>`;
  }
  if(Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore)){
    const pens = Number.isInteger(match.homePens) && Number.isInteger(match.awayPens) && (match.homePens || match.awayPens)
      ? `<small>tab ${match.homePens} - ${match.awayPens}</small>` : '';
    return `<span class="fff-score">${match.homeScore}<i>-</i>${match.awayScore}${pens}</span>`;
  }
  if(match.postponed) return '<span class="fff-score fff-score-text">Reporté</span>';
  if(match.date && match.date < fffToday()) return '<span class="fff-score fff-score-text">Score à venir</span>';
  return `<span class="fff-score fff-score-time">${escapeHTML(match.time || 'vs')}</span>`;
}

function fffSide(side, position){
  if(!side) return `<div class="fff-side fff-side-${position}"><span class="fff-side-name">Exempt</span></div>`;
  return `<div class="fff-side fff-side-${position}${side.us ? ' is-us' : ''}">${fffLogo(side)}<span class="fff-side-name">${escapeHTML(side.name)}</span></div>`;
}

function fffMatchCard(match, {showPlace = false} = {}){
  if(match.exempt){
    return `<article class="fff-match fff-match-exempt" data-cp="${escapeHTML(match.competitionId)}">
      <div class="fff-match-meta"><span>${escapeHTML(fffDate(match.date) || 'Date à définir')}</span><span>${escapeHTML(match.competition)} · ${escapeHTML(match.round)}</span></div>
      <p class="fff-match-note">Exempt : pas de match cette journée.</p>
    </article>`;
  }
  const date = match.date
    ? `${fffDate(match.date)}${match.time ? ` · ${match.time}` : ''}`
    : (match.initialDate ? `Reporté (prévu le ${fffDate(match.initialDate)})` : 'Date à définir');
  const badge = match.result
    ? `<span class="fff-badge fff-badge-${match.result}">${FFF_RESULT_LABELS[match.result]}</span>` : '';
  const terrain = showPlace && match.terrain
    ? `<a class="fff-place" href="${escapeHTML(fffMapsUrl(match.terrain))}" target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>
        <span>${escapeHTML(match.terrain.name)}${match.terrain.city ? `, ${escapeHTML(match.terrain.city)}` : ''}${match.terrain.surface ? ` <em>(${escapeHTML(match.terrain.surface.toLowerCase())})</em>` : ''}</span>
        <strong>Itinéraire ↗</strong>
      </a>` : '';
  return `<article class="fff-match${match.result ? ` fff-match-${match.result}` : ''}" data-cp="${escapeHTML(match.competitionId)}">
    <div class="fff-match-meta"><span>${escapeHTML(date)}</span><span>${escapeHTML(match.competition)} · ${escapeHTML(match.round)}</span></div>
    <div class="fff-match-teams">${fffSide(match.home, 'home')}${fffScore(match)}${fffSide(match.away, 'away')}</div>
    ${badge || terrain ? `<div class="fff-match-foot">${badge}${terrain}</div>` : ''}
  </article>`;
}

function fffTeamStats(matches){
  const played = matches.filter(match => match.result);
  const stats = {played: played.length, V: 0, N: 0, D: 0, goalsFor: 0, goalsAgainst: 0};
  played.forEach(match=>{
    stats[match.result]++;
    if(Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore)){
      stats.goalsFor += match.home?.us ? match.homeScore : match.awayScore;
      stats.goalsAgainst += match.home?.us ? match.awayScore : match.homeScore;
    }
  });
  return stats;
}

function fffCalendarView(team){
  const today = fffToday();
  const matches = team.matches || [];
  if(!matches.length){
    return '<p class="fff-empty">Aucun match n’est encore programmé pour cette équipe.</p>';
  }
  const isUpcoming = match => !match.result && (!match.date || match.date >= today);
  const upcoming = matches.filter(isUpcoming);
  const past = matches.filter(match => !isUpcoming(match)).reverse();
  const competitions = (team.competitions || []).filter(competition =>
    matches.some(match => match.competitionId === competition.id)
  );
  const filters = competitions.length > 1
    ? `<div class="fff-filters" role="group" aria-label="Filtrer par compétition">
        <button type="button" class="active" data-cp="">Toutes</button>
        ${competitions.map(competition => `<button type="button" data-cp="${escapeHTML(competition.id)}">${escapeHTML(competition.name)}</button>`).join('')}
      </div>` : '';
  return `${filters}
    <div class="fff-columns">
      <div class="fff-column">
        <h4 class="fff-heading">Prochains matchs</h4>
        ${upcoming.length ? upcoming.map(match => fffMatchCard(match, {showPlace: true})).join('') : '<p class="fff-empty">Pas de match à venir pour le moment.</p>'}
      </div>
      <div class="fff-column">
        <h4 class="fff-heading">Derniers résultats</h4>
        ${past.length ? past.map(match => fffMatchCard(match)).join('') : '<p class="fff-empty">Aucun match joué pour le moment.</p>'}
      </div>
    </div>`;
}

function fffStandingsView(team){
  const standings = team.standings;
  if(!standings?.rows?.length){
    return `<p class="fff-empty">Pas de classement disponible pour cette équipe${(team.competitions || []).some(c => c.type === 'championnat') ? ' pour le moment' : ' (aucun championnat en cours)'}.</p>`;
  }
  const showForfeits = standings.rows.some(row => row.forfeits);
  const showPenalties = standings.rows.some(row => row.penaltyPoints);
  const caption = [standings.competition, standings.poule].filter(Boolean).join(' · ');
  return `<div class="fff-table-wrap">
    <table class="results fff-standings">
      <caption>${escapeHTML(caption)}${standings.date ? ` <span>Classement au ${escapeHTML(fffDate(standings.date, FFF_FULL_DATE_FORMAT))}</span>` : ''}</caption>
      <thead><tr>
        <th scope="col" class="num">#</th><th scope="col">Équipe</th><th scope="col" class="num">Pts</th>
        <th scope="col" class="num">J</th><th scope="col" class="num">G</th><th scope="col" class="num">N</th><th scope="col" class="num">P</th>
        ${showForfeits ? '<th scope="col" class="num" title="Forfaits">F</th>' : ''}
        <th scope="col" class="num fff-hide-sm">BP</th><th scope="col" class="num fff-hide-sm">BC</th><th scope="col" class="num">Diff</th>
        ${showPenalties ? '<th scope="col" class="num" title="Points de pénalité">Pén.</th>' : ''}
      </tr></thead>
      <tbody>${standings.rows.map(row => `<tr class="${row.us ? 'is-us' : ''}">
        <td class="num fff-rank">${escapeHTML(row.rank ?? '-')}</td>
        <td><span class="fff-standings-team">${fffLogo(row, 'sm')}<span>${escapeHTML(row.name)}</span></span></td>
        <td class="num fff-points">${row.points}</td>
        <td class="num">${row.played}</td><td class="num">${row.won}</td><td class="num">${row.drawn}</td><td class="num">${row.lost}</td>
        ${showForfeits ? `<td class="num">${row.forfeits}</td>` : ''}
        <td class="num fff-hide-sm">${row.goalsFor}</td><td class="num fff-hide-sm">${row.goalsAgainst}</td>
        <td class="num">${row.goalDiff > 0 ? '+' : ''}${row.goalDiff}</td>
        ${showPenalties ? `<td class="num">${row.penaltyPoints ? `-${row.penaltyPoints}` : '0'}</td>` : ''}
      </tr>`).join('')}</tbody>
    </table>
  </div>`;
}

function fffSeasonView(team){
  const matches = team.matches || [];
  const stats = fffTeamStats(matches);
  const ourRow = team.standings?.rows?.find(row => row.us);
  const today = fffToday();
  const next = matches.find(match => !match.result && !match.exempt && match.date && match.date >= today);
  const form = matches.filter(match => match.result).slice(-5);
  const statTile = (value, label) => `<div class="stat"><div class="n">${escapeHTML(value)}</div><div class="l">${escapeHTML(label)}</div></div>`;
  const tiles = [
    ourRow ? statTile(`${ourRow.rank}${ourRow.rank === 1 ? 'er' : 'e'}`, `sur ${team.standings.rows.length} au classement`) : '',
    ourRow ? statTile(ourRow.points, 'Points') : '',
    statTile(stats.played, 'Matchs joués'),
    statTile(stats.V, 'Victoires'),
    statTile(stats.N, 'Nuls'),
    statTile(stats.D, 'Défaites'),
    statTile(stats.goalsFor, 'Buts marqués'),
    statTile(stats.goalsAgainst, 'Buts encaissés'),
  ].join('');

  const cups = (team.competitions || []).filter(competition => competition.type === 'coupe');
  const cupBlocks = cups.map(competition=>{
    const cupMatches = matches.filter(match => match.competitionId === competition.id && !match.exempt);
    const last = cupMatches.filter(match => match.result).at(-1);
    const eliminated = competition.eliminated || last?.result === 'D';
    const status = eliminated ? 'Éliminé' : (cupMatches.length ? 'Toujours en course' : 'En attente du tirage');
    const rows = cupMatches.map(match=>{
      const opponent = match.home?.us ? match.away : match.home;
      const score = Number.isInteger(match.homeScore) && Number.isInteger(match.awayScore)
        ? `${match.homeScore} - ${match.awayScore}${(match.homePens || match.awayPens) ? ` (tab ${match.homePens}-${match.awayPens})` : ''}`
        : (match.homeForfeit || match.awayForfeit ? 'Forfait' : (match.date ? fffDate(match.date) : 'À venir'));
      return `<li>
        <span class="fff-cup-round">${escapeHTML(match.round)}</span>
        <span class="fff-cup-opponent">${fffLogo(opponent, 'sm')}${escapeHTML(match.home?.us ? 'vs' : 'à')} ${escapeHTML(opponent?.name || '')}</span>
        <span class="fff-cup-score">${escapeHTML(score)}</span>
        ${match.result ? `<span class="fff-badge fff-badge-${match.result}">${match.result}</span>` : '<span></span>'}
      </li>`;
    }).join('');
    return `<div class="fff-cup">
      <div class="fff-cup-head"><h5>${escapeHTML(competition.name)}</h5><span class="fff-cup-status${eliminated ? ' is-out' : ''}">${status}</span></div>
      ${rows ? `<ul>${rows}</ul>` : ''}
    </div>`;
  }).join('');

  return `<div class="results-summary fff-summary">${tiles}</div>
    <div class="fff-season-grid">
      <div class="fff-column">
        <h4 class="fff-heading">Forme du moment</h4>
        ${form.length ? `<div class="fff-form">${form.map(match=>{
          const opponent = match.home?.us ? match.away : match.home;
          return `<span class="fff-badge fff-badge-${match.result}" title="${escapeHTML(`${fffDate(match.date)} – ${opponent?.name || ''}`)}">${match.result}</span>`;
        }).join('')}</div><p class="fff-hint">Les 5 derniers matchs, du plus ancien au plus récent.</p>` : '<p class="fff-empty">Aucun match joué pour le moment.</p>'}
        <h4 class="fff-heading">Prochain match</h4>
        ${next ? fffMatchCard(next, {showPlace: true}) : '<p class="fff-empty">Pas de match programmé pour le moment.</p>'}
      </div>
      <div class="fff-column">
        <h4 class="fff-heading">Parcours en coupe</h4>
        ${cupBlocks || '<p class="fff-empty">Pas de coupe cette saison.</p>'}
      </div>
    </div>`;
}

function fffTeamPanel(teamConfig, team, data){
  const competitions = (team?.competitions || []).map(competition =>
    `<span class="results-division${competition.eliminated ? ' is-out' : ''}">${escapeHTML(competition.name)}${competition.type === 'championnat' && team.standings?.poule ? ` · ${escapeHTML(team.standings.poule)}` : ''}</span>`
  ).join('');
  const districtUrl = fffSafeUrl(team?.districtUrl);
  const updated = data?.updatedAt ? new Date(data.updatedAt) : null;
  const updatedText = updated && !Number.isNaN(updated.getTime())
    ? `Données FFF mises à jour le ${updated.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'})} à ${updated.toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'})}.`
    : '';
  const tabs = RESULTAT_VIEWS.map(view =>
    `<button type="button" data-view="${view.id}">${view.label}</button>`
  ).join('');
  const body = team
    ? RESULTAT_VIEWS.map(view => `<div class="fff-view" data-view="${view.id}" hidden>${
        view.id === 'calendrier' ? fffCalendarView(team) : view.id === 'classement' ? fffStandingsView(team) : fffSeasonView(team)
      }</div>`).join('')
    : '<p class="fff-empty">Les résultats de cette équipe ne sont pas encore disponibles.</p>';
  return `<h3 class="results-title">${escapeHTML(teamConfig.label)}${competitions}</h3>
    ${team ? `<div class="subtabs subtabs-nested fff-view-tabs">${tabs}</div>` : ''}
    ${body}
    <p class="form-note fff-source">${escapeHTML(updatedText)}${districtUrl ? ` <a href="${escapeHTML(districtUrl)}" target="_blank" rel="noopener noreferrer">Voir l’équipe sur le site de la FFF ↗</a>` : ''}</p>`;
}

function buildResultats(data){
  const teamTabs = document.getElementById('resultats-comp-subtabs');
  const panels = document.getElementById('resultats-comp-panels');
  teamTabs.innerHTML = '';
  panels.innerHTML = '';
  RESULTAT_TEAMS.forEach(teamConfig=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = teamConfig.label;
    button.dataset.team = teamConfig.id;
    button.addEventListener('click', ()=>navigateToRoute(`resultats/${teamConfig.id}`));
    teamTabs.appendChild(button);

    const panel = document.createElement('div');
    panel.className = 'subpanel fff-team-panel';
    panel.id = `res-${teamConfig.id}`;
    panel.innerHTML = fffTeamPanel(teamConfig, data?.teams?.[teamConfig.id], data);
    panel.querySelectorAll('.fff-view-tabs button').forEach(viewButton=>{
      viewButton.addEventListener('click', ()=>navigateToRoute(`resultats/${teamConfig.id}/${viewButton.dataset.view}`));
    });
    // Filtre par compétition dans « Résultats & calendrier »
    panel.querySelectorAll('.fff-filters button').forEach(filterButton=>{
      filterButton.addEventListener('click', ()=>{
        const view = filterButton.closest('.fff-view');
        view.querySelectorAll('.fff-filters button').forEach(b => b.classList.toggle('active', b === filterButton));
        view.querySelectorAll('.fff-match').forEach(card=>{
          card.hidden = Boolean(filterButton.dataset.cp) && card.dataset.cp !== filterButton.dataset.cp;
        });
      });
    });
    panels.appendChild(panel);
  });
  // Logo introuvable : on affiche les initiales du club à la place
  panels.addEventListener('error', event=>{
    const image = event.target;
    if(image.tagName !== 'IMG' || !image.closest('.fff-logo')) return;
    const holder = image.parentElement;
    holder.textContent = holder.dataset.initials || '?';
  }, true);
}

/* Affiche une équipe et l'un de ses onglets */
function showResultatTeam(teamId, viewId){
  document.querySelectorAll('#resultats-comp-subtabs button').forEach(button=>{
    button.classList.toggle('active', button.dataset.team === teamId);
  });
  document.querySelectorAll('#resultats-comp-panels > .fff-team-panel').forEach(panel=>{
    const active = panel.id === `res-${teamId}`;
    panel.classList.toggle('active', active);
    if(!active) return;
    panel.querySelectorAll('.fff-view-tabs button').forEach(button=>{
      button.classList.toggle('active', button.dataset.view === viewId);
    });
    panel.querySelectorAll('.fff-view').forEach(view=>{
      view.hidden = view.dataset.view !== viewId;
    });
  });
}

async function loadResultats(){
  const status = document.getElementById('resultats-load-status');
  try{
    const response = await fetch('/data/fff/resultats.json', {cache: 'no-cache'});
    if(!response.ok) throw new Error(`Chargement des résultats impossible (${response.status}).`);
    const data = await response.json();
    if(!data || typeof data.teams !== 'object') throw new Error('Fichier des résultats invalide.');
    buildResultats(data);
    status.hidden = true;
  } catch(error){
    console.error('Unable to load results:', error);
    buildResultats(null);
    status.innerHTML = 'Les résultats ne sont pas accessibles actuellement. Retrouvez-les sur <a href="https://epreuves.fff.fr/competition/club/581835-boussy-quincy-football-club" target="_blank" rel="noopener noreferrer">le site de la FFF ↗</a>.';
    status.setAttribute('role', 'alert');
  }
  if(getCurrentRoute()[0] === 'resultats') renderCurrentRoute();
}

/* ---------- 5quater. Adhésion : sous-sous-onglets + envoi du formulaire de préinscription ---------- */
function showAdhesionPanel(adhId){
  const nav = document.getElementById('adhesion-subtabs');
  if(!nav) return;
  nav.querySelectorAll('button').forEach(btn=>{
    btn.classList.toggle('active', btn.dataset.adh === adhId);
  });
  document.querySelectorAll('#club-adhesion .adh-panel').forEach(panel=>{
    panel.classList.toggle('active', panel.id === `adh-${adhId}`);
  });
}

async function loadAdhesionStatus(){
  const openContent = document.getElementById('adhesion-open-content');
  const closedMessage = document.getElementById('adhesion-closed-message');
  const error = document.getElementById('adhesion-status-error');
  const loading = document.getElementById('adhesion-status-loading');
  if(!openContent || !closedMessage || !error || !loading) return;

  try{
    const response = await fetch('/data/adhesion.json', {cache: 'no-cache'});
    if(!response.ok) throw new Error(`Chargement du statut des adhésions impossible (${response.status}).`);
    const data = await response.json();
    if(!data || !['open', 'closed'].includes(data.status)){
      throw new Error('Le statut des adhésions est invalide.');
    }
    openContent.hidden = data.status === 'closed';
    closedMessage.hidden = data.status !== 'closed';
    loading.hidden = true;
  } catch(loadError){
    console.error('Unable to load adhesion status:', loadError);
    openContent.hidden = false;
    closedMessage.hidden = true;
    loading.hidden = true;
    error.textContent = 'Le statut des adhésions n’a pas pu être chargé. Le formulaire reste affiché.';
    error.hidden = false;
  }
}

function bindAdhesionTabs(){
  const nav = document.getElementById('adhesion-subtabs');
  if(!nav) return;
  nav.querySelectorAll('button').forEach(btn=>{
    btn.addEventListener('click', ()=>navigateToRoute(`club/adhesion/${btn.dataset.adh}`));
  });
}
 
function bindPreinscriptionForm(){
  const form = document.getElementById('preinscriptionForm');
  if(!form) return;
  const errorBox = document.getElementById('preinscription-error');
  const submitButton = form.querySelector('button[type="submit"]');
  let savedSubmission = null;
  let submitting = false;

  async function sendConfirmation(submission){
    const response = await fetch('/.netlify/functions/send-preinscription-confirmation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission),
    });
    let result;
    try{
      result = await response.json();
    } catch {
      throw new Error('Le traitement de la préinscription n’a pas pu être confirmé.');
    }
    if(typeof result.sheetSaved !== 'boolean' || typeof result.confirmationSent !== 'boolean'){
      throw new Error('La réponse du traitement de la préinscription est invalide.');
    }
    return result;
  }

  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    if(submitting) return;
    errorBox.style.display = 'none';

    if(!savedSubmission){
      const email = form.elements.namedItem('email').value.trim();
      const emailConfirm = form.elements.namedItem('emailConfirm').value.trim();
      if(email.toLowerCase() !== emailConfirm.toLowerCase()){
        errorBox.textContent = "Les deux adresses email ne correspondent pas. Merci de vérifier avant d'envoyer.";
        errorBox.style.display = 'block';
        return;
      }
    }

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = savedSubmission ? 'Finalisation de la préinscription…' : 'Envoi en cours…';

    try {
      if(!savedSubmission){
        const formData = new FormData(form);
        const submissionResponse = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams(formData),
          credentials: 'same-origin',
        });
        if(!submissionResponse.ok) throw new Error("La préinscription n’a pas pu être transmise au club.");

        savedSubmission = {
          botField: formData.get('bot-field'),
          fields: Object.fromEntries([...formData.entries()]
            .filter(([name]) => !['form-name', 'bot-field', 'emailConfirm'].includes(name))
            .map(([name, value]) => [name, String(value)])),
        };
      }

      const processingResult = await sendConfirmation(savedSubmission);
      const thankYouUrl = new URL(form.action, window.location.href);
      thankYouUrl.searchParams.set('confirmation', processingResult.confirmationSent ? 'envoyee' : 'indisponible');
      window.location.assign(thankYouUrl);
    } catch(error) {
      if(savedSubmission){
        const thankYouUrl = new URL(form.action, window.location.href);
        thankYouUrl.searchParams.set('confirmation', 'indisponible');
        window.location.assign(thankYouUrl);
        return;
      }

      errorBox.textContent = "La préinscription n’a pas pu être envoyée. Vérifiez votre connexion puis réessayez.";
      errorBox.style.display = 'block';
      submitButton.textContent = 'Envoyer ma préinscription';
      submitting = false;
      submitButton.disabled = false;
    }
  });
}

function bindContactForm(){
  const form = document.getElementById('contactForm');
  if(!form) return;
  const errorBox = document.getElementById('contact-error');
  const status = document.getElementById('contact-submit-status');
  const submitButton = form.querySelector('button[type="submit"]');
  const subjectSelect = document.getElementById('sujet');
  const customSubjectRow = document.getElementById('autre-sujet-row');
  const customSubjectInput = document.getElementById('autre-sujet');
  let submitting = false;

  const updateCustomSubjectVisibility = ()=>{
    const isCustomSubject = subjectSelect.value === 'Autre objet';
    customSubjectRow.hidden = !isCustomSubject;
    customSubjectInput.required = isCustomSubject;
    if(!isCustomSubject) customSubjectInput.setCustomValidity('');
  };
  subjectSelect.addEventListener('change', updateCustomSubjectVisibility);
  customSubjectInput.addEventListener('input', ()=>{
    customSubjectInput.setCustomValidity(
      customSubjectInput.value.trim() ? '' : 'Veuillez préciser l’objet de votre demande.'
    );
  });
  updateCustomSubjectVisibility();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if(submitting) return;

    const customSubject = customSubjectInput.value.trim();
    if(subjectSelect.value === 'Autre objet' && !customSubject){
      customSubjectInput.setCustomValidity('Veuillez préciser l’objet de votre demande.');
      form.reportValidity();
      return;
    }

    errorBox.hidden = true;
    errorBox.style.display = 'none';
    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = 'Envoi en cours…';
    status.textContent = 'Transmission de votre message et préparation de l’e-mail de confirmation…';

    try {
      const formData = new FormData(form);
      if(subjectSelect.value === 'Autre objet'){
        formData.set('sujet', customSubject);
      }
      formData.delete('autre-sujet');
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botField: String(formData.get('bot-field') || ''),
          fields: Object.fromEntries([...formData.entries()]
            .filter(([name]) => !['form-name', 'bot-field'].includes(name))
            .map(([name, value]) => [name, String(value)])),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if(!response.ok || result.sent !== true){
        throw new Error(result.error || 'La transmission du message au club a échoué.');
      }
      const confirmationSent = result.confirmationSent === true;

      const thankYouUrl = new URL(form.action, window.location.href);
      thankYouUrl.searchParams.set('confirmation', confirmationSent ? 'envoyee' : 'indisponible');
      window.location.assign(thankYouUrl);
    } catch(error) {
      console.error('Unable to submit contact form:', error);
      // Message précis renvoyé par le serveur (ex. : envoi trop rapproché), sinon message générique
      errorBox.textContent = error.message && !/fetch|network/i.test(error.message)
        ? error.message
        : "Votre message n’a pas pu être transmis. Vérifiez votre connexion puis réessayez.";
      errorBox.hidden = false;
      errorBox.style.display = 'block';
      status.textContent = 'L’envoi a échoué. Vos informations n’ont pas été transmises.';
      submitButton.textContent = 'Envoyer le message';
      submitButton.disabled = false;
      submitting = false;
    }
  });
}
 
/* ---------- 5bis. Menus déroulants "Les Équipes" / "Résultats" ---------- */
function buildDropdowns(){
  const eqDrop = document.getElementById('equipes-dropdown');
  const resDrop = document.getElementById('resultats-dropdown');
 
  CATEGORIES.forEach(cat=>{
    if(eqDrop){
      eqDrop.insertAdjacentHTML('beforeend', `<li><a href="#" data-page="equipes" data-sub="eq-${cat.id}">${cat.label}</a></li>`);
    }
  });
  if(eqDrop){
    eqDrop.insertAdjacentHTML('afterbegin', '<li><a href="#" data-page="equipes" data-sub="eq-convocations">Convocations</a></li>');
  }
 
  // Le menu "Résultats" liste les équipes suivies.
  if(resDrop){
    RESULTAT_TEAMS.forEach(team=>{
      resDrop.insertAdjacentHTML('beforeend', `<li><a href="#" data-page="resultats" data-team="${team.id}">${team.label}</a></li>`);
    });
  }
}
 
/* ---------- 5. Écouteurs génériques (data-page / data-sub / data-team) ---------- */
function bindNavLinks(){
  document.querySelectorAll('a[data-page], button[data-page]').forEach(el=>{
    if(el.dataset.navigationBound) return;
    el.dataset.navigationBound = 'true';
    el.addEventListener('click', (e)=>{
      const parentMenuItem = el.closest('.main-nav > ul > li');
      if(
        window.innerWidth <= 960 &&
        el.matches('.main-nav > ul > li > button.nav-link') &&
        parentMenuItem?.querySelector(':scope > .dropdown')
      ) return;

      e.preventDefault();
      if(el.dataset.page === 'resultats' && el.dataset.team){
        navigateToRoute(`resultats/${el.dataset.team}`);
        document.getElementById('mainNav').classList.remove('open');
        document.querySelectorAll('.main-nav li.open').forEach(li=>li.classList.remove('open'));
      } else {
        navigateToRoute(routeFromPage(el.dataset.page, el.dataset.sub || null));
      }
    });
  });
}
 
/* ---------- 6. Menus déroulants (mobile = clic, desktop = survol via CSS) ---------- */
function bindDropdowns(){
  document.querySelectorAll('.main-nav > ul > li').forEach(li=>{
    const trigger = li.querySelector(':scope > button.nav-link, :scope > a.nav-link');
    if(!trigger || !li.querySelector('.dropdown')) return;
    trigger.addEventListener('click', (e)=>{
      if(window.innerWidth <= 960){
        e.preventDefault();
        const isOpen = li.classList.contains('open');
        document.querySelectorAll('.main-nav li.open').forEach(x=>x.classList.remove('open'));
        li.classList.toggle('open', !isOpen);
      }
    });
  });
}
 
/* ---------- 7. Menu burger mobile ---------- */
function bindBurger(){
  const toggle = document.getElementById('navToggle');
  const nav = document.getElementById('mainNav');
  toggle.addEventListener('click', ()=>{
    nav.classList.toggle('open');
  });
}
 
/* ---------- 9. Sous-onglets statiques (Le Club) ---------- */
function bindStaticSubtabs(){
  document.querySelectorAll('.subtabs[data-page="club"]').forEach(nav=>{
    const pageId = nav.dataset.page;
    nav.querySelectorAll('button').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        navigateToRoute(routeFromPage(pageId, btn.dataset.target));
      });
    });
  });
}

function formatNewsDate(value){
  const date = parseNewsDate(value);
  if(!date) return value;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function parseNewsDate(value){
  if(typeof value !== 'string') return null;
  let match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let year;
  let month;
  let day;
  if(match){
    [, year, month, day] = match;
  } else {
    match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if(!match) return null;
    [, day, month, year] = match;
  }
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if(
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) return null;
  return date;
}

function renderNewsBody(body, container){
  String(body || '').split(/\n\s*\n/).forEach(paragraphText=>{
    const paragraph = document.createElement('p');
    paragraphText.split('\n').forEach((line, index)=>{
      if(index) paragraph.appendChild(document.createElement('br'));
      paragraph.appendChild(document.createTextNode(line));
    });
    if(paragraphText.trim()) container.appendChild(paragraph);
  });
}

function renderNewsArticles(articles){
  const grid = document.getElementById('news-grid');
  const detail = document.getElementById('news-article-content');
  const listView = document.getElementById('news-list-view');
  const detailView = document.getElementById('news-detail-view');
  const backButton = document.getElementById('news-back');
  if(!grid || !detail || !listView || !detailView || !backButton) return;

  grid.replaceChildren();
  articles.forEach(article=>{
    const card = document.createElement('article');
    card.className = 'news-card';
    const thumbnail = document.createElement('div');
    thumbnail.className = 'thumb';
    if(article.images?.[0]){
      const image = document.createElement('img');
      image.src = article.images[0];
      image.alt = '';
      thumbnail.appendChild(image);
    }
    const date = document.createElement('span');
    date.className = 'date';
    date.textContent = formatNewsDate(article.date);
    thumbnail.appendChild(date);

    const content = document.createElement('div');
    content.className = 'body';
    const category = document.createElement('span');
    category.className = 'tag';
    category.textContent = article.category || 'Actualité';
    const title = document.createElement('h3');
    title.textContent = article.title;
    const summary = document.createElement('p');
    summary.textContent = article.summary || '';
    const readMore = document.createElement('button');
    readMore.className = 'read-more';
    readMore.type = 'button';
    readMore.dataset.newsOpen = article.slug;
    readMore.textContent = 'Lire la suite →';
    readMore.addEventListener('click', ()=>{
      detail.replaceChildren();
      if(article.images?.length){
        const gallery = document.createElement('div');
        gallery.className = 'news-carousel';
        gallery.setAttribute('role', 'region');
        gallery.setAttribute('aria-label', `Photos de l’article : ${article.title}`);
        let currentIndex = 0;
        const image = document.createElement('img');
        image.src = article.images[0];
        image.alt = `${article.title} - photo 1 sur ${article.images.length}`;
        const enlargeButton = document.createElement('button');
        enlargeButton.className = 'news-carousel-image-button';
        enlargeButton.type = 'button';
        enlargeButton.setAttribute('aria-label', `Agrandir la photo 1 de l’article ${article.title}`);
        enlargeButton.appendChild(image);
        gallery.appendChild(enlargeButton);

        const imageDialog = document.createElement('dialog');
        imageDialog.className = 'news-image-dialog';
        imageDialog.setAttribute('aria-label', `Photo agrandie : ${article.title}`);
        const closeDialog = document.createElement('button');
        closeDialog.className = 'news-image-dialog-close';
        closeDialog.type = 'button';
        closeDialog.setAttribute('aria-label', 'Fermer la photo agrandie');
        closeDialog.textContent = '×';
        const dialogImage = document.createElement('img');
        dialogImage.alt = image.alt;
        const dialogPrevious = document.createElement('button');
        dialogPrevious.className = 'news-carousel-control previous';
        dialogPrevious.type = 'button';
        dialogPrevious.setAttribute('aria-label', 'Photo précédente');
        dialogPrevious.textContent = '‹';
        const dialogNext = document.createElement('button');
        dialogNext.className = 'news-carousel-control next';
        dialogNext.type = 'button';
        dialogNext.setAttribute('aria-label', 'Photo suivante');
        dialogNext.textContent = '›';
        const dialogCounter = document.createElement('span');
        dialogCounter.className = 'news-carousel-counter';
        dialogCounter.setAttribute('aria-live', 'polite');
        dialogCounter.textContent = `1 / ${article.images.length}`;
        dialogPrevious.hidden = article.images.length < 2;
        dialogNext.hidden = article.images.length < 2;
        dialogCounter.hidden = article.images.length < 2;
        imageDialog.append(closeDialog, dialogImage, dialogPrevious, dialogNext, dialogCounter);
        document.body.appendChild(imageDialog);

        let galleryCounter = null;
        const showImage = index=>{
          currentIndex = (index + article.images.length) % article.images.length;
          image.src = article.images[currentIndex];
          image.alt = `${article.title} - photo ${currentIndex + 1} sur ${article.images.length}`;
          enlargeButton.setAttribute('aria-label', `Agrandir la photo ${currentIndex + 1} de l’article ${article.title}`);
          dialogImage.src = image.src;
          dialogImage.alt = image.alt;
          dialogCounter.textContent = `${currentIndex + 1} / ${article.images.length}`;
          if(galleryCounter) galleryCounter.textContent = dialogCounter.textContent;
        };

        enlargeButton.addEventListener('click', ()=>{
          showImage(currentIndex);
          imageDialog.showModal();
        });
        dialogPrevious.addEventListener('click', ()=>showImage(currentIndex - 1));
        dialogNext.addEventListener('click', ()=>showImage(currentIndex + 1));
        closeDialog.addEventListener('click', ()=>imageDialog.close());
        imageDialog.addEventListener('keydown', event=>{
          if(article.images.length < 2) return;
          if(event.key === 'ArrowLeft'){
            event.preventDefault();
            showImage(currentIndex - 1);
          } else if(event.key === 'ArrowRight'){
            event.preventDefault();
            showImage(currentIndex + 1);
          }
        });
        imageDialog.addEventListener('click', event=>{
          if(event.target === imageDialog) imageDialog.close();
        });
        imageDialog.addEventListener('close', ()=>imageDialog.remove());

        const dateLabel = document.createElement('span');
        dateLabel.className = 'date';
        dateLabel.textContent = formatNewsDate(article.date);
        gallery.appendChild(dateLabel);
        if(article.images.length > 1){
          const previous = document.createElement('button');
          previous.className = 'news-carousel-control previous';
          previous.type = 'button';
          previous.setAttribute('aria-label', 'Photo précédente');
          previous.textContent = '‹';
          const next = document.createElement('button');
          next.className = 'news-carousel-control next';
          next.type = 'button';
          next.setAttribute('aria-label', 'Photo suivante');
          next.textContent = '›';
          const counter = document.createElement('span');
          counter.className = 'news-carousel-counter';
          counter.setAttribute('aria-live', 'polite');
          counter.textContent = `1 / ${article.images.length}`;
          galleryCounter = counter;

          previous.addEventListener('click', ()=>showImage(currentIndex - 1));
          next.addEventListener('click', ()=>showImage(currentIndex + 1));
          gallery.append(previous, next, counter);
        }
        detail.appendChild(gallery);
      }
      const articleBody = document.createElement('div');
      articleBody.className = 'body';
      const articleCategory = document.createElement('span');
      articleCategory.className = 'tag';
      articleCategory.textContent = article.category || 'Actualité';
      const articleTitle = document.createElement('h3');
      articleTitle.textContent = article.title;
      articleBody.append(articleCategory, articleTitle);
      renderNewsBody(article.body, articleBody);
      detail.appendChild(articleBody);
      listView.hidden = true;
      detailView.hidden = false;
      window.scrollTo({top:0, behavior:'smooth'});
    });
    content.append(category, title, summary, readMore);
    card.append(thumbnail, content);
    grid.appendChild(card);
  });

  backButton.onclick = ()=>{
    detailView.hidden = true;
    listView.hidden = false;
    window.scrollTo({top:0, behavior:'smooth'});
  };
}

async function loadNewsArticles(){
  const status = document.getElementById('news-status');
  try {
    const response = await fetch('/data/actualites.json', { cache: 'no-cache' });
    if(!response.ok) throw new Error(`Chargement des actualités impossible (${response.status}).`);
    const data = await response.json();
    if(!data || !Array.isArray(data.articles)){
      throw new Error('Le fichier des actualités a un format invalide.');
    }
    const articles = data.articles.filter(article =>
      article && typeof article.title === 'string' &&
      parseNewsDate(article.date) && typeof article.slug === 'string'
    ).map(article=>({
      ...article,
      category: typeof article.category === 'string' ? article.category : '',
      summary: typeof article.summary === 'string' ? article.summary : '',
      body: typeof article.body === 'string' ? article.body : '',
      images: (Array.isArray(article.images) ? article.images : [article.images])
        .filter(image => typeof image === 'string' && image.trim()),
    })).sort((first, second)=>parseNewsDate(second.date) - parseNewsDate(first.date));
    renderNewsArticles(articles);
    status.hidden = true;
  } catch(error) {
    console.error('Unable to load news articles:', error);
    status.textContent = 'Les actualités ne sont pas accessibles actuellement.';
    status.setAttribute('role', 'alert');
  }
}

function formatInstagramDate(value){
  const date = new Date(value);
  if(Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {day:'numeric', month:'short', year:'numeric'}).format(date);
}

function renderInstagramPosts(posts){
  const grid = document.getElementById('instagram-grid');
  if(!grid) return;
  grid.replaceChildren();

  posts.forEach(post=>{
    const card = document.createElement('article');
    card.className = 'instagram-card';
    const mediaLink = document.createElement('a');
    mediaLink.className = 'instagram-media';
    mediaLink.href = post.permalink;
    mediaLink.target = '_blank';
    mediaLink.rel = 'noopener noreferrer';
    mediaLink.setAttribute('aria-label', 'Voir cette publication sur Instagram');

    const image = document.createElement('img');
    image.src = post.mediaUrl;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    mediaLink.appendChild(image);
    if(post.mediaType === 'VIDEO'){
      const videoLabel = document.createElement('span');
      videoLabel.className = 'instagram-video-label';
      videoLabel.textContent = '▶ Vidéo';
      mediaLink.appendChild(videoLabel);
    }

    const content = document.createElement('div');
    content.className = 'instagram-card-body';
    if(post.caption){
      const caption = document.createElement('p');
      caption.textContent = post.caption;
      content.appendChild(caption);
    }
    const footer = document.createElement('div');
    footer.className = 'instagram-card-footer';
    const dateLabel = document.createElement('time');
    dateLabel.dateTime = post.timestamp;
    dateLabel.textContent = formatInstagramDate(post.timestamp);
    const postLink = document.createElement('a');
    postLink.href = post.permalink;
    postLink.target = '_blank';
    postLink.rel = 'noopener noreferrer';
    postLink.textContent = 'Voir sur Instagram ↗';
    footer.append(dateLabel, postLink);
    content.appendChild(footer);
    card.append(mediaLink, content);
    grid.appendChild(card);
  });
}

async function loadInstagramPosts(){
  const status = document.getElementById('instagram-status');
  try {
    const response = await fetch('/.netlify/functions/instagram-feed', {cache:'no-cache'});
    const data = await response.json();
    if(!response.ok){
      throw new Error(data.error || `Chargement Instagram impossible (${response.status}).`);
    }
    if(!data || !Array.isArray(data.posts)){
      throw new Error('La réponse Instagram est invalide.');
    }
    renderInstagramPosts(data.posts);
    if(data.posts.length){
      status.hidden = true;
    } else {
      status.textContent = 'Aucune publication Instagram à afficher pour le moment.';
    }
  } catch(error) {
    console.error('Unable to load Instagram posts:', error);
    status.textContent = 'Les publications Instagram ne sont pas accessibles actuellement.';
    status.setAttribute('role', 'alert');
  }
}

function bindInstagramFeed(){
  if(!document.getElementById('instagram-grid')) return;
  loadInstagramPosts();
}
 
/* ---------- Initialisation ---------- */
document.addEventListener('DOMContentLoaded', ()=>{
  loadTeamDetails();
  loadContactData();
  loadOrganigramme();
  loadDocuments();
  loadBuvetteProducts();
  loadResultats();
  loadAdhesionStatus();
  bindAdhesionTabs();
  bindPreinscriptionForm();
  bindContactForm();
  buildDropdowns();
  bindNavLinks();
  bindDropdowns();
  bindBurger();
  bindStaticSubtabs();
  bindInstagramFeed();
  window.addEventListener('popstate', renderCurrentRoute);
  renderCurrentRoute();

  document.getElementById('year').textContent = new Date().getFullYear();
});
