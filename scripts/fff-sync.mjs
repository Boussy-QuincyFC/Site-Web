/* =========================================================
   BQFC – Synchronisation des données de la FFF
   Exécuté par GitHub Actions (.github/workflows/fff.yml).
   Étape 1 : récupère les données brutes dans data/fff/raw/
   (calendriers, résultats, classements de chaque équipe suivie).
   ========================================================= */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

// Deux adresses possibles de l'API : on garde la première qui répond
const API_HOSTS = ['https://api-dofa.fff.fr/api/', 'https://api-dofa.prd-aws.fff.fr/api/'];
let apiIndex = 0;
const OUT = 'data/fff/raw';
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

async function getJsonFrom(api, path){
  await sleep(PAUSE_MS);
  calls++;
  const response = await fetch(new URL(path, api), { headers: HEADERS, signal: AbortSignal.timeout(20000) });
  const text = await response.text();
  const extract = text.slice(0, 120).replace(/\s+/g, ' ');
  if(!response.ok) throw Object.assign(new Error(`${response.status} sur ${new URL(path, api).host}/${path} : ${extract}`), {status: response.status});
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error(`réponse non JSON sur ${new URL(path, api).host}/${path} : ${extract}`), {status: 0});
  }
}

async function getJson(path){
  try {
    return await getJsonFrom(API_HOSTS[apiIndex], path);
  } catch(error) {
    // Refus du pare-feu : on bascule une fois pour toutes sur l'autre adresse
    if(apiIndex === 0 && (error.status === 403 || error.status === 0)){
      console.log(`Adresse principale refusée (${error.message.slice(0, 60)}…), essai de l'adresse de secours.`);
      apiIndex = 1;
      return getJsonFrom(API_HOSTS[apiIndex], path);
    }
    throw error;
  }
}

// Suit la pagination « hydra » pour récupérer toutes les pages d'une liste
async function getAll(path){
  const first = await getJson(path);
  const members = [...(first['hydra:member'] || [])];
  let next = first['hydra:view']?.['hydra:next'];
  for(let page = 0; next && page < 30; page++){
    const data = await getJson(next.replace(/^\/api\//, ''));
    members.push(...(data['hydra:member'] || []));
    next = data['hydra:view']?.['hydra:next'];
  }
  return { ...first, 'hydra:member': members };
}

async function save(name, data){
  await writeFile(`${OUT}/${name}.json`, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

async function attempt(name, path, { all = false } = {}){
  try {
    const data = all ? await getAll(path) : await getJson(path);
    await save(name, data);
    return data;
  } catch(error) {
    failures.push(`${name} : ${error.message}`);
    return null;
  }
}

const config = JSON.parse(await readFile('data/fff/config.json', 'utf8'));
await mkdir(OUT, { recursive: true });

const equipes = await attempt('equipes', `clubs/${config.clubId}/equipes`);
if(!equipes){
  console.error('Impossible de récupérer la liste des équipes :\n' + failures.join('\n'));
  process.exit(1);
}

for(const team of config.teams){
  const fffTeam = equipes['hydra:member'].find(t => t.category_code === team.category && t.number === team.number);
  if(!fffTeam){
    failures.push(`${team.key} : équipe ${team.category} n°${team.number} introuvable dans la liste de la FFF`);
    continue;
  }
  // Calendrier et résultats de l'équipe, toutes compétitions confondues
  await attempt(`${team.key}-calendrier`, `clubs/${config.clubId}/equipes/${team.number}/calendrier`, { all: true });
  await attempt(`${team.key}-resultat`, `clubs/${config.clubId}/equipes/${team.number}/resultat`, { all: true });

  // Pour chaque compétition : classement (championnat) et matchs de la poule
  for(const engagement of fffTeam.engagements || []){
    const cp = engagement.competition?.cp_no;
    const phase = engagement.phase?.number;
    const poule = engagement.poule?.stage_number;
    if(!cp || !phase || !poule) continue;
    const base = `compets/${cp}/phases/${phase}/poules/${poule}`;
    if(engagement.competition.type === 'CH'){
      await attempt(`${team.key}-${cp}-classement`, `${base}/classement_journees`, { all: true });
    }
    await attempt(`${team.key}-${cp}-matchs`, `${base}/matchs`, { all: true });
  }
}

console.log(`${calls} appels à l'API de la FFF, adresse utilisée : ${API_HOSTS[apiIndex]}`);
if(failures.length){
  console.log(`\n${failures.length} élément(s) non récupéré(s) :\n- ` + failures.join('\n- '));
}
