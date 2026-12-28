/**
 * In-match third-person player avatar (Phase 3/6).
 * Prefers a catalogued rigged GLB; falls back to procedural createHuman.
 * Temporary: CesiumMan is a CC-BY-4.0 sample, not a warzone-styled operator.
 */
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createHuman } from './humans.js';
import {
  ASSET_CATALOGUE,
  CHARACTER_MODELS,
  getAsset,
  getDefaultCharacterModel,
} from './assets/catalogue.js';
import { clearGltfCache, loadGltf, mapClipsByHints, resolveCharacterClips } from './assets/loader.js';

const TARGET_HEIGHT = 1.72;
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

/**
 * Dispose GPU resources safely.
 * Procedural humans share module geometries — never dispose those.
 * SkeletonUtils clones share GLTF geometry/materials with the loader cache — never dispose those.
 */
function disposeAvatarRoot(root, kind) {
  if (!root) return;
  if (kind === 'gltf') {
    return;
  }
  const seen = new Set();
  root.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || seen.has(m)) continue;
      seen.add(m);
      m.dispose?.();
    }
  });
}

/** Catalogue / lobby faces +Z; gameplay forward is −Z. */
const MATCH_FORWARD_YAW = Math.PI;

function fitGltfToMatch(scene, asset) {
  const wrap = new THREE.Group();
  wrap.add(scene);

  scene.updateMatrixWorld(true);
  _box.setFromObject(scene);
  _box.getSize(_size);
  _box.getCenter(_center);

  const height = Math.max(_size.y, 0.001);
  const baseScale = (asset?.scale ?? 1) * (TARGET_HEIGHT / height);
  scene.scale.setScalar(baseScale);
  scene.updateMatrixWorld(true);

  _box.setFromObject(scene);
  _box.getCenter(_center);
  scene.position.x -= _center.x;
  scene.position.z -= _center.z;
  scene.position.y -= _box.min.y;
  if (asset?.fit?.y) scene.position.y += asset.fit.y;
  // Lobby uses fit.yaw alone; match adds π unless an explicit matchYaw is set
  // (e.g. CesiumMan already authored for −Z).
  const lobbyYaw = asset?.fit?.yaw ?? 0;
  scene.rotation.y = asset?.fit?.matchYaw != null
    ? asset.fit.matchYaw
    : lobbyYaw + MATCH_FORWARD_YAW;

  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m?.map) m.map.colorSpace = THREE.SRGBColorSpace;
    }
  });

  wrap.userData = {
    kind: 'gltf',
    temporary: true,
    assetId: asset?.id || null,
    body: scene,
  };
  return wrap;
}

function tagActor(root, actorId) {
  if (!root) return;
  root.userData.actorId = actorId;
  root.traverse((o) => {
    if (o.isMesh) o.userData.actorId = actorId;
  });
}

function scoreBoneName(name, hints) {
  const n = (name || '').toLowerCase();
  if (!n) return 0;
  let score = 0;
  for (const h of hints) {
    const hLow = h.toLowerCase();
    if (n === hLow) score += h.length + 40;
    else if (n.endsWith(hLow) || n.includes(hLow)) score += h.length + 2;
  }
  // Prefer right-hand over left for primary grip.
  if (n.includes('right') || n.includes('_r') || n.endsWith('r') || n.includes('.r')) score += 3;
  if (n.includes('left') || n.includes('_l')) score -= 1;
  return score;
}

/**
 * Find best bone / Object3D by name hints under a hierarchy.
 * @param {THREE.Object3D} root
 * @param {string[]} hints
 */
function findSocketNode(root, hints) {
  let best = null;
  let bestScore = 0;
  root.traverse((o) => {
    if (!o.isBone && o.type !== 'Bone') return;
    const s = scoreBoneName(o.name, hints);
    if (s > bestScore) {
      bestScore = s;
      best = o;
    }
  });
  return bestScore >= 4 ? best : null;
}

/** Exact Mixamo / Quaternius names first, then soft hints. */
function findExactBone(root, names) {
  const want = names.map((n) => n.toLowerCase());
  let found = null;
  root.traverse((o) => {
    if (found || (!o.isBone && o.type !== 'Bone')) return;
    const n = (o.name || '').toLowerCase();
    if (want.includes(n)) found = o;
  });
  return found;
}

function findClipByNames(clips, names) {
  if (!clips?.length) return null;
  const lowered = clips.map((c) => ({ clip: c, name: (c.name || '').toLowerCase() }));
  for (const want of names) {
    const w = want.toLowerCase();
    const hit = lowered.find((e) => (
      e.name === w || e.name.endsWith(`|${w}`) || e.name.endsWith(`/${w}`)
    ));
    if (hit) return hit.clip;
  }
  return null;
}

/** Hang visible armor / pouches / frags on the in-match operator. */
function attachMatchGear(searchRoot) {
  if (!searchRoot || searchRoot.userData?.matchGear) return;
  const gear = new THREE.Group();
  gear.name = 'matchGear';
  const vest = new THREE.MeshStandardMaterial({ color: 0x1a1e22, roughness: 0.55, metalness: 0.35 });
  const pouch = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.7, metalness: 0.15 });
  const bomb = new THREE.MeshStandardMaterial({ color: 0x2a3228, roughness: 0.45, metalness: 0.4 });
  const pin = new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.7 });
  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    gear.add(m);
    return m;
  };
  mk(new THREE.BoxGeometry(0.26, 0.3, 0.05), vest, 0, 0.08, 0.12);
  mk(new THREE.BoxGeometry(0.07, 0.09, 0.05), pouch, -0.12, -0.12, 0.1);
  mk(new THREE.BoxGeometry(0.07, 0.09, 0.05), pouch, 0.12, -0.12, 0.1);
  mk(new THREE.CylinderGeometry(0.025, 0.028, 0.08, 8), bomb, 0.16, -0.14, 0.02);
  mk(new THREE.CylinderGeometry(0.025, 0.028, 0.08, 8), bomb, 0.22, -0.14, -0.02);
  mk(new THREE.SphereGeometry(0.01, 6, 6), pin, 0.16, -0.09, 0.02);
  const spine = findSocketNode(searchRoot, ['spine', 'chest', 'torso', 'hips', 'pelvis']);
  if (spine) {
    spine.add(gear);
    gear.scale.setScalar(0.9);
  } else {
    searchRoot.add(gear);
    gear.position.set(0, 1.2, 0);
  }
  searchRoot.userData.matchGear = gear;
}

/**
 * @param {{ actorId?: string, gunKind?: string, look?: object|null }} [opts]
 */
export function createMatchCharacter(opts = {}) {
  const actorId = opts.actorId || 'player';
  const root = new THREE.Group();
  root.name = 'matchCharacter';
  root.userData.actorId = actorId;

  // Synthetic sockets (always present); reparented onto bones when found.
  const handSocket = new THREE.Group();
  handSocket.name = 'handSocket';
  handSocket.userData.isBoneSocket = false;
  const backSocket = new THREE.Group();
  backSocket.name = 'backSocket';
  backSocket.userData.isBoneSocket = false;
  root.add(handSocket);
  root.add(backSocket);
  // Default root-local placements (overridden when bones exist).
  handSocket.position.set(0.28, 1.18, -0.05);
  backSocket.position.set(0.05, 1.32, -0.18);

  let kind = 'procedural';
  let loadState = 'idle';
  let characterId = getDefaultCharacterModel()?.id || null;
  let mixer = null;
  let actions = {
    idle: null, walk: null, run: null, sprint: null,
    aimIdle: null, aimWalk: null, aimRun: null, aimSprint: null,
    crouchIdle: null, crouchWalk: null,
    shoot: null, reload: null,
  };
  let actionWeights = {
    idle: 1, walk: 0, run: 0, sprint: 0,
    aimIdle: 0, aimWalk: 0, aimRun: 0, aimSprint: 0,
    crouchIdle: 0, crouchWalk: 0,
  };
  const LOCO_KEYS = [
    'idle', 'walk', 'run', 'sprint',
    'aimIdle', 'aimWalk', 'aimRun', 'aimSprint',
    'crouchIdle', 'crouchWalk',
  ];
  let loadToken = 0;
  let lastLook = opts.look || null;
  let lastGunKind = opts.gunKind || 'rifle';
  let avatar = null;
  let limbs = { legL: null, legR: null, armL: null, armR: null };
  let walkPhase = 0;
  let gltfFailed = false;
  let bobPhase = 0;
  let singleClipMode = false;
  let firePulse = 0;
  let torsoKick = 0;
  let wasReloading = false;

  const locoState = { name: 'idle', speed: 0 };

  function clearMixer() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    actions = {
      idle: null, walk: null, run: null, sprint: null,
      aimIdle: null, aimWalk: null, aimRun: null, aimSprint: null,
      crouchIdle: null, crouchWalk: null,
      shoot: null, reload: null,
    };
    actionWeights = {
      idle: 1, walk: 0, run: 0, sprint: 0,
      aimIdle: 0, aimWalk: 0, aimRun: 0, aimSprint: 0,
      crouchIdle: 0, crouchWalk: 0,
    };
    firePulse = 0;
    wasReloading = false;
  }

  function hideEmbeddedGuns(node) {
    if (!node) return;
    node.traverse((o) => {
      if (o.userData?.isWorldGun || o.name === 'worldGun') o.visible = false;
    });
  }

  function attachSocketsToBones(searchRoot) {
    // Reset to root
    if (handSocket.parent !== root) root.add(handSocket);
    if (backSocket.parent !== root) root.add(backSocket);
    handSocket.userData.isBoneSocket = false;
    backSocket.userData.isBoneSocket = false;
    handSocket.position.set(0.28, 1.18, -0.05);
    handSocket.rotation.set(0, 0, 0);
    backSocket.position.set(0.05, 1.32, -0.18);
    backSocket.rotation.set(0, 0, 0);

    const handBone = findExactBone(searchRoot, [
      'mixamorigRightHand',
      'RightHand',
      'Hand_R',
      'hand_r',
      'weapon_r',
    ]) || findSocketNode(searchRoot, ['righthand', 'hand_r', 'hand.r', 'hand', 'wrist', 'palm', 'grip']);

    const spineBone = findExactBone(searchRoot, [
      'mixamorigSpine2',
      'mixamorigSpine1',
      'Spine2',
      'Spine1',
      'spine_02',
      'spine_01',
    ]) || findSocketNode(searchRoot, ['spine2', 'spine1', 'spine', 'chest', 'torso', 'ribcage']);

    if (handBone) {
      handBone.add(handSocket);
      // Mixamo palm: slight offset so grip sits in the hand, barrel along −Z after weapon fit.
      handSocket.position.set(0.0, 0.06, 0.02);
      handSocket.rotation.set(0, 0, 0);
      handSocket.userData.isBoneSocket = true;
      handSocket.userData.boneName = handBone.name;
    }
    if (spineBone) {
      spineBone.add(backSocket);
      // High on the upper back, slightly to the right shoulder.
      backSocket.position.set(0.1, 0.12, -0.14);
      backSocket.rotation.set(0.05, 0.15, 0.35);
      backSocket.userData.isBoneSocket = true;
      backSocket.userData.boneName = spineBone.name;
    }
  }

  function clearAvatar() {
    clearMixer();
    // Keep sockets under root when avatar is cleared.
    if (handSocket.parent !== root) root.add(handSocket);
    if (backSocket.parent !== root) root.add(backSocket);
    if (avatar) {
      root.remove(avatar);
      disposeAvatarRoot(avatar, kind);
      avatar = null;
    }
    limbs = { legL: null, legR: null, armL: null, armR: null };
  }

  function mountProcedural(look, gunKind) {
    clearAvatar();
    kind = 'procedural';
    const human = createHuman('operative', 7, gunKind || 'rifle', look || null);
    avatar = human.group;
    limbs = { legL: human.legL, legR: human.legR, armL: human.armL, armR: human.armR };
    avatar.userData.kind = 'procedural';
    avatar.userData.temporary = true;
    tagActor(avatar, actorId);
    hideEmbeddedGuns(avatar);
    root.add(avatar);
    // Prefer procedural arm tip as hand socket if present.
    if (human.armR) {
      human.armR.add(handSocket);
      handSocket.position.set(0, -0.55, 0.02);
      handSocket.userData.isBoneSocket = true;
    } else {
      handSocket.position.set(0.28, 1.18, -0.05);
    }
    backSocket.position.set(0.05, 1.35, -0.2);
    loadState = 'fallback';
  }

  function setupMixer(animRoot, clips, asset) {
    clearMixer();
    if (!clips?.length) return;
    const mapped = mapClipsByHints(clips, asset?.clipHints);
    mixer = new THREE.AnimationMixer(animRoot);

    function makeLoop(clip) {
      if (!clip) return null;
      const a = mixer.clipAction(clip);
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.setLoop(THREE.LoopRepeat, Infinity);
      a.play();
      return a;
    }

    function makeOnce(clip) {
      if (!clip) return null;
      const a = mixer.clipAction(clip);
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      return a;
    }

    // Prefer weapon-ready locomotion when available (Quaternius combat pack).
    const readyIdle = findClipByNames(clips, ['ready_idle']) || mapped.idle;
    const readyWalk = findClipByNames(clips, ['ready_walk']) || mapped.walk;
    const readyRun = findClipByNames(clips, ['ready_run']) || mapped.run;
    const readySprint = findClipByNames(clips, ['ready_sprint', 'sprint']) || readyRun;

    actions.idle = makeLoop(readyIdle);
    actions.walk = makeLoop(readyWalk && readyWalk !== readyIdle ? readyWalk : null) || actions.idle;
    actions.run = makeLoop(readyRun && readyRun !== readyWalk && readyRun !== readyIdle ? readyRun : null);
    actions.sprint = makeLoop(
      readySprint && readySprint !== readyRun && readySprint !== readyWalk ? readySprint : null,
    ) || actions.run;

    actions.aimIdle = makeLoop(findClipByNames(clips, ['aim_idle']));
    actions.aimWalk = makeLoop(findClipByNames(clips, ['aim_walk']));
    actions.aimRun = makeLoop(findClipByNames(clips, ['aim_run']));
    actions.aimSprint = makeLoop(findClipByNames(clips, ['aim_sprint'])) || actions.aimRun;
    actions.crouchIdle = makeLoop(findClipByNames(clips, ['crouch_idle', 'ready_crouch_idle']));
    actions.crouchWalk = makeLoop(findClipByNames(clips, ['crouch_walk', 'ready_crouch_walk']));
    actions.shoot = makeOnce(findClipByNames(clips, ['shoot']));
    actions.reload = makeOnce(findClipByNames(clips, ['reload']));

    const hasDistinctIdle = !!(actions.idle && actions.walk && actions.idle !== actions.walk);
    const hasDistinctRun = !!(actions.run && actions.run !== actions.walk);
    singleClipMode = !hasDistinctIdle && !hasDistinctRun;

    if (actions.idle) {
      actions.idle.setEffectiveWeight(1);
      if (singleClipMode) {
        actions.idle.paused = true;
        actions.idle.time = 0;
      }
      actionWeights.idle = 1;
    }
  }

  function blendWeights(target, dt) {
    const rate = 8;
    for (const key of LOCO_KEYS) {
      const cur = actionWeights[key] || 0;
      const want = target[key] || 0;
      actionWeights[key] = THREE.MathUtils.damp(cur, want, rate, dt);
      const act = actions[key];
      if (act) act.setEffectiveWeight(actionWeights[key]);
    }
    if (singleClipMode && actions.idle) {
      const moveW = (actionWeights.walk || 0) + (actionWeights.run || 0) + (actionWeights.sprint || 0);
      if (moveW < 0.08) {
        actions.idle.paused = true;
        actions.idle.time = 0;
        actions.idle.setEffectiveWeight(1);
      } else {
        actions.idle.paused = false;
        actions.idle.setEffectiveWeight(1);
      }
    }
  }

  function emptyLocoTarget() {
    const t = {};
    for (const k of LOCO_KEYS) t[k] = 0;
    return t;
  }

  function updateGltfLocomotion(dt, state) {
    if (!mixer) return;
    const speed = state.speed || 0;
    const moving = !!state.moving && speed > 0.4;
    const sprinting = !!state.sprinting && moving;
    const crouched = !!state.crouched;
    const ads = state.ads || 0;
    const aiming = ads > 0.35;
    const firing = !!state.firing;
    const reloading = !!state.reloading;

    const target = emptyLocoTarget();

    if (crouched && (actions.crouchIdle || actions.crouchWalk)) {
      if (moving && actions.crouchWalk) target.crouchWalk = 1;
      else if (actions.crouchIdle) target.crouchIdle = 1;
      else target.idle = 1;
    } else if (aiming && (actions.aimIdle || actions.aimWalk || actions.aimRun)) {
      if (!moving) {
        if (actions.aimIdle) target.aimIdle = 1;
        else target.idle = 1;
      } else if (sprinting && actions.aimSprint) {
        target.aimSprint = 1;
      } else if (speed > 5.2 && actions.aimRun) {
        target.aimRun = 1;
      } else if (actions.aimWalk) {
        target.aimWalk = 1;
      } else if (actions.aimIdle) {
        target.aimIdle = 1;
      } else {
        target.walk = 1;
      }
    } else if (!moving) {
      target.idle = 1;
    } else if (sprinting && (actions.sprint || actions.run)) {
      if (actions.sprint) target.sprint = 1;
      else target.run = 1;
    } else if (speed > 5.5 && actions.run) {
      target.run = 1;
    } else {
      target.walk = 1;
    }

    blendWeights(target, dt);

    // Speed-scale active locomotion clips.
    const scaleWalk = THREE.MathUtils.clamp(speed / 4.8, 0.55, 1.4);
    const scaleRun = THREE.MathUtils.clamp(speed / 7.0, 0.85, 1.55);
    for (const key of ['walk', 'aimWalk', 'crouchWalk']) {
      if (actions[key] && (target[key] || 0) > 0.05) actions[key].timeScale = scaleWalk;
    }
    for (const key of ['run', 'aimRun']) {
      if (actions[key] && (target[key] || 0) > 0.05) actions[key].timeScale = scaleRun;
    }
    for (const key of ['sprint', 'aimSprint']) {
      if (actions[key] && (target[key] || 0) > 0.05) {
        actions[key].timeScale = THREE.MathUtils.clamp(speed / 7.8, 0.95, 1.65);
      }
    }
    if (singleClipMode && actions.idle && moving) {
      actions.idle.timeScale = sprinting
        ? THREE.MathUtils.clamp(speed / 6.2, 1.15, 2.05)
        : scaleWalk;
    }

    // One-shot shoot clip layered on top of loco for muzzle punch / shoulder reaction.
    if (firing && actions.shoot) {
      firePulse = 0.16;
      if (!actions.shoot.isRunning() || actions.shoot.time > 0.12) {
        actions.shoot.reset();
        actions.shoot.setEffectiveWeight(0.9);
        actions.shoot.play();
      }
    }
    if (firePulse > 0) {
      firePulse = Math.max(0, firePulse - dt);
      if (actions.shoot) {
        actions.shoot.setEffectiveWeight(THREE.MathUtils.clamp(firePulse / 0.1, 0, 0.9));
        if (firePulse <= 0) actions.shoot.stop();
      }
    }

    if (reloading && actions.reload && !wasReloading) {
      actions.reload.reset();
      actions.reload.setEffectiveWeight(1);
      actions.reload.fadeIn(0.08);
      actions.reload.play();
    }
    if (!reloading && wasReloading && actions.reload) {
      actions.reload.fadeOut(0.12);
    }
    wasReloading = reloading;

    // Recoil torso kick (visual punch when firing).
    if (firing) torsoKick = Math.min(0.14, torsoKick + dt * 2.2);
    else torsoKick = THREE.MathUtils.damp(torsoKick, 0, 10, dt);

    bobPhase += dt * (sprinting ? 14 : moving ? 9 : 2);
    if (avatar) {
      const amp = sprinting ? 0.022 : moving ? 0.012 : 0.003;
      avatar.position.y = Math.sin(bobPhase) * amp;
      const draw = state.drawReach || 0;
      const aimLean = aiming ? -0.04 - ads * 0.03 : 0;
      avatar.rotation.x = aimLean - torsoKick - draw * 0.04;
      const wantZ = (firing ? 0.03 : 0) - draw * 0.08;
      avatar.rotation.z = THREE.MathUtils.damp(avatar.rotation.z, wantZ, 8, dt);
    }

    mixer.update(dt);
    locoState.name = crouched ? 'crouch' : aiming ? 'aim' : sprinting ? 'sprint' : moving ? 'walk' : 'idle';
    locoState.speed = speed;
  }

  function updateProceduralLocomotion(dt, state) {
    const moving = !!state.moving;
    const sprinting = !!state.sprinting;
    const ads = state.ads || 0;
    const firing = !!state.firing;
    const draw = state.drawReach || 0;
    const crouched = !!state.crouched;
    if (firing) torsoKick = Math.min(0.18, torsoKick + 0.08);
    else torsoKick = THREE.MathUtils.damp(torsoKick, 0, 12, dt);
    if (moving) {
      walkPhase += dt * (sprinting ? 12.5 : 7.2) * Math.min(1.5, (state.speed || 0) / 3.8);
    } else {
      walkPhase *= Math.max(0, 1 - dt * 8);
    }
    const swing = Math.sin(walkPhase) * (moving ? (sprinting ? 0.82 : 0.5) : 0.05) * (crouched ? 0.55 : 1);
    if (limbs.legL) limbs.legL.rotation.x = swing;
    if (limbs.legR) limbs.legR.rotation.x = -swing;
    const aimLift = ads * 0.7 + torsoKick * 1.4;
    if (limbs.armL) limbs.armL.rotation.x = -swing * 0.45 - aimLift * 0.85;
    if (limbs.armR) {
      limbs.armR.rotation.x = swing * 0.35 - aimLift * 1.25 - draw * 1.1;
      limbs.armR.rotation.z = -ads * 0.28 - draw * 0.55 - torsoKick * 0.4;
      limbs.armR.rotation.y = draw * 0.45 + ads * 0.08;
    }
    if (avatar) {
      avatar.rotation.x = -ads * 0.05 - torsoKick * 0.6;
    }
  }

  async function loadCharacterModel(id) {
    const token = ++loadToken;
    const model = CHARACTER_MODELS[id] || getDefaultCharacterModel();
    characterId = model?.id || id || null;
    const asset = model ? getAsset(model.assetId) : null;

    if (!asset || asset.status === 'missing' || !/\.(glb|gltf)$/i.test(asset.path || '')) {
      gltfFailed = true;
      mountProcedural(lastLook, lastGunKind);
      loadState = 'fallback';
      return;
    }

    loadState = 'loading';
    try {
      const gltf = await loadGltf(asset.id);
      if (token !== loadToken) return;

      const cloned = cloneSkeleton(gltf.scene);
      const wrapped = fitGltfToMatch(cloned, asset);
      const clips = await resolveCharacterClips(gltf);
      if (token !== loadToken) return;
      clearAvatar();
      kind = 'gltf';
      avatar = wrapped;
      tagActor(avatar, actorId);
      hideEmbeddedGuns(avatar);
      root.add(avatar);
      attachSocketsToBones(cloned);
      attachMatchGear(cloned);
      setupMixer(cloned, clips, asset);
      gltfFailed = false;
      loadState = 'ready';
    } catch (err) {
      console.warn('[matchCharacter] GLTF load failed, using procedural fallback:', err);
      clearGltfCache(asset.id);
      if (token !== loadToken) return;
      gltfFailed = true;
      mountProcedural(lastLook, lastGunKind);
      loadState = 'fallback';
    }
  }

  mountProcedural(lastLook, lastGunKind);
  const def = getDefaultCharacterModel();
  if (def && !gltfFailed) {
    loadCharacterModel(def.id);
  }

  return {
    group: root,
    get kind() { return kind; },
    get legL() { return limbs.legL; },
    get legR() { return limbs.legR; },
    get armL() { return limbs.armL; },
    get armR() { return limbs.armR; },

    /** Legacy: character root (weapons prefer hand/back sockets). */
    getWeaponSocket() {
      return root;
    },

    getHandSocket() {
      return handSocket;
    },

    getBackSocket() {
      return backSocket;
    },

    getCharacterId: () => characterId,
    getLoadState: () => loadState,
    listCharacters() {
      return Object.values(CHARACTER_MODELS).map((c) => ({
        id: c.id,
        label: c.label,
        assetId: c.assetId,
        status: ASSET_CATALOGUE[c.assetId]?.status || 'missing',
        default: !!c.default,
      }));
    },

    setCharacter(id) {
      const next = CHARACTER_MODELS[id] ? id : getDefaultCharacterModel()?.id;
      if (!next) {
        mountProcedural(lastLook, lastGunKind);
        return Promise.resolve();
      }
      characterId = next;
      gltfFailed = false;
      return loadCharacterModel(next);
    },

    rebuildLook(look, gunKind = 'rifle') {
      lastLook = look || null;
      lastGunKind = gunKind || 'rifle';
      if (kind === 'gltf' && loadState === 'ready') {
        return;
      }
      if (loadState === 'loading') return;
      mountProcedural(lastLook, lastGunKind);
      if (!gltfFailed && characterId) loadCharacterModel(characterId);
    },

    setVisible(v) {
      root.visible = !!v;
    },

    /**
     * @param {number} dt
     * @param {{
     *   x: number, y: number, z: number, yaw: number,
     *   speed: number, moving: boolean, sprinting: boolean,
     *   crouched?: boolean, ads?: number, firing?: boolean, onGround?: boolean,
     *   drawReach?: number, reloading?: boolean,
     * }} state
     */
    sync(dt, state) {
      const crouchScale = state.crouched ? 0.92 : 1;
      root.position.set(state.x, state.y || 0, state.z);
      root.rotation.y = state.yaw || 0;
      root.scale.setScalar(crouchScale);

      if (kind === 'gltf') {
        updateGltfLocomotion(dt, state);
      } else {
        updateProceduralLocomotion(dt, state);
      }
    },

    dispose() {
      loadToken += 1;
      clearAvatar();
    },
  };
}
