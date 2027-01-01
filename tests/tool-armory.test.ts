import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TOOL_ARMORY_ENTRIES,
  filterArmoryTools,
  filterCustomArmoryTools,
  getArmoryEntryStatus,
  isLoopbackMcpUrl,
  type CustomArmoryTool,
} from '../src/data/toolArmoryCatalog';

const REFERENCE_SCREENSHOT_IDS = [
  'canva',
  'gmail',
  'google-calendar',
  'github',
  'notion',
  'google-sheets',
  'google-drive',
  'google-docs',
  'zapier',
  'figma',
  'webflow',
  'wix',
  'airtable',
  'monday',
  'clickup',
  'dropbox',
  'vercel',
  'netlify',
  'cloudinary',
  'linear',
  'paypal',
  'square',
  'stripe',
  'hugging-face',
  'cloudflare-docs',
];

const PANELFORGE_RECOMMENDED_IDS = [
  'local-gguf',
  'second-brain-3d',
  'blender-mcp',
  'sd-webui-forge',
  'comfyui',
  'unified-audiodeck',
  'voice-generator',
  'music-studio',
  'c2c-ue59',
  'local-knowledge-rag',
  'local-docx-invoices',
  'streaminject',
  'cua-agent',
  'local-mcp-adapter',
  'repair-loop',
];

test('Tool Armory catalog has unique IDs, all 25 screenshot tools, and core PanelForge tools', () => {
  const ids = TOOL_ARMORY_ENTRIES.map((entry) => entry.id);
  const uniqueIds = new Set(ids);
  assert.equal(ids.length, uniqueIds.size, 'Duplicate tool IDs found in TOOL_ARMORY_ENTRIES');

  for (const requiredId of [...REFERENCE_SCREENSHOT_IDS, ...PANELFORGE_RECOMMENDED_IDS]) {
    assert.ok(uniqueIds.has(requiredId), `Missing expected tool ID: ${requiredId}`);
  }
});

test('Every Tool Armory entry includes step-by-step setup instructions, gotchas, and a security note', () => {
  for (const entry of TOOL_ARMORY_ENTRIES) {
    assert.ok(entry.name.trim().length > 0, `${entry.id} missing name`);
    assert.ok(entry.shortDescription.trim().length > 0, `${entry.id} missing shortDescription`);
    assert.ok(entry.setupSteps.length >= 3, `${entry.id} should have at least 3 explicit setup steps`);
    for (const step of entry.setupSteps) {
      assert.ok(step.trim().length > 10, `${entry.id} has an overly brief setup step: "${step}"`);
    }
    assert.ok(entry.gotchas.length >= 1, `${entry.id} must include at least 1 gotcha / common-fix hint`);
    if (entry.authKind === 'google-oauth') {
      const joined = `${entry.setupSteps.join(' ')} ${entry.gotchas.join(' ')}`.toLowerCase();
      assert.ok(joined.includes('enable'), `${entry.id} must instruct user to enable the Google Cloud API`);
      assert.ok(joined.includes('checkbox'), `${entry.id} must remind user to tick consent checkboxes`);
    }
    for (const gotcha of entry.gotchas) {
      assert.ok(gotcha.trim().length > 15, `${entry.id} has an overly brief gotcha: "${gotcha}"`);
    }
    assert.ok(entry.securityNote.trim().length > 10, `${entry.id} missing meaningful securityNote`);
  }
});

test('getArmoryEntryStatus never fakes connected status', () => {
  const emptyPaused = new Set<string>();
  const gmail = TOOL_ARMORY_ENTRIES.find((entry) => entry.id === 'gmail')!;
  const sheets = TOOL_ARMORY_ENTRIES.find((entry) => entry.id === 'google-sheets')!;
  const stripe = TOOL_ARMORY_ENTRIES.find((entry) => entry.id === 'stripe')!;
  const blender = TOOL_ARMORY_ENTRIES.find((entry) => entry.id === 'blender-mcp')!;

  assert.equal(getArmoryEntryStatus(gmail, { workspaceConnected: false, pausedIds: emptyPaused }), 'setup');
  assert.equal(getArmoryEntryStatus(gmail, { workspaceConnected: true, pausedIds: emptyPaused }), 'connected');
  assert.equal(getArmoryEntryStatus(gmail, { workspaceConnected: true, pausedIds: new Set(['gmail']) }), 'paused');

  // Sheets, Docs, and external API tools must remain setup even when Google Workspace is connected
  assert.equal(getArmoryEntryStatus(sheets, { workspaceConnected: true, pausedIds: emptyPaused }), 'setup');
  assert.equal(getArmoryEntryStatus(stripe, { workspaceConnected: true, pausedIds: emptyPaused }), 'setup');
  assert.equal(getArmoryEntryStatus(blender, { workspaceConnected: false, pausedIds: emptyPaused }), 'built-in');
});

test('filterArmoryTools and filterCustomArmoryTools filter accurately', () => {
  const pausedIds = new Set<string>();
  const connectedOnly = filterArmoryTools(TOOL_ARMORY_ENTRIES, {
    query: '',
    filter: 'Connected',
    workspaceConnected: true,
    pausedIds,
  });
  assert.deepEqual(
    connectedOnly.map((e) => e.id).sort(),
    ['gmail', 'google-calendar', 'google-drive'],
  );

  const weatherHits = filterArmoryTools(TOOL_ARMORY_ENTRIES, {
    query: 'weather',
    filter: 'All',
    workspaceConnected: false,
    pausedIds,
  });
  assert.ok(weatherHits.some((entry) => entry.id === 'openweather'));

  const emailMarketingHits = filterArmoryTools(TOOL_ARMORY_ENTRIES, {
    query: 'email marketing',
    filter: 'All',
    workspaceConnected: false,
    pausedIds,
  });
  assert.ok(emailMarketingHits.some((entry) => entry.id === 'email-marketing-brevo'));

  const customTools: CustomArmoryTool[] = [
    {
      id: 'c1',
      name: 'SQLite Helper',
      description: 'Read local dev database',
      mcpUrl: 'http://127.0.0.1:8765/mcp',
      category: 'Developer',
      createdAt: '2026-12-31T00:00:00.000Z',
    },
  ];
  assert.equal(filterCustomArmoryTools(customTools, 'sqlite', 'All').length, 1);
  assert.equal(filterCustomArmoryTools(customTools, 'sqlite', 'Connected').length, 0);
  assert.equal(filterCustomArmoryTools(customTools, 'sqlite', 'Finance').length, 0);
});

test('isLoopbackMcpUrl accepts localhost/127.0.0.1 only', () => {
  assert.equal(isLoopbackMcpUrl('http://127.0.0.1:8765/mcp'), true);
  assert.equal(isLoopbackMcpUrl('http://localhost:3001/sse'), true);
  assert.equal(isLoopbackMcpUrl('https://[::1]:8443/mcp'), true);
  assert.equal(isLoopbackMcpUrl('https://mcp.zapier.com/api/mcp/secret'), false);
  assert.equal(isLoopbackMcpUrl('ftp://127.0.0.1/mcp'), false);
  assert.equal(isLoopbackMcpUrl('not-a-url'), false);
});
