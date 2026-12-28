/**
 * Phase 5 — ammo / reload state (separate from meshes and hitscan).
 */

/**
 * @param {object} def catalogue weapon entry (damage, rpm, mag, …)
 * @param {number} [mag]
 * @param {number} [reserve]
 */
export function createAmmoState(def, mag, reserve) {
  return {
    def,
    mag: mag == null ? def.mag : Math.max(0, Math.floor(mag)),
    reserve: reserve == null ? def.reserve : Math.max(0, Math.floor(reserve)),
    cd: 0,
    reloading: false,
    reloadT: 0,
  };
}

/**
 * @param {{ def: object, mag: number, reserve: number, reloading: boolean, reloadT: number }} state
 * @param {number} [reloadMul=1]
 * @returns {boolean} true if reload started
 */
export function beginReload(state, reloadMul = 1) {
  if (!state?.def || state.def.melee) return false;
  if (state.reloading) return false;
  if (state.mag >= state.def.mag || state.reserve <= 0) return false;
  state.reloading = true;
  state.reloadT = (state.def.reload || 2) * reloadMul;
  return true;
}

/**
 * Tick reload timer; fills mag from reserve when complete.
 * @returns {boolean} true if reload just finished
 */
export function tickReload(state, dt) {
  if (!state?.reloading) return false;
  state.reloadT -= dt;
  if (state.reloadT > 0) return false;
  const need = state.def.mag - state.mag;
  const take = Math.min(need, state.reserve);
  state.mag += take;
  state.reserve -= take;
  state.reloading = false;
  state.reloadT = 0;
  return true;
}

/** @returns {number} seconds between shots */
export function shotInterval(def) {
  const rpm = Math.max(1, def?.rpm || 600);
  return 60 / rpm;
}

/**
 * Consume one round if available.
 * @returns {'ok'|'dry'|'blocked'}
 */
export function tryConsumeRound(state) {
  if (!state || state.reloading) return 'blocked';
  if (state.def?.melee) return 'ok';
  if (state.mag <= 0) return 'dry';
  state.mag -= 1;
  return 'ok';
}

export function refillReserves(state) {
  if (!state?.def) return;
  state.reserve = state.def.reserve;
  state.reloading = false;
  state.reloadT = 0;
}
