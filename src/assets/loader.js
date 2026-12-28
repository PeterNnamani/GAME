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
 * Prefer exact names, then token matches. Avoids `includes('idle')` grabbing
 * aim_crouch_idle / prone_idle ahead of a true standing `idle`.
 * @param {THREE.AnimationClip[]} clips
 * @param {{ idle?: string[], walk?: string[], run?: string[] }} [hints]
 */
export function mapClipsByHints(clips, hints = {}) {
  const list = clips || [];
  const lower = list.map((c) => ({ clip: c, name: (c.name || '').toLowerCase() }));
  const LOCOMOTION_BAD = /(crouch|prone|aim|death|downed|hit|slide|jump|melee|reload|shoot|throw|heal|interact|pickup|revive)/;

  function scoreCandidate(name, want) {
    if (name === want) return 100;
    // Quaternius CharacterArmature clips: "CharacterArmature|Idle"
    if (name.endsWith(`|${want}`) || name.endsWith(`/${want}`)) return 95;
    const parts = name.split(/[_\s.|/-]+/);
    if (parts.includes(want)) return 80 - name.length * 0.05;
    if (name.startsWith(`${want}_`) || name.endsWith(`_${want}`)) return 60 - name.length * 0.05;
    if (name.includes(want)) return 20 - name.length * 0.05;
    return -1;
  }

  function find(names = [], { preferStanding = false } = {}) {
    let best = null;
    let bestScore = -1;
    for (const want of names) {
      const w = want.toLowerCase();
      for (const entry of lower) {
        let score = scoreCandidate(entry.name, w);
        if (score < 0) continue;
        if (preferStanding && LOCOMOTION_BAD.test(entry.name)) score -= 50;
        if (score > bestScore) {
          bestScore = score;
          best = entry.clip;
        }
      }
      if (best && bestScore >= 80) return best; // exact / strong token hit
    }
    return best;
  }

  const idle = find(hints.idle, { preferStanding: true }) || null;
  const walk = find(hints.walk) || null;
  const run = find(hints.run) || null;
  // Prefer a true standing idle; otherwise walk/run; never default to crouch/prone first clip.
  const standingFallback = lower.find((c) => (
    c.name === 'idle' || c.name === 'ready_idle' || c.name === 'idle_neutral'
    || c.name.endsWith('|idle') || c.name.endsWith('|idle_neutral')
  ))?.clip
    || lower.find((c) => !LOCOMOTION_BAD.test(c.name))?.clip
    || null;
  const fallback = idle || walk || run || standingFallback || list[0] || null;
  return { idle: idle || fallback, walk, run, all: list, primary: fallback };
}

/**
 * Clips embedded in the GLB, or (for static Quaternius modular meshes)
 * shared CharacterArmature clips from the animated SWAT operator.
 * @param {{ animations?: import('three').AnimationClip[] }} gltf
 * @returns {Promise<import('three').AnimationClip[]>}
 */
export async function resolveCharacterClips(gltf) {
  const own = gltf?.animations || [];
  if (own.length) return own;
  try {
    const lib = await loadGltf('char-quaternius-swat');
    return (lib.animations || []).map((c) => c.clone());
  } catch (err) {
    console.warn('[loader] shared character clips unavailable:', err);
    return [];
  }
}
