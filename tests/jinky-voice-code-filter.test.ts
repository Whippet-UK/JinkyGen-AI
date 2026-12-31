import test from 'node:test';
import assert from 'node:assert/strict';
import { switchJinkyVoiceModel } from '../src/utils/jinkyVoice.ts';
import { cleanForSpeech, JinkySpeechQueue, StreamingThoughtFilter, MAX_PENDING_VOICE_SENTENCES, MAX_PENDING_VOICE_CHARACTERS, readJinkySttResponseBody } from '../src/utils/jinkyVoice.ts';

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
  const capture = { signal: null as AbortSignal | null };
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    capture.signal = init?.signal ?? null;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('Aborted', 'AbortError'));
      }, { once: true });
    });
  }) as typeof fetch;

  try {
    const queue = new JinkySpeechQueue();
    queue.enqueue('Please speak this sentence.');
    assert.ok(capture.signal);
    queue.cancelAll();
    assert.equal(capture.signal?.aborted, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('JinkySpeechQueue synthesizes queued sentences one at a time', async () => {
  const originalFetch = globalThis.fetch;
  const originalAudio = globalThis.Audio;
  const calls: Array<{ signal?: AbortSignal; resolve: (response: Response) => void }> = [];
  class FakeAudio {
    volume = 1;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(_url: string) {}
    play(): Promise<void> {
      queueMicrotask(() => this.onended?.());
      return Promise.resolve();
    }
    pause(): void {}
    removeAttribute(_name: string): void {}
    load(): void {}
  }
  globalThis.Audio = FakeAudio as unknown as typeof Audio;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve) => {
    calls.push({ signal: init?.signal ?? undefined, resolve });
  })) as typeof fetch;
  try {
    const queue = new JinkySpeechQueue();
    queue.enqueue('First sentence.');
    queue.enqueue('Second sentence.');
    assert.equal(calls.length, 1, 'only the active sentence should begin synthesis');
    calls[0].resolve(new Response(new Blob(['first-audio']), { status: 200 }));
    for (let i = 0; i < 10 && calls.length < 2; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    assert.equal(calls.length, 2, 'second synthesis starts after first playback finishes');
    assert.equal(calls[0].signal?.aborted, false);
    queue.cancelAll();
    assert.equal(calls[1].signal?.aborted, true, 'active synthesis is cancelled');
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.Audio = originalAudio;
  }
});


test('JinkySpeechQueue bounds pending speech by sentence count and total characters', async () => {
  const originalFetch = globalThis.fetch;
  const errors: string[] = [];
  let activeSignal: AbortSignal | undefined;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    activeSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    });
  }) as typeof fetch;
  try {
    const queue = new JinkySpeechQueue({ onError: message => errors.push(message) });
    queue.enqueue('Active sentence.');
    for (let index = 0; index < MAX_PENDING_VOICE_SENTENCES + 5; index += 1) {
      queue.enqueue('Queued sentence ' + index + '.');
    }
    assert.equal(errors.length, 1, 'overflow warning is coalesced while queue remains full');
    assert.match(errors[0], /queue is full/i);
    assert.ok(activeSignal);
    queue.cancelAll();
    assert.equal(activeSignal?.aborted, true);
  } finally {
    globalThis.fetch = originalFetch;
  }

  const longQueueErrors: string[] = [];
  const originalFetch2 = globalThis.fetch;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  })) as typeof fetch;
  try {
    const queue = new JinkySpeechQueue({ onError: message => longQueueErrors.push(message) });
    queue.enqueue('Active sentence.');
    queue.enqueue('x'.repeat(MAX_PENDING_VOICE_CHARACTERS + 1));
    assert.equal(longQueueErrors.length, 1);
    assert.match(longQueueErrors[0], /queue is full/i);
    queue.cancelAll();
  } finally {
    globalThis.fetch = originalFetch2;
  }
});


test('JinkySpeechQueue reports accepted and rejected speech and exposes bounded backlog status', async () => {
  const originalFetch = globalThis.fetch;
  let activeSignal: AbortSignal | undefined;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    activeSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    });
  }) as typeof fetch;
  try {
    const queue = new JinkySpeechQueue();
    assert.equal(queue.enqueue('   '), false, 'empty speech is not accepted');
    assert.equal(queue.enqueue('Active sentence.'), true);
    assert.equal(queue.enqueue('Queued sentence.'), true);
    const status = queue.getQueueStatus();
    assert.equal(status.pendingSentences, 1, 'the active sentence is excluded from pending count');
    assert.equal(status.pendingCharacters, 'Queued sentence.'.length);
    assert.equal(status.synthesizing, true);
    assert.equal(status.processing, true);
    assert.equal(queue.enqueue('x'.repeat(MAX_PENDING_VOICE_CHARACTERS)), false);
    queue.cancelAll();
    assert.equal(activeSignal?.aborted, true);
    assert.deepEqual(queue.getQueueStatus(), { pendingSentences: 0, pendingCharacters: 0, synthesizing: false, processing: false });
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('JinkySpeechQueue publishes queue snapshots as work enters, synthesizes and clears', async () => {
  const originalFetch = globalThis.fetch;
  const snapshots: Array<{ pendingSentences: number; pendingCharacters: number; synthesizing: boolean; processing: boolean }> = [];
  let activeSignal: AbortSignal | undefined;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    activeSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    });
  }) as typeof fetch;
  try {
    const queue = new JinkySpeechQueue({ onQueueStatus: status => snapshots.push(status) });
    queue.enqueue('Active sentence.');
    queue.enqueue('Waiting sentence.');
    assert.ok(snapshots.some(status => status.pendingSentences === 1 && status.pendingCharacters === 'Waiting sentence.'.length));
    assert.ok(snapshots.some(status => status.synthesizing && status.processing));
    queue.cancelAll();
    assert.deepEqual(snapshots.at(-1), { pendingSentences: 0, pendingCharacters: 0, synthesizing: false, processing: false });
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('JinkySpeechQueue clears only waiting speech and preserves active synthesis', async () => {
  const originalFetch = globalThis.fetch;
  let activeSignal: AbortSignal | undefined;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    activeSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    });
  }) as typeof fetch;
  try {
    const queue = new JinkySpeechQueue();
    queue.enqueue('Currently synthesizing.');
    queue.enqueue('Waiting sentence one.');
    queue.enqueue('Waiting sentence two.');
    const removed = queue.clearPending();
    assert.equal(removed, 2);
    assert.equal(activeSignal?.aborted, false, 'active synthesis must continue');
    assert.deepEqual(queue.getQueueStatus(), {
      pendingSentences: 0,
      pendingCharacters: 0,
      synthesizing: true,
      processing: true,
    });
    queue.cancelAll();
    assert.equal(activeSignal?.aborted, true, 'full stop still aborts active synthesis');
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('Jinky voice model commands resolve only installed local models and reject ambiguous family names', async () => {
  const { looksLikeJinkyVoiceModelCommand, resolveJinkyVoiceModelCommand } = await import('../src/utils/jinkyVoice.ts');
  const models = [
    { path: 'C:/models/Qwen3.5-4B-Instruct-Q4_K_M.gguf', fileName: 'Qwen3.5-4B-Instruct-Q4_K_M.gguf', alias: 'Qwen 3.5 4B' },
    { path: 'C:/models/Qwen3.5-9B-Instruct-Q4_K_M.gguf', fileName: 'Qwen3.5-9B-Instruct-Q4_K_M.gguf', alias: 'Qwen 3.5 9B' },
    { path: 'C:/models/Gemma-4-12B.gguf', fileName: 'Gemma-4-12B.gguf', alias: 'Gemma 4 12B' },
  ];
  assert.equal(looksLikeJinkyVoiceModelCommand('Switch to Qwen 3.5 4B'), true);
  assert.equal(looksLikeJinkyVoiceModelCommand('What do you think of Qwen 3.5?'), false);
  assert.equal(resolveJinkyVoiceModelCommand('Switch to Qwen 3.5 4B', models).kind, 'matched');
  const matched = resolveJinkyVoiceModelCommand('Switch to Qwen 3.5 4B', models);
  assert.equal(matched.kind === 'matched' ? matched.model.path : '', models[0].path);
  assert.equal(resolveJinkyVoiceModelCommand('Use model Gemma 4 12B', models).kind, 'matched');
  assert.equal(resolveJinkyVoiceModelCommand('Switch to Qwen 3.5', models).kind, 'ambiguous');
  assert.equal(resolveJinkyVoiceModelCommand('Switch to Qwen 4', models).kind, 'not-found');
});


test('Jinky STT timeout remains visible when response headers arrive but the body stalls', async () => {
  const stalledResponse = {
    json: () => Promise.reject(new DOMException('The operation was aborted.', 'AbortError')),
  };
  await assert.rejects(
    readJinkySttResponseBody(stalledResponse, true, false),
    /speech recognition took too long/i,
  );
});

test('Jinky STT still tolerates malformed response JSON when no timeout occurred', async () => {
  const malformedResponse = {
    json: () => Promise.reject(new SyntaxError('Invalid JSON')),
  };
  assert.equal(await readJinkySttResponseBody(malformedResponse, false, false), null);
});


test('voice-directed model switch stops, selects, reloads and verifies before resuming voice', async () => {
  const events: string[] = [];
  await switchJinkyVoiceModel('C:/models/gemma-4.gguf', true, {
    stop: async () => { events.push('stop'); },
    waitUntilStopped: async () => { events.push('stopped'); },
    select: async path => { events.push('select:' + path); },
    start: async path => { events.push('start:' + path); },
    waitUntilReady: async () => { events.push('ready'); },
    resumeVoice: async () => { events.push('resume-voice'); },
  });
  assert.deepEqual(events, [
    'stop',
    'stopped',
    'select:C:/models/gemma-4.gguf',
    'start:C:/models/gemma-4.gguf',
    'ready',
    'resume-voice',
  ]);
});

test('voice-directed model switch does not stop an already stopped runtime', async () => {
  const events: string[] = [];
  await switchJinkyVoiceModel('/models/qwen.gguf', false, {
    stop: async () => { events.push('stop'); },
    waitUntilStopped: async () => { events.push('stopped'); },
    select: async path => { events.push('select:' + path); },
    start: async path => { events.push('start:' + path); },
    waitUntilReady: async () => { events.push('ready'); },
    resumeVoice: async () => { events.push('resume-voice'); },
  });
  assert.deepEqual(events, ['select:/models/qwen.gguf', 'start:/models/qwen.gguf', 'ready', 'resume-voice']);
});

test('voice-directed model switch never restarts or resumes after a failed stop', async () => {
  const events: string[] = [];
  await assert.rejects(() => switchJinkyVoiceModel('/models/qwen.gguf', true, {
    stop: async () => { events.push('stop'); throw new Error('Runtime is externally managed.'); },
    waitUntilStopped: async () => { events.push('stopped'); },
    select: async path => { events.push('select:' + path); },
    start: async path => { events.push('start:' + path); },
    waitUntilReady: async () => { events.push('ready'); },
    resumeVoice: async () => { events.push('resume-voice'); },
  }), /externally managed/);
  assert.deepEqual(events, ['stop']);
});
