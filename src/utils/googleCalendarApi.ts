export interface GoogleCalendarEventDateTime {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}

export interface GoogleCalendarEvent {
  id: string;
  status?: string;
  htmlLink?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: GoogleCalendarEventDateTime;
  end?: GoogleCalendarEventDateTime;
  updated?: string;
  creator?: { email?: string; displayName?: string };
  organizer?: { email?: string; displayName?: string };
}

export interface CalendarEventDraft {
  summary: string;
  description: string;
  location: string;
  allDay: boolean;
  /** YYYY-MM-DD when allDay is true, or YYYY-MM-DDTHH:mm when allDay is false */
  startValue: string;
  /** YYYY-MM-DD (inclusive end date for UI) when allDay is true, or YYYY-MM-DDTHH:mm when allDay is false */
  endValue: string;
}

export class GoogleCalendarApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleCalendarApiError';
    this.status = status;
  }
}

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    if (data?.error?.message) return data.error.message;
  } catch {
    // ignore JSON parse failure
  }
  if (res.status === 401) return 'Your Google Calendar session has expired. Please sign in again.';
  if (res.status === 403) return 'Access to Google Calendar was denied. Please check your permissions and try again.';
  return `Google Calendar request failed (HTTP ${res.status}).`;
}

function addDaysToIsoDate(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, (month || 1) - 1, (day || 1) + days));
  return dt.toISOString().slice(0, 10);
}

function toLocalDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toLocalDateTimeInputValue(date: Date): string {
  const datePart = toLocalDateInputValue(date);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${datePart}T${hh}:${mm}`;
}

export function createDefaultEventDraft(): CalendarEventDraft {
  const start = new Date();
  start.setMinutes(Math.ceil(start.getMinutes() / 30) * 30, 0, 0);
  if (start.getTime() <= Date.now()) {
    start.setMinutes(start.getMinutes() + 30);
  }
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    summary: '',
    description: '',
    location: '',
    allDay: false,
    startValue: toLocalDateTimeInputValue(start),
    endValue: toLocalDateTimeInputValue(end),
  };
}

export function eventToDraft(event: GoogleCalendarEvent): CalendarEventDraft {
  const isAllDay = Boolean(event.start?.date && !event.start?.dateTime);
  if (isAllDay && event.start?.date) {
    const startDate = event.start.date;
    const rawEnd = event.end?.date;
    // Google Calendar all-day end.date is exclusive; convert to inclusive for the form.
    const inclusiveEnd = rawEnd && rawEnd > startDate ? addDaysToIsoDate(rawEnd, -1) : startDate;
    return {
      summary: event.summary ?? '',
      description: event.description ?? '',
      location: event.location ?? '',
      allDay: true,
      startValue: startDate,
      endValue: inclusiveEnd,
    };
  }
  const startDt = event.start?.dateTime ? new Date(event.start.dateTime) : new Date();
  const endDt = event.end?.dateTime
    ? new Date(event.end.dateTime)
    : new Date(startDt.getTime() + 60 * 60 * 1000);
  return {
    summary: event.summary ?? '',
    description: event.description ?? '',
    location: event.location ?? '',
    allDay: false,
    startValue: toLocalDateTimeInputValue(startDt),
    endValue: toLocalDateTimeInputValue(endDt),
  };
}

function buildEventPayload(draft: CalendarEventDraft): Record<string, unknown> {
  const summary = draft.summary.trim();
  if (!summary) {
    throw new Error('Event title is required.');
  }

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const payload: Record<string, unknown> = {
    summary,
    description: draft.description.trim() || undefined,
    location: draft.location.trim() || undefined,
  };

  if (draft.allDay) {
    if (!draft.startValue) throw new Error('Start date is required.');
    const endInclusive = draft.endValue && draft.endValue >= draft.startValue
      ? draft.endValue
      : draft.startValue;
    payload.start = { date: draft.startValue };
    payload.end = { date: addDaysToIsoDate(endInclusive, 1) };
  } else {
    const startDate = new Date(draft.startValue);
    const endDate = new Date(draft.endValue);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new Error('Please enter valid start and end dates and times.');
    }
    if (endDate.getTime() <= startDate.getTime()) {
      throw new Error('End time must be after start time.');
    }
    payload.start = { dateTime: startDate.toISOString(), timeZone };
    payload.end = { dateTime: endDate.toISOString(), timeZone };
  }

  return payload;
}

export function formatCalendarEventRange(event: GoogleCalendarEvent): string {
  const isAllDay = Boolean(event.start?.date && !event.start?.dateTime);
  if (isAllDay && event.start?.date) {
    const startDate = event.start.date;
    const rawEnd = event.end?.date;
    const inclusiveEnd = rawEnd && rawEnd > startDate ? addDaysToIsoDate(rawEnd, -1) : startDate;
    return inclusiveEnd !== startDate
      ? `${startDate} to ${inclusiveEnd} (All day)`
      : `${startDate} (All day)`;
  }
  if (!event.start?.dateTime) return 'Time not set';
  const startDt = new Date(event.start.dateTime);
  const endDt = event.end?.dateTime ? new Date(event.end.dateTime) : null;
  const dateFmt = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const startLabel = `${dateFmt.format(startDt)}, ${timeFmt.format(startDt)}`;
  if (!endDt || Number.isNaN(endDt.getTime())) return startLabel;
  const sameDay = toLocalDateInputValue(startDt) === toLocalDateInputValue(endDt);
  return sameDay
    ? `${startLabel} – ${timeFmt.format(endDt)}`
    : `${startLabel} – ${dateFmt.format(endDt)}, ${timeFmt.format(endDt)}`;
}

export function formatDraftRange(draft: CalendarEventDraft): string {
  if (draft.allDay) {
    return draft.endValue && draft.endValue > draft.startValue
      ? `${draft.startValue} to ${draft.endValue} (All day)`
      : `${draft.startValue} (All day)`;
  }
  const startLabel = draft.startValue.replace('T', ' ');
  const endLabel = draft.endValue.replace('T', ' ');
  return `${startLabel} to ${endLabel}`;
}

export async function listCalendarEvents(
  accessToken: string,
  options: { daysAhead?: number; maxResults?: number; query?: string } = {}
): Promise<GoogleCalendarEvent[]> {
  const daysAhead = options.daysAhead ?? 30;
  const maxResults = options.maxResults ?? 50;
  const now = new Date();
  const timeMin = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const timeMax = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin,
    timeMax,
    maxResults: String(maxResults),
  });
  if (options.query?.trim()) {
    params.set('q', options.query.trim());
  }

  const res = await fetch(`${CALENDAR_API_BASE}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new GoogleCalendarApiError(await parseErrorResponse(res), res.status);
  }
  const data = (await res.json()) as { items?: GoogleCalendarEvent[] };
  return Array.isArray(data.items)
    ? data.items.filter((item) => item.status !== 'cancelled')
    : [];
}

export async function createCalendarEvent(
  accessToken: string,
  draft: CalendarEventDraft
): Promise<GoogleCalendarEvent> {
  const body = buildEventPayload(draft);
  const res = await fetch(CALENDAR_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new GoogleCalendarApiError(await parseErrorResponse(res), res.status);
  }
  return (await res.json()) as GoogleCalendarEvent;
}

export async function updateCalendarEvent(
  accessToken: string,
  eventId: string,
  draft: CalendarEventDraft
): Promise<GoogleCalendarEvent> {
  const body = buildEventPayload(draft);
  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new GoogleCalendarApiError(await parseErrorResponse(res), res.status);
  }
  return (await res.json()) as GoogleCalendarEvent;
}

export async function deleteCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 204) {
    throw new GoogleCalendarApiError(await parseErrorResponse(res), res.status);
  }
}
