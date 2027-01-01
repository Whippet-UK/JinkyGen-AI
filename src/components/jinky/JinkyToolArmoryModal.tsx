import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Pause,
  Play,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  TOOL_ARMORY_CATEGORIES,
  TOOL_ARMORY_ENTRIES,
  filterArmoryTools,
  filterCustomArmoryTools,
  getArmoryEntryStatus,
  isLoopbackMcpUrl,
  loadArmoryPausedIds,
  loadCustomArmoryTools,
  saveArmoryPausedIds,
  saveCustomArmoryTools,
  type CustomArmoryTool,
  type ToolArmoryActionTarget,
  type ToolArmoryCategory,
  type ToolArmoryDisplayStatus,
  type ToolArmoryEntry,
  type ToolArmoryFilterMode,
} from '../../data/toolArmoryCatalog';

export interface JinkyToolArmoryModalProps {
  open: boolean;
  onClose: () => void;
  workspaceConnected: boolean;
  onOpenBuiltIn: (target: ToolArmoryActionTarget) => void;
  onActivity?: (action: string, detail: string, tone?: 'normal' | 'success' | 'error') => void;
}

const TOOL_ICON_CLASSES: Record<string, string> = {
  gmail: 'bg-white text-red-500',
  'google-calendar': 'bg-white text-blue-600',
  'google-drive': 'bg-white text-emerald-600',
  'local-gguf': 'bg-slate-800 text-orange-400',
  'second-brain-3d': 'bg-cyan-950 text-cyan-300',
  'blender-mcp': 'bg-amber-950 text-amber-400',
  'sd-webui-forge': 'bg-purple-950 text-purple-300',
  comfyui: 'bg-slate-900 text-sky-400',
  'unified-audiodeck': 'bg-blue-950 text-blue-400',
  'voice-generator': 'bg-indigo-950 text-indigo-300',
  'music-studio': 'bg-pink-950 text-pink-300',
  'c2c-ue59': 'bg-zinc-900 text-zinc-200',
  'local-knowledge-rag': 'bg-emerald-950 text-emerald-300',
  'local-docx-invoices': 'bg-blue-950 text-blue-300',
  streaminject: 'bg-red-950 text-red-400',
  'cua-agent': 'bg-fuchsia-950 text-fuchsia-300',
  'local-mcp-adapter': 'bg-slate-900 text-sky-300',
  'repair-loop': 'bg-amber-950 text-amber-300',
  canva: 'bg-cyan-500 text-white',
  github: 'bg-zinc-900 text-white',
  notion: 'bg-white text-slate-900',
  'google-sheets': 'bg-white text-emerald-600',
  'google-docs': 'bg-white text-blue-500',
  zapier: 'bg-orange-600 text-white',
  figma: 'bg-white text-orange-500',
  webflow: 'bg-blue-600 text-white',
  wix: 'bg-white text-slate-950',
  airtable: 'bg-white text-sky-500',
  monday: 'bg-indigo-950 text-rose-400',
  clickup: 'bg-white text-violet-500',
  dropbox: 'bg-white text-blue-600',
  vercel: 'bg-white text-black',
  netlify: 'bg-white text-teal-500',
  cloudinary: 'bg-white text-indigo-600',
  linear: 'bg-white text-indigo-500',
  paypal: 'bg-white text-blue-900',
  square: 'bg-white text-slate-900',
  stripe: 'bg-white text-indigo-500',
  'hugging-face': 'bg-yellow-400 text-slate-950',
  'cloudflare-docs': 'bg-white text-orange-500',
  'tavily-search': 'bg-sky-950 text-sky-300',
  slack: 'bg-white text-fuchsia-900',
  discord: 'bg-indigo-500 text-white',
  trello: 'bg-sky-700 text-white',
  youtube: 'bg-red-600 text-white',
  'obs-studio': 'bg-slate-900 text-slate-200',
  twitch: 'bg-violet-600 text-white',
  spotify: 'bg-emerald-500 text-slate-950',
  openweather: 'bg-sky-500 text-white',
  'home-assistant': 'bg-sky-400 text-white',
  'email-marketing-brevo': 'bg-emerald-700 text-white',
};

const QUICK_FILTERS: readonly ToolArmoryFilterMode[] = [
  'All',
  'Connected',
  'Built-in',
  'Recommended',
  ...TOOL_ARMORY_CATEGORIES,
];

function statusPillClasses(status: ToolArmoryDisplayStatus): string {
  if (status === 'connected') {
    return 'border-amber-400/70 bg-amber-500/15 text-amber-300';
  }
  if (status === 'built-in') {
    return 'border-cyan-500/50 bg-cyan-500/10 text-cyan-200';
  }
  if (status === 'paused') {
    return 'border-amber-500/40 bg-amber-500/10 text-amber-200';
  }
  if (status === 'configured') {
    return 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200';
  }
  return 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500';
}

export const JinkyToolArmoryModal: React.FC<JinkyToolArmoryModalProps> = ({
  open,
  onClose,
  workspaceConnected,
  onOpenBuiltIn,
  onActivity,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ToolArmoryFilterMode>('All');
  const [selectedTool, setSelectedTool] = useState<ToolArmoryEntry | null>(null);
  const [selectedCustomTool, setSelectedCustomTool] = useState<CustomArmoryTool | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [customTools, setCustomTools] = useState<CustomArmoryTool[]>(() => loadCustomArmoryTools());
  const [pausedIds, setPausedIds] = useState<string[]>(() => loadArmoryPausedIds());

  // Add custom MCP tool form fields
  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftMcpUrl, setDraftMcpUrl] = useState('');
  const [draftCategory, setDraftCategory] = useState<ToolArmoryCategory>('AI & MCP');
  const [draftNote, setDraftNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    saveCustomArmoryTools(customTools);
  }, [customTools]);

  useEffect(() => {
    saveArmoryPausedIds(pausedIds);
  }, [pausedIds]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedTool || selectedCustomTool || showAddForm) {
          setSelectedTool(null);
          setSelectedCustomTool(null);
          setShowAddForm(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, selectedTool, selectedCustomTool, showAddForm]);

  const pausedSet = useMemo(() => new Set(pausedIds), [pausedIds]);

  const liveCount = useMemo(
    () => TOOL_ARMORY_ENTRIES.filter((entry) => getArmoryEntryStatus(entry, { workspaceConnected, pausedIds: pausedSet }) === 'connected').length,
    [workspaceConnected, pausedSet],
  );

  const builtInCount = useMemo(
    () => TOOL_ARMORY_ENTRIES.filter((entry) => entry.builtIn).length,
    [],
  );

  const filteredTools = useMemo(
    () => filterArmoryTools(TOOL_ARMORY_ENTRIES, {
      query,
      filter,
      workspaceConnected,
      pausedIds: pausedSet,
    }),
    [query, filter, workspaceConnected, pausedSet],
  );

  const filteredCustomTools = useMemo(
    () => filterCustomArmoryTools(customTools, query, filter),
    [customTools, query, filter],
  );

  const togglePaused = (toolId: string, toolName: string) => {
    setPausedIds((current) => {
      const exists = current.includes(toolId);
      const next = exists ? current.filter((id) => id !== toolId) : [...current, toolId];
      onActivity?.('Tool Armory updated', `${exists ? 'Resumed' : 'Paused'} ${toolName}`, 'normal');
      return next;
    });
  };

  const toggleCustomPaused = (toolId: string) => {
    setCustomTools((current) => current.map((item) => (
      item.id === toolId ? { ...item, paused: !item.paused } : item
    )));
    setSelectedCustomTool((current) => (current && current.id === toolId ? { ...current, paused: !current.paused } : current));
  };

  const handleDeleteCustom = (toolId: string, name: string) => {
    setCustomTools((current) => current.filter((item) => item.id !== toolId));
    setSelectedCustomTool(null);
    onActivity?.('Custom tool removed', name, 'normal');
  };

  const handleAddCustomSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const name = draftName.trim();
    const mcpUrl = draftMcpUrl.trim();
    if (!name) {
      setFormError('Enter a tool name before saving.');
      return;
    }
    if (!mcpUrl) {
      setFormError('Enter an MCP URL (for example http://127.0.0.1:8765/mcp).');
      return;
    }
    try {
      const parsed = new URL(mcpUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setFormError('MCP URL must start with http:// or https://.');
        return;
      }
    } catch {
      setFormError('Enter a valid URL starting with http:// or https://.');
      return;
    }

    const newTool: CustomArmoryTool = {
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.slice(0, 80),
      description: draftDescription.trim().slice(0, 220) || 'Custom MCP tool bookmark & setup note saved locally.',
      mcpUrl: mcpUrl.slice(0, 300),
      category: draftCategory,
      setupNote: draftNote.trim().slice(0, 500) || undefined,
      paused: false,
      createdAt: new Date().toISOString(),
    };
    setCustomTools((current) => [newTool, ...current]);
    setDraftName('');
    setDraftDescription('');
    setDraftMcpUrl('');
    setDraftCategory('AI & MCP');
    setDraftNote('');
    setFormError(null);
    setShowAddForm(false);
    setSelectedCustomTool(newTool);
    onActivity?.('Custom tool saved', `${newTool.name} (local bookmark)`, 'success');
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setQuery(searchInput);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tool Armory"
        onClick={(event) => event.stopPropagation()}
        className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0A0E14] text-slate-100 shadow-2xl"
      >
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/90 bg-[#0D1118] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="font-serif text-2xl font-semibold tracking-tight text-white">Tool armory</h2>
              <span className="text-xs text-slate-400">
                {liveCount} connected · {builtInCount} built-in local · {customTools.length} custom
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Everything Jinky can reach or guide you to configure — click any card for exact step-by-step setup instructions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Tool Armory"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            <span>close</span>
          </button>
        </header>

        {/* Search & Filter Controls */}
        <div className="space-y-3 border-b border-slate-800/80 bg-[#0B0F16] px-5 py-3.5">
          <form onSubmit={handleSearchSubmit} className="flex gap-2.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchInput}
                onChange={(event) => {
                  setSearchInput(event.target.value);
                  setQuery(event.target.value);
                }}
                placeholder="Search for new tools... (airtable, email marketing, weather, blender, mcp)"
                aria-label="Search Tool Armory"
                className="w-full rounded-lg border border-slate-700/80 bg-[#141922] py-2 pl-10 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-white px-5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-200"
            >
              search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_FILTERS.map((mode) => {
              const active = filter === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilter(mode)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-[#111620] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Card Grid */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-[11px] font-semibold tracking-[0.14em] text-slate-400 uppercase">
                Connect directly ({filteredTools.length + filteredCustomTools.length})
              </div>
              <div className="text-[11px] text-slate-500">
                Statuses are live/honest — tools needing keys or scopes show setup instructions, never fake connected.
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {filteredTools.map((entry) => {
                const status = getArmoryEntryStatus(entry, { workspaceConnected, pausedIds: pausedSet });
                const isSelected = selectedTool?.id === entry.id;
                const borderClass = isSelected
                  ? 'border-amber-400/80 ring-1 ring-amber-400/40'
                  : status === 'connected'
                    ? 'border-amber-500/40 hover:border-amber-400/70'
                    : status === 'built-in'
                      ? 'border-cyan-800/60 hover:border-cyan-500/60'
                      : 'border-slate-800 hover:border-slate-600';
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setSelectedCustomTool(null);
                      setSelectedTool(entry);
                    }}
                    className={`group flex min-h-[104px] w-full items-start gap-3 rounded-xl border bg-[#11151D] p-3.5 text-left transition-colors ${borderClass}`}
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold shadow-sm ${
                        TOOL_ICON_CLASSES[entry.id] ?? 'bg-slate-800 text-slate-100'
                      }`}
                    >
                      {entry.badgeText}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-white group-hover:text-amber-200">
                              {entry.name}
                            </span>
                            {entry.recommended && (
                              <Sparkles className="h-3 w-3 shrink-0 text-amber-400" aria-label="Recommended" />
                            )}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${statusPillClasses(status)}`}
                        >
                          {status === 'connected' && <Check className="h-2.5 w-2.5" />}
                          {status === 'connected' && 'connected'}
                          {status === 'built-in' && 'built-in'}
                          {status === 'paused' && 'paused'}
                          {status === 'setup' && <Plus className="h-3 w-3" />}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {entry.shortDescription}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-500">
                        <span>{entry.category}</span>
                        {entry.requiredEnvOrKey && (
                          <span className="truncate font-mono text-slate-400">{entry.requiredEnvOrKey}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Custom saved MCP tools */}
              {filteredCustomTools.map((tool) => {
                const isSelected = selectedCustomTool?.id === tool.id;
                const status: ToolArmoryDisplayStatus = tool.paused ? 'paused' : 'configured';
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setSelectedTool(null);
                      setSelectedCustomTool(tool);
                    }}
                    className={`flex min-h-[104px] w-full items-start gap-3 rounded-xl border bg-[#11151D] p-3.5 text-left transition-colors ${
                      isSelected ? 'border-amber-400/80 ring-1 ring-amber-400/40' : 'border-emerald-900/60 hover:border-emerald-600/70'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-950 text-xs font-bold text-emerald-300">
                      <Wrench className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-white">{tool.name}</span>
                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${statusPillClasses(status)}`}>
                          {tool.paused ? 'paused' : 'saved'}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">{tool.description}</p>
                      <div className="mt-1.5 truncate font-mono text-[10px] text-slate-500">{tool.mcpUrl}</div>
                    </div>
                  </button>
                );
              })}

              {/* Dashed "+ Add your own tool (any MCP URL)" card matching screenshot */}
              <button
                type="button"
                onClick={() => {
                  setSelectedTool(null);
                  setSelectedCustomTool(null);
                  setShowAddForm(true);
                  setFormError(null);
                }}
                className="flex min-h-[104px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-amber-500/60 bg-amber-500/[0.04] p-4 text-center transition-colors hover:border-amber-400 hover:bg-amber-500/10"
              >
                <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                  <Plus className="h-4 w-4" />
                  <span>Add your own tool</span>
                  <span className="text-xs font-normal text-slate-400">(any MCP URL)</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Save custom loopback or remote MCP endpoints & setup notes locally
                </span>
              </button>
            </div>

            {filteredTools.length === 0 && filteredCustomTools.length === 0 && (
              <div className="mt-6 rounded-xl border border-slate-800 bg-[#0F131A] p-6 text-center text-sm text-slate-400">
                No tools match <span className="font-semibold text-slate-200">"{query}"</span> in <span className="font-semibold text-slate-200">{filter}</span>.
                Try clearing the filter or click <span className="text-amber-300">+ Add your own tool</span>.
              </div>
            )}
          </div>

          {/* Right Setup & Details Drawer (shown when a tool or Add form is active) */}
          {(selectedTool || selectedCustomTool || showAddForm) && (
            <aside
              aria-label="Tool setup instructions"
              className="flex w-full max-w-sm shrink-0 flex-col border-l border-slate-800 bg-[#0D1118] overflow-y-auto"
            >
              {showAddForm && (
                <form onSubmit={handleAddCustomSubmit} className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-white">Add custom MCP tool</h3>
                      <p className="mt-0.5 text-xs text-slate-400">Saved locally in this browser. Never fakes a live connection.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      aria-label="Close add tool form"
                      className="rounded-md border border-slate-700 p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {formError && (
                    <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      {formError}
                    </div>
                  )}

                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">Tool name</span>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="e.g., Local SQLite MCP"
                      className="w-full rounded-lg border border-slate-700 bg-[#141922] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">MCP URL</span>
                    <input
                      type="text"
                      value={draftMcpUrl}
                      onChange={(e) => setDraftMcpUrl(e.target.value)}
                      placeholder="http://127.0.0.1:8765/mcp"
                      className="w-full rounded-lg border border-slate-700 bg-[#141922] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">Category</span>
                    <select
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value as ToolArmoryCategory)}
                      className="w-full rounded-lg border border-slate-700 bg-[#141922] px-3 py-2 text-xs text-white focus:border-amber-400/70 focus:outline-none"
                    >
                      {TOOL_ARMORY_CATEGORIES.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">Short description</span>
                    <textarea
                      rows={2}
                      value={draftDescription}
                      onChange={(e) => setDraftDescription(e.target.value)}
                      placeholder="What does this tool let Jinky do?"
                      className="w-full rounded-lg border border-slate-700 bg-[#141922] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-300">Setup note (optional — no secrets!)</span>
                    <textarea
                      rows={3}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="Where to start this server, env var name, or port number. Never paste API keys."
                      className="w-full rounded-lg border border-slate-700 bg-[#141922] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                    />
                  </label>

                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-[11px] leading-relaxed text-amber-100/90">
                    JinkyGen AI's built-in MCP adapter enforces loopback-only (`127.0.0.1` / `localhost`) connections and per-tool allowlists. Remote URLs are saved here as reference bookmarks only.
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                    >
                      Save tool
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {selectedTool && (
                <div className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${TOOL_ICON_CLASSES[selectedTool.id] ?? 'bg-slate-800 text-white'}`}>
                        {selectedTool.badgeText}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-white">{selectedTool.name}</h3>
                        <p className="text-[11px] text-slate-400">{selectedTool.authLabel}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedTool(null)}
                      aria-label="Close tool details"
                      className="rounded-md border border-slate-700 p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{selectedTool.shortDescription}</p>

                  <div className="flex flex-wrap gap-2">
                    {selectedTool.builtInAction && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenBuiltIn(selectedTool.builtInAction!);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                      >
                        <span>{selectedTool.builtInActionLabel ?? 'Open in JinkyGen AI'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => togglePaused(selectedTool.id, selectedTool.name)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      {pausedSet.has(selectedTool.id) ? (
                        <>
                          <Play className="h-3 w-3 text-emerald-400" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3 text-amber-400" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                    {selectedTool.docsUrl && (
                      <a
                        href={selectedTool.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-sky-300 hover:bg-slate-800"
                      >
                        <span>Official docs</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {selectedTool.requiredEnvOrKey && (
                    <div className="rounded-lg border border-slate-800 bg-[#121720] px-3 py-2 text-[11px]">
                      <div className="text-slate-400">Server-side environment variable</div>
                      <div className="mt-0.5 font-mono font-semibold text-amber-200">{selectedTool.requiredEnvOrKey}</div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h4 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Step-by-step setup</h4>
                    <ol className="space-y-2 text-xs leading-relaxed text-slate-200">
                      {selectedTool.setupSteps.map((step, index) => (
                        <li key={index} className="flex gap-2.5 rounded-lg border border-slate-800/80 bg-[#11151D] p-2.5">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10px] font-bold text-amber-300">
                            {index + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {selectedTool.gotchas.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-semibold tracking-wider text-amber-300 uppercase">Important checks &amp; common fixes</h4>
                      <ul className="space-y-1.5 text-[11px] leading-relaxed text-slate-200">
                        {selectedTool.gotchas.map((item, index) => (
                          <li key={index} className="flex gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.05] p-2.5">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex items-start gap-2 rounded-lg border border-slate-700/80 bg-[#11151D] p-3 text-[11px] leading-relaxed text-slate-300">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <span>{selectedTool.securityNote}</span>
                  </div>
                </div>
              )}

              {selectedCustomTool && (
                <div className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-white">{selectedCustomTool.name}</h3>
                      <p className="text-[11px] text-slate-400">Custom MCP tool · {selectedCustomTool.category}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCustomTool(null)}
                      aria-label="Close custom tool details"
                      className="rounded-md border border-slate-700 p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{selectedCustomTool.description}</p>

                  <div className="rounded-lg border border-slate-800 bg-[#121720] px-3 py-2 text-[11px]">
                    <div className="text-slate-400">Saved MCP endpoint</div>
                    <div className="mt-0.5 break-all font-mono text-sky-300">{selectedCustomTool.mcpUrl}</div>
                    <div className="mt-1.5 text-[10px] text-slate-400">
                      {isLoopbackMcpUrl(selectedCustomTool.mcpUrl)
                        ? 'Loopback address — eligible to register and allowlist inside Jinky\'s MCP panel.'
                        : 'Remote address — stored as a reference bookmark only. JinkyGen AI\'s MCP adapter allows loopback addresses only.'}
                    </div>
                  </div>

                  {selectedCustomTool.setupNote && (
                    <div className="space-y-1">
                      <h4 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Setup note</h4>
                      <p className="rounded-lg border border-slate-800 bg-[#11151D] p-2.5 text-xs text-slate-200 whitespace-pre-wrap">
                        {selectedCustomTool.setupNote}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {isLoopbackMcpUrl(selectedCustomTool.mcpUrl) && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenBuiltIn('mcp');
                          onClose();
                        }}
                        className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                      >
                        Open MCP Panel
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleCustomPaused(selectedCustomTool.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      {selectedCustomTool.paused ? <Play className="h-3 w-3 text-emerald-400" /> : <Pause className="h-3 w-3 text-amber-400" />}
                      <span>{selectedCustomTool.paused ? 'Resume' : 'Pause'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustom(selectedCustomTool.id, selectedCustomTool.name)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
};
