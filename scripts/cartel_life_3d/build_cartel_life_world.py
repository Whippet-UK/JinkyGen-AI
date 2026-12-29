"""Build the CartelLife3D realistic zero-bake neighborhood map inside UE 5.9.

Features:
- Zero light baking (Force No Precomputed Lighting = true) for fast iteration & builds.
- Auto-imports CC0 1K PBR Color/Normal/Roughness textures from Content/CartelLife/Textures/
  (downloaded automatically by fetch_pbr_textures.py), with clean material fallback if offline.
- Moody street atmosphere: DirectionalLight (Movable), SkyAtmosphere, SkyLight (real-time),
  ExponentialHeightFog, PostProcessVolume, wet tarmac road, warm streetlamps, brick T1 Apartment,
  Alley Dead Drop, Street Exchange corner, T2 Downtown Laundromat, parked car silhouettes,
  NavMeshBoundsVolume, PlayerStart, and CL_Spawn_* marker actors bound by UCartelGameSubsystem.

Run headless (Windows):
  "D:\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe" ^
    "C:\\PanelForge\\storage\\jinky-projects\\CartelLife3D\\CartelLife3D.uproject" ^
    -ExecutePythonScript="C:/PanelForge/scripts/cartel_life_3d/build_cartel_life_world.py" ^
    -unattended -nop4 -nosplash -stdout -FullStdOutLogOutput
"""

from __future__ import annotations

import json
import os
import sys
import traceback
from pathlib import Path
from typing import Dict, Optional

try:
    import unreal  # type: ignore
except ImportError:
    unreal = None


def _log(msg: str) -> None:
    if unreal:
        unreal.log(f"[CartelLife3D] {msg}")
    else:
        print(f"[CartelLife3D] {msg}")


def _ensure_pbr_textures(project_dir: Path) -> Path:
    tex_root = project_dir / "Content" / "CartelLife" / "Textures"
    manifest = tex_root / "manifest.json"
    needs_fetch = True
    if manifest.exists():
        try:
            data = json.loads(manifest.read_text(encoding="utf-8"))
            if int(data.get("okCount", 0)) >= 6:
                needs_fetch = False
        except Exception:  # noqa: BLE001
            needs_fetch = True
    if needs_fetch:
        script_dir = Path(__file__).resolve().parent
        fetcher = script_dir / "fetch_pbr_textures.py"
        if fetcher.exists():
            _log("Running zero-manual-download CC0 PBR texture fetcher...")
            sys.path.insert(0, str(script_dir))
            try:
                import fetch_pbr_textures  # type: ignore
                fetch_pbr_textures.fetch_all(project_dir, force=False)
            except Exception as exc:  # noqa: BLE001
                _log(f"PBR fetcher skipped ({exc}); using procedural PBR materials.")
    return tex_root


def _import_texture(file_path: Path, dest_folder: str, is_normal: bool = False):
    if not file_path.exists():
        return None
    asset_name = f"T_{file_path.stem}"
    full_path = f"{dest_folder}/{asset_name}"
    if unreal.EditorAssetLibrary.does_asset_exist(full_path):
        return unreal.EditorAssetLibrary.load_asset(full_path)

    task = unreal.AssetImportTask()
    task.filename = str(file_path)
    task.destination_path = dest_folder
    task.destination_name = asset_name
    task.replace_existing = True
    task.automated = True
    task.save = True
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])

    tex = unreal.EditorAssetLibrary.load_asset(full_path)
    if tex and is_normal:
        tex.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_NORMALMAP)
        tex.set_editor_property("srgb", False)
        unreal.EditorAssetLibrary.save_loaded_asset(tex)
    return tex


def _make_pbr_material(
    mat_name: str,
    dest_folder: str,
    tex_dir: Path,
    mat_key: str,
    fallback_rgb: tuple,
    roughness_val: float = 0.65,
    metallic_val: float = 0.05,
    tile_scale: float = 2.0,
):
    full_path = f"{dest_folder}/{mat_name}"
    if unreal.EditorAssetLibrary.does_asset_exist(full_path):
        return unreal.EditorAssetLibrary.load_asset(full_path)

    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    mat = asset_tools.create_asset(mat_name, dest_folder, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        return None

    mat_edit = unreal.MaterialEditingLibrary
    mat_edit.delete_all_material_expressions(mat)

    tex_color = _import_texture(tex_dir / f"{mat_key}_color.jpg", f"{dest_folder}/Tex", False)
    tex_norm = _import_texture(tex_dir / f"{mat_key}_normal.jpg", f"{dest_folder}/Tex", True)
    tex_rough = _import_texture(tex_dir / f"{mat_key}_roughness.jpg", f"{dest_folder}/Tex", False)

    if tex_color:
        uv = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureCoordinate, -640, -120)
        uv.set_editor_property("u_tiling", tile_scale)
        uv.set_editor_property("v_tiling", tile_scale)

        c_node = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -340, -240)
        c_node.set_editor_property("texture", tex_color)
        mat_edit.connect_material_expressions(uv, "", c_node, "UVs")
        mat_edit.connect_material_property(c_node, "RGB", unreal.MaterialProperty.MP_BASE_COLOR)

        if tex_norm:
            n_node = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -340, 80)
            n_node.set_editor_property("texture", tex_norm)
            n_node.set_editor_property("sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
            mat_edit.connect_material_expressions(uv, "", n_node, "UVs")
            mat_edit.connect_material_property(n_node, "RGB", unreal.MaterialProperty.MP_NORMAL)

        if tex_rough:
            r_node = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -340, 320)
            r_node.set_editor_property("texture", tex_rough)
            r_node.set_editor_property("sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
            mat_edit.connect_material_expressions(uv, "", r_node, "UVs")
            mat_edit.connect_material_property(r_node, "R", unreal.MaterialProperty.MP_ROUGHNESS)
        else:
            r_const = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant, -220, 320)
            r_const.set_editor_property("r", roughness_val)
            mat_edit.connect_material_property(r_const, "", unreal.MaterialProperty.MP_ROUGHNESS)
    else:
        col = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -300, -180)
        col.set_editor_property("constant", unreal.LinearColor(fallback_rgb[0], fallback_rgb[1], fallback_rgb[2], 1.0))
        mat_edit.connect_material_property(col, "", unreal.MaterialProperty.MP_BASE_COLOR)
        r_const = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant, -300, 120)
        r_const.set_editor_property("r", roughness_val)
        mat_edit.connect_material_property(r_const, "", unreal.MaterialProperty.MP_ROUGHNESS)

    m_const = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant, -300, 260)
    m_const.set_editor_property("r", metallic_val)
    mat_edit.connect_material_property(m_const, "", unreal.MaterialProperty.MP_METALLIC)

    mat_edit.recompile_material(mat)
    unreal.EditorAssetLibrary.save_loaded_asset(mat)
    return mat


def _spawn_box(
    actor_sub,
    cube_mesh,
    name: str,
    loc: tuple,
    scale: tuple,
    mat=None,
    tag: Optional[str] = None,
):
    actor = actor_sub.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*loc), unreal.Rotator(0, 0, 0))
    actor.set_actor_label(name)
    if tag:
        actor.tags.append(unreal.Name(tag))
    comp = actor.static_mesh_component
    comp.set_mobility(unreal.ComponentMobility.MOVABLE)
    comp.set_static_mesh(cube_mesh)
    actor.set_actor_scale3d(unreal.Vector(*scale))
    if mat:
        comp.set_material(0, mat)
    return actor


def _spawn_marker(actor_sub, tag_name: str, loc: tuple) -> None:
    actor = actor_sub.spawn_actor_from_class(unreal.TargetPoint, unreal.Vector(*loc), unreal.Rotator(0, 0, 0))
    actor.set_actor_label(tag_name)
    actor.tags.append(unreal.Name(tag_name))


def _spawn_point_light(actor_sub, label: str, loc: tuple, rgb: tuple, intensity: float, radius: float) -> None:
    light = actor_sub.spawn_actor_from_class(unreal.PointLight, unreal.Vector(*loc), unreal.Rotator(0, 0, 0))
    light.set_actor_label(label)
    comp = light.point_light_component
    comp.set_mobility(unreal.ComponentMobility.MOVABLE)
    comp.set_light_color(unreal.LinearColor(rgb[0], rgb[1], rgb[2], 1.0))
    comp.set_intensity(intensity)
    comp.set_attenuation_radius(radius)
    comp.set_cast_shadows(False)


def _safe_set_prop(obj, prop_name: str, value) -> None:
    if obj is None:
        return
    try:
        obj.set_editor_property(prop_name, value)
    except Exception as exc:  # noqa: BLE001
        _log(f"Skipping optional property '{prop_name}' ({exc})")


def _write_result(project_dir: Path, payload: dict) -> None:
    try:
        logs_dir = project_dir / "Saved" / "Logs"
        logs_dir.mkdir(parents=True, exist_ok=True)
        (logs_dir / "CartelLife_MapBuild_Result.json").write_text(
            json.dumps(payload, indent=2),
            encoding="utf-8",
        )
    except Exception as exc:  # noqa: BLE001
        _log(f"Could not write CartelLife_MapBuild_Result.json ({exc})")


def build_world() -> None:
    if unreal is None:
        print("This script must be executed inside Unreal Engine 5.9 Python (UnrealEditor-Cmd.exe).")
        return

    project_dir = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()))
    _log(f"Starting PBR map build in {project_dir}")
    tex_root = _ensure_pbr_textures(project_dir)

    mat_folder = "/Game/CartelLife/Materials"
    map_path = "/Game/Maps/L_CartelBlock_Main"
    unreal.EditorAssetLibrary.make_directory("/Game/Maps")
    unreal.EditorAssetLibrary.make_directory(mat_folder)

    level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    if level_sub is None or actor_sub is None:
        raise RuntimeError(
            "LevelEditorSubsystem/EditorActorSubsystem unavailable. "
            "Launch with -ExecutePythonScript=... instead of -run=pythonscript."
        )

    created = level_sub.new_level(map_path)
    _log(f"new_level({map_path}) -> {created}")
    world = None
    try:
        ue_sub = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
        if ue_sub:
            world = ue_sub.get_editor_world()
    except Exception:  # noqa: BLE001
        world = None
    if world is None:
        try:
            world = unreal.EditorLevelLibrary.get_editor_world()
        except Exception:  # noqa: BLE001
            world = None
    if world:
        ws = world.get_world_settings()
        _safe_set_prop(ws, "force_no_precomputed_lighting", True)

    cube_mesh = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cube.Cube")
    if cube_mesh is None:
        raise RuntimeError("Could not load /Engine/BasicShapes/Cube.Cube")

    mats: Dict[str, object] = {
        "asphalt": _make_pbr_material("M_AsphaltWet", mat_folder, tex_root / "asphalt", "asphalt", (0.08, 0.085, 0.10), 0.30, 0.08, 8.0),
        "concrete": _make_pbr_material("M_SidewalkConcrete", mat_folder, tex_root / "concrete", "concrete", (0.28, 0.28, 0.29), 0.72, 0.02, 5.0),
        "brick": _make_pbr_material("M_StreetBrick", mat_folder, tex_root / "brick", "brick", (0.34, 0.20, 0.15), 0.85, 0.02, 3.0),
        "tile": _make_pbr_material("M_LaundromatTile", mat_folder, tex_root / "tile", "tile", (0.30, 0.36, 0.42), 0.48, 0.05, 3.0),
        "wood": _make_pbr_material("M_ApartmentWood", mat_folder, tex_root / "wood_floor", "wood_floor", (0.26, 0.19, 0.13), 0.62, 0.02, 3.0),
        "plaster": _make_pbr_material("M_DarkTrim", mat_folder, tex_root / "plaster", "plaster", (0.14, 0.15, 0.17), 0.78, 0.08, 2.0),
    }

    # Lighting & atmosphere (dynamic, zero bake)
    sun = actor_sub.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 1200), unreal.Rotator(-36, 32, 0))
    if sun:
        sun.set_actor_label("CL_SunLight")
        sun.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        sun.light_component.set_intensity(6.5)

    actor_sub.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    sky = actor_sub.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 400), unreal.Rotator(0, 0, 0))
    if sky:
        sky.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        _safe_set_prop(sky.light_component, "real_time_capture", True)

    fog = actor_sub.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    if fog and hasattr(fog, "component"):
        _safe_set_prop(fog.component, "fog_density", 0.012)
        _safe_set_prop(fog.component, "volumetric_fog", False)

    ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    if ppv:
        _safe_set_prop(ppv, "unbound", True)

    # Ground, wet street, raised curbs, sidewalks, road markings & crosswalk
    _spawn_box(actor_sub, cube_mesh, "Ground_Base", (220, 80, -20), (46, 44, 0.4), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Road_WetAsphalt", (450, 80, -14), (5.2, 36, 0.28), mats["asphalt"])
    _spawn_box(actor_sub, cube_mesh, "Curb_West", (190, 80, 4), (0.32, 36, 0.16), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Curb_East", (710, 80, 4), (0.32, 36, 0.16), mats["concrete"])
    for idx in range(-6, 7):
        _spawn_box(actor_sub, cube_mesh, f"Road_Stripe_{idx}", (450, idx * 220, 0.5), (0.14, 1.1, 0.02), mats["plaster"])
    for idx in range(-3, 4):
        _spawn_box(actor_sub, cube_mesh, f"Crosswalk_{idx}", (265 + (idx + 3) * 62, 0, 0.5), (0.38, 2.2, 0.02), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Apartment_Floor", (-550, 0, -12), (8.5, 9.5, 0.25), mats["wood"])
    _spawn_box(actor_sub, cube_mesh, "Laundromat_Floor", (1040, 0, -12), (6.2, 7.6, 0.25), mats["tile"])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_Floor", (1170, 990, -12), (6.0, 5.6, 0.25), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_Floor", (-600, 1110, -12), (9.0, 7.0, 0.25), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Mansion_Floor", (-600, -1000, -12), (9.0, 6.4, 0.25), mats["wood"])

    # T1 Apartment (matches ACartelCharacter::IsInsideApartment: X [-950, -150], Y [-450, 450])
    _spawn_box(actor_sub, cube_mesh, "Apt_BackWall", (-950, 0, 160), (0.35, 9.2, 3.2), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Apt_LeftWall", (-550, -450, 160), (8.2, 0.35, 3.2), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Apt_RightWall", (-550, 450, 160), (8.2, 0.35, 3.2), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Apt_FrontLeft", (-150, -290, 160), (0.35, 3.2, 3.2), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Apt_FrontRight", (-150, 290, 160), (0.35, 3.2, 3.2), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Apt_DoorHeader", (-150, 0, 285), (0.38, 2.8, 0.7), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Apt_Awning", (-112, 0, 260), (0.75, 3.2, 0.12), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Apt_WindowTrim_L", (-132, -290, 165), (0.08, 1.4, 1.1), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Apt_WindowTrim_R", (-132, 290, 165), (0.08, 1.4, 1.1), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Apt_Roof", (-550, 0, 330), (8.6, 9.6, 0.28), mats["plaster"])

    # T2 Downtown Laundromat
    _spawn_box(actor_sub, cube_mesh, "Laundro_BackWall", (1340, 0, 175), (0.35, 7.6, 3.5), mats["tile"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_LeftWall", (1040, -380, 175), (6.2, 0.35, 3.5), mats["tile"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_RightWall", (1040, 380, 175), (6.2, 0.35, 3.5), mats["tile"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_FrontLeft", (740, -260, 175), (0.35, 2.4, 3.5), mats["tile"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_FrontRight", (740, 260, 175), (0.35, 2.4, 3.5), mats["tile"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_Fascia", (740, 0, 300), (0.45, 3.0, 0.85), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_Awning", (702, 0, 268), (0.72, 3.8, 0.14), mats["tile"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_WindowTrim_L", (722, -260, 165), (0.08, 1.35, 1.2), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_WindowTrim_R", (722, 260, 165), (0.08, 1.35, 1.2), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Laundro_Roof", (1040, 0, 355), (6.5, 8.0, 0.25), mats["plaster"])

    # T3 Suburban Grow House (X [880, 1460], Y [720, 1260], South doorway X [960, 1140])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_BackWall", (1170, 1260, 165), (5.9, 0.35, 3.3), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_WestWall", (880, 990, 165), (0.35, 5.5, 3.3), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_EastWall", (1460, 990, 165), (0.35, 5.5, 3.3), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_SouthLeft", (920, 720, 165), (0.85, 0.35, 3.3), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_SouthRight", (1300, 720, 165), (3.2, 0.35, 3.3), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_DoorHeader", (1050, 720, 285), (1.85, 0.42, 0.7), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "GrowHouse_Roof", (1170, 990, 338), (6.2, 5.8, 0.26), mats["plaster"])

    # T4 Distribution Warehouse (X [-1050, -150], Y [760, 1460], East doorway Y [980, 1220])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_BackWall", (-1050, 1110, 190), (0.35, 7.1, 3.8), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_SouthWall", (-600, 760, 190), (9.0, 0.35, 3.8), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_NorthWall", (-600, 1460, 190), (9.0, 0.35, 3.8), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_FrontSouth", (-150, 870, 190), (0.35, 2.2, 3.8), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_FrontNorth", (-150, 1340, 190), (0.35, 2.4, 3.8), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_DoorHeader", (-150, 1100, 325), (0.42, 2.5, 0.8), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Warehouse_Roof", (-600, 1110, 390), (9.3, 7.3, 0.28), mats["plaster"])

    # T5 Fortified Hillside Mansion (X [-1050, -150], Y [-1320, -680], East doorway Y [-1120, -880])
    _spawn_box(actor_sub, cube_mesh, "Mansion_BackWall", (-1050, -1000, 200), (0.35, 6.5, 4.0), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Mansion_SouthWall", (-600, -1320, 200), (9.0, 0.35, 4.0), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Mansion_NorthWall", (-600, -680, 200), (9.0, 0.35, 4.0), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Mansion_FrontSouth", (-150, -1220, 200), (0.35, 2.0, 4.0), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Mansion_FrontNorth", (-150, -780, 200), (0.35, 2.0, 4.0), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Mansion_DoorHeader", (-150, -1000, 340), (0.45, 2.5, 0.85), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Mansion_Roof", (-600, -1000, 405), (9.4, 6.8, 0.30), mats["plaster"])

    # Alley (shifted east to avoid overlapping T5 Mansion), parked vehicles & streetlamp assemblies
    _spawn_box(actor_sub, cube_mesh, "Alley_BackWall", (360, -960, 160), (3.6, 0.4, 3.2), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Alley_SideWall", (540, -760, 120), (0.4, 4.0, 2.4), mats["brick"])

    # Parked sedan & delivery van silhouettes
    _spawn_box(actor_sub, cube_mesh, "Vehicle_Sedan_Body", (285, -380, 44), (1.75, 3.9, 0.72), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "Vehicle_Sedan_Cabin", (285, -390, 102), (1.52, 2.1, 0.56), mats["asphalt"])
    _spawn_box(actor_sub, cube_mesh, "Vehicle_Van_Body", (615, 520, 70), (1.9, 4.4, 1.32), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Vehicle_Van_Hood", (615, 315, 56), (1.85, 1.0, 0.82), mats["plaster"])

    # Streetlamp poles, horizontal arms & bulb housings
    _spawn_box(actor_sub, cube_mesh, "StreetLamp_Pole_A", (180, -560, 180), (0.14, 0.14, 3.6), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "StreetLamp_Arm_A", (220, -560, 355), (0.95, 0.10, 0.10), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "StreetLamp_Bulb_A", (262, -560, 344), (0.24, 0.18, 0.10), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "StreetLamp_Pole_B", (180, 560, 180), (0.14, 0.14, 3.6), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "StreetLamp_Arm_B", (220, 560, 355), (0.95, 0.10, 0.10), mats["plaster"])
    _spawn_box(actor_sub, cube_mesh, "StreetLamp_Bulb_B", (262, 560, 344), (0.24, 0.18, 0.10), mats["concrete"])

    # Warm practical lighting
    _spawn_point_light(actor_sub, "Lamp_Apartment", (-550, 0, 270), (1.0, 0.82, 0.55), 1900.0, 950.0)
    _spawn_point_light(actor_sub, "Lamp_Laundromat", (1040, 0, 280), (0.65, 0.88, 1.0), 2600.0, 1100.0)
    _spawn_point_light(actor_sub, "Lamp_GrowHouse", (1170, 990, 280), (0.74, 0.38, 1.0), 2400.0, 1050.0)
    _spawn_point_light(actor_sub, "Lamp_Warehouse", (-600, 1110, 320), (1.0, 0.86, 0.62), 2800.0, 1300.0)
    _spawn_point_light(actor_sub, "Lamp_Mansion", (-600, -1000, 330), (1.0, 0.84, 0.42), 3200.0, 1350.0)
    _spawn_point_light(actor_sub, "Lamp_Alley", (180, -540, 310), (1.0, 0.72, 0.34), 2400.0, 1050.0)
    _spawn_point_light(actor_sub, "Lamp_Exchange", (180, 520, 310), (1.0, 0.72, 0.34), 2400.0, 1050.0)
    _spawn_point_light(actor_sub, "Lamp_Street", (450, 0, 440), (1.0, 0.76, 0.44), 3200.0, 1400.0)

    # PlayerStart inside Apartment
    ps = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-520, 0, 108), unreal.Rotator(0, 0, 0))
    if ps:
        ps.set_actor_label("CL_PlayerStart")

    # Spawn markers consumed automatically by UCartelGameSubsystem
    _spawn_marker(actor_sub, "CL_Spawn_PackingTable", (-780, -220, 0))
    _spawn_marker(actor_sub, "CL_Spawn_MixingTable", (-760, 80, 0))
    _spawn_marker(actor_sub, "CL_Spawn_ApartmentBed", (-800, 220, 0))
    _spawn_marker(actor_sub, "CL_Spawn_DeadDrop", (260, -680, 0))
    _spawn_marker(actor_sub, "CL_Spawn_StreetExchange", (180, 520, 0))
    _spawn_marker(actor_sub, "CL_Spawn_LaundromatSign", (760, 180, 0))
    _spawn_marker(actor_sub, "CL_Spawn_LaundromatCounter", (1040, 0, 0))
    _spawn_marker(actor_sub, "CL_Spawn_GrowHouseSign", (1040, 760, 0))
    _spawn_marker(actor_sub, "CL_Spawn_GrowHouseRack", (1260, 980, 0))
    _spawn_marker(actor_sub, "CL_Spawn_WarehouseSign", (-200, 920, 0))
    _spawn_marker(actor_sub, "CL_Spawn_WarehouseRack", (-780, 1120, 0))
    _spawn_marker(actor_sub, "CL_Spawn_MansionSign", (-200, -820, 0))
    _spawn_marker(actor_sub, "CL_Spawn_VaultDesk", (-760, -1000, 0))
    _spawn_marker(actor_sub, "CL_Spawn_TurfAlley", (40, -720, 0))
    _spawn_marker(actor_sub, "CL_Spawn_TurfNorth", (40, 1120, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_Laundromat", (1160, -190, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_House", (-340, -280, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_GrowHouse", (1080, 1080, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_Warehouse", (-420, 1260, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_Mansion", (-420, -1160, 0))
    _spawn_marker(actor_sub, "CL_Spawn_Dumpster_Alley", (80, -490, 0))
    _spawn_marker(actor_sub, "CL_Spawn_Dumpster_North", (80, 740, 0))
    _spawn_marker(actor_sub, "CL_Spawn_PlayerCar", (410, -120, 2))

    # NavMesh bounds covering all T1-T5 hubs & Turf markers
    nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(200, 70, 140), unreal.Rotator(0, 0, 0))
    if nav:
        nav.set_actor_label("CL_NavMeshBounds")
        nav.set_actor_scale3d(unreal.Vector(36, 36, 7))

    saved_level = level_sub.save_current_level()
    unreal.EditorAssetLibrary.save_directory("/Game/CartelLife", only_if_is_dirty=False, recursive=True)
    umap_file = project_dir / "Content" / "Maps" / "L_CartelBlock_Main.umap"
    map_exists = umap_file.exists()
    _log(f"save_current_level() -> {saved_level}, exists={map_exists}, path={umap_file}")
    if not map_exists:
        raise RuntimeError(f"Level save completed but {umap_file} does not exist.")
    _write_result(project_dir, {"ok": True, "mapPath": map_path, "mapExists": True, "umapFile": str(umap_file)})
    _log(f"Saved realistic zero-bake map: {map_path}")


if __name__ == "__main__":
    _proj_dir: Optional[Path] = None
    try:
        if unreal is not None:
            _proj_dir = Path(unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir()))
        build_world()
    except Exception as _exc:  # noqa: BLE001
        _tb = traceback.format_exc()
        if unreal is not None:
            unreal.log_error(f"[CartelLife3D] Map build failed: {_exc}\n{_tb}")
        else:
            print(f"[CartelLife3D] Map build failed: {_exc}\n{_tb}", file=sys.stderr)
        if _proj_dir is not None:
            _write_result(_proj_dir, {"ok": False, "mapExists": False, "error": str(_exc), "traceback": _tb[-2000:]})
        raise
    finally:
        if unreal is not None and os.environ.get("CL_AUTO_QUIT") == "1":
            try:
                _log("CL_AUTO_QUIT=1 — closing headless Unreal Editor cleanly.")
                unreal.SystemLibrary.quit_editor()
            except Exception as _quit_exc:  # noqa: BLE001
                unreal.log_warning(f"[CartelLife3D] quit_editor warning: {_quit_exc}")
