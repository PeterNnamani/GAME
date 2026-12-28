const KEY = 'frontline-academy-v1';

export function defaultSave() {
  return {
    v: 4,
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
    campaignChapter: 1,
    campaignDone: {},
    notifSeen: false,
    intel: [],
    loadout: {
      primary: 'carbine',
      secondary: 'pistol',
      melee: 'knife',
      perk: 'lightweight',
      perk2: 'quickhands',
      perk3: 'scavenger',
      lethal: 'frag',
      tactical: 'smoke',
      bombs: 3,
    },
    loadoutSlot: 0,
    loadoutCategory: 'primary',
    outfit: 'operator',
    characterId: 'quaternius-viper',
    appearance: {
      face: 'face_a',
      hair: 'cap_black',
      top: 'vest_black',
      pants: 'cargo_dark',
      footwear: 'boot_combat',
      accessory: 'mask_skull',
    },
    playMinutes: 0,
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
      appearance: { ...defaultSave().appearance, ...(data.appearance || {}) },
      settings: { ...defaultSave().settings, ...(data.settings || {}) },
    };
  } catch {
    return defaultSave();
  }
}

export function writeSave(save) {
  localStorage.setItem(KEY, JSON.stringify(save));
}
