"""CartelLife3D v2 — Car & Truck Dealership Lot (SM_CL_VehicleLot.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_VehicleLot.glb")

COL_NAME = "CL_Plot_VehicleLot"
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

X0, Y0 = -12.0, -22.0
m_asphalt = make_mat("M_CL_Asphalt", (0.10, 0.11, 0.13, 1.0), roughness=0.72)
m_steel = make_mat("M_CL_IndSteel", (0.20, 0.24, 0.28, 1.0), roughness=0.45, metallic=0.70)
m_cabin = make_mat("M_CL_LotCabin", (0.58, 0.58, 0.54, 1.0), roughness=0.72)
m_stripe = make_mat("M_CL_LotStripe", (0.86, 0.72, 0.18, 1.0), roughness=0.55)
m_lamp = make_mat("M_CL_WarmBulb", (1.0, 0.88, 0.66, 1.0), roughness=0.2, emission=(1.0, 0.88, 0.66, 1.0), emission_strength=3.0)

# Asphalt forecourt slab
add_box("Lot_Pad", (X0, Y0, 0.08), (18.0, 14.0, 0.16), m_asphalt, bevel=0.01)
# Parking bay stripes (4 bays)
for i in range(5):
    bx = X0 - 7.0 + i * 3.5
    add_box(f"Lot_Stripe_{i}", (bx, Y0 + 2.4, 0.17), (0.14, 5.4, 0.02), m_stripe, bevel=0.002)
# Small sales office cabin
add_shell("LotOffice", X0 - 5.2, Y0 - 3.6, 5.8, 4.6, 3.0, 0.24, 1.8, 2.2, m_cabin, m_steel, m_asphalt, m_steel)
# Display canopy awning over front bays
add_box("Lot_Canopy", (X0 + 2.5, Y0 + 2.4, 4.1), (10.5, 5.8, 0.22), m_steel)
for px in (-2.4, 2.5, 7.4):
    add_box(f"Lot_Post_{px}", (X0 + px, Y0 - 0.2, 2.1), (0.20, 0.20, 4.0), m_steel, bevel=0.01)
# Perimeter low chain-link frame fence (rear & sides)
add_box("Lot_FenceBack", (X0, Y0 - 6.9, 1.0), (18.0, 0.12, 1.8), m_steel)
add_box("Lot_FenceL", (X0 - 8.9, Y0, 1.0), (0.12, 14.0, 1.8), m_steel)
add_box("Lot_FenceR", (X0 + 8.9, Y0, 1.0), (0.12, 14.0, 1.8), m_steel)
# Floodlight mast
add_box("Lot_Mast", (X0 + 8.2, Y0 - 6.2, 3.8), (0.18, 0.18, 7.4), m_steel)
add_box("Lot_MastLamp", (X0 + 7.8, Y0 - 5.8, 7.4), (0.9, 0.4, 0.22), m_lamp, bevel=0.01)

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

result = {"prop": "07_vehicle_lot", "exported": OUT_GLB, "object_count": len(col.objects)}
