/**
 * Phase 5 weapon framework barrel.
 * Definitions / ammo / firing / audio are separate from matchWeapon visuals and engine hitscan.
 */
export {
  getWeaponDef,
  visualKindFor,
  audioKindFor,
  holdPoseFor,
  handHoldPoseFor,
  backHolsterPoseFor,
  listWeaponIds,
  VISUAL_KIND,
  HOLD_POSE,
  HAND_HOLD_POSE,
  BACK_HOLSTER_POSE,
} from './definitions.js';

export {
  createAmmoState,
  beginReload,
  tickReload,
  shotInterval,
  tryConsumeRound,
  refillReserves,
} from './ammo.js';

export {
  computeSpread,
  applyRecoil,
  applySpreadToDir,
  canSemiFire,
} from './firing.js';

export { weaponSfx } from './audio.js';
