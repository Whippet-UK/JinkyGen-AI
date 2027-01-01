export class GoogleWorkspaceApiError extends Error {
  status: number;
  service: 'gmail' | 'drive';
  reason?: string;

  constructor(service: 'gmail' | 'drive', status: number, message: string, reason?: string) {
    super(message);
    this.name = 'GoogleWorkspaceApiError';
    this.status = status;
    this.service = service;
    this.reason = reason;
  }
}

export interface WorkspaceErrorInfo {
  message: string;
  detail?: string;
  canReapprove: boolean;
  actionUrl?: string;
  actionLabel?: string;
}

function extractSafeGoogleConsoleUrl(text: string): string | undefined {
  const match = text.match(/https:\/\/console\.(?:developers|cloud)\.google\.com\/[^\s'")]+/i);
  if (!match) return undefined;
  try {
    const parsed = new URL(match[0]);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'console.developers.google.com' || parsed.hostname === 'console.cloud.google.com')
    ) {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function formatWorkspaceErrorInfo(
  service: 'gmail' | 'drive',
  err: unknown,
  fallback: string,
): WorkspaceErrorInfo {
  const label = service === 'gmail' ? 'Gmail' : 'Google Drive';
  if (!(err instanceof GoogleWorkspaceApiError)) {
    return {
      message: err instanceof Error ? err.message : fallback,
      canReapprove: false,
    };
  }
  if (err.status !== 403) {
    return {
      message: err.message || fallback,
      canReapprove: false,
    };
  }

  const combined = `${err.reason ?? ''} ${err.message ?? ''}`.toLowerCase();
  const isApiDisabled =
    combined.includes('accessnotconfigured') ||
    combined.includes('service_disabled') ||
    combined.includes('has not been used in project') ||
    combined.includes('is disabled');
  if (isApiDisabled) {
    const apiName = service === 'gmail' ? 'Gmail API' : 'Google Drive API';
    const projectMatch = (err.message ?? '').match(/project\s+([a-z0-9-]+)/i);
    const projectRef = projectMatch?.[1];
    const actionUrl = extractSafeGoogleConsoleUrl(err.message ?? '');
    return {
      message: projectRef
        ? `${apiName} is disabled in Google Cloud project ${projectRef}. Enable ${apiName}, wait a few minutes for propagation, and click Refresh.`
        : `${apiName} is disabled in the Google Cloud project linked to your sign-in. Enable ${apiName}, wait a few minutes, and click Refresh.`,
      detail: err.message,
      canReapprove: false,
      actionUrl,
      actionLabel: actionUrl ? `Enable ${apiName}` : undefined,
    };
  }

  const isInsufficientScope =
    combined.includes('insufficientpermissions') ||
    combined.includes('insufficient_scope') ||
    combined.includes('access_token_scope_insufficient') ||
    combined.includes('insufficient authentication scopes') ||
    combined.includes('missing required authentication');
  if (isInsufficientScope) {
    return {
      message: `${label} permission wasn't granted on your current sign-in. Click "Re-approve permissions" below and check the box for ${label} on Google's permission screen.`,
      detail: err.message,
      canReapprove: true,
    };
  }

  return {
    message: `${label} access was denied by Google (HTTP 403).`,
    detail: err.reason ? `${err.reason}: ${err.message}` : err.message,
    canReapprove: true,
  };
}

export interface GmailMessageSummary {
  id: string;
  threadId?: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

export interface GmailDraftInput {
  to: string;
  subject: string;
  body: string;
}

export interface GoogleDriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

function getHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  name: string,
): string {
  if (!Array.isArray(headers)) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name?.toLowerCase() === target)?.value?.trim() ?? '';
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const encoded = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64');
  return encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/** Builds a safe RFC 2822 message encoded as base64url for Gmail draft creation. */
export function encodeGmailRawMessage(input: GmailDraftInput): string {
  const to = input.to.replace(/[\r\n]+/g, ' ').trim();
  const subject = input.subject.replace(/[\r\n]+/g, ' ').trim();
  const body = input.body.replace(/\r\n/g, '\n');
  const lines = [
    ...(to ? [`To: ${to}`] : []),
    `Subject: ${subject || '(No subject)'}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    body,
  ];
  return toBase64Url(lines.join('\r\n'));
}

export function buildDriveSearchQuery(searchText: string): string {
  const trimmed = searchText.trim();
  if (!trimmed) return 'trashed = false';
  const escaped = trimmed.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `trashed = false and name contains '${escaped}'`;
}

export function formatDriveFileSize(sizeStr?: string): string {
  if (!sizeStr) return '—';
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function describeDriveMimeType(mimeType: string): string {
  switch (mimeType) {
    case 'application/vnd.google-apps.folder': return 'Folder';
    case 'application/vnd.google-apps.document': return 'Google Doc';
    case 'application/vnd.google-apps.spreadsheet': return 'Google Sheet';
    case 'application/vnd.google-apps.presentation': return 'Google Slides';
    case 'application/pdf': return 'PDF';
    default:
      if (mimeType.startsWith('image/')) return 'Image';
      if (mimeType.startsWith('audio/')) return 'Audio';
      if (mimeType.startsWith('video/')) return 'Video';
      if (mimeType.startsWith('text/')) return 'Text';
      return 'File';
  }
}

async function parseErrorPayload(
  response: Response,
  fallback: string,
): Promise<{ message: string; reason?: string }> {
  try {
    const data = (await response.json()) as {
      error?: {
        message?: string;
        status?: string;
        errors?: Array<{ reason?: string; message?: string }>;
        details?: Array<{ reason?: string }>;
      };
    };
    const reason =
      data?.error?.errors?.[0]?.reason ||
      data?.error?.details?.[0]?.reason ||
      data?.error?.status;
    const message = data?.error?.message || data?.error?.errors?.[0]?.message || fallback;
    return { message, reason };
  } catch {
    // Fall back to default message.
  }
  return { message: fallback };
}

export async function listGmailMessages(
  accessToken: string,
  options?: { query?: string; maxResults?: number },
): Promise<GmailMessageSummary[]> {
  const maxResults = Math.max(1, Math.min(20, Math.round(options?.maxResults ?? 12)));
  const params = new URLSearchParams({ maxResults: String(maxResults) });
  if (options?.query?.trim()) params.set('q', options.query.trim());

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!listRes.ok) {
    const parsed = await parseErrorPayload(listRes, `Unable to load Gmail messages (HTTP ${listRes.status}).`);
    throw new GoogleWorkspaceApiError('gmail', listRes.status, parsed.message, parsed.reason);
  }
  const listData = (await listRes.json()) as { messages?: Array<{ id: string; threadId?: string }> };
  const refs = listData.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.slice(0, maxResults).map(async (ref): Promise<GmailMessageSummary | null> => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      if (!msgRes.ok) {
        if (msgRes.status === 401) {
          throw new GoogleWorkspaceApiError('gmail', 401, 'Your Google session expired.');
        }
        return null;
      }
      const msg = (await msgRes.json()) as {
        id: string;
        threadId?: string;
        snippet?: string;
        payload?: { headers?: Array<{ name?: string; value?: string }> };
      };
      return {
        id: msg.id,
        threadId: msg.threadId,
        subject: getHeader(msg.payload?.headers, 'Subject') || '(No subject)',
        from: getHeader(msg.payload?.headers, 'From') || '(Unknown sender)',
        date: getHeader(msg.payload?.headers, 'Date'),
        snippet: msg.snippet ?? '',
      };
    }),
  );

  return details.filter((item): item is GmailMessageSummary => item !== null);
}

export async function createGmailDraft(
  accessToken: string,
  input: GmailDraftInput,
): Promise<{ id: string }> {
  const raw = encodeGmailRawMessage(input);
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message: { raw } }),
  });
  if (!res.ok) {
    const parsed = await parseErrorPayload(res, `Unable to create Gmail draft (HTTP ${res.status}).`);
    throw new GoogleWorkspaceApiError('gmail', res.status, parsed.message, parsed.reason);
  }
  const data = (await res.json()) as { id?: string };
  return { id: data.id ?? '' };
}

export async function listDriveFiles(
  accessToken: string,
  options?: { query?: string; pageSize?: number },
): Promise<GoogleDriveFileItem[]> {
  const pageSize = Math.max(1, Math.min(30, Math.round(options?.pageSize ?? 15)));
  const params = new URLSearchParams({
    q: buildDriveSearchQuery(options?.query ?? ''),
    pageSize: String(pageSize),
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const parsed = await parseErrorPayload(res, `Unable to load Google Drive files (HTTP ${res.status}).`);
    throw new GoogleWorkspaceApiError('drive', res.status, parsed.message, parsed.reason);
  }
  const data = (await res.json()) as { files?: GoogleDriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}
