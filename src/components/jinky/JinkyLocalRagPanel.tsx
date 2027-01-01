import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, Download, FilePlus2, Search, Trash2, Upload } from 'lucide-react';
import {
  buildLocalKnowledgeGraph,
  convertIcsCalendarToText,
  isAllowedRagFileName,
  mergeRagDocumentCollection,
  removeMissingRagFolderDocuments,
  isRagSourceMetadataUnchanged,
  MAX_RAG_CHAR_BUDGET,
  MAX_RAG_DOC_BYTES,
  MAX_RAG_DOCUMENTS,
  MAX_RAG_TOTAL_BYTES,
  MIN_RAG_CHAR_BUDGET,
  retrieveLocalRagContext,
  sanitizeRagDocument,
  totalRagBytes,
  upsertRagDocumentCollection,
  type RagDocument,
  type RagDocumentScope,
  type RagRetrievalMode,
} from '../../utils/jinkyLocalRag';
import { extractOfficeText, isSupportedOfficeFileName, MAX_OFFICE_ARCHIVE_BYTES } from '../../utils/jinkyOfficeExtraction';
import {
  INVOICE_TAX_PRESETS,
  createEditableDocx,
  createInvoiceDocx,
  formatSequentialInvoiceNumber,
  loadInvoiceNumberState,
  saveInvoiceNumberState,
  type InvoiceNumberState,
  type InvoiceTemplateId,
} from '../../utils/jinkyDocxGenerator';
import { InfoTooltip } from '../help/InfoTooltip';
import { useInlineConfirm } from '../common/InlineConfirmDialog';

interface JinkyLocalRagPanelProps {
  documents: RagDocument[];
  enabled: boolean;
  topK: number;
  charBudget: number;
  activeProjectId: string | null;
  activeProjectName: string | null;
  onEnabledChange: (enabled: boolean) => void;
  onTopKChange: (topK: number) => void;
  onCharBudgetChange: (budget: number) => void;
  onChange: (next: RagDocument[]) => void;
  onActivity?: (message: string, detail?: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const JinkyLocalRagPanel: React.FC<JinkyLocalRagPanelProps> = ({
  documents,
  enabled,
  topK,
  charBudget,
  activeProjectId,
  activeProjectName,
  onEnabledChange,
  onTopKChange,
  onCharBudgetChange,
  onChange,
  onActivity,
}) => {
  const { requestConfirm, confirmDialog } = useInlineConfirm();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const [scope, setScope] = useState<RagDocumentScope>('global');
  const [retrievalMode, setRetrievalMode] = useState<RagRetrievalMode>('hybrid');
  const [embedStatus, setEmbedStatus] = useState<string>('');
  const [checkingEmbed, setCheckingEmbed] = useState(false);
  const [pasteName, setPasteName] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [memoryTitle, setMemoryTitle] = useState('');
  const [memoryBody, setMemoryBody] = useState('');
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [testQuery, setTestQuery] = useState('');
  const [selectedGraphNode, setSelectedGraphNode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [indexProgress, setIndexProgress] = useState('');
  const [error, setError] = useState('');
  const [docTitle, setDocTitle] = useState('Project document');
  const [docBody, setDocBody] = useState('');
  const [invoiceCounter, setInvoiceCounter] = useState<InvoiceNumberState>(() => loadInvoiceNumberState());
  const [invoiceNumber, setInvoiceNumber] = useState(() => {
    const initial = loadInvoiceNumberState();
    return formatSequentialInvoiceNumber(initial.prefix, initial.nextSequence, { includeYear: initial.includeYear });
  });
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [invoiceDueDate, setInvoiceDueDate] = useState('');
  const [invoiceSeller, setInvoiceSeller] = useState('');
  const [invoiceSellerAddress, setInvoiceSellerAddress] = useState('');
  const [invoiceSellerReg, setInvoiceSellerReg] = useState('');
  const [invoiceSellerTaxId, setInvoiceSellerTaxId] = useState('');
  const [invoiceCustomer, setInvoiceCustomer] = useState('');
  const [invoiceCustomerAddress, setInvoiceCustomerAddress] = useState('');
  const [invoiceCustomerTaxId, setInvoiceCustomerTaxId] = useState('');
  const [invoicePurchaseOrder, setInvoicePurchaseOrder] = useState('');
  const [invoiceTemplate, setInvoiceTemplate] = useState<InvoiceTemplateId>('modern');
  const [invoiceTaxPresetId, setInvoiceTaxPresetId] = useState('custom');
  const [invoiceTaxLabel, setInvoiceTaxLabel] = useState('Tax');
  const [invoiceReverseCharge, setInvoiceReverseCharge] = useState(false);
  const [invoiceLines, setInvoiceLines] = useState([{ id: 1, description: '', quantity: '1', unitPrice: '0' }]);
  const [nextInvoiceLineId, setNextInvoiceLineId] = useState(2);
  const [invoiceTaxRate, setInvoiceTaxRate] = useState('0');
  const [invoicePaymentDetails, setInvoicePaymentDetails] = useState('');
  const [invoiceCurrency, setInvoiceCurrency] = useState('GBP');
  const [invoiceNotes, setInvoiceNotes] = useState('');
  const activeTaxPreset = INVOICE_TAX_PRESETS.find(preset => preset.id === invoiceTaxPresetId) ?? INVOICE_TAX_PRESETS[0];
  const invoicePreviewSubtotal = invoiceLines.reduce((sum, line) => {
    const quantity = Number(line.quantity), unitPrice = Number(line.unitPrice);
    return sum + (Number.isFinite(quantity) && Number.isFinite(unitPrice) ? Math.round((quantity * unitPrice + Number.EPSILON) * 100) / 100 : 0);
  }, 0);
  const invoicePreviewTaxRate = Number(invoiceTaxRate);
  const invoicePreviewTax = Math.round((invoicePreviewSubtotal * (Number.isFinite(invoicePreviewTaxRate) ? invoicePreviewTaxRate : 0) / 100 + Number.EPSILON) * 100) / 100;
  const invoicePreviewMoney = (amount: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: invoiceCurrency }).format(amount);
  const invoiceLinesValid = invoiceLines.length > 0 && invoiceLines.every(line => line.description.trim() && Number.isFinite(Number(line.quantity)) && Number(line.quantity) > 0 && Number.isFinite(Number(line.unitPrice)) && Number(line.unitPrice) >= 0);
  const invoiceTaxValid = Number.isFinite(invoicePreviewTaxRate) && invoicePreviewTaxRate >= 0 && invoicePreviewTaxRate <= 100;
  const applyTaxPreset = (presetId: string) => {
    setInvoiceTaxPresetId(presetId);
    const preset = INVOICE_TAX_PRESETS.find(item => item.id === presetId);
    if (!preset) return;
    setInvoiceTaxLabel(preset.taxLabel);
    setInvoiceReverseCharge(Boolean(preset.reverseCharge));
    if (preset.id !== 'custom') {
      setInvoiceTaxRate(String(preset.ratePercent));
      if (preset.defaultCurrency) setInvoiceCurrency(preset.defaultCurrency);
    }
    if (preset.legalNote && !invoiceNotes.includes(preset.legalNote)) {
      setInvoiceNotes(prev => (prev.trim() ? `${prev.trim()}\n${preset.legalNote}` : preset.legalNote!));
    }
  };
  const bumpInvoiceSequence = () => {
    const nextState: InvoiceNumberState = { ...invoiceCounter, nextSequence: invoiceCounter.nextSequence + 1 };
    setInvoiceCounter(nextState);
    saveInvoiceNumberState(nextState);
    setInvoiceNumber(formatSequentialInvoiceNumber(nextState.prefix, nextState.nextSequence, { includeYear: nextState.includeYear }));
  };

  const visibleDocs = useMemo(
    () =>
      documents.filter(
        (doc) => doc.scope === 'global' || (activeProjectId !== null && doc.projectId === activeProjectId),
      ),
    [documents, activeProjectId],
  );

  const usedBytes = useMemo(() => totalRagBytes(documents), [documents]);
  const knowledgeGraph = useMemo(() => buildLocalKnowledgeGraph(documents, activeProjectId), [documents, activeProjectId]);
  const memoryDocuments = useMemo(() => visibleDocs.filter(doc => doc.name.startsWith('Memory/')), [visibleDocs]);
  const selectedKnowledgeNode = useMemo(() => knowledgeGraph.nodes.find(node => node.id === selectedGraphNode) ?? null, [knowledgeGraph, selectedGraphNode]);
  const selectedKnowledgeEdges = useMemo(() => selectedGraphNode ? knowledgeGraph.edges.filter(edge => edge.source === selectedGraphNode || edge.target === selectedGraphNode) : [], [knowledgeGraph, selectedGraphNode]);
  const graphLayout = useMemo(() => {
    const nodes = knowledgeGraph.nodes.slice(0, 24);
    const ids = new Set(nodes.map(node => node.id));
    const width = 640;
    const height = 300;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(118, 42 + nodes.length * 3.2);
    const positions = nodes.map((node, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / Math.max(nodes.length, 1);
      return { ...node, x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius };
    });
    const byId = new Map(positions.map(node => [node.id, node]));
    const edges = knowledgeGraph.edges
      .filter(edge => ids.has(edge.source) && ids.has(edge.target))
      .slice(0, 48)
      .map(edge => ({ ...edge, a: byId.get(edge.source)!, b: byId.get(edge.target)! }));
    return { nodes: positions, edges, width, height };
  }, [knowledgeGraph]);


  const previewResult = useMemo(() => {
    if (!testQuery.trim()) return null;
    return retrieveLocalRagContext(testQuery, documents, activeProjectId, { topK, charBudget, mode: retrievalMode });
  }, [testQuery, documents, activeProjectId, topK, charBudget, retrievalMode]);

  const exportKnowledgeBackup = () => {
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      documents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `jinky-knowledge-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setFeedback(`Exported ${documents.length} indexed knowledge documents.`);
    onActivity?.('Exported local knowledge backup', `${documents.length} documents`);
  };

  const importKnowledgeBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    setFeedback('');
    if (file.size > MAX_RAG_TOTAL_BYTES * 2) {
      setError('Knowledge backup is larger than the permitted import size.');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as { schemaVersion?: number; documents?: unknown[] };
      if (parsed?.schemaVersion !== 1 || !Array.isArray(parsed.documents)) {
        setError('This is not a supported Jinky knowledge backup.');
        return;
      }
      const merged = mergeRagDocumentCollection(documents, parsed.documents);
      if (merged.added + merged.updated > 0) {
        onChange(merged.documents);
        onActivity?.('Merged local knowledge backup', `${merged.added} added, ${merged.updated} refreshed`);
      }
      setFeedback(`Merged backup: ${merged.added} added, ${merged.updated} refreshed${merged.skipped ? `, ${merged.skipped} skipped by validation or index limits` : ''}.`);
    } catch {
      setError('Could not read this knowledge backup as valid JSON.');
    }
  };

  const checkLocalEmbeddings = async () => {
    setCheckingEmbed(true);
    setEmbedStatus('');
    try {
      const response = await fetch('/api/jinky/rag/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: 'JinkyGen AI embedding probe' }),
      });
      const data = await response.json() as { dimensions?: number; error?: string };
      if (!response.ok) {
        setEmbedStatus(data.error || 'Local llama.cpp embeddings unavailable — using offline n-gram vector + BM25 hybrid.');
        return;
      }
      setEmbedStatus(`Local llama.cpp embeddings live (${data.dimensions ?? '?'} dims).`);
      onActivity?.('Checked local embeddings', `${data.dimensions ?? '?'} dimensions`);
    } catch {
      setEmbedStatus('Local embeddings probe unreachable — using offline n-gram vector + BM25 hybrid.');
    } finally {
      setCheckingEmbed(false);
    }
  };

  const handleUploadFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    const folderPaths = files.map(file => file.webkitRelativePath).filter(Boolean);
    const folderRoots = Array.from(new Set(folderPaths.map(path => path.split('/')[0]).filter(Boolean)));
    const folderRoot = folderPaths.length === files.length && folderRoots.length === 1 ? folderRoots[0] : null;
    const seenFolderPaths = new Set<string>();
    if (!files.length) return;
    setError('');
    setFeedback('');

    const targetScope: RagDocumentScope = scope === 'project' && activeProjectId ? 'project' : 'global';
    const targetProjectId = targetScope === 'project' ? activeProjectId : null;
    const next = [...documents];
    let added = 0;
    let updated = 0;
    let skipped = 0;
    let unchanged = 0;
    const warnings: string[] = [];
    setIndexProgress(`Preparing ${files.length} file${files.length === 1 ? '' : 's'}…`);

    for (const [fileIndex, file] of files.entries()) {
      setIndexProgress(`Indexing ${fileIndex + 1}/${files.length}: ${file.webkitRelativePath || file.name}`);
      const officeFile = isSupportedOfficeFileName(file.name);
      if (!isAllowedRagFileName(file.name) && !officeFile) {
        warnings.push(`${file.name}: unsupported file type (text/code, ICS, DOCX/PPTX/XLSX only).`);
        skipped += 1;
        continue;
      }
      if (officeFile && file.size > MAX_OFFICE_ARCHIVE_BYTES) {
        warnings.push(`${file.name}: exceeds ${formatBytes(MAX_OFFICE_ARCHIVE_BYTES)} Office source-file limit.`);
        skipped += 1;
        continue;
      }
      if (!officeFile && file.size > MAX_RAG_DOC_BYTES) {
        warnings.push(`${file.name}: exceeds ${formatBytes(MAX_RAG_DOC_BYTES)} per-file limit.`);
        skipped += 1;
        continue;
      }
      const sourceName = file.webkitRelativePath || file.name;
      const previousSource = next.find(doc =>
        doc.name.toLocaleLowerCase('en-US') === sourceName.toLocaleLowerCase('en-US') &&
        doc.scope === targetScope && doc.projectId === targetProjectId,
      );
      if (previousSource && isRagSourceMetadataUnchanged(previousSource, file.size, file.lastModified)) {
        if (folderRoot) seenFolderPaths.add(previousSource.name);
        unchanged += 1;
        continue;
      }
      try {
        const rawContent = officeFile
          ? await extractOfficeText(file, MAX_RAG_DOC_BYTES)
          : await file.text();
        const content = /\.ics$/i.test(file.name)
          ? convertIcsCalendarToText(rawContent)
          : rawContent;
        const doc = sanitizeRagDocument({
          name: file.webkitRelativePath || file.name,
          content,
          scope: targetScope,
          projectId: targetProjectId,
          enabled: true,
          sourceSizeBytes: file.size,
          sourceLastModified: file.lastModified,
        });
        if (!doc) {
          warnings.push(`${file.name}: empty or invalid extracted text, or extracted text exceeds ${formatBytes(MAX_RAG_DOC_BYTES)}.`);
          skipped += 1;
          continue;
        }
        const upsert = upsertRagDocumentCollection(next, doc);
        if (folderRoot) seenFolderPaths.add(doc.name);
        if (upsert.status === 'rejected') {
          const reason = upsert.reason === 'document-limit' ? `limit of ${MAX_RAG_DOCUMENTS} documents reached` : `total index limit of ${formatBytes(MAX_RAG_TOTAL_BYTES)} exceeded`;
          warnings.push(`${file.name}: ${reason}.`);
          skipped += 1;
          continue;
        }
        next.splice(0, next.length, ...upsert.documents);
        if (upsert.status === 'added') added += 1;
        else updated += 1;
      } catch (cause) {
        const reason = cause instanceof Error ? cause.message : 'could not read file';
        warnings.push(`${file.name}: ${reason}.`);
        skipped += 1;
      }
    }

    setIndexProgress('Finalising knowledge index…');
    let removed = 0;
    // A folder scan is authoritative only when every selected file was read and indexed.
    // If any item failed validation/extraction, preserve existing entries rather than pruning.
    if (folderRoot && skipped === 0) {
      const reconciled = removeMissingRagFolderDocuments(next, folderRoot, seenFolderPaths, targetScope, targetProjectId);
      next.splice(0, next.length, ...reconciled.documents);
      removed = reconciled.removed;
    }
    if (added + updated + removed > 0) {
      onChange(next);
      onActivity?.('Indexed local RAG documents', `${added} added, ${updated} refreshed, ${unchanged} unchanged, ${removed} removed (${targetScope})`);
    }
    setFeedback(added + updated + removed > 0 ? `Indexed ${added} new, refreshed ${updated}, ${unchanged} unchanged${folderRoot && skipped === 0 ? `, removed ${removed} missing from ${folderRoot}` : ''}${skipped ? `, ${skipped} skipped; existing folder entries were preserved` : ''}.` : (folderRoot && skipped === 0 ? `Folder ${folderRoot} is already in sync (${unchanged} unchanged).` : ''));
    if (warnings.length) setError(warnings[0]);
    setIndexProgress('');
  };

  const handleAddNote = () => {
    setError('');
    setFeedback('');
    const name = pasteName.trim() || `note-${documents.length + 1}.md`;
    if (!pasteBody.trim()) {
      setError('Paste some text content before adding a note.');
      return;
    }
    const targetScope: RagDocumentScope = scope === 'project' && activeProjectId ? 'project' : 'global';
    const upsert = upsertRagDocumentCollection(documents, {
      name,
      content: pasteBody,
      scope: targetScope,
      projectId: targetScope === 'project' ? activeProjectId : null,
      enabled: true,
    });
    if (upsert.status === 'rejected') {
      const reason = upsert.reason === 'document-limit'
        ? `Limit of ${MAX_RAG_DOCUMENTS} documents reached. Remove one first.`
        : upsert.reason === 'total-byte-limit'
          ? `Total index limit of ${formatBytes(MAX_RAG_TOTAL_BYTES)} reached.`
          : `Note must be valid text under ${formatBytes(MAX_RAG_DOC_BYTES)}.`;
      setError(reason);
      return;
    }
    onChange(upsert.documents);
    const action = upsert.status === 'updated' ? 'Refreshed' : 'Added';
    setPasteName('');
    setPasteBody('');
    setFeedback(`${action} "${name}" (${formatBytes(upsert.documents.find(doc => doc.name.toLocaleLowerCase('en-US') === name.toLocaleLowerCase('en-US') && doc.scope === targetScope && doc.projectId === (targetScope === 'project' ? activeProjectId : null))?.sizeBytes ?? 0)}).`);
    onActivity?.(`${action} local RAG note`, name);
  };

  const saveMemoryNote = () => {
    setError('');
    setFeedback('');
    const title = memoryTitle.trim().replace(/[\\/:*?"<>|]/g, '-').slice(0, 100);
    if (!title || !memoryBody.trim()) { setError('A memory title and note content are both required.'); return; }
    const targetScope: RagDocumentScope = scope === 'project' && activeProjectId ? 'project' : 'global';
    const existing = editingMemoryId ? documents.find(doc => doc.id === editingMemoryId) : undefined;
    const doc = sanitizeRagDocument({
      id: existing?.id, name: `Memory/${title}.md`, content: memoryBody,
      scope: existing?.scope ?? targetScope,
      projectId: existing?.projectId ?? (targetScope === 'project' ? activeProjectId : null),
      enabled: existing?.enabled ?? true, addedAt: existing?.addedAt,
    });
    if (!doc) { setError(`Memory note must contain valid text under ${formatBytes(MAX_RAG_DOC_BYTES)}.`); return; }
    const next = existing ? documents.map(item => item.id === existing.id ? doc : item) : [...documents, doc];
    if (!existing && documents.length >= MAX_RAG_DOCUMENTS) { setError(`Limit of ${MAX_RAG_DOCUMENTS} knowledge documents reached.`); return; }
    if (totalRagBytes(next) > MAX_RAG_TOTAL_BYTES) { setError(`Total local index limit of ${formatBytes(MAX_RAG_TOTAL_BYTES)} reached.`); return; }
    onChange(next); setMemoryTitle(''); setMemoryBody(''); setEditingMemoryId(null);
    setFeedback(existing ? `Updated memory: ${doc.name}` : `Saved memory: ${doc.name}`);
    onActivity?.(existing ? 'Updated persistent memory note' : 'Saved persistent memory note', doc.name);
  };

  const editMemoryNote = (doc: RagDocument) => {
    setEditingMemoryId(doc.id);
    setMemoryTitle(doc.name.replace(/^Memory\//, '').replace(/\.md$/i, ''));
    setMemoryBody(doc.content);
    setError('');
  };

  const handleRemove = async (doc: RagDocument) => {
    const ok = await requestConfirm({
      title: `Remove "${doc.name}" from local knowledge?`,
      message: 'This deletes the indexed copy from browser storage. Your original file on disk is untouched.',
      details: [`Scope: ${doc.scope}`, `Size: ${formatBytes(doc.sizeBytes)}`],
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    onChange(documents.filter((item) => item.id !== doc.id));
    setFeedback(`Removed "${doc.name}".`);
    onActivity?.('Removed local RAG document', doc.name);
  };

  const handleClearAll = async () => {
    const ok = await requestConfirm({
      title: 'Clear all local knowledge documents?',
      message: `Removes all ${documents.length} indexed documents from browser storage. Original files on disk are untouched.`,
      confirmLabel: 'Clear index',
      tone: 'danger',
    });
    if (!ok) return;
    onChange([]);
    setFeedback('Local knowledge index cleared.');
    onActivity?.('Cleared local RAG index');
  };

  return (
    <section
      aria-label="Local RAG Knowledge Panel"
      className="mb-3 rounded-lg border border-slate-700 bg-[#0B0F15] p-3 text-xs text-slate-200 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-emerald-300" />
          <h3 className="font-semibold text-slate-100">Local Knowledge (RAG)</h3>
          <InfoTooltip
            label="Local RAG Knowledge Panel"
            description="Offline local search over text/Markdown/code plus DOCX, PPTX and XLSX text you explicitly add here. Office extraction runs in your browser; PDF and legacy binary Office formats are not supported. No background scanning. Top matching excerpts are cited by filename and line numbers as reference data only."
          />
          <span className="text-[10px] text-slate-500">
            {visibleDocs.length} visible · {documents.length}/{MAX_RAG_DOCUMENTS} · {formatBytes(usedBytes)} / {formatBytes(MAX_RAG_TOTAL_BYTES)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => onEnabledChange(e.target.checked)}
            />
            Attach matching excerpts on send
          </label>
          {documents.length > 0 && (
            <button
              type="button"
              onClick={() => void handleClearAll()}
              className="rounded border border-rose-500/40 px-2 py-0.5 text-[10px] text-rose-200 hover:bg-rose-500/10"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[10px]">
        <label className="inline-flex items-center gap-1 text-slate-400">
          Scope
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as RagDocumentScope)}
            className="rounded border border-slate-700 bg-[#0D1016] px-1.5 py-1 text-slate-200"
          >
            <option value="global">Global</option>
            <option value="project" disabled={!activeProjectId}>
              Project{activeProjectName ? ` (${activeProjectName})` : ''}
            </option>
          </select>
        </label>
        <label className="inline-flex items-center gap-1 text-slate-400">
          Top chunks
          <select
            value={String(topK)}
            onChange={(e) => onTopKChange(Number(e.target.value))}
            className="rounded border border-slate-700 bg-[#0D1016] px-1.5 py-1 text-slate-200"
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={String(n)}>{n}</option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-1 text-slate-400">
          Ranking
          <select
            value={retrievalMode}
            onChange={(e) => setRetrievalMode(e.target.value as RagRetrievalMode)}
            className="rounded border border-slate-700 bg-[#0D1016] px-1.5 py-1 text-slate-200"
          >
            <option value="hybrid">Hybrid (BM25 + Vector)</option>
            <option value="vector">Vector (n-gram cosine)</option>
            <option value="lexical">Lexical (BM25-lite)</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-1 text-slate-400">
          Budget
          <input
            type="number"
            min={MIN_RAG_CHAR_BUDGET}
            max={MAX_RAG_CHAR_BUDGET}
            step={100}
            value={charBudget}
            onChange={(e) => {
              const value = Number(e.target.value);
              if (Number.isFinite(value)) {
                onCharBudgetChange(Math.max(MIN_RAG_CHAR_BUDGET, Math.min(MAX_RAG_CHAR_BUDGET, Math.round(value))));
              }
            }}
            className="w-20 rounded border border-slate-700 bg-[#0D1016] px-1.5 py-1 text-slate-200 tabular-nums"
          />
          <span>chars</span>
        </label>
        <button
          type="button"
          onClick={exportKnowledgeBackup}
          disabled={documents.length === 0}
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[10px] text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          <Download className="h-3 w-3" /> Export backup
        </button>
        <button
          type="button"
          onClick={() => backupInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[10px] text-slate-300 hover:bg-slate-800"
        >
          <Upload className="h-3 w-3" /> Import backup
        </button>
        <input ref={backupInputRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void importKnowledgeBackup(e)} />
        <button
          type="button"
          disabled={checkingEmbed}
          onClick={() => void checkLocalEmbeddings()}
          className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          {checkingEmbed ? 'Checking…' : 'Probe llama.cpp embeddings'}
        </button>
        <button
          type="button"
          onClick={() => folderInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-500/20"
        >
          <BookOpen className="h-3 w-3" /> Index folder
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-500/25"
        >
          <Upload className="h-3 w-3" /> Add files
        </button>
        <input
          ref={(node) => {
            folderInputRef.current = node;
            if (node) node.setAttribute('webkitdirectory', '');
          }}
          type="file"
          multiple
          accept=".txt,.md,.markdown,.mdx,.rst,.json,.csv,.ts,.tsx,.js,.jsx,.mjs,.cjs,.py,.cs,.cpp,.c,.h,.hpp,.gd,.gdshader,.tscn,.tres,.glsl,.hlsl,.shader,.xml,.css,.html,.yml,.yaml,.toml,.ini,.log,.sql,.uproject,.uplugin,.docx,.pptx,.xlsx,.ics"
          className="hidden"
          onChange={(e) => void handleUploadFiles(e)}
        />
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.markdown,.mdx,.rst,.json,.csv,.ts,.tsx,.js,.jsx,.mjs,.cjs,.py,.cs,.cpp,.c,.h,.hpp,.gd,.gdshader,.tscn,.tres,.glsl,.hlsl,.shader,.xml,.css,.html,.yml,.yaml,.toml,.ini,.log,.sql,.uproject,.uplugin,.docx,.pptx,.xlsx,.ics"
          className="hidden"
          onChange={(e) => void handleUploadFiles(e)}
        />
      </div>

      <div className="grid gap-1.5 sm:grid-cols-[180px_1fr_auto] items-start">
        <input
          value={pasteName}
          maxLength={140}
          placeholder="Note name (e.g. specs.md)"
          onChange={(e) => setPasteName(e.target.value)}
          className="rounded border border-slate-700 bg-[#0D1016] px-2 py-1 text-[10px] text-slate-100"
        />
        <textarea
          value={pasteBody}
          rows={1}
          placeholder="Or paste reference notes here…"
          onChange={(e) => setPasteBody(e.target.value)}
          className="rounded border border-slate-700 bg-[#0D1016] px-2 py-1 text-[10px] text-slate-100"
        />
        <button
          type="button"
          onClick={handleAddNote}
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-800"
        >
          <FilePlus2 className="h-3 w-3" /> Add note
        </button>
      </div>

      {embedStatus && <p role="status" className="text-[10px] text-sky-300">{embedStatus}</p>}
      {error && <p role="alert" className="text-[10px] text-rose-300">{error}</p>}
      {indexProgress && <p role="status" aria-live="polite" className="text-[10px] text-cyan-200">{indexProgress}</p>}
      {feedback && <p role="status" className="text-[10px] text-emerald-300">{feedback}</p>}

      {visibleDocs.length > 0 ? (
        <div className="max-h-36 overflow-auto divide-y divide-slate-800 rounded border border-slate-800">
          {visibleDocs.map((doc) => (
            <div key={doc.id} className="flex items-center justify-between gap-2 px-2.5 py-1 text-[10px]">
              <div className="min-w-0 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={doc.enabled}
                  onChange={() =>
                    onChange(documents.map((item) => (item.id === doc.id ? { ...item, enabled: !item.enabled } : item)))
                  }
                  aria-label={`Include ${doc.name} in retrieval`}
                />
                <span className="truncate font-medium text-slate-200">{doc.name}</span>
                <span className="rounded border border-slate-700 px-1 text-[9px] text-slate-400">{doc.scope}</span>
                <span className="text-slate-500 tabular-nums">{formatBytes(doc.sizeBytes)}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleRemove(doc)}
                aria-label={`Remove ${doc.name}`}
                className="text-rose-300 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[10px] text-slate-500">No local knowledge documents indexed yet. Add text/Markdown/code files, select a folder to index its supported files, or paste notes above. Folder access is user-selected and only the selected files are copied into Jinky's bounded local index; no background disk scanning occurs.</p>
      )}

      <div className="rounded border border-slate-800 bg-[#0D1016] p-2 space-y-2">
        <div>
          <h4 className="text-[11px] font-semibold text-slate-200">Create editable Office files</h4>
          <p className="text-[9px] text-slate-500">Generate genuine DOCX files locally with tax presets, legal details, sequential numbering and templates. Nothing is uploaded or sent.</p>
        </div>
        <input value={docTitle} maxLength={180} onChange={e => setDocTitle(e.target.value)} placeholder="Document title" className="w-full rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
        <textarea value={docBody} onChange={e => setDocBody(e.target.value)} rows={4} maxLength={100000} placeholder="Write or paste document content…" className="w-full rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
        <button type="button" disabled={!docTitle.trim() || !docBody.trim()} onClick={() => { try { const bytes = createEditableDocx(docTitle, docBody); const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); const a = document.createElement('a'); a.href = url; a.download = (docTitle.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'document') + '.docx'; a.click(); URL.revokeObjectURL(url); setFeedback('Created editable DOCX document locally.'); onActivity?.('Created editable DOCX document', docTitle); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create DOCX document.'); } }} className="rounded border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-[10px] text-sky-100 disabled:opacity-40">Create DOCX document</button>

        <div className="border-t border-slate-800 pt-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="text-[10px] font-semibold text-slate-200">Invoice</h5>
            <div className="flex items-center gap-1.5">
              <label className="text-[9px] text-slate-400">Template</label>
              <select value={invoiceTemplate} onChange={e => setInvoiceTemplate(e.target.value as InvoiceTemplateId)} aria-label="Invoice template" className="rounded border border-slate-700 bg-[#0B0F15] px-1.5 py-0.5 text-[9px] text-slate-100">
                <option value="modern">Modern</option>
                <option value="classic">Classic</option>
                <option value="minimal">Minimal</option>
              </select>
            </div>
          </div>

          <div className="grid gap-1.5 sm:grid-cols-2">
            <div className="flex gap-1">
              <input value={invoiceNumber} maxLength={80} onChange={e => setInvoiceNumber(e.target.value)} placeholder="Invoice number" aria-label="Invoice number" className="flex-1 rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
              <button type="button" onClick={bumpInvoiceSequence} title="Advance sequential invoice number" className="rounded border border-slate-700 px-2 py-1 text-[9px] text-sky-300 hover:bg-slate-800">Next #</button>
            </div>
            <input value={invoicePurchaseOrder} maxLength={80} onChange={e => setInvoicePurchaseOrder(e.target.value)} placeholder="Optional PO / reference" aria-label="Purchase order reference" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
            <input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} aria-label="Invoice issue date" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
            <input type="date" value={invoiceDueDate} onChange={e => setInvoiceDueDate(e.target.value)} aria-label="Optional invoice due date" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />

            <div className="space-y-1 rounded border border-slate-800/80 bg-[#0B0F15]/60 p-1.5">
              <div className="text-[9px] font-semibold text-slate-400">Seller (From)</div>
              <input value={invoiceSeller} maxLength={180} onChange={e => setInvoiceSeller(e.target.value)} placeholder="Seller / business name" className="w-full rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
              <textarea value={invoiceSellerAddress} maxLength={400} rows={2} onChange={e => setInvoiceSellerAddress(e.target.value)} placeholder="Registered address (optional)" className="w-full rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
              <div className="grid grid-cols-2 gap-1">
                <input value={invoiceSellerReg} maxLength={80} onChange={e => setInvoiceSellerReg(e.target.value)} placeholder="Company Reg No." className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[9px] text-slate-100" />
                <input value={invoiceSellerTaxId} maxLength={80} onChange={e => setInvoiceSellerTaxId(e.target.value)} placeholder="VAT / Tax ID" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[9px] text-slate-100" />
              </div>
            </div>

            <div className="space-y-1 rounded border border-slate-800/80 bg-[#0B0F15]/60 p-1.5">
              <div className="text-[9px] font-semibold text-slate-400">Customer (Bill to)</div>
              <input value={invoiceCustomer} maxLength={180} onChange={e => setInvoiceCustomer(e.target.value)} placeholder="Customer / company name" className="w-full rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
              <textarea value={invoiceCustomerAddress} maxLength={400} rows={2} onChange={e => setInvoiceCustomerAddress(e.target.value)} placeholder="Billing address (optional)" className="w-full rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
              <input value={invoiceCustomerTaxId} maxLength={80} onChange={e => setInvoiceCustomerTaxId(e.target.value)} placeholder="Customer VAT / Tax ID (optional)" className="w-full rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[9px] text-slate-100" />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between"><span className="text-[10px] font-semibold text-slate-300">Line items</span><button type="button" disabled={invoiceLines.length >= 40} onClick={() => { setInvoiceLines(lines => [...lines, { id: nextInvoiceLineId, description: '', quantity: '1', unitPrice: '0' }]); setNextInvoiceLineId(id => id + 1); }} className="rounded border border-slate-700 px-2 py-1 text-[9px] text-sky-300 disabled:opacity-40">Add line</button></div>
              {invoiceLines.map((line, index) => <div key={line.id} className="grid grid-cols-12 gap-1.5">
                <input value={line.description} maxLength={300} onChange={e => setInvoiceLines(lines => lines.map(item => item.id === line.id ? { ...item, description: e.target.value } : item))} placeholder={`Description ${index + 1}`} aria-label={`Invoice line ${index + 1} description`} className="col-span-6 rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
                <input type="number" min="0.001" step="any" value={line.quantity} onChange={e => setInvoiceLines(lines => lines.map(item => item.id === line.id ? { ...item, quantity: e.target.value } : item))} aria-label={`Invoice line ${index + 1} quantity`} className="col-span-2 rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
                <input type="number" min="0" step="0.01" value={line.unitPrice} onChange={e => setInvoiceLines(lines => lines.map(item => item.id === line.id ? { ...item, unitPrice: e.target.value } : item))} aria-label={`Invoice line ${index + 1} unit price`} className="col-span-3 rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
                <button type="button" disabled={invoiceLines.length === 1} onClick={() => setInvoiceLines(lines => lines.filter(item => item.id !== line.id))} aria-label={`Remove invoice line ${index + 1}`} className="col-span-1 text-rose-300 disabled:opacity-30">×</button>
              </div>)}
            </div>

            <select value={invoiceTaxPresetId} onChange={e => applyTaxPreset(e.target.value)} aria-label="Tax jurisdiction preset" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100 sm:col-span-2">
              {INVOICE_TAX_PRESETS.map(preset => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
            </select>
            <select value={invoiceCurrency} onChange={e => setInvoiceCurrency(e.target.value)} aria-label="Invoice currency" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100"><option value="GBP">GBP (£)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="AUD">AUD ($)</option><option value="CAD">CAD ($)</option></select>
            <div className="flex gap-1">
              <input value={invoiceTaxLabel} maxLength={32} onChange={e => setInvoiceTaxLabel(e.target.value)} aria-label="Tax label" placeholder="Label" className="w-20 rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
              <input type="number" min="0" max="100" step="0.01" value={invoiceTaxRate} onChange={e => { setInvoiceTaxPresetId('custom'); setInvoiceTaxRate(e.target.value); }} aria-label="Tax rate percentage" placeholder="Tax %" className="flex-1 rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100" />
            </div>
            <label className="sm:col-span-2 flex items-center gap-1.5 text-[9px] text-slate-300">
              <input type="checkbox" checked={invoiceReverseCharge} onChange={e => setInvoiceReverseCharge(e.target.checked)} className="rounded border-slate-600" />
              Include cross-border B2B reverse-charge notice
            </label>
            <input value={invoicePaymentDetails} maxLength={1000} onChange={e => setInvoicePaymentDetails(e.target.value)} placeholder="Optional payment details (bank sort code / IBAN / account)" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100 sm:col-span-2" />
            <textarea value={invoiceNotes} maxLength={2000} rows={2} onChange={e => setInvoiceNotes(e.target.value)} placeholder="Optional notes / payment terms" className="rounded border border-slate-700 bg-[#0B0F15] px-2 py-1 text-[10px] text-slate-100 sm:col-span-2" />
            <div className="sm:col-span-2 rounded border border-slate-700/70 bg-[#0B0F15] p-2 text-[10px]">
              <div className="flex justify-between text-slate-400"><span>Subtotal</span><span>{invoicePreviewMoney(invoicePreviewSubtotal)}</span></div>
              <div className="flex justify-between text-slate-400"><span>{invoiceTaxLabel || 'Tax'} ({invoiceTaxValid ? invoicePreviewTaxRate : 0}%)</span><span>{invoicePreviewMoney(invoicePreviewTax)}</span></div>
              <div className="mt-1 flex justify-between border-t border-slate-700 pt-1 font-semibold text-slate-100"><span>Total due (preview · {invoiceTemplate})</span><span>{invoicePreviewMoney(invoicePreviewSubtotal + invoicePreviewTax)}</span></div>
              {!invoiceLinesValid || !invoiceTaxValid ? <p className="mt-1 text-amber-300">Complete every line with a valid quantity and price, and enter a tax rate from 0 to 100.</p> : null}
            </div>
          </div>
          <button type="button" disabled={!invoiceNumber.trim() || !invoiceDate || !invoiceSeller.trim() || !invoiceCustomer.trim() || !invoiceLinesValid || !invoiceTaxValid} onClick={() => { try { const bytes = createInvoiceDocx({ invoiceNumber, issueDate: invoiceDate, dueDate: invoiceDueDate || undefined, seller: invoiceSeller, sellerAddress: invoiceSellerAddress || undefined, sellerRegistration: invoiceSellerReg || undefined, sellerTaxId: invoiceSellerTaxId || undefined, customer: invoiceCustomer, customerAddress: invoiceCustomerAddress || undefined, customerTaxId: invoiceCustomerTaxId || undefined, purchaseOrder: invoicePurchaseOrder || undefined, lineItems: invoiceLines.map(line => ({ description: line.description, quantity: Number(line.quantity), unitPrice: Number(line.unitPrice) })), taxRatePercent: Number(invoiceTaxRate), taxLabel: invoiceTaxLabel || 'Tax', taxJurisdiction: activeTaxPreset.jurisdiction || undefined, reverseCharge: invoiceReverseCharge, template: invoiceTemplate, currency: invoiceCurrency, paymentDetails: invoicePaymentDetails, notes: invoiceNotes }); const url = URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); const a = document.createElement('a'); a.href = url; a.download = (invoiceNumber.replace(/[^a-z0-9-_]+/gi, '-') || 'invoice') + '.docx'; a.click(); URL.revokeObjectURL(url); const createdNum = invoiceNumber; bumpInvoiceSequence(); setFeedback(`Created ${createdNum}.docx (${invoiceTemplate}) locally and advanced sequence number.`); onActivity?.('Created editable invoice DOCX', createdNum); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create invoice.'); } }} className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-100 disabled:opacity-40">Create invoice DOCX</button>
          <p className="text-[9px] text-amber-300/80">Local-only invoice builder with presets, legal fields, templates and sequential numbering. Verify applicable tax treatment with an accountant before issuing.</p>
        </div>
      </div>

      <div className="rounded border border-slate-800 bg-[#0D1016] p-2 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[11px] font-semibold text-slate-200">Persistent memory notes</h4>
            <p className="text-[9px] text-slate-500">Curated notes stored in the local knowledge index and available to retrieval.</p>
          </div>
          <span className="text-[9px] text-slate-500">{memoryDocuments.length} in this scope</span>
        </div>
        <div className="grid gap-1.5 sm:grid-cols-[180px_1fr]">
          <input value={memoryTitle} maxLength={100} onChange={e => setMemoryTitle(e.target.value)} placeholder="Memory title" className="rounded border border-slate-700 bg-[#0D1016] px-2 py-1 text-[10px] text-slate-100" />
          <textarea value={memoryBody} onChange={e => setMemoryBody(e.target.value)} rows={2} maxLength={12000} placeholder="A preference, decision, project fact or workflow Jinky should retain…" className="rounded border border-slate-700 bg-[#0D1016] px-2 py-1 text-[10px] text-slate-100" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={saveMemoryNote} className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-100 hover:bg-emerald-500/20">
            <FilePlus2 className="h-3 w-3" /> {editingMemoryId ? 'Update memory' : 'Save memory'}
          </button>
          {editingMemoryId && <button type="button" onClick={() => { setEditingMemoryId(null); setMemoryTitle(''); setMemoryBody(''); }} className="rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300">Cancel edit</button>}
          <span className="text-[9px] text-slate-500">Uses the scope selector above · local-only · included in knowledge backup.</span>
        </div>
        {memoryDocuments.length > 0 && <div className="max-h-32 overflow-auto divide-y divide-slate-800 rounded border border-slate-800">
          {memoryDocuments.map(doc => <div key={doc.id} className="flex items-center justify-between gap-2 px-2 py-1">
            <div className="min-w-0"><div className="truncate text-[10px] text-slate-200">{doc.name.replace(/^Memory\//, '').replace(/\.md$/i, '')}</div><div className="text-[9px] text-slate-500">{doc.scope} · {doc.enabled ? 'included in retrieval' : 'disabled'}</div></div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={() => editMemoryNote(doc)} className="text-[10px] text-sky-300 hover:text-sky-200">Edit</button>
              <button type="button" onClick={() => void handleRemove(doc)} aria-label={`Delete memory ${doc.name}`} className="text-rose-300 hover:text-rose-200"><Trash2 className="h-3 w-3" /></button>
            </div>
          </div>)}
        </div>}
      </div>

      <div className="rounded border border-slate-800 bg-[#0D1016] p-2 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-[11px] font-semibold text-slate-200">Knowledge relationships</h4>
            <p className="text-[9px] text-slate-500">Local co-occurrence map · {knowledgeGraph.nodes.length} concepts · {knowledgeGraph.edges.length} links</p>
          </div>
          <span className="text-[9px] text-slate-500">Enabled, in-scope sources</span>
        </div>
        {knowledgeGraph.nodes.length ? <div className="space-y-2">
          <div className="overflow-hidden rounded border border-slate-800 bg-[#080C12]">
            <svg viewBox={`0 0 ${graphLayout.width} ${graphLayout.height}`} role="img" aria-label="Local knowledge concept co-occurrence graph" className="block h-auto max-h-64 w-full">
              {graphLayout.edges.map(edge => <line key={edge.source + edge.target} x1={edge.a.x} y1={edge.a.y} x2={edge.b.x} y2={edge.b.y} stroke="#64748b" strokeOpacity={Math.min(0.75, 0.18 + edge.weight * 0.12)} strokeWidth={Math.min(3, 0.7 + edge.weight * 0.35)} />)}
              {graphLayout.nodes.map(node => <g key={node.id} role="button" tabIndex={0} aria-label={"Inspect " + node.label + ", " + node.mentions + " mentions"} onClick={() => setSelectedGraphNode(node.id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedGraphNode(node.id); } }} className="cursor-pointer">
                <circle cx={node.x} cy={node.y} r={Math.min(10, 5 + node.mentions * 0.45)} fill={selectedGraphNode === node.id ? "#f59e0b" : "#0e7490"} fillOpacity="0.9" stroke={selectedGraphNode === node.id ? "#fde68a" : "#67e8f9"} strokeWidth={selectedGraphNode === node.id ? "2.5" : "1"} />
                <text x={node.x} y={node.y - 13} textAnchor="middle" fill="#cbd5e1" fontSize="10">{node.label.length > 16 ? node.label.slice(0, 15) + '…' : node.label}</text>
                <title>{node.label} · {node.mentions} mentions · {node.sourceCount} source locations</title>
              </g>)}
            </svg>
          </div>
          {selectedKnowledgeNode && <div className="rounded border border-amber-500/30 bg-amber-500/5 p-2 text-[10px] space-y-1.5">
            <div className="flex items-center justify-between gap-2"><span className="font-semibold text-amber-200">Concept: {selectedKnowledgeNode.label}</span><button type="button" onClick={() => setSelectedGraphNode(null)} className="text-slate-400 hover:text-white">Clear selection</button></div>
            <p className="text-slate-400">{selectedKnowledgeNode.mentions} mentions · {selectedKnowledgeNode.sourceCount} source locations · {selectedKnowledgeEdges.length} linked concepts</p>
            <div className="flex flex-wrap gap-1">{selectedKnowledgeEdges.slice(0,12).map(edge => <span key={edge.source+edge.target} className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">{edge.source === selectedGraphNode ? edge.target : edge.source} ({edge.weight})</span>)}</div>
            <div className="max-h-24 overflow-auto space-y-0.5">{selectedKnowledgeNode.sources.slice(0,20).map(source => <div key={source} className="text-slate-300">{source}</div>)}</div>
          </div>}
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="max-h-40 overflow-auto space-y-1">{knowledgeGraph.nodes.slice(0,20).map(node =>
              <button type="button" key={node.id} onClick={() => setSelectedGraphNode(node.id)} aria-pressed={selectedGraphNode === node.id} className={"flex w-full justify-between gap-2 rounded border px-2 py-1 text-left text-[10px] " + (selectedGraphNode === node.id ? "border-amber-400/50 bg-amber-500/10" : "border-slate-800")}><span className="truncate text-slate-200">{node.label}</span><span className="text-slate-500">{node.mentions}</span></button>)}</div>
            <div className="max-h-40 overflow-auto space-y-1">{knowledgeGraph.edges.slice(0,20).map(edge =>
              <div key={edge.source+edge.target} className="rounded border border-slate-800 px-2 py-1 text-[10px]"><div className="text-sky-200">{edge.source} ↔ {edge.target}</div><div className="text-slate-500">{edge.weight} shared chunks · evidence: {edge.sources.slice(0,2).join(', ')}</div></div>)}</div>
          </div>
        </div> : <p className="text-[10px] text-slate-500">Add or enable knowledge documents to build a local concept map.</p>}
        <p className="text-[9px] text-amber-300/80">Links mean terms appeared in the same text chunk; they are not verified semantic relationships. Retrieval preview retains source line citations.</p>
      </div>

      <div className="rounded border border-slate-800 bg-[#0D1016] p-2 space-y-1.5">
        <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
          <Search className="h-3 w-3" />
          <span>Test retrieval &amp; citations</span>
          <input
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            placeholder="Type keywords to inspect matched chunks…"
            className="ml-1 flex-1 rounded border border-slate-700 bg-[#0B0F15] px-2 py-0.5 text-[10px] text-slate-100"
          />
        </label>
        {previewResult && (
          previewResult.hits.length > 0 ? (
            <div className="space-y-1 text-[10px]">
              {previewResult.hits.map((hit) => (
                <div key={`${hit.docId}-${hit.chunkIndex}`} className="rounded border border-slate-800 bg-[#0B0F15] p-1.5">
                  <div className="flex items-center justify-between text-emerald-300">
                    <span>{hit.docName} · lines {hit.lineStart}–{hit.lineEnd}</span>
                    <span className="text-slate-500 tabular-nums">
                      score {hit.score} (lex {hit.lexicalScore ?? 0} · vec {hit.vectorScore ?? 0})
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-slate-300">{hit.text}</p>
                </div>
              ))}
              {previewResult.truncated && (
                <p className="text-amber-300">Output truncated to {charBudget.toLocaleString()}-char budget.</p>
              )}
            </div>
          ) : (
            <p className="text-[10px] text-slate-500">No matching excerpts found for those keywords.</p>
          )
        )}
      </div>

      {confirmDialog}
    </section>
  );
};
