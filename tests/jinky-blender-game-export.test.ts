import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const exporterPath = path.resolve('scripts/jinky_blender_game_export.py');

test('Blender game exporter bounds batches and records structured per-asset outcomes', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.ok(source.includes('bpy.context.mode != "OBJECT"'));
  assert.match(source, /len\(objects\) > 500/);
  assert.match(source, /"assets": \[\]/);
  assert.match(source, /"failures": \[\]/);
  assert.match(source, /"exportedAssetCount"/);
  assert.match(source, /"failureCount"/);
  assert.match(source, /"fileSizeBytes"/);
});

test('Blender game exporter writes FBX and manifest atomically and restores selection', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /temporary_path = os\.path\.join/);
  assert.match(source, /os\.replace\(temporary_path, filepath\)/);
  assert.match(source, /temporary_manifest = manifest_path \+ "\.tmp"/);
  assert.match(source, /os\.replace\(temporary_manifest, manifest_path\)/);
  assert.match(source, /original_selection = list\(bpy\.context\.selected_objects\)/);
  assert.match(source, /view_layer\.objects\.active = original_active/);
  assert.match(source, /finally:/);
});

test('Blender game exporter isolates an individual failed object and continues the batch', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /for obj in objects:/);
  assert.match(source, /except Exception as exc:/);
  assert.match(source, /manifest\["failures"\]\.append\(failure\)/);
  assert.match(source, /manifest\["assets"\]\.append/);
  assert.match(source, /object_types=\{"MESH"\}/);
  assert.match(source, /"kind": "static-mesh"/);
});


test('Blender manifest avoids exporting the full local project path', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /"sourceBlendName": os\.path\.basename\(bpy\.data\.filepath\)/);
  assert.doesNotMatch(source, /"sourceBlend":\s*bpy\.data\.filepath/);
});

test('Blender game exporter records evaluated export topology and dimensions', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /evaluated_get\(bpy\.context\.evaluated_depsgraph_get\(\)\)/);
  assert.match(source, /calc_loop_triangles\(\)/);
  assert.match(source, /"triangleCount": len\(evaluated_mesh\.loop_triangles\)/);
  assert.match(source, /"dimensions": \[round\(float\(value\), 6\) for value in evaluated\.dimensions\]/);
  assert.match(source, /evaluated\.to_mesh_clear\(\)/);
});


test('Blender game exporter records enabled modifier provenance for evaluated FBX meshes', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /"modifiers": \[/);
  assert.match(source, /modifier\.show_viewport/);
  assert.match(source, /"name": modifier\.name\[:128\]/);
  assert.match(source, /"type": modifier\.type/);
  assert.match(source, /\]\[:64\]/);
});


test('Blender game exporter supports opt-in Unreal collision generation', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /--generate-collision/);
  assert.match(source, /--triangle-budget/);
  assert.match(source, /"triangleBudgetExceeded": bool\(args\.triangle_budget > 0 and len\(evaluated_mesh\.loop_triangles\) > args\.triangle_budget\)/);
  assert.match(source, /manifest\["triangleBudgetExceededCount"\] = sum\(1 for asset in manifest\["assets"\] if asset\.get\("kind"\) != "skeletal-mesh" and asset\.get\("triangleBudgetExceeded"\)\)/);
  assert.match(source, /"generateCollision": bool\(args\.generate_collision\)/);
});


test('Blender exporter provides a separate bounded skeletal character and all-action FBX path', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /--skeletal/);
  assert.match(source, /exactly one selected armature/);
  assert.match(source, /modifier\.type == "ARMATURE"/);
  assert.match(source, /object_types=\{"ARMATURE", "MESH"\}/);
  assert.match(source, /bake_anim=bool\(armature\.animation_data and bpy\.data\.actions\)/);
  assert.match(source, /bake_anim_use_all_actions=True/);
  assert.match(source, /\"animationExportMode\": \"all-armature-actions\" if actions else \"none\"/);
  assert.match(source, /"kind": "skeletal-mesh"/);
  assert.match(source, /"boneCount": len\(armature\.data\.bones\)/);
  assert.match(source, /"boneHierarchy": \[\{"name": bone\.name\[:128\]/);
  assert.match(source, /list\(armature\.data\.bones\)\[:512\]/);
  assert.match(source, /def collect_skeletal_mesh_metadata\(meshes, triangle_budget=0\):/);
  assert.match(source, /"meshGeometry": mesh_geometry/);
  assert.match(source, /evaluated_mesh\.calc_loop_triangles\(\)/);
  assert.match(source, /evaluated\.to_mesh_clear\(\)/);
  assert.match(source, /len\(meshes\) > 100/);
  assert.match(source, /original_selection = list\(bpy\.context\.selected_objects\)/);
});


test('Blender exporter declares one non-negative triangle budget option and counts skeletal warnings once', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.equal((source.match(/add_argument\("--triangle-budget"/g) || []).length, 1);
  assert.match(source, /if args\.triangle_budget < 0:/);
  assert.match(source, /asset\.get\("kind"\) != "skeletal-mesh" and asset\.get\("triangleBudgetExceeded"\)/);
  assert.match(source, /"triangleBudgetExceededCount": sum\(1 for mesh in mesh_geometry if mesh\.get\("triangleBudgetExceeded"\)\)/);
});


test('Blender exporter records UV and material-assignment quality warnings for static and skeletal meshes', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /def collect_mesh_quality_metadata\(mesh, obj\):/);
  assert.match(source, /"uvLayerCount": uv_layer_count/);
  assert.match(source, /"missingUvMap": uv_layer_count == 0/);
  assert.match(source, /"materialSlotCount": len\(material_slots\)/);
  assert.match(source, /"unassignedMaterialPolygonCount": unassigned_material_polygons/);
  assert.match(source, /"missingMaterialAssignments": unassigned_material_polygons > 0/);
  assert.equal((source.match(/collect_mesh_quality_metadata\(evaluated_mesh, obj\)/g) || []).length, 2);
  assert.match(source, /"qualityWarningCount": sum\(/);
});


test('Blender exporter reports zero-area polygons as non-blocking geometry warnings', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /zero_area_polygons = sum\(1 for polygon in mesh\.polygons if polygon\.area <= 1e-12\)/);
  assert.match(source, /"zeroAreaPolygonCount": zero_area_polygons/);
  assert.match(source, /"hasDegeneratePolygons": zero_area_polygons > 0/);
  assert.match(source, /mesh\.get\("hasDegeneratePolygons"\)/);
  assert.match(source, /asset\.get\("hasDegeneratePolygons"\)/);
  assert.match(source, /for mesh in asset\.get\("meshGeometry", \[\]\) for flag in \(mesh\.get\("missingUvMap"\), mesh\.get\("missingMaterialAssignments"\), mesh\.get\("hasDegeneratePolygons"\)\)/);
});


test('Blender game exporter records smooth and flat shading coverage for static and skeletal meshes', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /smooth_shaded_polygons = sum\(1 for polygon in mesh\.polygons if polygon\.use_smooth\)/);
  assert.match(source, /"smoothShadedPolygonCount": smooth_shaded_polygons/);
  assert.match(source, /"flatShadedPolygonCount": polygon_count - smooth_shaded_polygons/);
  assert.match(source, /"smoothShadingCoverage": round\(smooth_shaded_polygons \/ polygon_count, 4\)/);
  assert.equal((source.match(/collect_mesh_quality_metadata\(evaluated_mesh, obj\)/g) || []).length, 2);
});


test('Blender exporter records source transform diagnostics for static and skeletal mesh exports', async () => {
  const source = await fs.readFile(exporterPath, 'utf8');
  assert.match(source, /def collect_object_transform_metadata\(obj\):/);
  assert.match(source, /\"sourceScale\": scale/);
  assert.match(source, /\"sourceRotationEulerDegrees\": rotation/);
  assert.match(source, /\"hasNegativeScale\": any\(value < 0 for value in scale\)/);
  assert.match(source, /\"hasNonUniformScale\": max\(absolute_scale\) - min\(absolute_scale\) > 1e-5/);
  assert.match(source, /\*\*collect_object_transform_metadata\(obj\)/);
});
