/**
 * Lobby garage 3D vehicle preview — shows the currently selected catalogue vehicle mesh.
 */
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createTrafficCar } from './city.js';
import {
  getAsset,
  getDefaultVehicleModel,
  resolveVehicleModelId,
  VEHICLE_MODELS,
} from './assets/catalogue.js';
import { clearGltfCache, loadGltf } from './assets/loader.js';

const TARGET_LENGTH = 4.2;
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

function fitGltfVehicle(scene, asset) {
  const wrap = new THREE.Group();
  wrap.add(scene);
  scene.updateMatrixWorld(true);
  _box.setFromObject(scene);
  _box.getSize(_size);
  _box.getCenter(_center);
  const length = Math.max(_size.z, _size.x, 0.001);
  const baseScale = (asset?.scale ?? 1) * (TARGET_LENGTH / length);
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
  wrap.userData = { kind: 'gltf', temporary: asset?.status === 'temporary', assetId: asset?.id || null };
  return wrap;
}

function hexColor(str, fallback = 0x111418) {
  if (typeof str === 'number') return str;
  if (typeof str === 'string' && str.startsWith('#')) {
    return parseInt(str.slice(1), 16) || fallback;
  }
  return fallback;
}

/**
 * @param {HTMLCanvasElement} canvas
 */
export function createLobbyVehicleShowcase(canvas) {
  if (!canvas) {
    return {
      setVehicle() {},
      start() {},
      stop() {},
      resize() {},
      getLoadState: () => 'idle',
    };
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  camera.position.set(5.2, 2.4, 6.4);
  camera.lookAt(0, 0.9, 0);

  scene.add(new THREE.AmbientLight(0x6a7a90, 0.4));
  const hemi = new THREE.HemisphereLight(0xffd4a8, 0x1a1520, 0.7);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe6c8, 2.2);
  key.position.set(4, 6, 3);
  key.castShadow = true;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x6ab0ff, 1.1);
  rim.position.set(-4, 3, -2);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 48),
    new THREE.MeshStandardMaterial({ color: 0x10141a, roughness: 0.4, metalness: 0.5 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  let vehicle = null;
  let loadToken = 0;
  let loadState = 'idle';
  let yaw = 0.55;
  let running = false;
  let raf = 0;
  let autoSpin = true;
  const clock = new THREE.Clock();

  function resize() {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 360;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function clearVehicle() {
    if (vehicle) {
      scene.remove(vehicle);
      vehicle = null;
    }
  }

  function mountProcedural(color) {
    clearVehicle();
    const car = createTrafficCar(hexColor(color));
    vehicle = car.group;
    vehicle.userData.kind = 'procedural';
    vehicle.userData.temporary = true;
    scene.add(vehicle);
    loadState = 'fallback';
  }

  async function loadGltfVehicle(modelKey, color) {
    const token = ++loadToken;
    const resolved = resolveVehicleModelId(modelKey) || getDefaultVehicleModel()?.id;
    const model = VEHICLE_MODELS[resolved] || getDefaultVehicleModel();
    const asset = model ? getAsset(model.assetId) : null;
    mountProcedural(color);

    if (!resolved || !asset || asset.status === 'missing' || !/\.(glb|gltf)$/i.test(asset.path || '')) {
      loadState = 'fallback';
      return;
    }

    loadState = 'loading';
    try {
      const gltf = await loadGltf(asset.id);
      if (token !== loadToken) return;
      const cloned = cloneSkeleton(gltf.scene);
      const wrapped = fitGltfVehicle(cloned, asset);
      clearVehicle();
      vehicle = wrapped;
      scene.add(vehicle);
      loadState = 'ready';
    } catch (err) {
      console.warn('[lobbyVehicleShowcase] GLTF failed:', err);
      clearGltfCache(asset.id);
      if (token !== loadToken) return;
      mountProcedural(color);
      loadState = 'fallback';
    }
  }

  /**
   * @param {{ id?: string, category?: string, color?: string|number, preferGltf?: boolean, modelId?: string }} vehicleDef
   */
  function setVehicle(vehicleDef = {}) {
    const color = vehicleDef.color ?? 0x111418;
    const preferGltf = vehicleDef.preferGltf !== false;
    const modelKey = resolveVehicleModelId(vehicleDef);
    if (preferGltf && modelKey) {
      return loadGltfVehicle(modelKey, color);
    }
    mountProcedural(color);
  }

  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    if (autoSpin) yaw += dt * 0.35;
    if (vehicle) vehicle.rotation.y = yaw;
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

  return {
    setVehicle,
    start,
    stop,
    resize,
    setAutoSpin(on) { autoSpin = !!on; },
    getLoadState: () => loadState,
  };
}
