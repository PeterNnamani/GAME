/**
 * Drivable vehicle visual (GLB preferred, procedural fallback).
 * Drive physics stay in engine.js — mesh / wheel spin only.
 */
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createTrafficCar } from './city.js';
import {
  ASSET_CATALOGUE,
  getAsset,
  getDefaultVehicleModel,
  resolveVehicleModelId,
  VEHICLE_MODELS,
} from './assets/catalogue.js';
import { clearGltfCache, loadGltf } from './assets/loader.js';

const TARGET_LENGTH = 4.6;
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

function findWheelNodes(root) {
  const hits = [];
  root.traverse((o) => {
    const n = (o.name || '').toLowerCase();
    if (!n) return;
    if (n.includes('wheel') || n.includes('tire') || n.includes('tyre')) hits.push(o);
  });
  return hits.filter((w) => !hits.some((p) => p !== w && isAncestor(p, w)));
}

function isAncestor(ancestor, node) {
  let p = node.parent;
  while (p) {
    if (p === ancestor) return true;
    p = p.parent;
  }
  return false;
}

function fitGltfVehicle(scene, asset) {
  const wrap = new THREE.Group();
  wrap.name = 'vehicleGltf';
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

  wrap.userData = {
    kind: 'gltf',
    temporary: asset?.status === 'temporary',
    assetId: asset?.id || null,
  };
  return wrap;
}

/**
 * @param {{ color?: number, preferGltf?: boolean, modelId?: string, catalogId?: string, category?: string }} [opts]
 */
export function createMatchVehicle(opts = {}) {
  const color = opts.color ?? 0x111418;
  const preferGltf = opts.preferGltf !== false;

  const root = new THREE.Group();
  root.name = 'matchVehicle';

  const procedural = createTrafficCar(color);
  const procGroup = procedural.group;
  root.add(procGroup);

  /** @type {'gltf'|'procedural'} */
  let kind = 'procedural';
  let loadState = preferGltf ? 'loading' : 'fallback';
  let vehicleId = resolveVehicleModelId(opts) || getDefaultVehicleModel()?.id || null;
  /** Mutated in place so engine car.wheels stays live after async GLB swap. */
  const wheels = [...procedural.wheels];
  let driver = procedural.driver;
  let visual = procGroup;
  let loadToken = 0;

  function detachVisual() {
    if (visual && visual.parent === root) root.remove(visual);
    visual = null;
    wheels.length = 0;
  }

  function remountProcedural() {
    detachVisual();
    kind = 'procedural';
    const again = createTrafficCar(color);
    visual = again.group;
    driver = again.driver;
    for (const w of again.wheels) wheels.push(w);
    root.add(visual);
    loadState = 'fallback';
  }

  async function loadVehicleModel(id) {
    const token = ++loadToken;
    const resolved = resolveVehicleModelId(id) || getDefaultVehicleModel()?.id;
    const model = VEHICLE_MODELS[resolved] || getDefaultVehicleModel();
    vehicleId = model?.id || resolved || null;
    const asset = model ? getAsset(model.assetId) : null;

    if (!preferGltf || !resolved || !asset || asset.status === 'missing' || !/\.(glb|gltf)$/i.test(asset.path || '')) {
      remountProcedural();
      return;
    }

    loadState = 'loading';
    try {
      const gltf = await loadGltf(asset.id);
      if (token !== loadToken) return;

      const cloned = cloneSkeleton(gltf.scene);
      const wrapped = fitGltfVehicle(cloned, asset);
      const gltfWheels = findWheelNodes(cloned);

      if (driver?.group) {
        if (driver.group.parent) driver.group.parent.remove(driver.group);
        driver.group.scale.setScalar(0.55);
        driver.group.position.set(0.35, 0.15, 0.2);
        wrapped.add(driver.group);
      }

      detachVisual();
      kind = 'gltf';
      visual = wrapped;
      for (const w of gltfWheels) wheels.push(w);
      root.add(visual);
      loadState = 'ready';
    } catch (err) {
      console.warn('[matchVehicle] GLTF load failed, keeping procedural:', err);
      clearGltfCache(asset.id);
      if (token !== loadToken) return;
      remountProcedural();
    }
  }

  const ready = preferGltf
    ? loadVehicleModel(vehicleId)
    : Promise.resolve();

  return {
    group: root,
    wheels,
    get driver() { return driver; },
    get kind() { return kind; },
    getLoadState: () => loadState,
    getVehicleId: () => vehicleId,
    listVehicles() {
      return Object.values(VEHICLE_MODELS).map((v) => ({
        id: v.id,
        label: v.label,
        assetId: v.assetId,
        status: ASSET_CATALOGUE[v.assetId]?.status || 'missing',
        default: !!v.default,
      }));
    },
    /** Swap mesh to another catalogue / garage vehicle. */
    setModel(idOrCatalog) {
      return loadVehicleModel(idOrCatalog);
    },
    ready,
    dispose() {
      loadToken += 1;
      detachVisual();
    },
  };
}
