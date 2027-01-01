import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeJinkySimulationActionCatalog, validateJinkySimulationActionArguments } from '../../utils/jinkySimulationActions';
import { AppWindow, Archive, Check, Code, Copy, Download, Eye, Maximize2, Minimize2, PanelBottom, PanelRight, RotateCcw, X } from 'lucide-react';

export interface PreviewArtifact {
  html: string;
  kindLabel: string;
  characterCount: number;
  externalUrl?: string;
}

export interface PreviewCommand {
  id: string;
  type: 'solve-puzzle' | 'stop-solve' | 'shuffle-puzzle';
  pieceCount?: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function extractPreviewArtifact(content: string): PreviewArtifact | null {
  if (!content.trim()) return null;

  const fenceRegex = /```([a-zA-Z0-9_-]*)[ \t]*\r?\n([\s\S]*?)```/g;
  const htmlDocs: string[] = [];
  const htmlFragments: string[] = [];
  const svgBlocks: string[] = [];
  const cssBlocks: string[] = [];
  const jsBlocks: string[] = [];

  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(content)) !== null) {
    const lang = match[1].trim().toLowerCase();
    const code = match[2].trim();
    if (!code) continue;

    const looksLikeHtmlDoc = /<!doctype\s+html|<html[\s>]/i.test(code);
    const looksLikeHtmlFragment = /<(?:div|main|section|header|footer|form|button|input|table|canvas|h[1-6]|p|ul|ol|style|script)\b/i.test(code);
    const looksLikeSvg = /^<svg[\s>]/i.test(code) && /<\/svg>\s*$/i.test(code);

    if (lang === 'html' || lang === 'htm' || (!lang && looksLikeHtmlDoc)) {
      if (looksLikeHtmlDoc) htmlDocs.push(code);
      else htmlFragments.push(code);
    } else if (lang === 'svg' || (!lang && looksLikeSvg)) {
      svgBlocks.push(code);
    } else if (lang === 'css') {
      cssBlocks.push(code);
    } else if (lang === 'js' || lang === 'javascript') {
      jsBlocks.push(code);
    } else if (!lang && looksLikeHtmlFragment) {
      htmlFragments.push(code);
    }
  }

  if (htmlDocs.length > 0) {
    const bestDoc = htmlDocs.reduce((longest, current) => current.length >= longest.length ? current : longest, '');
    return {
      html: bestDoc,
      kindLabel: 'Single-file HTML',
      characterCount: bestDoc.length,
    };
  }

  if (htmlFragments.length > 0 || (cssBlocks.length > 0 && jsBlocks.length > 0)) {
    const styleBlock = cssBlocks.length > 0 ? `<style>\n${cssBlocks.join('\n\n')}\n</style>\n` : '';
    const bodyBlock = htmlFragments.join('\n');
    const scriptBlock = jsBlocks.length > 0
      ? `\n<script>\n${jsBlocks.join('\n\n').replace(/<\/script>/gi, '<\/script>')}\n</script>`
      : '';
    const combined = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n<title>Jinky Preview</title>\n${styleBlock}</head>\n<body>\n${bodyBlock}${scriptBlock}\n</body>\n</html>`;
    return {
      html: combined,
      kindLabel: cssBlocks.length > 0 || jsBlocks.length > 0 ? 'HTML + CSS/JS' : 'HTML fragment',
      characterCount: combined.length,
    };
  }

  if (svgBlocks.length > 0) {
    const svgDoc = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<style>html,body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0A0C10;color:#E2E8F0;}</style>\n</head>\n<body>\n${svgBlocks.join('\n')}\n</body>\n</html>`;
    return {
      html: svgDoc,
      kindLabel: 'SVG graphic',
      characterCount: svgDoc.length,
    };
  }

  const rawDocMatch = content.match(/(?:<!doctype\s+html[\s\S]*?<\/html>|<html[\s\S]*?<\/html>)/i);
  if (rawDocMatch) {
    const rawHtml = rawDocMatch[0].trim();
    return {
      html: rawHtml,
      kindLabel: 'HTML document',
      characterCount: rawHtml.length,
    };
  }

  // Some local models emit a complete HTML fragment without Markdown fences.
  // Accept only clearly markup-led content; ordinary prose and JSX/TSX are not treated as runnable HTML.
  const rawFragment = content.trim();
  if (/^<(?:main|div|section|header|footer|form|button|input|table|canvas|h[1-6]|p|ul|ol|style|script)\b/i.test(rawFragment) &&
      /<\/(?:main|div|section|header|footer|form|button|table|canvas|h[1-6]|p|ul|ol|style|script)>/i.test(rawFragment)) {
    const wrapped = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="UTF-8" />\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />\n<title>Jinky Preview</title>\n</head>\n<body>\n${rawFragment}\n</body>\n</html>`;
    return { html: wrapped, kindLabel: 'Unfenced HTML fragment', characterCount: wrapped.length };
  }

  return null;
}

export function buildSandboxedPreviewHtml(rawHtml: string, previewId: string): string {
  const safeId = escapeHtml(previewId);
  const helperScript = `<script data-panelforge-preview-shim="1">
(function(){
  var previewId = ${JSON.stringify(safeId)};
  function reportError(message) {
    try {
      window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, message: String(message) }, '*');
    } catch (_) {}
  }
  try {
    var probe = window.localStorage;
    probe.setItem('__pf_probe', '1');
    probe.removeItem('__pf_probe');
  } catch (err) {
    var mem = Object.create(null);
    var storageShim = {
      getItem: function(key) { return Object.prototype.hasOwnProperty.call(mem, String(key)) ? mem[String(key)] : null; },
      setItem: function(key, value) { mem[String(key)] = String(value); },
      removeItem: function(key) { delete mem[String(key)]; },
      clear: function() { mem = Object.create(null); },
      key: function(index) { var keys = Object.keys(mem); return index >= 0 && index < keys.length ? keys[index] : null; },
      get length() { return Object.keys(mem).length; }
    };
    try { Object.defineProperty(window, 'localStorage', { value: storageShim, configurable: true }); } catch (_) {}
    try { Object.defineProperty(window, 'sessionStorage', { value: storageShim, configurable: true }); } catch (_) {}
  }
  var actionHandlers = Object.create(null);
  var simulationStateAdapter = null;
  var pendingSimulationRestore = null;
  function publishActions() {
    var actions = Object.keys(actionHandlers).map(function(id) { return actionHandlers[id].metadata; });
    window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-actions', actions: actions }, '*');
  }
  window.addEventListener('message', function(event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || data.previewId !== previewId) return;
    if (data.source === 'panelforge-jinky-parent' && data.type === 'request-simulation-actions') {
      publishActions();
      window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-adapter', available: Boolean(simulationStateAdapter) }, '*');
      return;
    }
    if (data.source === 'panelforge-jinky-parent' && data.type === 'request-simulation-state-save') {
      if (!simulationStateAdapter) {
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-save-result', requestId: data.requestId, ok: false, error: 'This simulation has not registered a session-state save adapter.' }, '*');
        return;
      }
      try {
        Promise.resolve(simulationStateAdapter.save()).then(function(state) {
          var stateJson = JSON.stringify(state);
          if (typeof stateJson !== 'string' || stateJson.length > 12000) throw new Error('Session state must serialize to 12,000 characters or fewer.');
          window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-save-result', requestId: data.requestId, ok: true, state: JSON.parse(stateJson) }, '*');
        }).catch(function(err) {
          window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-save-result', requestId: data.requestId, ok: false, error: String(err && err.message ? err.message : err).slice(0, 500) }, '*');
        });
      } catch (err) {
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-save-result', requestId: data.requestId, ok: false, error: String(err && err.message ? err.message : err).slice(0, 500) }, '*');
      }
      return;
    }
    if (data.source === 'panelforge-jinky-parent' && data.type === 'restore-simulation-state') {
      try {
        var restoreJson = JSON.stringify(data.state);
        if (typeof restoreJson !== 'string' || restoreJson.length > 12000) throw new Error('Saved session state exceeds 12,000 characters.');
        var restoreState = JSON.parse(restoreJson);
        var restoreRequestId = typeof data.requestId === 'string' ? data.requestId : 'shelf-restore';
        if (!simulationStateAdapter) {
          pendingSimulationRestore = { state: restoreState, requestId: restoreRequestId };
        } else {
          applySimulationRestore(restoreState, restoreRequestId);
        }
      } catch (err) {
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-restore-result', requestId: data.requestId, ok: false, error: String(err && err.message ? err.message : err).slice(0, 500) }, '*');
      }
      return;
    }
    if (data.source !== 'panelforge-jinky-command') return;
    if (typeof data.commandId !== 'string' || typeof data.actionId !== 'string') return;
    var entry = actionHandlers[data.actionId];
    if (!entry) return;
    try {
      var payloadJson = JSON.stringify(data.payload);
      if (typeof payloadJson !== 'string' || payloadJson.length > 4000) throw new Error('Command arguments exceed 4,000 characters.');
      Promise.resolve(entry.handler(JSON.parse(payloadJson))).then(function(result) {
        var resultJson = JSON.stringify(result === undefined ? { ok: true } : result);
        if (typeof resultJson !== 'string' || resultJson.length > 4000) throw new Error('Action result exceeds 4,000 characters.');
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-command-result', commandId: data.commandId, ok: true, result: JSON.parse(resultJson) }, '*');
      }).catch(function(err) {
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-command-result', commandId: data.commandId, ok: false, error: String(err && err.message ? err.message : err).slice(0, 500) }, '*');
      });
    } catch (err) {
      window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-command-result', commandId: data.commandId, ok: false, error: String(err && err.message ? err.message : err).slice(0, 500) }, '*');
    }
  });
  window.PanelForgeJinky = {
    reportState: function(state) {
      try {
        var json = JSON.stringify(state);
        if (typeof json !== 'string' || json.length > 12000) throw new Error('Simulation state must serialize to 12,000 characters or fewer.');
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state', state: JSON.parse(json) }, '*');
      } catch (err) { reportError('Simulation state was not shared: ' + (err && err.message ? err.message : String(err))); }
    },
    registerAction: function(id, description, handler, argumentSchema) {
      if (typeof id !== 'string' || !/^[a-z][a-z0-9._-]{0,63}$/.test(id)) throw new Error('Action id must be a lowercase identifier.');
      if (typeof description !== 'string' || !description.trim() || description.length > 120) throw new Error('Action description must be 1–120 characters.');
      if (typeof handler !== 'function') throw new Error('Action handler must be a function.');
      if (!actionHandlers[id] && Object.keys(actionHandlers).length >= 20) throw new Error('A preview may register at most 20 actions.');
      var metadata = { id: id, description: description.trim() };
      if (argumentSchema !== undefined) {
        if (!argumentSchema || typeof argumentSchema !== 'object' || Array.isArray(argumentSchema) || argumentSchema.type !== 'object') throw new Error('Action argument schema must describe a JSON object.');
        var schemaJson = JSON.stringify(argumentSchema);
        if (typeof schemaJson !== 'string' || schemaJson.length > 2000) throw new Error('Action argument schema must be 2,000 characters or fewer.');
        metadata.argumentSchema = JSON.parse(schemaJson);
      }
      actionHandlers[id] = { metadata: metadata, handler: handler };
      publishActions();
      return function() { delete actionHandlers[id]; publishActions(); };
    },
    registerStateAdapter: function(save, restore) {
      if (typeof save !== 'function' || typeof restore !== 'function') throw new Error('Session state adapter requires save and restore functions.');
      simulationStateAdapter = { save: save, restore: restore };
      window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-adapter', available: true }, '*');
      if (pendingSimulationRestore) {
        var pending = pendingSimulationRestore;
        pendingSimulationRestore = null;
        applySimulationRestore(pending.state, pending.requestId);
      }
      return function() {
        if (simulationStateAdapter && simulationStateAdapter.save === save && simulationStateAdapter.restore === restore) {
          simulationStateAdapter = null;
          window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-adapter', available: false }, '*');
        }
      };
    }
  };
  function applySimulationRestore(state, requestId) {
    if (!simulationStateAdapter) {
      pendingSimulationRestore = { state: state, requestId: requestId };
      return;
    }
    try {
      Promise.resolve(simulationStateAdapter.restore(state)).then(function(result) {
        var resultJson = JSON.stringify(result === undefined ? { restored: true } : result);
        if (typeof resultJson !== 'string' || resultJson.length > 4000) throw new Error('Restore result exceeds 4,000 characters.');
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-restore-result', requestId: requestId, ok: true, result: JSON.parse(resultJson) }, '*');
      }).catch(function(err) {
        window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-restore-result', requestId: requestId, ok: false, error: String(err && err.message ? err.message : err).slice(0, 500) }, '*');
      });
    } catch (err) {
      window.parent.postMessage({ source: 'panelforge-jinky-preview', previewId: previewId, type: 'simulation-state-restore-result', requestId: requestId, ok: false, error: String(err && err.message ? err.message : err).slice(0, 500) }, '*');
    }
  }
  window.addEventListener('error', function(event) {
    var msg = event && event.message ? event.message : 'Uncaught script error';
    if (event && typeof event.lineno === 'number' && event.lineno > 0) msg += ' (line ' + event.lineno + ')';
    reportError(msg);
  });
  window.addEventListener('unhandledrejection', function(event) {
    var reason = event && event.reason ? (event.reason.message || String(event.reason)) : 'Unhandled promise rejection';
    reportError(reason);
  });
  var origConsoleError = console.error;
  console.error = function() {
    try {
      var text = Array.prototype.slice.call(arguments).map(function(arg) { return typeof arg === 'string' ? arg : String(arg); }).join(' ');
      if (text) reportError(text);
    } catch (_) {}
    if (origConsoleError) return origConsoleError.apply(console, arguments);
  };
})();
</script>`;

  if (/<head[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<head([^>]*)>/i, '<head$1>\n' + helperScript);
  }
  if (/<html[^>]*>/i.test(rawHtml)) {
    return rawHtml.replace(/<html([^>]*)>/i, '<html$1>\n<head>' + helperScript + '</head>');
  }
  return helperScript + '\n' + rawHtml;
}

interface JinkyCodePreviewPanelProps {
  artifact: PreviewArtifact;
  previewId: string;
  autoPreview: boolean;
  onAutoPreviewChange: (enabled: boolean) => void;
  dockMode: 'right' | 'bottom';
  onDockModeChange: (mode: 'right' | 'bottom') => void;
  heightPx: number;
  onHeightChange: (height: number) => void;
  isParentResizing?: boolean;
  canFixWithJinky?: boolean;
  onAskJinkyToFix?: (errors: string[]) => void;
  onClose: () => void;
  onRuntimeState?: (state: unknown) => void;
  onRuntimeStateSaved?: (state: unknown) => void;
  initialRuntimeState?: unknown;
  onSimulationActionsChange?: (previewId: string, actions: Array<{ id: string; description: string; argumentSchema?: Record<string, unknown> }>) => void;
  proposedAction?: { actionId: string; arguments: Record<string, unknown> } | null;
  onSaveToShelf?: (artifact: PreviewArtifact) => void;
  isSavedToShelf?: boolean;
  previewCommand?: PreviewCommand | null;
  isSolving?: boolean;
  onStopAction?: () => void;
}

export const JinkyCodePreviewPanel: React.FC<JinkyCodePreviewPanelProps> = ({
  artifact,
  previewId,
  autoPreview,
  onAutoPreviewChange,
  dockMode,
  onDockModeChange,
  heightPx,
  onHeightChange,
  isParentResizing = false,
  canFixWithJinky = false,
  onAskJinkyToFix,
  onClose,
  onRuntimeState,
  onRuntimeStateSaved,
  initialRuntimeState,
  onSimulationActionsChange,
  proposedAction = null,
  onSaveToShelf,
  isSavedToShelf = false,
  previewCommand = null,
  isSolving = false,
  onStopAction,
}) => {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [expanded, setExpanded] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const [runtimeErrors, setRuntimeErrors] = useState<string[]>([]);
  const [simulationActions, setSimulationActions] = useState<Array<{ id: string; description: string; argumentSchema?: Record<string, unknown> }>>([]);
  const [simulationArgs, setSimulationArgs] = useState<Record<string, string>>({});
  const [simulationResults, setSimulationResults] = useState<string[]>([]);
  const [stateAdapterAvailable, setStateAdapterAvailable] = useState(false);
  const [savingRuntimeState, setSavingRuntimeState] = useState(false);
  const stateSaveRequestRef = useRef<string | null>(null);
  const stateSaveTimeoutRef = useRef<number | null>(null);
  const restoreRequestSentRef = useRef<string | null>(null);
  const lastPreviewCommandIdRef = useRef<string | null>(null);
  const [resizingHeight, setResizingHeight] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const heightDragStartRef = useRef<{ y: number; startHeight: number } | null>(null);

  const sandboxedHtml = useMemo(
    () => buildSandboxedPreviewHtml(artifact.html, previewId + ':' + String(reloadNonce)),
    [artifact.html, previewId, reloadNonce],
  );

  const downloadUrl = useMemo(() => {
    const blob = new Blob([artifact.html], { type: 'text/html;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [artifact.html]);

  useEffect(() => () => URL.revokeObjectURL(downloadUrl), [downloadUrl]);

  useEffect(() => {
    setRuntimeErrors([]);
    setSimulationActions([]);
    setSimulationArgs({});
    setSimulationResults([]);
    setStateAdapterAvailable(false);
    setSavingRuntimeState(false);
    stateSaveRequestRef.current = null;
    restoreRequestSentRef.current = null;
    if (stateSaveTimeoutRef.current !== null) window.clearTimeout(stateSaveTimeoutRef.current);
    stateSaveTimeoutRef.current = null;
    onSimulationActionsChange?.(previewId, []);
  }, [previewId, reloadNonce, artifact.html, onSimulationActionsChange]);

  useEffect(() => () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    if (stateSaveTimeoutRef.current !== null) window.clearTimeout(stateSaveTimeoutRef.current);
  }, []);

  useEffect(() => {
    if (!previewCommand || previewCommand.id === lastPreviewCommandIdRef.current) return;
    if (viewMode !== 'preview') setViewMode('preview');
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    lastPreviewCommandIdRef.current = previewCommand.id;
    win.postMessage({
      source: 'panelforge-jinky-parent',
      type: previewCommand.type,
      pieceCount: previewCommand.pieceCount,
    }, '*');
  }, [previewCommand, viewMode]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  useEffect(() => {
    const expectedId = previewId + ':' + String(reloadNonce);
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as { source?: unknown; previewId?: unknown; message?: unknown; type?: unknown; state?: unknown; actions?: unknown; commandId?: unknown; requestId?: unknown; available?: unknown; ok?: unknown; result?: unknown; error?: unknown } | null;
      if (!data || data.source !== 'panelforge-jinky-preview' || data.previewId !== expectedId) return;
      if (data.type === 'simulation-state') {
        try {
          const serialized = JSON.stringify(data.state);
          if (!serialized || serialized.length > 12000) return;
          onRuntimeState?.(JSON.parse(serialized) as unknown);
        } catch { return; }
        return;
      }
      if (data.type === 'simulation-actions') {
        const catalogue = sanitizeJinkySimulationActionCatalog(data.actions);
        if (!catalogue.ok) {
          setSimulationActions([]);
          onSimulationActionsChange?.(previewId, []);
          return;
        }
        setSimulationActions(catalogue.actions);
        onSimulationActionsChange?.(previewId, catalogue.actions);
        return;
      }
      if (data.type === 'simulation-state-adapter') {
        const available = data.available === true;
        setStateAdapterAvailable(available);
        if (available && initialRuntimeState !== undefined && restoreRequestSentRef.current !== expectedId) {
          restoreRequestSentRef.current = expectedId;
          iframeRef.current?.contentWindow?.postMessage({
            source: 'panelforge-jinky-parent',
            type: 'restore-simulation-state',
            previewId: expectedId,
            requestId: 'shelf-restore-' + previewId,
            state: initialRuntimeState,
          }, '*');
        }
        return;
      }
      if (data.type === 'simulation-state-save-result') {
        if (typeof data.requestId !== 'string' || data.requestId !== stateSaveRequestRef.current) return;
        stateSaveRequestRef.current = null;
        if (stateSaveTimeoutRef.current !== null) window.clearTimeout(stateSaveTimeoutRef.current);
        stateSaveTimeoutRef.current = null;
        setSavingRuntimeState(false);
        if (data.ok === true) {
          try {
            const serialized = JSON.stringify(data.state);
            if (!serialized || serialized.length > 12000) throw new Error('Session state exceeds 12,000 characters.');
            onRuntimeStateSaved?.(JSON.parse(serialized) as unknown);
            setSimulationResults(current => [...current.slice(-7), 'Simulation session state saved to the local shelf.']);
          } catch (cause) {
            setSimulationResults(current => [...current.slice(-7), cause instanceof Error ? cause.message : 'Could not save session state.']);
          }
        } else {
          setSimulationResults(current => [...current.slice(-7), 'Session state save failed: ' + String(data.error ?? 'Unknown error').slice(0, 300)]);
        }
        return;
      }
      if (data.type === 'simulation-state-restore-result') {
        const detail = data.ok === true
          ? 'Saved simulation session state restored.'
          : 'Session state restore failed: ' + String(data.error ?? 'Unknown error').slice(0, 300);
        setSimulationResults(current => [...current.slice(-7), detail]);
        return;
      }
      if (data.type === 'simulation-command-result') {
        const detail = data.ok === true
          ? 'Simulation action completed: ' + String(data.commandId ?? '') + ' · ' + JSON.stringify(data.result ?? {}).slice(0, 300)
          : 'Simulation action failed: ' + String(data.error ?? 'Unknown error').slice(0, 300);
        setSimulationResults(current => [...current.slice(-7), detail]);
        return;
      }
      if (typeof data.message !== 'string' || !data.message.trim()) return;
      setRuntimeErrors((current) => {
        if (current.includes(data.message as string)) return current;
        return [...current, data.message as string].slice(-5);
      });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [previewId, reloadNonce, initialRuntimeState, onRuntimeState, onRuntimeStateSaved, onSimulationActionsChange]);

  useEffect(() => {
    if (!resizingHeight) return;
    const onPointerMove = (event: PointerEvent) => {
      const drag = heightDragStartRef.current;
      if (!drag) return;
      const next = Math.max(320, Math.min(900, Math.round(drag.startHeight + (event.clientY - drag.y))));
      onHeightChange(next);
    };
    const onPointerUp = () => {
      heightDragStartRef.current = null;
      setResizingHeight(false);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [resizingHeight, onHeightChange]);

  const startHeightResize = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    heightDragStartRef.current = { y: event.clientY, startHeight: heightPx };
    setResizingHeight(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.html);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1800);
    } catch {
      // Ignore denied clipboard write errors cleanly.
    }
  };

  const containerClass = expanded
    ? 'fixed inset-4 z-50 flex flex-col rounded-xl border border-slate-700 bg-[#11151C] p-4 shadow-2xl'
    : 'rounded-xl border border-slate-800 bg-[#11151C] p-4 space-y-3';

  return (
    <>
      {expanded && <div className="fixed inset-0 z-40 bg-black/75" onClick={() => setExpanded(false)} />}
      <section className={containerClass} aria-label="Live app preview">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AppWindow className="h-4 w-4 text-red-300" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Live App Preview</h2>
              <p className="text-[11px] text-slate-400">
                {artifact.kindLabel} · {artifact.characterCount.toLocaleString()} characters · Sandboxed local iframe (isolated from Jinkymark Studio storage and local APIs)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 mr-1">
              <input
                type="checkbox"
                checked={autoPreview}
                onChange={(event) => onAutoPreviewChange(event.target.checked)}
              />
              Auto-preview
            </label>

            <div className="inline-flex rounded-md border border-slate-700 bg-[#0D1016] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={'inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] ' + (viewMode === 'preview' ? 'bg-red-600 text-white font-medium' : 'text-slate-300 hover:text-white')}
              >
                <Eye className="h-3 w-3" /> Preview
              </button>
              <button
                type="button"
                onClick={() => setViewMode('code')}
                className={'inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] ' + (viewMode === 'code' ? 'bg-red-600 text-white font-medium' : 'text-slate-300 hover:text-white')}
              >
                <Code className="h-3 w-3" /> Source
              </button>
            </div>

            {isSolving && onStopAction && (
              <button
                type="button"
                onClick={onStopAction}
                className="inline-flex items-center gap-1 rounded-md border border-red-500/60 bg-red-600/20 px-2.5 py-1.5 text-[11px] font-medium text-red-100 hover:bg-red-600/35"
                title="Stop Jinky's active action in this preview"
              >
                <X className="h-3 w-3" /> Stop
              </button>
            )}

            {viewMode === 'preview' && (
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#161B24] px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800"
                title="Reload preview"
              >
                <RotateCcw className="h-3 w-3" /> Reload
              </button>
            )}

            {onSaveToShelf && (
              <button
                type="button"
                onClick={() => onSaveToShelf(artifact)}
                disabled={isSavedToShelf}
                className="inline-flex items-center gap-1 rounded-md border border-cyan-800 bg-cyan-950/40 px-2.5 py-1.5 text-[11px] text-cyan-200 hover:bg-cyan-900/50 disabled:opacity-50"
                title="Save this preview locally so it can be reopened later"
              >
                <Archive className="h-3 w-3" /> {isSavedToShelf ? 'Saved' : 'Save to shelf'}
              </button>
            )}
            {stateAdapterAvailable && (
              <button
                type="button"
                disabled={!isSavedToShelf || savingRuntimeState}
                onClick={() => {
                  const requestId = Date.now().toString(36) + '-state';
                  stateSaveRequestRef.current = requestId;
                  setSavingRuntimeState(true);
                  if (stateSaveTimeoutRef.current !== null) window.clearTimeout(stateSaveTimeoutRef.current);
                  stateSaveTimeoutRef.current = window.setTimeout(() => {
                    if (stateSaveRequestRef.current !== requestId) return;
                    stateSaveRequestRef.current = null;
                    stateSaveTimeoutRef.current = null;
                    setSavingRuntimeState(false);
                    setSimulationResults(current => [...current.slice(-7), 'Session state save timed out. The simulation did not respond; try again after it finishes loading.']);
                  }, 15000);
                  iframeRef.current?.contentWindow?.postMessage({
                    source: 'panelforge-jinky-parent',
                    type: 'request-simulation-state-save',
                    previewId: previewId + ':' + String(reloadNonce),
                    requestId,
                  }, '*');
                }}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-800 bg-emerald-950/30 px-2.5 py-1.5 text-[11px] text-emerald-200 hover:bg-emerald-900/40 disabled:opacity-50"
                title={isSavedToShelf ? 'Save this simulation’s supported runtime state to its local shelf entry' : 'Save the HTML preview to the shelf first'}
              >
                {savingRuntimeState ? 'Saving state…' : 'Save session state'}
              </button>
            )}
            {stateAdapterAvailable && <span className="self-center text-[10px] text-slate-500">Save the HTML preview first; this stores its opt-in JSON session state with that shelf entry.</span>}
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#161B24] px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800"
            >
              {copied ? <><Check className="h-3 w-3 text-emerald-300" /> Copied</> : <><Copy className="h-3 w-3" /> Copy HTML</>}
            </button>

            <a
              href={downloadUrl}
              download="jinky-app.html"
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#161B24] px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3 w-3" /> Save .html
            </a>

            {!expanded && (
              <button
                type="button"
                onClick={() => onDockModeChange(dockMode === 'right' ? 'bottom' : 'right')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#161B24] px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800"
                title={dockMode === 'right' ? 'Move preview below conversation' : 'Dock preview beside conversation'}
              >
                {dockMode === 'right' ? <><PanelBottom className="h-3 w-3" /> Dock bottom</> : <><PanelRight className="h-3 w-3" /> Dock side</>}
              </button>
            )}

            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#161B24] px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-800"
              title={expanded ? 'Exit expanded view (Esc)' : 'Expand preview'}
            >
              {expanded ? <><Minimize2 className="h-3 w-3" /> Restore</> : <><Maximize2 className="h-3 w-3" /> Expand</>}
            </button>

            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              title="Close preview panel"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {runtimeErrors.length > 0 && (
          <div role="alert" className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
            <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
              <span>Preview runtime error reported by the generated code</span>
              <div className="flex items-center gap-2">
                {onAskJinkyToFix && (
                  <button
                    type="button"
                    disabled={!canFixWithJinky}
                    onClick={() => onAskJinkyToFix(runtimeErrors)}
                    className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-100 hover:bg-amber-500/30 disabled:opacity-40"
                    title={canFixWithJinky ? 'Send these exact preview errors to Jinky to return a fixed full HTML file' : 'Start Jinky and wait for the current turn to finish first'}
                  >
                    Ask Jinky to fix
                  </button>
                )}
                <button type="button" onClick={() => setRuntimeErrors([])} className="text-[10px] text-amber-300 hover:underline">Dismiss</button>
              </div>
            </div>
            <ul className="mt-1 list-disc pl-4 space-y-0.5 font-mono text-[10px]">
              {runtimeErrors.map((err, index) => <li key={index}>{err}</li>)}
            </ul>
          </div>
        )}

        {simulationActions.length > 0 && viewMode === 'preview' && (
          <section className="mt-3 rounded-lg border border-cyan-900/60 bg-[#090D12] p-3" aria-label="Registered simulation controls">
            <div className="text-xs font-semibold text-cyan-200">Simulation controls</div>
            <p className="mt-1 text-[10px] text-slate-500">These actions are registered by this preview. Sending an action is an explicit instruction to the running simulation; review its arguments before sending.</p>
            <div className="mt-2 space-y-2">
              {simulationActions.map(action => (
                <div key={action.id} className="rounded border border-slate-800 p-2">
                  <div className="text-xs text-slate-200">{action.description}</div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500">{action.id}</div>
                  {action.argumentSchema && <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-black/20 p-2 text-[10px] text-slate-400">{JSON.stringify(action.argumentSchema, null, 2)}</pre>}
                  {proposedAction?.actionId === action.id && (
                    <div className="mt-2 rounded border border-cyan-800/70 bg-cyan-950/30 p-2">
                      <p className="text-[10px] text-cyan-200">Jinky proposed this action from your natural-language request. Review the arguments before sending.</p>
                      <button type="button" onClick={() => {
                        const validationError = validateJinkySimulationActionArguments(action.argumentSchema, proposedAction.arguments);
                        if (validationError) { setSimulationResults(current => [...current.slice(-7), 'Proposal rejected: ' + validationError]); return; }
                        setSimulationArgs(current => ({ ...current, [action.id]: JSON.stringify(proposedAction.arguments, null, 2) }));
                      }}
                        className="mt-1 rounded border border-cyan-700 px-2 py-1 text-[10px] font-medium text-cyan-100 hover:bg-cyan-900/50">Load proposal for review</button>
                    </div>
                  )}
                  <textarea aria-label={action.id + ' arguments as JSON'} value={simulationArgs[action.id] ?? '{}'}
                    onChange={event => setSimulationArgs(current => ({ ...current, [action.id]: event.target.value }))}
                    rows={2} maxLength={4000} className="mt-2 w-full rounded border border-slate-700 bg-[#0E1218] p-2 font-mono text-[10px] text-slate-200" />
                  <button type="button" onClick={() => {
                    try {
                      const payload = JSON.parse(simulationArgs[action.id] ?? '{}') as unknown;
                      const serialized = JSON.stringify(payload);
                      if (!serialized || serialized.length > 4000) throw new Error('Arguments exceed 4,000 characters.');
                      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Arguments must be a JSON object.');
                      const schemaError = validateJinkySimulationActionArguments(action.argumentSchema, payload as Record<string, unknown>);
                      if (schemaError) throw new Error('Arguments do not match the registered schema: ' + schemaError);
                      const commandId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
                      iframeRef.current?.contentWindow?.postMessage({
                        source: 'panelforge-jinky-command',
                        previewId: previewId + ':' + String(reloadNonce),
                        commandId,
                        actionId: action.id,
                        payload,
                      }, '*');
                      setSimulationResults(current => [...current.slice(-7), 'Sent approved action: ' + action.id + ' (' + commandId + ').']);
                    } catch (cause) {
                      setSimulationResults(current => [...current.slice(-7), cause instanceof Error ? cause.message : 'Invalid JSON arguments.']);
                    }
                  }} className="mt-2 rounded bg-cyan-800 px-2 py-1.5 text-[10px] font-semibold text-white hover:bg-cyan-700">Send approved action</button>
                </div>
              ))}
            </div>
            {simulationResults.length > 0 && <div className="mt-2 space-y-1" aria-live="polite">{simulationResults.map((item, index) => <p key={index} className="text-[10px] text-slate-400">{item}</p>)}</div>}
          </section>
        )}
        <div
          className={expanded ? 'mt-3 flex-1 min-h-0 overflow-hidden rounded-lg border border-slate-800 bg-[#0D1016]' : 'overflow-hidden rounded-lg border border-slate-800 bg-[#0D1016]'}
          style={expanded ? undefined : { height: heightPx }}
        >
          {viewMode === 'preview' ? (
            <iframe
              ref={iframeRef}
              key={previewId + ':' + String(reloadNonce)}
              title="Jinky live app preview"
              sandbox="allow-scripts allow-forms"
              srcDoc={sandboxedHtml}
              onLoad={() => iframeRef.current?.contentWindow?.postMessage({
                source: 'panelforge-jinky-parent',
                type: 'request-simulation-actions',
                previewId: previewId + ':' + String(reloadNonce),
              }, '*')}
              className={'h-full w-full bg-white' + (resizingHeight || isParentResizing ? ' pointer-events-none select-none' : '')}
            />
          ) : (
            <pre className="h-full overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[11px] leading-relaxed text-slate-200">
              {artifact.html}
            </pre>
          )}
        </div>

        {!expanded && (
          <div
            onPointerDown={startHeightResize}
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize preview height"
            title="Drag to resize preview height"
            className="flex h-3 cursor-row-resize items-center justify-center rounded hover:bg-slate-800/60"
          >
            <div className="h-1 w-14 rounded-full bg-slate-700" />
          </div>
        )}
      </section>
    </>
  );
};
