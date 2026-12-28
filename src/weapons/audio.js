/**
 * Phase 5 — weapon audio keys. Samples optional; engine reuses audio.js synth.
 */
import { audioKindFor } from './definitions.js';

/**
 * Map weapon id → event name for main.js / engine sfx bridge.
 * @param {'shot'|'reload'|'dry'|'hit'} event
 * @param {string} [weaponId]
 */
export function weaponSfx(event, weaponId) {
  if (event === 'shot') {
    return { name: 'shot', kind: audioKindFor(weaponId || 'carbine') };
  }
  if (event === 'reload') return { name: 'reload' };
  if (event === 'dry') return { name: 'dry' };
  if (event === 'hit') return { name: 'hit' };
  return { name: event };
}
