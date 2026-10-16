/** Playable match modes — local / AI simulations only. No online claims. */
import { PLAY_MAPS, getMap, mapsForMode } from '../catalog/maps.js';

export { PLAY_MAPS, getMap, mapsForMode };

/**
 * status:
 * - playable: full local loop works
 * - scaffold: rules + HUD stubs; expandable
 * - planned: catalogue / locked UI only
 */
export const MODE_CATALOGUE = [
  {
    id: 'tdm',
    title: 'TEAM DEATHMATCH',
    blurb: 'Eliminate opponents and reach the score limit.',
    difference: 'Fast, straightforward combat.',
    teams: 'Military vs cartel',
    icon: 'skull',
    tags: ['6v6', 'TDM'],
    status: 'playable',
    priority: true,
  },
  {
    id: 'dom',
    title: 'DOMINATION',
    blurb: 'Capture and hold three objectives.',
    difference: 'Teams must control territory.',
    teams: 'Military vs cartel',
    icon: 'shield',
    tags: ['6v6', 'DOM'],
    status: 'playable',
    priority: true,
  },
  {
    id: 'snd',
    title: 'SEARCH & DESTROY',
    blurb: 'Plant or disarm a fictional objective device.',
    difference: 'Limited lives and tactical rounds.',
    teams: 'Attackers vs defenders',
    icon: 'bomb',
    tags: ['6v6', 'S&D'],
    status: 'playable',
    priority: true,
  },
  {
    id: 'hardpoint',
    title: 'HARDPOINT',
    blurb: 'Control a rotating objective zone.',
    difference: 'Constant repositioning and coordinated pushes.',
    teams: 'Military vs cartel',
    icon: 'star',
    tags: ['6v6', 'HP'],
    playAs: 'empire',
    status: 'playable',
    priority: true,
  },
  {
    id: 'extract',
    title: 'EXTRACTION',
    blurb: 'Secure an objective and reach an extraction point.',
    difference: 'Teams balance combat, time, and survival.',
    teams: 'Two competing squads',
    icon: 'heli',
    tags: ['6v6', 'XT'],
    status: 'playable',
    priority: true,
  },
  {
    id: 'convoy',
    title: 'CONVOY ASSAULT',
    blurb: 'Escort or intercept a moving convoy.',
    difference: 'Combat across connected road sections.',
    teams: 'Military vs cartel',
    icon: 'truck',
    tags: ['6v6', 'CV'],
    status: 'scaffold',
    priority: true,
  },
  {
    id: 'infil',
    title: 'INFILTRATION',
    blurb: 'Enter a secured facility and complete objectives.',
    difference: 'Indoor combat, multiple routes, coordinated teams.',
    teams: 'Attackers vs defenders',
    icon: 'door',
    tags: ['6v6', 'INF'],
    status: 'scaffold',
    priority: true,
  },
  {
    id: 'hostage',
    title: 'HOSTAGE RESCUE',
    blurb: 'Rescue AI hostages while defenders try to stop them.',
    difference: 'Rescue objectives and civilian safety matter.',
    teams: 'Rescue team vs cartel',
    icon: 'shield',
    tags: ['6v6', 'HR'],
    status: 'scaffold',
    priority: true,
  },
  {
    id: 'kc',
    title: 'KILL CONFIRMED',
    blurb: 'Eliminate opponents and collect their identification tags.',
    difference: 'Kills alone do not guarantee points.',
    teams: 'Military vs cartel',
    icon: 'skull',
    tags: ['6v6', 'KC'],
    status: 'planned',
    priority: false,
  },
  {
    id: 'hq',
    title: 'HEADQUARTERS',
    blurb: 'Capture and defend a designated position.',
    difference: 'The defending team must hold its ground.',
    teams: 'Military vs cartel',
    icon: 'star',
    tags: ['6v6', 'HQ'],
    status: 'planned',
    priority: false,
  },
  {
    id: 'territory',
    title: 'TERRITORY WAR',
    blurb: 'Capture and retain several neighbourhood zones.',
    difference: 'Larger maps, multiple objectives, vehicle support.',
    teams: 'Military vs cartel',
    icon: 'shield',
    tags: ['12v12', 'TW'],
    status: 'planned',
    priority: false,
  },
  {
    id: 'survival',
    title: 'SURVIVAL',
    blurb: 'Survive increasingly difficult enemy waves.',
    difference: 'Resource management and escalating pressure.',
    teams: 'Players vs AI',
    icon: 'skull',
    tags: ['PVE'],
    status: 'playable',
    priority: false,
  },
  {
    id: 'br',
    title: 'BATTLE ROYALE',
    blurb: 'Be the last surviving player or squad.',
    difference: 'Large map, shrinking safe zone, scavenging.',
    teams: 'Multiple squads',
    icon: 'skull',
    tags: ['BR'],
    status: 'planned',
    priority: false,
  },
  {
    id: 'gunfight',
    title: 'GUNFIGHT',
    blurb: 'Win short rounds with restricted loadouts.',
    difference: 'Fast tactical engagements.',
    teams: 'Two small teams',
    icon: 'skull',
    tags: ['2v2', 'GF'],
    status: 'planned',
    priority: false,
  },
  {
    id: 'arms',
    title: 'ARMS RACE',
    blurb: 'Progress through a sequence of weapon challenges.',
    difference: 'Players must adapt as equipment changes.',
    teams: 'Military vs cartel',
    icon: 'skull',
    tags: ['6v6', 'AR'],
    status: 'planned',
    priority: false,
  },
];

export const COMBAT_MODES = [
  'tdm',
  'dom',
  'snd',
  'extract',
  'hardpoint',
  'empire',
  'convoy',
  'infil',
  'hostage',
  'coop',
  'survival',
  'pursuit',
  'ranked',
];

/** Modes Quick Play may roll into (playable only). */
export const QUICK_POOL = ['tdm', 'dom', 'snd', 'extract', 'empire', 'survival'];

export const MODE_TITLES = Object.fromEntries([
  ...MODE_CATALOGUE.map((m) => [m.id, m.title]),
  ['quick', 'QUICK PLAY'],
  ['ranked', 'RANKED'],
  ['coop', 'COOPERATIVE OPS'],
  ['empire', 'HARDPOINT'],
  ['pursuit', 'POLICE PURSUIT'],
  ['campaign', 'STORY CAMPAIGN'],
  ['streets', 'OPEN STREETS'],
  ['operations', 'OPERATIONS'],
  ['range', 'FIRING RANGE'],
]);

/** Play-page playlist (UI). Includes priority modes + quick/ranked. */
export const PLAY_MODES = [
  {
    id: 'quick',
    title: 'QUICK PLAY',
    blurb: 'Random playable mode • Fast match.',
    icon: 'skull',
    tags: ['6v6', 'TDM', 'DOM', 'HP', 'S&D'],
    status: 'playable',
  },
  ...MODE_CATALOGUE.filter((m) => m.priority || m.status === 'playable').map((m) => ({
    id: m.id,
    title: m.title,
    blurb: m.blurb,
    icon: m.icon,
    tags: m.tags,
    playAs: m.playAs,
    status: m.status,
    locked: m.status === 'planned',
  })),
  {
    id: 'coop',
    title: 'COOPERATIVE OPS',
    blurb: 'Clear waves with AI allies.',
    icon: 'squad',
    tags: ['PVE'],
    status: 'playable',
  },
  {
    id: 'ranked',
    title: 'RANKED',
    blurb: 'Competitive rules on selected modes. Local MMR.',
    icon: 'rank',
    lockedLevel: 30,
    tags: ['RANKED'],
    status: 'playable',
  },
];

export const POPULAR_MODES = ['tdm', 'dom', 'snd', 'hardpoint', 'extract'];

export const MODE_BLURBS = {
  tdm: 'First to 30. Six minutes. Local AI fireteam vs opposition. Scorestreaks at 3, 5, and 7.',
  dom: 'Flags A, B, and C score every second. Five minutes. Local AI.',
  quick: 'Instant random local match from the combat playlist. Not online matchmaking.',
  ranked: 'Local ranked ladder. Selected modes with competitive rules. MMR stored in save — not online.',
  snd: 'Plant the charge at the marked site, or wipe the defense. Five minutes. Local AI.',
  extract: 'Fight to the extract beacon and hold it under fire. Five minutes. Local AI.',
  hardpoint: 'Rotating hardpoint zone. Hold for score. Local AI.',
  empire: 'Rotating hardpoint / territory control. Five minutes. Local AI.',
  convoy: 'Escort or stop the moving convoy along the road spine. Scaffold rules. Local AI.',
  infil: 'Breach the facility marker and hold the objective room. Scaffold rules. Local AI.',
  hostage: 'Reach hostages and extract them before defenders wipe the rescue. Scaffold rules.',
  coop: 'You plus AI allies clear objective waves. Six minutes. Local co-op — not networked.',
  survival: 'Wave survival. Eight minutes. Reach wave 8 to win. Local AI.',
  pursuit: 'Wanted chase. Evade or outlast police AI. Five minutes. Local simulation.',
  kc: 'Collect dog tags to score. Planned — not yet playable.',
  hq: 'Capture and defend HQ. Planned — not yet playable.',
  territory: 'Multi-neighbourhood control. Planned — not yet playable.',
  br: 'Last squad standing. Planned — not yet playable.',
  gunfight: 'Short rounds, restricted loadouts. Planned — not yet playable.',
  arms: 'Weapon progression race. Planned — not yet playable.',
  streets: 'Open world for 30 minutes. Die and you respawn. Phone jobs, cars, keep exploring.',
  operations: 'Structured military ops — arrests, raids, rescues. Separate from quick TDM.',
  campaign: 'The Fall of Black Meridian — story chapters unlock in order.',
};

export const RANKED = {
  scoreLimit: 20,
  timeLimit: 300,
  kFactor: 32,
  baseMmr: 1000,
  /** Ranked initially uses these playable modes with competitive rules. */
  modePool: ['tdm', 'dom', 'snd', 'hardpoint'],
};

export const RANKED_MODES = RANKED.modePool;

export function pickQuickMode() {
  return QUICK_POOL[Math.floor(Math.random() * QUICK_POOL.length)];
}

export function resolvePlayMode(id) {
  const entry = PLAY_MODES.find((m) => m.id === id) || MODE_CATALOGUE.find((m) => m.id === id);
  if (!entry) return id;
  if (entry.status === 'planned') return null;
  return entry.playAs || entry.id;
}

export function expectedScore(mmr, opp) {
  return 1 / (1 + 10 ** ((opp - mmr) / 400));
}

/** Local ELO update. Result: win | loss | draw. */
export function applyRankedMmr(save, result) {
  const mmr = Number.isFinite(save.mmr) ? save.mmr : RANKED.baseMmr;
  const opp = mmr + (result === 'win' ? -40 : result === 'loss' ? 40 : 0);
  const score = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
  const next = Math.round(mmr + RANKED.kFactor * (score - expectedScore(mmr, opp)));
  const clamped = Math.max(200, Math.min(3000, next));
  const delta = clamped - mmr;
  save.mmr = clamped;
  save.rankedMatches = (save.rankedMatches || 0) + 1;
  if (result === 'win') save.rankedWins = (save.rankedWins || 0) + 1;
  return { mmr: clamped, delta, previous: mmr };
}

export function usesYardFlags(mode) {
  return mode === 'dom' || mode === 'empire' || mode === 'snd' || mode === 'hardpoint';
}

export function isCombatScoreMode(mode) {
  return mode === 'tdm' || mode === 'ranked';
}

export function mapKindForMode(mode) {
  if (mode === 'range') return 'range';
  if (mode === 'streets' || mode === 'operations') return 'city';
  if (mode === 'convoy') return 'city';
  return 'yard';
}

export function modeStatus(id) {
  const m = MODE_CATALOGUE.find((x) => x.id === id) || PLAY_MODES.find((x) => x.id === id);
  return m?.status || 'playable';
}
