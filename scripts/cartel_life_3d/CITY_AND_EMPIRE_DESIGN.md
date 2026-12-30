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
- **`v1.6.442`**: Wanted Stars (1–5), Corrupt Cop (`Sgt. Morales`), Dynamic Market Demand Spikes (+35%), Cartel Diplomacy truces, Street Errands, Auto-Save & Fast Travel Signposts, and realistic bottom-right mobile smartphone UI (`[Tab]` / `[P]`).
- **`v1.6.443` (Current)**: Reference-inspired HUD overhaul (gold emblem, green/gold cash tiles, 8-segment Heat meter, rounded nav pills `PROPERTIES`/`RECRUITS`/`ROUTES`/`TURF WARS`, bottom-right quick tiles, **max-3 proximity recruit cards**), **7 citizen wealth tiers (`Destitute → Tycoon`, `$0` possible on broke targets)** with full stats/skills, **hiring requirements & executive job gating**, **takeover plots with surviving enemy recruit transfers**, and **endless rival wave spawning + counter-raids**.
- **`v1.6.444` (Next)**: Dedicated spacious **`L_CartelCity_Main`** + travelable **`L_Cartel_Warehouses` / `L_Cartel_Mansion` / `L_Cartel_Airport`** maps built around the plots using `Downtown_West` modular assets.

## 8. Citizen Tiers, Endless Turf Wars & Gameplay/Map Suggestions (`v1.6.443`)

### 8.1 Citizen Wealth Tiers, Stats & Tiered Job Gating
- **7 wealth tiers**: `Destitute` (`$0` rob possible), `Poor` (`$0–$35`), `WorkingClass` (`$15–$120`), `MiddleClass` (`$60–$380`), `Wealthy` (`$250–$1,200`), `Elite` (`$800–$3,800`), `Tycoon` (`$2,500–$9,500`).
- **Full stat sheet** on every citizen/recruit: `Level (1–15)`, `HP/MaxHP`, `Muscle`, `Stealth`, `Charisma`, `Protection`, `Weapons`/`WeaponTier (0–5)`, `Loyalty (0–100)`, `LogisticsSkill`, `FinanceSkill`, `StreetSkill`.
- **Anti-overstat gating**: hiring high-wealth citizens requires meeting `Reputation`, `Charisma`, `HomeTier`, and `Clean Cash` thresholds.
- **Wealth-gated roles**: `Wealthy`, `Elite`, and `Tycoon` recruits refuse low-tier `StreetRunner` / `WarehousePacker` work and only accept `BusinessExec`, `SyndicateBroker`, `Bodyguard`, or `PlotGuard`.

### 8.2 Gang Wars, Surviving Recruit Transfers & Endless Plot Loop
- **Takeover plots** (`Shopfront`, `Warehouse`, `Nightclub`, `Hideout`, `TechFront`) each hold garrison power, defense level, daily dirty income, wash bonus, recruit cap bonus, and stationed rival `Defenders`.
- Winning via **Attack (War)** or **Bribe Takeover** transfers plot ownership **and** surviving enemy defenders into your crew (marked `[CAPTURED]` at `45–62%` loyalty — boost loyalty or risk overnight defection).
- **Never run out of enemies or plots**:
  1. **Procedural Rival Wave Plots (`SpawnRivalWavePlot`)** automatically spawn escalated `Tier 1–5` rival fronts whenever fewer than 2 rival plots remain or every 3 days (up to 14 active plots).
  2. **Rival Counter-Raids** test under-defended owned plots overnight; losing a raid flips the plot back to rivals so territory stays dynamic.
  3. **Daily Citizen Refresh** continuously rotates fresh prospects (`Destitute → Tycoon`) into the street pool.

### 8.3 Proximity Recruit Cards (Zero Screen Clutter)
- Only **up to 3** nearest/bodyguard recruits appear as compact bottom-left portrait cards (`Name`, `Lv`, `Role`, `MSC`/`STL`/`CHR`/`LOY` mini bars).
- Additional crew roll into a clickable **`+X MORE CREW`** badge opening the scrollable **`RECRUITS`** drawer where you can inspect, assign roles, heal, boost loyalty, or fire an unlimited roster.

### 8.4 Extra Recommended Gameplay & Map Design Upgrades (Implemented in `v1.6.444`)
- **Dynamic Heat Districts** (`IMPLEMENTED`): independent heat for `MainCity`, `Warehouses`, `Mansion`, and `Airport` (cooling `-14` active / `-28` away overnight) with active district heat shown on the top HUD emblem and 4-district breakdown in `PROPERTIES` and `ROUTES`.
- **Physical Takeover Props & Banner Swap** (`IMPLEMENTED`): `CL_Banner_*` plot banners spawned across all maps dynamically recolor via `ApplyPlotBannerVisuals()` (emerald = Player, red = Rival, gold = Boss Stronghold).
- **Loyalty Missions & Informant Betrayals** (`IMPLEMENTED`): captured low-loyalty recruits (`<55%`) auto-flag `[TRUST QUEST]` (`CompleteLoyaltyMission` button in `RECRUITS`); ignoring them below `45%` risks overnight informant leaks (`+14%` district heat, `BetrayalEventsCount++`).
- **Defensible Upgrades & Turrets/Alarms** (`IMPLEMENTED`): `SecurityUpgradeLevel` (`0=Open`, `1=CCTV $900`, `2=Shutters $2,200`, `3=Turrets $4,200` Clean Cash) via `+Def` button in `TURF WARS`, slashing overnight counter-raid risk and resetting on plot loss.
- **Sightlines & Street Loops** (`IMPLEMENTED`): dedicated spacious 4-map world builder (`L_CartelCity_Main` 2-ring boulevard + clock tower + wide outer truck ring, `L_Cartel_Warehouses` + dock cranes, `L_Cartel_Mansion` + hilltop villa lighting, `L_Cartel_Airport` + striped runway + beacon tower), all registered in `DefaultGame.ini` `+MapsToCook` alongside `L_CartelBlock_Main`.
- **Named Rival Lieutenants & Multi-Stage Heists** (`IMPLEMENTED`): every 3rd procedural wave spawns a `[BOSS]` stronghold with a named Lieutenant, `Tycoon` defender, `2×` income/bribe, `1.5×` Dirty loot, `+$1,000 Clean`, and `+1 WeaponTier` (up to T5).
- **Bonus auto-added improvements (`v1.6.444`)**:
  - Auto-registration of all 5 maps in `DefaultGame.ini` `+MapsToCook` so `Package .exe` cooks every travelable district automatically.
  - Trophy counters (`BossesDefeatedCount`, `LoyaltyQuestsCompleted`, `BetrayalEventsCount`) surfaced in Empire Summary / Victory Stats and the `TURF WARS` drawer header.
  - Live current-district heat readout directly on the top HUD emblem + 4-district heat summary inside `PROPERTIES` and `ROUTES`.
  - One-click `Trust Quest` (in `RECRUITS`) and `+Def ($Cost)` (in `TURF WARS`) buttons.

### 8.5 Final Polish & External Asset Drop-In (`v1.6.445`)
- **Physical Plot Guard NPCs** (`IMPLEMENTED`): `SyncPlotGuardActors()` spawns active non-busted `PlotGuard` recruits outside owned plot/hub doorways (using `CL_Banner_*` anchors, snapped to ground via `SnapPointToGround`, idempotent zero duplicates, capped at 2 per plot / 12 total for crisp FPS) with custom `[E]` prompts showing `Level`, `Protection`, `WeaponTier`, and `Loyalty`.
- **Visual Clickable 4-District World Map** (`IMPLEMENTED`): `ROUTES` / `WORLD MAP` drawer now renders an interactive `2×2` color-coded heat map (`MainCity`, `Warehouses`, `Mansion`, `Airport`) with live heat bars, `[HERE]` / `[BOSS!]` badges, Owned/Rival plot counts, and 1-click `TRAVEL` buttons.
- **In-Drawer Property, Home, Vehicle & Weapon Quick-Buy** (`IMPLEMENTED`): scrollable `PROPERTIES` drawer includes 1-click purchase tiles for `Laundromat ($5k)`, `Grow House ($12k)`, `Warehouse ($28k)`, and `Mansion ($65k)` plus tier-upgrade cards for **Home (`Street → Hillside Mansion`)**, **Vehicle (`On Foot → Tour Coach 3.5x`)**, and **Weapon (`Fists → Rifle T5`)**.
- **Bonus auto-added improvements (`v1.6.445`)**: live stationed `Guards: X` count and a 1-click `Travel` button on every plot card inside `TURF WARS` so you can jump straight to a Boss Stronghold or raided district.
- **Optional External Audio Drop-In Paths** (`/Game/CartelLife/Audio/S_<HookName>` — already wired via `PlayCartelSfx()`):
  - `S_deal`, `S_wash`, `S_hide`, `S_mix`, `S_fail`, `S_upgrade`, `S_victory`.
- **Optional External Character/City Drop-In Guides**: see `MIXAMO_FAB_CHARACTER_SWAP.md` and `FAB_CITY_INTEGRATION_GUIDE.md`.
