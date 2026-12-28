# PHASE 5 NOTES — Weapon framework + one GLB + basic combat

**Date:** 2026-10-17  
**Scope:** Implementation Order — integrate one weapon model and basic combat (reusable framework).  
**Not done:** Full multi-weapon GLB set, Phase 6 ten unique maps, mission catalogue rewrite, multiplayer, Unreal.

---

## What shipped

1. **Reusable weapon framework** (`src/weapons/`):
   - `definitions.js` — binds catalogue `WEAPONS` ids → visual kind, audio key, TPP hold pose
   - `ammo.js` — mag/reserve/reload/cooldown state (no mesh logic)
   - `firing.js` — spread / recoil / semi-auto helpers (hitscan stays in `engine.js`)
   - `audio.js` — SFX event keys (still driven by `audio.js` synth)
   - `index.js` — barrel exports

2. **`src/matchWeapon.js`** — player-held visual (mirrors `matchVehicle`):
   - Async GLTF via existing loader + catalogue
   - Fit to ~0.72 m length, muzzle + flash sprite
   - On failure → procedural `createWorldGun` (marked temporary / fallback)
   - Attach to `matchCharacter` weapon socket; dispose-safe (no shared GPU dispose)
   - Pose sync for ADS / reload / pitch

3. **One real 3D weapon asset (carbine / M4A1)**

| Field | Value |
|-------|--------|
| Path | `public/models/weapons/AssaultRifle.glb` (~74 KB) |
| Licence | **CC0-1.0** (Quaternius) — see `AssaultRifle.LICENSE.md` |
| Source | [Poly Pizza — Assault Rifle](https://poly.pizza/m/K2lXTYFSLC) |
| Binding | Catalogue `weapon-gltf` → `WEAPON_MODELS.carbine` |
| Status API | `engine.getWeaponLoadState()` → `'ready'` \| `'fallback'` \| `'loading'` \| `'idle'` |

4. **Combat integration**
   - Existing hitscan / tracers / impact puffs / ADS camera unchanged
   - Fire / reload / ammo / recoil / muzzle flash / synth SFX wired through framework helpers
   - Loadout slot switch (`1`/`2`/`3`/`Q`) and ground pickups call `matchWeapon.setWeapon`
   - TPP hold visible in all modes; FPS viewmodels remain procedural and stay **hidden while third-person** (Phase 4 behaviour)
   - Embedded procedural guns on `createHuman` player mesh are hidden so the external hold wins
   - Other catalogue weapons keep stats; only carbine has a GLB mesh initially

---

## Changed files

| File | Change |
|------|--------|
| `src/weapons/*` | **New** — definitions / ammo / firing / audio framework |
| `src/matchWeapon.js` | **New** — GLB/procedural held weapon |
| `src/engine.js` | Wire matchWeapon + framework helpers; load-state API |
| `src/matchCharacter.js` | Weapon socket; hide embedded world guns |
| `src/assets/catalogue.js` | `weapon-gltf` ready + `WEAPON_MODELS` + procedural entry |
| `src/realism.js` | Tag `createWorldGun` with `userData.isWorldGun` |
| `public/models/weapons/AssaultRifle.*` | GLB + licence + README |
| `assets/ASSET_MANIFEST.json` | Phase 5 inventory |
| `PHASE5_NOTES.md` | This document |

---

## How to test combat

1. `npm run dev` → http://127.0.0.1:5173/
2. Play → any mode (TDM or Open World / Streets).
3. Confirm operator holds a low-poly assault rifle (GLB after load; procedural boxes if load fails).
4. **LMB** fire — hitscan, tracers, muzzle flash on held weapon, synth shot SFX, recoil kick.
5. **RMB** ADS — camera pulls in; held weapon raises slightly.
6. **R** reload — mag/reserve HUD updates; weapon dips during reload.
7. **1 / 2 / Q** switch loadout — carbine shows GLB; pistol/knife/etc. use procedural mesh.
8. Optional console: `engine.getWeaponLoadState()` → `'ready'` (or `'fallback'`).

---

## Build / verification

| Check | Result |
|-------|--------|
| `npm run build` | **SUCCESS** (35 modules; chunk size warning only) |
| Unlicensed downloads | None — Quaternius CC0 only |
| Fabricated binary GLBs | None |

---

## Missing assets / gaps

- Warzone-styled licensed gun pack (remaining catalogue ids still procedural)
- Dedicated TPP aim / reload / fire animations on the operator rig
- Bone-attached grip (current hold is root-local pose, not skinned hand)
- FPS viewmodel GLB swap (procedural viewmodels still used if FPS hybrid returns)
- Sample audio WAVs (synth only)
- Bot / NPC world guns still procedural in `humans.js`

---

## Recommended next step

**Small playable map polish / mission manager** — either:

1. **Map path:** Expand one playable arena (collision + landmarks) beyond yard/city placeholders, or  
2. **Mission manager path:** Strengthen street-job / operation controller UX so the new combat loop has clearer objectives.

Phase 6 “ten unique maps” remains out of scope until one map or the mission loop is solid.

---

## Phase 6 readiness

Weapon framework + one licensed mesh + combat wiring are stable. Next phase can focus on **world/mission content** without dumping more weapon logic into `main.js`.
