/**
 * In-match third-person player avatar (Phase 3).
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
import { clearGltfCache, loadGltf, mapClipsByHints } from './assets/loader.js';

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
    // Geometry/materials belong to the cached GLTF; only drop the scene graph.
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
  if (asset?.fit?.yaw != null) scene.rotation.y = asset.fit.yaw;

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
    temporary: true, // CesiumMan stand-in until warzone operator GLB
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

/**
 * @param {{ actorId?: string, gunKind?: string, look?: object|null }} [opts]
 */
export function createMatchCharacter(opts = {}) {
  const actorId = opts.actorId || 'player';
  const root = new THREE.Group();
  root.name = 'matchCharacter';
  root.userData.actorId = actorId;

  let kind = 'procedural'; // 'gltf' | 'procedural'
  let loadState = 'idle'; // idle | loading | ready | fallback
  let characterId = getDefaultCharacterModel()?.id || null;
  let mixer = null;
  let actions = { idle: null, walk: null, run: null };
  let activeLocomotion = null;
  let loadToken = 0;
  let lastLook = opts.look || null;
  let lastGunKind = opts.gunKind || 'rifle';
  let avatar = null; // inner content parented under root
  let limbs = { legL: null, legR: null, armL: null, armR: null };
  let walkPhase = 0;
  let gltfFailed = false;

  // Scratch for locomotion crossfade (avoid per-frame allocs for strings only)
  const locoState = { name: 'idle', speed: 0 };

  function clearMixer() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    actions = { idle: null, walk: null, run: null };
    activeLocomotion = null;
  }

  function clearAvatar() {
    clearMixer();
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
    avatar.userData.temporary = true; // TEMPORARY FALLBACK — replace when licensed operator GLB is ready
    tagActor(avatar, actorId);
    root.add(avatar);
    loadState = 'fallback';
  }

  function setupMixer(animRoot, clips, asset) {
    clearMixer();
    if (!clips?.length) return;
    const mapped = mapClipsByHints(clips, asset?.clipHints);
    mixer = new THREE.AnimationMixer(animRoot);
    const hasDistinctIdle = !!(mapped.idle && mapped.walk && mapped.idle !== mapped.walk);
    const hasDistinctRun = !!(mapped.run && mapped.run !== mapped.walk && mapped.run !== mapped.idle);

    function makeAction(clip) {
      if (!clip) return null;
      const a = mixer.clipAction(clip);
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.setLoop(THREE.LoopRepeat, Infinity);
      a.play();
      return a;
    }

    // Do not assume Mixamo/Cesium clips are interchangeable — only use mapped clips.
    actions.idle = makeAction(mapped.idle);
    actions.walk = hasDistinctIdle ? makeAction(mapped.walk) : actions.idle;
    actions.run = hasDistinctRun ? makeAction(mapped.run) : null;

    if (actions.idle) {
      actions.idle.setEffectiveWeight(1);
      // CesiumMan (and similar): sole walk clip reused as idle → freeze at t=0.
      if (!hasDistinctIdle) {
        actions.idle.paused = true;
        actions.idle.time = 0;
      }
      activeLocomotion = 'idle';
    }
  }

  function crossfadeTo(name, fade = 0.18) {
    if (!mixer || activeLocomotion === name) return;
    const next = actions[name] || actions.walk || actions.idle;
    const prev = activeLocomotion ? actions[activeLocomotion] : null;
    if (!next) return;
    if (prev && prev !== next) {
      next.reset();
      next.setEffectiveWeight(1);
      next.paused = false;
      next.crossFadeFrom(prev, fade, false);
    } else {
      next.paused = false;
      next.setEffectiveWeight(1);
    }
    // When only one clip exists, "idle" means pause that clip.
    if (name === 'idle' && actions.idle && actions.idle === actions.walk && !actions.run) {
      actions.idle.paused = true;
    }
    activeLocomotion = name;
  }

  function updateGltfLocomotion(dt, state) {
    if (!mixer) return;
    const speed = state.speed || 0;
    const moving = !!state.moving && speed > 0.55;
    const sprinting = !!state.sprinting && moving;

    let want = 'idle';
    if (moving) want = sprinting && actions.run ? 'run' : 'walk';
    // No dedicated run: speed up walk clip for sprint.
    if (moving && sprinting && !actions.run) want = 'walk';

    crossfadeTo(want);

    const walkAct = actions.walk || actions.idle;
    if (walkAct && want !== 'idle') {
      walkAct.paused = false;
      const base = sprinting ? 1.55 : 1.0;
      const scale = THREE.MathUtils.clamp(speed / (sprinting ? 7.2 : 5.0), 0.55, 1.85) * base;
      walkAct.timeScale = scale;
      if (actions.run && want === 'run') {
        actions.run.timeScale = THREE.MathUtils.clamp(speed / 7.2, 0.7, 1.6);
      }
    }

    mixer.update(dt);
    locoState.name = want;
    locoState.speed = speed;
  }

  function updateProceduralLocomotion(dt, state) {
    const moving = !!state.moving;
    const sprinting = !!state.sprinting;
    const ads = state.ads || 0;
    const firing = !!state.firing;
    if (moving) {
      walkPhase += dt * (sprinting ? 11 : 7.2) * Math.min(1.4, (state.speed || 0) / 4);
    } else {
      walkPhase *= Math.max(0, 1 - dt * 8);
    }
    const swing = Math.sin(walkPhase) * (moving ? (sprinting ? 0.72 : 0.5) : 0.05);
    if (limbs.legL) limbs.legL.rotation.x = swing;
    if (limbs.legR) limbs.legR.rotation.x = -swing;
    const aimLift = ads * 0.55 + (firing ? 0.2 : 0);
    if (limbs.armL) limbs.armL.rotation.x = -swing * 0.55 - aimLift;
    if (limbs.armR) {
      limbs.armR.rotation.x = swing * 0.55 - aimLift * 1.15;
      limbs.armR.rotation.z = -ads * 0.25;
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
      clearAvatar();
      kind = 'gltf';
      avatar = wrapped;
      tagActor(avatar, actorId);
      root.add(avatar);
      setupMixer(cloned, gltf.animations, asset);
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

  // Boot: procedural immediately, then prefer catalogue GLB.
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

    /**
     * Switch character / skin. Safe to call repeatedly.
     * @param {string} id key in CHARACTER_MODELS
     */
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

    /**
     * Apply appearance / loadout gun. GLTF path stores look for later tinting;
     * procedural rebuilds mesh colors immediately.
     */
    rebuildLook(look, gunKind = 'rifle') {
      lastLook = look || null;
      lastGunKind = gunKind || 'rifle';
      if (kind === 'gltf' && loadState === 'ready') {
        // Outfit color binding on GLTF materials is deferred (no warzone operator skins yet).
        return;
      }
      if (loadState === 'loading') return;
      mountProcedural(lastLook, lastGunKind);
      // Keep trying GLTF if we have not permanently failed this session.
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
     * }} state
     */
    sync(dt, state) {
      const crouchScale = state.crouched ? 0.92 : 1;
      root.position.set(state.x, state.y || 0, state.z);
      root.rotation.y = state.yaw || 0;
      root.scale.setScalar(crouchScale);

      if (kind === 'gltf') updateGltfLocomotion(dt, state);
      else updateProceduralLocomotion(dt, state);
    },

    dispose() {
      loadToken += 1;
      clearAvatar();
    },
  };
}
