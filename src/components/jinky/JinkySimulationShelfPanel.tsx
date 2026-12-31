import React from 'react';
import { Archive, Play, Trash2 } from 'lucide-react';
import type { JinkySavedSimulation } from '../../utils/jinkySimulationShelf';

export function JinkySimulationShelfPanel({
  items,
  onOpen,
  onDelete,
}: {
  items: JinkySavedSimulation[];
  onOpen: (item: JinkySavedSimulation) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <section className="mt-5 rounded-xl border border-slate-800 bg-[#0E1218] p-4" aria-labelledby="jinky-simulation-shelf-title">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 id="jinky-simulation-shelf-title" className="text-sm font-semibold text-slate-100">Simulation shelf</h2>
          <p className="mt-1 text-xs text-slate-500">Saved local previews reopen without regeneration. Runtime state is restored only when a preview registers a compatible save/restore adapter; otherwise the shelf retains its HTML.</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-400"><Archive className="h-3 w-3" /> {items.length}/12</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">No saved simulations yet. Use Save to shelf from a live preview.</p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {items.map(item => (
            <div key={item.id} className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090D12] p-3">
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-slate-200">{item.title}</div>
                <div className="mt-1 text-[10px] text-slate-500">{item.kindLabel} · {item.characterCount.toLocaleString()} chars · {new Date(item.savedAt).toLocaleDateString()}</div>
                {item.runtimeState !== undefined && <div className="mt-1 text-[10px] text-emerald-300">Session state saved{item.runtimeStateSavedAt ? ' · ' + new Date(item.runtimeStateSavedAt).toLocaleString() : ''}</div>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={() => onOpen(item)} className="inline-flex items-center gap-1 rounded bg-cyan-800 px-2 py-1.5 text-[10px] font-semibold text-white hover:bg-cyan-700"><Play className="h-3 w-3" /> Open</button>
                <button type="button" onClick={() => onDelete(item.id)} aria-label={'Delete ' + item.title} title="Remove from shelf" className="rounded border border-slate-700 p-1.5 text-slate-400 hover:text-red-300"><Trash2 className="h-3 w-3" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
