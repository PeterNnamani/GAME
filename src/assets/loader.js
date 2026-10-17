import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getAsset, resolvePublicUrl } from './catalogue.js';

const cache = new Map();
let sharedLoader = null;

function getLoader() {
  if (!sharedLoader) sharedLoader = new GLTFLoader();
  return sharedLoader;
}

/**
 * Load a GLB/glTF by catalogue id or absolute/public path.
 * @param {string} assetIdOrPath catalogue id or URL/path ending in .glb/.gltf
 * @param {{ onProgress?: (ratio: number) => void }} [opts]
 * @returns {Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>}
 */
export function loadGltf(assetIdOrPath, opts = {}) {
  const entry = getAsset(assetIdOrPath);
  const path = entry?.path || assetIdOrPath;
  if (entry && entry.status === 'missing') {
    return Promise.reject(new Error(`Asset "${assetIdOrPath}" is marked missing`));
  }
  const url = resolvePublicUrl(path);
  if (cache.has(url)) return cache.get(url);

  const promise = new Promise((resolve, reject) => {
    getLoader().load(
      url,
      (gltf) => resolve(gltf),
      (ev) => {
        if (!opts.onProgress || !ev.total) return;
        opts.onProgress(Math.min(1, ev.loaded / ev.total));
      },
      (err) => {
        cache.delete(url);
        reject(err instanceof Error ? err : new Error(String(err)));
      },
    );
  });
  cache.set(url, promise);
  return promise;
}

/** Drop cached promises (e.g. after a failed load retry). */
export function clearGltfCache(urlOrPath) {
  if (!urlOrPath) {
    cache.clear();
    return;
  }
  const entry = getAsset(urlOrPath);
  const url = resolvePublicUrl(entry?.path || urlOrPath);
  cache.delete(url);
}

/**
 * Pick animation clips by soft name hints. Does not assume clip compatibility.
 * @param {THREE.AnimationClip[]} clips
 * @param {{ idle?: string[], walk?: string[], run?: string[] }} [hints]
 */
export function mapClipsByHints(clips, hints = {}) {
  const list = clips || [];
  const lower = list.map((c) => ({ clip: c, name: (c.name || '').toLowerCase() }));

  function find(names = []) {
    for (const want of names) {
      const w = want.toLowerCase();
      const hit = lower.find((c) => c.name === w || c.name.includes(w));
      if (hit) return hit.clip;
    }
    return null;
  }

  const idle = find(hints.idle) || null;
  const walk = find(hints.walk) || null;
  const run = find(hints.run) || null;
  // Prefer a true idle; otherwise first clip is a temporary stand-in (often walk).
  const fallback = idle || walk || run || list[0] || null;
  return { idle: idle || fallback, walk, run, all: list, primary: fallback };
}
