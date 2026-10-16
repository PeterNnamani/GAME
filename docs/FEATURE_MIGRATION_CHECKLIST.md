# Feature Migration Checklist — WARZONE UNDERWORLD

Living checklist. Update status per milestone.  
Statuses: `not started` | `planned` | `in progress` | `ported` | `verified` | `blocked`

## Legend

- **Original:** JS prototype behaviour  
- **Source:** primary files  
- **Unreal:** intended implementation  
- **Deps:** what must exist first  

---

## A. Shell / identity / lobby

| Original feature | Original source | Unreal implementation | Dependencies | Status | Test results | Remaining work |
|------------------|-----------------|----------------------|--------------|--------|--------------|----------------|
| Title / splash | `index.html` `#screen-boot`, `public/splash.jpg`, `style.css` | UMG `WBP_Splash` | Fonts, splash texture | not started | — | Import splash; CTA continue |
| Callsign auth (local) | `main.js` login form, `save.js` | Game Instance login → SaveGame | Save system | not started | — | No online auth |
| Brand WARZONE UNDERWORLD | `.lobby-brand`, Black Ops One | Lobby header text style | Fonts | not started | — | Exact type hierarchy |
| Colour palette | `style.css` CSS vars | UMG style / Slate brushes | — | planned | — | Gold/red/ink tokens |
| Lobby layout + rail | `index.html` `#screen-menu`, rail | `WBP_Lobby` + left nav | Splash complete | not started | — | Match prototype layout |
| Profile / level / XP | `main.js` profile UI, `save.js` | Profile widget bound to SaveGame | Save | not started | — | XP curve port |
| Currency (cash + CP) | `#cash-val` `#cp-val` | Currency display widgets | Save | not started | — | Icons from CSS or textures |
| Lobby 3D operator | `lobbyShowcase.js`, `humans.js` | Level preview / Scene Capture or mannequin | Character mesh | not started | — | Replace procedural with licensed mesh |
| Notifications | notif UI in lobby | Toast / notif widget | — | not started | — | Dot + panel |
| Settings | settings panel, `save.settings` | `WBP_Settings` | Save | not started | — | Sens/FOV/vol/invert |

## B. Navigation / modes

| Original feature | Original source | Unreal implementation | Dependencies | Status | Test results | Remaining work |
|------------------|-----------------|----------------------|--------------|--------|--------------|----------------|
| Play / mode select | `modes/index.js`, play panel | Lobby Play tab + DataTable modes | Lobby | not started | — | Status flags playable/scaffold/planned |
| Map select | `catalog/maps.js` | Map metadata assets + soft level refs | Levels | not started | — | Previews |
| Campaign navigation | `missions/campaign.js`, missions panel | Campaign chapter UI | Mission manager | not started | — | Unlock graph |
| Operations | `missions/operations.js` | Operations browser | Mission manager | not started | — | Deploy → queue job |
| Open World entry | play/open world flow → `engine` streets | Open World Game Mode + travel | Test map | not started | — | Separate from MP |
| Co-op / Ranked UI | coop/ranked panels | UI only until M10 | Lobby | not started | — | Local stubs first |
| Loadouts | loadout panel, `catalog.js` | Loadout UMG + item DataTable | Items | not started | — | Categories/slots |
| Character customisation | character panel, `appearance` | Cosmetic DataAssets | Character | not started | — | Face/hair/top/etc. |
| Vehicle garage | vehicles panel, `catalog/vehicles.js` | Garage UMG + vehicle DataTable | Vehicle BP | not started | — | Select + preview |
| Factions / Store / Intel | factions/store panels | Stub widgets | Progression | not started | — | Content later |

## C. Gameplay systems

| Original feature | Original source | Unreal implementation | Dependencies | Status | Test results | Remaining work |
|------------------|-----------------|----------------------|--------------|--------|--------------|----------------|
| Third-person move/camera | `engine.js` | TP Character + SpringArm (template) | UE project | not started | — | M3 |
| Character collision | `engine.js` / realism | Capsule + collision profiles | Character | not started | — | M3–M4 |
| Animations | procedural `humans.js` | AnimBP + licensed clips | Mesh | not started | — | Acquire assets |
| Drivable vehicle | `city.js` traffic car enter/exit | Chaos Vehicle BP | M4 level | not started | — | M5 |
| Weapons / combat | `engine.js`, `catalog.js` | Weapon actors + HITSCAN/projectile | Character | not started | — | M7 |
| Enemy AI | `engine.js` bots | AIController + BT | NavMesh | not started | — | M7 |
| Phone mission loop | `missionController.js` | PhoneManager + UMG phone | Open world | not started | — | M6 exact 10 steps |
| Mission objectives/markers | mission defs + engine HUD | Objective component + markers | Phone loop | not started | — | M6 |
| Rewards / progression | grantXp, cash/cp | Progression subsystem | Save | not started | — | M6/M9 |
| Police / wanted | (limited in prototype) | Wanted component | AI, world | not started | — | M9 |
| Pedestrians / traffic | `city.js`, `humans.js` | Crowd/traffic systems | City | not started | — | M8–M9 |
| Factions / reputation | catalogue + UI | Faction subsystem | Save | not started | — | M9 |
| Open-world city | `city.js`, `world.js`, districts | Streaming levels / World Partition | Assets | not started | — | M4 blockout → M8 |
| HUD / pause | `#hud`, `#pause` | `WBP_HUD`, `WBP_Pause` | Character | not started | — | Wire input |
| Multiplayer modes (local AI) | `engine.js` mode rules | Dedicated GameModes | Maps | not started | — | After M7 |
| Online multiplayer | none (by design) | Sessions / replication | Stable SP | not started | — | M10 |

## D. Phone → mission pipeline (exact)

| Step | Original | Unreal | Status |
|------|----------|--------|--------|
| 1 Enter world | Streets / open world start | Open World map travel | not started |
| 2 Contextual notice | NOTICE phase UI | Toast widget | not started |
| 3 Phone rings | RINGING + `audio.js` ring | Ringtone + anim | not started |
| 4 Incoming call UI bottom-left | phone call widget | `WBP_IncomingCall` anchored BL | not started |
| 5 Accept / decline | missionController handlers | Buttons → PhoneManager | not started |
| 6 Dialogue + subtitles | DIALOGUE phase | Dialogue widget + subtitle | not started |
| 7 Mission briefing | BRIEFING phase | `WBP_MissionBriefing` | not started |
| 8 Accept / postpone | accept / defer | Buttons; defer → cooldown | not started |
| 9 Objectives + markers | ACTIVE | Objective list + world markers | not started |
| 10 Complete → rewards | DEBRIEF + save | Debrief UI + SaveGame update | not started |

State machine source of truth: `src/missions/missionController.js`  
Phases: `IDLE → NOTICE → RINGING → DIALOGUE → BRIEFING → ACTIVE → DEBRIEF`

## E. Data / save

| Original feature | Original source | Unreal implementation | Dependencies | Status | Test results | Remaining work |
|------------------|-----------------|----------------------|--------------|--------|--------------|----------------|
| Default save v4 | `save.js` `defaultSave()` | `UWarzoneSaveGame` | — | planned | — | Mirror fields |
| Load/write localStorage | `loadSave` / `writeSave` | Slot save; never touch browser key | Converter | planned | — | Export tool |
| Mission records | `missions`, `streetJobs`, `campaignDone` | Maps in SaveGame | Mission IDs | planned | — | ID stability |
| Settings persistence | `settings` | Same | — | planned | — | — |

## F. Reusable media (import candidates)

| Asset | Path | Licence note | UE type | Status |
|-------|------|--------------|---------|--------|
| Lobby JPG | `public/lobby.jpg` | Unverified — project local | Texture2D | reusable pending licence |
| Splash JPG | `public/splash.jpg` | Unverified | Texture2D | reusable pending licence |
| Poster JPG | `public/poster.jpg` | Unverified | Texture2D | reusable pending licence |
| Theme MP3 | `public/audio/gmaesound.mp3` | Unverified | SoundWave | reusable pending licence |
| Character/vehicle GLTF | missing | Need licensed | SkeletalMesh / StaticMesh | blocked — acquire |

---

## Milestone gates

| Milestone | Checklist focus | Gate met? |
|-----------|-----------------|-----------|
| M1 Inspect / backup / plan / UE check | This doc + `MIGRATION_PLAN.md` | **Partial — UE not installed** |
| M2 Lobby UMG | Section A (+ brand tokens) | No |
| M3 Character | Movement/camera rows | No |
| M4 Test env | City blockout | No |
| M5 Vehicle | Vehicle row | No |
| M6 Phone loop | Section D all 10 | No |
| M7 Combat AI | Combat + AI | No |
| M8 City expand | Open world city | No |
| M9 Systems | Police/factions/missions | No |
| M10 Online | Multiplayer | No |
