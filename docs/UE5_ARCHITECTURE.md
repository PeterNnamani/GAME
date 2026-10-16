# WARZONE UNDERWORLD — Unreal Engine 5 Architecture

Target architecture for migrating from the JavaScript / Three.js prototype. Organise into reusable systems; do not put all gameplay in one Blueprint or C++ class.

## System map

| System | Responsibility |
|--------|----------------|
| Game Instance | Persistent game-wide state and shared services (progression, catalogues, save). |
| Game Mode | Rules for the current experience (TDM, Domination, Operation, Streets). |
| Player Controller | Input, player commands, UI interaction. |
| Character Blueprint | Movement, animations, interactions (arrest, doors, evidence). |
| Vehicle Blueprint | Driving, collision, damage, camera, handling profiles. |
| Mission Manager | Mission state, objectives, progression, rewards, outcomes. |
| Phone Manager | Incoming calls, dialogue, accept / decline / defer. |
| UI Widgets | Lobby, map selection, mission briefing, HUD, menus. |
| World Manager | World events, district state, dynamic activities. |
| AI Controllers | Enemy, civilian, faction behaviour. |
| Save System | Progression, settings, inventory, mission records. |
| Multiplayer Framework | Sessions, replication, authoritative gameplay. |

## Mapping from the JS prototype

| JS module | UE5 counterpart |
|-----------|-----------------|
| `src/main.js` lobby / panels | Lobby Widget + Game Instance menus |
| `src/modes/index.js` | Data assets / DataTables for modes |
| `src/catalog/maps.js` | Map metadata assets + level soft refs |
| `src/catalog/districts.js` | World partition / level streaming labels |
| `src/missions/missionController.js` | Mission Manager + Phone Manager |
| `src/missions/operations.js` | Operation mission data assets |
| `src/missions/campaign.js` | Campaign chapter data + unlock graph |
| `src/engine.js` | Game Mode / Game State / Character |
| `src/city.js` / `src/world.js` | World Manager + streaming levels |
| `src/catalog.js` weapons / vehicles | Item / vehicle data assets |

## Experience separation

- **Multiplayer Game Modes** — discrete sessions; map travel via server travel / seamless travel.
- **Open World** — persistent level (or streamed districts); never required to start a TDM.
- **Operations / Campaign** — Mission Manager driven; may load mission sub-levels inside a district.

## Recommended template

Start from a Third Person template, then add:

1. Enhanced Input for character + vehicle.
2. Common UI / UMG for lobby and phone.
3. Gameplay Ability System only if combat complexity demands it later.
4. Chaos vehicles for driving; distinct handling curves per category.
5. AI Perception for hostiles / civilians; Behaviour Trees for faction roles.

## Roadmap phases (UE5)

| Phase | Deliverable |
|-------|-------------|
| 1 | Project opens; lobby matches prototype design. |
| 2 | Third-person character, camera, basic movement. |
| 3 | One small urban district with collision and navigation. |
| 4 | One drivable car and basic driving mission. |
| 5 | Reusable phone-call, dialogue, and mission-briefing system. |
| 6 | One complete indoor mission with objectives and debriefing. |
| 7 | Functional Team Deathmatch and Domination. |
| 8 | Enemy AI, weapons, combat, mission progression. |
| 9 | Expanded district, vehicle variety, faction interactions. |
| 10 | Additional multiplayer modes and maps. |
| 11 | Persistent open-world activities and dynamic events. |
| 12 | Online multiplayer, ranked progression, optimisation, packaging. |

## Catalogue rule

Map names, operations, and vehicles in data/UI are design entries until environments, assets, AI, and tests exist. Status flags: `playable`, `scaffold`, `planned`.
