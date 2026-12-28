import * as THREE from 'three';

function canvasTex(size, paint, opts = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  paint(g, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.colorSpace = opts.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  return tex;
}

function noise(g, s, count, alpha = 0.15, color = '0,0,0') {
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${color},${Math.random() * alpha})`;
    g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
}

export function createRealismKit() {
  const asphalt = canvasTex(512, (g, s) => {
    g.fillStyle = '#2a2d2b';
    g.fillRect(0, 0, s, s);
    noise(g, s, 9000, 0.22, '10,12,10');
    g.strokeStyle = 'rgba(210,210,200,0.55)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(s * 0.48, 0);
    g.lineTo(s * 0.48, s);
    g.setLineDash([28, 34]);
    g.stroke();
    g.setLineDash([]);
  }, { repeat: [14, 14] });

  const brick = canvasTex(512, (g, s) => {
    g.fillStyle = '#6a4034';
    g.fillRect(0, 0, s, s);
    const bw = 64;
    const bh = 28;
    for (let y = 0, row = 0; y < s; y += bh + 4, row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -bw; x < s; x += bw + 4) {
        const shade = 90 + Math.random() * 40;
        g.fillStyle = `rgb(${shade + 30},${shade - 10},${shade - 25})`;
        g.fillRect(x + off, y, bw, bh);
        g.strokeStyle = 'rgba(40,24,18,0.35)';
        g.strokeRect(x + off, y, bw, bh);
      }
    }
    noise(g, s, 2500, 0.12, '20,10,8');
  }, { repeat: [3, 4] });

  const concrete = canvasTex(512, (g, s) => {
    g.fillStyle = '#9a9c94';
    g.fillRect(0, 0, s, s);
    noise(g, s, 7000, 0.18, '40,42,38');
    g.strokeStyle = 'rgba(70,72,66,0.35)';
    g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(Math.random() * s, 0);
      g.lineTo(Math.random() * s, s);
      g.stroke();
    }
  }, { repeat: [4, 4] });

  const plaster = canvasTex(512, (g, s) => {
    g.fillStyle = '#c8c2b4';
    g.fillRect(0, 0, s, s);
    noise(g, s, 4000, 0.1, '80,70,55');
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(90,70,50,${0.04 + Math.random() * 0.08})`;
      g.fillRect(Math.random() * s, Math.random() * s, 20 + Math.random() * 60, 8 + Math.random() * 20);
    }
  }, { repeat: [2, 3] });

  const metal = canvasTex(256, (g, s) => {
    const grad = g.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#3a3d3c');
    grad.addColorStop(0.5, '#1c1e1d');
    grad.addColorStop(1, '#2e3130');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      g.fillStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.03})`;
      g.fillRect(0, y, s, 1);
    }
  }, { repeat: [2, 2] });

  const glass = canvasTex(256, (g, s) => {
    const grad = g.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#8ec4e8');
    grad.addColorStop(0.4, '#1a3040');
    grad.addColorStop(1, '#4a7088');
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(s * 0.55, 0);
    g.lineTo(0, s * 0.7);
    g.fill();
  }, { repeat: [1, 1] });

  const wood = canvasTex(256, (g, s) => {
    g.fillStyle = '#6a4828';
    g.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 3) {
      g.fillStyle = `rgba(30,18,8,${0.08 + Math.random() * 0.15})`;
      g.fillRect(x, 0, 1 + Math.random() * 2, s);
    }
  }, { repeat: [2, 2] });

  const grass = canvasTex(256, (g, s) => {
    g.fillStyle = '#3a5a32';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(${30 + Math.random() * 40},${70 + Math.random() * 50},${20 + Math.random() * 20},0.5)`;
      g.fillRect(Math.random() * s, Math.random() * s, 1, 2 + Math.random() * 3);
    }
  }, { repeat: [8, 8] });

  const dirt = canvasTex(256, (g, s) => {
    g.fillStyle = '#6a5338';
    g.fillRect(0, 0, s, s);
    noise(g, s, 5000, 0.2, '40,28,14');
  }, { repeat: [6, 6] });

  const facadeNight = canvasTex(512, (g, s) => {
    g.fillStyle = '#2a3038';
    g.fillRect(0, 0, s, s);
    const cols = 6;
    const rows = 8;
    const gw = s / cols;
    const gh = s / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = Math.random() > 0.45;
        g.fillStyle = lit ? `rgb(${180 + Math.random() * 60},${160 + Math.random() * 40},${90 + Math.random() * 40})` : '#0e1418';
        g.fillRect(c * gw + 6, r * gh + 6, gw - 12, gh - 12);
        if (lit) {
          g.fillStyle = 'rgba(255,220,140,0.25)';
          g.fillRect(c * gw + 6, r * gh + 6, gw - 12, (gh - 12) * 0.35);
        }
      }
    }
  }, { repeat: [1, 1] });

  const M = (map, extras = {}) =>
    new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0.02, ...extras });

  return {
    asphalt: M(asphalt, { roughness: 0.97 }),
    brick: M(brick, { roughness: 0.92 }),
    concrete: M(concrete, { roughness: 0.88 }),
    plaster: M(plaster, { roughness: 0.9 }),
    metal: M(metal, { roughness: 0.42, metalness: 0.72 }),
    glass: new THREE.MeshStandardMaterial({
      map: glass,
      roughness: 0.08,
      metalness: 0.45,
      transparent: true,
      opacity: 0.72,
    }),
    wood: M(wood, { roughness: 0.85 }),
    grass: M(grass, { roughness: 1 }),
    dirt: M(dirt, { roughness: 1 }),
    facade: M(facadeNight, { roughness: 0.75, metalness: 0.08 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xc8d0d8, roughness: 0.18, metalness: 0.95 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.95, metalness: 0.05 }),
    gunBlack: new THREE.MeshStandardMaterial({ color: 0x1a1c1a, roughness: 0.45, metalness: 0.55 }),
    gunPoly: new THREE.MeshStandardMaterial({ color: 0x2c3028, roughness: 0.82, metalness: 0.12 }),
    gunTan: new THREE.MeshStandardMaterial({ color: 0x8a7a58, roughness: 0.78, metalness: 0.08 }),
    carPaint(color) {
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.55,
        envMapIntensity: 1.2,
      });
    },
    tintGlass: new THREE.MeshStandardMaterial({
      color: 0x0a1820,
      roughness: 0.05,
      metalness: 0.65,
      transparent: true,
      opacity: 0.78,
    }),
    skin(hex) {
      return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.04 });
    },
    cloth(hex, rough = 0.88) {
      return new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.02 });
    },
    emissive(hex, intensity = 0.8) {
      return new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: intensity,
        roughness: 0.4,
      });
    },
  };
}

let kit;
export function realism() {
  if (!kit) kit = createRealismKit();
  return kit;
}

export function part(geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Detailed third-person / world firearm silhouette. */
export function createWorldGun(kind = 'rifle') {
  const R = realism();
  const g = new THREE.Group();
  g.name = 'worldGun';
  g.userData.isWorldGun = true;
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = part(geo, mat, x, y, z);
    m.scale.set(sx, sy, sz);
    g.add(m);
    return m;
  };

  if (kind === 'knife') {
    add(new THREE.BoxGeometry(0.02, 0.04, 0.28), R.chrome, 0, 0.02, -0.08);
    add(new THREE.BoxGeometry(0.035, 0.06, 0.08), R.gunBlack, 0, 0.0, 0.1);
    add(new THREE.BoxGeometry(0.05, 0.02, 0.04), R.gunTan, 0, 0.0, 0.04);
  } else if (kind === 'pistol') {
    add(new THREE.BoxGeometry(0.04, 0.09, 0.18), R.gunBlack, 0, 0.02, -0.04);
    add(new THREE.BoxGeometry(0.032, 0.035, 0.14), R.gunBlack, 0, 0.055, -0.14);
    add(new THREE.BoxGeometry(0.05, 0.11, 0.055), R.gunPoly, 0, -0.05, 0.02);
    add(new THREE.BoxGeometry(0.02, 0.02, 0.04), R.chrome, 0, 0.08, -0.2);
  } else if (kind === 'smg') {
    add(new THREE.BoxGeometry(0.05, 0.08, 0.28), R.gunPoly, 0, 0.02, -0.06);
    add(new THREE.BoxGeometry(0.035, 0.035, 0.2), R.gunBlack, 0, 0.05, -0.24);
    add(new THREE.BoxGeometry(0.045, 0.14, 0.05), R.gunPoly, 0, -0.06, 0);
    add(new THREE.BoxGeometry(0.04, 0.12, 0.04), R.gunBlack, 0, -0.08, -0.12);
    add(new THREE.BoxGeometry(0.03, 0.04, 0.08), R.gunBlack, 0, 0.06, 0.12);
  } else if (kind === 'dmr') {
    add(new THREE.BoxGeometry(0.048, 0.07, 0.42), R.gunTan, 0, 0.02, -0.08);
    add(new THREE.CylinderGeometry(0.014, 0.016, 0.38, 8), R.gunBlack, 0, 0.05, -0.36).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.04, 0.1, 0.05), R.gunPoly, 0, -0.05, 0.02);
    add(new THREE.BoxGeometry(0.05, 0.04, 0.12), R.gunBlack, 0, 0.08, -0.1);
    add(new THREE.BoxGeometry(0.04, 0.06, 0.14), R.gunPoly, 0, 0.02, 0.2);
  } else if (kind === 'lmg') {
    add(new THREE.BoxGeometry(0.07, 0.1, 0.48), R.gunBlack, 0, 0.02, -0.1);
    add(new THREE.CylinderGeometry(0.02, 0.022, 0.36, 8), R.gunBlack, 0, 0.055, -0.4).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.08, 0.16, 0.1), R.gunPoly, 0, -0.08, 0);
    add(new THREE.BoxGeometry(0.1, 0.08, 0.16), R.gunBlack, 0, -0.02, -0.18);
    add(new THREE.BoxGeometry(0.02, 0.1, 0.02), R.chrome, -0.05, -0.06, -0.3);
    add(new THREE.BoxGeometry(0.02, 0.1, 0.02), R.chrome, 0.05, -0.06, -0.3);
  } else {
    add(new THREE.BoxGeometry(0.05, 0.08, 0.36), R.gunPoly, 0, 0.02, -0.08);
    add(new THREE.CylinderGeometry(0.015, 0.017, 0.32, 8), R.gunBlack, 0, 0.05, -0.34).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.042, 0.12, 0.05), R.gunPoly, 0, -0.06, 0);
    add(new THREE.BoxGeometry(0.04, 0.05, 0.1), R.gunBlack, 0, -0.02, -0.14);
    add(new THREE.BoxGeometry(0.045, 0.035, 0.14), R.gunPoly, 0, 0.02, 0.16);
    add(new THREE.BoxGeometry(0.03, 0.04, 0.1), R.gunBlack, 0, 0.08, -0.12);
    add(new THREE.BoxGeometry(0.02, 0.02, 0.05), R.chrome, 0, 0.07, -0.48);
  }
  return g;
}

/** First-person viewmodel firearm with rails, mag, stock, sights. */
export function buildDetailedViewmodel(kind) {
  const R = realism();
  const g = new THREE.Group();
  const box = (mat, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.frustumCulled = false;
    m.castShadow = false;
    g.add(m);
    return m;
  };
  const cyl = (mat, rTop, rBot, len, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 10), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    m.frustumCulled = false;
    g.add(m);
    return m;
  };

  let muzzleZ = -0.9;

  if (kind === 'knife') {
    box(R.chrome, 0.025, 0.05, 0.32, 0.12, -0.12, -0.42);
    box(R.gunBlack, 0.04, 0.07, 0.1, 0.12, -0.14, -0.22);
    box(R.gunTan, 0.055, 0.025, 0.05, 0.12, -0.14, -0.28);
    muzzleZ = -0.62;
  } else if (kind === 'pistol') {
    box(R.gunBlack, 0.07, 0.12, 0.22, 0.02, -0.08, -0.3);
    box(R.gunBlack, 0.05, 0.045, 0.18, 0.02, -0.02, -0.46);
    box(R.gunPoly, 0.08, 0.18, 0.09, 0.02, -0.22, -0.22);
    box(R.gunBlack, 0.04, 0.03, 0.06, 0.02, -0.14, -0.34);
    box(R.chrome, 0.02, 0.02, 0.04, 0.02, 0.02, -0.56);
    box(R.gunBlack, 0.015, 0.02, 0.03, 0.02, 0.01, -0.36);
    muzzleZ = -0.58;
  } else if (kind === 'smg') {
    box(R.gunPoly, 0.09, 0.11, 0.36, 0, -0.08, -0.34);
    cyl(R.gunBlack, 0.018, 0.02, 0.22, 0, -0.02, -0.62);
    box(R.gunPoly, 0.07, 0.2, 0.08, 0, -0.22, -0.26);
    box(R.gunBlack, 0.055, 0.16, 0.05, 0, -0.2, -0.4);
    box(R.gunBlack, 0.06, 0.04, 0.12, 0, 0.0, -0.2);
    box(R.gunTan, 0.05, 0.05, 0.1, 0, -0.05, 0.0);
    box(R.chrome, 0.025, 0.025, 0.04, 0, 0.0, -0.74);
    muzzleZ = -0.78;
  } else if (kind === 'dmr') {
    box(R.gunTan, 0.085, 0.1, 0.5, 0, -0.08, -0.3);
    cyl(R.gunBlack, 0.016, 0.018, 0.48, 0, -0.01, -0.72);
    box(R.gunPoly, 0.06, 0.14, 0.07, 0, -0.2, -0.18);
    box(R.gunBlack, 0.07, 0.06, 0.2, 0, 0.02, -0.28);
    box(R.chrome, 0.04, 0.04, 0.08, 0, 0.06, -0.28);
    box(R.gunTan, 0.06, 0.08, 0.22, 0, -0.06, 0.12);
    box(R.gunBlack, 0.03, 0.03, 0.06, 0, 0.0, -0.98);
    muzzleZ = -1.05;
  } else if (kind === 'lmg') {
    box(R.gunBlack, 0.11, 0.13, 0.55, 0, -0.08, -0.34);
    cyl(R.gunBlack, 0.022, 0.024, 0.4, 0, -0.01, -0.78);
    box(R.gunPoly, 0.1, 0.24, 0.12, 0, -0.24, -0.2);
    box(R.gunBlack, 0.12, 0.1, 0.2, 0, -0.02, -0.22);
    box(R.chrome, 0.02, 0.14, 0.02, -0.07, -0.16, -0.55);
    box(R.chrome, 0.02, 0.14, 0.02, 0.07, -0.16, -0.55);
    box(R.gunBlack, 0.08, 0.05, 0.16, 0, 0.02, -0.18);
    box(R.gunPoly, 0.07, 0.08, 0.18, 0, -0.05, 0.1);
    muzzleZ = -1.06;
  } else {
    // Assault carbine — rail, mag, stock, handguard, muzzle brake
    box(R.gunPoly, 0.08, 0.1, 0.42, 0, -0.08, -0.34);
    cyl(R.gunBlack, 0.015, 0.017, 0.36, 0, -0.015, -0.72);
    box(R.gunBlack, 0.07, 0.07, 0.28, 0, -0.04, -0.5);
    box(R.gunPoly, 0.07, 0.18, 0.08, 0, -0.22, -0.24);
    box(R.gunBlack, 0.055, 0.14, 0.05, 0, -0.2, -0.32);
    box(R.gunBlack, 0.06, 0.035, 0.28, 0, 0.0, -0.38);
    box(R.chrome, 0.035, 0.035, 0.06, 0, 0.04, -0.36);
    box(R.gunPoly, 0.065, 0.08, 0.22, 0, -0.06, 0.06);
    box(R.gunBlack, 0.04, 0.05, 0.08, 0, -0.02, -0.88);
    box(R.gunTan, 0.05, 0.04, 0.1, 0, -0.12, -0.48);
    muzzleZ = -0.96;
  }

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.015, muzzleZ);
  g.add(muzzle);

  const flashMat = new THREE.SpriteMaterial({
    color: 0xffe0a8,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flashSprite = new THREE.Sprite(flashMat);
  flashSprite.visible = false;
  flashSprite.scale.setScalar(0.28);
  flashSprite.raycast = () => {};
  muzzle.add(flashSprite);

  g.traverse((o) => {
    o.layers.set(1);
    o.frustumCulled = false;
  });
  flashSprite.layers.set(1);

  const hip = new THREE.Vector3(
    kind === 'knife' ? 0.3 : kind === 'pistol' ? 0.34 : 0.28,
    kind === 'knife' ? -0.22 : -0.27,
    kind === 'knife' ? -0.34 : kind === 'pistol' ? -0.38 : -0.46,
  );
  const ads = new THREE.Vector3(0, kind === 'knife' ? -0.16 : -0.2, kind === 'pistol' || kind === 'knife' ? -0.3 : -0.34);
  g.position.copy(hip);
  return { group: g, muzzle, hip, ads, flash: 0, flashSprite };
}
