"""CartelLife3D v2 — Nightclub / Car Wash Front (Business High) (SM_CL_NightclubFront.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_NightclubFront.glb")

COL_NAME = "CL_Plot_NightclubFront"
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

X0, Y0 = 28.0, 0.0
m_slate = make_mat("M_CL_ClubSlate", (0.10, 0.11, 0.14, 1.0), roughness=0.58, metallic=0.28)
m_trim = make_mat("M_CL_TrimSteel", (0.14, 0.18, 0.22, 1.0), roughness=0.35, metallic=0.72)
m_floor = make_mat("M_CL_ClubFloor", (0.14, 0.14, 0.18, 1.0), roughness=0.30, metallic=0.35)
m_roof = make_mat("M_CL_RoofTar", (0.10, 0.10, 0.12, 1.0), roughness=0.88)
m_gold = make_mat("M_CL_ClubGold", (0.86, 0.64, 0.24, 1.0), roughness=0.25, metallic=0.88)
m_neon = make_mat("M_CL_ClubMagenta", (0.94, 0.24, 0.62, 1.0), roughness=0.2, emission=(0.95, 0.22, 0.60, 1.0), emission_strength=3.2)

add_shell("Club", X0, Y0, 12.6, 10.6, 4.4, 0.34, 3.0, 2.7, m_slate, m_trim, m_floor, m_roof)
# VIP awning & glowing marquee
add_box("Club_Marquee", (X0, Y0 + 5.75, 3.25), (6.4, 1.4, 0.56), m_trim)
add_box("Club_NeonBar", (X0, Y0 + 6.46, 3.25), (5.8, 0.06, 0.16), m_neon, bevel=0.008)
# Long illuminated bar counter
add_box("Club_BarBase", (X0 - 2.6, Y0 - 1.2, 0.60), (1.0, 4.8, 1.02), m_trim)
add_box("Club_BarTop", (X0 - 2.6, Y0 - 1.2, 1.14), (1.16, 4.92, 0.08), m_gold)
add_box("Club_BackShelf", (X0 - 5.2, Y0 - 1.2, 1.25), (0.45, 4.6, 2.2), m_trim)
# VIP booth benches
for i in range(2):
    by = Y0 - 2.0 + i * 3.4
    add_box(f"Club_Booth_{i}", (X0 + 3.8, by, 0.52), (1.8, 1.6, 0.78), m_slate, bevel=0.06)
    add_box(f"Club_Table_{i}", (X0 + 2.5, by, 0.48), (0.9, 1.0, 0.08), m_gold)
# Velvet rope stanchions
for sx in (-1.2, 1.2):
    add_cyl(f"Club_Post_{sx}", (X0 + sx, Y0 + 6.4, 0.46), 0.06, 0.92, m_gold, verts=12)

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

result = {"prop": "05_nightclub_front", "exported": OUT_GLB, "object_count": len(col.objects)}
