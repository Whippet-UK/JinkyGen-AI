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
    "C:\\JinkyGen-AI\\storage\\jinky-projects\\CartelLife3D\\CartelLife3D.uproject" ^
    -ExecutePythonScript="C:/JinkyGen-AI/scripts/cartel_life_3d/build_cartel_life_world.py" ^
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


def _spawn_box_rot(
    actor_sub,
    cube_mesh,
    name: str,
    loc: tuple,
    scale: tuple,
    rot_yaw: float = 0.0,
    mat=None,
    tag: Optional[str] = None,
):
    actor = actor_sub.spawn_actor_from_class(
        unreal.StaticMeshActor,
        unreal.Vector(*loc),
        unreal.Rotator(roll=0.0, pitch=0.0, yaw=float(rot_yaw)),
    )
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
    floor_mat=None,
    glass_mat=None,
    sign_mat=None,
) -> None:
    """Spawn a detailed hollow storefront shell (recessed windows, pilasters, parapet, AC unit, sign & warm awning)."""
    wall_t = 34.0
    z_mid = base_z + height * 0.5
    s_h = height / 100.0
    wt = wall_t / 100.0
    f_mat = floor_mat or trim_mat
    g_mat = glass_mat or trim_mat
    sg_mat = sign_mat or trim_mat
    # Grounded concrete/tile foundation pad + interior floor (no z-fighting, no all-wood look)
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Foundation", (cx, cy, base_z - 12.0), ((sx + 80.0) / 100.0, (sy + 80.0) / 100.0, 0.24), trim_mat)
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Floor", (cx, cy, base_z + 1.0), (sx / 100.0, sy / 100.0, 0.08), f_mat)
    # Roof slab + raised parapet coping rim + rooftop HVAC unit so silhouettes match Downtown_West
    roof_z = base_z + height + 14.0
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Roof", (cx, cy, roof_z), ((sx + 56.0) / 100.0, (sy + 56.0) / 100.0, 0.28), trim_mat)
    hx = sx * 0.5
    hy = sy * 0.5
    parapet_h = 0.52
    parapet_z = roof_z + 32.0
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Parapet_N", (cx, cy + hy + 12.0, parapet_z), ((sx + 56.0) / 100.0, 0.26, parapet_h), trim_mat)
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Parapet_S", (cx, cy - hy - 12.0, parapet_z), ((sx + 56.0) / 100.0, 0.26, parapet_h), trim_mat)
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Parapet_E", (cx + hx + 12.0, cy, parapet_z), (0.26, (sy + 56.0) / 100.0, parapet_h), trim_mat)
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Parapet_W", (cx - hx - 12.0, cy, parapet_z), (0.26, (sy + 56.0) / 100.0, parapet_h), trim_mat)
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_RoofAC", (cx - sx * 0.18, cy + sy * 0.16, roof_z + 44.0), (1.35, 1.05, 0.72), trim_mat)
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_RoofVent", (cx + sx * 0.20, cy - sy * 0.14, roof_z + 36.0), (0.68, 0.68, 0.56), trim_mat)

    # Corner pilasters give architectural depth instead of flat box edges
    for sx_i in (-1.0, 1.0):
        for sy_i in (-1.0, 1.0):
            _spawn_box(
                actor_sub,
                cube_mesh,
                f"{prefix}_Pilaster_{int(sx_i)}_{int(sy_i)}",
                (cx + sx_i * (hx + 4.0), cy + sy_i * (hy + 4.0), z_mid),
                (0.46, 0.46, s_h + 0.12),
                trim_mat,
            )

    dw = door_width
    door_h = 240.0
    hdr_h = max(height - door_h, 40.0)

    def add_window_band_x(name, x, outward_sign, span_len):
        if span_len < 360.0:
            return
        for idx, offset in enumerate((-span_len * 0.28, span_len * 0.28)):
            wy = cy + offset
            # Sill + frame + recessed tinted glass pane
            _spawn_box(actor_sub, cube_mesh, f"{name}_WinFrame_{idx}", (x + outward_sign * 14.0, wy, base_z + 155.0), (0.14, 1.48, 1.32), trim_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_WinGlass_{idx}", (x + outward_sign * 19.0, wy, base_z + 155.0), (0.06, 1.30, 1.12), g_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_WinSill_{idx}", (x + outward_sign * 22.0, wy, base_z + 88.0), (0.24, 1.58, 0.10), trim_mat)

    def add_window_band_y(name, y, outward_sign, span_len):
        if span_len < 360.0:
            return
        for idx, offset in enumerate((-span_len * 0.28, span_len * 0.28)):
            wx = cx + offset
            _spawn_box(actor_sub, cube_mesh, f"{name}_WinFrame_{idx}", (wx, y + outward_sign * 14.0, base_z + 155.0), (1.48, 0.14, 1.32), trim_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_WinGlass_{idx}", (wx, y + outward_sign * 19.0, base_z + 155.0), (1.30, 0.06, 1.12), g_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_WinSill_{idx}", (wx, y + outward_sign * 22.0, base_z + 88.0), (1.58, 0.24, 0.10), trim_mat)

    def solid_x(name, x, w_len, outward_sign):
        _spawn_box(actor_sub, cube_mesh, name, (x, cy, z_mid), (wt, w_len / 100.0, s_h), wall_mat)
        # Exterior wainscot plinth skirt
        _spawn_box(actor_sub, cube_mesh, f"{name}_Base", (x + outward_sign * 6.0, cy, base_z + 42.0), (wt + 0.08, w_len / 100.0, 0.84), trim_mat)
        add_window_band_x(name, x, outward_sign, w_len)

    def solid_y(name, y, w_len, outward_sign):
        _spawn_box(actor_sub, cube_mesh, name, (cx, y, z_mid), (w_len / 100.0, wt, s_h), wall_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Base", (cx, y + outward_sign * 6.0, base_z + 42.0), (w_len / 100.0, wt + 0.08, 0.84), trim_mat)
        add_window_band_y(name, y, outward_sign, w_len)

    def door_x(name, x, outward_sign):
        side_len = (sy - dw) * 0.5
        if side_len > 20.0:
            _spawn_box(actor_sub, cube_mesh, f"{name}_L", (x, cy - (dw * 0.5 + side_len * 0.5), z_mid), (wt, side_len / 100.0, s_h), wall_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_R", (x, cy + (dw * 0.5 + side_len * 0.5), z_mid), (wt, side_len / 100.0, s_h), wall_mat)
            if side_len > 150.0:
                for side_sgn, suf in ((-1.0, "L"), (1.0, "R")):
                    wy = cy + side_sgn * (dw * 0.5 + side_len * 0.5)
                    _spawn_box(actor_sub, cube_mesh, f"{name}_ShopGlass_{suf}", (x + outward_sign * 19.0, wy, base_z + 135.0), (0.06, max(0.8, (side_len - 70.0) / 100.0), 1.55), g_mat)
        # Door jambs + header + awning + illuminated fascia sign
        for side_sgn in (-1.0, 1.0):
            _spawn_box(actor_sub, cube_mesh, f"{name}_Jamb_{int(side_sgn)}", (x + outward_sign * 4.0, cy + side_sgn * (dw * 0.5), base_z + door_h * 0.5), (wt + 0.14, 0.18, door_h / 100.0), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Header", (x, cy, base_z + door_h + hdr_h * 0.5), (wt + 0.08, dw / 100.0, hdr_h / 100.0), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Awning", (x + outward_sign * 66.0, cy, base_z + door_h + 12.0), (1.15, (dw + 130.0) / 100.0, 0.14), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_SignBar", (x + outward_sign * 26.0, cy, base_z + door_h + 48.0), (0.12, (dw + 110.0) / 100.0, 0.44), sg_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Step", (x + outward_sign * 44.0, cy, base_z + 3.0), (0.90, (dw + 40.0) / 100.0, 0.12), trim_mat)

    def door_y(name, y, outward_sign):
        side_len = (sx - dw) * 0.5
        if side_len > 20.0:
            _spawn_box(actor_sub, cube_mesh, f"{name}_L", (cx - (dw * 0.5 + side_len * 0.5), y, z_mid), (side_len / 100.0, wt, s_h), wall_mat)
            _spawn_box(actor_sub, cube_mesh, f"{name}_R", (cx + (dw * 0.5 + side_len * 0.5), y, z_mid), (side_len / 100.0, wt, s_h), wall_mat)
            if side_len > 150.0:
                for side_sgn, suf in ((-1.0, "L"), (1.0, "R")):
                    wx = cx + side_sgn * (dw * 0.5 + side_len * 0.5)
                    _spawn_box(actor_sub, cube_mesh, f"{name}_ShopGlass_{suf}", (wx, y + outward_sign * 19.0, base_z + 135.0), (max(0.8, (side_len - 70.0) / 100.0), 0.06, 1.55), g_mat)
        for side_sgn in (-1.0, 1.0):
            _spawn_box(actor_sub, cube_mesh, f"{name}_Jamb_{int(side_sgn)}", (cx + side_sgn * (dw * 0.5), y + outward_sign * 4.0, base_z + door_h * 0.5), (0.18, wt + 0.14, door_h / 100.0), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Header", (cx, y, base_z + door_h + hdr_h * 0.5), (dw / 100.0, wt + 0.08, hdr_h / 100.0), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Awning", (cx, y + outward_sign * 66.0, base_z + door_h + 12.0), ((dw + 130.0) / 100.0, 1.15, 0.14), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_SignBar", (cx, y + outward_sign * 26.0, base_z + door_h + 48.0), ((dw + 110.0) / 100.0, 0.12, 0.44), sg_mat)
        _spawn_box(actor_sub, cube_mesh, f"{name}_Step", (cx, y + outward_sign * 44.0, base_z + 3.0), ((dw + 40.0) / 100.0, 0.90, 0.12), trim_mat)

    if door_side == "west":
        door_x(f"{prefix}_WestDoor", cx - hx, -1.0)
    else:
        solid_x(f"{prefix}_WestWall", cx - hx, sy, -1.0)
    if door_side == "east":
        door_x(f"{prefix}_EastDoor", cx + hx, 1.0)
    else:
        solid_x(f"{prefix}_EastWall", cx + hx, sy, 1.0)
    if door_side == "south":
        door_y(f"{prefix}_SouthDoor", cy - hy, -1.0)
    else:
        solid_y(f"{prefix}_SouthWall", cy - hy, sx, -1.0)
    if door_side == "north":
        door_y(f"{prefix}_NorthDoor", cy + hy, 1.0)
    else:
        solid_y(f"{prefix}_NorthWall", cy + hy, sx, 1.0)


def _spawn_glb_prop(actor_sub, project_dir: Path, glb_name: str, label: str, loc: tuple, yaw: float = 0.0, scale: float = 1.0) -> bool:
    """Spawn a sculpted CouchToCartel59 SM_C2C_*.glb prop cleanly grounded at loc."""
    mesh = _try_import_blender_plot_glb(project_dir, glb_name)
    if mesh is None:
        return False
    act = actor_sub.spawn_actor_from_class(
        unreal.StaticMeshActor,
        unreal.Vector(float(loc[0]), float(loc[1]), float(loc[2])),
        unreal.Rotator(roll=0.0, pitch=0.0, yaw=float(yaw)),
    )
    if act:
        act.set_actor_label(label)
        act.static_mesh_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        act.static_mesh_component.set_static_mesh(mesh)
        act.set_actor_scale3d(unreal.Vector(scale, scale, scale))
        return True
    return False


def _dress_plot_interior(actor_sub, project_dir: Path, plot_prefix: str, cx: float, cy: float, bz: float) -> int:
    """Furnish each plot with sculpted CouchToCartel59 Blender assets (couch, lamp, coffee table, washers, racks, pool, etc.)."""
    layout_map = {
        "CL_Plot_Safehouse": [
            ("SM_C2C_FriendsCouch.glb", "Couch", (-40, -140, 2), 90.0, 1.0),
            ("SM_C2C_CoffeeTableSet.glb", "CoffeeTable", (95, -140, 2), 90.0, 1.0),
            ("SM_C2C_FloorLamp.glb", "FloorLamp", (-165, 220, 2), 0.0, 1.0),
            ("SM_C2C_WeaponWall.glb", "WeaponWall", (-270, 0, 2), 90.0, 1.0),
            ("SM_C2C_ProductCrate.glb", "ProductCrate", (175, 210, 2), -15.0, 1.0),
        ],
        "CL_Plot_Laundromat": [
            ("SM_C2C_WasherBank.glb", "WasherBank", (230, -150, 2), -90.0, 1.0),
            ("SM_C2C_DryerStack.glb", "DryerStack", (230, 180, 2), -90.0, 1.0),
            ("SM_C2C_FoldingCounter.glb", "FoldingCounter", (-60, 150, 2), 0.0, 1.0),
            ("SM_C2C_LaundromatSign.glb", "LaundroSign", (-495, 190, 2), -90.0, 1.0),
        ],
        "CL_Plot_GrowHouse": [
            ("SM_C2C_GrowRack.glb", "GrowRack_A", (-160, -150, 2), 0.0, 1.0),
            ("SM_C2C_GrowRack.glb", "GrowRack_B", (155, -150, 2), 0.0, 1.0),
            ("SM_C2C_TrimBench.glb", "TrimBench", (-150, 190, 2), 180.0, 1.0),
            ("SM_C2C_VentDuctUnit.glb", "VentDuct", (230, 185, 2), -90.0, 1.0),
            ("SM_C2C_SoilRack.glb", "SoilRack", (40, 230, 2), 180.0, 1.0),
            ("SM_C2C_BlackoutCurtain.glb", "Blackout", (390, 0, 40), -90.0, 1.0),
        ],
        "CL_Plot_Warehouse": [
            ("SM_C2C_PalletRack.glb", "PalletRack_A", (-340, -160, 2), 0.0, 1.0),
            ("SM_C2C_PalletRack.glb", "PalletRack_B", (320, -160, 2), 0.0, 1.0),
            ("SM_C2C_Forklift.glb", "Forklift", (0, -90, 2), 35.0, 1.0),
            ("SM_C2C_OfficeBooth.glb", "OfficeBooth", (-340, 240, 2), 0.0, 1.0),
            ("SM_C2C_RollupDoor.glb", "RollupDoor", (0, -475, 2), 0.0, 1.0),
            ("SM_C2C_ProductCrate.glb", "Crate_A", (290, 210, 2), 14.0, 1.0),
            ("SM_C2C_CargoVan.glb", "ParkedVan", (760, -280, 2), 15.0, 1.0),
        ],
        "CL_Plot_Mansion": [
            ("SM_C2C_VaultDesk.glb", "VaultDesk", (-240, 0, 2), 90.0, 1.0),
            ("SM_C2C_FriendsCouch.glb", "LoungeSofa", (180, -240, 2), 180.0, 1.0),
            ("SM_C2C_CoffeeTableSet.glb", "LoungeTable", (180, -110, 2), 0.0, 1.0),
            ("SM_C2C_FloorLamp.glb", "LoungeLamp", (-40, -280, 2), 0.0, 1.0),
            ("SM_C2C_InfinityPool.glb", "Pool", (980, 140, 2), 0.0, 1.0),
            ("SM_C2C_PalmCluster.glb", "Palms_A", (820, -460, 2), 25.0, 1.0),
            ("SM_C2C_PalmCluster.glb", "Palms_B", (820, 620, 2), 115.0, 1.0),
            ("SM_C2C_LuxuryCoupe.glb", "Coupe", (780, -180, 2), 90.0, 1.0),
            ("SM_C2C_SecurityGate.glb", "Gate", (760, 0, 2), 90.0, 1.0),
            ("SM_C2C_Helicopter.glb", "Helipad", (-1020, 580, 2), 45.0, 1.0),
        ],
    }
    key = plot_prefix
    if key not in layout_map:
        for k in layout_map:
            if k.replace("CL_Plot_", "").lower() in plot_prefix.lower():
                key = k
                break
    placed = 0
    for glb_name, suf, (dx, dy, dz), yaw, sc in layout_map.get(key, []):
        if _spawn_glb_prop(actor_sub, project_dir, glb_name, f"{plot_prefix}_{suf}", (cx + dx, cy + dy, bz + dz), yaw=yaw, scale=sc):
            placed += 1
    return placed


def _find_downtown_west_props() -> Dict[str, List[object]]:
    """Collect real Downtown_West street props (trees, planters, benches, dumpsters, poles, lamps) to enrich companion maps."""
    import re
    cats: Dict[str, List[object]] = {"tree": [], "bench": [], "planter": [], "prop": [], "lamp": []}
    if unreal is None:
        return cats
    try:
        ar = unreal.AssetRegistryHelpers.get_asset_registry()
        assets = ar.get_assets_by_path("/Game/Downtown_West", recursive=True)
    except Exception:  # noqa: BLE001
        return cats
    tree_re = re.compile(r"(?:^|[^a-z])(tree|trees|palm|palms|hedge|hedges|bush|bushes|sapling|ficus|cypress)(?:[^a-z]|$)")
    for data in assets:
        if str(data.asset_class_path.asset_name) != "StaticMesh":
            continue
        nm = str(data.asset_name).lower()
        if any(skip in nm for skip in ("road", "sidewalk", "curb", "wall", "roof", "floor", "sky", "ground", "merge", "lod", "collision")):
            continue
        if any(w in nm for w in ("lamp", "light_pole", "streetlight", "lamppost", "pole")):
            if len(cats["lamp"]) < 4:
                obj = data.get_asset()
                if obj is not None:
                    cats["lamp"].append(obj)
        elif any(w in nm for w in ("bench", "seat", "chair")):
            if len(cats["bench"]) < 4:
                obj = data.get_asset()
                if obj is not None:
                    cats["bench"].append(obj)
        elif any(w in nm for w in ("planter", "flowerpot", "flower_pot", "pot_", "_pot", "flower")):
            if len(cats["planter"]) < 4:
                obj = data.get_asset()
                if obj is not None:
                    cats["planter"].append(obj)
        elif tree_re.search(nm):
            if len(cats["tree"]) < 6:
                obj = data.get_asset()
                if obj is not None:
                    cats["tree"].append(obj)
        elif any(w in nm for w in ("trash", "bin", "cone", "barrier", "hydrant", "mailbox", "news", "bollard", "sign", "crate")):
            if len(cats["prop"]) < 8:
                obj = data.get_asset()
                if obj is not None:
                    cats["prop"].append(obj)
    _log(f"Downtown_West prop pool: { {k: len(v) for k, v in cats.items()} }")
    return cats


def _spawn_dw_mesh(actor_sub, mesh, label: str, loc: tuple, yaw: float = 0.0, scale: float = 1.0) -> None:
    if mesh is None:
        return
    act = actor_sub.spawn_actor_from_class(
        unreal.StaticMeshActor,
        unreal.Vector(float(loc[0]), float(loc[1]), float(loc[2])),
        unreal.Rotator(roll=0.0, pitch=0.0, yaw=float(yaw)),
    )
    if act:
        act.set_actor_label(label)
        act.static_mesh_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        act.static_mesh_component.set_static_mesh(mesh)
        act.set_actor_scale3d(unreal.Vector(scale, scale, scale))


def _get_mesh_bbox_info(mesh) -> Optional[tuple]:
    """Return (dx, dy, dz, center_x, center_y, min_z) in cm for a UE StaticMesh, or None."""
    if mesh is None:
        return None
    try:
        box = mesh.get_bounding_box()
        bmin = box.min
        bmax = box.max
        dx = float(bmax.x - bmin.x)
        dy = float(bmax.y - bmin.y)
        dz = float(bmax.z - bmin.z)
        if dx > 1.0 and dy > 1.0 and dz > 1.0:
            return (
                dx,
                dy,
                dz,
                float(bmax.x + bmin.x) * 0.5,
                float(bmax.y + bmin.y) * 0.5,
                float(bmin.z),
            )
    except Exception:  # noqa: BLE001
        pass
    try:
        bounds = mesh.get_bounds()
        orig = bounds.origin
        ext = bounds.box_extent
        dx = float(ext.x) * 2.0
        dy = float(ext.y) * 2.0
        dz = float(ext.z) * 2.0
        if dx <= 1.0 or dy <= 1.0 or dz <= 1.0:
            return None
        return (
            dx,
            dy,
            dz,
            float(orig.x),
            float(orig.y),
            float(orig.z) - float(ext.z),
        )
    except Exception:  # noqa: BLE001
        return None


def _find_downtown_west_arch_meshes() -> Dict[str, List[object]]:
    """Scan /Game/Downtown_West for REAL modular architectural StaticMeshes (walls/bricks, windows, doors, roofs/cornices, awnings, columns, signs, HVAC, full buildings)."""
    cats: Dict[str, List[object]] = {
        "building": [],
        "wall": [],
        "window": [],
        "door": [],
        "roof": [],
        "awning": [],
        "column": [],
        "sign": [],
        "hvac": [],
    }
    if unreal is None:
        return cats
    try:
        ar = unreal.AssetRegistryHelpers.get_asset_registry()
        assets = ar.get_assets_by_path("/Game/Downtown_West", recursive=True)
    except Exception:  # noqa: BLE001
        return cats

    limits = {
        "building": (12, 350.0, 6500.0),
        "wall": (18, 80.0, 1400.0),
        "window": (12, 50.0, 900.0),
        "door": (10, 60.0, 700.0),
        "roof": (10, 80.0, 1600.0),
        "awning": (8, 80.0, 900.0),
        "column": (8, 15.0, 650.0),
        "sign": (10, 40.0, 900.0),
        "hvac": (8, 30.0, 650.0),
    }
    import re
    skip_words = ("collision", "lod", "proxy", "merge", "decal", "foliage", "leaf", "bark", "sky", "road", "sidewalk", "curb", "ground", "terrain", "grass")
    foliage_re = re.compile(r"(?:^|[^a-z])(tree|trees|bush|bushes|palm|palms|hedge|hedges)(?:[^a-z]|$)")
    modular_part_words = ("wall", "win", "door", "trim", "roof", "awning", "sign", "column", "pillar", "pilaster", "corner", "step", "stair", "rail", "ledge", "cornice", "floor", "frame", "glass", "panel", "facade", "brick", "stucco", "plaster", "stone")

    for data in assets:
        if str(data.asset_class_path.asset_name) != "StaticMesh":
            continue
        nm = str(data.asset_name).lower()
        pkg = str(data.package_name).lower()
        if any(s in nm for s in skip_words) or foliage_re.search(nm) or any(s in pkg for s in ("foliage", "decal", "material")):
            continue

        is_part = any(w in nm for w in modular_part_words)
        slot = None
        if not is_part and any(w in nm for w in ("building", "bldg", "storefront", "shop", "house", "hotel", "cafe", "restaurant", "theater", "garage", "apartment")):
            slot = "building"
        elif any(w in nm for w in ("awning", "canopy", "overhang", "marque")):
            slot = "awning"
        elif any(w in nm for w in ("window", "win_", "_win", "glass_panel", "showcase")):
            slot = "window"
        elif any(w in nm for w in ("door", "entrance", "entry", "rollup", "shutter", "gate")):
            slot = "door"
        elif any(w in nm for w in ("cornice", "parapet", "trim", "ledge", "roof", "molding", "moulding")):
            slot = "roof"
        elif any(w in nm for w in ("pillar", "column", "pilaster")):
            slot = "column"
        elif any(w in nm for w in ("hvac", "vent", "duct", "chimney", "water_tower", "tank", "antenna", "air_cond", "ac_unit", "ac_", "_ac", "exhaust", "cooler", "cooling", "roofunit", "rooftop", "fan")):
            slot = "hvac"
        elif any(w in nm for w in ("sign", "billboard", "neon", "banner", "plaque")):
            slot = "sign"
        elif any(w in nm for w in ("wall", "brick", "masonry", "facade", "panel", "stucco", "plaster", "stone", "siding", "modular", "pier", "arch", "block")):
            slot = "wall"

        if slot is None:
            continue
        max_count, min_span, max_span = limits[slot]
        if len(cats[slot]) >= max_count:
            continue
        try:
            obj = data.get_asset()
            info = _get_mesh_bbox_info(obj)
            if info is None:
                continue
            dx, dy, dz, _, _, _ = info
            largest = max(dx, dy, dz)
            if largest < min_span or largest > max_span:
                continue
            if slot == "building" and min(dx, dy) < 250.0:
                slot = "wall"
                if len(cats["wall"]) >= limits["wall"][0]:
                    continue
            cats[slot].append(obj)
        except Exception:  # noqa: BLE001
            continue

    summary = {k: [str(m.get_name()) for m in v] for k, v in cats.items() if v}
    _log(f"Downtown_West modular architecture pool: { {k: len(v) for k, v in cats.items()} } | samples={summary}")
    return cats


def _spawn_fitted_dw_mesh(
    actor_sub,
    mesh,
    label: str,
    target_cx: float,
    target_cy: float,
    target_base_z: float,
    target_len: float,
    target_thick: float,
    target_h: float,
    yaw_deg: float = 0.0,
    mat_override=None,
    uniform_scale: bool = False,
) -> bool:
    """Spawn a Downtown_West modular mesh aligned cleanly to target_len along local X, target_thick along Y, and seated flush on target_base_z."""
    import math
    info = _get_mesh_bbox_info(mesh)
    if info is None:
        return False
    dx, dy, dz, b_cx, b_cy, b_min_z = info
    # Rotate by +90 if the mesh's natural wide axis is Y instead of X
    final_yaw = float(yaw_deg)
    mesh_len, mesh_thick = dx, dy
    if dy > dx * 1.15:
        final_yaw += 90.0
        mesh_len, mesh_thick = dy, dx

    sx = max(0.08, min(12.0, float(target_len) / max(mesh_len, 1.0)))
    sy = max(0.08, min(12.0, float(target_thick) / max(mesh_thick, 1.0)))
    sz = max(0.08, min(12.0, float(target_h) / max(dz, 1.0)))
    if uniform_scale:
        u = min(sx, sy, sz) if target_thick > 0 else min(sx, sz)
        sx = sy = sz = max(0.15, min(6.0, u))

    # Compensate pivot offset in world XY after rotation so mesh sits centered at (target_cx, target_cy)
    rad = math.radians(final_yaw)
    cos_a, sin_a = math.cos(rad), math.sin(rad)
    # Apply scale in mesh's unrotated local frame
    lsx, lsy = (sy, sx) if dy > dx * 1.15 else (sx, sy)
    off_lx = b_cx * lsx
    off_ly = b_cy * lsy
    world_off_x = off_lx * cos_a - off_ly * sin_a
    world_off_y = off_lx * sin_a + off_ly * cos_a
    world_z = float(target_base_z) - b_min_z * sz

    act = actor_sub.spawn_actor_from_class(
        unreal.StaticMeshActor,
        unreal.Vector(float(target_cx) - world_off_x, float(target_cy) - world_off_y, world_z),
        unreal.Rotator(roll=0.0, pitch=0.0, yaw=final_yaw),
    )
    if act is None:
        return False
    act.set_actor_label(label)
    comp = act.static_mesh_component
    comp.set_mobility(unreal.ComponentMobility.MOVABLE)
    comp.set_static_mesh(mesh)
    act.set_actor_scale3d(unreal.Vector(lsx, lsy, sz))
    if mat_override is not None:
        try:
            comp.set_material(0, mat_override)
        except Exception:  # noqa: BLE001
            pass
    return True


def _build_custom_dw_building(
    actor_sub,
    cube_mesh,
    dw_arch: Optional[Dict[str, List[object]]],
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
    floor_mat=None,
    glass_mat=None,
    sign_mat=None,
    stories: int = 1,
    hollow: bool = True,
) -> int:
    """Build a custom architectural building composed from real Downtown_West modular bricks/walls, windows, doors, columns, cornices, awnings & HVAC!"""
    arch = dw_arch or {}
    walls = arch.get("wall", [])
    windows = arch.get("window", [])
    doors = arch.get("door", [])
    roofs = arch.get("roof", [])
    awnings = arch.get("awning", [])
    columns = arch.get("column", [])
    signs = arch.get("sign", [])
    hvacs = arch.get("hvac", [])

    # Always use the rock-solid hollow textured shell as our clean walkable collision/foundation base
    # whenever no modular wall meshes are present, OR as the exact floor/roof structural backing.
    if not walls:
        _spawn_building_shell(
            actor_sub,
            cube_mesh,
            prefix,
            cx,
            cy,
            sx,
            sy,
            height,
            wall_mat,
            trim_mat,
            door_side=door_side,
            door_width=door_width,
            base_z=base_z,
            floor_mat=floor_mat,
            glass_mat=glass_mat,
            sign_mat=sign_mat,
        )
        # Still layer any available real Downtown_West detail pieces on top!
        dw_count = 0
        hx, hy = sx * 0.5, sy * 0.5
        if hvacs:
            if _spawn_fitted_dw_mesh(actor_sub, hvacs[0], f"{prefix}_DW_HVAC", cx - sx * 0.16, cy + sy * 0.14, base_z + height + 28.0, 150.0, 120.0, 95.0, 0.0, None, True):
                dw_count += 1
        if awnings:
            out_x, out_y, a_yaw = (hx + 68.0, 0.0, 90.0) if door_side == "east" else ((-hx - 68.0, 0.0, -90.0) if door_side == "west" else ((0.0, hy + 68.0, 0.0) if door_side == "north" else (0.0, -hy - 68.0, 180.0)))
            if _spawn_fitted_dw_mesh(actor_sub, awnings[0], f"{prefix}_DW_Awning", cx + out_x, cy + out_y, base_z + 240.0, door_width + 140.0, 120.0, 85.0, a_yaw):
                dw_count += 1
        if signs:
            out_x, out_y, s_yaw = (hx + 32.0, 0.0, 90.0) if door_side == "east" else ((-hx - 32.0, 0.0, -90.0) if door_side == "west" else ((0.0, hy + 32.0, 0.0) if door_side == "north" else (0.0, -hy - 32.0, 180.0)))
            if _spawn_fitted_dw_mesh(actor_sub, signs[0], f"{prefix}_DW_Sign", cx + out_x, cy + out_y, base_z + 290.0, door_width + 80.0, 32.0, 72.0, s_yaw):
                dw_count += 1
        return dw_count

    # === Full modular Downtown_West brick/wall construction ===
    # Pick a cohesive Downtown_West architectural family per building (e.g. build_b, build_d, cafe_a)
    # so walls, windows, doors, trims, and pillars match cleanly instead of mixing styles randomly.
    import hashlib
    def _dw_family(mesh) -> str:
        nm_l = str(mesh.get_name()).lower()
        for tok in ("cafe_a", "cafe_b", "build_a", "build_b", "build_c", "build_d", "build_e", "building_a", "building_b", "building_c", "building_d"):
            if tok in nm_l:
                return tok
        return "other"

    def _pick_family(pool: List[object], fam: str) -> List[object]:
        if not pool or not fam:
            return pool
        matched = [m for m in pool if _dw_family(m) == fam]
        return matched if matched else pool

    available_fams = sorted({_dw_family(m) for m in walls if _dw_family(m) != "other"})
    seed_int = int(hashlib.md5(prefix.encode("utf-8")).hexdigest()[:8], 16)
    chosen_fam = available_fams[seed_int % len(available_fams)] if available_fams else ""
    walls = _pick_family(walls, chosen_fam)
    windows = _pick_family(windows, chosen_fam)
    doors = _pick_family(doors, chosen_fam)
    roofs = _pick_family(roofs, chosen_fam)
    columns = _pick_family(columns, chosen_fam)

    dw_count = 0
    wall_t = 38.0
    hx, hy = sx * 0.5, sy * 0.5
    f_mat = floor_mat or trim_mat
    g_mat = glass_mat or trim_mat
    sg_mat = sign_mat or trim_mat
    story_count = max(1, int(stories))
    story_h = float(height) / float(story_count)
    door_h = min(250.0, story_h * 0.72)

    # Grounded foundation + walkable interior floor + roof slab
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Foundation", (cx, cy, base_z - 12.0), ((sx + 84.0) / 100.0, (sy + 84.0) / 100.0, 0.24), trim_mat)
    if hollow:
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_Floor", (cx, cy, base_z + 1.0), (sx / 100.0, sy / 100.0, 0.08), f_mat)
    roof_z = base_z + height + 12.0
    _spawn_box(actor_sub, cube_mesh, f"{prefix}_Roof", (cx, cy, roof_z), ((sx + 60.0) / 100.0, (sy + 60.0) / 100.0, 0.24), trim_mat)

    def _tile_wall_span(name: str, px: float, py: float, span_len: float, yaw: float, z0: float, h_seg: float, w_idx: int, out_nx: float, out_ny: float, add_win: bool) -> None:
        nonlocal dw_count
        if span_len < 30.0:
            return
        bay_target = 360.0
        n_bays = max(1, int(round(span_len / bay_target)))
        bay_w = span_len / float(n_bays)
        import math
        rad = math.radians(yaw)
        dir_x, dir_y = math.cos(rad), math.sin(rad)
        for bi in range(n_bays):
            offset = -span_len * 0.5 + (bi + 0.5) * bay_w
            bx = px + dir_x * offset
            by = py + dir_y * offset
            w_mesh = walls[(w_idx + seed_int + bi) % len(walls)]
            if _spawn_fitted_dw_mesh(actor_sub, w_mesh, f"{name}_DWWall_{bi}", bx, by, z0, bay_w + 6.0, wall_t, h_seg, yaw, None):
                dw_count += 1
            else:
                _spawn_box_rot(actor_sub, cube_mesh, f"{name}_Wall_{bi}", (bx, by, z0 + h_seg * 0.5), (bay_w / 100.0, wall_t / 100.0, h_seg / 100.0), yaw, wall_mat)
            if add_win and bay_w >= 180.0 and h_seg >= 210.0:
                wx = bx + out_nx * (wall_t * 0.5 + 8.0)
                wy = by + out_ny * (wall_t * 0.5 + 8.0)
                if windows:
                    win_mesh = windows[(w_idx + bi) % len(windows)]
                    if _spawn_fitted_dw_mesh(actor_sub, win_mesh, f"{name}_DWWin_{bi}", wx, wy, z0 + h_seg * 0.28, min(190.0, bay_w * 0.62), 18.0, min(175.0, h_seg * 0.52), yaw):
                        dw_count += 1
                else:
                    _spawn_box_rot(actor_sub, cube_mesh, f"{name}_WinGlass_{bi}", (wx, wy, z0 + h_seg * 0.52), (min(1.6, bay_w * 0.52 / 100.0), 0.08, min(1.35, h_seg * 0.42 / 100.0)), yaw, g_mat)

    sides = [
        ("South", cx, cy - hy, sx, 0.0, 0.0, -1.0, "south"),
        ("North", cx, cy + hy, sx, 180.0, 0.0, 1.0, "north"),
        ("East", cx + hx, cy, sy, 90.0, 1.0, 0.0, "east"),
        ("West", cx - hx, cy, sy, -90.0, -1.0, 0.0, "west"),
    ]
    for s_idx, (sname, px, py, span_len, yaw, nx, ny, skey) in enumerate(sides):
        import math
        rad = math.radians(yaw)
        dir_x, dir_y = math.cos(rad), math.sin(rad)
        for st in range(story_count):
            z0 = base_z + st * story_h
            is_door_here = (hollow and st == 0 and skey == door_side)
            if is_door_here:
                side_len = (span_len - door_width) * 0.5
                if side_len > 25.0:
                    off_mag = door_width * 0.5 + side_len * 0.5
                    _tile_wall_span(f"{prefix}_{sname}_L", px - dir_x * off_mag, py - dir_y * off_mag, side_len, yaw, z0, story_h, s_idx + st, nx, ny, True)
                    _tile_wall_span(f"{prefix}_{sname}_R", px + dir_x * off_mag, py + dir_y * off_mag, side_len, yaw, z0, story_h, s_idx + st + 2, nx, ny, True)
                # Door header + optional real Downtown_West doorway frame/awning/sign
                hdr_h = max(story_h - door_h, 36.0)
                _spawn_box_rot(actor_sub, cube_mesh, f"{prefix}_{sname}_DoorHdr", (px, py, z0 + door_h + hdr_h * 0.5), (door_width / 100.0, wall_t / 100.0 + 0.08, hdr_h / 100.0), yaw, trim_mat)
                if doors:
                    _spawn_fitted_dw_mesh(actor_sub, doors[s_idx % len(doors)], f"{prefix}_DWDoor", px + nx * 10.0, py + ny * 10.0, z0, door_width + 24.0, 26.0, door_h, yaw)
                    dw_count += 1
                if awnings:
                    _spawn_fitted_dw_mesh(actor_sub, awnings[s_idx % len(awnings)], f"{prefix}_DWAwning", px + nx * 72.0, py + ny * 72.0, z0 + door_h + 6.0, door_width + 150.0, 125.0, 72.0, yaw)
                    dw_count += 1
                else:
                    _spawn_box_rot(actor_sub, cube_mesh, f"{prefix}_Awning", (px + nx * 66.0, py + ny * 66.0, z0 + door_h + 12.0), ((door_width + 130.0) / 100.0, 1.15, 0.14), yaw, trim_mat)
                if signs:
                    _spawn_fitted_dw_mesh(actor_sub, signs[s_idx % len(signs)], f"{prefix}_DWSign", px + nx * 30.0, py + ny * 30.0, z0 + door_h + 44.0, door_width + 110.0, 26.0, 62.0, yaw)
                    dw_count += 1
                else:
                    _spawn_box_rot(actor_sub, cube_mesh, f"{prefix}_SignBar", (px + nx * 26.0, py + ny * 26.0, z0 + door_h + 48.0), ((door_width + 110.0) / 100.0, 0.12, 0.44), yaw, sg_mat)
                _spawn_box_rot(actor_sub, cube_mesh, f"{prefix}_Step", (px + nx * 46.0, py + ny * 46.0, base_z + 3.0), ((door_width + 46.0) / 100.0, 0.92, 0.12), yaw, trim_mat)
            else:
                _tile_wall_span(f"{prefix}_{sname}_F{st}", px, py, span_len, yaw, z0, story_h, s_idx + st * 3, nx, ny, True)

        # Roofline cornice / parapet along top of every facade
        if roofs:
            if _spawn_fitted_dw_mesh(actor_sub, roofs[s_idx % len(roofs)], f"{prefix}_DWCornice_{sname}", px + nx * 12.0, py + ny * 12.0, base_z + height + 2.0, span_len + 64.0, 56.0, 66.0, yaw, None):
                dw_count += 1
        else:
            _spawn_box_rot(actor_sub, cube_mesh, f"{prefix}_Parapet_{sname}", (px + nx * 12.0, py + ny * 12.0, base_z + height + 36.0), ((span_len + 60.0) / 100.0, 0.28, 0.56), yaw, trim_mat)

    # Corner columns/pilasters using real Downtown_West pillars when available
    for ci, (sx_i, sy_i) in enumerate([(-1.0, -1.0), (1.0, -1.0), (-1.0, 1.0), (1.0, 1.0)]):
        px_c, py_c = cx + sx_i * (hx + 6.0), cy + sy_i * (hy + 6.0)
        if columns:
            if _spawn_fitted_dw_mesh(actor_sub, columns[ci % len(columns)], f"{prefix}_DWCol_{ci}", px_c, py_c, base_z, 52.0, 52.0, height + 18.0, 0.0, None):
                dw_count += 1
                continue
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_Pilaster_{ci}", (px_c, py_c, base_z + height * 0.5), (0.48, 0.48, (height + 16.0) / 100.0), trim_mat)

    # Rooftop HVAC / vent details
    if hvacs:
        if _spawn_fitted_dw_mesh(actor_sub, hvacs[0], f"{prefix}_DWHVAC_0", cx - sx * 0.18, cy + sy * 0.16, roof_z + 12.0, 155.0, 125.0, 95.0, 0.0, None, True):
            dw_count += 1
        if len(hvacs) > 1 and _spawn_fitted_dw_mesh(actor_sub, hvacs[1], f"{prefix}_DWHVAC_1", cx + sx * 0.20, cy - sy * 0.14, roof_z + 12.0, 110.0, 110.0, 82.0, 90.0, None, True):
            dw_count += 1
    else:
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_RoofAC", (cx - sx * 0.18, cy + sy * 0.16, roof_z + 44.0), (1.35, 1.05, 0.72), trim_mat)
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_RoofVent", (cx + sx * 0.20, cy - sy * 0.14, roof_z + 36.0), (0.68, 0.68, 0.56), trim_mat)
    return dw_count


def _spawn_road_loop_markers(actor_sub, points: List[tuple], loop_name: str = "CL_RoadLoop") -> None:
    """Emit tagged road-center waypoints so C++ ambient traffic sticks strictly to paved roads."""
    for idx, pt in enumerate(points):
        tag = f"{loop_name}_{idx}"
        _spawn_marker(actor_sub, tag, (float(pt[0]), float(pt[1]), float(pt[2])))


def _spawn_streetlamp(actor_sub, cube_mesh, label: str, x: float, y: float, arm_dir_x: float, mat_pole, mat_bulb, dw_lamp_mesh=None) -> None:
    if dw_lamp_mesh is not None:
        yaw = 0.0 if arm_dir_x >= 0.0 else 180.0
        if _spawn_fitted_dw_mesh(actor_sub, dw_lamp_mesh, f"{label}_DWLamp", x, y, 0.0, 140.0, 90.0, 480.0, yaw, None, True):
            _spawn_point_light(actor_sub, f"{label}_Light", (x + arm_dir_x * 90.0, y, 420.0), (1.0, 0.78, 0.48), 780.0, 1450.0)
            return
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
    if (project_dir / "Content" / "CitySampleCrowd" / "Character" / "Female").is_dir():
        wanted_dirs.append("/Game/CitySampleCrowd/Character/Female")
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

    # Register all CartelLife3D travelable district maps so Package .exe cooks them all!
    map_cook_entries = [
        "/Game/Maps/L_CartelBlock_Main",
        "/Game/Maps/L_CartelCity_Main",
        "/Game/Maps/L_Cartel_Warehouses",
        "/Game/Maps/L_Cartel_Mansion",
        "/Game/Maps/L_Cartel_Airport",
    ]
    missing_maps = []
    for mp in map_cook_entries:
        line = f'+MapsToCook=(FilePath="{mp}")'
        if mp not in existing:
            missing_maps.append(line)
    if missing_maps:
        section = "[/Script/UnrealEd.ProjectPackagingSettings]"
        if section in existing:
            existing = existing.replace(section, section + "\n" + "\n".join(missing_maps), 1)
        else:
            existing = existing.rstrip() + "\n\n" + section + "\n" + "\n".join(missing_maps) + "\n"
        ini_path.write_text(existing, encoding="utf-8")
        _log(f"Added {len(missing_maps)} MapsToCook district map entries to DefaultGame.ini")


def _spawn_plot_banner(actor_sub, cube_mesh, plot_key: str, loc: tuple, scale: tuple, mat=None):
    """Spawn a tagged banner bar (CL_Banner_<Key>) dynamically recolored by C++ on gang takeover!"""
    return _spawn_box(
        actor_sub,
        cube_mesh,
        f"CL_Banner_{plot_key}",
        loc,
        scale,
        mat,
        tag=f"CL_Banner_{plot_key}",
    )


def _setup_district_atmosphere(actor_sub, sun_pitch: float, sun_yaw: float, sun_intensity: float, sun_rgb: tuple, sky_intensity: float, fog_density: float) -> None:
    """Apply zero-bake moody lighting and locked exposure for any district map."""
    sun = actor_sub.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 2600), unreal.Rotator(roll=0.0, pitch=sun_pitch, yaw=sun_yaw))
    if sun:
        sun.set_actor_label("CL_SunLight")
        sun.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        sun.light_component.set_intensity(sun_intensity)
        sun.light_component.set_light_color(unreal.LinearColor(sun_rgb[0], sun_rgb[1], sun_rgb[2], 1.0))

    actor_sub.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(0, 0, 0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
    sky = actor_sub.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(0, 0, 700), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
    if sky:
        sky.light_component.set_mobility(unreal.ComponentMobility.MOVABLE)
        sky.light_component.set_intensity(sky_intensity)
        _safe_set_prop(sky.light_component, "real_time_capture", True)

    fog = actor_sub.spawn_actor_from_class(unreal.ExponentialHeightFog, unreal.Vector(0, 0, 0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
    if fog and hasattr(fog, "component"):
        _safe_set_prop(fog.component, "fog_density", fog_density)
        _safe_set_prop(fog.component, "volumetric_fog", False)

    ppv = actor_sub.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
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


def _spawn_plot_or_shell(
    actor_sub,
    cube_mesh,
    project_dir: Path,
    mats: Dict[str, object],
    prefix: str,
    glb_name: str,
    cx: float,
    cy: float,
    sx: float,
    sy: float,
    h: float,
    w_slot: str,
    t_slot: str,
    door_side: str,
    door_w: float,
    banner_key: Optional[str] = None,
    dw_arch: Optional[Dict[str, List[object]]] = None,
    stories: int = 1,
) -> None:
    """Build plot from real Downtown_West modular bricks/walls/windows/doors/cornices (preferred), fallback to Blender plot GLB if opted in, else detailed storefront shell + sculpted SM_C2C_* interior props."""
    prefer_blender = os.environ.get("CL_PREFER_BLENDER_PLOTS") == "1"
    has_dw_walls = bool(dw_arch and dw_arch.get("wall"))
    glb_mesh = _try_import_blender_plot_glb(project_dir, glb_name) if (glb_name and (prefer_blender or not has_dw_walls)) else None
    if glb_mesh is not None and (prefer_blender or not has_dw_walls):
        glb_actor = actor_sub.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(cx, cy, 0.0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
        if glb_actor:
            glb_actor.set_actor_label(f"{prefix}_BlenderMesh")
            glb_actor.static_mesh_component.set_mobility(unreal.ComponentMobility.MOVABLE)
            glb_actor.static_mesh_component.set_static_mesh(glb_mesh)
    else:
        _build_custom_dw_building(
            actor_sub,
            cube_mesh,
            dw_arch,
            prefix,
            cx,
            cy,
            sx,
            sy,
            h,
            mats.get(w_slot),
            mats.get(t_slot),
            door_side=door_side,
            door_width=door_w,
            base_z=0.0,
            floor_mat=mats.get("tile") or mats.get("concrete"),
            glass_mat=mats.get("glass") or mats.get("trim"),
            sign_mat=mats.get("stripe") or mats.get("trim"),
            stories=stories,
            hollow=True,
        )
    # Dress every plot interior/exterior with sculpted SM_C2C_* Blender props
    _dress_plot_interior(actor_sub, project_dir, prefix, cx, cy, 0.0)
    if banner_key:
        bx, by = cx, cy
        if door_side == "east":
            bx += sx * 0.5 + 32.0
        elif door_side == "west":
            bx -= sx * 0.5 + 32.0
        elif door_side == "north":
            by += sy * 0.5 + 32.0
        else:
            by -= sy * 0.5 + 32.0
        scale = (0.18, 2.8, 0.42) if door_side in ("east", "west") else (2.8, 0.18, 0.42)
        _spawn_plot_banner(actor_sub, cube_mesh, banner_key, (bx, by, h - 55.0), scale, mats.get("stripe") or mats.get("trim"))


def _build_companion_district_maps(
    project_dir: Path,
    level_sub,
    actor_sub,
    cube_mesh,
    mats: Dict[str, object],
    dw_props: Optional[Dict[str, List[object]]] = None,
    dw_arch: Optional[Dict[str, List[object]]] = None,
    companion_errors_out: Optional[List[str]] = None,
) -> List[str]:
    """Build all 4 dedicated rich district maps with full roads, curbs, crosswalks, custom Downtown_West modular buildings, Downtown_West props, C2C Blender props & road-loop waypoints."""
    built: List[str] = []
    ue_sub = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    props = dw_props or {}
    arch = dw_arch or {}
    full_bldgs = arch.get("building", [])
    trees = props.get("tree", [])
    benches = props.get("bench", [])
    planters = props.get("planter", [])
    misc_props = props.get("prop", [])
    lamps = props.get("lamp", [])

    companion_errors: List[str] = companion_errors_out if companion_errors_out is not None else []

    def _new_district(map_pkg: str) -> bool:
        try:
            if unreal.EditorAssetLibrary.does_asset_exist(map_pkg):
                unreal.EditorAssetLibrary.delete_asset(map_pkg)
        except Exception as exc:  # noqa: BLE001
            _log(f"delete_asset notice for {map_pkg}: {exc}")
        ok = False
        try:
            ok = bool(level_sub.new_level(map_pkg))
        except Exception as exc:  # noqa: BLE001
            _log(f"new_level warning for {map_pkg}: {exc}")
            ok = False
        if not ok:
            try:
                blank_world = unreal.EditorLoadingAndSavingUtils.new_blank_map(False)
                ok = blank_world is not None
                _log(f"new_blank_map fallback for {map_pkg} -> {ok}")
            except Exception as exc:  # noqa: BLE001
                err = f"{map_pkg}: new_level/new_blank_map failed ({exc})"
                companion_errors.append(err)
                _log(err)
                return False
        world = ue_sub.get_editor_world() if ue_sub else None
        if world:
            _safe_set_prop(world.get_world_settings(), "force_no_precomputed_lighting", True)
        return ok

    def _save_district_map(map_pkg: str, district_label: str) -> bool:
        world = ue_sub.get_editor_world() if ue_sub else None
        saved = False
        try:
            if world is not None:
                saved = bool(unreal.EditorLoadingAndSavingUtils.save_map(world, map_pkg))
                _log(f"save_map({map_pkg}) -> {saved}")
        except Exception as exc:  # noqa: BLE001
            _log(f"save_map warning for {map_pkg}: {exc}")
        if not saved:
            try:
                saved = bool(level_sub.save_current_level())
                _log(f"save_current_level fallback({map_pkg}) -> {saved}")
            except Exception as exc:  # noqa: BLE001
                _log(f"save_current_level warning for {map_pkg}: {exc}")
        umap_name = map_pkg.split("/")[-1]
        umap_file = project_dir / "Content" / "Maps" / f"{umap_name}.umap"
        exists_ok = umap_file.exists()
        if saved and (exists_ok or not (project_dir / "Content" / "Maps").exists()):
            built.append(map_pkg)
            _log(f"Built custom district map ({district_label}): {map_pkg}")
            return True
        if saved and exists_ok:
            built.append(map_pkg)
            return True
        err = f"{map_pkg}: save failed (saved={saved}, fileExists={exists_ok})"
        companion_errors.append(err)
        _log(err)
        return False

    def _scatter_street_dressing(coords: List[tuple], prefix: str) -> None:
        for idx, (px, py, yaw) in enumerate(coords):
            if trees:
                _spawn_dw_mesh(actor_sub, trees[idx % len(trees)], f"{prefix}_Tree_{idx}", (px, py, 0.0), yaw=yaw, scale=1.0)
            else:
                _spawn_box(actor_sub, cube_mesh, f"{prefix}_Planter_{idx}", (px, py, 35.0), (1.1, 1.1, 0.7), mats.get("concrete"))
            if benches and idx % 2 == 0:
                _spawn_dw_mesh(actor_sub, benches[idx % len(benches)], f"{prefix}_Bench_{idx}", (px + 140.0, py, 0.0), yaw=yaw + 90.0)
            if planters and idx % 2 == 1:
                _spawn_dw_mesh(actor_sub, planters[idx % len(planters)], f"{prefix}_Pot_{idx}", (px - 130.0, py, 0.0), yaw=yaw)
            if misc_props and idx % 3 == 0:
                _spawn_dw_mesh(actor_sub, misc_props[idx % len(misc_props)], f"{prefix}_Prop_{idx}", (px + 90.0, py - 120.0, 0.0), yaw=yaw)

    def _spawn_skyline_ring(blocks: List[tuple]) -> None:
        """Populate surrounding blocks with real Downtown_West buildings OR custom multi-story modular brick/window/cornice towers (zero plain boxes!)."""
        for idx, (b_name, bx, by, bsx, bsy, bh, bslot) in enumerate(blocks):
            face_yaw = 180.0 if by > 0 else (0.0 if by < 0 else (-90.0 if bx > 0 else 90.0))
            if full_bldgs:
                b_mesh = full_bldgs[idx % len(full_bldgs)]
                if _spawn_fitted_dw_mesh(actor_sub, b_mesh, f"{b_name}_DWBldg", bx, by, 0.0, max(bsx, bsy) * 0.92, min(bsx, bsy) * 0.92, bh, face_yaw):
                    continue
            stories = max(2, min(5, int(round(bh / 420.0))))
            _build_custom_dw_building(
                actor_sub,
                cube_mesh,
                arch,
                b_name,
                bx,
                by,
                bsx,
                bsy,
                bh,
                mats.get(bslot),
                mats.get("trim"),
                door_side="south" if by > 0 else "north",
                door_width=320.0,
                base_z=0.0,
                floor_mat=mats.get("concrete"),
                glass_mat=mats.get("glass") or mats.get("trim"),
                sign_mat=mats.get("stripe") or mats.get("trim"),
                stories=stories,
                hollow=False,
            )

    def _spawn_plaza_pad(prefix: str, cx: float, cy: float, sx: float, sy: float, mat_slot: str = "tile") -> None:
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_Pad", (cx, cy, -6.0), (sx / 100.0, sy / 100.0, 0.14), mats.get(mat_slot) or mats.get("concrete"))
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_CurbN", (cx, cy + sy * 0.5, 4.0), ((sx + 40.0) / 100.0, 0.34, 0.18), mats.get("concrete"))
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_CurbS", (cx, cy - sy * 0.5, 4.0), ((sx + 40.0) / 100.0, 0.34, 0.18), mats.get("concrete"))
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_CurbE", (cx + sx * 0.5, cy, 4.0), (0.34, (sy + 40.0) / 100.0, 0.18), mats.get("concrete"))
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_CurbW", (cx - sx * 0.5, cy, 4.0), (0.34, (sy + 40.0) / 100.0, 0.18), mats.get("concrete"))

    def _build_custom_park(
        prefix: str,
        cx: float,
        cy: float,
        sx: float,
        sy: float,
        has_fountain: bool = True,
        has_gazebo: bool = False,
        has_kiosk: bool = False,
    ) -> None:
        """Build a rich custom urban park with grass lawn, brick cross-paths, fountain/gazebo/kiosk, lamps & Downtown_West trees/benches/planters."""
        grass_mat = mats.get("grass") or mats.get("concrete")
        water_mat = mats.get("water") or mats.get("glass") or mats.get("tile")
        path_mat = mats.get("brick") or mats.get("concrete")
        trim_mat = mats.get("trim") or mats.get("concrete")
        curb_mat = mats.get("concrete") or trim_mat
        cols = arch.get("column", [])
        hx, hy = sx * 0.5, sy * 0.5

        # Lawn slab + low concrete perimeter curb framing the park cleanly
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_Lawn", (cx, cy, -3.0), (sx / 100.0, sy / 100.0, 0.14), grass_mat)
        for s_lbl, loc, sc in (
            (f"{prefix}_CurbN", (cx, cy + hy, 6.0), ((sx + 48.0) / 100.0, 0.36, 0.22)),
            (f"{prefix}_CurbS", (cx, cy - hy, 6.0), ((sx + 48.0) / 100.0, 0.36, 0.22)),
            (f"{prefix}_CurbE", (cx + hx, cy, 6.0), (0.36, (sy + 48.0) / 100.0, 0.22)),
            (f"{prefix}_CurbW", (cx - hx, cy, 6.0), (0.36, (sy + 48.0) / 100.0, 0.22)),
        ):
            _spawn_box(actor_sub, cube_mesh, s_lbl, loc, sc, curb_mat)

        # Crossed brick footpaths + central circular/square stone plaza
        path_w = min(280.0, min(sx, sy) * 0.14)
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_PathNS", (cx, cy, 2.5), (path_w / 100.0, (sy - 20.0) / 100.0, 0.08), path_mat)
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_PathEW", (cx, cy, 2.5), ((sx - 20.0) / 100.0, path_w / 100.0, 0.08), path_mat)
        hub_sz = min(880.0, min(sx, sy) * 0.32)
        _spawn_box(actor_sub, cube_mesh, f"{prefix}_PlazaHub", (cx, cy, 4.0), (hub_sz / 100.0, hub_sz / 100.0, 0.10), mats.get("tile") or curb_mat)

        if has_fountain:
            f_sz = min(460.0, hub_sz * 0.56)
            fh = f_sz * 0.5
            _spawn_box(actor_sub, cube_mesh, f"{prefix}_FountainWater", (cx, cy, 26.0), ((f_sz - 40.0) / 100.0, (f_sz - 40.0) / 100.0, 0.18), water_mat)
            for rim_id, rx, ry, rsx, rsy in (
                ("N", cx, cy + fh, f_sz / 100.0, 0.32),
                ("S", cx, cy - fh, f_sz / 100.0, 0.32),
                ("E", cx + fh, cy, 0.32, f_sz / 100.0),
                ("W", cx - fh, cy, 0.32, f_sz / 100.0),
            ):
                _spawn_box(actor_sub, cube_mesh, f"{prefix}_FountainRim_{rim_id}", (rx, ry, 28.0), (rsx, rsy, 0.52), curb_mat)
            _spawn_box(actor_sub, cube_mesh, f"{prefix}_FountainPedestal", (cx, cy, 74.0), (0.68, 0.68, 1.32), curb_mat)
            _spawn_box(actor_sub, cube_mesh, f"{prefix}_FountainBowl", (cx, cy, 134.0), (1.35, 1.35, 0.22), trim_mat)
            _spawn_box(actor_sub, cube_mesh, f"{prefix}_FountainJet", (cx, cy, 186.0), (0.24, 0.24, 1.10), water_mat)
            _spawn_point_light(actor_sub, f"{prefix}_FountainGlow", (cx, cy, 165.0), (0.58, 0.88, 1.0), 820.0, 1250.0)

        if has_gazebo and sx >= 2200.0 and sy >= 1800.0:
            gx, gy = cx + sx * 0.27, cy + sy * 0.26
            _spawn_box(actor_sub, cube_mesh, f"{prefix}_GazeboDeck", (gx, gy, 18.0), (5.0, 5.0, 0.34), curb_mat)
            for ci, (ox, oy) in enumerate(((-200.0, -200.0), (200.0, -200.0), (-200.0, 200.0), (200.0, 200.0))):
                if cols:
                    if _spawn_fitted_dw_mesh(actor_sub, cols[ci % len(cols)], f"{prefix}_GazeboDWCol_{ci}", gx + ox, gy + oy, 30.0, 38.0, 38.0, 290.0, 0.0, None):
                        continue
                _spawn_box(actor_sub, cube_mesh, f"{prefix}_GazeboCol_{ci}", (gx + ox, gy + oy, 175.0), (0.28, 0.28, 2.9), trim_mat)
            _spawn_box(actor_sub, cube_mesh, f"{prefix}_GazeboRoofBase", (gx, gy, 336.0), (5.6, 5.6, 0.34), trim_mat)
            _spawn_box(actor_sub, cube_mesh, f"{prefix}_GazeboRoofCap", (gx, gy, 386.0), (3.4, 3.4, 0.72), mats.get("brick") or trim_mat)
            _spawn_point_light(actor_sub, f"{prefix}_GazeboLamp", (gx, gy, 292.0), (1.0, 0.82, 0.48), 900.0, 1200.0)

        if has_kiosk and sx >= 2000.0 and sy >= 1800.0:
            kx, ky = cx - sx * 0.27, cy - sy * 0.26
            _build_custom_dw_building(
                actor_sub,
                cube_mesh,
                arch,
                f"{prefix}_Kiosk",
                kx,
                ky,
                460.0,
                380.0,
                310.0,
                mats.get("wood") or mats.get("brick"),
                trim_mat,
                door_side="east",
                door_width=180.0,
                base_z=2.0,
                floor_mat=mats.get("tile"),
                glass_mat=mats.get("glass"),
                sign_mat=mats.get("stripe"),
                stories=1,
                hollow=False,
            )

        # Corner trees, flanking benches/planters, misc props & warm park lanterns
        inset_x, inset_y = max(240.0, hx - 320.0), max(240.0, hy - 320.0)
        tree_spots = [
            (cx - inset_x, cy + inset_y, 15.0),
            (cx + inset_x, cy + inset_y, 105.0),
            (cx - inset_x, cy - inset_y, 195.0),
            (cx + inset_x, cy - inset_y, 285.0),
        ]
        if sx >= 3200.0:
            tree_spots.extend([(cx - sx * 0.22, cy + inset_y, 45.0), (cx + sx * 0.22, cy - inset_y, 225.0)])
        for ti, (tx, ty, tyaw) in enumerate(tree_spots):
            if trees:
                _spawn_dw_mesh(actor_sub, trees[ti % len(trees)], f"{prefix}_Tree_{ti}", (tx, ty, 2.0), yaw=tyaw, scale=1.0)
            else:
                _spawn_box(actor_sub, cube_mesh, f"{prefix}_Planter_{ti}", (tx, ty, 38.0), (1.1, 1.1, 0.72), curb_mat)
                _spawn_box(actor_sub, cube_mesh, f"{prefix}_Shrub_{ti}", (tx, ty, 98.0), (0.85, 0.85, 0.85), grass_mat)

        b_off = min(hub_sz * 0.5 + 150.0, min(hx, hy) - 180.0)
        bench_spots = [
            (cx - b_off, cy + 160.0, 90.0),
            (cx + b_off, cy - 160.0, -90.0),
            (cx + 160.0, cy + b_off, 180.0),
            (cx - 160.0, cy - b_off, 0.0),
        ]
        for bi, (bx, by, byaw) in enumerate(bench_spots):
            if benches:
                _spawn_dw_mesh(actor_sub, benches[bi % len(benches)], f"{prefix}_Bench_{bi}", (bx, by, 4.0), yaw=byaw)
            if planters and bi % 2 == 0:
                _spawn_dw_mesh(actor_sub, planters[bi % len(planters)], f"{prefix}_Pot_{bi}", (bx + (90.0 if bx > cx else -90.0), by, 4.0), yaw=byaw)
            if misc_props and bi % 2 == 1:
                _spawn_dw_mesh(actor_sub, misc_props[bi % len(misc_props)], f"{prefix}_Prop_{bi}", (bx, by + (90.0 if by > cy else -90.0), 4.0), yaw=byaw)

        for li, (lx, ly, ldir) in enumerate((
            (cx - path_w * 0.85, cy + min(hy - 220.0, 980.0), 1.0),
            (cx + path_w * 0.85, cy - min(hy - 220.0, 980.0), -1.0),
            (cx + min(hx - 220.0, 980.0), cy + path_w * 0.85, -1.0),
            (cx - min(hx - 220.0, 980.0), cy - path_w * 0.85, 1.0),
        )):
            _spawn_streetlamp(actor_sub, cube_mesh, f"{prefix}_Lamp_{li}", lx, ly, ldir, trim_mat, mats.get("stripe"), lamps[li % len(lamps)] if lamps else None)

    def _build_shop_row(prefix: str, specs: List[tuple], door_side: str = "south") -> None:
        """Build tight storefront rows of varied smaller 1–2 story custom Downtown_West shops with awnings, windows, signs & sidewalk dressing."""
        for idx, (suffix, sx_pos, sy_pos, frontage_w, depth_d, h, wall_slot, stories) in enumerate(specs):
            is_ew = door_side in ("east", "west")
            bx_sz, by_sz = (depth_d, frontage_w) if is_ew else (frontage_w, depth_d)
            _build_custom_dw_building(
                actor_sub,
                cube_mesh,
                arch,
                f"{prefix}_{suffix}",
                sx_pos,
                sy_pos,
                bx_sz,
                by_sz,
                h,
                mats.get(wall_slot) or mats.get("brick"),
                mats.get("trim"),
                door_side=door_side,
                door_width=min(240.0, frontage_w * 0.42),
                base_z=0.0,
                floor_mat=mats.get("tile") or mats.get("concrete"),
                glass_mat=mats.get("glass") or mats.get("trim"),
                sign_mat=mats.get("stripe") or mats.get("trim"),
                stories=stories,
                hollow=False,
            )
            # Subtle storefront planter or bench offset clear of the door & road
            out_dx, out_dy = (depth_d * 0.5 + 115.0, 0.0) if door_side == "east" else ((-depth_d * 0.5 - 115.0, 0.0) if door_side == "west" else ((0.0, depth_d * 0.5 + 115.0) if door_side == "north" else (0.0, -depth_d * 0.5 - 115.0)))
            lat_x, lat_y = (0.0, frontage_w * 0.34) if is_ew else (frontage_w * 0.34, 0.0)
            if planters and idx % 2 == 0:
                _spawn_dw_mesh(actor_sub, planters[idx % len(planters)], f"{prefix}_{suffix}_Pot", (sx_pos + out_dx + lat_x, sy_pos + out_dy + lat_y, 0.0), yaw=0.0)
            elif benches:
                _spawn_dw_mesh(actor_sub, benches[idx % len(benches)], f"{prefix}_{suffix}_Bench", (sx_pos + out_dx - lat_x, sy_pos + out_dy - lat_y, 0.0), yaw=90.0 if is_ew else 0.0)

    def _build_custom_tower(prefix: str, cx: float, cy: float, sx: float, sy: float, height: float, wall_slot: str, door_side: str = "south", stories: int = 4) -> None:
        """Build a tall 3–5 story modular Downtown_West tower with optional setback penthouse tier so skylines never feel flat or boxy."""
        _build_custom_dw_building(
            actor_sub,
            cube_mesh,
            arch,
            prefix,
            cx,
            cy,
            sx,
            sy,
            height,
            mats.get(wall_slot) or mats.get("concrete"),
            mats.get("trim"),
            door_side=door_side,
            door_width=280.0,
            base_z=0.0,
            floor_mat=mats.get("concrete"),
            glass_mat=mats.get("glass") or mats.get("trim"),
            sign_mat=mats.get("stripe") or mats.get("trim"),
            stories=stories,
            hollow=False,
        )
        if stories >= 4 and sx >= 1100.0 and sy >= 1000.0:
            _build_custom_dw_building(
                actor_sub,
                cube_mesh,
                arch,
                f"{prefix}_Penthouse",
                cx,
                cy,
                sx * 0.66,
                sy * 0.66,
                340.0,
                mats.get("concrete") if wall_slot == "brick" else mats.get("brick"),
                mats.get("trim"),
                door_side=door_side,
                door_width=180.0,
                base_z=height + 16.0,
                floor_mat=mats.get("concrete"),
                glass_mat=mats.get("glass") or mats.get("trim"),
                sign_mat=mats.get("stripe") or mats.get("trim"),
                stories=1,
                hollow=False,
            )

    # 1) L_CartelCity_Main — "Midtown Commons & Market Row": Central Urban Park + Fountain + Gazebo + West Market Shops + East Towers + Plazas
    city_pkg = "/Game/Maps/L_CartelCity_Main"
    if _new_district(city_pkg):
        _setup_district_atmosphere(actor_sub, -32, 40, 2.5, (1.0, 0.90, 0.78), 0.58, 0.0065)
        _spawn_box(actor_sub, cube_mesh, "City_Base", (0, 0, -28), (260.0, 260.0, 0.4), mats.get("concrete"))
        # Distinct park-framing boulevard layout (NO cross-road cutting through the park center!)
        for lbl, loc, sc in [
            ("Ring_N", (0, 8200, -14), (180.0, 16.0, 0.24)),
            ("Ring_S", (0, -8200, -14), (180.0, 16.0, 0.24)),
            ("Ring_E", (8200, 0, -14), (16.0, 180.0, 0.24)),
            ("Ring_W", (-8200, 0, -14), (16.0, 180.0, 0.24)),
            ("Ave_Park_W", (-2600, 0, -13), (10.0, 164.0, 0.24)),
            ("Ave_Park_E", (2600, 0, -13), (10.0, 164.0, 0.24)),
            ("Ave_Park_N", (0, 2600, -13), (164.0, 10.0, 0.24)),
            ("Ave_Park_S", (0, -2600, -13), (164.0, 10.0, 0.24)),
        ]:
            _spawn_box(actor_sub, cube_mesh, lbl, loc, sc, mats.get("asphalt"))
        for idx in range(-14, 15):
            if abs(idx) not in (4, 5):
                _spawn_box(actor_sub, cube_mesh, f"CityDash_ParkW_{idx}", (-2600, idx * 540, -0.5), (0.16, 2.2, 0.02), mats.get("stripe"))
                _spawn_box(actor_sub, cube_mesh, f"CityDash_ParkE_{idx}", (2600, idx * 540, -0.5), (0.16, 2.2, 0.02), mats.get("stripe"))
                _spawn_box(actor_sub, cube_mesh, f"CityDash_ParkN_{idx}", (idx * 540, 2600, -0.5), (2.2, 0.16, 0.02), mats.get("stripe"))
                _spawn_box(actor_sub, cube_mesh, f"CityDash_ParkS_{idx}", (idx * 540, -2600, -0.5), (2.2, 0.16, 0.02), mats.get("stripe"))
        for i in range(-3, 4):
            _spawn_box(actor_sub, cube_mesh, f"CityXWalk_ParkN_{i}", (i * 125, 2060, -0.3), (0.52, 2.4, 0.02), mats.get("concrete"))
            _spawn_box(actor_sub, cube_mesh, f"CityXWalk_ParkS_{i}", (i * 125, -2060, -0.3), (0.52, 2.4, 0.02), mats.get("concrete"))

        # Centerpiece: Midtown Commons Central Park (38m x 38m, strictly inside inner road ring!)
        _build_custom_park("MidtownPark", 0.0, 0.0, 3800.0, 3800.0, has_fountain=True, has_gazebo=True, has_kiosk=True)

        # West Market Row: varied smaller 1–2 story custom brick/tile/wood/concrete shops facing east toward Midtown Park
        _build_shop_row("WestMarket", [
            ("Cafe", -4100.0, -1580.0, 620.0, 740.0, 350.0, "brick", 1),
            ("Bakery", -4100.0, -820.0, 560.0, 680.0, 620.0, "concrete", 2),
            ("Bodega", -4100.0, -40.0, 640.0, 760.0, 390.0, "tile", 1),
            ("Records", -4100.0, 740.0, 580.0, 700.0, 640.0, "wood", 2),
            ("Pharmacy", -4100.0, 1500.0, 620.0, 720.0, 360.0, "brick", 1),
        ], door_side="east")
        _build_custom_tower("WestFlat_S", -6050.0, -900.0, 1180.0, 1280.0, 1080.0, "brick", door_side="east", stories=3)
        _build_custom_tower("WestFlat_N", -6050.0, 900.0, 1180.0, 1280.0, 1260.0, "concrete", door_side="east", stories=3)

        # East Highrise District: taller 3–5 story towers + pocket brick plaza facing west toward Midtown Park
        _spawn_plaza_pad("EastPlaza", 4100.0, 0.0, 1400.0, 3400.0, "brick")
        _build_custom_tower("EastTower_S", 5700.0, -1200.0, 1460.0, 1220.0, 1580.0, "brick", door_side="west", stories=4)
        _build_custom_tower("EastTower_Mid", 5600.0, 180.0, 1380.0, 1180.0, 1940.0, "concrete", door_side="west", stories=5)
        _build_custom_tower("EastTower_N", 5700.0, 1460.0, 1420.0, 1120.0, 1340.0, "tile", door_side="west", stories=3)

        # North Commons Plaza + 3-shop Cafe Strip facing south toward Midtown Park
        _spawn_plaza_pad("NorthCommonsPlaza", 0.0, 4200.0, 3400.0, 1400.0, "tile")
        _build_shop_row("NorthStrip", [
            ("Diner", -1150.0, 6000.0, 920.0, 760.0, 410.0, "brick", 1),
            ("News", 0.0, 6000.0, 820.0, 720.0, 660.0, "tile", 2),
            ("Tailor", 1150.0, 6000.0, 920.0, 760.0, 380.0, "concrete", 1),
        ], door_side="south")

        # South Corner Shop Row facing north toward Midtown Park
        _build_shop_row("SouthStrip", [
            ("Florist", -1120.0, -5850.0, 880.0, 740.0, 370.0, "wood", 1),
            ("Bookshop", 0.0, -5850.0, 940.0, 780.0, 680.0, "brick", 2),
            ("Barber", 1120.0, -5850.0, 880.0, 740.0, 390.0, "concrete", 1),
        ], door_side="north")

        # Walkable gameplay plots strictly inside outer quadrants (zero road/park overlap!)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "CL_Plot_Safehouse", "SM_CL_RoomMotel.glb", -4000, -4000, 960, 860, 380, "brick", "trim", "east", 260, "AlleyKiosk", dw_arch=arch, stories=2)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "City_VehicleLot", "SM_CL_VehicleLot.glb", -6000, -5600, 1500, 1200, 360, "concrete", "trim", "east", 460, dw_arch=arch, stories=1)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "City_Apt", "SM_CL_ApartmentFlat.glb", -4100, 4200, 1080, 940, 960, "brick", "trim", "east", 280, "SouthsideGarage", dw_arch=arch, stories=3)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "CL_Plot_GrowHouse", "SM_CL_SuburbanHouse.glb", -5800, 5600, 1120, 960, 420, "concrete", "trim", "south", 280, dw_arch=arch, stories=1)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "CL_Plot_Laundromat", "SM_CL_LaundromatBiz.glb", 4000, -4000, 1040, 920, 400, "tile", "trim", "west", 300, "HarborCarWash", dw_arch=arch, stories=1)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "City_Weapons", "SM_CL_WeaponsShop.glb", 5800, -5600, 880, 780, 360, "concrete", "trim", "west", 260, "NeonTechFront", dw_arch=arch, stories=1)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "City_Nightclub", "SM_CL_NightclubFront.glb", 5500, 5100, 1180, 980, 760, "brick", "trim", "west", 320, "VelvetNightclub", dw_arch=arch, stories=2)
        _build_custom_tower("City_NE_Tower", 3900.0, 6100.0, 1020.0, 940.0, 1520.0, "concrete", door_side="south", stories=4)

        # Surrounding varied skyline towers framing all 4 edges
        _spawn_skyline_ring([
            ("CitySky_N1", -5200, 10800, 3200, 2200, 1850, "concrete"),
            ("CitySky_N2", -1200, 11000, 2800, 2200, 2550, "brick"),
            ("CitySky_N3", 2400, 10900, 2800, 2200, 1600, "tile"),
            ("CitySky_N4", 5800, 10800, 3200, 2200, 2150, "trim"),
            ("CitySky_S1", -5000, -10800, 3200, 2200, 1750, "brick"),
            ("CitySky_S2", -400, -11000, 3400, 2200, 2250, "concrete"),
            ("CitySky_S3", 4800, -10800, 3400, 2200, 1650, "brick"),
            ("CitySky_E1", 10800, -4800, 2200, 3200, 1950, "concrete"),
            ("CitySky_E2", 10900, 0, 2200, 2800, 2650, "brick"),
            ("CitySky_E3", 10800, 4800, 2200, 3200, 2100, "trim"),
            ("CitySky_W1", -10800, -4800, 2200, 3200, 1800, "brick"),
            ("CitySky_W2", -10900, 0, 2200, 2800, 2200, "concrete"),
            ("CitySky_W3", -10800, 4800, 2200, 3200, 1950, "brick"),
        ])
        for idx, ly in enumerate([-5600, -2800, 0, 2800, 5600]):
            _spawn_streetlamp(actor_sub, cube_mesh, f"CityLamp_W_{idx}", -3180.0, float(ly), 1.0, mats.get("trim"), mats.get("stripe"), lamps[idx % len(lamps)] if lamps else None)
            _spawn_streetlamp(actor_sub, cube_mesh, f"CityLamp_E_{idx}", 3180.0, float(ly), -1.0, mats.get("trim"), mats.get("stripe"), lamps[(idx + 1) % len(lamps)] if lamps else None)
        _scatter_street_dressing([
            (-1200, 4200, 0), (1200, 4200, 180), (-1200, -4100, 90), (1200, -4100, -90),
            (4100, -1000, 0), (4100, 1000, 180), (-4900, -6800, 0), (4900, 6800, 180),
        ], "CityStreet")
        # Road-locked ambient traffic loop right on the paved outer boulevard ring (R=8200cm)
        _spawn_road_loop_markers(actor_sub, [
            (-8200, -8200, 4), (-8200, 8200, 4), (8200, 8200, 4), (8200, -8200, 4),
        ])
        ps = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-1800, -3400, 108), unreal.Rotator(roll=0.0, pitch=0.0, yaw=45.0))
        if ps: ps.set_actor_label("CL_PlayerStart")
        for mname, mloc in [
            ("CL_Spawn_PackingTable", (-4000, -4150, 8)), ("CL_Spawn_MixingTable", (-4000, -3850, 8)),
            ("CL_Spawn_ApartmentBed", (-4280, -4000, 8)), ("CL_Spawn_DeadDrop", (4400, 3800, 8)),
            ("CL_Spawn_StreetExchange", (-900, 4200, 8)), ("CL_Spawn_LaundromatSign", (3250, -4000, 8)),
            ("CL_Spawn_LaundromatCounter", (4000, -4000, 8)), ("CL_Spawn_GrowHouseSign", (-5100, 4950, 8)),
            ("CL_Spawn_GrowHouseRack", (-5800, 5600, 8)), ("CL_Spawn_WarehouseSign", (1400, 7400, 8)),
            ("CL_Spawn_WarehouseRack", (2200, 7600, 8)), ("CL_Spawn_MansionSign", (-1400, -7400, 8)),
            ("CL_Spawn_VaultDesk", (-2000, -7600, 8)), ("CL_Spawn_TurfAlley", (4200, 2900, 8)),
            ("CL_Spawn_TurfNorth", (-2200, 5200, 8)), ("CL_Spawn_CashPallet_House", (-3750, -4250, 8)),
            ("CL_Spawn_CashPallet_Laundromat", (4300, -4250, 8)), ("CL_Spawn_CashPallet_GrowHouse", (-5550, 5800, 8)),
            ("CL_Spawn_CashPallet_Warehouse", (2450, 7600, 8)), ("CL_Spawn_CashPallet_Mansion", (-1750, -7800, 8)),
            ("CL_Spawn_Dumpster_Alley", (3600, 4600, 8)), ("CL_Spawn_Dumpster_North", (-1600, 4800, 8)),
            ("CL_Spawn_PlayerCar", (-1200, -2600, 8)),
        ]:
            _spawn_marker(actor_sub, mname, mloc)
        nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
        if nav: nav.set_actor_scale3d(unreal.Vector(250.0, 250.0, 10.0))
        _save_district_map(city_pkg, "Midtown Commons & Market Row")

    # 2) L_Cartel_Warehouses — "Harbor Freight & Brick Dockyards": Big Warehouses + 1-Story Customs/Diner Row + South Worker's Pocket Park + Brick Factory Lofts
    wh_pkg = "/Game/Maps/L_Cartel_Warehouses"
    if _new_district(wh_pkg):
        _setup_district_atmosphere(actor_sub, -28, 120, 2.2, (0.94, 0.90, 0.84), 0.52, 0.0085)
        _spawn_box(actor_sub, cube_mesh, "WH_ConcreteApron", (0, 0, -28), (220.0, 220.0, 0.4), mats.get("concrete"))
        for lbl, loc, sc in [
            ("WH_Road_S", (0, -2800, -14), (160.0, 16.0, 0.24)),
            ("WH_Road_N", (0, 4600, -14), (160.0, 14.0, 0.24)),
            ("WH_Road_W", (-7200, 900, -14), (14.0, 88.0, 0.24)),
            ("WH_Road_E", (7200, 900, -14), (14.0, 88.0, 0.24)),
        ]:
            _spawn_box(actor_sub, cube_mesh, lbl, loc, sc, mats.get("asphalt"))
        for idx in range(-10, 11):
            _spawn_box(actor_sub, cube_mesh, f"WH_Dash_{idx}", (idx * 680, -2800, -0.5), (2.4, 0.18, 0.02), mats.get("stripe"))
        # Freight warehouses across north loading apron
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "CL_Plot_Warehouse", "SM_CL_WarehouseHall.glb", -4200, 1800, 1400, 1000, 460, "concrete", "trim", "south", 420, "DockDepot", dw_arch=arch, stories=1)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "WH_Medium", "SM_CL_WarehouseHall.glb", 0, 1900, 1800, 1200, 520, "concrete", "trim", "south", 480, dw_arch=arch, stories=1)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "WH_Large", "SM_CL_WarehouseHall.glb", 4400, 1900, 2200, 1300, 580, "brick", "trim", "south", 520, dw_arch=arch, stories=1)
        # Small 1-story Customs Booths & Dockworker Diner row separating freight yard from south road
        _build_shop_row("DockRow", [
            ("CustomsW", -5000.0, -900.0, 720.0, 620.0, 340.0, "brick", 1),
            ("HarborDiner", -3400.0, -900.0, 820.0, 680.0, 380.0, "tile", 1),
            ("Dispatch", 3200.0, -900.0, 760.0, 640.0, 360.0, "concrete", 1),
            ("PartsShop", 4800.0, -900.0, 800.0, 640.0, 370.0, "brick", 1),
        ], door_side="south")
        # South Worker's Pocket Park & Brick Factory Lofts framing the south promenade
        _build_custom_park("DockPark", 0.0, -5600.0, 3800.0, 2600.0, has_fountain=True, has_gazebo=False, has_kiosk=True)
        _build_custom_tower("WH_Loft_SW", -4600.0, -5800.0, 2100.0, 1280.0, 1180.0, "brick", door_side="north", stories=3)
        _build_custom_tower("WH_Loft_SE", 4600.0, -5800.0, 2100.0, 1280.0, 920.0, "concrete", door_side="north", stories=2)
        _spawn_skyline_ring([
            ("WH_Sky_W1", -9600, 2000, 1800, 4400, 1450, "concrete"),
            ("WH_Sky_W2", -9600, -3200, 1800, 3400, 1250, "brick"),
            ("WH_Sky_E1", 9600, 2000, 1800, 4400, 1380, "brick"),
            ("WH_Sky_E2", 9600, -3200, 1800, 3400, 1520, "concrete"),
            ("WH_Sky_S1", -3600, -8600, 3200, 2000, 1550, "brick"),
            ("WH_Sky_S2", 3600, -8600, 3200, 2000, 1750, "concrete"),
        ])
        for idx, cx in enumerate([-4200, 4200]):
            _spawn_box(actor_sub, cube_mesh, f"DockCrane_Tower_{idx}", (cx, 6600, 950), (1.4, 1.4, 19.0), mats.get("trim"))
            _spawn_box(actor_sub, cube_mesh, f"DockCrane_Boom_{idx}", (cx, 5400, 1820), (1.1, 24.0, 1.1), mats.get("stripe") or mats.get("trim"))
            _spawn_point_light(actor_sub, f"DockCrane_Beacon_{idx}", (cx, 6600, 1950), (1.0, 0.56, 0.16), 1400.0, 2600.0)
        for idx, lx in enumerate([-5200, -1800, 1800, 5200]):
            _spawn_streetlamp(actor_sub, cube_mesh, f"WHLamp_{idx}", float(lx), -1880.0, 0.0, mats.get("trim"), mats.get("stripe"), lamps[idx % len(lamps)] if lamps else None)
        _scatter_street_dressing([(-5800, -1650, 0), (-1800, -1650, 90), (2200, -1650, 180), (5800, -1650, -90)], "WHStreet")
        _spawn_glb_prop(actor_sub, project_dir, "SM_C2C_CargoVan.glb", "WH_HeroVan", (-1900, -400, 2), yaw=0.0)
        _spawn_glb_prop(actor_sub, project_dir, "SM_C2C_Forklift.glb", "WH_HeroForklift", (1800, -300, 2), yaw=125.0)
        _spawn_glb_prop(actor_sub, project_dir, "SM_C2C_PalletRack.glb", "WH_HeroRack", (0, 2100, 2), yaw=0.0)
        _spawn_road_loop_markers(actor_sub, [
            (-7200, -2800, 4), (-7200, 4600, 4), (7200, 4600, 4), (7200, -2800, 4),
        ])
        ps = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, -1600, 108), unreal.Rotator(roll=0.0, pitch=0.0, yaw=90.0))
        if ps: ps.set_actor_label("CL_PlayerStart")
        for mname, mloc in [
            ("CL_Spawn_WarehouseSign", (-400, -1000, 8)), ("CL_Spawn_WarehouseRack", (0, 1900, 8)),
            ("CL_Spawn_CashPallet_Warehouse", (400, 2000, 8)), ("CL_Spawn_PackingTable", (-4200, 1800, 8)),
            ("CL_Spawn_MixingTable", (-3850, 1800, 8)), ("CL_Spawn_DeadDrop", (4800, -4200, 8)),
            ("CL_Spawn_TurfNorth", (4600, 1000, 8)), ("CL_Spawn_PlayerCar", (800, -2800, 8)),
        ]:
            _spawn_marker(actor_sub, mname, mloc)
        nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
        if nav: nav.set_actor_scale3d(unreal.Vector(220.0, 220.0, 10.0))
        _save_district_map(wh_pkg, "Harbor Freight & Brick Dockyards")

    # 3) L_Cartel_Mansion — "Hillside Estates & Botanical Gardens": Central Botanical Park + Main Mansion + Guest Villas + Boutique Strip
    mn_pkg = "/Game/Maps/L_Cartel_Mansion"
    if _new_district(mn_pkg):
        _setup_district_atmosphere(actor_sub, -18, 220, 2.0, (1.0, 0.80, 0.56), 0.48, 0.0055)
        _spawn_box(actor_sub, cube_mesh, "Mansion_Grounds", (0, 0, -28), (220.0, 200.0, 0.4), mats.get("concrete"))
        # Oval/rectangular estate drive wrapping cleanly around the Botanical Garden (zero road cutting through the park!)
        for lbl, loc, sc in [
            ("Mansion_EntryApron", (0, 150, -14), (12.0, 22.0, 0.24)),
            ("Mansion_Loop_S", (0, -5600, -14), (116.0, 14.0, 0.24)),
            ("Mansion_Loop_N", (0, -1200, -14), (116.0, 12.0, 0.24)),
            ("Mansion_Loop_W", (-5200, -3400, -14), (12.0, 56.0, 0.24)),
            ("Mansion_Loop_E", (5200, -3400, -14), (12.0, 56.0, 0.24)),
        ]:
            _spawn_box(actor_sub, cube_mesh, lbl, loc, sc, mats.get("asphalt"))
        # Centerpiece: Central Botanical Garden & Reflecting Pool Park inside the estate loop
        _build_custom_park("BotanicalPark", 0.0, -3400.0, 7200.0, 2400.0, has_fountain=True, has_gazebo=True, has_kiosk=False)
        # Main Hillside Mansion + pool deck with blue water basin
        _spawn_box(actor_sub, cube_mesh, "Mansion_PoolDeck", (2600, 1300, -8), (18.0, 26.0, 0.16), mats.get("tile"))
        _spawn_box(actor_sub, cube_mesh, "Mansion_PoolWater", (2600, 1300, 2.0), (12.0, 18.0, 0.10), mats.get("water") or mats.get("glass"))
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "CL_Plot_Mansion", "SM_CL_MansionEstate.glb", 0, 2200, 2200, 1600, 780, "concrete", "trim", "south", 420, dw_arch=arch, stories=2)
        # Neighboring smaller villas flanking the main estate
        _build_custom_dw_building(actor_sub, cube_mesh, arch, "Mansion_GuestVilla_W", -3600.0, 2400.0, 1120.0, 920.0, 440.0, mats.get("brick"), mats.get("trim"), door_side="south", door_width=240.0, base_z=0.0, floor_mat=mats.get("tile"), glass_mat=mats.get("glass"), sign_mat=mats.get("stripe"), stories=1, hollow=False)
        _build_custom_dw_building(actor_sub, cube_mesh, arch, "Mansion_GuestVilla_E", 4800.0, 2600.0, 1280.0, 980.0, 700.0, mats.get("concrete"), mats.get("trim"), door_side="south", door_width=260.0, base_z=0.0, floor_mat=mats.get("tile"), glass_mat=mats.get("glass"), sign_mat=mats.get("stripe"), stories=2, hollow=False)
        # West Hillside Boutique & Cafe Strip + East Estate Villas outside the loop drive
        _build_shop_row("HillsideBoutique", [
            ("Espresso", -7100.0, -4200.0, 820.0, 760.0, 380.0, "brick", 1),
            ("Gallery", -7100.0, -3100.0, 880.0, 800.0, 640.0, "concrete", 2),
            ("WineShop", -7100.0, -2000.0, 800.0, 740.0, 370.0, "tile", 1),
        ], door_side="east")
        _build_shop_row("EastVillas", [
            ("VillaA", 7200.0, -4100.0, 1120.0, 960.0, 660.0, "concrete", 2),
            ("VillaB", 7200.0, -2400.0, 1080.0, 920.0, 420.0, "brick", 1),
        ], door_side="west")
        for wx, wy, sc in [
            (0, -8400, (186.0, 0.5, 3.2)), (0, 7800, (186.0, 0.5, 3.2)),
            (-9200, -300, (0.5, 164.0, 3.2)), (9200, -300, (0.5, 164.0, 3.2)),
        ]:
            _spawn_box(actor_sub, cube_mesh, "Mansion_Perimeter", (wx, wy, 150), sc, mats.get("concrete"))
        _spawn_skyline_ring([
            ("Mansion_DistantCity_1", -6200, 10400, 3600, 1800, 1950, "concrete"),
            ("Mansion_DistantCity_2", -1200, 10800, 3800, 1800, 2450, "trim"),
            ("Mansion_DistantCity_3", 3600, 10600, 3600, 1800, 2100, "brick"),
            ("Mansion_DistantCity_4", 7200, 10300, 2800, 1800, 1700, "concrete"),
        ])
        for lx in (-900, 900):
            _spawn_point_light(actor_sub, "Villa_WarmLight", (lx, -400, 320), (1.0, 0.82, 0.42), 1400.0, 2200.0)
        _scatter_street_dressing([(-3800, -600, 0), (3800, -600, 180), (-2600, 2400, 90), (3600, 2400, -90)], "MansionGarden")
        _spawn_road_loop_markers(actor_sub, [
            (-5200, -5600, 4), (-5200, -1200, 4), (5200, -1200, 4), (5200, -5600, 4),
        ])
        ps = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, -1600, 108), unreal.Rotator(roll=0.0, pitch=0.0, yaw=90.0))
        if ps: ps.set_actor_label("CL_PlayerStart")
        for mname, mloc in [
            ("CL_Spawn_MansionSign", (0, -400, 8)), ("CL_Spawn_VaultDesk", (-240, 2200, 8)),
            ("CL_Spawn_CashPallet_Mansion", (480, 2100, 8)), ("CL_Spawn_ApartmentBed", (-520, 2150, 8)),
            ("CL_Spawn_PlayerCar", (900, -1200, 8)),
        ]:
            _spawn_marker(actor_sub, mname, mloc)
        nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
        if nav: nav.set_actor_scale3d(unreal.Vector(200.0, 190.0, 10.0))
        _save_district_map(mn_pkg, "Hillside Estates & Botanical Gardens")

    # 4) L_Cartel_Airport — "Skyport Terminal & Cargo Strip": Runway + Hangar + Terminal + Pickup Mini-Park + Strip Shops + Hotel Towers
    ap_pkg = "/Game/Maps/L_Cartel_Airport"
    if _new_district(ap_pkg):
        _setup_district_atmosphere(actor_sub, -30, 75, 2.4, (0.96, 0.94, 0.92), 0.56, 0.0045)
        _spawn_box(actor_sub, cube_mesh, "Airport_Tarmac", (0, 0, -28), (240.0, 190.0, 0.4), mats.get("concrete"))
        _spawn_box(actor_sub, cube_mesh, "Airport_Runway", (0, -3400, -14), (200.0, 22.0, 0.24), mats.get("asphalt"))
        _spawn_box(actor_sub, cube_mesh, "Airport_ServiceN", (0, 1400, -14), (164.0, 12.0, 0.24), mats.get("asphalt"))
        _spawn_box(actor_sub, cube_mesh, "Airport_ServiceW", (-7600, -1000, -14), (12.0, 56.0, 0.24), mats.get("asphalt"))
        _spawn_box(actor_sub, cube_mesh, "Airport_ServiceE", (7600, -1000, -14), (12.0, 56.0, 0.24), mats.get("asphalt"))
        for idx in range(-9, 10):
            _spawn_box(actor_sub, cube_mesh, f"Runway_Stripe_{idx}", (idx * 980, -3400, -1.0), (5.0, 0.35, 0.02), mats.get("stripe"))
        # Walkable Hangar & Terminal + Passenger Pickup Mini-Park sitting cleanly between them
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "Airport_Hangar", "SM_CL_AirportHangar.glb", -2800, 3200, 2200, 1600, 620, "concrete", "trim", "south", 680, dw_arch=arch, stories=1)
        _build_custom_park("SkyportPark", -400.0, 3300.0, 2100.0, 2000.0, has_fountain=True, has_gazebo=False, has_kiosk=True)
        _spawn_plot_or_shell(actor_sub, cube_mesh, project_dir, mats, "Airport_Terminal", "SM_CL_NightclubFront.glb", 1800, 3600, 1800, 1100, 680, "tile", "trim", "south", 440, dw_arch=arch, stories=2)
        _spawn_box(actor_sub, cube_mesh, "Airport_ControlTower", (4400, 3000, 720), (5.0, 5.0, 14.4), mats.get("concrete"))
        _spawn_box(actor_sub, cube_mesh, "Airport_ControlCap", (4400, 3000, 1500), (6.4, 6.4, 1.8), mats.get("trim"))
        _spawn_point_light(actor_sub, "Airport_BeaconLight", (4400, 3000, 1680), (0.35, 0.92, 0.55), 1800.0, 3600.0)
        # Airport Strip: small 1-story Car Rental / Diner / Duty-Free shops facing east
        _build_shop_row("SkyportStrip", [
            ("CarRental", -5800.0, 2600.0, 860.0, 780.0, 360.0, "brick", 1),
            ("Diner", -5800.0, 3600.0, 820.0, 740.0, 390.0, "tile", 1),
            ("DutyFree", -5800.0, 4600.0, 860.0, 780.0, 360.0, "concrete", 1),
        ], door_side="east")
        # Airport Hotel & Office Towers framing the north/east skyline
        _build_custom_tower("Airport_Hotel", 6800.0, 4200.0, 1680.0, 1280.0, 1620.0, "concrete", door_side="west", stories=4)
        _build_custom_tower("Airport_Offices", -6000.0, 6400.0, 1760.0, 1220.0, 1240.0, "brick", door_side="south", stories=3)
        _spawn_skyline_ring([
            ("AP_Sky_N1", -6800, 8200, 3400, 2000, 1500, "concrete"),
            ("AP_Sky_N2", -1800, 8400, 3600, 2000, 1850, "brick"),
            ("AP_Sky_N3", 3200, 8300, 3400, 2000, 1650, "concrete"),
            ("AP_Sky_N4", 7400, 8200, 2800, 2000, 1950, "trim"),
        ])
        _spawn_glb_prop(actor_sub, project_dir, "SM_C2C_Helicopter.glb", "AP_Heli", (2600, -400, 2), yaw=20.0)
        _spawn_glb_prop(actor_sub, project_dir, "SM_C2C_CargoVan.glb", "AP_CargoVan", (-4400, 1950, 2), yaw=90.0)
        _spawn_glb_prop(actor_sub, project_dir, "SM_C2C_Forklift.glb", "AP_Forklift", (-1800, 2200, 2), yaw=-35.0)
        _spawn_glb_prop(actor_sub, project_dir, "SM_C2C_PalletRack.glb", "AP_CargoRack", (-2800, 3400, 2), yaw=0.0)
        for idx, lx in enumerate([-5600, -2400, 800, 4000]):
            _spawn_streetlamp(actor_sub, cube_mesh, f"APLamp_{idx}", float(lx), 860.0, 0.0, mats.get("trim"), mats.get("stripe"), lamps[idx % len(lamps)] if lamps else None)
        _scatter_street_dressing([(-4700, 2200, 0), (5400, 2200, 180)], "APStreet")
        _spawn_road_loop_markers(actor_sub, [
            (-7600, -3400, 4), (-7600, 1400, 4), (7600, 1400, 4), (7600, -3400, 4),
        ])
        ps = actor_sub.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(-2400, 0, 108), unreal.Rotator(roll=0.0, pitch=0.0, yaw=90.0))
        if ps: ps.set_actor_label("CL_PlayerStart")
        for mname, mloc in [
            ("CL_Spawn_DeadDrop", (-2800, 2600, 8)), ("CL_Spawn_CashPallet_Warehouse", (-2300, 3000, 8)),
            ("CL_Spawn_StreetExchange", (1800, 2600, 8)), ("CL_Spawn_PlayerCar", (-1200, 1400, 8)),
        ]:
            _spawn_marker(actor_sub, mname, mloc)
        nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(0, 0, 200), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
        if nav: nav.set_actor_scale3d(unreal.Vector(240.0, 190.0, 10.0))
        _save_district_map(ap_pkg, "Skyport Terminal & Cargo Strip")

    return built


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
    """Reuse Downtown_West's real brick/concrete/wood/metal/plaster/grass/water materials (zero extra cook!)."""
    out: Dict[str, object] = {}
    ar = unreal.AssetRegistryHelpers.get_asset_registry()
    assets = ar.get_assets_by_path("/Game/Downtown_West", recursive=True)
    keywords = {
        "brick": ["brick", "masonry"],
        "concrete": ["concrete", "stucco", "plaster"],
        "trim": ["trim", "metal", "iron", "dark", "roof"],
        "asphalt": ["asphalt", "road", "tar"],
        "wood": ["wood", "plank", "board"],
        "tile": ["tile", "marble", "terrazzo"],
        "glass": ["glass", "window"],
        "grass": ["grass", "lawn", "turf", "park", "meadow", "moss"],
        "water": ["water", "pool", "pond", "fountain"],
    }
    for data in assets:
        cls_name = str(data.asset_class_path.asset_name)
        if cls_name not in ("Material", "MaterialInstanceConstant"):
            continue
        name_l = str(data.asset_name).lower()
        pkg_l = str(data.package_name).lower()
        if "decal" in name_l or "leaf" in name_l or "bark" in name_l:
            continue
        in_foliage_pkg = "foliage" in pkg_l
        for slot, words in keywords.items():
            if slot in out:
                continue
            if in_foliage_pkg and slot != "grass":
                continue
            if any(w in name_l for w in words):
                obj = data.get_asset()
                if obj is not None:
                    out[slot] = obj
    # Fallbacks from existing CartelLife PBR materials, generated park grass/water materials, or BasicShapeMaterial
    fallback_mat = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial")
    mat_folder = "/Game/CartelLife/Materials"
    tex_root = project_dir / "Content" / "CartelLife" / "Textures"
    for slot, fb_name in (
        ("brick", "M_StreetBrick"),
        ("concrete", "M_SidewalkConcrete"),
        ("trim", "M_DarkTrim"),
        ("asphalt", "M_AsphaltWet"),
        ("wood", "M_ApartmentWood"),
        ("tile", "M_LaundromatTile"),
        ("glass", "M_DarkTrim"),
        ("stripe", "M_RoadStripe"),
    ):
        if slot not in out:
            local = unreal.EditorAssetLibrary.load_asset(f"{mat_folder}/{fb_name}.{fb_name}")
            out[slot] = local if local is not None else fallback_mat
    for slot, fb_name, rgb, rough, metal in (
        ("grass", "M_ParkGrass", (0.09, 0.21, 0.08), 0.88, 0.0),
        ("water", "M_ParkWater", (0.06, 0.26, 0.38), 0.10, 0.08),
    ):
        if slot not in out:
            local = unreal.EditorAssetLibrary.load_asset(f"{mat_folder}/{fb_name}.{fb_name}")
            if local is None:
                try:
                    unreal.EditorAssetLibrary.make_directory(mat_folder)
                    local = _make_pbr_material(fb_name, mat_folder, tex_root / "nonexistent", slot, rgb, rough, metal, 1.0)
                except Exception as exc:  # noqa: BLE001
                    _log(f"Optional park material fallback skipped for {fb_name}: {exc}")
                    local = None
            out[slot] = local if local is not None else fallback_mat
    _log(f"Downtown_West plot materials resolved: { {k: str(v.get_name()) if v else None for k, v in out.items()} }")
    return out


_ROAD_TOKENS = ("road", "asphalt", "street", "lane", "highway", "crosswalk", "intersection", "curb_road")


def _extract_hit_info(hit):
    """Safely extract (b_hit, z, actor_label, mat_summary) from UE 5.x HitResult."""
    if hit is None:
        return False, 0.0, "", ""
    b_hit = False
    pt = None
    hit_actor = None
    hit_comp = None
    try:
        tup = hit.to_tuple()
        b_hit = bool(tup[0])
        pt = tup[4]
        if len(tup) > 9:
            hit_actor = tup[9]
        if len(tup) > 10:
            hit_comp = tup[10]
    except Exception:  # noqa: BLE001
        b_hit = bool(getattr(hit, "blocking_hit", False))
        pt = getattr(hit, "impact_point", None)
        hit_actor = getattr(hit, "hit_actor", None)
        hit_comp = getattr(hit, "hit_component", None)
    if not b_hit or pt is None:
        return False, 0.0, "", ""
    label = ""
    try:
        if hit_actor is not None:
            label = str(hit_actor.get_actor_label()).lower()
    except Exception:  # noqa: BLE001
        label = ""
    mats_txt = ""
    try:
        if hit_comp is not None and hasattr(hit_comp, "get_material"):
            m0 = hit_comp.get_material(0)
            if m0 is not None:
                mats_txt = str(m0.get_name()).lower()
    except Exception:  # noqa: BLE001
        mats_txt = ""
    return True, float(pt.z), label, mats_txt


def _is_road_surface(actor_label: str, mat_summary: str) -> bool:
    combined = f"{actor_label} {mat_summary}"
    return any(tok in combined for tok in _ROAD_TOKENS)


def _trace_ground_info(world, x: float, y: float, ref_z: float, reject_above_delta: float = 180.0):
    """Trace downward from street height and return (z, is_road, actor_label, mat_name) or None if on roof/void."""
    if world is None:
        return float(ref_z), False, "", ""
    try:
        start = unreal.Vector(float(x), float(y), float(ref_z + 240.0))
        end = unreal.Vector(float(x), float(y), float(ref_z - 360.0))
        hit = unreal.SystemLibrary.line_trace_single(
            world, start, end, unreal.TraceTypeQuery.TRACE_TYPE_QUERY1, False, [], unreal.DrawDebugTrace.NONE, True
        )
        b_hit, hz, label, mats_txt = _extract_hit_info(hit)
        if b_hit and hz <= float(ref_z) + reject_above_delta:
            return hz, _is_road_surface(label, mats_txt), label, mats_txt
        return None
    except Exception as exc:  # noqa: BLE001
        _log(f"Ground trace fallback at ({x:.0f},{y:.0f}): {exc}")
        return float(ref_z), False, "", ""


def _trace_ground_z(world, x: float, y: float, ref_z: float, reject_above_delta: float = 180.0) -> Optional[float]:
    info = _trace_ground_info(world, x, y, ref_z, reject_above_delta)
    return None if info is None else float(info[0])


def _footprint_is_clear_non_road(world, cx: float, cy: float, ref_z: float, half_w: float, half_d: float) -> Optional[float]:
    """5-point footprint check: guarantees NO building corner sits on asphalt/road or clips an existing wall/roof."""
    samples = [
        (cx, cy),
        (cx - half_w * 0.85, cy - half_d * 0.85),
        (cx + half_w * 0.85, cy - half_d * 0.85),
        (cx - half_w * 0.85, cy + half_d * 0.85),
        (cx + half_w * 0.85, cy + half_d * 0.85),
    ]
    zs: List[float] = []
    for sx, sy in samples:
        info = _trace_ground_info(world, sx, sy, ref_z, 130.0)
        if info is None:
            return None
        hz, is_road, _, _ = info
        if is_road:
            return None
        zs.append(hz)
    if max(zs) - min(zs) > 48.0:
        return None
    # Check upward clearance inside footprint so we never embed a plot inside a Downtown_West building
    try:
        hit_up = unreal.SystemLibrary.line_trace_single(
            world,
            unreal.Vector(float(cx), float(cy), float(zs[0] + 65.0)),
            unreal.Vector(float(cx), float(cy), float(zs[0] + 380.0)),
            unreal.TraceTypeQuery.TRACE_TYPE_QUERY1,
            False,
            [],
            unreal.DrawDebugTrace.NONE,
            True,
        )
        b_up, _, _, _ = _extract_hit_info(hit_up)
        if b_up:
            return None
    except Exception:  # noqa: BLE001
        pass
    return sum(zs) / len(zs)


def _find_buildable_lot_spot(world, base_x: float, base_y: float, ref_z: float, half_w: float, half_d: float, label: str) -> tuple:
    """Search radially outward from preferred coords until a flat, clear, NON-ROAD lot is found."""
    import math
    z0 = _footprint_is_clear_non_road(world, base_x, base_y, ref_z, half_w, half_d)
    if z0 is not None:
        return base_x, base_y, z0
    for radius in (450.0, 900.0, 1350.0, 1850.0, 2400.0, 3100.0):
        for ang_deg in range(0, 360, 30):
            rad = math.radians(ang_deg)
            tx = base_x + math.cos(rad) * radius
            ty = base_y + math.sin(rad) * radius
            tz = _footprint_is_clear_non_road(world, tx, ty, ref_z, half_w, half_d)
            if tz is not None:
                _log(f"Moved {label} off road/obstruction to clear lot ({tx:.0f}, {ty:.0f}, z={tz:.0f})")
                return tx, ty, tz
    # Fallback: at least avoid roofs
    return _find_street_level_spot(world, base_x, base_y, ref_z, label)


def _find_road_spot(world, base_x: float, base_y: float, ref_z: float, label: str) -> tuple:
    """Find the closest paved road/asphalt point (used for player car & road-locked traffic loop)."""
    import math
    info0 = _trace_ground_info(world, base_x, base_y, ref_z, 120.0)
    if info0 is not None and info0[1]:
        return base_x, base_y, info0[0]
    for radius in (260.0, 520.0, 820.0, 1180.0, 1650.0):
        for ang_deg in range(0, 360, 30):
            rad = math.radians(ang_deg)
            tx = base_x + math.cos(rad) * radius
            ty = base_y + math.sin(rad) * radius
            info = _trace_ground_info(world, tx, ty, ref_z, 120.0)
            if info is not None and info[1]:
                _log(f"Snapped {label} to paved road ({tx:.0f}, {ty:.0f}, z={info[0]:.0f}, mat={info[3]})")
                return tx, ty, info[0]
    return _find_street_level_spot(world, base_x, base_y, ref_z, label)


def _find_street_level_spot(world, base_x: float, base_y: float, ref_z: float, label: str) -> tuple:
    """Nudge radially outward if a candidate coordinate lands on a building roof or elevated ledge."""
    z0 = _trace_ground_z(world, base_x, base_y, ref_z, 180.0)
    if z0 is not None:
        return base_x, base_y, z0
    import math
    for radius in (360.0, 720.0, 1100.0, 1500.0):
        for ang_deg in range(0, 360, 45):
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

    # Build 5 grounded hollow walkable plot buildings composed from REAL Downtown_West modular brick/wall/window/door/awning/cornice/column assets!
    cube_mesh = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cube.Cube")
    dw_mats = _find_downtown_west_materials(project_dir)
    dw_props = _find_downtown_west_props()
    dw_arch = _find_downtown_west_arch_meshes()
    plots = [
        # (prefix, center_dx, center_dy, sx, sy, height, wall_slot, trim_slot, door_side, door_w, stories, light_rgb, light_int)
        ("CL_Plot_Safehouse",  -920,   180,  780,  820, 400, "brick",    "trim", "east",  280, 1, (1.00, 0.84, 0.58), 900.0),
        ("CL_Plot_Laundromat", 2120,  -680,  920,  860, 420, "tile",     "trim", "west",  300, 1, (0.46, 0.84, 1.00), 950.0),
        ("CL_Plot_GrowHouse",  2420,  2180,  900,  820, 400, "brick",    "trim", "west",  280, 1, (0.76, 0.34, 1.00), 950.0),
        ("CL_Plot_Warehouse", -2320,  2250, 1180,  980, 540, "concrete", "trim", "south", 420, 1, (1.00, 0.78, 0.44), 1250.0),
        ("CL_Plot_Mansion",   -2420, -2350, 1240, 1060, 740, "concrete", "trim", "east",  380, 2, (1.00, 0.86, 0.42), 1150.0),
    ]
    plot_glbs = {
        "CL_Plot_Safehouse": "SM_CL_ApartmentFlat.glb",
        "CL_Plot_Laundromat": "SM_CL_LaundromatBiz.glb",
        "CL_Plot_GrowHouse": "SM_CL_SuburbanHouse.glb",
        "CL_Plot_Warehouse": "SM_CL_WarehouseHall.glb",
        "CL_Plot_Mansion": "SM_CL_MansionEstate.glb",
    }
    prefer_blender_plots = os.environ.get("CL_PREFER_BLENDER_PLOTS") == "1"
    has_dw_arch = bool(dw_arch.get("wall"))
    plot_centers: Dict[str, tuple] = {}
    imported_glb_count = 0
    dw_modular_parts = 0
    dressed_props_count = 0
    if cube_mesh:
        for prefix, dx, dy, sx, sy, h, w_slot, t_slot, d_side, d_w, n_stories, l_rgb, l_int in plots:
            cx, cy, bz = _find_buildable_lot_spot(world, ax + dx, ay + dy, gz0, sx * 0.5, sy * 0.5, prefix)
            plot_centers[prefix] = (cx, cy, bz)
            glb_mesh = _try_import_blender_plot_glb(project_dir, plot_glbs.get(prefix, "")) if (prefer_blender_plots or not has_dw_arch) else None
            if glb_mesh is not None and (prefer_blender_plots or not has_dw_arch):
                glb_actor = actor_sub.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(cx, cy, bz), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
                if glb_actor:
                    glb_actor.set_actor_label(f"{prefix}_BlenderMesh")
                    glb_actor.static_mesh_component.set_mobility(unreal.ComponentMobility.MOVABLE)
                    glb_actor.static_mesh_component.set_static_mesh(glb_mesh)
                    imported_glb_count += 1
            else:
                dw_modular_parts += _build_custom_dw_building(
                    actor_sub,
                    cube_mesh,
                    dw_arch,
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
                    floor_mat=dw_mats.get("tile") or dw_mats.get("concrete"),
                    glass_mat=dw_mats.get("glass") or dw_mats.get("trim"),
                    sign_mat=dw_mats.get("stripe") or dw_mats.get("trim"),
                    stories=n_stories,
                    hollow=True,
                )
            dressed_props_count += _dress_plot_interior(actor_sub, project_dir, prefix, cx, cy, bz)
            _spawn_point_light(actor_sub, f"{prefix}_Light", (cx, cy, bz + min(h, 420.0) - 42.0), l_rgb, l_int, 980.0)
            banner_key = prefix.replace("CL_Plot_", "")
            _spawn_plot_banner(actor_sub, cube_mesh, banner_key, (cx, cy, bz + h + 32.0), (2.4, 0.22, 0.36), dw_mats.get("trim"))
        _log(f"Spawned {len(plots)} non-road plot buildings ({dw_modular_parts} real Downtown_West modular parts, {imported_glb_count} Blender GLB, {dressed_props_count} C2C interior props)")

    # Emit road-locked CL_RoadLoop_* waypoints from REAL Downtown_West asphalt hits so cars stick strictly to paved roads!
    road_loop_pts: List[tuple] = []
    for rx, ry in [
        (ax - 1200, ay - 2400), (ax - 1200, ay + 2400),
        (ax + 1200, ay + 2400), (ax + 1200, ay - 2400),
    ]:
        px_r, py_r, pz_r = _find_road_spot(world, rx, ry, gz0, "CL_RoadLoop")
        road_loop_pts.append((px_r, py_r, pz_r + 4.0))
    _spawn_road_loop_markers(actor_sub, road_loop_pts)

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
        elif tag_name == "CL_Spawn_PlayerCar":
            fx, fy, fz = _find_road_spot(world, px, py, gz0, tag_name)
        else:
            fx, fy, fz = _find_street_level_spot(world, px, py, gz0, tag_name)
        _spawn_marker(actor_sub, tag_name, (fx, fy, fz))
        placed[tag_name] = [round(fx, 1), round(fy, 1), round(fz, 1)]

    nav = actor_sub.spawn_actor_from_class(unreal.NavMeshBoundsVolume, unreal.Vector(ax, ay, az + 200.0), unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0))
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
    companion_errors: List[str] = []
    companion_maps = _build_companion_district_maps(project_dir, level_sub, actor_sub, cube_mesh, dw_mats, dw_props, dw_arch, companion_errors) if cube_mesh else []
    models_dir = project_dir / "Content" / "Models"
    c2c_glbs_found = sorted([f.name for f in models_dir.glob("SM_C2C_*.glb")]) if models_dir.exists() else []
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
            "companionMaps": companion_maps,
            "companionMapErrors": companion_errors,
            "dwArchPool": {k: len(v) for k, v in dw_arch.items()},
            "dwArchSamples": {k: [str(m.get_name()) for m in v[:4]] for k, v in dw_arch.items() if v},
            "dwPropPool": {k: len(v) for k, v in dw_props.items()},
            "dwModularPlotParts": dw_modular_parts,
            "c2cInteriorProps": dressed_props_count,
            "c2cGlbFilesCount": len(c2c_glbs_found),
            "c2cGlbSamples": c2c_glbs_found[:6],
        },
    )
    _log(f"Saved Downtown_West gameplay map: {map_path} ({len(placed)} markers) + {len(companion_maps)} dedicated district maps")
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
    sun = actor_sub.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(0, 0, 2200), unreal.Rotator(roll=0.0, pitch=-34.0, yaw=38.0))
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
    _spawn_building_shell(actor_sub, cube_mesh, "T1_Apt", -2400, 0, 1100, 1200, 340, mats["brick"], mats["plaster"], door_side="east", door_width=280, floor_mat=mats["concrete"])
    _dress_plot_interior(actor_sub, project_dir, "CL_Plot_Safehouse", -2400, 0, 0.0)
    # T2 Downtown Laundromat (~50m east-south across Main Ave)
    _spawn_building_shell(actor_sub, cube_mesh, "T2_Laundromat", 2600, -1400, 1100, 1000, 360, mats["tile"], mats["plaster"], door_side="west", door_width=300, floor_mat=mats["tile"])
    _dress_plot_interior(actor_sub, project_dir, "CL_Plot_Laundromat", 2600, -1400, 0.0)
    # T3 Suburban Grow House (~80m north-east block)
    _spawn_building_shell(actor_sub, cube_mesh, "T3_GrowHouse", 3200, 7200, 1100, 960, 340, mats["brick"], mats["plaster"], door_side="south", door_width=280, floor_mat=mats["concrete"])
    _dress_plot_interior(actor_sub, project_dir, "CL_Plot_GrowHouse", 3200, 7200, 0.0)
    # T4 Distribution Warehouse (~85m north-west block)
    _spawn_building_shell(actor_sub, cube_mesh, "T4_Warehouse", -3400, 7400, 1600, 1100, 440, mats["concrete"], mats["plaster"], door_side="east", door_width=340, floor_mat=mats["concrete"])
    _dress_plot_interior(actor_sub, project_dir, "CL_Plot_Warehouse", -3400, 7400, 0.0)
    # T5 Fortified Hillside Mansion (~90m south-west block)
    _spawn_building_shell(actor_sub, cube_mesh, "T5_Mansion", -3800, -7800, 1600, 1200, 460, mats["concrete"], mats["plaster"], door_side="east", door_width=340, floor_mat=mats["tile"])
    _dress_plot_interior(actor_sub, project_dir, "CL_Plot_Mansion", -3800, -7800, 0.0)
    # Road-locked ambient traffic loop along the paved Main Ave & Cross Streets
    _spawn_road_loop_markers(actor_sub, [
        (0, -4800, 4), (0, 4800, 4), (4800, 4800, 4), (4800, -4800, 4),
    ])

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
    companion_maps = _build_companion_district_maps(project_dir, level_sub, actor_sub, cube_mesh, mats)
    _write_result(project_dir, {"ok": True, "mapPath": map_path, "mapExists": True, "umapFile": str(umap_file), "materials": mat_report, "companionMaps": companion_maps})
    _log(f"Saved 220m x 220m zero-bake city map: {map_path} + {len(companion_maps)} dedicated district maps | materials={mat_report}")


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
