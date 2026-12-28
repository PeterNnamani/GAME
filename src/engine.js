import * as THREE from 'three';
import { buildRange, buildYard } from './world.js';
import { buildCity, createTrafficCar, CITY_LAYOUT } from './city.js';
import { createHuman, attachHands } from './humans.js';
import { createMatchCharacter } from './matchCharacter.js';
import { createMatchVehicle } from './matchVehicle.js';
import { resolveVehicleModelId } from './assets/catalogue.js';
import { createMatchWeapon } from './matchWeapon.js';
import { buildDetailedViewmodel, createWorldGun } from './realism.js';
import { DEATH_TIPS, WEAPONS, LETHALS } from './catalog.js';
import {
  createAmmoState,
  beginReload,
  tickReload,
  tryConsumeRound,
  shotInterval,
  computeSpread,
  applyRecoil,
  applySpreadToDir,
  canSemiFire,
  visualKindFor,
  audioKindFor,
} from './weapons/index.js';
import { createMissionController, MissionPhase, defaultMissionPool } from './missions/missionController.js';
import { getOperation, operationAsJob } from './missions/operations.js';
import {
  RANKED,
  usesYardFlags,
  isCombatScoreMode,
  mapKindForMode,
  MODE_TITLES,
} from './modes/index.js';

const STAND = 1.72;
const CROUCH = 1.02;
const RADIUS = 0.36;
const TDM_LIMIT = 30;
const DOM_LIMIT = 100;
const EMPIRE_LIMIT = 75;
const EXTRACT_HOLD = 4.5;
const EVADE_HOLD = 5;
const SND_PLANT = 3.6;
const SND_DEFUSE = 4.2;
const SND_FUSE = 42;
const ALLY_NAMES = ['RIVERA', 'OKONKWO', 'PETROV', 'WALSH', 'CHEN'];
const ENEMY_NAMES = ['HALE', 'VOSS', 'BERG', 'QUINN', 'DIAZ', 'SHAW', 'MOSS', 'KEEN'];
const GANG_NAMES = ['ROC', 'DIME', 'LEX', 'VY', 'NOYA', 'KASH', 'JUNE', 'MICA'];

export function createEngine(canvas) {
  const maxRenderPixelRatio = () => Math.sqrt((3840 * 2160) / (window.innerWidth * window.innerHeight));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRenderPixelRatio()));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9eb0bc);
  scene.fog = new THREE.Fog(0x9eb0bc, 32, 120);

  const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.08, 240);
  camera.rotation.order = 'YXZ';
  camera.layers.enable(1);
  scene.add(camera);

  const ambient = new THREE.AmbientLight(0xe4ebf1, 0.48);
  scene.add(ambient);
  const hemi = new THREE.HemisphereLight(0xd7e6f0, 0x5a4a38, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d2, 1.95);
  sun.position.set(28, 46, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 130;
  sun.shadow.camera.left = -48;
  sun.shadow.camera.right = 48;
  sun.shadow.camera.top = 48;
  sun.shadow.camera.bottom = -48;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc5d4e4, 0.28);
  fill.position.set(-20, 18, -12);
  scene.add(fill);

  const actors = new THREE.Group();
  scene.add(actors);
  const traffic = new THREE.Group();
  scene.add(traffic);
  const fx = new THREE.Group();
  scene.add(fx);

  const puffTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const rad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    rad.addColorStop(0, 'rgba(255,255,255,1)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();

  const puffs = [];
  for (let i = 0; i < 18; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: puffTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    s.visible = false;
    s.userData.life = 0;
    s.raycast = () => {}; // FX only — avoid Sprite.raycast without camera / hit noise
    fx.add(s);
    puffs.push(s);
  }

  const muzzleLight = new THREE.PointLight(0xffc48a, 0, 8, 2);
  muzzleLight.position.set(0.15, -0.12, -0.55);
  camera.add(muzzleLight);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.45, 7, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe6c56a, transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
  );
  beacon.visible = false;
  fx.add(beacon);

  const ghostMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const playerBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, STAND, 0.72), ghostMat);
  playerBody.userData.actorId = 'player';
  actors.add(playerBody);

  // Phase 3: in-match player avatar (GLTF preferred, procedural fallback).
  const matchChar = createMatchCharacter({ actorId: 'player', gunKind: 'rifle' });
  matchChar.setVisible(false);
  actors.add(matchChar.group);

  // Phase 5/6: dual-weapon carry (active in hands, secondary on back).
  const matchWeapon = createMatchWeapon({ weaponId: 'carbine' });
  matchWeapon.attachTo(matchChar);
  matchWeapon.setVisible(false);

  function rebuildPlayerLook(look, gunKind = 'rifle') {
    matchChar.rebuildLook(look || null, gunKind);
    matchWeapon.attachTo(matchChar);
  }

  function syncHeldWeapon(weaponId) {
    const id = weaponId || gun()?.def?.id || 'carbine';
    // Prefer slot switch animation when id matches an equipped slot.
    const primary = player.weapons[0]?.def?.id;
    const secondary = player.weapons[1]?.def?.id;
    if (id === primary) matchWeapon.setActiveSlot(0);
    else if (id === secondary) matchWeapon.setActiveSlot(1);
    else {
      matchWeapon.setWeapon(id);
      matchWeapon.attachTo(matchChar);
    }
  }

  const bodyGeo = {
    head: new THREE.BoxGeometry(0.28, 0.28, 0.28),
    helm: new THREE.BoxGeometry(0.34, 0.16, 0.34),
    torso: new THREE.BoxGeometry(0.5, 0.56, 0.28),
    arm: new THREE.BoxGeometry(0.14, 0.5, 0.14),
    leg: new THREE.BoxGeometry(0.17, 0.72, 0.18),
    gun: new THREE.BoxGeometry(0.07, 0.09, 0.52),
    hpBg: new THREE.PlaneGeometry(0.64, 0.075),
    hpFg: new THREE.PlaneGeometry(0.58, 0.042),
  };
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb48968, roughness: 0.75 });
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x232826, roughness: 0.8, metalness: 0.15 });
  const allyMat = new THREE.MeshStandardMaterial({ color: 0x314a38, roughness: 0.86 });
  const enemyMat = new THREE.MeshStandardMaterial({ color: 0x5c3832, roughness: 0.86 });
  const allyHelm = new THREE.MeshStandardMaterial({ color: 0x7ea2d8, roughness: 0.45, metalness: 0.25 });
  const enemyHelm = new THREE.MeshStandardMaterial({ color: 0xd26548, roughness: 0.45, metalness: 0.2 });

  const viewmodels = {};
  ['carbine', 'smg', 'dmr', 'lmg', 'pistol', 'knife'].forEach((kind) => {
    viewmodels[kind] = buildViewmodel(kind);
    camera.add(viewmodels[kind].group);
  });
  const START_BOMBS = 3;
  const MIN_MATCH_SEC = 3 * 60;
  const STREETS_MINUTES = 30;

  const raycaster = new THREE.Raycaster();
  raycaster.camera = camera; // required for THREE.Sprite.raycast (muzzle flash under actors)
  const _o = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _end = new THREE.Vector3();
  const _cam = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const keys = {};
  let firing = false;
  let adsHeld = false;
  let semiLatch = false;

  let world = null;
  let mapKind = '';
  let mode = 'menu';
  let paused = false;
  let ended = false;
  let ending = false;
  let endIn = 0;
  let endResult = 'loss';
  let phase = 'menu';
  let countdown = 0;
  let timeLeft = 0;
  let allyScore = 0;
  let enemyScore = 0;
  let scoreAcc = 0;
  let uavT = 0;
  let respawnOn = true;
  let botRespawnOn = true;
  let mission = null;
  let cars = [];
  let driving = null;
  let jackTarget = null;
  const missions = createMissionController(defaultMissionPool());
  let interactPrompt = '';
  let pendingOpId = null;
  let carsJacked = 0;
  let flee = [];
  let objectives = [];
  let perk = { sprint: 1, reload: 1, flinch: 1, scavenger: false };
  let lethal = 'frag';
  let tactical = 'smoke';
  let settings = { sens: 0.0034, fov: 95, invert: false };
  let events = [];
  let bots = [];
  let nextId = 1;
  /** Mode-specific round state (bomb, extract, waves, wanted, etc.). */
  let round = null;
  let scoreLimit = TDM_LIMIT;
  let grenades = [];
  let blasts = [];
  let tracers = [];
  let toastText = '';
  let toastT = 0;
  let announceText = '';
  let announceT = 0;
  let friendlyT = 0;
  let drill = null;
  let miniBake = null;
  let flyT = 0;
  let simT = 0;
  let primed = false;
  let groundGuns = [];
  let gunPickupTarget = null;
  const usedSpawns = [];

  function viewmodelKey(id) {
    if (!id) return 'carbine';
    if (viewmodels[id]) return id;
    const map = {
      ak47: 'carbine',
      scar: 'carbine',
      kar98: 'dmr',
      rpg: 'lmg',
      deagle: 'pistol',
      carbine: 'carbine',
      smg: 'smg',
      dmr: 'dmr',
      lmg: 'lmg',
      pistol: 'pistol',
      knife: 'knife',
    };
    return map[id] || (WEAPONS[id]?.melee ? 'knife' : WEAPONS[id]?.slot === 'secondary' ? 'pistol' : 'carbine');
  }

  function worldGunKind(id) {
    return visualKindFor(id);
  }

  function pickBotWeapon(look, index) {
    if (look === 'gang') return index % 2 === 0 ? WEAPONS.smg : WEAPONS.pistol;
    const pool = [WEAPONS.carbine, WEAPONS.carbine, WEAPONS.smg, WEAPONS.dmr, WEAPONS.lmg, WEAPONS.carbine];
    return pool[index % pool.length];
  }

  function makeWeaponState(def, mag, reserve) {
    return createAmmoState(def, mag, reserve);
  }

  const grenadeGeo = new THREE.SphereGeometry(0.09, 8, 8);
  const grenadeMat = new THREE.MeshStandardMaterial({ color: 0x2c331c, roughness: 0.55, metalness: 0.25 });

  const player = {
    pos: new THREE.Vector3(0, 0, 28),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    kick: 0,
    kickYaw: 0,
    height: STAND,
    crouched: false,
    sliding: 0,
    slideDir: new THREE.Vector3(0, 0, -1),
    onGround: true,
    hp: 100,
    armor: 100,
    down: false,
    respawnIn: 0,
    invuln: 0,
    regen: 0,
    ads: 0,
    slot: 0,
    weapons: [],
    frags: 1,
    tacs: 1,
    streak: 0,
    streakMax: 0,
    airArmed: false,
    elims: 0,
    deaths: 0,
    shots: 0,
    hits: 0,
    friendlyLocks: 0,
    multi: 0,
    multiT: 0,
    stepT: 0,
    hurt: 0,
    hurtAng: 0,
    death: null,
    bodyYaw: 0,
    walkPhase: 0,
    sprintStamina: 1,
    sprintRamp: 0,
    wishSpeed: 0,
  };
  let spec = null;
  let garageVehicle = {
    id: 'phantom',
    speed: 96,
    armor: 42,
    handling: 88,
    color: '#0a0a0c',
    accent: '#e11d2e',
  };

  /** Third-person + matchCharacter GLB for every active match/mission (not lobby menu). */
  function isThirdPerson() {
    return mode !== 'menu';
  }

  const flyPoints = [
    new THREE.Vector3(26, 14, 30),
    new THREE.Vector3(-6, 18, 36),
    new THREE.Vector3(-34, 12, 6),
    new THREE.Vector3(-4, 16, -34),
    new THREE.Vector3(32, 13, -8),
    new THREE.Vector3(18, 11, 22),
  ];

  function toast(text) {
    toastText = text;
    toastT = 3.4;
  }
  function announce(text) {
    announceText = text;
    announceT = 1.55;
  }
  function sfx(name, kind) {
    events.push({ type: 'sfx', name, kind });
  }

  function solid(x, y, z, height) {
    if (!world) return false;
    const minx = x - RADIUS;
    const maxx = x + RADIUS;
    const miny = y + 0.08;
    const maxy = y + height * 0.96;
    const minz = z - RADIUS;
    const maxz = z + RADIUS;
    for (const c of world.colliders) {
      if (maxx > c.minx && minx < c.maxx && maxy > c.miny && miny < c.maxy && maxz > c.minz && minz < c.maxz) return true;
    }
    return false;
  }

  function shoveClear(x, z, height = STAND) {
    if (!solid(x, 0, z, height)) return { x, z };
    for (let r = 0.5; r <= 4; r += 0.5) {
      for (let a = 0; a < 8; a++) {
        const nx = x + Math.cos((a / 8) * Math.PI * 2) * r;
        const nz = z + Math.sin((a / 8) * Math.PI * 2) * r;
        if (!solid(nx, 0, nz, height)) return { x: nx, z: nz };
      }
    }
    return { x, z };
  }

  function mount(kind) {
    if (world) {
      scene.remove(world.group);
      world.dispose();
    }
    world = kind === 'range' ? buildRange() : kind === 'city' ? buildCity() : buildYard();
    scene.add(world.group);
    mapKind = kind;
    if (kind === 'city') {
      // Dusky open-world grade — keep Old Quarter identity, richer depth/fog
      scene.background = new THREE.Color(0x243044);
      scene.fog.color.set(0x5a4a3e);
      scene.fog.near = 28;
      scene.fog.far = 168;
      ambient.intensity = 0.32;
      hemi.color.set(0xffc8a0);
      hemi.groundColor.set(0x2e2820);
      hemi.intensity = 0.82;
      sun.color.set(0xffa858);
      sun.intensity = 2.55;
      sun.position.set(-42, 28, 52);
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -95;
      sun.shadow.camera.right = 95;
      sun.shadow.camera.top = 95;
      sun.shadow.camera.bottom = -95;
      sun.shadow.camera.far = 240;
      fill.color.set(0x6a90c8);
      fill.intensity = 0.35;
      renderer.toneMappingExposure = 1.28;
    } else {
      scene.background = new THREE.Color(0x9eb0bc);
      scene.fog.color.set(0x9eb0bc);
      scene.fog.near = kind === 'range' ? 12 : 30;
      scene.fog.far = kind === 'range' ? 70 : 108;
      ambient.intensity = 0.48;
      hemi.color.set(0xd7e6f0);
      hemi.groundColor.set(0x5a4a38);
      hemi.intensity = 0.85;
      sun.color.set(0xfff0d2);
      sun.intensity = 1.95;
      sun.position.set(28, 46, 16);
      sun.shadow.camera.left = -48;
      sun.shadow.camera.right = 48;
      sun.shadow.camera.top = 48;
      sun.shadow.camera.bottom = -48;
      sun.shadow.camera.far = 130;
      fill.color.set(0xc5d4e4);
      fill.intensity = 0.28;
      renderer.toneMappingExposure = 1.22;
    }
    sun.shadow.camera.updateProjectionMatrix();
    bakeMinimap();
    world.targets.forEach((t) => {
      t.plate.userData.targetRef = t;
    });
  }

  function bakeMinimap() {
    const size = 180;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = '#17201b';
    g.fillRect(0, 0, size, size);
    const extent = world.worldSize;
    const map = (x, z) => [(x + extent) / (extent * 2) * size, (z + extent) / (extent * 2) * size];
    if (world.roads) {
      g.strokeStyle = '#3d4640';
      g.lineWidth = 5;
      for (const road of world.roads) {
        g.beginPath();
        road.forEach((p, i) => {
          const [x, y] = map(p.x, p.z);
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        });
        g.closePath();
        g.stroke();
      }
    }
    g.fillStyle = '#3c4a40';
    for (const col of world.colliders) {
      if (col.maxy < 0.45) continue;
      const [x1, y1] = map(col.minx, col.minz);
      const [x2, y2] = map(col.maxx, col.maxz);
      g.fillRect(x1, y1, Math.max(1, x2 - x1), Math.max(1, y2 - y1));
    }
    miniBake = c;
  }

  function clearGroundGuns() {
    for (const g of groundGuns) scene.remove(g.mesh);
    groundGuns = [];
    gunPickupTarget = null;
  }

  function clearBots() {
    for (const b of bots) {
      b.hpFill.material.dispose();
      b.hpBg.material.dispose();
      actors.remove(b.group);
    }
    bots = [];
    clearGroundGuns();
  }

  function makeSoldier(team, look, salt, weaponId) {
    const human = createHuman(
      look || (team === 'ally' ? 'operative' : 'hostile'),
      salt ?? (team === 'ally' ? 1 : 4),
      worldGunKind(weaponId),
    );
    const bill = new THREE.Group();
    bill.position.y = 2.05;
    const hpBg = new THREE.Mesh(bodyGeo.hpBg, new THREE.MeshBasicMaterial({ color: 0x2a1212 }));
    const hpFill = new THREE.Mesh(bodyGeo.hpFg, new THREE.MeshBasicMaterial({ color: team === 'ally' ? 0x7dcf73 : 0xe15b48 }));
    hpFill.position.z = 0.02;
    bill.add(hpBg, hpFill);
    bill.traverse((o) => { o.raycast = () => {}; });
    human.group.add(bill);
    return { group: human.group, legL: human.legL, legR: human.legR, armL: human.armL, armR: human.armR, bill, hpFill, hpBg };
  }

  function tagActor(group, id) {
    group.userData.actorId = id;
    group.traverse((o) => {
      if (o.isMesh && o.raycast !== undefined) o.userData.actorId = id;
    });
  }

  function takeSpawn(team) {
    const list = world.spawns[team]?.length ? world.spawns[team] : [{ x: 0, z: team === 'ally' ? 20 : -20 }];
    let best = list[0];
    let bestScore = -1;
    for (const s of list) {
      let nearest = 48;
      for (const b of bots) {
        if (!b.alive) continue;
        nearest = Math.min(nearest, Math.hypot(s.x - b.x, s.z - b.z));
      }
      if ((team === 'enemy' || team === 'ally') && !player.down) {
        nearest = Math.min(nearest, Math.hypot(s.x - player.pos.x, s.z - player.pos.z));
      }
      if (nearest > bestScore) {
        bestScore = nearest;
        best = s;
      }
    }
    return shoveClear(best.x, best.z);
  }

  function spawnBot(team, index, look, name) {
    const spot = takeSpawn(team);
    const weapon = pickBotWeapon(look, index);
    const parts = makeSoldier(team, look, index + (look === 'gang' ? 3 : 0), weapon.id);
    const id = nextId++;
    tagActor(parts.group, id);
    const names = look === 'gang' ? GANG_NAMES : team === 'ally' ? ALLY_NAMES : ENEMY_NAMES;
    const bot = {
      id,
      name: name || (names[index % names.length] + (index >= names.length ? ` ${index}` : '')),
      team,
      weapon,
      hp: 100,
      alive: true,
      x: spot.x,
      z: spot.z,
      yaw: team === 'ally' ? 0 : Math.PI,
      elims: 0,
      deaths: 0,
      fireCd: 0,
      burst: 0,
      pause: Math.random() * 0.4,
      think: Math.random() * 0.3,
      focus: null,
      hasLos: false,
      seeT: 0,
      react: 0.45 + Math.random() * 0.35,
      path: [],
      chaseT: 0,
      alert: null,
      ping: 0,
      invuln: 1.2,
      respawnIn: 0,
      phase: Math.random() * 6,
      strafe: Math.random() < 0.5 ? -1 : 1,
      strafeT: 1,
      stuck: 0,
      ...parts,
    };
    parts.group.position.set(spot.x, 0, spot.z);
    actors.add(parts.group);
    bots.push(bot);
    retask(bot);
    return bot;
  }

  function nearestNode(x, z) {
    const wps = world.waypoints;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < wps.length; i++) {
      const d = (wps[i].x - x) ** 2 + (wps[i].z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  function pathTo(a, b) {
    const wps = world.waypoints;
    if (!wps.length || a === b) return [];
    const prev = new Map([[a, -1]]);
    const q = [a];
    while (q.length) {
      const n = q.shift();
      if (n === b) break;
      for (const link of wps[n].links) {
        if (!prev.has(link)) {
          prev.set(link, n);
          q.push(link);
        }
      }
    }
    if (!prev.has(b)) return [];
    const path = [];
    let c = b;
    while (c !== a) {
      path.push(c);
      c = prev.get(c);
    }
    path.reverse();
    return path;
  }

  function retask(bot) {
    const wps = world.waypoints;
    if (!wps.length) return;
    const start = nearestNode(bot.x, bot.z);
    let goal = Math.floor(Math.random() * wps.length);
    if ((mode === 'dom' || mode === 'empire') && world.flags.length && Math.random() < 0.72) {
      const open = world.flags.filter((f) => f.owner !== bot.team);
      const pool = open.length ? open : world.flags;
      const f = pool[Math.floor(Math.random() * pool.length)];
      goal = nearestNode(f.x, f.z);
    } else if (mode === 'snd' && round?.site && Math.random() < 0.7) {
      goal = nearestNode(round.site.x, round.site.z);
    } else if (mode === 'extract' && round?.extract && bot.team === 'enemy' && Math.random() < 0.55) {
      goal = nearestNode(round.extract.x, round.extract.z);
    } else if (mode === 'pursuit' && bot.team === 'enemy') {
      goal = nearestNode(player.pos.x, player.pos.z);
    } else if (bot.home) {
      const radius = mode === 'streets' ? 7 : 12;
      goal = nearestNode(
        bot.home.x + (Math.random() * radius * 2 - radius),
        bot.home.z + (Math.random() * radius * 2 - radius),
      );
    }
    bot.path = pathTo(start, goal);
    if (!bot.path.length && wps[start].links.length) {
      const links = wps[start].links;
      bot.path = [links[Math.floor(Math.random() * links.length)]];
    }
  }

  function face(bot, x, z, dt) {
    const desired = Math.atan2(-(x - bot.x), -(z - bot.z));
    let diff = desired - bot.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    bot.yaw += diff * Math.min(1, dt * 7);
  }

  function moveBot(bot, x, z, speed, dt) {
    const len = Math.hypot(x, z) || 1;
    const dx = (x / len) * speed * dt;
    const dz = (z / len) * speed * dt;
    if (!solid(bot.x + dx, 0, bot.z, STAND)) bot.x += dx;
    if (!solid(bot.x, 0, bot.z + dz, STAND)) bot.z += dz;
  }

  function inFov(bot, x, z) {
    const dx = x - bot.x;
    const dz = z - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    const dot = (dx / len) * -Math.sin(bot.yaw) + (dz / len) * -Math.cos(bot.yaw);
    return dot > 0.18;
  }

  function los(x, y, z, tx, ty, tz) {
    _o.set(x, y, z);
    _d.set(tx - x, ty - y, tz - z);
    const dist = _d.length();
    if (dist < 0.25) return true;
    _d.multiplyScalar(1 / dist);
    raycaster.set(_o, _d);
    raycaster.far = dist - 0.3;
    const hits = raycaster.intersectObject(world.shoot, true);
    return hits.length === 0;
  }

  function aimOf(focus) {
    if (!focus) return null;
    if (focus.kind === 'player') {
      return { x: player.pos.x, y: player.pos.y + player.height * 0.7, z: player.pos.z };
    }
    const bot = bots.find((b) => b.id === focus.id && b.alive);
    if (!bot) return null;
    return { x: bot.x, y: 1.15, z: bot.z, bot };
  }

  function acquire(bot) {
    const sight = mode === 'streets' ? 11 : 16;
    let best = null;
    let bestD = sight;
    const consider = (x, z, y, ref) => {
      const d = Math.hypot(bot.x - x, bot.z - z);
      if (d > bestD) return;
      if (!bot.alert && !inFov(bot, x, z)) return;
      if (mode === 'streets' && !bot.alert && d > 9) return;
      if (!los(bot.x, 1.48, bot.z, x, y, z)) return;
      bestD = d;
      best = ref;
    };
    for (const other of bots) {
      if (!other.alive || other.team === bot.team) continue;
      consider(other.x, other.z, 1.15, { kind: 'bot', id: other.id });
    }
    if (bot.team === 'enemy' && !player.down) {
      consider(player.pos.x, player.pos.z, player.pos.y + player.height * 0.7, { kind: 'player' });
    }
    return best;
  }

  function noise(x, z, radius) {
    const r = mode === 'streets' ? Math.min(radius, 18) : radius;
    for (const b of bots) {
      if (!b.alive) continue;
      if (Math.hypot(b.x - x, b.z - z) <= r) b.alert = { x, z, t: mode === 'streets' ? 4.2 : 2.5 };
    }
  }

  function puff(pos, color, scale) {
    const s = puffs.find((p) => p.userData.life <= 0) || puffs[0];
    s.visible = true;
    s.position.copy(pos);
    s.material.color.set(color);
    s.material.opacity = 0.9;
    s.scale.setScalar(scale);
    s.userData.life = 0.16;
    s.userData.scale = scale;
  }

  function addTracer(a, b, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 });
    const line = new THREE.Line(geo, mat);
    fx.add(line);
    tracers.push({ line, life: 0.055 });
  }

  function payloadOf(obj) {
    let o = obj;
    while (o) {
      if (o.userData && (o.userData.actorId != null || o.userData.kind === 'target')) return o.userData;
      o = o.parent;
    }
    return null;
  }

  function gun() {
    return player.weapons[player.slot] || null;
  }

  function camDir(out = _d) {
    const pitch = player.pitch + player.kick;
    const yaw = player.yaw + player.kickYaw;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    out.set(-Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp);
    return out;
  }

  function syncBody(dt = 0.016) {
    playerBody.position.set(player.pos.x, player.height * 0.5, player.pos.z);
    playerBody.scale.set(1, Math.max(0.4, player.height / STAND), 1);
    playerBody.visible = mode !== 'menu' && !player.down && !driving;

    // Visible in all missions/modes once match starts; hide only in menu, while driving, or if TPP off.
    const showAvatar = isThirdPerson() && !driving;
    matchChar.setVisible(showAvatar);
    matchWeapon.setVisible(showAvatar && !player.down);
    if (!showAvatar) return;

    const sp = Math.hypot(player.vel.x, player.vel.z);
    const moving = sp > 0.4 && player.onGround && player.sliding <= 0;
    const wantSprint = (keys.ShiftLeft || keys.ShiftRight) && sp > 3.2
      && !player.crouched && player.ads < 0.4 && player.sliding <= 0
      && player.sprintStamina > 0.08;
    const sprinting = wantSprint && player.sprintRamp > 0.35;
    let faceYaw = player.yaw;
    if (moving && player.ads < 0.35 && !firing) {
      faceYaw = Math.atan2(-player.vel.x, -player.vel.z);
    }
    let diff = faceYaw - player.bodyYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.bodyYaw += diff * Math.min(1, dt * (player.ads > 0.4 || firing ? 14 : 8));

    const crouchY = player.crouched || player.sliding > 0 ? -0.42 : 0;
    const held = gun();
    matchChar.sync(dt, {
      x: player.pos.x,
      y: crouchY,
      z: player.pos.z,
      yaw: player.bodyYaw,
      speed: sp,
      moving,
      sprinting,
      crouched: player.crouched || player.sliding > 0,
      ads: player.ads,
      firing,
      reloading: !!held?.reloading,
      onGround: player.onGround,
      drawReach: matchWeapon.getDrawReach?.() || 0,
    });
    matchWeapon.sync(dt, {
      ads: player.ads,
      firing,
      reloading: !!held?.reloading,
      pitch: player.pitch,
      kick: player.kick,
    });
  }

  function updateThirdPersonCamera(dt) {
    const yaw = player.yaw + player.kickYaw;
    const pitch = player.pitch + player.kick;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const ads = player.ads;
    // Slightly tighter follow when sprinting; ADS still pulls in.
    const sp = Math.hypot(player.vel.x, player.vel.z);
    const sprintPull = sp > 6 ? 0.18 : 0;
    const dist = THREE.MathUtils.lerp(4.85 - sprintPull, 3.05, ads);
    const height = THREE.MathUtils.lerp(1.72, 1.55, ads);
    const shoulder = THREE.MathUtils.lerp(0.72, 0.38, ads);

    let cx = player.pos.x - fx * dist + rx * shoulder;
    let cy = player.pos.y + height - Math.sin(pitch) * 1.35;
    let cz = player.pos.z - fz * dist + rz * shoulder;

    // Pull camera in if a wall sits between the operator and the lens
    for (let i = 8; i >= 2; i--) {
      const t = i / 8;
      const tx = player.pos.x + (cx - player.pos.x) * t;
      const tz = player.pos.z + (cz - player.pos.z) * t;
      if (solid(tx, 0.6, tz, 1.1)) {
        const s = (i - 1) / 8;
        cx = player.pos.x + (cx - player.pos.x) * s;
        cy = player.pos.y + height + (cy - player.pos.y - height) * s;
        cz = player.pos.z + (cz - player.pos.z) * s;
      } else break;
    }

    // Soft camera lag + light bob when moving (third-person feel).
    const spMove = Math.hypot(player.vel.x, player.vel.z);
    player.walkPhase = (player.walkPhase || 0) + dt * (spMove > 5.5 ? 11 : spMove > 1 ? 7.5 : 0);
    const bob = Math.sin(player.walkPhase) * Math.min(1, spMove / 6) * 0.045;
    const lag = 1 - Math.exp(-(spMove > 6 ? 11 : 14) * dt);
    _cam.set(cx, cy + bob, cz);
    camera.position.lerp(_cam, lag);
    // Subtle lateral lag opposite to strafe velocity.
    camera.position.x += player.vel.x * dt * -0.04;
    camera.position.z += player.vel.z * dt * -0.04;
    const lookDist = THREE.MathUtils.lerp(10, 16, ads);
    _look.set(
      player.pos.x + fx * lookDist,
      player.pos.y + 1.35 + Math.sin(pitch) * 7 + bob * 0.35,
      player.pos.z + fz * lookDist,
    );
    camera.lookAt(_look);
  }

  function discharge(ox, oy, oz, dx, dy, dz, spec) {
    _o.set(ox, oy, oz);
    _d.set(dx, dy, dz).normalize();
    raycaster.set(_o, _d);
    raycaster.far = 160;
    const hits = raycaster.intersectObjects([world.shoot, actors], true);
    _end.copy(_o).addScaledVector(_d, 70);
    for (const hit of hits) {
      const data = payloadOf(hit.object);
      if (data && spec.player && data.actorId === 'player') continue;
      if (data && spec.ignoreId != null && data.actorId === spec.ignoreId) continue;
      _end.copy(hit.point);
      if (data?.kind === 'target') {
        onTarget(data.targetRef, spec);
      } else if (data && data.actorId === 'player') {
        if (spec.team !== 'ally') hurtPlayer(spec.damage, ox, oz, spec.weapon, spec.name);
        puff(hit.point, 0xffe1c4, 0.22);
      } else if (data && data.actorId != null) {
        onBotHit(data, hit, spec);
      } else {
        puff(hit.point, 0xdfe7ea, 0.16);
      }
      break;
    }
    addTracer(_o.clone(), _end.clone(), spec.color);
    if (spec.player) {
      player.shots += 1;
      muzzleLight.intensity = 5;
      const vm = viewmodels[viewmodelKey(gun()?.def.id)];
      if (vm) vm.flash = 0.05;
      matchWeapon.pulseFlash(0.05);
    }
  }

  function onTarget(t, spec) {
    if (!t || t.down || !spec.player) return;
    player.hits += 1;
    t.down = true;
    t.plate.userData.down = true;
    t.plate.rotation.x = -1.15;
    t.plate.position.y = 0.5;
    events.push({ type: 'hitmarker', head: false, kill: false });
    sfx('hit');
    if (drill && drill.active === t) {
      drill.hits += 1;
      drill.done += 1;
      drill.active = null;
      nextDrill();
    } else if (!drill) {
      t.cool = 1.15;
    }
  }

  function onBotHit(data, hit, spec) {
    const bot = bots.find((b) => b.id === data.actorId);
    if (!bot || !bot.alive || bot.invuln > 0) return;
    if (bot.team === spec.team) {
      if (spec.player && friendlyT <= 0) {
        player.friendlyLocks += 1;
        friendlyT = 1.6;
        toast('FRIENDLY — hold fire. Blue helmets are your fireteam.');
        sfx('dry');
      }
      return;
    }
    let dmg = spec.damage;
    if (spec.range && hit.distance > spec.range) dmg *= 0.62;
    const head = !!(data.head && spec.headshots);
    if (head) dmg *= spec.headMul || 1.8;
    bot.hp -= dmg;
    bot.hpFill.scale.x = Math.max(0.02, bot.hp / 100);
    puff(hit.point, head ? 0xffd27a : 0xffe6d2, head ? 0.28 : 0.18);
    if (spec.player) {
      player.hits += 1;
      events.push({ type: 'hitmarker', head, kill: bot.hp <= 0 });
      sfx(bot.hp <= 0 ? 'elim' : 'hit');
    }
    if (bot.hp <= 0) eliminate(bot, spec, head);
  }

  function dropWeaponAt(x, z, state) {
    if (!state?.def) return;
    const mesh = createWorldGun(worldGunKind(state.def.id));
    mesh.position.set(x, 0.32, z);
    mesh.rotation.set(0.35, Math.random() * Math.PI * 2, 0.55);
    mesh.scale.setScalar(1.15);
    scene.add(mesh);
    groundGuns.push({
      x,
      z,
      def: state.def,
      mag: state.mag,
      reserve: state.reserve,
      life: 48,
      bob: Math.random() * 6,
      mesh,
    });
  }

  function updateGroundGuns(dt) {
    gunPickupTarget = null;
    let best = 2.35;
    for (let i = groundGuns.length - 1; i >= 0; i--) {
      const g = groundGuns[i];
      g.life -= dt;
      g.bob += dt * 2.4;
      g.mesh.position.y = 0.28 + Math.sin(g.bob) * 0.07;
      g.mesh.rotation.y += dt * 0.9;
      if (g.life <= 0) {
        scene.remove(g.mesh);
        groundGuns.splice(i, 1);
        continue;
      }
      if (player.down || driving || phase !== 'live') continue;
      const d = Math.hypot(g.x - player.pos.x, g.z - player.pos.z);
      if (d < best) {
        best = d;
        gunPickupTarget = g;
      }
    }
  }

  function pickupGroundGun(g) {
    if (!g || player.down || phase !== 'live') return;
    const owned = player.weapons.find((w) => w.def.id === g.def.id);
    if (owned) {
      owned.reserve = Math.min(owned.def.reserve, owned.reserve + g.mag + Math.floor(g.reserve * 0.5));
      scene.remove(g.mesh);
      groundGuns = groundGuns.filter((item) => item !== g);
      gunPickupTarget = null;
      announce(`AMMO · ${g.def.name}`);
      sfx('hit');
      return;
    }
    const incoming = makeWeaponState(g.def, g.mag, g.reserve);
    if (player.weapons.length < 2) {
      player.weapons.push(incoming);
      player.slot = player.weapons.length - 1;
    } else {
      const slot = player.slot;
      const old = player.weapons[slot];
      if (old) {
        const fx = Math.sin(player.yaw) * 0.9;
        const fz = Math.cos(player.yaw) * 0.9;
        dropWeaponAt(player.pos.x + fx, player.pos.z + fz, old);
      }
      player.weapons[slot] = incoming;
    }
    scene.remove(g.mesh);
    groundGuns = groundGuns.filter((item) => item !== g);
    gunPickupTarget = null;
    announce(g.def.name);
    toast(`${g.def.name} equipped. 1 / 2 switch. Walk over a drop and press F.`);
    sfx('reload');
    syncHeldWeapon(gun()?.def?.id);
  }

  function eliminate(bot, spec, head) {
    if (!bot.alive) return;
    bot.alive = false;
    bot.hp = 0;
    bot.deaths += 1;
    bot.group.visible = false;
    bot.focus = null;
    if (bot.weapon) {
      dropWeaponAt(bot.x, bot.z, {
        def: bot.weapon,
        mag: Math.max(1, Math.ceil(bot.weapon.mag * (0.35 + Math.random() * 0.45))),
        reserve: Math.ceil(bot.weapon.reserve * (0.25 + Math.random() * 0.25)),
      });
    }
    if (botRespawnOn) bot.respawnIn = 4.4;
    const killerTeam = spec.team;
    if (isCombatScoreMode(mode)) {
      if (bot.team === 'enemy') allyScore += 1;
      else enemyScore += 1;
    }
    if (spec.player) {
      player.elims += 1;
      player.streak += 1;
      if (mode === 'streets' && bot.role === 'suspect') {
        handleMissionEvent(missions.failJob('SUSPECT KILLED — ARREST FAILED', {
          evidence: ['Lethal force unauthorized'],
          districtDelta: { security: -2, influence: 'cartel' },
        }));
      }
      if (mode === 'pursuit' && round) {
        round.wanted = Math.min(100, (round.wanted || 0) + 14);
        announce(`WANTED ${Math.round(round.wanted)}`);
      }
      player.streakMax = Math.max(player.streakMax, player.streak);
      if (player.multiT > 0) player.multi += 1;
      else player.multi = 1;
      player.multiT = 4;
      if (player.multi === 2) announce('DOUBLE NEUTRALIZE');
      else if (player.multi === 3) announce('TRIPLE');
      else if (player.multi >= 4) announce('FRENZY');
      if (perk.scavenger) {
        const w = gun();
        if (w) w.reserve = Math.min(w.def.reserve, w.reserve + Math.ceil(w.def.mag * 0.5));
      }
      if (player.streak === 3) {
        uavT = 18;
        announce('UAV ONLINE');
        sfx('uav');
        toast('Hostiles are marked for 18 seconds. So are you, if you keep firing from the same tile.');
      } else       if (player.streak === 5) {
        player.weapons.forEach((w) => { w.reserve = w.def.reserve; });
        player.frags = Math.max(player.frags, START_BOMBS);
        announce('SUPPLY DROP');
        toast('Reserves and bombs refilled. Reload off the angle, then retake it.');
      } else if (player.streak === 7) {
        player.airArmed = true;
        announce('AIRSTRIKE READY — X');
        toast('X sends the strike down your aim line. Move off that line before it lands.');
      }
    } else if (spec.bot) spec.bot.elims += 1;
    events.push({
      type: 'feed',
      killer: spec.name || 'CADET-1',
      killerTeam,
      victim: bot.name,
      victimTeam: bot.team,
      weapon: spec.weapon,
      head,
    });
  }

  function hurtPlayer(amount, fromX, fromZ, weapon, name) {
    if (player.down || player.invuln > 0 || phase !== 'live' || ended) return;
    let dmg = amount;
    if (player.armor > 0) {
      const absorbed = Math.min(player.armor, dmg * 0.65);
      player.armor = Math.max(0, player.armor - absorbed);
      dmg -= absorbed * 0.55;
    }
    player.hp -= dmg;
    player.regen = 4.3;
    player.hurt = 0.45;
    player.kick += amount * 0.0015 * (perk.flinch || 1);
    const dx = fromX - player.pos.x;
    const dz = fromZ - player.pos.z;
    const fwd = -dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw);
    const right = dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw);
    player.hurtAng = Math.atan2(right, fwd);
    if (player.hp <= 0) downPlayer(name, weapon, fromX, fromZ);
  }

  function downPlayer(name, weapon, fromX, fromZ) {
    if (driving) exitCar();
    player.hp = 0;
    player.down = true;
    player.deaths += 1;
    player.streak = 0;
    player.airArmed = false;
    player.multi = 0;
    player.respawnIn = 4.2;
    const tip = DEATH_TIPS[Math.floor(Math.random() * DEATH_TIPS.length)];
    player.death = { by: name || 'SIM-ROUND', weapon: weapon || 'SIM-ROUND', tip };
    if (isCombatScoreMode(mode)) enemyScore += 1;
    const killer = bots.find((b) => b.name === name && b.alive);
    spec = killer
      ? { id: killer.id, x: killer.x, z: killer.z, yaw: killer.yaw }
      : { id: null, x: fromX, z: fromZ, yaw: player.yaw };
    events.push({
      type: 'feed',
      killer: name || 'SIM-ROUND',
      killerTeam: 'enemy',
      victim: 'CADET-1',
      victimTeam: 'ally',
      weapon: weapon || '',
      head: false,
    });
    sfx('elim');
  }

  function respawnPlayer() {
    const spot = takeSpawn('ally');
    player.pos.set(spot.x, 0, spot.z);
    player.vel.set(0, 0, 0);
    player.hp = 100;
    player.armor = 100;
    player.down = false;
    player.invuln = 1.7;
    player.death = null;
    player.crouched = false;
    player.sliding = 0;
    player.yaw = mapKind === 'range' ? 0 : 0;
    player.pitch = 0;
    player.kick = 0;
    player.weapons.forEach((w) => {
      w.mag = w.def.mag;
      w.reserve = w.def.reserve;
      w.reloading = false;
      w.cd = 0.2;
    });
    player.frags = LETHALS[lethal]?.count || START_BOMBS;
    player.tacs = LETHALS[tactical]?.count || 1;
    spec = null;
  }

  function foldAll() {
    world.targets.forEach((t) => {
      t.down = true;
      t.plate.userData.down = true;
      t.plate.rotation.x = -1.15;
      t.plate.position.y = 0.5;
    });
  }

  function raiseTarget(t) {
    t.down = false;
    t.plate.userData.down = false;
    t.plate.rotation.x = 0;
    t.plate.position.y = 1.25;
  }

  function startDrill() {
    if (drill) return;
    drill = { hits: 0, misses: 0, done: 0, active: null, last: null, window: 0 };
    foldAll();
    nextDrill();
    announce('DRILL LIVE');
    toast('Twelve targets. One at a time. Call the distance, then fire.');
  }

  function nextDrill() {
    if (!drill) return;
    if (drill.done >= 12) {
      const result = { hits: drill.hits, misses: drill.misses };
      drill = null;
      world.targets.forEach(raiseTarget);
      events.push({ type: 'drill-end', ...result });
      announce(result.hits >= 8 ? 'DRILL PASSED' : 'DRILL COMPLETE');
      toast(`${result.hits}/12 hits. ${result.hits >= 8 ? 'Sight picture is holding.' : 'Slow down. The reticle has to be on the plate.'}`);
      return;
    }
    const pool = world.targets.filter((t) => t !== drill.last);
    const t = pool[Math.floor(Math.random() * pool.length)];
    raiseTarget(t);
    drill.active = t;
    drill.last = t;
    drill.window = t.points >= 15 ? 2.5 : t.points >= 10 ? 2.05 : 1.55;
  }

  function blast(x, z, radius, maxDmg, spec) {
    sfx('explode');
    const pos = new THREE.Vector3(x, 0.8, z);
    puff(pos, 0xffc078, 1.4);
    puff(new THREE.Vector3(x, 1.6, z), 0xfff0d0, 0.8);
    noise(x, z, 26);
    for (const bot of bots) {
      if (!bot.alive || bot.team === spec.team) continue;
      const d = Math.hypot(bot.x - x, bot.z - z);
      if (d > radius) continue;
      const amount = maxDmg * (1 - d / radius);
      bot.hp -= amount;
      bot.hpFill.scale.x = Math.max(0.02, bot.hp / 100);
      if (bot.hp <= 0) eliminate(bot, spec, false);
    }
    if (!player.down) {
      const d = Math.hypot(player.pos.x - x, player.pos.z - z);
      if (d < radius) {
        hurtPlayer(maxDmg * (1 - d / radius), x, z, 'FRAG', spec.player ? 'YOUR FRAG' : spec.name);
        if (spec.player) toast('That blast radius is 6 meters. Throw it, then get off the point.');
      }
    }
  }

  function throwNade(slot = 'lethal') {
    if (phase !== 'live' || player.down) return;
    const id = slot === 'tactical' ? tactical : lethal;
    const def = LETHALS[id] || LETHALS.frag;
    const kind = def.kind === 'tactical' || id === 'smoke' ? 'smoke' : 'frag';
    if (slot === 'tactical') {
      if ((player.tacs || 0) <= 0) {
        toast('No tactical gear left this life.');
        return;
      }
      player.tacs -= 1;
    } else {
      if (player.frags <= 0) {
        toast('No bombs left. Respawn restocks three.');
        return;
      }
      player.frags -= 1;
    }
    const dir = camDir(new THREE.Vector3());
    const mesh = new THREE.Mesh(
      grenadeGeo,
      kind === 'smoke'
        ? new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.65, metalness: 0.1 })
        : grenadeMat,
    );
    fx.add(mesh);
    grenades.push({
      x: player.pos.x + dir.x * 0.5,
      y: player.pos.y + player.height * 0.62,
      z: player.pos.z + dir.z * 0.5,
      vx: dir.x * 13.5,
      vy: dir.y * 13.5 + 3.2,
      vz: dir.z * 13.5,
      life: kind === 'smoke' ? 1.6 : 2.15,
      kind,
      mesh,
    });
    sfx('reload');
  }

  function throwFrag() {
    throwNade('lethal');
  }

  function callAir() {
    if (!player.airArmed || player.down || phase !== 'live') return;
    player.airArmed = false;
    const dir = camDir(new THREE.Vector3());
    const baseX = player.pos.x + dir.x * 14;
    const baseZ = player.pos.z + dir.z * 14;
    for (let i = 0; i < 5; i++) {
      blasts.push({ t: 0.85 + i * 0.15, x: baseX + dir.x * i * 2.4, z: baseZ + dir.z * i * 2.4 });
    }
    announce('AIRSTRIKE INBOUND');
    toast('Leave the lane you just marked.');
  }

  function tryInteract() {
    if (gunPickupTarget) {
      pickupGroundGun(gunPickupTarget);
      return;
    }
    if (mode === 'streets') {
      if (driving) {
        exitCar();
        return;
      }
      if (tryStreetInteract()) return;
      if (jackTarget) {
        jack(jackTarget);
        return;
      }
      toast('Step in front of a car. It brakes, then F kicks the driver.');
      return;
    }
    if (mode === 'range') {
      const pad = world.interact[0];
      if (pad && Math.hypot(player.pos.x - pad.x, player.pos.z - pad.z) < pad.r) startDrill();
      else toast('Walk to the DRILL panel, then press F.');
    }
  }

  function startReload() {
    const w = gun();
    if (!w || player.down || phase !== 'live') return;
    if (beginReload(w, perk.reload || 1)) sfx('reload');
  }

  function firePlayer() {
    const w = gun();
    if (!w || player.down || phase !== 'live' || ended || paused) return;
    if (w.reloading) return;
    if (w.cd > 0) return;
    if (!canSemiFire(!!w.def.auto, semiLatch)) return;
    semiLatch = true;
    w.cd = shotInterval(w.def);
    if (w.def.melee) {
      const dir = camDir(new THREE.Vector3());
      const eyeY = player.pos.y + player.height - 0.2;
      discharge(player.pos.x, eyeY, player.pos.z, dir.x, dir.y, dir.z, {
        player: true,
        team: 'ally',
        name: 'CADET-1',
        weapon: w.def.name,
        damage: w.def.damage,
        range: w.def.range,
        headshots: true,
        headMul: w.def.head,
        color: 0xe8e8e8,
        ignoreId: 'player',
      });
      player.kick += 0.012;
      sfx('hit');
      return;
    }
    const ammo = tryConsumeRound(w);
    if (ammo === 'dry') {
      sfx('dry');
      startReload();
      return;
    }
    if (ammo === 'blocked') return;
    const speed = Math.hypot(player.vel.x, player.vel.z);
    const spread = computeSpread(w.def, {
      ads: player.ads,
      speed,
      crouched: player.crouched && player.onGround,
      airborne: !player.onGround,
    });
    const dir = camDir(new THREE.Vector3());
    applySpreadToDir(dir, spread);
    const eyeY = player.pos.y + player.height - 0.12;
    discharge(player.pos.x, eyeY, player.pos.z, dir.x, dir.y, dir.z, {
      player: true,
      team: 'ally',
      name: 'CADET-1',
      weapon: w.def.name,
      damage: w.def.damage,
      range: w.def.range,
      headshots: true,
      headMul: w.def.head,
      color: 0xffe3a8,
      ignoreId: 'player',
    });
    applyRecoil(player, w.def, player.ads);
    noise(player.pos.x, player.pos.z, 16);
    sfx('shot', audioKindFor(w.def.id));
    if (w.mag <= 0) startReload();
  }

  function fireBot(bot) {
    const aim = aimOf(bot.focus);
    if (!aim) return;
    const w = bot.weapon || WEAPONS.carbine;
    const fx = -Math.sin(bot.yaw);
    const fz = -Math.cos(bot.yaw);
    const ox = bot.x + fx * 0.65;
    const oy = 1.46;
    const oz = bot.z + fz * 0.65;
    let dx = aim.x - ox;
    let dy = aim.y - oy;
    let dz = aim.z - oz;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len;
    dy /= len;
    dz /= len;
    const s = bot.team === 'ally' ? 0.12 : 0.08;
    dx += (Math.random() - 0.5) * s;
    dy += (Math.random() - 0.5) * s;
    dz += (Math.random() - 0.5) * s;
    const dmgScale = bot.team === 'ally' ? 0.32 : 0.38;
    discharge(ox, oy, oz, dx, dy, dz, {
      player: false,
      team: bot.team,
      bot,
      name: bot.name,
      weapon: w.name,
      damage: Math.max(7, Math.round(w.damage * dmgScale)),
      range: w.range,
      headshots: false,
      color: bot.team === 'ally' ? 0x9ec2ff : 0xff7a55,
      ignoreId: bot.id,
    });
    bot.ping = 1.15;
    noise(bot.x, bot.z, 14);
    if (Math.hypot(bot.x - player.pos.x, bot.z - player.pos.z) < 32) sfx('shot', w.id);
  }

  function updateBot(bot, dt) {
    if (!bot.alive) {
      if (botRespawnOn) {
        bot.respawnIn -= dt;
        if (bot.respawnIn <= 0) {
          const spot = takeSpawn(bot.team);
          bot.x = spot.x;
          bot.z = spot.z;
          bot.hp = 100;
          bot.alive = true;
          bot.invuln = 1.3;
          bot.group.visible = true;
          bot.hpFill.scale.x = 1;
          bot.path = [];
          retask(bot);
        }
      }
      return;
    }
    bot.invuln = Math.max(0, bot.invuln - dt);
    bot.ping = Math.max(0, bot.ping - dt);
    bot.pause = Math.max(0, bot.pause - dt);
    bot.fireCd = Math.max(0, bot.fireCd - dt);
    if (bot.alert) {
      bot.alert.t -= dt;
      if (bot.alert.t <= 0) bot.alert = null;
    }
    bot.think -= dt;
    if (bot.think <= 0) {
      bot.think = 0.18 + Math.random() * 0.08;
      bot.focus = acquire(bot);
    }
    const aim = aimOf(bot.focus);
    if (!aim) bot.focus = null;
    const px = bot.x;
    const pz = bot.z;
    if (phase === 'live' && aim) {
      face(bot, aim.x, aim.z, dt);
      const dist = Math.hypot(bot.x - aim.x, bot.z - aim.z);
      bot.hasLos = los(bot.x, 1.48, bot.z, aim.x, aim.y, aim.z);
      bot.seeT = bot.hasLos ? bot.seeT + dt : 0;
      if (bot.hasLos && dist < 20) {
        bot.strafeT -= dt;
        if (bot.strafeT <= 0) {
          bot.strafe *= -1;
          bot.strafeT = 0.7 + Math.random() * 0.8;
        }
        const rx = Math.cos(bot.yaw) * bot.strafe;
        const rz = -Math.sin(bot.yaw) * bot.strafe;
        moveBot(bot, rx, rz, 2.5, dt);
      } else if (mode !== 'streets' || bot.alert || Math.hypot(bot.x - aim.x, bot.z - aim.z) < 12) {
        bot.chaseT -= dt;
        if (bot.chaseT <= 0) {
          bot.chaseT = mode === 'streets' ? 1.4 : 1;
          const wps = world.waypoints;
          if (wps.length) bot.path = pathTo(nearestNode(bot.x, bot.z), nearestNode(aim.x, aim.z));
        }
        stepPath(bot, dt, mode === 'streets' ? 3.4 : 4.4);
      } else {
        stepPath(bot, dt, 2.6);
        if (!bot.path.length) retask(bot);
      }
      if (bot.hasLos && bot.seeT > bot.react && bot.pause <= 0 && bot.fireCd <= 0) {
        if (bot.burst <= 0) bot.burst = bot.team === 'ally' ? 3 : 4;
        fireBot(bot);
        bot.fireCd = bot.team === 'ally' ? 0.18 : 0.13;
        bot.burst -= 1;
        if (bot.burst <= 0) bot.pause = bot.team === 'ally' ? 1.7 : 1.25;
      }
    } else if (phase === 'live') {
      bot.seeT = 0;
      if (bot.alert) face(bot, bot.alert.x, bot.alert.z, dt);
      stepPath(bot, dt, bot.team === 'ally' ? 4.1 : 4.5);
      if (!bot.path.length) retask(bot);
    }
    if (Math.hypot(bot.x - px, bot.z - pz) < 0.015) bot.stuck += dt;
    else {
      bot.stuck = 0;
      bot.phase += dt * 8;
    }
    if (bot.stuck > 1.25) {
      bot.stuck = 0;
      retask(bot);
    }
    for (const other of bots) {
      if (other === bot || !other.alive) continue;
      const dx = bot.x - other.x;
      const dz = bot.z - other.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 0.0001 && d2 < 1.1) {
        const d = Math.sqrt(d2);
        const nx = bot.x + (dx / d) * 0.04;
        const nz = bot.z + (dz / d) * 0.04;
        if (!solid(nx, 0, bot.z, STAND)) bot.x = nx;
        if (!solid(bot.x, 0, nz, STAND)) bot.z = nz;
      }
    }
    bot.group.position.set(bot.x, 0, bot.z);
    bot.group.rotation.y = bot.yaw;
    const swing = Math.sin(bot.phase) * 0.55;
    bot.legL.rotation.x = swing;
    bot.legR.rotation.x = -swing;
    if (bot.armL) {
      bot.armL.rotation.x = -swing * 0.7;
      bot.armR.rotation.x = swing * 0.7;
    }
    bot.bill.lookAt(camera.position);
  }

  function stepPath(bot, dt, speed) {
    const wps = world.waypoints;
    if (!bot.path.length || !wps.length) return;
    const node = wps[bot.path[0]];
    if (!node) {
      bot.path.shift();
      return;
    }
    const dx = node.x - bot.x;
    const dz = node.z - bot.z;
    if (Math.hypot(dx, dz) < 0.75) {
      bot.path.shift();
      return;
    }
    face(bot, node.x, node.z, dt);
    moveBot(bot, dx, dz, speed, dt);
  }

  function clearCars() {
    for (const car of cars) {
      car.meshApi?.dispose?.();
      traffic.remove(car.group);
    }
    cars = [];
    for (const f of flee) scene.remove(f.group);
    flee = [];
    driving = null;
    jackTarget = null;
  }

  function spawnTraffic() {
    clearCars();
    const ring = world.routes?.[0];
    if (!ring) return;
    const colors = [0x111418, 0xc0392b, 0xf4f1ea, 0x1a3a6b, 0xb8860b, 0x2f4a32, 0x4a3728];
    const playerModel = resolveVehicleModelId(garageVehicle);
    const trafficModels = [
      'kenney-sedan', 'kenney-taxi', 'kenney-suv', 'kenney-van', 'kenney-hatchback', 'kenney-sedan-sports',
    ];
    for (let i = 0; i < colors.length; i++) {
      // First car = player's selected garage mesh; next few = varied Kenney GLBs; rest procedural.
      let mesh;
      if (i === 0 && playerModel) {
        mesh = createMatchVehicle({
          color: colors[i],
          preferGltf: true,
          modelId: playerModel,
          catalogId: garageVehicle.id,
          category: garageVehicle.category,
        });
      } else if (i > 0 && i < 4) {
        mesh = createMatchVehicle({
          color: colors[i],
          preferGltf: true,
          modelId: trafficModels[(i - 1) % trafficModels.length],
        });
      } else {
        mesh = createTrafficCar(colors[i]);
      }
      const car = {
        group: mesh.group,
        wheels: mesh.wheels,
        driver: mesh.driver,
        meshApi: mesh.getLoadState ? mesh : null,
        route: ring,
        i: i % ring.length,
        u: (i * 0.17) % 1,
        x: ring[0].x,
        z: ring[0].z,
        yaw: 0,
        speed: 0,
        cruise: 8,
        base: 8,
        player: false,
        freed: false,
      };
      traffic.add(car.group);
      cars.push(car);
    }
  }

  function dropBot(team, index, look, name, x, z) {
    const bot = spawnBot(team, index, look, name);
    const spot = shoveClear(x, z);
    bot.x = spot.x;
    bot.z = spot.z;
    bot.group.position.set(spot.x, 0, spot.z);
    bot.home = { x: spot.x, z: spot.z };
    bot.yaw = Math.atan2(-spot.x, -spot.z);
    retask(bot);
    return bot;
  }

  function carRight(yaw) {
    return { x: Math.cos(yaw), z: -Math.sin(yaw) };
  }

  function paintCar(car, hex, accentHex) {
    if (!car?.group) return;
    const body = new THREE.Color(hex || '#111418');
    const accent = new THREE.Color(accentHex || '#e11d2e');
    car.group.traverse((o) => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const c = o.material.color.getHex();
      // Recolor main body panels; leave glass/lights alone
      if (c === 0xf4f1ea || c > 0xe0e0e0) return;
      if (o.material.emissive && o.material.emissiveIntensity > 0.2) {
        if (o.material.emissive.getHex() > 0xff0000) o.material.emissive.copy(accent);
        return;
      }
      if (o.geometry?.type === 'BoxGeometry' && o.position.y > 0.4 && o.position.y < 1.2) {
        o.material = o.material.clone();
        o.material.color.copy(body);
      }
    });
  }

  function jack(car) {
    if (!car || driving) return;
    carsJacked += 1;
    car.player = true;
    car.freed = true;
    car.cruise = 0;
    car.speed = 0;
    // Swap to the player's selected garage mesh when possible.
    const want = resolveVehicleModelId(garageVehicle);
    if (want && car.meshApi?.setModel) {
      Promise.resolve(car.meshApi.setModel({
        modelId: want,
        id: garageVehicle.id,
        category: garageVehicle.category,
      })).then(() => paintCar(car, garageVehicle.color, garageVehicle.accent));
    }
    paintCar(car, garageVehicle.color, garageVehicle.accent);
    const human = car.driver.group;
    car.group.remove(human);
    human.scale.setScalar(1);
    const right = carRight(car.yaw);
    const spot = shoveClear(car.x + right.x * 1.8, car.z + right.z * 1.8);
    human.position.set(spot.x, 0, spot.z);
    const fleeYaw = Math.atan2(-right.x, -right.z);
    human.rotation.y = fleeYaw;
    scene.add(human);
    flee.push({ group: human, x: spot.x, z: spot.z, yaw: fleeYaw, life: 3.4, speed: 4.2 });
    driving = car;
    player.pos.set(car.x, 0, car.z);
    player.vel.set(0, 0, 0);
    player.yaw = car.yaw;
    player.bodyYaw = car.yaw;
    player.pitch = -0.08;
    player.crouched = false;
    player.sliding = 0;
    matchChar.setVisible(false);
    announce(garageVehicle.name ? garageVehicle.name : 'DRIVER OUT');
    toast(`${garageVehicle.name || 'VEHICLE'} — Space / Shift handbrake`);
    sfx('hit');
  }

  function exitCar() {
    if (!driving) return;
    const car = driving;
    const right = carRight(car.yaw);
    const spot = shoveClear(car.x + right.x * 2.2, car.z + right.z * 2.2);
    player.pos.set(spot.x, 0, spot.z);
    player.vel.set(0, 0, 0);
    player.yaw = car.yaw;
    car.player = false;
    car.speed = 0;
    driving = null;
  }

  function updateCars(dt) {
    jackTarget = null;
    let best = 4;
    const px = driving ? driving.x : player.pos.x;
    const pz = driving ? driving.z : player.pos.z;
    for (const car of cars) {
      if (!car.player && !car.freed) {
        const d = Math.hypot(car.x - px, car.z - pz);
        if (d < 3.3) car.cruise = 0;
        else {
          const want = d < 9 ? Math.max(0, d - 3.2) : car.base;
          car.cruise = THREE.MathUtils.damp(car.cruise, want, d < 9 ? 9 : 2.2, dt);
        }
        const route = car.route;
        const next = route[(car.i + 1) % route.length];
        const curr = route[car.i % route.length];
        const len = Math.hypot(next.x - curr.x, next.z - curr.z) || 1;
        car.u += (car.cruise * dt) / len;
        if (car.u >= 1) {
          car.u -= 1;
          car.i = (car.i + 1) % route.length;
        }
        const a = route[car.i % route.length];
        const b = route[(car.i + 1) % route.length];
        car.x = a.x + (b.x - a.x) * car.u;
        car.z = a.z + (b.z - a.z) * car.u;
        const fdx = b.x - a.x;
        const fdz = b.z - a.z;
        if (Math.hypot(fdx, fdz) > 0.05) car.yaw = Math.atan2(-fdx, -fdz);
        for (const w of car.wheels) w.rotation.x += car.cruise * dt * 1.5;
        if (!driving && !player.down && d < best && car.cruise < 3.5) {
          best = d;
          jackTarget = car;
        }
      } else if (!car.player && !driving && !player.down) {
        const d = Math.hypot(car.x - player.pos.x, car.z - player.pos.z);
        if (d < best) {
          best = d;
          jackTarget = car;
        }
      }
      if (!car.player) {
        car.group.position.set(car.x, 0, car.z);
        car.group.rotation.y = car.yaw;
      }
    }
    for (let i = flee.length - 1; i >= 0; i--) {
      const f = flee[i];
      f.life -= dt;
      f.x += -Math.sin(f.yaw) * f.speed * dt;
      f.z += -Math.cos(f.yaw) * f.speed * dt;
      f.group.position.set(f.x, 0, f.z);
      if (f.life <= 0) {
        scene.remove(f.group);
        flee.splice(i, 1);
      }
    }
  }

  function driveCar(dt) {
    const car = driving;
    const profile = garageVehicle.handlingProfile || null;
    const handling = (garageVehicle.handling || 80) / 88;
    const top = profile?.maxSpeed ?? (14 + ((garageVehicle.speed || 90) / 96) * 10);
    let throttle = 0;
    if (keys.KeyW) throttle += 1;
    if (keys.KeyS) throttle -= 0.62;
    const steer = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
    const handbrake = !!(keys.Space || keys.ShiftLeft || keys.ShiftRight);
    const dir = car.speed < -0.4 ? -1 : 1;
    const turnBase = profile?.turnRate ?? 1.05;
    const steerGain = (turnBase + Math.min(14, Math.abs(car.speed)) * 0.08) * handling * (handbrake ? 1.55 : 1);
    car.yaw += steer * dir * steerGain * dt;
    const accel = (profile?.accel ?? 18) + handling * 4;
    car.speed += throttle * accel * dt;
    const brakeMul = profile?.brake ? profile.brake / 14 : 1;
    const dragMul = profile?.drag ?? 1.55;
    const hbGrip = profile?.handbrakeGrip ?? 3.4;
    if (handbrake) car.speed *= Math.max(0, 1 - dt * hbGrip);
    else if (!throttle) car.speed *= Math.max(0, 1 - dt * dragMul);
    else if (throttle < 0) car.speed *= Math.max(0, 1 - dt * 0.4 * brakeMul);
    car.speed = Math.max(-6.5, Math.min(top, car.speed));
    const fx = -Math.sin(car.yaw);
    const fz = -Math.cos(car.yaw);
    const nx = car.x + fx * car.speed * dt;
    const nz = car.z + fz * car.speed * dt;
    if (!solid(nx, 0.2, car.z, 1.2)) car.x = nx;
    else car.speed *= -0.28;
    if (!solid(car.x, 0.2, nz, 1.2)) car.z = nz;
    else car.speed *= -0.28;
    car.x = Math.max(-68, Math.min(68, car.x));
    car.z = Math.max(-68, Math.min(68, car.z));
    car.group.position.set(car.x, 0, car.z);
    car.group.rotation.y = car.yaw;
    car.group.rotation.z = THREE.MathUtils.damp(car.group.rotation.z, -steer * Math.min(0.12, Math.abs(car.speed) * 0.008), 8, dt);
    for (const w of car.wheels) w.rotation.x += car.speed * dt * 1.6;
    player.pos.set(car.x, 0, car.z);
    player.vel.set(fx * car.speed, 0, fz * car.speed);
    player.onGround = true;
    player.height = STAND;
    player.crouched = false;
    matchChar.setVisible(false);
    const lookYaw = player.yaw;
    const lookPitch = player.pitch;
    const lx = -Math.sin(lookYaw) * Math.cos(lookPitch);
    const ly = Math.sin(lookPitch);
    const lz = -Math.cos(lookYaw) * Math.cos(lookPitch);
    _cam.set(car.x - lx * 8.2, 2.35 - ly * 1.5, car.z - lz * 8.2);
    camera.position.lerp(_cam, 1 - Math.exp(-10 * dt));
    _look.set(car.x + lx * 6, 0.95 + ly * 2.6, car.z + lz * 6);
    camera.lookAt(_look);
  }

  function handleMissionEvent(ev) {
    if (!ev) return;
    if (ev.type === 'notice') {
      toast(ev.body || ev.title || 'New contact');
      events.push({ type: 'mission-notice', title: ev.title, body: ev.body });
    } else if (ev.type === 'ring') {
      announce('INCOMING CALL');
      events.push({ type: 'sfx', name: 'ringStart' });
      events.push({ type: 'mission-ring', call: ev.call });
    } else if (ev.type === 'dialogue') {
      events.push({ type: 'sfx', name: 'ringStop' });
      events.push({ type: 'mission-dialogue', call: ev.call });
      announce(ev.call?.caller || 'CONTACT');
      toast(ev.call?.dialogue || ev.call?.line || '');
    } else if (ev.type === 'briefing') {
      events.push({ type: 'sfx', name: 'ringStop' });
      events.push({ type: 'mission-briefing', call: ev.call });
      announce(ev.call?.caller || 'CONTACT');
      toast(ev.call?.briefing || ev.call?.dialogue || ev.call?.line || '');
    } else if (ev.type === 'declined' || ev.type === 'deferred') {
      events.push({ type: 'sfx', name: 'ringStop' });
      toast(ev.type === 'deferred' ? 'Maybe later. Another contact will ring.' : 'Declined. Another contact will ring.');
      events.push({ type: 'mission-clear-ui' });
    } else if (ev.type === 'activate') {
      const job = ev.job;
      const tracked = [];
      (job.squad || []).forEach((p, i) => {
        const bot = dropBot('enemy', missions.getJobsDone() * 4 + i, job.look, null, p.x, p.z);
        tracked.push(bot.id);
      });
      if (job.kind === 'arrest' && job.suspect) {
        const s = job.suspect;
        const suspect = dropBot('enemy', 900 + missions.getJobsDone(), 'civilian', s.name || 'SUSPECT', s.x, s.z);
        suspect.role = 'suspect';
        suspect.arrestable = true;
        suspect.home = { x: s.x, z: s.z };
        tracked.push(suspect.id);
        (s.decoys || []).forEach((d, i) => {
          const decoy = dropBot('enemy', 910 + i, 'civilian', `CIV-${i + 1}`, d.x, d.z);
          decoy.role = 'decoy';
          decoy.home = { x: d.x, z: d.z };
          tracked.push(decoy.id);
        });
        toast('Search clues, identify the suspect, then F to arrest. Do not kill the target.');
      }
      missions.setTracked(tracked);
      announce('MISSION ACTIVE');
      toast(job.line);
      sfx('uav');
      events.push({ type: 'mission-active', job: { id: job.id, name: job.name } });
    } else if (ev.type === 'results') {
      announce(ev.results?.message || 'JOB COMPLETE');
      sfx('uav');
      events.push({ type: 'mission-results', results: ev.results });
    } else if (ev.type === 'explore') {
      toast('Back on the streets. Another call will come.');
      events.push({ type: 'mission-clear-ui' });
    }
  }

  function acceptCall() {
    if (mode !== 'streets' || phase !== 'live') return;
    const ev = missions.acceptRing();
    handleMissionEvent(ev);
    // Auto-advance dialogue → briefing after a short beat so the phone UI can show the line.
    if (ev?.type === 'dialogue') {
      window.setTimeout(() => {
        if (missions.getPhase() === MissionPhase.DIALOGUE) {
          handleMissionEvent(missions.continueDialogue());
        }
      }, 1600);
    }
  }

  function declineCall() {
    if (mode !== 'streets') return;
    handleMissionEvent(missions.declineRing('declined'));
  }

  function acceptMission() {
    if (mode !== 'streets' || phase !== 'live') return;
    handleMissionEvent(missions.acceptMission());
  }

  function deferMission() {
    if (mode !== 'streets') return;
    handleMissionEvent(missions.deferMission());
  }

  function dismissMissionResults() {
    if (mode !== 'streets') return;
    handleMissionEvent(missions.dismissResults());
  }

  function tryStreetInteract() {
    if (mode !== 'streets' || phase !== 'live' || player.down) return false;
    const job = missions.getJob();
    if (!job || job.kind !== 'arrest' || missions.getPhase() !== MissionPhase.ACTIVE) return false;
    // Clue search
    for (const clue of job.cluePoints || []) {
      if (clue.found) continue;
      if (Math.hypot(player.pos.x - clue.x, player.pos.z - clue.z) <= 2.4) {
        if (missions.findClue(clue.id)) {
          announce('CLUE LOGGED');
          toast(`${clue.label} — evidence recorded.`);
          sfx('uav');
          return true;
        }
      }
    }
    // Arrest
    if (!job.suspect?.identified) {
      toast('Gather more clues before you can ID the suspect.');
      return true;
    }
    const suspect = bots.find((b) => b.alive && b.role === 'suspect');
    if (suspect && Math.hypot(player.pos.x - suspect.x, player.pos.z - suspect.z) <= 2.6) {
      suspect.alive = false;
      suspect.group.visible = false;
      job.suspect.detained = true;
      missions.markObjective('arrest');
      missions.addEvidence(`Detained ${job.suspect.name || 'suspect'}`);
      finishJob('SUSPECT DETAINED');
      return true;
    }
    toast('Approach the identified suspect and press F to arrest.');
    return true;
  }

  function finishJob(msg) {
    const job = missions.getJob();
    if (!job || job.done) return;
    const objectivesDone = (job.objectives || [])
      .filter((o) => o.type === job.kind || o.done)
      .map((o) => o.id);
    handleMissionEvent(missions.completeJob(msg, { objectivesDone }));
  }

  function updateStreets(dt) {
    if (mode !== 'streets' || phase !== 'live' || ended || ending) return;
    interactPrompt = '';
    if (!missions.isUiBlocking()) {
      handleMissionEvent(missions.tick(dt));
    }
    const job = missions.getJob();
    if (job && !job.done && missions.getPhase() === MissionPhase.ACTIVE) {
      const d = Math.hypot(player.pos.x - job.x, player.pos.z - job.z);
      const inside = d <= job.radius;
      if (inside) missions.markVisited();
      beacon.visible = true;
      beacon.position.set(job.x, 4.2, job.z);
      const cleared = job.kind === 'clear' && job.tracked.length && job.tracked.every((id) => {
        const b = bots.find((bot) => bot.id === id);
        return b && !b.alive;
      });
      if (job.kind === 'arrest') {
        for (const clue of job.cluePoints || []) {
          if (!clue.found && Math.hypot(player.pos.x - clue.x, player.pos.z - clue.z) <= 2.4) {
            interactPrompt = `F  —  INSPECT ${String(clue.label || 'CLUE').toUpperCase()}`;
          }
        }
        const suspect = bots.find((b) => b.alive && b.role === 'suspect');
        if (suspect && job.suspect?.identified && Math.hypot(player.pos.x - suspect.x, player.pos.z - suspect.z) <= 2.6) {
          interactPrompt = `F  —  ARREST ${job.suspect.name || 'SUSPECT'}`;
        }
        if (suspect) beacon.position.set(suspect.x, 4.2, suspect.z);
      } else if (job.kind === 'reach' && inside) finishJob('ON SITE');
      else if (job.kind === 'deliver' && driving && inside) finishJob('CAR DELIVERED');
      else if ((job.kind === 'intel' || job.kind === 'stealth' || job.kind === 'rescue' || job.kind === 'pursuit') && inside) {
        const msg = {
          intel: 'INTEL SECURED',
          stealth: 'WALK COMPLETE',
          rescue: 'ASSET SECURE',
          pursuit: 'HEAT SHAKEN',
        }[job.kind] || 'ON SITE';
        finishJob(msg);
      } else if (job.kind === 'hold' && inside) {
        job.holdT = (job.holdT || 0) + dt;
        const need = job.holdNeed || 10;
        if (job.holdT >= need) finishJob('ZONE CLAIMED');
      } else if (job.kind === 'hold' && !inside) {
        job.holdT = Math.max(0, (job.holdT || 0) - dt * 0.4);
      } else if (cleared && (inside || job.visited)) finishJob('BLOCK CLEAR');
    } else if (mode === 'streets' && missions.getPhase() !== MissionPhase.ACTIVE) {
      beacon.visible = false;
    }
  }

  function updatePlayer(dt) {
    const uiHold = mode === 'streets' && missions.isUiBlocking();
    const live = phase === 'live' && !player.down && !ended && !uiHold;
    if (uiHold) {
      firing = false;
      adsHeld = false;
    }
    player.kick = THREE.MathUtils.damp(player.kick, 0, 7.5, dt);
    player.kickYaw = THREE.MathUtils.damp(player.kickYaw, 0, 7.5, dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.hurt = Math.max(0, player.hurt - dt);
    friendlyT = Math.max(0, friendlyT - dt);
    if (player.multiT > 0) {
      player.multiT -= dt;
      if (player.multiT <= 0) player.multi = 0;
    }
    if (!player.down && player.hp > 0 && player.hp < 100) {
      if (player.regen > 0) player.regen -= dt;
      else player.hp = Math.min(100, player.hp + 42 * dt);
    }
    const w = gun();
    if (w) {
      w.cd = Math.max(0, w.cd - dt);
      tickReload(w, dt);
    }
    player.ads = THREE.MathUtils.damp(player.ads, live && adsHeld ? 1 : 0, 14, dt);

    if (live && driving) {
      driveCar(dt);
      if (firing) firePlayer();
      else semiLatch = false;
    } else if (live) {
      if (!player.crouched && solid(player.pos.x, player.pos.y, player.pos.z, STAND)) player.crouched = true;
      const targetH = player.crouched || player.sliding > 0 ? CROUCH : STAND;
      player.height = THREE.MathUtils.damp(player.height, targetH, 16, dt);
      let ix = 0;
      let iz = 0;
      if (keys.KeyW) iz += 1;
      if (keys.KeyS) iz -= 1;
      if (keys.KeyD) ix += 1;
      if (keys.KeyA) ix -= 1;
      const fx = -Math.sin(player.yaw);
      const fz = -Math.cos(player.yaw);
      const rx = Math.cos(player.yaw);
      const rz = -Math.sin(player.yaw);
      let wx = fx * iz + rx * ix;
      let wz = fz * iz + rz * ix;
      const wm = Math.hypot(wx, wz);
      if (wm > 0) {
        wx /= wm;
        wz /= wm;
      }
      const wantSprint = (keys.ShiftLeft || keys.ShiftRight) && iz > 0 && !player.crouched
        && player.ads < 0.4 && player.onGround && player.sliding <= 0
        && player.sprintStamina > 0.05;
      // Sprint ramp: build up to full sprint speed; stamina drains while sprinting.
      if (wantSprint) {
        player.sprintRamp = Math.min(1, player.sprintRamp + dt * 2.4);
        player.sprintStamina = Math.max(0, player.sprintStamina - dt * 0.28);
      } else {
        player.sprintRamp = Math.max(0, player.sprintRamp - dt * 3.2);
        const regen = (keys.ShiftLeft || keys.ShiftRight) ? 0.08 : 0.35;
        player.sprintStamina = Math.min(1, player.sprintStamina + dt * regen);
      }
      const sprinting = wantSprint && player.sprintRamp > 0.2 && player.sprintStamina > 0;
      let walkSpeed = 5.05 * (w?.def.weight || 1);
      if (player.crouched) walkSpeed = 2.55;
      // Strafe / backpedal slower than forward for more human feel.
      const forwardAmt = Math.max(0, iz);
      const strafeAmt = Math.abs(ix);
      const backAmt = Math.max(0, -iz);
      const dirMul = THREE.MathUtils.clamp(
        1 - strafeAmt * 0.12 - backAmt * 0.22 + forwardAmt * 0.02,
        0.72,
        1,
      );
      const sprintTop = 7.55 * (perk.sprint || 1);
      let speed = THREE.MathUtils.lerp(walkSpeed, sprintTop, player.sprintRamp) * dirMul;
      if (player.ads > 0.45) speed *= 0.58;
      if (w?.reloading) speed *= 0.88;
      if (matchWeapon.isSwitching?.()) speed *= 0.82;
      player.wishSpeed = speed;
      if (player.sliding > 0) {
        player.sliding -= dt;
        player.vel.x = player.slideDir.x * 9.2;
        player.vel.z = player.slideDir.z * 9.2;
      } else {
        // Asymmetric accel / decel — snappy start, softer stop.
        const hasInput = wm > 0.05;
        const accelRate = player.onGround ? (hasInput ? 9.5 : 14) : 2.0;
        const decelRate = player.onGround ? 11.5 : 1.6;
        const rate = hasInput ? accelRate : decelRate;
        const tx = wx * speed;
        const tz = wz * speed;
        player.vel.x += (tx - player.vel.x) * Math.min(1, dt * rate);
        player.vel.z += (tz - player.vel.z) * Math.min(1, dt * rate);
      }
      player.vel.y -= 23 * dt;
      const nx = player.pos.x + player.vel.x * dt;
      if (!solid(nx, player.pos.y, player.pos.z, player.height)) player.pos.x = nx;
      else player.vel.x = 0;
      const nz = player.pos.z + player.vel.z * dt;
      if (!solid(player.pos.x, player.pos.y, nz, player.height)) player.pos.z = nz;
      else player.vel.z = 0;
      const ny = player.pos.y + player.vel.y * dt;
      if (ny <= 0) {
        player.pos.y = 0;
        player.vel.y = 0;
        player.onGround = true;
      } else if (!solid(player.pos.x, ny, player.pos.z, player.height)) {
        player.pos.y = ny;
        player.onGround = false;
      } else {
        if (player.vel.y < 0) player.onGround = true;
        player.vel.y = 0;
      }
      const sp = Math.hypot(player.vel.x, player.vel.z);
      if (player.onGround && sp > 1.2 && player.sliding <= 0) {
        player.stepT -= dt;
        if (player.stepT <= 0) {
          player.stepT = sprinting ? 0.28 : 0.48;
          sfx('step');
        }
      }
      if (firing) firePlayer();
      else semiLatch = false;
    } else if (player.down) {
      player.respawnIn -= dt;
      if (spec?.id) {
        const b = bots.find((x) => x.id === spec.id);
        if (b) {
          spec.x = b.x;
          spec.z = b.z;
          spec.yaw = b.yaw;
        }
      }
      if (player.respawnIn <= 0) {
        if (respawnOn) respawnPlayer();
        else beginEnd('loss');
      }
    }

    syncBody(dt);
    if (driving && !player.down) {
      /* chase camera is set in driveCar */
    } else if (!player.down && isThirdPerson()) {
      updateThirdPersonCamera(dt);
    } else if (!player.down) {
      const eye = player.pos.y + player.height - 0.12;
      camera.position.set(player.pos.x, eye, player.pos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.y = player.yaw + player.kickYaw;
      camera.rotation.x = player.pitch + player.kick;
      camera.rotation.z = player.vel.x * 0.002;
    } else if (spec) {
      const bx = spec.x + Math.sin(spec.yaw) * 3.3;
      const bz = spec.z + Math.cos(spec.yaw) * 3.3;
      camera.position.lerp(new THREE.Vector3(bx, 1.85, bz), 0.12);
      camera.lookAt(spec.x, 1.25, spec.z);
    }
    const activeId = viewmodelKey(w?.def.id);
    const bob = Math.sin(simT * (keys.ShiftLeft ? 13 : 9.5)) * Math.hypot(player.vel.x, player.vel.z) * 0.006;
    const third = isThirdPerson();
    for (const [id, vm] of Object.entries(viewmodels)) {
      const show = mode !== 'menu' && !player.down && !driving && !third && id === activeId;
      vm.group.visible = show;
      if (!show) continue;
      vm.group.position.lerpVectors(vm.hip, vm.ads, player.ads);
      vm.group.position.y += bob;
      vm.group.rotation.x = -player.kick * 2.4;
      vm.group.rotation.y = player.kickYaw * 1.6;
      if (vm.flash > 0) {
        vm.flash -= dt;
        vm.flashSprite.scale.setScalar(0.22 + Math.random() * 0.08);
        vm.flashSprite.visible = true;
      } else vm.flashSprite.visible = false;
    }
    const zoom = third ? (activeId === 'dmr' || activeId === 'kar98' ? 14 : 8) : (activeId === 'dmr' ? 24 : 13);
    const baseFov = third ? Math.min(82, settings.fov - 8) : settings.fov;
    const wantFov = driving ? 78 : (mode !== 'menu' ? baseFov : 74) - player.ads * zoom;
    if (Math.abs(camera.fov - wantFov) > 0.05) {
      camera.fov = wantFov;
      camera.updateProjectionMatrix();
    }
  }

  function updateGrenades(dt) {
    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i];
      g.life -= dt;
      g.vy -= 16 * dt;
      const nx = g.x + g.vx * dt;
      const ny = g.y + g.vy * dt;
      const nz = g.z + g.vz * dt;
      if (solid(nx, g.y, g.z, 0.4)) g.vx *= -0.35;
      else g.x = nx;
      if (ny < 0.12 || solid(g.x, Math.max(0, ny), g.z, 0.3)) {
        g.y = Math.max(0.12, g.y);
        g.vy = Math.abs(g.vy) * 0.28;
        g.vx *= 0.82;
        g.vz *= 0.82;
      } else g.y = ny;
      if (solid(g.x, g.y, nz, 0.4)) g.vz *= -0.35;
      else g.z = nz;
      g.mesh.position.set(g.x, g.y, g.z);
      if (g.life <= 0) {
        fx.remove(g.mesh);
        grenades.splice(i, 1);
        if (g.kind === 'smoke') {
          puff(new THREE.Vector3(g.x, 0.9, g.z), 0xd8d8d8, 2.2);
          puff(new THREE.Vector3(g.x, 1.5, g.z), 0xb8b8b8, 1.6);
          toast('Smoke out — push while sightlines are cut.');
        } else {
          blast(g.x, g.z, 6, 120, { player: true, team: 'ally', name: 'CADET-1', weapon: 'FRAG' });
        }
      }
    }
    for (let i = blasts.length - 1; i >= 0; i--) {
      blasts[i].t -= dt;
      if (blasts[i].t <= 0) {
        const b = blasts[i];
        blast(b.x, b.z, 4.6, 130, { player: true, team: 'ally', name: 'CADET-1', weapon: 'AIRSTRIKE' });
        blasts.splice(i, 1);
      }
    }
  }

  function paintFlag(f) {
    const cloth = f.owner === 'ally' ? 0x7ea2e8 : f.owner === 'enemy' ? 0xd85a42 : 0xd9d3c6;
    const ring = f.owner === 'ally' ? 0x7ea2e8 : f.owner === 'enemy' ? 0xd85a42 : 0xd6b25e;
    f.cloth.material.color.setHex(cloth);
    f.ring.material.color.setHex(ring);
  }

  function updateFlags(dt) {
    if ((mode !== 'dom' && mode !== 'empire') || phase !== 'live' || ending || ended) return;
    const captureMul = mode === 'empire' ? 1.25 : 1;
    for (const f of world.flags) {
      let allies = 0;
      let enemies = 0;
      if (!player.down && Math.hypot(player.pos.x - f.x, player.pos.z - f.z) <= 3.35) allies += 1;
      for (const b of bots) {
        if (!b.alive) continue;
        if (Math.hypot(b.x - f.x, b.z - f.z) > 3.35) continue;
        if (b.team === 'ally') allies += 1;
        else enemies += 1;
      }
      const attacker = allies && !enemies ? 'ally' : enemies && !allies ? 'enemy' : null;
      if (!attacker) continue;
      const bodies = attacker === 'ally' ? allies : enemies;
      const rate = (0.32 + bodies * 0.08) * captureMul;
      if (f.owner && f.owner !== attacker) {
        f.progress += dt * rate;
        if (f.progress >= 1) {
          f.owner = null;
          f.progress = 0;
          announce(mode === 'empire' ? `BLOCK ${f.id} CONTESTED` : `FLAG ${f.id} NEUTRALIZED`);
          paintFlag(f);
        }
      } else if (!f.owner) {
        f.progress += dt * rate;
        if (f.progress >= 1) {
          f.owner = attacker;
          f.progress = 0;
          announce(
            mode === 'empire'
              ? (attacker === 'ally' ? `BLOCK ${f.id} CLAIMED` : `BLOCK ${f.id} LOST`)
              : (attacker === 'ally' ? `FLAG ${f.id} SECURED` : `FLAG ${f.id} LOST`),
          );
          paintFlag(f);
          if (attacker === 'ally') sfx('uav');
        }
      }
    }
    scoreAcc += dt;
    while (scoreAcc >= 1) {
      scoreAcc -= 1;
      for (const f of world.flags) {
        if (f.owner === 'ally') allyScore += 1;
        else if (f.owner === 'enemy') enemyScore += 1;
      }
    }
  }

  function sitePoint() {
    if (!world?.flags?.length) return { x: 0, z: -8, id: 'B' };
    const mid = world.flags.find((f) => f.id === 'B') || world.flags[Math.floor(world.flags.length / 2)];
    return { x: mid.x, z: mid.z, id: mid.id };
  }

  function spawnWave(count, look = 'hostile') {
    const alive = bots.filter((b) => b.team === 'enemy' && b.alive).length;
    const room = Math.max(0, 10 - alive);
    const n = Math.min(count, room);
    for (let i = 0; i < n; i++) {
      const bot = spawnBot('enemy', (round?.wave || 0) * 3 + i, look);
      bot.home = { x: bot.x, z: bot.z };
      bot.alert = { x: player.pos.x, z: player.pos.z, t: 6 };
    }
    return n;
  }

  function updateSpecialModes(dt) {
    if (phase !== 'live' || ending || ended || !round) return;

    if (mode === 'snd') {
      const site = round.site;
      if (!site) return;
      beacon.visible = true;
      beacon.position.set(site.x, 3.4, site.z);
      const near = !player.down && Math.hypot(player.pos.x - site.x, player.pos.z - site.z) <= 3.2;
      let enemiesOn = 0;
      for (const b of bots) {
        if (!b.alive || b.team !== 'enemy') continue;
        if (Math.hypot(b.x - site.x, b.z - site.z) <= 3.2) enemiesOn += 1;
      }
      if (!round.bombPlanted) {
        if (near) {
          round.plant += dt;
          if (round.plant >= SND_PLANT) {
            round.bombPlanted = true;
            round.bombT = SND_FUSE;
            round.plant = 0;
            announce('CHARGE PLANTED');
            sfx('uav');
            toast('Defend the charge until detonation. Hostiles will try to defuse.');
          }
        } else round.plant = Math.max(0, round.plant - dt * 0.6);
      } else {
        round.bombT -= dt;
        if (enemiesOn > 0 && !near) {
          round.defuse += dt * (0.7 + enemiesOn * 0.25);
          if (round.defuse >= SND_DEFUSE) {
            announce('CHARGE DEFUSED');
            beginEnd('loss');
            return;
          }
        } else round.defuse = Math.max(0, round.defuse - dt);
        if (round.bombT <= 0) {
          announce('DETONATION');
          beginEnd('win');
        }
      }
      return;
    }

    if (mode === 'extract' && round.extract) {
      const e = round.extract;
      beacon.visible = true;
      beacon.position.set(e.x, 3.6, e.z);
      const near = !player.down && Math.hypot(player.pos.x - e.x, player.pos.z - e.z) <= 3.4;
      if (near) {
        round.extractHold += dt;
        if (round.extractHold >= EXTRACT_HOLD) beginEnd('win');
      } else round.extractHold = Math.max(0, round.extractHold - dt * 0.5);
      return;
    }

    if (mode === 'pursuit' && round.evade) {
      round.wanted = Math.max(0, (round.wanted || 0) - dt * 1.8);
      if (firing) round.wanted = Math.min(100, round.wanted + dt * 6);
      const e = round.evade;
      beacon.visible = true;
      beacon.position.set(e.x, 3.6, e.z);
      const near = !player.down && Math.hypot(player.pos.x - e.x, player.pos.z - e.z) <= 3.5;
      if (near && round.wanted >= 25) {
        round.evadeHold += dt;
        if (round.evadeHold >= EVADE_HOLD) beginEnd('win');
      } else round.evadeHold = Math.max(0, round.evadeHold - dt);
      for (const b of bots) {
        if (!b.alive || b.team !== 'enemy') continue;
        b.alert = { x: player.pos.x, z: player.pos.z, t: 2.5 };
        if (round.wanted > 60) b.react = Math.max(0.2, b.react * 0.99);
      }
      return;
    }

    if (mode === 'coop' || mode === 'survival') {
      const enemiesAlive = bots.filter((b) => b.team === 'enemy' && b.alive).length;
      if (enemiesAlive === 0 && round.waveSpawnIn <= 0) {
        if (round.wave >= round.waveMax) {
          beginEnd('win');
          return;
        }
        round.waveSpawnIn = 3.2;
        announce(`WAVE ${round.wave + 1}`);
      }
      if (round.waveSpawnIn > 0) {
        round.waveSpawnIn -= dt;
        if (round.waveSpawnIn <= 0) {
          round.wave += 1;
          const count = mode === 'survival' ? 3 + round.wave : 3 + Math.floor(round.wave * 0.8);
          spawnWave(count, mode === 'survival' ? 'hostile' : 'gang');
          toast(`Wave ${round.wave} / ${round.waveMax}`);
        }
      }
      return;
    }

    if (mode === 'convoy' && round.convoy) {
      const c = round.convoy;
      beacon.visible = true;
      beacon.position.set(c.x, 3.4, c.z);
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      if (c.x > 28 || c.x < -28) c.vx *= -1;
      if (c.z > 28 || c.z < -28) c.vz *= -1;
      const near = !player.down && Math.hypot(player.pos.x - c.x, player.pos.z - c.z) <= 6;
      if (near) round.convoyT += dt;
      else round.convoyT = Math.max(0, round.convoyT - dt * 0.25);
      if (round.convoyT >= (round.convoyNeed || 45)) beginEnd('win');
      return;
    }

    if (mode === 'infil' && round.infil) {
      const spot = round.infil;
      beacon.visible = true;
      beacon.position.set(spot.x, 3.4, spot.z);
      const near = !player.down && Math.hypot(player.pos.x - spot.x, player.pos.z - spot.z) <= 3.2;
      if (near) {
        round.infilHold += dt;
        if (round.infilHold >= 5) beginEnd('win');
      } else round.infilHold = Math.max(0, round.infilHold - dt * 0.4);
      return;
    }

    if (mode === 'hostage' && round.hostage) {
      const h = round.hostage;
      beacon.visible = true;
      if (!round.hostageSecured) {
        beacon.position.set(h.x, 3.4, h.z);
        const near = !player.down && Math.hypot(player.pos.x - h.x, player.pos.z - h.z) <= 3.2;
        if (near) {
          round.hostageSecured = true;
          announce('HOSTAGES SECURE');
          toast('Move to the extract beacon.');
        }
      } else if (round.extract) {
        const e = round.extract;
        beacon.position.set(e.x, 3.6, e.z);
        const near = !player.down && Math.hypot(player.pos.x - e.x, player.pos.z - e.z) <= 3.4;
        if (near) {
          round.extractHold += dt;
          if (round.extractHold >= EXTRACT_HOLD) beginEnd('win');
        } else round.extractHold = Math.max(0, round.extractHold - dt * 0.5);
      }
    }
  }

  function objectiveLine() {
    if (mode === 'campaign') {
      const o = objectives.find((item) => !item.done) || objectives[objectives.length - 1];
      if (!o) return '';
      if (o.type === 'elims') return `${o.text}  (${Math.min(player.elims, o.count)}/${o.count})`;
      return o.done ? 'Objective complete — hold for debrief' : o.text;
    }
    if (mode === 'range') {
      if (drill) return `POP-UP DRILL   ${drill.hits} HIT   ${drill.misses} MISS   ${drill.done}/12`;
      return 'Call the distance. F at the panel starts the pop-up drill.';
    }
    if (mode === 'dom') return 'Hold A, B, and C. Flags score. Neutralizations do not.';
    if (mode === 'empire') return 'Claim blocks A, B, and C. Territory score wins the empire round.';
    if (mode === 'snd' && round) {
      if (!round.bombPlanted) {
        const pct = Math.min(100, Math.round((round.plant / SND_PLANT) * 100));
        return pct > 0
          ? `Planting charge… ${pct}%`
          : `Plant the charge at site ${round.site?.id || 'B'}. No respawns.`;
      }
      return `Charge live — ${Math.max(0, Math.ceil(round.bombT))}s  ·  Defend or wipe them`;
    }
    if (mode === 'extract' && round?.extract) {
      const pct = Math.min(100, Math.round((round.extractHold / EXTRACT_HOLD) * 100));
      return pct > 0 ? `Extracting… ${pct}%` : 'Reach the extract beacon and hold under fire.';
    }
    if (mode === 'pursuit' && round) {
      const pct = Math.min(100, Math.round((round.evadeHold / EVADE_HOLD) * 100));
      if (pct > 0) return `Shaking heat… ${pct}%  ·  WANTED ${Math.round(round.wanted)}`;
      return `WANTED ${Math.round(round.wanted)}  ·  Reach evade point (need heat ≥ 25)`;
    }
    if (mode === 'coop' && round) {
      return `Co-op waves  ${round.wave}/${round.waveMax}  ·  Clear with your AI fireteam`;
    }
    if (mode === 'survival' && round) {
      return `Survival  wave ${round.wave}/${round.waveMax}  ·  One life`;
    }
    if (mode === 'ranked') return `Ranked local  ·  First to ${scoreLimit}  ·  MMR on the line`;
    if (mode === 'streets') {
      const snap = missions.snapshot();
      if (snap.phase === MissionPhase.NOTICE) return 'New intelligence available…';
      if (snap.phase === MissionPhase.RINGING && snap.call) {
        return `${snap.call.caller} is calling.  Y accept  ·  N decline.`;
      }
      if (snap.phase === MissionPhase.DIALOGUE && snap.call) {
        return `${snap.call.caller}: ${snap.call.dialogue || snap.call.line || ''}`.slice(0, 90);
      }
      if (snap.phase === MissionPhase.BRIEFING && snap.call) {
        return `${snap.call.name} — review briefing. Enter accept · N not now.`;
      }
      if (snap.phase === MissionPhase.DEBRIEF) {
        return 'Mission debrief. Enter to keep exploring.';
      }
      if (snap.job) {
        if (snap.job.kind === 'arrest') {
          const s = snap.job.suspect;
          if (!snap.job.cluesFound) return 'Search the block for clues (F). Identify before you arrest.';
          if (!s?.identified) return `Clues ${snap.job.cluesFound}/${Math.min(2, snap.job.cluesNeed || 2)} — keep searching.`;
          return s.detained ? 'Suspect detained.' : 'Suspect ID’d — approach and F to arrest.';
        }
        return snap.job.line || snap.job.name;
      }
      return 'Old Quarter open. A call is coming. F takes a car.';
    }
    if (mode === 'convoy' && round?.convoy) {
      const pct = Math.min(100, Math.round((round.convoyT / (round.convoyNeed || 45)) * 100));
      return round.side === 'escort'
        ? `Escort convoy  ${pct}%  ·  Stay near the truck`
        : `Intercept convoy  ${pct}%  ·  Hold near the route`;
    }
    if (mode === 'infil' && round?.infil) {
      const pct = Math.min(100, Math.round((round.infilHold / 5) * 100));
      return pct > 0 ? `Securing objective room… ${pct}%` : 'Breach the facility marker and hold the room.';
    }
    if (mode === 'hostage' && round?.hostage) {
      if (!round.hostageSecured) return 'Reach the hostages. Keep them alive.';
      const pct = Math.min(100, Math.round((round.extractHold / EXTRACT_HOLD) * 100));
      return pct > 0 ? `Extracting hostages… ${pct}%` : 'Hostages secured — move to extract.';
    }
    return `First side to ${scoreLimit}. Shots ping the minimap.`;
  }

  function updateObjectives() {
    if (mode !== 'campaign') return;
    const enemies = bots.filter((b) => b.team === 'enemy');
    for (const o of objectives) {
      if (o.done) continue;
      if (o.type === 'clear' && enemies.length && enemies.every((b) => !b.alive)) {
        o.done = true;
        announce('CONTACT CLEAR');
      }
      if (o.type === 'reach' && !player.down) {
        const d = Math.hypot(player.pos.x - o.x, player.pos.z - o.z);
        if (d <= o.radius) {
          o.done = true;
          announce('FLANK MARKED');
          sfx('uav');
        }
      }
      if (o.type === 'elims' && player.elims >= o.count) {
        o.done = true;
        announce('QUOTA MET');
      }
    }
    const reach = objectives.find((o) => o.type === 'reach' && !o.done);
    if (reach) {
      beacon.visible = true;
      beacon.position.set(reach.x, 3.2, reach.z);
    } else beacon.visible = false;
  }

  function beginEnd(result) {
    if (ended || ending) return;
    ending = true;
    endResult = result;
    endIn = 1.05;
    announce(mode === 'streets' ? "TIME'S UP" : result === 'win' ? 'OBJECTIVE COMPLETE' : result === 'draw' ? 'DRAW' : 'DEFEAT');
  }

  function finalizeEnd() {
    if (ended) return;
    ended = true;
    ending = false;
    phase = 'end';
    events.push({ type: 'sfx', name: 'ringStop' });
    events.push({ type: 'mission-clear-ui' });
    for (const vm of Object.values(viewmodels)) vm.group.visible = false;
    events.push({
      type: 'end',
      result: endResult,
      mode,
      mapName: world.mapName,
      missionId: mission?.id || null,
      stats: {
        elims: player.elims,
        deaths: player.deaths,
        shots: player.shots,
        hits: player.hits,
        friendlyLocks: player.friendlyLocks,
        streakMax: player.streakMax,
        scoreLeft: allyScore,
        scoreRight: enemyScore,
        jobsDone: missions.getJobsDone(),
        carsJacked,
        objective: objectiveLine(),
      },
    });
  }

  function checkWin() {
    if (phase !== 'live' || ending || ended) return;
    if (isCombatScoreMode(mode)) {
      if (allyScore >= scoreLimit || enemyScore >= scoreLimit || timeLeft <= 0) {
        beginEnd(allyScore === enemyScore ? 'draw' : allyScore > enemyScore ? 'win' : 'loss');
      }
    } else if (mode === 'dom' || mode === 'empire') {
      const limit = mode === 'empire' ? EMPIRE_LIMIT : DOM_LIMIT;
      if (allyScore >= limit || enemyScore >= limit || timeLeft <= 0) {
        beginEnd(allyScore === enemyScore ? 'draw' : allyScore > enemyScore ? 'win' : 'loss');
      }
    } else if (mode === 'snd') {
      const enemies = bots.filter((b) => b.team === 'enemy');
      if (enemies.length && enemies.every((b) => !b.alive)) beginEnd('win');
      else if (timeLeft <= 0 && !round?.bombPlanted) beginEnd('loss');
    } else if (mode === 'extract' || mode === 'pursuit' || mode === 'convoy' || mode === 'infil' || mode === 'hostage') {
      if (timeLeft <= 0) beginEnd('loss');
    } else if (mode === 'coop' || mode === 'survival') {
      if (timeLeft <= 0) beginEnd(round && round.wave >= round.waveMax ? 'win' : 'loss');
    } else if (mode === 'campaign') {
      if (objectives.length && objectives.every((o) => o.done)) beginEnd('win');
      else if (timeLeft <= 0) beginEnd('loss');
    } else if (mode === 'streets') {
      if (timeLeft <= 0) beginEnd(missions.getJobsDone() > 0 ? 'win' : 'draw');
    }
  }

  function updateTargets(dt) {
    if (!world.targets.length) return;
    if (drill) {
      if (drill.active) {
        drill.window -= dt;
        if (drill.window <= 0) {
          const t = drill.active;
          t.down = true;
          t.plate.userData.down = true;
          t.plate.rotation.x = -1.15;
          t.plate.position.y = 0.5;
          drill.misses += 1;
          drill.done += 1;
          drill.active = null;
          nextDrill();
        }
      }
      return;
    }
    for (const t of world.targets) {
      if (!t.down) continue;
      t.cool -= dt;
      if (t.cool <= 0) raiseTarget(t);
    }
  }

  function promptText() {
    if (interactPrompt) return interactPrompt;
    if (mode === 'streets') {
      const mPhase = missions.getPhase();
      if (mPhase === MissionPhase.RINGING) return 'Y  —  ACCEPT CALL      N  —  DECLINE';
      if (mPhase === MissionPhase.DIALOGUE) return 'ENTER  —  CONTINUE BRIEFING';
      if (mPhase === MissionPhase.BRIEFING) return 'ENTER  —  ACCEPT MISSION      N  —  NOT NOW';
      if (mPhase === MissionPhase.DEBRIEF) return 'ENTER  —  CONTINUE EXPLORING';
      if (driving) return 'F  —  EXIT      W A S D  DRIVE      SPACE  HANDBRAKE';
    }
    if (gunPickupTarget) {
      const have = player.weapons.some((w) => w.def.id === gunPickupTarget.def.id);
      return have
        ? `F  —  TAKE AMMO · ${gunPickupTarget.def.name}`
        : `F  —  PICK UP ${gunPickupTarget.def.name}`;
    }
    if (mode === 'streets' && jackTarget) return 'F  —  KICK THE DRIVER, TAKE THE CAR';
    if (mode === 'range' && world.interact[0]) {
      const pad = world.interact[0];
      if (Math.hypot(player.pos.x - pad.x, player.pos.z - pad.z) < pad.r) return pad.label;
    }
    if (player.airArmed) return 'X  —  CALL AIRSTRIKE';
    const w = gun();
    if (w && w.mag === 0 && !w.reloading) return 'R  —  RELOAD';
    return '';
  }

  function scoreRows() {
    const rows = [{ name: 'CADET-1', team: 'ally', elims: player.elims, deaths: player.deaths, you: true }];
    for (const b of bots) rows.push({ name: b.name, team: b.team, elims: b.elims, deaths: b.deaths, you: false });
    rows.sort((a, b) => (a.team === b.team ? b.elims - a.elims : a.team === 'ally' ? -1 : 1));
    return rows;
  }

  function fly(dt) {
    const n = flyPoints.length;
    if (n < 2) return;
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    flyT += step * 0.065;
    if (!Number.isFinite(flyT) || flyT < 0) flyT = 0;
    // Positive modulo — JS `%` stays negative when flyT dips below 0.
    const f = ((flyT % n) + n) % n;
    const i = Math.floor(f);
    const t = f - i;
    const a = flyPoints[i];
    const b = flyPoints[(i + 1) % n];
    if (!a || !b) return;
    camera.position.lerpVectors(a, b, t * t * (3 - 2 * t));
    camera.lookAt(0, 1.4, 0);
    camera.fov = 68;
    camera.updateProjectionMatrix();
    for (const vm of Object.values(viewmodels)) vm.group.visible = false;
  }

  function resetPlayerWeapons(primary, secondary, melee) {
    const a = primary || WEAPONS.carbine;
    let b = secondary || WEAPONS.pistol;
    if (!b || b.id === a.id) b = a.id === 'pistol' ? WEAPONS.knife : WEAPONS.pistol;
    player.weapons = [makeWeaponState(a), makeWeaponState(b)];
    if (melee && melee.id !== a.id && melee.id !== b.id) {
      player.weapons.push(makeWeaponState(melee));
    }
    player.slot = 0;
    player.ads = 0;
    matchWeapon.setLoadout(a.id, b.id).then(() => {
      matchWeapon.attachTo(matchChar);
      matchWeapon.setActiveSlot(0);
    });
  }

  function switchSlot(next) {
    if (!player.weapons[next] || player.slot === next) return;
    // Animate dual-weapon draw for primary ↔ secondary (slots 0/1).
    if (next <= 1 && player.slot <= 1) {
      player.slot = next;
      const w = gun();
      if (w) w.reloading = false;
      matchWeapon.setActiveSlot(next);
      return;
    }
    player.slot = next;
    const w = gun();
    if (w) w.reloading = false;
    if (w) syncHeldWeapon(w.def.id);
  }

  function jumpPlayer() {
    if (player.onGround && phase === 'live' && !player.down && !driving) {
      player.vel.y = 6.8;
      player.onGround = false;
    }
  }

  function toggleCrouch() {
    const sp = Math.hypot(player.vel.x, player.vel.z);
    if (sp > 5.5 && player.onGround && !player.crouched && phase === 'live') {
      player.sliding = 0.52;
      player.slideDir.set(player.vel.x, 0, player.vel.z).normalize();
      player.crouched = true;
    } else if (player.sliding <= 0) player.crouched = !player.crouched;
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRenderPixelRatio()));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });
  window.addEventListener('keydown', (e) => {
    if (mode !== 'menu' && (e.code === 'Space' || e.code === 'Tab')) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat || mode === 'menu' || paused || ended) return;
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyG') throwFrag();
    if (e.code === 'KeyX') callAir();
    if (e.code === 'KeyF') tryInteract();
    if (e.code === 'KeyY' || e.code === 'KeyT') {
      const mp = missions.getPhase();
      if (mp === MissionPhase.RINGING) acceptCall();
      else if (mp === MissionPhase.DIALOGUE) handleMissionEvent(missions.continueDialogue());
      else if (mp === MissionPhase.BRIEFING) acceptMission();
      else if (mp === MissionPhase.DEBRIEF) dismissMissionResults();
      else if (e.code === 'KeyT') throwNade('tactical');
    }
    if (e.code === 'KeyN') {
      if (missions.getPhase() === MissionPhase.RINGING) declineCall();
      else if (missions.getPhase() === MissionPhase.BRIEFING) deferMission();
    }
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      const mp = missions.getPhase();
      if (mp === MissionPhase.DIALOGUE) handleMissionEvent(missions.continueDialogue());
      else if (mp === MissionPhase.BRIEFING) acceptMission();
      else if (mp === MissionPhase.DEBRIEF) dismissMissionResults();
    }
    if (e.code === 'Digit1') switchSlot(0);
    if (e.code === 'Digit2') switchSlot(1);
    if (e.code === 'Digit3') switchSlot(2);
    if (e.code === 'KeyQ') switchSlot((player.slot + 1) % Math.max(1, player.weapons.length));
    if (e.code === 'Space') jumpPlayer();
    if (e.code === 'KeyC' || e.code === 'ControlLeft') toggleCrouch();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    firing = false;
    adsHeld = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) {
      firing = true;
      semiLatch = false;
    }
    if (e.button === 2) adsHeld = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      firing = false;
      semiLatch = false;
    }
    if (e.button === 2) adsHeld = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    if (document.pointerLockElement !== canvas || mode === 'menu' || paused || ended || player.down) return;
    if (player.weapons.length < 2) return;
    e.preventDefault();
    switchSlot(player.slot === 0 ? 1 : 0);
  }, { passive: false });
  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas || mode === 'menu' || paused || ended) return;
    const adsScale = player.ads > 0.55 ? 0.55 : 1;
    const scale = settings.sens * adsScale * (driving ? 1.15 : 1);
    player.yaw -= e.movementX * scale;
    const invert = settings.invert ? -1 : 1;
    player.pitch -= e.movementY * scale * invert;
    player.pitch = Math.max(-1.52, Math.min(1.52, player.pitch));
  });

  function lookBy(dx, dy) {
    if (mode === 'menu' || paused || ended) return;
    const adsScale = player.ads > 0.55 ? 0.55 : 1;
    const scale = settings.sens * adsScale * (driving ? 1.15 : 1);
    player.yaw -= dx * scale;
    const invert = settings.invert ? -1 : 1;
    player.pitch -= dy * scale * invert;
    player.pitch = Math.max(-1.52, Math.min(1.52, player.pitch));
  }

  mount('yard');

  return {
    setSettings(next) {
      settings = { ...settings, ...next };
    },
    setTouchMove(x, y) {
      keys.KeyA = x < -0.2;
      keys.KeyD = x > 0.2;
      keys.KeyW = y < -0.2;
      keys.KeyS = y > 0.2;
    },
    setTouchAction(action, down) {
      if (action === 'fire') {
        firing = down;
        if (down) semiLatch = false;
      } else if (action === 'aim') adsHeld = down;
      else if (action === 'sprint') keys.ShiftLeft = down;
      else if (down && action === 'jump') jumpPlayer();
      else if (down && action === 'crouch') toggleCrouch();
      else if (down && action === 'reload') startReload();
      else if (down && action === 'grenade') throwFrag();
      else if (down && action === 'tactical') throwNade('tactical');
      else if (down && action === 'interact') tryInteract();
      else if (down && action === 'weapon') switchSlot((player.slot + 1) % Math.max(1, player.weapons.length));
    },
    touchLook(dx, dy) { lookBy(dx * 2.2, dy * 2.2); },
    setPaused(v) { paused = v; if (v) { firing = false; adsHeld = false; } },
    acceptCall,
    declineCall,
    acceptMission,
    deferMission,
    dismissMissionResults,
    queueOperation(opId) {
      pendingOpId = opId || null;
    },
    isPaused() { return paused; },
    inMatch() { return mode !== 'menu'; },
    isEnded() { return ended; },
    getMinimapBake() { return miniBake; },
    consumeEvents() {
      const out = events;
      events = [];
      return out;
    },
    showMenu() {
      mode = 'menu';
      paused = false;
      ended = true;
      phase = 'menu';
      beacon.visible = false;
      missions.reset(6);
      events.push({ type: 'sfx', name: 'ringStop' });
      events.push({ type: 'mission-clear-ui' });
      clearBots();
      clearCars();
      grenades.forEach((g) => fx.remove(g.mesh));
      grenades = [];
      matchChar.setVisible(false);
      matchWeapon.setVisible(false);
      if (mapKind !== 'yard') mount('yard');
      for (const vm of Object.values(viewmodels)) vm.group.visible = false;
    },
    /** Switch in-match player character / skin (Phase 3+). */
    setCharacter(id) {
      const p = matchChar.setCharacter(id);
      Promise.resolve(p).then(() => matchWeapon.attachTo(matchChar));
      return p;
    },
    listCharacters() { return matchChar.listCharacters(); },
    getCharacterId() { return matchChar.getCharacterId(); },
    getCharacterLoadState() { return matchChar.getLoadState(); },
    /** Phase 4 — load state of the GLB traffic car (first spawned), if any. */
    getVehicleLoadState() {
      const v = cars.find((c) => c.meshApi);
      return v?.meshApi?.getLoadState?.() || 'none';
    },
    /** Phase 5 — player-held weapon mesh load state. */
    getWeaponLoadState() { return matchWeapon.getLoadState(); },
    listWeaponModels() { return matchWeapon.listWeapons(); },
    startMatch(config) {
      mode = config.mode;
      mission = config.mission || null;
      perk = config.perk || { sprint: 1, reload: 1, flinch: 1, scavenger: false };
      lethal = config.lethal || 'frag';
      tactical = config.tactical || 'smoke';
      if (config.vehicle) garageVehicle = { ...garageVehicle, ...config.vehicle };
      if (config.characterId) {
        matchChar.setCharacter(config.characterId);
      }
      if (config.look) {
        rebuildPlayerLook(config.look, worldGunKind(config.primary?.id || 'carbine'));
      }
      const kind = mapKindForMode(mode);
      if (mapKind !== kind) mount(kind);
      clearBots();
      clearCars();
      usedSpawns.length = 0;
      grenades.forEach((g) => fx.remove(g.mesh));
      grenades = [];
      blasts = [];
      allyScore = 0;
      enemyScore = 0;
      scoreAcc = 0;
      uavT = 0;
      ended = false;
      ending = false;
      paused = false;
      primed = false;
      drill = null;
      scoreLimit = mode === 'ranked' ? RANKED.scoreLimit : TDM_LIMIT;
      round = {
        plant: 0,
        defuse: 0,
        bombPlanted: false,
        bombT: 0,
        site: null,
        extract: null,
        extractHold: 0,
        evade: null,
        evadeHold: 0,
        wanted: 35,
        wave: 0,
        waveMax: 0,
        waveSpawnIn: 0,
      };
      player.hp = 100;
      player.armor = 100;
      player.down = false;
      player.elims = 0;
      player.deaths = 0;
      player.shots = 0;
      player.hits = 0;
      player.friendlyLocks = 0;
      player.streak = 0;
      player.streakMax = 0;
      player.airArmed = false;
      player.multi = 0;
      player.crouched = false;
      player.sliding = 0;
      player.vel.set(0, 0, 0);
      player.yaw = 0;
      player.bodyYaw = 0;
      player.walkPhase = 0;
      player.pitch = 0;
      player.kick = 0;
      player.frags = LETHALS[lethal]?.count || START_BOMBS;
      player.tacs = LETHALS[tactical]?.count || 1;
      player.death = null;
      matchChar.setVisible(false);
      resetPlayerWeapons(config.primary, config.secondary, config.melee);
      const waveModes = mode === 'coop' || mode === 'survival';
      respawnOn = mode === 'tdm' || mode === 'dom' || mode === 'ranked' || mode === 'empire'
        || mode === 'extract' || mode === 'coop' || mode === 'streets'
        || mode === 'convoy' || mode === 'infil' || mode === 'hostage' || !!mission?.respawn;
      botRespawnOn = mode === 'tdm' || mode === 'dom' || mode === 'ranked' || mode === 'empire'
        || mode === 'extract' || mode === 'pursuit' || mode === 'streets'
        || mode === 'convoy' || mode === 'infil' || mode === 'hostage' || !!mission?.respawn;
      missions.reset(pendingOpId ? 2.5 : 6);
      if (pendingOpId) {
        const op = getOperation(pendingOpId);
        const job = operationAsJob(op);
        if (job) missions.queueJob(job, { immediate: true });
        pendingOpId = null;
      }
      events.push({ type: 'sfx', name: 'ringStop' });
      events.push({ type: 'mission-clear-ui' });
      carsJacked = 0;
      driving = null;

      if (mode === 'streets') {
        const posts = [
          ...CITY_LAYOUT.military.map((p) => ({ ...p, look: 'hostile' })),
          ...CITY_LAYOUT.gang.map((p) => ({ ...p, look: 'gang' })),
          ...(CITY_LAYOUT.posts || []),
        ];
        posts.forEach((p, i) => dropBot('enemy', i, p.look || 'hostile', null, p.x, p.z));
        spawnTraffic();
      } else if (mode === 'range') {
        /* empty range */
      } else if (mode === 'snd') {
        round.site = sitePoint();
        for (let i = 0; i < 2; i++) spawnBot('ally', i);
        for (let i = 0; i < 5; i++) {
          const bot = spawnBot('enemy', i);
          bot.home = { x: bot.x, z: bot.z };
        }
      } else if (mode === 'extract') {
        const spotE = world.spawns.enemy[0] || { x: 0, z: -24 };
        round.extract = { x: spotE.x, z: spotE.z };
        for (let i = 0; i < 3; i++) spawnBot('ally', i);
        for (let i = 0; i < 6; i++) {
          const bot = spawnBot('enemy', i);
          bot.home = { x: bot.x, z: bot.z };
        }
      } else if (mode === 'convoy') {
        round.convoy = { x: -18, z: 0, vx: 3.2, vz: 0.4 };
        round.convoyT = 0;
        round.convoyNeed = 40;
        round.side = 'escort';
        for (let i = 0; i < 3; i++) spawnBot('ally', i);
        for (let i = 0; i < 5; i++) {
          const bot = spawnBot('enemy', i);
          bot.home = { x: bot.x, z: bot.z };
        }
      } else if (mode === 'infil') {
        const spot = world.spawns.enemy[1] || world.spawns.enemy[0] || { x: 8, z: -18 };
        round.infil = { x: spot.x, z: spot.z };
        round.infilHold = 0;
        for (let i = 0; i < 2; i++) spawnBot('ally', i);
        for (let i = 0; i < 6; i++) {
          const bot = spawnBot('enemy', i);
          bot.home = { x: bot.x, z: bot.z };
        }
      } else if (mode === 'hostage') {
        const hSpot = world.spawns.enemy[0] || { x: -10, z: -16 };
        const eSpot = world.spawns.ally[0] || { x: 0, z: 20 };
        round.hostage = { x: hSpot.x, z: hSpot.z };
        round.extract = { x: eSpot.x, z: eSpot.z };
        round.hostageSecured = false;
        round.extractHold = 0;
        for (let i = 0; i < 3; i++) spawnBot('ally', i);
        for (let i = 0; i < 5; i++) {
          const bot = spawnBot('enemy', i);
          bot.home = { x: bot.x, z: bot.z };
        }
      } else if (mode === 'pursuit') {
        const evadeSpot = world.spawns.ally[0] || { x: 0, z: 22 };
        round.evade = { x: evadeSpot.x, z: evadeSpot.z };
        round.wanted = 40;
        for (let i = 0; i < 6; i++) {
          const bot = spawnBot('enemy', i, 'hostile', `UNIT-${i + 1}`);
          bot.home = null;
          bot.alert = { x: 0, z: 0, t: 8 };
        }
      } else if (mode === 'coop') {
        round.waveMax = 5;
        round.waveSpawnIn = 2.5;
        for (let i = 0; i < 3; i++) spawnBot('ally', i);
      } else if (mode === 'survival') {
        round.waveMax = 8;
        round.waveSpawnIn = 2.2;
        spawnBot('ally', 0);
      } else if (mode === 'campaign') {
        for (let i = 0; i < (mission?.ally || 0); i++) spawnBot('ally', i);
        for (let i = 0; i < (mission?.enemy || 0); i++) {
          const bot = spawnBot('enemy', i);
          bot.home = { x: bot.x, z: bot.z };
        }
      } else {
        /* tdm, dom, ranked, empire */
        const allyCount = 4;
        const enemyCount = mode === 'ranked' ? 5 : 5;
        for (let i = 0; i < allyCount; i++) spawnBot('ally', i);
        for (let i = 0; i < enemyCount; i++) {
          const bot = spawnBot('enemy', i);
          bot.home = { x: bot.x, z: bot.z };
        }
      }

      const spot = takeSpawn(mode === 'pursuit' ? 'enemy' : 'ally');
      player.pos.set(spot.x, 0, spot.z);
      objectives = (mission?.objectives || []).map((o) => ({ ...o, done: false }));
      if (mode === 'streets') timeLeft = STREETS_MINUTES * 60;
      else if (mode === 'range') timeLeft = 0;
      else if (mode === 'tdm') timeLeft = Math.max(MIN_MATCH_SEC, 360);
      else if (mode === 'ranked') timeLeft = Math.max(MIN_MATCH_SEC, RANKED.timeLimit);
      else if (mode === 'dom' || mode === 'empire') timeLeft = Math.max(MIN_MATCH_SEC, 300);
      else if (mode === 'snd') timeLeft = Math.max(MIN_MATCH_SEC, 300);
      else if (mode === 'extract' || mode === 'convoy' || mode === 'infil' || mode === 'hostage') {
        timeLeft = Math.max(MIN_MATCH_SEC, 300);
      } else if (mode === 'pursuit') timeLeft = Math.max(MIN_MATCH_SEC, 300);
      else if (mode === 'coop') timeLeft = Math.max(MIN_MATCH_SEC, 360);
      else if (mode === 'survival') timeLeft = Math.max(MIN_MATCH_SEC, 480);
      else if (mode === 'campaign') timeLeft = Math.max(MIN_MATCH_SEC, mission.time || 300);
      else timeLeft = MIN_MATCH_SEC;
      phase = 'countdown';
      countdown = 3.4;
      world.flags.forEach((f) => {
        f.owner = null;
        f.progress = 0;
        const show = usesYardFlags(mode) && mode !== 'snd';
        f.cloth.visible = show;
        f.ring.visible = show;
        f.tag.visible = show;
        paintFlag(f);
      });
      world.targets.forEach(raiseTarget);
      beacon.visible = false;
      announce('STAND BY');
      const tips = {
        streets: 'Old Quarter open world. Phone ops, F jacks a car. Suspect Arrest: clues then F to detain — do not kill the target.',
        snd: 'Attacker: plant at the beacon site. Five minutes. Local AI defense.',
        extract: 'Push to the extract beacon and hold. Local AI pressure.',
        convoy: 'Stay near the moving convoy to score escort progress. Scaffold rules. Local AI.',
        infil: 'Breach the facility marker and hold the objective room. Scaffold rules.',
        hostage: 'Secure hostages, then extract. Keep the rescue clean. Scaffold rules.',
        coop: 'Clear waves with your AI fireteam. Local co-op — not online.',
        survival: 'One life. Survive to wave 8. Local AI.',
        empire: 'Rotating hardpoint / territory. Score wins. Local AI crews.',
        pursuit: 'Build heat, then hold the evade point. Police AI chase. Local sim.',
        ranked: 'Local ranked. Competitive rules. Your save MMR updates after.',
      };
      toast(tips[mode] || (mode === 'range'
        ? 'Call your distance. F starts the pop-up drill.'
        : 'Two guns. Kill a hostile, walk to their drop, F to pick it up. 1 / 2 / Q to switch.'));
      if (waveModes) announce(MODE_TITLES[mode] || 'ENGAGE');
    },
    getHud() {
      const w = gun();
      const speed = Math.hypot(player.vel.x, player.vel.z);
      let gap = 8 + speed * 1.5 + player.kick * 90;
      gap *= 1 - player.ads * 0.75;
      if (player.crouched) gap *= 0.8;
      let hot = false;
      let targetTag = '';
      if (mode !== 'menu' && !player.down && phase === 'live') {
        const dir = camDir(new THREE.Vector3());
        const eye = player.pos.y + player.height - 0.12;
        raycaster.set(new THREE.Vector3(player.pos.x, eye, player.pos.z), dir);
        raycaster.far = 80;
        const hits = raycaster.intersectObjects([world.shoot, actors], true);
        for (const hit of hits) {
          const data = payloadOf(hit.object);
          if (data?.actorId === 'player') continue;
          if (data?.actorId != null) {
            const bot = bots.find((b) => b.id === data.actorId && b.alive);
            if (bot) {
              hot = bot.team === 'enemy';
              const meters = Math.max(1, Math.round(hit.distance));
              targetTag = bot.team === 'ally' ? `${bot.name}  ·  FRIENDLY` : `${bot.name}  ·  ${meters}M`;
            }
          }
          break;
        }
      }
      const enemiesLeft = bots.filter((b) => b.team === 'enemy' && b.alive).length;
      let scoreLeft = String(allyScore);
      let scoreRight = String(enemyScore);
      let leftCap = 'FRIENDLY';
      let rightCap = 'OPPOSITION';
      if (mode === 'campaign') {
        scoreLeft = String(player.elims);
        scoreRight = String(enemiesLeft);
        leftCap = 'YOUR ELIMS';
        rightCap = 'HOSTILE';
      } else if (mode === 'range') {
        scoreLeft = String(player.hits);
        scoreRight = String(player.shots);
        leftCap = 'HITS';
        rightCap = 'ROUNDS';
      } else if (mode === 'streets') {
        scoreLeft = String(missions.getJobsDone());
        scoreRight = String(carsJacked);
        leftCap = 'JOBS';
        rightCap = 'CARS';
      } else if (mode === 'snd') {
        scoreLeft = round?.bombPlanted ? String(Math.max(0, Math.ceil(round.bombT))) : String(Math.round((round?.plant || 0) / SND_PLANT * 100));
        scoreRight = String(enemiesLeft);
        leftCap = round?.bombPlanted ? 'FUSE' : 'PLANT%';
        rightCap = 'HOSTILE';
      } else if (mode === 'extract') {
        scoreLeft = String(Math.round((round?.extractHold || 0) / EXTRACT_HOLD * 100));
        scoreRight = String(enemiesLeft);
        leftCap = 'EXTRACT%';
        rightCap = 'HOSTILE';
      } else if (mode === 'pursuit') {
        scoreLeft = String(Math.round(round?.wanted || 0));
        scoreRight = String(Math.round((round?.evadeHold || 0) / EVADE_HOLD * 100));
        leftCap = 'WANTED';
        rightCap = 'EVADE%';
      } else if (mode === 'coop' || mode === 'survival') {
        scoreLeft = String(round?.wave || 0);
        scoreRight = String(enemiesLeft);
        leftCap = 'WAVE';
        rightCap = 'HOSTILE';
      } else if (mode === 'empire') {
        leftCap = 'EMPIRE';
        rightCap = 'RIVAL';
      } else if (mode === 'ranked') {
        leftCap = 'YOU';
        rightCap = 'AI';
      }
      const missionSnap = mode === 'streets' ? missions.snapshot() : null;
      const activeJob = missionSnap?.job || null;
      const beaconPos = (() => {
        if (mode === 'streets' && activeJob && !activeJob.done) return { x: activeJob.x, z: activeJob.z };
        if (mode === 'snd' && round?.site) return { x: round.site.x, z: round.site.z };
        if (mode === 'extract' && round?.extract) return { x: round.extract.x, z: round.extract.z };
        if (mode === 'pursuit' && round?.evade) return { x: round.evade.x, z: round.evade.z };
        const reach = objectives.find((o) => o.type === 'reach' && !o.done);
        return reach ? { x: reach.x, z: reach.z } : null;
      })();
      const beaconDist = beaconPos
        ? Math.hypot(beaconPos.x - player.pos.x, beaconPos.z - player.pos.z)
        : null;
      const caliberOf = (def) => {
        if (!def || def.melee) return 'MELEE';
        const c = def.className || '';
        if (/smg/i.test(c)) return '9 mm';
        if (/pistol/i.test(c)) return '9 mm';
        if (/marksman|sniper/i.test(c)) return '7.62 mm';
        if (/shotgun/i.test(c)) return '12 GA';
        if (/lmg|machine/i.test(c)) return '5.56 mm';
        return '5.56 mm';
      };
      return {
        mode,
        mapName: world?.mapName || '',
        mapCity: mode === 'streets' ? 'Los Santos City' : 'Warzone Underworld',
        phase,
        ended,
        paused,
        hp: Math.max(0, player.hp),
        armor: Math.max(0, player.armor ?? 100),
        sprintStamina: player.sprintStamina,
        down: player.down,
        respawnIn: Math.max(0, player.respawnIn),
        death: player.death,
        weaponName: w
          ? `${w.def.name} · ${player.slot + 1}/${Math.max(1, player.weapons.length)}`
          : '',
        fireMode: w ? (w.def.melee ? 'MELEE' : w.def.auto ? 'AUTO' : 'SEMI') : '',
        caliber: caliberOf(w?.def),
        weaponSlot: player.slot,
        weapons: player.weapons.map((item) => item.def.name),
        mag: w ? (w.def.melee ? '—' : w.mag) : 0,
        reserve: w ? (w.def.melee ? '' : w.reserve) : 0,
        reload: w && w.reloading ? 1 - w.reloadT / (w.def.reload * (perk.reload || 1)) : 0,
        ads: player.ads,
        scoreLeft,
        scoreRight,
        leftCap,
        rightCap,
        timeLeft,
        objective: objectiveLine(),
        missionTitle: activeJob?.name || (mode === 'campaign' && mission?.name) || null,
        missionActive: !!(activeJob && !activeJob.done) || (mode === 'campaign' && objectives.length > 0),
        beaconDist,
        streak: player.streak,
        airArmed: player.airArmed,
        uav: uavT > 0,
        frags: player.frags,
        stims: 2,
        gap,
        hot,
        targetTag,
        hurt: player.hurt,
        hurtAng: player.hurtAng,
        toast: toastT > 0 ? toastText : '',
        announce: announceT > 0 ? announceText : '',
        prompt: promptText(),
        countdown: phase === 'countdown' ? (countdown > 2.4 ? '3' : countdown > 1.4 ? '2' : countdown > 0.45 ? '1' : 'ENGAGE') : '',
        flags: (world?.flags || []).map((f) => ({ id: f.id, owner: f.owner, progress: f.progress })),
        showFlags: mode === 'dom' || mode === 'empire',
        tab: !!keys.Tab && !paused && !ended,
        extent: world?.worldSize || 46,
        yaw: player.yaw,
        px: player.pos.x,
        pz: player.pos.z,
        allies: [{ x: player.pos.x, z: player.pos.z }, ...bots.filter((b) => b.alive && b.team === 'ally').map((b) => ({ x: b.x, z: b.z }))],
        enemies: bots.filter((b) => b.alive && b.team === 'enemy').map((b) => ({
          x: b.x,
          z: b.z,
          visible: uavT > 0 || b.ping > 0 || !!(activeJob && activeJob.tracked && activeJob.tracked.includes(b.id)),
        })),
        cars: cars.map((c) => ({ x: c.x, z: c.z })),
        phone: missionSnap?.phase === MissionPhase.RINGING && missionSnap.call
          ? {
              caller: missionSnap.call.caller,
              line: missionSnap.call.line,
              dialogue: missionSnap.call.dialogue,
              portrait: missionSnap.call.portrait,
              ringT: missionSnap.ringT,
            }
          : null,
        missionPhase: missionSnap?.phase || null,
        briefing: missionSnap?.phase === MissionPhase.BRIEFING ? missionSnap.call : null,
        missionResults: missionSnap?.phase === MissionPhase.DEBRIEF ? missionSnap.results : null,
        driving: !!driving,
        thirdPerson: isThirdPerson() && !driving,
        vehicleName: garageVehicle.name || '',
        beacon: beaconPos,
        rows: scoreRows(),
        elims: player.elims,
        deaths: player.deaths,
        wanted: round?.wanted || 0,
      };
    },
    update(dt) {
      simT += dt;
      muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 28);
      if (toastT > 0) toastT -= dt;
      if (announceT > 0) announceT -= dt;
      uavT = Math.max(0, uavT - dt);
      for (const p of puffs) {
        if (p.userData.life > 0) {
          p.userData.life -= dt;
          const k = Math.max(0, p.userData.life / 0.16);
          p.material.opacity = k;
          p.scale.setScalar((p.userData.scale || 0.2) * (1.4 - k));
          if (p.userData.life <= 0) p.visible = false;
        }
      }
      for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= dt;
        if (tracers[i].life <= 0) {
          fx.remove(tracers[i].line);
          tracers[i].line.geometry.dispose();
          tracers[i].line.material.dispose();
          tracers.splice(i, 1);
        }
      }
      if (mode === 'menu') {
        fly(dt);
        renderer.render(scene, camera);
        return;
      }
      if (!paused && !ended) {
        if (phase === 'countdown') {
          countdown -= dt;
          if (countdown <= 0) {
            phase = 'live';
            if (!primed) {
              primed = true;
              announce('ENGAGE');
            }
          }
        } else if (phase === 'live' && !ending) {
          if (timeLeft > 0) timeLeft -= dt;
        }
        updatePlayer(dt);
        if (phase === 'live' || phase === 'countdown') {
          for (const bot of bots) updateBot(bot, dt);
        }
        updateGrenades(dt);
        updateFlags(dt);
        updateSpecialModes(dt);
        updateTargets(dt);
        updateCars(dt);
        updateGroundGuns(dt);
        updateStreets(dt);
        updateObjectives();
        checkWin();
        if (ending) {
          endIn -= dt;
          if (endIn <= 0) finalizeEnd();
        }
      } else if (player.down && !ended) {
        updatePlayer(dt);
      }
      if (ended) camera.position.y += dt * 0.35;
      renderer.render(scene, camera);
    },
    debug: {
      snapshot() {
        return {
          mode,
          phase,
          ended,
          bots: bots.length,
          alive: bots.filter((b) => b.alive).map((b) => ({ name: b.name, team: b.team, hp: Math.round(b.hp), x: b.x, z: b.z })),
          waypoints: world.waypoints.length,
          links: world.waypoints.reduce((n, w) => n + w.links.length, 0),
          colliders: world.colliders.length,
          spawns: world.spawns,
          player: { x: player.pos.x, y: player.pos.y, z: player.pos.z, hp: player.hp, elims: player.elims },
          scores: [allyScore, enemyScore],
          cars: cars.map((c) => ({ x: Math.round(c.x), z: Math.round(c.z), cruise: Math.round(c.cruise * 10) / 10, freed: c.freed })),
          mission: missions.snapshot(),
          driving: !!driving,
          jobsDone: missions.getJobsDone(),
          timeLeft,
        };
      },
      skip() { countdown = 0; phase = 'live'; },
      teleport(x, z) { const s = shoveClear(x, z); player.pos.set(s.x, 0, s.z); if (driving) { driving.x = player.pos.x; driving.z = player.pos.z; } },
      look(yaw) { player.yaw = yaw; player.pitch = 0; if (driving) driving.yaw = yaw; },
      hurt(n) { hurtPlayer(n, player.pos.x, player.pos.z + 1, 'RANGE', 'COACH'); },
      fire() { phase = 'live'; firePlayer(); },
      ring() { missions.forceRing(); },
    },
  };
}

function buildViewmodel(kind) {
  const vm = buildDetailedViewmodel(kind);
  attachHands(vm.group);
  vm.group.traverse((o) => {
    o.layers.set(1);
    o.frustumCulled = false;
  });
  return vm;
}
