"""Export Blender mesh objects as individual game-ready FBX files.

Usage:
  blender --background project.blend --python jinky_blender_game_export.py -- --output ./ue_import --format fbx
  blender --background character.blend --python jinky_blender_game_export.py -- --output ./ue_import --skeletal --triangle-budget 12000
  blender --background project.blend --python jinky_blender_game_export.py -- --output ./ue_import --triangle-budget 8000

A positive --triangle-budget records non-blocking per-mesh warnings in the manifest; it does not decimate or reject geometry. Skeletal mode requires exactly one selected armature and exports its bound/parented meshes plus all compatible armature actions. Otherwise, selected mesh objects are exported when a selection exists; otherwise all
visible mesh objects in the active scene are exported. Source objects are not
modified. Apply modifiers/transforms in the exported FBX only.
"""
import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone

import bpy


def arguments():
    values = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    parser.add_argument("--format", choices=("fbx",), default="fbx")
    parser.add_argument("--selected-only", action="store_true")
    parser.add_argument("--generate-collision", action="store_true", help="Request simple collision generation in Unreal for exported static meshes.")
    parser.add_argument("--skeletal", action="store_true", help="Export one selected armature and its bound meshes as a skeletal character.")
    parser.add_argument("--triangle-budget", type=int, default=0, help="Optional per-mesh triangle budget; records warnings without blocking export.")
    return parser.parse_args(values)


def safe_name(value):
    name = re.sub(r"[^A-Za-z0-9_-]+", "_", value).strip("_")
    return (name[:72] or "GameAsset")


def collect_object_transform_metadata(obj):
    scale = [round(float(value), 6) for value in obj.scale]
    rotation = [round(float(value * 57.29577951308232), 4) for value in obj.rotation_euler]
    absolute_scale = [abs(value) for value in scale]
    return {
        "sourceScale": scale,
        "sourceRotationEulerDegrees": rotation,
        "hasNegativeScale": any(value < 0 for value in scale),
        "hasNonUniformScale": max(absolute_scale) - min(absolute_scale) > 1e-5,
        "hasZeroScaleAxis": any(value <= 1e-8 for value in absolute_scale),
    }


def collect_mesh_quality_metadata(mesh, obj):
    uv_layer_count = len(mesh.uv_layers)
    material_slots = list(obj.material_slots)
    unassigned_material_polygons = sum(
        1 for polygon in mesh.polygons
        if polygon.material_index >= len(material_slots)
        or material_slots[polygon.material_index].material is None
    )
    zero_area_polygons = sum(1 for polygon in mesh.polygons if polygon.area <= 1e-12)
    smooth_shaded_polygons = sum(1 for polygon in mesh.polygons if polygon.use_smooth)
    polygon_count = len(mesh.polygons)
    return {
        **collect_object_transform_metadata(obj),
        "uvLayerCount": uv_layer_count,
        "missingUvMap": uv_layer_count == 0,
        "materialSlotCount": len(material_slots),
        "unassignedMaterialPolygonCount": unassigned_material_polygons,
        "missingMaterialAssignments": unassigned_material_polygons > 0,
        "zeroAreaPolygonCount": zero_area_polygons,
        "hasDegeneratePolygons": zero_area_polygons > 0,
        "smoothShadedPolygonCount": smooth_shaded_polygons,
        "flatShadedPolygonCount": polygon_count - smooth_shaded_polygons,
        "smoothShadingCoverage": round(smooth_shaded_polygons / polygon_count, 4) if polygon_count else 0.0,
    }


def collect_skeletal_mesh_metadata(meshes, triangle_budget=0):
    records = []
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in meshes[:100]:
        record = {
            "sourceObject": obj.name[:160],
            "materials": [slot.material.name[:128] for slot in obj.material_slots if slot.material][:64],
            "modifiers": [
                {"name": modifier.name[:128], "type": modifier.type}
                for modifier in obj.modifiers if modifier.show_viewport
            ][:64],
        }
        try:
            evaluated = obj.evaluated_get(depsgraph)
            evaluated_mesh = evaluated.to_mesh()
            try:
                evaluated_mesh.calc_loop_triangles()
                record.update({
                    "vertexCount": len(evaluated_mesh.vertices),
                    "polygonCount": len(evaluated_mesh.polygons),
                    "triangleCount": len(evaluated_mesh.loop_triangles),
                    "triangleBudget": triangle_budget if triangle_budget > 0 else None,
                    "triangleBudgetExceeded": bool(triangle_budget > 0 and len(evaluated_mesh.loop_triangles) > triangle_budget),
                    "dimensions": [round(float(value), 6) for value in evaluated.dimensions],
                    **collect_mesh_quality_metadata(evaluated_mesh, obj),
                })
            finally:
                evaluated.to_mesh_clear()
        except Exception as exc:
            record["metadataError"] = str(exc)[:300]
        records.append(record)
    return records


def export_skeletal_character(args, output_dir):
    armatures = [obj for obj in bpy.context.selected_objects if obj.type == "ARMATURE"]
    if len(armatures) != 1:
        raise RuntimeError("Skeletal export requires exactly one selected armature.")
    if args.generate_collision:
        raise RuntimeError("--generate-collision applies only to static meshes; author skeletal collision separately.")
    armature = armatures[0]
    meshes = [
        obj for obj in bpy.context.scene.objects
        if obj.type == "MESH" and not obj.hide_get()
        and (obj.parent == armature or any(
            modifier.type == "ARMATURE" and modifier.object == armature
            for modifier in obj.modifiers
        ))
    ]
    if not meshes:
        raise RuntimeError("No visible mesh objects are bound or parented to the selected armature.")
    if len(meshes) > 100:
        raise RuntimeError("Skeletal character export exceeds the 100-mesh character limit.")
    name = safe_name(armature.name)
    filepath = os.path.join(output_dir, name + ".fbx")
    temporary_path = os.path.join(output_dir, "." + name + ".jinky-tmp.fbx")
    view_layer = bpy.context.view_layer
    original_selection = list(bpy.context.selected_objects)
    original_active = view_layer.objects.active
    try:
        if os.path.exists(temporary_path):
            os.remove(temporary_path)
        bpy.ops.object.select_all(action="DESELECT")
        armature.select_set(True)
        for mesh in meshes:
            mesh.select_set(True)
        view_layer.objects.active = armature
        bpy.ops.export_scene.fbx(
            filepath=temporary_path, use_selection=True,
            object_types={"ARMATURE", "MESH"}, use_mesh_modifiers=True,
            mesh_smooth_type="FACE", use_tspace=True,
            apply_scale_options="FBX_SCALE_ALL", axis_forward="-Z", axis_up="Y",
            path_mode="COPY", embed_textures=True,
            bake_anim=bool(armature.animation_data and bpy.data.actions),
            bake_anim_use_all_actions=True, add_leaf_bones=False, use_custom_props=True,
        )
        if not os.path.isfile(temporary_path) or os.path.getsize(temporary_path) <= 0:
            raise RuntimeError("Blender did not produce a non-empty skeletal FBX file.")
        os.replace(temporary_path, filepath)
    except Exception:
        try:
            if os.path.exists(temporary_path):
                os.remove(temporary_path)
        except OSError:
            pass
        raise
    finally:
        bpy.ops.object.select_all(action="DESELECT")
        for selected in original_selection:
            try:
                selected.select_set(True)
            except (ReferenceError, RuntimeError):
                pass
        try:
            view_layer.objects.active = original_active
        except (ReferenceError, RuntimeError):
            view_layer.objects.active = None
    actions = [action.name[:128] for action in list(bpy.data.actions)[:64]] if armature.animation_data else []
    mesh_geometry = collect_skeletal_mesh_metadata(meshes, args.triangle_budget)
    manifest = {
        "schemaVersion": 1,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "sourceBlendName": os.path.basename(bpy.data.filepath) if bpy.data.filepath else None,
        "engineTarget": "Unreal Engine 5.9",
        "format": "FBX",
        "assets": [{
            "name": name, "sourceObject": armature.name[:160],
            "file": os.path.basename(filepath), "kind": "skeletal-mesh",
            "armature": armature.name[:160], "boneCount": len(armature.data.bones),
            "boneHierarchy": [{"name": bone.name[:128], "parent": bone.parent.name[:128] if bone.parent else None, "deform": bool(bone.use_deform)} for bone in list(armature.data.bones)[:512]],
            "meshObjects": [mesh.name[:160] for mesh in meshes[:100]],
            "meshGeometry": mesh_geometry,
            "animationActions": actions, "animationActionDatablockCount": len(bpy.data.actions) if armature.animation_data else 0, "animationExportMode": "all-armature-actions" if actions else "none", "generateCollision": False,
            "triangleBudget": args.triangle_budget if args.triangle_budget > 0 else None,
            "triangleBudgetExceededCount": sum(1 for mesh in mesh_geometry if mesh.get("triangleBudgetExceeded")),
        "triangleBudgetExceeded": any(mesh.get("triangleBudgetExceeded") for mesh in mesh_geometry),
            "fileSizeBytes": os.path.getsize(filepath),
        }],
        "qualityWarningCount": sum(1 for mesh in mesh_geometry for flag in (mesh.get("missingUvMap"), mesh.get("missingMaterialAssignments"), mesh.get("hasDegeneratePolygons")) if flag),
        "failures": [], "exportedAssetCount": 1, "failureCount": 0,
    }
    manifest_path = os.path.join(output_dir, "jinky_asset_manifest.json")
    temporary_manifest = manifest_path + ".tmp"
    with open(temporary_manifest, "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2, ensure_ascii=False)
    os.replace(temporary_manifest, manifest_path)
    print("[Jinky FBX] Exported skeletal character %s" % filepath)


def main():
    if bpy.context.mode != "OBJECT":
        raise RuntimeError("Switch Blender to Object Mode before running the game asset exporter.")

    args = arguments()
    if args.triangle_budget < 0:
        raise RuntimeError("--triangle-budget must be zero (disabled) or a positive integer.")
    output_dir = os.path.abspath(args.output)
    os.makedirs(output_dir, exist_ok=True)
    if args.skeletal:
        export_skeletal_character(args, output_dir)
        return

    selected_meshes = [obj for obj in bpy.context.selected_objects if obj.type == "MESH"]
    if args.selected_only or selected_meshes:
        objects = selected_meshes
    else:
        objects = [
            obj for obj in bpy.context.scene.objects
            if obj.type == "MESH" and not obj.hide_get()
        ]

    if not objects:
        raise RuntimeError("No eligible mesh objects found. Select meshes or unhide scene meshes.")
    if len(objects) > 500:
        raise RuntimeError("Export stopped: %d eligible meshes exceeds the 500-object batch limit." % len(objects))

    manifest = {
        "schemaVersion": 1,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "sourceBlendName": os.path.basename(bpy.data.filepath) if bpy.data.filepath else None,
        "engineTarget": "Unreal Engine 5.9",
        "format": "FBX",
        "assets": [],
        "failures": [],
    }
    used_names = set()
    view_layer = bpy.context.view_layer
    original_selection = list(bpy.context.selected_objects)
    original_active = view_layer.objects.active

    try:
        for obj in objects:
            base = safe_name(obj.name)
            name = base
            suffix = 2
            while name.lower() in used_names:
                name = "%s_%d" % (base, suffix)
                suffix += 1
            used_names.add(name.lower())

            filepath = os.path.join(output_dir, name + ".fbx")
            temporary_path = os.path.join(output_dir, "." + name + ".jinky-tmp.fbx")
            try:
                if os.path.exists(temporary_path):
                    os.remove(temporary_path)
                bpy.ops.object.select_all(action="DESELECT")
                obj.select_set(True)
                view_layer.objects.active = obj

                bpy.ops.export_scene.fbx(
                    filepath=temporary_path,
                    use_selection=True,
                    object_types={"MESH"},
                    use_mesh_modifiers=True,
                    mesh_smooth_type="FACE",
                    use_tspace=True,
                    apply_scale_options="FBX_SCALE_ALL",
                    axis_forward="-Z",
                    axis_up="Y",
                    path_mode="COPY",
                    embed_textures=True,
                    bake_anim=False,
                    add_leaf_bones=False,
                    use_custom_props=True,
                )
                if not os.path.isfile(temporary_path) or os.path.getsize(temporary_path) <= 0:
                    raise RuntimeError("Blender did not produce a non-empty FBX file.")
                os.replace(temporary_path, filepath)

                evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
                evaluated_mesh = evaluated.to_mesh()
                try:
                    evaluated_mesh.calc_loop_triangles()
                    exported_stats = {
                        "vertexCount": len(evaluated_mesh.vertices),
                        "polygonCount": len(evaluated_mesh.polygons),
                        "triangleCount": len(evaluated_mesh.loop_triangles),
                        "triangleBudget": args.triangle_budget if args.triangle_budget > 0 else None,
                        "triangleBudgetExceeded": bool(args.triangle_budget > 0 and len(evaluated_mesh.loop_triangles) > args.triangle_budget),
                        "dimensions": [round(float(value), 6) for value in evaluated.dimensions],
                        **collect_mesh_quality_metadata(evaluated_mesh, obj),
                    }
                finally:
                    evaluated.to_mesh_clear()

                manifest["assets"].append({
                    "name": name,
                    "sourceObject": obj.name,
                    "file": os.path.basename(filepath),
                    "kind": "static-mesh",
                    **collect_object_transform_metadata(obj),
                    "generateCollision": bool(args.generate_collision),
                    **exported_stats,
                    "materials": [slot.material.name for slot in obj.material_slots if slot.material],
                    "modifiers": [
                        {"name": modifier.name[:128], "type": modifier.type}
                        for modifier in obj.modifiers if modifier.show_viewport
                    ][:64],
                    "fileSizeBytes": os.path.getsize(filepath),
                })
                print("[Jinky FBX] Exported %s" % filepath)
            except Exception as exc:
                try:
                    if os.path.exists(temporary_path):
                        os.remove(temporary_path)
                except OSError:
                    pass
                failure = {"sourceObject": obj.name, "file": os.path.basename(filepath), "error": str(exc)}
                manifest["failures"].append(failure)
                print("[Jinky FBX] FAILED %s: %s" % (obj.name, exc))
    finally:
        bpy.ops.object.select_all(action="DESELECT")
        for selected in original_selection:
            try:
                selected.select_set(True)
            except (ReferenceError, RuntimeError):
                pass
        try:
            view_layer.objects.active = original_active
        except (ReferenceError, RuntimeError):
            view_layer.objects.active = None

    manifest["triangleBudget"] = args.triangle_budget if args.triangle_budget > 0 else None
    manifest["triangleBudgetExceededCount"] = sum(1 for asset in manifest["assets"] if asset.get("kind") != "skeletal-mesh" and asset.get("triangleBudgetExceeded")) + sum(1 for asset in manifest["assets"] for mesh in asset.get("meshGeometry", []) if mesh.get("triangleBudgetExceeded"))
    manifest["qualityWarningCount"] = sum(
        sum(1 for flag in (asset.get("missingUvMap"), asset.get("missingMaterialAssignments"), asset.get("hasDegeneratePolygons")) if flag)
        + sum(1 for mesh in asset.get("meshGeometry", []) for flag in (mesh.get("missingUvMap"), mesh.get("missingMaterialAssignments"), mesh.get("hasDegeneratePolygons")) if flag)
        for asset in manifest["assets"]
    )
    manifest["exportedAssetCount"] = len(manifest["assets"])
    manifest["failureCount"] = len(manifest["failures"])
    manifest_path = os.path.join(output_dir, "jinky_asset_manifest.json")
    temporary_manifest = manifest_path + ".tmp"
    with open(temporary_manifest, "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2, ensure_ascii=False)
    os.replace(temporary_manifest, manifest_path)
    print("[Jinky FBX] Finished: %d exported, %d failed. Manifest: %s" % (
        manifest["exportedAssetCount"], manifest["failureCount"], manifest_path
    ))


if __name__ == "__main__":
    main()
