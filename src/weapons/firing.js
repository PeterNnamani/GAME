/**
 * Phase 5 — pure firing helpers (spread / recoil). Hitscan stays in engine.js.
 */
import { shotInterval } from './ammo.js';

/**
 * @param {object} def weapon catalogue entry
 * @param {{ ads?: number, speed?: number, crouched?: boolean, airborne?: boolean }} ctx
 */
export function computeSpread(def, ctx = {}) {
  const ads = ctx.ads || 0;
  const spreadBase = lerp(def.spread ?? 0.02, def.adsSpread ?? 0.004, ads);
  let spread = spreadBase * (1 + (ctx.speed || 0) * 0.09);
  if (ctx.crouched) spread *= 0.72;
  if (ctx.airborne) spread *= 1.7;
  return spread;
}

/**
 * Mutates kick fields on a player-like object.
 * @param {{ kick: number, kickYaw: number }} player
 * @param {object} def
 * @param {number} ads
 */
export function applyRecoil(player, def, ads = 0) {
  const recoil = def.recoil ?? 0.01;
  player.kick += recoil * (ads > 0.5 ? 0.62 : 1);
  player.kickYaw += (Math.random() - 0.5) * recoil * 0.65;
}

/**
 * Apply random cone to a normalized direction vector (mutates).
 * @param {{ x: number, y: number, z: number }} dir
 * @param {number} spread
 */
export function applySpreadToDir(dir, spread) {
  dir.x += (Math.random() - 0.5) * spread;
  dir.y += (Math.random() - 0.5) * spread;
  dir.z += (Math.random() - 0.5) * spread;
}

export function canSemiFire(auto, semiLatch) {
  if (auto) return true;
  return !semiLatch;
}

export { shotInterval };

function lerp(a, b, t) {
  return a + (b - a) * t;
}
