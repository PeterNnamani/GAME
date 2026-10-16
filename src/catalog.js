export const WEAPONS = {
  carbine: {
    id: 'carbine',
    name: 'M4 PLATFORM',
    slot: 'primary',
    className: 'Assault Rifle',
    unlock: 1,
    damage: 28,
    head: 1.85,
    rpm: 700,
    mag: 30,
    reserve: 90,
    reload: 2.15,
    spread: 0.018,
    adsSpread: 0.0032,
    range: 38,
    recoil: 0.011,
    auto: true,
    weight: 1,
    lesson: 'The carbine is the general-purpose rifle. Past 30 meters, fire 3-round bursts so the cone stays on the torso.',
  },
  smg: {
    id: 'smg',
    name: 'MPX-9',
    slot: 'primary',
    className: 'SMG',
    unlock: 3,
    damage: 20,
    head: 1.7,
    rpm: 920,
    mag: 32,
    reserve: 96,
    reload: 1.75,
    spread: 0.028,
    adsSpread: 0.008,
    range: 16,
    recoil: 0.0075,
    auto: true,
    weight: 1.04,
    lesson: 'An SMG wins rooms and loses streets. If the target is past 20 meters, you are holding the wrong tool.',
  },
  dmr: {
    id: 'dmr',
    name: 'MK14 EBR',
    slot: 'primary',
    className: 'Marksman',
    unlock: 6,
    damage: 58,
    head: 1.9,
    rpm: 200,
    mag: 10,
    reserve: 40,
    reload: 2.45,
    spread: 0.012,
    adsSpread: 0.0006,
    range: 70,
    recoil: 0.028,
    auto: false,
    weight: 0.96,
    lesson: 'One aimed shot beats a magazine dumped down a lane. Use the marksman rifle to hold an angle, not to rush a doorway.',
  },
  lmg: {
    id: 'lmg',
    name: 'M249 SAW',
    slot: 'primary',
    className: 'Light Machine Gun',
    unlock: 10,
    damage: 26,
    head: 1.6,
    rpm: 760,
    mag: 75,
    reserve: 150,
    reload: 3.6,
    spread: 0.024,
    adsSpread: 0.006,
    range: 42,
    recoil: 0.009,
    auto: true,
    weight: 0.84,
    lesson: 'The LMG holds a lane. It is a poor tool for entering a room. Plant, fire, and let the magazine do the pinning.',
  },
  pistol: {
    id: 'pistol',
    name: 'GLOCK 19',
    slot: 'secondary',
    className: 'Sidearm',
    unlock: 1,
    damage: 34,
    head: 1.8,
    rpm: 420,
    mag: 15,
    reserve: 45,
    reload: 1.45,
    spread: 0.02,
    adsSpread: 0.005,
    range: 22,
    recoil: 0.018,
    auto: false,
    weight: 1.06,
    lesson: 'The pistol is a finish weapon. Inside 8 meters, switching to it is faster than reloading the rifle.',
  },
};

export const PERKS = {
  lightweight: {
    id: 'lightweight',
    name: 'LIGHTWEIGHT',
    unlock: 1,
    sprint: 1.14,
    reload: 1,
    flinch: 1,
    scavenger: false,
    blurb: 'You cross the open gap faster. Speed is for moving between cover, not for standing in the street.',
  },
  quickhands: {
    id: 'quickhands',
    name: 'QUICK HANDS',
    unlock: 2,
    sprint: 1,
    reload: 0.72,
    flinch: 1,
    scavenger: false,
    blurb: 'Faster reloads. The habit that matters: reload behind hard cover, not in the doorway you just won.',
  },
  scavenger: {
    id: 'scavenger',
    name: 'SCAVENGER',
    unlock: 4,
    sprint: 1,
    reload: 1,
    flinch: 1,
    scavenger: true,
    blurb: 'Neutralizations refill reserve ammo. You can stay in the fight longer if your shots are actually landing.',
  },
  focus: {
    id: 'focus',
    name: 'FOCUS',
    unlock: 8,
    sprint: 1,
    reload: 1,
    flinch: 0.4,
    scavenger: false,
    blurb: 'Less flinch when you are tagged. It helps you finish a duel. It does not make standing in the open safe.',
  },
};

export const LETHALS = {
  frag: {
    id: 'frag',
    name: 'TRAINING FRAG',
    unlock: 1,
    blurb: 'Blast radius is 6 meters. Cooking is disabled at the academy. Throw, then break line of sight with the landing point.',
  },
  none: {
    id: 'none',
    name: 'NO LETHAL',
    unlock: 1,
    blurb: 'Empty lethal slot. Some drills are cleaner when you are only accountable for your rifle.',
  },
};

export const OUTFITS = {
  operator: {
    id: 'operator',
    name: 'OPERATOR BLACK',
    unlock: 1,
    blurb: 'Standard underworld kit. Matte black plates, low profile, ready for the penthouse or the alley.',
    colors: { torso: '#1a1d22', vest: '#0e1014', pants: '#12151a', accent: '#e11d2e', hair: '#1a120c', skin: '#c68642' },
  },
  crimson: {
    id: 'crimson',
    name: 'CRIMSON KING',
    unlock: 1,
    blurb: 'Blood-red street royalty. You own the lobby look — and the room notices when you walk in.',
    colors: { torso: '#6e1c1c', vest: '#3a0e0e', pants: '#141414', accent: '#d6b25e', hair: '#0e0e0e', skin: '#8d5524' },
  },
  olive: {
    id: 'olive',
    name: 'TACTICAL OLIVE',
    unlock: 2,
    blurb: 'Military cuts over street boots. Soft silhouette for night ops, hard edges when the rifles come out.',
    colors: { torso: '#2a3a2c', vest: '#1c281c', pants: '#1a2218', accent: '#8dcc7a', hair: '#3a2414', skin: '#e0ac69' },
  },
  ghost: {
    id: 'ghost',
    name: 'GHOST WHITE',
    unlock: 4,
    blurb: 'High-contrast winter kit. Clean lines, cold mirror floor reflections, pure intimidation.',
    colors: { torso: '#d8d2c8', vest: '#9a948c', pants: '#2c3138', accent: '#8eb6ff', hair: '#f1c27d', skin: '#ffdbac' },
  },
  gold: {
    id: 'gold',
    name: 'CHAIN ELITE',
    unlock: 6,
    blurb: 'Luxury underworld drip. Gold hardware on black silk — penthouse terrace energy.',
    colors: { torso: '#151515', vest: '#0a0a0a', pants: '#1a1408', accent: '#d6b25e', hair: '#1a120c', skin: '#c68642' },
  },
  midnight: {
    id: 'midnight',
    name: 'MIDNIGHT BLUE',
    unlock: 8,
    blurb: 'Coastal dusk palette. Blue-black layers that vanish against the skyline after sundown.',
    colors: { torso: '#152033', vest: '#0c1422', pants: '#101820', accent: '#4a7cff', hair: '#0e0e0e', skin: '#4a2912' },
  },
};

export const VEHICLES = {
  phantom: {
    id: 'phantom',
    name: 'PHANTOM GT',
    className: 'Supercar',
    unlock: 1,
    speed: 96,
    armor: 42,
    handling: 88,
    color: '#0a0a0c',
    accent: '#e11d2e',
    blurb: 'Lobby showpiece. Carbon black, red lamps, wet-stone reflections. Built to arrive loud and leave faster.',
  },
  nighthawk: {
    id: 'nighthawk',
    name: 'NIGHTHAWK SUV',
    className: 'Armored SUV',
    unlock: 1,
    speed: 72,
    armor: 86,
    handling: 64,
    color: '#1a1e24',
    accent: '#d6b25e',
    blurb: 'Bullet-kissed luxury haul. Holds the crew, shrugs small arms, and still clears the coastal freeway.',
  },
  runner: {
    id: 'runner',
    name: 'STREET RUNNER',
    className: 'Tuner',
    unlock: 3,
    speed: 90,
    armor: 38,
    handling: 94,
    color: '#6e1c1c',
    accent: '#ff5a42',
    blurb: 'Alleys and docks. Tight wheelbase, loud pipes, perfect for jack-and-deliver overnight runs.',
  },
  barge: {
    id: 'barge',
    name: 'DOCK BARGE VAN',
    className: 'Utility',
    unlock: 5,
    speed: 58,
    armor: 78,
    handling: 48,
    color: '#2c3138',
    accent: '#8dcc7a',
    blurb: 'Workhorse for cargo jobs. Slow to heat up, hard to stop once it is rolling through the yards.',
  },
  specter: {
    id: 'specter',
    name: 'SPECTER COUPE',
    className: 'Grand Tourer',
    unlock: 8,
    speed: 84,
    armor: 55,
    handling: 80,
    color: '#152033',
    accent: '#8eb6ff',
    blurb: 'Quiet money. Long hood, soft roar, built for dusk skyline cruises between wars.',
  },
};

export const MISSIONS = [
  {
    id: 'contact',
    index: '01',
    name: 'CONTACT DRILL',
    enemy: 6,
    ally: 2,
    respawn: false,
    time: 240,
    need: 0,
    briefing:
      'Opposition is holding the north compound. Your fireteam owns the south buildings. Clear the yard. Expose yourself only to shoot, and only from one angle at a time.',
    lesson:
      'If you can be shot from more angles than you can watch, you are in the open. Move from one piece of hard cover to the next.',
    objectives: [{ type: 'clear', text: 'Neutralize the contact force' }],
    intel: 'lanes',
  },
  {
    id: 'flank',
    index: '02',
    name: 'WEST FLANK',
    enemy: 5,
    ally: 2,
    respawn: false,
    time: 240,
    need: 0,
    briefing:
      'The center lane is watched. Do not walk up the middle just because it is the shortest line. Reach the west warehouse, then clear what remains from that angle.',
    lesson:
      'A flank is a new angle, not a sprint through the open. Arrive at the warehouse alive, then shoot.',
    objectives: [
      { type: 'reach', x: -32, z: 0, radius: 3.4, text: 'Reach the west warehouse' },
      { type: 'clear', text: 'Clear the remaining opposition' },
    ],
    intel: 'flank',
  },
  {
    id: 'hold',
    index: '03',
    name: 'HOLD THE YARD',
    enemy: 4,
    ally: 2,
    respawn: true,
    time: 120,
    need: 8,
    briefing:
      'Waves will push from the north for two minutes. You need 8 of your own neutralizations. Allies will distract. They will not win the drill for you. Reload behind cover between pushes.',
    lesson:
      'A defense fails when everyone reloads at the same time. Finish the burst, drop behind cover, reload, then retake the same angle or a new one.',
    objectives: [{ type: 'elims', count: 8, text: 'Neutralize 8 hostiles before time expires' }],
    intel: 'waves',
  },
  {
    id: 'breach',
    index: '04',
    name: 'COMPOUND BREACH',
    enemy: 7,
    ally: 2,
    respawn: false,
    time: 270,
    need: 0,
    briefing:
      'Hard entry on the north compound. Clear every hostile. No respawns — each life is the drill. Use your fireteam as bait, not as a crutch.',
    lesson:
      'Entry is not a sprint. Breach from cover, take the first room, then expand. Dying on the threshold teaches nothing but greed.',
    objectives: [{ type: 'clear', text: 'Clear the compound force' }],
    intel: 'lanes',
  },
  {
    id: 'courier',
    index: '05',
    name: 'COURIER LANE',
    enemy: 5,
    ally: 1,
    respawn: false,
    time: 210,
    need: 0,
    briefing:
      'Reach the east warehouse marker through contested lanes, then clear what remains. The marker is the job — fights on the way are optional tax.',
    lesson:
      'Objectives create routes. If the marker is east, do not invent a north tour. Move with purpose.',
    objectives: [
      { type: 'reach', x: 30, z: 0, radius: 3.6, text: 'Reach the east warehouse' },
      { type: 'clear', text: 'Clear remaining opposition' },
    ],
    intel: 'flank',
  },
  {
    id: 'nightwatch',
    index: '06',
    name: 'NIGHTWATCH',
    enemy: 5,
    ally: 2,
    respawn: true,
    time: 150,
    need: 10,
    briefing:
      'Night drill. Hold the yard for two and a half minutes. You need 10 personal neutralizations while waves recycle.',
    lesson:
      'Night or day, the same rule: after you shoot, the yard knows where you are. Relocate or die in place.',
    objectives: [{ type: 'elims', count: 10, text: 'Neutralize 10 hostiles before time expires' }],
    intel: 'waves',
  },
  {
    id: 'crossfire',
    index: '07',
    name: 'CROSSFIRE DRILL',
    enemy: 6,
    ally: 2,
    respawn: false,
    time: 240,
    need: 0,
    briefing:
      'Opposition owns both flanks. Clear the yard without walking the open center. Use buildings as doors, not decoration.',
    lesson:
      'Crossfire is two angles that both see you. Fix one angle at a time. Never gift both.',
    objectives: [{ type: 'clear', text: 'Neutralize the crossfire force' }],
    intel: 'lanes',
  },
  {
    id: 'exfil',
    index: '08',
    name: 'EXFIL MARK',
    enemy: 6,
    ally: 2,
    respawn: false,
    time: 200,
    need: 0,
    briefing:
      'Fight to the north extract marker, then clear remaining hostiles. The mark is your ticket out — standing in the open celebrating is how you stay.',
    lesson:
      'Extraction is not the end of threat. Arrive, clear, then leave the angle that can still see you.',
    objectives: [
      { type: 'reach', x: 0, z: -28, radius: 3.8, text: 'Reach the north extract mark' },
      { type: 'clear', text: 'Clear remaining hostiles' },
    ],
    intel: 'flank',
  },
];

export const INTEL = [
  {
    id: 'cover',
    title: 'Hard cover',
    unlock: 'start',
    body: 'Cover stops the round. Concealment only hides you. The concrete barriers and building walls in District Yard stop rounds. Smoke, shadows, and bushes are not on this range — if you can see them, their round can reach you.',
  },
  {
    id: 'pings',
    title: 'Shot pings',
    unlock: 'start',
    body: 'Firing reveals you. Enemy shots appear as red pings on your minimap for a short window. A UAV shows them continuously. The same rule applies to you: a long spray tells the whole yard where you are standing.',
  },
  {
    id: 'reload',
    title: 'Reload windows',
    unlock: 'start',
    body: 'A reload is a moment you cannot fight. Step off the angle, reload, then re-peek. If someone is inside 8 meters and your rifle is empty, the sidearm is the faster choice.',
  },
  {
    id: 'blast',
    title: 'Blast radius',
    unlock: 'start',
    body: 'The training frag reaches 6 meters and does not arm in your hand. Throw it onto a surface you can leave. If you can still see the landing point when it goes off, you are probably inside the radius.',
  },
  {
    id: 'lanes',
    title: 'Angles and lanes',
    unlock: 'mission:contact',
    body: 'District Yard is three lanes with windows between them. Before you cross a gap, name the places that can see that gap. If you cannot name them, you are guessing.',
  },
  {
    id: 'flank',
    title: 'Flanking',
    unlock: 'mission:flank',
    body: 'The west warehouse door faces the center, but the approach from the south alley is quieter than the main road. Arrive, stop, then clear. Running through the door is how you donate the angle back.',
  },
  {
    id: 'waves',
    title: 'Holding a line',
    unlock: 'mission:hold',
    body: 'Waves punish greed. After a neutralization, assume the next shooter already heard it. Change stance or change cover before the next one arrives.',
  },
  {
    id: 'flags',
    title: 'Objectives over kills',
    unlock: 'mode:dom',
    body: 'Domination scores from flags, not from your streak. A flag you cannot see from cover is a flag you will lose. Take one, set up on it, then look at the next.',
  },
  {
    id: 'streaks',
    title: 'Scorestreaks',
    unlock: 'mode:tdm',
    body: 'Three neutralizations without dying brings a UAV. Five refills ammunition. Seven arms an airstrike on X. Dying hands the streak back. The streak is a reward for staying alive, not a reason to chase.',
  },
  {
    id: 'zero',
    title: 'Sight picture',
    unlock: 'mode:range',
    body: 'The reticle is a promise about where the next rounds will go. Hipfire is wide. Aiming down sights shrinks it. Moving, jumping, and spraying make it lie. On the range, call the distance before you fire.',
  },
];

export const DEATH_TIPS = [
  'You were tagged. Before you respawn, name the angle that saw you.',
  'Reload behind cover. A doorway is not cover.',
  'If two directions can see you, you only control one of them.',
  'Gunfire is a beacon. After you shoot, move.',
  'The sidearm exists so an empty rifle is not a death sentence inside a room.',
  'Crouching behind the low barriers hides your chest. Standing back up to spray gives it back.',
  'Chasing a low target through the open is how a second shooter finds you.',
  'Spawn, then move to cover. Standing on the spawn flag is not a plan.',
];

export const MODE_LESSONS = {
  tdm: 'Team elimination against local AI. First side to 30, or the higher score when time expires. Gunfire pings the minimap. A UAV shows the rest.',
  dom: 'Three flags against local AI. Stand in the ring to capture. Each flag your side holds scores every second. Kills do not win this mode. Flags do.',
  quick: 'Instant local playlist roll. One random combat mode launches against AI. This is not online matchmaking.',
  ranked: 'Local ranked ladder stored in your save. Stricter team elimination (first to 20, four minutes) against AI. MMR moves after the match — not a live online rank.',
  snd: 'Search and Destroy vs local AI. Plant the charge at the marked site and protect it, or wipe the defense. No respawns.',
  extract: 'Reach the extract beacon and hold it under fire. Local AI pressure and a hard timer. Survive the hold to win.',
  coop: 'Cooperative operations: you plus AI allies clear successive waves. Local simulation — not networked multiplayer.',
  survival: 'Wave survival on District Yard. One life. Reach wave 8 against local AI to win.',
  empire: 'Criminal Empire territory control. Capture and hold sites for empire score against local AI crews.',
  pursuit: 'Police Pursuit wanted chase. Evade meter, aggressive police AI, and an evade point. Local simulation — not online.',
  campaign: 'Story campaign drills on District Yard. Sequential missions with real objectives and lessons.',
  range: 'This is a live range with simulated rounds. The bench is the firing line. Call your distance, then fire. Press F at the panel to start a pop-up drill.',
  streets: 'Third-person open streets. Phone calls open a briefing before the mission activates. Complete objectives for rewards, then keep exploring. Traffic brakes when you close in; F jacks the car. Garage vehicle stats change how it drives.',
};

export function rankFor(level) {
  const table = [
    [1, 'RECRUIT'],
    [2, 'CADET'],
    [4, 'PRIVATE'],
    [6, 'SPECIALIST'],
    [8, 'CORPORAL'],
    [11, 'SERGEANT'],
    [14, 'STAFF SERGEANT'],
    [18, 'OPERATOR'],
    [22, 'VETERAN'],
    [28, 'WARDEN'],
  ];
  let name = 'RECRUIT';
  for (const [lv, title] of table) if (level >= lv) name = title;
  return name;
}

export function xpToAdvance(level) {
  return 420 + (level - 1) * 160;
}

export function grantXp(save, amount) {
  save.xpBank = (save.xpBank || 0) + amount;
  const start = save.level;
  let guard = 0;
  while (save.level < 30 && save.xpBank >= xpToAdvance(save.level) && guard < 12) {
    save.xpBank -= xpToAdvance(save.level);
    save.level += 1;
    guard += 1;
  }
  return save.level - start;
}

export function coachReport(stats) {
  const acc = stats.shots > 0 ? stats.hits / stats.shots : 0;
  if (stats.shots > 12 && acc < 0.2) {
    return 'Accuracy was under 20%. The reticle was not on the target when the round left. Aim, fire a short burst, then get off the angle. Holding the trigger turns the cone into a guess.';
  }
  if (stats.deaths >= 6 && stats.deaths > stats.elims) {
    return 'You were neutralized more often than you scored. That pattern is usually open ground or a re-peek of the same angle. Move to a new piece of cover after you shoot.';
  }
  if (stats.friendlyLocks >= 3) {
    return 'You flagged several friendlies. Blue helmets are your fireteam. If the name reads FRIENDLY, the shot is already a mistake.';
  }
  if ((stats.streakMax || 0) < 3 && stats.elims >= 5) {
    return 'You scored in separate lives and never built a streak. After a neutralization, relocate before you reload. Staying on the same angle gives the next shooter a free duel.';
  }
  if (acc >= 0.38 && stats.deaths <= Math.max(2, stats.elims / 2)) {
    return 'Strong drill. Your shots were on the picture and you were not giving lives away. Next session, take an objective or a flank route before you look for another fight.';
  }
  return 'Review the lane you died in. Name the cover you should have used, then run it again. The yard does not change. Your route can.';
}

export function missionUnlocked(save, mission, index) {
  if (index === 0) return true;
  const prev = MISSIONS[index - 1];
  return save.missions?.[prev.id] === 'win';
}

export function intelUnlocked(save, entry) {
  if (entry.unlock === 'start') return true;
  return (save.intel || []).includes(entry.id);
}
