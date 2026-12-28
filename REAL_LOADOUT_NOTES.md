# REAL LOADOUT + FREEZE + OPEN-WORLD NOTES

**Date:** 2026-10-17  
**Priority delivered:** match freeze fix first, then open-world visual polish (Old Quarter retained), then loadout/asset wiring status.

---

## 1. Match freeze — root cause + fix

### Cause
Phase 5/6 parented **muzzle-flash `THREE.Sprite`s** under the player weapon tree inside `actors`.  
`getHud()` / hitscan call `raycaster.intersectObjects([world.shoot, actors], true)` **without** `raycaster.camera` set.  
Three.js `Sprite.raycast` then threw:

`TypeError: Cannot read properties of null (reading 'matrixWorld')`

That exception escaped the `requestAnimationFrame` frame callback and **killed the sim loop** — countdown/HUD/movement appeared frozen after deploy.

### Fix
| File | Change |
|------|--------|
| `src/matchWeapon.js` | `flashSprite.raycast = () => {}` |
| `src/realism.js` | Same for viewmodel flash sprites |
| `src/engine.js` | `raycaster.camera = camera`; puff sprites non-raycastable |
| `src/main.js` | Frame loop try/catch so one throw cannot stop RAF permanently; safer HUD null checks |

### How to verify freeze fix
1. `npm run dev` → Open World → Hit the streets → Deploy.
2. Countdown 3-2-1 → **ENGAGE**; clock counts down from 30:00.
3. WASD moves; no console `Sprite.raycast` / `matrixWorld` spam.
4. Optional: fire LMB — flash still visible, loop keeps running.

---

## 2. Open-world visuals (Old Quarter retained)

**Retained:** `buildCity()` layout, roads, districts, collision AABBs, waypoints, Old Quarter court apartment, spawn markers, traffic ring, mission interact points, map name `Old Quarter · Streets Sandbox`.

**Improved (still procedural — honest):**
- Dusky lighting / fog / exposure in `engine.mount('city')`
- Lit window bands + mullions on buildings
- Extra rooftop props + planter strips
- Sidewalk ribbons + soft horizon haze disk
- Existing asphalt/brick/grass canvas textures from `realism.js` unchanged in role

**Not done:** real building GLB tileset (catalogue `environment-gltf` still missing). City remains a textured procedural kit.

---

## 3. Loadout / lobby / vehicles / characters (status)

### Assets on disk (licensed)

**Weapons (Quaternius CC0)** — `public/models/weapons/`  
AssaultRifle, AK74, SCARL, MP5, M24, AWM, M3A1, VSS, P226, M1911 — see `QuaterniusGuns.LICENSE.md`

**Vehicles (Kenney Car Kit CC0)** — `public/models/vehicles/`  
Sedan, SedanSports, SUV, SUVLuxury, Truck, Van, Police, Race, HatchbackSports, Taxi + `Textures/colormap.png` — see `KenneyCarKit.LICENSE.md`  
Legacy: CesiumMilkTruck (CC-BY-4.0)

**Characters** — `public/models/characters/`  
- QuaterniusViper / QuaterniusJackal (CC0) — default military / infiltrator  
- BamenSoldier (CC-BY-4.0 — attribute BAMEN)  
- CesiumMan legacy (CC-BY-4.0)  
See `QuaterniusOperators.LICENSE.md`

### Wiring
- `src/assets/catalogue.js` — `WEAPON_MODELS`, `VEHICLE_MODELS`, `CHARACTER_MODELS`, `resolveVehicleModelId`
- Lobby: dual weapons + hung gear (plate/pouches/frags); full-body camera pull-back
- Garage 3D: selected vehicle GLB via `resolveVehicleModelId`
- Streets traffic: first car = player garage mesh; several Kenney variants; jack swaps to selected mesh

### Gaps (honest)
- Knife / RPG still procedural
- LMG uses M3A1 as temporary stand-in
- Motorcycle / helicopter stay procedural
- Characters are low-poly, not photoreal warzone operators
- Gear pouches are prop meshes (not skinned into Quaternius kit)
- Environment buildings still procedural (no licensed city pack yet)

---

## 4. How to test loadout

1. Lobby → Loadout: change primary/secondary — operator hands + back update with GLBs.
2. Character panel: switch Viper / Jackal / BAMEN if UI wired to `setCharacter`.
3. Garage: focus different cars — distinct Kenney meshes.
4. Streets: jack a car — mesh should match garage selection when GLB maps exist.
5. Confirm freeze test above still passes.

---

## 5. Build

Run `npm run build` after these notes; expect SUCCESS (chunk size warning OK).

---

## 6. Lobby character upright + framing (2026-10-17)

### What was wrong
1. **Crouch / tilt:** `mapClipsByHints` used `name.includes('idle')`, so `aim_crouch_idle` won over standing `idle`. Operator looked hunched / not upright and framed too small.
2. **UI crop:** `#lobby-human` filled the whole stage (`inset: 0`). Bottom lobby tiles covered the lower body.
3. **Camera:** Fixed distance/lookAt did not re-fit after load or resize — head clipped or body tiny depending on canvas aspect.
4. **Facing:** Catalogue `fit.yaw` must match Quaternius forward (+Z → `yaw: 0` toward the lobby camera on +Z).
5. **Holster:** Secondary parented to Mixamo spine used world-tuned offsets → giant floating pistol; lobby now holsters on the operator root.

### What we fixed
| File | Change |
|------|--------|
| `src/assets/loader.js` | Exact/token clip match; prefer standing idle; penalize crouch/prone/aim |
| `src/assets/catalogue.js` | Character `fit.yaw: 0`; idle hints prefer exact `idle` |
| `src/lobbyShowcase.js` | Pitch/roll-aware fit; `frameOperator()` bbox camera (~1.48× height margin); force standing `idle`; root holster for secondary; reframes after load/resize |
| `src/style.css` | Operator stage UI safe area (bottom ~34% clear of tiles; side gaps for rail / mode cards) |

### How to verify
1. `npm run dev` → guest → main **Lobby** home.
2. Operator stands upright (not crouch), full head-to-toe in the center corridor, feet above the bottom tile row.
3. Character panel: same GLB, turntable, primary in hand, secondary on back (not floating giant).
4. `npm run build` succeeds.

---

## 7. Immediate lobby character display (2026-10-17)

### What was wrong
Lobby waited on async GLTF before drawing anything → blank `#lobby-human` on first open / Character page. Loading overlay also sat over mid-canvas and hid the body.

### What we fixed
| File | Change |
|------|--------|
| `src/lobbyShowcase.js` | Sync procedural `ensurePlaceholder` at construct / `start` / `setLook` / `setCharacter`; keep placeholder until GLB swap; `preloadDefault()` warms loader cache |
| `src/main.js` | `preloadDefault()` at boot; `lobbyHuman.start()` before lobby paint; Character panel reuses same showcase + `resize` |
| `src/style.css` | Loading chip moved to bottom; `#lobby-human` absolute-fill (no HTML-attr overflow cropping feet); home hides `.operator-tag` |

### How to verify immediate display
1. Hard refresh → guest → **Lobby**: operator visible immediately (procedural), then upgrades to Quaternius GLB.
2. Open **Character**: same body stays visible (no blank flash).
3. Second visit / cached GLB: swap is near-instant.
4. Kill network / bad path: procedural stays (never empty).
5. `npm run build` succeeds.

---

## 8. Lobby character size / zoom + layering (2026-10-17)

### Root cause of head crop + “feet behind BG”
1. `frameOperator` re-scaled from skinned AABB (often too small) → mesh blew up → helmet/feet clipped by stage `overflow: hidden`.
2. Clipped calves sat at the canvas bottom; below that, baked `lobby.jpg` skyline/logo showed through → looked like city art painted on top of the operator.
3. Hub `::before` needed `z-index: 0`; operator stage `z-index: 4` above BG; panels `z-index: 5` for UI.

### Framing — LOCKED LARGE (user 2026-10-17)
Restored from agent-transcript zoom-in pass (FOV **28°** / fill **0.82** / pads **0.04·0.10** / stage bottom **14%**).  
**Do not retune size/FOV/fill/distance.** Layering only: stage z-index **4**, panels **5**, hub `::before` **0**.  
Scale: `TARGET_HEIGHT` 1.82 at load. Head clip OK per user.
