/**
 * Phase 5/6 — dual-weapon carry: active in hands, secondary holstered on back.
 * Switch uses a procedural socket tween (no Mixamo draw clips assumed).
 * Temporary: Quaternius AssaultRifle for carbine; other ids procedural.
 */
import * as THREE from 'three';
import { createWeaponVisual } from './weaponVisual.js';
import {
  ASSET_CATALOGUE,
  WEAPON_MODELS,
} from './assets/catalogue.js';
import {
  backHolsterPoseFor,
  handHoldPoseFor,
  holdPoseFor,
} from './weapons/definitions.js';

const DRAW_DURATION = 0.48;
const _pos = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _euler = new THREE.Euler();
const _eulerB = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();

function makeFlash(parent) {
  const flashMat = new THREE.SpriteMaterial({
    color: 0xffe0a8,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flashSprite = new THREE.Sprite(flashMat);
  flashSprite.visible = false;
  flashSprite.scale.setScalar(0.18);
  // Sprites require raycaster.camera; never treat muzzle FX as hit targets.
  flashSprite.raycast = () => {};
  const muzzle = new THREE.Object3D();
  muzzle.name = 'muzzle';
  muzzle.position.set(0, 0.04, -0.42);
  muzzle.add(flashSprite);
  parent.add(muzzle);
  return { muzzle, flashSprite };
}

function applyPose(obj, pose) {
  if (!obj || !pose) return;
  obj.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
  obj.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
  obj.scale.setScalar(pose.scale ?? 1);
}

function lerpPose(obj, from, to, t) {
  _pos.set(from.pos[0], from.pos[1], from.pos[2]);
  _posB.set(to.pos[0], to.pos[1], to.pos[2]);
  obj.position.lerpVectors(_pos, _posB, t);
  _euler.set(from.rot[0], from.rot[1], from.rot[2]);
  _eulerB.set(to.rot[0], to.rot[1], to.rot[2]);
  _quat.setFromEuler(_euler);
  _quatB.setFromEuler(_eulerB);
  obj.quaternion.slerpQuaternions(_quat, _quatB, t);
  const s0 = from.scale ?? 1;
  const s1 = to.scale ?? 1;
  obj.scale.setScalar(THREE.MathUtils.lerp(s0, s1, t));
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
}

/**
 * @param {{ preferGltf?: boolean, weaponId?: string }} [opts]
 */
export function createMatchWeapon(opts = {}) {
  const preferGltf = opts.preferGltf !== false;

  const root = new THREE.Group();
  root.name = 'matchWeaponCarry';

  /** @type {{ id: string, group: THREE.Group, kind: string, loadState: string, muzzle: THREE.Object3D|null, flashSprite: THREE.Sprite|null }[]} */
  const slots = [
    { id: opts.weaponId || 'carbine', group: null, kind: 'procedural', loadState: 'idle', muzzle: null, flashSprite: null },
    { id: 'pistol', group: null, kind: 'procedural', loadState: 'idle', muzzle: null, flashSprite: null },
  ];

  let activeSlot = 0;
  const loadTokens = [0, 0];
  let disposeToken = 0;
  let flash = 0;
  let gunKick = 0;
  let gunKickYaw = 0;
  /** @type {THREE.Object3D|null} */
  let handSocket = null;
  /** @type {THREE.Object3D|null} */
  let backSocket = null;
  /** @type {THREE.Object3D|null} */
  let characterRoot = null;
  let usingHandBones = false;

  /** Switch tween state */
  let switching = false;
  let switchT = 0;
  let switchFrom = 0;
  let switchTo = 0;
  let switchSwapped = false;
  let drawReach = 0; // 0..1 arm reach signal for matchCharacter

  function clearSlot(i) {
    const s = slots[i];
    if (s.group?.parent) s.group.parent.remove(s.group);
    s.group = null;
    s.muzzle = null;
    s.flashSprite = null;
    s.loadState = 'idle';
  }

  async function mountSlot(i, weaponId) {
    const token = ++loadTokens[i];
    const gen = disposeToken;
    const id = weaponId || (i === 0 ? 'carbine' : 'pistol');
    clearSlot(i);
    slots[i].id = id;
    slots[i].loadState = 'loading';

    const visual = await createWeaponVisual(id, { preferGltf });
    if (token !== loadTokens[i] || gen !== disposeToken) return null;
    const wrap = new THREE.Group();
    wrap.name = `slot${i}`;
    wrap.add(visual.group);
    const fx = makeFlash(wrap);
    slots[i].group = wrap;
    slots[i].kind = visual.kind;
    slots[i].loadState = visual.loadState;
    slots[i].muzzle = fx.muzzle;
    slots[i].flashSprite = fx.flashSprite;
    root.add(wrap);
    return wrap;
  }

  function handPoseFor(id) {
    return usingHandBones ? handHoldPoseFor(id) : holdPoseFor(id);
  }

  function backPoseFor(id) {
    if (backSocket?.userData?.isBoneSocket) return backHolsterPoseFor(id);
    // Root-local absolute holster (do not also parent under offset synthetic socket).
    return {
      pos: [0.12, 1.35, -0.22],
      rot: [-0.2, 0.1, 0.85],
      scale: (backHolsterPoseFor(id).scale ?? 1) * 0.95,
    };
  }

  function placeSlot(i, role) {
    const s = slots[i];
    if (!s.group) return;
    // Bone sockets: local hand/back poses. Synthetic/root: absolute hold/holster on character root.
    const parent = role === 'hand'
      ? (usingHandBones ? handSocket : (characterRoot || root))
      : (backSocket?.userData?.isBoneSocket ? backSocket : (characterRoot || root));
    if (s.group.parent !== parent) parent.add(s.group);
    applyPose(s.group, role === 'hand' ? handPoseFor(s.id) : backPoseFor(s.id));
    s.group.visible = true;
  }

  function restPose() {
    placeSlot(activeSlot, 'hand');
    const other = activeSlot === 0 ? 1 : 0;
    if (slots[other].group) placeSlot(other, 'back');
  }

  async function setLoadout(primaryId, secondaryId) {
    const a = primaryId || 'carbine';
    let b = secondaryId || 'pistol';
    if (b === a) b = a === 'pistol' ? 'knife' : 'pistol';
    await Promise.all([mountSlot(0, a), mountSlot(1, b)]);
    activeSlot = 0;
    switching = false;
    drawReach = 0;
    restPose();
  }

  // Boot with single carbine until loadout is set.
  const ready = setLoadout(opts.weaponId || 'carbine', 'pistol');

  return {
    group: root,
    get kind() { return slots[activeSlot]?.kind || 'procedural'; },
    getLoadState() {
      const s = slots[activeSlot];
      if (!s) return 'idle';
      if (slots.some((x) => x.loadState === 'loading')) return 'loading';
      if (s.loadState === 'fallback' || slots.some((x) => x.loadState === 'fallback')) return 'fallback';
      return s.loadState;
    },
    getWeaponId: () => slots[activeSlot]?.id || 'carbine',
    getPrimaryId: () => slots[0]?.id || 'carbine',
    getSecondaryId: () => slots[1]?.id || 'pistol',
    getActiveSlot: () => activeSlot,
    /** 0..1 reach-back signal during switch for character arm pose. */
    getDrawReach: () => drawReach,
    isSwitching: () => switching,
    ready,

    listWeapons() {
      return Object.values(WEAPON_MODELS).map((w) => ({
        id: w.id,
        label: w.label,
        assetId: w.assetId,
        weaponId: w.weaponId,
        status: ASSET_CATALOGUE[w.assetId]?.status || 'missing',
        default: !!w.default,
      }));
    },

    setLoadout,

    /**
     * Switch catalogue weapon for the active slot (or load one-slot legacy path).
     * Prefer setLoadout + setActiveSlot for dual carry.
     */
    setWeapon(id) {
      const next = id || 'carbine';
      return mountSlot(activeSlot, next).then(() => {
        restPose();
      });
    },

    /**
     * Parent sockets from matchCharacter. Safe to call repeatedly.
     * @param {{ getHandSocket?: Function, getBackSocket?: Function, group?: THREE.Object3D }|THREE.Object3D} characterOrSocket
     */
    attachTo(characterOrSocket) {
      if (!characterOrSocket) return;
      if (typeof characterOrSocket.getHandSocket === 'function') {
        characterRoot = characterOrSocket.group || characterOrSocket.getWeaponSocket?.() || null;
        handSocket = characterOrSocket.getHandSocket();
        backSocket = characterOrSocket.getBackSocket?.() || null;
        usingHandBones = !!(handSocket && handSocket !== characterRoot && handSocket.userData?.isBoneSocket);
        if (characterRoot && root.parent !== characterRoot) {
          if (root.parent) root.parent.remove(root);
          // Carry roots live under character; individual guns reparent to sockets.
          characterRoot.add(root);
        }
      } else {
        characterRoot = characterOrSocket;
        handSocket = characterOrSocket;
        backSocket = null;
        usingHandBones = false;
        if (root.parent !== characterOrSocket) {
          if (root.parent) root.parent.remove(root);
          characterOrSocket.add(root);
        }
      }
      restPose();
    },

    detach() {
      for (let i = 0; i < slots.length; i++) clearSlot(i);
      if (root.parent) root.parent.remove(root);
      handSocket = null;
      backSocket = null;
      characterRoot = null;
    },

    setVisible(v) {
      root.visible = !!v;
      for (const s of slots) {
        if (s.group) s.group.visible = !!v;
      }
    },

    /**
     * Animate switch to slot index (0 primary / 1 secondary).
     * @param {number} next
     */
    setActiveSlot(next) {
      const n = Math.max(0, Math.min(1, next | 0));
      if (n === activeSlot && !switching) return;
      if (!slots[n]?.group) {
        activeSlot = n;
        restPose();
        return;
      }
      if (switching && switchTo === n) return;
      switching = true;
      switchT = 0;
      switchFrom = activeSlot;
      switchTo = n;
      switchSwapped = false;
      drawReach = 0;
    },

    pulseFlash(duration = 0.05) {
      flash = duration;
      gunKick = Math.min(0.22, gunKick + 0.085);
      gunKickYaw += (Math.random() - 0.5) * 0.04;
      const s = slots[activeSlot];
      if (s?.flashSprite) {
        s.flashSprite.visible = true;
        s.flashSprite.scale.setScalar(0.16 + Math.random() * 0.08);
      }
    },

    /**
     * @param {number} dt
     * @param {{ ads?: number, firing?: boolean, reloading?: boolean, pitch?: number, kick?: number }} [state]
     */
    sync(dt, state = {}) {
      const ads = state.ads || 0;
      const reloading = !!state.reloading;
      const pitch = state.pitch || 0;
      const firing = !!state.firing;

      if (firing) {
        gunKick = Math.min(0.24, gunKick + dt * 1.8);
      }
      gunKick = THREE.MathUtils.damp(gunKick, 0, 14, dt);
      gunKickYaw = THREE.MathUtils.damp(gunKickYaw, 0, 12, dt);
      if (state.kick != null && state.kick > gunKick) {
        gunKick = Math.min(0.24, state.kick * 1.8);
      }

      if (switching) {
        switchT += dt;
        const u = Math.min(1, switchT / DRAW_DURATION);
        const e = easeInOut(u);
        // Reach back peaks mid-draw.
        drawReach = Math.sin(Math.min(1, u) * Math.PI);

        const from = slots[switchFrom];
        const to = slots[switchTo];
        const fromHand = handPoseFor(from.id);
        const toHand = handPoseFor(to.id);
        const fromBackPose = backPoseFor(from.id);
        const toBackPose = backPoseFor(to.id);

        // Midpoint: swap logical active slot for fire/HUD while tween finishes.
        if (!switchSwapped && u >= 0.45) {
          switchSwapped = true;
          activeSlot = switchTo;
        }

        const handParent = usingHandBones ? handSocket : (characterRoot || root);
        const backParent = backSocket?.userData?.isBoneSocket ? backSocket : (characterRoot || root);

        if (from.group) {
          const parent = u < 0.45 ? handParent : backParent;
          if (from.group.parent !== parent) parent.add(from.group);
          if (u < 0.45) {
            const lift = {
              pos: [
                fromHand.pos[0] + 0.05,
                fromHand.pos[1] + 0.22 * e,
                fromHand.pos[2] - 0.08,
              ],
              rot: [
                fromHand.rot[0] - 0.4,
                fromHand.rot[1] + 0.2,
                fromHand.rot[2] + 0.35,
              ],
              scale: fromHand.scale,
            };
            lerpPose(from.group, fromHand, lift, Math.min(1, u / 0.45));
          } else {
            const t2 = (u - 0.45) / 0.55;
            const lift = {
              pos: [
                fromHand.pos[0] + 0.05,
                fromHand.pos[1] + 0.22,
                fromHand.pos[2] - 0.08,
              ],
              rot: [
                fromHand.rot[0] - 0.4,
                fromHand.rot[1] + 0.2,
                fromHand.rot[2] + 0.35,
              ],
              scale: fromHand.scale,
            };
            lerpPose(from.group, lift, fromBackPose, easeInOut(t2));
          }
        }

        if (to.group) {
          const parent = u < 0.45 ? backParent : handParent;
          if (to.group.parent !== parent) parent.add(to.group);
          if (u < 0.45) {
            const reach = {
              pos: [
                toBackPose.pos[0] + 0.08,
                toBackPose.pos[1] + 0.1,
                toBackPose.pos[2] + 0.05,
              ],
              rot: [
                toBackPose.rot[0] + 0.3,
                toBackPose.rot[1] - 0.15,
                toBackPose.rot[2] - 0.2,
              ],
              scale: toBackPose.scale,
            };
            lerpPose(to.group, toBackPose, reach, Math.min(1, u / 0.45));
          } else {
            const t2 = (u - 0.45) / 0.55;
            const reach = {
              pos: [
                toBackPose.pos[0] + 0.08,
                toBackPose.pos[1] + 0.1,
                toBackPose.pos[2] + 0.05,
              ],
              rot: [
                toBackPose.rot[0] + 0.3,
                toBackPose.rot[1] - 0.15,
                toBackPose.rot[2] - 0.2,
              ],
              scale: toBackPose.scale,
            };
            lerpPose(to.group, reach, toHand, easeInOut(t2));
          }
        }

        if (u >= 1) {
          switching = false;
          drawReach = 0;
          activeSlot = switchTo;
          restPose();
        }
      } else {
        drawReach = THREE.MathUtils.damp(drawReach, 0, 12, dt);
        const held = slots[activeSlot];
        if (held?.group) {
          const pose = handPoseFor(held.id);
          const aimLift = ads * 0.35 - (reloading ? 0.35 : 0);
          const kickPitch = gunKick * (ads > 0.5 ? 0.55 : 1);
          const kickSide = gunKickYaw;
          if (usingHandBones) {
            held.group.position.set(
              pose.pos[0] + kickSide * 0.15,
              pose.pos[1] + ads * 0.015 + gunKick * 0.02,
              pose.pos[2] + gunKick * 0.04,
            );
            held.group.rotation.set(
              pose.rot[0] + aimLift * 0.25 + pitch * 0.06 - kickPitch,
              pose.rot[1] + kickSide,
              pose.rot[2] + kickSide * 0.4,
            );
          } else {
            held.group.position.set(
              pose.pos[0] + kickSide * 0.1,
              pose.pos[1] + ads * 0.04 + gunKick * 0.03,
              pose.pos[2] + gunKick * 0.05,
            );
            held.group.rotation.set(
              pose.rot[0] + aimLift + pitch * 0.15 - kickPitch * 1.2,
              pose.rot[1] + kickSide * 0.8,
              pose.rot[2] - ads * 0.12 + kickSide * 0.5,
            );
          }
        }
        // Keep secondary visible on the back.
        const other = activeSlot === 0 ? 1 : 0;
        if (slots[other]?.group && !switching) {
          placeSlot(other, 'back');
        }
      }

      if (flash > 0) {
        flash -= dt;
        const s = slots[activeSlot];
        if (s?.flashSprite) {
          s.flashSprite.visible = flash > 0;
          if (flash > 0) s.flashSprite.scale.setScalar(0.14 + Math.random() * 0.1);
        }
      } else {
        for (const s of slots) {
          if (s.flashSprite) s.flashSprite.visible = false;
        }
      }
    },

    dispose() {
      disposeToken += 1;
      loadTokens[0] += 1;
      loadTokens[1] += 1;
      for (let i = 0; i < slots.length; i++) clearSlot(i);
      if (root.parent) root.parent.remove(root);
    },
  };
}
