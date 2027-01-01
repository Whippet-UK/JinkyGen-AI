"""CartelLife3D v2 — Corner Laundromat (Business) (SM_CL_LaundromatBiz.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_LaundromatBiz.glb")

COL_NAME = "CL_Plot_LaundromatBiz"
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

X0, Y0 = 12.0, 0.0
m_tile = make_mat("M_CL_LaundroTile", (0.62, 0.68, 0.70, 1.0), roughness=0.42)
m_wall = make_mat("M_CL_LaundroWall", (0.48, 0.56, 0.60, 1.0), roughness=0.72)
m_trim = make_mat("M_CL_TrimSteel", (0.14, 0.18, 0.22, 1.0), roughness=0.40, metallic=0.65)
m_roof = make_mat("M_CL_RoofTar", (0.12, 0.12, 0.14, 1.0), roughness=0.88)
m_steel = make_mat("M_CL_WasherSteel", (0.72, 0.76, 0.78, 1.0), roughness=0.28, metallic=0.86)
m_teal = make_mat("M_CL_NeonTeal", (0.20, 0.88, 0.84, 1.0), roughness=0.2, emission=(0.18, 0.88, 0.86, 1.0), emission_strength=3.0)

add_shell("Laundro", X0, Y0, 10.2, 8.8, 3.8, 0.30, 2.8, 2.5, m_wall, m_trim, m_tile, m_roof)
# Neon storefront fascia bar
add_box("Laundro_SignBoard", (X0, Y0 + 4.55, 3.15), (5.4, 0.16, 0.68), m_trim)
add_box("Laundro_SignGlow", (X0, Y0 + 4.65, 3.15), (4.8, 0.06, 0.22), m_teal, bevel=0.008)
# Row of commercial washers along west wall
for i in range(4):
    wy = Y0 - 2.6 + i * 1.45
    add_box(f"Laundro_Washer_{i}", (X0 - 4.1, wy, 0.68), (0.86, 0.92, 1.06), m_steel, bevel=0.02)
    add_cyl(f"Laundro_Drum_{i}", (X0 - 3.66, wy, 0.64), 0.26, 0.06, m_trim, rot=(0, 1.5708, 0), verts=20)
# Stacked dryers along back wall
for i in range(3):
    dx = X0 - 1.4 + i * 1.4
    add_box(f"Laundro_Dryer_{i}", (dx, Y0 - 3.4, 1.12), (1.12, 0.86, 2.02), m_steel, bevel=0.02)
# Folding counter & back-office cash desk
add_box("Laundro_Counter", (X0 + 1.8, Y0 + 0.6, 0.56), (1.1, 3.4, 0.90), m_trim)
add_box("Laundro_CounterTop", (X0 + 1.8, Y0 + 0.6, 1.02), (1.18, 3.5, 0.08), m_tile)
add_box("Laundro_OfficeDesk", (X0 + 3.4, Y0 - 2.8, 0.52), (1.6, 0.9, 0.78), m_trim)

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

result = {"prop": "04_laundromat_business", "exported": OUT_GLB, "object_count": len(col.objects)}
