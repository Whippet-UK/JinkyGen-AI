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
  gotchas: string[];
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
    authLabel: 'Google OAuth (live in JinkyGen AI)',
    fromReferenceGrid: true,
    recommended: true,
    liveWorkspaceTool: 'gmail',
    builtInAction: 'workspace',
    builtInActionLabel: 'Open Google Workspace',
    docsUrl: 'https://developers.google.com/workspace/gmail/api/guides',
    keywords: ['email', 'mail', 'inbox', 'draft', 'google', 'workspace', 'message'],
    setupSteps: [
      'Enable the Gmail API in Google Cloud Console: open APIs & Services -> Library -> search "Gmail API" -> click Enable on the Cloud project that issues your sign-in token (if you see a 403 error in JinkyGen AI, click the "Enable Gmail API" link shown right inside the error box so you land on the exact project).',
      'Wait 1 to 3 minutes after enabling the API for Google to propagate the change.',
      'Click "Open Google Workspace" below (or click Workspace in Jinky\'s toolbar), then click "Sign in with Google".',
      'Allow browser pop-ups, pick your account, and make sure the checkboxes for Google Calendar, Gmail, and Google Drive are ALL ticked before clicking Continue.',
      'Select the Gmail tab to search messages or create drafts. Every draft requires explicit confirmation and is never sent automatically.',
    ],
    gotchas: [
      '403 "API has not been used in project ... or it is disabled": the Gmail API toggle is OFF in that Google Cloud project — the project number in the error may differ from firebase-applet-config.json if your sign-in client lives in another project.',
      '403 "Insufficient authentication scopes": click "Re-approve permissions" inside the Gmail tab and tick every service checkbox on Google\'s screen.',
      'Unverified app warning ("Google hasn\'t verified this app"): during personal/test mode, add your Gmail under OAuth consent screen -> Test users, or click Advanced -> continue to your app.',
      'Drafts only — sending emails automatically is intentionally disabled for safety.',
    ],
    securityNote: 'Uses an in-memory Google OAuth access token only (not saved to disk or localStorage). Re-sign in after closing or reloading JinkyGen AI.',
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
    authLabel: 'Google OAuth (live in JinkyGen AI)',
    fromReferenceGrid: true,
    recommended: true,
    liveWorkspaceTool: 'calendar',
    builtInAction: 'workspace',
    builtInActionLabel: 'Open Google Workspace',
    docsUrl: 'https://developers.google.com/workspace/calendar/api/guides/overview',
    keywords: ['calendar', 'events', 'schedule', 'meeting', 'agenda', 'google', 'workspace'],
    setupSteps: [
      'Enable the Google Calendar API in Google Cloud Console: APIs & Services -> Library -> search "Google Calendar API" -> click Enable on the Cloud project linked to your sign-in.',
      'Wait 1 to 3 minutes after enabling the API.',
      'Click "Open Google Workspace" below (or click Workspace in Jinky\'s toolbar) and click "Sign in with Google".',
      'Allow browser pop-ups and make sure the Google Calendar checkbox is ticked on the consent screen before clicking Continue.',
      'Switch to the Calendar tab to search, view, create, edit, or remove events (every change asks for confirmation first). For offline schedules, import an .ics file via Jinky -> Knowledge.',
    ],
    gotchas: [
      'If sign-in works for Calendar but fails for Gmail/Drive, those separate APIs still need to be enabled individually in Google Cloud Console.',
      'If your session expires after ~1 hour, Google returns HTTP 401 — simply click Sign in with Google again (tokens are never stored permanently).',
      'Only your primary Google Calendar is currently read/edited here; secondary shared calendars are not auto-merged.',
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
    authLabel: 'Google OAuth (live in JinkyGen AI)',
    fromReferenceGrid: true,
    recommended: true,
    liveWorkspaceTool: 'drive',
    builtInAction: 'workspace',
    builtInActionLabel: 'Open Google Workspace',
    docsUrl: 'https://developers.google.com/workspace/drive/api/guides/about-sdk',
    keywords: ['drive', 'files', 'cloud', 'storage', 'search', 'google', 'workspace'],
    setupSteps: [
      'Enable the Google Drive API in Google Cloud Console: APIs & Services -> Library -> search "Google Drive API" -> click Enable on the Cloud project issuing your sign-in token (use the "Enable Google Drive API" button inside any 403 error banner to open the exact project).',
      'Wait 1 to 3 minutes after enabling the API for propagation.',
      'Click "Open Google Workspace" below (or click Workspace in Jinky\'s toolbar) and click "Sign in with Google".',
      'Make sure the Google Drive read-only checkbox is ticked on Google\'s consent screen before clicking Continue.',
      'Open the Drive tab, search by file name, and click Open on any result to view it in Google Drive.',
    ],
    gotchas: [
      '403 "Google Drive API has not been used in project ... or it is disabled": Drive API must be enabled separately from Calendar API and Gmail API in Google Cloud Console.',
      '403 "Insufficient authentication scopes": click "Re-approve permissions" inside the Drive tab and verify the Drive checkbox is ticked.',
      'Read-only by design (drive.readonly): Jinky can browse/open files, but cannot upload, edit, share, or delete Drive files.',
    ],
    securityNote: 'Read-only access (drive.readonly). Jinky cannot delete, share, or overwrite your Drive files.',
  },

  // --- Built-in / Local JinkyGen AI tools (recommended native) ---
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
      'Keep your existing .gguf models in the folder referenced by JINKY_MODEL_PATH / your JinkyGen AI model directory (no new downloads required).',
      'Make sure Jinky\'s local llama-server executable exists at JINKY_LLAMA_SERVER_PATH (or the configured default on Windows).',
      'If Jinky is currently running, click Stop Jinky first — models cannot be switched while the server is active.',
      'Review the Hardware fit badge next to each model, or click "Use best fit: <model>" to pick the strongest quant that fits your measured GPU VRAM/RAM.',
      'Click Start Jinky and wait for the health check on 127.0.0.1:8080 to turn ready.',
    ],
    gotchas: [
      'Vision/image attachment features require a matching mmproj projector file configured alongside your GGUF model.',
      'If VRAM is already used by ComfyUI, Forge, or Blender, "Fits VRAM (busy)" warns you to pick a smaller quant or close the other GPU app first.',
      'Large context sizes (8192 / 16384) add extra KV-cache VRAM beyond the base model file size.',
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
    authLabel: 'Built-in JinkyGen AI view',
    recommended: true,
    builtIn: true,
    builtInAction: 'second-brain',
    builtInActionLabel: 'Open 3D Brain',
    keywords: ['brain', '3d', 'files', 'folders', 'graph', 'duplicates', 'explorer', 'search'],
    setupSteps: [
      'Click "Open 3D Brain" below (or click 3D Brain in Jinky\'s toolbar).',
      'Enter or select an allowed local folder root and click Scan.',
      'Switch between Force Cluster, Hierarchical Tree, and Disk Size Heatmap layouts, and toggle edge types (contains, wikilink, import, tag) to declutter big repos.',
      'Click any folder to pop open its camera-facing rows × columns 3D grid (24/page); use Sort (Name / Size / Recent) and the inline filter bar.',
      'Toggle Live watch to pulse newly edited files, open Storage & Duplicates to spot giant .gguf/.safetensors copies, or click Reveal to highlight a file in your OS explorer.',
    ],
    gotchas: [
      'Very large folders cap at maxNodes (up to 1,000) — use "Dive into folder" and breadcrumbs instead of scanning an entire C:\\ drive at once.',
      'Live watch polls up to 600 files (depth 6) every 6 seconds and pauses when the browser tab is hidden.',
      'Reveal works strictly on the local host PC and intentionally blocks credential/sensitive files (.env, keys, certificates).',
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
      'Click Discover Tools, then allowlist only the specific tools you want (such as execute_file).',
      'Store multi-prop packs under scripts/<pack>/ with manifest.json and run them via execute_file with timeouts of 60000 ms or higher.',
    ],
    gotchas: [
      'Blender must already be open with the MCP add-on started BEFORE registering or calling tools — otherwise discovery times out.',
      'Default 5000 ms MCP discovery timeouts abort multi-prop GLB exports; keep tool-call timeouts at 60000 ms+.',
      'execute_file strictly restricts paths to scripts/ and storage/ via realpath checks — scripts outside those folders are blocked.',
      'Blender 5.x node inputs can vary by version (e.g., check bsdf.inputs.get("Emission Color") defensively).',
    ],
    securityNote: 'execute_file restricts script paths strictly to scripts/ and storage/ via realpath verification. Loopback-only.',
  },
  {
    id: 'sd-webui-forge',
    name: 'SD WebUI Forge',
    category: 'Local Studios',
    shortDescription: 'Local SDXL/SD1.5 image engine powering JinkyGen Render Studio (txt2img, img2img, ControlNet).',
    badgeText: 'FR',
    iconBg: '#1F1635',
    iconFg: '#C084FC',
    authKind: 'local-bridge',
    authLabel: 'Local HTTP API (--api)',
    recommended: true,
    builtIn: true,
    keywords: ['forge', 'sdxl', 'render', 'image', 'diffusion', 'controlnet', 'lora', 'local'],
    setupSteps: [
      'Ensure forge-webui\\webui-user.bat includes --api (and --cors-allow-origins=* if needed for local access).',
      'Launch SD WebUI Forge locally (or via Start-JinkyGen-AI.bat) and wait until it prints the running URL http://127.0.0.1:7860.',
      'Open Sensor Panel -> Vector & Textures -> JinkyGen Render Studio.',
      'Ping http://127.0.0.1:7860 to confirm detection, then select your checkpoint and review the licence warning badge before generating.',
    ],
    gotchas: [
      'Forgetting the --api flag in webui-user.bat causes Forge\'s UI to load fine while JinkyGen AI fails to connect.',
      'On an 8 GB VRAM GPU (e.g., RTX 3070 Ti), close ComfyUI or Local GGUF GPU layers before rendering large SDXL/ControlNet batches to avoid CUDA OOM.',
      'Restart Forge whenever you drop new checkpoints or LoRAs into its models folder if they do not appear on refresh.',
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
      'Start your local ComfyUI server on its configured loopback URL (default http://127.0.0.1:8188).',
      'Open the Image Studio or Video Studio top-level workspace tab in JinkyGen AI.',
      'Confirm engine health reports Available (not Unknown or Unavailable), then pick an installed checkpoint/UNET/GGUF and preset.',
      'Verify matching VAE/CLIP/ControlNet files exist on disk before clicking Generate.',
    ],
    gotchas: [
      'JinkyGen AI never downloads models automatically — missing checkpoints, VAEs, or custom nodes return errors immediately.',
      'On 8 GB VRAM GPUs, use Lightning/Speed/GGUF quantized presets and lower resolution/frame counts for video to avoid CUDA OOM.',
      'Do not run Forge and ComfyUI heavy generations simultaneously on a single 8 GB GPU.',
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
      'Open Engines & Resources and click Refresh to verify the local Kokoro CPU sidecar and list installed voice IDs.',
      'Create a project, add a scene and script rows, assign an installed voice ID (never type a guessed ID), and mark rows Ready.',
      'Click Generate take to synthesize WAV clips locally, then arrange clips on Audio Timeline and export.',
    ],
    gotchas: [
      'MP3 and FLAC export only unlock when FFmpeg with the corresponding encoder is installed and detected on PATH; WAV is always preferred.',
      'Free-text accent and delivery notes are saved as production metadata only — the current Kokoro CPU engine does not alter emotion/acting from them.',
      'If generation says voice unavailable, re-check Engines & Resources and pick a detected ID.',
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
      'Set VOICE_GENERATOR_PYTHON and VOICE_GENERATOR_BACKEND in .env ONLY if your existing Python environment differs from defaults, then restart JinkyGen AI.',
      'Open the Voice Generator top-level tab and check the read-only engine status (requires cached Bark/XTTS models plus numpy and scipy installed).',
      'To use XTTS v2, explicitly read and accept the Coqui CPML non-commercial terms inside the UI.',
      'Click Start Voice Engine (or Start Both Engines) to verify readiness before generating audio.',
    ],
    gotchas: [
      'XTTS v2 stays disabled until you explicitly accept its terms (and note CPML is non-commercial only).',
      'Missing numpy, scipy, or cached model snapshots report Unavailable — JinkyGen AI intentionally never runs pip or downloads models automatically.',
      'Voice clone reference samples must be 3–10 seconds long, WAV/MP3, under 30 MB.',
    ],
    securityNote: 'JinkyGen AI stores all mutable voices/outputs under storage/voice-generator and never modifies Gina_AI files.',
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
      'For ACE-Step singing/cover/repaint, start your local ACE-Step API first (configured by ACESTEP_API_URL, default http://127.0.0.1:8001).',
      'Open the Music Studio top-level tab and verify detected local Python worker status and cached models.',
      'For AI Lyrics, start Local Jinky first (lyrics use your running local GGUF model, not a cloud API).',
      'Generate tracks or run Demucs stem separation sequentially, then publish exact versions to AudioDeck or StreamInject.',
    ],
    gotchas: [
      'On 8 GB VRAM GPUs, AudioCraft 1.5B Medium models default to CPU to avoid VRAM crashes — expect noticeably slower generation.',
      'ACE-Step tasks cannot be cancelled mid-run in the current upstream API contract.',
      'Offline Hugging Face mode is enforced; missing cached weights fail instead of auto-downloading.',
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
      'Open docs/project/C2C_UE59_BUILD_STATUS.md first to confirm the exact current stage checkpoint.',
      'Open Blender on Windows with the Blender Lab MCP add-on active and verify Content\\Models\\ exists in your UE 5.9 project.',
      'Run the saved 1-shot asset pack via MCP Panel (execute_file) to export separate .glb meshes.',
      'Open Unreal Engine 5.9 on Windows and run the corresponding stage import/PBR build step.',
    ],
    gotchas: [
      'Unreal Engine 5.9 compilation and live Blender geometry exports only work on your Windows PC — never treat Linux checks as Windows confirmation.',
      'Keep MCP execute_file timeouts at 60000 ms+ so multi-asset GLB exports finish without aborting.',
      'Every asset script recreates its named Blender collection so re-running replaces cleanly without duplicates.',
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
      'Upload plain text/Markdown notes, or export an .ics calendar file from Outlook/Apple/Google Calendar and import it as an offline snapshot.',
      'Toggle Knowledge ON so Jinky attaches cited matching snippets within your character budget.',
    ],
    gotchas: [
      'Importing an .ics file creates a static point-in-time snapshot — it does NOT sync automatically when your real calendar changes.',
      'Stored inside browser localStorage; clearing site data or hitting storage quotas removes indexed docs.',
      'If Knowledge is toggled OFF, documents remain saved but are not injected into prompts.',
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
      'Ask Jinky to draft an invoice or document (or open the document tools inside Jinky).',
      'Fill in every line item description, positive quantity, non-negative unit price, and tax percentage (0–100%).',
      'Review the live subtotal, tax, and total preview, then click Export .docx and open in Word or LibreOffice Writer.',
    ],
    gotchas: [
      'Export stays disabled if ANY line item has an empty description, zero/negative quantity, negative price, or tax outside 0–100%.',
      'Tax rates are entered manually — double-check VAT/sales-tax rules and legal invoice fields before sending to a client.',
      'Check layout visually in Word or LibreOffice before converting to PDF for external delivery.',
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
      'Confirm FFmpeg is installed and available on your system PATH (with Fontconfig support if rendering burned-in captions).',
      'Open the StreamInject top-level workspace tab (or run "Check studio health" in Jinky\'s Creative route planner).',
      'Choose 16:9 or 9:16, bind exact-version assets from AudioDeck/Image Studio, inspect the generated filtergraph in Render, and click Render MP4.',
    ],
    gotchas: [
      'If FFmpeg lacks Fontconfig/libfreetype on Windows, caption text filters fail — verify encoder/filter readiness first.',
      'Linked assets are pinned to exact versions; replacing an original asset elsewhere will not silently overwrite your StreamInject timeline.',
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
      'Open Jinky\'s Computer Use panel and inspect the current runtime probe status before launching a task.',
      'Write a narrow, explicit goal and confirm the session consent prompt.',
      'Keep the emergency stop button visible while actions run, and monitor progress in Task Execution History.',
      'Inspect redacted screen evidence and outcomes in the CUA audit view after completion.',
    ],
    gotchas: [
      'Only a session finishing with status "completed" counts as success — stopped, blocked, or unavailable runs stay marked non-success.',
      'Do not leave sensitive password managers or banking tabs open on screen during desktop automation sessions.',
      'Transient status polling failures keep tracking active rather than falsely claiming the task stopped.',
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
      'Click "Open MCP Panel" below (or click MCP in Jinky\'s toolbar) to register its exact URL.',
      'Run tool discovery, then explicitly enable ONLY the specific tools you want Jinky allowed to call.',
    ],
    gotchas: [
      'Remote https:// MCP URLs (like Zapier or Cloudflare Docs) are blocked by design in the built-in adapter — only loopback (127.0.0.1 / localhost) is allowed.',
      'Discovering tools does NOT automatically enable them — you must tick each tool in the allowlist.',
      'If an MCP server restarts and changes schemas, re-run discovery inside the MCP panel.',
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
      'Click "Open Repair Panel" below (or click Repair in Jinky\'s toolbar).',
      'Choose an allowlisted check (such as TypeScript `npm run lint` or `npm run build`).',
      'Confirm the run and inspect captured output, exit status, and elapsed time.',
      'Review any rollback or retry options before approving edits.',
    ],
    gotchas: [
      'Custom shell commands are blocked — only pre-approved scripts with verified no pre/post hooks run.',
      'A passing `vite build` does NOT catch every TypeScript error; always run `tsc --noEmit` (`lint`) too.',
    ],
    securityNote: 'Runs only explicit allowlisted checks — never arbitrary shell commands.',
  },

  // --- Remaining Reference Screenshot Tools (with honest setup guides + gotchas) ---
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
      'Visit canva.dev and create a Canva Connect integration (or enable Canva\'s official MCP connector if available on your plan).',
      'Enable only the design read, autofill, and export scopes you actually need.',
      'Copy OAuth credentials into server-side .env only, then restart JinkyGen AI once backend routes are wired.',
      'To track the endpoint URL now, save it using "+ Add your own tool" in Tool Armory.',
    ],
    gotchas: [
      'Canva Connect requires registering an exact redirect URI and is NOT yet wired to JinkyGen AI\'s backend OAuth.',
      'Autofill templates require Canva Enterprise/Teams brand template features on many accounts.',
      'Never store Canva client secrets in browser localStorage or VITE_ variables.',
    ],
    securityNote: 'Not yet wired to live JinkyGen AI backend OAuth. Never put Canva client secrets inside client-side browser storage.',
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
      'Pick an expiration window, select ONLY the repositories you need, and grant Read-only permissions first (Metadata, Contents, Issues, Pull requests).',
      'Add GITHUB_TOKEN=<your-token> to your local server-side .env file.',
      'Restart JinkyGen AI so the server picks up the new token.',
    ],
    gotchas: [
      'You MUST restart JinkyGen AI after editing .env — running servers do not auto-reload new tokens.',
      'For organization repositories, an org admin may need to approve the fine-grained token before API calls stop returning 403.',
      'Never prefix the token with VITE_ (that would leak it to the browser).',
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
      'Go to notion.so/profile/integrations and create a new Internal Integration.',
      'Copy the Internal Integration Secret and save NOTION_API_KEY=<secret> in server-side .env.',
      'CRITICAL: Open each Notion page or database you want shared -> click "..." (top-right) -> Connections -> add your integration.',
      'Restart JinkyGen AI (or register a loopback Notion MCP server inside the MCP panel).',
    ],
    gotchas: [
      'Most common failure: creating the Notion token alone returns EMPTY results and 404 errors until you explicitly share each page/database via "..." -> Connections.',
      'Sharing a parent page automatically grants access to nested child pages.',
      'Restart JinkyGen AI after updating .env.',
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
    authLabel: 'Needs Sheets API + OAuth scope',
    fromReferenceGrid: true,
    docsUrl: 'https://developers.google.com/workspace/sheets/api/guides/concepts',
    keywords: ['sheets', 'spreadsheet', 'excel', 'rows', 'csv', 'tables', 'google'],
    setupSteps: [
      'First enable the Google Sheets API in Google Cloud Console: APIs & Services -> Library -> search "Google Sheets API" -> Enable.',
      'Add the spreadsheets OAuth scope in AI Studio OAuth setup (alongside Calendar, Gmail, and Drive — never remove existing scopes).',
      'Sign out and re-sign in with Google, making sure the new Google Sheets checkbox is ticked.',
      'Until live Sheets scope is enabled, export sheets as CSV/XLSX and index them locally via Jinky -> Knowledge.',
    ],
    gotchas: [
      'Enabling the API in Cloud Console AND adding the OAuth scope are BOTH required — missing either one returns HTTP 403.',
      'Honest status: Sheets scope is NOT currently active on your Google token, so this stays marked setup.',
      'Always test append/write operations on a copy spreadsheet before touching production trackers.',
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
    authLabel: 'Needs Docs API + OAuth scope',
    fromReferenceGrid: true,
    docsUrl: 'https://developers.google.com/workspace/docs/api/how-tos/overview',
    keywords: ['docs', 'document', 'word', 'google', 'proposal', 'invoice'],
    setupSteps: [
      'Existing Google Docs can already be searched and opened via the Google Workspace -> Drive tab (once Google Drive API is enabled).',
      'To create/edit Docs directly via API, enable the Google Docs API in Google Cloud Console (APIs & Services -> Library -> "Google Docs API" -> Enable).',
      'Add the documents OAuth scope in AI Studio OAuth setup, then re-sign in and tick the Google Docs checkbox.',
      'For instant editable offline documents right now, use Jinky\'s built-in Local DOCX & Invoices generator.',
    ],
    gotchas: [
      'You must enable BOTH Google Docs API in Cloud Console AND add the documents OAuth scope — otherwise writes return HTTP 403.',
      'Honest status: Docs write scope is NOT currently enabled on your token.',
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
      'Open zapier.com/mcp, sign in, and explicitly add each Zap/action you want exposed.',
      'Copy your personal MCP URL (treat it exactly like a password).',
      'Click "+ Add your own tool" in Tool Armory to store the reference note locally.',
      'To actually invoke Zapier from Jinky\'s loopback-only MCP adapter, route it through a trusted local loopback MCP proxy.',
    ],
    gotchas: [
      'JinkyGen AI\'s built-in MCP adapter blocks remote https:// URLs for security — pasting a Zapier URL directly into the MCP panel will be rejected.',
      'Every Zap action consumes Zapier task quota on your account.',
      'If your personal MCP URL ever leaks, rotate it immediately inside zapier.com/mcp.',
    ],
    securityNote: 'JinkyGen AI\'s built-in MCP adapter enforces loopback-only URLs. Do not share your personal Zapier MCP URL publicly.',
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
      'Generate a read-only token scoped to File content (choose an expiration date).',
      'Save FIGMA_TOKEN=<token> in server-side .env and restart JinkyGen AI — OR run a local loopback Figma MCP bridge and register it in MCP Panel.',
    ],
    gotchas: [
      'Figma REST API has strict rate limits on Starter/free plans — avoid polling design files repeatedly.',
      'You must use the exact file key from the Figma URL (`figma.com/design/<FILE_KEY>/...`).',
      'Never expose FIGMA_TOKEN in frontend VITE_ variables.',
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
      'In Webflow -> Site settings -> Apps & integrations -> API access, generate a scoped Site API token.',
      'Enable read-only CMS/Sites scopes unless publishing is explicitly needed.',
      'Save WEBFLOW_API_TOKEN=<token> in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Site-scoped tokens only work on that single site (they cannot list other sites in your workspace).',
      'CMS item edits stay staged/draft until explicitly published; publishing pushes live immediately.',
      'Restart JinkyGen AI after editing .env.',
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
      'Open Wix Dashboard -> API Keys Manager and click Generate API Key with minimal required permissions.',
      'Copy BOTH your Account ID and Site ID (Wix REST calls reject requests missing those headers).',
      'Store WIX_API_KEY (plus Site/Account IDs) in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Missing the wix-site-id header causes 403/400 errors even with a valid API key.',
      'Wix shows the generated API key secret only once — copy it immediately.',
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
      'Add scope data.records:read (and schema.bases:read so table names resolve; add write only if needed).',
      'Under Access, explicitly select the exact bases to share — leaving it empty returns 403 on every call.',
      'Save AIRTABLE_TOKEN=<token> in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Forgetting to click "+ Add a base" under Access is the #1 cause of 403 errors on Airtable PATs.',
      'Old Airtable API keys are deprecated — only Personal Access Tokens (PATs) work.',
      'Free plans cap API calls to 1,000 requests/month and 5 requests/second per base.',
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
      'In monday.com, click your profile avatar -> Developers -> My access tokens (Admin/Developers menu).',
      'Copy your v2 API token and add MONDAY_API_TOKEN=<token> to server-side .env.',
      'Restart JinkyGen AI before connecting via backend route or loopback MCP adapter.',
    ],
    gotchas: [
      'monday.com uses GraphQL v2 and enforces query complexity limits per minute.',
      'Non-admin users may need an admin to enable Developer access before tokens appear.',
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
      'Open ClickUp -> Settings -> Apps -> API Token and click Generate (starts with pk_).',
      'Save CLICKUP_API_TOKEN=<token> in server-side .env and restart JinkyGen AI.',
      'Expose only read or confirmation-gated create/update operations through your MCP panel.',
    ],
    gotchas: [
      'ClickUp personal tokens carry your FULL account access — there is no read-only personal token toggle.',
      'Free plans allow 100 API requests per minute.',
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
      'Open dropbox.com/developers/apps and create a Scoped access app (choose "App folder" for tighter isolation).',
      'In the Permissions tab, enable files.metadata.read and files.content.read (click Submit at the bottom to save!).',
      'Configure OAuth credentials server-side (prefer offline refresh tokens over temporary generated tokens) and restart JinkyGen AI.',
    ],
    gotchas: [
      'Manually generated Dropbox access tokens EXPIRE after 4 hours — use OAuth refresh tokens for persistent access.',
      'If you edit Permissions after generating a token, you MUST generate a brand-new token for the new scopes to apply.',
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
      'Open vercel.com/account/tokens and create a token scoped to your specific team/project.',
      'Pick a short expiration (30 or 90 days) and copy the token (shown once).',
      'Save VERCEL_TOKEN=<token> in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Team projects also require passing your Team ID (`teamId`) on API calls — personal-scope tokens alone return 404 for team resources.',
      'Never put VERCEL_TOKEN into VITE_ variables.',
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
      'In Netlify -> User settings -> Applications -> Personal access tokens, click New access token.',
      'Copy the token (shown once) and save NETLIFY_AUTH_TOKEN=<token> in server-side .env.',
      'Restart JinkyGen AI after editing .env.',
    ],
    gotchas: [
      'Netlify PATs carry full access to all sites and teams under your account — set an expiration date.',
      'Never expose NETLIFY_AUTH_TOKEN inside VITE_ client variables.',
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
      'Sign in to Cloudinary Console -> Settings -> Access Keys to find Cloud Name, API Key, and API Secret.',
      'Save CLOUDINARY_URL=cloudinary://<key>:<secret>@<cloud_name> in server-side .env.',
      'Restart JinkyGen AI before making uploads or signed transforms.',
    ],
    gotchas: [
      'Verify you enabled the correct Product Environment (some accounts have separate dev/prod clouds).',
      'Free tier enforces monthly bandwidth/transformation credits — avoid bulk-uploading giant raw renders unintentionally.',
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
      'In Linear -> Settings -> Security & access -> Personal API keys, create a labeled key.',
      'Save LINEAR_API_KEY=<key> in server-side .env and restart JinkyGen AI (or register a loopback Linear MCP server).',
      'Require confirmation before creating, reassigning, or closing issues.',
    ],
    gotchas: [
      'Personal API keys are shown only once when created and carry your workspace permissions.',
      'Linear\'s GraphQL API enforces hourly request complexity limits.',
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
      'Go to developer.paypal.com -> Apps & Credentials and keep the toggle on Sandbox while testing.',
      'Create a REST API app and copy its Client ID and Secret into server-side .env only.',
      'Restart JinkyGen AI and test read-only lookups in Sandbox before ever considering Live credentials.',
    ],
    gotchas: [
      'Sandbox and Live use completely different API hostnames and credentials — mixing them returns 401 invalid_client.',
      'Payouts and Transaction Search require toggling extra feature permissions inside your PayPal app settings.',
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
      'Open Square Developer Dashboard, create an app, and stay on the Sandbox tab first.',
      'Copy the Sandbox access token into server-side .env as SQUARE_ACCESS_TOKEN.',
      'Restart JinkyGen AI and test read-only catalog/order queries.',
    ],
    gotchas: [
      'Sandbox tokens only work against `connect.squareupsandbox.com`, not the production URL.',
      'Most Square apps also need a specific Location ID for orders and inventory queries.',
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
      'Open Stripe Dashboard, turn on Test Mode, then go to Developers -> API keys -> Create restricted key.',
      'Grant Read-only access to Customers, Invoices, and Products (avoid full `sk_live_` secret keys).',
      'Save STRIPE_API_KEY=<rk_test_...> in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Test keys start with `rk_test_` / `sk_test_`; live keys start with `rk_live_` / `sk_live_` — never mix test IDs with live keys.',
      'Restricted keys return 403 if you forget to enable Read on a specific resource (e.g., Prices vs Products).',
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
      'Save HF_TOKEN=<hf_...> in server-side .env and restart JinkyGen AI.',
      'For gated models, open the model card in your browser and explicitly accept its licence agreement BEFORE querying it.',
    ],
    gotchas: [
      'Gated repos (e.g., Llama, Gemma, FLUX) return HTTP 403 even with a valid HF_TOKEN until you click Agree on the model webpage.',
      'JinkyGen AI does NOT auto-download models; check MODEL_AND_ENGINE_LICENSES.md before acquiring any file.',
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
      'Browse developers.cloudflare.com directly, or copy Cloudflare\'s official docs MCP URL.',
      'Save its reference bookmark via "+ Add your own tool" in Tool Armory.',
      'To query it via Jinky\'s MCP panel, wrap it behind a local loopback MCP proxy.',
    ],
    gotchas: [
      'No API key is required for public docs search, but JinkyGen AI\'s built-in MCP adapter rejects remote https:// URLs.',
    ],
    securityNote: 'Public documentation requires no API key.',
  },

  // --- Additional Recommended Tools for JinkyGen AI & Jinky ---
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
      'Create a Tavily account at app.tavily.com and copy your API key (`tvly-...`).',
      'Add TAVILY_API_KEY=<your-key> to your local server-side .env file (listed in .env.example).',
      'Restart JinkyGen AI so server-side web search routes detect the key automatically.',
    ],
    gotchas: [
      'JinkyGen AI MUST be restarted after adding TAVILY_API_KEY to .env.',
      'Free tier includes a monthly credit quota — repeated broad searches will stop once quota resets.',
      'Never prefix with VITE_ — keep Tavily calls strictly server-side.',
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
      'Under OAuth & Permissions -> Bot Token Scopes, add channels:read and channels:history (add chat:write only for confirmed posts).',
      'Click Install to Workspace, copy the Bot User OAuth Token (`xoxb-...`), and save SLACK_BOT_TOKEN in server-side .env.',
      'CRITICAL: In Slack, open each target channel and type `/invite @YourBotName` so the bot can see it, then restart JinkyGen AI.',
    ],
    gotchas: [
      'Adding new scopes does NOT take effect until you click "Reinstall to Workspace".',
      'Bots return `not_in_channel` until explicitly invited into each public/private channel.',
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
      'For stream/status alerts (easiest): in Discord right-click your channel -> Edit Channel -> Integrations -> Webhooks -> New Webhook -> Copy Webhook URL.',
      'Save DISCORD_WEBHOOK_URL=<url> in server-side .env and restart JinkyGen AI.',
      'For reading messages: create a bot in discord.com/developers/applications, enable Message Content Intent, and invite it with minimal permissions.',
    ],
    gotchas: [
      'Forgetting to toggle "Message Content Intent" causes Discord bots to receive empty message strings.',
      'Anyone holding a webhook URL can post directly to that channel — treat it like a password.',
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
      'Open trello.com/power-ups/admin and create a Power-Up to generate your API key.',
      'From the same page, click the Token link to authorize a user token (choose read-only unless card creation is needed).',
      'Save BOTH TRELLO_API_KEY and TRELLO_TOKEN in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Trello requires BOTH the API key AND the separate user token on every request — the key alone returns 401.',
      'Restart JinkyGen AI after editing .env.',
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
      'In Google Cloud Console -> APIs & Services -> Library -> search "YouTube Data API v3" -> click Enable.',
      'Under Credentials -> Create Credentials -> API key, then click Edit and restrict the key to "YouTube Data API v3" only.',
      'Save YOUTUBE_API_KEY=<key> in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'If you forget to click Enable on "YouTube Data API v3", every request returns 403 accessNotConfigured.',
      'Search calls cost 100 units each against the default 10,000-unit daily quota (~100 searches/day).',
      'Uploading videos or reading private analytics requires OAuth scopes, not just an API key.',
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
      'Tick "Enable WebSocket server" (default port 4455) and keep "Enable Authentication" checked with a strong password.',
      'Click Apply/OK, then register a loopback OBS MCP bridge inside Jinky\'s MCP panel.',
    ],
    gotchas: [
      'OBS Studio must stay open while connected — closing OBS drops port 4455 immediately.',
      'Windows Firewall may block LAN connections if connecting from a second PC; keep it loopback (127.0.0.1) on the same PC.',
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
      'Open dev.twitch.tv/console -> Register Your Application.',
      'Set the exact OAuth Redirect URL, copy Client ID, and generate a Client Secret.',
      'Save credentials in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Twitch Redirect URL matching is character-for-character strict (including http vs https and trailing slashes).',
      'Regenerating a Client Secret invalidates the old secret immediately.',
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
      'Open developer.spotify.com/dashboard -> Create App and configure your Redirect URI.',
      'Under User Management, explicitly add the Spotify email address(es) allowed to test the app.',
      'Store Client ID and Client Secret in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'New Spotify apps start in Development Mode — ANY account not explicitly listed under User Management gets HTTP 403.',
      'Spotify API metadata access does NOT grant permission to record/broadcast copyrighted music in streams.',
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
      'Restart JinkyGen AI, then wait up to 2 hours if the key is brand new.',
    ],
    gotchas: [
      'Brand-new OpenWeather keys commonly return HTTP 401 for up to 2 hours until activation finishes!',
      'One Call API 3.0 requires separate billing setup (free daily cap); standard 2.5 current weather/forecast endpoints do not.',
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
      'Open your local Home Assistant UI -> click your Profile (bottom-left) -> Security -> Long-Lived Access Tokens.',
      'Click Create Token, name it JinkyGen AI, and copy it immediately (shown once).',
      'Save HOME_ASSISTANT_TOKEN=<token> in server-side .env along with your LAN base URL, then restart JinkyGen AI.',
    ],
    gotchas: [
      'Tokens grant full user access in Home Assistant — consider creating a dedicated limited user for JinkyGen AI.',
      'HTTPS self-signed LAN certs fail strict Node fetch checks unless properly trusted.',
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
      'Open Brevo -> SMTP & API -> API Keys -> Generate a new API key (`xkeysib-...`).',
      'In Brevo -> Senders & IP, verify your From email address (and domain SPF/DKIM records for deliverability).',
      'Save BREVO_API_KEY=<key> in server-side .env and restart JinkyGen AI.',
    ],
    gotchas: [
      'Campaigns fail or land in spam if your sender email/domain has not been verified inside Brevo first.',
      'Keep Brevo API calls server-side only and leave sends behind human approval.',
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
