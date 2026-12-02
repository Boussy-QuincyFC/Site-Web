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

/* Compétitions pour la page Résultats : Championnat et Coupe.
   -> Ajouter une compétition = ajouter une ligne ici. */
const COMPETITIONS = [
  { id: "championnat", label: "Championnat" },
  { id: "coupe",       label: "Coupe" },
];

const RESULTAT_TEAMS = {
  championnat: [
    { id: "u14", label: "U14", division: "D3 Poule C" },
    { id: "u15F", label: "U15 F", division: "D1 Poule B" },
    { id: "u16", label: "U16", division: "D4 Poule B" },
    { id: "u18", label: "U18", division: "D2 Poule A" },
    { id: "seniorsF", label: "Séniors F", division: "D1" },
    { id: "seniors1", label: "Séniors 1", division: "D2 Poule B" },
    { id: "seniors2", label: "Séniors 2", division: "D5 Poule A" },
    { id: "veterans35", label: "Vétérans +35", division: "Vétérans D3 Poule C" },
    { id: "veterans55", label: "Vétérans +55", division: "Critérium 55 ans Poule A" },
  ],
  coupe: [
    { id: "u14", label: "U14", competition: "Coupe Essonne" },
    { id: "u16", label: "U16", competition: "Coupe Essonne" },
    { id: "seniors1", label: "Séniors 1", competition: "Coupe Essonne" },
    { id: "seniors2", label: "Séniors 2", competition: "Coupe District" },
    { id: "veterans55", label: "Vétérans +55", competition: "Coupe" },
  ],
};

const RESULTAT_TEAM_OPTIONS = Object.fromEntries(
  Object.values(RESULTAT_TEAMS).flat().map(team=>[team.id, team.label])
);
 
/* ---------- 2. Navigation principale (onglets + sous-onglets) ---------- */
function routeFromPage(pageId, subId, compId, catId){
  if(compId && catId) return `resultats/${compId}/${catId}`;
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
    const competition = COMPETITIONS[0];
    return `resultats/${competition.id}/${RESULTAT_TEAMS[competition.id][0].id}`;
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
    const competitionId = sectionId || COMPETITIONS[0].id;
    const teamId = detailId || RESULTAT_TEAMS[competitionId]?.[0]?.id;
    const competitionPanel = document.getElementById(`comp-${competitionId}`);
    const categoryPanel = document.getElementById(`res-${competitionId}-${teamId}`);
    if(!competitionPanel || !categoryPanel){
      showPage('accueil');
      return;
    }
    showPage('resultats');
    showCompPanel(competitionId);
    showCatPanel(competitionPanel, `res-${competitionId}-${teamId}`);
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

function createCoachCard(coach, teamNumber, categoryLabel){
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
  if(categoryLabel){
    const caption = document.createElement('div');
    caption.className = 'team-coach-caption';
    if(coach?.name){
      const firstName = document.createElement('p');
      firstName.className = 'team-coach-first-name';
      firstName.textContent = coach.name;
      caption.appendChild(firstName);
    }
    const name = document.createElement('p');
    name.className = 'team-coach-name team-coach-role';
    name.textContent = `Coach ${categoryLabel}`;
    caption.appendChild(name);
    card.appendChild(caption);
  } else if(coach?.name){
    const name = document.createElement('p');
    name.className = 'team-coach-name';
    name.textContent = coach.name;
    card.appendChild(name);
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
  const placeholder = document.createElement('div');
  placeholder.className = 'team-coach-portrait team-coach-portrait-empty';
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
    const resultCompetition = ['championnat', 'coupe'].find(compId =>
      RESULTAT_TEAMS[compId].some(team => team.id === resultTeamId)
    );
    const championshipTeams = cat.id === 'seniors'
      ? RESULTAT_TEAMS.championnat.filter(team => team.id === 'seniors1' || team.id === 'seniors2')
      : RESULTAT_TEAMS.championnat.filter(team => team.id === cat.id);
    const team = teamsByCategory.get(cat.id);
    const teamPhotos = team?.teamPhotos.length ? team.teamPhotos : (team?.teamPhoto ? [team.teamPhoto] : []);
    const coaches = team ? team.coaches.filter(coach => coach.name.trim()) : [];
    const teamCard = document.createElement('div');
    teamCard.className = `team-card${['u6u7', 'u8', 'u9'].includes(cat.id) ? ' team-card-foundation' : ''}`;

    if(['u6u7', 'u8', 'u9'].includes(cat.id)){
      const photoCount = Math.max(team?.teamCount || 0, teamPhotos.length);
      const teamPhotosSection = document.createElement('section');
      teamPhotosSection.className = 'team-gallery-section';
      const teamPhotosGallery = document.createElement('div');
      teamPhotosGallery.className = 'team-gallery team-gallery-teams';
      for(let index = 0; index < photoCount; index++){
        teamPhotosGallery.appendChild(createTeamPhoto(teamPhotos[index], cat.full, index + 1));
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
        const teamLabel = document.createElement('p');
        teamLabel.className = 'team-photo-card-label';
        teamLabel.textContent = `Équipe ${cat.full}`;
        teamPhotoCard.appendChild(teamLabel);
        row.append(teamPhotoCard, createCoachCard(coaches[index], index + 1, cat.full));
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
    if(resultCompetition){
      const resultsLink = document.createElement('a');
      resultsLink.className = 'btn btn-primary team-results-link';
      resultsLink.href = '#';
      resultsLink.dataset.page = 'resultats';
      resultsLink.dataset.comp = resultCompetition;
      resultsLink.dataset.cat = resultTeamId;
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
      const card = document.createElement('article');
      card.className = 'convocation-card';

      const heading = document.createElement('h4');
      heading.textContent = `Équipe ${teamIndex + 1}`;
      card.appendChild(heading);

      const matchDetails = document.createElement('dl');
      matchDetails.className = 'convocation-match';
      [
        ['Adversaire', team.opponent],
        ['Date', team.date],
        ['Lieu', team.location],
        ['Heure du rendez-vous', team.meetingTime],
        ['Heure du match', team.matchTime],
      ].forEach(([label, value])=>{
        const detail = document.createElement('div');
        const term = document.createElement('dt');
        term.textContent = label;
        const description = document.createElement('dd');
        description.textContent = value || 'À renseigner';
        detail.append(term, description);
        matchDetails.appendChild(detail);
      });
      card.appendChild(matchDetails);

      const playersSection = document.createElement('div');
      playersSection.className = 'convocation-players';
      const playersHeading = document.createElement('h5');
      playersHeading.textContent = 'Convocation';
      const playersList = document.createElement('ul');
      const players = Array.isArray(team.players)
        ? team.players.filter(player => typeof player === 'string' && player.trim())
        : [];
      (players.length ? players : ['Noms à renseigner']).forEach(player=>{
        const item = document.createElement('li');
        item.textContent = player;
        playersList.appendChild(item);
      });
      playersSection.append(playersHeading, playersList);
      card.appendChild(playersSection);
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
            (photo.photo !== undefined && photo.photo !== null && typeof photo.photo !== 'string'))
        ))) ||
      typeof category.years !== 'string' || typeof category.schedule !== 'string' ||
      !Number.isInteger(category.teamCount) || category.teamCount < 0 ||
      !Array.isArray(category.coaches) ||
      category.coaches.some(coach =>
        !coach || typeof coach.name !== 'string' ||
        (coach.photo !== undefined && coach.photo !== null && typeof coach.photo !== 'string') ||
        (coach.phone !== undefined && typeof coach.phone !== 'string')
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
    coaches: category.coaches.map(coach=>({
      ...coach,
      photo: typeof coach.photo === 'string' ? coach.photo : '',
      phone: typeof coach.phone === 'string' ? coach.phone : '',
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
        avatar.appendChild(image);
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

function validateResultats(data){
  if(!data || !Array.isArray(data.matches)){
    throw new Error('Le fichier des résultats ne contient pas de liste de matchs valide.');
  }
  const allowedCompetitions = new Set(COMPETITIONS.map(competition => competition.id));
  const allowedTeams = new Set(Object.keys(RESULTAT_TEAM_OPTIONS));
  const links = data.links === undefined ? {} : data.links;
  if(!links || typeof links !== 'object' || Array.isArray(links)){
    throw new Error('Les liens des résultats sont invalides.');
  }
  for(const [competition, teams] of Object.entries(links)){
    if(!allowedCompetitions.has(competition) || !teams || typeof teams !== 'object' || Array.isArray(teams)){
      throw new Error('Les liens des résultats contiennent une compétition invalide.');
    }
    for(const [team, teamLinks] of Object.entries(teams)){
      if(!allowedTeams.has(team) || !teamLinks || typeof teamLinks !== 'object' || Array.isArray(teamLinks)){
        throw new Error('Les liens des résultats contiennent une équipe invalide.');
      }
      for(const field of ['ranking', 'calendar']){
        const url = teamLinks[field] === undefined ? '' : teamLinks[field];
        if(typeof url !== 'string'){
          throw new Error(`Le lien ${field} de ${team} doit être une adresse web.`);
        }
        if(url){
          let parsedUrl;
          try{
            parsedUrl = new URL(url);
          } catch{
            throw new Error(`Le lien ${field} de ${team} n'est pas une adresse web valide.`);
          }
          if(!['http:', 'https:'].includes(parsedUrl.protocol)){
            throw new Error(`Le lien ${field} de ${team} doit commencer par http:// ou https://.`);
          }
        }
      }
    }
  }
  const matches = data.matches.map((match, index)=>{
    const parsedDate = typeof match?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(match.date)
      ? new Date(`${match.date}T00:00:00Z`)
      : null;
    const validDate = !match?.date || (parsedDate && !Number.isNaN(parsedDate.getTime())
      && parsedDate.toISOString().slice(0, 10) === match.date);
    if(
      !match || !allowedCompetitions.has(match.competition) || !allowedTeams.has(match.team) ||
      typeof match.round !== 'string' || !match.round.trim() ||
      !validDate || typeof match.opponent !== 'string' || !match.opponent.trim() ||
      typeof match.home !== 'boolean' ||
      !Number.isInteger(match.goalsFor) || match.goalsFor < 0 ||
      !Number.isInteger(match.goalsAgainst) || match.goalsAgainst < 0
    ){
      throw new Error(`Le match numéro ${index + 1} contient des informations invalides.`);
    }
    return match;
  });
  return {matches, links};
}

async function loadResultats(){
  const status = document.getElementById('resultats-load-status');
  try{
    const response = await fetch('/data/resultats.json');
    if(!response.ok) throw new Error(`Chargement des résultats impossible (${response.status}).`);
    const data = validateResultats(await response.json());
    buildResultats(data.matches, data.links);
    status.hidden = true;
    if(getCurrentRoute()[0] === 'resultats') renderCurrentRoute();
  } catch(error){
    console.error('Unable to load results:', error);
    status.textContent = 'Les résultats ne sont pas accessibles actuellement. Veuillez réessayer plus tard.';
    status.setAttribute('role', 'alert');
  }
}

/* ---------- 4. Génération dynamique : Résultats (Championnat / Coupe > catégories) ---------- */
function buildResultats(allMatches, allLinks){
  const compSubtabs = document.getElementById('resultats-comp-subtabs');
  const compPanels  = document.getElementById('resultats-comp-panels');
 
  COMPETITIONS.forEach((comp, ci)=>{
    // --- bouton de 1er niveau : Championnat / Coupe ---
    const compBtn = document.createElement('button');
    compBtn.textContent = comp.label;
    compBtn.dataset.target = 'comp-'+comp.id;
    if(ci===0) compBtn.classList.add('active');
    compBtn.addEventListener('click', ()=>{
      navigateToRoute(`resultats/${comp.id}/${RESULTAT_TEAMS[comp.id][0].id}`);
    });
    compSubtabs.appendChild(compBtn);
 
    // --- panneau de 1er niveau, qui contiendra son propre sous-menu de catégories ---
    const compPanel = document.createElement('div');
    compPanel.className = 'subpanel comp-panel' + (ci===0 ? ' active' : '');
    compPanel.id = 'comp-'+comp.id;
 
    const catSubtabs = document.createElement('div');
    catSubtabs.className = 'subtabs subtabs-nested';
 
    const catPanelsWrap = document.createElement('div');
 
    const configuredTeams = RESULTAT_TEAMS[comp.id];
    const additionalTeamIds = [...new Set(
      allMatches.filter(match => match.competition === comp.id).map(match => match.team)
    )].filter(teamId => !configuredTeams.some(team => team.id === teamId));
    const resultTeams = [
      ...configuredTeams,
      ...additionalTeamIds.map(teamId =>
        Object.values(RESULTAT_TEAMS).flat().find(team => team.id === teamId)
      ).filter(Boolean),
    ];
    resultTeams.forEach((cat, i)=>{
      const targetId = `res-${comp.id}-${cat.id}`;
 
      // --- bouton de 2e niveau : la catégorie (Baby Foot, U6-U7, ...) ---
      const catBtn = document.createElement('button');
      catBtn.textContent = cat.label;
      catBtn.dataset.target = targetId;
      if(i===0) catBtn.classList.add('active');
      catBtn.addEventListener('click', ()=>navigateToRoute(`resultats/${comp.id}/${cat.id}`));
      catSubtabs.appendChild(catBtn);
 
      // --- contenu des résultats pour cette catégorie, dans cette compétition ---
      const matches = allMatches.filter(match => match.competition === comp.id && match.team === cat.id);
      let v=0,n=0,d=0;
      const rows = matches.map(m=>{
        let cls='res-n', label='-';
        if(m.goalsFor>m.goalsAgainst){ cls='res-v'; label='V'; v++; }
        else if(m.goalsFor<m.goalsAgainst){ cls='res-l'; label='D'; d++; }
        else if(comp.id === 'championnat') { cls='res-d'; label='N'; n++; }
        else { label='-'; }
        return `<tr>
          <td>${escapeHTML(m.round)}</td><td>${m.date ? escapeHTML(m.date.split('-').reverse().join('/')) : '-'}</td>
          <td>${m.home ? 'Boussy-Quincy FC' : escapeHTML(m.opponent)}</td>
          <td class="score">${m.home ? m.goalsFor : m.goalsAgainst} - ${m.home ? m.goalsAgainst : m.goalsFor}</td>
          <td>${m.home ? escapeHTML(m.opponent) : 'Boussy-Quincy FC'}</td>
          <td class="${cls}">${label}</td>
        </tr>`;
      }).join('');
 
      const catPanel = document.createElement('div');
      catPanel.className = 'subpanel cat-panel' + (i===0 ? ' active' : '');
      catPanel.id = targetId;
      const mention = comp.id === 'championnat' ? cat.division : cat.competition;
      const competitionMention = mention
        ? `<span class="results-division">${mention}</span>`
        : '';
      const teamLinks = allLinks[comp.id]?.[cat.id] || {};
      const externalLinks = [
        {label: 'classement', url: teamLinks.ranking},
        {label: 'calendrier', url: teamLinks.calendar},
      ].filter(link => link.url);
      const districtLink = externalLinks.length
        ? `<p class="district-results-link">Plus de détails sur le ${externalLinks.map(link => `<a href="${escapeHTML(link.url)}" target="_blank" rel="noopener noreferrer">${link.label}</a>`).join(' et ')} de l'équipe sur le site du District de l’Essonne ↗</p>`
        : '';
      const summaryClass = comp.id === 'coupe' ? 'results-summary results-summary-cup' : 'results-summary';
      catPanel.innerHTML = `
        <h3 class="results-title">${cat.label} - ${comp.label}${competitionMention}</h3>
        <div class="${summaryClass}">
          <div class="stat"><div class="n">${v}</div><div class="l">Victoires</div></div>
          ${comp.id === 'championnat' ? `<div class="stat"><div class="n">${n}</div><div class="l">Nuls</div></div>` : ''}
          <div class="stat"><div class="n">${d}</div><div class="l">Défaites</div></div>
          <div class="stat"><div class="n">${matches.length}</div><div class="l">Matchs joués</div></div>
        </div>
        <div style="overflow-x:auto;">
          <table class="results">
            <thead><tr><th>${comp.id==='coupe' ? 'Tour' : 'Journée'}</th><th>Date</th><th>Domicile</th><th>Score</th><th>Extérieur</th><th>Résultat</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <p class="form-note">Les résultats sont mis à jour par le club au fil de la saison.</p>
        ${districtLink}`;
      catPanelsWrap.appendChild(catPanel);
    });
 
    compPanel.appendChild(catSubtabs);
    compPanel.appendChild(catPanelsWrap);
    compPanels.appendChild(compPanel);
  });
}
 
/* Bascule le niveau 1 (Championnat / Coupe) */
function showCompPanel(compId){
  const wrap = document.getElementById('resultats-comp-panels');
  wrap.querySelectorAll(':scope > .comp-panel').forEach(p=>p.classList.remove('active'));
  const target = document.getElementById('comp-'+compId);
  if(target) target.classList.add('active');
  document.getElementById('resultats-comp-subtabs').querySelectorAll('button').forEach(b=>{
    b.classList.toggle('active', b.dataset.target === 'comp-'+compId);
  });
}
 
/* Bascule le niveau 2 (la catégorie), à l'intérieur d'un panneau de compétition donné */
function showCatPanel(compPanelEl, targetId){
  compPanelEl.querySelectorAll(':scope > div > .cat-panel').forEach(p=>p.classList.remove('active'));
  const target = compPanelEl.querySelector('#'+targetId);
  if(target) target.classList.add('active');
  compPanelEl.querySelectorAll(':scope > .subtabs-nested button').forEach(b=>{
    b.classList.toggle('active', b.dataset.target === targetId);
  });
}
 
/* Permet à n'importe quel lien du site (bouton "Voir les résultats", menu...)
   d'ouvrir directement une catégorie précise, dans une compétition précise. */
function goToResultat(compId, catId){
  navigateToRoute(`resultats/${compId}/${catId}`);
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
      const submissionResponse = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(formData),
        credentials: 'same-origin',
      });
      if(!submissionResponse.ok){
        throw new Error('La transmission du message au club a échoué.');
      }

      let confirmationSent = false;
      try {
        const confirmationResponse = await fetch('/.netlify/functions/send-contact-confirmation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            botField: String(formData.get('bot-field') || ''),
            fields: Object.fromEntries([...formData.entries()]
              .filter(([name]) => !['form-name', 'bot-field'].includes(name))
              .map(([name, value]) => [name, String(value)])),
          }),
        });
        const result = await confirmationResponse.json();
        confirmationSent = confirmationResponse.ok && result.confirmationSent === true;
      } catch(error) {
        console.error('Unable to send contact confirmation:', error);
      }

      const thankYouUrl = new URL(form.action, window.location.href);
      thankYouUrl.searchParams.set('confirmation', confirmationSent ? 'envoyee' : 'indisponible');
      window.location.assign(thankYouUrl);
    } catch(error) {
      console.error('Unable to submit contact form:', error);
      errorBox.textContent = "Votre message n’a pas pu être transmis. Vérifiez votre connexion puis réessayez.";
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
 
  // Le menu "Résultats" ouvre la première équipe disponible de chaque compétition.
  if(resDrop){
    COMPETITIONS.forEach(comp=>{
      const firstTeam = RESULTAT_TEAMS[comp.id][0];
      resDrop.insertAdjacentHTML('beforeend', `<li><a href="#" data-page="resultats" data-comp="${comp.id}" data-cat="${firstTeam.id}">${comp.label}</a></li>`);
    });
  }
}
 
/* ---------- 5. Écouteurs génériques (data-page / data-sub / data-comp+data-cat) ---------- */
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
      if(el.dataset.comp && el.dataset.cat){
        navigateToRoute(`resultats/${el.dataset.comp}/${el.dataset.cat}`);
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
