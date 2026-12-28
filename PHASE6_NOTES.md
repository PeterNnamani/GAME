# PHASE 6 NOTES — Lobby loadout reflection + dual-weapon draw + movement + Old Quarter

**Date:** 2026-10-17  
**Scope:** Fix lobby weapons/vehicle showcase; dual-weapon carry + animated switch; human sprint feel; Old Quarter sandbox + mission manager foundations toward Cartel Safehouse.  
**Not done:** Full 10 unique maps, warzone-styled licensed packs, Mixamo draw clips, multiplayer, Unreal.

---

## A — Lobby reflection (weapons + vehicle)

### Problem
Lobby operator used CesiumMan GLB but ignored loadout changes (`setLook` early-returned on GLTF). Garage used CSS car art only.

### Fix
- `lobbyShowcase.js` — attaches **primary** (hands / hand bone / arm) + **secondary** (back / spine / root holster) via shared `weaponVisual.js` whenever loadout changes.
- `main.js` `applyOperatorLook` passes primary + secondary ids from save loadout.
- `lobbyVehicleShowcase.js` + `#lobby-vehicle` canvas in garage — shows **CesiumMilkTruck.glb** (or procedural traffic car) for the focused/selected vehicle. CSS silhouette hidden when 3D is active.

### How to test lobby
1. `npm run dev` → Weapons / Loadout → equip carbine + pistol (or other secondary).
2. Confirm operator holds primary and has a holstered gun on the back.
3. Vehicles → garage: 3D milk-truck (or procedural) spins in the hero stage; changing focus reloads preview.

---

## B — Dual-weapon world attachment + animated switch

### What shipped
- `matchWeapon.js` rewritten as **dual carry**: slot 0 hands, slot 1 back.
- `matchCharacter.js` — `getHandSocket()` / `getBackSocket()`; prefers hand/spine bones when present, else sensible root offsets / procedural arm tip.
- Switch (`1` / `2` / `Q` / wheel): procedural socket tween (~0.48s) — reach back, swap, settle. **No Mixamo draw clips assumed.**
- Secondary without a second GLB uses **procedural** `createWorldGun` (marked temporary).

### How to test in match
1. Play any mode → operator holds primary; second weapon visible on back.
2. Press `1` / `2` / `Q` — visible draw/holster transition (not teleport).
3. Fire only from the active weapon; muzzle flash on active slot.

---

## C — Human sprint / movement feel

### Changes (`engine.js` + `matchCharacter.js`)
- Acceleration / deceleration asymmetry; strafe & backpedal multipliers.
- Sprint **ramp** into top speed + **stamina** drain/regen (`player.sprintStamina` exposed on HUD state).
- Third-person camera: light bob + lag.
- Locomotion blend idle↔walk↔run; CesiumMan single-clip: pause for idle, faster `timeScale` + root bob for sprint (not a bare timeScale hack alone).

### How to test movement
1. WASD walk vs A/D strafe — strafe feels slightly slower.
2. Hold Shift forward — speed ramps up; release / empty stamina — ramp drops.
3. Watch avatar gait / bob differ walk vs sprint.

---

## D — Next phase: Old Quarter + mission manager

### Old Quarter sandbox (`city.js` / `catalog/maps.js`)
- Extra blocks + safehouse staging props in court apartment.
- Visible spawn/rally markers (blue ally, red hostile, amber door).
- Preferred Old Quarter spawns; `mapName: Old Quarter · Streets Sandbox`.
- Map catalogue flags `sandbox: true` — **other maps remain scaffolds; not faked complete.**

### Mission manager (`missionController.js`)
- `MISSION_TRANSITIONS` table + `setPhase` logging.
- APIs: `canTransition`, `getPhaseLog`, `getStateMachine`.

### Cartel Safehouse readiness
- Operation `safehouse-invest` upgraded to **playable** job shape on Old Quarter court (search clues / mark door).
- Full Cartel Compound Raid remains scaffold; this slice is the readiness foothold.

### How to test map / mission
1. Play → Open World / Streets → head to **Old Quarter** sign / blue markers / court apartment.
2. Operations → deploy **Safehouse Investigation** or wait for phone jobs including Suspect Arrest / Safehouse.
3. Console optional: inspect mission phase via existing mission UI; controller exposes `getStateMachine()` if wired from engine later.

---

## Changed / new files

| File | Change |
|------|--------|
| `src/weaponVisual.js` | **New** — shared GLB/procedural weapon mesh factory |
| `src/lobbyVehicleShowcase.js` | **New** — garage 3D vehicle preview |
| `src/lobbyShowcase.js` | Dual-weapon lobby attach on loadout change |
| `src/matchWeapon.js` | Dual carry + draw tween |
| `src/matchCharacter.js` | Hand/back sockets; locomotion blend; draw reach |
| `src/weapons/definitions.js` | Hand / back poses |
| `src/engine.js` | Movement feel; loadout dual wire; camera bob |
| `src/main.js` / `index.html` / `src/style.css` | Garage canvas + loadout hooks |
| `src/city.js` | Old Quarter polish + markers |
| `src/missions/*` | Transitions + safehouse-invest playable |
| `src/catalog/maps.js` | Old Quarter sandbox notes |
| `PHASE6_NOTES.md` | This document |

---

## Build / verification

| Check | Result |
|-------|--------|
| `npm run build` | **SUCCESS** (37 modules; chunk size warning only) |
| Fabricated licensed binaries | None — reused CesiumMan, MilkTruck, AssaultRifle |
| Ten maps complete | **No** — honest scaffolds except playable core + Old Quarter focus |

---

## Remaining gaps

- Warzone-styled operator / guns / cars (current assets remain temporary samples).
- Second weapon GLB (procedural holster for non-carbine).
- Bone attachment quality varies by skeleton (CesiumMan bone names are sparse).
- Safehouse Investigation objective scripting still uses shared streets search/clue loop — not a bespoke raid AI.
- Sprint stamina not yet a dedicated HUD bar (value on state only).
- Scaffold maps still need world builders.

---

## Recommended next step

Ship a dedicated **Cartel Safehouse** interior encounter on the court apartment (hostile clear + evidence) before expanding map count.
