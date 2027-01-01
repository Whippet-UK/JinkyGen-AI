"""CartelLife3D v2 — Suburban House & Garage (Home T3) (SM_CL_SuburbanHouse.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_SuburbanHouse.glb")

COL_NAME = "CL_Plot_SuburbanHouse"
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

X0, Y0 = -6.0, 0.0
m_siding = make_mat("M_CL_HouseSiding", (0.62, 0.60, 0.56, 1.0), roughness=0.80)
m_trim = make_mat("M_CL_HouseTrim", (0.18, 0.22, 0.24, 1.0), roughness=0.52)
m_wood = make_mat("M_CL_AptWoodFloor", (0.32, 0.20, 0.12, 1.0), roughness=0.62)
m_roof = make_mat("M_CL_RoofSlate", (0.16, 0.17, 0.20, 1.0), roughness=0.84)
m_conc = make_mat("M_CL_Concrete", (0.34, 0.35, 0.36, 1.0), roughness=0.88)
m_sofa = make_mat("M_CL_SofaSlate", (0.20, 0.24, 0.28, 1.0), roughness=0.85)
m_sheet = make_mat("M_CL_BedSheet", (0.76, 0.72, 0.66, 1.0), roughness=0.92)
m_counter = make_mat("M_CL_KitchenTop", (0.74, 0.72, 0.68, 1.0), roughness=0.38)

# Main living block
add_shell("House", X0 - 1.8, Y0, 9.2, 8.8, 3.8, 0.30, 2.0, 2.4, m_siding, m_trim, m_wood, m_roof)
# Attached open garage bay
add_shell("Garage", X0 + 5.2, Y0 - 0.6, 5.2, 7.6, 3.5, 0.28, 3.8, 2.8, m_siding, m_trim, m_conc, m_roof, door_side="open")
# Pitched upper facade accent
add_box("House_UpperFloor", (X0 - 1.8, Y0 - 0.2, 5.35), (8.8, 8.2, 2.6), m_siding, bevel=0.02)
add_box("House_UpperRoof", (X0 - 1.8, Y0 - 0.2, 6.8), (9.6, 9.0, 0.38), m_roof, bevel=0.02)
# Front porch deck & posts
add_box("House_Porch", (X0 - 1.8, Y0 + 5.2, 0.14), (5.2, 1.8, 0.24), m_conc)
add_box("House_PorchRoof", (X0 - 1.8, Y0 + 5.2, 2.85), (5.2, 1.9, 0.18), m_roof)
for px in (-4.1, 0.5):
    add_box(f"House_Post_{px}", (X0 + px, Y0 + 5.9, 1.48), (0.18, 0.18, 2.5), m_trim, bevel=0.01)
# Interior furnishings
add_box("House_Island", (X0 - 3.6, Y0 - 1.4, 0.56), (2.2, 1.0, 0.88), m_trim)
add_box("House_IslandTop", (X0 - 3.6, Y0 - 1.4, 1.02), (2.3, 1.1, 0.08), m_counter)
add_box("House_Sofa", (X0 - 0.4, Y0 - 1.8, 0.46), (2.4, 0.95, 0.48), m_sofa, bevel=0.05)
add_box("House_Bed", (X0 - 3.8, Y0 + 1.8, 0.48), (2.0, 1.65, 0.44), m_sheet, bevel=0.05)
add_box("Garage_Shelf", (X0 + 7.2, Y0 - 1.6, 1.0), (0.6, 3.2, 1.8), m_trim)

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

result = {"prop": "03_suburban_house", "exported": OUT_GLB, "object_count": len(col.objects)}
