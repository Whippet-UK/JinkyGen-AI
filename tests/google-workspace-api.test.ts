import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GoogleWorkspaceApiError,
  buildDriveSearchQuery,
  createGmailDraft,
  describeDriveMimeType,
  encodeGmailRawMessage,
  formatDriveFileSize,
  formatWorkspaceErrorInfo,
  listDriveFiles,
  listGmailMessages,
} from '../src/utils/googleWorkspaceApi.ts';

test('encodeGmailRawMessage encodes RFC 2822 UTF-8 text as URL-safe base64 and strips header newlines', () => {
  const raw = encodeGmailRawMessage({
    to: 'alice@example.com\r\nBcc:evil@example.com',
    subject: 'Weekly\nUpdate',
    body: 'Line 1\nLine 2',
  });
  assert.ok(!/[+/=]/.test(raw), 'Output must be base64url safe');
  const decoded = Buffer.from(raw, 'base64url').toString('utf8');
  assert.match(decoded, /^To: alice@example\.com Bcc:evil@example\.com\r\n/m);
  assert.match(decoded, /^Subject: Weekly Update\r\n/m);
  assert.match(decoded, /\r\n\r\nLine 1\nLine 2$/);
});

test('Drive helpers escape search quotes and format types/sizes safely', () => {
  assert.equal(buildDriveSearchQuery(''), 'trashed = false');
  assert.equal(
    buildDriveSearchQuery("Jinky's \\notes"),
    "trashed = false and name contains 'Jinky\\'s \\\\notes'",
  );
  assert.equal(formatDriveFileSize('2048'), '2.0 KB');
  assert.equal(formatDriveFileSize(undefined), '—');
  assert.equal(describeDriveMimeType('application/vnd.google-apps.folder'), 'Folder');
  assert.equal(describeDriveMimeType('application/vnd.google-apps.document'), 'Google Doc');
  assert.equal(describeDriveMimeType('application/pdf'), 'PDF');
});

test('Gmail and Drive API helpers send Bearer auth headers and throw typed 401 errors', async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; auth: string | null; method: string }> = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    calls.push({ url, auth: headers.get('Authorization'), method: init?.method ?? 'GET' });

    if (url.includes('/gmail/v1/users/me/messages?')) {
      return new Response(JSON.stringify({ messages: [{ id: 'm1', threadId: 't1' }] }), { status: 200 });
    }
    if (url.includes('/gmail/v1/users/me/messages/m1')) {
      return new Response(JSON.stringify({
        id: 'm1',
        threadId: 't1',
        snippet: 'Hello world',
        payload: {
          headers: [
            { name: 'Subject', value: 'Test Subject' },
            { name: 'From', value: 'sender@example.com' },
            { name: 'Date', value: 'Wed, 31 Dec 2026 10:00:00 +0000' },
          ],
        },
      }), { status: 200 });
    }
    if (url.includes('/gmail/v1/users/me/drafts')) {
      return new Response(JSON.stringify({ id: 'd1' }), { status: 200 });
    }
    if (url.includes('/drive/v3/files')) {
      return new Response(JSON.stringify({
        files: [{ id: 'f1', name: 'Roadmap.pdf', mimeType: 'application/pdf', size: '4096' }],
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: { message: 'Unauthorized' } }), { status: 401 });
  }) as typeof fetch;

  try {
    const msgs = await listGmailMessages('tok_123', { query: 'roadmap' });
    assert.equal(msgs.length, 1);
    assert.equal(msgs[0].subject, 'Test Subject');

    const draft = await createGmailDraft('tok_123', { to: 'a@b.com', subject: 'Hi', body: 'Body' });
    assert.equal(draft.id, 'd1');

    const files = await listDriveFiles('tok_123', { query: 'Roadmap' });
    assert.equal(files.length, 1);
    assert.equal(files[0].name, 'Roadmap.pdf');

    assert.ok(calls.every((c) => c.auth === 'Bearer tok_123'));

    // Verify 401 error classification.
    globalThis.fetch = (async () => new Response(JSON.stringify({ error: { message: 'Token expired' } }), { status: 401 })) as typeof fetch;
    await assert.rejects(
      () => listDriveFiles('expired'),
      (err: unknown) => err instanceof GoogleWorkspaceApiError && err.status === 401 && err.service === 'drive',
    );

    // Verify 403 reason extraction for disabled API vs missing scope.
    globalThis.fetch = (async () => new Response(JSON.stringify({
      error: {
        message: 'Gmail API has not been used in project 54791147957 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=54791147957 then retry.',
        errors: [{ reason: 'accessNotConfigured' }],
      },
    }), { status: 403 })) as typeof fetch;
    await assert.rejects(
      () => listGmailMessages('tok_123'),
      (err: unknown) => {
        if (!(err instanceof GoogleWorkspaceApiError)) return false;
        const info = formatWorkspaceErrorInfo('gmail', err, 'fallback');
        return (
          err.status === 403 &&
          err.reason === 'accessNotConfigured' &&
          !info.canReapprove &&
          info.message.includes('project 54791147957') &&
          !info.message.includes('gen-lang-client-0953933539') &&
          info.actionUrl === 'https://console.developers.google.com/apis/api/gmail.googleapis.com/overview?project=54791147957'
        );
      },
    );

    globalThis.fetch = (async () => new Response(JSON.stringify({
      error: {
        message: 'Request had insufficient authentication scopes.',
        status: 'PERMISSION_DENIED',
        details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }],
      },
    }), { status: 403 })) as typeof fetch;
    await assert.rejects(
      () => listDriveFiles('tok_123'),
      (err: unknown) => {
        if (!(err instanceof GoogleWorkspaceApiError)) return false;
        const info = formatWorkspaceErrorInfo('drive', err, 'fallback');
        return err.status === 403 && info.canReapprove && info.message.includes('Re-approve permissions');
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
