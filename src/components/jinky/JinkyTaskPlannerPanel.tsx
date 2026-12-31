import React, { useState } from 'react';

type TaskNode = {
  id: string;
  capabilityId: string;
  operation: string;
  purpose: string;
  dependsOn: string[];
  inputs?: Record<string, unknown>;
};
type Readiness = {
  nodeId: string;
  capabilityId: string;
  operation: string;
  dependsOn: string[];
  executorRegistered: boolean;
  permission: string;
  availability: string;
  capabilityPurpose: string;
  capabilityNotes: string;
  health: 'available' | 'unavailable' | 'unknown';
};
type Proposal = {
  ok: boolean;
  error?: string;
  errors?: string[];
  plannerSource?: string;
  plannerWarning?: string | null;
  preview?: {
    ok: boolean;
    plan: { summary: string; nodes: TaskNode[] };
    executionOrder: string[];
    approvalsRequired: Array<{ nodeId: string; reason?: string }>;
    errors?: string[];
  };
  nodeReadiness?: Readiness[];
  autoExecutes?: false;
};
type Ticket = { approvalId: string; expiresAt?: string; preview?: Proposal['preview'] };

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${response.status}).`);
  return data as Record<string, unknown>;
}

export function JinkyTaskPlannerPanel({ projectId, onTaskChanged }: { projectId?: string | null; onTaskChanged?: () => void }) {
  const [brief, setBrief] = useState('');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [events, setEvents] = useState<string[]>([]);

  const plan = async () => {
    const prompt = brief.trim();
    if (!prompt || busy || running) return;
    setBusy(true); setError(''); setStatus('Jinky is planning against currently registered local capabilities…');
    setProposal(null); setTicket(null); setEvents([]);
    try {
      const response = await fetch('/api/jinky/tasks/propose-dag', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(projectId ? { projectId } : {}) }),
      });
      const data = await readJson(response) as unknown as Proposal;
      setProposal(data);
      if (!data.ok || !data.preview?.plan?.nodes?.length) {
        setStatus('No executable task plan was produced.'); 
        setError(data.error || data.errors?.join(' ') || 'The brief did not map to an executable capability plan.');
      } else {
        setStatus(`Plan ready · ${data.preview.plan.nodes.length} step(s) · proposal only, nothing has run.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task planning failed.');
      setStatus('');
    } finally { setBusy(false); }
  };

  const prepare = async () => {
    if (!proposal?.preview || busy || running) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/jinky/tasks/prepare', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: proposal.preview.plan, ...(projectId ? { projectId } : {}) }),
      });
      const data = await readJson(response);
      if (typeof data.approvalId !== 'string') throw new Error('The server did not issue a one-use approval ticket.');
      setTicket({ approvalId: data.approvalId, expiresAt: typeof data.expiresAt === 'string' ? data.expiresAt : undefined, preview: proposal.preview });
      setStatus('Approval prepared. Review the steps and explicitly approve before execution.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to prepare approval.');
    } finally { setBusy(false); }
  };

  const decide = async (approved: boolean) => {
    if (!ticket || busy || running) return;
    setBusy(true); setError('');
    try {
      if (!approved) {
        const response = await fetch('/api/jinky/tasks/approve', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ approvalId: ticket.approvalId, approved: false }),
        });
        await readJson(response);
        setTicket(null); setStatus('Declined. No task steps were started.');
        return;
      }
      setBusy(false); setRunning(true); setEvents(['Approved. Starting the task…']); setStatus('Running approved task…');
      const response = await fetch('/api/jinky/tasks/approve/stream', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approvalId: ticket.approvalId, approved: true }),
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || `Task execution failed to start (${response.status}).`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let terminal = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const eventLine = block.split(/\r?\n/).find(line => line.startsWith('event:'));
          const dataLine = block.split(/\r?\n/).find(line => line.startsWith('data:'));
          if (!dataLine) continue;
          const eventName = eventLine?.slice(6).trim() ?? '';
          let payload: Record<string, unknown>;
          try { payload = JSON.parse(dataLine.slice(5).trim()) as Record<string, unknown>; }
          catch { continue; }
          if (eventName === 'job') setEvents(current => [...current, `Task job ${String(payload.jobId ?? '').slice(0, 8)} created.`]);
          if (eventName === 'progress') {
            const message = typeof payload.message === 'string' ? payload.message : String(payload.stage ?? 'Progress');
            setEvents(current => [...current.slice(-39), message]);
          }
          if (eventName === 'error') throw new Error(typeof payload.error === 'string' ? payload.error : 'Task execution failed.');
          if (eventName === 'complete') {
            terminal = true;
            const verification = payload.verification as { status?: string; summary?: string } | undefined;
            setStatus(`Task finished · ${verification?.status ?? 'review unavailable'}`);
            setEvents(current => [...current, typeof verification?.summary === 'string' ? verification.summary : 'Execution returned.']);
          }
        }
      }
      if (!terminal) throw new Error('The task stream ended before a completion event was received. Check Task Execution History for the recorded state.');
      setTicket(null); onTaskChanged?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task execution failed.');
      setStatus('Task did not complete successfully.');
      onTaskChanged?.();
    } finally { setBusy(false); setRunning(false); }
  };

  return (
    <section className="mt-5 rounded-xl border border-cyan-900/60 bg-[#0E1218] p-4" aria-labelledby="jinky-task-planner-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="jinky-task-planner-title" className="text-sm font-semibold text-slate-100">Jinky Task Planner</h2>
          <p className="mt-1 text-xs text-slate-400">Turn a multi-step request into a capability-checked plan, then approve and run it here. Planning never executes.</p>
        </div>
        <span className="rounded border border-cyan-800 px-2 py-1 text-[10px] text-cyan-300">Local task orchestration</span>
      </div>
      <textarea value={brief} onChange={event => setBrief(event.target.value)} rows={3} maxLength={6000}
        disabled={busy || running} placeholder="Describe the complete outcome you want Jinky to deliver…"
        className="mt-3 w-full resize-y rounded-lg border border-slate-700 bg-[#090D12] p-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-600 focus:outline-none" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void plan()} disabled={!brief.trim() || busy || running}
          className="rounded-md bg-cyan-700 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-600 disabled:opacity-40">
          {busy ? 'Working…' : 'Build task plan'}
        </button>
        {proposal?.preview && !ticket && <button type="button" onClick={() => void prepare()} disabled={busy || running}
          className="rounded-md border border-cyan-700 px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-950/50 disabled:opacity-40">Prepare approval</button>}
        {ticket && <button type="button" onClick={() => void decide(false)} disabled={busy || running}
          className="rounded-md border border-slate-600 px-3 py-2 text-xs text-slate-300 disabled:opacity-40">Decline</button>}
        {ticket && <button type="button" onClick={() => void decide(true)} disabled={busy || running}
          className="rounded-md bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40">Approve & run</button>}
        {running && <span className="text-xs text-amber-300">Execution in progress…</span>}
      </div>
      {status && <p className="mt-3 text-xs text-cyan-200" role="status">{status}</p>}
      {error && <p className="mt-2 text-xs text-red-300" role="alert">{error}</p>}
      {proposal?.plannerWarning && <p className="mt-2 text-[10px] text-amber-300">Planner note: {proposal.plannerWarning}</p>}
      {proposal?.preview && (
        <div className="mt-3 rounded-lg border border-slate-800 bg-[#090D12] p-3">
          <div className="text-xs font-semibold text-slate-100">{proposal.preview.plan.summary}</div>
          <ol className="mt-2 space-y-2">
            {proposal.preview.plan.nodes.map((node, index) => {
              const readiness = proposal.nodeReadiness?.find(item => item.nodeId === node.id);
              return <li key={node.id} className="rounded border border-slate-800 p-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-200">{index + 1}. {node.purpose || node.capabilityId}</span>
                  <span className={'text-[10px] ' + (readiness?.health === 'available' ? 'text-emerald-300' : readiness?.health === 'unavailable' ? 'text-red-300' : 'text-amber-300')}>{readiness?.health ?? 'health unknown'}</span>
                </div>
                <div className="mt-1 break-all text-[10px] text-slate-500">{node.capabilityId} · {node.operation} · {readiness?.permission ?? 'permission unreported'}</div>
                {node.dependsOn.length > 0 && <div className="mt-1 text-[10px] text-slate-500">Depends on: {node.dependsOn.join(', ')}</div>}
                {readiness && !readiness.executorRegistered && <div className="mt-1 text-[10px] text-red-300">No registered executor.</div>}
              </li>;
            })}
          </ol>
          <p className="mt-2 text-[10px] text-slate-500">Planner: {proposal.plannerSource ?? 'unknown'} · {proposal.preview.executionOrder.length} ordered steps · {proposal.preview.approvalsRequired.length} explicit node approval(s) required.</p>
          {ticket?.expiresAt && <p className="mt-1 text-[10px] text-amber-300">One-use approval expires: {new Date(ticket.expiresAt).toLocaleString()}</p>}
        </div>
      )}
      {events.length > 0 && <div className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-800 bg-[#090D12] p-3" aria-live="polite">
        {events.map((event, index) => <p key={index} className="text-[10px] text-slate-300">{event}</p>)}
      </div>}
    </section>
  );
}
