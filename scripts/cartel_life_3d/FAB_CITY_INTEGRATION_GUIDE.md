# CartelLife3D — Fab City, Character & Car Drop-In Guide (`v1.6.434`)

CartelLife3D now **auto-loads real meshes** and **auto-adapts safe zones, driving bounds, teleports, and the minimap** to whatever map you drop its markers into. You do **not** need to edit any C++ code!

---

## 1. Free Official Epic / Fab Packs to Add
Open **Epic Games Launcher → Fab** (or `https://www.fab.com`), sign in, and click **Add to My Library** on:
1. **`Downtown West Modular Pack`** (city storefronts, brick/concrete buildings, sidewalks, streetlamps, props)
2. **`City Sample Vehicles`** (realistic sedan / van / car meshes)
3. **`City Sample Crowds`** (realistic human characters) — *or grab lighter FBXs from `mixamo.com`*
4. **`Game Animation Sample`** (free motion-captured idle/walk/sprint/crouch animations on the UE5 Mannequin)

> Tip: In **Epic Games Launcher → Unreal Engine → Library → Vault**, click **Add to Project** and pick `Cartellife3d` (if a pack asks for an older UE version, choose **Show All Projects** and pick `Cartellife3d`, or add to a temp project and **Right-click → Asset Actions → Migrate** into `C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\Content\`).

---

## 2. Auto-Swap Real Characters (No C++ Changes)
In UE 5.9 **Content Browser**:
1. Create folder: **`Content/CartelLife/Characters/`**
2. Copy/duplicate or rename your imported skeletal meshes into that folder with these exact names:
   - `SK_Player` — Player character (falls back to `SK_NPC`)
   - `SK_Buyer` — Street buyers (Marco, Nadia, Trev)
   - `SK_Police` — Patrolling officers
   - `SK_Rival` — Rival gang enforcers
   - `SK_Crew` — Hired crew workers (Kieran, Dante, Sasha)
   - `SK_NPC` — Optional catch-all fallback for any role missing a dedicated mesh
   - `ABP_CartelHuman` — Optional Animation Blueprint (for idle/walk/sprint playback)
3. Click **File → Save All**.
4. Next time you launch CartelLife3D, every matching character **automatically hides the placeholder cylinders** and renders your real skeletal mesh!

---

## 3. Auto-Swap the Drivable Street Sedan
1. Create folder: **`Content/CartelLife/Vehicles/`**
2. Copy or rename one car static mesh (e.g. from `City Sample Vehicles`) to:
   - `SM_PlayerCar`
3. Click **File → Save All**.
4. CartelLife3D automatically hides the primitive car boxes and renders your real car mesh when driving with **`[F]`**!

---

## 4. Play Inside the Real `Downtown West` City Map
1. Open `Cartellife3d.uproject` in Unreal Editor.
2. Open the main map inside `Downtown West` (e.g. **`Content/DowntownWest/Maps/...`**).
3. In **Edit → Project Settings → Maps & Modes**:
   - Set **Editor Startup Map** and **Game Default Map** to that `DowntownWest` map.
   - Keep **Default GameMode** set to **`CartelGameMode`**.
4. Place a **`TargetPoint`** (Place Actors → search `TargetPoint`) at each real doorway/alley you want to use, and in **Details → Actor → Tags**, add **one** exact tag per point:
   - `CL_Spawn_PackingTable`, `CL_Spawn_MixingTable`, `CL_Spawn_ApartmentBed` *(your Apartment safe zone automatically centers within 9.5 m of `ApartmentBed`!)*
   - `CL_Spawn_DeadDrop`, `CL_Spawn_StreetExchange`
   - `CL_Spawn_LaundromatSign`, `CL_Spawn_LaundromatCounter`
   - `CL_Spawn_GrowHouseSign`, `CL_Spawn_GrowHouseRack`
   - `CL_Spawn_WarehouseSign`, `CL_Spawn_WarehouseRack`
   - `CL_Spawn_MansionSign`, `CL_Spawn_VaultDesk`
   - `CL_Spawn_TurfAlley`, `CL_Spawn_TurfNorth`
   - `CL_Spawn_CashPallet_Laundromat`, `CL_Spawn_CashPallet_House`, `CL_Spawn_CashPallet_GrowHouse`, `CL_Spawn_CashPallet_Warehouse`, `CL_Spawn_CashPallet_Mansion`
   - `CL_Spawn_Dumpster_Alley`, `CL_Spawn_Dumpster_North`
   - `CL_Spawn_PlayerCar` *(parked flat on the asphalt road)*
5. Click **File → Save All**, then close Unreal Editor and click **Package .exe** inside JinkyGen AI!
   - Minimap bounds, car drive limits, safe zones, teleports, and exposure lock **all adjust automatically** to your marker positions.
