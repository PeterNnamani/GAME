# PHASE 4 NOTES — Humanoid everywhere + maps UI + one vehicle GLB

**Date:** 2026-10-17  
**Scope:** User Parts 1–3 after Phase 3 streets-only avatar.  
**Not done:** Warzone-styled operator/vehicle, multiplayer, new world maps, weapon GLBs.

---

## Part 1 — Humanoid in all gameplay / missions

### Root cause
Phase 3 gated the avatar with `isThirdPerson() → mode === 'streets'` and hid the mesh in FPS combat modes. Lobby + streets showed CesiumMan; TDM / Dom / SnD / campaign-style matches stayed first-person with **no body**.

### Fix
- `isThirdPerson()` now returns `mode !== 'menu'` — every active match uses the shoulder cam + `matchCharacter` GLB (procedural fallback unchanged).
- `syncBody` shows the avatar whenever TPP is on and not driving (including downed body).
- FPS viewmodels stay attached for code paths that need them but are **hidden while third-person** (same as streets). Aiming still uses pitch/yaw + ADS pull-in on the chase/shoulder camera.
- NPCs remain procedural (`humans.js`).
- Dispose: `matchCharacter.dispose` / vehicle `meshApi.dispose` on traffic clear; GLTF GPU resources stay in loader cache (safe).

### How to verify
1. Play → any multiplayer mode (e.g. TDM) → operator body visible (GLB after load).
2. Open World / Streets → same.
3. Console: `engine.getCharacterLoadState()` → `'ready'` or `'fallback'`.
4. Enter vehicle → body hides; exit → body returns.

---

## Part 2 — Maps UI + preview images

### Changes
- Larger map selection grid (3 columns desktop, bigger cards, more vertical space vs hero/popular).
- Distinct **placeholder** SVG previews under `public/maps/<map-id>.svg` (labeled “PLACEHOLDER PREVIEW / UI ART · NOT FINAL MAP RENDER”).
- `PLAY_MAPS[].preview` wired in `src/catalog/maps.js`; cards, detail panel, and party mini map use `<img class="map-preview">`.
- **Selectable only if `status === 'playable'`**; scaffold/planned show “COMING SOON” / “PLANNED” and toast on click.

### Image paths
| Map id | Preview |
|--------|---------|
| meridian-skyline | `public/maps/meridian-skyline.svg` |
| blackwater-docks | `public/maps/blackwater-docks.svg` |
| ironworks | `public/maps/ironworks.svg` |
| old-quarter | `public/maps/old-quarter.svg` |
| redline-garage | `public/maps/redline-garage.svg` |
| sentinel-ground | `public/maps/sentinel-ground.svg` |
| crown-estate | `public/maps/crown-estate.svg` |
| broken-bridge | `public/maps/broken-bridge.svg` |
| desert-relay | `public/maps/desert-relay.svg` |
| metroline | `public/maps/metroline.svg` |
| riverside-market | `public/maps/riverside-market.svg` |
| nightfall | `public/maps/nightfall.svg` |

Playable today: meridian-skyline, blackwater-docks, ironworks, old-quarter (world builders already exist via yard/city mapping).

---

## Part 3 — Phase 4 vehicle (one GLB)

| Field | Value |
|-------|--------|
| Path | `public/models/vehicles/CesiumMilkTruck.glb` (~370 KB) |
| Licence | **CC-BY-4.0** (© 2017 Cesium) — see `CesiumMilkTruck.LICENSE.md` |
| Framework | `src/matchVehicle.js` — load GLB, fit length ~4.6 m, find wheel nodes, procedural fallback |
| Simulation | **Unchanged** — `driveCar` / enter-exit / chase cam / AABB collision in `engine.js` |
| Spawn | First traffic car in streets uses GLB; remaining cars stay procedural |
| Status API | `engine.getVehicleLoadState()` → `'ready'` \| `'fallback'` \| `'loading'` \| `'none'` |

**Temporary:** milk truck sample is not a warzone vehicle. Garage UI still uses CSS art (no 3D garage swap yet).

### How to test vehicle
1. Play → Open World / Streets.
2. Find the milk-truck-looking car on the ring (first spawned).
3. Approach → `F` kick driver → drive with WASD, Space/Shift handbrake, mouse look chase cam.
4. Optional: `engine.getVehicleLoadState()` after spawn.

---

## Changed files

| File | Change |
|------|--------|
| `src/engine.js` | TPP all modes; match vehicle spawn; vehicle load-state API; dispose on clearCars |
| `src/matchVehicle.js` | **New** — GLB/procedural drivable visual |
| `src/assets/catalogue.js` | `vehicle-gltf` ready + `VEHICLE_MODELS` |
| `src/catalog/maps.js` | `preview` paths per map |
| `src/main.js` | Map cards/detail/mini images; lock non-playable |
| `src/style.css` | Larger maps panel / cards / detail art |
| `public/maps/*.svg` | 12 placeholder previews |
| `public/models/vehicles/CesiumMilkTruck.*` | GLB + licence + README |
| `assets/ASSET_MANIFEST.json` | Phase 4 inventory |
| `PHASE4_NOTES.md` | This document |

---

## Build / verification

| Check | Result |
|-------|--------|
| `npm run build` | **SUCCESS** (29 modules; chunk size warning only) |
| Unlicensed downloads | None — Khronos CC-BY CesiumMilkTruck only |
| Fabricated binary GLBs | None |

---

## Missing assets / remaining work

- Warzone-styled licensed operator (idle/walk/run) + material tint from character panel
- Dedicated death / aim / reload TPP anims (Phase 5 weapons)
- Warzone-styled licensed car (replace milk truck); more traffic GLBs; garage 3D preview
- Photoreal / in-engine map thumbnails (current SVGs are honest placeholders)
- Scaffold/planned maps still need world builders
- Optional FPS hybrid toggle if some players prefer pure FPS viewmodels again
