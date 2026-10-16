# WARZONE UNDERWORLD — UE5 Migration Plan (Milestone 1)

**Status:** STOPPED — Unreal Engine 5 is not installed on this machine.  
**Date:** 2026-10-16  
**Rule:** The JavaScript / Vite / Three.js prototype remains the source of truth until each Unreal milestone is verified. Do not delete, overwrite, or restructure the existing project.

## Verdict

| Check | Result |
|-------|--------|
| Existing project inspected | Yes |
| Backup created | Yes (zip + Git checkpoint) |
| Unreal Engine 5 installed | **No** |
| Disk space for UE5 | ~443 GB free on C: (sufficient for engine + project) |
| Hardware suitable for comfortable UE5 development | **Constrained** (see below) |

**Next action required from you:** Install Epic Games Launcher → Unreal Engine 5.x (recommend latest stable 5.4+ / currently documented as 5.8 line), then reply so Milestone 2 can begin (create UE project + lobby UI).

---

## 1. Hardware & environment

| Component | Detected | Epic recommended (developing) | Assessment |
|-----------|----------|-------------------------------|------------|
| CPU | AMD Ryzen 7 7730U (8C/16T) | Quad-core 2.5 GHz+ | OK for light editor work |
| RAM | **15.28 GB** | **32 GB** | Below recommended — expect swap, slow compiles, limited open levels |
| GPU | AMD Radeon Graphics (**iGPU**) | DX12 discrete GPU, **8 GB+ VRAM** | Below recommended — use Scalability Low/Medium; Nanite/Lumen at reduced settings |
| Disk C: | ~443 GB free / ~932 GB total | SSD strongly preferred | Enough space for UE (~60–100+ GB) + project |
| OS | Windows 10/11 (build 26200) | Win10 22H2+ or Win11 | OK |

**Implication:** Migration is possible for learning and UI/prototype levels, but open-world city work, high-fidelity assets, and packaging will be slow and may need a machine with discrete GPU + 32 GB RAM later.

---

## 2. Backup / checkpoint (existing project protected)

| Artifact | Location |
|----------|----------|
| Zip backup (excludes `node_modules`, `dist`, `.git`) | `C:\Users\HYPE_OIU\Documents\WARZONE_UNDERWORLD_BACKUPS\GAME_pre_ue5_migration_20261016_203146.zip` |
| Git repo | `C:\Users\HYPE_OIU\Documents\GAME` (branch `master`) |
| Checkpoint commit | Created after this plan (message references pre-UE5 migration) |

Original save data lives in **browser `localStorage`** under key `frontline-academy-v1` — not in the repo. Export/backup of browser saves is a separate step (see §6).

---

## 3. Existing stack (do not replace in place)

| Layer | Tech |
|-------|------|
| App name (package) | `frontline-academy` |
| Display brand | **WARZONE UNDERWORLD** |
| Runtime | Vite 6 + Three.js 0.170 |
| Entry | `index.html` → `src/main.js` |
| 3D / gameplay | `src/engine.js`, `src/city.js`, `src/world.js`, `src/humans.js`, `src/realism.js` |
| Lobby / UX | `index.html`, `src/style.css`, `src/main.js`, `src/lobbyShowcase.js` |
| Missions | `src/missions/*` |
| Catalogues | `src/catalog.js`, `src/catalog/*`, `src/modes/index.js` |
| Audio | `src/audio.js`, `public/audio/gmaesound.mp3` |
| Save | `src/save.js` → `localStorage` |
| Design bible | `docs/DESIGN.md` |
| UE architecture sketch | `docs/UE5_ARCHITECTURE.md` |

**Dependencies:** `three`, `vite` only. No backend. No online multiplayer.

---

## 4. Visual identity to preserve in UMG

| Token | Value |
|-------|--------|
| Gold | `#d6b25e` |
| Red / accent | `#e11d2e` |
| Ink text | `#efe8dc` |
| Dim text | `#b3aa9c` |
| BG | `#0c0e10` / `#07080a` |
| Body font | Barlow |
| Condensed UI | Barlow Condensed |
| Brand display | Black Ops One |
| Slogan | NO RULES. JUST SURVIVAL. |
| Lobby backdrop | `public/lobby.jpg` |
| Splash | `public/splash.jpg` (+ `splash-ref.jpg`) |
| Poster | `public/poster.jpg` |

Lobby structure (from HTML / design bible): splash/auth → lobby hub with brand, currencies (cash + CP), profile/level/XP, rail navigation, mode tiles, play/loadout/garage/character/missions/operations/coop/ranked/factions/store/settings panels, 3D operator showcase canvas.

---

## 5. Feature inventory → Unreal mapping

See [FEATURE_MIGRATION_CHECKLIST.md](./FEATURE_MIGRATION_CHECKLIST.md) for the live checklist.

High-level systems implemented in the JS prototype:

1. **Boot / splash / callsign login** — local only  
2. **Main lobby** — branding, stats, currency, XP, rail, panels  
3. **Play / mode select** — TDM, Domination, S&D, Hardpoint, Extraction (+ scaffold modes)  
4. **Campaign** — *The Fall of Black Meridian* chapters  
5. **Operations** — structured mission catalogue  
6. **Open World / Streets** — procedural city district, traffic, pedestrians  
7. **Phone mission loop** — IDLE → NOTICE → RINGING → DIALOGUE → BRIEFING → ACTIVE → DEBRIEF  
8. **Loadouts / weapons / perks**  
9. **Character appearance / outfit**  
10. **Vehicle garage** + enter/exit driving (procedural car)  
11. **HUD / pause**  
12. **Settings** (sens, FOV, volume, invert)  
13. **Factions / intel / store stubs**  
14. **Save / load** (localStorage JSON v4)  
15. **Audio** theme + procedural ringtone  

3D content is largely **procedural Three.js meshes**, not licensed GLTF. Licensed game-ready meshes are **missing** (`assets/ASSET_MANIFEST.json`).

---

## 6. Data & save migration

### Current save schema (`src/save.js`, key `frontline-academy-v1`)

Fields: `v`, `level`, `xpBank`, combat stats, `cp`, `cash`, `mmr`, ranked stats, `callsign`, `loggedIn`, `missions`, `streetJobs`, `campaignChapter`, `campaignDone`, `notifSeen`, `intel`, `loadout`, `loadoutSlot`, `loadoutCategory`, `outfit`, `appearance`, `playMinutes`, `vehicle`, `settings`.

### Reuse vs convert

| Data | Reuse as-is in UE? | Plan |
|------|--------------------|------|
| JSON field meanings | Yes (design) | Mirror as USaveGame / DataTables |
| Browser localStorage blob | **No** | Export JSON → convert tool → UE save |
| Mission definitions JS | Logic yes | Port to Data Assets / DataTables |
| Procedural meshes | **No** | Rebuild in UE or import licensed assets |
| JPG/MP3 UI assets | Yes (import) | Import as Texture2D / SoundWave after licence check |
| CSS layout | No | Recreate in UMG using same colours/fonts |

**Rules:**

- Never overwrite original browser saves during testing.  
- Keep export copies under `docs/save_exports/` (gitignored if personal) or outside the repo.  
- UE uses a new save slot namespace, e.g. `WarzoneUnderworld_UE5_v1`.  
- Provide a one-shot converter: `frontline-academy-v1` JSON → `UWarzoneSaveGame`.

---

## 7. Assets that can be reused (compatible)

| Asset | Path | UE use |
|-------|------|--------|
| Lobby backdrop | `public/lobby.jpg` | Lobby widget background |
| Splash | `public/splash.jpg` | Title screen |
| Poster | `public/poster.jpg` | Marketing / loading |
| Theme audio | `public/audio/gmaesound.mp3` | Lobby music (licence verify) |
| Design docs | `docs/DESIGN.md`, catalogues | DataTables source |
| Mission state machine | `missionController.js` | Blueprint / C++ port of phases |
| Save field list | `save.js` | SaveGame schema |
| Colour / type tokens | `style.css` | UMG style set |

**Cannot import directly:** Three.js scenes, procedural geometry code, Web Audio synth (rebuild), Vite UI DOM.

**Must acquire (licensed):** humanoid character + animations, wheeled vehicle, city modular kit / Megascans / Fab assets as budget allows.

---

## 8. Milestone strategy (do not big-bang)

| Milestone | Deliverable | Gate |
|-----------|-------------|------|
| **M1** | Inspect, backup, UE check, this plan | **Current — blocked on UE install** |
| **M2** | UE5 Third Person project + lobby UMG matching identity/nav | Project opens; lobby navigable |
| **M3** | Third-person character + camera | Playable in PIE |
| **M4** | Playable test environment (blockout) | Walkable level |
| **M5** | One drivable vehicle | Enter/drive/exit |
| **M6** | Full phone → mission loop | All 10 steps work |
| **M7** | One combat encounter + basic AI | Kill / complete encounter |
| **M8** | Expand open-world city | Streamed / connected district |
| **M9** | Police, factions, more missions, progression | Systems verified |
| **M10** | Online multiplayer (separate plan) | Out of scope until M9 |

UE project location (proposed, after install):  
`C:\Users\HYPE_OIU\Documents\GAME_UE5\WarzoneUnderworld`  
— **sibling folder**, never inside/replacing the JS tree.

---

## 9. Stop gate — Unreal Engine not installed

No Epic Games Launcher, no `UnrealEditor.exe`, no Epic registry entries found.

### Install instructions

1. Download the Epic Games Launcher: https://www.unrealengine.com/download  
2. Install and sign in with an Epic account.  
3. Open **Unreal Engine** → **Library** → **+** (Add Versions) → install latest **UE 5.x** stable.  
4. Install location: prefer SSD with ≥100 GB free (your C: has ~443 GB free).  
5. During first create-project flow, also install **Visual Studio** workload for game development (C++), or install VS 2022/2026 with “Game development with C++” as Epic docs recommend for your UE version.  
6. Optional but useful: enable **Starter Content** / download **Third Person** template content when creating the project.  
7. After install, confirm `UnrealEditor.exe` exists under e.g. `C:\Program Files\Epic Games\UE_5.x\Engine\Binaries\Win64\`.

### When ready

Reply with the installed UE version path (e.g. `UE_5.5`). Milestone 2 will:

1. Create `WarzoneUnderworld` Third Person project in a **sibling** directory.  
2. Recreate lobby UMG from `index.html` + `style.css` + `lobby.jpg`.  
3. Update the feature checklist statuses.  
4. Leave the JS project untouched.

---

## 10. Acceptance for Milestone 1

- [x] Project inspected  
- [x] Features & dependencies identified  
- [x] Backup / Git checkpoint created  
- [x] UE5 install status determined (**absent**)  
- [x] Disk / hardware assessed  
- [x] Migration plan + reusable asset list written  
- [ ] UE project created — **blocked**  
- [ ] Lobby reproduced in UE — **blocked until M2 after install**
