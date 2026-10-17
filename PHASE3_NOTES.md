# PHASE 3 NOTES — In-match character + third-person controller

**Date:** 2026-10-17  
**Scope:** Implementation Order steps 2→3 — rigged in-match player + strengthen streets third-person.  
**Not done:** Phase 4 vehicles GLB, Phase 5 weapon overhaul, multiplayer, new maps.

---

## What shipped

1. **`src/matchCharacter.js`** — in-match player avatar manager:
   - Loads catalogued rigged GLB via existing `loadGltf` + `SkeletonUtils.clone`
   - Fits scale/facing/ground height (~1.72 m, catalogue `fit.yaw`)
   - `AnimationMixer` with clip heuristics (idle / walk / run); CesiumMan freezes its sole walk clip for idle and speeds it up for sprint
   - On load failure → **temporary procedural** `createHuman` (clearly marked)
   - API: `setCharacter`, `listCharacters`, `getCharacterId`, `getLoadState`, `rebuildLook`, `sync`, `dispose`
   - Safe dispose: does not destroy shared procedural geometries or cached GLTF GPU resources

2. **`src/engine.js`** — streets third-person path:
   - Player mesh driven by `matchChar` (visible only when `mode === 'streets'`, not down, not driving)
   - Existing AABB `world.colliders` collision unchanged
   - Walk / sprint / crouch / slide / jump / ADS / interact (`F`) remain on existing input
   - Third-person camera: slightly tighter sprint follow + snappier lerp; wall pull kept
   - FPS combat modes unchanged (avatar hidden; viewmodels stay)
   - Engine exposes `setCharacter` / `listCharacters` / `getCharacterId` / `getCharacterLoadState`

3. **Catalogue / manifest** — `in-match-operator` entry (same CesiumMan.glb as lobby); `CHARACTER_MODELS` default points at it; `ASSET_MANIFEST.json` updated.

4. **`src/humans.js`** — still used for NPCs/bots; documented as temporary player fallback.

---

## Changed files

| File | Change |
|------|--------|
| `src/matchCharacter.js` | **New** — GLTF/procedural player avatar |
| `src/engine.js` | Wire match character + third-person sync/camera |
| `src/assets/catalogue.js` | `in-match-operator` + character model assetId |
| `src/humans.js` | Fallback/NPC role comment |
| `assets/ASSET_MANIFEST.json` | Phase 3 integration status |
| `PHASE3_NOTES.md` | This document |

---

## How to test

1. `npm run dev` → http://127.0.0.1:5173/
2. **Lobby:** operator should still show CesiumMan (or procedural fallback) — Phase 2 path intact.
3. **Streets:** Play → Open World / Streets.
   - Third-person shoulder cam; player body visible (GLB after load, else procedural).
   - WASD move, Shift sprint, Space jump, C crouch/slide, mouse look, RMB ADS (cam pulls in).
   - Collision against buildings/props via existing AABB.
   - `F` interact prompts (missions / cars) still work; enter vehicle hides avatar.
4. **FPS mode (e.g. TDM):** first-person + viewmodels; no third-person body (expected).
5. Optional console: `engine.getCharacterLoadState()` → `'ready'` or `'fallback'`.

---

## Verification

| Check | Result |
|-------|--------|
| `npm run build` | **SUCCESS** (28 modules; chunk size warning only) |
| Missing asset refs | None — CesiumMan path verified; load failure → procedural |
| New unlicensed downloads | None — reused Phase 2 CC-BY-4.0 CesiumMan |

---

## Missing assets / gaps

- **Warzone-styled licensed operator** (idle + walk + run preferred) — CesiumMan is industrial sample only
- Dedicated idle / run clips (CesiumMan: one walk-style clip)
- Outfit / appearance color binding on GLTF materials (procedural still gets `config.look`; GLTF stores look for later)
- World gun attached to GLTF hands / aim / reload / hit-react / death anims (Phase 5 territory; streets hitscan + HUD combat still run)
- NPC GLTF (optional; left procedural intentionally)

Attribution for distribution: credit Cesium / Khronos Sample Assets per CC-BY-4.0 (see `public/models/characters/CesiumMan.LICENSE.md`).

---

## Phase 4 readiness

Third-person player + collision + drive enter/exit are stable. Next: **one licensed vehicle GLB** into `public/models/vehicles/`, catalogue entry, swap `createTrafficCar` / player vehicle mesh while keeping existing drive physics.

---

## Remaining work (later phases)

- Better humanoid GLB + full locomotion set
- GLTF material tint from character panel
- Weapon hold / aim / reload / death on third-person mesh (Phase 5)
- Vehicle GLB (Phase 4)
