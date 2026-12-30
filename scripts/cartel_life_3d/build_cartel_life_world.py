"""Build the CartelLife3D realistic multi-block zero-bake city district in UE 5.9.

v1.6.434 (Option A overhaul):
- Fixes UE 5.x MaterialExpressionTextureSample shader compile error that caused
  WorldGridMaterial white checkerboards (roughness maps now force sRGB=False).
- Locks PostProcessVolume exposure (no more blinding pastel white washout) and
  uses moody overcast urban lighting matching Drug Dealer Simulator's tone.
- Expands world from tiny 46m x 44m strip to a 220m x 220m multi-block district
  with main avenue, two cross streets, raised curbs, wide sidewalks, background
  city blocks, streetlamps, and T1-T5 hubs spaced so driving the car matters.
- Logs exact PBR material compile/import status into CartelLife_MapBuild_Result.json.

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
from typing import Dict, List, Optional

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
                _log(f"PBR fetcher skipped ({exc}); using dark procedural PBR materials.")
    return tex_root


def _safe_set_prop(obj, prop_name: str, value) -> bool:
    if obj is None:
        return False
    try:
        obj.set_editor_property(prop_name, value)
        return True
    except Exception as exc:  # noqa: BLE001
        _log(f"Skipping optional property '{prop_name}' ({exc})")
        return False


def _import_texture(file_path: Path, dest_folder: str, is_normal: bool = False, is_linear: bool = False):
    if not file_path.exists():
        return None
    asset_name = f"T_{file_path.stem}"
    full_path = f"{dest_folder}/{asset_name}"

    if unreal.EditorAssetLibrary.does_asset_exist(full_path):
        tex = unreal.EditorAssetLibrary.load_asset(full_path)
    else:
        task = unreal.AssetImportTask()
        task.filename = str(file_path)
        task.destination_path = dest_folder
        task.destination_name = asset_name
        task.replace_existing = True
        task.automated = True
        task.save = True
        unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        tex = unreal.EditorAssetLibrary.load_asset(full_path)

    if tex:
        changed = False
        if is_normal:
            _safe_set_prop(tex, "compression_settings", unreal.TextureCompressionSettings.TC_NORMALMAP)
            _safe_set_prop(tex, "srgb", False)
            changed = True
        elif is_linear:
            # CRITICAL UE 5.x fix: Roughness/Mask maps MUST have srgb=False before
            # sampling with SAMPLERTYPE_LINEAR_COLOR, otherwise the material fails
            # HLSL compilation and falls back to WorldGridMaterial checkerboard!
            _safe_set_prop(tex, "compression_settings", unreal.TextureCompressionSettings.TC_DEFAULT)
            _safe_set_prop(tex, "srgb", False)
            changed = True
        if changed:
            try:
                unreal.EditorAssetLibrary.save_loaded_asset(tex)
            except Exception:  # noqa: BLE001
                pass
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
    report: Optional[Dict[str, str]] = None,
):
    full_path = f"{dest_folder}/{mat_name}"
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()

    # Always recreate cleanly so broken cached materials from older builds get repaired
    if unreal.EditorAssetLibrary.does_asset_exist(full_path):
        mat = unreal.EditorAssetLibrary.load_asset(full_path)
    else:
        mat = asset_tools.create_asset(mat_name, dest_folder, unreal.Material, unreal.MaterialFactoryNew())
    if not mat:
        if report is not None:
            report[mat_name] = "create_failed"
        return None

    mat_edit = unreal.MaterialEditingLibrary
    mat_edit.delete_all_material_expressions(mat)

    tex_color = _import_texture(tex_dir / f"{mat_key}_color.jpg", f"{dest_folder}/Tex", False, False)
    tex_norm = _import_texture(tex_dir / f"{mat_key}_normal.jpg", f"{dest_folder}/Tex", True, True)
    tex_rough = _import_texture(tex_dir / f"{mat_key}_roughness.jpg", f"{dest_folder}/Tex", False, True)

    mode = "solid_dark_fallback"
    if tex_color:
        uv = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureCoordinate, -720, -120)
        _safe_set_prop(uv, "u_tiling", float(tile_scale))
        _safe_set_prop(uv, "v_tiling", float(tile_scale))

        c_node = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -420, -260)
        _safe_set_prop(c_node, "texture", tex_color)
        _safe_set_prop(c_node, "sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_COLOR)
        mat_edit.connect_material_expressions(uv, "", c_node, "UVs")
        # Slight darkening tint keeps urban textures grounded & never pastel
        tint = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -420, -40)
        _safe_set_prop(tint, "constant", unreal.LinearColor(0.68, 0.68, 0.70, 1.0))
        mul = mat_edit.create_material_expression(mat, unreal.MaterialExpressionMultiply, -180, -220)
        mat_edit.connect_material_expressions(c_node, "RGB", mul, "A")
        mat_edit.connect_material_expressions(tint, "", mul, "B")
        mat_edit.connect_material_property(mul, "", unreal.MaterialProperty.MP_BASE_COLOR)
        mode = "textured_color"

        if tex_norm:
            n_node = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -420, 140)
            _safe_set_prop(n_node, "texture", tex_norm)
            _safe_set_prop(n_node, "sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
            mat_edit.connect_material_expressions(uv, "", n_node, "UVs")
            mat_edit.connect_material_property(n_node, "RGB", unreal.MaterialProperty.MP_NORMAL)
            mode += "+normal"

        if tex_rough:
            # Force sampler_type LINEAR_COLOR only because srgb=False was explicitly saved above
            r_node = mat_edit.create_material_expression(mat, unreal.MaterialExpressionTextureSample, -420, 380)
            _safe_set_prop(r_node, "texture", tex_rough)
            _safe_set_prop(r_node, "sampler_type", unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
            mat_edit.connect_material_expressions(uv, "", r_node, "UVs")
            mat_edit.connect_material_property(r_node, "R", unreal.MaterialProperty.MP_ROUGHNESS)
            mode += "+rough"
        else:
            r_const = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant, -220, 380)
            _safe_set_prop(r_const, "r", float(roughness_val))
            mat_edit.connect_material_property(r_const, "", unreal.MaterialProperty.MP_ROUGHNESS)
    else:
        col = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant3Vector, -300, -180)
        _safe_set_prop(col, "constant", unreal.LinearColor(fallback_rgb[0], fallback_rgb[1], fallback_rgb[2], 1.0))
        mat_edit.connect_material_property(col, "", unreal.MaterialProperty.MP_BASE_COLOR)
        r_const = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant, -300, 120)
        _safe_set_prop(r_const, "r", float(roughness_val))
        mat_edit.connect_material_property(r_const, "", unreal.MaterialProperty.MP_ROUGHNESS)

    m_const = mat_edit.create_material_expression(mat, unreal.MaterialExpressionConstant, -220, 260)
    _safe_set_prop(m_const, "r", float(metallic_val))
    mat_edit.connect_material_property(m_const, "", unreal.MaterialProperty.MP_METALLIC)

    mat_edit.recompile_material(mat)
    unreal.EditorAssetLibrary.save_loaded_asset(mat)
    if report is not None:
        report[mat_name] = mode
    _log(f"Material {mat_name}: {mode}")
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


def _spawn_building_shell(
    actor_sub,
    cube_mesh,
    prefix: str,
    cx: float,
    cy: float,
    sx: float,
    sy: float,
    height: float,
    wall_mat,
    trim_mat,
    door_side: str = "east",
    door_width: float = 280.0,
    base_z: float = 0.0,
) -> None:
    """Spawn a clean hollow building shell with doorway on the specified side."""
    wall_t = 36.0
    z_mid = base_z + height * 0.5
    s_h = height / 100.0
    wt = wall_t / 100.0
    # Floor slightly above ground to avoid z-fighting
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Floor", (cx, cy, base_z - 4.0), (sx / 100.0, sy / 100.0, 0.24), trim_mat)
    # Roof slab
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Roof", (cx, cy, base_z + height + 14.0), ((sx + 60.0) / 100.0, (sy + 60.0) / 100.0, 0.28), trim_mat)

    hx = sx * 0.5
    hy = sy * 0.5
    dw = door_width
    door_h = 240.0
    hdr_h = max(height - door_h, 40.0)

    def solid_x(name, x, w_len):
        _spawn_box(actor_sub, cube_mesh, name, (x, cy, z_mid), (wt, w_len / 100.0, s_h), wall_mat)

    def solid_y(name, y, w_len):
        _spawn_box(actor_sub, cube_mesh, name, (cx, y, z_mid), (w_len / 100.0, wt, s_h), wall_mat)

    def door_x(name, x, outward_sign):
        side_len = (sy - dw) * 0.5
        if side_len > 20.0:
            _spawn_box(actor_sub, cube_mesh, f"{name}_L", (x, cy - (dw * 0.5 + side_len * 0.5), z_mid), (wt, side_len / 100.0, s_h), wall_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_R", (x, cy + (dw * 0.5 + side_len * 0.5), z_mid), (wt, side_len / 100.0, s_h), wall_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Header", (x, cy, base_z + door_h + hdr_h * 0.5), (wt + 0.06, dw / 100.0, hdr_h / 100.0), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Awning", (x + outward_sign * 56.0, cy, base_z + door_h + 12.0), (0.95, (dw + 110.0) / 100.0, 0.14), trim_mat)

    def door_y(name, y, outward_sign):
        side_len = (sx - dw) * 0.5
        if side_len > 20.0:
            _spawn_box(actor_sub, cube_mesh, f"{name}_L", (cx - (dw * 0.5 + side_len * 0.5), y, z_mid), (side_len / 100.0, wt, s_h), wall_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_R", (cx + (dw * 0.5 + side_len * 0.5), y, z_mid), (side_len / 100.0, wt, s_h), wall_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Header", (cx, y, base_z + door_h + hdr_h * 0.5), (dw / 100.0, wt + 0.06, hdr_h / 100.0), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Awning", (cx, y + outward_sign * 56.0, base_z + door_h + 12.0), ((dw + 110.0) / 100.0, 0.95, 0.14), trim_mat)

    # West wall (-X)
    if door_side == "west":
        door_x(f"{prefix}_WestDoor", cx - hx, -1.0)
    else:
        solid_x(f"{prefix}_WestWall", cx - hx, sy)
    # East wall (+X)
    if door_side == "east":
        door_x(f"{prefix}_EastDoor", cx + hx, 1.0)
    else:
        solid_x(f"{prefix}_EastWall", cx + hx, sy)
    # South wall (-Y)
    if door_side == "south":
        door_y(f"{prefix}_SouthDoor", cy - hy, -1.0)
    else:
        solid_y(f"{prefix}_SouthWall", cy - hy, sx)
    # North wall (+Y)
    if door_side == "north":
        door_y(f"{prefix}_NorthDoor", cy + hy, 1.0)
    else:
        solid_y(f"{prefix}_NorthWall", cy + hy, sx)


def _spawn_streetlamp(actor_sub, cube_mesh, label: str, x: float, y: float, arm_dir_x: float, mat_pole, mat_bulb) -> None:
    _spawn_box(actor_sub, cube_mesh, f"{label}_Pole", (x, y, 240.0), (0.16, 0.16, 4.8), mat_pole)
    _spawn_box(actor_sub, cube_mesh, f"{label}_Arm", (x + arm_dir_x * 65.0, y, 472.0), (1.35, 0.12, 0.12), mat_pole)
    _spawn_box(actor_sub, cube_mesh, f"{label}_Bulb", (x + arm_dir_x * 124.0, y, 458.0), (0.28, 0.20, 0.10), mat_bulb)
    _spawn_point_light(actor_sub, f"{label}_Light", (x + arm_dir_x * 124.0, y, 420.0), (1.0, 0.78, 0.48), 780.0, 1450.0)


def _ensure_always_cook_dirs(project_dir: Path) -> None:
    """Ensure dynamic C++ loaded CitySampleCrowd/Vehicles & Blender plot assets are cooked into Cartellife3d.exe!"""
    ini_path = project_dir / "Config" / "DefaultGame.ini"
    ini_path.parent.mkdir(parents=True, exist_ok=True)
    existing = ini_path.read_text(encoding="utf-8", errors="replace") if ini_path.exists() else ""
    wanted_dirs = [
        "/Game/CartelLife",
        "/Game/CitySampleCrowd/Character/Male",
        "/Game/CitySampleCrowd/Character/Anims",
    ]
    if (project_dir / "Content" / "Models").exists():
        wanted_dirs.append("/Game/Models")
    veh_root = project_dir / "Content" / "CitySampleVehicles"
    preferred_fleet = [
        "vehicle06_Car",    # Player starter sedan
        "vehicle01_Van",    # Cargo / supply van
        "vehicle02_Car",    # Police cruiser & sedan fallback
        "vehicle04_Truck",  # Freight lorry
        "vehicle05_Car",    # Civilian traffic sedan
        "vehicle08_Truck",  # Warehouse box truck
        "vehicle10_Bus",    # City coach / bus
        "vehicle11_Truck",  # Trash collector truck
    ]
    added_any_veh = False
    if veh_root.exists():
        for folder in preferred_fleet:
            if (veh_root / folder).is_dir():
                wanted_dirs.append(f"/Game/CitySampleVehicles/{folder}")
                added_any_veh = True
    if not added_any_veh:
        wanted_dirs.append("/Game/CitySampleVehicles/vehicle02_Car")
    missing_lines = []
    for d in wanted_dirs:
        line = f'+DirectoriesToAlwaysCook=(Path="{d}")'
        if d not in existing:
            missing_lines.append(line)
    if missing_lines:
        section = "[/Script/UnrealEd.ProjectPackagingSettings]"
        if section in existing:
            existing = existing.replace(section, section + "\n" + "\n".join(missing_lines), 1)
        else:
            existing = existing.rstrip() + "\n\n" + section + "\n" + "\n".join(missing_lines) + "\n"
        ini_path.write_text(existing, encoding="utf-8")
        _log(f"Added {len(missing_lines)} AlwaysCook asset folders to DefaultGame.ini")


def _try_import_blender_plot_glb(project_dir: Path, glb_filename: str, dest_folder: str = "/Game/Models"):
    """Auto-import an exported Blender plot .glb from Content/Models/ if present (returns StaticMesh or None)."""
    glb_path = project_dir / "Content" / "Models" / glb_filename
    if not glb_path.exists() or unreal is None:
        return None
    asset_name = glb_path.stem
    full_path = f"{dest_folder}/{asset_name}"
    if unreal.EditorAssetLibrary.does_asset_exist(full_path):
        obj = unreal.EditorAssetLibrary.load_asset(full_path)
        if obj is not None:
            return obj
    try:
        unreal.EditorAssetLibrary.make_directory(dest_folder)
        task = unreal.AssetImportTask()
        task.filename = str(glb_path)
        task.destination_path = dest_folder
        task.destination_name = asset_name
        task.replace_existing = True
        task.automated = True
        task.save = True
        unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        return unreal.EditorAssetLibrary.load_asset(full_path)
    except Exception as exc:  # noqa: BLE001
        _log(f"Optional Blender plot import skipped for {glb_filename}: {exc}")
        return None


def _find_downtown_west_materials(project_dir: Path) -> Dict[str, object]:
    """Reuse Downtown_West's real brick/concrete/wood/metal/plaster materials for our 5 plot buildings (zero extra cook!)."""
    out: Dict[str, object] = {}
    ar = unreal.AssetRegistryHelpers.get_asset_registry()
    assets = ar.get_assets_by_path("/Game/Downtown_West", recursive=True)
    keywords = {
        "brick": ["brick", "masonry"],
        "concrete": ["concrete", "stucco", "plaster"],
        "trim": ["trim", "metal", "iron", "dark", "roof", "asphalt"],
        "wood": ["wood", "plank", "board"],
        "tile": ["tile", "marble", "terrazzo"],
    }
    for data in assets:
        cls_name = str(data.asset_class_path.asset_name)
        if cls_name not in ("Material", "MaterialInstanceConstant"):
            continue
        name_l = str(data.asset_name).lower()
        pkg_l = str(data.package_name).lower()
        if "glass" in name_l or "decal" in name_l or "foliage" in pkg_l or "leaf" in name_l or "bark" in name_l:
            continue
        for slot, words in keywords.items():
            if slot in out:
                continue
            if any(w in name_l for w in words):
                obj = data.get_asset()
                if obj is not None:
                    out[slot] = obj
    # Fallbacks from existing CartelLife PBR materials or BasicShapeMaterial
    fallback_mat = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial")
    for slot, fb_name in (
        ("brick", "M_StreetBrick"),
        ("concrete", "M_SidewalkConcrete"),
        ("trim", "M_DarkTrim"),
        ("wood", "M_ApartmentWood"),
        ("tile", "M_LaundromatTile"),
    ):
        if slot not in out:
            local = unreal.EditorAssetLibrary.load_asset(f"/Game/CartelLife/Materials/{fb_name}.{fb_name}")
            out[slot] = local if local is not None else fallback_mat
    _log(f"Downtown_West plot materials resolved: { {k: str(v.get_name()) if v else None for k, v in out.items()} }")
    return out


def _trace_ground_z(world, x: float, y: float, ref_z: float, reject_above_delta: float = 180.0) -> Optional[float]:
    """Trace downward from just above street level so Downtown_West rooftops are NEVER selected as ground."""
    if world is None:
        return ref_z
    try:
        start = unreal.Vector(float(x), float(y), float(ref_z + 240.0))
        end = unreal.Vector(float(x), float(y), float(ref_z - 360.0))
        hit = unreal.SystemLibrary.line_trace_single(
            world,
            start,
            end,
            unreal.TraceTypeQuery.TRACE_TYPE_QUERY1,
            False,
            [],
            unreal.DrawDebugTrace.NONE,
            True,
        )
        if hit is not None:
            b_hit = False
            pt = None
            try:
                b_hit = bool(hit.to_tuple()[0])
                pt = hit.to_tuple()[4]
            except Exception:  # noqa: BLE001
                b_hit = bool(getattr(hit, "blocking_hit", False))
                pt = getattr(hit, "impact_point", None)
            if b_hit and pt is not None:
                hz = float(pt.z)
                if hz <= float(ref_z) + reject_above_delta:
                    return hz
                return None
    except Exception as exc:  # noqa: BLE001
        _log(f"Ground trace fallback at ({x:.0f},{y:.0f}): {exc}")
    return ref_z


def _find_street_level_spot(world, base_x: float, base_y: float, ref_z: float, label: str) -> tuple:
    """Nudge radially outward if a candidate coordinate lands on a building roof or elevated ledge."""
    z0 = _trace_ground_z(world, base_x, base_y, ref_z, 180.0)
    if z0 is not None:
        return base_x, base_y, z0
    for radius in (360.0, 720.0, 1100.0, 1500.0):
        for ang_deg in range(0, 360, 45):
            import math
            rad = math.radians(ang_deg)
            tx = base_x + math.cos(rad) * radius
            ty = base_y + math.sin(rad) * radius
            tz = _trace_ground_z(world, tx, ty, ref_z, 140.0)
            if tz is not None:
                _log(f"Nudged {label} off roof to street level ({tx:.0f}, {ty:.0f}, z={tz:.0f})")
                return tx, ty, tz
    _log(f"Warning: {label} kept fallback z={ref_z:.0f} (could not clear rooftop)")
    return base_x, base_y, ref_z


def _build_from_downtown_west(project_dir: Path, level_sub, actor_sub) -> bool:
    """If Downtown_West/Maps/Demo_Environment exists, clone it into L_CartelBlock_Main with 23 markers!"""
    src_umap = project_dir / "Content" / "Downtown_West" / "Maps" / "Demo_Environment.umap"
    if not src_umap.exists():
        return False

    map_path = "/Game/Maps/L_CartelBlock_Main"
    src_asset = "/Game/Downtown_West/Maps/Demo_Environment"
    _log(f"Detected real city map: {src_asset} — building gameplay copy at {map_path}")

    # Load original Demo_Environment into memory ONLY (never saved or modified!).
    # This also unloads any previously opened L_CartelBlock_Main so Save As can overwrite it cleanly.
    loaded = level_sub.load_level(src_asset)
    _log(f"load_level({src_asset}) -> {loaded}")
    if not loaded:
        return False

    # Grab editor world & remove any stale CartelLife markers from previous runs
    ue_sub = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    world = ue_sub.get_editor_world() if ue_sub else None
    if world is None:
        try:
            world = unreal.EditorLevelLibrary.get_editor_world()
        except Exception:  # noqa: BLE001
            world = None
    if world is None:
        raise RuntimeError(f"Editor world unavailable after loading {src_asset}")
    all_actors = list(actor_sub.get_all_level_actors())
    anchor = unreal.Vector(0.0, 0.0, 0.0)
    has_player_start = False

    for act in all_actors:
        if act is None:
            continue
        label = str(act.get_actor_label())
        tags = [str(t) for t in act.tags]
        if label.startswith(("CL_Spawn_", "CL_Plot_")) or label in ("CL_PlayerStart", "CL_PostProcess", "CL_NavMeshBounds") or any(t.startswith("CL_Spawn_") for t in tags):
            try:
                actor_sub.destroy_actor(act)
            except Exception:  # noqa: BLE001
                pass
        elif isinstance(act, unreal.PlayerStart) and not has_player_start:
            anchor = act.get_actor_location()
            has_player_start = True

    if not has_player_start:
        # Fallback to centroid of grounded street/static actors
        xs, ys, zs = [], [], []
        for act in all_actors:
            if isinstance(act, unreal.StaticMeshActor):
                loc = act.get_actor_location()
                if abs(loc.x) < 25000 and abs(loc.y) < 25000 and -500 < loc.z < 1200:
                    xs.append(loc.x)
                    ys.append(loc.y)
                    zs.append(loc.z)
        if xs:
            anchor = unreal.Vector(sum(xs) / len(xs), sum(ys) / len(ys), sorted(zs)[len(zs) // 4])
    _log(f"Downtown_West anchor=({anchor.x:.0f}, {anchor.y:.0f}, {anchor.z:.0f}), had_ps={has_player_start}")

    # Disable precomputed lighting warnings and save a fresh copy to L_CartelBlock_Main
    if world:
        _safe_set_prop(world.get_world_settings(), "force_no_precomputed_lighting", True)

    # Lock moody balanced exposure on existing or new PostProcessVolume
    ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    if ppv:
        ppv.set_actor_label("CL_PostProcess")
        _safe_set_prop(ppv, "unbound", True)
        settings = ppv.get_editor_property("settings")
        if settings:
            _safe_set_prop(settings, "override_auto_exposure_method", True)
            _safe_set_prop(settings, "auto_exposure_method", unreal.AutoExposureMethod.AEM_MANUAL)
            _safe_set_prop(settings, "override_auto_exposure_bias", True)
            _safe_set_prop(settings, "auto_exposure_bias", 0.0)
            _safe_set_prop(settings, "override_auto_exposure_apply_physical_camera_exposure", True)
            _safe_set_prop(settings, "auto_exposure_apply_physical_camera_exposure", False)
            _safe_set_prop(settings, "override_bloom_intensity", True)
            _safe_set_prop(settings, "bloom_intensity", 0.14)
            _safe_set_prop(ppv, "settings", settings)

    # Spawn PlayerStart cleanly on the street/plaza just outside the Safehouse front door
    ax, ay, az = float(anchor.x), float(anchor.y), float(anchor.z)
    _, _, gz0 = _find_street_level_spot(world, ax, ay, az, "PlayerStart")
    ps = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(ax, ay, gz0 + 108.0), unreal.Rotator(0, 0, 0))
    if ps:
        ps.set_actor_label("CL_PlayerStart")

    # Build 5 grounded hollow walkable plot buildings using Downtown_West's own real materials,
    # keeping plots strictly at street level (never on top of Downtown_West building roofs!).
    cube_mesh = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cube.Cube")
    dw_mats = _find_downtown_west_materials(project_dir)
    plots = [
        # (prefix, center_dx, center_dy, sx, sy, height, wall_slot, trim_slot, door_side, door_w, light_rgb, light_int)
        ("CL_Plot_Safehouse",  -620,    60,  780,  820, 380, "brick",    "trim", "east",  280, (1.00, 0.84, 0.58), 900.0),
        ("CL_Plot_Laundromat", 1720,  -460,  920,  860, 400, "tile",     "trim", "west",  300, (0.46, 0.84, 1.00), 950.0),
        ("CL_Plot_GrowHouse",  2020,  1680,  900,  820, 380, "brick",    "trim", "west",  280, (0.76, 0.34, 1.00), 950.0),
        ("CL_Plot_Warehouse", -1920,  1750, 1180,  980, 520, "concrete", "trim", "south", 420, (1.00, 0.78, 0.44), 1250.0),
        ("CL_Plot_Mansion",   -2020, -1850, 1240, 1060, 460, "concrete", "wood", "east",  380, (1.00, 0.86, 0.42), 1150.0),
    ]
    plot_glbs = {
        "CL_Plot_Safehouse": "SM_CL_ApartmentFlat.glb",
        "CL_Plot_Laundromat": "SM_CL_LaundromatBiz.glb",
        "CL_Plot_GrowHouse": "SM_CL_SuburbanHouse.glb",
        "CL_Plot_Warehouse": "SM_CL_WarehouseHall.glb",
        "CL_Plot_Mansion": "SM_CL_MansionEstate.glb",
    }
    plot_centers: Dict[str, tuple] = {}
    imported_glb_count = 0
    if cube_mesh:
        for prefix, dx, dy, sx, sy, h, w_slot, t_slot, d_side, d_w, l_rgb, l_int in plots:
            cx, cy, bz = _find_street_level_spot(world, ax + dx, ay + dy, gz0, prefix)
            plot_centers[prefix] = (cx, cy, bz)
            glb_mesh = _try_import_blender_plot_glb(project_dir, plot_glbs.get(prefix, ""))
            if glb_mesh is not None:
                glb_actor = actor_sub.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(cx, cy, bz), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
                if glb_actor:
                    glb_actor.set_actor_label(f"{prefix}_BlenderMesh")
                    glb_actor.static_mesh_component.set_mobility(unreal.ComponentMobility.MOVABLE)
                    glb_actor.static_mesh_component.set_static_mesh(glb_mesh)
                    imported_glb_count += 1
            else:
                _spawn_building_shell(
                    actor_sub,
                    cube_mesh,
                    prefix,
                    cx,
                    cy,
                    sx,
                    sy,
                    h,
                    dw_mats.get(w_slot),
                    dw_mats.get(t_slot),
                    door_side=d_side,
                    door_width=d_w,
                    base_z=bz,
                )
            _spawn_point_light(actor_sub, f"{prefix}_Light", (cx, cy, bz + h - 42.0), l_rgb, l_int, 980.0)
        _log(f"Spawned {len(plots)} street-level plot buildings ({imported_glb_count} Blender GLB, {len(plots) - imported_glb_count} Downtown_West shell)")

    # 23 gameplay markers seated cleanly relative to each resolved plot center (zero rooftop orphans!)
    sh_x, sh_y, sh_z = plot_centers.get("CL_Plot_Safehouse", (ax - 620, ay + 60, gz0))
    lm_x, lm_y, lm_z = plot_centers.get("CL_Plot_Laundromat", (ax + 1720, ay - 460, gz0))
    gh_x, gh_y, gh_z = plot_centers.get("CL_Plot_GrowHouse", (ax + 2020, ay + 1680, gz0))
    wh_x, wh_y, wh_z = plot_centers.get("CL_Plot_Warehouse", (ax - 1920, ay + 1750, gz0))
    mn_x, mn_y, mn_z = plot_centers.get("CL_Plot_Mansion", (ax - 2020, ay - 1850, gz0))

    abs_markers = {
        # Inside T1 Safehouse room
        "CL_Spawn_PackingTable":       (sh_x - 160, sh_y - 220, sh_z),
        "CL_Spawn_MixingTable":        (sh_x - 160, sh_y + 120, sh_z),
        "CL_Spawn_ApartmentBed":       (sh_x - 160, sh_y + 300, sh_z),
        "CL_Spawn_CashPallet_House":   (sh_x + 140, sh_y - 240, sh_z),
        # Parked outside Safehouse so player walks out and sees vehicle06 immediately!
        "CL_Spawn_PlayerCar":          (ax + 260, ay - 380, None),
        # T2 Laundromat
        "CL_Spawn_LaundromatSign":     (lm_x - 580, lm_y, None),
        "CL_Spawn_LaundromatCounter":  (lm_x + 40, lm_y - 80, lm_z),
        "CL_Spawn_CashPallet_Laundromat": (lm_x + 220, lm_y + 180, lm_z),
        # Alley & Turf (nudged to street level if blocked by roof)
        "CL_Spawn_DeadDrop":           (ax + 1150, ay - 1650, None),
        "CL_Spawn_Dumpster_Alley":     (ax + 850, ay - 1350, None),
        "CL_Spawn_TurfAlley":          (ax + 1450, ay - 1950, None),
        # North sidewalk & Exchange
        "CL_Spawn_StreetExchange":     (ax - 750, ay + 1150, None),
        "CL_Spawn_Dumpster_North":     (ax - 520, ay + 1420, None),
        "CL_Spawn_TurfNorth":          (ax + 980, ay + 1820, None),
        # T3 Grow House
        "CL_Spawn_GrowHouseSign":      (gh_x - 560, gh_y, None),
        "CL_Spawn_GrowHouseRack":      (gh_x + 140, gh_y, gh_z),
        "CL_Spawn_CashPallet_GrowHouse": (gh_x - 140, gh_y + 210, gh_z),
        # T4 Warehouse
        "CL_Spawn_WarehouseSign":      (wh_x + 560, wh_y - 420, None),
        "CL_Spawn_WarehouseRack":      (wh_x - 120, wh_y + 150, wh_z),
        "CL_Spawn_CashPallet_Warehouse": (wh_x + 260, wh_y + 150, wh_z),
        # T5 Mansion
        "CL_Spawn_MansionSign":        (mn_x + 740, mn_y, None),
        "CL_Spawn_VaultDesk":          (mn_x - 160, mn_y, mn_z),
        "CL_Spawn_CashPallet_Mansion": (mn_x + 200, mn_y - 230, mn_z),
    }
    placed = {}
    for tag_name, (px, py, forced_z) in abs_markers.items():
        if forced_z is not None:
            fx, fy, fz = px, py, float(forced_z) + 8.0
        else:
            fx, fy, fz = _find_street_level_spot(world, px, py, gz0, tag_name)
        _spawn_marker(actor_sub, tag_name, (fx, fy, fz))
        placed[tag_name] = [round(fx, 1), round(fy, 1), round(fz, 1)]

    nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(ax, ay, az + 200.0), unreal.Rotator(0, 0, 0))
    if nav:
        nav.set_actor_label("CL_NavMeshBounds")
        nav.set_actor_scale3d(unreal.Vector(140.0, 140.0, 12.0))

    # Save As /Game/Maps/L_CartelBlock_Main using UE's official SaveMap API.
    # This renames the UWorld package properly, keeps all Downtown_West streaming sub-levels,
    # and NEVER modifies or saves the original Demo_Environment.umap!
    saved_copy = False
    try:
        saved_copy = bool(unreal.EditorLoadingAndSavingUtils.save_map(world, map_path))
        _log(f"EditorLoadingAndSavingUtils.save_map({map_path}) -> {saved_copy}")
    except Exception as exc:  # noqa: BLE001
        _log(f"save_map warning: {exc}")

    if not saved_copy:
        # Retry once after removing any stale existing L_CartelBlock_Main asset
        try:
            if unreal.EditorAssetLibrary.does_asset_exist(map_path):
                unreal.EditorAssetLibrary.delete_asset(map_path)
            saved_copy = bool(unreal.EditorLoadingAndSavingUtils.save_map(world, map_path))
            _log(f"retry save_map after delete ({map_path}) -> {saved_copy}")
        except Exception as exc:  # noqa: BLE001
            _log(f"retry save_map warning: {exc}")

    umap_file = project_dir / "Content" / "Maps" / "L_CartelBlock_Main.umap"
    if not umap_file.exists() or not saved_copy:
        raise RuntimeError(f"Could not Save As gameplay map {umap_file} from {src_asset} (saved={saved_copy})")
    _write_result(
        project_dir,
        {
            "ok": True,
            "mode": "downtown_west",
            "sourceMap": src_asset,
            "mapPath": map_path,
            "mapExists": True,
            "umapFile": str(umap_file),
            "anchor": [round(ax, 1), round(ay, 1), round(az, 1)],
            "markerCount": len(placed),
            "markers": placed,
        },
    )
    _log(f"Saved Downtown_West gameplay map: {map_path} ({len(placed)} markers)")
    return True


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
    _log(f"Starting v1.6.435 real-city / PBR map build in {project_dir}")
    _ensure_always_cook_dirs(project_dir)
    unreal.EditorAssetLibrary.make_directory("/Game/Maps")

    level_sub = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    actor_sub = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    if level_sub is None or actor_sub is None:
        raise RuntimeError(
            "LevelEditorSubsystem/EditorActorSubsystem unavailable. "
            "Launch with -ExecutePythonScript=... instead of -run=pythonscript."
        )

    # Prefer the REAL Downtown_West Demo_Environment city map whenever installed!
    if _build_from_downtown_west(project_dir, level_sub, actor_sub):
        return

    tex_root = _ensure_pbr_textures(project_dir)
    mat_folder = "/Game/CartelLife/Materials"
    map_path = "/Game/Maps/L_CartelBlock_Main"
    unreal.EditorAssetLibrary.make_directory(mat_folder)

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

    mat_report: Dict[str, str] = {}
    mats: Dict[str, object] = {
        "asphalt": _make_pbr_material("M_AsphaltWet", mat_folder, tex_root / "asphalt", "asphalt", (0.045, 0.048, 0.056), 0.34, 0.06, 16.0, mat_report),
        "concrete": _make_pbr_material("M_SidewalkConcrete", mat_folder, tex_root / "concrete", "concrete", (0.16, 0.165, 0.175), 0.78, 0.02, 12.0, mat_report),
        "brick": _make_pbr_material("M_StreetBrick", mat_folder, tex_root / "brick", "brick", (0.24, 0.11, 0.08), 0.86, 0.02, 4.0, mat_report),
        "tile": _make_pbr_material("M_LaundromatTile", mat_folder, tex_root / "tile", "tile", (0.14, 0.22, 0.28), 0.48, 0.06, 4.0, mat_report),
        "wood": _make_pbr_material("M_ApartmentWood", mat_folder, tex_root / "wood_floor", "wood_floor", (0.18, 0.12, 0.08), 0.62, 0.02, 3.5, mat_report),
        "plaster": _make_pbr_material("M_DarkTrim", mat_folder, tex_root / "plaster", "plaster", (0.09, 0.095, 0.11), 0.80, 0.08, 3.0, mat_report),
        "stripe": _make_pbr_material("M_RoadStripe", mat_folder, tex_root / "nonexistent", "stripe", (0.64, 0.48, 0.10), 0.50, 0.0, 1.0, mat_report),
    }

    # Moody, balanced overcast daylight (zero bake, NO blinding overexposure!)
    sun = actor_sub.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 2200), unreal.Rotator(-34, 38, 0))
    if sun:
        sun.set_actor_label("CL_SunLight")
        sun.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        sun.light_component.set_intensity(2.35)
        sun.light_component.set_light_color(unreal.LinearColor(1.0, 0.90, 0.78, 1.0))

    actor_sub.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    sky = actor_sub.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 600), unreal.Rotator(0, 0, 0))
    if sky:
        sky.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        sky.light_component.set_intensity(0.55)
        _safe_set_prop(sky.light_component, "real_time_capture", True)

    fog = actor_sub.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    if fog and hasattr(fog, "component"):
        _safe_set_prop(fog.component, "fog_density", 0.0085)
        _safe_set_prop(fog.component, "volumetric_fog", False)

    # CRITICAL: Lock exposure so outdoor walls & asphalt never blow out to pastel white!
    ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    if ppv:
        ppv.set_actor_label("CL_PostProcess")
        _safe_set_prop(ppv, "unbound", True)
        settings = ppv.get_editor_property("settings")
        if settings:
            _safe_set_prop(settings, "override_auto_exposure_method", True)
            _safe_set_prop(settings, "auto_exposure_method", unreal.AutoExposureMethod.AEM_MANUAL)
            _safe_set_prop(settings, "override_auto_exposure_bias", True)
            _safe_set_prop(settings, "auto_exposure_bias", 0.0)
            _safe_set_prop(settings, "override_auto_exposure_apply_physical_camera_exposure", True)
            _safe_set_prop(settings, "auto_exposure_apply_physical_camera_exposure", False)
            _safe_set_prop(settings, "override_bloom_intensity", True)
            _safe_set_prop(settings, "bloom_intensity", 0.14)
            _safe_set_prop(settings, "override_color_saturation", True)
            _safe_set_prop(settings, "color_saturation", unreal.Vector4(0.92, 0.92, 0.95, 1.0))
            _safe_set_prop(ppv, "settings", settings)

    # =========================================================================
    # 220 m x 220 m multi-block city grid (X [-11000, 11000], Y [-11000, 11000])
    # =========================================================================
    _spawn_box(actor_sub, cube_mesh, "Ground_CityBase", (0, 0, -28), (220.0, 220.0, 0.4), mats["concrete"])

    # Main North-South Avenue (X in [-700, 700], Y in [-11000, 11000])
    _spawn_box(actor_sub, cube_mesh, "Road_MainAve", (0, 0, -14), (14.0, 220.0, 0.24), mats["asphalt"])
    _spawn_box(actor_sub, cube_mesh, "Curb_MainWest", (-720, 0, 5), (0.36, 220.0, 0.16), mats["concrete"])
    _spawn_box(actor_sub, cube_mesh, "Curb_MainEast", (720, 0, 5), (0.36, 220.0, 0.16), mats["concrete"])
    for idx in range(-22, 23):
        yy = idx * 460
        if abs(yy - 4800) > 650 and abs(yy + 4800) > 650:
            _spawn_box(actor_sub, cube_mesh, f"Road_MainStripe_{idx}", (0, yy, -1.0), (0.18, 2.2, 0.02), mats["stripe"])

    # Two East-West Cross Streets (Y = -4800 and Y = +4800)
    for label, cy in [("SouthCross", -4800), ("NorthCross", 4800)]:
        _spawn_box(actor_sub, cube_mesh, f"Road_{label}", (0, cy, -13), (220.0, 11.0, 0.24), mats["asphalt"])
        for idx in range(-18, 19):
            xx = idx * 540
            if abs(xx) > 850:
                _spawn_box(actor_sub, cube_mesh, f"Road_{label}_Stripe_{idx}", (xx, cy, -0.8), (2.2, 0.18, 0.02), mats["stripe"])

    # Clean flat crosswalk bars at Main Ave intersections
    for label, cy in [("CrossWalk_Mid", 0), ("CrossWalk_South", -4150), ("CrossWalk_North", 4150)]:
        for idx in range(-4, 5):
            _spawn_box(actor_sub, cube_mesh, f"{label}_{idx}", (idx * 135, cy, -0.5), (0.58, 3.2, 0.02), mats["concrete"])

    # =========================================================================
    # T1–T5 Districts spaced properly across the city so the car matters!
    # =========================================================================
    # T1 Starter Apartment (West Mid Block, ~24m west of road center)
    _spawn_building_shell(actor_sub, cube_mesh, "T1_Apt", -2400, 0, 1100, 1200, 340, mats["brick"], mats["wood"], door_side="east", door_width=280)
    # T2 Downtown Laundromat (~50m east-south across Main Ave)
    _spawn_building_shell(actor_sub, cube_mesh, "T2_Laundromat", 2600, -1400, 1100, 1000, 360, mats["tile"], mats["plaster"], door_side="west", door_width=300)
    # T3 Suburban Grow House (~80m north-east block)
    _spawn_building_shell(actor_sub, cube_mesh, "T3_GrowHouse", 3200, 7200, 1100, 960, 340, mats["brick"], mats["plaster"], door_side="south", door_width=280)
    # T4 Distribution Warehouse (~85m north-west block)
    _spawn_building_shell(actor_sub, cube_mesh, "T4_Warehouse", -3400, 7400, 1600, 1100, 440, mats["concrete"], mats["plaster"], door_side="east", door_width=340)
    # T5 Fortified Hillside Mansion (~90m south-west block)
    _spawn_building_shell(actor_sub, cube_mesh, "T5_Mansion", -3800, -7800, 1600, 1200, 460, mats["plaster"], mats["wood"], door_side="east", door_width=340)

    # Alley Walls (East South Block near Dead Drop)
    _spawn_box(actor_sub, cube_mesh, "Alley_BackWall", (2200, -7800, 175), (14.0, 0.45, 3.5), mats["brick"])
    _spawn_box(actor_sub, cube_mesh, "Alley_SideWall", (2900, -6400, 175), (0.45, 16.0, 3.5), mats["brick"])

    # Surrounding city block silhouettes framing the skyline (zero empty void!)
    skyline_blocks: List[tuple] = [
        ("CityBlk_W1", -6200, 0, 2600, 3400, 900, "brick"),
        ("CityBlk_W2", -6400, 7400, 2600, 2800, 1100, "concrete"),
        ("CityBlk_W3", -6800, -7800, 2400, 2800, 820, "plaster"),
        ("CityBlk_E1", 6200, -1400, 2800, 3400, 980, "concrete"),
        ("CityBlk_E2", 6400, 7200, 2600, 2800, 760, "brick"),
        ("CityBlk_E3", 6200, -7600, 2600, 3200, 1050, "plaster"),
        ("CityBlk_N1", 0, 10200, 4200, 1800, 1250, "concrete"),
        ("CityBlk_S1", 0, -10400, 4400, 1800, 1180, "brick"),
    ]
    for b_name, bx, by, bsx, bsy, bh, bmat in skyline_blocks:
        _spawn_box(actor_sub, cube_mesh, b_name, (bx, by, bh * 0.5), (bsx / 100.0, bsy / 100.0, bh / 100.0), mats[bmat])

    # Streetlamps along the Main Avenue
    for idx, ly in enumerate([-6600, -3200, -900, 1400, 3600, 6800]):
        side = -1.0 if idx % 2 == 0 else 1.0
        _spawn_streetlamp(actor_sub, cube_mesh, f"StreetLamp_{idx}", side * 780.0, float(ly), -side, mats["plaster"], mats["stripe"])

    # Interior practical hub lights (balanced intensities)
    _spawn_point_light(actor_sub, "Lamp_Apartment", (-2400, 0, 270), (1.0, 0.80, 0.52), 680.0, 1100.0)
    _spawn_point_light(actor_sub, "Lamp_Laundromat", (2600, -1400, 290), (0.58, 0.84, 1.0), 820.0, 1200.0)
    _spawn_point_light(actor_sub, "Lamp_GrowHouse", (3200, 7200, 280), (0.72, 0.36, 1.0), 760.0, 1100.0)
    _spawn_point_light(actor_sub, "Lamp_Warehouse", (-3400, 7400, 360), (1.0, 0.82, 0.56), 880.0, 1450.0)
    _spawn_point_light(actor_sub, "Lamp_Mansion", (-3800, -7800, 360), (1.0, 0.84, 0.46), 920.0, 1500.0)

    # PlayerStart inside T1 Apartment
    ps = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-2250, 0, 108), unreal.Rotator(0, 0, 0))
    if ps:
        ps.set_actor_label("CL_PlayerStart")

    # 23 CL_Spawn_* markers consumed automatically by UCartelGameSubsystem
    _spawn_marker(actor_sub, "CL_Spawn_PackingTable", (-2700, -280, 0))
    _spawn_marker(actor_sub, "CL_Spawn_MixingTable", (-2700, 120, 0))
    _spawn_marker(actor_sub, "CL_Spawn_ApartmentBed", (-2720, 360, 0))
    _spawn_marker(actor_sub, "CL_Spawn_DeadDrop", (1800, -6400, 0))
    _spawn_marker(actor_sub, "CL_Spawn_StreetExchange", (-1450, 3200, 0))
    _spawn_marker(actor_sub, "CL_Spawn_LaundromatSign", (1920, -1120, 0))
    _spawn_marker(actor_sub, "CL_Spawn_LaundromatCounter", (2600, -1400, 0))
    _spawn_marker(actor_sub, "CL_Spawn_GrowHouseSign", (2960, 6560, 0))
    _spawn_marker(actor_sub, "CL_Spawn_GrowHouseRack", (3350, 7350, 0))
    _spawn_marker(actor_sub, "CL_Spawn_WarehouseSign", (-2460, 7120, 0))
    _spawn_marker(actor_sub, "CL_Spawn_WarehouseRack", (-3720, 7480, 0))
    _spawn_marker(actor_sub, "CL_Spawn_MansionSign", (-2860, -7520, 0))
    _spawn_marker(actor_sub, "CL_Spawn_VaultDesk", (-4120, -7800, 0))
    _spawn_marker(actor_sub, "CL_Spawn_TurfAlley", (2400, -7150, 0))
    _spawn_marker(actor_sub, "CL_Spawn_TurfNorth", (1650, 5850, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_Laundromat", (2860, -1620, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_House", (-2150, -340, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_GrowHouse", (3050, 7450, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_Warehouse", (-3100, 7680, 0))
    _spawn_marker(actor_sub, "CL_Spawn_CashPallet_Mansion", (-3480, -8120, 0))
    _spawn_marker(actor_sub, "CL_Spawn_Dumpster_Alley", (1450, -6100, 0))
    _spawn_marker(actor_sub, "CL_Spawn_Dumpster_North", (-1380, 4150, 0))
    _spawn_marker(actor_sub, "CL_Spawn_PlayerCar", (-340, -450, 2))

    # NavMesh bounds covering the entire 220m x 220m district
    nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator(0, 0, 0))
    if nav:
        nav.set_actor_label("CL_NavMeshBounds")
        nav.set_actor_scale3d(unreal.Vector(220.0, 220.0, 8.0))

    saved_level = level_sub.save_current_level()
    unreal.EditorAssetLibrary.save_directory("/Game/CartelLife", only_if_is_dirty=False, recursive=True)
    umap_file = project_dir / "Content" / "Maps" / "L_CartelBlock_Main.umap"
    map_exists = umap_file.exists()
    _log(f"save_current_level() -> {saved_level}, exists={map_exists}, path={umap_file}")
    if not map_exists:
        raise RuntimeError(f"Level save completed but {umap_file} does not exist.")
    _write_result(project_dir, {"ok": True, "mapPath": map_path, "mapExists": True, "umapFile": str(umap_file), "materials": mat_report})
    _log(f"Saved 220m x 220m zero-bake city map: {map_path} | materials={mat_report}")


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
