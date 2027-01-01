"""CartelLife3D v2 — Motel Room (Home T1) (SM_CL_RoomMotel.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_RoomMotel.glb")

COL_NAME = "CL_Plot_RoomMotel"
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

X0, Y0 = -36.0, 0.0
m_wall = make_mat("M_CL_MotelPlaster", (0.58, 0.52, 0.44, 1.0), roughness=0.86)
m_trim = make_mat("M_CL_MotelTrim", (0.18, 0.22, 0.26, 1.0), roughness=0.58, metallic=0.25)
m_floor = make_mat("M_CL_MotelCarpet", (0.28, 0.22, 0.18, 1.0), roughness=0.95)
m_roof = make_mat("M_CL_RoofTar", (0.12, 0.12, 0.14, 1.0), roughness=0.88)
m_wood = make_mat("M_CL_WoodDark", (0.28, 0.17, 0.10, 1.0), roughness=0.62)
m_sheet = make_mat("M_CL_BedSheet", (0.76, 0.72, 0.66, 1.0), roughness=0.92)
m_blanket = make_mat("M_CL_BedBlanket", (0.24, 0.34, 0.38, 1.0), roughness=0.92)
m_lamp = make_mat("M_CL_WarmBulb", (1.0, 0.80, 0.46, 1.0), roughness=0.2, emission=(1.0, 0.78, 0.42, 1.0), emission_strength=3.0)

add_shell("Motel", X0, Y0, 6.4, 5.8, 3.2, 0.28, 1.6, 2.25, m_wall, m_trim, m_floor, m_roof)
# Bed & pillow
add_box("Motel_BedFrame", (X0 - 1.6, Y0 - 1.2, 0.32), (1.9, 1.35, 0.28), m_wood)
add_box("Motel_Mattress", (X0 - 1.6, Y0 - 1.2, 0.56), (1.82, 1.26, 0.22), m_sheet, bevel=0.04)
add_box("Motel_Blanket", (X0 - 1.9, Y0 - 1.2, 0.68), (1.18, 1.28, 0.08), m_blanket, bevel=0.03)
add_box("Motel_Pillow", (X0 - 0.96, Y0 - 1.2, 0.72), (0.36, 0.68, 0.12), m_sheet, bevel=0.04)
# Nightstand + lamp + dresser + stash table
add_box("Motel_Nightstand", (X0 - 1.6, Y0 - 2.15, 0.38), (0.52, 0.48, 0.46), m_wood)
add_cyl("Motel_LampShade", (X0 - 1.6, Y0 - 2.15, 0.82), 0.14, 0.24, m_lamp, verts=16)
add_box("Motel_Dresser", (X0 + 1.9, Y0 - 2.0, 0.52), (1.4, 0.56, 0.76), m_wood)
add_box("Motel_Table", (X0 + 1.8, Y0 + 0.6, 0.56), (1.2, 0.72, 0.08), m_wood)
for lx in (-0.5, 0.5):
    for ly in (-0.28, 0.28):
        add_box(f"Motel_TLeg_{lx}_{ly}", (X0 + 1.8 + lx, Y0 + 0.6 + ly, 0.34), (0.07, 0.07, 0.42), m_trim, bevel=0.005)
# Rug & wall light sign
add_box("Motel_Rug", (X0 + 0.1, Y0 - 0.3, 0.175), (2.2, 1.6, 0.02), m_blanket, bevel=0.004)
add_box("Motel_RoomSign", (X0 + 1.5, Y0 + 3.0, 2.5), (0.9, 0.08, 0.32), m_lamp, bevel=0.01)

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

result = {"prop": "01_room_motel", "exported": OUT_GLB, "object_count": len(col.objects)}
