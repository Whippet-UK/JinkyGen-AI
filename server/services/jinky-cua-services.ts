/**
 * Jinky Computer Use (CUA) HTTP integration.
 *
 * Live desktop control is local-only, explicitly consented per session, and
 * keeps the orchestrator's redaction, emergency-stop, mouse-interrupt,
 * stuck-loop and high-impact confirmation safeguards.
 */
import type { Express, Request } from 'express';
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
}
