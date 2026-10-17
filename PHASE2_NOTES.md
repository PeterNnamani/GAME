# PHASE 2 NOTES — Lobby character + asset pipeline

**Date:** 2026-10-17  
**Scope:** Implementation Order step 2 only — lobby operator GLTF + asset foundations.  
**Not done:** engine combat rewrite, in-match `humans.js` replacement, weapons/vehicles/maps.

---

## What shipped

1. **Asset directories** under `public/models/` — `characters/`, `weapons/`, `vehicles/`, `environments/` (empty folders keep `.gitkeep`).
2. **Catalogue** — `src/assets/catalogue.js` with metadata (`id`, path, source, licence, scale, dependencies, intended use, status).
3. **Async loader** — `src/assets/loader.js` via Three.js `GLTFLoader`, promise cache, clip-name heuristics (no assumed clip compatibility).
4. **Lobby showcase** — prefers rigged GLB; `AnimationMixer` plays available clip(s); loading overlay on `#operator-stage`; on failure falls back to existing procedural operator (clearly temporary).
5. **Character switch API** — `setCharacter(id)`, `listCharacters()`, `getCharacterId()`, `getLoadState()` for later skins.
6. **Manifest** — `assets/ASSET_MANIFEST.json` updated with verified CesiumMan path + remaining missing assets.

---

## Real GLB added

| Field | Value |
|-------|--------|
| Path | `public/models/characters/CesiumMan.glb` (~438 KB) |
| Source | [Khronos glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets) — Models/CesiumMan |
| Licence | **CC-BY-4.0** (© 2017 Cesium). Cesium trademark/logo excluded. |
| Docs in repo | `CesiumMan.LICENSE.md`, `CesiumMan.README.md` |
| Role | Temporary lobby stand-in (industrial sample man, not warzone styled) |
| Animations | One walk-style clip (no dedicated idle) — played as lobby motion |

Attribution required for distribution: credit Cesium / Khronos Sample Assets per CC-BY-4.0.

---

## Still missing / temporary

- Warzone-styled licensed operator (idle + walk/run, Mixamo-compatible preferred)
- In-match character GLB (Phase 3 — `humans.js` stays procedural)
- Weapon / vehicle / environment GLBs (directories only)
- Outfit color binding on GLTF materials
- Dedicated idle clip (CesiumMan only has walk)

---

## Phase 3 readiness

Pipeline is ready to reuse: catalogue entry → `loadGltf` → `SkeletonUtils.clone` → mixer.  
Next work: third-person controller wiring in `engine.js` / `humans.js` using the same loader, without ripping lobby UI. Prefer a better humanoid GLB before deep animation work.

---

## Verification

- `npm run build` — **SUCCESS** (27 modules; chunk size warning only).
- `npm run dev` — already running at `http://127.0.0.1:5173/`.
- Lobby path: `main.js` → `createLobbyShowcase(#lobby-human)` → `setLook` → catalogue `lobby-operator` GLB or procedural fallback.
- Smoke: lobby loaded `models/characters/CesiumMan.glb` (~438 KB transfer); loading UI reached 100% then hid.
