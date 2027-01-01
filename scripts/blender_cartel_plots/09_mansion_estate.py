"""CartelLife3D v2 — Fortified Hillside Mansion (Home T4) (SM_CL_MansionEstate.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_MansionEstate.glb")

COL_NAME = "CL_Plot_MansionEstate"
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

X0, Y0 = 32.0, -22.0
m_marble = make_mat("M_CL_MansionMarble", (0.80, 0.78, 0.74, 1.0), roughness=0.40)
m_trim = make_mat("M_CL_TrimSteel", (0.16, 0.17, 0.20, 1.0), roughness=0.42, metallic=0.55)
m_gold = make_mat("M_CL_ClubGold", (0.86, 0.64, 0.24, 1.0), roughness=0.25, metallic=0.88)
m_wood = make_mat("M_CL_AptWoodFloor", (0.34, 0.22, 0.12, 1.0), roughness=0.52)
m_water = make_mat("M_CL_PoolWater", (0.12, 0.56, 0.74, 1.0), roughness=0.08, metallic=0.20)
m_roof = make_mat("M_CL_RoofSlate", (0.16, 0.17, 0.20, 1.0), roughness=0.80)

add_shell("Mansion", X0, Y0 - 2.0, 16.0, 11.0, 4.4, 0.36, 3.6, 3.0, m_marble, m_trim, m_wood, m_roof)
# Second floor terrace volume
add_box("Mansion_Upper", (X0, Y0 - 2.8, 6.2), (14.6, 8.6, 3.2), m_marble, bevel=0.03)
add_box("Mansion_UpperRoof", (X0, Y0 - 2.8, 7.95), (15.4, 9.4, 0.36), m_roof, bevel=0.02)
# Grand portico pillars
for px in (-2.4, 2.4):
    add_cyl(f"Mansion_Col_{px}", (X0 + px, Y0 + 4.3, 2.15), 0.30, 4.2, m_marble, verts=18)
add_box("Mansion_Portico", (X0, Y0 + 4.1, 4.35), (6.4, 2.2, 0.34), m_marble)
# Interior vault desk & safe
add_box("Mansion_Desk", (X0, Y0 - 4.4, 0.56), (2.4, 1.0, 0.88), m_wood)
add_box("Mansion_DeskTrim", (X0, Y0 - 3.9, 0.56), (2.42, 0.06, 0.86), m_gold)
add_box("Mansion_Vault", (X0 - 5.8, Y0 - 5.2, 1.35), (1.8, 1.4, 2.4), m_trim, bevel=0.02)
# Front infinity pool deck
add_box("Mansion_PoolDeck", (X0, Y0 + 7.4, 0.10), (11.2, 4.8, 0.20), m_marble)
add_box("Mansion_PoolWater", (X0, Y0 + 7.4, 0.22), (8.6, 3.4, 0.06), m_water, bevel=0.01)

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

result = {"prop": "09_mansion_estate", "exported": OUT_GLB, "object_count": len(col.objects)}
