/**
 * Shared weapon mesh factory (GLB carbine or procedural).
 * Used by lobby showcase and in-match dual-weapon carry.
 */
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { createWorldGun } from './realism.js';
import { getAsset, getDefaultWeaponModel, WEAPON_MODELS } from './assets/catalogue.js';
import { clearGltfCache, loadGltf } from './assets/loader.js';
import { visualKindFor } from './weapons/definitions.js';

const TARGET_LENGTH = 0.72;
const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

function fitGltfWeapon(scene, asset) {
  const wrap = new THREE.Group();
  wrap.name = 'weaponGltf';
  wrap.add(scene);

  scene.updateMatrixWorld(true);
  _box.setFromObject(scene);
  _box.getSize(_size);

  const length = Math.max(_size.z, _size.x, 0.001);
  const baseScale = (asset?.scale ?? 1) * (TARGET_LENGTH / length);
  scene.scale.setScalar(baseScale);

  // Quaternius guns are authored +X-forward; hold poses / muzzle assume −Z.
  let yaw = 0;
  if (_size.x >= _size.z * 0.9) yaw = Math.PI / 2;
  if (asset?.fit?.yaw != null) yaw += asset.fit.yaw;
  scene.rotation.y = yaw;
  if (asset?.fit?.pitch != null) scene.rotation.x = asset.fit.pitch;
  if (asset?.fit?.roll != null) scene.rotation.z = asset.fit.roll;

  scene.updateMatrixWorld(true);
  _box.setFromObject(scene);
  _box.getCenter(_center);
  scene.position.x -= _center.x;
  scene.position.y -= _center.y;
  scene.position.z -= _center.z;
  if (asset?.fit?.y) scene.position.y += asset.fit.y;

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
    temporary: true,
    assetId: asset?.id || null,
  };
  return wrap;
}

/**
 * Build a disposable-safe weapon visual group for a catalogue weapon id.
 * @param {string} weaponId
 * @param {{ preferGltf?: boolean }} [opts]
 * @returns {Promise<{ group: THREE.Group, kind: string, loadState: string, weaponId: string }>}
 */
export async function createWeaponVisual(weaponId, opts = {}) {
  const preferGltf = opts.preferGltf !== false;
  const id = weaponId || 'carbine';
  const root = new THREE.Group();
  root.name = `weaponVisual:${id}`;
  root.userData.weaponId = id;

  const vKind = visualKindFor(id);
  const procedural = createWorldGun(vKind === 'rifle' ? 'rifle' : vKind);
  procedural.name = 'worldGun';
  procedural.userData.isWorldGun = true;
  procedural.userData.temporary = true;
  root.add(procedural);

  let kind = 'procedural';
  let loadState = 'ready';

  const model = WEAPON_MODELS[id] || (id === 'carbine' ? getDefaultWeaponModel() : null);
  const asset = model ? getAsset(model.assetId) : null;

  if (preferGltf && asset && asset.status !== 'missing' && /\.(glb|gltf)$/i.test(asset.path || '')) {
    loadState = 'loading';
    try {
      const gltf = await loadGltf(asset.id);
      const cloned = cloneSkeleton(gltf.scene);
      const wrapped = fitGltfWeapon(cloned, asset);
      root.remove(procedural);
      root.add(wrapped);
      kind = 'gltf';
      loadState = 'ready';
      root.userData.kind = kind;
      root.userData.temporary = true;
    } catch (err) {
      console.warn('[weaponVisual] GLTF load failed, keeping procedural:', err);
      clearGltfCache(asset.id);
      loadState = 'fallback';
      root.userData.temporary = true;
    }
  } else if (model) {
    loadState = 'fallback';
    root.userData.temporary = true;
  } else {
    // No GLB mapping — procedural is intentional temporary stand-in.
    root.userData.temporary = true;
  }

  root.userData.kind = kind;
  root.userData.loadState = loadState;
  return { group: root, kind, loadState, weaponId: id };
}
