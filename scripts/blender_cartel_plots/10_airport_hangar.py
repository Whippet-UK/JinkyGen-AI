"""CartelLife3D v2 — Regional Airport Hangar & Plane (SM_CL_AirportHangar.glb)."""
import os
import bpy

OUT_DIR = os.environ.get("CL_MODELS_OUT_DIR") or r"C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\Content\Models"
try:
    os.makedirs(OUT_DIR, exist_ok=True)
except Exception:
    OUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop")
OUT_GLB = os.path.join(OUT_DIR, "SM_CL_AirportHangar.glb")

COL_NAME = "CL_Plot_AirportHangar"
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

X0, Y0 = 0.0, -48.0
m_steel = make_mat("M_CL_HangarSteel", (0.44, 0.48, 0.52, 1.0), roughness=0.45, metallic=0.68)
m_dark = make_mat("M_CL_TrimSteel", (0.16, 0.18, 0.22, 1.0), roughness=0.52, metallic=0.55)
m_asphalt = make_mat("M_CL_Asphalt", (0.12, 0.13, 0.15, 1.0), roughness=0.78)
m_plane = make_mat("M_CL_PlaneWhite", (0.86, 0.88, 0.90, 1.0), roughness=0.28, metallic=0.42)
m_stripe = make_mat("M_CL_LotStripe", (0.86, 0.72, 0.18, 1.0), roughness=0.55)
m_crate = make_mat("M_CL_WoodCrate", (0.48, 0.34, 0.20, 1.0), roughness=0.82)

# Concrete apron pad
add_box("Air_Apron", (X0, Y0 + 3.0, 0.08), (28.0, 24.0, 0.16), m_asphalt, bevel=0.01)
# Open-front steel hangar bay
add_shell("Hangar", X0, Y0 - 2.0, 20.0, 14.0, 7.6, 0.40, 14.0, 6.2, m_steel, m_dark, m_asphalt, m_steel, door_side="open")
# Control booth alongside hangar
add_box("Air_TowerBase", (X0 + 11.8, Y0 - 4.0, 2.2), (3.4, 3.4, 4.2), m_dark)
add_box("Air_TowerCab", (X0 + 11.8, Y0 - 4.0, 5.2), (4.0, 4.0, 1.8), m_steel)
# Taxiway center stripe
add_box("Air_Stripe", (X0, Y0 + 9.2, 0.17), (0.28, 11.0, 0.02), m_stripe, bevel=0.002)
# Cargo pallets inside hangar corner
add_box("Air_Pallet1", (X0 - 7.4, Y0 - 5.2, 0.65), (1.8, 1.4, 1.0), m_crate)
add_box("Air_Pallet2", (X0 - 5.2, Y0 - 5.2, 0.65), (1.6, 1.4, 1.0), m_crate)
# Stylized twin-prop smuggling plane parked on the apron
add_cyl("Plane_Body", (X0, Y0 + 3.6, 1.85), 0.72, 7.4, m_plane, rot=(1.5708, 0, 0), verts=18)
add_box("Plane_Wing", (X0, Y0 + 4.1, 2.25), (9.8, 1.45, 0.14), m_plane, bevel=0.02)
add_box("Plane_TailH", (X0, Y0 + 0.1, 2.05), (3.2, 0.85, 0.10), m_plane, bevel=0.02)
add_box("Plane_TailV", (X0, Y0 + 0.1, 2.85), (0.12, 1.10, 1.55), m_dark, bevel=0.015)
for ex in (-2.2, 2.2):
    add_cyl(f"Plane_PropHub_{ex}", (X0 + ex, Y0 + 4.95, 2.15), 0.24, 0.70, m_dark, rot=(1.5708, 0, 0), verts=12)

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

result = {"prop": "10_airport_hangar", "exported": OUT_GLB, "object_count": len(col.objects)}
