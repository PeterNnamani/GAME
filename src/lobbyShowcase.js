import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createWorldGun, realism, part } from './realism.js';
import {
  ASSET_CATALOGUE,
  CHARACTER_MODELS,
  getAsset,
  getDefaultCharacterModel,
} from './assets/catalogue.js';
import { clearGltfCache, loadGltf, mapClipsByHints } from './assets/loader.js';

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

  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const height = Math.max(size.y, 0.001);
  const baseScale = (asset?.scale ?? 1) * (TARGET_HEIGHT / height);
  scene.scale.setScalar(baseScale);
  scene.updateMatrixWorld(true);

  const box2 = new THREE.Box3().setFromObject(scene);
  const min = box2.min;
  const c2 = new THREE.Vector3();
  box2.getCenter(c2);
  scene.position.x -= c2.x;
  scene.position.z -= c2.z;
  scene.position.y -= min.y;
  if (asset?.fit?.y) scene.position.y += asset.fit.y;
  if (asset?.fit?.yaw) scene.rotation.y = asset.fit.yaw;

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
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.set(0.9, 1.35, 3.6);
  camera.lookAt(0, 1.15, 0);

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
  const spot = new THREE.SpotLight(0xffffff, 12, 12, 0.45, 0.55, 1.2);
  spot.position.set(0.4, 4.2, 2.5);
  spot.target.position.set(0, 1.2, 0);
  scene.add(spot, spot.target);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 48),
    new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.35, metalness: 0.55 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.22, 48),
    new THREE.MeshStandardMaterial({ color: 0xe11d2e, emissive: 0xe11d2e, emissiveIntensity: 0.55, roughness: 0.4 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  scene.fog = new THREE.FogExp2(0x0a0c10, 0.045);

  const loadingEl = ensureLoadingUi(canvas);

  let operator = null;
  let mixer = null;
  let clock = new THREE.Clock();
  let yaw = 0.35;
  let t = 0;
  let running = false;
  let raf = 0;
  let autoSpin = true;
  let spinHold = 0;
  let loadToken = 0;
  let characterId = getDefaultCharacterModel()?.id || null;
  let lastColors = null;
  let lastWeaponId = 'carbine';
  let loadState = 'idle'; // idle | loading | ready | fallback
  let gltfFailed = false;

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

  function resize() {
    const w = canvas.clientWidth || 420;
    const h = canvas.clientHeight || 560;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function clearOperator() {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    if (operator) {
      scene.remove(operator);
      disposeObject(operator);
      operator = null;
    }
  }

  function mountProcedural(colors, weaponId) {
    clearOperator();
    const c = colors || lastColors || {
      skin: '#c68642', hair: '#1a120e', torso: '#2a3038', vest: '#1a1e24',
      pants: '#1c2026', accent: '#e11d2e', _id: 'operator',
    };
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
  }

  function playPreferredClips(gltf, asset) {
    const clips = gltf.animations || [];
    if (!clips.length) return null;
    const mapped = mapClipsByHints(clips, asset?.clipHints);
    const m = new THREE.AnimationMixer(gltf.scene);
    // Prefer idle; if the only clip is walk-like, still play it (CesiumMan).
    const primary = mapped.idle || mapped.primary;
    if (primary) {
      const action = m.clipAction(primary);
      action.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.25).play();
    }
    // Only layer walk if it is a distinct clip from idle.
    if (mapped.walk && mapped.idle && mapped.walk !== mapped.idle) {
      // Keep walk available for later character API; idle is the lobby default.
      m.userData = { ...(m.userData || {}), walkClip: mapped.walk, idleClip: mapped.idle, runClip: mapped.run };
    } else {
      m.userData = {
        ...(m.userData || {}),
        walkClip: mapped.walk,
        idleClip: mapped.idle,
        runClip: mapped.run,
      };
    }
    return m;
  }

  async function loadCharacterModel(id, colors, weaponId) {
    const token = ++loadToken;
    const model = CHARACTER_MODELS[id] || getDefaultCharacterModel();
    characterId = model?.id || id || null;
    const asset = model ? getAsset(model.assetId) : null;

    if (!asset || asset.status === 'missing') {
      gltfFailed = true;
      mountProcedural(colors, weaponId);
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
      const animSource = { scene: cloned, animations: gltf.animations };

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
    } catch (err) {
      console.warn('[lobbyShowcase] GLTF load failed, using procedural fallback:', err);
      clearGltfCache(asset.id);
      if (token !== loadToken) return;
      gltfFailed = true;
      mountProcedural(colors, weaponId);
      setLoadingUi('fallback', 'Load failed — temporary procedural operator');
    }
  }

  /**
   * Switch lobby character / skin. Safe to call repeatedly.
   * @param {string} id key in CHARACTER_MODELS
   */
  function setCharacter(id) {
    const next = CHARACTER_MODELS[id] ? id : getDefaultCharacterModel()?.id;
    if (!next) {
      mountProcedural(lastColors, lastWeaponId);
      setLoadingUi('fallback', 'No character models catalogued');
      return;
    }
    characterId = next;
    gltfFailed = false;
    return loadCharacterModel(next, lastColors, lastWeaponId);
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

  function setLook(colors, weaponId) {
    lastColors = colors;
    lastWeaponId = weaponId || 'carbine';
    if (colors?.accent) {
      ring.material.color.set(colors.accent);
      ring.material.emissive.set(colors.accent);
    }

    // GLTF operator mounted — keep mesh; outfit tinting lands in a later phase.
    if (operator?.userData?.kind === 'gltf' && loadState === 'ready') return;
    // Already loading a catalogue model.
    if (loadState === 'loading') return;
    // Procedural fallback: refresh colors/weapon without re-hitting the network.
    if (operator?.userData?.kind === 'procedural') {
      mountProcedural(colors, weaponId);
      return;
    }
    // First paint: prefer catalogue GLB when available.
    const def = getDefaultCharacterModel();
    if (def && !gltfFailed) return loadCharacterModel(def.id, colors, weaponId);
    mountProcedural(colors, weaponId);
  }

  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    t += dt;
    if (spinHold > 0) spinHold -= dt;
    if (autoSpin && spinHold <= 0) yaw += 0.0045;
    if (mixer) mixer.update(dt);
    if (operator) {
      operator.rotation.y = yaw;
      const ud = operator.userData;
      if (ud.kind === 'procedural') {
        const breathe = Math.sin(t * 2.1) * 0.012;
        ud.body.position.y = breathe;
        ud.armL.rotation.x = Math.sin(t * 1.4) * 0.04;
        ud.armR.rotation.x = -0.35 + Math.sin(t * 1.4 + 1) * 0.03;
        ud.legL.rotation.x = Math.sin(t * 1.1) * 0.03;
        ud.legR.rotation.x = -Math.sin(t * 1.1) * 0.03;
      }
    }
    spot.intensity = 10 + Math.sin(t * 1.5) * 1.5;
    renderer.render(scene, camera);
  }

  function start() {
    if (running) return;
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

  return {
    setLook,
    setCharacter,
    listCharacters,
    getCharacterId: () => characterId,
    getLoadState: () => loadState,
    start,
    stop,
    resize,
    nudgeYaw,
    setAutoSpin,
  };
}
