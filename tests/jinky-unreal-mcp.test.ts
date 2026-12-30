import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_UNREAL_DIR,
  DEFAULT_UNREAL_MCP_ENDPOINT,
  buildCouchToCartelUprojectJson,
  buildUnrealMcpStarterPrompts,
  UNREAL_BLENDER_IMPORT_SCRIPT,
  probeUnrealMcpEndpoint,
  resolveUnrealEditorExeFromDir,
  scaffoldCouchToCartelUnrealProject,
  validateUnrealInstallDir,
  validateUnrealProjectPath,
} from '../server/services/jinky-unreal-mcp.ts';
import {
  isExternalToolId,
  matchExternalToolCommand,
  processNameMatchesTool,
} from '../server/services/jinky-external-tools.ts';

test('Unreal Engine 5.9 external tool aliases and process matching work', () => {
  assert.equal(isExternalToolId('unreal'), true);
  assert.equal(processNameMatchesTool('unreal', 'UnrealEditor.exe'), true);
  assert.equal(processNameMatchesTool('unreal', 'UnrealEditor-Win64-Debug.exe'), true);
  assert.equal(processNameMatchesTool('unreal', 'notepad.exe'), false);
  assert.deepEqual(matchExternalToolCommand('open unreal'), { action: 'open', toolId: 'unreal' });
  assert.deepEqual(matchExternalToolCommand('Jinky, launch UE 5.9!'), { action: 'open', toolId: 'unreal' });
  assert.deepEqual(matchExternalToolCommand('switch to Unreal Engine 5.9'), { action: 'switch', toolId: 'unreal' });
  assert.deepEqual(matchExternalToolCommand('close ue5'), { action: 'close', toolId: 'unreal', force: false });
  assert.deepEqual(matchExternalToolCommand('/tool open unreal'), { action: 'open', toolId: 'unreal' });
  assert.equal(matchExternalToolCommand('write a Blueprint for Unreal Engine 5.9 inventory'), null);
});

test('UE 5.9 install folder, exe resolution, and .uproject validation enforce safe paths', () => {
  assert.equal(DEFAULT_UNREAL_DIR, 'D:\\Epic Games\\UE_5.9');
  assert.equal(DEFAULT_UNREAL_MCP_ENDPOINT, 'http://127.0.0.1:8000/mcp');
  assert.equal(
    resolveUnrealEditorExeFromDir('D:\\Epic Games\\UE_5.9'),
    'D:\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor.exe',
  );
  assert.equal(
    resolveUnrealEditorExeFromDir('D:\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor.exe'),
    'D:\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor.exe',
  );
  assert.equal(validateUnrealInstallDir('relative/path'), null);
  assert.equal(validateUnrealInstallDir('-flagInjection'), null);
  assert.equal(validateUnrealProjectPath(''), '');
  assert.equal(validateUnrealProjectPath('D:\\Projects\\C2C\\CouchToCartel.uproject'), 'D:\\Projects\\C2C\\CouchToCartel.uproject');
  assert.equal(validateUnrealProjectPath('D:\\Projects\\C2C\\not_a_project.exe'), null);
  assert.equal(validateUnrealProjectPath('-exec=evil.uproject'), null);
});

test('UE Blender import script is bounded and imports only local FBX assets', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('SUPPORTED_EXTENSIONS = (\".fbx\",)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('MAX_FILES = 500'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('import_materials = True'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('def safe_asset_folder(relative_path):'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('os.path.commonpath'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('followlinks=False'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('jinky_unreal_import_report.json'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('sourceObject'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('task.destination_name = destination_name'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('hashlib.sha256(relative_source.encode("utf-8"))'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"sourceRelativePath": relative_source'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('os.replace(temporary_report, report_path)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('FBX file is empty.'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('os.path.basename(filename) != filename'));
  assert.ok(!UNREAL_BLENDER_IMPORT_SCRIPT.includes('subprocess'));
});

test('UE 5.9 MCP probe rejects non-loopback endpoints', async () => {
  const res = await probeUnrealMcpEndpoint('http://example.com:8000/mcp');
  assert.equal(res.reachable, false);
  assert.equal(res.health, 'error');
});

test('scaffoldCouchToCartelUnrealProject writes valid .uproject with ModelContextProtocol enabled and shared world_seed.json', async () => {
  const tempBase = await fs.mkdtemp(path.join(os.tmpdir(), 'panelforge-ue59-test-'));
  try {
    const out = await scaffoldCouchToCartelUnrealProject(tempBase, 'couch-to-cartel-ue59');
    assert.ok(out.uprojectPath.startsWith(tempBase + path.sep));
    const uproject = JSON.parse(await fs.readFile(out.uprojectPath, 'utf8')) as {
      EngineAssociation: string;
      Plugins: Array<{ Name: string; Enabled: boolean }>;
    };
    assert.equal(uproject.EngineAssociation, '5.9');
    assert.ok(uproject.Plugins.some((p) => p.Name === 'ModelContextProtocol' && p.Enabled === true));

    const worldSeed = JSON.parse(
      await fs.readFile(path.join(out.projectDir, 'Content', 'Data', 'world_seed.json'), 'utf8'),
    ) as { properties: unknown[]; countries: unknown[]; rivals: unknown[] };
    assert.equal(worldSeed.properties.length, 5);
    assert.equal(worldSeed.countries.length, 3);
    assert.equal(worldSeed.rivals.length, 4);

    assert.ok(buildCouchToCartelUprojectJson().includes('ModelContextProtocol'));
    assert.ok(buildUnrealMcpStarterPrompts().length >= 5);
    const stage1Script = await fs.readFile(path.join(out.projectDir, 'Scripts', 'build_c2c_stage1.py'), 'utf8');
    assert.ok(stage1Script.includes('/Game/Maps/L_Stage1_Couch'));
    assert.ok(stage1Script.includes('slot_cash_pallet'));
    const importer = await fs.readFile(path.join(out.projectDir, 'Scripts', 'import_blender_game_assets.py'), 'utf8');
    assert.ok(importer.includes('AssetImportTask'));
    assert.ok(importer.includes('/Game/GameAssets'));
    assert.ok(importer.includes('MAX_FILES = 500'));
    assert.ok(out.createdFiles.includes('Content/Incoming/Blender/'));
  } finally {
    await fs.rm(tempBase, { recursive: true, force: true });
  }
});

test('probeUnrealMcpEndpoint handles strict Streamable HTTP (Mcp-Session-Id + SSE) and surfaces HTTP 400 body', async () => {
  const SESSION = 'ue59-test-session';
  const server = http.createServer(async (req, res) => {
    const accept = String(req.headers.accept ?? '');
    if (!accept.includes('application/json') || !accept.includes('text/event-stream')) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Accept header must include application/json and text/event-stream');
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { method?: string; id?: number };

    if (body.method === 'initialize') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Mcp-Session-Id': SESSION,
      });
      res.end(
        `event: message\ndata: ${JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: { protocolVersion: '2025-03-26', capabilities: { tools: {} } },
        })}\n\n`,
      );
      return;
    }
    if (req.headers['mcp-session-id'] !== SESSION) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Invalid session id');
      return;
    }
    if (body.method === 'notifications/initialized') {
      res.writeHead(202);
      res.end();
      return;
    }
    if (body.method === 'tools/list') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Mcp-Session-Id': SESSION,
      });
      res.end(
        `event: message\ndata: ${JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: { tools: [{ name: 'FabToolset.search' }, { name: 'Editor.spawn_actor' }] },
        })}\n\n`,
      );
      return;
    }
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Unsupported method');
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    const ok = await probeUnrealMcpEndpoint(`http://127.0.0.1:${port}/mcp`);
    assert.equal(ok.reachable, true);
    assert.equal(ok.health, 'online');
    assert.equal(ok.toolCount, 2);
    assert.deepEqual(ok.tools, ['FabToolset.search', 'Editor.spawn_actor']);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});


test('UE importer hashes original source-path case to distinguish case-only filenames', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('hashlib.sha256(relative_source.encode("utf-8"))'));
  assert.ok(!UNREAL_BLENDER_IMPORT_SCRIPT.includes('relative_source.lower().encode("utf-8")'));
});

test('UE Blender import report carries validated triangle and dimension metadata', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"triangleCount": item.get("triangleCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"dimensions": [round(float(value), 6)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"triangleCount": metadata.get("triangleCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"dimensions": metadata.get("dimensions")'));
});

test('UE import metadata rejects boolean triangle counts and non-finite dimensions', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('type(item.get("triangleCount")) is int'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('type(value) in (int, float) and math.isfinite(value)'));
});


test('UE 5.9 import report preserves bounded Blender modifier provenance', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('modifiers = item.get("modifiers", [])'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('safe_modifiers = ['));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"modifiers": safe_modifiers'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"modifiers": metadata.get("modifiers", [])'));
});


test('UE importer only generates simple collision when explicitly requested by manifest', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('item.get("generateCollision") is True'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('def import_fbx(source_path, destination_path, destination_name, generate_collision=False, asset_kind="static-mesh"):'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('auto_generate_collision = bool(generate_collision)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"collisionGenerationRequested": metadata.get("generateCollision", False)'));
});


test('UE 5.9 importer routes skeletal FBX manifests through skeletal mesh and animation import', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('item.get("kind") if item.get("kind") == "skeletal-mesh" else "static-mesh"'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('FBXIT_SKELETAL_MESH if skeletal else unreal.FBXImportType.FBXIT_STATIC_MESH'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('options.import_as_skeletal = skeletal'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('options.import_animations = skeletal'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('metadata.get("kind", "static-mesh")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"boneCount": metadata.get("boneCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"boneHierarchy": metadata.get("boneHierarchy", [])'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"meshGeometry": metadata.get("meshGeometry", [])'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"triangleBudgetExceeded": metadata.get("triangleBudgetExceeded", False)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"triangleBudgetExceeded": mesh.get("triangleBudgetExceeded") is True'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('mesh.get("triangleCount") > mesh.get("triangleBudget")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('item.get("triangleCount") > item.get("triangleBudget")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"triangleBudget": mesh.get("triangleBudget")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('raw_mesh_geometry[:100]'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('math.isfinite(value)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('item.get("boneHierarchy", [])[:512]'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"animationActions": metadata.get("animationActions", [])'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"animationExportMode": metadata.get("animationExportMode", "unknown")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"animationActionDatablockCount": metadata.get("animationActionDatablockCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('item.get("generateCollision") is True and item.get("kind") != "skeletal-mesh"'));
});


test('UE 5.9 import report carries bounded per-character triangle budget warning totals', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('triangle_budget_exceeded_count = sum(1 for mesh in mesh_geometry if mesh.get("triangleBudgetExceeded"))'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"triangleBudgetExceededCount": metadata.get("triangleBudgetExceededCount", 0)'));
});


test('UE 5.9 import report validates and exposes mesh UV and material quality warnings', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"uvLayerCount": mesh.get("uvLayerCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"missingUvMap": mesh.get("missingUvMap") is True and type(mesh.get("uvLayerCount")) is int and mesh.get("uvLayerCount") == 0'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"unassignedMaterialPolygonCount": mesh.get("unassignedMaterialPolygonCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"missingMaterialAssignments": mesh.get("missingMaterialAssignments") is True'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"qualityWarningCount": quality_warning_count'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('report["qualityWarningCount"] = sum('));
});


test('UE 5.9 importer validates and reports degenerate polygon diagnostics', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"zeroAreaPolygonCount": mesh.get("zeroAreaPolygonCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"hasDegeneratePolygons": mesh.get("hasDegeneratePolygons") is True'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"zeroAreaPolygonCount": item.get("zeroAreaPolygonCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"hasDegeneratePolygons": metadata.get("hasDegeneratePolygons", False)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('mesh.get("hasDegeneratePolygons")'));
});


test('UE 5.9 import report carries bounded smooth and flat shading metadata', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"smoothShadedPolygonCount": mesh.get("smoothShadedPolygonCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"flatShadedPolygonCount": mesh.get("flatShadedPolygonCount")'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"smoothShadingCoverage": round(float(mesh.get("smoothShadingCoverage")), 4)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('"smoothShadingCoverage": metadata.get("smoothShadingCoverage")'));
});


test('UE 5.9 importer validates and reports source transform diagnostics', () => {
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('\"sourceScale\": [round(float(value), 6)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('\"sourceRotationEulerDegrees\": [round(float(value), 4)'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('\"hasNegativeScale\": item.get(\"hasNegativeScale\") is True'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('\"hasNonUniformScale\": item.get(\"hasNonUniformScale\") is True'));
  assert.ok(UNREAL_BLENDER_IMPORT_SCRIPT.includes('\"hasZeroScaleAxis\": item.get(\"hasZeroScaleAxis\") is True'));
});
