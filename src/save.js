const KEY = 'frontline-academy-v1';

export function defaultSave() {
  return {
    v: 3,
    level: 1,
    xpBank: 0,
    elims: 0,
    deaths: 0,
    wins: 0,
    matches: 0,
    shots: 0,
    hits: 0,
    cp: 12450,
    cash: 48320,
    mmr: 1000,
    rankedMatches: 0,
    rankedWins: 0,
    callsign: '',
    loggedIn: false,
    missions: {},
    streetJobs: {},
    intel: [],
    loadout: { primary: 'carbine', secondary: 'pistol', perk: 'lightweight', lethal: 'frag' },
    outfit: 'operator',
    vehicle: 'phantom',
    settings: { sens: 0.0034, fov: 95, volume: 0.55, invert: false },
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const data = JSON.parse(raw);
    return {
      ...defaultSave(),
      ...data,
      loadout: { ...defaultSave().loadout, ...(data.loadout || {}) },
      settings: { ...defaultSave().settings, ...(data.settings || {}) },
    };
  } catch {
    return defaultSave();
  }
}

export function writeSave(save) {
  localStorage.setItem(KEY, JSON.stringify(save));
}
