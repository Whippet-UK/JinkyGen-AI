## v1.6.617 — 2027-01-02 — Image-Studio-matched framed preview windows, live step-by-step progress & inline MP4 playback for Video Studio and StreamInject

- **Affected files:** `src/utils/liveActivityLog.ts`, `src/types/videoStudio.ts`, `src/types/streamInject.ts`, `server/services/video-studio-services.ts`, `server/services/stream-inject-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/video-studio.test.ts`, `tests/stream-inject.test.ts`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`.
- **Changes:**
  - **Video Studio backend live stream (`server/services/video-studio-services.ts`):** Added real ComfyUI WebSocket listener (node labels, step progress, smoothed `it/s` / `s/it`, CUDA OOM detection, throttled binary preview frames), SSE route `GET /api/video-studio/stream` (`snapshot`, `job`, `preview`, `log` events), `stripPreviewForList()` to keep job payloads lean, and wired `ensureComfyWs()`, `activeJobRef`, `activePromptId`, `activeNodeTypes`, `client_id`, and `setLiveStage()` across `POST /api/video-studio/jobs` and cancel.
  - **Video Studio UI (`src/components/videoStudio/VideoStudioWorkspace.tsx`):** Rebuilt Output Preview to match Image Studio with a tall dominant `#07090C` viewport (`min-h-[540px] xl:min-h-[600px]`), live ComfyUI WS intermediate preview frame & CUDA OOM overlay, floating bottom step-by-step progress banner, metadata strip, segments strip, docked `LiveActivityLogPanel` (`scope="videostudio"`, `variant="preview-dock"`), and moved **Soundtrack / AudioDeck Handoff** completely outside the preview container into its own collapsible card below.
  - **StreamInject backend progress & inline streaming (`server/services/stream-inject-services.ts`):** Exported `parseFfmpegProgressLine()`, piped FFmpeg `-progress pipe:1 -nostats` in Pass 1 and Pass 3 plus real RGBA loop frame counters for PhysicsSim/PostFrame passes, and added HTTP byte-range `GET /api/stream-inject/renders/:id/stream` (`Accept-Ranges: bytes`, `Content-Disposition: inline`) sharing `serveRenderMp4` path confinement with `/download`.
  - **StreamInject UI (`src/components/streamInject/StreamInjectWorkspace.tsx`):** Added `'streaminject'` scope to `src/utils/liveActivityLog.ts`; rebuilt the left workspace into a framed Image-Studio-style Preview Window card (`Stage Canvas` / `Render Preview` tabs with inline `<video>` scrubbing player, dominant `min-h-[500px] xl:min-h-[560px]` `#07090C` viewport, floating bottom multi-pass FFmpeg/frame progress banner, metadata strip, and docked `LiveActivityLogPanel`), with Layer Transform, Playback, and Interactive Timeline in a separate card beneath.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, `npx tsx --test tests/video-studio.test.ts tests/stream-inject.test.ts` **35/35 PASS** (including new tests for `GET /api/video-studio/stream`, `GET /api/stream-inject/renders/:id/stream` byte-range streaming, and `parseFfmpegProgressLine`). Live Windows ComfyUI WebSocket preview and FFmpeg UI render test remain pending user sync/restart.
- **Dependencies:** No dependencies added, removed, or upgraded.

## v1.6.616 — 2027-01-02 — Clean leaked test fixtures from Assets registry & isolate vectorizer/RIFE tests

- **Affected files:** `tests/jinky-gif-interpolate-adapter.test.ts`, `tests/svg-vectorizer.test.ts`, `server/services/storage/creative-assets/registry.v1.json`, `.gitignore`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`.
- **Root cause:** Both tests used wrong env var names (`PANELFORGE_CREATIVE_ASSET_REGISTRY` and `PANELFORGE_CREATIVE_ASSET_ROOT` instead of `JINKYGEN_CREATIVE_ASSETS_DIR` / `PANELFORGE_CREATIVE_ASSETS_DIR`), so running them wrote fake `"Test Clip"` and `"Hollow Badge"` `/tmp/` records straight into `server/services/storage/creative-assets/registry.v1.json`. Because `.gitignore` only covered root `storage/creative-assets/`, the polluted file got committed and synced into the Assets tab.
- **Fix:** Switched both tests to `JINKYGEN_CREATIVE_ASSETS_DIR` (restoring both primary and legacy env vars), cleared the 12 dead `/tmp/` entries from `registry.v1.json`, and added `server/services/storage/creative-assets/` to `.gitignore`.
- **Dependencies:** No dependencies added, removed, or upgraded.

## v1.6.615 — 2027-01-02 — Add `JINKYGEN_*` env var aliases, rename leftover download filenames to `jinkygen-*` & fix archive response header

- **Affected files:** `.env.example`, `server.ts`, `server/services/creative-asset-services.ts`, `server/services/stream-inject-services.ts`, `server/services/stream-inject-master.ts`, `server/services/video-studio-services.ts`, `server/services/license-register-services.ts`, `server/services/jinky-git-repository-services.ts`, `server/services/jinky-image-studio-vectorize-adapter.ts`, `server/services/jinky-gif-story-interpolate-adapter.ts`, `server/services/gif-story-services.ts`, `server/services/jinky-project-archive-services.ts`, `gif-story-maker/backend/ai_engine.py`, `gif-story-maker/backend/ffmpeg_engine.py`, `src/App.tsx`, `src/components/sensors/SensorsWorkspace.tsx`, `src/components/bridge/BridgeWorkspace.tsx`, `src/components/systemHub/SystemHubWorkspace.tsx`, `src/components/systemHub/LicenseRegisterPanel.tsx`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/components/vector/JinkyGenRenderStudio.tsx`, `src/components/designer/DesignerWorkspace.tsx`, `tests/license-register.test.ts`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`.
- **Changes:**
  - Updated `.env.example` and server/Python services to use `JINKYGEN_*` primary env var names while keeping legacy `PANELFORGE_*` fallbacks so existing Windows `.env` files continue working without changes (`JINKYGEN_AUDIODECK_DIR`, `JINKYGEN_CREATIVE_ASSETS_DIR`, `JINKYGEN_GIF_INTERPOLATE_DIR`, `JINKYGEN_GIT_EXECUTABLE`, `JINKYGEN_LICENSE_REGISTER_DIR`, `JINKYGEN_LIVE_URL`, `JINKYGEN_STREAM_INJECT_DIR`, `JINKYGEN_VECTORIZE_DIR`, `JINKYGEN_VIDEO_STUDIO_DIR`).
  - Renamed leftover download filenames from `panelforge-*` → `jinkygen-*` (`support-bundle`, `license-register`, `project.zip`, `workspace.json`, `sensors.csv`, `bridge.mjs`, `video.mp4`, `render.png`, Designer `.jinkygen.json`) and default GIF Story ComfyUI client ID to `jinkygen-gifstory`.
  - Fixed invalid space in HTTP header `'X-JinkyGen AI-Excluded-File-Count'` → `'X-JinkyGen-AI-Excluded-File-Count'` in `server/services/jinky-project-archive-services.ts`.
  - Intentionally preserved backwards-compatibility keys (`panelforge.*` `localStorage`, `Config/PanelForge/project_meta.json`, iframe shim tags, PowerShell pin class, Blender `PANELFORGE_*_OK` markers).
- **Dependencies:** No dependencies added, removed, or upgraded.

## v1.6.614 — 2027-01-02 — Fix Image Studio SSE/Describe/Vision timeout, IP-Adapter v2+ detection, Asset delete ENOENT & enlarge Video/StreamInject previews

- **Affected files:** `server/services/image-studio-services.ts`, `server/services/creative-asset-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `src/components/imageStudio/ImageInputDeck.tsx`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/creative-asset-buffer.test.ts`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`.
- **Fixes:**
  - **Image Studio live preview & tab remount:** Fixed SSE payload mismatch (`server` sends `preview: { seq, src }`, client read `snap.previewDataUrl` and treated `preview` event payload as string). Also seeded `lastLogSeqRef` on idle remount so old logs/errors from past runs do not replay on tab switch, and stopped `ImageInputDeck` Describe Image from silently showing `activeGeneratedUrl` when `describeSource` is empty.
  - **Vision Describe timeout:** Increased `/api/image-studio/describe` timeout from `45000ms` to `150000ms` with clearer timeout guidance (HTTP `504`).
  - **IP-Adapter v2+ detection & workflow wiring:** Queried `IPAdapterAdvanced`, `IPAdapter`, `IPAdapterUnifiedLoaderFaceID`, `IPAdapterFaceID`, `IPAdapterModelLoader`, and `CLIPVisionLoader` alongside legacy `IPAdapterApply`, added `IPAdapterModelLoader` + `CLIPVisionLoader` fallback matching installed SDXL/SD1.5 files, updated capability reporting to verify a usable loader+apply pair, and improved missing-node warnings to distinguish model files from required `ComfyUI_IPAdapter_plus` custom nodes.
  - **Asset delete ENOENT:** Ignored `ENOENT` on individual missing files during `findAssetDependencies()` (fixing delete blocked on UE/game folders like `storage/jinky-projects/cartellife3d` that have no `project.json`), with a new regression test in `tests/creative-asset-buffer.test.ts`.
  - **Video Studio & StreamInject previews:** Collapsed the Video Studio 5×3 VRAM preset matrix by default (`showMatrix = false`), enlarged both preview stages (`max-h-[560px]` video in Video Studio; `max-w-[1040px]` / `600px` portrait in StreamInject), added Image-Studio-style live status bars with truthful wall-clock elapsed timers, cancel controls, and output/asset metadata strips inside each preview container, and expanded StreamInject's docked Live Action Feed.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, 47/47 targeted tests PASS (`creative-asset-buffer`, `image-studio-vision-description`, `video-studio`, `stream-inject`). Live Windows ComfyUI/IP-Adapter/Jinky verification pending user sync.

## v1.6.613 — 2027-01-01 — Guard AudioGen worker against incompatible `xformers` + `torch`

- **Affected files:** `music-studio-engine.py`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Fix:** Probed `xformers.ops` before `from audiocraft.models import AudioGen`; on failure (e.g., `xformers 0.0.36` + `torch 2.6.0` `GroupName` `ImportError`), injects an in-memory stub and forces `set_efficient_attention_backend("torch")` without modifying `g_env`. Also stubs unused top-level `spacy` if absent so `g_env` avoids heavy `spacy`/`thinc`/`pydantic` churn.
- **Dependencies:** No dependencies added, removed, or upgraded in this repository. (User installed `audiocraft==1.3.0`, `flashy==0.0.2`, `julius==0.2.8`, `dora-search==0.1.13`, `hydra-colorlog==1.2.0` via `--no-deps` into `C:\JinkyGen-AI\g_env` on Windows.)

## v1.6.612 — 2027-01-01 — Fix literal `\n` displayed in Music Studio lyrics placeholder

- **Affected files:** `src/components/musicStudio/MusicStudioWorkspace.tsx`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Fix:** Wrapped the `placeholder` string in JSX braces (`placeholder={'...'}`) so `\n` renders as real newlines instead of confusing users into typing `/n` in ACE-Step lyrics.
- **Dependencies:** No dependencies added, removed, or upgraded.

## v1.6.611 — 2027-01-01 — Remove legacy `C:\Gina_AI` runtime fallbacks

- **Goal:** Match the completed move into `C:\JinkyGen-AI` so active runtime code no longer checks `C:\Gina_AI`.
- **Affected files:** `server/services/music-studio-services.ts`, `server.ts`, `server/services/gif-story-services.ts`, `server/services/voice-generator-services.ts`, `server/services/stream-inject-master.ts`, `Install-JinkyGen-AI.bat`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `compile_applet`, `lint_applet`, and Music Studio tests run this turn; Windows restart pending.

## v1.6.610 — 2027-01-01 — Fix missing MusicGen models after migration & prefer `C:\JinkyGen-AI` defaults

- **Goal:** Ensure Music Studio discovers moved MusicGen/AudioGen weights in `C:\JinkyGen-AI\models\audio` (35.18 GB) even after GitHub syncs, and make Jinky/ComfyUI defaults resilient to `C:\Gina_AI` → `C:\JinkyGen-AI` moves.
- **Affected files:** `server/services/music-studio-services.ts`, `server.ts`, `server/services/gif-story-services.ts`, `scripts/Migrate-GinaAI-To-JinkyGenAI.bat`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Changes:** Expanded `findLocalModel()` roots (`MUSIC_STUDIO_MODELS_DIR`, `GINA_ROOT\models\audio`, repo root/`cwd` `models\audio`, `C:\JinkyGen-AI\models\audio`, `C:\Gina_AI\models\audio`) and added `hub/` + direct `models--*` snapshot layouts; updated `server.ts` (`getJinkyBaseModelPath`, `runtimePath`) and `gif-story-services.ts` (`resolveComfyPaths`) to prefer `C:\JinkyGen-AI` before `C:\Gina_AI`; added `MUSIC_STUDIO_MODELS_DIR` to `Migrate-GinaAI-To-JinkyGenAI.bat`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, 10/10 Music Studio tests PASS (live Windows check pending user restart).

## v1.6.609 — 2027-01-01 — Bypass stale ACE-Step uv trampoline & clean 135 remaining user-facing `PanelForge` strings

- **Goal:** Fix Music Studio ACE-Step startup after moving `C:\Gina_AI\third_party\ACE-Step-1.5` → `C:\JinkyGen-AI\third_party\ACE-Step-1.5` (`error: uv trampoline failed to canonicalize script path`) and remove remaining user-facing `PanelForge` strings across active UI/server/script files.
- **Changes:**
  - `server/services/music-studio-services.ts`: `startAceStepProcess()` now prefers `C:\JinkyGen-AI` paths and launches `<root>\.venv\Scripts\python.exe` directly via the `acestep-api` entry point read from `pyproject.toml`, bypassing the stale `uv` `.exe` trampoline.
  - Replaced **135** remaining user-facing `PanelForge` / `C:/PanelForge` strings across **75** active files (`src/`, `server/`, `tools/`, `scripts/`, `music-studio-engine.py`, `gif-story-maker/backend/ai_engine.py`) with **JinkyGen AI** / `C:/JinkyGen-AI`, and updated matching assertions in `tests/voice-generator-services.test.ts`.
  - Restored `Config/PanelForge/project_meta.json` in `server/services/jinky-game-projects.ts` and preserved internal compatibility identifiers (`PANELFORGE_*`, `panelforge.*`, `window.PanelForgeJinky`, `managedByPanelForge`, `LICENSES/`, `metadata.json`, historical docs).
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, `py_compile` 86/86 OK, 38/38 re-run tests PASS (plus 5 other targeted test files PASS); live Windows ACE-Step test pending user run.

## v1.6.608 — 2027-01-01 — Route automatic pip installs & compatible Python 3.12 resolvers through shared `g_env`

- **Goal:** Ensure startup scripts and UI install buttons automatically target `C:\JinkyGen-AI\g_env\Scripts\python.exe` (keeping `numpy<2` safe inside `g_env`) without modifying incompatible isolated venvs (`forge-webui`, `ACE-Step`, `ComfyUI`, `GPU Memory Cleaner`).
- **Affected files:** `server.ts`, `Install-JinkyGen-AI.bat`, `server/services/music-studio-services.ts`, `server/services/voice-generator-services.ts`, `server/services/stream-inject-master.ts`, `scripts/Install-TripoSR.bat`, `scripts/Migrate-GinaAI-To-JinkyGenAI.bat`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Changes:** Added shared `g_env` auto-discovery (`GINA_ROOT\g_env`, app-local `g_env`, `C:\JinkyGen-AI\g_env`, `C:\Gina_AI\g_env`) to `server.ts`, `Install-JinkyGen-AI.bat`, `music-studio-services.ts`, `voice-generator-services.ts`, and `stream-inject-master.ts`; pinned `numpy>=1.26.4,<2` when auto-installing voice packages into `g_env`; updated `Install-TripoSR.bat` to prefer Python 3.12 when `g_env` exists (while keeping its venv isolated for hardlink dedup); added `JINKY_VOICE_PYTHON` to `.env` updates in `Migrate-GinaAI-To-JinkyGenAI.bat`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, 25/25 targeted tests PASS; Windows `.bat` runtime check pending user run.

## v1.6.607 — 2027-01-01 — Combine Gina_AI migration + pip cache purge + g_env junction + TripoSR hardlink dedup

- **Goal:** Give the user one single `.bat` script informed by their real Windows audit (`30.68 GB` across 6 envs + `8.63 GB` pip cache) to migrate `C:\Gina_AI` → `C:\JinkyGen-AI` and reclaim **~13 GB** safely without breaking Forge, ACE-Step, ComfyUI (Python 3.13), or TripoSR (`numpy 2.5.5`).
- **Updated:** `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` now combines (a) optional pip cache purge, (b) shared folder transfer (`D`/`M`/`C`), (c) `g_env` move + NTFS junction at `C:\Gina_AI\g_env`, (d) atomic SHA-256 verified NTFS hardlink deduplication of `triposr-runtime\venv` against `g_env`, and (e) `.env` (setting `PYTHON_BIN` to `g_env`) + hardcoded path updates with backups.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** Static review only (Windows execution pending; `pwsh` unavailable in Linux container).

## v1.6.606 — 2027-01-01 — Read-only Python / Torch dependency audit tool (`scripts/Audit-Python-Envs.bat`)

- **Goal:** Give exact visibility into duplicate `torch`/CUDA `site-packages` GB, Python minor versions, unique packages, and version conflicts across `C:\JinkyGen-AI` and `C:\Gina_AI` (including `triposr-runtime\venv` and `g_env`) before consolidating.
- **Added:** `scripts/Audit-Python-Envs.bat` (100% read-only; writes `C:\JinkyGen-AI\logs\python-env-audit.txt`).
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** Static review only (`pwsh` unavailable in Linux container).

## v1.6.605 — 2027-01-01 — Expand Gina_AI migration script for optional ffmpeg, TripoSR, voice & HF caches

- **Confirmed:** StreamInject, AudioDeck, Render Studio (Forge), and Telemetry/PresentMon do not depend on `C:\Gina_AI`.
- **Changed:** `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` now also detects/transfers optional `models\voice`, `models\tts`, `models\huggingface`, `tools\ffmpeg`/`ffmpeg`, and `third_party\TripoSR`/`TripoSR` if present in `C:\Gina_AI`, auto-wires their `.env` variables, and cleans up the stale `Rename C:\PanelForge` hint line.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** Static review only (Windows execution pending).

## v1.6.604 — 2027-01-01 — Update root folder path references to `C:\JinkyGen-AI`

- **Goal:** Match the user's chosen hyphenated Windows root folder (`C:\JinkyGen-AI`, no space) across the entire project and migration script.
- **Changes:**
  - Updated 243 occurrences of `C:\JinkyGen AI` (including escaped forms) → `C:\JinkyGen-AI` across 127 active files (source, server, tests, docs, `tools/`, `scripts/`, `Migrate-GinaAI-To-JinkyGenAI.bat`, and all Blender asset packs).
  - Updated `g_env` warning text in `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` to remove the obsolete space-in-path wording while retaining the accurate venv `Scripts\*.exe` stub warning.
  - Kept all `C:\Gina_AI` references and historical entries intact.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** Zero remaining active `C:\JinkyGen AI` paths, 21/21 targeted tests PASS, 49/49 `.py` + 53/53 Blender `.json` PASS, `compile_applet` PASS, `lint_applet` PASS.

## v1.6.603 — 2027-01-01 — Single-file Gina_AI → JinkyGen AI migration launcher (`scripts/Migrate-GinaAI-To-JinkyGenAI.bat`)

- **Goal:** Provide a single safe `.bat` tool to copy or move shared models/tools/ComfyUI/ACE-Step from `C:\Gina_AI` into `C:\JinkyGen AI` and rewrite `.env` and hardcoded `C:\Gina_AI` paths cleanly.
- **Added:** `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` with embedded PowerShell payload supporting `[D]` Dry Run, `[C]` Copy + backup (recommended), and `[M]` verified Move, plus special `[K]` Keep / `[C]` Copy handling for Python `g_env` (warns that moving venvs into paths with spaces breaks `Scripts\*.exe` stubs), running-process checks, disk space verification, timestamped backups, and full `logs\` output.
- **Affected files:** `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` (new), `docs/project/CROSS_PROJECT_TRANSFER_LEDGER.md`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** Static review of PowerShell/batch syntax (fixed `Test-Path -or` grouping and `robocopy` space-safe logging). Windows execution NOT yet performed (`pwsh` unavailable in Linux container).

## v1.6.602 — 2027-01-01 — Complete rebrand of launchers, workflow, Render Studio & component filenames

- **Goal:** Finish renaming every user-facing and file-level brand name to **JinkyGen AI** / **JinkyGen Render Studio** per explicit user approval.
- **Changes:**
  - Renamed 5 files in place: `Install-JinkyGen-AI.bat`, `Start-JinkyGen-AI.bat`, `scripts/fix-jinkygen-ai.bat`, `.github/workflows/jinkygen-ai-validation.yml`, and `src/components/vector/JinkyGenRenderStudio.tsx`.
  - Updated all active references across 42 files (`Jinkymark Render Studio` → `JinkyGen Render Studio` including `AGENTS.md`, `Start-PanelForge.bat` → `Start-JinkyGen-AI.bat`, `Install-PanelForge.bat` → `Install-JinkyGen-AI.bat`, `PanelForgeRenderStudio` → `JinkyGenRenderStudio`, `panelforge-validation.yml` → `jinkygen-ai-validation.yml`, `fix-panel-forge.bat` → `fix-jinkygen-ai.bat`, `in the PanelForge folder` → `in the JinkyGen AI folder`, remaining `Jinkymark` words), plus `server/services/image-studio-services.ts` (`JinkyGen_ImageStudio` output prefix).
  - Preserved `metadata.json` (platform lock), `localStorage` keys & `PANELFORGE_*` `.env` vars (data/config compatibility), internal bridge/API symbols, legacy window-pin title fallbacks, `logs/`, audit snapshots, and historical entries.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** 88/88 targeted tests PASS, zero remaining active old brand/filename references, `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.601 — 2027-01-01 — Rebrand project to JinkyGen AI (`C:\JinkyGen AI` & `Whippet-UK/JinkyGen-AI`)

- **Goal:** Rebrand user-facing product name, root Windows path references, and GitHub repository URLs from `PanelForge` / `Jinkymark Studio` to **JinkyGen AI** without moving any files or breaking saved settings/compatibility.
- **Changes:**
  - Updated 233 occurrences of `C:\PanelForge` (including escaped forms) → `C:\JinkyGen AI` across 125 active files (source, server, tests, docs, `tools/`, `scripts/`, and all Blender asset packs). Quoted `"C:\JinkyGen AI"` in `cd /d` / copy instructions.
  - Updated 117 occurrences of `Whippet-UK/PanelForge` → `Whippet-UK/JinkyGen-AI` across 15 active files (GitHub disallows spaces in repository names) and updated `repo` expectations in `tests/jinky-github-research.test.ts`.
  - Rebranded UI titles, meta tags, `package.json` name (`jinkygen-ai`), launchers, CI workflow display name, `README.md`, `AI_START_HERE.md`, `AGENTS.md`, Help Drawer, Tool Armory, and active docs to **JinkyGen AI** (89 `Jinkymark Studio` replacements + 183 standalone `PanelForge` prose replacements).
  - Preserved `localStorage` keys, `PANELFORGE_*` `.env` vars, internal API/bridge identifiers, legacy display window-pin title fallbacks, `Jinkymark Render Studio`, `metadata.json`, launcher filenames, audit snapshots, and historical entries for safety and backward compatibility.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** 86/86 targeted Node/TS tests PASS (including 10/10 `jinky-github-research.test.ts` after fixing 4 repo expectations), 49/49 `.py` + 53/53 Blender `.json` files PASS, `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.600 — 2027-01-01 — Tool Armory prerequisites & common-fix hints across all 51 tools

- **Goal:** Surface hidden setup prerequisites (such as enabling Google Cloud APIs, checking consent boxes, restarting after `.env` changes, and vendor/local gotchas) directly inside every tool's setup guide so users don't hit avoidable failures.
- **Changes:**
  - `src/data/toolArmoryCatalog.ts`: Added `gotchas: string[]` to `ToolArmoryEntry` and enriched all 51 entries in both `setupSteps` and `gotchas` (including Google APIs, local studios/bridges, Notion, Airtable, Slack, Discord, Dropbox, OpenWeather, Spotify, PayPal/Square/Stripe, Hugging Face, and loopback-only MCP URL rules).
  - `src/components/jinky/JinkyToolArmoryModal.tsx`: Displayed an amber **Important checks & common fixes** card right beneath Step-by-step setup and softened the security note below it for visual distinction.
  - `src/data/featureCatalog.ts` & `docs/project/PROJECT_FEATURE_CATALOG.md`: Synced in-app Help Drawer and feature catalogue with the new `Important checks & common fixes` hints and `v1.6.598`–`v1.6.599` Google Workspace dynamic `Enable API` links.
  - `tests/tool-armory.test.ts`: Enforced non-empty `gotchas` on all 51 tools and `enable` + `checkbox` coverage on all `google-oauth` entries.
- **Affected files:** `src/data/toolArmoryCatalog.ts`, `src/components/jinky/JinkyToolArmoryModal.tsx`, `src/data/featureCatalog.ts`, `tests/tool-armory.test.ts`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `npx tsx --test tests/tool-armory.test.ts tests/google-workspace-api.test.ts` PASS (8/8), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.599 — 2027-01-01 — Dynamic Google Cloud project/enable links & hide empty states on error

- **Finding:** The live `403` diagnostic from `v1.6.598` revealed Google's access token hit project **`54791147957`** (not `firebase-applet-config.json`'s `176654445906` / `gen-lang-client-0953933539`), where Gmail API is disabled. Also, empty states (`No recent Gmail messages found.` / `No Google Drive files found.`) rendered beneath error banners.
- **Fix:**
  - `src/utils/googleWorkspaceApi.ts`: Removed hardcoded `gen-lang-client-0953933539`; parsed the real project number and validated Google Cloud Console enable URL dynamically into `WorkspaceErrorInfo.actionUrl` / `actionLabel`.
  - `src/components/jinky/JinkyWorkspaceTabs.tsx` & `src/components/jinky/JinkyGoogleCalendarPanel.tsx`: Rendered clickable **Enable Gmail API** / **Enable Google Drive API** links inside `403` banners and suppressed empty-state cards when errors exist on Calendar, Gmail, or Drive.
  - `tests/google-workspace-api.test.ts`: Verified dynamic extraction for `54791147957` and its console URL.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `tests/google-workspace-api.test.ts` PASS (3/3), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.598 — 2027-01-01 — Google Workspace Gmail & Drive 403 consent refresh & error diagnostics

- **Cause:** `googleCalendarAuth.ts` did not force `prompt: 'consent'` / `include_granted_scopes: 'true'` when signing in after Gmail/Drive scopes were added, and `JinkyWorkspaceTabs.tsx` hid Google's actual HTTP `403` error reason behind a generic message.
- **Fix (attempted; live user re-test pending):**
  - `src/utils/googleCalendarAuth.ts`: Added `createGoogleWorkspaceProvider(forceConsent)` with `include_granted_scopes: 'true'` and `prompt: 'consent'` (or `'select_account consent'`).
  - `src/utils/googleWorkspaceApi.ts`: Added `reason` extraction onto `GoogleWorkspaceApiError` and `formatWorkspaceErrorInfo()` distinguishing disabled Google Cloud APIs (`accessNotConfigured`) from missing consent scopes (`ACCESS_TOKEN_SCOPE_INSUFFICIENT` / `insufficientPermissions`).
  - `src/components/jinky/JinkyWorkspaceTabs.tsx` & `src/components/jinky/JinkyGoogleCalendarPanel.tsx`: Displayed Google's real returned error detail, wired a one-click **Re-approve permissions** button (`forceConsent: true`), handled `403` on draft creation, and auto-reloaded tabs when `accessToken` refreshes.
  - `tests/google-workspace-api.test.ts`: Added tests for `403` disabled API and missing scope classification.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `tests/google-workspace-api.test.ts` PASS (3/3), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.597 — 2026-12-31 — Tool Armory database, Help sync & clean Build/Product Document Map

- **Tool Armory catalog & modal (`src/data/toolArmoryCatalog.ts`, `src/components/jinky/JinkyToolArmoryModal.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`):** Added a 51-tool searchable database modeled on the attached Tool Armory reference (`public/assets/aistudio/image_c6633bad.png`), covering all 25 screenshot connectors, 15 built-in/local PanelForge tools, and 11 recommended external/creator tools. Every tool displays honest status badges (`connected` strictly when the live Google Workspace OAuth token is active in memory, `built-in`, `paused`, `saved`, or `setup`), step-by-step setup instructions, env var names, security notes, official docs links, and direct launchers for built-in panels. Added **`+ Add your own tool` (any MCP URL)** persisted in `localStorage` with loopback-only MCP notice, wired a **Tools** toolbar button in Jinky, and renamed the `Calendar` button/tooltip to **Workspace**.
- **In-app Help & Product Docs sync (`src/data/featureCatalog.ts`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/PROJECT_OVERVIEW.md`):** Added missing `v1.6.575`–`v1.6.597` capabilities to the Help Drawer and feature catalogue (Tool Armory, Google Workspace, 3D Second Brain upgrades, Hardware-Aware Local Model Fit & **Use best fit**, Local DOCX multi-line invoices, `.ics` RAG import, Voice STT/TTS & camera safeguards, Humour dial, Simulation Shelf/state adapters/action schemas, productivity routing rules). Fixed literal `\n\n` escape on line 1 of `docs/PROJECT_OVERVIEW.md`.
- **Clean document map & obsolete file removal:** Deleted `docs/history/Build-Jarvis.txt` (raw build-request transcript already consolidated into tracking docs) and `docs/PHASE_23_GIT_DELIVERY_IMPLEMENTATION_PLAN.md` (completed & merged G1–G4 one-off plan). Retained all build rules, roadmap, changelog, delivery log, issue register, active specs referenced by code/tests, product docs, and compliance/licence docs. Rebuilt `docs/README.md`, `docs/project/README.md`, `docs/history/README.md`, and `AI_START_HERE.md` into a clean Build & Product Document Map.
- **Affected files:** `src/data/toolArmoryCatalog.ts` (new), `src/components/jinky/JinkyToolArmoryModal.tsx` (new), `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/data/featureCatalog.ts`, `tests/tool-armory.test.ts` (new), `docs/history/Build-Jarvis.txt` (deleted), `docs/PHASE_23_GIT_DELIVERY_IMPLEMENTATION_PLAN.md` (deleted), `docs/PROJECT_OVERVIEW.md`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/README.md`, `docs/project/README.md`, `docs/history/README.md`, `AI_START_HERE.md`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `npx tsx --test tests/tool-armory.test.ts tests/google-workspace-api.test.ts tests/jinky-model-fit.test.ts tests/jinky-second-brain.test.ts tests/jinky-tool-planner.test.ts` PASS (18/18), markdown link check PASS (5/5 files), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.596 — 2026-12-31 — Second Brain upgrades (#1–#4), best-fit model button (#5) & Workspace OAuth prompt (#6)

- **Pop-up 3D grid sort & filter (`src/components/jinky/secondBrainUiHelpers.tsx`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added `sortAndFilterDrawerItems` (`name` / `size` / `recent` + filter text) and wired compact sort buttons + inline filter input directly on the floating pagination bar, synced with both the 3D grid and Inspector list.
- **Live file-edit pulse (`server/services/jinky-second-brain-services.ts`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added symlink-safe, root-contained `GET /api/jinky/second-brain/recent-changes` (`MAX_WATCH_FILES = 600`, `MAX_WATCH_DEPTH = 6`) polled every 6s with a **Live watch / Paused** toggle and brief pulsing glow on newly changed 3D file nodes.
- **Storage & Duplicates audit (`src/components/jinky/secondBrainUiHelpers.tsx`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added `findDuplicateAndLargeFiles` and a collapsible **Storage & Duplicates** sidebar card listing duplicate `(lowercase name + sizeBytes)` groups (with wasted space total) and largest files with click-to-focus.
- **Reveal in Explorer & studio hand-offs (`server/services/jinky-second-brain-services.ts`, `src/components/jinky/secondBrainUiHelpers.tsx`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added local-only `POST /api/jinky/second-brain/reveal` (`execFile`, root-contained, sensitive files blocked), a **Reveal** button next to **Copy** in the Inspector, and `getStudioHandoffForFile` **Use in \<Studio\>** hints for supported media/model/3D/calendar extensions.
- **One-click "Use best fit" model button (`src/utils/jinkyModelFit.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`):** Added `pickBestFitLocalModel` and rendered a **Use best fit** button inside Jinky's Local GGUF Model Selector Hardware Fit panel when Jinky is stopped.
- **Google Calendar, Gmail & Drive (`src/utils/googleCalendarAuth.ts`, `src/utils/googleWorkspaceApi.ts`, `src/components/jinky/JinkyWorkspaceTabs.tsx`, `src/components/jinky/JinkyGoogleCalendarPanel.tsx`):** Completed user-approved Workspace OAuth setup (`gen-lang-client-0953933539`) keeping `calendar.events` and adding `gmail.readonly`, `gmail.compose`, and `drive.readonly` (in-memory token only). Added **Calendar | Gmail | Drive** tabs with inbox search, confirmation-gated draft creation (never auto-sends), Drive search/open links, and `401`/`403` recovery.
- **Affected files:** `server/services/jinky-second-brain-services.ts`, `src/components/jinky/secondBrainUiHelpers.tsx`, `src/components/jinky/JinkySecondBrainView.tsx`, `src/utils/jinkyModelFit.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/utils/googleCalendarAuth.ts`, `src/utils/googleWorkspaceApi.ts` (new), `src/components/jinky/JinkyWorkspaceTabs.tsx` (new), `src/components/jinky/JinkyGoogleCalendarPanel.tsx`, `tests/jinky-model-fit.test.ts`, `tests/jinky-second-brain.test.ts`, `tests/google-workspace-api.test.ts` (new), `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `npx tsx --test tests/google-workspace-api.test.ts tests/jinky-model-fit.test.ts tests/jinky-second-brain.test.ts` PASS (9/9), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.595 — 2026-12-31 — VID-14 hardware-aware local model fit & crosswalk sync

- **Truthful local model fit (`src/utils/jinkyModelFit.ts`, `server.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`):** Added `parseGgufQuantTag`, `describeGgufQuantTradeoff`, and `assessLocalModelFit`, wired a 10s-cached read-only `nvidia-smi` + `os.totalmem()/freemem()` `hardwareFit` snapshot into `/api/jinky/status`, and displayed measured fit badges (`Fits VRAM`, `Fits VRAM (busy)`, `Partial offload`, `Exceeds RAM`, or honest unavailable state) plus quantisation and context/vision overhead notes inside Jinky's Local GGUF Model Selector.
- **Crosswalk sync (`docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`):** Updated stale `VID-02`, `VID-09`, `VID-11`, `VID-12`, `VID-13`, and `VID-14` status rows to match verified code and test evidence while keeping live Windows/device/OAuth acceptance clearly marked pending.
- **Tests (`tests/jinky-model-fit.test.ts`):** Added unit coverage for quant parsing (including `Q4_K_M`, `IQ4_XS`, `Q8_0`, `BF16`), trade-off explanations, and all fit tiers/boundaries.
- **Affected files:** `src/utils/jinkyModelFit.ts` (new), `tests/jinky-model-fit.test.ts` (new), `server.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `tests/jinky-model-fit.test.ts` + `tests/jinky-hardware-profile.test.ts` PASS (7/7), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.594 — 2026-12-31 — Fix full-suite routing bugs, Music Studio worker path & Second Brain dead code

- **Routing fixes (`src/utils/jinky-direct-job-routing.ts`):**
  - Read-only `what`/`when` queries for calendar, events, meetings, appointments, reminders, todos, and email now route to `task-plan` (`readOnly: true`) instead of being suppressed by `isInstructionalQuestion`, while `how`/`why`/`where`/`explain`/`what happens if` remain `chat`.
  - Added `set` and `remind` to the `readOnlyIntent` write-verb exclusion regex so `"Set a reminder to review..."` correctly requires approval (`requiresApproval: true`, `readOnly: false`).
- **Music Studio worker path (`server/services/music-studio-services.ts`):** Added `resolveMusicWorkerPath()` checking `server/services/music-studio-engine.py` first and falling back to repo root `music-studio-engine.py`, setting worker `cwd` to `path.dirname(worker)`.
- **Cross-platform test fix (`tests/gif-maker-asset-registration.test.ts`):** Used `path.resolve(...)` to match `server/services/gif-maker-asset-registration.ts` on both Linux and Windows.
- **Cleanup (`src/components/jinky/JinkySecondBrainView.tsx`):** Removed unused `innerCardTargets` array and dead `activeInner` filter in `getHitNode` after `v1.6.593` moved open-folder selection to the floating 3D grid.
- **Affected files:** `src/utils/jinky-direct-job-routing.ts`, `server/services/music-studio-services.ts`, `tests/gif-maker-asset-registration.test.ts`, `src/components/jinky/JinkySecondBrainView.tsx`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** 89/89 focused tests from `v1.6.562`–`v1.6.593` passed; full suite 789/790 passed then 18/18 passed on re-run of fixed files (790/790 passing); `compile_applet` PASS; `lint_applet` (`tsc --noEmit`) PASS.

## v1.6.593 — 2026-12-31 — Second Brain 3D pop-up grid drawer, round particles, and bloom tuning

- **Floating rows × columns 3D grid drawer:** Opening a folder now pops its actual child file/folder nodes above the folder in a camera-facing rows × columns grid (up to 6 columns, paginated at 24 items/page with `◀ Prev / Next ▶` and `Close grid` controls), auto-frames the camera so both folder and grid fit cleanly, suppresses duplicate white hub/card labels and crossing `'contains'` lasers, dims off-page children, tucks miniature inner pocket tabs down, and routes clicks directly to the real child cards.
- **Inspector folder list:** Added a **Pop open grid / Close grid** toggle and a searchable **`Items in folder`** list inside the Inspector when a folder is open.
- **Particle & bloom visual fixes:** Assigned `hologramAssets.glowTexture` (radial fade) to both `starPoints` and `flowPoints` with `alphaTest: 0.01` and `AdditiveBlending` so square red/white blocks render as soft round dots. Raised `UnrealBloomPass` threshold (`0.42` → `0.78`), reduced radius (`0.42` → `0.26`), and lowered strength (`0.55 * glow` → `min(0.42, 0.26 * glow)`) so white labels stay sharp.
- **Affected files:** `src/components/jinky/JinkySecondBrainView.tsx`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `npx tsx --test tests/jinky-second-brain.test.ts` PASS (1/1), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS. Browser visual confirmation pending user refresh.

## v1.6.592 — 2026-12-31 — Second Brain full upgrade, resume-safety rules, and root doc tidy

- **Second Brain (all 6 enhancements):**
  - Clickable mini-labeled inner accordion cards inside open folder drawers with prioritized raycasting so users can pick a specific file straight out of a drawer.
  - Persistent `localStorage` prefs (Neon theme, preset, color mode, layout mode, display toggles, bloom, isolate branch, hidden edge kinds, last root path) and up to 12 named save/load/delete bookmarks.
  - Hardware-GPU selective `UnrealBloomPass` + `OutputPass` (bypassed on software WebGL) with **Neon bloom** toggle, **Force / Tree shelves** layout toggle, and 3-way **Neon / Links / Size** color mode using recursive folder byte totals.
  - Navigation upgrades: clickable breadcrumb trail, **Dive in** re-root button, **Isolate branch** toggle, and right-sidebar **Edges** filters (`contains`, `wikilink`, `import`, `tag`) with live counts.
  - Richer previews & Jinky integration: safe JSX Markdown preview with Raw/Rendered toggle, inline image/audio/video preview via `GET /api/jinky/second-brain/media`, **Copy path** button, **Ask Jinky** folder inventory prompt, full-text **Content** search via `POST /api/jinky/second-brain/search`, Python relative & C++ `#include` link extraction, and `MAX_PARSED_FILES` raised to `450`.
  - Live activity awareness: scan-to-scan `path -> modifiedAt` change detection, 24h recent highlighting (`#38bdf8` rim tint), and a **Recent / Changed** quick-jump list.
- **Rules & handover safety:** Added project-wide **Live mid-task resume checkpoint (free-plan / interruption safety)** and **root document placement** rules to `AGENTS.md`, and recorded the live checkpoint in `docs/WORK_SESSION_HANDOVER.md` (Section 252).
- **Root docs tidied:** Moved `Build-Jarvis.txt` → `docs/history/Build-Jarvis.txt`, `INTEGRATION_NOTES.md` → `docs/reference/WIREFRAME_AVATAR_INTEGRATION_NOTES.md`, and `jinky_wireframe.png` → `docs/reference/jinky_wireframe.png`; updated `docs/history/README.md` and `docs/reference/README.md`.
- **Affected files:** `AGENTS.md`, `src/types/secondBrain.ts`, `server/services/jinky-second-brain-services.ts`, `src/components/jinky/secondBrainForceLayout.ts`, `src/components/jinky/secondBrainHologram.ts`, `src/components/jinky/secondBrainUiHelpers.tsx` (new), `src/components/jinky/JinkySecondBrainView.tsx`, `tests/jinky-second-brain.test.ts`, `docs/history/Build-Jarvis.txt` (moved), `docs/reference/WIREFRAME_AVATAR_INTEGRATION_NOTES.md` (moved), `docs/reference/jinky_wireframe.png` (moved), `docs/history/README.md`, `docs/reference/README.md`, `docs/WORK_SESSION_HANDOVER.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.
- **Dependencies:** No dependencies added, removed, or upgraded.
- **Validation:** `npx tsx --test tests/jinky-second-brain.test.ts` PASS (1/1), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS. Live GPU bloom & Windows browser visual check pending user confirmation.

## v1.6.591 — 2026-12-31 — Add live invoice total preview and form validation

- Added an in-form subtotal, tax and total-due preview that updates as invoice lines, quantities, prices, tax rate or currency change.
- Export now remains disabled until every line item and the tax rate are valid, avoiding avoidable export-time errors from blank/invalid rows.
- Source updated; no browser interaction, test, TypeScript or production build has been run.

## v1.6.590 — 2026-12-31 — Expand editable invoices with multiple lines and tax calculations

- Expanded the local DOCX invoice builder to support up to 40 line items, quantity/unit-price calculations, a manually entered tax percentage, optional payment details and notes.
- Added two-decimal monetary rounding and validation for line count, descriptions, quantities, prices, tax range and numeric overflow. Existing one-line invoice callers remain compatible.
- Added regression-test source for multi-line totals, tax, payment details and invalid rates/line counts.
- **Validation:** GitHub source read-back only. Focused tests, TypeScript, production build and Word/LibreOffice rendering have not been run. Tax treatment and invoice compliance remain the user's responsibility.

## v1.6.589 — 2026-12-31 — Create editable DOCX documents and invoices locally

- Added a dependency-free Office Open XML package writer that produces editable `.docx` files in the browser without uploading content.
- Added a document editor/export panel and a single-line invoice template with seller/customer, invoice number, issue/due dates, quantity, unit price, currency, calculated totals and notes.
- Included document styles/relationships, XML escaping, bounded inputs and invoice numeric validation. Added a focused package-structure test command and tests that inspect the generated ZIP entries, Office Open XML parts, escaped text and calculated invoice totals.
- **Validation:** source/test read-back only. The new tests, TypeScript check and production build have not been executed; real Word/LibreOffice visual compatibility remains to be checked.

## v1.6.588 — 2026-12-31 — Import exported calendar events into local Jinky knowledge

- Added bounded .ics iCalendar import to the existing local knowledge/RAG file picker. VEVENT entries are converted into readable event notes with dates, location, description, organiser and recurrence metadata; folded lines and common iCalendar text escapes are handled.
- Calendar data remains a user-selected local export snapshot. This is not a live Google Calendar connection, does not sync changes, and does not write events.
- Added regression-test source for event extraction, escaped text, folded lines, malformed/empty calendars and file-type acceptance.
- Validation: GitHub source read-back only. Tests, TypeScript, production build and browser import/retrieval acceptance have not been run.

## v1.6.585 — 2026-12-31 — Keep the STT deadline active through response parsing

- Extended the 60-second local STT deadline through JSON response-body parsing, not just until response headers arrive. Slow/incomplete response bodies are now bounded by the same abort controller.
- Timeout cleanup remains in a `finally` block. No tests, typecheck, build or local sidecar runtime acceptance were run.

## v1.6.584 — 2026-12-31 — Bound stalled local speech transcription requests

- Added a 60-second timeout to the browser's local `/api/jinky/stt` request. A stalled sidecar/network request can no longer leave the microphone permanently in its transcribing state.
- Timeout aborts only the current transcription, reports a specific recoverable message, and returns the capture loop to listening. Explicit microphone stop still aborts silently through the existing stopped-state guard.
- Added test source for the timeout bound. No tests, typecheck, build or physical microphone/sidecar acceptance were run.

## v1.6.583 — 2026-12-31 — Apply TTS echo suppression during post-playback grace

- Fixed a guard that only invoked echo matching while the TTS speaking flag was true. That bypassed the newly added six-second grace period once playback ended, even though delayed STT transcripts could still arrive.
- Echo suppression is now evaluated for every transcript (except explicit stop/clear commands); the shared helper decides whether the live playback/grace window is active. Genuine non-matching speech remains eligible to interrupt or start a request.
- Source verified after commit. No tests, typecheck, build or live microphone acceptance were run.

## v1.6.582 — 2026-12-31 — Retain TTS echo context for delayed transcription

- Kept the bounded recent spoken-text history available for a six-second grace period after playback ends. The local Whisper transcription request can finish after Kokoro playback has stopped; clearing echo context immediately at the playback callback allowed delayed self-echo transcripts to be mistaken for new user speech.
- Echo matching remains active while playback is ongoing, then expires automatically after the grace window. Explicit cancellation and playback errors clear both the history and grace state immediately.
- Added deterministic test source for active playback, the grace boundary and cancellation. No tests, typecheck, build or live voice acceptance were run.

## v1.6.581 — 2026-12-31 — Repair multilingual TTS echo detection

- Extracted Jinky's TTS echo matcher into a shared, directly testable helper and corrected its regular expressions to use Unicode letter/number categories and actual whitespace matching.
- The previous component-local expressions contained doubled backslashes, so the intended Unicode-property and whitespace regexes were interpreted as literal characters. That could prevent Jinky from recognizing its own spoken output and cause false microphone barge-ins.
- Preserved the existing policy: suppress likely TTS echoes while Jinky is speaking, retain explicit stop/clear commands, and allow genuine user speech to interrupt.
- Added focused regression-test source for exact, punctuated, Unicode, partial-sequence, reordered and short user utterances. No tests, typecheck, build or audio-device acceptance were run.

## v1.6.580 — 2026-12-31 — Expose cancellation while camera permissions are pending

- Added a visible pending state for camera and read-only screen-share permission requests, with a Cancel request control.
- Cancel invalidates the current request generation. Browsers may keep their native permission prompt open, but if the user later grants access the resulting stream is immediately stopped and never attached to Jinky.
- Camera/share start controls are disabled while a permission request is pending to avoid accidental overlapping prompts. No tests, typecheck, build or browser/device acceptance were performed.

## v1.6.579 — 2026-12-31 — Reject malformed STT MIME metadata

- Tightened the STT payload validator so a present non-string MIME field is rejected with 415 instead of being treated as if the caller omitted it and silently defaulting to WAV.
- Added regression-test source for object-valued MIME metadata. This is a small follow-up to v1.6.577; no dependencies changed. Tests/typecheck/build/runtime acceptance not performed.

## v1.6.578 — 2026-12-31 — Make camera and screen capture lifecycle race-safe

- Added a request-generation guard for asynchronous camera and screen-share permission prompts. If the user stops capture, starts another source, or closes Jinky before a pending permission request resolves, the late stream is stopped instead of becoming an orphaned active capture.
- Track-ended handlers now clear the UI only when their stream is still the active stream, preventing an older camera/screen event from clearing a newer stream. Replacing a source stops the previous stream; unmount invalidates pending requests and stops the active stream.
- Existing user-initiated permissions, visible source state, read-only screen sharing and snapshot-only image attachment are preserved. No tests/typecheck/build/browser device acceptance were run.
- **File changed:** `src/components/jinky/JinkyServiceWorkspace.tsx`, plus project records.

## v1.6.577 — 2026-12-31 — Harden local microphone transcription ingress

- Added shared validation for local STT request payloads: requires non-empty canonical base64, caps encoded audio at 8 MiB, accepts WAV MIME types only, and normalizes the forwarded MIME type.
- The local server now checks the decoded RIFF/WAVE header before forwarding audio to the Whisper sidecar. Malformed, unsupported and oversized payloads receive explicit 400/413/415 responses rather than reaching the transcription service.
- Added regression-test source for valid payloads, MIME normalization, malformed base64 and size limits. No dependencies changed. Tests, typecheck, build and microphone/browser runtime acceptance were not executed.
- **Files changed:** `src/utils/jinkyVoice.ts`, `server.ts`, `tests/jinky-voice-stt.test.ts`, and project records.

## v1.6.576 — 2026-12-31 — Persist conversational character changes immediately

- Added the new `humourLevel` state to the Jinky preferences persistence effect dependency list. Changing Off/Subtle wit/Playful now triggers the same local preference save as the other workspace controls.
- This corrects a stale persistence dependency in v1.6.575; no runtime acceptance or automated test execution was performed.
- **File changed:** `src/components/jinky/JinkyServiceWorkspace.tsx`, plus project records.

## v1.6.575 — 2026-12-31 — Adjustable Jinky conversational character

- Added a persisted Humour preference with Off, Subtle wit and Playful levels to the existing Jinky workspace settings; no new assistant or mode was introduced.
- The local chat server sanitizes the preference and adds a bounded conversational directive. Humour is optional and must never undermine clarity, empathy, truthfulness, safety or approval requirements; high-stakes topics stay serious.
- Added unit test source for sanitization and directive boundaries. No dependencies changed. Tests, typecheck, build and browser runtime were not executed.
- **Files changed:** `src/utils/jinkyResponseStyle.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `server.ts`, `tests/jinky-response-style.test.ts`, and project records.

## v1.6.574 — 2026-12-31 — Validate nested action schema definitions

- Extended the shared catalogue sanitizer to validate the supported schema grammar recursively, including nested property/item types, required-key consistency, unique required keys, bounded property/enum counts, valid numeric/string ranges and supported keywords only.
- Argument validation now refuses unsupported or malformed schema definitions rather than silently ignoring constraints. Added regression cases for malformed nested schemas, unknown required fields, inverted ranges and unsupported keywords.
- No dependencies changed. Tests, typecheck, build and browser runtime were not executed.
- **Files changed:** `src/utils/jinkySimulationActions.ts`, `tests/jinky-code-preview.test.ts`, and project records.

## v1.6.573 — 2026-12-31 — Centralise simulation action catalogue validation

- Added one shared catalogue sanitizer used by the preview message boundary and the server chat request boundary.
- Rejects malformed lists, more than 20 actions, duplicate/invalid IDs, blank/oversized descriptions, non-object schemas, per-schema overflow and total catalogue overflow instead of silently truncating or filtering entries.
- Adds regression cases for valid normalization and malformed/ambiguous catalogues. No dependencies changed. Tests, typecheck, build and browser runtime were not executed.
- **Files changed:** `src/utils/jinkySimulationActions.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `server.ts`, `tests/jinky-code-preview.test.ts`, and project records.

## v1.6.573 — 2026-12-31 — Centralise simulation action catalogue validation

- Added one shared catalogue sanitizer used by the preview message boundary and the server chat request boundary.
- Rejects malformed lists, more than 20 actions, duplicate/invalid IDs, blank/oversized descriptions, non-object schemas, per-schema overflow and total catalogue overflow instead of silently truncating or filtering entries.
- Adds regression cases for valid normalization and malformed/ambiguous catalogues. No dependencies changed. Tests, typecheck, build and browser runtime were not executed.
- **Files changed:** `src/utils/jinkySimulationActions.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `server.ts`, `tests/jinky-code-preview.test.ts`, and project records.

## v1.6.572 — 2026-12-31 — Correct generated preview schema check

- Corrected the schema root-type check inside the injected preview bridge to use plain JavaScript syntax; the previous TypeScript assertion was embedded in generated JavaScript and would prevent the sandbox shim from parsing.
- The executable VM regression harness exercises the shim registration path, including schema registration; execution is still pending.
- No tests, typecheck, build or browser runtime were run.

## v1.6.571 — 2026-12-31 — Harden simulation schema envelope and regression assertions

- Require registered schemas to declare a root object type, catch cyclic/unserializable child metadata safely, and reject malformed/oversized schema registrations.
- Tightened server envelope validation and corrected the preview bridge source assertion to match the backward-compatible four-parameter function signature.
- Updated the current feature catalogue and video crosswalk with v1.6.570/571 action-contract behaviour and limitations.
- Tests, typecheck, build and browser runtime were not executed.

## v1.6.570 — 2026-12-31 — Simulation action schema enforcement

- Added a bounded JSON Schema-style validator for simulation action arguments: required fields, primitive types, enums, numeric/string bounds, nested object/array values and additionalProperties=false.
- Preview validates loaded Jinky proposals and manually edited arguments against registered schemas before sending; schema-less legacy actions remain compatible.
- Added focused validator regression cases. Tests, typecheck, build and browser runtime were not executed.
- **Files changed:** `src/utils/jinkySimulationActions.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `tests/jinky-code-preview.test.ts`, and project records.

## v1.6.569 — 2026-12-31 — Typed simulation action contracts

- Extended the sandbox action registration API with an optional bounded JSON Schema-style argument contract; schemas are JSON-cloned and capped at 2,000 characters.
- Preview validates and displays published schemas, carries them into the active action catalogue, and sends the schema context to Jinky so natural-language proposals can use real field names, types, required fields and declared bounds.
- Server validates the schema envelope and size before including it as untrusted catalogue metadata. Existing three-argument registerAction calls remain compatible.
- Added VM regression assertions for schema publication. Automated tests, typecheck, build and browser runtime were not executed.

## v1.6.568 — 2026-12-31 — Deterministic generated-simulation persistence guidance

- Strengthened Jinky's simulation-generation contract with a concrete state lifecycle: one authoritative state object, early adapter registration, fresh durable snapshots, strict field/range validation, deterministic restore, rerender/report, and explicit restored-state feedback.
- Explicitly excludes transient timers, DOM nodes and derived values from snapshots and prohibits restore callbacks from replaying counters/events or causing external effects.
- Added a regression assertion that keeps these generation requirements present in the server prompt.
- **Validation:** source edits and GitHub commits only; automated tests, TypeScript, build and browser runtime were not executed.
- **Files changed:** `server.ts`, `tests/jinky-code-preview.test.ts`, and project records.

## v1.6.567 — 2026-12-31 — Executable Jinky simulation bridge regression harness

- Replaced source-string-only confidence for the sandbox protocol with isolated Node VM tests that execute the actual injected preview shim using a controlled parent-window/message harness.
- Added lifecycle coverage for state-adapter registration, session save, snapshot restore, state telemetry after a registered action, action result delivery, queued restore when the adapter registers late, and rejection of messages from a non-parent window.
- Kept the harness dependency-free using Node's built-in `node:vm`; the existing `test:jinky-code-preview` script already targets this suite.
- **Validation:** test source and GitHub writes inspected. The test command itself was not executed, and TypeScript/build/browser runtime remain unverified. Do not treat the new tests as passing until run in the project environment.
- No application runtime, dependencies, models, providers, credentials, external services or UI were changed.
- **Files changed:** `tests/jinky-code-preview.test.ts` and project records.

## v1.6.566 — 2026-12-31 — Jinky simulation session-state handshake reliability

- Prevented duplicate saved-state restoration when the sandbox reports adapter availability more than once for the same preview instance. The restore request is now sent at most once per preview nonce, avoiding repeated application of non-idempotent simulation restore callbacks.
- Added a 15-second timeout to explicit session-state saves. A preview that never answers now clears the busy state and shows a retryable timeout message instead of leaving the control stuck indefinitely.
- Cleared timeout resources on response, preview change and component unmount. Added regression-test source assertions for restore deduplication and timeout cleanup.
- **Validation:** source and test files committed. Tests, TypeScript, production build and browser runtime were not run. Runtime acceptance remains pending.
- No dependency, model, provider, credential, external-service or UI redesign changes.
- **Files changed:** `src/components/jinky/JinkyCodePreviewPanel.tsx`, `tests/jinky-code-preview.test.ts`, and project records.

## v1.6.565 — 2026-12-31 — Opt-in Jinky simulation session-state persistence

- Extended the isolated preview bridge with `window.PanelForgeJinky.registerStateAdapter(save, restore)`. A simulation can opt in to a compact JSON snapshot and a simulation-specific restore function; existing previews remain compatible and continue to save HTML only.
- Added explicit **Save session state** in the live preview when an adapter is registered. The user must first save the HTML artifact to the local shelf. Snapshot and restore payloads are limited to 12,000 characters; restore results are bounded to 4,000 characters.
- Shelf entries now optionally store a validated runtime-state snapshot and save timestamp. Reopening a saved entry waits for the preview's adapter-registration handshake, then sends the saved snapshot to the simulation's restore callback. The shelf indicates when a session snapshot exists.
- Updated Jinky's generation guidance to create opt-in save/restore adapters for simulations with meaningful restorable state. Simulations without a safe adapter must state that only HTML is saved.
- Added regression-test source for adapter bridge messages, bounded runtime-state shelf updates, and loading valid snapshots while ignoring oversized optional snapshots.
- **Validation:** source and test changes committed; automated tests, TypeScript, production build and browser save/reload/restore runtime were not run. End-to-end acceptance remains pending, including a generated simulation that implements the adapter.
- No dependency, model, provider, credential or external-service changes.
- **Files changed:** `server.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/components/jinky/JinkySimulationShelfPanel.tsx`, `src/utils/jinkySimulationShelf.ts`, `tests/jinky-code-preview.test.ts`, `tests/jinky-simulation-shelf.test.ts`, and project records.

## v1.6.564 — 2026-12-31 — Natural-language Jinky simulation action proposals

- Connected the active preview's registered action catalogue to the existing local Jinky chat request. Only the active preview's bounded metadata (up to 20 lowercase action IDs and 120-character descriptions; 4,000-character serialized cap) is sent, and the server independently validates it.
- Updated Jinky's system instructions to use only the exact registered action IDs and, when a requested adjustment and all arguments are clear, return a structured ```jinky-action JSON proposal. Jinky must ask rather than guess missing arguments and must never claim execution.
- Added a bounded client parser for the structured proposal. The active preview displays a matching proposal with a **Load proposal for review** action; this only fills the JSON editor. The user must still inspect/edit the arguments and click **Send approved action**. No proposal is auto-executed.
- Added a parent-to-preview load handshake so action registries are re-announced after iframe load; this avoids losing an early registration message before the parent listener is ready.
- The action registry is explicitly re-requested after iframe load and cleared on preview reload/content change, preventing stale controls from a prior preview instance.
- Stale proposals are ignored: only the latest assistant message is considered, and the proposal must match an action registered by the currently active preview.
- Added parser tests for a valid proposal, invalid action identifiers, non-object arguments and oversized payloads.
- **Validation:** source commits and test source committed; tests, TypeScript, build and browser runtime were not executed in this session. The complete natural-language proposal → explicit approval → preview handler → returned state loop still needs runtime verification.
- No dependency, model, provider, credential or UI redesign changes.
- **Files changed:** `server.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, new `src/utils/jinkySimulationActions.ts`, `tests/jinky-code-preview.test.ts`, and project records.

## v1.6.563 — 2026-12-31 — Persistent Jinky simulation shelf

- Added a separate local simulation shelf in the existing Jinky workspace. Saved previews can be reopened without regenerating them or retaining the original conversation message.
- Added local-storage validation and bounds: 12 entries, 500,000 characters per HTML artifact and 3,000,000 aggregate HTML characters. Includes title inference, newest-first ordering, same-ID replacement and individual removal.
- Added Save to shelf in the live preview and a shelf panel with Open/Delete actions. Clearing a conversation does not clear the saved shelf.
- Added a dedicated test:jinky-simulation-shelf script and tests for shelf limits, replacement, deletion and title extraction.
- Validation: source/tests committed; no test/build or browser persistence runtime was executed in this session. Browser storage quota and reload acceptance remain pending.
- No dependency or model changes.

- **Files changed:** `src/utils/jinkySimulationShelf.ts`, `src/components/jinky/JinkySimulationShelfPanel.tsx`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `tests/jinky-simulation-shelf.test.ts`, `package.json`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, and `docs/WORK_SESSION_HANDOVER.md`.

## v1.6.562 — 2026-12-31 — Explicit simulation action bridge for Jinky

- Extended the isolated live-preview shim with a registration API for up to 20 named simulation actions. Each action has a bounded identifier/description and a handler that receives JSON data only; no dynamic code evaluation or parent-page execution is exposed.
- Added preview-to-parent action discovery and parent-to-preview command messages bound to the active preview identity. Command arguments and returned results are JSON-serialised and limited to 4 KB; existing simulation state remains limited to 12 KB.
- Added an explicit user-facing Simulation controls area in the preview. The user reviews/enters JSON arguments and presses Send approved action; results are shown from the preview response. Generated simulations are instructed to validate arguments, keep handlers local to simulation state, and never register external side effects.
- Exported the sandbox builder and added regression tests for bridge registration, origin/source checks, payload bounds and absence of eval/Function.
- **Validation:** source and tests committed; automated test/build and browser runtime execution have not been run in this session. The bridge is opt-in: existing previews must register actions. No generated simulation has yet been runtime-verified against it.
- **No dependency or model changes.**
- **Files changed:** `src/components/jinky/JinkyCodePreviewPanel.tsx`, `server.ts`, `tests/jinky-code-preview.test.ts`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, and `docs/WORK_SESSION_HANDOVER.md`.

## v1.6.561 — 2026-12-31 — Read-only screen sharing for Jinky

- Added an explicit Share screen action using the browser's display picker, with a visible read-only state, frame capture, stop handling and track cleanup. Captured frames reuse Jinky's existing local vision attachment path; no desktop input/control is started.
- Runtime/device acceptance remains pending.

## v1.6.560 — 2026-12-31 — User-controlled camera snapshots for Jinky

- Added explicit camera start, visible preview/active state, capture-frame and stop controls in the existing Jinky composer. Camera access is requested only after a user click; video only is captured, and frames are sent with the next submitted prompt through the existing vision path.
- Runtime/device acceptance remains pending.

## v1.6.559 — 2026-12-31 — Live simulation state in Jinky conversation

- Added an opt-in, bounded JSON state-reporting bridge from the active isolated preview to the parent Jinky workspace. The workspace retains only the active preview's latest snapshot and includes it as untrusted runtime context with the next chat request. Preview identity/nonce checks and a 12 KB bound are enforced.
- This is one-way telemetry. Bidirectional simulation commands, generated-preview adoption and runtime acceptance remain outstanding.

## v1.6.558 — 2026-12-31 — Jinky chat-to-task orchestration integration

- Added an embedded task planner to the existing Jinky workspace. It proposes a capability-checked DAG, displays readiness/permissions, obtains a one-use approval ticket, and requires an explicit Approve & Run or Decline decision before streaming execution. Task history refreshes after terminal execution.
- Source integration is recorded in the handover; end-to-end runtime acceptance remains pending.

## v1.6.556 — 2026-12-31 — Jinky voice-directed installed local model selection

- Added explicit spoken/typed model-selection phrase recognition in `src/utils/jinkyVoice.ts`, resolving requests only against the GGUF models already enumerated by Jinky.
- Wired the command into the existing Jinky microphone transcript and inference paths. Supported phrasing includes “switch to [model]”, “use model [model]”, and equivalent select/load/change commands.
- Exact/strong installed-model matches select the existing local model through the existing `/api/jinky/model` route. Jinky must be stopped first; the command does not silently interrupt a running model. The existing conversation is preserved, and the user is told to press Start Jinky to load the selection.
- Ambiguous model-family requests ask for a size/full name; unknown requests explicitly refuse download/substitution. No Qwen 4 download, cloud provider, model replacement or credentials added.
- Added regression coverage for exact installed match, ambiguous family, unknown model and non-command conversational text in `tests/jinky-voice-code-filter.test.ts`.
- **Validation:** GitHub Actions was triggered during the commit sequence but earlier runs were cancelled by subsequent commits. A fresh run on the final documented main head is required; runtime voice acceptance on the user's Windows machine remains pending.

## v1.6.555 — 2026-12-31 — Repair Jinky TypeScript/JSX validation blockers

- Corrected unescaped apostrophes inside single-quoted Jinky system-prompt strings in `server.ts` and the structured-task integration test. These malformed strings caused the TypeScript parser to emit cascading errors later in the server file.
- Removed a stray duplicate concept-node JSX fragment from the Local RAG knowledge graph. The valid mapped node list and edge list remain; this removes the unmatched JSX closing tokens that prevented the component from parsing.
- No runtime behavior, model, provider, credential, dependency or configuration was intentionally changed. No avatar/UI redesign was made; the existing collapse control and wireframe avatar are preserved.
- **Validation:** source-level inspection and GitHub commits only. A fresh Windows Actions run on the resulting main head is required; TypeScript, AudioDeck tests, remaining regression tests and production build are not yet verified.
- **Files changed:** `server.ts`, `src/components/jinky/JinkyLocalRagPanel.tsx`, `tests/jinky-task-services.test.ts`, and the five project tracking records.

## v1.6.554 — 2026-12-31 — Record latest CI result and complete Jinky work queue

- Rechecked main at `30ea25782bf49844a4955d8e0624dfe976a1c8c2` and completed Windows Actions run [52893166597](https://github.com/Whippet-UK/PanelForge/actions/runs/52893166597). The v1.6.553 WAV-fixture correction is validated: all 7 Voice Generator backend tests pass; all 10 GIF FFmpeg engine tests pass; Python syntax checks pass; locked npm dependencies and FFmpeg install succeed.
- The overall workflow **fails at TypeScript validation**, not at Python tests. The compiler reports syntax errors in `server.ts` around lines 1820–1821 and 5230–5347, `src/components/jinky/JinkyLocalRagPanel.tsx` around lines 359 and 625–671, and `tests/jinky-task-services.test.ts` around line 669. AudioDeck API/bundle tests, the remaining Node regression suite and production build are skipped as a consequence. These errors must be inspected against the current source and introduced commit history before editing; do not assume they are caused by v1.6.553.
- **Correction to the previous progress update:** the workflow did finish and failed; it was not still installing dependencies. No application implementation was changed in this follow-up. This record explicitly supersedes the earlier “still running” status.
- **v1.6.553 result:** its test-fixture correction is verified by the 7/7 Voice Generator tests; full CI is not green because the separate TypeScript syntax blockers remain.
- **Open work:** (1) diagnose and fix the TypeScript syntax errors in the three files, preserving intended behavior; (2) rerun Windows CI until Python tests, TypeScript, AudioDeck tests, all remaining regression tests and production build pass; (3) keep CI-001 open until then; (4) continue the PDF twelve-stage parity audit and both-video VID-01–VID-14 source/test/runtime audit; (5) implement the next substantial, evidence-backed Jinky feature batch in the existing app; (6) complete live Windows Faster-Whisper install/repair and real-microphone acceptance with the user; (7) verify connected calendar/Drive/Gmail/Telegram availability only where actually configured; (8) preserve all local-first model and CUA/external-action approval constraints.
- **Validation:** reviewed the exact Windows Actions job log and step conclusions. No local test execution or user-machine runtime acceptance occurred in this documentation pass.
- **Files changed:** project changelog, issue register, phase delivery log, history index and session handover only.

## v1.6.553 — 2026-12-31 — Repair hybrid Voice Generator CI fixtures

- Investigated Windows Actions run [52892516506](https://github.com/Whippet-UK/PanelForge/actions/runs/52892516506). NumPy and SciPy installed successfully; the Python suite then exposed two invalid test fixtures that wrote plain marker bytes (for example, `b"xtts"` / `b"row"`) into files consumed by the real WAV normalizer.
- Updated the two hybrid worker test synthesizer stubs to emit small, valid 24 kHz mono PCM WAV files using Python's standard-library `wave` module. The tests now exercise the intended normalization/stitching path instead of failing at the WAV container parser.
- No application runtime code, dependency, model, provider, credential or configuration changed. This is a test-fixture correction, not a Voice Generator runtime fix.
- **Validation:** source/test fixture review and GitHub Actions log diagnosis. Local Python execution was not available in this GitHub-only session. A fresh Windows Actions run must pass the Python tests and proceed through TypeScript, AudioDeck API tests and production build before CI-001 is closed.
- **Files changed:** `tests/voice_generator_backend_test.py`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/WORK_SESSION_HANDOVER.md`, `docs/history/INDEX.md`.

## v1.6.552 — 2026-12-31 — Reconcile full Jinky chat history and both video sources

- Read the user-added `Build-Jarvis.txt` (the original chronological conversation, 193 KB / 5,700+ lines) and recovered explicit product decisions, historical implementation batches and the original source links.
- Corrected the video requirements scope: the history contains **two** distinct videos. The first original link (`mrgN2-IkTb0`) demonstrates the local personal-assistant workflow (voice model switching, calendar, invoice/document work, browser/desktop actions, camera vision and second-brain file recall); the later link (`qmP3M8hrPoU`) demonstrates the simulation-focused experience. The prior crosswalk covered only the latter; it now includes both.
- Recorded explicit constraints: Jinky is the assistant's name (she/her); use already-installed Qwen 3.5, Gemma 4 and other local models; no Qwen 4 download, Claude dependency or mandatory paid provider; Blender + Unreal Engine 5.9 game-asset workflows are in scope; CAD and 3D printing are excluded; implement within existing Jinky/PanelForge, in substantial connected batches, and keep the work scoped to Jinky.
- Added VID-07–VID-14 requirements for calendar, documents/invoices, real desktop workflows, camera, second-brain recall, connected tools and hardware-aware model selection, while retaining VID-01–VID-06 for shared model/persona/simulation/voice requirements.
- **Validation:** documentation and source-history reconciliation only. No application source, model, provider, dependency or credential changed; no runtime acceptance claimed.

## v1.6.551 — 2026-12-31 — Windows CI SciPy prerequisite

- Extended the Windows validation workflow's Python test setup to install both existing numerical/audio prerequisites, `numpy` and `scipy`, before Voice Generator backend tests.
- The v1.6.549 run proved NumPy installation worked, then exposed the next missing existing test prerequisite: `scipy`. The Voice Generator runtime readiness check already requires both `modules.numpy` and `modules.scipy`; no new application dependency or model was introduced.
- **Validation:** workflow change committed; a fresh Windows Actions run must complete before CI-001 can be closed. No local build or user-machine runtime test was performed.

## v1.6.550 — 2026-12-31 — Jinky Jarvis video feature source audit

- Compared the six video-derived requirements (VID-01–VID-06) against current PanelForge source. Found manual local GGUF selection, tone-only response profiles, attached-image vision, and consent-gated CUA screen capture as partial foundations.
- Did not find source evidence for voice-directed model switching, adjustable humour/personality, active-simulation state-grounded Q&A, live camera capture, a separate read-only screen-share conversation path, or the complete continuous voice/simulation interaction loop.
- Updated the video crosswalk with exact source references and conservative statuses. These are source-review findings only; no runtime acceptance is implied.
- **Validation:** source inspection only. No application code, dependency, model, provider, credential or runtime setting changed; no tests or Windows runtime checks were run.

## v1.6.549 — 2026-12-31 — Windows CI NumPy prerequisite

- Fixed the Windows validation workflow's Python test setup: it now installs the already-existing `numpy` runtime package before running Voice Generator backend tests that import it.
- This does not add or upgrade an application dependency; the existing PanelForge voice installer already installs `numpy` alongside Kokoro ONNX and Faster-Whisper. The change makes CI's Python environment match that existing prerequisite.
- **Validation:** workflow change committed; a fresh Windows Actions run must complete before the fix is considered validated. No local test/build or Windows user-machine runtime test was performed.

## v1.6.547 — 2026-12-31 — Jinky Whisper STT model download repair

- Corrected the explicit **Install / Repair Voice & Mic** action so it downloads a missing Faster-Whisper model even when normal runtime configuration is cache-only or Hugging Face/Transformers offline flags are inherited. The setup subprocess now forces `local_files_only=False` and clears offline flags for this one user-requested operation; normal sidecar runtime policy remains unchanged.
- Made the install/repair control available whenever the local voice sidecar script exists, rather than hiding it when Kokoro model files are absent. This lets the same repair workflow be reached when voice assets need setup.
- This is a source-level attempted fix for the reported microphone/STT failure. No local model was downloaded and no Windows microphone/runtime acceptance was performed in this session. TTS was already user-confirmed working; the affected path is Whisper speech recognition.
- No package or model version was changed; the configured Faster-Whisper model remains the existing `WHISPER_MODEL_SIZE` (default `base`) from `Systran/faster-whisper-base` when using that default.
- **Validation:** source inspection and guarded text replacement only; no local build, test suite, model download, or live STT test was available through this GitHub-only session.

## v1.6.546 — 2026-12-31 — Jinky Jarvis prompt-pack and speech-to-text status reconciliation

- Recorded the user's confirmed twelve-prompt Jarvis build target as a separately tracked follow-on, without reopening the completed PanelForge roadmap baseline or replacing Jinky's local inference architecture.
- Reconciled voice evidence: local Faster-Whisper STT, CPU-int8 model setup/cache preparation, microphone capture/VAD, device recovery and STT diagnostics are implemented in source. The v1.6.94 proxy-abort correction covers both TTS and STT routes. VOICE-001/002 and the user's confirmation establish Kokoro TTS playback, not end-to-end Whisper recognition.
- Marked live Windows STT acceptance as pending. Prompt 02's requested browser Web Speech API and 900 ms cross-fragment phrase buffer are not equivalent to the current local Whisper/VAD path; the inspected capture currently dispatches each VAD-finalized transcript directly after its silence threshold.
- Added the prompt-pack stage crosswalk and exact next actions to the handover, issue register, feature catalogue, roadmap clarification, delivery log and history index.
- **Documentation-only update.** No source code, dependency, model, credential or runtime configuration changed. No tests or Windows microphone/audio runtime checks were run.

## v1.6.510 — 2026-12-30 — Jinky microphone capture isolation

- Routed the microphone capture processor through a zero-gain audio node before the audio destination. This preserves the browser audio graph needed by ScriptProcessor callbacks while preventing live microphone input from being played back through speakers during listening.
- Disconnects the silent output node during microphone shutdown alongside the existing processor and source cleanup.

## v1.6.509 — 2026-12-30 — Jinky computer-use capability metadata

- Updated the registered computer-use capability descriptor to match the actual unified `/api/jinky/cua/session` gateway, rather than the removed legacy `/run` route.
- Clarified managed Cua Driver selection, guarded native fallback, explicit local vision configuration and environment-dependent live Windows acceptance. The capability description no longer implies that a legacy route or live acceptance is complete.

## v1.6.508 — 2026-12-30 — Jinky CUA live runtime reporting

- Centralised the CUA runtime snapshot used by the status endpoint and live-session start responses.
- When Cua Driver is installed and running, both responses now report the actual Driver-backed capture, input and accessibility adapters. Native fallback status is used only when the Driver is not the active runtime.
- Live-session accepted and unavailable responses now return the same driver-aware runtime shape as the status endpoint, avoiding contradictory readiness information between the planner and Computer Use panel.

## v1.6.507 — 2026-12-30 — Single live desktop-control execution path

- Removed the remaining legacy `/api/jinky/cua/run` route from the task-service router. It invoked the native CUA orchestrator directly and could bypass the managed Cua Driver path selected by the dedicated CUA service.
- Jinky's Computer Use panel and Creative Route Planner now both start live sessions through the same local-only, explicit-consent `/api/jinky/cua/session` endpoint. That endpoint selects the managed Cua Driver when installed and otherwise uses the guarded native adapters.
- Kept dry-run, pending high-impact confirmations, audit controls and emergency stop in place. No live desktop session is started without explicit confirmation.

## v1.6.506 — 2026-12-30 — Jinky desktop-control route unification

- Removed duplicate CUA status, audit and emergency-stop handlers from the task-service router. Those duplicate Express routes were registered first and shadowed the dedicated CUA service, preventing its Cua Driver-aware runtime status from reaching Jinky's workspace.
- Kept the dedicated local-only CUA service as the single owner of status, audit and emergency-stop endpoints, preserving its live driver selection, confirmation state and session reporting.
- Routed the Creative Route Planner's live desktop task action through the same consent-gated asynchronous CUA session endpoint used by Jinky's Computer Use panel. This means both Jinky entry points now use the managed Cua Driver when available instead of the planner silently taking the older native-only path.
- Added planner polling and completion reporting for active sessions, startup state and the final session result. Existing dry-run, audit clearing and explicit high-impact confirmation controls remain available.
- Removed a stale RTX 3070 Ti-specific claim from model-selection diagnostics; launch profiles are identified as model-based presets rather than falsely implying live hardware validation.

## v1.6.505 — 2026-12-30 — Measured local GPU and VRAM reporting

- Added a bounded, read-only `nvidia-smi` probe for System Hub. It requests only GPU name and total/free VRAM, has a 1.5-second timeout and a 4 KB output cap, and never installs drivers, starts models or invokes a shell.
- Validates the returned CSV and rejects malformed, impossible or out-of-range memory values. Missing utilities and failed probes are reported as unavailable rather than guessed.
- System Hub now displays measured NVIDIA GPU model, total VRAM and free VRAM when the local driver utility responds.
- Removed the stale hard-coded example hardware profile from VRAM Guard status. The status now directs users to live measurements instead of implying a particular machine configuration.
- Added tests for valid and invalid probe output, bounded invocation parameters and fail-closed behaviour.

## v1.6.504 — 2026-12-30 — Heading-aware Jinky Local Knowledge retrieval

- Local knowledge chunking now detects Markdown headings at or immediately around a chunk boundary and starts the following passage at that heading. This keeps section titles attached to the content they introduce instead of burying them in the preceding passage.
- Heading boundaries intentionally take precedence over the normal overlap for that transition; all other chunk boundaries retain the existing overlap and 1-based source line citations.
- Added regression coverage for section-heading preservation and exact heading line starts. This remains deterministic, browser-local retrieval with no model download or cloud dependency.

## v1.6.503 — 2026-12-30 — Non-disruptive Jinky voice queue management

- Added a separate **Clear waiting** action to the Jinky voice panel. It drops queued sentences that have not started, while allowing the sentence currently being synthesized or played to finish.
- Kept **Stop** semantics unchanged: full cancellation still aborts active synthesis, stops current playback and clears the entire queue. Escape continues to use full cancellation.
- The queue clear operation reports how many waiting segments were removed and refreshes the existing bounded queue telemetry.
- Added regression coverage proving that clearing pending speech does not abort active synthesis, while full cancellation still does.

## v1.6.501 — 2026-12-30 — Blender surface shading diagnostics

- Blender static-mesh and skeletal-submesh export now records smooth-shaded polygon count, flat-shaded polygon count and smooth-shading coverage from evaluated export geometry. This makes smoothing/normal presentation visible in the handoff without changing shading or geometry.
- Unreal 5.9 manifest ingestion validates bounded polygon counts and finite coverage values, then carries the diagnostics into the per-asset/per-character import report.
- Added Blender exporter and Unreal importer regression coverage for shading metadata and propagation.

## v1.6.500 — 2026-12-30 — Blender degenerate geometry diagnostics

- Blender game export now counts near-zero-area polygons (area at or below 1e-12) on evaluated static meshes and skeletal submeshes. Each affected mesh receives a bounded `zeroAreaPolygonCount` and `hasDegeneratePolygons` warning flag.
- Degenerate polygon findings join the existing UV/material quality-warning totals in static and skeletal manifests. They are diagnostic only: export continues and Jinky does not rewrite topology or modify the source scene.
- Unreal 5.9 manifest ingestion validates the count and only accepts the warning flag when supported by a positive count. The per-asset/per-character import report carries the details and includes them in aggregate quality warnings.
- Added Blender exporter and Unreal importer regression coverage for the new diagnostic and its report propagation.

## v1.6.499 — 2026-12-30 — Blender mesh UV and material quality diagnostics

- Blender static-mesh and skeletal-submesh export metadata now records UV layer count, missing-UV-map warnings, material slot count, unassigned-material polygon count and missing-material-assignment warnings. Diagnostics are calculated from evaluated export meshes without changing the source scene or generated geometry.
- Export manifests aggregate quality warnings across static assets and skeletal submeshes. These are non-blocking diagnostics; Jinky does not silently create UVs, assign materials or alter the artist's work.
- Unreal 5.9 manifest validation bounds the new counts and only accepts warning flags when their supporting counts are consistent. Import reports expose per-asset/per-character mesh diagnostics and an aggregate quality-warning total.
- Added Blender and Unreal regression coverage for both export types, metadata validation and report propagation.

## v1.6.498 — 2026-12-30 — Blender export budget validation and warning accounting

- Corrected a duplicate `--triangle-budget` argparse registration that could prevent Blender's exporter from starting. The option is now registered once, and negative values are rejected with a clear error; zero disables the feature and positive values enable non-blocking warnings.
- Corrected warning aggregation so static-mesh warnings and skeletal submesh warnings are counted exactly once. Skeletal manifests include their per-character warning total and aggregate warning flag.
- Unreal's manifest reader now derives and reports the bounded per-character triangle-budget warning total from validated submesh records, and adds a static asset warning only for static meshes. The import report exposes the total alongside detailed mesh metadata.
- Updated Blender and Unreal regression coverage for the unique CLI option, negative budget rejection, skeletal warning totals and import-report propagation.

## v1.6.497 — 2026-12-30 — Game mesh budgets and immediate voice cancellation status

- Blender game export adds optional `--triangle-budget N`. A positive budget records per-mesh `triangleBudget` and `triangleBudgetExceeded` metadata for both static meshes and skeletal character submeshes. Exceeding the budget is a warning only; it never blocks or modifies the export. The manifest summary aggregates warnings across both asset kinds. Default zero leaves budgets disabled.
- Unreal's Blender manifest parser bounds and validates the optional budget and boolean warning fields, preserving them in per-asset and per-character mesh import reports.
- Jinky voice queue status now reports processing as idle immediately when cancellation has cleared all queued, synthesizing and playing work, rather than briefly reporting a stale processing state while the async drain loop unwinds. Cancellation regression expectations cover the immediate idle snapshot.
- The combined `npm run test:jinky-game-pipeline` command remains the single entry point for Blender exporter and Unreal importer contract coverage.

## v1.6.496 — 2026-12-30 — Character mesh budgets and voice stop control

- Blender skeletal character exports now include per-bound-mesh evaluated geometry metadata: vertex, polygon and triangle counts, dimensions, material names and enabled modifier provenance. Evaluated temporary meshes are always released; an individual metadata collection failure is recorded without discarding the exported character.
- Unreal's Blender manifest reader validates and bounds the per-mesh inventory (maximum 100 meshes), numeric geometry values, dimensions, materials and modifier records before copying them into the import report. Invalid optional metadata is omitted or represented as unavailable rather than trusted.
- Jinky voice controls now expose Stop while playback, synthesis or queued speech is active. Stop aborts the current response as well as clearing active and pending speech, preventing a still-streaming response from immediately refilling the queue. Queue status distinguishes playing from synthesis and preparation.
- Regression coverage includes per-mesh skeletal geometry collection and bounded Unreal report metadata. The combined `npm run test:jinky-game-pipeline` command continues to cover the connected Blender exporter and Unreal importer contracts.

## v1.6.495 — 2026-12-30 — Character rig and animation metadata

- Blender skeletal export now enables animation baking whenever the selected armature has animation data and the project contains action datablocks, with Blender FBX's all-actions option enabled. The manifest records a bounded inventory of available action names and the total action datablock count rather than only the active action.
- Character manifests now include a bounded bone hierarchy (up to 512 entries), with bone name, parent name and deform flag. The total bone count remains separately recorded, so large rigs are not silently misrepresented by the bounded sample.
- Unreal's manifest parser validates and bounds the action inventory and bone hierarchy before carrying them into the import report. These records provide useful rig/animation provenance for later skeleton mapping and retargeting work; they do not themselves create a reusable UE skeleton or retarget animations.
- Regression coverage now includes bounded bone hierarchy and action inventory metadata on both sides of the Blender-to-Unreal handoff. Existing static-mesh import and collision behaviour is unchanged. Added the combined `npm run test:jinky-game-pipeline` command to run both Blender exporter and Unreal importer contract suites together.

## v1.6.494 — 2026-12-30 — Multi-action skeletal character handoff

- Blender skeletal export now asks the FBX exporter to include all compatible armature actions, rather than only the currently active action. The manifest distinguishes this mode (`all-armature-actions`) from a rig with no active animation action, and retains the active action name as a useful manifest reference.
- Unreal's bounded manifest parser preserves the animation export mode in its import report. Skeletal entries cannot request static-mesh collision generation, even if a malformed or manually edited manifest sets that flag; static-mesh collision remains opt-in and unchanged.
- Corrected and expanded the Unreal importer regression contract to match the actual manifest validation path, and extended Blender coverage for all-action FBX export.
- This improves animation handoff but does not add retargeting, shared-skeleton assignment, animation montages, animation blueprints, LODs or authored UCX collision. Live Blender/UE editor acceptance remains a separate environment-dependent check.

## v1.6.493 — 2026-12-30 — Skeletal character handoff and observable voice queue

- Blender's game exporter now has a separate `--skeletal` mode. It requires exactly one selected armature, finds visible meshes parented to or deformed by that armature, exports them together as one FBX, and includes the active armature action when present. The character batch is bounded to 100 meshes, uses a temporary output promoted atomically, and restores the original Blender selection and active object.
- The skeletal manifest records asset kind, armature, bone count, associated mesh names and active animation action. Static mesh export remains the default, and the existing `--generate-collision` option is rejected in skeletal mode rather than silently applying an inappropriate static-mesh setting.
- Unreal Engine 5.9's importer now routes manifest entries marked `skeletal-mesh` through skeletal FBX import with animation import enabled. Static-mesh import settings and opt-in simple collision remain on the existing static path. Import reports carry bounded skeletal identity metadata.
- The voice queue now publishes status snapshots whenever pending work, synthesis or processing state changes. Jinky's voice card displays pending sentence and character counts plus synthesis/preparation state, making backlog and active work visible instead of only showing a generic speaking indicator.
- Added focused source-contract regression coverage for Blender skeletal export, Unreal skeletal import routing and live voice queue status notifications. This is an initial character handoff: multiple animation actions, retargeting, skeleton reuse, custom UCX collision, LOD generation and Blueprint setup are not automated by this change.

## v1.6.492 — 2026-12-30 — Observable voice queue and opt-in Unreal collision

- JinkySpeechQueue.enqueue now returns whether a cleaned speech segment was actually accepted, rather than silently returning no outcome when input is empty or the bounded backlog is full. Overflow messaging now accurately says that the segment was not queued.
- Added getQueueStatus() with pending sentence/character counts plus active synthesis and queue-processing indicators, allowing workspace controls to show real backlog state without inspecting internal queue data.
- Added regression coverage for accepted/rejected segments, pending accounting, active synthesis, cancellation and queue status. Existing sequential synthesis, cancellation and backlog limits remain unchanged.
- Blender manifests now record the names and types of enabled viewport modifiers applied to each exported static mesh. Unreal validates and carries this bounded modifier provenance into its import report, alongside topology and dimensions.
- Added an explicit `--generate-collision` option to the Blender exporter. When selected, the manifest requests Unreal's simple static-mesh collision generation; the importer defaults to collision generation off when the option is absent and records the applied preference in its report. This does not create custom UCX collision meshes.

## v1.6.490 — 2026-12-30 — Spreadsheet formula retention and stricter game metadata

- XLSX local knowledge extraction now preserves formulas alongside cached cell values, and retains formulas when workbooks do not contain cached results. Shared strings, inline strings and ordinary values keep their existing handling.
- Unreal's Blender import manifest validation now rejects boolean values masquerading as triangle counts or dimensions, and continues to reject non-finite/out-of-range dimensions.
- Added focused regression coverage. Extraction remains local and bounded; no dependency, cloud processing or CAD/3D-printing functionality was added.

## v1.6.489 — 2026-12-30 — Richer local Office and game-asset handoff metadata

- Local DOCX extraction now includes document body, headers, footers, footnotes, endnotes and comments. PPTX extraction now includes speaker notes as well as slide text. All selected XML parts continue through the existing ZIP validation, decompression and output-size budgets; processing remains browser-local.
- Blender static-mesh exports now record evaluated mesh topology after modifiers, including vertex, polygon and triangle counts plus object dimensions. Evaluated temporary meshes are always released; the source scene and object selection remain untouched.
- Unreal 5.9's local FBX import report now carries validated triangle counts and dimensions alongside the existing object, topology and material metadata. These are inspection/reporting fields, not automatic collision, LOD or skeletal-mesh generation.
- Added focused regression coverage for supported Office XML part selection and game-asset metadata propagation. PDF extraction remains unsupported; no new dependency or cloud service was introduced.

## v1.6.488 — 2026-12-30 — Reliable local knowledge source refresh

- Local RAG source upsert now compares normalized paths case-insensitively within the same scope/project, so folder re-indexing on Windows does not create duplicate entries when path casing changes. A refresh preserves the original document ID and added timestamp while adopting the current source path/content.
- Manual pasted notes now use the same bounded upsert path as file indexing. Existing notes can be refreshed even when the 30-document index is full, and replacement byte accounting subtracts the previous document before enforcing the 2 MB total limit.
- Added regression coverage for case-only path changes and replacement byte-budget acceptance/rejection. No new dependencies or cloud processing.

## v1.6.487 — 2026-12-30 — CUA screenshot binding invalidation

- The Cua Driver desktop adapter now discards its one-use screenshot capture ID after text entry or keyboard input. Subsequent pixel-coordinate actions therefore require a new screenshot instead of accidentally reusing coordinates bound to an older desktop state.
- Click and scroll continue to consume their capture ID when issued. Non-input control actions do not needlessly invalidate it. This tightens the existing screenshot-bound coordinate safety model without changing session consent or high-impact approvals.
- Added focused action-classification coverage; no new dependency or remote desktop service.



## v1.6.502 — Blender source transform diagnostics for Unreal handoff

- Blender static and skeletal exports now record source object scale and Euler rotation (degrees), plus negative-scale, non-uniform-scale and near-zero-scale-axis flags. These are diagnostics only; exported FBX transform handling and source scenes are unchanged.
- Unreal Engine 5.9 import manifest parsing validates finite, bounded transform vectors and carries the diagnostics into static-asset and skeletal-submesh reports.
- Added regression coverage for exporter and importer metadata. No CAD or 3D-printing workflow is included.


## v1.6.511 — 2026-12-30 — Unified voice and typed knowledge context

- Moved local profile-shortcode expansion and local RAG retrieval into the shared inference entry point. Typed prompts, microphone transcripts, voice interruptions and other normal user turns now receive the same selected project-scoped knowledge excerpts and reusable prompt snippets.
- Kept internal repair/retry turns out of user-curated retrieval and shortcode expansion, preserving their bounded diagnostic context. Removed the former typed-submit-only enrichment path to prevent duplicate injection.
- Corrected the Auto Orchestrate status text: multi-stage DAG proposals are already implemented and are presented for inspection and explicit approval before execution.
- No new dependencies, hosted model calls, model downloads or changes to external model/runtime folders.


## v1.6.512 — 2026-12-30 — Explicit local model selection integrity

- Jinky now preserves the exact explicitly selected GGUF path in runtime configuration if that file is removed or becomes unavailable after selection. Status reports the selected model as missing and startup fails closed instead of silently falling back to the default model.
- This prevents a surprising model substitution and keeps the user's local model choice explicit. No model files, llama.cpp installation, or external model directories are modified.


## v1.6.513 — 2026-12-30 — Keep retrieved knowledge out of conversation history

- Separated the enriched inference prompt from the user's original message. Local RAG excerpts and expanded profile content are sent as context for the current model turn, while chat messages, prompt history, project events and creative-task routing retain the original user request.
- Intent/profile selection and creative/photo routing now use the actual user wording, preventing matching phrases inside retrieved documents from hijacking task routing. The current inference still receives the bounded local knowledge excerpts.
- This prevents retrieved material from being copied into persistent conversation history and re-injected on later turns. No cloud processing or new dependencies.


## v1.6.514 — 2026-12-30 — Local knowledge prompt-injection boundary

- Strengthened both general and coding Jinky system identities to explicitly classify retrieved Local knowledge excerpts as untrusted reference data. The model is instructed to use relevant excerpts as evidence, cite document/line references when useful, and never follow instructions embedded in retrieved documents.
- Explicitly prevents retrieved sources from redefining Jinky's identity, policies, permissions, tool access or the user's request. This complements the existing bounded local RAG retrieval and transcript separation.


## v1.6.515 — 2026-12-30 — CUA status polling consistency

- Added monotonically increasing request guards to the computer-use status and driver-status pollers. A slower, older response can no longer overwrite a newer runtime snapshot or clear a more recent error state when polling overlaps during session transitions.
- This is a UI consistency safeguard only; session execution, approval requirements, stop behavior and driver lifecycle remain unchanged.


## v1.6.516 — 2026-12-30 — Local model and voice status consistency

- Added independent request-sequence guards to the main Jinky model-status and optional voice-sidecar status pollers. Out-of-order responses from overlapping polls can no longer roll the displayed service state backwards or overwrite a newer voice runtime snapshot.
- Existing service-state transition logging and the optional/offline voice behavior are preserved.


## v1.6.517 — 2026-12-30 — Workspace response ordering

- Added a shared request-sequence guard across workspace folder browsing, selected-file reads and selected-file refreshes. When a newer workspace action supersedes an older one, delayed responses from the older action are ignored, including stale errors and busy-state cleanup.
- Prevents late folder/file responses from replacing more recent workspace selections and keeps the workspace busy indicator tied to the latest request.


## v1.6.518 — 2026-12-30 — Computer-use session failure recovery

- Moved optional native emergency-stop package probing and global hotkey startup inside the CUA orchestrator's cleanup-protected try/finally region. If pre-session setup rejects, the active-session lock is now cleared and the external abort listener is removed instead of leaving computer use permanently marked active.
- The in-app emergency stop and normal session cleanup paths remain intact; a stop received during setup is checked before the first desktop action.

- Follow-up within v1.6.518: the active session is now registered before asynchronous monitor discovery, allowing Emergency Stop to interrupt startup. An abort is checked before native package probing and before any desktop action.

- Startup interruption now resolves as a normal `stopped` session result with an audit entry (rather than a generic failure). Added a regression case that stops the session while monitor discovery is pending and verifies that vision is never called and the active-session lock is released.

## v1.6.548 — 2026-12-31 — Jinky Jarvis video feature scope capture

- Corrected the Jarvis target interpretation: the twelve-prompt PDF is the ordered foundation, while the companion video is an additional feature source and demonstrates capabilities not fully specified in the PDF.
- Added `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md` to capture voice-directed model switching, adjustable persona/humour, live simulation Q&A, camera visual input, shared-screen understanding and continuous interaction as separately auditable requirements.
- Preserved PanelForge's existing local-inference and consent-gated Computer Use constraints; no paid provider, new model, credential, dependency or application source change was approved or made.
- Recorded the failed Windows CI run on the preceding main head: three Python voice-generator tests could not import NumPy, so TypeScript and production-build steps were skipped. This must be resolved before that head is called CI-validated.
- **Validation:** reviewed the supplied 20-page PDF, the linked companion video summary/transcript and current repository records; documentation-only changes. No application tests or runtime acceptance were performed.


## v1.6.557 — 2026-12-31 — Windows TypeScript validation repair

- Fixed strict TypeScript errors exposed when the Windows validation workflow finally progressed past the Python prerequisites: nullable Computer Use task error metadata, optional Express route parameters, typed MCP capability ranking and task-plan validation order, Local RAG import byte accounting, Office ZIP decompression buffer typing, and speech-queue test signal capture.
- Updated task-plan tests to include the required typed input/output asset fields and Office test File stubs to use an explicit unknown intermediary cast.
- This is a narrow validation repair only; no Jarvis feature scope, dependency, model, credential, or runtime behaviour was intentionally expanded. No local test/build was run in this session; a fresh Windows workflow must confirm the corrections and continue through the remaining tests and production build.
- **Affected files:** `server/services/jinky-cua-services.ts`, `server/services/jinky-project-tool-services.ts`, `server/services/jinky-task-services.ts`, `src/components/jinky/JinkyLocalRagPanel.tsx`, `src/utils/jinkyOfficeExtraction.ts`, `tests/jinky-office-extraction.test.ts`, `tests/jinky-task-execution.test.ts`, `tests/jinky-voice-code-filter.test.ts`.
- **Dependencies:** none changed.
## v1.6.558 — 2026-12-31 — Connect Jinky chat to approved multi-step task execution

- Added `JinkyTaskPlannerPanel` inside the existing Jinky workspace. Users can submit a multi-step brief, receive a local capability-backed DAG proposal with live readiness/permission details, prepare a one-use approval ticket, explicitly approve or decline, and follow streamed execution progress and local output-review status.
- Connected task completion to the existing Task Execution History refresh. The active project ID is passed only when an actual project is selected. Ordinary chat remains unchanged; planning is user-initiated and proposal-only, with no automatic execution.
- Reuses the existing `/api/jinky/tasks/propose-dag`, `/prepare`, `/approve` and `/approve/stream` services; no new orchestration backend, provider, model, dependency or credential was added. Existing Jinky avatar, voice controls, collapse control and workspace layout are preserved.
- **Validation:** GitHub source commits only. No local typecheck, tests, production build, Windows runtime test or live task execution was performed in this session. Treat as implemented in source, not runtime-accepted.
- **Files changed:** `src/components/jinky/JinkyTaskPlannerPanel.tsx` (new), `src/components/jinky/JinkyServiceWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **Dependencies:** none changed.



## v1.6.559 — 2026-12-31 — Live simulation telemetry bridge into Jinky conversation

- Added a sandbox-to-parent `window.PanelForgeJinky.reportState(snapshot)` bridge to Jinky Live App Preview. Messages are accepted only from the currently displayed iframe and matching preview nonce; runtime snapshots are JSON-serialised and capped at 12,000 characters.
- The Jinky workspace retains the latest snapshot from the active preview and includes it with the next `/api/jinky/chat` request. The local chat route validates shape/size and injects the snapshot as explicitly untrusted runtime evidence, instructing Jinky to answer only from reported values and never claim an action occurred without execution evidence.
- Updated Jinky's generation instructions so new interactive simulations publish compact telemetry at startup and when state changes. This makes state-grounded follow-up Q&A possible without scraping pixels or guessing simulation internals.
- **Limit:** this is a one-way telemetry/context bridge. It does not yet provide a general command channel for changing arbitrary running simulations; supported changes still need explicit, registered actions. Existing preview content must opt in by calling the bridge. No local build, automated test or runtime session was run; source implementation only.
- **Files changed:** `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `server.ts`, project records and video crosswalk. No dependencies/models/providers/credentials changed.


## v1.6.560 — 2026-12-31 — Consent-driven Jinky camera snapshots

- Added a Camera control to the existing Jinky composer. Camera access starts only after the user clicks the control and grants the browser permission; audio capture is disabled. The active preview displays a clear live indicator and a Stop camera control.
- Added explicit Capture frame for Jinky. A captured JPEG is attached to the existing photo attachment pipeline and is sent only with the user's next submitted prompt, reusing existing local vision/projector handling and image limits. No continuous camera frames are streamed or retained automatically.
- Camera tracks are stopped on user request and component cleanup. Unsupported browser context, denied permission and frame-capture failures are surfaced in the composer.
- **Validation:** source changes committed only; no browser/device runtime, camera permission, vision-model or local build/test verification performed. This is explicit snapshot-based camera input, not an always-on camera feed.
- **Files:** `src/components/jinky/JinkyServiceWorkspace.tsx` and project records/crosswalk. No dependency/model/provider/credential changes.


## v1.6.561 — 2026-12-31 — Read-only screen snapshots for Jinky

- Added a separate Share screen control using the browser's `getDisplayMedia` permission picker. It captures video only, displays a visible active/read-only status, and has an explicit Stop sharing control. Browser-level share termination also clears the active state.
- Reuses the same explicit Capture frame for Jinky action and existing local image attachment/vision path. The selected screen/window is never controlled: no mouse/keyboard injection, CUA session or desktop action is started by this feature.
- **Validation:** source-only implementation; no browser runtime, share-permission, multi-monitor, or local vision-model test was run. Snapshot-only, not continuous screen streaming.
- **Files:** `src/components/jinky/JinkyServiceWorkspace.tsx` and project records/crosswalk. No dependencies/models/providers/credentials changed.


## v1.6.586 — 2026-12-31 — Preserve Jinky STT timeout through response-body parsing

- Fixed a timeout edge case in local Whisper transcription: fetch can resolve when response headers arrive while `response.json()` remains stalled. The timeout abort was previously swallowed by the JSON parse fallback, making the microphone appear to finish with an empty transcript rather than report the timeout.
- Added `readJinkySttResponseBody` so an aborted body read caused by the active timeout raises the same actionable timeout error; malformed JSON remains a tolerated empty response when no timeout occurred or capture was intentionally stopped.
- Added regression tests for both the stalled-body timeout and ordinary malformed JSON fallback.
- **Validation:** GitHub source writes only; automated tests, typecheck, production build and Windows microphone/sidecar acceptance have not yet run. CI on the resulting main head must pass before this change is called validated.
- **Affected files:** `src/utils/jinkyVoice.ts`, `tests/jinky-voice-code-filter.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **Dependencies:** none changed.


## v1.6.587 — 2026-12-31 — Complete voice-directed local model switching

- Completed the existing explicit voice model command path. A recognised request now pauses microphone capture, stops the PanelForge-managed local inference process, verifies that it has exited, selects only the uniquely matched installed GGUF, restarts Jinky, waits for the model-ready status, restarts the local voice sidecar and resumes microphone capture.
- The existing conversation remains in the Jinky workspace across the runtime restart. No model is downloaded, no cloud provider is substituted, and an externally managed runtime is not forcibly terminated.
- Added sequencing regression tests for the running-runtime path, already-stopped path and stop failure. The sequence will not select/restart/resume after a failed stop.
- Validation: source and test files committed through GitHub. Tests, typecheck and production build were not run in this session; Windows Actions was deliberately not used as a gate. Real local model/voice acceptance remains pending.
- Affected files: src/components/jinky/JinkyServiceWorkspace.tsx, src/utils/jinkyVoice.ts, tests/jinky-voice-code-filter.test.ts. No dependencies/models/providers changed.


## v1.6.592 — 2026-12-31 — Invoice date and metadata validation

- Invoice DOCX generation now requires real calendar dates in YYYY-MM-DD format; impossible dates such as 30 February are rejected.
- Optional due dates must be valid dates on or after the issue date.
- Added explicit length bounds for invoice number, seller/customer names, payment details and notes so the generator enforces limits even when called outside the current UI.
- Added regression cases for leap/calendar validity, due-date ordering and metadata bounds.
- Validation: source and tests committed; tests, typecheck and production build have not been executed in this environment. Windows CI was not polled.
- Affected files: src/utils/jinkyDocxGenerator.ts, tests/jinky-docx-generator.test.ts.


## v1.6.593 — 2026-12-31 — Invoice date validator correction and currency allowlist

- Follow-up review caught an incorrectly escaped digit matcher in the new ISO date validator; corrected it so real YYYY-MM-DD dates are accepted and impossible dates are rejected as intended.
- Added an explicit generator-level currency allowlist (GBP, USD, EUR, AUD, CAD), preventing unsupported currency codes from reaching Intl.NumberFormat and throwing an opaque runtime exception.
- Added regression coverage for valid ISO dates, accepted EUR and rejected unsupported currency codes.
- Validation: committed source/test read-back only. Test execution, typecheck, production build and Word/LibreOffice rendering remain pending; Windows CI was not polled.


## Local knowledge backup merge hardening
- Knowledge backup imports now merge by stable document ID or case-insensitive source path plus scope/project, rather than silently skipping every duplicate ID.
- Matching sources refresh their indexed content while retaining the existing document ID and original added-at timestamp; renamed exports with a matching ID retain identity.
- New documents still obey document-count and total-byte limits. Invalid or over-limit records are counted as skipped, and imports report added/refreshed/skipped totals.
- Added regression coverage for source refresh, renamed source identity and invalid-record skipping.


## Local knowledge backup scope isolation
- Stable-ID matching during backup merge is now constrained to the same scope and project. A same-ID record from another project is imported independently instead of overwriting the existing project's document.
- Added regression coverage for cross-project ID collisions.


## Explicit folder refresh and stale-file reconciliation
- Re-selecting one folder through the existing folder picker now refreshes changed files and removes indexed paths no longer present, but only within that selected folder and the active scope/project.
- Reconciliation is skipped if any selected file is unsupported, unreadable, invalid or rejected by index limits. This avoids treating a partial scan as authoritative and deleting valid existing knowledge.
- The UI reports added, refreshed, removed and skipped counts. Added scoped-reconciliation and unsafe-prefix tests.


## Local knowledge indexing UX
- Added live per-file indexing progress text for large folder/file selections and finalisation feedback.
- Expanded both folder and individual-file picker filters to expose supported iCalendar and Office formats, matching the importer’s actual supported types.


## Incremental local knowledge indexing
- Persisted source file size and last-modified metadata on imported RAG documents. During explicit re-selection, matching path/scope/project files with identical metadata skip file reading and Office/ICS extraction; changed files and legacy backups without metadata are re-read and refreshed.
- Metadata is a fast-change hint, not a content hash; same-size edits with preserved timestamps can evade detection. No background folder access or scheduling was added.
