import React, { useCallback, useState } from 'react';
import { ExternalLink, FileText, Folder, HardDrive, Mail, Plus, RefreshCw, Search, X } from 'lucide-react';
import {
  GoogleWorkspaceApiError,
  createGmailDraft,
  describeDriveMimeType,
  formatDriveFileSize,
  formatWorkspaceErrorInfo,
  listDriveFiles,
  listGmailMessages,
  type GmailMessageSummary,
  type GoogleDriveFileItem,
  type WorkspaceErrorInfo,
} from '../../utils/googleWorkspaceApi';
import type { InlineConfirmOptions } from '../common/InlineConfirmDialog';

interface GmailTabProps {
  accessToken: string;
  onSessionExpired: (message: string) => void;
  onReapprove?: () => Promise<void>;
  isReapproving?: boolean;
  requestConfirm: (options: InlineConfirmOptions) => Promise<boolean>;
  onActivity?: (message: string, detail?: string, tone?: 'normal' | 'success' | 'error') => void;
}

export const JinkyGmailTab: React.FC<GmailTabProps> = ({
  accessToken,
  onSessionExpired,
  onReapprove,
  isReapproving = false,
  requestConfirm,
  onActivity,
}) => {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorInfo, setErrorInfo] = useState<WorkspaceErrorInfo | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [draftOpen, setDraftOpen] = useState(false);
  const [draftTo, setDraftTo] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);

  const loadMessages = useCallback(async (searchText: string) => {
    setLoading(true);
    setErrorInfo(null);
    try {
      const items = await listGmailMessages(accessToken, { query: searchText, maxResults: 12 });
      setMessages(items);
      onActivity?.('Gmail loaded', `${items.length} message(s)`, 'normal');
    } catch (err) {
      if (err instanceof GoogleWorkspaceApiError && err.status === 401) {
        onSessionExpired('Your Google session expired. Please sign in again.');
        return;
      }
      const info = formatWorkspaceErrorInfo('gmail', err, 'Unable to load Gmail messages.');
      setErrorInfo(info);
      onActivity?.('Gmail load failed', info.detail ? `${info.message} (${info.detail})` : info.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [accessToken, onActivity, onSessionExpired]);

  React.useEffect(() => {
    void loadMessages('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleCreateDraft = async (event: React.FormEvent) => {
    event.preventDefault();
    const subject = draftSubject.trim();
    const to = draftTo.trim();
    if (!subject && !draftBody.trim()) {
      setErrorInfo({ message: 'Enter a subject or message body for the draft.', canReapprove: false });
      return;
    }
    const confirmed = await requestConfirm({
      title: 'Save Gmail draft?',
      message: 'This creates a draft in your Gmail Drafts folder. It will NOT be sent automatically.',
      details: [
        ...(to ? [`To: ${to}`] : ['To: (blank)']),
        `Subject: ${subject || '(No subject)'}`,
      ],
      confirmLabel: 'Save draft',
      cancelLabel: 'Cancel',
      tone: 'default',
    });
    if (!confirmed) return;

    setSavingDraft(true);
    setErrorInfo(null);
    setFeedback(null);
    try {
      await createGmailDraft(accessToken, { to, subject, body: draftBody });
      setFeedback(`Saved draft "${subject || '(No subject)'}" to Gmail Drafts.`);
      setDraftOpen(false);
      setDraftTo('');
      setDraftSubject('');
      setDraftBody('');
      onActivity?.('Gmail draft saved', subject || '(No subject)', 'success');
    } catch (err) {
      if (err instanceof GoogleWorkspaceApiError && err.status === 401) {
        onSessionExpired('Your Google session expired. Please sign in again.');
        return;
      }
      const info = formatWorkspaceErrorInfo('gmail', err, 'Unable to save Gmail draft.');
      setErrorInfo(info);
      onActivity?.('Gmail draft failed', info.detail ? `${info.message} (${info.detail})` : info.message, 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadMessages(query);
          }}
          className="flex flex-1 min-w-[200px] items-center gap-1.5"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Gmail (e.g. from:alice subject:invoice)…"
              className="w-full rounded border border-slate-700 bg-[#090C12] pl-7 pr-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            Search
          </button>
        </form>
        <button
          type="button"
          onClick={() => void loadMessages(query)}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button
          type="button"
          onClick={() => {
            setDraftOpen((prev) => !prev);
            setErrorInfo(null);
            setFeedback(null);
          }}
          className="inline-flex items-center gap-1 rounded border border-sky-500/60 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 cursor-pointer"
        >
          <Plus className="h-3 w-3" /> New draft
        </button>
      </div>

      {errorInfo && (
        <div className="space-y-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          <div>{errorInfo.message}</div>
          {errorInfo.detail && (
            <div className="rounded bg-black/30 px-2 py-1 font-mono text-[10px] text-red-100/90 break-words">
              Google returned: {errorInfo.detail}
            </div>
          )}
          {(errorInfo.actionUrl || (errorInfo.canReapprove && onReapprove)) && (
            <div className="flex flex-wrap gap-2">
              {errorInfo.actionUrl && (
                <a
                  href={errorInfo.actionUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-sky-400/60 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-sky-500/25"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>{errorInfo.actionLabel ?? 'Open Google Cloud Console'}</span>
                </a>
              )}
              {errorInfo.canReapprove && onReapprove && (
                <button
                  type="button"
                  onClick={() => void onReapprove()}
                  disabled={isReapproving}
                  className="rounded border border-amber-400/60 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                >
                  {isReapproving ? 'Opening Google consent…' : 'Re-approve permissions'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {feedback && (
        <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">{feedback}</div>
      )}

      {draftOpen && (
        <form
          onSubmit={(e) => void handleCreateDraft(e)}
          className="rounded-md border border-sky-500/40 bg-[#090C12] p-3 space-y-2"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <h4 className="text-xs font-semibold text-sky-200">Create Gmail Draft (not sent automatically)</h4>
            <button
              type="button"
              onClick={() => setDraftOpen(false)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
              aria-label="Close draft form"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            type="email"
            value={draftTo}
            onChange={(e) => setDraftTo(e.target.value)}
            placeholder="To (optional email address)"
            className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          />
          <input
            type="text"
            value={draftSubject}
            onChange={(e) => setDraftSubject(e.target.value)}
            placeholder="Subject"
            className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          />
          <textarea
            rows={4}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            placeholder="Write your email draft…"
            className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDraftOpen(false)}
              className="rounded border border-slate-700 px-3 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingDraft}
              className="rounded border border-sky-500/60 bg-sky-600/30 px-3 py-1 text-[11px] font-medium text-sky-100 hover:bg-sky-600/50 disabled:opacity-50 cursor-pointer"
            >
              {savingDraft ? 'Saving…' : 'Review & save draft'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded border border-slate-800 bg-[#090C12]" />
          ))}
        </div>
      ) : errorInfo ? null : messages.length === 0 ? (
        <div className="rounded border border-slate-800 bg-[#090C12] px-4 py-6 text-center text-xs text-slate-400">
          {query.trim() ? `No emails matched "${query.trim()}".` : 'No recent Gmail messages found.'}
        </div>
      ) : (
        <ul className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
          {messages.map((msg) => (
            <li key={msg.id} className="rounded border border-slate-800 bg-[#090C12] p-2.5 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Mail className="h-3 w-3 shrink-0 text-sky-400" />
                  <span className="truncate">{msg.subject}</span>
                </span>
                <a
                  href={`https://mail.google.com/mail/u/0/#inbox/${encodeURIComponent(msg.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-slate-500 hover:text-sky-300"
                  aria-label="Open in Gmail"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400">
                <span className="truncate">{msg.from}</span>
                {msg.date && <span className="shrink-0">{msg.date}</span>}
              </div>
              {msg.snippet && (
                <p className="line-clamp-2 text-[11px] text-slate-300">{msg.snippet}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

interface DriveTabProps {
  accessToken: string;
  onSessionExpired: (message: string) => void;
  onReapprove?: () => Promise<void>;
  isReapproving?: boolean;
  onActivity?: (message: string, detail?: string, tone?: 'normal' | 'success' | 'error') => void;
}

export const JinkyDriveTab: React.FC<DriveTabProps> = ({
  accessToken,
  onSessionExpired,
  onReapprove,
  isReapproving = false,
  onActivity,
}) => {
  const [query, setQuery] = useState('');
  const [files, setFiles] = useState<GoogleDriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorInfo, setErrorInfo] = useState<WorkspaceErrorInfo | null>(null);

  const loadFiles = useCallback(async (searchText: string) => {
    setLoading(true);
    setErrorInfo(null);
    try {
      const items = await listDriveFiles(accessToken, { query: searchText, pageSize: 15 });
      setFiles(items);
      onActivity?.('Google Drive loaded', `${items.length} file(s)`, 'normal');
    } catch (err) {
      if (err instanceof GoogleWorkspaceApiError && err.status === 401) {
        onSessionExpired('Your Google session expired. Please sign in again.');
        return;
      }
      const info = formatWorkspaceErrorInfo('drive', err, 'Unable to load Google Drive files.');
      setErrorInfo(info);
      onActivity?.('Google Drive load failed', info.detail ? `${info.message} (${info.detail})` : info.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [accessToken, onActivity, onSessionExpired]);

  React.useEffect(() => {
    void loadFiles('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadFiles(query);
          }}
          className="flex flex-1 min-w-[200px] items-center gap-1.5"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Google Drive file names…"
              className="w-full rounded border border-slate-700 bg-[#090C12] pl-7 pr-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            Search
          </button>
        </form>
        <button
          type="button"
          onClick={() => void loadFiles(query)}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {errorInfo && (
        <div className="space-y-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          <div>{errorInfo.message}</div>
          {errorInfo.detail && (
            <div className="rounded bg-black/30 px-2 py-1 font-mono text-[10px] text-red-100/90 break-words">
              Google returned: {errorInfo.detail}
            </div>
          )}
          {(errorInfo.actionUrl || (errorInfo.canReapprove && onReapprove)) && (
            <div className="flex flex-wrap gap-2">
              {errorInfo.actionUrl && (
                <a
                  href={errorInfo.actionUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-sky-400/60 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-sky-500/25"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>{errorInfo.actionLabel ?? 'Open Google Cloud Console'}</span>
                </a>
              )}
              {errorInfo.canReapprove && onReapprove && (
                <button
                  type="button"
                  onClick={() => void onReapprove()}
                  disabled={isReapproving}
                  className="rounded border border-amber-400/60 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                >
                  {isReapproving ? 'Opening Google consent…' : 'Re-approve permissions'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded border border-slate-800 bg-[#090C12]" />
          ))}
        </div>
      ) : errorInfo ? null : files.length === 0 ? (
        <div className="rounded border border-slate-800 bg-[#090C12] px-4 py-6 text-center text-xs text-slate-400">
          {query.trim() ? `No Drive files matched "${query.trim()}".` : 'No Google Drive files found.'}
        </div>
      ) : (
        <ul className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
          {files.map((file) => {
            const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
            const updated = file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : '';
            return (
              <li
                key={file.id}
                className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-[#090C12] p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {isFolder ? (
                    <Folder className="h-4 w-4 shrink-0 text-amber-300" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-sky-400" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-100">{file.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {describeDriveMimeType(file.mimeType)}
                      {!isFolder && file.size ? ` · ${formatDriveFileSize(file.size)}` : ''}
                      {updated ? ` · Updated ${updated}` : ''}
                    </div>
                  </div>
                </div>
                {file.webViewLink ? (
                  <a
                    href={file.webViewLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-800"
                  >
                    <ExternalLink className="h-3 w-3" /> Open
                  </a>
                ) : (
                  <HardDrive className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
