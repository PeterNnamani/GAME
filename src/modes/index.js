/** Playable match modes — local / AI simulations only. No online claims. */

export const COMBAT_MODES = [
  'tdm',
  'dom',
  'snd',
  'extract',
  'coop',
  'survival',
  'empire',
  'pursuit',
  'ranked',
];

/** Modes Quick Play may roll into (excludes ranked / streets / campaign / range). */
export const QUICK_POOL = [
  'tdm',
  'dom',
  'snd',
  'extract',
  'coop',
  'survival',
  'empire',
  'pursuit',
];

export const MODE_TITLES = {
  tdm: 'TEAM DEATHMATCH',
  dom: 'DOMINATION',
  quick: 'QUICK PLAY',
  ranked: 'RANKED (LOCAL)',
  snd: 'SEARCH AND DESTROY',
  extract: 'EXTRACTION',
  coop: 'COOPERATIVE OPS',
  survival: 'SURVIVAL',
  empire: 'CRIMINAL EMPIRE',
  pursuit: 'POLICE PURSUIT',
  campaign: 'STORY CAMPAIGN',
  streets: 'OPEN STREETS',
  range: 'FIRING RANGE',
};

export const MODE_BLURBS = {
  tdm: 'First to 30. Six minutes. Local AI fireteam vs opposition. Scorestreaks at 3, 5, and 7.',
  dom: 'Flags A, B, and C score every second. Local AI. Neutralizations do not win the round.',
  quick: 'Instant random local match from the combat playlist. Not online matchmaking.',
  ranked: 'Local ranked ladder. Stricter TDM rules against AI. Your MMR is stored in save — not online.',
  snd: 'Plant the charge at the marked site, or wipe the defense. No respawns. Local AI.',
  extract: 'Fight to the extract beacon and hold it under fire. Timer pressure. Local AI.',
  coop: 'You plus AI allies clear objective waves. Local co-op simulation — not networked.',
  survival: 'Wave survival on District Yard. One life. Reach wave 8 to win. Local AI.',
  empire: 'Territory control — capture and hold sites for empire score. Local AI crews.',
  pursuit: 'Wanted chase. Evade or outlast police AI and reach the evade point. Local simulation.',
};

export const RANKED = {
  scoreLimit: 20,
  timeLimit: 240,
  kFactor: 32,
  baseMmr: 1000,
};

export function pickQuickMode() {
  return QUICK_POOL[Math.floor(Math.random() * QUICK_POOL.length)];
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
  return mode === 'dom' || mode === 'empire' || mode === 'snd';
}

export function isCombatScoreMode(mode) {
  return mode === 'tdm' || mode === 'ranked';
}

export function mapKindForMode(mode) {
  if (mode === 'range') return 'range';
  if (mode === 'streets') return 'city';
  return 'yard';
}
