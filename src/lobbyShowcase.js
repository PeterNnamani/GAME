import * as THREE from 'three';
import { createWorldGun, realism, part } from './realism.js';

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

/** Full-body lobby operator — MetaHuman-style turntable showcase. */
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

  // --- Legs (thigh + shin + boot) ---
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

  // --- Arms ---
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

  // --- Torso stack ---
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

  // --- Head ---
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

  // Helmet / visor for operator kits
  const helm = part(new THREE.SphereGeometry(0.148, 18, 14), vest, 0, 1.88, 0);
  helm.scale.set(1.05, 0.55, 1.08);
  const visor = part(new THREE.BoxGeometry(0.16, 0.04, 0.08), mat('#0a1218', { roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.85 }), 0, 1.82, -0.1);
  const nvg = part(new THREE.BoxGeometry(0.1, 0.04, 0.08), accent, 0, 1.92, -0.08);

  // Chain for street outfits
  const chain = part(new THREE.TorusGeometry(0.09, 0.014, 8, 16), accent, 0, 1.42, -0.14);
  chain.rotation.x = Math.PI / 2;

  // --- Weapon in right hand ---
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

  // Soft ground contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);

  root.userData = { body, legL, legR, armL, armR, chain, helm, visor, nvg, gun, colors };
  return root;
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

  // UE5-style cinematic lighting (key + rim + fill + floor bounce)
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

  // Showcase floor / pedestal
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

  // Soft fog for depth
  scene.fog = new THREE.FogExp2(0x0a0c10, 0.045);

  let operator = null;
  let yaw = 0.35;
  let t = 0;
  let running = false;
  let raf = 0;

  function resize() {
    const w = canvas.clientWidth || 420;
    const h = canvas.clientHeight || 560;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function setLook(colors, weaponId) {
    if (operator) {
      scene.remove(operator);
      const owned = new Set();
      operator.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          if (!m || !m.userData?.lobbyOwned || owned.has(m)) continue;
          owned.add(m);
          m.dispose();
        }
      });
    }
    operator = buildOperator(colors, weaponId);
    operator.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    // Street drip shows chain; tactical shows NVG
    const street = ['crimson', 'gold'].includes(colors._id);
    operator.userData.chain.visible = street;
    operator.userData.helm.visible = !street;
    operator.userData.visor.visible = !street;
    operator.userData.nvg.visible = !street;
    scene.add(operator);
    ring.material.color.set(colors.accent);
    ring.material.emissive.set(colors.accent);
  }

  let autoSpin = true;
  let spinHold = 0;

  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    t += 0.016;
    if (spinHold > 0) spinHold -= 0.016;
    if (autoSpin && spinHold <= 0) yaw += 0.0045;
    if (operator) {
      operator.rotation.y = yaw;
      const ud = operator.userData;
      const breathe = Math.sin(t * 2.1) * 0.012;
      ud.body.position.y = breathe;
      ud.armL.rotation.x = Math.sin(t * 1.4) * 0.04;
      ud.armR.rotation.x = -0.35 + Math.sin(t * 1.4 + 1) * 0.03;
      ud.legL.rotation.x = Math.sin(t * 1.1) * 0.03;
      ud.legR.rotation.x = -Math.sin(t * 1.1) * 0.03;
    }
    spot.intensity = 10 + Math.sin(t * 1.5) * 1.5;
    renderer.render(scene, camera);
  }

  function start() {
    if (running) return;
    running = true;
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

  return { setLook, start, stop, resize, nudgeYaw, setAutoSpin };
}
