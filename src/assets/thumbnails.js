/**
 * Bake GLB / procedural meshes to data-URL thumbnails for lobby selectors.
 */
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createTrafficCar } from '../city.js';
import { createWorldGun } from '../realism.js';
import { visualKindFor } from '../weapons/definitions.js';
import {
  CHARACTER_MODELS,
  VEHICLE_MODELS,
  WEAPON_MODELS,
  getAsset,
  resolveVehicleModelId,
} from './catalogue.js';
import { loadGltf } from './loader.js';

const cache = new Map();
const pending = new Map();

let renderer = null;
let scene = null;
let camera = null;
let keyLight = null;

function ensureBakeScene() {
  if (renderer) return;
  const canvas = document.createElement('canvas');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;
  renderer.setClearColor(0x000000, 0);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
  // Keep EXACTLY 4 fixed lights — bakeObject clears anything past index 3.
  scene.add(new THREE.AmbientLight(0xe8f0ff, 0.95));
  scene.add(new THREE.HemisphereLight(0xfff2e0, 0x243044, 0.9));
  keyLight = new THREE.DirectionalLight(0xfff8f0, 2.6);
  keyLight.position.set(2.2, 3.4, 3.2);
  scene.add(keyLight);
  const rim = new THREE.DirectionalLight(0x9ec8ff, 1.35);
  rim.position.set(-2.5, 2.2, -1.5);
  scene.add(rim);
}

function disposeObject(root, { disposeGpu = false } = {}) {
  if (!root) return;
  // GLTF clones share geometry/materials with the loader cache — never dispose those.
  if (!disposeGpu) return;
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) m?.dispose?.();
  });
}

function frameObject(obj, { yaw = 0.55, pitch = -0.12, fill = 0.86 } = {}) {
  obj.rotation.set(pitch, yaw, 0);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  obj.position.sub(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const dist = (maxDim / fill) * 0.5 / Math.tan(vFov * 0.5);
  camera.position.set(0, size.y * 0.05, dist);
  camera.near = Math.max(0.05, dist / 40);
  camera.far = dist * 10;
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
}

async function bakeObject(root, opts = {}) {
  ensureBakeScene();
  const w = opts.width || 256;
  const h = opts.height || 160;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  // Fixed lights occupy indices 0–3; strip any leftover bake root.
  while (scene.children.length > 4) {
    const c = scene.children[scene.children.length - 1];
    scene.remove(c);
  }

  scene.add(root);
  frameObject(root, opts);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(root);
  disposeObject(root, { disposeGpu: !!root.userData?.disposeGpu });
  return url;
}

async function bakeFromAsset(assetId, opts = {}) {
  const asset = getAsset(assetId);
  if (!asset || asset.status === 'missing') return null;
  const gltf = await loadGltf(asset.id);
  const cloned = cloneSkeleton(gltf.scene);
  if (asset.fit?.pitch != null) cloned.rotation.x = asset.fit.pitch;
  if (asset.fit?.roll != null) cloned.rotation.z = asset.fit.roll;
  if (asset.fit?.yaw != null) cloned.rotation.y = asset.fit.yaw;
  if (asset.scale && asset.scale !== 1) cloned.scale.setScalar(asset.scale);
  return bakeObject(cloned, opts);
}

function cacheKey(kind, id, w, h) {
  return `${kind}:${id}:${w}x${h}`;
}

async function memo(key, factory) {
  if (cache.has(key)) return cache.get(key);
  if (pending.has(key)) return pending.get(key);
  const p = factory()
    .then((url) => {
      if (url) cache.set(key, url);
      pending.delete(key);
      return url;
    })
    .catch((err) => {
      console.warn('[thumbnails]', key, err);
      pending.delete(key);
      return null;
    });
  pending.set(key, p);
  return p;
}

/** @returns {Promise<string|null>} data URL */
export function getWeaponThumb(weaponId, opts = {}) {
  const w = opts.width || 256;
  const h = opts.height || 140;
  const key = cacheKey('weapon', weaponId || 'carbine', w, h);
  return memo(key, async () => {
    const model = WEAPON_MODELS[weaponId];
    if (model?.assetId) {
      const url = await bakeFromAsset(model.assetId, {
        width: w,
        height: h,
        yaw: 0.85,
        pitch: -0.05,
        fill: 0.9,
      });
      if (url) return url;
    }
    const kind = visualKindFor(weaponId || 'carbine');
    const gun = createWorldGun(kind === 'rifle' ? 'rifle' : kind);
    gun.userData.disposeGpu = true;
    return bakeObject(gun, { width: w, height: h, yaw: 0.9, pitch: 0, fill: 0.88 });
  });
}

function hexColor(str, fallback = 0x3a4048) {
  if (typeof str === 'number') return str;
  if (typeof str === 'string' && str.startsWith('#')) {
    return parseInt(str.slice(1), 16) || fallback;
  }
  return fallback;
}

/** @returns {Promise<string|null>} data URL */
export function getVehicleThumb(vehicleOrId, opts = {}) {
  const w = opts.width || 256;
  const h = opts.height || 140;
  const modelId = resolveVehicleModelId(vehicleOrId);
  const cacheId = modelId || String(vehicleOrId?.id || vehicleOrId || 'none');
  const key = cacheKey('vehicle', cacheId, w, h);
  return memo(key, async () => {
    if (modelId && VEHICLE_MODELS[modelId]) {
      const assetId = VEHICLE_MODELS[modelId].assetId;
      const url = await bakeFromAsset(assetId, {
        width: w,
        height: h,
        yaw: 0.7,
        pitch: -0.18,
        fill: 0.82,
      });
      if (url) return url;
    }
    // Motorcycle / heli / failed GLB — bake procedural car silhouette (not CSS blob).
    const color = hexColor(vehicleOrId?.color, 0x3a4048);
    const car = createTrafficCar(color);
    car.group.userData.disposeGpu = true;
    return bakeObject(car.group, {
      width: w,
      height: h,
      yaw: 0.65,
      pitch: -0.15,
      fill: 0.8,
    });
  });
}

/** @returns {Promise<string|null>} data URL */
export function getCharacterThumb(characterId, opts = {}) {
  const w = opts.width || 128;
  const h = opts.height || 160;
  const model = CHARACTER_MODELS[characterId];
  const key = cacheKey('char', characterId || 'default', w, h);
  return memo(key, async () => {
    if (!model?.assetId) return null;
    return bakeFromAsset(model.assetId, {
      width: w,
      height: h,
      yaw: 0.35,
      pitch: 0,
      fill: 0.92,
    });
  });
}

/**
 * Apply a thumb URL to an <img> when ready; keeps placeholder until then.
 * @param {HTMLImageElement|null} img
 * @param {Promise<string|null>} promise
 */
export function applyThumb(img, promise) {
  if (!img || !promise) return;
  img.classList.add('thumb-pending');
  promise.then((url) => {
    if (!url || !img.isConnected) return;
    img.src = url;
    img.classList.remove('thumb-pending');
    img.classList.add('thumb-ready');
  });
}

/** Warm common lobby thumbs in the background. */
export function preloadLobbyThumbs() {
  const weapons = Object.keys(WEAPON_MODELS);
  const vehicles = Object.keys(VEHICLE_MODELS).filter((id) => id !== 'cesium-milk-truck');
  const chars = Object.keys(CHARACTER_MODELS).filter((id) => id !== 'cesium-man');
  let i = 0;
  const queue = [
    ...weapons.map((id) => () => getWeaponThumb(id)),
    ...vehicles.map((id) => () => getVehicleThumb(id)),
    ...chars.map((id) => () => getCharacterThumb(id)),
  ];
  const tick = () => {
    if (i >= queue.length) return;
    const job = queue[i++];
    job().finally(() => {
      if (typeof requestIdleCallback === 'function') requestIdleCallback(tick, { timeout: 400 });
      else setTimeout(tick, 40);
    });
  };
  setTimeout(tick, 600);
}
