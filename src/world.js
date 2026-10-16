import * as THREE from 'three';

function makeTexture(paint) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  paint(g, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function labelTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(6, 6, 244, 116);
  g.fillStyle = fg;
  g.font = '700 54px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials() {
  const concreteTex = makeTexture((g, s) => {
    g.fillStyle = '#9a9c94';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) {
      const a = Math.random() * 0.2;
      g.fillStyle = `rgba(30,30,28,${a})`;
      g.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 3, 2);
    }
    g.strokeStyle = 'rgba(60,62,56,0.4)';
    g.lineWidth = 2;
    for (let y = 0; y < s; y += 48) {
      g.beginPath();
      g.moveTo(0, y + Math.random() * 4);
      g.lineTo(s, y + Math.random() * 4);
      g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      g.strokeStyle = `rgba(50,52,48,${0.15 + Math.random() * 0.2})`;
      g.beginPath();
      g.moveTo(Math.random() * s, 0);
      g.lineTo(Math.random() * s, s);
      g.stroke();
    }
  });
  concreteTex.repeat.set(6, 6);

  const groundTex = makeTexture((g, s) => {
    g.fillStyle = '#5e6458';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(20,22,18,${Math.random() * 0.22})`;
      g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    for (let i = 0; i < 80; i++) {
      g.fillStyle = `rgba(90,70,40,${0.05 + Math.random() * 0.1})`;
      g.beginPath();
      g.arc(Math.random() * s, Math.random() * s, 4 + Math.random() * 12, 0, Math.PI * 2);
      g.fill();
    }
  });
  groundTex.repeat.set(16, 16);

  const caution = makeTexture((g, s) => {
    g.fillStyle = '#1a1c1a';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#c6a15a';
    for (let x = -s; x < s * 2; x += 28) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 16, 0);
      g.lineTo(x + 16 + 40, s);
      g.lineTo(x + 40, s);
      g.fill();
    }
  });
  caution.repeat.set(2, 1);

  const M = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.04, ...extra });

  return {
    ground: new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 }),
    road: M(0x3e4340, { roughness: 0.95 }),
    concrete: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.9, metalness: 0.02 }),
    wall: M(0x7c8278),
    wallDark: M(0x5c635c),
    metal: M(0x2a2e2c, { roughness: 0.45, metalness: 0.55 }),
    crate: M(0x6a5130),
    hesco: M(0x8a7b58),
    sand: M(0x9a8a62),
    caution: new THREE.MeshStandardMaterial({ map: caution, roughness: 0.7, metalness: 0.1 }),
    trim: M(0xc6a15a, { roughness: 0.5, metalness: 0.2 }),
    glass: M(0x9bb7c9, { roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.35 }),
    ally: M(0x314833),
    enemy: M(0x5a342e),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffe1a8, emissive: 0xffb25a, emissiveIntensity: 0.8, roughness: 0.4 }),
    target: M(0xd7d2c6),
    targetRing: M(0xc4472d),
    foliage: M(0x3e5340),
  };
}

function disposeGroup(group) {
  const dumped = new Set();
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of list) {
      if (!m || dumped.has(m)) continue;
      dumped.add(m);
      if (m.map) m.map.dispose();
      m.dispose();
    }
  });
}

export function buildYard() {
  const mats = createMaterials();
  const group = new THREE.Group();
  group.name = 'yard';
  const shoot = new THREE.Group();
  shoot.name = 'shoot';
  group.add(shoot);
  const colliders = [];

  function addBox(x, y, z, w, h, d, material, collide = true, shadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shadow;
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

  function blocked(x, z, radius = 0.7, height = 1.7) {
    const minx = x - radius;
    const maxx = x + radius;
    const minz = z - radius;
    const maxz = z + radius;
    for (const c of colliders) {
      if (maxx > c.minx && minx < c.maxx && height > c.miny && 0.05 < c.maxy && maxz > c.minz && minz < c.maxz) {
        return true;
      }
    }
    return false;
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), mats.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  group.add(ground);

  addBox(0, 0.02, 0, 8, 0.04, 62, mats.road, false, false);
  addBox(0, 0.02, 0, 62, 0.04, 8, mats.road, false, false);

  function compound(spec) {
    const w = spec.w || 14;
    const d = spec.d || 12;
    const h = spec.h || 3.6;
    const t = 0.42;
    const gap = 2.75;
    const x0 = spec.cx - w / 2;
    const x1 = spec.cx + w / 2;
    const z0 = spec.cz - d / 2;
    const z1 = spec.cz + d / 2;
    const mat = spec.team === 'enemy' ? mats.wallDark : mats.wall;

    const wallX = (xa, xb, z) => {
      if (xb - xa < 0.2) return;
      addBox((xa + xb) / 2, h / 2, z, xb - xa, h, t, mat);
    };
    const wallZ = (za, zb, x) => {
      if (zb - za < 0.2) return;
      addBox(x, h / 2, (za + zb) / 2, t, h, zb - za, mat);
    };

    const door = spec.door;
    if (door === 'n') {
      wallX(x0, spec.cx - gap / 2, z0);
      wallX(spec.cx + gap / 2, x1, z0);
    } else wallX(x0, x1, z0);
    if (door === 's') {
      wallX(x0, spec.cx - gap / 2, z1);
      wallX(spec.cx + gap / 2, x1, z1);
    } else wallX(x0, x1, z1);
    if (door === 'w') {
      wallZ(z0, spec.cz - gap / 2, x0);
      wallZ(spec.cz + gap / 2, z1, x0);
    } else wallZ(z0, z1, x0);
    if (door === 'e') {
      wallZ(z0, spec.cz - gap / 2, x1);
      wallZ(spec.cz + gap / 2, z1, x1);
    } else wallZ(z0, z1, x1);

    addBox(spec.cx, h - 0.08, spec.cz, w + 0.2, 0.12, d + 0.2, mats.trim, false, false);

    const lampY = 2.4;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.12), mats.lamp);
    if (door === 'n') lamp.position.set(spec.cx, lampY, z0 + 0.4);
    if (door === 's') lamp.position.set(spec.cx, lampY, z1 - 0.4);
    if (door === 'e') lamp.position.set(x1 - 0.4, lampY, spec.cz);
    if (door === 'w') lamp.position.set(x0 + 0.4, lampY, spec.cz);
    group.add(lamp);

    let outside = { x: spec.cx, z: spec.cz };
    if (door === 'n') outside = { x: spec.cx, z: z0 - 1.8 };
    if (door === 's') outside = { x: spec.cx, z: z1 + 1.8 };
    if (door === 'e') outside = { x: x1 + 1.8, z: spec.cz };
    if (door === 'w') outside = { x: x0 - 1.8, z: spec.cz };
    return { inside: { x: spec.cx, z: spec.cz }, outside, team: spec.team };
  }

  const sites = [
    compound({ cx: -16, cz: 22, door: 'n', team: 'ally' }),
    compound({ cx: 16, cz: 22, door: 'n', team: 'ally' }),
    compound({ cx: -16, cz: -22, door: 's', team: 'enemy' }),
    compound({ cx: 16, cz: -22, door: 's', team: 'enemy' }),
    compound({ cx: -32, cz: 0, door: 'e', team: null, w: 10, d: 20, h: 4.2 }),
    compound({ cx: 32, cz: 0, door: 'w', team: null, w: 10, d: 20, h: 4.2 }),
  ];

  addBox(0, 2.6, -36, 84, 5.2, 1, mats.wallDark);
  addBox(0, 2.6, 36, 84, 5.2, 1, mats.wallDark);
  addBox(-42, 2.6, 0, 1, 5.2, 74, mats.wallDark);
  addBox(42, 2.6, 0, 1, 5.2, 74, mats.wallDark);

  function tryProp(x, z, fn) {
    if (blocked(x, z, 1.1)) return;
    fn(x, z);
  }

  const coverSpots = [
    [0, 9],
    [0, -9],
    [-8, 4],
    [8, -4],
    [-7, -8],
    [7, 8],
    [-24, 12],
    [24, -12],
    [-24, -12],
    [24, 12],
    [0, 16],
    [0, -16],
  ];
  coverSpots.forEach(([x, z], i) => {
    tryProp(x, z, (px, pz) => {
      if (i % 3 === 0) {
        addBox(px, 0.62, pz, 3.2, 1.24, 0.85, mats.hesco);
        addBox(px, 1.28, pz, 3.2, 0.08, 0.85, mats.caution, false, false);
      } else if (i % 3 === 1) {
        addBox(px, 0.55, pz, 1.15, 1.1, 1.15, mats.crate);
        addBox(px + 0.9, 0.4, pz + 0.3, 0.8, 0.8, 0.8, mats.crate);
      } else {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 1.15, 12), mats.metal);
        barrel.position.set(px, 0.58, pz);
        barrel.castShadow = true;
        barrel.receiveShadow = true;
        shoot.add(barrel);
        colliders.push({ minx: px - 0.42, miny: 0, minz: pz - 0.42, maxx: px + 0.42, maxy: 1.15, maxz: pz + 0.42 });
      }
    });
  });

  for (const [x, z] of [[-28, 28], [28, 28], [-28, -28], [28, -28], [0, 30], [0, -30]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.6, 6), mats.crate);
    trunk.position.set(x, 0.8, z);
    trunk.castShadow = true;
    shoot.add(trunk);
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 6), mats.foliage);
    top.position.set(x, 2.15, z);
    top.castShadow = true;
    group.add(top);
    if (!blocked(x, z, 0.3)) {
      colliders.push({ minx: x - 0.25, miny: 0, minz: z - 0.25, maxx: x + 0.25, maxy: 1.6, maxz: z + 0.25 });
    }
  }

  function sign(x, z, text) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ map: labelTexture(text, '#14170f', '#d6b25e') }));
    plane.position.set(x, 2.5, z);
    plane.rotation.y = z > 0 ? Math.PI : 0;
    group.add(plane);
  }
  sign(-16, 15.2, 'SOUTH');
  sign(16, 15.2, 'SOUTH');
  sign(-16, -15.2, 'NORTH');
  sign(16, -15.2, 'NORTH');

  const flagDefs = [
    { id: 'A', x: -22, z: 8 },
    { id: 'B', x: 0, z: 0 },
    { id: 'C', x: 22, z: -8 },
  ];
  const flags = flagDefs.map((f) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), mats.metal);
    pole.position.set(f.x, 1.6, f.z);
    group.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.6, side: THREE.DoubleSide }));
    cloth.position.set(f.x + 0.55, 2.7, f.z);
    group.add(cloth);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.15, 32), new THREE.MeshBasicMaterial({ color: 0xd6b25e, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(f.x, 0.06, f.z);
    group.add(ring);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: labelTexture(f.id, '#10140f', '#f2f2ea') }));
    tag.position.set(f.x, 3.35, f.z);
    group.add(tag);
    return { ...f, cloth, ring, tag, owner: null, progress: 0 };
  });

  const spawns = { ally: [], enemy: [] };
  for (const site of sites) {
    if (!site.team) continue;
    const offsets = [
      [0, 0],
      [1.6, 1.1],
      [-1.6, 0.8],
      [0.4, -1.4],
    ];
    for (const [ox, oz] of offsets) {
      const x = site.inside.x + ox;
      const z = site.inside.z + oz;
      if (!blocked(x, z, 0.45)) spawns[site.team].push({ x, z });
    }
  }

  const seeds = [];
  for (const site of sites) {
    seeds.push(site.inside, site.outside);
  }
  for (let x = -35; x <= 35; x += 7) {
    for (let z = -32; z <= 32; z += 7) {
      if (!blocked(x, z, 0.55)) seeds.push({ x, z });
    }
  }
  flagDefs.forEach((f) => {
    if (!blocked(f.x, f.z, 0.4)) seeds.push({ x: f.x, z: f.z });
  });

  const nodes = [];
  for (const s of seeds) {
    if (nodes.some((n) => Math.hypot(n.x - s.x, n.z - s.z) < 1.2)) continue;
    if (blocked(s.x, s.z, 0.45)) continue;
    nodes.push({ x: s.x, z: s.z, links: [] });
  }

  function segmentClear(a, b) {
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      if (blocked(x, z, 0.42)) return false;
    }
    return true;
  }

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z);
      if (dist > 10.6 || dist < 0.4) continue;
      if (!segmentClear(nodes[i], nodes[j])) continue;
      nodes[i].links.push(j);
      nodes[j].links.push(i);
    }
  }

  const hills = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(8 + (i % 3) * 3, 8, 6), mats.foliage);
    hill.position.set(Math.cos(ang) * 68, -4, Math.sin(ang) * 62);
    hill.scale.y = 0.55;
    hills.add(hill);
  }
  group.add(hills);

  return {
    group,
    colliders,
    shoot,
    waypoints: nodes,
    spawns,
    flags,
    targets: [],
    interact: [],
    mapName: 'DISTRICT YARD',
    worldSize: 46,
    dispose() {
      disposeGroup(group);
    },
  };
}

export function buildRange() {
  const mats = createMaterials();
  const group = new THREE.Group();
  group.name = 'range';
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
        minx: x - w / 2, miny: y - h / 2, minz: z - d / 2,
        maxx: x + w / 2, maxy: y + h / 2, maxz: z + d / 2,
      });
    }
    return mesh;
  }

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 80), mats.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  addBox(0, 2.2, 32, 28, 4.4, 0.6, mats.wall);
  addBox(-14, 2.2, 2, 0.6, 4.4, 62, mats.wall);
  addBox(14, 2.2, 2, 0.6, 4.4, 62, mats.wall);
  addBox(0, 2.5, -28, 28, 5, 0.8, mats.wallDark);
  addBox(0, 0.68, 20, 27.6, 1.36, 0.5, mats.hesco);
  addBox(0, 1.4, 20, 27.6, 0.08, 0.5, mats.caution, false);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(28, 0.2, 14), mats.wallDark);
  roof.position.set(0, 3.6, 26);
  roof.castShadow = true;
  group.add(roof);

  const lanes = [-8, -4, 0, 4, 8];
  lanes.forEach((x) => {
    addBox(x, 0.025, 0, 0.08, 0.05, 44, mats.trim, false);
  });

  const distances = [
    { z: 15, label: '10M', points: 5 },
    { z: 0, label: '25M', points: 10 },
    { z: -15, label: '40M', points: 15 },
  ];
  const targets = [];
  distances.forEach((row) => {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.6),
      new THREE.MeshBasicMaterial({ map: labelTexture(row.label, '#1b140c', '#d6b25e') }),
    );
    sign.position.set(-12.2, 1.6, row.z);
    sign.rotation.y = Math.PI / 2;
    group.add(sign);
    lanes.forEach((x) => {
      const plateMat = new THREE.MeshStandardMaterial({ color: 0xe7e2d6, roughness: 0.7 });
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.15, 0.08), plateMat);
      plate.position.set(x, 1.25, row.z);
      plate.castShadow = true;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), mats.targetRing);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.05, 0.02);
      plate.add(ring);
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), new THREE.MeshStandardMaterial({ color: 0x222 }));
      dot.rotation.x = Math.PI / 2;
      dot.position.set(0, 0.05, 0.05);
      plate.add(dot);
      plate.userData.kind = 'target';
      plate.userData.points = row.points;
      plate.userData.down = false;
      shoot.add(plate);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), mats.metal);
      post.position.set(x, 0.55, row.z);
      group.add(post);
      targets.push({ plate, points: row.points, x, z: row.z, down: false, cool: 0 });
    });
  });

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, 0.2), mats.metal);
  panel.position.set(6.2, 1.2, 24.5);
  group.add(panel);
  const panelFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.5),
    new THREE.MeshBasicMaterial({ map: labelTexture('DRILL', '#102033', '#d6b25e') }),
  );
  panelFace.position.set(6.2, 1.35, 24.38);
  group.add(panelFace);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 0.3), mats.lamp);
  lamp.position.set(0, 3.3, 23);
  group.add(lamp);

  return {
    group,
    colliders,
    shoot,
    waypoints: [],
    spawns: { ally: [{ x: 0, z: 25 }, { x: -2.2, z: 26 }, { x: 2.2, z: 26 }], enemy: [] },
    flags: [],
    targets,
    interact: [{ id: 'drill', x: 6.2, z: 24.5, r: 2.4, label: 'F  —  START POP-UP DRILL' }],
    mapName: 'FIRING RANGE',
    worldSize: 30,
    dispose() {
      disposeGroup(group);
    },
  };
}
