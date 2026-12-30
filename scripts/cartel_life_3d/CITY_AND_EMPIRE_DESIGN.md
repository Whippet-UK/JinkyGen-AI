# CartelLife3D v2 — Open City, Plot Buildings & Empire Design Blueprint

> Status: **User-approved direction (Option 2 — Blender 5.3.1 plot buildings & interiors + `Downtown_West` modular assets + spacious open city / multi-map architecture).**

## 1. Core Progression Loop (Rags to Riches)
1. **Start with nothing (`Street`)**: `$0 Dirty`, `$0 Clean`, `0 Raw`, `0 Bags`.
2. **Rob Pedestrians**: Approach roaming locals and press `[E]` to rob randomized `$20–$165 Clean Cash` (stat-based success/retaliation using `Stealth`, `Combat`, `Weapon`, and `Bodyguard`; spikes Heat & Suspicion).
3. **Buy from Local Dealer**: Spend cash at the roaming/corner **Local Dealer** (`Trey`) to buy starter merchandise (`Raw`).
4. **Sell to Pedestrians**: Carry packed bags and press `[E]` near pedestrians to sell directly for `Dirty Cash`.
5. **Wash at Local Launder**: Clean dirty cash at a street launder (high fee) until you can buy your first **Business**.
6. **Scale Up Businesses & Homes**: Bigger businesses wash more dirty cash/day at lower fees; better homes unlock bigger stashes, safety, and prestige.
7. **Hire Recruits & Expand**: Assign recruits to **Warehouse**, **Business**, **Streets**, or **Bodyguard** (follows player and adds combat power).
8. **Vehicles, Weapons & Airport**: Buy cars, vans, lorries, coaches, weapons, and eventually an **Airport Hangar + Plane** for high-payout overseas smuggling jobs.

## 2. All Plot Types & Building Interiors (Blender 5.3.1 + `Downtown_West` Trim)

| Category | Plots / Tiers | Exterior & Interior Design | Gameplay Effect |
| --- | --- | --- | --- |
| **Homes** | `Street` → `Room` → `Apartment` → `House` → `Mansion` | Alley mattress → tiny furnished motel room → 2-room brick flat → suburban 2-story home w/ garage → modern marble hillside mansion w/ vault & pool | Unlocks larger stash safety, sleep perks, and prestige |
| **Businesses (Cash Laundering)** | `Corner Kiosk`, `Laundromat`, `Car Wash`, `Nightclub`, `Tech Front` | Shopfront w/ signage, counter, back office, tiled/wood interiors, washers/bay/bar/servers | Higher daily clean-cash wash cap & lower laundering fee |
| **Warehouses (Recruit Capacity)** | `Small (+5)`, `Medium (+15)`, `Large (+50)` | Industrial brick/steel halls, wide rollup doors, pallet racks, forklifts, dispatch office | Increases max recruits (`+5` / `+15` / `+50`) & wholesale storage |
| **Vehicle Lots** | `Car Lot` + `Truck Lot` | Open fenced asphalt forecourt, sales cabin, display bays | Buy & park Cars/SUVs/Sports vs Vans/Lorries/Coaches/Trash Trucks |
| **Weapons Shop** | `Pawn & Arms` | Secure shuttered shop, glass display counters, steel wall racks | Stat-based weapons boosting robbery, fight, and turf outcomes |
| **Airport** | `Regional Airfield` | Runway apron, steel hangar, control booth, cargo pallets | Buy/store plane and launch high-reward overseas/abroad jobs |

## 3. Vehicles & Live City Traffic (`CitySampleVehicles`)
- **All discovered vehicle types** driven by AI along wide multi-lane roads: sedans, SUVs, vans, **lorries** (routing to warehouses!), **coaches/buses**, **trash collectors**, and **police cruisers**.
- **Stat-based vehicle ownership**:
  - Small car: high speed, low cargo (`1x` payout), discreet.
  - Van / SUV: balanced cargo (`1.5x`), medium heat.
  - Lorry / Truck: huge cargo (`3x` wholesale payout), slower, routes directly to owned warehouses.
  - Plane (Airport): unlocks overseas bulk jobs (`5x` payout, cooldown, high reward/risk).

## 4. Recruits, AI Rivals & Stat-Based Clashes
- **Single Patrol Cop** (`Officer Bell`) patrolling the entire city (keeping FPS crisp and encounters fair).
- **Recruit Roles**:
  - `Warehouse`: processes/packs raw goods overnight.
  - `Business`: boosts daily clean-cash wash efficiency.
  - `Streets`: auto-sells bags for passive dirty cash.
  - `Bodyguard`: walks with player and boosts combat power in fights/robberies.
- **Rival Dealers & Cartels**: AI dealers roam and hustle; stepping close triggers a **stat-based fight** (`Combat + Weapon + Bodyguard + Crew` vs `Rival Power`), awarding cash/merch or causing loss/heat/injury.

## 5. Multi-Map Spacious City Architecture (Smooth FPS!)
Because cramming 15+ full buildings into `Downtown_West`'s tiny demo plaza causes rooftops overlaps and lag:
1. **`L_CartelCity_Main`** *(built around our plots, reusing `Downtown_West` modular windows, doors, brick, awnings, lamps, curbs)*: wide 4-lane roads for traffic, flat open street lots (zero rooftop overlaps!), housing **Room, Apartment, House, Businesses, Car Lot, Truck Lot, Weapons Shop**.
2. **`L_Cartel_Warehouses`**: spacious industrial dockyard map hosting **Small / Medium / Large Warehouses** + lorry loading bays.
3. **`L_Cartel_Mansion`**: scenic hillside estate map hosting the **Mansion** & vault.
4. **`L_Cartel_Airport`**: open airfield & hangar map hosting the **Plane** and **Abroad Jobs** dispatch terminal.

## 6. Recommended Extra Features to Make It Really Fun
- **Wanted Stars (1–5)** escalating smoothly from minor street theft to cartel-level heat.
- **Corrupt Cop / Bribe Contact**: pay clean cash to wipe Heat or release a busted crew member.
- **Dynamic Market Demand Spikes**: daily random shortages (`+35%` payout on specific neighborhoods/strains).
- **Cartel Diplomacy**: truce bribes vs turf wars with rival factions.
- **Street Errands / Odd Jobs**: quick clean-cash side tasks (courier, lookout) for players who want a low-heat start before robbing pedestrians.
- **Persistent Auto-Save & Fast Travel Signposts**: smooth map travel between Main City, Warehouses, Mansion, and Airport.

## 7. Delivery Sequence
- **`v1.6.440`**: Graphics & Display Settings Menu (`[O]` / `Settings` button via `UGameUserSettings`), rooftop-safe ground placement, **1 patrol cop**, **start-from-nothing loop** (`Rob Pedestrian`, `Sell to Pedestrian`, `Local Dealer`, stat-based Rival clashes, random events, empire state fields).
- **`v1.6.441` (Current)**: Blender 5.3.1 1-shot **Plot Buildings & Interiors Pack** (`scripts/blender_cartel_plots/`: 10 furnished plots + bundle + manifest + README), **confirmed `CitySampleVehicles` fleet & live ambient traffic** (`vehicle06_Car`, `vehicle10_Bus`, `vehicle01_Van`, `vehicle04_Truck`, `vehicle08_Truck`, `vehicle11_Truck`, `vehicle05_Car`, `vehicle02_Car` police cruiser w/ flashing lightbar), and auto-import hook for `Content/Models/SM_CL_*.glb`.
- **`v1.6.442` (Next)**: Dedicated spacious **`L_CartelCity_Main`** + travelable **`L_Cartel_Warehouses` / `L_Cartel_Mansion` / `L_Cartel_Airport`** maps built around the plots using `Downtown_West` modular assets.
