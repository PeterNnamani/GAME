# WARZONE UNDERWORLD — Design Bible

Source of truth for lobby structure, modes, operations, campaign, open world, maps, vehicles, and realism. The JS prototype catalogues and UI follow this document. Unreal Engine 5 is the target shipping engine; see [UE5_ARCHITECTURE.md](./UE5_ARCHITECTURE.md).

## Three pillars

1. **Competitive warfare** — Tactical multiplayer, specialised maps, team objectives, ranked progression.
2. **Story-driven operations** — Arrests, investigations, rescues, raids, intelligence recovery, military missions.
3. **Open-world freedom** — Driving, exploration, enterable buildings, faction encounters, living city.

**Hard rule:** Multiplayer matches are separate from the persistent open world. A player who wants Team Deathmatch must not enter the city first.

## Lobby structure

After the cinematic title screen, the main lobby exposes six primary experiences:

| Section | Purpose |
|---------|---------|
| Multiplayer | Competitive matches against other players (local AI in prototype). |
| Campaign | Story-driven single-player: *The Fall of Black Meridian*. |
| Open World | Explore the city, drive, encounter factions, take street activities. |
| Operations | Structured military missions, raids, rescues, arrests, investigations. |
| Co-op | Missions with friends against AI (local co-op in prototype). |
| Ranked | Competitive multiplayer with skill-based progression; reuses selected modes. |

Secondary pages: Characters, Weapons, Vehicles, Loadouts, Missions, Factions, Store, Settings.

Campaign, Operations, and Open World may share characters, weapons, locations, and progression; objectives and rules differ.

## Multiplayer modes

### Priority set (build first)

| Mode | Status target | Objective |
|------|---------------|-----------|
| Team Deathmatch | Playable | Score limit eliminations. |
| Domination | Playable | Capture and hold three objectives. |
| Search & Destroy | Playable | Plant or disarm a fictional device; limited lives. |
| Hardpoint | Playable | Control rotating zone. |
| Extraction | Playable | Secure objective and reach extract. |
| Convoy Assault | Scaffold → playable | Escort or intercept a moving convoy. |
| Infiltration | Scaffold → playable | Enter secured facility; complete objectives. |
| Hostage Rescue | Scaffold → playable | Rescue AI hostages; defenders stop rescue. |

### Later catalogue

Kill Confirmed, Headquarters, Territory War, Survival, Battle Royale, Gunfight, Arms Race.

**Do not implement all 15 simultaneously.** Ranked initially uses selected playable modes with competitive rules.

## Operations catalogue

Distinct from open-world street jobs. Fiction only: fictional contraband, organisations, locations.

| Operation | Gameplay focus |
|-----------|----------------|
| Cartel Compound Raid | Secure compound objectives. |
| Suspect Arrest | Identify, interact, detain — not mass eliminate. |
| Contraband Search | Find evidence and report. |
| Hostage Rescue | Escort hostages to safety. |
| Intelligence Recovery | Recover documents / digital evidence. |
| Vehicle Interception | Stop suspect vehicle. |
| Convoy Protection | Deliver friendly convoy. |
| Prisoner Transport | Protect high-value detainee transport. |
| Missing Officer | Find officer; resolve mission. |
| Safehouse Investigation | Gather clues; unlock next beat. |
| Drug Laboratory Discovery | Document and secure facility. |
| VIP Extraction | Escort informant to extract. |
| Urban Search | Find person or item. |
| Anti-Cartel Sweep | Clear and secure area. |
| Border Interception | Intercept criminal convoy. |
| Counterattack | Defend base until timer ends. |

### Suspect Arrest pipeline (signature)

1. Assignment → 2. Search area marker → 3. Travel → 4. Clues → 5. Identify suspect → 6. Initiate encounter → 7. Arrest interaction → 8. Debrief.

Outcomes: successful arrest, escape, or failure.

## Campaign — The Fall of Black Meridian

Black Meridian infiltrates the city’s transport, security, and commercial systems. The player is a joint task force operative.

| Ch | Title | Gameplay |
|----|-------|----------|
| 1 | First Contact | Tutorial, movement, first mission. |
| 2 | Broken Streets | Urban combat, civilian evacuation. |
| 3 | Missing Evidence | Investigation, evidence collection. |
| 4 | The Safehouse | Infiltration, CQB. |
| 5 | Black Convoy | Driving, interception, pursuit. |
| 6 | The Informant | Rescue and escort. |
| 7 | Inside the Network | Stealth, investigation, tactical combat. |
| 8 | City Under Siege | Large-scale urban operation. |
| 9 | The Betrayal | Story choices, branching objectives. |
| 10 | Underworld | Multi-stage finale with prior consequences. |

Chapters unlock in order.

## Open world — eight districts

| District | Identity |
|----------|----------|
| Meridian Downtown | Skyscrapers, financial district. |
| Old Quarter | Dense streets, markets, alleys (first playable detail). |
| Ironworks Industrial Zone | Factories, warehouses. |
| Blackwater Port | Docks, containers. |
| Crown Heights | Residential, estates. |
| Redline District | Garages, highways. |
| Frontier Outskirts | Highways, rural. |
| Sentinel Military Base | Training, briefings, depots. |

Living systems (traffic, pedestrians, factions, world events, consequences, exploration) are developed individually, then connected.

## Multiplayer maps (12)

Meridian Skyline, Blackwater Docks, Ironworks, Old Quarter, Redline Garage, Sentinel Training Ground, Crown Estate, Broken Bridge, Desert Relay, Metroline, Riverside Market, Nightfall District.

Map select must show: preview, name, district, description, supported modes, player count, duration, size, vehicles, indoor/outdoor, complexity.

## Vehicles

Categories: civilian cars, performance, SUVs, military transport, utility, motorcycles, helicopters (selected), heavy vehicles.

Initial build: one civilian car + one military vehicle with distinct handling.

## Buildings

Enterable types for missions: apartments, offices, warehouses, houses, garages, shops, hotels, police stations, military facilities, industrial plants. Not every building is enterable.

## Phone-call mission system

Reusable pipeline for campaign and open-world / operations:

`IDLE → NOTICE → RINGING → DIALOGUE → BRIEFING → ACTIVE → DEBRIEF`

- Optional calls may be declined or deferred.
- Campaign-critical calls can be mandatory.
- Debrief: outcome, rewards, evidence, district consequence stubs.

## Realism priorities

Character, combat, driving, world, mission, faction, and audio realism through consistent systems—not graphics alone.

## Development roadmap (summary)

1. Lobby design  
2. Character / camera / movement  
3. One urban district  
4. One car + driving mission  
5. Phone / dialogue / briefing  
6. One indoor mission + debrief  
7. TDM + Domination  
8. AI, weapons, combat, progression  
9. Expanded district / vehicles / factions  
10. More modes and maps  
11. Persistent open-world events  
12. Online multiplayer, ranked, packaging  

## Prototype status language

Use `playable` | `scaffold` | `planned` on catalogue entries. Never claim online matchmaking in the JS prototype.
