# PHASE 1 AUDIT — WARZONE UNDERWORLD

**Date:** 2026-10-17  
**Scope:** Audit and Protect only — no rewrite, no asset fabrication, no Unreal migration.  
**Goal:** Keep this Vite + Three.js project and prepare a realistic third-person action overhaul (Phases 2–12).

---

## Checkpoint

| Item | Value |
|------|--------|
| Branch tip / HEAD | `42003b97f8b7d4bc279b99c348002fea2d92038e` |
| Branch | `checkpoint/pre-phase1-realistic` (= current `master`) |
| Stability checkpoint | `d039b0a` — `checkpoint: pre Phase-1 realistic overhaul audit` |
| Audit doc commit | `42003b9` — `docs: add Phase 1 audit and feature migration checklist` |
| Prior HEAD | `539979f` — Checkpoint before Unreal Engine 5 migration |
| Push | **Not pushed** |

**Files protected:** `src/engine.js`, `src/main.js`, `src/style.css` (fly-cam NaN guard, dt clamp, fatal UI suppressed) + this `PHASE1_AUDIT.md`.

---

## A. Repo map

```
GAME/
├── index.html              HTML shell: splash, lobby panels, HUD, canvas #view
├── package.json            name: frontline-academy; deps: three, vite
├── vite.config.js          base './'; host 127.0.0.1:5173; es2022
├── assets/ASSET_MANIFEST.json   Honest inventory (procedural vs missing GLTF)
├── docs/                   Prior UE5 migration docs (superseded direction)
├── public/
│   ├── lobby.jpg, poster.jpg, splash.jpg, splash-ref.jpg
│   └── audio/gmaesound.mp3 (~3 MB theme; filename typo preserved)
└── src/
    ├── main.js             App shell / UI / save / lobby routing / rAF loop
    ├── engine.js           Three.js gameplay engine (~3.1k lines)
    ├── style.css           Full UI / lobby / HUD styles
    ├── lobbyShowcase.js    Separate Three.js lobby turntable
    ├── humans.js           Procedural humanoid meshes (in-world)
    ├── realism.js          Materials, procedural guns, viewmodels
    ├── world.js            Yard + range maps (procedural)
    ├── city.js             Open-world Old Quarter + traffic cars
    ├── catalog.js          Weapons, outfits, vehicles, missions data, XP
    ├── save.js             localStorage progression
    ├── audio.js            Web Audio synth SFX + ring
    ├── catalog/            maps.js, vehicles.js, districts.js
    ├── missions/           definitions, operations, campaign, controller
    └── modes/index.js      Multiplayer mode catalogue + ranked MMR helpers
```

**Package name** is still `frontline-academy`; product title in HTML is **Warzone Underworld**.

---

## B. Entry point + rendering architecture

| Layer | Owner | Notes |
|-------|--------|------|
| HTML entry | `index.html` | Loads `/src/main.js` as ES module; `#view` fullscreen canvas |
| App bootstrap | `src/main.js` | `createEngine(canvas)`, `createLobbyShowcase(#lobby-human)`, save, UI |
| Gameplay renderer | `src/engine.js` → `createEngine` | `THREE.WebGLRenderer`, shadows, ACES tone mapping, fog |
| Gameplay scene | `engine.js` | Scene + Ambient/Hemi/Directional lights + actors/traffic/fx groups |
| Gameplay camera | `engine.js` | `PerspectiveCamera`; FPS for combat modes; **third-person only in `streets`** |
| Loop | `main.js` `frame()` | `requestAnimationFrame` → `engine.update(dt)` → HUD/events |
| Lobby 3D | `lobbyShowcase.js` | **Second** WebGLRenderer on `#lobby-human` canvas (independent scene) |
| Maps | `world.js` / `city.js` | `buildYard`, `buildRange`, `buildCity` — all procedural boxes/meshes |

**No GLTFLoader.** No external 3D model pipeline. Collision is AABB `world.colliders` (custom), not a physics engine.

---

## C. Lobby / character / camera / lighting / world

| System | File(s) | Status |
|--------|---------|--------|
| Splash / auth / lobby DOM | `index.html` + `main.js` + `style.css` | Complete UI shell |
| Lobby 3D operator | `lobbyShowcase.js` | Procedural full-body; auto-spin; cinematic lights |
| Character appearance UI | `main.js` character panel + `catalog.js` CHARACTER_PARTS / OUTFITS | Data-driven colors; saves to `save.appearance` |
| In-match player mesh | `humans.js` via `engine.js` `createHuman` / `rebuildPlayerLook` | Visible in third-person (`streets` only) |
| Camera (open world) | `engine.js` `updateThirdPersonCamera` | Shoulder cam, ADS pull-in, wall pull |
| Camera (MP modes) | `engine.js` | First-person eye + viewmodels on camera |
| Vehicle cam | `engine.js` | Chase cam while driving |
| Menu fly cam | `engine.js` `fly()` | Orbit path when in menu |
| Lighting (game) | `engine.js` | Ambient + hemisphere + sun (shadows) + fill |
| Lighting (lobby) | `lobbyShowcase.js` | Ambient, hemi, key/rim/fill directional, spot |
| Open world | `city.js` `buildCity` | Compact district, buildings, traffic, posters |
| Combat maps | `world.js` | Yard / range procedural arenas |

---

## D. Character placeholder creation details

**Confirmed: procedural Three.js primitives — not GLTF.**

### In-world (`humans.js` → `createHuman`)
- Shared geometries: capsules (limbs/torso), spheres (head/eyes/hair), boxes (shoes/vest/plate)
- Kinds: `operative`, `hostile`, `gang`, `civilian`
- Optional `look` color overrides (skin/hair/torso/pants/vest/shoes/accent)
- Guns via `createWorldGun` from `realism.js` (also procedural)
- `attachHands` for FPS viewmodel hands

### Lobby showcase (`lobbyShowcase.js` → `buildOperator`)
- Separate, slightly higher-detail capsule/box assembly
- Pedestal, contact shadow, helmet/visor/NVG or street chain by outfit
- Weapon parented to right arm; breathe/idle animation in tick loop
- Comment in code references “MetaHuman-style” visually — **implementation is still primitives**

### Missing (manifest-confirmed)
- `public/models/characters/` — **absent**
- `public/models/vehicles/` — **absent**
- No Mixamo/GLB/FBX in repo

---

## E. Mission / weapon / vehicle / save / progression status

### Missions
| Layer | Location | Reality |
|-------|----------|---------|
| Street jobs | `missions/definitions.js` | **22** data-driven jobs (clear, deliver, rescue, hold, intel, etc.) |
| Phone pipeline | `missions/missionController.js` | IDLE → NOTICE → RINGING → DIALOGUE → BRIEFING → ACTIVE → DEBRIEF |
| Operations | `missions/operations.js` | 16 catalogued; **1 playable** (`suspect-arrest`); rest scaffold/planned |
| Campaign | `missions/campaign.js` | 10 chapters; **ch1 playable**, ch2 scaffold, rest planned |
| Training drills | `catalog.js` `MISSIONS` | Barracks-style list in UI |

### Weapons
- `catalog.js` WEAPONS: carbine, ak47, smg, scar, dmr, kar98, lmg, rpg, pistol, deagle, knife
- Loadout UI + attachments/skins grids (skins mostly cosmetic stubs)
- Combat: hitscan in `engine.js`; procedural viewmodels + world guns in `realism.js`
- Scorestreaks catalogued (UAV / care / airstrike)

### Vehicles
- Large `VEHICLES` catalogue in `catalog.js` + starters in `catalog/vehicles.js`
- Garage UI complete
- Runtime: **procedural** `createTrafficCar` in `city.js`; enter/exit/drive in `engine.js`
- No GLTF cars

### Save / progression
- `save.js` key `frontline-academy-v1` in `localStorage`
- Fields: level, xp, elims/deaths/wins, cash/cp, mmr, loadout, outfit, appearance, vehicle, missions, streetJobs, campaignChapter, settings
- XP helpers: `rankFor`, `xpToAdvance`, `grantXp` in `catalog.js`
- Ranked MMR: `modes/index.js` `applyRankedMmr`
- **Local only** — auth is callsign on-device, not networked

### Modes (local AI sim — not online)
- Playable: tdm, dom, snd, hardpoint, extract, survival/empire variants per catalogue
- Scaffold/planned: convoy, infil, hostage, etc.
- Open World (`streets`) is the third-person living-city loop

---

## F. Dependencies + physics

From `package.json`:

| Package | Version | Role |
|---------|---------|------|
| `three` | ^0.170.0 | 3D rendering |
| `vite` | ^6.3.5 (dev) | Bundler / dev server |

**Not installed:** cannon, cannon-es, ammo.js, rapier, @react-three/rapier, oimo, havok, physx, any GLTF tooling beyond Three core.

**Physics today:** custom AABB colliders + simple velocity/steering for cars and player. No rigid-body simulation library.

---

## G. Build / run verification

| Check | Result |
|-------|--------|
| `npm run dev` | **Already running** — Vite 6.4.4 at http://127.0.0.1:5173/ (terminal active) |
| `npm run build` | **SUCCESS** — 4.31s; 22 modules; chunk ~746 kB JS (size warning only) |
| Output | `dist/index.html`, `dist/assets/index-*.css`, `dist/assets/index-*.js` |

---

## H. Feature migration checklist (keep vs enhance — Phases 2–12)

Statuses for **this Three.js path** (not Unreal). Prior `docs/FEATURE_MIGRATION_CHECKLIST.md` targeted UE5 and is **directionally obsolete**.

Legend: **KEEP** = preserve behavior/UI · **ENHANCE** = upgrade fidelity · **REPLACE-ASSET** = swap procedural mesh when licensed GLB arrives · **DEFER** = later phase

| # | Feature | Source | Action | Phase hint |
|---|---------|--------|--------|------------|
| 1 | Splash / local auth | `index.html`, `main.js`, `save.js` | KEEP | — |
| 2 | Lobby shell + rail + panels | `index.html`, `style.css`, `main.js` | KEEP | — |
| 3 | Lobby 3D operator | `lobbyShowcase.js` | ENHANCE → REPLACE-ASSET | **Phase 2** |
| 4 | Character appearance / outfits | `catalog.js`, character panel | KEEP data; ENHANCE mesh binding | 2–3 |
| 5 | Theme audio `gmaesound.mp3` | `public/audio/`, `main.js` | KEEP (fix typo later if renaming) | — |
| 6 | Web Audio SFX | `audio.js` | KEEP; optional sample packs later | later |
| 7 | FPS combat + bots | `engine.js`, yard/range | KEEP; ENHANCE visuals | mid |
| 8 | Third-person streets cam | `engine.js` | KEEP; ENHANCE (anim, IK) | 2–4 |
| 9 | Procedural city | `city.js` | KEEP playable; ENHANCE/props | world phases |
| 10 | Traffic + jack/drive | `city.js`, `engine.js` | KEEP; REPLACE-ASSET when car GLB | vehicle phase |
| 11 | Phone mission loop | `missionController.js` | KEEP | mission polish |
| 12 | Street jobs (22) | `definitions.js` | KEEP | — |
| 13 | Operations catalogue | `operations.js` | KEEP; ENHANCE non-playable → playable | — |
| 14 | Campaign chapters | `campaign.js` | KEEP; fill scaffold/planned | — |
| 15 | Weapons / loadouts | `catalog.js`, UI | KEEP stats; ENHANCE models | weapons phase |
| 16 | Vehicle garage catalogue | `catalog.js` | KEEP UI; wire handling more deeply | — |
| 17 | Save / XP / cash / MMR | `save.js`, catalog helpers | KEEP | — |
| 18 | Mode catalogue | `modes/index.js` | KEEP local-AI stance | — |
| 19 | Faction / store UI stubs | panels + INTEL | KEEP placeholders | DEFER |
| 20 | Online multiplayer | none | Do not invent | DEFER |
| 21 | UE5 docs in `docs/` | MIGRATION_PLAN, UE5_ARCHITECTURE | Archive/ignore for Three path | — |
| 22 | Physics library | none | Consider Rapier/Cannon only if needed | later |
| 23 | Character GLTF | missing | Acquire licensed only; wire loaders | **Phase 2+** |
| 24 | Vehicle GLTF | missing | Same | later |

### Phase 2 recommendation (do not start until authorized)
**Lobby character only:** improve or swap the `lobbyShowcase.js` operator fidelity (still no fabricated downloads). Prefer optional licensed GLB under `public/models/characters/` with fallback to current procedural mesh. Do not rewrite engine or delete lobby UI.

---

## I. Missing assets / gaps

| Asset | Status |
|-------|--------|
| Character GLTF/GLB | Missing (`ASSET_MANIFEST` + no `public/models/`) |
| Vehicle GLTF/GLB | Missing |
| Animation clips | None (procedural limb swing only) |
| Physics engine | None |
| Dedicated phone ringtone sample | Procedural synth in `audio.js` |
| Map preview art | UI tones / CSS; not unique map images for all maps |
| Licence clearance on JPG/MP3 | Manifest: unverified — treat carefully |

### Remaining work after Phase 1
1. Phase 2: lobby character realism (procedural upgrade and/or licensed GLB + loader fallback).
2. Later: unify lobby + in-world human pipelines; third-person anim; vehicle meshes; expand playable ops/campaign; optional physics if custom colliders become limiting.

---

## J. Changed files this Phase 1

| File | Change |
|------|--------|
| `src/engine.js` | Checkpointed: fly-cam safety |
| `src/main.js` | Checkpointed: dt clamp; no fatal UI mirror |
| `src/style.css` | Checkpointed: `#fatal` hidden |
| `PHASE1_AUDIT.md` | **Added** (this document) |

No application rewrite. No feature deletion. No downloaded/fabricated models.
