"""CartelLife3D v2 — Distribution Warehouse (S/M/L Base) (SM_CL_WarehouseHall.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_WarehouseHall.glb")

COL_NAME = "CL_Plot_WarehouseHall"
if COL_NAME in bpy.data.collections:
    old = bpy.data.collections[COL_NAME]
    for obj in list(old.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(old)

col = bpy.data.collections.new(COL_NAME)
bpy.context.scene.collection.children.link(col)


def link_obj(obj):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def make_mat(name, rgba, roughness=0.55, metallic=0.0, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None:
        ec = bsdf.inputs.get("Emission Color") or bsdf.inputs.get("Emission")
        if ec is not None:
            ec.default_value = emission
        es = bsdf.inputs.get("Emission Strength")
        if es is not None:
            es.default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_box(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = link_obj(bpy.context.active_object)
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.materials.append(mat)
    return obj


def add_cyl(name, loc, r, d, mat, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    obj = link_obj(bpy.context.active_object)
    obj.name = name
    bpy.ops.object.shade_smooth()
    obj.data.materials.append(mat)
    return obj


def add_shell(prefix, cx, cy, sx, sy, h, wt, dw, dh, wall_mat, trim_mat, floor_mat, roof_mat, door_side="front"):
    # Hollow walkable building shell grounded at Z=0.0 (front faces +Y)
    add_box(f"{prefix}_Floor", (cx, cy, 0.08), (sx, sy, 0.16), floor_mat, bevel=0.01)
    add_box(f"{prefix}_Roof", (cx, cy, h + 0.14), (sx + 0.5, sy + 0.5, 0.28), roof_mat, bevel=0.02)
    hx, hy = sx * 0.5, sy * 0.5
    # Back wall (-Y)
    add_box(f"{prefix}_BackWall", (cx, cy - hy + wt * 0.5, h * 0.5), (sx, wt, h), wall_mat, bevel=0.01)
    # Side walls (-X / +X)
    add_box(f"{prefix}_WestWall", (cx - hx + wt * 0.5, cy, h * 0.5), (wt, sy - wt * 2, h), wall_mat, bevel=0.01)
    add_box(f"{prefix}_EastWall", (cx + hx - wt * 0.5, cy, h * 0.5), (wt, sy - wt * 2, h), wall_mat, bevel=0.01)
    # Front wall (+Y) with open doorway
    if door_side == "open":
        add_box(f"{prefix}_FrontBeam", (cx, cy + hy - wt * 0.5, h - 0.35), (sx, wt, 0.70), trim_mat, bevel=0.01)
    else:
        side_w = (sx - dw) * 0.5
        if side_w > 0.15:
            add_box(f"{prefix}_FrontL", (cx - (dw * 0.5 + side_w * 0.5), cy + hy - wt * 0.5, h * 0.5), (side_w, wt, h), wall_mat, bevel=0.01)
            add_box(f"{prefix}_FrontR", (cx + (dw * 0.5 + side_w * 0.5), cy + hy - wt * 0.5, h * 0.5), (side_w, wt, h), wall_mat, bevel=0.01)
        hdr_h = max(0.35, h - dh)
        add_box(f"{prefix}_DoorHdr", (cx, cy + hy - wt * 0.5, dh + hdr_h * 0.5), (dw, wt + 0.04, hdr_h), trim_mat, bevel=0.01)
        add_box(f"{prefix}_Awning", (cx, cy + hy + 0.55, dh + 0.10), (dw + 1.2, 1.15, 0.14), trim_mat, bevel=0.012)
    # Exterior parapet trim
    add_box(f"{prefix}_ParapetF", (cx, cy + hy + 0.12, h + 0.42), (sx + 0.4, 0.22, 0.32), trim_mat, bevel=0.01)
    add_box(f"{prefix}_ParapetB", (cx, cy - hy - 0.12, h + 0.42), (sx + 0.4, 0.22, 0.32), trim_mat, bevel=0.01)

X0, Y0 = -36.0, -22.0
m_conc = make_mat("M_CL_Concrete", (0.34, 0.35, 0.36, 1.0), roughness=0.88)
m_steel = make_mat("M_CL_IndSteel", (0.20, 0.24, 0.28, 1.0), roughness=0.48, metallic=0.72)
m_roof = make_mat("M_CL_RoofTar", (0.12, 0.12, 0.14, 1.0), roughness=0.88)
m_orange = make_mat("M_CL_RackOrange", (0.82, 0.36, 0.10, 1.0), roughness=0.44, metallic=0.35)
m_crate = make_mat("M_CL_WoodCrate", (0.48, 0.34, 0.20, 1.0), roughness=0.82)
m_yellow = make_mat("M_CL_SafetyYellow", (0.88, 0.68, 0.12, 1.0), roughness=0.42, metallic=0.25)

add_shell("WH", X0, Y0, 18.0, 14.0, 6.2, 0.38, 6.2, 4.4, m_conc, m_steel, m_conc, m_roof)
# Wide steel rollup shutter frame
add_box("WH_RollHeader", (X0, Y0 + 6.8, 4.55), (6.5, 0.52, 0.42), m_yellow)
# Two tall industrial pallet racks with crates
for rx in (-5.6, 5.6):
    for ry in (-3.2, 1.0):
        add_box(f"WH_Rack_{rx}_{ry}", (X0 + rx, Y0 + ry, 2.0), (1.3, 3.4, 0.14), m_orange)
        add_box(f"WH_RackTop_{rx}_{ry}", (X0 + rx, Y0 + ry, 3.6), (1.3, 3.4, 0.14), m_orange)
        for px in (-0.58, 0.58):
            for py in (-1.58, 1.58):
                add_box(f"WH_Post_{rx}_{ry}_{px}_{py}", (X0 + rx + px, Y0 + ry + py, 2.1), (0.12, 0.12, 4.0), m_steel, bevel=0.005)
        add_box(f"WH_CrateA_{rx}_{ry}", (X0 + rx, Y0 + ry - 0.8, 0.72), (1.05, 1.15, 1.05), m_crate)
        add_box(f"WH_CrateB_{rx}_{ry}", (X0 + rx, Y0 + ry + 0.8, 2.66), (1.05, 1.15, 1.05), m_crate)
# Dispatch office booth in corner
add_box("WH_Office", (X0 - 5.4, Y0 - 5.2, 1.45), (3.8, 2.8, 2.6), m_steel)
# Safety bollards beside loading bay
for bx in (-3.5, 3.5):
    add_cyl(f"WH_Bollard_{bx}", (X0 + bx, Y0 + 7.4, 0.55), 0.14, 1.1, m_yellow, verts=14)

bpy.ops.object.select_all(action="DESELECT")
for obj in col.objects:
    obj.select_set(True)
if col.objects:
    bpy.context.view_layer.objects.active = list(col.objects)[0]

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    use_selection=True,
    export_apply=True,
)

result = {"prop": "06_warehouse_hall", "exported": OUT_GLB, "object_count": len(col.objects)}
