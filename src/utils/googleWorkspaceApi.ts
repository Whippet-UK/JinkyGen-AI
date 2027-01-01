export class GoogleWorkspaceApiError extends Error {
  status: number;
  service: 'gmail' | 'drive';

  constructor(service: 'gmail' | 'drive', status: number, message: string) {
    super(message);
    this.name = 'GoogleWorkspaceApiError';
    this.status = status;
    this.service = service;
  }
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

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: { message?: string } };
    if (data?.error?.message) return data.error.message;
  } catch {
    // Fall back to default message.
  }
  return fallback;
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
    throw new GoogleWorkspaceApiError(
      'gmail',
      listRes.status,
      await parseErrorMessage(listRes, `Unable to load Gmail messages (HTTP ${listRes.status}).`),
    );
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
    throw new GoogleWorkspaceApiError(
      'gmail',
      res.status,
      await parseErrorMessage(res, `Unable to create Gmail draft (HTTP ${res.status}).`),
    );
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
    throw new GoogleWorkspaceApiError(
      'drive',
      res.status,
      await parseErrorMessage(res, `Unable to load Google Drive files (HTTP ${res.status}).`),
    );
  }
  const data = (await res.json()) as { files?: GoogleDriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}
