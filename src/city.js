import * as THREE from 'three';
import { createMaterials } from './world.js';
import { createHuman } from './humans.js';
import { realism, part } from './realism.js';

export { STREET_JOBS } from './missions/definitions.js';

export const CITY_LAYOUT = {
  ring: [
    { x: -36, z: 32 },
    { x: 36, z: 32 },
    { x: 36, z: -32 },
    { x: -36, z: -32 },
  ],
  spawns: [
    { x: 0, z: 50 },
    { x: 6, z: 54 },
    { x: -6, z: 52 },
    // Old Quarter sandbox approach (streets / Cartel Safehouse readiness)
    { x: -20, z: 24 },
    { x: -16, z: 22 },
  ],
  military: [
    { x: 0, z: -56 },
    { x: -18, z: -62 },
    { x: 18, z: -50 },
  ],
  gang: [
    { x: 56, z: 12 },
    { x: 64, z: -8 },
    { x: 48, z: -22 },
  ],
  posts: [
    { x: -52, z: 22, look: 'hostile' },
    { x: -60, z: -18, look: 'hostile' },
    { x: -28, z: 8, look: 'gang' },
    { x: 28, z: 24, look: 'gang' },
    { x: 12, z: -18, look: 'hostile' },
    { x: -12, z: -28, look: 'hostile' },
    { x: 52, z: 28, look: 'gang' },
    { x: 62, z: -28, look: 'gang' },
    { x: 0, z: 8, look: 'hostile' },
    { x: 36, z: -48, look: 'hostile' },
  ],
};

const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 16);
wheelGeo.rotateZ(Math.PI / 2);

function disposeGroup(group) {
  const dumped = new Set();
  group.traverse((obj) => {
    if (obj.geometry && !obj.userData.sharedGeo) obj.geometry.dispose();
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of list) {
      if (!m || dumped.has(m)) continue;
      dumped.add(m);
      if (m.map && !m.userData.keepMap) m.map.dispose();
      m.dispose();
    }
  });
}

export function createTrafficCar(color) {
  const R = realism();
  const group = new THREE.Group();
  const paint = R.carPaint(color);
  const glass = R.tintGlass;
  const rubber = R.rubber;
  const chrome = R.chrome;
  const dark = R.gunBlack;

  // Body — sedan silhouette
  const body = part(new THREE.BoxGeometry(1.95, 0.5, 4.5), paint, 0, 0.58, 0);
  const rocker = part(new THREE.BoxGeometry(1.98, 0.12, 4.2), dark, 0, 0.32, 0);
  const hood = part(new THREE.BoxGeometry(1.78, 0.12, 1.4), paint, 0, 0.86, -1.25);
  hood.rotation.x = -0.08;
  const trunk = part(new THREE.BoxGeometry(1.78, 0.14, 0.9), paint, 0, 0.84, 1.55);
  const cabin = part(new THREE.BoxGeometry(1.58, 0.48, 2.1), glass, 0, 1.05, 0.05);
  const roof = part(new THREE.BoxGeometry(1.5, 0.08, 1.7), paint, 0, 1.32, 0.05);
  const aPillarL = part(new THREE.BoxGeometry(0.06, 0.42, 0.08), dark, -0.72, 1.05, -0.85);
  const aPillarR = part(new THREE.BoxGeometry(0.06, 0.42, 0.08), dark, 0.72, 1.05, -0.85);

  const lampMat = R.emissive(0xfff1cc, 0.55);
  const lampL = part(new THREE.BoxGeometry(0.28, 0.12, 0.08), lampMat, -0.58, 0.62, -2.22);
  const lampR = part(new THREE.BoxGeometry(0.28, 0.12, 0.08), lampMat, 0.58, 0.62, -2.22);
  const tailMat = R.emissive(0xff2233, 0.7);
  const tailL = part(new THREE.BoxGeometry(0.32, 0.1, 0.06), tailMat, -0.62, 0.68, 2.22);
  const tailR = part(new THREE.BoxGeometry(0.32, 0.1, 0.06), tailMat, 0.62, 0.68, 2.22);
  const grill = part(new THREE.BoxGeometry(1.1, 0.22, 0.06), chrome, 0, 0.55, -2.24);
  const plate = part(new THREE.BoxGeometry(0.4, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0xe8e4d8 }), 0, 0.48, 2.24);
  const mirrorL = part(new THREE.BoxGeometry(0.14, 0.08, 0.06), dark, -1.0, 0.95, -0.5);
  const mirrorR = part(new THREE.BoxGeometry(0.14, 0.08, 0.06), dark, 1.0, 0.95, -0.5);

  group.add(
    body, rocker, hood, trunk, cabin, roof, aPillarL, aPillarR,
    lampL, lampR, tailL, tailR, grill, plate, mirrorL, mirrorR,
  );

  const wheels = [];
  for (const [x, z] of [[-0.9, 1.4], [0.9, 1.4], [-0.9, -1.4], [0.9, -1.4]]) {
    const w = new THREE.Mesh(wheelGeo, rubber);
    w.userData.sharedGeo = true;
    w.position.set(x, 0.34, z);
    w.castShadow = true;
    const rim = part(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 12), chrome, 0, 0, 0);
    rim.rotation.z = Math.PI / 2;
    w.add(rim);
    group.add(w);
    wheels.push(w);
  }

  if (color === 0xf4f1ea) {
    const bar = part(new THREE.BoxGeometry(0.9, 0.1, 0.35), R.emissive(0x2a4fbf, 0.5), 0, 1.28, -0.1);
    group.add(bar);
  }

  const driver = createHuman('civilian', color | 0);
  driver.group.scale.setScalar(0.62);
  driver.group.position.set(0.28, 0.08, 0.08);
  group.add(driver.group);
  return { group, wheels, driver };
}

function addBuilding(addBox, shoot, group, colliders, x, z, w, d, floors, mats, R, style = 'office') {
  const floorH = 3.2;
  const h = floors * floorH;
  const y = h / 2;
  const shell = style === 'brick' ? R.brick : style === 'plaster' ? R.plaster : mats.concrete;
  addBox(x, y, z, w, h, d, shell);

  // Lit window bands + dark mullions (procedural facade — not photoreal GLB buildings)
  const winMat = R.facade;
  const litWin = R.emissive(0xffd4a0, 0.22 + (Math.abs(x + z) % 5) * 0.04);
  const mullion = mats.metal;
  const faceZ = d / 2 + 0.04;
  const faceX = w / 2 + 0.04;
  for (let f = 0; f < floors; f++) {
    const fy = f * floorH + floorH * 0.55;
    const glass = (f % 3 === 0) ? litWin : winMat;
    if (w >= 6) {
      group.add(part(new THREE.BoxGeometry(w * 0.88, floorH * 0.55, 0.06), glass, x, fy, z + faceZ));
      group.add(part(new THREE.BoxGeometry(w * 0.88, floorH * 0.55, 0.06), winMat, x, fy, z - faceZ));
      group.add(part(new THREE.BoxGeometry(0.05, floorH * 0.7, 0.08), mullion, x, fy, z + faceZ + 0.02));
    }
    if (d >= 6) {
      group.add(part(new THREE.BoxGeometry(0.06, floorH * 0.55, d * 0.88), glass, x + faceX, fy, z));
      group.add(part(new THREE.BoxGeometry(0.06, floorH * 0.55, d * 0.88), winMat, x - faceX, fy, z));
    }
  }

  // Rooftop AC / water tank / dish
  addBox(x + w * 0.2, h + 0.6, z, 1.4, 1.2, 1.4, mats.metal, false);
  if (floors >= 3) {
    addBox(x - w * 0.22, h + 0.35, z - d * 0.15, 1.1, 0.7, 1.1, mats.metal, false);
  }
  if (floors >= 4) {
    addBox(x - w * 0.15, h + 0.9, z + d * 0.1, 0.8, 1.8, 0.8, mats.metal, false);
  }
  // Street awning / ledge + curb planter strip
  addBox(x, 3.05, z + d / 2 + 0.35, w * 0.7, 0.12, 0.7, mats.metal, false);
  if (w >= 8) {
    addBox(x, 0.22, z + d / 2 + 0.85, w * 0.55, 0.35, 0.55, R.grass, false);
  }
}

export function buildCity() {
  const mats = createMaterials();
  const R = realism();
  const group = new THREE.Group();
  group.name = 'city';
  const shoot = new THREE.Group();
  shoot.name = 'shoot';
  group.add(shoot);
  const colliders = [];

  function addBox(x, y, z, w, h, d, material, collide = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    (collide ? shoot : group).add(mesh);
    if (collide) {
      colliders.push({
        minx: x - w / 2,
        miny: y - h / 2,
        minz: z - d / 2,
        maxx: x + w / 2,
        maxy: y + h / 2,
        maxz: z + d / 2,
      });
    }
    return mesh;
  }

  function plane(x, z, w, d, material, y = 0.02) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(168, 168), R.asphalt);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Soft horizon haze disk (cheap sky substitute — still procedural city)
  const haze = new THREE.Mesh(
    new THREE.CircleGeometry(95, 48),
    new THREE.MeshBasicMaterial({ color: 0x6a5548, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  haze.rotation.x = -Math.PI / 2;
  haze.position.y = 0.008;
  group.add(haze);

  plane(-54, 0, 40, 150, R.grass, 0.015);
  plane(58, 0, 36, 120, R.dirt, 0.015);
  plane(0, -56, 50, 36, mats.concrete, 0.015);
  plane(0, 0, 12, 130, mats.road, 0.03);
  plane(0, 0, 150, 12, mats.road, 0.035);
  plane(0, 32, 80, 10, mats.road, 0.04);
  plane(0, -32, 80, 10, mats.road, 0.04);
  plane(36, 0, 10, 72, mats.road, 0.04);
  plane(-36, 0, 10, 72, mats.road, 0.04);
  // Sidewalk ribbons along main axes
  plane(0, 0, 18, 130, mats.concrete, 0.025);
  plane(0, 0, 150, 18, mats.concrete, 0.026);

  // Lane markings
  for (let z = -60; z <= 60; z += 8) {
    addBox(0, 0.04, z, 0.18, 0.02, 3.2, new THREE.MeshStandardMaterial({ color: 0xd8d4c0 }), false);
  }
  for (let x = -60; x <= 60; x += 8) {
    if (Math.abs(x) < 4) continue;
    addBox(x, 0.04, 0, 3.2, 0.02, 0.18, new THREE.MeshStandardMaterial({ color: 0xd8d4c0 }), false);
  }

  addBox(0, 2.2, 71, 150, 4.4, 1.6, mats.wallDark);
  addBox(0, 2.2, -71, 150, 4.4, 1.6, mats.wallDark);
  addBox(71, 2.2, 0, 1.6, 4.4, 150, mats.wallDark);
  addBox(-71, 2.2, 0, 1.6, 4.4, 150, mats.wallDark);

  // Downtown skyline — multi-floor buildings with windows
  const downtown = [
    [-18, -10, 14, 12, 5, 'office'],
    [16, -12, 12, 14, 6, 'brick'],
    [-16, 16, 12, 10, 3, 'plaster'],
    [16, 16, 11, 10, 4, 'office'],
    [-8, -28, 10, 10, 4, 'brick'],
    [22, 4, 9, 9, 7, 'office'],
    [-28, 4, 10, 11, 5, 'plaster'],
    [8, 40, 14, 10, 3, 'brick'],
    [-22, 40, 12, 10, 4, 'office'],
  ];
  for (const [x, z, w, d, floors, style] of downtown) {
    addBuilding(addBox, shoot, group, colliders, x, z, w, d, floors, mats, R, style);
  }

  // Billboard
  let posterMat = R.facade;
  try {
    const poster = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}poster.jpg`);
    poster.colorSpace = THREE.SRGBColorSpace;
    posterMat = new THREE.MeshStandardMaterial({ map: poster, roughness: 0.55, metalness: 0.05 });
  } catch (_) { /* keep facade */ }

  addBox(15, 8, -3.85, 10, 7.5, 0.18, posterMat);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), posterMat);
  board.position.set(0, 8.2, 24);
  const boardBack = board.clone();
  boardBack.position.z = 23.7;
  boardBack.rotation.y = Math.PI;
  shoot.add(board, boardBack);
  colliders.push({ minx: -9, miny: 3.4, minz: 23.55, maxx: 9, maxy: 13.3, maxz: 24.45 });

  const ghettoLight = new THREE.PointLight(0xff6a2a, 8, 28, 2);
  ghettoLight.position.set(60, 3.2, 8);
  group.add(ghettoLight);
  const dockLight = new THREE.PointLight(0xffc27a, 7, 30, 2);
  dockLight.position.set(0, 4, -52);
  group.add(dockLight);
  const plazaLight = new THREE.PointLight(0xa8c8ff, 5, 26, 2);
  plazaLight.position.set(0, 6, 20);
  group.add(plazaLight);

  addBox(-8.2, 4, 24, 0.45, 8, 0.45, mats.metal);
  addBox(8.2, 4, 24, 0.45, 8, 0.45, mats.metal);
  addBox(0, 11.6, 24, 18.4, 0.35, 0.5, mats.metal);

  // Street lamps
  const lampPosts = [[-6, 16], [6, 16], [-6, -16], [6, -16], [30, 6], [-30, 6], [48, 10], [-48, 10]];
  lampPosts.forEach(([lx, lz], i) => {
    addBox(lx, 2.2, lz, 0.18, 4.4, 0.18, mats.metal, false);
    group.add(part(new THREE.BoxGeometry(0.5, 0.14, 0.35), R.emissive(0xffe1a8, 0.9), lx, 4.4, lz));
    if (i % 2 === 0) {
      const lamp = new THREE.PointLight(0xffe1a8, 1.6, 16, 2);
      lamp.position.set(lx, 4.2, lz);
      group.add(lamp);
    }
  });

  // Military docks compound
  const compounds = [
    [-20, 2, -46, 30, 4, 0.5],
    [20, 2, -46, 26, 4, 0.5],
    [-18, 2, -57, 0.5, 4, 22],
    [18, 2, -57, 0.5, 4, 22],
    [0, 2, -68, 36, 4, 0.5],
  ];
  for (const [x, y, z, w, h, d] of compounds) addBox(x, y, z, w, h, d, mats.concrete);
  addBox(-14, 1.1, -54, 2.4, 2.2, 6, mats.metal);
  addBox(14, 1.1, -60, 2.4, 2.2, 5.5, mats.crate);
  addBox(-6, 1.4, -52, 8, 2.8, 5, mats.wallDark);
  addBox(8, 1.6, -58, 6, 3.2, 4, mats.concrete);
  // Shipping containers
  const crateColors = [0xc45c26, 0x1d4e89, 0x234e3a, 0x6e2430];
  [[-10, -50], [4, -62], [12, -52], [-4, -64]].forEach(([cx, cz], i) => {
    addBox(cx, 1.2, cz, 2.4, 2.4, 6, new THREE.MeshStandardMaterial({
      color: crateColors[i % crateColors.length],
      roughness: 0.65,
      metalness: 0.35,
    }));
  });

  // Ghetto / east block — dense low-rise
  const shacks = [
    [54, 20, 7, 5, 2, 'brick'],
    [64, 16, 6, 6, 2, 'plaster'],
    [52, -18, 8, 5, 2, 'brick'],
    [66, -18, 5, 6, 1, 'plaster'],
    [58, 28, 6, 5, 3, 'brick'],
    [70, 4, 5, 7, 2, 'plaster'],
    [48, -6, 7, 6, 2, 'brick'],
  ];
  for (const [x, z, w, d, floors, style] of shacks) {
    addBuilding(addBox, shoot, group, colliders, x, z, w, d, floors, mats, R, style);
  }
  addBox(60, 0.5, 8, 1.2, 1, 1.2, R.wood, false);
  addBox(50, 0.7, -8, 1.4, 1.4, 1.1, mats.crate, false);
  addBox(68, 0.55, 4, 1.1, 1.1, 1.1, mats.metal, false);
  // Graffiti wall
  addBox(56, 1.8, 2, 0.3, 3.6, 8, R.brick);

  // Parked street props — dumpsters, hydrants, benches
  for (const [px, pz] of [[10, 18], [-12, 22], [40, 14], [44, -10], [-40, 12]]) {
    addBox(px, 0.55, pz, 1.1, 1.1, 1.8, mats.metal, false);
  }
  for (const [px, pz] of [[4, 28], [-4, 28], [28, 4], [-28, -4]]) {
    addBox(px, 0.35, pz, 0.28, 0.7, 0.28, R.emissive(0xc4472d, 0.15), false);
  }

  function tree(x, z, scale) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.26 * scale, 1.6 * scale, 8),
      R.wood,
    );
    trunk.position.set(x, 0.8 * scale, z);
    trunk.castShadow = true;
    shoot.add(trunk);
    colliders.push({
      minx: x - 0.35, miny: 0, minz: z - 0.35,
      maxx: x + 0.35, maxy: 1.8, maxz: z + 0.35,
    });
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.4 * scale, 10, 8), R.grass);
    top.position.set(x, 2.3 * scale, z);
    top.scale.y = 1.15;
    top.castShadow = true;
    group.add(top);
  }

  let n = 0;
  for (let x = -68; x <= -48; x += 6) {
    for (let z = -28; z <= 36; z += 7) {
      if (Math.abs(z) < 7) continue;
      tree(x + ((n % 3) - 1), z, 0.85 + (n % 4) * 0.12);
      n += 1;
    }
  }
  addBox(-60, 0.7, 14, 3.2, 1.4, 2.4, R.dirt, false);
  // Bush-line shack / lookout
  addBuilding(addBox, shoot, group, colliders, -56, -16, 8, 6, 1, mats, R, 'plaster');

  function palm(x, z) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 3.4, 8), R.wood);
    trunk.position.set(x, 1.7, z);
    trunk.castShadow = true;
    group.add(trunk);
    for (let i = 0; i < 5; i++) {
      const frond = new THREE.Mesh(new THREE.SphereGeometry(1.0, 8, 6), R.grass);
      const a = (i / 5) * Math.PI * 2;
      frond.position.set(x + Math.cos(a) * 0.5, 3.4, z + Math.sin(a) * 0.5);
      frond.scale.set(1.2, 0.35, 0.7);
      group.add(frond);
    }
  }
  palm(48, 24);
  palm(70, 22);
  palm(48, -24);
  palm(68, 28);
  palm(-50, 30);
  palm(-62, -24);

  function sign(x, z, text, rot) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#14170f';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#d6b25e';
    g.lineWidth = 8;
    g.strokeRect(8, 8, 496, 112);
    g.fillStyle = '#d6b25e';
    g.font = '700 64px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const planeMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), new THREE.MeshBasicMaterial({ map: tex }));
    planeMesh.position.set(x, 2.4, z);
    planeMesh.rotation.y = rot;
    group.add(planeMesh);
    addBox(x, 1.1, z, 0.15, 2.2, 0.15, mats.metal, false);
  }
  sign(0, 20, 'DOWNTOWN', 0);
  sign(48, 22, 'EAST BLOCK', Math.PI / 2);
  sign(-46, 16, 'BUSH LINE', -Math.PI / 2);
  sign(0, -40, 'DOCK YARD', Math.PI);
  sign(20, 8, 'PLAZA', -Math.PI / 4);
  sign(-22, 8, 'OLD QUARTER', 0);

  // Old Quarter — primary playable sandbox slice (Cartel Safehouse readiness).
  // Distinct alleys + court apartment; NOT a complete 10-map set.
  const oldQuarterBlocks = [
    [-30, 18, 8, 7, 3, 'brick'],
    [-14, 20, 7, 6, 2, 'plaster'],
    [-26, 6, 6, 6, 2, 'brick'],
    [-12, 6, 7, 5, 3, 'plaster'],
    [-34, 10, 5, 5, 2, 'brick'],
    [-8, 16, 5, 6, 2, 'plaster'],
  ];
  for (const [x, z, w, d, floors, style] of oldQuarterBlocks) {
    addBuilding(addBox, shoot, group, colliders, x, z, w, d, floors, mats, R, style);
  }
  // Enterable court apartment: walls with a doorway gap on +Z (player walks in)
  const ix = -22;
  const iz = 14;
  const ih = 2.8;
  addBox(ix - 4.2, ih / 2, iz, 0.35, ih, 8.4, mats.wallDark); // west
  addBox(ix + 4.2, ih / 2, iz, 0.35, ih, 8.4, mats.wallDark); // east
  addBox(ix, ih / 2, iz - 4.0, 8.4, ih, 0.35, mats.wallDark); // north
  addBox(ix - 2.6, ih / 2, iz + 4.0, 3.0, ih, 0.35, mats.wallDark); // south left
  addBox(ix + 2.6, ih / 2, iz + 4.0, 3.0, ih, 0.35, mats.wallDark); // south right (door gap ~2.4m)
  addBox(ix, ih + 0.12, iz, 8.6, 0.24, 8.6, mats.concrete, false); // ceiling
  plane(ix, iz, 8.2, 8.2, R.wood, 0.04); // interior floor
  addBox(ix - 2.2, 0.7, iz - 1.5, 1.4, 1.4, 0.7, mats.crate, false);
  addBox(ix + 2.0, 0.55, iz + 1.2, 1.1, 1.1, 1.8, mats.metal, false);
  // Safehouse staging props (Cartel Safehouse foundations — visual only until op ships)
  addBox(ix + 1.5, 0.45, iz - 2.2, 0.9, 0.9, 0.55, mats.crate, false);
  addBox(ix - 0.5, 0.9, iz + 0.5, 0.12, 1.6, 0.8, R.emissive(0xc45a3a, 0.25), false);
  const roomLight = new THREE.PointLight(0xffd9a8, 4.5, 14, 2);
  roomLight.position.set(ix, 2.4, iz);
  group.add(roomLight);
  // Clue props for Suspect Arrest (visual anchors; engine uses operation coords)
  addBox(-28, 0.9, 10, 0.08, 1.6, 1.1, R.emissive(0xd6b25e, 0.35), false);
  addBox(-18, 0.35, 18, 0.7, 0.35, 0.5, mats.crate, false);

  // Visible spawn / rally markers for the Old Quarter sandbox (not fake map completeness).
  function spawnMarker(x, z, color, labelY = 0.04) {
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(x, labelY, z);
    group.add(ringMesh);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 1.4, 8),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.45 }),
    );
    post.position.set(x, 0.7, z);
    post.castShadow = true;
    group.add(post);
  }
  // Player / ally approach from plaza side of Old Quarter
  spawnMarker(-20, 24, 0x3d8bfd);
  spawnMarker(-16, 22, 0x3d8bfd);
  // Hostile staging near alley mouth
  spawnMarker(-28, 8, 0xe11d2e);
  spawnMarker(-12, 10, 0xe11d2e);
  // Safehouse door rally (amber)
  spawnMarker(ix, iz + 5.2, 0xf0a030);

  // Pedestrian civilians standing around landmarks
  const civSpots = [
    [2, 22], [-3, 18], [50, 10], [62, -4], [-52, 6], [10, -40], [-8, -48],
  ];
  civSpots.forEach(([cx, cz], i) => {
    const human = createHuman('civilian', i * 3 + 2);
    human.group.position.set(cx, 0, cz);
    human.group.rotation.y = (i * 1.7) % (Math.PI * 2);
    group.add(human.group);
  });

  function blocked(x, z, rad) {
    for (const c of colliders) {
      if (c.maxy < 0.7) continue;
      if (x + rad > c.minx && x - rad < c.maxx && z + rad > c.minz && z - rad < c.maxz) return true;
    }
    return false;
  }

  const seeds = [];
  for (let x = -64; x <= 64; x += 8) {
    for (let z = -64; z <= 64; z += 8) {
      if (!blocked(x, z, 0.5)) seeds.push({ x, z });
    }
  }
  for (const p of [...CITY_LAYOUT.spawns, ...CITY_LAYOUT.military, ...CITY_LAYOUT.gang, ...CITY_LAYOUT.ring]) {
    if (!blocked(p.x, p.z, 0.4)) seeds.push(p);
  }

  const nodes = [];
  for (const s of seeds) {
    if (nodes.some((node) => Math.hypot(node.x - s.x, node.z - s.z) < 1.4)) continue;
    if (blocked(s.x, s.z, 0.45)) continue;
    nodes.push({ x: s.x, z: s.z, links: [] });
  }

  function segmentClear(a, b) {
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (blocked(x, z, 0.4)) return false;
    }
    return true;
  }

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z);
      if (dist > 13.5 || dist < 0.4) continue;
      if (!segmentClear(nodes[i], nodes[j])) continue;
      nodes[i].links.push(j);
      nodes[j].links.push(i);
    }
  }

  const spawns = {
    ally: CITY_LAYOUT.spawns.filter((s) => !blocked(s.x, s.z, 0.4)),
    enemy: [...CITY_LAYOUT.military, ...CITY_LAYOUT.gang].filter((s) => !blocked(s.x, s.z, 0.4)),
  };

  // Prefer Old Quarter ally spawns when present (sandbox focus).
  const oqAlly = [
    { x: -20, z: 24 },
    { x: -16, z: 22 },
    { x: -22, z: 20 },
  ].filter((s) => !blocked(s.x, s.z, 0.4));
  const oqEnemy = [
    { x: -28, z: 8 },
    { x: -12, z: 10 },
    { x: -18, z: 6 },
  ].filter((s) => !blocked(s.x, s.z, 0.4));

  return {
    group,
    colliders,
    shoot,
    waypoints: nodes,
    spawns: {
      ally: oqAlly.length ? [...oqAlly, ...spawns.ally] : spawns.ally,
      enemy: oqEnemy.length ? [...oqEnemy, ...spawns.enemy] : spawns.enemy,
    },
    flags: [],
    targets: [],
    interact: [
      { id: 'oq-safehouse-door', x: ix, z: iz + 4.2, radius: 2.2, label: 'Court apartment' },
      { id: 'oq-rally', x: -20, z: 24, radius: 2.5, label: 'Old Quarter rally' },
    ],
    routes: [CITY_LAYOUT.ring],
    roads: [CITY_LAYOUT.ring],
    mapName: 'Old Quarter · Streets Sandbox',
    districtFocus: 'old-quarter',
    sandboxNote: 'Primary playable slice toward Cartel Safehouse — other catalogue maps remain scaffolds.',
    worldSize: 74,
    dispose() {
      disposeGroup(group);
    },
  };
}
