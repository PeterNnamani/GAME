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
 * @property {{ yaw?: number, y?: number }} [fit]
 */

/** @type {Record<string, AssetEntry>} */
export const ASSET_CATALOGUE = {
  'lobby-operator': {
    id: 'lobby-operator',
    filename: 'CesiumMan.glb',
    path: 'models/characters/CesiumMan.glb',
    source: 'Khronos glTF-Sample-Assets — Models/CesiumMan (© 2017 Cesium)',
    licence: 'CC-BY-4.0 (Cesium trademark/logo excluded from licence)',
    scale: 1,
    dependencies: ['three/addons/loaders/GLTFLoader.js'],
    intendedUse: 'Lobby turntable operator showcase (Phase 2)',
    status: 'ready',
    notes: 'Skinned humanoid with one walk-style clip. Attribution required. Temporary stand-in until a warzone-styled licensed operator is acquired.',
    clipHints: {
      idle: ['idle', 'Idle', 'standing', 'Standing', 'T-Pose'],
      walk: ['walk', 'Walk', 'animation_0', 'Animation', 'Armature|animation_0'],
      run: ['run', 'Run', 'sprint', 'Sprint'],
    },
    fit: { yaw: Math.PI, y: 0 },
  },
  'in-match-operator': {
    id: 'in-match-operator',
    filename: 'CesiumMan.glb',
    path: 'models/characters/CesiumMan.glb',
    source: 'Khronos glTF-Sample-Assets — Models/CesiumMan (© 2017 Cesium)',
    licence: 'CC-BY-4.0 (Cesium trademark/logo excluded from licence)',
    scale: 1,
    dependencies: ['three/addons/loaders/GLTFLoader.js', 'src/matchCharacter.js'],
    intendedUse: 'In-match third-person player mesh (Phase 3)',
    status: 'ready',
    notes: 'Same sample as lobby. Temporary stand-in — not warzone-styled. One walk clip; idle freezes that clip. NPCs remain procedural in humans.js.',
    clipHints: {
      idle: ['idle', 'Idle', 'standing', 'Standing', 'T-Pose'],
      walk: ['walk', 'Walk', 'animation_0', 'Animation', 'Armature|animation_0'],
      run: ['run', 'Run', 'sprint', 'Sprint'],
    },
    fit: { yaw: Math.PI, y: 0 },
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
    notes: 'Player prefers in-match-operator GLB via matchCharacter.js; bots still use createHuman.',
  },
  'vehicle-gltf': {
    id: 'vehicle-gltf',
    path: 'models/vehicles/',
    source: 'TBD — licensed game-ready vehicle GLB',
    licence: 'TBD',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'Drivable / traffic vehicle meshes',
    status: 'missing',
  },
  'weapon-gltf': {
    id: 'weapon-gltf',
    path: 'models/weapons/',
    source: 'TBD — licensed weapon GLBs',
    licence: 'TBD',
    scale: 1,
    dependencies: ['GLTFLoader'],
    intendedUse: 'World / viewmodel weapon meshes',
    status: 'missing',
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
  'cesium-man': {
    id: 'cesium-man',
    label: 'Cesium Man (sample)',
    assetId: 'in-match-operator',
    default: true,
  },
};

export function getAsset(id) {
  return ASSET_CATALOGUE[id] || null;
}

export function getDefaultCharacterModel() {
  return Object.values(CHARACTER_MODELS).find((c) => c.default) || Object.values(CHARACTER_MODELS)[0] || null;
}

export function listAssetsByStatus(status) {
  return Object.values(ASSET_CATALOGUE).filter((a) => a.status === status);
}

export function resolvePublicUrl(path) {
  const clean = String(path || '').replace(/^\//, '');
  const base = import.meta.env.BASE_URL || '/';
  return `${base}${clean}`;
}
