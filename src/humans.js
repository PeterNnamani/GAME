/**
 * Procedural humanoid meshes for NPCs / bots.
 * TEMPORARY FALLBACK for the in-match player when GLTF load fails
 * (see src/matchCharacter.js — preferred path is catalogued CesiumMan.glb).
 */
import * as THREE from 'three';
import { realism, createWorldGun, part } from './realism.js';

const geo = {
  thigh: new THREE.CapsuleGeometry(0.078, 0.28, 5, 10),
  shin: new THREE.CapsuleGeometry(0.068, 0.28, 5, 10),
  upperArm: new THREE.CapsuleGeometry(0.05, 0.2, 4, 8),
  forearm: new THREE.CapsuleGeometry(0.042, 0.18, 4, 8),
  torso: new THREE.CapsuleGeometry(0.17, 0.38, 5, 10),
  hips: new THREE.CapsuleGeometry(0.155, 0.12, 4, 8),
  head: new THREE.SphereGeometry(0.125, 20, 16),
  eye: new THREE.SphereGeometry(0.018, 10, 8),
  pupil: new THREE.SphereGeometry(0.008, 8, 6),
  hair: new THREE.SphereGeometry(0.13, 14, 12),
  shoe: new THREE.BoxGeometry(0.12, 0.055, 0.24),
  vest: new THREE.BoxGeometry(0.34, 0.36, 0.14),
  plate: new THREE.BoxGeometry(0.22, 0.2, 0.04),
  helm: new THREE.SphereGeometry(0.14, 16, 12),
  brim: new THREE.BoxGeometry(0.2, 0.03, 0.1),
  chain: new THREE.TorusGeometry(0.078, 0.012, 6, 14),
  hood: new THREE.SphereGeometry(0.155, 14, 12),
  mouth: new THREE.BoxGeometry(0.048, 0.012, 0.012),
  brow: new THREE.BoxGeometry(0.095, 0.012, 0.012),
  ear: new THREE.SphereGeometry(0.024, 8, 6),
  nose: new THREE.BoxGeometry(0.02, 0.03, 0.024),
  glove: new THREE.SphereGeometry(0.04, 8, 6),
  pouch: new THREE.BoxGeometry(0.08, 0.07, 0.05),
};

const SKIN = [0x8d5524, 0xc68642, 0xe0ac69, 0xf1c27d, 0x4a2912, 0xffdbac, 0xb98962];
const HAIR = [0x1a120c, 0x3a2414, 0x0e0e0e, 0x5a3a28, 0x2a1a10, 0x4a3020];
const SHIRTS = [0x1d4e89, 0xf4f1ea, 0xc45c26, 0x234e3a, 0x151515, 0x6e2430, 0x2a3540];

function mesh(geometry, material, x, y, z) {
  return part(geometry, material, x, y, z);
}

function markHead(m) {
  m.userData.head = true;
  return m;
}

function hexColor(value, fallback) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const s = value.trim().replace('#', '');
    if (/^[0-9a-fA-F]{6}$/.test(s)) return Number.parseInt(s, 16);
  }
  return fallback;
}

export function createHuman(kind = 'operative', salt = 0, gunKind = null, look = null) {
  const R = realism();
  const g = new THREE.Group();
  const skinHex = hexColor(look?.skin, SKIN[Math.abs(salt) % SKIN.length]);
  const skin = R.skin(skinHex);
  const hairCol = R.cloth(hexColor(look?.hair, HAIR[Math.abs(salt + 2) % HAIR.length]), 0.85);
  const pantsHex = hexColor(
    look?.pants,
    kind === 'gang' ? 0x141414 : kind === 'civilian' ? 0x2c3138 : 0x1c241c,
  );
  const pantsCol = R.cloth(pantsHex, 0.92);
  const shirtHex = hexColor(
    look?.torso,
    kind === 'gang' ? 0x6e1c1c :
    kind === 'operative' ? 0x24362c :
    kind === 'hostile' ? 0x3a2c24 :
    SHIRTS[Math.abs(salt) % SHIRTS.length],
  );
  const shirt = R.cloth(shirtHex, 0.86);
  const shoeMat = new THREE.MeshStandardMaterial({
    color: hexColor(look?.shoes, 0x121212),
    roughness: 0.55,
    metalness: 0.15,
  });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.35 });
  const pupil = new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 0.3 });
  const dark = R.gunBlack;
  const gold = new THREE.MeshStandardMaterial({
    color: hexColor(look?.accent, 0xd6b25e),
    roughness: 0.3,
    metalness: 0.85,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: hexColor(look?.vest, 0x1a1e1a),
    roughness: 0.7,
    metalness: 0.2,
  });

  const legL = new THREE.Group();
  legL.position.set(-0.1, 0.95, 0);
  legL.add(mesh(geo.thigh, pantsCol, 0, -0.18, 0));
  legL.add(mesh(geo.shin, pantsCol, 0, -0.48, 0.01));
  legL.add(mesh(geo.shoe, shoeMat, 0, -0.68, 0.04));

  const legR = new THREE.Group();
  legR.position.set(0.1, 0.95, 0);
  legR.add(mesh(geo.thigh, pantsCol, 0, -0.18, 0));
  legR.add(mesh(geo.shin, pantsCol, 0, -0.48, 0.01));
  legR.add(mesh(geo.shoe, shoeMat, 0, -0.68, 0.04));

  const armL = new THREE.Group();
  armL.position.set(-0.28, 1.42, 0);
  armL.add(mesh(geo.upperArm, shirt, 0, -0.14, 0));
  armL.add(mesh(geo.forearm, skin, 0, -0.36, 0.02));
  armL.add(mesh(geo.glove, kind === 'civilian' ? skin : dark, 0, -0.5, 0.03));

  const armR = new THREE.Group();
  armR.position.set(0.28, 1.42, 0);
  armR.add(mesh(geo.upperArm, shirt, 0, -0.14, 0));
  armR.add(mesh(geo.forearm, skin, 0, -0.36, 0.02));
  armR.add(mesh(geo.glove, kind === 'civilian' ? skin : dark, 0, -0.5, 0.03));

  const hips = mesh(geo.hips, pantsCol, 0, 1.0, 0);
  const torso = mesh(geo.torso, shirt, 0, 1.28, 0);
  const head = markHead(mesh(geo.head, skin, 0, 1.68, 0));
  const hair = markHead(mesh(geo.hair, hairCol, 0, 1.76, 0.01));
  hair.scale.set(1, 0.7, 1);
  const eyeL = markHead(mesh(geo.eye, eyeWhite, -0.042, 1.7, -0.105));
  const eyeR = markHead(mesh(geo.eye, eyeWhite, 0.042, 1.7, -0.105));
  const pL = markHead(mesh(geo.pupil, pupil, -0.042, 1.7, -0.12));
  const pR = markHead(mesh(geo.pupil, pupil, 0.042, 1.7, -0.12));
  const mouth = markHead(mesh(geo.mouth, dark, 0, 1.59, -0.115));
  const brow = markHead(mesh(geo.brow, hairCol, 0, 1.74, -0.1));
  const nose = markHead(mesh(geo.nose, skin, 0, 1.65, -0.125));
  const earL = markHead(mesh(geo.ear, skin, -0.125, 1.67, 0));
  const earR = markHead(mesh(geo.ear, skin, 0.125, 1.67, 0));

  g.add(legL, legR, armL, armR, hips, torso, head, hair, eyeL, eyeR, pL, pR, mouth, brow, nose, earL, earR);

  if (kind === 'operative' || kind === 'hostile') {
    const helmMat = new THREE.MeshStandardMaterial({
      color: kind === 'operative' ? 0x2a3a28 : 0x4a3428,
      roughness: 0.5,
      metalness: 0.3,
    });
    const helm = markHead(mesh(geo.helm, helmMat, 0, 1.76, 0));
    helm.scale.set(1.02, 0.58, 1.05);
    const brim = markHead(mesh(geo.brim, helmMat, 0, 1.7, -0.1));
    const vest = mesh(geo.vest, vestMat, 0, 1.3, -0.02);
    const plate = mesh(geo.plate, dark, 0, 1.32, -0.1);
    const pouchL = mesh(geo.pouch, dark, -0.14, 1.12, -0.08);
    const pouchR = mesh(geo.pouch, dark, 0.14, 1.12, -0.08);
    const gun = createWorldGun(gunKind || 'rifle');
    gun.position.set(0.22, 1.15, -0.22);
    gun.rotation.set(0.15, 0.35, 0.1);
    gun.scale.setScalar(0.95);
    g.add(helm, brim, vest, plate, pouchL, pouchR, gun);
  } else if (kind === 'gang') {
    const hood = markHead(mesh(geo.hood, shirt, 0, 1.74, 0.02));
    hood.scale.set(1.08, 0.68, 1.08);
    const chain = mesh(geo.chain, gold, 0, 1.32, -0.12);
    chain.rotation.x = Math.PI / 2;
    const gun = createWorldGun(gunKind || (Math.abs(salt) % 2 === 0 ? 'smg' : 'pistol'));
    gun.position.set(0.2, 1.12, -0.2);
    gun.rotation.set(0.2, 0.4, 0.15);
    g.add(hood, chain, gun);
  }

  return { group: g, legL, legR, armL, armR };
}

const handGeo = {
  arm: new THREE.CapsuleGeometry(0.036, 0.18, 4, 8),
  hand: new THREE.SphereGeometry(0.046, 12, 10),
  finger: new THREE.CapsuleGeometry(0.008, 0.035, 3, 6),
};
handGeo.arm.rotateX(Math.PI / 2);

export function attachHands(group) {
  const R = realism();
  const skin = R.skin(0xc68642);
  const sleeve = R.cloth(0x243028, 0.88);
  const glove = new THREE.MeshStandardMaterial({ color: 0x1a1c1a, roughness: 0.55, metalness: 0.1 });
  const add = (geometry, material, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.frustumCulled = false;
    group.add(m);
  };
  add(handGeo.arm, sleeve, -0.16, -0.12, -0.16);
  add(handGeo.arm, sleeve, 0.15, -0.16, -0.1);
  add(handGeo.hand, glove, -0.16, -0.14, -0.3);
  add(handGeo.hand, glove, 0.15, -0.18, -0.24);
  for (let i = 0; i < 4; i++) {
    add(handGeo.finger, glove, -0.2 + i * 0.026, -0.145, -0.36, 0.2, 0, 0);
    add(handGeo.finger, skin, 0.11 + i * 0.024, -0.185, -0.3, 0.15, 0, 0);
  }
}
