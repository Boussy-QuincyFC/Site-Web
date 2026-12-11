/* =========================================================
   BQFC – Synchronisation des données de la FFF
   Lancé par la tâche planifiée Windows (scripts/fff-sync.ps1),
   depuis une connexion internet « normale » (la FFF bloque
   les serveurs de Cloudflare et de GitHub).

   Produit un seul fichier lu par la page Résultats :
     data/fff/resultats.json
   Le fichier n'est réécrit que si les données ont changé
   (sinon aucun commit n'est fait).

   Réglages : data/fff/config.json
   ========================================================= */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const API = 'https://api-dofa.fff.fr/api/';
const OUT_FILE = 'data/fff/resultats.json';
const HEADERS = {
  Accept: 'application/json, application/ld+json',
  'Accept-Language': 'fr-FR,fr;q=0.9',
  Origin: 'https://www.fff.fr',
  Referer: 'https://www.fff.fr/',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36',
};
const PAUSE_MS = 600; // pause entre deux appels, pour ménager l'API de la FFF

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let calls = 0;
const failures = [];

async function getJson(path){
  await sleep(PAUSE_MS);
  calls++;
  const url = new URL(path.replace(/^\/api\//, ''), API);
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  const text = await response.text();
  if(!response.ok){
    throw new Error(`${response.status} sur ${url.pathname}${url.search} : ${text.slice(0, 100).replace(/\s+/g, ' ')}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`réponse non JSON sur ${url.pathname}`);
  }
}

// Suit la pagination « hydra » pour récupérer tous les éléments d'une liste
async function getAll(path){
  const first = await getJson(path);
  const members = [...(first['hydra:member'] || [])];
  let next = first['hydra:view']?.['hydra:next'];
  for(let page = 0; next && page < 40; page++){
    const data = await getJson(next);
    members.push(...(data['hydra:member'] || []));
    next = data['hydra:view']?.['hydra:next'];
  }
  return members;
}

async function attempt(label, path){
  try {
    return await getAll(path);
  } catch(error) {
    failures.push(`${label} : ${error.message}`);
    return null;
  }
}

/* ---------- Mise en forme ---------- */
const UPPER_WORDS = new Set(['FC', 'F.C.', 'AS', 'US', 'CS', 'ES', 'RC', 'AC', 'SC', 'JS', 'USC', 'ASC', 'CO', 'SO', 'FCO', 'UF', 'OC', 'AJ', 'SA', 'CA', 'UA', 'ESC', 'ASL', 'USM', 'FCM', 'AAS', 'ACS', 'II', 'III']);
const LOWER_WORDS = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'sur', 'sous', 'et', 'en', 'au', 'aux', 'à']);
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const titleCase = value => clean(value).split(' ').map((word, index) => {
  const upper = word.toUpperCase();
  if(UPPER_WORDS.has(upper) || /^\d/.test(word) || /^[A-Z]\d+$/i.test(word)) return upper;
  const lower = word.toLowerCase();
  if(index > 0 && LOWER_WORDS.has(lower)) return lower;
  return lower.replace(/(^|[\-'’(/.])(\p{L})/gu, (all, sep, letter) => sep + letter.toUpperCase());
}).join(' ');
const dateOnly = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
const toInt = value => {
  if(value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
};

// Mis à true pour les équipes réglées avec "hideTeamNumbers" dans config.json
let hideTeamNumbers = false;

function teamName(side, us = false){
  const name = titleCase(side.short_name || side.short_name_federation || '');
  // « code » = rang de l'équipe dans sa catégorie (1 = équipe première, 2 = réserve…),
  // comme sur le site du District. « number » est un numéro interne de la FFF, à ne pas afficher.
  // Pour nos propres équipes, pas de numéro : l'onglet indique déjà de quelle équipe il s'agit.
  if(us || hideTeamNumbers) return name;
  const rank = side.code ?? null;
  return rank && rank > 1 ? `${name} ${rank}` : name;
}

function sideOf(side, us){
  if(!side) return null;
  return {
    name: teamName(side, us),
    clubId: side.club?.cl_no ?? null,
    logo: side.club?.logo || null,
    us,
  };
}

const RESULT_CODES = { GA: 'V', NU: 'N', PE: 'D', PP: 'D' };

function roundLabel(match){
  const journee = match.poule_journee || {};
  const name = clean(journee.name);
  if(match.competition?.type === 'CH') return `J${journee.number ?? name}`;
  if(name && !/^\d+$/.test(name)) return titleCase(name);
  return journee.number ? `Tour ${journee.number}` : '';
}

const competitionLabel = competition => titleCase(competition?.name || '');

function normalizeMatch(match, clubId, number){
  const isUs = side => side?.club?.cl_no === clubId && side?.number === number;
  const homeUs = isUs(match.home);
  const awayUs = isUs(match.away);
  if(!homeUs && !awayUs) return null;

  const home = sideOf(match.home, homeUs);
  const away = sideOf(match.away, awayUs);
  const homeScore = toInt(match.home_score);
  const awayScore = toInt(match.away_score);
  const homeForfeit = match.home_is_forfeit === 'O';
  const awayForfeit = match.away_is_forfeit === 'O';
  const homePens = toInt(match.home_nb_tir_but);
  const awayPens = toInt(match.away_nb_tir_but);

  // Résultat vu du côté de Boussy-Quincy : V, N, D ou null (pas encore joué / exempt)
  let result = null;
  const ourCode = homeUs ? match.home_resu : match.away_resu;
  if(!home || !away){
    result = null;
  } else if(homeForfeit || awayForfeit){
    const weForfeit = homeUs ? homeForfeit : awayForfeit;
    const theyForfeit = homeUs ? awayForfeit : homeForfeit;
    result = theyForfeit && !weForfeit ? 'V' : 'D';
  } else if(RESULT_CODES[ourCode]){
    result = RESULT_CODES[ourCode];
  } else if(homeScore !== null && awayScore !== null){
    const ours = homeUs ? homeScore : awayScore;
    const theirs = homeUs ? awayScore : homeScore;
    if(ours !== theirs) result = ours > theirs ? 'V' : 'D';
    else if(homePens !== null && awayPens !== null && homePens !== awayPens){
      result = (homeUs ? homePens > awayPens : awayPens > homePens) ? 'V' : 'D';
    } else result = 'N';
  }

  const terrain = match.terrain ? {
    name: titleCase(match.terrain.name),
    address: titleCase(match.terrain.address),
    zip: clean(match.terrain.zip_code),
    city: titleCase(match.terrain.city),
    surface: clean(match.terrain.libelle_surface),
  } : null;

  return {
    id: match.ma_no,
    competitionId: match.competition?.cp_no ?? null,
    competition: competitionLabel(match.competition),
    type: match.competition?.type === 'CH' ? 'championnat' : 'coupe',
    round: roundLabel(match),
    roundNumber: match.poule_journee?.number ?? null,
    date: dateOnly(match.date),
    initialDate: dateOnly(match.initial_date),
    time: /^\d{1,2}H\d{2}$/i.test(match.time || '') ? match.time.toUpperCase().replace('H', 'h') : null,
    postponed: /report/i.test(match.status_label || '') || (!match.date && !!match.initial_date),
    exempt: !home || !away,
    home,
    away,
    homeScore,
    awayScore,
    homePens,
    awayPens,
    homeForfeit,
    awayForfeit,
    played: result !== null,
    result,
    terrain,
  };
}

function normalizeStandings(rows, logos, clubId, number){
  if(!rows?.length) return null;
  // Pour chaque équipe, on garde la ligne de la journée la plus récente
  const latest = new Map();
  for(const row of rows){
    const key = `${row.equipe?.club?.cl_no}-${row.equipe?.number}`;
    const previous = latest.get(key);
    if(!previous || (row.cj_no ?? 0) > (previous.cj_no ?? 0)) latest.set(key, row);
  }
  const list = [...latest.values()].map(row => {
    const goalsFor = toInt(row.goals_for_count) ?? 0;
    const goalsAgainst = toInt(row.goals_against_count) ?? 0;
    const us = row.equipe?.club?.cl_no === clubId && row.equipe?.number === number;
    return {
      rank: toInt(row.rank),
      name: teamName(row.equipe || {}, us),
      clubId: row.equipe?.club?.cl_no ?? null,
      logo: logos.get(row.equipe?.club?.cl_no) || null,
      us,
      points: toInt(row.point_count) ?? 0,
      played: toInt(row.total_games_count) ?? 0,
      won: toInt(row.won_games_count) ?? 0,
      drawn: toInt(row.draw_games_count) ?? 0,
      lost: toInt(row.lost_games_count) ?? 0,
      forfeits: toInt(row.forfeits_games_count) ?? 0,
      penaltyPoints: toInt(row.penalty_point_count) ?? 0,
      goalsFor,
      goalsAgainst,
      goalDiff: goalsFor - goalsAgainst, // l'écart fourni par la FFF n'est pas fiable
      excluded: !!row.is_forfait,
    };
  }).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999) || b.points - a.points);
  const reference = [...latest.values()].sort((a, b) => (b.cj_no ?? 0) - (a.cj_no ?? 0))[0];
  return {
    journee: reference?.cj_no ?? null,
    date: dateOnly(reference?.date),
    poule: titleCase(reference?.poule?.name || ''),
    rows: list,
  };
}

/* ---------- Programme principal ---------- */
const config = JSON.parse(await readFile('data/fff/config.json', 'utf8'));
const clubId = config.clubId;
const now = new Date();
const season = config.season || (now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1);
const seasonStart = `${season}-07-01`;

const equipes = await attempt('liste des équipes', `clubs/${clubId}/equipes`);
if(!equipes){
  console.error('Impossible de récupérer la liste des équipes :\n' + failures.join('\n'));
  process.exit(1);
}

const output = { season, clubId, teams: {} };

// Annuaire des clubs rencontrés (nom + logo), proposé dans le CMS pour les convocations
const clubDirectory = new Map();
const engagedCompetitions = new Map(); // compétitions de nos équipes : cp_no -> nom
const fetchedPoules = new Set();       // poules dont on a déjà lu tous les matchs
function noteClubs(list){
  for(const raw of list || []){
    for(const side of [raw.home, raw.away]){
      const id = side?.club?.cl_no;
      if(!id || id === clubId || clubDirectory.has(id)) continue;
      const name = titleCase(side.short_name || side.short_name_federation || '');
      if(name) clubDirectory.set(id, { id, name, logo: side.club.logo || '' });
    }
  }
}

for(const team of config.teams){
  hideTeamNumbers = team.hideTeamNumbers === true;
  const fffTeam = equipes.find(t => t.category_code === team.category && t.number === team.number);
  if(!fffTeam){
    failures.push(`${team.label} : équipe ${team.category} n°${team.number} introuvable dans la liste de la FFF`);
  }

  const matches = new Map();
  const addMatches = list => {
    noteClubs(list);
    for(const raw of list || []){
      const match = normalizeMatch(raw, clubId, team.number);
      if(match) matches.set(match.id, match);
    }
  };

  // Engagements connus de la FFF + éventuels engagements ajoutés à la main dans config.json
  const engagements = [
    ...(fffTeam?.engagements || []).map(e => ({
      cp: e.competition?.cp_no,
      type: e.competition?.type,
      name: e.competition?.name,
      phase: e.phase?.number,
      poule: e.poule?.stage_number,
      eliminated: e.en_elimine === 'O',
    })),
    ...(team.extraEngagements || []),
  ].filter(e => e.cp && e.phase && e.poule);

  // Résultats et calendrier de l'équipe, toutes compétitions confondues.
  // Ils servent aussi à découvrir les championnats que la FFF ne rattache pas
  // à l'équipe dans sa liste (cas des Vétérans +35 : « Vétérans D3 »).
  const teamMatches = [
    ...(await attempt(`${team.label} (résultats)`, `clubs/${clubId}/equipes/${team.number}/resultat`) || []),
    ...(await attempt(`${team.label} (calendrier)`, `clubs/${clubId}/equipes/${team.number}/calendrier?ma_dat%5Bafter%5D=${seasonStart}`) || []),
  ];
  addMatches(teamMatches);
  for(const raw of teamMatches){
    const cp = raw.competition?.cp_no;
    const phase = raw.phase?.number;
    const poule = raw.poule?.stage_number;
    if(cp && phase && poule && !engagements.some(e => e.cp === cp && e.phase === phase && e.poule === poule)){
      engagements.push({ cp, type: raw.competition.type, name: raw.competition.name, phase, poule, eliminated: false });
    }
  }

  for(const e of engagements) engagedCompetitions.set(e.cp, e.name || String(e.cp));

  const competitions = [];
  let standings = null;

  for(const engagement of engagements){
    const base = `compets/${engagement.cp}/phases/${engagement.phase}/poules/${engagement.poule}`;
    const label = `${team.label} – ${engagement.name || engagement.cp}`;
    if(engagement.type === 'CH'){
      // Championnat : tous les matchs de la poule (pour les logos des adversaires) + classement
      const pouleMatches = await attempt(`${label} (matchs)`, `${base}/matchs`);
      if(pouleMatches) fetchedPoules.add(`${engagement.cp}-${engagement.phase}-${engagement.poule}`);
      addMatches(pouleMatches);
      const logos = new Map();
      for(const m of pouleMatches || []){
        for(const side of [m.home, m.away]){
          if(side?.club?.cl_no && side.club.logo) logos.set(side.club.cl_no, side.club.logo);
        }
      }
      const rows = await attempt(`${label} (classement)`, `${base}/classement_journees`);
      const table = normalizeStandings(rows, logos, clubId, team.number);
      if(table && !standings){
        standings = { competitionId: engagement.cp, competition: competitionLabel({ name: engagement.name }), ...table };
      }
    } else {
      addMatches(await attempt(`${label} (matchs)`, `${base}/matchs?clNo=${clubId}`));
    }
    if(!competitions.some(c => c.id === engagement.cp)) competitions.push({
      id: engagement.cp,
      name: competitionLabel({ name: engagement.name }),
      type: engagement.type === 'CH' ? 'championnat' : 'coupe',
      eliminated: !!engagement.eliminated,
    });
  }

  // Compétitions apparues seulement via les matchs
  for(const match of matches.values()){
    if(match.competitionId && !competitions.some(c => c.id === match.competitionId)){
      competitions.push({ id: match.competitionId, name: match.competition, type: match.type, eliminated: false });
    }
  }

  const sorted = [...matches.values()].sort((a, b) =>
    (a.date || a.initialDate || '9999').localeCompare(b.date || b.initialDate || '9999') ||
    (a.roundNumber ?? 0) - (b.roundNumber ?? 0)
  );

  output.teams[team.key] = {
    label: team.label,
    districtUrl: `https://epreuves.fff.fr/competition/club/${config.affiliation}-${config.clubSlug}/equipe/${season}_${clubId}_${team.category}_${team.number}`,
    competitions: competitions.sort((a, b) => (a.type === 'championnat' ? 0 : 1) - (b.type === 'championnat' ? 0 : 1)),
    standings,
    matches: sorted,
  };
}

let previous = null;
try { previous = JSON.parse(await readFile(OUT_FILE, 'utf8')); } catch {}

// Si une équipe n'a rien reçu cette fois-ci (coupure, refus…), on garde ses anciennes données
if(previous?.teams && previous.season === season){ // jamais d'une saison sur l'autre
  for(const [key, team] of Object.entries(output.teams)){
    const old = previous.teams[key];
    if(old && !team.matches.length && !team.standings && (old.matches?.length || old.standings)){
      output.teams[key] = old;
      failures.push(`${team.label} : aucune donnée reçue, anciennes données conservées`);
    }
  }
}

// On n'écrit le fichier que si les données ont réellement changé
const { updatedAt: _ignored, ...previousData } = previous || {};
if(JSON.stringify(previousData) !== JSON.stringify(output)){
  await mkdir('data/fff', { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify({ updatedAt: now.toISOString(), ...output }, null, 2) + '\n', 'utf8');
  console.log(`Données mises à jour dans ${OUT_FILE}.`);
} else {
  console.log('Aucun changement depuis la dernière synchronisation.');
}

// ---------- Annuaire des clubs (liste déroulante du CMS des convocations) ----------
// Une fois par jour, on lit TOUTES les poules des compétitions où le club est engagé
// (et celles des équipes non affichées, ex. U13) : on récupère ainsi la plupart des
// clubs de l'Essonne avec leur logo. Le reste du temps, on ne fait rien de plus.
const STAMP_FILE = join(homedir(), '.bqfc-annuaire-clubs.txt');
const today = now.toISOString().slice(0, 10);
let lastScan = '';
try { lastScan = (await readFile(STAMP_FILE, 'utf8')).trim(); } catch {}
if(lastScan !== today || process.argv.includes('--annuaire')){
  for(const fffTeam of equipes){
    for(const e of fffTeam.engagements || []){
      if(e.competition?.cp_no) engagedCompetitions.set(e.competition.cp_no, e.competition.name || String(e.competition.cp_no));
    }
  }
  let scanned = 0;
  for(const [cp, name] of engagedCompetitions){
    let detail = null;
    try { detail = await getJson(`compets/${cp}`); } catch(error) { failures.push(`Annuaire (${name}) : ${error.message}`); continue; }
    for(const phase of detail?.phases || []){
      for(const group of phase.groups || []){
        const key = `${cp}-${phase.number}-${group.stage_number}`;
        if(fetchedPoules.has(key)) continue;
        fetchedPoules.add(key);
        noteClubs(await attempt(`Annuaire (${name}, poule ${group.stage_number})`, `compets/${cp}/phases/${phase.number}/poules/${group.stage_number}/matchs`));
        scanned++;
      }
    }
  }
  await writeFile(STAMP_FILE, today, 'utf8');
  console.log(`Annuaire : ${scanned} poules lues dans ${engagedCompetitions.size} compétitions.`);
}

// Annuaire des clubs : on complète l'ancien (un club déjà connu n'est jamais retiré)
const CLUBS_FILE = 'data/fff/clubs.json';
let previousClubs = [];
try { previousClubs = JSON.parse(await readFile(CLUBS_FILE, 'utf8')).clubs || []; } catch {}
for(const club of previousClubs){
  if(club?.id && !clubDirectory.has(club.id)) clubDirectory.set(club.id, club);
}
const clubs = [...clubDirectory.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
if(JSON.stringify(clubs) !== JSON.stringify(previousClubs)){
  await writeFile(CLUBS_FILE, JSON.stringify({ clubs }, null, 2) + '\n', 'utf8');
  console.log(`Annuaire des clubs mis à jour : ${clubs.length} clubs.`);
}

console.log(`${calls} appels à l'API de la FFF.`);
for(const team of Object.values(output.teams)){
  console.log(`- ${team.label.padEnd(14)} ${String(team.matches.length).padStart(3)} matchs, classement : ${team.standings ? 'oui' : 'non'}`);
}
if(failures.length){
  console.log(`\n${failures.length} élément(s) non récupéré(s) :\n- ` + failures.join('\n- '));
}
