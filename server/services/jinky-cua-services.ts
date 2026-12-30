/**
 * Jinky Computer Use (CUA) HTTP integration.
 *
 * Live desktop control is local-only, explicitly consented per session, and
 * keeps the orchestrator's redaction, emergency-stop, mouse-interrupt,
 * stuck-loop and high-impact confirmation safeguards.
 */
import type { Express, Request } from 'express';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import {
  getCuaRuntimeStatusAsync,
  getActiveCuaSession,
  listPendingCuaConfirmations,
  requestCuaHighImpactConfirmation,
  resolvePendingCuaConfirmation,
  runCuaSession,
  stopActiveCuaSession,
  type CuaSessionResult,
} from './cua/cua-orchestrator.ts';
import { listCuaAuditEntries } from './cua/cua-audit.ts';
import {
  createNativeInputExecutor,
  createNativeScreenCaptureAdapter,
  probeCuaNativePackages,
} from './cua/cua-native-drivers.ts';
import { createUnavailableAccessibilityAdapter } from './cua/cua-accessibility.ts';
import { resolveConfiguredCuaVisionProvider } from './cua/cua-vision-provider.ts';

export interface JinkyCuaServiceDeps {
  isLocalRequest: (req: Request) => boolean;
}

let sessionStarting = false;
let lastSessionResult: CuaSessionResult | null = null;
let lastSessionFinishedAt: string | null = null;

export function registerJinkyCuaServices(app: Express, deps: JinkyCuaServiceDeps): void {
  const localOnly = (req: Request, res: import('express').Response): boolean => {
    if (deps.isLocalRequest(req)) return true;
    res.status(403).json({ error: 'Jinky computer use is available to local PanelForge clients only.' });
    return false;
  };

  app.get('/api/jinky/cua/status', async (req, res) => {
    if (!localOnly(req, res)) return;
    try {
      const runtime = await getCuaRuntimeStatusAsync();
      return res.json({
        ...runtime,
        sessionStarting,
        lastSessionResult,
        lastSessionFinishedAt,
        pendingConfirmations: listPendingCuaConfirmations(),
      });
    } catch (error) {
      return res.status(500).json({ error: error instanceof Error ? error.message : 'Could not inspect CUA runtime.' });
    }
  });

  app.get('/api/jinky/cua/audit', (req, res) => {
    if (!localOnly(req, res)) return;
    const rawLimit = Number(req.query.limit ?? 50);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 50;
    return res.json({ entries: listCuaAuditEntries(limit) });
  });

  app.post('/api/jinky/cua/session', async (req, res) => {
    if (!localOnly(req, res)) return;
    if (req.body?.confirmed !== true) {
      return res.status(400).json({ error: 'Explicit confirmation is required before starting a live desktop-control session.' });
    }
    const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim().slice(0, 1_000) : '';
    if (!goal) return res.status(400).json({ error: 'Provide a desktop task goal.' });
    if (sessionStarting || getActiveCuaSession()) {
      return res.status(409).json({ error: 'A computer-use session is already starting or active.' });
    }

    sessionStarting = true;
    try {
      const probe = await probeCuaNativePackages(true);
      const capture = createNativeScreenCaptureAdapter(probe);
      const input = createNativeInputExecutor(probe);
      const vision = resolveConfiguredCuaVisionProvider();
      if (!capture.available || !input.available || input.dryRun || !vision.available) {
        sessionStarting = false;
        const runtime = await getCuaRuntimeStatusAsync();
        return res.status(503).json({
          error: 'Live computer use is not ready. No desktop actions were started.',
          runtime,
        });
      }

      lastSessionResult = null;
      lastSessionFinishedAt = null;
      const maxSteps = Number.isFinite(Number(req.body?.maxSteps))
        ? Math.max(1, Math.min(25, Math.floor(Number(req.body.maxSteps))))
        : 12;
      const monitorId = typeof req.body?.monitorId === 'string' ? req.body.monitorId.slice(0, 120) : 'primary';

      void runCuaSession({
        goal,
        maxSteps,
        monitorId,
        capture,
        input,
        accessibility: createUnavailableAccessibilityAdapter(),
        vision,
        confirmHighImpact: async (action, reasons) => {
          const active = getActiveCuaSession();
          if (!active) return false;
          return requestCuaHighImpactConfirmation({
            sessionId: active.sessionId,
            step: active.currentStep,
            action,
            reasons,
          });
        },
      }).then((result) => {
        lastSessionResult = result;
        lastSessionFinishedAt = new Date().toISOString();
      }).catch((error) => {
        lastSessionResult = {
          sessionId: getActiveCuaSession()?.sessionId ?? 'unknown',
          status: 'failed',
          stepsExecuted: 0,
          summary: error instanceof Error ? error.message : 'Computer-use session failed unexpectedly.',
          auditEntries: listCuaAuditEntries(50),
        };
        lastSessionFinishedAt = new Date().toISOString();
      }).finally(() => {
        sessionStarting = false;
      });

      return res.status(202).json({
        accepted: true,
        message: 'Live desktop-control session accepted. Jinky will request approval before high-impact actions.',
        runtime: await getCuaRuntimeStatusAsync(),
      });
    } catch (error) {
      sessionStarting = false;
      return res.status(500).json({ error: error instanceof Error ? error.message : 'Could not start computer-use session.' });
    }
  });

  app.post('/api/jinky/cua/confirmation', (req, res) => {
    if (!localOnly(req, res)) return;
    const id = typeof req.body?.id === 'string' ? req.body.id.trim() : '';
    if (!id || typeof req.body?.approved !== 'boolean') {
      return res.status(400).json({ error: 'A pending confirmation id and explicit approved boolean are required.' });
    }
    const result = resolvePendingCuaConfirmation(id, req.body.approved);
    if (!result.resolved) return res.status(404).json({ error: 'This confirmation is no longer pending or has expired.' });
    return res.json({ ...result, activeSession: getActiveCuaSession() });
  });

  app.post('/api/jinky/cua/stop', (req, res) => {
    if (!localOnly(req, res)) return;
    const result = stopActiveCuaSession();
    return res.json({
      ...result,
      message: result.stopped ? 'Computer-use session stopped; outstanding approvals were declined.' : 'No active computer-use session.',
    });
  });

  // Cua Driver is an optional, separately installed desktop runtime. Installation
  // is local-only and requires an explicit user click; no background script execution.
  let driverInstallInProgress = false;
  const inspectCuaDriver = async () => {
    if (process.platform !== 'win32') {
      return { supported: false, installed: false, running: false, autostart: false, version: null, path: null, reason: 'The managed installer currently targets Windows.' };
    }
    try {
      let binary: string | undefined;
      try {
        const located = await execFileAsync('where.exe', ['cua-driver'], { windowsHide: true, timeout: 8_000 });
        binary = String(located.stdout).split(/\r?\n/).map(line => line.trim()).find(Boolean);
      } catch { /* The PanelForge process may predate the installer's PATH update. */ }
      if (!binary && process.env.LOCALAPPDATA) {
        binary = `${process.env.LOCALAPPDATA}\\Programs\\Cua\\cua-driver\\bin\\cua-driver.exe`;
      }
      if (!binary) throw new Error('cua-driver was not found on PATH or its default Windows install path.');
      const [versionResult, statusResult, autostartResult] = await Promise.all([
        execFileAsync(binary, ['--version'], { windowsHide: true, timeout: 8_000 }).catch(() => ({ stdout: '' })),
        execFileAsync(binary, ['status'], { windowsHide: true, timeout: 8_000 }).catch(error => ({ stdout: error instanceof Error ? error.message : '' })),
        execFileAsync(binary, ['autostart', 'status'], { windowsHide: true, timeout: 8_000 }).catch(error => ({ stdout: error instanceof Error ? error.message : '' })),
      ]);
      const statusText = String(statusResult.stdout ?? '');
      const autoText = String(autostartResult.stdout ?? '');
      return {
        supported: true,
        installed: true,
        running: /daemon is running|running.*socket/i.test(statusText),
        autostart: /registered|enabled|running/i.test(autoText) && !/not registered|disabled/i.test(autoText),
        version: String(versionResult.stdout ?? '').trim().slice(0, 120) || null,
        path: binary,
        reason: null,
      };
    } catch (error) {
      return { supported: true, installed: false, running: false, autostart: false, version: null, path: null, reason: error instanceof Error ? error.message.slice(0, 240) : 'Cua Driver is not installed.' };
    }
  };

  app.get('/api/jinky/cua/driver/status', async (req, res) => {
    if (!localOnly(req, res)) return;
    return res.json({ ...(await inspectCuaDriver()), installInProgress: driverInstallInProgress });
  });

  app.post('/api/jinky/cua/driver/install', async (req, res) => {
    if (!localOnly(req, res)) return;
    if (req.body?.confirmed !== true) return res.status(400).json({ error: 'Explicit confirmation is required before installing Cua Driver.' });
    if (process.platform !== 'win32') return res.status(400).json({ error: 'Managed Cua Driver installation currently supports Windows only.' });
    if (driverInstallInProgress) return res.status(409).json({ error: 'Cua Driver installation is already running.' });
    const current = await inspectCuaDriver();
    if (current.installed) return res.json({ installed: true, message: 'Cua Driver is already installed.', status: current });
    driverInstallInProgress = true;
    try {
      // Official standalone Windows installer; it verifies release checksums and
      // the staged executable signature. No third-party package manager involved.
      const command = "irm https://cua.ai/driver/install.ps1 | iex";
      const result = await execFileAsync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command], {
        windowsHide: false,
        timeout: 300_000,
        maxBuffer: 2 * 1024 * 1024,
      });
      const installed = await inspectCuaDriver();
      if (!installed.installed) {
        return res.status(500).json({ error: 'Installer completed but cua-driver is not yet discoverable. Open a new PanelForge process or inspect the installer output.', output: String(result.stdout ?? '').slice(-4000), status: installed });
      }
      let startMessage = 'Cua Driver installed.';
      try {
        const autoStatus = await execFileAsync(installed.path!, ['autostart', 'status'], { windowsHide: false, timeout: 15_000 }).catch(() => ({ stdout: 'not registered' }));
        if (/not registered|disabled/i.test(String(autoStatus.stdout ?? ''))) {
          await execFileAsync(installed.path!, ['autostart', 'enable'], { windowsHide: false, timeout: 60_000 });
        }
        await execFileAsync(installed.path!, ['autostart', 'kick'], { windowsHide: false, timeout: 20_000 });
        startMessage = 'Cua Driver installed, logon auto-start registered, and daemon start requested.';
      } catch {
        startMessage = 'Cua Driver installed. Logon auto-start needs a one-time Windows permission prompt; run cua-driver autostart enable, then cua-driver autostart kick.';
      }
      return res.json({ installed: true, message: startMessage, output: String(result.stdout ?? '').slice(-4000), status: await inspectCuaDriver() });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Cua Driver installation failed.';
      return res.status(500).json({ error: detail.slice(0, 1200), hint: 'The official installer may require an interactive Windows session or a one-time UAC approval.' });
    } finally {
      driverInstallInProgress = false;
    }
  });

  app.post('/api/jinky/cua/driver/start', async (req, res) => {
    if (!localOnly(req, res)) return;
    if (req.body?.confirmed !== true) return res.status(400).json({ error: 'Explicit confirmation is required before starting the desktop driver.' });
    const current = await inspectCuaDriver();
    if (!current.installed || !current.path) return res.status(409).json({ error: 'Cua Driver is not installed.' });
    if (current.running) return res.json({ started: false, message: 'Cua Driver is already running.', status: current });
    try {
      if (current.autostart) {
        await execFileAsync(current.path, ['autostart', 'kick'], { windowsHide: false, timeout: 20_000 });
      } else {
        // Fallback for installations where the logon task was not registered.
        const child = spawn(current.path, ['serve'], { detached: true, stdio: 'ignore', windowsHide: true });
        child.unref();
      }
      return res.json({ started: true, message: 'Cua Driver start requested.', status: await inspectCuaDriver() });
    } catch (error) {
      return res.status(500).json({ error: error instanceof Error ? error.message.slice(0, 800) : 'Could not start Cua Driver.' });
    }
  });

}
