import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Calendar,
  ExternalLink,
  HardDrive,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { JinkyDriveTab, JinkyGmailTab } from './JinkyWorkspaceTabs';
import {
  clearGoogleCalendarAccessToken,
  initGoogleCalendarAuth,
  signInForGoogleCalendar,
  signOutGoogleCalendar,
} from '../../utils/googleCalendarAuth';
import {
  GoogleCalendarApiError,
  createCalendarEvent,
  createDefaultEventDraft,
  deleteCalendarEvent,
  eventToDraft,
  formatCalendarEventRange,
  formatDraftRange,
  listCalendarEvents,
  updateCalendarEvent,
  type CalendarEventDraft,
  type GoogleCalendarEvent,
} from '../../utils/googleCalendarApi';
import { InfoTooltip } from '../help/InfoTooltip';
import { useInlineConfirm } from '../common/InlineConfirmDialog';

interface JinkyGoogleCalendarPanelProps {
  onActivity?: (message: string, detail?: string, tone?: 'normal' | 'success' | 'error') => void;
}

const RANGE_OPTIONS = [
  { label: 'Next 7 days', days: 7 },
  { label: 'Next 30 days', days: 30 },
  { label: 'Next 90 days', days: 90 },
] as const;

export const JinkyGoogleCalendarPanel: React.FC<JinkyGoogleCalendarPanelProps> = ({
  onActivity,
}) => {
  const { requestConfirm, confirmDialog } = useInlineConfirm();

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [daysAhead, setDaysAhead] = useState<number>(30);
  const [searchQuery, setSearchQuery] = useState('');
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editorMode, setEditorMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CalendarEventDraft>(() => createDefaultEventDraft());
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'calendar' | 'gmail' | 'drive'>('calendar');

  const handleSessionExpired = useCallback((message: string) => {
    clearGoogleCalendarAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setEvents([]);
    setAuthNotice(message);
  }, []);

  const loadEvents = useCallback(
    async (token: string, rangeDays: number, query: string) => {
      setIsLoadingEvents(true);
      setError(null);
      try {
        const items = await listCalendarEvents(token, {
          daysAhead: rangeDays,
          query,
        });
        setEvents(items);
        onActivity?.(
          'Google Calendar events loaded',
          `${items.length} event(s) in the next ${rangeDays} days`,
          'normal'
        );
      } catch (err) {
        if (err instanceof GoogleCalendarApiError && err.status === 401) {
          clearGoogleCalendarAccessToken();
          setAccessToken(null);
          setNeedsAuth(true);
          setEvents([]);
          setAuthNotice('Your Google Calendar session expired. Please sign in again.');
          return;
        }
        const message = err instanceof Error ? err.message : 'Unable to load Google Calendar events.';
        setError(message);
        onActivity?.('Google Calendar load failed', message, 'error');
      } finally {
        setIsLoadingEvents(false);
      }
    },
    [onActivity]
  );

  useEffect(() => {
    const unsubscribe = initGoogleCalendarAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
        setEvents([]);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!needsAuth && accessToken) {
      void loadEvents(accessToken, daysAhead, searchQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAuth, accessToken, daysAhead]);

  const handleReapprovePermissions = useCallback(async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setError(null);
    try {
      const result = await signInForGoogleCalendar({ forceConsent: true });
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      onActivity?.(
        'Google Workspace permissions refreshed',
        result.user.email || result.user.displayName || 'Account refreshed',
        'success'
      );
    } catch (err) {
      const message =
        err instanceof Error && /popup-closed|cancelled/i.test(err.message)
          ? 'Permission update was cancelled.'
          : 'Unable to reopen Google consent. Please allow pop-ups and try again.';
      setError(message);
      onActivity?.('Google Workspace re-approval failed', message, 'error');
    } finally {
      setIsSigningIn(false);
    }
  }, [onActivity]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setError(null);
    try {
      const result = await signInForGoogleCalendar({ forceConsent: false });
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      onActivity?.(
        'Google Workspace connected',
        result.user.email || result.user.displayName || 'Account connected',
        'success'
      );
    } catch (err) {
      const message =
        err instanceof Error && /popup-closed|cancelled/i.test(err.message)
          ? 'Sign-in was cancelled. Click "Sign in with Google" to try again.'
          : 'Sign-in could not be completed. Please allow pop-ups and try again.';
      setAuthNotice(message);
      onActivity?.('Google Workspace sign-in cancelled', message, 'error');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleCalendar();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setEvents([]);
    setEditorMode('closed');
    setEditingEventId(null);
    setFeedback(null);
    setError(null);
    onActivity?.('Google Calendar disconnected', undefined, 'normal');
  };

  const openCreateForm = () => {
    setDraft(createDefaultEventDraft());
    setEditingEventId(null);
    setEditorMode('create');
    setError(null);
    setFeedback(null);
  };

  const openEditForm = (event: GoogleCalendarEvent) => {
    setDraft(eventToDraft(event));
    setEditingEventId(event.id);
    setEditorMode('edit');
    setError(null);
    setFeedback(null);
  };

  const closeEditor = () => {
    setEditorMode('closed');
    setEditingEventId(null);
    setError(null);
  };

  const handleToggleAllDay = (allDay: boolean) => {
    setDraft((current) => {
      if (allDay) {
        const startDate = current.startValue.slice(0, 10) || new Date().toISOString().slice(0, 10);
        const endDate = current.endValue.slice(0, 10) || startDate;
        return {
          ...current,
          allDay: true,
          startValue: startDate,
          endValue: endDate >= startDate ? endDate : startDate,
        };
      }
      const startDate = current.startValue.slice(0, 10) || new Date().toISOString().slice(0, 10);
      const endDate = current.endValue.slice(0, 10) || startDate;
      return {
        ...current,
        allDay: false,
        startValue: `${startDate}T09:00`,
        endValue: `${endDate >= startDate ? endDate : startDate}T10:00`,
      };
    });
  };

  const handleSubmitDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) {
      setNeedsAuth(true);
      return;
    }

    const title = draft.summary.trim();
    if (!title) {
      setError('Please enter an event title.');
      return;
    }

    const isEditing = editorMode === 'edit' && editingEventId !== null;
    const confirmed = await requestConfirm({
      title: isEditing ? 'Update Google Calendar event?' : 'Create Google Calendar event?',
      message: isEditing
        ? 'Confirm the changes to apply to your primary Google Calendar.'
        : 'This will add a new event to your primary Google Calendar.',
      details: [
        `Title: ${title}`,
        `When: ${formatDraftRange(draft)}`,
        ...(draft.location.trim() ? [`Location: ${draft.location.trim()}`] : []),
        ...(draft.description.trim() ? [`Notes: ${draft.description.trim().slice(0, 120)}`] : []),
      ],
      confirmLabel: isEditing ? 'Update event' : 'Create event',
      cancelLabel: 'Cancel',
      tone: 'default',
    });
    if (!confirmed) return;

    setIsSaving(true);
    setError(null);
    setFeedback(null);
    try {
      if (isEditing && editingEventId) {
        await updateCalendarEvent(accessToken, editingEventId, draft);
        setFeedback(`Updated "${title}".`);
        onActivity?.('Google Calendar event updated', title, 'success');
      } else {
        await createCalendarEvent(accessToken, draft);
        setFeedback(`Created "${title}".`);
        onActivity?.('Google Calendar event created', title, 'success');
      }
      setEditorMode('closed');
      setEditingEventId(null);
      await loadEvents(accessToken, daysAhead, searchQuery);
    } catch (err) {
      if (err instanceof GoogleCalendarApiError && err.status === 401) {
        clearGoogleCalendarAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google Calendar session expired. Please sign in again.');
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to save calendar event.';
      setError(message);
      onActivity?.('Google Calendar save failed', message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEvent = async (event: GoogleCalendarEvent) => {
    if (!accessToken) {
      setNeedsAuth(true);
      return;
    }

    const title = event.summary || '(Untitled event)';
    const confirmed = await requestConfirm({
      title: 'Remove Google Calendar event?',
      message: 'This will permanently remove the event from your primary Google Calendar.',
      details: [
        `Title: ${title}`,
        `When: ${formatCalendarEventRange(event)}`,
        ...(event.location ? [`Location: ${event.location}`] : []),
      ],
      confirmLabel: 'Remove event',
      cancelLabel: 'Keep event',
      tone: 'danger',
    });
    if (!confirmed) return;

    setDeletingId(event.id);
    setError(null);
    setFeedback(null);
    try {
      await deleteCalendarEvent(accessToken, event.id);
      setFeedback(`Removed "${title}".`);
      onActivity?.('Google Calendar event removed', title, 'success');
      await loadEvents(accessToken, daysAhead, searchQuery);
    } catch (err) {
      if (err instanceof GoogleCalendarApiError && err.status === 401) {
        clearGoogleCalendarAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setAuthNotice('Your Google Calendar session expired. Please sign in again.');
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to remove calendar event.';
      setError(message);
      onActivity?.('Google Calendar delete failed', message, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (accessToken) {
      void loadEvents(accessToken, daysAhead, searchQuery);
    }
  };

  return (
    <section
      aria-label="Google Calendar"
      className="rounded-md border border-slate-700 bg-[#0D1016] p-3 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 text-sky-400" />
          <h3 className="text-xs font-semibold text-slate-100">Google Workspace</h3>
          <InfoTooltip
            label="About Google Workspace"
            description="Connect Google Calendar, Gmail, and Google Drive with your permission. View or edit calendar events, search emails and create drafts (never sent automatically), and browse Drive files. Every write action asks for confirmation first."
          />
        </div>
        {!needsAuth && user && (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-slate-400 truncate max-w-[200px]">
              {user.displayName || user.email}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              Disconnect
            </button>
          </div>
        )}
      </div>

      {isCheckingAuth ? (
        <div className="py-6 text-center text-xs text-slate-400">Checking Google session…</div>
      ) : needsAuth ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-slate-800 bg-[#090C12] px-4 py-6 text-center space-y-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-500/30 bg-sky-500/10">
            <Calendar className="h-5 w-5 text-sky-300" />
          </div>
          <div className="space-y-1 max-w-md">
            <h4 className="text-sm font-semibold text-slate-100">Connect Google Calendar, Gmail &amp; Drive</h4>
            <p className="text-xs text-slate-400">
              Sign in with Google to view and update calendar events, search emails and create drafts, and browse Drive files with your permission. Every change requires confirmation first.
            </p>
          </div>
          {authNotice && (
            <div className="rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200 max-w-md">
              {authNotice}
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleSignIn()}
            disabled={isSigningIn}
            className="inline-flex items-center gap-3 rounded-full border border-[#747775] bg-white px-4 py-2 text-sm font-medium text-[#1F1F1F] shadow-sm transition-colors hover:bg-[#F8F9FA] disabled:opacity-60 cursor-pointer"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="h-[18px] w-[18px] shrink-0"
              aria-hidden="true"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
            <span>{isSigningIn ? 'Signing in…' : 'Sign in with Google'}</span>
          </button>
          <p className="text-[10px] text-slate-500">
            Access stays in memory only for this session and clears when you disconnect or close the tab.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1 border-b border-slate-800 pb-2" role="tablist" aria-label="Google Workspace services">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'calendar'}
              onClick={() => setActiveTab('calendar')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer ${activeTab === 'calendar' ? 'bg-sky-500/20 text-sky-100 border border-sky-500/50' : 'text-slate-400 border border-transparent hover:bg-slate-800 hover:text-slate-200'}`}
            >
              <Calendar className="h-3 w-3" /> Calendar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'gmail'}
              onClick={() => setActiveTab('gmail')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer ${activeTab === 'gmail' ? 'bg-sky-500/20 text-sky-100 border border-sky-500/50' : 'text-slate-400 border border-transparent hover:bg-slate-800 hover:text-slate-200'}`}
            >
              <Mail className="h-3 w-3" /> Gmail
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'drive'}
              onClick={() => setActiveTab('drive')}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer ${activeTab === 'drive' ? 'bg-sky-500/20 text-sky-100 border border-sky-500/50' : 'text-slate-400 border border-transparent hover:bg-slate-800 hover:text-slate-200'}`}
            >
              <HardDrive className="h-3 w-3" /> Drive
            </button>
          </div>

          {activeTab === 'gmail' && accessToken ? (
            <JinkyGmailTab
              accessToken={accessToken}
              onSessionExpired={handleSessionExpired}
              onReapprove={handleReapprovePermissions}
              isReapproving={isSigningIn}
              requestConfirm={requestConfirm}
              onActivity={onActivity}
            />
          ) : activeTab === 'drive' && accessToken ? (
            <JinkyDriveTab
              accessToken={accessToken}
              onSessionExpired={handleSessionExpired}
              onReapprove={handleReapprovePermissions}
              isReapproving={isSigningIn}
              onActivity={onActivity}
            />
          ) : (
          <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="flex flex-1 min-w-[200px] items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events…"
                  className="w-full rounded border border-slate-700 bg-[#090C12] pl-7 pr-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isLoadingEvents}
                className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Search
              </button>
            </form>

            <select
              aria-label="Date range"
              value={daysAhead}
              onChange={(e) => setDaysAhead(Number(e.target.value))}
              className="rounded border border-slate-700 bg-[#090C12] px-2 py-1 text-[11px] text-slate-200"
            >
              {RANGE_OPTIONS.map((opt) => (
                <option key={opt.days} value={opt.days}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => accessToken && void loadEvents(accessToken, daysAhead, searchQuery)}
              disabled={isLoadingEvents}
              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${isLoadingEvents ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1 rounded border border-sky-500/60 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              New event
            </button>
          </div>

          {error && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => accessToken && void loadEvents(accessToken, daysAhead, searchQuery)}
                className="rounded border border-red-400/50 px-2 py-0.5 text-[10px] hover:bg-red-500/20 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {feedback && (
            <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200">
              {feedback}
            </div>
          )}

          {editorMode !== 'closed' && (
            <form
              onSubmit={(e) => void handleSubmitDraft(e)}
              className="rounded-md border border-sky-500/40 bg-[#090C12] p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <h4 className="text-xs font-semibold text-sky-200">
                  {editorMode === 'edit' ? 'Edit Calendar Event' : 'Create Calendar Event'}
                </h4>
                <button
                  type="button"
                  onClick={closeEditor}
                  aria-label="Close event form"
                  className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="space-y-1 text-[11px] text-slate-300 sm:col-span-2">
                  <span>Title</span>
                  <input
                    type="text"
                    required
                    value={draft.summary}
                    onChange={(e) => setDraft((c) => ({ ...c, summary: e.target.value }))}
                    placeholder="e.g. Project review"
                    className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={draft.allDay}
                    onChange={(e) => handleToggleAllDay(e.target.checked)}
                  />
                  All-day event
                </label>

                <label className="space-y-1 text-[11px] text-slate-300">
                  <span>Start</span>
                  <input
                    type={draft.allDay ? 'date' : 'datetime-local'}
                    required
                    value={draft.startValue}
                    onChange={(e) => setDraft((c) => ({ ...c, startValue: e.target.value }))}
                    className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="space-y-1 text-[11px] text-slate-300">
                  <span>End</span>
                  <input
                    type={draft.allDay ? 'date' : 'datetime-local'}
                    required
                    value={draft.endValue}
                    onChange={(e) => setDraft((c) => ({ ...c, endValue: e.target.value }))}
                    className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="space-y-1 text-[11px] text-slate-300 sm:col-span-2">
                  <span>Location (optional)</span>
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => setDraft((c) => ({ ...c, location: e.target.value }))}
                    placeholder="Meeting link or address"
                    className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <label className="space-y-1 text-[11px] text-slate-300 sm:col-span-2">
                  <span>Description (optional)</span>
                  <textarea
                    rows={2}
                    value={draft.description}
                    onChange={(e) => setDraft((c) => ({ ...c, description: e.target.value }))}
                    placeholder="Notes or agenda"
                    className="w-full rounded border border-slate-700 bg-[#0D1016] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeEditor}
                  className="rounded border border-slate-700 px-3 py-1 text-[11px] text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded border border-sky-500/60 bg-sky-600/30 px-3 py-1 text-[11px] font-medium text-sky-100 hover:bg-sky-600/50 disabled:opacity-50 cursor-pointer"
                >
                  {isSaving
                    ? 'Saving…'
                    : editorMode === 'edit'
                      ? 'Review & update'
                      : 'Review & create'}
                </button>
              </div>
            </form>
          )}

          {isLoadingEvents ? (
            <div className="space-y-2" aria-busy="true" aria-label="Loading calendar events">
              {[0, 1, 2].map((key) => (
                <div
                  key={key}
                  className="h-14 animate-pulse rounded border border-slate-800 bg-[#090C12]"
                />
              ))}
            </div>
          ) : error ? null : events.length === 0 ? (
            <div className="rounded border border-slate-800 bg-[#090C12] px-4 py-6 text-center text-xs text-slate-400">
              {searchQuery.trim()
                ? `No events matched "${searchQuery.trim()}" in the next ${daysAhead} days.`
                : `No upcoming events found in the next ${daysAhead} days.`}
            </div>
          ) : (
            <ul className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded border border-slate-800 bg-[#090C12] p-2.5"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-slate-100">
                        {event.summary || '(Untitled event)'}
                      </span>
                      {event.htmlLink && (
                        <a
                          href={event.htmlLink}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open in Google Calendar"
                          className="text-slate-500 hover:text-sky-300 shrink-0"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <p className="text-[11px] text-sky-300/90">
                      {formatCalendarEventRange(event)}
                    </p>
                    {event.location && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{event.location}</span>
                      </p>
                    )}
                    {event.description && (
                      <p className="text-[11px] text-slate-400 line-clamp-2 whitespace-pre-line">
                        {event.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditForm(event)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEvent(event)}
                      disabled={deletingId === event.id}
                      className="inline-flex items-center gap-1 rounded border border-red-500/40 px-2 py-1 text-[10px] text-red-200 hover:bg-red-500/15 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      {deletingId === event.id ? 'Removing…' : 'Remove'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          </div>
          )}
        </div>
      )}

      {confirmDialog}
    </section>
  );
};
