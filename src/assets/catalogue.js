/**
 * Central asset catalogue for WARZONE UNDERWORLD.
 * Paths are relative to the site root (Vite `public/`).
 * status: ready | temporary | missing
 */

/** @typedef {'ready' | 'temporary' | 'missing'} AssetStatus */

/**
 * @typedef {object} AssetEntry
 * @property {string} id
 * @property {string} [filename]
 * @property {string} path
 * @property {string} source
 * @property {string} licence
 * @property {number} [scale]
 * @property {string[]} dependencies
 * @property {string} intendedUse
 * @property {AssetStatus} status
 * @property {string} [notes]
 * @property {{ idle?: string[], walk?: string[], run?: string[] }} [clipHints]
 * @property {{ yaw?: number, matchYaw?: number, y?: number, pitch?: number, roll?: number }} [fit]
 */

const CLIP_HUMANOID = {
  // Exact standing idle first — never lead with substring that matches aim_crouch_idle.
  // Quaternius CharacterArmature uses Idle / Idle_Neutral (often prefixed CharacterArmature|).
  idle: ['idle_neutral', 'Idle_Neutral', 'idle', 'Idle', 'ready_idle', 'standing', 'Standing'],
  walk: ['walk', 'Walk', 'walking', 'locomotion'],
  run: ['run', 'Run', 'sprint', 'Sprint'],
};

/** @type {Record<string, AssetEntry>} */
export const ASSET_CATALOGUE = {
  'char-quaternius-viper': {
    id: 'char-quaternius-viper',
    filename: 'QuaterniusViper.glb',
    path: 'models/characters/QuaterniusViper.glb',
    source: 'Quaternius Ultimate Modular Women — Soldier preset (via Poly Pizza / Quaternius CC0 pack)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Default military operator (lobby + in-match)',
    status: 'ready',
    notes: 'Low-poly military humanoid with human head + uniform. Not photoreal / warzone-styled.',
    clipHints: CLIP_HUMANOID,
    // Faces +Z in bind pose; lobby yaw 0 faces the lens. Match adds π (−Z forward).
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-jackal': {
    id: 'char-quaternius-jackal',
    filename: 'QuaterniusJackal.glb',
    path: 'models/characters/QuaterniusJackal.glb',
    source: 'Quaternius Ultimate Modular Women — Punk preset (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Alternate operator skin',
    status: 'ready',
    notes: 'Distinct silhouette from Viper; still Quaternius modular humanoid.',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-bamen-soldier': {
    id: 'char-bamen-soldier',
    filename: 'BamenSoldier.glb',
    path: 'models/characters/BamenSoldier.glb',
    source: 'BAMEN — FREE [Military Soldier] RIGGED on Sketchfab',
    licence: 'CC-BY-4.0 — attribution required (see BamenSoldier.LICENSE.md)',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Male military operator option',
    status: 'ready',
    notes: 'Animated CC-BY military soldier. Attribution: BAMEN.',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-swat': {
    id: 'char-quaternius-swat',
    filename: 'QuaterniusSwat.glb',
    path: 'models/characters/QuaterniusSwat.glb',
    source: 'Quaternius Ultimate Modular Men — SWAT (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'SWAT / CQB military operator',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-ranger': {
    id: 'char-quaternius-ranger',
    filename: 'QuaterniusRanger.glb',
    path: 'models/characters/QuaterniusRanger.glb',
    source: 'Quaternius Ultimate Modular Men — Adventurer (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Field ranger / recon operator',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-pathfinder': {
    id: 'char-quaternius-pathfinder',
    filename: 'QuaterniusPathfinder.glb',
    path: 'models/characters/QuaterniusPathfinder.glb',
    source: 'Quaternius Ultimate Modular Women — Adventurer (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Pathfinder / scout operator',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-reaper': {
    id: 'char-quaternius-reaper',
    filename: 'QuaterniusReaper.glb',
    path: 'models/characters/QuaterniusReaper.glb',
    source: 'Quaternius Ultimate Modular Men — Punk (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Street / black-ops infiltrator',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-agent': {
    id: 'char-quaternius-agent',
    filename: 'QuaterniusAgent.glb',
    path: 'models/characters/QuaterniusAgent.glb',
    source: 'Quaternius Ultimate Modular Men — Suit (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Undercover military agent',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-shadow': {
    id: 'char-quaternius-shadow',
    filename: 'QuaterniusShadow.glb',
    path: 'models/characters/QuaterniusShadow.glb',
    source: 'Quaternius Ultimate Modular Women — Suit (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Covert ops / shadow agent',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-liaison': {
    id: 'char-quaternius-liaison',
    filename: 'QuaterniusLiaison.glb',
    path: 'models/characters/QuaterniusLiaison.glb',
    source: 'Quaternius Ultimate Modular Women — Formal (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Military liaison / intel officer',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-spectre': {
    id: 'char-quaternius-spectre',
    filename: 'QuaterniusSpectre.glb',
    path: 'models/characters/QuaterniusSpectre.glb',
    source: 'Quaternius Ultimate Modular Women — SciFi (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Advanced / exo-lite operator',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-hazmat': {
    id: 'char-quaternius-hazmat',
    filename: 'QuaterniusHazmat.glb',
    path: 'models/characters/QuaterniusHazmat.glb',
    source: 'Quaternius Ultimate Modular Men — Spacesuit (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'CBRN / hazmat military specialist',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'char-quaternius-sapper': {
    id: 'char-quaternius-sapper',
    filename: 'QuaterniusSapper.glb',
    path: 'models/characters/QuaterniusSapper.glb',
    source: 'Quaternius Ultimate Modular Men — Worker (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils'],
    intendedUse: 'Combat engineer / sapper',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'lobby-operator': {
    id: 'lobby-operator',
    filename: 'QuaterniusViper.glb',
    path: 'models/characters/QuaterniusViper.glb',
    source: 'Quaternius Ultimate Modular Women — Soldier (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils', 'src/lobbyShowcase.js'],
    intendedUse: 'Lobby turntable (alias of char-quaternius-viper)',
    status: 'ready',
    notes: 'CesiumMan retained on disk as legacy sample only.',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'in-match-operator': {
    id: 'in-match-operator',
    filename: 'QuaterniusViper.glb',
    path: 'models/characters/QuaterniusViper.glb',
    source: 'Quaternius Ultimate Modular Women — Soldier (CC0)',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader', 'SkeletonUtils', 'src/matchCharacter.js'],
    intendedUse: 'In-match player mesh',
    status: 'ready',
    clipHints: CLIP_HUMANOID,
    fit: { yaw: 0, y: 0 },
  },
  'in-match-human': {
    id: 'in-match-human',
    path: 'src/humans.js (procedural)',
    source: 'procedural Three.js geometry',
    licence: 'original code',
    scale: 1,
    dependencies: ['src/realism.js'],
    intendedUse: 'Procedural fallback + NPC/bot meshes',
    status: 'temporary',
    notes: 'Player prefers Quaternius/BAMEN GLB; bots still use createHuman.',
  },
  'vehicle-kenney-sedan': {
    id: 'vehicle-kenney-sedan',
    filename: 'KenneySedan.glb',
    path: 'models/vehicles/KenneySedan.glb',
    source: 'Kenney Car Kit — sedan.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Civilian sedan',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-sedan-sports': {
    id: 'vehicle-kenney-sedan-sports',
    filename: 'KenneySedanSports.glb',
    path: 'models/vehicles/KenneySedanSports.glb',
    source: 'Kenney Car Kit — sedan-sports.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Sports coupe / sedan',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-suv': {
    id: 'vehicle-kenney-suv',
    filename: 'KenneySUV.glb',
    path: 'models/vehicles/KenneySUV.glb',
    source: 'Kenney Car Kit — suv.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'SUV',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-suv-luxury': {
    id: 'vehicle-kenney-suv-luxury',
    filename: 'KenneySUVLuxury.glb',
    path: 'models/vehicles/KenneySUVLuxury.glb',
    source: 'Kenney Car Kit — suv-luxury.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Luxury / armored SUV look',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-truck': {
    id: 'vehicle-kenney-truck',
    filename: 'KenneyTruck.glb',
    path: 'models/vehicles/KenneyTruck.glb',
    source: 'Kenney Car Kit — truck.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Truck / military transport stand-in',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-van': {
    id: 'vehicle-kenney-van',
    filename: 'KenneyVan.glb',
    path: 'models/vehicles/KenneyVan.glb',
    source: 'Kenney Car Kit — van.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Cargo van',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-police': {
    id: 'vehicle-kenney-police',
    filename: 'KenneyPolice.glb',
    path: 'models/vehicles/KenneyPolice.glb',
    source: 'Kenney Car Kit — police.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Police interceptor',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-race': {
    id: 'vehicle-kenney-race',
    filename: 'KenneyRace.glb',
    path: 'models/vehicles/KenneyRace.glb',
    source: 'Kenney Car Kit — race.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Sports / race car',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-hatchback': {
    id: 'vehicle-kenney-hatchback',
    filename: 'KenneyHatchbackSports.glb',
    path: 'models/vehicles/KenneyHatchbackSports.glb',
    source: 'Kenney Car Kit — hatchback-sports.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Hatchback sports',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-kenney-taxi': {
    id: 'vehicle-kenney-taxi',
    filename: 'KenneyTaxi.glb',
    path: 'models/vehicles/KenneyTaxi.glb',
    source: 'Kenney Car Kit — taxi.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Taxi / civilian traffic',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-gltf': {
    id: 'vehicle-gltf',
    filename: 'CesiumMilkTruck.glb',
    path: 'models/vehicles/CesiumMilkTruck.glb',
    source: 'Khronos glTF-Sample-Assets — CesiumMilkTruck (© 2017 Cesium)',
    licence: 'CC-BY-4.0 (Cesium trademark/logo excluded)',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Legacy / traffic fallback sample',
    status: 'ready',
    notes: 'Kept for CC-BY sample; garage prefers Kenney CC0 set.',
    fit: { yaw: 0, y: 0 },
  },
  'vehicle-procedural': {
    id: 'vehicle-procedural',
    path: 'src/city.js createTrafficCar (procedural)',
    source: 'procedural Three.js geometry',
    licence: 'original code',
    scale: 1,
    dependencies: ['src/realism.js'],
    intendedUse: 'Fallback / motorcycle / helicopter / traffic',
    status: 'temporary',
  },
  'weapon-assault-rifle': {
    id: 'weapon-assault-rifle',
    filename: 'AssaultRifle.glb',
    path: 'models/weapons/AssaultRifle.glb',
    source: 'Quaternius via Poly Pizza — Assault Rifle',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Carbine / M4A1',
    status: 'ready',
    fit: { yaw: 0, pitch: 0, y: 0 },
  },
  'weapon-ak74': {
    id: 'weapon-ak74',
    filename: 'AK74.glb',
    path: 'models/weapons/AK74.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Assault Rifle-fpLucho45C',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'AK-47 catalogue mesh',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-scarl': {
    id: 'weapon-scarl',
    filename: 'SCARL.glb',
    path: 'models/weapons/SCARL.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Assault Rifle-Bgvuu4CUMV',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'SCAR-H catalogue mesh',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-mp5': {
    id: 'weapon-mp5',
    filename: 'MP5.glb',
    path: 'models/weapons/MP5.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Submachine Gun',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'MP5 / SMG',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-m24': {
    id: 'weapon-m24',
    filename: 'M24.glb',
    path: 'models/weapons/M24.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Sniper Rifle-ASOMZIErq3',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'DMR / MK14 stand-in',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-awm': {
    id: 'weapon-awm',
    filename: 'AWM.glb',
    path: 'models/weapons/AWM.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Sniper Rifle-i65hEldsw6',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'KAR98 / bolt sniper stand-in',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-m3a1': {
    id: 'weapon-m3a1',
    filename: 'M3A1.glb',
    path: 'models/weapons/M3A1.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Submachine Gun-nsP3JukU73',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'LMG temporary stand-in (no dedicated LMG GLB yet)',
    status: 'temporary',
    notes: 'Mapped to LMG until a licensed LMG mesh is added.',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-vss': {
    id: 'weapon-vss',
    filename: 'VSS.glb',
    path: 'models/weapons/VSS.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Sniper Rifle.glb',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Extra marksman silhouette',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-p226': {
    id: 'weapon-p226',
    filename: 'P226.glb',
    path: 'models/weapons/P226.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Pistol-J3i9KDQ3kt',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Glock / sidearm',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-m1911': {
    id: 'weapon-m1911',
    filename: 'M1911.glb',
    path: 'models/weapons/M1911.glb',
    source: 'Quaternius Ultimate Guns Pack (CC0) — Pistol-Z7aOjJu583',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Desert Eagle / heavy pistol stand-in',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-gltf': {
    id: 'weapon-gltf',
    filename: 'AssaultRifle.glb',
    path: 'models/weapons/AssaultRifle.glb',
    source: 'Quaternius via Poly Pizza',
    licence: 'CC0-1.0',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Legacy default weapon alias',
    status: 'ready',
    fit: { yaw: 0, y: 0 },
  },
  'weapon-procedural': {
    id: 'weapon-procedural',
    path: 'src/realism.js createWorldGun / buildDetailedViewmodel',
    source: 'procedural Three.js geometry',
    licence: 'original code',
    scale: 1,
    dependencies: ['src/realism.js'],
    intendedUse: 'Fallback + knife / RPG (no GLB yet)',
    status: 'temporary',
  },
  'environment-gltf': {
    id: 'environment-gltf',
    path: 'models/environments/',
    source: 'TBD — licensed environment props / tiles',
    licence: 'TBD',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Open-world / arena set dressing',
    status: 'missing',
  },
};

/** Character skins / models the lobby and in-match player can switch between. */
export const CHARACTER_MODELS = {
  'quaternius-viper': {
    id: 'quaternius-viper',
    label: 'Viper (Military)',
    assetId: 'char-quaternius-viper',
    default: true,
  },
  'quaternius-jackal': {
    id: 'quaternius-jackal',
    label: 'Jackal (Infiltrator)',
    assetId: 'char-quaternius-jackal',
    default: false,
  },
  'bamen-soldier': {
    id: 'bamen-soldier',
    label: 'Field Soldier (BAMEN)',
    assetId: 'char-bamen-soldier',
    default: false,
  },
  'quaternius-swat': {
    id: 'quaternius-swat',
    label: 'Breach (SWAT)',
    assetId: 'char-quaternius-swat',
    default: false,
  },
  'quaternius-ranger': {
    id: 'quaternius-ranger',
    label: 'Ranger (Recon)',
    assetId: 'char-quaternius-ranger',
    default: false,
  },
  'quaternius-pathfinder': {
    id: 'quaternius-pathfinder',
    label: 'Pathfinder (Scout)',
    assetId: 'char-quaternius-pathfinder',
    default: false,
  },
  'quaternius-reaper': {
    id: 'quaternius-reaper',
    label: 'Reaper (Black Ops)',
    assetId: 'char-quaternius-reaper',
    default: false,
  },
  'quaternius-agent': {
    id: 'quaternius-agent',
    label: 'Agent (Undercover)',
    assetId: 'char-quaternius-agent',
    default: false,
  },
  'quaternius-shadow': {
    id: 'quaternius-shadow',
    label: 'Shadow (Covert)',
    assetId: 'char-quaternius-shadow',
    default: false,
  },
  'quaternius-liaison': {
    id: 'quaternius-liaison',
    label: 'Liaison (Intel)',
    assetId: 'char-quaternius-liaison',
    default: false,
  },
  'quaternius-spectre': {
    id: 'quaternius-spectre',
    label: 'Spectre (Advanced)',
    assetId: 'char-quaternius-spectre',
    default: false,
  },
  'quaternius-hazmat': {
    id: 'quaternius-hazmat',
    label: 'Hazmat (CBRN)',
    assetId: 'char-quaternius-hazmat',
    default: false,
  },
  'quaternius-sapper': {
    id: 'quaternius-sapper',
    label: 'Sapper (Engineer)',
    assetId: 'char-quaternius-sapper',
    default: false,
  },
  'cesium-man': {
    id: 'cesium-man',
    label: 'Cesium Man (legacy sample)',
    assetId: 'legacy-cesium-man',
    default: false,
  },
};

// Keep CesiumMan available as optional legacy slot.
ASSET_CATALOGUE['legacy-cesium-man'] = {
  id: 'legacy-cesium-man',
  filename: 'CesiumMan.glb',
  path: 'models/characters/CesiumMan.glb',
  source: 'Khronos glTF-Sample-Assets — CesiumMan (© 2017 Cesium)',
  licence: 'CC-BY-4.0',
  scale: 1,
  dependencies: ['GLTFLoader'],
  intendedUse: 'Legacy sample — not default',
  status: 'ready',
  notes: 'Temporary sample kept for comparison; default is Quaternius Viper.',
  clipHints: CLIP_HUMANOID,
  // Already faces −Z in lobby fit; do not add match π again.
  fit: { yaw: Math.PI, matchYaw: Math.PI, y: 0 },
};

/** Drivable vehicle visuals. */
export const VEHICLE_MODELS = {
  'kenney-sedan': { id: 'kenney-sedan', label: 'Sedan', assetId: 'vehicle-kenney-sedan', default: false },
  'kenney-sedan-sports': { id: 'kenney-sedan-sports', label: 'Sedan Sports', assetId: 'vehicle-kenney-sedan-sports', default: false },
  'kenney-suv': { id: 'kenney-suv', label: 'SUV', assetId: 'vehicle-kenney-suv', default: false },
  'kenney-suv-luxury': { id: 'kenney-suv-luxury', label: 'SUV Luxury', assetId: 'vehicle-kenney-suv-luxury', default: false },
  'kenney-truck': { id: 'kenney-truck', label: 'Truck', assetId: 'vehicle-kenney-truck', default: false },
  'kenney-van': { id: 'kenney-van', label: 'Van', assetId: 'vehicle-kenney-van', default: false },
  'kenney-police': { id: 'kenney-police', label: 'Police', assetId: 'vehicle-kenney-police', default: false },
  'kenney-race': { id: 'kenney-race', label: 'Race Car', assetId: 'vehicle-kenney-race', default: true },
  'kenney-hatchback': { id: 'kenney-hatchback', label: 'Hatchback Sports', assetId: 'vehicle-kenney-hatchback', default: false },
  'kenney-taxi': { id: 'kenney-taxi', label: 'Taxi', assetId: 'vehicle-kenney-taxi', default: false },
  'cesium-milk-truck': { id: 'cesium-milk-truck', label: 'Milk Truck (legacy)', assetId: 'vehicle-gltf', default: false },
};

/**
 * Map garage catalogue vehicle id / category → VEHICLE_MODELS id.
 * Motorcycle / helicopter stay procedural (temporary).
 */
const VEHICLE_ID_TO_MODEL = {
  phantom: 'kenney-race',
  runner: 'kenney-hatchback',
  specter: 'kenney-sedan-sports',
  venom: 'kenney-race',
  fang: 'kenney-race',
  eclipse: 'kenney-hatchback',
  nighthawk: 'kenney-suv-luxury',
  barge: 'kenney-van',
  titan: 'kenney-truck',
  civic_sedan: 'kenney-sedan',
  midnight: 'kenney-sedan',
  consul: 'kenney-sedan',
  ash: 'kenney-taxi',
  ridge: 'kenney-suv',
  sentinel_carrier: 'kenney-truck',
  warhorse: 'kenney-truck',
  interceptor: 'kenney-police',
};

const VEHICLE_CATEGORY_TO_MODEL = {
  sports: 'kenney-race',
  performance: 'kenney-race',
  suv: 'kenney-suv',
  truck: 'kenney-truck',
  utility: 'kenney-van',
  military: 'kenney-truck',
  civilian: 'kenney-sedan',
  sedan: 'kenney-sedan',
  police: 'kenney-police',
  heavy: 'kenney-truck',
};

/** Player-held weapon visuals. Keys match catalog WEAPONS ids. */
export const WEAPON_MODELS = {
  carbine: { id: 'carbine', weaponId: 'carbine', label: 'Assault Rifle', assetId: 'weapon-assault-rifle', default: true },
  ak47: { id: 'ak47', weaponId: 'ak47', label: 'AK-74', assetId: 'weapon-ak74', default: false },
  smg: { id: 'smg', weaponId: 'smg', label: 'MP5', assetId: 'weapon-mp5', default: false },
  scar: { id: 'scar', weaponId: 'scar', label: 'SCAR-L', assetId: 'weapon-scarl', default: false },
  dmr: { id: 'dmr', weaponId: 'dmr', label: 'M24', assetId: 'weapon-m24', default: false },
  kar98: { id: 'kar98', weaponId: 'kar98', label: 'AWM', assetId: 'weapon-awm', default: false },
  lmg: { id: 'lmg', weaponId: 'lmg', label: 'M3A1 (LMG temp)', assetId: 'weapon-m3a1', default: false },
  pistol: { id: 'pistol', weaponId: 'pistol', label: 'P226', assetId: 'weapon-p226', default: false },
  deagle: { id: 'deagle', weaponId: 'deagle', label: 'M1911', assetId: 'weapon-m1911', default: false },
  // knife + rpg: no GLB yet → procedural fallback
};

export function getAsset(id) {
  return ASSET_CATALOGUE[id] || null;
}

export function getDefaultCharacterModel() {
  return Object.values(CHARACTER_MODELS).find((c) => c.default) || Object.values(CHARACTER_MODELS)[0] || null;
}

export function getDefaultVehicleModel() {
  return Object.values(VEHICLE_MODELS).find((v) => v.default) || Object.values(VEHICLE_MODELS)[0] || null;
}

export function getDefaultWeaponModel() {
  return Object.values(WEAPON_MODELS).find((w) => w.default) || Object.values(WEAPON_MODELS)[0] || null;
}

/**
 * @param {{ id?: string, category?: string, modelId?: string }|string|null} vehicleOrId
 * @returns {string|null} VEHICLE_MODELS id, or null if procedural-only
 */
export function resolveVehicleModelId(vehicleOrId) {
  if (!vehicleOrId) return getDefaultVehicleModel()?.id || null;
  if (typeof vehicleOrId === 'string') {
    if (VEHICLE_MODELS[vehicleOrId]) return vehicleOrId;
    if (VEHICLE_ID_TO_MODEL[vehicleOrId]) return VEHICLE_ID_TO_MODEL[vehicleOrId];
    return getDefaultVehicleModel()?.id || null;
  }
  if (vehicleOrId.modelId && VEHICLE_MODELS[vehicleOrId.modelId]) return vehicleOrId.modelId;
  if (vehicleOrId.id && VEHICLE_ID_TO_MODEL[vehicleOrId.id]) return VEHICLE_ID_TO_MODEL[vehicleOrId.id];
  const cat = vehicleOrId.category;
  if (cat === 'motorcycle' || cat === 'helicopter') return null;
  if (cat && VEHICLE_CATEGORY_TO_MODEL[cat]) return VEHICLE_CATEGORY_TO_MODEL[cat];
  return getDefaultVehicleModel()?.id || null;
}

export function listAssetsByStatus(status) {
  return Object.values(ASSET_CATALOGUE).filter((a) => a.status === status);
}

export function resolvePublicUrl(path) {
  const clean = String(path || '').replace(/^\//, '');
  const base = import.meta.env.BASE_URL || '/';
  return `${base}${clean}`;
}
