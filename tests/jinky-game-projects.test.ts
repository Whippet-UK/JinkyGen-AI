import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  buildCartelLifePbrMap,
  buildPackageExeArgs,
  buildRunUatSpawnSpec,
  CARTEL_EXPECTED_PLOT_GLBS,
  createGameProject,
  deleteGameProject,
  diagnoseMapBuildFailure,
  diagnosePackageFailure,
  exportCartelLifePlotModels,
  extractPackageWarnings,
  getLiveGameBuilderStatus,
  installC2cCppModule,
  installCartelLifeModule,
  launchPackagedExe,
  listGameProjects,
  packageProjectToExe,
  resolveRunUatPath,
  resolveUnrealBuildScriptPath,
  resolveUnrealPythonCandidates,
  sanitizeGameProjectSlug,
} from '../server/services/jinky-game-projects.ts';

test('sanitizeGameProjectSlug blocks reserved/traversal names and normalizes safely', () => {
  assert.equal(sanitizeGameProjectSlug('Harbor Heist!'), 'harbor-heist');
  assert.equal(sanitizeGameProjectSlug('CON'), null);
  assert.equal(sanitizeGameProjectSlug('..'), null);
  assert.equal(sanitizeGameProjectSlug(''), null);
});

test('resolveRunUatPath derives Windows RunUAT.bat from install dir or UnrealEditor.exe', () => {
  assert.equal(
    resolveRunUatPath('D:\\Epic Games\\UE_5.9'),
    'D:\\Epic Games\\UE_5.9\\Engine\\Build\\BatchFiles\\RunUAT.bat',
  );
  assert.equal(
    resolveRunUatPath('D:\\Epic Games\\UE_5.9\\Engine\\Binaries\\Win64\\UnrealEditor.exe'),
    'D:\\Epic Games\\UE_5.9\\Engine\\Build\\BatchFiles\\RunUAT.bat',
  );
});

test('buildPackageExeArgs skips -build for Blueprint-only projects and adds -build for C++ projects', () => {
  const bpArgs = buildPackageExeArgs({
    uprojectPath: 'C:\\JinkyGen AI\\storage\\jinky-projects\\Demo\\Demo.uproject',
    archiveDir: 'C:\\JinkyGen AI\\storage\\jinky-projects\\Demo\\Build\\Win64',
    hasSource: false,
    clientConfig: 'Development',
  });
  assert.ok(bpArgs.includes('-skipbuildeditor'));
  assert.ok(bpArgs.includes('-nocompileeditor'));
  assert.ok(!bpArgs.includes('-build'));

  const cppArgs = buildPackageExeArgs({
    uprojectPath: 'C:\\JinkyGen AI\\storage\\jinky-projects\\Demo\\Demo.uproject',
    archiveDir: 'C:\\JinkyGen AI\\storage\\jinky-projects\\Demo\\Build\\Win64',
    hasSource: true,
    clientConfig: 'Shipping',
  });
  assert.ok(cppArgs.includes('-build'));
  assert.ok(cppArgs.includes('-clientconfig=Shipping'));
});

test('buildRunUatSpawnSpec wraps Windows .bat via cmd.exe /d /s /c and rejects unsafe chars', () => {
  const winBat = 'D:\\Epic Games\\UE_5.9\\Engine\\Build\\BatchFiles\\RunUAT.bat';
  const args = [
    'BuildCookRun',
    '-project=C:\\JinkyGen AI\\storage\\jinky-projects\\CouchToCartel59\\CouchToCartel59.uproject',
    '-platform=Win64',
    '-noP4',
  ];
  const winSpec = buildRunUatSpawnSpec(winBat, args, 'win32', 'C:\\Windows\\System32\\cmd.exe');
  assert.equal(winSpec.command, 'C:\\Windows\\System32\\cmd.exe');
  assert.equal(winSpec.windowsVerbatimArguments, true);
  assert.deepEqual(winSpec.args.slice(0, 3), ['/d', '/s', '/c']);
  assert.ok(winSpec.args[3].startsWith('""D:\\Epic Games\\UE_5.9\\Engine\\Build\\BatchFiles\\RunUAT.bat" BuildCookRun'));
  assert.ok(winSpec.args[3].includes('"-project=C:\\JinkyGen AI\\storage\\jinky-projects\\CouchToCartel59\\CouchToCartel59.uproject"'));
  assert.ok(winSpec.args[3].includes('-noP4'));
  assert.ok(winSpec.args[3].endsWith('"'));

  // Rejects command-injection metacharacters on Windows batch invocation
  assert.throws(() => buildRunUatSpawnSpec(winBat, ['BuildCookRun', '-project=C:\\bad&calc.exe'], 'win32'), /Unsafe character/i);
  assert.throws(() => buildRunUatSpawnSpec(winBat, ['BuildCookRun', '-project=C:\\bad%PATH%'], 'win32'), /Unsafe character/i);
  assert.throws(() => buildRunUatSpawnSpec(winBat, ['BuildCookRun', '-project=C:\\bad"quote'], 'win32'), /Unsafe character/i);

  // Non-Windows .sh spawns directly
  const linuxSh = '/opt/UE_5.9/Engine/Build/BatchFiles/RunUAT.sh';
  const linuxSpec = buildRunUatSpawnSpec(linuxSh, args, 'linux');
  assert.equal(linuxSpec.command, linuxSh);
  assert.equal(linuxSpec.windowsVerbatimArguments, false);
  assert.deepEqual(linuxSpec.args, args);
});

test('diagnosePackageFailure explains NetFxSDK, locked files, and first compiler error', () => {
  const netFx = diagnosePackageFailure(
    8,
    "Unable to instantiate module 'SwarmInterface': Could not find NetFxSDK install dir",
  );
  assert.ok(netFx.includes('.NET Framework 4.8 SDK'));
  assert.ok(netFx.includes('Visual Studio Installer'));

  const locked = diagnosePackageFailure(6, 'LINK : fatal error LNK1104: cannot open file Foo.exe');
  assert.ok(locked.includes('Close Unreal Editor'));

  const compile = diagnosePackageFailure(6, 'foo.cpp(12): error C2065: undeclared identifier');
  assert.ok(compile.includes('error C2065'));

  const unknown = diagnosePackageFailure(2, 'Something unexpected happened');
  assert.equal(unknown, 'RunUAT exited with code 2. See details below.');
});

test('extractPackageWarnings captures cache notices, compiler warnings, and deduplicates lines', () => {
  const sample = [
    'LogDerivedDataCache: Warning: Failed to load cache entry Foo',
    'LogDerivedDataCache: Warning: Failed to load cache entry Foo',
    'Visual Studio compiler version 14.52.37032 is newer than latest preferred version 14.50.35717',
    'UbaServer - bind 0.0.0.0:1345 failed',
    'Normal info line',
  ].join('\n');
  const warnings = extractPackageWarnings(sample);
  assert.equal(warnings.length, 3);
  assert.ok(warnings[0]?.includes('LogDerivedDataCache'));
  assert.ok(warnings[1]?.includes('newer than latest preferred'));
  assert.ok(warnings[2]?.includes('UbaServer'));
});

test('create, list, package, launch, and safely delete UE 5.9 projects', async () => {
  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-game-projects-'));
  try {
    const created = await createGameProject(baseDir, {
      name: 'Harbor Heist',
      recipeId: 'blank_ue59_game',
    });
    assert.equal(created.slug, 'harbor-heist');
    assert.ok(created.uprojectPath.endsWith('HarborHeist.uproject'));

    // Duplicate creation must fail safely
    await assert.rejects(
      () => createGameProject(baseDir, { name: 'Harbor Heist', recipeId: 'blank_ue59_game' }),
      /already exists/i,
    );

    // Check DefaultInput.ini disables touch sticks & metadata lives in Config/PanelForge/ (not Content/Data/)
    const inputIni = await fs.readFile(path.join(created.projectDir, 'Config', 'DefaultInput.ini'), 'utf8');
    assert.ok(inputIni.includes('DefaultTouchInterface=None'));
    const metaRaw = await fs.readFile(path.join(created.projectDir, 'Config', 'PanelForge', 'project_meta.json'), 'utf8');
    assert.equal(JSON.parse(metaRaw).recipeId, 'blank_ue59_game');

    // Package mock producing HarborHeist.exe + ignoring CrashReportClient.exe
    let seenArgs: string[] = [];
    const pkg = await packageProjectToExe({
      uprojectPath: created.uprojectPath,
      unrealDir: 'D:\\Epic Games\\UE_5.9',
      clientConfig: 'Development',
      runUat: async (_exe, args) => {
        seenArgs = args;
        const winDir = path.join(created.projectDir, 'Build', 'Win64', 'Windows');
        await fs.mkdir(winDir, { recursive: true });
        await fs.writeFile(path.join(winDir, 'CrashReportClient.exe'), 'ignore', 'utf8');
        await fs.writeFile(path.join(winDir, 'HarborHeist.exe'), 'binary-placeholder', 'utf8');
        return { exitCode: 0, output: 'BUILD SUCCESSFUL' };
      },
    });
    assert.equal(pkg.ok, true);
    assert.ok(seenArgs.includes('BuildCookRun'));
    assert.ok(pkg.exePath?.endsWith('HarborHeist.exe'));

    const listed = await listGameProjects(baseDir);
    assert.equal(listed.length, 1);
    assert.equal(listed[0]?.name, 'Harbor Heist');
    assert.ok(listed[0]?.packagedExePath?.endsWith('HarborHeist.exe'));

    // Launch mock
    let launchedPath = '';
    const launch = await launchPackagedExe(created.uprojectPath, baseDir, async (exe) => {
      launchedPath = exe;
    });
    assert.equal(launch.launched, true);
    assert.ok(launchedPath.endsWith('HarborHeist.exe'));

    // Unconfirmed delete blocked
    await assert.rejects(() => deleteGameProject(baseDir, 'harbor-heist', false), /confirmation/i);

    // Traversal delete blocked
    await assert.rejects(() => deleteGameProject(baseDir, '..', true), /Invalid project folder/i);

    // Confirmed delete succeeds
    const deleted = await deleteGameProject(baseDir, 'harbor-heist', true);
    assert.equal(deleted.deletedSlug, 'harbor-heist');
    assert.equal((await listGameProjects(baseDir)).length, 0);
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('installC2cCppModule installs standalone C++ module, handles UTF-8 BOM .uproject, returns step timings, and clears live status', async () => {
  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-c2c-cpp-'));
  try {
    const idleBefore = getLiveGameBuilderStatus();
    assert.equal(idleBefore.active, false);
    assert.equal(idleBefore.kind, null);
    assert.ok(Array.isArray(idleBefore.recentLines));

    const created = await createGameProject(baseDir, {
      name: 'Couch To Cartel 59',
      slug: 'couch-to-cartel-59',
      recipeId: 'couch_to_cartel_ue59',
    });

    // Prefix .uproject with UTF-8 BOM to simulate Windows editors/PowerShell writers
    const rawUproj = await fs.readFile(created.uprojectPath, 'utf8');
    await fs.writeFile(created.uprojectPath, `\uFEFF${rawUproj}`, 'utf8');

    const res = await installC2cCppModule(created.uprojectPath, process.cwd());
    assert.equal(res.ok, true);
    assert.equal(res.moduleName, 'CouchToCartel59');
    assert.equal(res.gamemodeRef, '/Script/CouchToCartel59.C2CGameMode');
    assert.equal(res.filesWritten.length, 12);
    assert.equal(res.uprojectUpdated, true);
    assert.ok(res.templateDir.includes('c2c_ue59_cpp'));
    assert.equal(typeof res.durationMs, 'number');
    assert.ok(res.durationMs >= 0);
    assert.ok(res.steps.length >= 6);
    for (const step of res.steps) {
      assert.equal(typeof step.step, 'string');
      assert.equal(typeof step.durationMs, 'number');
      assert.ok(step.durationMs >= 0);
      assert.equal(step.ok, true);
      assert.equal(typeof step.detail, 'string');
    }

    // Live job tracker must reset cleanly back to idle after completion
    const idleAfter = getLiveGameBuilderStatus();
    assert.equal(idleAfter.active, false);
    assert.equal(idleAfter.kind, null);

    // Every installed file must have zero leftover template placeholders
    for (const rel of res.filesWritten) {
      const content = await fs.readFile(path.join(created.projectDir, ...rel.split('/')), 'utf8');
      assert.ok(!content.includes('__C2C_MODULE__'), `Leftover __C2C_MODULE__ in ${rel}`);
      assert.ok(!content.includes('__C2C_API__'), `Leftover __C2C_API__ in ${rel}`);
    }

    const uproj = JSON.parse(await fs.readFile(created.uprojectPath, 'utf8')) as { Modules?: Array<{ Name: string }> };
    assert.ok(uproj.Modules?.some((m) => m.Name === 'CouchToCartel59'));

    const engineIni = await fs.readFile(path.join(created.projectDir, 'Config', 'DefaultEngine.ini'), 'utf8');
    assert.ok(engineIni.includes('GlobalDefaultGameMode=/Script/CouchToCartel59.C2CGameMode'));

    const listed = await listGameProjects(baseDir);
    assert.equal(listed[0]?.hasSource, true);
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('installCartelLifeModule installs 16 files, replaces placeholders, merges BOM .uproject, and binds WASD/mouse axes idempotently', async () => {
  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-cartel-life-'));
  try {
    const created = await createGameProject(baseDir, {
      name: 'Cartel Life 3D',
      slug: 'cartel-life-3d',
      recipeId: 'cartel_life_3d',
    });
    assert.equal(created.recipeId, 'cartel_life_3d');
    assert.ok(created.uprojectPath.endsWith('CartelLife3d.uproject') || created.uprojectPath.endsWith('CartelLife3D.uproject'));

    const rawUproj = await fs.readFile(created.uprojectPath, 'utf8');
    await fs.writeFile(created.uprojectPath, `\uFEFF${rawUproj}`, 'utf8');

    const res = await installCartelLifeModule(created.uprojectPath, process.cwd(), { skipPbrDownload: true });
    assert.equal(res.ok, true);
    assert.equal(res.filesWritten.length, 16);
    assert.ok(res.gamemodeRef.endsWith('.CartelGameMode'));
    assert.equal(res.uprojectUpdated, true);
    assert.equal(getLiveGameBuilderStatus().active, false);

    for (const rel of res.filesWritten) {
      const content = await fs.readFile(path.join(created.projectDir, ...rel.split('/')), 'utf8');
      assert.ok(!content.includes('__CL_MODULE__'), `Leftover __CL_MODULE__ in ${rel}`);
      assert.ok(!content.includes('__CL_API__'), `Leftover __CL_API__ in ${rel}`);
    }

    const inputIni = await fs.readFile(path.join(created.projectDir, 'Config', 'DefaultInput.ini'), 'utf8');
    assert.ok(inputIni.includes('AxisName="MoveForward"'));
    assert.ok(inputIni.includes('AxisName="MoveRight"'));
    assert.ok(inputIni.includes('AxisName="Turn"'));
    assert.ok(inputIni.includes('AxisName="LookUp"'));

    // Re-running must be idempotent (no duplicate axis lines, uprojectUpdated = false)
    const res2 = await installCartelLifeModule(created.uprojectPath, process.cwd(), { skipPbrDownload: true });
    assert.equal(res2.uprojectUpdated, false);
    const inputIni2 = await fs.readFile(path.join(created.projectDir, 'Config', 'DefaultInput.ini'), 'utf8');
    assert.equal(inputIni2.match(/Key=W\)/g)?.length, 1);

    const engineIni = await fs.readFile(path.join(created.projectDir, 'Config', 'DefaultEngine.ini'), 'utf8');
    assert.ok(engineIni.includes(`GlobalDefaultGameMode=${res.gamemodeRef}`));
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('resolveUnrealPythonCandidates prefers UE 5.9 bundled Python and buildCartelLifePbrMap updates DefaultEngine.ini', async () => {
  const winCandidates = resolveUnrealPythonCandidates('D:\\Epic Games\\UE_5.9');
  assert.equal(winCandidates[0], 'D:\\Epic Games\\UE_5.9\\Engine\\Binaries\\ThirdParty\\Python3\\Win64\\python.exe');
  assert.equal(
    resolveUnrealBuildScriptPath('D:\\Epic Games\\UE_5.9'),
    'D:\\Epic Games\\UE_5.9\\Engine\\Build\\BatchFiles\\Build.bat',
  );

  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-cl-pbr-'));
  try {
    const created = await createGameProject(baseDir, {
      name: 'Cartel Life 3D',
      slug: 'cartellife3d',
      recipeId: 'cartel_life_3d',
    });

    await installCartelLifeModule(created.uprojectPath, process.cwd(), { skipPbrDownload: true });
    let buildBatArgs: string[] = [];
    let editorCmdArgs: string[] = [];

    const built = await buildCartelLifePbrMap({
      uprojectPath: created.uprojectPath,
      repoRoot: process.cwd(),
      unrealDir: 'D:\\Epic Games\\UE_5.9',
      runPython: async () => {
        const texDir = path.join(created.projectDir, 'Content', 'CartelLife', 'Textures');
        await fs.mkdir(texDir, { recursive: true });
        await fs.writeFile(path.join(texDir, 'manifest.json'), JSON.stringify({ okCount: 6, fallbackCount: 0 }), 'utf8');
        return { exitCode: 0, output: '[DONE] 6 ready' };
      },
      runBuildBat: async (_exe, args) => {
        buildBatArgs = args;
        return { exitCode: 0, output: 'Total execution time: 12s' };
      },
      runEditorCmd: async (_exe, args) => {
        editorCmdArgs = args;
        const mapsDir = path.join(created.projectDir, 'Content', 'Maps');
        await fs.mkdir(mapsDir, { recursive: true });
        await fs.writeFile(path.join(mapsDir, 'L_CartelBlock_Main.umap'), 'map-placeholder', 'utf8');
        return { exitCode: 0, output: 'Saved realistic zero-bake map' };
      },
    });
    assert.equal(built.ok, true);
    assert.equal(built.editorBuilt, true);
    assert.equal(buildBatArgs[0], 'Cartellife3dEditor');
    assert.ok(editorCmdArgs.some((a) => a.startsWith('-ExecutePythonScript=')));
    assert.ok(!editorCmdArgs.includes('-run=pythonscript'));
    assert.ok(editorCmdArgs.includes('-FullStdOutLogOutput'));
    assert.ok(editorCmdArgs.some((a) => a.startsWith('-abslog=')));
    assert.equal(built.pbr.okCount, 6);
    assert.equal(built.mapExists, true);

    const engineIni = await fs.readFile(path.join(created.projectDir, 'Config', 'DefaultEngine.ini'), 'utf8');
    assert.ok(engineIni.includes('GameDefaultMap=/Game/Maps/L_CartelBlock_Main.L_CartelBlock_Main'));
    assert.ok(engineIni.includes('EditorStartupMap=/Game/Maps/L_CartelBlock_Main.L_CartelBlock_Main'));

    const listed = await listGameProjects(baseDir);
    assert.equal(listed[0]?.hasPbrTextures, true);
    assert.equal(listed[0]?.hasCartelMap, true);
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('diagnoseMapBuildFailure explains missing editor DLL, Python errors, and surfaces Saved/Logs errors', async () => {
  const missingDll = diagnoseMapBuildFailure(
    1,
    'The following modules are missing or built with a different engine version: Cartellife3d',
    false,
    'Cartellife3d',
  );
  assert.ok(missingDll.includes('Cartellife3dEditor'));

  const pyErr = diagnoseMapBuildFailure(
    1,
    'LogPython: Error: AttributeError: module unreal has no attribute Foo',
    false,
    'Cartellife3d',
  );
  assert.ok(pyErr.includes('AttributeError'));

  const locked = diagnoseMapBuildFailure(1, 'cannot open output file: being used by another process', false, 'Cartellife3d');
  assert.ok(locked.includes('locked'));

  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-cl-log-'));
  try {
    const created = await createGameProject(baseDir, {
      name: 'Cartel Life 3D',
      slug: 'cartellife3d',
      recipeId: 'cartel_life_3d',
    });
    const failed = await buildCartelLifePbrMap({
      uprojectPath: created.uprojectPath,
      repoRoot: process.cwd(),
      runPython: async () => ({ exitCode: 0, output: 'ok' }),
      runEditorCmd: async () => {
        const logsDir = path.join(created.projectDir, 'Saved', 'Logs');
        await fs.mkdir(logsDir, { recursive: true });
        await fs.writeFile(
          path.join(logsDir, 'CartelLife_MapBuild.log'),
          'LogInit: Display: Booting\nLogPython: Error: RuntimeError: LevelEditorSubsystem missing\n',
          'utf8',
        );
        return { exitCode: 1, output: 'Exiting ShaderCompilingThread' };
      },
    });
    assert.equal(failed.ok, false);
    assert.ok(failed.error?.includes('RuntimeError: LevelEditorSubsystem missing'));
    assert.ok(failed.output.includes('CartelLife_MapBuild.log'));
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('exportCartelLifePlotModels auto-runs Blender with CL_MODELS_OUT_DIR, skips when complete, and warns softly when unavailable', async () => {
  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-cl-plots-'));
  try {
    const modelsDir = path.join(baseDir, 'Content', 'Models');
    let calls = 0;
    let capturedEnv: string | undefined;
    let capturedArgs: string[] = [];

    // 1. Missing Blender -> soft non-blocking warning
    const missingBlender = await exportCartelLifePlotModels(baseDir, process.cwd(), {
      resolveBlender: async () => ({ ok: false, reason: 'BLENDER_PATH unset' }),
    });
    assert.equal(missingBlender.ok, false);
    assert.equal(missingBlender.skipped, true);
    assert.ok(missingBlender.warning?.includes('BLENDER_PATH unset'));

    // 2. Missing GLBs + Blender ready -> runs bundle with CL_MODELS_OUT_DIR
    const exported = await exportCartelLifePlotModels(baseDir, process.cwd(), {
      resolveBlender: async () => ({ ok: true, executablePath: 'C:\\Blender\\blender.exe', source: 'env' }),
      runBlender: async (_exe, args, env) => {
        calls += 1;
        capturedArgs = args;
        capturedEnv = env.CL_MODELS_OUT_DIR;
        await fs.mkdir(modelsDir, { recursive: true });
        for (const f of CARTEL_EXPECTED_PLOT_GLBS) {
          await fs.writeFile(path.join(modelsDir, f), 'glb', 'utf8');
        }
        return { exitCode: 0, output: 'DONE' };
      },
    });
    assert.equal(exported.ok, true);
    assert.equal(exported.skipped, false);
    assert.equal(exported.exportedCount, CARTEL_EXPECTED_PLOT_GLBS.length);
    assert.equal(calls, 1);
    assert.equal(capturedEnv, modelsDir);
    assert.ok(capturedArgs.includes('--background'));
    assert.ok(capturedArgs.some((a) => a.endsWith('build_all_cartel_plots.py')));

    // 3. Second call with all 10 GLBs present -> skips Blender cleanly
    const skipped = await exportCartelLifePlotModels(baseDir, process.cwd(), {
      resolveBlender: async () => ({ ok: true, executablePath: 'C:\\Blender\\blender.exe', source: 'env' }),
      runBlender: async () => {
        calls += 1;
        return { exitCode: 0, output: 'SHOULD NOT RUN' };
      },
    });
    assert.equal(skipped.ok, true);
    assert.equal(skipped.skipped, true);
    assert.equal(calls, 1);
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

test('installCartelLifeModule and installC2cCppModule handle UTF-16LE and UTF-16BE BOM .uproject files and normalize to UTF-8', async () => {
  const baseDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pf-utf16-uproj-'));
  try {
    // 1. UTF-16LE BOM for CartelLife3D (including already-registered module normalization)
    const clDir = path.join(baseDir, 'cartellife3d');
    await fs.mkdir(clDir, { recursive: true });
    const clUproject = path.join(clDir, 'Cartellife3d.uproject');
    const clJson = '{\r\n\t"FileVersion": 3,\r\n\t"EngineAssociation": "5.9",\r\n\t"Modules": []\r\n}\r\n';
    await fs.writeFile(clUproject, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(clJson, 'utf16le')]));

    const clRes = await installCartelLifeModule(clUproject, process.cwd(), { skipPbrDownload: true });
    assert.equal(clRes.ok, true);
    assert.equal(clRes.uprojectUpdated, true);

    const clOutBuf = await fs.readFile(clUproject);
    assert.ok(!(clOutBuf[0] === 0xff && clOutBuf[1] === 0xfe), 'expected .uproject to be rewritten as UTF-8');
    const clParsed = JSON.parse(clOutBuf.toString('utf8')) as { Modules: Array<{ Name: string }> };
    assert.ok(clParsed.Modules.some((m) => m.Name === 'Cartellife3d'));

    // Re-save UTF-16LE BOM with module already registered -> should still succeed & normalize to UTF-8
    const clExistingJson = JSON.stringify(clParsed, null, 2);
    await fs.writeFile(clUproject, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(clExistingJson, 'utf16le')]));
    const clRes2 = await installCartelLifeModule(clUproject, process.cwd(), { skipPbrDownload: true });
    assert.equal(clRes2.ok, true);
    assert.equal(clRes2.uprojectUpdated, false);
    const clOutBuf2 = await fs.readFile(clUproject);
    assert.ok(!(clOutBuf2[0] === 0xff && clOutBuf2[1] === 0xfe), 'expected re-run to normalize UTF-16LE .uproject to UTF-8');
    assert.equal(JSON.parse(clOutBuf2.toString('utf8')).Modules.length, 1);

    // 2. UTF-16BE BOM for CouchToCartel C++ module
    const c2cDir = path.join(baseDir, 'couchtocartel');
    await fs.mkdir(c2cDir, { recursive: true });
    const c2cUproject = path.join(c2cDir, 'CouchToCartel.uproject');
    const c2cJson = '{\n  "FileVersion": 3,\n  "EngineAssociation": "5.9"\n}\n';
    const c2cLe = Buffer.from(c2cJson, 'utf16le');
    const c2cBe = Buffer.allocUnsafe(c2cLe.length);
    for (let i = 0; i + 1 < c2cLe.length; i += 2) {
      c2cBe[i] = c2cLe[i + 1];
      c2cBe[i + 1] = c2cLe[i];
    }
    await fs.writeFile(c2cUproject, Buffer.concat([Buffer.from([0xfe, 0xff]), c2cBe]));

    const c2cRes = await installC2cCppModule(c2cUproject, process.cwd());
    assert.equal(c2cRes.ok, true);
    assert.equal(c2cRes.uprojectUpdated, true);
    const c2cOutBuf = await fs.readFile(c2cUproject);
    assert.ok(!(c2cOutBuf[0] === 0xfe && c2cOutBuf[1] === 0xff), 'expected UTF-16BE .uproject to be rewritten as UTF-8');
    const c2cParsed = JSON.parse(c2cOutBuf.toString('utf8')) as { Modules: Array<{ Name: string }> };
    assert.ok(c2cParsed.Modules.some((m) => m.Name === 'CouchToCartel'));
  } finally {
    await fs.rm(baseDir, { recursive: true, force: true });
  }
});

