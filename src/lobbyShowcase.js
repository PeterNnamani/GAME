import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createWorldGun, realism, part } from './realism.js';
import {
  ASSET_CATALOGUE,
  CHARACTER_MODELS,
  getAsset,
  getDefaultCharacterModel,
} from './assets/catalogue.js';
import { clearGltfCache, loadGltf, mapClipsByHints, resolveCharacterClips } from './assets/loader.js';
import { createWeaponVisual } from './weaponVisual.js';
import { holdPoseFor } from './weapons/definitions.js';

function hex(str) {
  return new THREE.Color(str);
}

function mat(color, extras = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: typeof color === 'string' ? hex(color) : color,
    roughness: 0.72,
    metalness: 0.08,
    ...extras,
  });
  m.userData.lobbyOwned = true;
  return m;
}

/** Full-body procedural lobby operator — temporary fallback when GLB is missing/fails. */
function buildOperator(colors, weaponId = 'carbine') {
  const R = realism();
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = mat(colors.skin, { roughness: 0.55, metalness: 0.02 });
  const hair = mat(colors.hair, { roughness: 0.9 });
  const torso = mat(colors.torso, { roughness: 0.82 });
  const vest = mat(colors.vest, { roughness: 0.65, metalness: 0.22 });
  const pants = mat(colors.pants, { roughness: 0.88 });
  const accent = mat(colors.accent, { roughness: 0.4, metalness: 0.55 });
  const boot = mat('#0e1012', { roughness: 0.5, metalness: 0.2 });
  const glove = mat('#141618', { roughness: 0.6, metalness: 0.15 });
  const eyeW = mat('#f2efe8', { roughness: 0.25 });
  const pupil = mat('#120c08', { roughness: 0.2 });

  const legL = new THREE.Group();
  legL.position.set(-0.12, 0.98, 0);
  legL.add(part(new THREE.CapsuleGeometry(0.09, 0.34, 6, 12), pants, 0, -0.2, 0));
  legL.add(part(new THREE.CapsuleGeometry(0.075, 0.32, 6, 12), pants, 0, -0.56, 0.01));
  legL.add(part(new THREE.BoxGeometry(0.14, 0.1, 0.28), boot, 0, -0.78, 0.05));
  legL.add(part(new THREE.BoxGeometry(0.12, 0.04, 0.1), boot, 0, -0.74, 0.16));

  const legR = new THREE.Group();
  legR.position.set(0.12, 0.98, 0);
  legR.add(part(new THREE.CapsuleGeometry(0.09, 0.34, 6, 12), pants, 0, -0.2, 0));
  legR.add(part(new THREE.CapsuleGeometry(0.075, 0.32, 6, 12), pants, 0, -0.56, 0.01));
  legR.add(part(new THREE.BoxGeometry(0.14, 0.1, 0.28), boot, 0, -0.78, 0.05));
  legR.add(part(new THREE.BoxGeometry(0.12, 0.04, 0.1), boot, 0, -0.74, 0.16));

  const armL = new THREE.Group();
  armL.position.set(-0.32, 1.48, 0);
  armL.rotation.z = 0.12;
  armL.add(part(new THREE.CapsuleGeometry(0.055, 0.24, 5, 10), torso, 0, -0.16, 0));
  armL.add(part(new THREE.CapsuleGeometry(0.045, 0.22, 5, 10), skin, 0, -0.42, 0.02));
  armL.add(part(new THREE.SphereGeometry(0.048, 12, 10), glove, 0, -0.58, 0.03));

  const armR = new THREE.Group();
  armR.position.set(0.32, 1.48, 0);
  armR.rotation.z = -0.22;
  armR.rotation.x = -0.35;
  armR.add(part(new THREE.CapsuleGeometry(0.055, 0.24, 5, 10), torso, 0, -0.16, 0));
  armR.add(part(new THREE.CapsuleGeometry(0.045, 0.22, 5, 10), skin, 0, -0.42, 0.02));
  const handR = part(new THREE.SphereGeometry(0.048, 12, 10), glove, 0, -0.58, 0.03);
  armR.add(handR);

  const hips = part(new THREE.CapsuleGeometry(0.17, 0.14, 5, 12), pants, 0, 1.05, 0);
  const chest = part(new THREE.CapsuleGeometry(0.19, 0.42, 6, 14), torso, 0, 1.36, 0);
  const plate = part(new THREE.BoxGeometry(0.36, 0.38, 0.16), vest, 0, 1.38, 0.02);
  const plateFront = part(new THREE.BoxGeometry(0.24, 0.22, 0.05), mat(colors.vest, { roughness: 0.45, metalness: 0.35 }), 0, 1.4, -0.08);
  const pouchL = part(new THREE.BoxGeometry(0.09, 0.08, 0.06), vest, -0.14, 1.18, -0.1);
  const pouchR = part(new THREE.BoxGeometry(0.09, 0.08, 0.06), vest, 0.14, 1.18, -0.1);
  const strapL = part(new THREE.BoxGeometry(0.05, 0.42, 0.04), accent, -0.14, 1.42, -0.1);
  const strapR = part(new THREE.BoxGeometry(0.05, 0.42, 0.04), accent, 0.14, 1.42, -0.1);
  const belt = part(new THREE.BoxGeometry(0.38, 0.06, 0.2), mat('#0a0c0e', { metalness: 0.3 }), 0, 1.12, 0);
  const buckle = part(new THREE.BoxGeometry(0.08, 0.05, 0.04), accent, 0, 1.12, -0.1);

  const neck = part(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12), skin, 0, 1.62, 0);
  const head = part(new THREE.SphereGeometry(0.135, 24, 20), skin, 0, 1.78, 0);
  head.userData.head = true;
  const hairCap = part(new THREE.SphereGeometry(0.14, 18, 14), hair, 0, 1.86, 0.01);
  hairCap.scale.set(1.02, 0.72, 1.05);
  const brow = part(new THREE.BoxGeometry(0.1, 0.014, 0.014), hair, 0, 1.84, -0.11);
  const nose = part(new THREE.BoxGeometry(0.022, 0.034, 0.028), skin, 0, 1.76, -0.13);
  const mouth = part(new THREE.BoxGeometry(0.05, 0.012, 0.012), mat('#5a3028'), 0, 1.68, -0.12);
  const earL = part(new THREE.SphereGeometry(0.028, 10, 8), skin, -0.13, 1.77, 0);
  const earR = part(new THREE.SphereGeometry(0.028, 10, 8), skin, 0.13, 1.77, 0);
  const eyeL = part(new THREE.SphereGeometry(0.02, 12, 10), eyeW, -0.045, 1.8, -0.115);
  const eyeR = part(new THREE.SphereGeometry(0.02, 12, 10), eyeW, 0.045, 1.8, -0.115);
  const pL = part(new THREE.SphereGeometry(0.009, 10, 8), pupil, -0.045, 1.8, -0.13);
  const pR = part(new THREE.SphereGeometry(0.009, 10, 8), pupil, 0.045, 1.8, -0.13);

  const helm = part(new THREE.SphereGeometry(0.148, 18, 14), vest, 0, 1.88, 0);
  helm.scale.set(1.05, 0.55, 1.08);
  const visor = part(new THREE.BoxGeometry(0.16, 0.04, 0.08), mat('#0a1218', { roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.85 }), 0, 1.82, -0.1);
  const nvg = part(new THREE.BoxGeometry(0.1, 0.04, 0.08), accent, 0, 1.92, -0.08);

  const chain = part(new THREE.TorusGeometry(0.09, 0.014, 8, 16), accent, 0, 1.42, -0.14);
  chain.rotation.x = Math.PI / 2;

  const gunKind =
    weaponId === 'knife' ? 'knife' :
    weaponId === 'pistol' || weaponId === 'deagle' ? 'pistol' :
    weaponId === 'smg' ? 'smg' :
    weaponId === 'dmr' || weaponId === 'kar98' ? 'dmr' :
    weaponId === 'lmg' ? 'lmg' : 'rifle';
  const gun = createWorldGun(gunKind);
  gun.position.set(0.02, -0.55, -0.22);
  gun.rotation.set(0.15, 0.9, 0.35);
  gun.scale.setScalar(1.15);
  armR.add(gun);

  body.add(
    legL, legR, armL, armR,
    hips, chest, plate, plateFront, pouchL, pouchR, strapL, strapR, belt, buckle,
    neck, head, hairCap, brow, nose, mouth, earL, earR, eyeL, eyeR, pL, pR,
    helm, visor, nvg, chain,
  );

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);

  root.userData = {
    kind: 'procedural',
    temporary: true,
    body, legL, legR, armL, armR, chain, helm, visor, nvg, gun, colors,
  };
  return root;
}

const TARGET_HEIGHT = 1.82;

function disposeObject(root) {
  if (!root) return;
  const owned = new Set();
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const list = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of list) {
      if (!m) continue;
      // Dispose textures only on lobby-owned procedural mats; GLTF textures come from loader cache.
      if (m.userData?.lobbyOwned) {
        if (owned.has(m)) continue;
        owned.add(m);
        m.dispose();
      }
    }
  });
}

function fitGltfToLobby(scene, asset) {
  const wrap = new THREE.Group();
  wrap.add(scene);

  // Orientation corrections first (many GLTFs need pitch/roll), then scale + ground.
  if (asset?.fit?.pitch != null) scene.rotation.x = asset.fit.pitch;
  if (asset?.fit?.roll != null) scene.rotation.z = asset.fit.roll;
  if (asset?.fit?.yaw != null) scene.rotation.y = asset.fit.yaw;

  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  box.getSize(size);

  // Use the longest axis as height if the asset was authored Z-up / sideways.
  const heightAxis = size.y >= size.x && size.y >= size.z ? 'y'
    : size.z >= size.x ? 'z' : 'x';
  if (heightAxis === 'z' && asset?.fit?.pitch == null) {
    scene.rotation.x = -Math.PI / 2;
    scene.updateMatrixWorld(true);
    box.setFromObject(scene);
    box.getSize(size);
  } else if (heightAxis === 'x' && asset?.fit?.roll == null) {
    scene.rotation.z = Math.PI / 2;
    scene.updateMatrixWorld(true);
    box.setFromObject(scene);
    box.getSize(size);
  }

  const height = Math.max(size.y, 0.001);
  const baseScale = (asset?.scale ?? 1) * (TARGET_HEIGHT / height);
  scene.scale.setScalar(baseScale);
  scene.updateMatrixWorld(true);

  const box2 = new THREE.Box3().setFromObject(scene);
  const c2 = new THREE.Vector3();
  box2.getCenter(c2);
  // Feet on ground, horizontal center at origin — turntable pivots around body axis.
  scene.position.x -= c2.x;
  scene.position.z -= c2.z;
  scene.position.y -= box2.min.y;
  if (asset?.fit?.y) scene.position.y += asset.fit.y;
  scene.updateMatrixWorld(true);

  scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m && m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        }
      }
    }
  });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.name = 'lobbyShadow';
  wrap.add(shadow);

  wrap.userData = {
    kind: 'gltf',
    temporary: asset?.status !== 'ready',
    body: scene,
    assetId: asset?.id || null,
  };
  return wrap;
}

function ensureLoadingUi(canvas) {
  const stage = canvas.parentElement;
  if (!stage) return null;
  let el = stage.querySelector('.operator-loading');
  if (el) return el;
  el = document.createElement('div');
  el.className = 'operator-loading';
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = '<span class="operator-loading-bar"></span><span class="operator-loading-label">Loading operator…</span>';
  stage.appendChild(el);
  return el;
}

export function createLobbyShowcase(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  // LOCKED (user): large hero FOV — do not retune. Distance recomputed by frameOperator().
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  camera.position.set(0.28, 0.92, 3.55);
  camera.lookAt(0, 0.9, 0);

  scene.add(new THREE.AmbientLight(0x6a7a90, 0.35));
  const hemi = new THREE.HemisphereLight(0xffd4a8, 0x1a1520, 0.65);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe6c8, 2.4);
  key.position.set(2.5, 4.5, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6ab0ff, 1.4);
  rim.position.set(-3, 2.5, -2);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xff6a4a, 0.45);
  fill.position.set(-1.5, 1.2, 3);
  scene.add(fill);
  const spot = new THREE.SpotLight(0xffffff, 12, 14, 0.5, 0.55, 1.2);
  spot.position.set(0.5, 5.2, 3.2);
  spot.target.position.set(0, 0.9, 0);
  scene.add(spot, spot.target);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 48),
    new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.35, metalness: 0.55 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  // Pedestal ring matched to closer hero camera (~1.8 m operator).
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.68, 48),
    new THREE.MeshStandardMaterial({ color: 0xe11d2e, emissive: 0xe11d2e, emissiveIntensity: 0.55, roughness: 0.4 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  scene.fog = new THREE.FogExp2(0x0a0c10, 0.028);

  const loadingEl = ensureLoadingUi(canvas);

  let operator = null;
  let mixer = null;
  let clock = new THREE.Clock();
  let yaw = 0.22;
  let t = 0;
  let running = false;
  let raf = 0;
  let autoSpin = true;
  let spinHold = 0;
  let loadToken = 0;
  let characterId = getDefaultCharacterModel()?.id || null;
  let lastColors = null;
  let lastWeaponId = 'carbine';
  let lastSecondaryId = 'pistol';
  let loadState = 'idle'; // idle | loading | ready | fallback
  let gltfFailed = false;
  let primaryGun = null;
  let secondaryGun = null;
  let weaponsToken = 0;

  function setLoadingUi(state, detail = '') {
    loadState = state;
    if (!loadingEl) return;
    const label = loadingEl.querySelector('.operator-loading-label');
    if (state === 'loading') {
      loadingEl.classList.add('on');
      loadingEl.classList.remove('error');
      if (label) label.textContent = detail || 'Loading operator…';
    } else if (state === 'fallback') {
      loadingEl.classList.add('on', 'error');
      if (label) label.textContent = detail || 'Using temporary procedural operator';
      // Auto-hide fallback notice after a moment so branding stays clean.
      window.setTimeout(() => {
        if (loadState === 'fallback') loadingEl.classList.remove('on');
      }, 2800);
    } else {
      loadingEl.classList.remove('on', 'error');
    }
  }

  /**
   * Hero framing — FOV 28, fill 1.05. Leave this alone unless the user asks again.
   * Scale stays TARGET_HEIGHT at load; slight head clip is acceptable.
   */
  function frameOperator() {
    const w = canvas.clientWidth || 420;
    const h = canvas.clientHeight || 560;
    camera.aspect = Math.max(w / h, 0.2);
    camera.fov = 28;
    camera.updateProjectionMatrix();

    if (operator) operator.scale.set(1, 1, 1);

    const height = TARGET_HEIGHT;
    const padTop = 0.03;
    const padBot = 0.08; // pedestal ring under boots
    const span = height + padTop + padBot;
    const midY = (height + padTop - padBot) * 0.5;
    const fill = 1.05; // taller on-screen hero (was 0.82 — read too tiny)
    const fitH = span / fill;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    // Exact distance for fill — do not clamp farther (that shrinks the hero).
    const dist = (fitH * 0.5) / Math.tan(vFov * 0.5);

    const yawOff = 0.12;
    camera.position.set(Math.sin(yawOff) * dist, midY + 0.02, Math.cos(yawOff) * dist);
    camera.lookAt(0, midY, 0);
    spot.position.set(0.35, height * 1.25, dist * 0.45);
    spot.target.position.set(0, midY, 0);
    spot.target.updateMatrixWorld();
  }

  function resize() {
    const w = canvas.clientWidth || 420;
    const h = canvas.clientHeight || 560;
    renderer.setSize(w, h, false);
    frameOperator();
  }

  function clearLobbyWeapons() {
    if (primaryGun?.parent) primaryGun.parent.remove(primaryGun);
    if (secondaryGun?.parent) secondaryGun.parent.remove(secondaryGun);
    primaryGun = null;
    secondaryGun = null;
  }

  function clearOperator() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    clearLobbyWeapons();
    if (operator) {
      scene.remove(operator);
      disposeObject(operator);
      operator = null;
    }
  }

  function findLobbyBone(root, hints) {
    let best = null;
    let bestScore = 0;
    root.traverse((o) => {
      const n = (o.name || '').toLowerCase();
      if (!n) return;
      let score = 0;
      for (const h of hints) {
        if (n.includes(h)) score += h.length + 2;
      }
      if (n.includes('right') || n.includes('_r')) score += 3;
      if (score > bestScore) {
        bestScore = score;
        best = o;
      }
    });
    return bestScore >= 4 ? best : null;
  }

  /** Visible tactical gear hung on the body (armor plate, pouches, grenades). */
  function attachLobbyGear(root) {
    if (!root || root.userData?.lobbyGear) return;
    const gear = new THREE.Group();
    gear.name = 'lobbyGear';
    const vestMat = mat('#1a1e22', { roughness: 0.55, metalness: 0.35 });
    const pouchMat = mat('#14181c', { roughness: 0.7, metalness: 0.15 });
    const bombMat = mat('#2a3228', { roughness: 0.45, metalness: 0.4 });
    const pinMat = mat('#c9a227', { roughness: 0.35, metalness: 0.7 });

    const plate = part(new THREE.BoxGeometry(0.28, 0.32, 0.06), vestMat, 0, 1.34, 0.14);
    const pouchL = part(new THREE.BoxGeometry(0.08, 0.1, 0.06), pouchMat, -0.14, 1.12, 0.12);
    const pouchR = part(new THREE.BoxGeometry(0.08, 0.1, 0.06), pouchMat, 0.14, 1.12, 0.12);
    const pouchBelt = part(new THREE.BoxGeometry(0.1, 0.08, 0.07), pouchMat, -0.18, 1.05, -0.08);
    const frag1 = part(new THREE.CylinderGeometry(0.028, 0.032, 0.09, 10), bombMat, 0.2, 1.08, 0.02);
    const frag2 = part(new THREE.CylinderGeometry(0.028, 0.032, 0.09, 10), bombMat, 0.26, 1.08, -0.02);
    const pin1 = part(new THREE.SphereGeometry(0.012, 8, 6), pinMat, 0.2, 1.13, 0.02);
    const pin2 = part(new THREE.SphereGeometry(0.012, 8, 6), pinMat, 0.26, 1.13, -0.02);
    const strap = part(new THREE.BoxGeometry(0.04, 0.36, 0.03), vestMat, -0.12, 1.4, -0.1);
    gear.add(plate, pouchL, pouchR, pouchBelt, frag1, frag2, pin1, pin2, strap);

    const spine = findLobbyBone(root.userData?.body || root, ['spine', 'chest', 'torso', 'hips', 'pelvis']);
    if (spine) {
      spine.add(gear);
      gear.position.set(0, 0, 0);
      gear.scale.setScalar(0.55);
    } else {
      root.add(gear);
    }
    root.userData.lobbyGear = gear;
  }

  function applyLobbyPose(obj, pose) {
    obj.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    obj.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
    obj.scale.setScalar(pose.scale ?? 1);
  }

  async function attachLobbyWeapons(primaryId, secondaryId) {
    const token = ++weaponsToken;
    const pid = primaryId || lastWeaponId || 'carbine';
    let sid = secondaryId || lastSecondaryId || 'pistol';
    if (sid === pid) sid = pid === 'pistol' ? 'knife' : 'pistol';
    lastWeaponId = pid;
    lastSecondaryId = sid;
    if (!operator) return;

    clearLobbyWeapons();

    const [prim, sec] = await Promise.all([
      createWeaponVisual(pid),
      createWeaponVisual(sid),
    ]);
    if (token !== weaponsToken || !operator) return;

    primaryGun = prim.group;
    secondaryGun = sec.group;

    const body = operator.userData?.body || operator;
    if (operator.userData?.kind === 'procedural' && operator.userData?.armR) {
      // Replace embedded procedural gun on arm with catalogue visual.
      if (operator.userData.gun?.parent) operator.userData.gun.parent.remove(operator.userData.gun);
      operator.userData.armR.add(primaryGun);
      primaryGun.position.set(0.02, -0.55, -0.22);
      primaryGun.rotation.set(0.15, 0.9, 0.35);
      primaryGun.scale.setScalar(1.15);
      operator.add(secondaryGun);
      applyLobbyPose(secondaryGun, {
        pos: [0.08, 1.35, -0.22],
        rot: [-0.2, 0.1, 0.85],
        scale: 0.95,
      });
    } else {
      const hand = findLobbyBone(body, ['hand', 'wrist', 'palm']);
      if (hand) {
        hand.add(primaryGun);
        applyLobbyPose(primaryGun, {
          pos: [0.02, -0.04, 0.08],
          rot: [1.35, 0.05, -0.15],
          scale: 1,
        });
      } else {
        operator.add(primaryGun);
        applyLobbyPose(primaryGun, holdPoseFor(pid));
      }
      // Holster on operator root — Mixamo spine bone scales blow up BACK_HOLSTER_POSE.
      operator.add(secondaryGun);
      applyLobbyPose(secondaryGun, {
        pos: [0.12, 1.12, -0.2],
        rot: [-0.25, 0.08, 0.78],
        scale: 0.88,
      });
    }
    primaryGun.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    secondaryGun.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }

  function defaultColors() {
    return lastColors || {
      skin: '#c68642', hair: '#1a120e', torso: '#2a3038', vest: '#1a1e24',
      pants: '#1c2026', accent: '#e11d2e', _id: 'operator',
    };
  }

  function mountProcedural(colors, weaponId, secondaryId) {
    clearOperator();
    const c = colors || defaultColors();
    lastColors = c;
    operator = buildOperator(c, weaponId || lastWeaponId);
    operator.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const street = ['crimson', 'gold'].includes(c._id);
    operator.userData.chain.visible = street;
    operator.userData.helm.visible = !street;
    operator.userData.visor.visible = !street;
    operator.userData.nvg.visible = !street;
    scene.add(operator);
    if (c.accent) {
      ring.material.color.set(c.accent);
      ring.material.emissive.set(c.accent);
    }
    attachLobbyWeapons(weaponId || lastWeaponId, secondaryId || lastSecondaryId);
    frameOperator();
    if (loadState !== 'loading') loadState = 'fallback';
  }

  /** Sync placeholder so the canvas is never empty while a GLB loads. */
  function ensurePlaceholder(colors, weaponId, secondaryId) {
    if (operator?.userData?.kind === 'gltf' && loadState === 'ready') return;
    if (operator?.userData?.kind === 'procedural') {
      // Keep existing procedural visible; refresh loadout colors if provided.
      if (colors?.accent) {
        ring.material.color.set(colors.accent);
        ring.material.emissive.set(colors.accent);
      }
      return;
    }
    mountProcedural(colors, weaponId, secondaryId);
  }

  function playPreferredClips(gltf, asset) {
    const clips = gltf.animations || [];
    if (!clips.length) return null;
    const mapped = mapClipsByHints(clips, asset?.clipHints);
    const m = new THREE.AnimationMixer(gltf.scene);
    // Standing idle only — never aim_crouch_idle / prone / walk as lobby default.
    const exactIdle = clips.find((c) => {
      const n = (c.name || '').toLowerCase();
      return n === 'idle' || n === 'ready_idle' || n === 'idle_neutral'
        || n.endsWith('|idle') || n.endsWith('|idle_neutral');
    });
    const primary = exactIdle || mapped.idle;
    if (primary && primary !== mapped.walk && primary !== mapped.run) {
      const action = m.clipAction(primary);
      action.reset().setLoop(THREE.LoopOnce, 1).play();
      // Settle into a standing pose, then freeze — looping idle arm/hand tracks
      // read as “hand swing” on the lobby turntable.
      m.update(0.2);
      action.paused = true;
      m.timeScale = 0;
    }
    m.userData = {
      ...(m.userData || {}),
      walkClip: mapped.walk,
      idleClip: exactIdle || mapped.idle,
      runClip: mapped.run,
      frozen: true,
    };
    return m;
  }

  async function loadCharacterModel(id, colors, weaponId, secondaryId) {
    const token = ++loadToken;
    const model = CHARACTER_MODELS[id] || getDefaultCharacterModel();
    characterId = model?.id || id || null;
    const asset = model ? getAsset(model.assetId) : null;

    // Always keep something on screen while the GLB streams in.
    ensurePlaceholder(colors, weaponId, secondaryId);

    if (!asset || asset.status === 'missing') {
      gltfFailed = true;
      if (!operator || operator.userData?.kind !== 'procedural') {
        mountProcedural(colors, weaponId, secondaryId);
      }
      setLoadingUi('fallback', 'Operator model missing — temporary procedural');
      return;
    }

    setLoadingUi('loading', 'Loading operator…');
    try {
      const gltf = await loadGltf(asset.id, {
        onProgress: (r) => {
          if (token !== loadToken || !loadingEl) return;
          const label = loadingEl.querySelector('.operator-loading-label');
          if (label) label.textContent = `Loading operator… ${Math.round(r * 100)}%`;
        },
      });
      if (token !== loadToken) return;

      // SkeletonUtils.clone preserves skinned bind poses for AnimationMixer.
      const cloned = cloneSkeleton(gltf.scene);
      const wrapped = fitGltfToLobby(cloned, asset);
      const clips = await resolveCharacterClips(gltf);
      if (token !== loadToken) return;
      const animSource = { scene: cloned, animations: clips };

      clearOperator();
      operator = wrapped;
      scene.add(operator);
      mixer = playPreferredClips(animSource, asset);
      clock.getDelta();
      gltfFailed = false;

      if (colors?.accent) {
        ring.material.color.set(colors.accent);
        ring.material.emissive.set(colors.accent);
      }
      setLoadingUi('ready');
      attachLobbyGear(operator);
      await attachLobbyWeapons(weaponId || lastWeaponId, secondaryId || lastSecondaryId);
      frameOperator();
    } catch (err) {
      console.warn('[lobbyShowcase] GLTF load failed, using procedural fallback:', err);
      clearGltfCache(asset.id);
      if (token !== loadToken) return;
      gltfFailed = true;
      if (!operator || operator.userData?.kind !== 'procedural') {
        mountProcedural(colors, weaponId, secondaryId);
      }
      setLoadingUi('fallback', 'Load failed — temporary procedural operator');
    }
  }

  /**
   * Warm the GLTF cache during splash/boot so lobby swap is near-instant.
   */
  function preloadDefault() {
    const model = getDefaultCharacterModel();
    const asset = model ? getAsset(model.assetId) : null;
    if (!asset || asset.status === 'missing') return Promise.resolve(null);
    return loadGltf(asset.id).catch((err) => {
      console.warn('[lobbyShowcase] preload failed:', err);
      return null;
    });
  }

  /**
   * Switch lobby character / skin. Safe to call repeatedly.
   * @param {string} id key in CHARACTER_MODELS
   */
  function setCharacter(id) {
    const next = CHARACTER_MODELS[id] ? id : getDefaultCharacterModel()?.id;
    ensurePlaceholder(lastColors, lastWeaponId, lastSecondaryId);
    if (!next) {
      mountProcedural(lastColors, lastWeaponId, lastSecondaryId);
      setLoadingUi('fallback', 'No character models catalogued');
      return;
    }
    if (characterId === next && operator?.userData?.kind === 'gltf' && loadState === 'ready') {
      return;
    }
    characterId = next;
    gltfFailed = false;
    return loadCharacterModel(next, lastColors, lastWeaponId, lastSecondaryId);
  }

  function listCharacters() {
    return Object.values(CHARACTER_MODELS).map((c) => ({
      id: c.id,
      label: c.label,
      assetId: c.assetId,
      status: ASSET_CATALOGUE[c.assetId]?.status || 'missing',
      default: !!c.default,
    }));
  }

  /**
   * @param {object} colors
   * @param {string} [weaponId] primary
   * @param {string} [secondaryId] holstered secondary
   */
  function setLook(colors, weaponId, secondaryId) {
    lastColors = colors || lastColors;
    lastWeaponId = weaponId || lastWeaponId || 'carbine';
    lastSecondaryId = secondaryId || lastSecondaryId || 'pistol';
    if (colors?.accent) {
      ring.material.color.set(colors.accent);
      ring.material.emissive.set(colors.accent);
    }

    // Instant paint — never leave the canvas blank.
    ensurePlaceholder(lastColors, lastWeaponId, lastSecondaryId);

    // GLTF operator mounted — refresh weapons so loadout changes show in lobby.
    if (operator?.userData?.kind === 'gltf' && loadState === 'ready') {
      attachLobbyWeapons(lastWeaponId, lastSecondaryId);
      return;
    }
    // Already streaming a catalogue model — placeholder stays up; stash ids for attach.
    if (loadState === 'loading') return;

    // Procedural on screen: kick off GLB upgrade (or remount if load previously failed).
    const wantId = characterId || getDefaultCharacterModel()?.id;
    if (wantId && !gltfFailed) {
      return loadCharacterModel(wantId, lastColors, lastWeaponId, lastSecondaryId);
    }
    if (!operator) mountProcedural(lastColors, lastWeaponId, lastSecondaryId);
  }

  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    t += dt;
    if (spinHold > 0) spinHold -= dt;
    if (autoSpin && spinHold <= 0) yaw += 0.0045;
    // Frozen lobby pose — skip mixer advances so hand/arm tracks never swing while spinning.
    if (mixer && !mixer.userData?.frozen) mixer.update(dt);
    if (operator) {
      operator.rotation.y = yaw;
      const ud = operator.userData;
      if (ud.kind === 'procedural') {
        // Subtle breath only — no arm/leg sway (read as hand swing during rotate).
        ud.body.position.y = Math.sin(t * 2.1) * 0.012;
        ud.armL.rotation.x = 0;
        ud.armR.rotation.x = -0.35;
        ud.legL.rotation.x = 0;
        ud.legR.rotation.x = 0;
      }
    }
    spot.intensity = 10 + Math.sin(t * 1.5) * 1.5;
    renderer.render(scene, camera);
  }

  function start() {
    // Guarantee a visible body on first paint (before any async GLB).
    ensurePlaceholder(lastColors, lastWeaponId, lastSecondaryId);
    if (running) {
      resize();
      return;
    }
    running = true;
    clock.start();
    resize();
    tick();
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);

  function nudgeYaw(delta) {
    yaw += delta;
    spinHold = 2.5;
    if (operator) operator.rotation.y = yaw;
  }

  function setAutoSpin(on) {
    autoSpin = !!on;
  }

  // Sync placeholder at construction so the first start()/setLook is never blank.
  ensurePlaceholder(null, lastWeaponId, lastSecondaryId);

  return {
    setLook,
    setCharacter,
    listCharacters,
    getCharacterId: () => characterId,
    getLoadState: () => loadState,
    preloadDefault,
    start,
    stop,
    resize,
    nudgeYaw,
    setAutoSpin,
  };
}
