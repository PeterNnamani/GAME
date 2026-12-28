/**
 * Phase 5 — data-driven weapon definitions.
 * Combat stats live in catalog.js; this layer binds visuals / audio keys / hold poses.
 */
import { WEAPONS } from '../catalog.js';

/** Visual archetype used by procedural meshes and hold poses. */
export const VISUAL_KIND = {
  carbine: 'rifle',
  ak47: 'rifle',
  scar: 'rifle',
  smg: 'smg',
  dmr: 'dmr',
  kar98: 'dmr',
  lmg: 'lmg',
  rpg: 'lmg',
  pistol: 'pistol',
  deagle: 'pistol',
  knife: 'knife',
};

/** SFX key passed to audio.js `shot(kind)`. */
export const AUDIO_KIND = {
  carbine: 'carbine',
  ak47: 'carbine',
  scar: 'carbine',
  smg: 'smg',
  dmr: 'dmr',
  kar98: 'dmr',
  lmg: 'lmg',
  rpg: 'lmg',
  pistol: 'pistol',
  deagle: 'pistol',
  knife: 'knife',
};

/**
 * Third-person local hold pose on the player avatar root (fallback when no hand socket).
 * Tuned for ~1.72 m operator; barrel convention is −Z after weapon fit.
 */
export const HOLD_POSE = {
  rifle: { pos: [0.26, 1.22, -0.22], rot: [0.08, 0.12, 0.04], scale: 1 },
  smg: { pos: [0.24, 1.2, -0.18], rot: [0.12, 0.14, 0.06], scale: 1 },
  dmr: { pos: [0.28, 1.24, -0.26], rot: [0.06, 0.1, 0.03], scale: 1 },
  lmg: { pos: [0.3, 1.18, -0.24], rot: [0.08, 0.12, 0.05], scale: 0.95 },
  pistol: { pos: [0.22, 1.22, -0.14], rot: [0.18, 0.2, 0.08], scale: 1.05 },
  knife: { pos: [0.2, 1.16, -0.1], rot: [0.35, 0.4, 0.15], scale: 1.1 },
};

/**
 * Local pose on Mixamo RightHand after character match-yaw + weapon −Z fit.
 * X ≈ −π/2 tips barrel forward with ready/aim clips.
 */
export const HAND_HOLD_POSE = {
  rifle: { pos: [0.0, 0.04, 0.02], rot: [-1.52, 0.08, 0.12], scale: 1 },
  smg: { pos: [0.0, 0.035, 0.015], rot: [-1.48, 0.1, 0.1], scale: 1 },
  dmr: { pos: [0.0, 0.045, 0.025], rot: [-1.54, 0.06, 0.1], scale: 1 },
  lmg: { pos: [0.01, 0.04, 0.02], rot: [-1.5, 0.08, 0.12], scale: 0.95 },
  pistol: { pos: [0.0, 0.03, 0.01], rot: [-1.4, 0.12, 0.05], scale: 1.05 },
  knife: { pos: [0.0, 0.025, 0.01], rot: [-1.1, 0.35, 0.45], scale: 1.1 },
};

/** Local pose on upper-spine back socket (secondary holstered). */
export const BACK_HOLSTER_POSE = {
  rifle: { pos: [0.06, 0.02, -0.08], rot: [0.15, 0.35, 1.05], scale: 0.92 },
  smg: { pos: [0.05, 0.0, -0.06], rot: [0.12, 0.3, 1.0], scale: 0.92 },
  dmr: { pos: [0.07, 0.03, -0.1], rot: [0.18, 0.32, 1.08], scale: 0.92 },
  lmg: { pos: [0.07, 0.01, -0.08], rot: [0.12, 0.28, 1.02], scale: 0.88 },
  pistol: { pos: [-0.14, -0.18, 0.04], rot: [0.25, 1.45, 0.35], scale: 0.9 },
  knife: { pos: [-0.16, -0.12, 0.05], rot: [0.45, 1.25, 0.55], scale: 0.95 },
};

/**
 * @param {string} id weapon id from WEAPONS
 */
export function getWeaponDef(id) {
  return WEAPONS[id] || null;
}

/**
 * @param {string} id
 * @returns {keyof typeof HOLD_POSE}
 */
export function visualKindFor(id) {
  return VISUAL_KIND[id] || (WEAPONS[id]?.melee ? 'knife' : WEAPONS[id]?.slot === 'secondary' ? 'pistol' : 'rifle');
}

/**
 * @param {string} id
 */
export function audioKindFor(id) {
  return AUDIO_KIND[id] || visualKindFor(id);
}

/**
 * @param {string} id
 */
export function holdPoseFor(id) {
  return HOLD_POSE[visualKindFor(id)] || HOLD_POSE.rifle;
}

/**
 * @param {string} id
 */
export function handHoldPoseFor(id) {
  return HAND_HOLD_POSE[visualKindFor(id)] || HAND_HOLD_POSE.rifle;
}

/**
 * @param {string} id
 */
export function backHolsterPoseFor(id) {
  return BACK_HOLSTER_POSE[visualKindFor(id)] || BACK_HOLSTER_POSE.rifle;
}

/** Catalogue weapon ids that currently have a dedicated GLB visual binding. */
export function listWeaponIds() {
  return Object.keys(WEAPONS);
}
