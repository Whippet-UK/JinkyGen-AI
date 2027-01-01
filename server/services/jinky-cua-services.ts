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
  getCuaRuntimeStatus,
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
import { createCuaDriverAdapters, ensureCuaDriverDaemon, inspectCuaDriverRuntime } from './cua/cua-driver-adapters.ts';
import type { CuaScreenCaptureAdapter } from './cua/cua-screen-capture.ts';
import type { CuaInputExecutor } from './cua/cua-input-executor.ts';
import type { CuaAccessibilityAdapter } from './cua/cua-accessibility.ts';
import { appendJinkyTaskJobProgress, createJinkyTaskJob, finishJinkyTaskJob, recordJinkyTaskNodeOutput } from './jinky-task-job-store.ts';

export interface JinkyCuaServiceDeps {
  isLocalRequest: (req: Request) => boolean;
}

let sessionStarting = false;
let lastSessionResult: CuaSessionResult | null = null;
let lastSessionFinishedAt: string | null = null;
let lastSessionJobId: string | null = null;

export function registerJinkyCuaServices(app: Express, deps: JinkyCuaServiceDeps): void {
  const localOnly = (req: Request, res: import('express').Response): boolean => {
    if (deps.isLocalRequest(req)) return true;
    res.status(403).json({ error: 'Jinky computer use is available to local JinkyGen AI clients only.' });
    return false;
  };

  const getRuntimeSnapshot = async () => {
    const driverInfo = await inspectCuaDriverRuntime();
    let runtime: Awaited<ReturnType<typeof getCuaRuntimeStatusAsync>>;
    if (driverInfo.installed && driverInfo.running && driverInfo.executable) {
      const adapters = createCuaDriverAdapters(driverInfo.executable);
      runtime = getCuaRuntimeStatus({
        capture: adapters.capture,
        input: adapters.input,
        accessibility: adapters.accessibility,
        vision: resolveConfiguredCuaVisionProvider(),
        packages: [],
        hasGuiDisplay: true,
      });
    } else {
      runtime = await getCuaRuntimeStatusAsync();
    }
    return {
      ...runtime,
      cuaDriver: { installed: driverInfo.installed, running: driverInfo.running, autostart: driverInfo.autostart, version: driverInfo.version, reason: driverInfo.reason },
      sessionStarting,
      lastSessionResult,
      lastSessionFinishedAt,
      lastSessionJobId,
      pendingConfirmations: listPendingCuaConfirmations(),
    };
  };

  app.get('/api/jinky/cua/status', async (req, res) => {
    if (!localOnly(req, res)) return;
    try {
      return res.json(await getRuntimeSnapshot());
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
    let taskJobId: string | null = null;
    try {
      const driverInfo = await inspectCuaDriverRuntime();
      let capture: CuaScreenCaptureAdapter;
      let input: CuaInputExecutor;
      let accessibility: CuaAccessibilityAdapter;
      let endDriverSession: (() => Promise<void>) | undefined;
      if (driverInfo.installed && driverInfo.executable) {
        await ensureCuaDriverDaemon(driverInfo.executable);
        const adapters = createCuaDriverAdapters(driverInfo.executable);
        capture = adapters.capture;
        input = adapters.input;
        accessibility = adapters.accessibility;
        endDriverSession = adapters.endSession;
      } else {
        const probe = await probeCuaNativePackages(true);
        capture = createNativeScreenCaptureAdapter(probe);
        input = createNativeInputExecutor(probe);
        accessibility = createUnavailableAccessibilityAdapter();
      }
      const vision = resolveConfiguredCuaVisionProvider();
      if (!capture.available || !input.available || input.dryRun || !vision.available) {
        void endDriverSession?.();
        sessionStarting = false;
        const runtime = await getRuntimeSnapshot();
        return res.status(503).json({
          error: 'Live computer use is not ready. No desktop actions were started.',
          runtime,
        });
      }

      lastSessionResult = null;
      lastSessionFinishedAt = null;
      lastSessionJobId = null;
      const maxSteps = Number.isFinite(Number(req.body?.maxSteps))
        ? Math.max(1, Math.min(50, Math.floor(Number(req.body.maxSteps))))
        : 12;
      const monitorId = typeof req.body?.monitorId === 'string' ? req.body.monitorId.slice(0, 120) : 'primary';
      const taskJob = await createJinkyTaskJob({
        summary: `Computer Use: ${goal}`,
        capabilityIds: ['computer-use'],
        nodeIds: ['desktop-session'],
      });
      taskJobId = taskJob.id;
      lastSessionJobId = taskJob.id;
      await appendJinkyTaskJobProgress(taskJob.id, {
        stage: 'preflight',
        nodeId: 'desktop-session',
        capabilityId: 'computer-use',
        message: 'Desktop runtime is ready; starting the explicitly consented session.',
        completedNodeIds: [],
        totalNodes: 1,
      });
      await appendJinkyTaskJobProgress(taskJob.id, {
        stage: 'running',
        nodeId: 'desktop-session',
        capabilityId: 'computer-use',
        message: 'Computer Use session started. High-impact actions remain individually approval-gated.',
        completedNodeIds: [],
        totalNodes: 1,
      });
      void runCuaSession({
        goal,
        maxSteps,
        monitorId,
        capture,
        input,
        accessibility,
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
      }).then(async (result) => {
        lastSessionResult = result;
        if (taskJobId) {
          try {
            for (const entry of result.auditEntries.slice(-25)) {
              await appendJinkyTaskJobProgress(taskJobId, {
                stage: 'running',
                nodeId: 'desktop-session',
                capabilityId: 'computer-use',
                message: `Desktop step ${entry.step}: ${entry.actionType} — ${entry.outcome}.`,
                completedNodeIds: [],
                totalNodes: 1,
              });
            }
            await recordJinkyTaskNodeOutput(taskJobId, 'desktop-session', {
              capabilityId: 'computer-use',
              operation: 'live-session',
              recordedAt: new Date().toISOString(),
              message: `${result.status}: ${result.summary} (${result.stepsExecuted} steps).`,
              assets: [],
            });
            const jobStatus = result.status === 'completed' ? 'completed' : result.status === 'stopped' ? 'cancelled' : 'failed';
            await finishJinkyTaskJob(taskJobId, jobStatus, {
              completedNodeIds: result.status === 'completed' ? ['desktop-session'] : [],
              errorCode: result.status === 'completed' ? undefined : `cua-${result.status}`,
              message: `Computer Use ${result.status}: ${result.summary}`,
            });
          } catch {
            const actualStatus = result.status === 'completed' ? 'completed' : result.status === 'stopped' ? 'cancelled' : 'failed';
            await finishJinkyTaskJob(taskJobId, actualStatus, {
              errorCode: actualStatus === 'completed' ? null : `cua-${result.status}`,
              completedNodeIds: actualStatus === 'completed' ? ['desktop-session'] : [],
              message: `Computer Use ${result.status}: ${result.summary}. The task-history output detail could not be fully saved.`,
            }).catch(() => undefined);
          }
        }
        // Publish completion only after the unified task record has reached its final state.
        lastSessionFinishedAt = new Date().toISOString();
      }).catch(async (error) => {
        lastSessionResult = {
          sessionId: getActiveCuaSession()?.sessionId ?? 'unknown',
          status: 'failed',
          stepsExecuted: 0,
          summary: error instanceof Error ? error.message : 'Computer-use session failed unexpectedly.',
          auditEntries: listCuaAuditEntries(50),
        };
        lastSessionFinishedAt = new Date().toISOString();
        if (taskJobId) await finishJinkyTaskJob(taskJobId, 'failed', {
          errorCode: 'cua-session-failed',
          message: lastSessionResult.summary,
        }).catch(() => undefined);
        lastSessionFinishedAt = new Date().toISOString();
      }).finally(() => {
        void endDriverSession?.();
        sessionStarting = false;
      });

      return res.status(202).json({
        accepted: true,
        jobId: taskJobId,
        message: 'Live desktop-control session accepted. Jinky will request approval before high-impact actions.',
      });
    } catch (error) {
      sessionStarting = false;
      if (taskJobId) await finishJinkyTaskJob(taskJobId, 'failed', { errorCode: 'cua-session-start-failed', message: error instanceof Error ? error.message : 'Could not start computer-use session.' }).catch(() => undefined);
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
    const info = await inspectCuaDriverRuntime();
    return {
      supported: true,
      installed: info.installed,
      running: info.running,
      autostart: info.autostart,
      version: info.version,
      path: info.executable,
      reason: info.reason,
    };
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
        return res.status(500).json({ error: 'Installer completed but cua-driver is not yet discoverable. Open a new JinkyGen AI process or inspect the installer output.', output: String(result.stdout ?? '').slice(-4000), status: installed });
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
        child.on('error', () => undefined);
        child.unref();
      }
      return res.json({ started: true, message: 'Cua Driver start requested.', status: await inspectCuaDriver() });
    } catch (error) {
      return res.status(500).json({ error: error instanceof Error ? error.message.slice(0, 800) : 'Could not start Cua Driver.' });
    }
  });

}
