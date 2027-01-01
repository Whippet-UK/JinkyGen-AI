export type ToolArmoryCategory =
  | 'Productivity'
  | 'Local Studios'
  | 'AI & MCP'
  | 'Developer'
  | 'Design & Media'
  | 'Finance'
  | 'Creator & Live'
  | 'Utilities';

export type ToolArmoryAuthKind =
  | 'google-oauth'
  | 'native-local'
  | 'local-bridge'
  | 'api-key'
  | 'personal-token'
  | 'mcp-url';

export type ToolArmoryActionTarget =
  | 'workspace'
  | 'second-brain'
  | 'mcp'
  | 'knowledge'
  | 'repair';

export type ToolArmoryDisplayStatus =
  | 'connected'
  | 'built-in'
  | 'paused'
  | 'configured'
  | 'setup';

export interface ToolArmoryEntry {
  id: string;
  name: string;
  category: ToolArmoryCategory;
  shortDescription: string;
  badgeText: string;
  iconBg: string;
  iconFg: string;
  authKind: ToolArmoryAuthKind;
  authLabel: string;
  fromReferenceGrid?: boolean;
  recommended?: boolean;
  builtIn?: boolean;
  liveWorkspaceTool?: 'gmail' | 'calendar' | 'drive';
  builtInAction?: ToolArmoryActionTarget;
  builtInActionLabel?: string;
  requiredEnvOrKey?: string;
  docsUrl?: string;
  keywords: string[];
  setupSteps: string[];
  securityNote: string;
}

export interface CustomArmoryTool {
  id: string;
  name: string;
  description: string;
  mcpUrl: string;
  category: ToolArmoryCategory;
  setupNote?: string;
  paused?: boolean;
  createdAt: string;
}

export const TOOL_ARMORY_CUSTOM_STORAGE_KEY = 'panelforge.toolArmory.custom.v1';
export const TOOL_ARMORY_PAUSED_STORAGE_KEY = 'panelforge.toolArmory.paused.v1';

export const TOOL_ARMORY_CATEGORIES: readonly ToolArmoryCategory[] = [
  'Productivity',
  'Local Studios',
  'AI & MCP',
  'Developer',
  'Design & Media',
  'Finance',
  'Creator & Live',
  'Utilities',
];

export const TOOL_ARMORY_ENTRIES: ToolArmoryEntry[] = [
  // --- Live Google Workspace OAuth tools (currently provisioned) ---
  {
    id: 'gmail',
    name: 'Gmail',
    category: 'Productivity',
    shortDescription: 'Search inbox, read recent snippets, and create confirmation-gated drafts via direct API.',
    badgeText: 'M',
    iconBg: '#FFFFFF',
    iconFg: '#EA4335',
    authKind: 'google-oauth',
    authLabel: 'Google OAuth (live in PanelForge)',
    fromReferenceGrid: true,
    recommended: true,
    liveWorkspaceTool: 'gmail',
    builtInAction: 'workspace',
    builtInActionLabel: 'Open Google Workspace',
    docsUrl: 'https://developers.google.com/workspace/gmail/api/guides',
    keywords: ['email', 'mail', 'inbox', 'draft', 'google', 'workspace', 'message'],
    setupSteps: [
      'Click "Open Google Workspace" below (or click the Workspace button in Jinky\'s toolbar).',
      'Click "Sign in with Google" and approve the requested Calendar, Gmail (read + drafts), and Drive permissions.',
      'Select the Gmail tab inside the Google Workspace panel to search messages or create drafts.',
      'Every draft requires explicit confirmation and is never sent automatically.',
    ],
    securityNote: 'Uses an in-memory Google OAuth access token only (not saved to disk or localStorage). Re-sign in after closing or reloading PanelForge.',
  },
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    category: 'Productivity',
    shortDescription: 'Today\'s events, agenda search, add, update, and remove events with confirmation.',
    badgeText: '31',
    iconBg: '#FFFFFF',
    iconFg: '#1A73E8',
    authKind: 'google-oauth',
    authLabel: 'Google OAuth (live in PanelForge)',
    fromReferenceGrid: true,
    recommended: true,
    liveWorkspaceTool: 'calendar',
    builtInAction: 'workspace',
    builtInActionLabel: 'Open Google Workspace',
    docsUrl: 'https://developers.google.com/workspace/calendar/api/guides/overview',
    keywords: ['calendar', 'events', 'schedule', 'meeting', 'agenda', 'google', 'workspace'],
    setupSteps: [
      'Click "Open Google Workspace" below (or click Workspace in Jinky\'s toolbar).',
      'Click "Sign in with Google" in the panel header to obtain a temporary session token.',
      'Switch to the Calendar tab to view events or prepare create/edit/delete actions with confirmation.',
      'For offline schedules without Google sign-in, export an .ics file and import it via Jinky -> Knowledge.',
    ],
    securityNote: 'Token lives in browser memory only. Calendar changes always require confirmation before calling Google.',
  },
  {
    id: 'google-drive',
    name: 'Google Drive',
    category: 'Productivity',
    shortDescription: 'Search Drive files, inspect file types/sizes/dates, and open documents directly.',
    badgeText: 'DR',
    iconBg: '#FFFFFF',
    iconFg: '#0F9D58',
    authKind: 'google-oauth',
    authLabel: 'Google OAuth (live in PanelForge)',
    fromReferenceGrid: true,
    recommended: true,
    liveWorkspaceTool: 'drive',
    builtInAction: 'workspace',
    builtInActionLabel: 'Open Google Workspace',
    docsUrl: 'https://developers.google.com/workspace/drive/api/guides/about-sdk',
    keywords: ['drive', 'files', 'cloud', 'storage', 'search', 'google', 'workspace'],
    setupSteps: [
      'Click "Open Google Workspace" below (or click Workspace in Jinky\'s toolbar).',
      'Click "Sign in with Google" and confirm the Drive read-only permission.',
      'Open the Drive tab, enter a filename query, and click any result to open it in Google Drive.',
    ],
    securityNote: 'Read-only access (drive.readonly). Jinky cannot delete, share, or overwrite your Drive files.',
  },

  // --- Built-in / Local PanelForge tools (recommended native) ---
  {
    id: 'local-gguf',
    name: 'Local GGUF (llama.cpp)',
    category: 'Local Studios',
    shortDescription: 'Offline chat, vision, and hardware-aware model selection with one-click Use best fit.',
    badgeText: 'GG',
    iconBg: '#1E293B',
    iconFg: '#F97316',
    authKind: 'native-local',
    authLabel: 'Built-in local engine',
    recommended: true,
    builtIn: true,
    keywords: ['llm', 'local', 'gguf', 'llama', 'qwen', 'gemma', 'offline', 'model', 'vram', 'gpu'],
    setupSteps: [
      'Place your existing .gguf models in the folder configured in PanelForge settings (no new downloads required).',
      'In Jinky\'s control bar, stop the running model if active, then review the Hardware fit badge on each model.',
      'Click "Use best fit: <model>" to pick the strongest quant that fits your measured GPU VRAM/RAM, or choose manually.',
      'Click Start Jinky to launch llama-server locally on loopback.',
    ],
    securityNote: 'Runs 100% locally against your existing models. Fit estimates compare file size + 1.5 GiB headroom against real hardware probes.',
  },
  {
    id: 'second-brain-3d',
    name: '3D Second Brain',
    category: 'Local Studios',
    shortDescription: 'Interactive 3D galaxy of PC folders/files with pop-up grid, live watch, and duplicate finder.',
    badgeText: '3D',
    iconBg: '#083344',
    iconFg: '#22D3EE',
    authKind: 'native-local',
    authLabel: 'Built-in PanelForge view',
    recommended: true,
    builtIn: true,
    builtInAction: 'second-brain',
    builtInActionLabel: 'Open 3D Brain',
    keywords: ['brain', '3d', 'files', 'folders', 'graph', 'duplicates', 'explorer', 'search'],
    setupSteps: [
      'Click "Open 3D Brain" below (or click 3D Brain in Jinky\'s toolbar).',
      'Pick a scanned folder root, switch between Force, Tree, or Size Heatmap layouts, and click any folder to pop open its 3D rows × columns grid.',
      'Use the floating Sort (Name / Size / Recent) and Filter bar, toggle Live watch for recent edits, and open Storage & Duplicates to inspect large models.',
      'Click Reveal on any local file to highlight it in your OS file explorer, or Ask Jinky to insert a question.',
    ],
    securityNote: 'Root-contained and symlink-safe. Reveal blocks sensitive credential files and executes via loopback-only checks.',
  },
  {
    id: 'blender-mcp',
    name: 'Blender MCP Bridge',
    category: 'Local Studios',
    shortDescription: '1-shot Blender 3D asset-pack execution, collections, and separate GLB exports via MCP.',
    badgeText: 'BL',
    iconBg: '#3B1D0A',
    iconFg: '#F59E0B',
    authKind: 'local-bridge',
    authLabel: 'Loopback MCP bridge',
    recommended: true,
    builtIn: true,
    builtInAction: 'mcp',
    builtInActionLabel: 'Open MCP Panel',
    docsUrl: 'https://www.blender.org/download/',
    keywords: ['blender', '3d', 'glb', 'mesh', 'asset', 'c2c', 'mcp', 'python'],
    setupSteps: [
      'Open Blender on Windows and enable your local Blender Lab MCP socket add-on so it listens on localhost.',
      'Click "Open MCP Panel" below (or click MCP in Jinky\'s toolbar) and register the loopback Blender MCP server.',
      'Allowlist only the needed tools (such as execute_file for packs under scripts/ and storage/).',
      'Keep MCP tool timeouts at 60000 ms or higher so multi-prop GLB exports do not abort early.',
    ],
    securityNote: 'execute_file restricts script paths strictly to scripts/ and storage/ via realpath verification. Loopback-only.',
  },
  {
    id: 'sd-webui-forge',
    name: 'SD WebUI Forge',
    category: 'Local Studios',
    shortDescription: 'Local SDXL/SD1.5 image engine powering Jinkymark Render Studio (txt2img, img2img, ControlNet).',
    badgeText: 'FR',
    iconBg: '#1F1635',
    iconFg: '#C084FC',
    authKind: 'local-bridge',
    authLabel: 'Local HTTP API (--api)',
    recommended: true,
    builtIn: true,
    keywords: ['forge', 'sdxl', 'render', 'image', 'diffusion', 'controlnet', 'lora', 'local'],
    setupSteps: [
      'Launch SD WebUI Forge locally with the --api flag (default port 7860).',
      'Open Sensor Panel -> Vector & Textures -> Jinkymark Render Studio.',
      'Ping http://127.0.0.1:7860 to confirm live detection and review model licence badges before generating.',
    ],
    securityNote: 'Connects only to your local Forge API endpoint. Unknown checkpoints/LoRAs stay labeled Unverified until audited.',
  },
  {
    id: 'comfyui',
    name: 'ComfyUI (Image & Video)',
    category: 'Local Studios',
    shortDescription: 'Node-based local image & video backend for Image Studio and Video Studio (8 GB VRAM profiles).',
    badgeText: 'CF',
    iconBg: '#111827',
    iconFg: '#38BDF8',
    authKind: 'local-bridge',
    authLabel: 'Local HTTP/WS API',
    recommended: true,
    builtIn: true,
    keywords: ['comfyui', 'image', 'video', 'wan', 'flux', 'sdxl', 'inpaint', 'workflow', 'local'],
    setupSteps: [
      'Start your local ComfyUI server on its configured loopback URL (typically http://127.0.0.1:8188).',
      'Open the Image Studio or Video Studio top-level workspace tab in PanelForge.',
      'Verify engine health reports Available, then select an installed checkpoint/UNET/GGUF and preset.',
    ],
    securityNote: 'Never downloads models automatically; uses only checkpoints, LoRAs, and encoders already present on disk.',
  },
  {
    id: 'unified-audiodeck',
    name: 'Unified AudioDeck',
    category: 'Local Studios',
    shortDescription: 'Local Kokoro CPU narration, audiobooks, multi-speaker scripts, and multitrack timeline.',
    badgeText: 'AD',
    iconBg: '#172554',
    iconFg: '#60A5FA',
    authKind: 'native-local',
    authLabel: 'Built-in local studio',
    recommended: true,
    builtIn: true,
    keywords: ['audio', 'tts', 'kokoro', 'narration', 'audiobook', 'timeline', 'speech', 'voice'],
    setupSteps: [
      'Open the Unified AudioDeck top-level workspace tab.',
      'Open Engines & Resources and verify the Kokoro CPU sidecar and installed voice IDs.',
      'Create a project, mark script rows Ready, and generate takes into the shared asset registry.',
    ],
    securityNote: 'Voice/model rights remain labeled Unverified until licence audit is complete. Offline CPU execution.',
  },
  {
    id: 'voice-generator',
    name: 'Voice Generator (Bark/XTTS)',
    category: 'Local Studios',
    shortDescription: 'Dedicated Bark + XTTS v2 single-shot and hybrid stitched speech studio with warm-up controls.',
    badgeText: 'VG',
    iconBg: '#312E81',
    iconFg: '#A5B4FC',
    authKind: 'native-local',
    authLabel: 'Built-in local studio',
    recommended: true,
    builtIn: true,
    keywords: ['voice', 'bark', 'xtts', 'clone', 'speech', 'tts', 'audio', 'hybrid'],
    setupSteps: [
      'Configure VOICE_GENERATOR_PYTHON and VOICE_GENERATOR_BACKEND in .env only if your existing paths differ from defaults.',
      'Open Voice Generator, check read-only engine status, and accept Coqui terms explicitly before using XTTS.',
      'Click Start Voice Engine (or Start Both Engines) to verify readiness before generating.',
    ],
    securityNote: 'PanelForge stores all mutable voices/outputs under storage/voice-generator and never modifies Gina_AI files.',
  },
  {
    id: 'music-studio',
    name: 'Music Studio',
    category: 'Local Studios',
    shortDescription: 'Local ACE-Step / AudioCraft music generation and Demucs stem separation into AudioDeck.',
    badgeText: 'MS',
    iconBg: '#3F1D2E',
    iconFg: '#F472B6',
    authKind: 'native-local',
    authLabel: 'Built-in local studio',
    recommended: true,
    builtIn: true,
    keywords: ['music', 'audio', 'stems', 'demucs', 'acestep', 'audiocraft', 'bgm', 'song'],
    setupSteps: [
      'Open the Music Studio top-level tab and check detected local Python worker status.',
      'Ensure your cached models exist locally (no auto-downloads).',
      'Generate tracks or separate stems and publish exact versions straight to AudioDeck or StreamInject.',
    ],
    securityNote: 'Worker executes locally from server/services/music-studio-engine.py (with root fallback).',
  },
  {
    id: 'c2c-ue59',
    name: 'Couch to Cartel (UE 5.9)',
    category: 'Local Studios',
    shortDescription: 'Unreal Engine 5.9 + Blender PBR asset pipeline and stage build coordinator.',
    badgeText: 'UE',
    iconBg: '#18181B',
    iconFg: '#E4E4E7',
    authKind: 'local-bridge',
    authLabel: 'Local Windows pipeline',
    recommended: true,
    builtIn: true,
    builtInAction: 'mcp',
    builtInActionLabel: 'Open MCP Panel',
    keywords: ['unreal', 'ue5', 'ue59', 'game', 'c2c', 'blender', 'pbr', 'glb', 'pipeline'],
    setupSteps: [
      'Confirm Blender exports .glb meshes into your UE 5.9 project Content\\Models\\ folder.',
      'Open docs/project/C2C_UE59_BUILD_STATUS.md to check the exact current stage checkpoint.',
      'Run the Blender MCP pack via MCP panel (execute_file), then trigger your UE 5.9 build step on Windows.',
    ],
    securityNote: 'Check Windows build status in C2C_UE59_BUILD_STATUS.md; Linux runtime cannot compile UE 5.9.',
  },
  {
    id: 'local-knowledge-rag',
    name: 'Local Knowledge (RAG + .ics)',
    category: 'Local Studios',
    shortDescription: 'Offline BM25-lite cited document retrieval plus local .ics calendar snapshot imports.',
    badgeText: 'KG',
    iconBg: '#064E3B',
    iconFg: '#34D399',
    authKind: 'native-local',
    authLabel: 'Built-in offline store',
    recommended: true,
    builtIn: true,
    builtInAction: 'knowledge',
    builtInActionLabel: 'Open Knowledge',
    keywords: ['rag', 'knowledge', 'docs', 'ics', 'calendar', 'offline', 'search', 'notes', 'citations'],
    setupSteps: [
      'Click "Open Knowledge" below (or click Knowledge in Jinky\'s toolbar).',
      'Add notes/text files or import an exported .ics calendar snapshot for offline schedule Q&A.',
      'Toggle Knowledge On to attach cited snippets within your configured character budget.',
    ],
    securityNote: 'Stored locally in browser storage; works fully offline without sending documents to any cloud API.',
  },
  {
    id: 'local-docx-invoices',
    name: 'Local DOCX & Invoices',
    category: 'Local Studios',
    shortDescription: 'Generate editable .docx multi-line invoices, proposals, and docs with live subtotal/tax totals.',
    badgeText: 'DX',
    iconBg: '#172554',
    iconFg: '#93C5FD',
    authKind: 'native-local',
    authLabel: 'Built-in document builder',
    recommended: true,
    builtIn: true,
    keywords: ['docx', 'invoice', 'word', 'document', 'pdf', 'billing', 'tax', 'subtotal', 'quote'],
    setupSteps: [
      'Ask Jinky to draft an invoice or document (or open the project document tools inside Jinky).',
      'Review and edit line items, quantities, unit prices, and tax — live totals update before export.',
      'Download the generated .docx file and open it in Microsoft Word or LibreOffice Writer.',
    ],
    securityNote: 'Generated locally with zero third-party cloud uploads. Always verify tax rates and business details before sending.',
  },
  {
    id: 'streaminject',
    name: 'StreamInject (FFmpeg)',
    category: 'Local Studios',
    shortDescription: '16:9 / 9:16 video overlay composer with captions, brand watermarks, and FFmpeg MP4 export.',
    badgeText: 'SI',
    iconBg: '#450A0A',
    iconFg: '#F87171',
    authKind: 'native-local',
    authLabel: 'Built-in local studio',
    recommended: true,
    builtIn: true,
    keywords: ['ffmpeg', 'video', 'overlay', 'stream', 'mp4', 'captions', 'watermark', 'shorts'],
    setupSteps: [
      'Open the StreamInject top-level workspace tab.',
      'Verify local FFmpeg encoder readiness (or check StreamInject summary in Jinky\'s Creative route planner).',
      'Bind exact-version assets from AudioDeck/Image Studio, adjust overlays/captions, and click Render MP4.',
    ],
    securityNote: 'Renders locally with FFmpeg while keeping original source assets untouched and preserving lineage.',
  },
  {
    id: 'cua-agent',
    name: 'Computer Use Agent (CUA)',
    category: 'AI & MCP',
    shortDescription: 'Consent-gated local desktop automation with explicit stop button, redaction, and audit log.',
    badgeText: 'CU',
    iconBg: '#31102A',
    iconFg: '#E879F9',
    authKind: 'native-local',
    authLabel: 'Consent-gated local agent',
    recommended: true,
    builtIn: true,
    keywords: ['desktop', 'automation', 'computer', 'screen', 'mouse', 'keyboard', 'cua', 'agent'],
    setupSteps: [
      'Open Jinky\'s Computer Use panel and inspect the current runtime probe status.',
      'Start only explicitly scoped tasks; approve prompts and keep the emergency stop control visible.',
      'Review every completed, blocked, or stopped action in Task Execution History and the CUA audit view.',
    ],
    securityNote: 'Requires explicit consent per session and stops immediately on emergency stop. Never runs silently.',
  },
  {
    id: 'local-mcp-adapter',
    name: 'Local MCP Adapter',
    category: 'AI & MCP',
    shortDescription: 'Manage loopback-only Model Context Protocol servers and strict per-tool allowlists.',
    badgeText: 'MC',
    iconBg: '#0F172A',
    iconFg: '#38BDF8',
    authKind: 'local-bridge',
    authLabel: 'Loopback MCP allowlist',
    recommended: true,
    builtIn: true,
    builtInAction: 'mcp',
    builtInActionLabel: 'Open MCP Panel',
    docsUrl: 'https://modelcontextprotocol.io/introduction',
    keywords: ['mcp', 'protocol', 'server', 'tools', 'allowlist', 'loopback', 'localhost'],
    setupSteps: [
      'Start a trusted MCP server bound strictly to 127.0.0.1 or localhost.',
      'Click "Open MCP Panel" below (or MCP in Jinky\'s toolbar) to register the server.',
      'Discover its tools, then explicitly check only the specific tools you want Jinky allowed to call.',
    ],
    securityNote: 'Enforces loopback-only connections and per-tool allowlists; remote URLs saved in Tool Armory are reference notes only.',
  },
  {
    id: 'repair-loop',
    name: 'Local Repair Loop',
    category: 'Developer',
    shortDescription: 'Allowlisted TypeScript and build checks with bounded retry attempts and rollback safety.',
    badgeText: 'RP',
    iconBg: '#422006',
    iconFg: '#FBBF24',
    authKind: 'native-local',
    authLabel: 'Built-in dev safeguard',
    recommended: true,
    builtIn: true,
    builtInAction: 'repair',
    builtInActionLabel: 'Open Repair Panel',
    keywords: ['repair', 'build', 'typescript', 'tsc', 'lint', 'rollback', 'checks'],
    setupSteps: [
      'Click "Open Repair Panel" below (or Repair in Jinky\'s toolbar).',
      'Select an allowlisted check (such as TypeScript or production build) and review output live.',
      'Approve any bounded retry/rollback actions explicitly before modifying files.',
    ],
    securityNote: 'Runs only explicit allowlisted checks — never arbitrary shell commands.',
  },

  // --- Remaining Reference Screenshot Tools (with honest setup guides) ---
  {
    id: 'canva',
    name: 'Canva',
    category: 'Design & Media',
    shortDescription: 'Generate designs, autofill brand templates, and export graphics.',
    badgeText: 'Ca',
    iconBg: '#00C4CC',
    iconFg: '#FFFFFF',
    authKind: 'mcp-url',
    authLabel: 'External MCP / OAuth app',
    fromReferenceGrid: true,
    docsUrl: 'https://www.canva.dev/docs/connect/',
    keywords: ['design', 'graphics', 'templates', 'poster', 'thumbnail', 'export'],
    setupSteps: [
      'Visit canva.dev and create a Canva Connect integration (or use Canva\'s official MCP connector if enabled on your account).',
      'Grant only the design read/export scopes you need and copy your MCP endpoint or OAuth app credentials.',
      'Store private secrets in server-side .env only (never paste secrets in client browser UI).',
      'For local-only reference, save the endpoint note with "+ Add your own tool" in Tool Armory.',
    ],
    securityNote: 'Not yet wired to live PanelForge backend OAuth. Never put Canva client secrets inside client-side browser storage.',
  },
  {
    id: 'github',
    name: 'GitHub',
    category: 'Developer',
    shortDescription: 'Repos, issues, PRs, and code research using a scoped personal access token.',
    badgeText: 'GH',
    iconBg: '#18181B',
    iconFg: '#FFFFFF',
    authKind: 'personal-token',
    authLabel: 'Personal access token (server .env)',
    fromReferenceGrid: true,
    recommended: true,
    requiredEnvOrKey: 'GITHUB_TOKEN',
    docsUrl: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens',
    keywords: ['git', 'repos', 'issues', 'pull requests', 'pr', 'code', 'github'],
    setupSteps: [
      'Open GitHub -> Settings -> Developer settings -> Personal access tokens -> Fine-grained tokens.',
      'Create a token limited to the exact repositories you need (read-only for research, contents/PRs only if required).',
      'Add GITHUB_TOKEN=<your-token> to your local .env file on the PanelForge machine and restart the server.',
      'Keep Jinky\'s GitHub research inspector separate from local Git delivery approvals.',
    ],
    securityNote: 'Store PATs only in server-side .env. Never paste tokens into chat or browser localStorage.',
  },
  {
    id: 'notion',
    name: 'Notion',
    category: 'Productivity',
    shortDescription: 'Search, read, and create Notion pages, notes, and structured databases.',
    badgeText: 'N',
    iconBg: '#FFFFFF',
    iconFg: '#111827',
    authKind: 'api-key',
    authLabel: 'Integration token / MCP',
    fromReferenceGrid: true,
    recommended: true,
    requiredEnvOrKey: 'NOTION_API_KEY',
    docsUrl: 'https://developers.notion.com/docs/getting-started',
    keywords: ['notes', 'wiki', 'docs', 'database', 'pages', 'knowledge'],
    setupSteps: [
      'Go to notion.so/profile/integrations and create an Internal Integration.',
      'In Notion, open each page or database you want shared and click ... -> Connections -> add your integration.',
      'Add NOTION_API_KEY=<secret> to server-side .env (or run a local loopback Notion MCP server and register it in MCP panel).',
    ],
    securityNote: 'Only pages explicitly shared with the integration can be accessed. Keep token server-side only.',
  },
  {
    id: 'google-sheets',
    name: 'Google Sheets',
    category: 'Productivity',
    shortDescription: 'Read rows, append entries, and create spreadsheets via direct Google API.',
    badgeText: 'SH',
    iconBg: '#FFFFFF',
    iconFg: '#0F9D58',
    authKind: 'google-oauth',
    authLabel: 'Needs Sheets OAuth scope',
    fromReferenceGrid: true,
    docsUrl: 'https://developers.google.com/workspace/sheets/api/guides/concepts',
    keywords: ['sheets', 'spreadsheet', 'excel', 'rows', 'csv', 'tables', 'google'],
    setupSteps: [
      'PanelForge currently enables Calendar, Gmail (read + drafts), and Drive (read-only) scopes.',
      'To add live Google Sheets support, add the spreadsheets scope in AI Studio OAuth setup and re-consent.',
      'Until then, export sheets as CSV/XLSX and inspect or index them via Jinky -> Knowledge.',
    ],
    securityNote: 'Honest status: Sheets scope is NOT currently active on your Google token, so this shows setup instead of connected.',
  },
  {
    id: 'google-docs',
    name: 'Google Docs',
    category: 'Productivity',
    shortDescription: 'Create and read Google Docs so proposals and invoices open editable online.',
    badgeText: 'DC',
    iconBg: '#FFFFFF',
    iconFg: '#4285F4',
    authKind: 'google-oauth',
    authLabel: 'Needs Docs OAuth scope',
    fromReferenceGrid: true,
    docsUrl: 'https://developers.google.com/workspace/docs/api/how-tos/overview',
    keywords: ['docs', 'document', 'word', 'google', 'proposal', 'invoice'],
    setupSteps: [
      'Current Google Workspace sign-in lets you search and open existing Docs inside the Drive tab.',
      'To create/edit Docs directly via API, add the documents scope in OAuth setup and re-sign in.',
      'Meanwhile, use Jinky\'s built-in Local DOCX & Invoices generator for instant editable .docx files.',
    ],
    securityNote: 'Honest status: Docs write scope is NOT currently enabled. Existing Docs are viewable via the Drive tab.',
  },
  {
    id: 'zapier',
    name: 'Zapier',
    category: 'AI & MCP',
    shortDescription: 'Automation wildcard — connect thousands of apps via your personal Zapier MCP URL.',
    badgeText: 'ZP',
    iconBg: '#FF4F00',
    iconFg: '#FFFFFF',
    authKind: 'mcp-url',
    authLabel: 'Personal MCP URL',
    fromReferenceGrid: true,
    docsUrl: 'https://zapier.com/mcp',
    keywords: ['automation', 'workflow', 'webhook', 'mcp', 'zapier', 'email marketing'],
    setupSteps: [
      'Open zapier.com/mcp, sign in, and configure the exact Zaps/actions you want exposed.',
      'Copy your personal MCP URL (treat it like a password).',
      'Click "+ Add your own tool" in Tool Armory to bookmark the configuration, or proxy through a trusted loopback MCP adapter if running locally.',
    ],
    securityNote: 'PanelForge\'s built-in MCP adapter enforces loopback-only URLs. Do not share your personal Zapier MCP URL publicly.',
  },
  {
    id: 'figma',
    name: 'Figma',
    category: 'Design & Media',
    shortDescription: 'Read UI designs, components, frames, and style tokens for implementation.',
    badgeText: 'FG',
    iconBg: '#FFFFFF',
    iconFg: '#F24E1E',
    authKind: 'personal-token',
    authLabel: 'Figma token / MCP server',
    fromReferenceGrid: true,
    docsUrl: 'https://help.figma.com/hc/en-us/articles/8085703771159-Manage-personal-access-tokens',
    keywords: ['design', 'ui', 'ux', 'components', 'tokens', 'wireframe', 'figma'],
    setupSteps: [
      'In Figma, click your profile avatar -> Settings -> Security -> Personal access tokens.',
      'Generate a read-only token scoped to File content.',
      'Add FIGMA_TOKEN to server-side .env, or attach a local loopback Figma MCP bridge via the MCP panel.',
    ],
    securityNote: 'Use read-only scopes whenever possible; keep tokens strictly out of client-side code.',
  },
  {
    id: 'webflow',
    name: 'Webflow',
    category: 'Developer',
    shortDescription: 'Inspect sites, update CMS collections, and manage publishing workflows.',
    badgeText: 'WF',
    iconBg: '#146EF5',
    iconFg: '#FFFFFF',
    authKind: 'api-key',
    authLabel: 'Site API token',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'WEBFLOW_API_TOKEN',
    docsUrl: 'https://developers.webflow.com/data/docs/getting-started-data-api',
    keywords: ['website', 'cms', 'publish', 'landing', 'webflow'],
    setupSteps: [
      'In Webflow -> Site settings -> Apps & integrations -> API access, generate a scoped API token.',
      'Restrict write permissions unless CMS updates are explicitly needed.',
      'Store WEBFLOW_API_TOKEN in server-side .env and wire through a local route or MCP adapter before enabling writes.',
    ],
    securityNote: 'Treat site publishing actions as high-impact and confirmation-gated.',
  },
  {
    id: 'wix',
    name: 'Wix',
    category: 'Developer',
    shortDescription: 'Manage Wix site content, bookings, forms, and online store items.',
    badgeText: 'WX',
    iconBg: '#FFFFFF',
    iconFg: '#111827',
    authKind: 'api-key',
    authLabel: 'Wix API key / OAuth',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'WIX_API_KEY',
    docsUrl: 'https://dev.wix.com/docs/rest/articles/get-started/api-keys',
    keywords: ['website', 'bookings', 'store', 'ecommerce', 'wix'],
    setupSteps: [
      'Open Wix Dashboard -> API Keys Manager and create a key with minimal required permissions.',
      'Copy your Account ID and Site ID alongside the key.',
      'Keep credentials strictly in server-side .env or a local backend MCP adapter.',
    ],
    securityNote: 'Never commit Wix API keys or store them in browser storage.',
  },
  {
    id: 'airtable',
    name: 'Airtable',
    category: 'Productivity',
    shortDescription: 'Query bases, tables, and structured records for projects and tracking.',
    badgeText: 'AT',
    iconBg: '#FFFFFF',
    iconFg: '#18BFFF',
    authKind: 'personal-token',
    authLabel: 'Airtable PAT',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'AIRTABLE_TOKEN',
    docsUrl: 'https://airtable.com/create/tokens',
    keywords: ['airtable', 'base', 'table', 'database', 'crm', 'records', 'tracker'],
    setupSteps: [
      'Go to airtable.com/create/tokens and click Create new token.',
      'Grant data.records:read (and write only if needed) and select the exact bases to share.',
      'Save AIRTABLE_TOKEN in server-side .env or connect a loopback Airtable MCP server in the MCP panel.',
    ],
    securityNote: 'Restrict token access to specific bases rather than all workspaces.',
  },
  {
    id: 'monday',
    name: 'monday.com',
    category: 'Productivity',
    shortDescription: 'Boards, task items, statuses, and team automation workflows.',
    badgeText: 'M.',
    iconBg: '#1E1B4B',
    iconFg: '#F43F5E',
    authKind: 'api-key',
    authLabel: 'Personal API token',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'MONDAY_API_TOKEN',
    docsUrl: 'https://developer.monday.com/api-reference/docs/authentication',
    keywords: ['boards', 'tasks', 'projects', 'kanban', 'monday'],
    setupSteps: [
      'In monday.com, click your avatar -> Developers -> My access tokens.',
      'Copy your API token and store it in server-side .env as MONDAY_API_TOKEN.',
      'Connect via a local backend route or MCP adapter with confirmation gates for item updates.',
    ],
    securityNote: 'Tokens carry your account\'s board permissions — avoid exposing them to client code.',
  },
  {
    id: 'clickup',
    name: 'ClickUp',
    category: 'Productivity',
    shortDescription: 'Tasks, sprint lists, docs, and project goals via ClickUp API.',
    badgeText: 'CU',
    iconBg: '#FFFFFF',
    iconFg: '#7B68EE',
    authKind: 'personal-token',
    authLabel: 'Personal API token',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'CLICKUP_API_TOKEN',
    docsUrl: 'https://clickup.com/api/',
    keywords: ['tasks', 'docs', 'goals', 'sprints', 'clickup'],
    setupSteps: [
      'Open ClickUp -> Settings -> Apps -> API Token and click Generate.',
      'Add CLICKUP_API_TOKEN to your local server-side .env.',
      'Expose only read or confirmation-gated create/update operations through your MCP panel.',
    ],
    securityNote: 'Keep the token server-side and regenerate if accidentally shared.',
  },
  {
    id: 'dropbox',
    name: 'Dropbox',
    category: 'Productivity',
    shortDescription: 'Browse files, folders, backups, and shared links in Dropbox.',
    badgeText: 'DB',
    iconBg: '#FFFFFF',
    iconFg: '#0061FF',
    authKind: 'api-key',
    authLabel: 'OAuth app / Scoped token',
    fromReferenceGrid: true,
    docsUrl: 'https://www.dropbox.com/developers/apps',
    keywords: ['files', 'folders', 'cloud', 'backup', 'sharing', 'dropbox'],
    setupSteps: [
      'Open dropbox.com/developers/apps and create a Scoped access app (prefer App folder access).',
      'Enable files.metadata.read and files.content.read scopes only unless uploads are required.',
      'Configure OAuth credentials server-side; avoid long-lived static tokens where possible.',
    ],
    securityNote: 'Prefer App folder scope over full Dropbox access for tighter safety.',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    category: 'Developer',
    shortDescription: 'Deployments, preview URLs, projects, and build logs.',
    badgeText: '▲',
    iconBg: '#FFFFFF',
    iconFg: '#000000',
    authKind: 'personal-token',
    authLabel: 'Vercel API token',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'VERCEL_TOKEN',
    docsUrl: 'https://vercel.com/account/tokens',
    keywords: ['deploy', 'hosting', 'logs', 'frontend', 'vercel'],
    setupSteps: [
      'Open vercel.com/account/tokens and create a token scoped to your target team/project.',
      'Set an expiration window (e.g., 30 or 90 days) and store VERCEL_TOKEN in server-side .env.',
      'Connect via MCP panel or backend route for read-only logs/deployments first.',
    ],
    securityNote: 'Limit token scope to one project where possible.',
  },
  {
    id: 'netlify',
    name: 'Netlify',
    category: 'Developer',
    shortDescription: 'Deploys, sites, form submissions, and environment checks.',
    badgeText: 'NL',
    iconBg: '#FFFFFF',
    iconFg: '#00C7B7',
    authKind: 'personal-token',
    authLabel: 'Netlify PAT',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'NETLIFY_AUTH_TOKEN',
    docsUrl: 'https://docs.netlify.com/api/get-started/',
    keywords: ['deploy', 'sites', 'forms', 'hosting', 'netlify'],
    setupSteps: [
      'In Netlify -> User settings -> Applications -> Personal access tokens, create a new token.',
      'Save NETLIFY_AUTH_TOKEN in server-side .env.',
      'Restart PanelForge after adding backend routes or connect via a loopback MCP bridge.',
    ],
    securityNote: 'Never put Netlify tokens in VITE_ client environment variables.',
  },
  {
    id: 'cloudinary',
    name: 'Cloudinary',
    category: 'Design & Media',
    shortDescription: 'Upload, transform, optimize, and search media assets online.',
    badgeText: 'CL',
    iconBg: '#FFFFFF',
    iconFg: '#3448C5',
    authKind: 'api-key',
    authLabel: 'API key + secret (.env)',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'CLOUDINARY_URL',
    docsUrl: 'https://cloudinary.com/documentation/programmable_media_overview',
    keywords: ['images', 'video', 'cdn', 'upload', 'transform', 'media', 'cloudinary'],
    setupSteps: [
      'Sign in to Cloudinary Console -> Settings -> Access Keys to find your Cloud Name, API Key, and Secret.',
      'Add CLOUDINARY_URL to server-side .env (never in browser code).',
      'Use local PanelForge assets by default; enable Cloudinary only for explicit cloud delivery.',
    ],
    securityNote: 'Do not upload sensitive/private project assets without checking account privacy rules.',
  },
  {
    id: 'linear',
    name: 'Linear',
    category: 'Developer',
    shortDescription: 'Track engineering issues, projects, roadmaps, and sprint cycles.',
    badgeText: 'LN',
    iconBg: '#FFFFFF',
    iconFg: '#5E6AD2',
    authKind: 'api-key',
    authLabel: 'Personal API key / MCP',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'LINEAR_API_KEY',
    docsUrl: 'https://linear.app/developers',
    keywords: ['issues', 'bugs', 'roadmap', 'cycles', 'tickets', 'linear'],
    setupSteps: [
      'In Linear -> Settings -> Security & access -> Personal API keys, create a scoped key.',
      'Store LINEAR_API_KEY in server-side .env or configure a loopback Linear MCP server.',
      'Require confirmation before creating or closing issues.',
    ],
    securityNote: 'Keep the key strictly server-side.',
  },
  {
    id: 'paypal',
    name: 'PayPal',
    category: 'Finance',
    shortDescription: 'Review invoices, orders, transaction status, and payout summaries.',
    badgeText: 'PP',
    iconBg: '#FFFFFF',
    iconFg: '#003087',
    authKind: 'api-key',
    authLabel: 'Sandbox / Live REST app',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'PAYPAL_CLIENT_ID',
    docsUrl: 'https://developer.paypal.com/api/rest/',
    keywords: ['payments', 'invoices', 'orders', 'payouts', 'finance', 'paypal'],
    setupSteps: [
      'Go to developer.paypal.com -> Apps & Credentials and start in Sandbox mode.',
      'Create a REST app and copy its Client ID and Secret into server-side .env only.',
      'Always keep refunds/payouts behind explicit manual approval — read-only checks first.',
    ],
    securityNote: 'Never move real money automatically and never expose live credentials to the browser.',
  },
  {
    id: 'square',
    name: 'Square',
    category: 'Finance',
    shortDescription: 'Payments, customer records, orders, and product catalog lookups.',
    badgeText: 'SQ',
    iconBg: '#FFFFFF',
    iconFg: '#111827',
    authKind: 'api-key',
    authLabel: 'Square access token',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'SQUARE_ACCESS_TOKEN',
    docsUrl: 'https://developer.squareup.com/docs',
    keywords: ['payments', 'pos', 'customers', 'catalog', 'finance', 'square'],
    setupSteps: [
      'Open Square Developer Dashboard and create a Sandbox application first.',
      'Copy the Sandbox access token into server-side .env as SQUARE_ACCESS_TOKEN.',
      'Use read-only scopes for reporting before enabling any catalog or order updates.',
    ],
    securityNote: 'Always test in Sandbox before considering production credentials.',
  },
  {
    id: 'stripe',
    name: 'Stripe',
    category: 'Finance',
    shortDescription: 'Customers, payments, invoices, and products using a restricted key.',
    badgeText: 'S',
    iconBg: '#FFFFFF',
    iconFg: '#635BFF',
    authKind: 'api-key',
    authLabel: 'Restricted API key (.env)',
    fromReferenceGrid: true,
    requiredEnvOrKey: 'STRIPE_API_KEY',
    docsUrl: 'https://docs.stripe.com/keys',
    keywords: ['payments', 'billing', 'invoices', 'subscriptions', 'finance', 'stripe'],
    setupSteps: [
      'Open Stripe Dashboard -> Developers -> API keys -> Create restricted key.',
      'Start in Test Mode and grant Read access only to Customers, Invoices, and Products.',
      'Store STRIPE_API_KEY in server-side .env only; never paste secret keys into chat or UI fields.',
    ],
    securityNote: 'Always prefer restricted read-only keys and explicit human confirmation for any billing action.',
  },
  {
    id: 'hugging-face',
    name: 'Hugging Face',
    category: 'AI & MCP',
    shortDescription: 'Search models, datasets, spaces, and verify model cards / licence terms.',
    badgeText: 'HF',
    iconBg: '#FFD21E',
    iconFg: '#111827',
    authKind: 'personal-token',
    authLabel: 'Read-only HF token',
    fromReferenceGrid: true,
    recommended: true,
    requiredEnvOrKey: 'HF_TOKEN',
    docsUrl: 'https://huggingface.co/docs/hub/security-tokens',
    keywords: ['models', 'datasets', 'spaces', 'licence', 'gguf', 'safetensors', 'huggingface'],
    setupSteps: [
      'Open huggingface.co/settings/tokens and create a Fine-grained Read-only token.',
      'Store HF_TOKEN in local server-side .env only when checking gated model cards/licences.',
      'PanelForge does not auto-download models; check MODEL_AND_ENGINE_LICENSES.md before acquiring any file.',
    ],
    securityNote: 'Read-only token recommended. Check commercial licence terms per model before use.',
  },
  {
    id: 'cloudflare-docs',
    name: 'Cloudflare Docs',
    category: 'Developer',
    shortDescription: 'Search Cloudflare Workers, R2, DNS, Pages, and Tunnel documentation.',
    badgeText: 'CF',
    iconBg: '#FFFFFF',
    iconFg: '#F38020',
    authKind: 'mcp-url',
    authLabel: 'Public MCP / Docs search',
    fromReferenceGrid: true,
    docsUrl: 'https://developers.cloudflare.com/',
    keywords: ['docs', 'cloudflare', 'workers', 'r2', 'dns', 'tunnel', 'pages'],
    setupSteps: [
      'Open developers.cloudflare.com for direct docs, or check Cloudflare\'s official MCP docs endpoint.',
      'To save its reference URL in Tool Armory, click "+ Add your own tool".',
      'Local PanelForge MCP remains loopback-only; run a trusted local proxy if you need live MCP access.',
    ],
    securityNote: 'Public documentation requires no API key.',
  },

  // --- Additional Recommended Tools for PanelForge & Jinky ---
  {
    id: 'tavily-search',
    name: 'Tavily Web Search',
    category: 'AI & MCP',
    shortDescription: 'Grounded live web search API tailored for AI research summaries (optional key).',
    badgeText: 'TV',
    iconBg: '#0C4A6E',
    iconFg: '#7DD3FC',
    authKind: 'api-key',
    authLabel: 'API key (.env)',
    recommended: true,
    requiredEnvOrKey: 'TAVILY_API_KEY',
    docsUrl: 'https://docs.tavily.com/',
    keywords: ['search', 'web', 'research', 'news', 'internet', 'tavily'],
    setupSteps: [
      'Create a Tavily account and copy your API key from the Tavily dashboard.',
      'Add TAVILY_API_KEY=<your-key> to your local .env file (listed in .env.example).',
      'Restart PanelForge so server-side research routes detect the key automatically.',
    ],
    securityNote: 'Always called server-side; never expose your key in frontend VITE_ variables.',
  },
  {
    id: 'slack',
    name: 'Slack',
    category: 'Productivity',
    shortDescription: 'Read workspace channels, threads, and draft messages with confirmation.',
    badgeText: 'SL',
    iconBg: '#FFFFFF',
    iconFg: '#4A154B',
    authKind: 'api-key',
    authLabel: 'Slack Bot Token (.env)',
    recommended: true,
    requiredEnvOrKey: 'SLACK_BOT_TOKEN',
    docsUrl: 'https://api.slack.com/quickstart',
    keywords: ['chat', 'messages', 'channels', 'team', 'slack'],
    setupSteps: [
      'Open api.slack.com/apps -> Create New App -> From scratch.',
      'Add minimal OAuth Bot Scopes (channels:history, channels:read; add chat:write only for confirmed posts).',
      'Install to your workspace and save SLACK_BOT_TOKEN in server-side .env.',
    ],
    securityNote: 'Require confirmation before posting any message to a shared channel.',
  },
  {
    id: 'discord',
    name: 'Discord',
    category: 'Creator & Live',
    shortDescription: 'Post stream alerts, read community feedback, or trigger bot webhooks.',
    badgeText: 'DC',
    iconBg: '#5865F2',
    iconFg: '#FFFFFF',
    authKind: 'api-key',
    authLabel: 'Bot token or Webhook (.env)',
    recommended: true,
    requiredEnvOrKey: 'DISCORD_WEBHOOK_URL',
    docsUrl: 'https://discord.com/developers/docs/intro',
    keywords: ['discord', 'chat', 'community', 'stream', 'webhook', 'alerts'],
    setupSteps: [
      'For simple stream alerts: open Channel Settings -> Integrations -> Webhooks -> New Webhook -> Copy URL.',
      'Store DISCORD_WEBHOOK_URL in server-side .env (treat webhook URLs as secrets).',
      'For reading messages/roles, create a Discord bot app and assign only required permissions.',
    ],
    securityNote: 'Webhook URLs allow posting directly to that channel; never commit or share them.',
  },
  {
    id: 'trello',
    name: 'Trello',
    category: 'Productivity',
    shortDescription: 'Simple Kanban boards, cards, and checklists for creative sprints.',
    badgeText: 'TR',
    iconBg: '#0079BF',
    iconFg: '#FFFFFF',
    authKind: 'api-key',
    authLabel: 'API key + token (.env)',
    keywords: ['kanban', 'cards', 'boards', 'tasks', 'trello'],
    setupSteps: [
      'Open trello.com/power-ups/admin to create an API key.',
      'Generate a user token scoped to read (or read/write) for your boards.',
      'Store TRELLO_API_KEY and TRELLO_TOKEN in server-side .env.',
    ],
    securityNote: 'Keep credentials server-side only.',
  },
  {
    id: 'youtube',
    name: 'YouTube Data API',
    category: 'Creator & Live',
    shortDescription: 'Inspect channel stats, video descriptions, playlists, and upload metadata.',
    badgeText: 'YT',
    iconBg: '#FF0000',
    iconFg: '#FFFFFF',
    authKind: 'api-key',
    authLabel: 'Google API key / OAuth',
    recommended: true,
    requiredEnvOrKey: 'YOUTUBE_API_KEY',
    docsUrl: 'https://developers.google.com/youtube/v3',
    keywords: ['video', 'youtube', 'channel', 'playlist', 'shorts', 'creator'],
    setupSteps: [
      'In Google Cloud Console, enable YouTube Data API v3 on your project.',
      'Create a restricted API key for public read-only lookups (or request OAuth scopes for private uploads).',
      'Store YOUTUBE_API_KEY in server-side .env.',
    ],
    securityNote: 'Restrict keys to YouTube Data API v3 only.',
  },
  {
    id: 'obs-studio',
    name: 'OBS Studio',
    category: 'Creator & Live',
    shortDescription: 'Switch scenes, check recording status, and coordinate StreamInject overlays via WebSocket.',
    badgeText: 'OB',
    iconBg: '#111827',
    iconFg: '#E2E8F0',
    authKind: 'local-bridge',
    authLabel: 'Local WebSocket (port 4455)',
    recommended: true,
    docsUrl: 'https://obsproject.com/kb/remote-control-guide',
    keywords: ['obs', 'stream', 'record', 'scene', 'overlay', 'live', 'websocket', 'broadcast'],
    setupSteps: [
      'Open OBS Studio -> Tools -> WebSocket Server Settings.',
      'Check "Enable WebSocket server" (default port 4455) and set a strong password.',
      'Keep OBS WebSocket bound to localhost/LAN only and register a loopback OBS MCP bridge if exposing controls to Jinky.',
    ],
    securityNote: 'Never expose OBS WebSocket port 4455 directly to the public internet.',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    category: 'Creator & Live',
    shortDescription: 'Stream status, titles, categories, clips, and EventSub alerts for creators.',
    badgeText: 'TW',
    iconBg: '#9146FF',
    iconFg: '#FFFFFF',
    authKind: 'api-key',
    authLabel: 'Twitch OAuth app (.env)',
    docsUrl: 'https://dev.twitch.tv/docs/api/',
    keywords: ['twitch', 'stream', 'live', 'chat', 'clips', 'creator'],
    setupSteps: [
      'Open dev.twitch.tv/console and register a new application.',
      'Copy the Client ID and generate a Client Secret (keep server-side only).',
      'Request minimal scopes (e.g., channel:manage:broadcast only if updating titles with confirmation).',
    ],
    securityNote: 'Never commit Client Secrets or store user access tokens in localStorage.',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    category: 'Creator & Live',
    shortDescription: 'Read currently playing track, playlists, and podcast metadata.',
    badgeText: 'SP',
    iconBg: '#1DB954',
    iconFg: '#000000',
    authKind: 'api-key',
    authLabel: 'Spotify OAuth app (.env)',
    docsUrl: 'https://developer.spotify.com/documentation/web-api',
    keywords: ['music', 'audio', 'playlist', 'spotify', 'media'],
    setupSteps: [
      'Open developer.spotify.com/dashboard and create an app.',
      'Add your callback URI and grant read-only playback scopes first.',
      'Store client secrets strictly server-side.',
    ],
    securityNote: 'Do not confuse Spotify metadata access with music licensing rights for streams or exports.',
  },
  {
    id: 'openweather',
    name: 'OpenWeather',
    category: 'Utilities',
    shortDescription: 'Current weather, forecasts, and severe alerts for daily briefings.',
    badgeText: 'WX',
    iconBg: '#0EA5E9',
    iconFg: '#FFFFFF',
    authKind: 'api-key',
    authLabel: 'API key (.env)',
    recommended: true,
    requiredEnvOrKey: 'OPENWEATHER_API_KEY',
    docsUrl: 'https://openweathermap.org/api',
    keywords: ['weather', 'forecast', 'temperature', 'rain', 'briefing', 'utilities'],
    setupSteps: [
      'Create a free account at openweathermap.org and open My API keys.',
      'Copy your API key and add OPENWEATHER_API_KEY=<key> to server-side .env.',
      'Note: new OpenWeather keys can take up to 2 hours to activate.',
    ],
    securityNote: 'Route API calls through your local backend so the key is never exposed in the browser.',
  },
  {
    id: 'home-assistant',
    name: 'Home Assistant',
    category: 'Utilities',
    shortDescription: 'Local smart-home lighting, desk sensors, and automation triggers via LAN API/MCP.',
    badgeText: 'HA',
    iconBg: '#18BCF2',
    iconFg: '#FFFFFF',
    authKind: 'local-bridge',
    authLabel: 'LAN token / local MCP',
    recommended: true,
    requiredEnvOrKey: 'HOME_ASSISTANT_TOKEN',
    docsUrl: 'https://www.home-assistant.io/docs/authentication/',
    keywords: ['smart home', 'lights', 'iot', 'sensors', 'home assistant', 'local'],
    setupSteps: [
      'Open your local Home Assistant UI -> Profile -> Security -> Long-Lived Access Tokens.',
      'Create a token labeled PanelForge and store it in server-side .env.',
      'Prefer read-only sensor checks and require confirmation before toggling switches or locks.',
    ],
    securityNote: 'Keep Home Assistant strictly on your local network or VPN with HTTPS.',
  },
  {
    id: 'email-marketing-brevo',
    name: 'Brevo (Email Marketing)',
    category: 'Productivity',
    shortDescription: 'Campaign drafts, contact lists, and transactional email delivery stats.',
    badgeText: 'BR',
    iconBg: '#0B996E',
    iconFg: '#FFFFFF',
    authKind: 'api-key',
    authLabel: 'API key (.env)',
    requiredEnvOrKey: 'BREVO_API_KEY',
    docsUrl: 'https://developers.brevo.com/',
    keywords: ['email marketing', 'newsletter', 'campaign', 'subscribers', 'smtp', 'brevo'],
    setupSteps: [
      'Open Brevo -> SMTP & API -> API Keys -> Generate a new API key.',
      'Store BREVO_API_KEY in server-side .env.',
      'Keep campaign sends draft-only and explicitly human-approved before dispatch.',
    ],
    securityNote: 'Always review recipient lists and spam/consent compliance before sending any campaign.',
  },
];

export function loadCustomArmoryTools(): CustomArmoryTool[] {
  try {
    const raw = window.localStorage.getItem(TOOL_ARMORY_CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CustomArmoryTool => (
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.mcpUrl === 'string'
      ))
      .map((item) => ({
        id: item.id,
        name: item.name.trim().slice(0, 80),
        description: typeof item.description === 'string' ? item.description.trim().slice(0, 220) : '',
        mcpUrl: item.mcpUrl.trim().slice(0, 300),
        category: TOOL_ARMORY_CATEGORIES.includes(item.category) ? item.category : 'AI & MCP',
        setupNote: typeof item.setupNote === 'string' ? item.setupNote.trim().slice(0, 500) : undefined,
        paused: Boolean(item.paused),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

export function saveCustomArmoryTools(tools: CustomArmoryTool[]): void {
  try {
    window.localStorage.setItem(TOOL_ARMORY_CUSTOM_STORAGE_KEY, JSON.stringify(tools));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadArmoryPausedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(TOOL_ARMORY_PAUSED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveArmoryPausedIds(ids: string[]): void {
  try {
    window.localStorage.setItem(TOOL_ARMORY_PAUSED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isLoopbackMcpUrl(urlString: string): boolean {
  try {
    const parsed = new URL(urlString.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

export function getArmoryEntryStatus(
  entry: ToolArmoryEntry,
  options: { workspaceConnected: boolean; pausedIds: ReadonlySet<string> },
): ToolArmoryDisplayStatus {
  if (options.pausedIds.has(entry.id)) return 'paused';
  if (entry.liveWorkspaceTool && options.workspaceConnected) return 'connected';
  if (entry.builtIn) return 'built-in';
  return 'setup';
}

export type ToolArmoryFilterMode =
  | 'All'
  | 'Connected'
  | 'Built-in'
  | 'Recommended'
  | ToolArmoryCategory;

export function filterArmoryTools(
  entries: readonly ToolArmoryEntry[],
  options: {
    query: string;
    filter: ToolArmoryFilterMode;
    workspaceConnected: boolean;
    pausedIds: ReadonlySet<string>;
  },
): ToolArmoryEntry[] {
  const q = options.query.trim().toLowerCase();
  return entries.filter((entry) => {
    const status = getArmoryEntryStatus(entry, options);
    if (options.filter === 'Connected' && status !== 'connected') return false;
    if (options.filter === 'Built-in' && !entry.builtIn) return false;
    if (options.filter === 'Recommended' && !entry.recommended) return false;
    if (
      options.filter !== 'All' &&
      options.filter !== 'Connected' &&
      options.filter !== 'Built-in' &&
      options.filter !== 'Recommended' &&
      entry.category !== options.filter
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      entry.name,
      entry.category,
      entry.shortDescription,
      entry.authLabel,
      entry.requiredEnvOrKey ?? '',
      ...entry.keywords,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function filterCustomArmoryTools(
  customTools: readonly CustomArmoryTool[],
  query: string,
  filter: ToolArmoryFilterMode,
): CustomArmoryTool[] {
  if (filter === 'Connected' || filter === 'Built-in' || filter === 'Recommended') {
    return [];
  }
  const q = query.trim().toLowerCase();
  return customTools.filter((tool) => {
    if (filter !== 'All' && tool.category !== filter) return false;
    if (!q) return true;
    return [tool.name, tool.description, tool.mcpUrl, tool.category, tool.setupNote ?? '']
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}
