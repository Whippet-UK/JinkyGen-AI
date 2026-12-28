import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  buildPackageExeArgs,
  createGameProject,
  deleteGameProject,
  launchPackagedExe,
  listGameProjects,
  packageProjectToExe,
  resolveRunUatPath,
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
    uprojectPath: 'C:\\PanelForge\\storage\\jinky-projects\\Demo\\Demo.uproject',
    archiveDir: 'C:\\PanelForge\\storage\\jinky-projects\\Demo\\Build\\Win64',
    hasSource: false,
    clientConfig: 'Development',
  });
  assert.ok(bpArgs.includes('-skipbuildeditor'));
  assert.ok(bpArgs.includes('-nocompileeditor'));
  assert.ok(!bpArgs.includes('-build'));

  const cppArgs = buildPackageExeArgs({
    uprojectPath: 'C:\\PanelForge\\storage\\jinky-projects\\Demo\\Demo.uproject',
    archiveDir: 'C:\\PanelForge\\storage\\jinky-projects\\Demo\\Build\\Win64',
    hasSource: true,
    clientConfig: 'Shipping',
  });
  assert.ok(cppArgs.includes('-build'));
  assert.ok(cppArgs.includes('-clientconfig=Shipping'));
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
