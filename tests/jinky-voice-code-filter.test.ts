import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanForSpeech, JinkySpeechQueue, StreamingThoughtFilter } from '../src/utils/jinkyVoice.ts';

test('StreamingThoughtFilter skips fenced HTML code blocks split across SSE chunks and emits a short cue', () => {
  const filter = new StreamingThoughtFilter();
  const chunks = [
    'Here is your expense tracker app. ',
    '``',
    '`ht',
    'ml\n<!DOCTYPE html>\n<html>\n<body>\n<script>const x = 1;</script>\n</body>\n</html>\n``',
    '`\nSave or preview it whenever you like.',
  ];
  const output = chunks.map((chunk) => filter.feed(chunk)).join('') + filter.flush();
  assert.match(output, /Here is your expense tracker app\./);
  assert.match(output, /live preview panel/i);
  assert.match(output, /Save or preview it whenever you like\./);
  assert.doesNotMatch(output, /DOCTYPE|<script|const x|<\/html>/i);
});

test('StreamingThoughtFilter suppresses code output when continuing inside an unclosed code fence', () => {
  const filter = new StreamingThoughtFilter();
  filter.startInsideCodeBlock();
  const output =
    filter.feed('const dateObj = new Date(dateString);\n</script>\n</body>\n</html>\n```\n') +
    filter.feed('All done!') +
    filter.flush();
  assert.doesNotMatch(output, /dateObj|<\/script>|<\/html>/i);
  assert.match(output, /All done!/);
});

test('StreamingThoughtFilter drops unclosed trailing code blocks on flush', () => {
  const filter = new StreamingThoughtFilter();
  const output = filter.feed('Sure! ```html\n<div>cut off mid tag') + filter.flush();
  assert.doesNotMatch(output, /<div|cut off mid tag/i);
  assert.match(output, /Sure!/);
  assert.match(output, /written the code on screen/i);
});

test('cleanForSpeech strips raw unfenced HTML, CSS, and JS lines', () => {
  const spoken = cleanForSpeech(
    [
      'Your app is ready.',
      '<!DOCTYPE html>',
      'const el = document.getElementById("total");',
      '.card { background-color: #fff; border-radius: 12px; }',
      'Open it to start tracking.',
    ].join('\n'),
  );
  assert.equal(spoken, 'Your app is ready. Open it to start tracking.');
});


test('JinkySpeechQueue aborts synthesis already dequeued when cancelAll is called', async () => {
  const originalFetch = globalThis.fetch;
  let capturedSignal: AbortSignal | null = null;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    capturedSignal = init?.signal ?? null;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('Aborted', 'AbortError'));
      }, { once: true });
    });
  }) as typeof fetch;

  try {
    const queue = new JinkySpeechQueue();
    queue.enqueue('Please speak this sentence.');
    assert.ok(capturedSignal);
    queue.cancelAll();
    assert.equal(capturedSignal?.aborted, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('JinkySpeechQueue synthesizes queued sentences one at a time', async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ signal?: AbortSignal; resolve: (response: Response) => void }> = [];
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve) => {
    calls.push({ signal: init?.signal ?? undefined, resolve });
  })) as typeof fetch;
  try {
    const queue = new JinkySpeechQueue();
    queue.enqueue('First sentence.');
    queue.enqueue('Second sentence.');
    assert.equal(calls.length, 1, 'only the active sentence should begin synthesis');
    const first = calls[0];
    first.resolve(new Response(new Blob(['first-audio']), { status: 200 }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(calls.length, 1, 'the next synthesis waits until current audio playback finishes');
    queue.cancelAll();
    assert.equal(first.signal?.aborted, false, 'completed synthesis is not aborted retroactively');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
