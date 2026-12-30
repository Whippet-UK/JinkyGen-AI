import { useCallback, useEffect, useRef, useState } from 'react';

type CuaNativeCapabilityStatus = {
  available: boolean;
  provider: string;
  reason: string | null;
  dryRun?: boolean;
};

type CuaInstalledDriverStatus = {
  supported: boolean;
  installed: boolean;
  running: boolean;
  autostart: boolean;
  version: string | null;
  path: string | null;
  reason: string | null;
  installInProgress?: boolean;
};

type CuaPendingConfirmation = {
  id: string;
  step: number;
  actionType: string;
  rationale: string;
  preview: string;
  reasons: string[];
  expiresAt: string;
};

type CuaRuntimeStatus = {
  mode: 'core-safeguards-only' | 'ready';
  platform: string;
  hasGuiDisplay: boolean;
  sessionStarting?: boolean;
  activeSession: { sessionId: string; goal: string; currentStep: number; maxSteps: number; mode: 'dry-run' | 'live' } | null;
  pendingConfirmations: CuaPendingConfirmation[];
  drivers: {
    screenCapture: CuaNativeCapabilityStatus;
    inputControl: CuaNativeCapabilityStatus;
    accessibility: CuaNativeCapabilityStatus;
    visionProvider: CuaNativeCapabilityStatus;
  };
  lastSessionResult?: { status: string; summary: string; stepsExecuted: number } | null;
  approvalNote?: string;
};

async function readPayload(response: Response): Promise<Record<string, unknown>> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof payload.error === 'string' ? payload.error : `Computer use request failed (HTTP ${response.status}).`);
  }
  return payload as Record<string, unknown>;
}

export function JinkyCuaPanel() {
  const [status, setStatus] = useState<CuaRuntimeStatus | null>(null);
  const [driver, setDriver] = useState<CuaInstalledDriverStatus | null>(null);
  const [driverBusy, setDriverBusy] = useState(false);
  const [goal, setGoal] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const statusRequestIdRef = useRef(0);
  const driverRequestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++statusRequestIdRef.current;
    try {
      const response = await fetch('/api/jinky/cua/status', { cache: 'no-store' });
      const data = await readPayload(response);
      if (requestId !== statusRequestIdRef.current) return;
      setStatus(data as unknown as CuaRuntimeStatus);
      setError(null);
    } catch (cause) {
      if (requestId !== statusRequestIdRef.current) return;
      setError(cause instanceof Error ? cause.message : 'Could not read computer-use status.');
    }
  }, []);

  const refreshDriver = useCallback(async () => {
    const requestId = ++driverRequestIdRef.current;
    try {
      const response = await fetch('/api/jinky/cua/driver/status', { cache: 'no-store' });
      const data = await readPayload(response);
      if (requestId !== driverRequestIdRef.current) return;
      setDriver(data as unknown as CuaInstalledDriverStatus);
    } catch {
      if (requestId !== driverRequestIdRef.current) return;
      setDriver(null);
    }
  }, []);

  const runDriverAction = async (action: 'install' | 'start') => {
    setDriverBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch(`/api/jinky/cua/driver/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmed: true }),
      });
      const data = await readPayload(response);
      setFeedback(typeof data.message === 'string' ? data.message : 'Cua Driver request completed.');
      await refreshDriver();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Cua Driver request failed.');
      await refreshDriver();
    } finally {
      setDriverBusy(false);
    }
  };

  const active = Boolean(status?.activeSession || status?.sessionStarting || (status?.pendingConfirmations?.length ?? 0) > 0);

  useEffect(() => {
    void refresh();
    void refreshDriver();
    const timer = window.setInterval(() => {
      void refresh();
      void refreshDriver();
    }, active ? 1500 : 7000);
    return () => window.clearInterval(timer);
  }, [refresh, refreshDriver, active]);

  const start = async () => {
    if (!consent || !goal.trim()) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch('/api/jinky/cua/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: goal.trim(), confirmed: true, maxSteps: 12 }),
      });
      const data = await readPayload(response);
      setFeedback(typeof data.message === 'string' ? data.message : 'Computer-use session accepted.');
      setGoal('');
      setConsent(false);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not start computer-use session.');
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setBusy(true);
    try {
      const response = await fetch('/api/jinky/cua/stop', { method: 'POST' });
      const data = await readPayload(response);
      setFeedback(typeof data.message === 'string' ? data.message : 'Stop requested.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not stop computer use.');
    } finally {
      setBusy(false);
    }
  };

  const decide = async (id: string, approved: boolean) => {
    setBusy(true);
    try {
      const response = await fetch('/api/jinky/cua/confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, approved }),
      });
      await readPayload(response);
      setFeedback(approved ? 'High-impact action approved.' : 'High-impact action declined.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not resolve the action approval.');
    } finally {
      setBusy(false);
    }
  };

  const ready = status?.mode === 'ready';
  return (
    <section className="rounded-xl border border-slate-800 bg-[#11151C] p-4 space-y-3" aria-label="Jinky computer use">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Computer Use</h2>
          <p className="mt-1 text-[10px] text-slate-500">Local desktop control with screen redaction, user interruption, emergency stop and per-action approval.</p>
        </div>
        <span className={`rounded px-2 py-1 text-[10px] font-medium ${ready ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'}`}>
          {ready ? 'Drivers ready' : 'Setup required'}
        </span>
      </div>

      <div className="rounded-md border border-slate-800 bg-[#0D1016] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium text-slate-200">Cua Driver runtime</div>
            <div className="text-[9px] text-slate-500">Optional native desktop driver · installed separately from PanelForge's existing native CUA packages.</div>
          </div>
          <span className={`text-[10px] ${driver?.running ? 'text-emerald-300' : driver?.installed ? 'text-amber-300' : 'text-slate-500'}`}>
            {driver?.running ? 'Daemon running' : driver?.installed ? 'Installed · stopped' : driver?.supported === false ? 'Windows only' : 'Not installed'}
          </span>
        </div>
        {driver?.version && <div className="text-[9px] text-slate-500">{driver.version}</div>}
        {driver?.reason && !driver.installed && <div className="text-[9px] text-slate-500">{driver.reason}</div>}
        <div className="flex flex-wrap gap-2">
          {!driver?.installed ? (
            <button type="button" onClick={() => void runDriverAction('install')} disabled={driverBusy || driver?.supported === false} className="rounded border border-cyan-500/40 px-3 py-1.5 text-[10px] text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40">
              {driverBusy ? 'Installing…' : 'Install Cua Driver'}
            </button>
          ) : (
            <button type="button" onClick={() => void runDriverAction('start')} disabled={driverBusy || driver.running} className="rounded border border-cyan-500/40 px-3 py-1.5 text-[10px] text-cyan-200 hover:bg-cyan-500/10 disabled:opacity-40">
              {driverBusy ? 'Starting…' : driver.running ? 'Running' : 'Start driver'}
            </button>
          )}
          {driver?.installed && <span className="self-center text-[9px] text-slate-500">Logon auto-start: {driver.autostart ? 'registered' : 'not confirmed'}</span>}
        </div>
        <p className="text-[9px] text-slate-600">Installation runs the official Cua Driver Windows installer only after you click. The installer may request a one-time UAC approval to register its logon task.</p>
      </div>

      {status && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([
            ['Screen capture', status.drivers.screenCapture],
            ['Mouse / keyboard', status.drivers.inputControl],
            ['Accessibility', status.drivers.accessibility],
            ['Local vision', status.drivers.visionProvider],
          ] as const).map(([label, driver]) => (
            <div key={label} className="rounded-md border border-slate-800 bg-[#0D1016] p-2 min-w-0">
              <div className="text-[9px] uppercase tracking-wide text-slate-500">{label}</div>
              <div className={`mt-1 truncate text-[10px] ${driver.available ? 'text-emerald-300' : 'text-amber-300'}`}>
                {driver.available ? driver.provider : 'Unavailable'}
              </div>
              {driver.reason && <div className="mt-1 text-[9px] text-slate-500 break-words">{driver.reason}</div>}
            </div>
          ))}
        </div>
      )}

      {status?.activeSession && (
        <div className="rounded-md border border-cyan-500/30 bg-cyan-950/10 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-cyan-200">Session active · {status.activeSession.mode}</span>
            <span className="text-[10px] text-slate-400">Step {status.activeSession.currentStep}/{status.activeSession.maxSteps}</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-300">{status.activeSession.goal}</p>
          <button type="button" onClick={() => void stop()} disabled={busy} className="mt-2 rounded border border-red-500/40 px-3 py-1.5 text-[10px] text-red-200 hover:bg-red-500/10 disabled:opacity-50">Emergency stop session</button>
        </div>
      )}
      {status?.sessionStarting && !status.activeSession && <p className="text-[11px] text-amber-200">Preparing the selected desktop-control runtime…</p>}

      {(status?.pendingConfirmations ?? []).map((item) => (
        <div key={item.id} className="rounded-md border border-amber-500/40 bg-amber-950/10 p-3">
          <div className="text-[11px] font-semibold text-amber-200">Approval required · step {item.step} · {item.actionType}</div>
          <p className="mt-1 text-[11px] text-slate-200">{item.preview}</p>
          <p className="mt-1 text-[10px] text-slate-400">{item.rationale}</p>
          <ul className="mt-1 list-disc pl-4 text-[10px] text-amber-200">{item.reasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => void decide(item.id, true)} disabled={busy} className="rounded bg-emerald-600/20 px-3 py-1.5 text-[10px] text-emerald-200 hover:bg-emerald-600/30 disabled:opacity-50">Approve this action</button>
            <button type="button" onClick={() => void decide(item.id, false)} disabled={busy} className="rounded border border-slate-700 px-3 py-1.5 text-[10px] text-slate-300 hover:bg-slate-800 disabled:opacity-50">Decline</button>
          </div>
        </div>
      ))}

      {!active && (
        <div className="space-y-2">
          <label className="block text-[10px] text-slate-400" htmlFor="jinky-cua-goal">What should Jinky do on the desktop?</label>
          <textarea id="jinky-cua-goal" value={goal} onChange={(event) => setGoal(event.target.value)} maxLength={1000} rows={2} placeholder="Example: Open the current project in Blender and inspect the active scene." className="w-full resize-y rounded-md border border-slate-700 bg-[#0D1016] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600" />
          <label className="flex items-start gap-2 text-[10px] text-slate-400">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 accent-red-500" />
            <span>I explicitly consent to Jinky controlling the live desktop for this task. I understand high-impact actions will still require separate approval.</span>
          </label>
          <button type="button" onClick={() => void start()} disabled={!ready || !goal.trim() || !consent || busy || active} className="rounded-md bg-red-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-40">
            {busy ? 'Working…' : 'Start approved desktop task'}
          </button>
        </div>
      )}

      {status?.lastSessionResult && (
        <div className="rounded-md border border-slate-800 bg-[#0D1016] p-2">
          <div className="text-[10px] text-slate-400">Last session · {status.lastSessionResult.status} · {status.lastSessionResult.stepsExecuted} steps</div>
          <p className="mt-1 text-[11px] text-slate-300">{status.lastSessionResult.summary}</p>
        </div>
      )}
      {feedback && <p role="status" className="text-[10px] text-emerald-300">{feedback}</p>}
      {error && <p role="alert" className="text-[10px] text-red-300">{error}</p>}
      {status?.approvalNote && <p className="text-[9px] text-slate-600">{status.approvalNote}</p>}
    </section>
  );
}
