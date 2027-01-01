# CartelLife3D v2 — Plot Buildings & Furnished Interiors Blender Pack (1-Shot)

Exports 10 standalone, idempotent, non-overlapping plot buildings with furnished interiors to:
`C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\Content\Models\` (with Desktop fallback).

## Included Plots
1. `01_room_motel` → `SM_CL_RoomMotel.glb` (Home T1)
2. `02_apartment_flat` → `SM_CL_ApartmentFlat.glb` (Home T2)
3. `03_suburban_house` → `SM_CL_SuburbanHouse.glb` (Home T3 + garage)
4. `04_laundromat_business` → `SM_CL_LaundromatBiz.glb` (Business)
5. `05_nightclub_front` → `SM_CL_NightclubFront.glb` (High-tier Business)
6. `06_warehouse_hall` → `SM_CL_WarehouseHall.glb` (Warehouse S/M/L base)
7. `07_vehicle_lot` → `SM_CL_VehicleLot.glb` (Car & Truck dealership lot)
8. `08_weapons_shop` → `SM_CL_WeaponsShop.glb` (Pawn & Arms shop)
9. `09_mansion_estate` → `SM_CL_MansionEstate.glb` (Fortified Hillside Mansion + pool)
10. `10_airport_hangar` → `SM_CL_AirportHangar.glb` (Airport Hangar + twin-prop plane)

## Run All 10 at Once (1-Shot)
- **Blender MCP `execute_file`**: `scripts/blender_cartel_plots/all_cartel_plots.json` (or `build_all_cartel_plots.py`)
- **Blender MCP `execute_file` (manifest subset)**:
  `{"path": "scripts/blender_cartel_plots/manifest.json", "props": ["01_room_motel", "04_laundromat_business"]}`
- **Single plot**: `scripts/blender_cartel_plots/01_room_motel.json`
- **CLI**: `blender --background --python scripts/blender_cartel_plots/build_all_cartel_plots.py`
