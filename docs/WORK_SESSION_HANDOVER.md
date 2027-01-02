## 277. Video Studio & StreamInject Image-Studio-Matched Preview Windows, Live Progress & Inline MP4 Playback (v1.6.617, 2027-01-02)

- **Status:** `COMPLETED & VERIFIED (Linux TypeScript / Vite / 35/35 tests / dev server restarted)` — Live Windows check pending user sync/restart.
- **Done:**
  - `server/services/video-studio-services.ts` & `src/types/videoStudio.ts`: Added ComfyUI WebSocket listener (node labels, step/steps, smoothed `it/s`/`s/it`, CUDA OOM flag, throttled binary preview frames), `GET /api/video-studio/stream` SSE route, `stripPreviewForList()`, and wired `ensureComfyWs()`, `activeJobRef`, `activePromptId`, `activeNodeTypes`, `client_id`, and `setLiveStage()` through `POST /api/video-studio/jobs` and cancel.
  - `src/components/videoStudio/VideoStudioWorkspace.tsx`: Rebuilt Output Preview into a tall dominant `#07090C` card (`min-h-[540px] xl:min-h-[600px]`) with live preview image, CUDA OOM overlay, floating bottom step progress banner, metadata strip, segments strip, docked `LiveActivityLogPanel`, and moved **Soundtrack / AudioDeck Handoff** outside the preview card into its own collapsible card below.
  - `server/services/stream-inject-services.ts`, `src/types/streamInject.ts`, & `src/utils/liveActivityLog.ts`: Exported `parseFfmpegProgressLine()`, added FFmpeg `-progress pipe:1 -nostats` telemetry + RGBA loop frame counters, added inline HTTP byte-range `GET /api/stream-inject/renders/:id/stream`, and added `'streaminject'` live activity scope.
  - `src/components/streamInject/StreamInjectWorkspace.tsx`: Rebuilt left pane into a framed Image-Studio-style Preview Window card (`Stage Canvas` / `Render Preview` tabs with embedded `<video>` player, `min-h-[500px] xl:min-h-[560px]` viewport, floating bottom multi-pass FFmpeg/frame progress banner, metadata strip, and docked `LiveActivityLogPanel`), with Layer Transform, Playback, and Timeline in a separate card underneath.
  - `tests/video-studio.test.ts` & `tests/stream-inject.test.ts`: Added assertions for `GET /api/video-studio/stream`, `GET /api/stream-inject/renders/:id/stream` byte-range headers, and `parseFfmpegProgressLine()`.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, `npx tsx --test tests/video-studio.test.ts tests/stream-inject.test.ts` **35/35 PASS**. Dev server restarted.
- **Exact next step (Windows):** Sync via GitHub, restart `Start-JinkyGen-AI.bat`, refresh `localhost:3000`, and verify:
  1. Video Studio: Soundtrack/AudioDeck Handoff sits in its own collapsible card below the preview, and live renders stream ComfyUI step/node/speed/preview updates into the preview viewport + docked Live Action Feed.
  2. StreamInject: Framed preview window with `Stage Canvas` / `Render Preview` tabs, inline MP4 playback after render, live multi-pass frame/FPS progress overlay, and docked Live Action Feed inside the preview card.

## 276. Remove Leaked `"Hollow Badge"` & `"Test Clip"` Entries From Assets Registry (v1.6.616, 2027-01-02)

- **Status:** `COMPLETED & VERIFIED (Linux tests)`
- **Root cause:** `tests/jinky-gif-interpolate-adapter.test.ts` set `PANELFORGE_CREATIVE_ASSET_REGISTRY` and `tests/svg-vectorizer.test.ts` set `PANELFORGE_CREATIVE_ASSET_ROOT` instead of `JINKYGEN_CREATIVE_ASSETS_DIR` / `PANELFORGE_CREATIVE_ASSETS_DIR`, leaking 12 dead `/tmp/` test records into `server/services/storage/creative-assets/registry.v1.json`. Because `.gitignore` only covered root `storage/creative-assets/`, the polluted file was committed and synced into the Assets tab (and explains why real local assets could disappear/get replaced on sync).
- **Fix:** Fixed both tests to isolate to temp registries (`JINKYGEN_CREATIVE_ASSETS_DIR`), cleared `registry.v1.json` back to empty `assets: []`, and added `server/services/storage/creative-assets/` to `.gitignore`.
- **Next step:** On Windows, sync this update, delete the old fake entries if still present locally, and verify new assets survive page refreshes and future GitHub syncs.

## 275. `JINKYGEN_*` Env Aliases, `jinkygen-*` Download Names & Archive Header Fix (v1.6.615, 2027-01-02)

- **Status:** `COMPLETED & VERIFIED (Linux TypeScript / Vite / py_compile / targeted tests)`
- **Done:** Renamed `.env.example` keys to `JINKYGEN_*` with automatic legacy `PANELFORGE_*` fallback in all server & Python resolvers; renamed all leftover `panelforge-*` download filenames (`support-bundle`, `license-register`, `project.zip`, `workspace.json`, `sensors.csv`, `bridge.mjs`, `video.mp4`, `render.png`, Designer `.jinkygen.json`) and GIF Story ComfyUI client ID (`jinkygen-gifstory`); fixed invalid space in `X-JinkyGen-AI-Excluded-File-Count` header (`jinky-project-archive-services.ts`); preserved compatibility keys (`localStorage`, `Config/PanelForge/project_meta.json`, iframe shim tags, PowerShell pin class, Blender sentinel output).
- **Next step:** Sync/restart `Start-JinkyGen-AI.bat` (existing Windows `.env` entries keep working automatically via fallback).

## 274. Fix Image Studio SSE/Describe/Vision, IP-Adapter v2+, Asset Delete ENOENT & Enlarge Video/StreamInject Previews (v1.6.614, 2027-01-02)

- **Status:** `COMPLETED & VERIFIED (Linux TypeScript / Vite / 47/47 targeted tests)` — Windows live check pending user sync/restart.
- **Done:**
  - `src/components/imageStudio/ImageStudioWorkspace.tsx` & `server/services/image-studio-services.ts`: Fixed SSE `preview` payload mismatch (`{ seq, src }` vs string / `previewDataUrl`), seeded `lastLogSeqRef` on idle remount to stop stale log replay, and raised Vision `/describe` timeout from `45s` to `150s` with clear HTTP `504` message.
  - `src/components/imageStudio/ImageInputDeck.tsx`: Stopped Describe Image from silently rendering `activeGeneratedUrl` when `describeSource` is empty (now requires upload or clicking **Use Active Render**).
  - `server/services/image-studio-services.ts`: Added `ComfyUI_IPAdapter_plus` v2+ node support (`IPAdapterAdvanced`, `IPAdapter`, `IPAdapterUnifiedLoaderFaceID`, `IPAdapterFaceID`, plus `IPAdapterModelLoader` + `CLIPVisionLoader` fallback), updated capability checks, added friendly node labels, and clarified missing-custom-node warning text.
  - `server/services/creative-asset-services.ts` & `tests/creative-asset-buffer.test.ts`: Ignored `ENOENT` for individual missing files inside `findAssetDependencies()` (fixing delete blocked by UE folder `cartellife3d` lacking `project.json`), added regression test.
  - `src/components/videoStudio/VideoStudioWorkspace.tsx`: Collapsed 5×3 VRAM preset matrix by default, enlarged preview stage (`min-h-[440px]`, video `max-h-[560px]`), and added Image-Studio-style status badge, active-render progress bar with elapsed timer & Cancel button, and output metadata bar.
  - `src/components/streamInject/StreamInjectWorkspace.tsx`: Enlarged preview canvas (`max-w-[1040px]` / `600px` portrait), narrowed inspector slightly (`lg:w-[min(40vw,36rem)]`), added Image-Studio-style live status bar & last-render metadata/download strip inside the preview container, and expanded docked Live Action Feed (`max-h-40` with detail lines & running badge).
- **Note on assets:** `server/services/storage/creative-assets/registry.v1.json` is not ignored by root `.gitignore` (`storage/creative-assets/`) and currently holds stale `/tmp/` fixture entries; not silently wiped here. On Windows, check whether `PANELFORGE_CREATIVE_ASSETS_DIR` points to `C:\JinkyGen-AI\storage\creative-assets` vs `server\services\storage\creative-assets` if assets appear to vanish after updates.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, `npx tsx --test tests/creative-asset-buffer.test.ts tests/image-studio-vision-description.test.ts tests/video-studio.test.ts tests/stream-inject.test.ts` **47/47 PASS**.
- **Exact next step (Windows):** Sync/restart `Start-JinkyGen-AI.bat`, verify IP-Adapter shows detected if `ComfyUI_IPAdapter_plus` is installed in `ComfyUI\custom_nodes\`, test deleting an unreferenced asset, and confirm the larger Video Studio & StreamInject previews.

## 273. Guard AudioGen Against Incompatible `xformers 0.0.36` + `torch 2.6.0` (v1.6.613, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux py_compile / TypeScript / Vite)` — Windows AudioGen smoke test pending user run.
- **Confirmed on Windows:** User safely installed `audiocraft==1.3.0`, `flashy==0.0.2`, `julius==0.2.8`, `dora-search==0.1.13`, and `hydra-colorlog==1.2.0` with `--no-deps` into `C:\JinkyGen-AI\g_env` (leaving `torch==2.6.0+cu124` and `numpy==1.26.4` untouched). Import failed only because `xformers==0.0.36` raises `ImportError: cannot import name 'GroupName' from 'torch.distributed.distributed_c10d'`.
- **Fix:** `music-studio-engine.py` now probes `xformers.ops` before importing `AudioGen`; if it fails, injects a minimal in-process `xformers.ops` stub and calls `set_efficient_attention_backend("torch")` so AudioGen uses native PyTorch attention without touching `g_env`. Also stubs unused top-level `spacy` when absent to avoid pulling `thinc`/`blis`/`pydantic` conflicts into `g_env`.
- **Next step:** Sync via **GitHub**, run the Sound Effects test in Music Studio (and if any other tiny `--no-deps` import pops up, install it without touching `torch`/`numpy`).

## 272. Fix Literal `\n` in Music Studio Lyrics Placeholder (v1.6.612, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (TypeScript / Vite)`
- **User question:** Noticed `\n` in the lyrics box placeholder and asked whether to put `/n` in lyrics.
- **Fix:** `src/components/musicStudio/MusicStudioWorkspace.tsx` line 547 changed `placeholder="[Verse 1]\n..."` to `placeholder={'[Verse 1]\n...'}` so the browser renders real line breaks instead of literal `\n`. Advised user to remove `/n` from lyrics and just use Enter / blank lines.

## 271. Remove Legacy `C:\Gina_AI` Fallback Paths From Active Runtime (v1.6.611, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite)` — Windows check pending user restart.
- **User request:** Everything has been moved into `C:\JinkyGen-AI` (e.g., `C:\JinkyGen-AI\models\audio`), so do not check `C:\Gina_AI` anymore.
- **Changed:** Removed `C:\Gina_AI` fallback entries from `server/services/music-studio-services.ts` (`configuredPython`, `findLocalModel`, `startAceStepProcess`), `server.ts` (`getJinkyBaseModelPath`, `getJinkyConfig().runtimePath`, `getSharedGEnvPythonCandidates`), `server/services/gif-story-services.ts` (`resolveComfyPaths`), `server/services/voice-generator-services.ts` (`pythonPath`), `server/services/stream-inject-master.ts` (`resolveStreamInjectPython`), and `Install-JinkyGen-AI.bat` (`[5b/7]`).
- **Next step:** Sync via **GitHub**, restart `Start-JinkyGen-AI.bat`, and click **Refresh** in Music Studio.

## 270. Fix Missing MusicGen Models After Move & Harden Default `C:\JinkyGen-AI` Paths (v1.6.610, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite)` — Windows live MusicGen check pending user run.
- **Confirmed on Windows:** ACE-Step now boots cleanly after `v1.6.609`!
- **Root cause:** Pulling `v1.6.609` from GitHub replaced `server/services/music-studio-services.ts` back to checking only `C:\Gina_AI\models\audio` (which had been moved to `C:\JinkyGen-AI\models\audio`, 35.18 GB), and `Migrate-GinaAI-To-JinkyGenAI.bat` had not written `MUSIC_STUDIO_MODELS_DIR` to `.env`.
- **Fixes implemented:**
  - `server/services/music-studio-services.ts`: `findLocalModel()` now checks `MUSIC_STUDIO_MODELS_DIR`, `GINA_ROOT\models\audio`, repo root `models\audio`, `cwd\models\audio`, `C:\JinkyGen-AI\models\audio`, and finally `C:\Gina_AI\models\audio`, plus direct `hub/` and `models--*` snapshot layouts.
  - `server.ts`: `getJinkyBaseModelPath()` and `getJinkyConfig().runtimePath` now check `C:\JinkyGen-AI` (and local `__dirname`) before legacy `C:\Gina_AI` fallback.
  - `server/services/gif-story-services.ts`: `resolveComfyPaths()` now checks `C:\JinkyGen-AI\ComfyUI_windows_portable\ComfyUI`, `C:\JinkyGen-AI\ComfyUI`, and `C:\JinkyGen-AI\Start_ComfyUI.bat` before `C:\Gina_AI`.
  - `scripts/Migrate-GinaAI-To-JinkyGenAI.bat`: Now also sets `MUSIC_STUDIO_MODELS_DIR=C:\JinkyGen-AI\models\audio` in `.env`.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, 10/10 Music Studio tests PASS. Live Windows check pending user restart.
- **Next step:** Sync via **GitHub**, restart `Start-JinkyGen-AI.bat`, and click **Refresh** in Music Studio (or run `music-studio-engine.py` check if a specific MusicGen subfolder layout differs).

## 269. Fix ACE-Step Launch After Folder Move & Clean Remaining User-Facing `PanelForge` Strings (v1.6.609, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / Python)` — Windows live Music Studio ACE-Step test pending user run.
- **Confirmed on Windows (`v1.6.607` migration completed by user):**
  - Freed **8.63 GB** (`pip` cache) + **4.39 GB** (`459` SHA-256 hardlinks in `triposr-runtime\venv`) = **13.02 GB freed**.
  - Moved **169.83 GB** of shared assets (`models\llm`, `models\audio`, `tools\llama.cpp`, `ComfyUI_windows_portable`, `third_party\ACE-Step-1.5`, launchers) + **8.68 GB** `g_env` (NTFS junction at `C:\Gina_AI\g_env`).
  - Everything works except ACE-Step in Music Studio (`error: uv trampoline failed to canonicalize script path` because `.venv\Scripts\acestep-api.exe` embeds the old `C:\Gina_AI\third_party\ACE-Step-1.5` path).
- **Fixes implemented:**
  - `server/services/music-studio-services.ts`: Updated `startAceStepProcess()` to check `C:\JinkyGen-AI` defaults before `C:\Gina_AI` and launch `<root>\.venv\Scripts\python.exe` directly via the `acestep-api` entry point parsed from `pyproject.toml` (falling back to `acestep.api_server:main`), bypassing the stale `uv` `.exe` trampoline completely. Falls back to `uv` or batch launcher only if `.venv\Scripts\python.exe` is absent.
  - Cleaned **135** remaining user-facing `PanelForge` / `C:/PanelForge` occurrences across **75** active files (`src/`, `server/`, `tools/`, `scripts/`, `music-studio-engine.py`, `gif-story-maker/backend/ai_engine.py`) → **JinkyGen AI** / `C:/JinkyGen-AI`. Updated 2 matching assertions in `tests/voice-generator-services.test.ts`.
  - **Preserved compatibility-critical tokens** so saved data/settings/existing projects never break: `PANELFORGE_*` `.env` vars, `panelforge.*` `localStorage` keys, `Config/PanelForge/project_meta.json` (restored in `server/services/jinky-game-projects.ts` so existing UE 5.9 projects remain discoverable), `window.PanelForgeJinky` bridge, `PanelForgeDisplayWindowPin`, `PanelForgeRtssReader`, `PanelForgeLiveDisplay`, `managedByPanelForge`, `LICENSES/DOCUMENTATION-LICENSE.md`, `metadata.json`, and historical records.
- **Validation:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, `py_compile` **86/86 OK**, 38/38 re-run tests PASS (`jinky-game-projects`, `voice-generator-services`, `jinky-music-studio-inventory-adapter`; plus `stream-inject-master`, `tool-armory`, `cua-core`, `jinky-c2c-pipeline`, `jinky-git-repository-services` all PASS). Live Windows ACE-Step test pending user run.
- **Next step:** User syncs via **GitHub**, runs the 2-line Windows junction command for standalone `uv`/`.bat` use if desired, restarts `Start-JinkyGen-AI.bat`, and clicks Start ACE-Step in Music Studio.

## 268. Wire Automatic Startup / UI Pip Installs & Python Resolvers to Shared `g_env` (v1.6.608, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite)` — Windows batch execution pending user run.
- **User request:** Most `pip install` calls run automatically during startup or from UI buttons, so those paths must know to use `C:\JinkyGen-AI\g_env\Scripts\python.exe` automatically.
- **Changes implemented:**
  - `server.ts`: Added `getSharedGEnvPythonCandidates()` (`GINA_ROOT\g_env` → `<app>\g_env` → `C:\JinkyGen-AI\g_env` → `C:\Gina_AI\g_env`) to both `resolvePythonBin()` and `resolveVoicePythonCandidate()`. In `POST /api/jinky/voice/install`, enforced `'numpy>=1.26.4,<2'` when installing into `g_env` so clicking the UI voice-install button never upgrades `g_env`'s `numpy==1.26.4` to `numpy 2.x`.
  - `Install-JinkyGen-AI.bat`: Updated `[5b/7]` auto voice `pip install` to prefer `%ROOT%\g_env` → `C:\JinkyGen-AI\g_env` → `C:\Gina_AI\g_env` before `python`/`py -3`, pinning `numpy>=1.26.4,<2` for `g_env`.
  - `server/services/music-studio-services.ts`: Updated `configuredPython()` to check `GINA_ROOT\g_env`, local `g_env`, and `C:\JinkyGen-AI\g_env` before `C:\Gina_AI\g_env`.
  - `server/services/voice-generator-services.ts`: Updated `pythonPath()` to check `GINA_ROOT\g_env`, `<cwd>\g_env`, and `C:\JinkyGen-AI\g_env` before `C:\Gina_AI\g_env`.
  - `server/services/stream-inject-master.ts`: Added `resolveStreamInjectPython()` (`PYTHON_BIN` → shared `g_env` → `python`/`python3`) and used it in both Python `spawn()` calls.
  - `scripts/Install-TripoSR.bat`: Keeps `triposr-runtime\venv` isolated (for its conflicting `numpy`/`transformers`), but prefers `py -3.12` when `g_env` exists so `Migrate-GinaAI-To-JinkyGenAI.bat` can hardlink shared `torch` files.
  - `scripts/Migrate-GinaAI-To-JinkyGenAI.bat`: Now also writes `JINKY_VOICE_PYTHON` into `.env` alongside `PYTHON_BIN`, `VOICE_GENERATOR_PYTHON`, `MUSIC_STUDIO_PYTHON`, and `GIF_STORY_PYTHON`.
- **Left untouched intentionally:** Isolated incompatible environments (`forge-webui\venv` `torch 2.3.1+cu121`, `ACE-Step-1.5\.venv` `torch 2.7.1+cu128`, `ComfyUI python_embeded` Python 3.13, `GPU Memory Cleaner\.venv` Python 3.14).
- **Validation evidence:** `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS, 25/25 targeted tests PASS (`tests/voice-generator-services.test.ts`, `tests/stream-inject-master.test.ts`, `tests/jinky-music-studio-inventory-adapter.test.ts`). Windows `.bat` runtime execution pending user run.
- **Next step:** Sync changes via the GitHub button and run `Migrate-GinaAI-To-JinkyGenAI.bat` (`D` Dry Run first, then `M` + `Y` + `J` + `Y`).

## 267. All-in-One Migration + Python Space Optimizer (`scripts/Migrate-GinaAI-To-JinkyGenAI.bat`) (v1.6.607, 2027-01-01)

- **Status:** `PREPARED (static review only — Windows execution pending)`
- **Informed by real audit (`python-env-audit.txt`, 2027-01-01):**
  - `C:\Users\ineme\AppData\Local\pip\cache`: **8.63 GB** leftover wheels (safe purge).
  - `C:\Gina_AI\g_env` (`8.61 GB`, Python 3.12.10, `torch 2.6.0+cu124`) & `C:\JinkyGen-AI\triposr-runtime\venv` (`5.08 GB`, Python 3.12.10, `torch 2.6.0+cu124`) share exact `torch`/`torchvision` binaries while differing on `numpy` (`1.26.4` vs `2.5.5`) and `transformers` (`5.17.0` vs `5.27.1`).
  - Kept isolated: `forge-webui\venv` (`torch 2.3.1+cu121`, 101 conflicts), `ACE-Step-1.5\.venv` (`torch 2.7.1+cu128`), `ComfyUI python_embeded` (Python 3.13.14), `GPU Memory Cleaner\.venv` (Python 3.14.6).
- **Upgraded `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` into one combined script:**
  1. Optional purge of `%LOCALAPPDATA%\pip\cache` (**~8.63 GB** immediate win).
  2. Move (`M`) / Copy (`C`) / Dry Run (`D`) of all shared `C:\Gina_AI` folders into `C:\JinkyGen-AI`.
  3. **`g_env` Junction mode (`J`, default):** Moves `g_env` into `C:\JinkyGen-AI\g_env` and creates a 0-byte NTFS junction at `C:\Gina_AI\g_env` so old `pip.exe`/`uvicorn.exe` shims keep working while all 8.61 GB live in `C:\JinkyGen-AI`.
  4. **SHA-256 verified NTFS hardlink dedup (`Y`, default):** Replaces byte-identical files `>= 64 KB` in `triposr-runtime\venv\Lib\site-packages` with atomic NTFS hardlinks to `C:\JinkyGen-AI\g_env\Lib\site-packages` (reclaiming **~4.4+ GB** while preserving TripoSR's `numpy 2.5.5` and `transformers 5.27.1`).
  5. Updates `.env` (including `PYTHON_BIN` pointing compatible Python 3.12 tools to `C:\JinkyGen-AI\g_env\Scripts\python.exe`) and hardcoded runtime `C:\Gina_AI` paths with full backups under `logs\`.
- **Next step:** User runs `C:\JinkyGen-AI\scripts\Migrate-GinaAI-To-JinkyGenAI.bat` with **`D`** (Dry Run) first to confirm exact reclaimable GB, then **`M`** + **`Y`** (pip purge) + **`J`** (`g_env` junction) + **`Y`** (TripoSR hardlinks).

## 266. Read-Only Python / Torch Dependency Audit Script (v1.6.606, 2027-01-01)

- **Status:** `PREPARED (static review only — Windows run pending)`
- **User goal:** Avoid duplicate 8+ GB `site-packages` (e.g., `torch` duplicated between `g_env` and `triposr-runtime\venv`) by consolidating shared packages into one base environment and isolating conflicting versions (like Forge's `numpy<2`).
- **Added:** `scripts/Audit-Python-Envs.bat` (100% read-only; embeds PowerShell, scans `C:\JinkyGen-AI` & `C:\Gina_AI` for all `site-packages`, reports Python minor version, total GB, `torch`/`nvidia` GB, key package versions, pip/HF/torch cache sizes, and compares the two largest environments into **IDENTICAL**, **CONFLICTS**, **ONLY in [B]**, and **ONLY in [A]**). Saves report to `C:\JinkyGen-AI\logs\python-env-audit.txt`.
- **Next step:** User double-clicks `C:\JinkyGen-AI\scripts\Audit-Python-Envs.bat` and pastes back `python-env-audit.txt` so we can design the exact safe consolidation plan (shared base + compat overlay or `uv` hardlinks) using real versions and Python minor compatibility.

## 265. Migration Script Optional Dependency Audit & Coverage (v1.6.605, 2027-01-01)

- **Status:** `PREPARED (static review only — Windows run pending)`
- **Confirmed studio dependency locations:**
  - **StreamInject, Unified AudioDeck, JinkyGen Render Studio, Telemetry/PresentMon, Sensors/Gauges/Vector/Font Studio:** do **NOT** depend on `C:\Gina_AI`. StreamInject & AudioDeck use system `ffmpeg`/`ffprobe` (`FFMPEG_BIN`/`FFPROBE_BIN` or `PATH`) and `storage/` inside `C:\JinkyGen-AI`; Render Studio uses `forge-webui\`; PresentMon lives in `tools\PresentMon\`.
  - **Shared from `C:\Gina_AI`:** `models\llm`, `models\audio`, `tools\llama.cpp`, `ComfyUI_windows_portable`/`ComfyUI`, `third_party\ACE-Step-1.5`, `Start_ComfyUI.bat`, `scripts\Start_ACEStep_Singing_API.bat`, and `g_env`.
- **Script update (`scripts/Migrate-GinaAI-To-JinkyGenAI.bat`):** Added optional checks & `.env` wiring for `models\voice`, `models\tts`, `models\huggingface`, `tools\ffmpeg`/`ffmpeg`, and `third_party\TripoSR`/`TripoSR` if present under `C:\Gina_AI`; removed stale `Rename C:\PanelForge` error text.
- **Note for user:** Moving **`M`** via `robocopy /MOVE` on the same `C:` drive does not require 2× disk space. Keeping `g_env` (`K`) at `C:\Gina_AI\g_env` keeps `pip.exe`/`uvicorn.exe` shims intact while freeing nearly all disk space from the model/ComfyUI folders.

## 264. Update Root Folder Path to `C:\JinkyGen-AI` (v1.6.604, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test / Python py_compile)`
- **User update:** User renamed their local Windows root folder to **`C:\JinkyGen-AI`** (hyphenated, no space — matching `https://github.com/Whippet-UK/JinkyGen-AI`).
- **Changes implemented:**
  - Updated **243 occurrences** of `C:\JinkyGen AI` (including escaped `\\` variants) → **`C:\JinkyGen-AI`** across **127 active files** (source, server, tests, docs, `tools/`, `scripts/`, `Migrate-GinaAI-To-JinkyGenAI.bat`, and all Blender 1-shot asset packs `.py` / `.json` / `manifest.json` / `README.md`).
  - Updated the `g_env` warning inside `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` to drop the obsolete space-in-path wording (while accurately retaining the warning that moving a Python venv breaks `Scripts\*.exe` stubs that embed `C:\Gina_AI`).
  - Preserved `C:\Gina_AI` references, historical changelog/issue/archive entries, and audit snapshots untouched.
- **Validation evidence:**
  - Zero remaining active occurrences of `C:\JinkyGen AI`.
  - `npx tsx --test tests/jinky-game-projects.test.ts tests/jinky-music-studio-inventory-adapter.test.ts tests/tool-armory.test.ts` → **PASS (21/21)**.
  - Python validation: **49/49 `.py` files** compiled cleanly and **53/53 Blender pack `.json` files** parsed & compiled cleanly (`__pycache__` cleaned).
  - `compile_applet` (Vite production build) → **PASS**; `lint_applet` (`tsc --noEmit`) → **PASS**.
  - No dependencies added, removed, or upgraded.
- **Next step:** User runs `C:\JinkyGen-AI\scripts\Migrate-GinaAI-To-JinkyGenAI.bat` (Dry Run **`D`** first, then **`C`** Copy + **`K`** Keep `g_env` recommended) and launches `C:\JinkyGen-AI\Start-JinkyGen-AI.bat`.

## 263. Single-File Gina_AI → JinkyGen AI Migration Script (v1.6.603, 2027-01-01)

- **Status:** `PREPARED (script created, Windows execution pending)` — PowerShell is not installed in this Linux container so Windows runtime testing has NOT been performed yet.
- **Created:** `scripts/Migrate-GinaAI-To-JinkyGenAI.bat` (single self-contained `.bat` embedding a PowerShell payload extracted to `%TEMP%` and deleted on exit).
- **What it covers:** All shared items inspected across `server.ts`, `server/services/*`, `src/utils/videoStudioPresets.ts`, `tools/jinky_voice_chat.py`, and `scripts/Start_ComfyUI_Wan_Reference.bat`: `models\llm`, `models\audio`, `tools\llama.cpp`, `ComfyUI_windows_portable` / `ComfyUI`, `third_party\ACE-Step-1.5`, `Start_ComfyUI.bat`, `scripts\Start_ACEStep_Singing_API.bat`, plus explicit handling for `g_env` (defaults to **Keep** `[K]` at `C:\Gina_AI\g_env` because Python venv `.exe` shims break when moved to a path with spaces).
- **Safety features:** Interactive `[D]` Dry Run (default), `[C]` Copy + update addresses (recommended), `[M]` Move (requires typing `MOVE`, deletes only after `robocopy` exit `< 8`), running-process lock warning (`llama-server`/`python`/`node`), disk free-space check, `Add-Content` logging (avoids `/LOG+:` quoting issues on spaces), backups of every edited file under `logs\gina-migration-backup-<timestamp>\`, and updates `.env` plus hardcoded `C:\Gina_AI` references in explicit runtime text files only (never binaries).
- **Validation:** Static inspection of all `Test-Path`, `robocopy`, and batch-marker lines (fixed two PowerShell `-or` parenthesization bugs and switched `robocopy /LOG+:` to `Add-Content`). No app code changed; no dependencies added.
- **Next step:** User runs `C:\JinkyGen AI\scripts\Migrate-GinaAI-To-JinkyGenAI.bat` choosing **`D`** (Dry Run) first, then **`C`** (Copy) with **`K`** (Keep `g_env`) recommended.

## 262. Complete Remaining Rebrand: Launchers, CI Workflow, Render Studio & Filenames (v1.6.602, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — live Windows double-click check pending user restart.
- **Changes implemented (in-place renames, zero folders moved):**
  - **Renamed 5 files in place:**
    - `Install-PanelForge.bat` → `Install-JinkyGen-AI.bat`
    - `Start-PanelForge.bat` → `Start-JinkyGen-AI.bat`
    - `scripts/fix-panel-forge.bat` → `scripts/fix-jinkygen-ai.bat`
    - `.github/workflows/panelforge-validation.yml` → `.github/workflows/jinkygen-ai-validation.yml`
    - `src/components/vector/PanelForgeRenderStudio.tsx` → `src/components/vector/JinkyGenRenderStudio.tsx`
  - **Updated active brand names & references (42 files + `image-studio-services.ts`):**
    - `Jinkymark Render Studio` → **`JinkyGen Render Studio`** (51 occurrences, including updating `AGENTS.md` product-naming rule).
    - `Start-PanelForge.bat` → `Start-JinkyGen-AI.bat` (35), `Install-PanelForge.bat` → `Install-JinkyGen-AI.bat` (10), `PanelForgeRenderStudio` → `JinkyGenRenderStudio` (7), `panelforge-validation.yml` → `jinkygen-ai-validation.yml` (1), `fix-panel-forge.bat` → `fix-jinkygen-ai.bat` (1), `in the PanelForge folder` → `in the JinkyGen AI folder` (1), remaining `Jinkymark` words (6), and `SaveImage` `filename_prefix` `Jinkymark_ImageStudio` → `JinkyGen_ImageStudio`.
  - **Kept intentionally to avoid breaking user data, platform rules, or history:** `metadata.json` (AI Studio platform lock rule forbids renaming it), `localStorage` keys (`panelforge.*`, preserves saved layouts/bookmarks/tools/chats), `PANELFORGE_*` `.env` vars (keeps existing `.env` working), internal API/bridge symbols (`window.PanelForgeJinky`, `panelforge_*`, `managedByPanelForge`), legacy display window-pin title fallbacks in `server.ts`, `logs/panelforge-debug.log`, `public/assets/aistudio/*.txt`, and historical changelog/issue/archive entries.
- **Validation evidence:**
  - Zero remaining active occurrences of `Jinkymark` (outside `server.ts` window-pin fallback), `Start-PanelForge`, `Install-PanelForge`, `PanelForgeRenderStudio`, `fix-panel-forge`, or `panelforge-validation`.
  - `npx tsx --test` across 8 suites (**88/88 PASS**).
  - `compile_applet` (Vite production build) → **PASS**; `lint_applet` (`tsc --noEmit`) → **PASS**.
  - No dependencies added, removed, or upgraded.
- **Next step:** User double-clicks `C:\JinkyGen AI\Start-JinkyGen-AI.bat` after pulling & renaming the GitHub repo/local folder.

## 261. Rebrand Project to JinkyGen AI (`C:\JinkyGen AI` & `Whippet-UK/JinkyGen-AI`) (v1.6.601, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test / Python py_compile)` — user needs to rename the local folder and GitHub repo externally.
- **Changes implemented (no files moved):**
  - **Root folder paths (125 files, 233 occurrences):** Updated `C:\PanelForge` (and escaped `\\` variants) → `C:\JinkyGen AI` across active source, server, tests, docs, `tools/`, `scripts/`, and all Blender 1-shot asset packs (`.py`, `.json` re-serialized safely, `manifest.json`, `README.md`). Quoted `"C:\JinkyGen AI"` in `cd /d` / copy instructions in `scripts/RESTORE_GIF_STORY_SERVICES.md` and `docs/user-guides/INSTALL.txt`.
  - **GitHub repository URLs (15 files, 117 occurrences):** Updated `Whippet-UK/PanelForge` → `Whippet-UK/JinkyGen-AI` (GitHub does not allow spaces in repository names, so hyphenated `JinkyGen-AI` is required). Updated matching `repo` assertions in `tests/jinky-github-research.test.ts`.
  - **App branding (`PanelForge` / `Jinkymark Studio` → `JinkyGen AI`):** Updated `index.html`, `package.json` (`"name": "jinkygen-ai"`), `README.md`, `AI_START_HERE.md`, `AGENTS.md`, `.github/workflows/panelforge-validation.yml` (`name: JinkyGen AI validation`), `Install-PanelForge.bat`, `Start-PanelForge.bat`, `scripts/restore-server.bat`, `scripts/rebuild-server.bat`, `scripts/fix-panel-forge.bat`, `scripts/audit-licenses.mjs`, `scripts/audit-local-models.mjs`, `src/App.tsx`, `server.ts`, `BridgeWorkspace.tsx`, `JinkyServiceWorkspace.tsx`, `JinkyGameProjectsSection.tsx`, `JinkyCuaPanel.tsx`, `JinkyGitRepositoryPanel.tsx`, `toolArmoryCatalog.ts`, `featureCatalog.ts`, `docs/PROJECT_OVERVIEW.md`, and active docs.
  - **Preserved for compatibility & safety:** Left `localStorage` keys (`panelforge.*`), `.env` variable names (`PANELFORGE_*`), internal API/bridge symbols (`window.PanelForgeJinky`, `panelforge_tools`, `managedByPanelForge`), Blender object/material prefixes, legacy display window-pin title fallbacks (`"Jinkymark Studio Display"` / `"PanelForge Display"` alongside `"JinkyGen AI Display"`), `Jinkymark Render Studio` (SDXL studio rule), `metadata.json` (platform rule), launcher/workflow filenames (`Start-PanelForge.bat`, `Install-PanelForge.bat`, `panelforge-validation.yml`), Windows audit evidence snapshots (`public/assets/aistudio/*.txt`), and historical records untouched.
- **Validation evidence:**
  - `npx tsx --test` across 10 test suites (86 tests total): **84/86 passed** initially, fixed 4 `repo: 'PanelForge'` assertions in `tests/jinky-github-research.test.ts`, re-ran `tests/jinky-github-research.test.ts` → **10/10 PASS** (**86/86 passing**).
  - Python validation: **49/49 `.py` files** compiled cleanly and **53/53 Blender pack `.json` files** parsed & compiled cleanly (`__pycache__` cleaned).
  - `compile_applet` (Vite production build) → **PASS**; `lint_applet` (`tsc --noEmit`) → **PASS**.
  - No dependencies added, removed, or upgraded.
- **Next step for user:** Rename the GitHub repo on github.com from `Whippet-UK/PanelForge` to `Whippet-UK/JinkyGen-AI` (no spaces allowed on GitHub), rename the local folder from `C:\PanelForge` to `C:\JinkyGen AI`, and update `git remote set-url origin https://github.com/Whippet-UK/JinkyGen-AI.git` (note: this container has no `.git` remote access, so GitHub/local folder renames must be done by the user).

## 260. Tool Armory Prerequisites & Common-Fix Hints Across All 51 Tools (v1.6.600, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — live browser visual check pending user refresh.
- **User request:** Ensure hidden prerequisites like enabling Google Cloud APIs (and similar must-know setup checks) are included inside step-by-step setup info across all tools.
- **Changes implemented:**
  - `src/data/toolArmoryCatalog.ts`: Added `gotchas: string[]` to `ToolArmoryEntry` and updated all **51 Tool Armory entries** with explicit prerequisites, API-enablement toggles, OAuth consent checkbox reminders, `.env` restart reminders, vendor-specific traps (Notion `... -> Connections`, Airtable base selection, Slack `/invite` + reinstall, Discord Message Content Intent, Dropbox 4-hour tokens, OpenWeather 2-hour activation delay, Spotify Development Mode allowlist, PayPal/Square/Stripe Sandbox vs Live, Hugging Face gated licence acceptance, loopback-only MCP URL blocking), and local port/flag/VRAM notes.
  - `src/components/jinky/JinkyToolArmoryModal.tsx`: Rendered an amber **"Important checks & common fixes"** section directly beneath Step-by-step setup (and toned the security note card below it to slate/sky for clearer hierarchy).
  - `src/data/featureCatalog.ts`: Synced `jinky-tool-armory` and `jinky-google-workspace` Help Drawer entries with the new `Important checks & common fixes` list, dynamic `Enable API` links, and Google Cloud API enablement prerequisites.
  - `docs/project/PROJECT_FEATURE_CATALOG.md`: Added `v1.6.600` entry summarizing the new setup hints and `v1.6.598`–`v1.6.599` Google Workspace diagnostic links.
  - `tests/tool-armory.test.ts`: Asserted every entry has `gotchas.length >= 1` (each > 15 chars) and every `google-oauth` entry mentions both `enable` and `checkbox`.
- **Validation evidence:**
  - `npx tsx --test tests/tool-armory.test.ts tests/google-workspace-api.test.ts` → **PASS (8/8)**
  - `compile_applet` (Vite production build) → **PASS**
  - `lint_applet` (`tsc --noEmit`) → **PASS**
  - No dependencies added, removed, or upgraded.
- **Next step:** User refreshes **Jinky → Tools** to browse the updated step-by-step guides & **Important checks & common fixes**, and enables Gmail/Drive APIs on Google Cloud project `54791147957` (if not already enabled) before refreshing **Jinky → Workspace**.

## 259. Google Workspace API-Disabled Error Link & Empty-State Fix (v1.6.599, 2027-01-01)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — awaiting user enabling Gmail & Drive APIs in Google Cloud Console project `54791147957`.
- **Evidence from user report:** `v1.6.598` diagnostics revealed Google rejected Gmail with `accessNotConfigured` on Cloud project **`54791147957`** (distinct from `firebase-applet-config.json`'s `176654445906` / `gen-lang-client-0953933539`, which is not in the repo). Also noticed the misleading `"No recent Gmail messages found."` / `"No Google Drive files found."` empty states rendered underneath the API error banner.
- **Changes implemented:**
  - `src/utils/googleWorkspaceApi.ts`: Removed hardcoded `gen-lang-client-0953933539` from `formatWorkspaceErrorInfo()`; added `extractSafeGoogleConsoleUrl()` and dynamic `projectRef` extraction returning `actionUrl` / `actionLabel`.
  - `src/components/jinky/JinkyWorkspaceTabs.tsx` & `src/components/jinky/JinkyGoogleCalendarPanel.tsx`: Added clickable **Enable Gmail API** / **Enable Google Drive API** links inside `403` error banners and suppressed empty-state boxes whenever an error is present across all three tabs.
  - `tests/google-workspace-api.test.ts`: Asserted dynamic extraction of project `54791147957` and `actionUrl` without hardcoding `gen-lang-client-0953933539`.
- **Validation evidence:** `npx tsx --test tests/google-workspace-api.test.ts` PASS (3/3), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.
- **Next step:** User enables **Gmail API** and **Google Drive API** on project **`54791147957`** (or checks why their OAuth client belongs to `54791147957`), waits ~1–3 minutes, and clicks **Refresh** in **Jinky → Workspace**.

## 258. Google Workspace Gmail & Drive 403 Fix / Diagnostics (v1.6.598, 2027-01-01)

- **Status:** `ATTEMPTED FIX — VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — live user re-consent check pending.
- **Symptom reported:** User received `"Gmail access was denied. Disconnect and sign in again to approve Gmail access."` and `"Google Drive access was denied. Disconnect and sign in again to approve Drive access."`
- **Root causes found:**
  1. `src/utils/googleCalendarAuth.ts` reused a static `GoogleAuthProvider` without `prompt: 'consent'` or `include_granted_scopes: 'true'`, so re-signing in after adding Gmail/Drive scopes could skip the permission checkboxes or reuse an older Calendar-only grant.
  2. `src/components/jinky/JinkyWorkspaceTabs.tsx` swallowed Google's actual HTTP `403` error reason/message behind a generic denied message, hiding whether the failure was `insufficientPermissions` (missing checkbox/consent) vs `accessNotConfigured` (API disabled in Cloud project `gen-lang-client-0953933539`).
- **Changes implemented:**
  - `src/utils/googleCalendarAuth.ts`: Added `createGoogleWorkspaceProvider(forceConsent)` setting `include_granted_scopes: 'true'` and `prompt: forceConsent ? 'select_account consent' : 'consent'`.
  - `src/utils/googleWorkspaceApi.ts`: Parsed Google's structured error `reason` (`errors[0].reason` / `details[0].reason` / `status`) onto `GoogleWorkspaceApiError` and added `formatWorkspaceErrorInfo` (distinguishing disabled API vs missing scope vs other 403s).
  - `src/components/jinky/JinkyWorkspaceTabs.tsx` & `src/components/jinky/JinkyGoogleCalendarPanel.tsx`: Displayed the exact Google error detail, added a one-click **Re-approve permissions** button (`forceConsent: true`), handled `403` on Gmail draft saves, and auto-reloaded Gmail/Drive tabs whenever `accessToken` refreshes.
  - `tests/google-workspace-api.test.ts`: Added assertions for `accessNotConfigured` and `ACCESS_TOKEN_SCOPE_INSUFFICIENT` parsing/formatting.
- **Validation evidence:** `npx tsx --test tests/google-workspace-api.test.ts` PASS (3/3), `compile_applet` PASS, `lint_applet` (`tsc --noEmit`) PASS.
- **Next step:** User clicks **Re-approve permissions** (or **Disconnect** → **Sign in with Google**) in **Jinky → Workspace**, checks Gmail & Drive boxes on Google's screen, and reports if any `Google returned:` line appears (e.g., disabled API in Google Cloud Console).

## 257. Tool Armory Database, Help Sync & Clean Document Map (v1.6.597, 2026-12-31)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — live browser visual check pending user restart.
- **Changes implemented:**
  1. **Tool Armory catalog (`src/data/toolArmoryCatalog.ts`):** Added 51 documented tools covering all 25 reference screenshot connectors (`Canva`, `Gmail`, `Google Calendar`, `GitHub`, `Notion`, `Google Sheets`, `Google Drive`, `Google Docs`, `Zapier`, `Figma`, `Webflow`, `Wix`, `Airtable`, `monday.com`, `ClickUp`, `Dropbox`, `Vercel`, `Netlify`, `Cloudinary`, `Linear`, `PayPal`, `Square`, `Stripe`, `Hugging Face`, `Cloudflare Docs`), 15 built-in/local PanelForge tools (`Local GGUF`, `3D Second Brain`, `Blender MCP Bridge`, `SD WebUI Forge`, `ComfyUI`, `Unified AudioDeck`, `Voice Generator`, `Music Studio`, `Couch to Cartel UE 5.9`, `Local Knowledge/RAG + .ics`, `Local DOCX & Invoices`, `StreamInject`, `CUA`, `Local MCP Adapter`, `Local Repair Loop`), and 11 recommended external/creator tools (`Tavily Web Search`, `Slack`, `Discord`, `Trello`, `YouTube Data API`, `OBS Studio`, `Twitch`, `Spotify`, `OpenWeather`, `Home Assistant`, `Brevo Email Marketing`). Every entry has explicit step-by-step setup instructions, server-side env var names, docs links, and truthful security notes.
  2. **Tool Armory modal & workspace integration (`src/components/jinky/JinkyToolArmoryModal.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`):** Dark modal modeled on the attached reference screenshot (`public/assets/aistudio/image_c6633bad.png`) with search bar, category/status filters, truthful status pills (`connected` only when the live Google OAuth token is active in memory, `built-in`, `paused`, `saved`, `setup`), inline step-by-step setup drawer with direct built-in launchers, and **`+ Add your own tool` (any MCP URL)** saved in `localStorage` (`panelforge.toolArmory.custom.v1`) with loopback-only MCP adapter notice. Added **Tools** button in Jinky's toolbar and renamed the `Calendar` button label/tooltip to **Workspace**.
  3. **In-app Help & Product Docs sync (`src/data/featureCatalog.ts`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/PROJECT_OVERVIEW.md`):** Added missing `v1.6.575`–`v1.6.597` entries (Tool Armory, Google Workspace, 3D Second Brain upgrades, Hardware-Aware Local Model Fit & **Use best fit**, Local DOCX multi-line invoices, `.ics` RAG import, Voice STT timeout / TTS echo grace / camera cancel guard, Humour dial, Simulation Shelf/state adapters/action schemas, productivity routing rules). Fixed stray `\n\n` escape on line 1 of `docs/PROJECT_OVERVIEW.md`.
  4. **Obsolete build-request cleanup & clean Document Map:** Removed `docs/history/Build-Jarvis.txt` (raw 193 KB chat/build transcript already consolidated into project records) and `docs/PHASE_23_GIT_DELIVERY_IMPLEMENTATION_PLAN.md` (completed & merged G1–G4 one-off plan with no code/test references). Retained all required build-tracking records, roadmap, changelog, delivery log, issue history, active specs referenced by code/tests (`PHASE_21_*`, `PHASE_23_JINKY_*`, `PHASE_25_*`), product docs, and compliance/licence docs. Rebuilt `docs/README.md`, `docs/project/README.md`, `docs/history/README.md`, and `AI_START_HERE.md` into a single clean Build & Product Document Map.
  5. **Tests (`tests/tool-armory.test.ts`):** Added unit tests covering unique IDs, all 25 screenshot + core PanelForge tools, non-empty setup instructions & security notes, truthful `connected` status gating, search/filter logic, and loopback URL validation.
- **Validation evidence:**
  - `npx tsx --test tests/tool-armory.test.ts tests/google-workspace-api.test.ts tests/jinky-model-fit.test.ts tests/jinky-second-brain.test.ts tests/jinky-tool-planner.test.ts` → **PASS (18/18)**
  - Markdown link check (`README.md`, `AI_START_HERE.md`, `docs/README.md`, `docs/project/README.md`, `docs/history/README.md`) → **PASS (all links OK)**
  - `compile_applet` (Vite production build) → **PASS**
  - `lint_applet` (`tsc --noEmit`) → **PASS** (after aligning `onActivity` tone type to `'normal' | 'success' | 'error'`)
  - No dependencies added, removed, or upgraded.
- **Next step:** User restarts/refreshes to open **Jinky → Tools** (Tool Armory), **Jinky → Workspace** (Calendar/Gmail/Drive), and the updated **Help Drawer**.

## 256. Second Brain #1–#4, Best-Fit Model Button #5 & Google Workspace #6 (v1.6.596, 2026-12-31)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — all 6/6 items implemented; live browser/Windows sign-in and hardware visual checks pending user restart.
- **Changes implemented:**
  1. **Pop-up 3D grid sort & quick filter (`src/components/jinky/secondBrainUiHelpers.tsx`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added `sortAndFilterDrawerItems` (`name`, `size`, `recent` + case-insensitive filter) and wired `Name / Size / Recent` buttons plus an inline filter box directly on the floating pagination bar; kept both the 3D pop-up grid (`drawerGridTargets` / `drawerPageIds`) and Inspector list in sync.
  2. **Live file-edit pulse (`server/services/jinky-second-brain-services.ts`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added bounded symlink-safe, root-contained `GET /api/jinky/second-brain/recent-changes` (`MAX_WATCH_FILES = 600`, `MAX_WATCH_DEPTH = 6`) polled every 6s (pauses when tab is hidden) with a **Live watch / Paused** toggle and ~4.5s pulsing cyan halo/scale boost on newly edited 3D file nodes.
  3. **Duplicate & giant-model finder (`src/components/jinky/secondBrainUiHelpers.tsx`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added `findDuplicateAndLargeFiles` and a collapsible **Storage & Duplicates** sidebar card ranking exact `(lowercase name + sizeBytes)` duplicates (with wasted byte total) and largest files (`.gguf` / `.safetensors` / media); clicking any row focuses that node.
  4. **Reveal in Explorer & studio hand-off hints (`server/services/jinky-second-brain-services.ts`, `src/components/jinky/secondBrainUiHelpers.tsx`, `src/components/jinky/JinkySecondBrainView.tsx`):** Added local-only `POST /api/jinky/second-brain/reveal` (`execFile`, root-contained, sensitive files blocked) with a **Reveal** button beside **Copy** in the Inspector, inline confirmation/error feedback, and `getStudioHandoffForFile` **Use in \<Studio\>** hints for model, image, audio, video/GIF, 3D, and `.ics` files.
  5. **One-click "Use best fit" model button (`src/utils/jinkyModelFit.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`):** Added `pickBestFitLocalModel` preferring the best VRAM-fitting quant (dropping to free-VRAM fit when VRAM is busy, or smallest partial offload when none fits) and exposed a **Use best fit: \<fileName\>** button inside Jinky's Local GGUF Model Selector Hardware Fit strip when Jinky is stopped.
  6. **Google Calendar, Gmail & Drive (`src/utils/googleCalendarAuth.ts`, `src/utils/googleWorkspaceApi.ts`, `src/components/jinky/JinkyWorkspaceTabs.tsx`, `src/components/jinky/JinkyGoogleCalendarPanel.tsx`):** Enabled Workspace OAuth (`gen-lang-client-0953933539`) after user confirmation with `calendar.events`, `gmail.readonly`, `gmail.compose`, and `drive.readonly` (in-memory token only). Upgraded the panel to **Google Workspace** with **Calendar | Gmail | Drive** tabs: inbox search + draft creation (explicit confirmation, never auto-sends) and Drive file search/open links, plus `401` expiry and `403` permission recovery.
- **Validation evidence:**
  - `npx tsx --test tests/google-workspace-api.test.ts tests/jinky-model-fit.test.ts tests/jinky-second-brain.test.ts` → **PASS (9/9)**
  - `compile_applet` (Vite production build) → **PASS**
  - `lint_applet` (`tsc --noEmit`) → **PASS** (after typing Gmail message fetch map callback as `Promise<GmailMessageSummary | null>`)
  - No dependencies added, removed, or upgraded.
- **Next step:** User restarts/refreshes to visually check the Second Brain upgrades, **Use best fit** button on RTX 3070 Ti, and sign in once to test live Google Calendar, Gmail, and Drive tabs.

## 255. VID-14 Hardware-Aware Local Model Fit & Crosswalk Sync (v1.6.595, 2026-12-31)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — Windows GPU visual check pending user restart.
- **Changes implemented:**
  1. **`src/utils/jinkyModelFit.ts` (new):** Pure helper extracting GGUF quantisation tags (`parseGgufQuantTag`, including full K-quant suffixes like `Q4_K_M`), explaining speed/memory vs quality trade-offs (`describeGgufQuantTradeoff`), and truthfully comparing measured `modelSizeBytes` + 1.5 GiB headroom against measured RAM and (when available) `nvidia-smi` VRAM (`assessLocalModelFit` → `Fits VRAM`, `Fits VRAM (busy)`, `Partial offload`, `Fits RAM (no GPU info)`, `Exceeds RAM`, or `Size unknown` / `Hardware unavailable`).
  2. **`server.ts` (`/api/jinky/status`):** Added 10s-cached read-only `getJinkyHardwareFitSnapshot()` reusing `probeJinkyNvidiaGpu()` + `os.totalmem()/freemem()`, attached as `hardwareFit` on status responses.
  3. **`src/components/jinky/JinkyServiceWorkspace.tsx`:** Appended fit badges to Local GGUF Model Selector `<option>` items and added a compact **Hardware fit** panel beneath the selected model showing measured fit, quant tag, headroom note, and context/vision projector disclaimer.
  4. **`tests/jinky-model-fit.test.ts` (new):** Unit tests covering quant parsing, trade-off text, VRAM fit, busy VRAM, partial offload, exceeds RAM, no-GPU fallback, missing size, and exact boundary behavior.
  5. **`docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`:** Synced stale rows (`VID-02`, `VID-09`, `VID-11`, `VID-12`, `VID-14`) and `VID-13` routing status to match verified code and test evidence while keeping real Windows/device/OAuth acceptance clearly marked pending.
- **Validation evidence:**
  - `npx tsx --test tests/jinky-model-fit.test.ts tests/jinky-hardware-profile.test.ts` → **PASS (7/7)**
  - `compile_applet` (Vite production build) → **PASS**
  - `lint_applet` (`tsc --noEmit`) → **PASS**
  - Python check run earlier in turn: `gif_ffmpeg_engine_test.py` passed (`9 ok, 1 Windows skip`); `voice_generator_backend_test.py` had 3 errors solely because `numpy` is not installed in the Linux container (`4 ok`).
- **Remaining work (requires live Windows PC, real user accounts, or hardware — cannot be completed inside this Linux container):**
  1. Push & restart PanelForge on Windows (`C:\PanelForge`).
  2. Visual & live interaction checks: 3D Second Brain pop-up grid/particles/bloom, Hardware Fit badge on RTX 3070 Ti, local Faster-Whisper STT / Kokoro TTS / echo grace, camera & screen share, voice-directed GGUF switch, DOCX invoice opened in Word/LibreOffice, Music Studio worker launch.
  3. External integrations (only if you want them connected): live Google Calendar / Gmail / Drive OAuth (not just `.ics` snapshots).
  4. Studio/engine Windows acceptance: C2C UE 5.9 **Build PBR Map** / `.exe`, Video Studio ComfyUI/Wan renders, Voice Generator Bark/XTTS, Unified AudioDeck, StreamInject FFmpeg Fontconfig render, and real CUA desktop workflow.
  5. Optional repo/licence audit pass (`scripts/audit-licenses.mjs` / `MODEL_AND_ENGINE_LICENSES.md`).
- **In progress:** None. All code-side tasks in this session are complete and verified.

## 254. Full-Suite Test Fixes, Music Worker Path & Dead Code Cleanup (v1.6.594, 2026-12-31)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — full **790/790** Node/TS test suite passing.
- **Fixes implemented:**
  1. **`src/utils/jinky-direct-job-routing.ts` (two real routing bugs caught by full test run):**
     - Read-only `what` / `when` queries against calendar/event/meeting/appointment/reminder/todo/email resources (e.g., `"What's on my calendar tomorrow?"`, `"When is my next project meeting?"`) now route to `task-plan` (`readOnly: true`) instead of being suppressed by `isInstructionalQuestion`, while pure `how`/`why`/`where`/`explain`/`what happens if` questions remain `chat`.
     - Added `set|remind` to the `readOnlyIntent` write-verb exclusion regex so `"Set a reminder to review the release notes tomorrow."` properly requires approval (`requiresApproval: true`, `readOnly: false`) instead of being misclassified as read-only.
  2. **`server/services/music-studio-services.ts` (real worker path bug):** Added `resolveMusicWorkerPath()` checking `server/services/music-studio-engine.py` first and falling back to the repo root `music-studio-engine.py`, and set worker `cwd` to `path.dirname(worker)`.
  3. **`tests/gif-maker-asset-registration.test.ts` (cross-platform assertion):** Changed expected `filePath` assertion from `path.join(...)` to `path.resolve(...)` to match `server/services/gif-maker-asset-registration.ts` on both Linux and Windows.
  4. **`src/components/jinky/JinkySecondBrainView.tsx`:** Removed unused `innerCardTargets` array and unreachable `activeInner` filter block left over after `v1.6.593` moved open-folder selection to the floating 3D grid.
- **Validation evidence:**
  - Previously unexecuted tests from `v1.6.562`–`v1.6.591` (`jinky-docx-generator`, `jinky-local-rag`, `jinky-tts-echo`, `jinky-voice-stt`, `jinky-code-preview`, `jinky-simulation-shelf`, `jinky-response-style`, `jinky-office-extraction`, `jinky-second-brain`): **89/89 PASS**.
  - Full Node/TS suite (`tests/*.test.ts tests/cua/*.test.ts`): **789/790 passed** before final 1-line `set|remind` fix; **18/18 passed** on re-run of both fixed files (`jinky-direct-job-routing.test.ts`, `gif-maker-asset-registration.test.ts`) → **790/790 passing**.
  - `compile_applet` (Vite production build) → **PASS**.
  - `lint_applet` (`tsc --noEmit`) → **PASS**.
- **In progress:** None. Ready for user to push/restart and visually verify.
- **Exact next step:** Push/pull into `C:\PanelForge`, restart PanelForge, and complete live Windows/browser acceptance (3D Second Brain pop-up grid, particles & bloom; local TTS/STT, camera/screen share, DOCX Word/LibreOffice open, C2C UE 5.9 map build).

## 253. Second Brain 3D Pop-Up Grid Drawer, Particle Squares & Bloom Fix (v1.6.593, 2026-12-31)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — user browser visual confirmation pending.
- **User issue from screenshot (`public/assets/aistudio/image_c67a674e.png`):**
  1. Selecting a large folder like `tests` (122 files) stacked overlapping inner cards right inside the folder behind the giant `"tests"` white label, making files cramped and hard to click.
  2. `THREE.Points` without circular textures rendered as solid bright red square blocks (`flowPoints`) and white square dots (`starPoints`).
  3. `UnrealBloomPass` threshold (`0.42`) blew out the white `"tests"` hub label and overlapping cards into a blurry glare.
- **Changes implemented (`src/components/jinky/JinkySecondBrainView.tsx`):**
  1. **Floating rows × columns 3D grid drawer:** Opening a folder smoothly pops its actual child file/folder nodes above the folder into a camera-facing rows × columns grid (up to 6 columns wide, `DRAWER_PAGE_SIZE = 24`, `DRAWER_COL_STEP = 2.65`, `DRAWER_ROW_STEP = 1.95`) with a floating `◀ Prev  X / Y  Next ▶` & `Close grid` pagination bar and camera auto-framing (`focusNode(nodeId, count)`). Suppresses duplicate white hub/card labels and crossing `'contains'` lasers for the open folder, dims off-page children (`0.14`), tucks decorative inner pocket tabs down, and routes clicks directly to the real child cards.
  2. **Searchable Inspector folder list:** Added a **Pop open grid / Close grid** toggle and a searchable **`Items in folder`** scrollable list (`drawerFilter`) inside the Inspector when a folder is open.
  3. **Round soft particles:** Reused `hologramAssets.glowTexture` (radial gradient fading to transparent edge) on both `starPoints` (`size: 2.1`) and `flowPoints` (`size: 1.45`) with `alphaTest: 0.01` and `THREE.AdditiveBlending`, eliminating square blocks.
  4. **Balanced bloom glare:** Tuned `UnrealBloomPass` to `threshold: 0.78`, `radius: 0.26`, and `strength: Math.min(0.42, 0.26 * glow)` (at init and in `updateVisualStyles()`).
- **In progress:** None.
- **Not changed / deferred:** No dependencies added or removed. Prior verified `v1.6.592` modules untouched.
- **Validation evidence:**
  - `npx tsx --test tests/jinky-second-brain.test.ts` → **PASS (1/1)**
  - `compile_applet` (Vite production build) → **PASS**
  - `lint_applet` (`tsc --noEmit`) → **PASS**
  - Visual browser check after refresh: pending user confirmation.
- **Exact next step:** Refresh the applet, click the `tests` folder to inspect the popped-up rows × columns 3D grid, Prev/Next pagination, searchable Inspector list, round glowing particles, and sharper labels; report any remaining visual tweaks.

## 252. Second Brain Full Upgrade, Resume-Safety Rules & Docs Tidy (v1.6.592, 2026-12-31)

- **Status:** `COMPLETED & VERIFIED (Linux runtime / TypeScript / Vite / node:test)` — live hardware GPU bloom & Windows browser visual check pending user confirmation.
- **Last completed prior batch (same session):** 3D Brain refactored from spheres to procedural translucent holographic accordion folders & glass data cards (thicker monoliths for `.gguf` / `.safetensors`), two-layer pathlines (`0.25` inactive / `1.0` active + glowing tubes), hover 15° cover tilt, click Z-slide & card fan-out, and Neon Customizer (`#FF0000` / `#FF0000` / `#F79C5F`, 30% glass, 75% glow, 5 presets).
- **Done in this batch (`v1.6.592`):**
  - **Rules & live resume checkpoint:** Added project-wide **Live mid-task resume checkpoint (free-plan / interruption safety)** and **root document placement** rules to `AGENTS.md`.
  - **All 6 Second Brain improvements implemented:**
    1. **Clickable accordion inner cards:** Added mini `CanvasTexture` labels and individual hitboxes on fanned child file cards inside open folder drawers (`secondBrainHologram.ts`); raycasting prioritizes inner cards of open folders so clicking a file inside an open drawer inspects it directly (`JinkySecondBrainView.tsx`).
    2. **Persistent preferences & named bookmarks:** Added `localStorage` persistence (`panelforge.secondBrain.prefs.v1`, `panelforge.secondBrain.bookmarks.v1`) for Neon theme, preset, color mode, layout mode, display toggles, bloom, isolate branch, hidden edge kinds, last root path, and up to 12 save/load/delete bookmarks (`secondBrainUiHelpers.tsx`, `JinkySecondBrainView.tsx`).
    3. **Real neon bloom, layout modes & disk size heatmap:** Added hardware-GPU `EffectComposer` + half-res `UnrealBloomPass` + `OutputPass` (bypassed directly to `renderer.render` + `afterDraw` on `isSoftwareGl`) with a **Neon bloom** toggle; added **Tree shelves** (`buildHierarchicalBrainLayout`) vs **Force layout** toggle; added 3-way color mode (**Neon**, **Links**, **Size** via `computeFolderRecursiveSizes`).
    4. **Navigation for big drives:** Added clickable **breadcrumb trail** under the top pill bar, **Dive in** folder re-root button, **Isolate branch** toggle, and right-sidebar **Edges** filter toggles (`contains`, `wikilink`, `import`, `tag`) with live counts.
    5. **Richer previews & Jinky integration:** Added dependency-free safe JSX Markdown renderer (`SafeMarkdownPreview`, zero `dangerouslySetInnerHTML`) with Raw/Rendered toggle, inline image/audio/video preview via safe `GET /api/jinky/second-brain/media` (`nosniff`, MIME allowlist, root containment, sensitivity block), **Copy path** button, **Ask Jinky** folder summary inventory button, full-text **Content** search (`POST /api/jinky/second-brain/search` with line numbers & snippets), Python relative import & C++ local `#include` parsing, and `MAX_PARSED_FILES` raised from `220` to `450`.
    6. **Live activity awareness:** Added scan-to-scan `path -> modifiedAt` diffing (`changedPaths`), 24h recent highlighting (`isRecentlyModified`) with crisp `#38bdf8` rim tint in 3D, and a **Recent / Changed** quick-jump list in the left sidebar.
  - **Root documents tidied** (verified zero runtime/code references):
    - `Build-Jarvis.txt` → `docs/history/Build-Jarvis.txt`
    - `INTEGRATION_NOTES.md` → `docs/reference/WIREFRAME_AVATAR_INTEGRATION_NOTES.md`
    - `jinky_wireframe.png` → `docs/reference/jinky_wireframe.png`
    - Linked moved files in `docs/history/README.md` and `docs/reference/README.md`.
    - Left `docs/PHASE_*.md` in place because `AI_START_HERE.md` and `docs/README.md` link to them directly.
  - **Tests extended:** `tests/jinky-second-brain.test.ts` updated for Python/C++ imports, `/search` (match + line number + `.env` block), `/media` (PNG `nosniff`, 415 unsupported, 403 outside root), `buildHierarchicalBrainLayout`, and `computeFolderRecursiveSizes`.
- **In progress:** None.
- **Not changed / deferred:** No dependencies added or removed. No unrelated modules modified.
- **Validation evidence:**
  - `npx tsx --test tests/jinky-second-brain.test.ts` → **PASS (1/1)**
  - `compile_applet` (Vite production build) → **PASS**
  - `lint_applet` (`tsc --noEmit`) → **PASS**
  - Visual WebGL GPU bloom & Windows browser interaction: not yet user-confirmed.
- **Exact next step:** User visual acceptance of the upgraded 3D Second Brain (accordion card clicking, bloom glow, Tree/Force/Size modes, Markdown/media preview, Content search, bookmarks, and Recent/Changed list).

## 251. Live invoice totals preview and export validation (v1.6.591, 2026-12-31)

- Added a live subtotal, tax and total-due preview to the invoice form, reflecting line edits and selected currency.
- Export remains disabled until every line has a description, finite positive quantity and finite non-negative price, and tax percentage is within 0–100.
- **Validation:** GitHub source read-back only; no browser runtime, tests, TypeScript or production build run. Previous environment limitation (no local GitHub checkout) remains. Do not wait on Windows CI.

## 250. Expand editable invoices to multiple lines with tax calculations (v1.6.590, 2026-12-31)

- Extended `DocxInvoiceInput` with `lineItems`, `taxRatePercent` and `paymentDetails`. The prior one-line `description/quantity/unitPrice` input remains supported for compatibility.
- Invoice generation now supports 1–40 rows, per-row amounts, rounded subtotal, optional manually entered tax and total due, plus optional payment details and notes. Added bounds/validation for line count, descriptions, quantities, prices, tax rate and numeric overflow.
- Updated the Local Knowledge invoice UI with add/remove line controls, tax percentage and payment details. Invoice remains local-only; no upload or send action.
- Added tests for multiple rows, 20% tax arithmetic, payment details, invalid tax rates, excessive lines and overflow.
- **Validation:** GitHub source read-back only. No focused test, TypeScript check, production build, browser interaction or Word/LibreOffice open/render was run. The current environment cannot obtain a local checkout; do not wait for Windows CI.
- **Next:** execute `npm run test:jinky-docx-generator`, `npm run lint` and `npm run build` in a runnable checkout; verify generated DOCX in Word and LibreOffice. Remaining invoice work includes jurisdiction-aware tax handling, legally required fields, numbering and templates. Live secure Google Calendar OAuth/API remains outstanding; .ics remains static import. Continue Jarvis camera/screen/voice/Computer Use and simulation end-to-end acceptance.

## 249. Generate editable DOCX documents and invoices locally (v1.6.589, 2026-12-31)

- Added `src/utils/jinkyDocxGenerator.ts`, a dependency-free DOCX package writer using ZIP stored entries, CRC32, Office Open XML document/styles/relationship parts and XML escaping.
- Added local UI to Jinky's existing local knowledge panel: freeform title/body DOCX export and basic invoice export (invoice number, seller, customer, issue/due dates, one line item, quantity, unit price, currency, calculated subtotal/total and notes). No external upload or delivery occurs.
- Added `tests/jinky-docx-generator.test.ts` and `npm run test:jinky-docx-generator`; tests inspect ZIP local/central directory structure, required Office Open XML parts, XML escaping, invoice totals and invalid inputs. Execution/build/Office-application acceptance remain pending.
- Invoice output is a starting template, not an accounting product: VAT/tax, payment instructions, legally required details, sequential numbering and delivery are not handled. Verify before issuing.
- **Validation:** GitHub source read-back only. No tests, TypeScript, production build, browser download or real Word/LibreOffice open/render has been run.
- **Next:** run the focused test and existing Office extraction tests, then TypeScript/build in a local checkout; verify in Word and LibreOffice. Improve invoice lines/tax/templates only after the basic package is validated. Live authenticated Google Calendar integration remains outstanding; .ics remains a static import. Continue remaining JARVIS video crosswalk items and runtime acceptance. Do not wait on Windows CI.

## 248. Import exported calendar snapshots into local Jinky knowledge (v1.6.588, 2026-12-31)

- Extended the local RAG filename allowlist to include .ics.
- Added convertIcsCalendarToText: unfolds RFC-style folded lines, decodes common escaped text, extracts VEVENT summaries, start/end timestamps, locations, descriptions, organisers and recurrence-rule metadata. Labels the output as an exported snapshot, not live data.
- Wired the local RAG file importer to convert .ics before indexing. Added tests for extraction, escaped text, folded lines, malformed/empty calendars and extension acceptance.
- Validation: GitHub source read-back only. No tests, typecheck, build, browser import or retrieval acceptance executed.
- Next: add a real authenticated Google Calendar read-only path only if the target desktop app has a supported OAuth/token handoff; keep all event writes behind explicit confirmation. Then implement editable document/invoice output and validate actual Office compatibility. Also run the focused local-RAG test suite, npm run lint and npm run build in a runnable checkout. Do not wait on Windows CI.

## 247. Keep STT timeout active through response parsing (v1.6.585, 2026-12-31)

- Corrected the v1.6.584 timeout scope: `fetch()` can resolve after headers while `response.json()` is still pending. The 60-second timer now remains active until the response body is consumed and parsed.
- The same abort controller covers both operations; timer cleanup remains guaranteed in `finally`.
- **Validation:** source/doc writes only; no tests, typecheck, build, browser or microphone/sidecar acceptance.
- **Next:** verify under an intentionally delayed local STT response that capture returns to listening after timeout.

## 246. Bound local STT request duration (v1.6.584, 2026-12-31)

- Added `JINKY_STT_REQUEST_TIMEOUT_MS = 60_000` to `src/utils/jinkyVoice.ts`. Local speech recognition requests now abort after 60 seconds instead of leaving the capture controller stuck in `transcribing`.
- Timeout receives a clear recoverable Faster-Whisper response message. The timeout is cleared on either fetch success or failure. Explicit stop/unmount still aborts the active request without showing an error.
- Added timeout-constant test source to `tests/jinky-tts-echo.test.ts`.
- **Validation:** source/doc writes only; no tests, typecheck, build, browser or microphone/sidecar acceptance.
- **Next:** verify real local transcription duration on the target machine and tune only from observed latency.

## 245. Apply TTS echo grace to delayed STT results (v1.6.583, 2026-12-31)

- Found that the v1.6.582 grace window was not reached after playback: the workspace guarded the detector with `voiceSpeakingRef.current`, which is false during the post-playback interval.
- Removed the redundant speaking-only gate. Every non-explicit-stop/clear transcript now passes through the helper, which checks whether playback or the six-second grace interval is active before matching. Explicit stop/clear commands remain actionable.
- **Validation:** source read-back only; no tests, typecheck, build, browser or microphone/TTS runtime acceptance.
- **Next:** test delayed Whisper results after Kokoro playback and confirm genuine speech still interrupts normally.

## 244. Delayed TTS echo transcription race (v1.6.582, 2026-12-31)

- The microphone's VAD/Whisper request can complete after Kokoro playback reports that it has stopped. Clearing the echo history at that instant left delayed transcripts unfiltered and could cause Jinky to interrupt itself.
- Added `JINKY_TTS_ECHO_GRACE_MS` (6 seconds) and `isJinkyTtsEchoWindowActive`. The workspace retains recent bounded spoken text through that post-playback window; expiry is enforced when a transcript arrives. Explicit cancellation and playback errors clear both history and grace state immediately.
- Extended `tests/jinky-tts-echo.test.ts` with deterministic window-boundary and cancellation cases.
- **Validation:** source/doc writes only; no tests, typecheck, build, browser or physical microphone/TTS acceptance performed.
- **Next:** verify delayed STT results no longer cause self-interruption and that genuine speech still interrupts during playback and after it.

## 243. TTS echo matcher correctness correction (v1.6.581, 2026-12-31)

- Found and fixed doubled backslashes in the component-local TTS echo regexes. The intended Unicode property matching and whitespace normalization were not being applied as intended.
- Extracted `isLikelyJinkyTtsEcho(transcript, spokenTexts)` into `src/utils/jinkyVoice.ts` and wired the existing microphone transcript path to the pure helper. Matching is case-insensitive, punctuation/whitespace-normalized, Unicode-aware, ordered for partial word sequences, and retains the conservative three-word threshold for sequence matching.
- Added `tests/jinky-tts-echo.test.ts` covering exact/punctuated/Unicode/partial/reordered/short utterances and empty history.
- **Validation:** source/doc writes only; no tests, typecheck, build, browser or physical microphone/TTS acceptance performed.
- **Next:** execute the focused tests and verify Jinky's own voice no longer interrupts itself while real user speech still interrupts.

## 242. Cancel pending camera and screen permission requests (v1.6.580, 2026-12-31)

- Added `cameraPendingSource` state and a visible pending indicator for browser camera and screen-share permission prompts.
- Added a Cancel request action that invalidates the request generation, clears pending UI and records cancellation accurately. A native browser permission prompt may remain visible, but any stream returned after cancellation is stopped before it can become active.
- Prevents duplicate Camera/Share screen clicks while a permission request is pending.
- **Validation:** source/doc writes only; no tests, typecheck, build or browser/device acceptance performed.
- **Next:** verify permission cancellation and late grant behavior in the target browser, along with rapid source switching and track-ended cleanup.

## 241. Strict STT MIME metadata typing (v1.6.579, 2026-12-31)

- Corrected the v1.6.577 STT validator so only absent/null MIME metadata defaults to WAV; object/number/other non-string values are rejected with 415.
- Added regression-test source for an object-valued MIME field.
- **Validation:** GitHub source/doc writes only; no tests, typecheck, build or microphone runtime acceptance performed.
- **Next:** execute the focused STT tests and verify the local sidecar/browser microphone flow on Windows.

## 240. Camera and screen-share lifecycle race correction (v1.6.578, 2026-12-31)

- Added `cameraRequestIdRef` to invalidate late `getUserMedia`/`getDisplayMedia` results after Stop, a newer source request or unmount.
- New streams are accepted only for the latest request. Late streams have all tracks stopped. Track-ended callbacks compare against `cameraStreamRef.current` before clearing UI, so an old stream cannot tear down a newer one.
- Replacing a source stops the prior stream. Unmount invalidates pending permission requests and stops the active stream. Existing explicit permission and snapshot-only behavior is preserved.
- **Validation:** source/doc writes only; no tests, typecheck, build or browser/device acceptance performed.
- **Next:** verify camera and screen share on the target browser/device, including stop-during-permission, rapid source switching and OS-level share termination.

## 239. Local microphone transcription ingress hardening (v1.6.577, 2026-12-31)

- Added `validateJinkySttAudioPayload` in `src/utils/jinkyVoice.ts`: requires non-empty canonical base64, limits encoded audio to 8 MiB, accepts `audio/wav` and `audio/x-wav`, and forwards canonical `audio/wav`.
- `/api/jinky/stt` now validates the payload and checks decoded RIFF/WAVE header bytes before forwarding it to the local voice sidecar. Invalid payloads return 400, unsupported MIME returns 415, and over-limit audio returns 413.
- Added `tests/jinky-voice-stt.test.ts` source. No dependencies changed.
- **Validation:** GitHub source/doc writes only. Tests, typecheck, build, browser capture and actual Windows Faster-Whisper acceptance were not run.
- **Next:** verify the local voice sidecar accepts the WAV contract on the user's machine; continue with browser/runtime acceptance and remaining JARVIS parity.

## 238. Humour preference persistence correction (v1.6.576, 2026-12-31)

- Fixed the React preferences effect dependency list: `humourLevel` is now included alongside `responseStyle` and other persisted settings, ensuring changing the selector triggers local preference storage.
- **Validation:** source/doc writes only; no tests, typecheck, build or browser acceptance performed.
- **Next:** run focused response-style tests and verify preference persistence/reload in the browser; continue remaining Jarvis parity and Windows acceptance.

## 237. Adjustable Jinky conversational character (v1.6.575, 2026-12-31)

- Added a persisted Humour selector to the existing Jinky workspace: Off, Subtle wit and Playful. It is not a separate assistant/persona mode.
- The local server sanitizes the setting and appends a bounded directive. Wit must remain natural and optional; high-stakes, distressing and safety-related topics remain serious. Accuracy, empathy, truthfulness and approval boundaries take priority.
- Added unit test source for value sanitization and directive constraints. No dependencies changed.
- **Validation:** GitHub source/doc writes only; tests, typecheck, build and browser runtime not executed.
- **Next:** focused response-style tests and UI/server acceptance when a runnable environment is available; then continue outstanding Jarvis parity, connected workflows and local Windows acceptance.

## 236. Nested simulation schema definition validation (v1.6.574, 2026-12-31)

- Extended the shared action catalogue sanitizer to recursively validate the supported schema grammar. Every property/item must declare a supported type; required keys must exist in declared properties; property/enum counts and nesting are bounded; numeric/string ranges must be valid; unsupported keywords and type/constraint combinations are rejected.
- `validateJinkySimulationActionArguments` also refuses malformed schema definitions rather than interpreting a partial subset.
- Added regression cases for malformed nested property schemas, unknown required keys, inverted numeric ranges and unsupported keywords.
- No dependencies changed. **Validation:** GitHub source/doc writes only; tests, typecheck, build and browser runtime not executed.
- **Next:** run focused action bridge/catalogue tests and TypeScript/build checks when a runnable project environment is available; then complete browser save/reopen/restore/action acceptance.

## 235. Simulation action catalogue boundary consistency (v1.6.573, 2026-12-31)

- Added `sanitizeJinkySimulationActionCatalog` in `src/utils/jinkySimulationActions.ts` and reused it at both the preview iframe message boundary and server chat request boundary.
- It rejects non-list payloads, >20 actions, invalid/duplicate IDs, blank or >120-character descriptions, non-object/oversized schemas and total catalogues >4,000 serialized characters. Valid descriptions are trimmed. This prevents the preview and model context from silently seeing different allowlists.
- Added regression cases for valid normalization, malformed payloads, duplicate IDs, invalid/oversized schemas, count cap and blank descriptions.
- No dependencies changed. **Validation:** GitHub source/doc writes only; tests, typecheck, build and browser runtime not executed.
- **Next:** execute the focused bridge/catalogue tests and TypeScript/build checks in a runnable project environment; then complete real browser save/reopen/restore/action acceptance. Continue the Jarvis parity backlog after that.

## 234. Generated preview schema syntax correction (v1.6.572, 2026-12-31)

- Corrected the object-root schema check in the injected iframe bridge to valid plain JavaScript; the previous TypeScript assertion was invalid in the generated script.
- Existing VM regression harness covers shim execution and schema registration, but has not been executed.
- **Validation:** GitHub source/doc writes only; no tests, typecheck, build or browser acceptance performed.
- **Next:** run the focused Jinky preview bridge tests and project typecheck/build when execution is available, then validate schema-valid and invalid actions in a real browser.

## 233. Simulation schema envelope hardening (v1.6.571, 2026-12-31)

- Requires `type: object` on registered argument schemas; safely bounds child-side JSON metadata and validates the root type again at server ingress.
- Fixed the preview bridge source assertion for the fourth optional registration argument and added malformed/oversized registration regression cases.
- Updated feature catalogue and Jinky video feature crosswalk to describe schema-aware proposal validation and its pending acceptance status.
- **Validation:** GitHub writes only. No tests/typecheck/build/browser runtime performed.
- **Next:** focused regression execution, typecheck/build and real browser acceptance of schema-valid/invalid actions, then continue remaining Jarvis parity and local Windows acceptance.

## 232. Simulation action schema enforcement (v1.6.570, 2026-12-31)

- Added `validateJinkySimulationActionArguments` in `src/utils/jinkySimulationActions.ts` for JSON Schema-style validation: required fields, object/array/primitive types, enums, numeric/string bounds, nested items/properties and `additionalProperties: false`.
- Preview rejects invalid Jinky proposals before loading them and revalidates edited JSON immediately before posting a command. Schema-less legacy actions remain compatible; each handler must still validate its own arguments.
- Added regression cases for required values, integer/range, enum, unexpected fields and schema-less compatibility.
- **Validation:** GitHub source/document writes only; tests, typecheck, build and browser runtime not executed.
- **Exact next action:** inspect utility and preview wiring for TypeScript/runtime issues, then perform focused test/build and browser acceptance when a runnable project environment is available. Continue remaining Jinky Jarvis parity and Windows acceptance rather than reopening completed build phases.

## 231. Typed simulation action contracts (v1.6.569, 2026-12-31)

- Extended `window.PanelForgeJinky.registerAction(id, description, handler, argumentSchema?)` with optional JSON Schema-style argument metadata, capped at 2,000 serialized characters.
- Preview publishes, filters and displays schemas; workspace carries them to `/api/jinky/chat`; server validates the envelope and tells Jinky to ground proposals in declared fields/constraints without inventing missing constraints.
- Existing three-argument registrations remain compatible. Explicit Send approved action control remains unchanged.
- Updated `tests/jinky-code-preview.test.ts` VM test to assert schema publication.
- **Validation:** source/doc writes only. Tests, typecheck, build and browser runtime were not run. Inspect TS typing in the action filtering pipeline and run focused tests when a project execution environment is available.

## 230. Deterministic generated-simulation restore lifecycle (v1.6.568, 2026-12-31)

- Repository: `Whippet-UK/PanelForge`, branch `main`.
- Updated `server.ts` Jinky generation instructions to require one authoritative state object, early adapter registration, fresh durable snapshots, strict validation of restored fields/ranges, deterministic application followed by render/report, and visible restore feedback.
- Explicitly excludes transient timers, DOM nodes and derived state; restore callbacks must not replay counters/events or cause external effects.
- Added a regression assertion to `tests/jinky-code-preview.test.ts`.
- **Validation:** source and records committed through GitHub. Tests, TypeScript, build and browser runtime were not executed. Do not claim the tests pass or that generated models universally comply.
- **Exact next action:** run `npm run test:jinky-code-preview`, then focused shelf tests and project typecheck/build; browser-test a generated stateful simulation through save, reload, restore and action-driven updates.

## 229. Executable Jinky simulation bridge regression harness (v1.6.567, 2026-12-31)

- Repository: `Whippet-UK/PanelForge`, branch `main`.
- Commits: bridge VM test implementation `355bfe4a3c86a10c5f529105ccbb610e0d7fda2e`; typing/cross-realm assertion correction `a51b5421c2ddcfcf927833962a3c361b19efc995`; shim extraction regex correction `a7512e99f17aa582c91408771da337fb7c3d4dcd`.
- Changed `tests/jinky-code-preview.test.ts`: added a dependency-free Node `vm` harness that executes the actual injected preview shim against a controlled parent-window message bridge.
- Added protocol lifecycle tests for state adapter registration, save response, restore response, state telemetry after an allowlisted action, action result delivery, queued restore when the adapter registers late, and rejection of messages from a non-parent window. The suite now contains nine top-level tests.
- No app runtime, dependency, model, provider, credential, external-service or UI changes. Existing `test:jinky-code-preview` package script already targets this file.
- **Validation:** GitHub writes confirmed; test source inspected. The test command, TypeScript, production build and browser runtime were not executed. No test pass is claimed.
- **Exact next action:** run `npm run test:jinky-code-preview`; fix any failing assertions or TypeScript issues, then run the focused simulation shelf tests and typecheck/build. After that, exercise the real browser iframe lifecycle and generated stateful simulation end to end.

## 228. Jinky simulation state handshake reliability (v1.6.566, 2026-12-31)

- Repository: `Whippet-UK/PanelForge`, branch `main`.
- Commits: source `acbce18497071a357fbf08e736f40c3faa10ba55`; regression-test source `3a10984ce32a84bf0bb56df4988639489d6f1889`; test import correction `c10386f9af45416028524c2a5469ea10aabcdabf`.
- Updated `src/components/jinky/JinkyCodePreviewPanel.tsx` to dispatch a saved-state restore at most once per preview nonce, even if the adapter-registration and post-load handshake both announce availability. The guard resets for a new preview/reload.
- Added a 15-second explicit session-save timeout. A missing/non-resolving response now clears the pending request and busy indicator and displays a retry hint. Timeout resources are cleared on response, preview/content change and unmount.
- Added source-level regression assertions in `tests/jinky-code-preview.test.ts`.
- No dependency, model, provider, credential, external-service or UI redesign changes.
- **Validation:** GitHub source writes confirmed; no automated test, TypeScript, build or browser runtime was executed. This remains an implementation attempt, not runtime acceptance.
- **Exact next action:** run the focused preview tests and typecheck/build in the project environment; then exercise a generated stateful simulation with a non-idempotent restore callback and a delayed save callback, including reload and close/reopen. Continue only after checking those outcomes.

## 227. Jinky simulation runtime-state persistence (v1.6.565, 2026-12-31)

### Repository state
- Repository: Whippet-UK/PanelForge, branch main.
- Source commits: d07e641165ce3635a83cd770b1ff7dd497f5de72, 97fb798d3d5a1c42933d9202b294fcf9264f1440, e4c992bb73fd862a8f03204231cc96f8c726e749, bb85779c9ff962b5cde121b7d0c420b297cb8d7e, 287c19a87a764b3ada7926366767237e32f9f6e1, b5b13d6a85433be58b22a342e1b082296e178393, 28be8faeeb3eb541bd0f0d7f5a703b4b5828fc03, d82ff590542def164ddc5c62170aef4bc210ae82, ae943983dd91ccf91f37f43bb77325eb3b9716d6, 2bdbb7dc7717543e2dd10a6e2051acdc59d753e1, 35130f26793778dc9c1c46d5464ff224c9890f6f, 697ed3f27e4bb9492bdf9b528f84b0bfc197f800, 523b614c4d6f5daa3e4d086bf24a9b972342e622, 1aec29e6798d01559711e378bedbc83d93f507fa, 1c5db37d0de321ebe10f9db42b0d328713c8c0ba.
- Crosswalk wording reconciliation: `46c481b765ae85ac39469c1804130c1cd826328a` updates VID-03/VID-06 to reflect the source-level natural-language proposal and opt-in state persistence, while retaining runtime acceptance as pending.
- Files: `server.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/components/jinky/JinkySimulationShelfPanel.tsx`, `src/utils/jinkySimulationShelf.ts`, `tests/jinky-code-preview.test.ts`, `tests/jinky-simulation-shelf.test.ts`; project records updated in this batch.

### Delivered in source
- The isolated preview exposes `window.PanelForgeJinky.registerStateAdapter(save, restore)`. This is opt-in: each simulation decides what state is safe and meaningful to serialize.
- The adapter's save callback returns JSON-safe data up to 12,000 characters. A visible Save session state control appears only after adapter registration; the HTML artifact must already be saved to the shelf.
- The shelf stores an optional snapshot and timestamp. Loader validation ignores malformed/oversized optional snapshots while preserving the HTML artifact.
- On reopen, the parent asks the preview to publish its action/adapter status. When the state adapter is available, the parent sends the saved snapshot. If restore arrives before adapter registration, the shim queues it and applies it when the adapter registers.
- Restore callback success/failure is surfaced in the preview; the shelf card indicates saved session state. Jinky's build guidance now describes the adapter contract and HTML-only fallback.

### Remaining / acceptance
1. Run `npm run test:jinky-simulation-shelf` and the focused preview bridge tests; run the project TypeScript/build commands.
2. Generate a stateful simulation that registers save/restore; change its state; save HTML and session state; reload the application; reopen from the shelf; verify exact state restoration and a fresh reportState snapshot.
3. Test an adapter registered after initial page load, invalid/oversized snapshots, failed save/restore callbacks, and simulations without adapters.
4. Continue remaining simulation/Jarvis runtime acceptance, voice/STT and Computer Use/connected-service gaps.

### Truthful status
- Source and regression-test changes committed. Tests, TypeScript, production build and browser runtime were not run in this batch.
- This provides a persistence contract and storage path, not automatic compatibility with every existing simulation. Simulations must implement a safe adapter; runtime restoration and user acceptance remain pending.

## 226. Jinky natural-language simulation action proposals (v1.6.564, 2026-12-31)

### Repository state
- Repository: Whippet-UK/PanelForge, branch main.
- Source commits: 89179aae447f270d190b6ce8ebb8c4b0d1ac5752, c8060ff75ffdf3ab3d678aaf8ab34c7d1a06e9eb, ade129173905d8cefd231d2b34734183c17cee7f, a1d5ef6cc7daac7fd71e3f6b4eab5e158d4e8636, 69dfd0dc8b85ff515a0ed1cf920f8058c8e1d843, a4c38d3f9edd1babcbfdba07f30e44b1b53eb0ff, a204264705b3c807c1a4458db975f4ff61b7bbd4, e000910be27a61b4d13ba75bfa07b0be08f9f9b8, 34f2de735392e7667ec94fb5fe04117b08efe338, bbf7110bc68badb1679918d44f9daee2265cee03, c27e81f574b1f8dd91692d836bbf78347bf5acfd, 31026f6542e2be217789b24dbb025037dd03b05b, 8a6b7cc2ba9423fafa52612703ebb4ea0022805d, bc1c06ff26adb275f68eb4936963670a6a143d7c.
- Files: `server.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, new `src/utils/jinkySimulationActions.ts`, and `tests/jinky-code-preview.test.ts`; project tracking records updated in this batch.

### Delivered in source
- The active preview's registered action IDs/descriptions are passed into the next local Jinky chat request, only when the preview identity matches.
- The server bounds the catalogue to 20 actions, validates lowercase IDs and descriptions, and limits serialized metadata to 4,000 characters.
- Jinky is instructed to use only exact registered IDs, produce a fenced `jinky-action` JSON proposal only when arguments are clear, ask when arguments are missing, and never claim the action ran.
- Registered actions are cleared when the preview reloads or its HTML changes, and the workspace scopes the catalogue to the current preview ID.
- The parent requests the registered action list after iframe load, and the sandbox republishes it so an early script registration cannot be missed.
- The client parser rejects malformed/oversized proposals. It considers only the latest assistant message and only accepts an action ID currently registered by the active preview.
- The preview offers **Load proposal for review**. This only fills the existing JSON editor; the user must review it and explicitly click **Send approved action**. Handler results remain visible in the preview.

### Remaining / acceptance
1. Run the focused preview/action parser test, TypeScript check and production build.
2. In a browser, generate a simulation that registers at least one safe action and reports state; ask Jinky in natural language to adjust it; verify a structured proposal appears; load and review the arguments; explicitly send; verify the handler result and updated state in a subsequent chat.
3. Test missing arguments, unknown action IDs, malformed/oversized JSON and preview switching/reload so stale proposals cannot be used.
4. Continue safe opt-in simulation state save/restore, voice/STT acceptance and the remaining reference-video/PDF gaps.

### Truthful status
- Source and regression-test changes committed. Tests/build/browser runtime were not run in this batch.
- This adds a structured proposal-and-review path, not autonomous execution. It is not yet runtime-verified or user-accepted.

## 225. Jinky persistent simulation shelf (v1.6.563, 2026-12-31)

### Repository state
- Repository: Whippet-UK/PanelForge, branch main.
- Source commits: shelf storage 4a6a18fe673545822ea45710934ea0aa1389f18a; shelf panel a62a4a1d4b33c666974c3ad901c74f7efce4461a; preview Save control c58c5128f9229fe6bd798951ae4bf72aa38fa6bd; workspace integration 6a451dd3c0f09cd62ae4c7118290f58ba3178e5c; title parsing fix 69acc6ad4af090c526084749b69a982f6b17f4ef; tests 44f61d5d47efb65b25e7a8456181192ab529e58f; test script 62247009179776d520b6cccfa26126e8d428c0df. Saved-preview render guard 2056b59e7f12186dbbf9dd345c19c641956165b6; test target compatibility 18d4e0935f7c1ef99c6e50202c3b5e3bf1252a92; saved artifact priority 109e6442d63977f4f40f98a465c6d3840e44ec47.
- Files: src/utils/jinkySimulationShelf.ts, src/components/jinky/JinkySimulationShelfPanel.tsx, src/components/jinky/JinkyCodePreviewPanel.tsx, src/components/jinky/JinkyServiceWorkspace.tsx, tests/jinky-simulation-shelf.test.ts, package.json and project records.

### Delivered
- Added Save to shelf to the existing live preview and a separate Simulation shelf panel with Open and Delete.
- Shelf is browser-local and independent of conversation history; clearing the conversation does not clear saved entries.
- Reopened artifacts use the existing sandboxed preview and do not trigger model regeneration.
- Bounds: 12 entries, 500,000 HTML characters per item and 3,000,000 aggregate characters. Stored records are validated; title inference, same-ID replacement and individual deletion are supported.
- Added tests and the test:jinky-simulation-shelf package script.

### Remaining / acceptance
1. Run the shelf tests and full application type/build validation.
2. Verify save, page reload, reopen, conversation clear and delete in a browser; exercise localStorage quota/error handling.
3. This stores the saved HTML artifact only. It does not restore the JavaScript heap or live simulation runtime state; add state serialization/rehydration for simulations that expose a suitable save/restore contract.
4. Continue natural-language action proposal cards, STT/continuous voice, CUA and connected-service workflows.

### Truthful status
- Source and tests committed; no automated test/build or browser persistence runtime was run in this batch.
- Browser-local shelf only; not cloud-synced. Runtime-state restore and user acceptance pending.

## 224. Jinky explicit simulation action bridge (v1.6.562, 2026-12-31)

### Repository state
- Repository: Whippet-UK/PanelForge, branch main.
- Source commits: preview action bridge dff4e5d0c102a8cba2dbd8c03eac189ed79f8337; builder export/argument hardening 116a65ac95bcd3a553c0d0c59f8a9e57b16035b8; server prompt guidance 2bbe27f80840334b237cb0b558f9c6f54db11e41; action cap 7908723bbee23427e4217f2b9212ac028538af81; bridge regression test consolidated in 73e19d88330db9010a4ca3e27df57e35fa45227c.
- Files: src/components/jinky/JinkyCodePreviewPanel.tsx, server.ts, tests/jinky-code-preview.test.ts and project records.

### Delivered
- Added window.PanelForgeJinky.registerAction(id, description, handler) to the isolated preview. Up to 20 named local handlers can be registered; handlers receive bounded JSON payloads.
- Parent checks active iframe source and preview identity; child checks parent source, message tag and preview nonce.
- Preview controls show registered actions and JSON arguments. User must explicitly click Send approved action. Result messages are bounded and displayed.
- Jinky generation instructions require handler argument validation, bounded local simulation-state changes and no external side effects. No eval/Function or parent-page execution is exposed.

### Remaining / acceptance
1. Run the preview bridge regression test and full application type/build validation.
2. Generate/adapt a simulation that registers a bounded parameter action, send it with explicit user approval, and verify result plus subsequent telemetry.
3. Add natural-language proposed action cards from Jinky chat after runtime proof; no auto-execution.
4. Finish STT acceptance, continuous voice interaction, CUA workflow integration and configured connected-service workflows.
5. Keep camera/screen and task planner end-to-end acceptance pending until directly exercised.

### Truthful status
- Source implementation committed; automated tests/build and browser runtime not run in this batch.
- Existing previews must opt in by registering actions; runtime correctness and user acceptance pending.

## 223. Jinky Jarvis connected visual and simulation input checkpoint (v1.6.559–561, 2026-12-31)

### Current repository state
- Repository: `Whippet-UK/PanelForge`, branch `main`.
- Latest application commit: `647b0cc77a681091cbf4cf35459cbf9398ab5649` (bounded simulation telemetry). Documentation reconciliation commit follows.
- v1.6.558 task planner UI and approval/stream path are present in the existing Jinky workspace.
- v1.6.559 adds opt-in, bounded simulation-state reporting from the isolated preview into the next Jinky chat turn; v1.6.562 adds opt-in registered actions with explicit user-approved JSON commands.
- v1.6.560 adds explicit user-initiated camera preview and still-frame capture.
- v1.6.561 adds separate read-only screen/window sharing and still-frame capture.

### What is implemented vs accepted
- Source implementation is present for the above features; the task planner requires explicit approval before execution.
- Telemetry remains opt-in. v1.6.562 provides a bounded bidirectional action protocol, but each preview must register handlers and the user must explicitly send commands; natural-language action proposal cards and runtime verification remain outstanding.
- Camera and screen sharing deliver captured stills through the existing local vision path; neither is continuous video.
- No local tests/build, browser/device runtime session, STT acceptance or end-to-end task execution was performed in these feature batches. Do not describe them as runtime-verified or user-accepted.

### Remaining build work
1. Add natural-language proposed simulation action cards from Jinky chat, keeping explicit user approval and never executing model-generated code.
2. Finish voice/STT setup and verify real microphone conversation and spoken model switching on the user's Windows machine.
3. Complete the PDF twelve-stage and companion-video feature crosswalk, prioritising simulation session-state restore, continuous voice interaction and real CUA workflows.
4. Implement Calendar, document/invoice, browser and second-brain workflows only against services/data that are actually connected; preserve approval for external writes/publishing/spend.
5. Validate end-to-end task proposal, decline/no-execution, approval, streamed progress and task-history recording in a safe local test project.
6. Obtain browser/device acceptance for camera and screen sharing, including start/capture/stop and denied-permission paths.

### Readiness
- **Not ready to call the Jarvis-style Jinky experience complete.** The connected task-planning, visual-input, user-approved simulation-action and local HTML shelf foundations are in source, but natural-language simulation action proposals, simulation runtime-state restore, STT/device acceptance, remaining feature parity and end-to-end runtime acceptance are outstanding.
- No reliable completion date can be promised before the remaining implementation and user-machine checks are completed. Continue implementation in substantial batches; report readiness only when the integrated flows are working, not merely present in source.

## 222. Jinky chat-to-task orchestration integration (v1.6.558, 2026-12-31)

### Repository checkpoint
- Repository: `Whippet-UK/PanelForge`, branch `main`.
- Implementation commits: task planner panel `51c768c8d7d29370949a4b1e27855ff517da8042`; workspace integration `3f8a750e4eb9e2b9bca415043745f86ea9238c33`; project records follow as sequential commits.
- Files: new `src/components/jinky/JinkyTaskPlannerPanel.tsx`; updated `src/components/jinky/JinkyServiceWorkspace.tsx`; changelog, issue register, phase delivery log, history index and this handover.

### What was built
- Added an embedded Jinky Task Planner directly in the existing Jinky workspace, adjacent to Task Execution History.
- User enters a multi-step outcome; Jinky requests a proposal from `/api/jinky/tasks/propose-dag` and displays each node's capability, operation, dependency chain, live health, executor registration and permission class.
- Proposal is read-only. A separate Prepare approval step obtains the backend's one-use approval ticket. User must explicitly choose Approve & Run or Decline.
- Approved runs use `/api/jinky/tasks/approve/stream`; job, progress, completion and error events are surfaced in the panel. Completion/terminal outcome triggers Task Execution History refresh.
- Only the currently selected project ID is included. Existing chat flow, local model architecture, avatar, voice UI and existing collapse control are unchanged.

### Validation and limits
- GitHub source writes completed on `main`. No local tests, TypeScript check, production build, CI verification, Windows runtime session or real task execution was performed in this batch.
- Treat as **implemented in source, runtime acceptance pending**. Backend route contracts were inspected directly before integration.
- CI-001 remains a separate open validation item; this feature batch was not blocked on waiting for it.

### Exact next build target
- Continue the connected Jinky experience: wire simulation/visualisation runtime state into Jinky conversation so she can answer from actual running simulation state and apply user-requested adjustments through existing guarded studio/task routes. Preserve the existing avatar and local-first model policy. After that, move through the video/PDF gaps in substantial integrated batches.
- Runtime acceptance when available: submit a brief with multiple registered capabilities; inspect proposal; decline and verify no nodes start; repeat and explicitly approve; verify streamed progress and history record. Then exercise an approval-required external action only in a safe test context.

## 221. Jinky voice-directed local model selection (v1.6.556, 2026-12-31)

### Repository checkpoint
- Branch: `main`, repository `Whippet-UK/PanelForge`.
- Application commits in this batch:
  - Voice command resolver: `7e814f49db057b7aadb0e62c15a4f985d6806bcd`
  - Parser regression tests: `3cd70b1137ceda124e6cb60ab4cf20e3439f9872`
  - Jinky microphone/inference integration: `035f5d272163b33067a9834a28a72ccbc8797c07`
  - Activity tone compatibility cleanup: `5ca5bc0c7ad004a39772046abec0bf1e540a09d8`
  - Regex escaping correction: `0d03da170792f700a0a9a47d1423f892910228ae`
- Preceding compile fix: `f34eb7ba17b9adc749ac40a23159b5581c82800d` corrected the remaining malformed apostrophe literal found by the first post-v1.6.555 CI run.

### Behavior
- Explicit phrases such as “switch to Qwen 3.5 4B”, “use model Gemma 4 12B”, “load …”, or “select …” are routed before ordinary inference.
- Resolution is restricted to current installed GGUF choices and their aliases. Ambiguous family names request more detail; uninstalled names are rejected with no download/substitution.
- If Jinky is running/ready, switching is deferred and user is asked to stop it first. When stopped, the existing local model API updates selection and the user is asked to start Jinky. Conversation state is not cleared.
- Existing collapse control, avatar, voice controls and workspace layout are unchanged.

### Validation / acceptance
- Added parser regression tests in `tests/jinky-voice-code-filter.test.ts`.
- Several Actions runs were cancelled because each contents-API commit triggered a newer run. No completed green workflow on the final main head is recorded yet. Inspect the latest Actions run and require TypeScript, the full regression suite and production build to pass.
- Runtime acceptance is still pending: STT must be repaired/available on the user's Windows machine, then an actual spoken model command must select an installed model successfully. This does not claim Whisper has been repaired or accepted.
- Earlier Windows CI run [52893166597](https://github.com/Whippet-UK/PanelForge/actions/runs/52893166597) had passed Voice Generator 7/7 and GIF FFmpeg 10/10, but failed TypeScript before remaining gates. Run [52895763137](https://github.com/Whippet-UK/PanelForge/actions/runs/52895763137) reached the remaining apostrophe at `server.ts(5307)` and was superseded by the correction.

### Next
1. Verify final main head and wait for its Windows workflow; fix any remaining parser/type/test/build issues minimally.
2. Once CI is green, proceed to the next connected Jarvis feature gap; retain local-first model behavior and existing avatar/UI.
3. User acceptance: install/repair Faster-Whisper while online, verify actual STT, then test “switch to [installed model + size]” while Jinky is stopped. Confirm Jinky does not switch while running and does not clear conversation.

## 220. Jinky build continuation — repair compile blockers and resume avatar integration audit (v1.6.555, 2026-12-31)

### Repository checkpoint
- Repository: `Whippet-UK/PanelForge`, branch `main`.
- User-uploaded `jinky_wireframe.png` is present at commit `63f6d5a3ff7dd2e96e0262a85bb996f458db431c`; that upload changed no application source.
- Application source commits in this batch: `server.ts` → `88bba7e018cdf206a6b8948fb200a43965fa30d6`; `src/components/jinky/JinkyLocalRagPanel.tsx` → `181c8ff23609fd9baf287eae15abfc99ae622d3a`; `tests/jinky-task-services.test.ts` → `3559c1a909f70e4f75c276a108add24e199538a2`. Verify current main head before the next write because each contents-API update creates its own commit.
- Latest verified source changes: malformed apostrophes in the two Jinky system-prompt strings and MCP task test were corrected; an extraneous duplicate graph-node JSX fragment was removed. No intentional feature behavior or UI design changed.

### Validation
- Reviewed the complete Windows Actions log for run [52893166597](https://github.com/Whippet-UK/PanelForge/actions/runs/52893166597). It ran on pre-fix commit `30ea25782bf49844a4955d8e0624dfe976a1c8c2`: Python checks passed (Voice Generator 7/7; GIF FFmpeg 10/10); TypeScript failed, so AudioDeck, the remaining regression suite and production build were skipped.
- The compiler log showed apostrophe-induced parser cascades in `server.ts`, the stray JSX fragment in `JinkyLocalRagPanel.tsx`, and the same apostrophe issue in `jinky-task-services.test.ts`.
- **Post-fix validation is pending.** No local test runner/build was available in this GitHub-only session. Do not mark CI-001 resolved until a fresh run on the resulting main head passes every workflow gate.

### Jinky design constraint reaffirmed
- The existing header collapse control is already present beside Refresh and Start Jinky; do not redesign or duplicate it.
- Preserve the existing reactive 2D wireframe avatar, dark/cyan identity, conversation, action feed and current settings layout. The next feature work should connect Jinky's capabilities and runtime/task state into the existing experience, not replace the avatar or create another assistant/app.

### Exact next actions
1. Check the latest main head and the Windows workflow run triggered by these source commits; inspect compiler output and continue fixing only confirmed blockers.
2. Complete a source trace of `WireframeVoiceAvatar` mounting and its audio/thinking/microphone/task-state inputs in `JinkyServiceWorkspace.tsx`; do not assume the avatar is disconnected merely because the separate component exists.
3. Choose the next substantial, connected Jinky feature batch from confirmed PDF/VID gaps, reusing current capability/task/approval services. Preserve local-only model selection and explicit CUA/external-action approval.
4. Keep live Whisper STT and connected Calendar/Drive/Gmail/Telegram runtime acceptance pending until verified on the user's machine/accounts.

## 219. Full current status and outstanding work queue (v1.6.554, 2026-12-31)

### Repository and latest CI evidence
- Verified `main` head: `30ea25782bf49844a4955d8e0624dfe976a1c8c2` (v1.6.553).
- Windows Actions run [52893166597](https://github.com/Whippet-UK/PanelForge/actions/runs/52893166597) is **completed: failure**. This corrects the earlier in-chat update that described it as still running.
- Passed: NumPy/SciPy installation; Python syntax checks; Voice Generator backend tests **7/7**; GIF FFmpeg engine tests **10/10**; npm locked dependency installation; Windows FFmpeg installation.
- Failed at `npm run lint` / `tsc --noEmit`. Compiler parser diagnostics point to `server.ts` around lines 1820–1821 and 5230–5347; `src/components/jinky/JinkyLocalRagPanel.tsx` around lines 359 and 625–671; and `tests/jinky-task-services.test.ts` around line 669. These are syntax/parser failures; inspect current source and blame/history before deciding origin. Do not assume v1.6.553 caused them. AudioDeck API/bundle tests, the remaining Node test suite and production build were skipped.
- v1.6.553 changed only two hybrid Voice Generator test stubs to emit valid 24 kHz mono PCM WAV files, plus its documentation. The new run confirms all seven Voice Generator tests now pass. No app runtime fix or local Windows STT acceptance is implied.

### Ordered next work
1. **Immediate CI blocker:** inspect the exact source around all reported TypeScript locations and relevant commit history; fix the underlying malformed strings/JSX/expressions minimally without broad rewrites; add/retain regression coverage.
2. **Full CI acceptance:** rerun Windows Actions and require Python checks, TypeScript, AudioDeck API/bundle tests, all remaining Node/Jinky regression tests and production build to pass. Keep CI-001 open until every required step is green.
3. **Jinky requirements parity:** complete the twelve-stage PDF audit against current code/tests, then audit VID-01–VID-14 from both videos. Record evidence, gaps and acceptance state per item; do not equate a UI control or registry entry with an end-to-end working capability.
4. **Implementation:** deliver the next substantial connected Jinky batch based on the confirmed gaps, inside existing PanelForge. Candidate areas from the crosswalk include voice-directed switching among installed local models, authenticated calendar workflows, source-grounded file recall, document/invoice production from actual records, and safe browser/desktop execution. Choose only after checking existing routes, connectors and test coverage; do not duplicate existing foundations.
5. **User-machine voice acceptance:** user must update main/restart, run the explicit Faster-Whisper Install/Repair while online, then test actual speech. STT remains unaccepted until a real phrase is transcribed and reaches Jinky. Existing TTS success does not prove microphone/STT works. Keep the 900 ms PDF aggregation detail as a parity item, not an automatic architecture replacement.
6. **Connected-service acceptance:** confirm Calendar/Drive/Gmail/Telegram only when the relevant account/service is actually connected and authorised; no assumed connections or invented customer/project data.
7. **Safety and scope:** preserve explicit CUA consent, visible progress, interruption/stop, final approval before external publishing/spend, local inference by default, existing installed models only, no Qwen 4 download/model replacement, no paid mandatory cloud provider, silent fallback or new credentials. Keep Blender/Unreal 5.9 game-asset creation in scope and CAD/3D printing out. Jinky is the assistant; Jarvis is inspiration. Do not reopen unrelated completed PanelForge phases.

### Completed in this continuation
- v1.6.553: fixed two invalid hybrid WAV test fixtures; verified by 7/7 tests in run 52893166597.
- v1.6.554: captured the completed CI result, precise TypeScript blockers, skipped gates, and ordered remaining work in all project tracking records. Documentation only; no application source changed.

### Records updated
`docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, and this handover. Keep this section current after every meaningful implementation, validation result, user-machine acceptance, or newly discovered blocker.

## 218. Hybrid Voice Generator Windows CI fixture correction (v1.6.553, 2026-12-31)

- Verified current `main` at start: `46d07f560f619494de7e9c9bc33ec3fce4244953`; repository is unprotected and direct main delivery is permitted.
- Inspected Windows Actions run [52892516506](https://github.com/Whippet-UK/PanelForge/actions/runs/52892516506). The NumPy/SciPy setup succeeded and the seven-test Python suite ran; two hybrid tests failed because test stubs wrote plain bytes (`b"xtts"`, `b"row"`) into fake engine output files that the real WAV reader correctly rejected. The other five Python tests passed.
- Corrected only the two hybrid test stubs in `tests/voice_generator_backend_test.py` to emit a small valid 24 kHz mono PCM WAV through Python's standard-library `wave` module. Production Voice Generator code, dependencies, models and runtime settings are unchanged.
- Updated changelog, issue register, phase delivery log and history index. No local Python execution is available in this GitHub-only session.
- **Status:** test-fixture correction committed; CI validation pending. Inspect the new Windows Actions run through Python, TypeScript, AudioDeck API tests and production build. Keep CI-001 open until all complete successfully.
- **Next action:** check the run on the resulting main head; fix any newly exposed in-scope test/workflow defects without changing the user's local-first Jinky architecture. Separately, live Windows Whisper STT acceptance remains user-runtime pending.

## 217. Jinky microphone capture isolation (v1.6.510, 2026-12-30)

- In `src/utils/jinkyVoice.ts`, routed the mic ScriptProcessor through a zero-gain node before the destination. The browser still drives `onaudioprocess`, but captured microphone samples are not sent to the speakers.
- Added matching silent-node disconnection to the existing stop lifecycle.
- Commits: `bb87c9a` audio graph change; `638853b` version; `2a96112` changelog; feature catalogue entry.

## 216. Jinky computer-use capability metadata alignment (v1.6.509, 2026-12-30)

- Updated the `computer-use` capability notes in `server/services/jinky-creative-capabilities.ts`: current route is `POST /api/jinky/cua/session`, with managed Cua Driver selection or guarded native adapters.
- Clarified local vision provider and GUI/input requirements, and that live Windows acceptance depends on the actual runtime environment. Removed references to the deleted `/api/jinky/cua/run` route.
- Related commits: `8582faa` capability descriptor; `1ac5a38` version; `509b3ad` changelog; feature catalogue entry.

## 215. Jinky CUA driver-aware runtime snapshot (v1.6.508, 2026-12-30)

- Added one `getRuntimeSnapshot` path in `server/services/jinky-cua-services.ts`, shared by GET status and POST live-session responses.
- When Cua Driver is installed and running, the snapshot uses one Driver adapter set for screen capture, input and accessibility readiness. Otherwise it reports the native runtime.
- Session accepted/unavailable responses now return the same driver-aware runtime shape as polling, preventing the UI from receiving conflicting runtime reports.
- Related commits: `eac6e4e` runtime snapshot; `5de75ed` single adapter-set reuse; `ca9534d` version; `db7668c` changelog; feature catalogue entry.

## 214. Jinky single live desktop-control path (v1.6.507, 2026-12-30)

- Removed the task-service `/api/jinky/cua/run` handler and its direct native-orchestrator call. That legacy route was an alternate live path which bypassed the dedicated service's Cua Driver selection.
- The Computer Use panel and Creative Route Planner now use `/api/jinky/cua/session`; the dedicated CUA service chooses managed Cua Driver adapters when installed or guarded native adapters otherwise.
- Explicit local consent, live readiness checks, high-impact confirmations, audit and emergency stop remain in the dedicated service. The planner polls session startup, active progress and completion through the driver's status endpoint.
- Related commits: `04b8c2d` route removal, `f2ff9ad` version, `b6c7b62` changelog, feature catalogue entry.

## 213. System Hub measured local GPU reporting (v1.6.505, 2026-12-30)

- Added `parseNvidiaSmiQuery` and `probeJinkyNvidiaGpu` in `server/services/jinky-hardware-profile.ts`. Probe invokes `nvidia-smi` with a fixed read-only query for GPU name and total/free memory; 1.5-second timeout and 4 KB output cap.
- CSV parsing validates model name, numeric memory fields, positive total, free within total and a defensive upper bound. Probe failures/malformed output return explicit unavailable values.
- `collectSystemHubStatus` reports measured GPU fields and probe source. Removed the stale hard-coded machine description from VRAM Guard snapshot.
- Regression coverage added in `tests/jinky-hardware-profile.test.ts`.

## 212. Jinky Local Knowledge heading-aware chunking (v1.6.504, 2026-12-30)

- `chunkRagDocument` now detects Markdown headings at the calculated boundary or within the final four lines of a chunk. When found, it ends the current passage before the heading and starts the next passage at the heading.
- This avoids splitting section labels away from the passages they describe. Heading boundaries skip overlap only for that transition; other chunks retain the existing overlap and source line ranges.
- Added a regression test asserting heading text and exact 1-based line starts for subsequent section passages.

## 211. Jinky non-disruptive voice queue management (v1.6.503, 2026-12-30)

- Added `JinkySpeechQueue.clearPending()`, which aborts and removes only queued items and returns the number removed. It does not advance the queue epoch or abort the active synthesis/playback item.
- Added a **Clear waiting** control beside queue telemetry in the Jinky voice panel. The current sentence continues; a status message reports the number of waiting segments removed.
- Full `cancelAll()` remains the Stop/Escape path and still aborts active synthesis, clears pending speech and stops current audio.
- Added a regression test for clear-pending versus full-stop semantics.

## 210. Blender surface shading diagnostics (v1.6.501, 2026-12-30)

- Blender static-mesh and skeletal-submesh export now records smooth-shaded polygon count, flat-shaded polygon count and smooth-shading coverage from evaluated export geometry. This makes smoothing/normal presentation visible in the handoff without changing shading or geometry.
- Unreal 5.9 manifest ingestion validates bounded polygon counts and finite coverage values, then carries the diagnostics into the per-asset/per-character import report.
- Added Blender exporter and Unreal importer regression coverage for shading metadata and propagation.

## v1.6.500 — 2026-12-30 — Blender degenerate geometry diagnostics

- Blender game export now counts near-zero-area polygons (area at or below 1e-12) on evaluated static meshes and skeletal submeshes. Each affected mesh receives a bounded `zeroAreaPolygonCount` and `hasDegeneratePolygons` warning flag.
- Degenerate polygon findings join the existing UV/material quality-warning totals in static and skeletal manifests. They are diagnostic only: export continues and Jinky does not rewrite topology or modify the source scene.
- Unreal 5.9 manifest ingestion validates the count and only accepts the warning flag when supported by a positive count. The per-asset/per-character import report carries the details and includes them in aggregate quality warnings.
- Added Blender exporter and Unreal importer regression coverage for the new diagnostic and its report propagation.

## 208. Blender mesh UV and material quality diagnostics (v1.6.499, 2026-12-30)

- Blender static-mesh and skeletal-submesh export metadata now records UV layer count, missing-UV-map warnings, material slot count, unassigned-material polygon count and missing-material-assignment warnings. Diagnostics are calculated from evaluated export meshes without changing the source scene or generated geometry.
- Export manifests aggregate quality warnings across static assets and skeletal submeshes. These are non-blocking diagnostics; Jinky does not silently create UVs, assign materials or alter the artist's work.
- Unreal 5.9 manifest validation bounds the new counts and only accepts warning flags when their supporting counts are consistent. Import reports expose per-asset/per-character mesh diagnostics and an aggregate quality-warning total.
- Added Blender and Unreal regression coverage for both export types, metadata validation and report propagation.

## 207. Blender export budget validation and warning accounting (v1.6.498, 2026-12-30)

- Corrected a duplicate `--triangle-budget` argparse registration that could prevent Blender's exporter from starting. The option is now registered once, and negative values are rejected with a clear error; zero disables the feature and positive values enable non-blocking warnings.
- Corrected warning aggregation so static-mesh warnings and skeletal submesh warnings are counted exactly once. Skeletal manifests include their per-character warning total and aggregate warning flag.
- Unreal's manifest reader now derives and reports the bounded per-character triangle-budget warning total from validated submesh records, and adds a static asset warning only for static meshes. The import report exposes the total alongside detailed mesh metadata.
- Updated Blender and Unreal regression coverage for the unique CLI option, negative budget rejection, skeletal warning totals and import-report propagation.

## 206. Game mesh budgets and immediate voice cancellation status (v1.6.497, 2026-12-30)

- Blender game export adds optional `--triangle-budget N`. A positive budget records per-mesh `triangleBudget` and `triangleBudgetExceeded` metadata for both static meshes and skeletal character submeshes. Exceeding the budget is a warning only; it never blocks or modifies the export. The manifest summary aggregates warnings across both asset kinds. Default zero leaves budgets disabled.
- Unreal's Blender manifest parser bounds and validates the optional budget and boolean warning fields, preserving them in per-asset and per-character mesh import reports.
- Jinky voice queue status now reports processing as idle immediately when cancellation has cleared all queued, synthesizing and playing work, rather than briefly reporting a stale processing state while the async drain loop unwinds. Cancellation regression expectations cover the immediate idle snapshot.
- The combined `npm run test:jinky-game-pipeline` command remains the single entry point for Blender exporter and Unreal importer contract coverage.

## 205. Character mesh budgets and voice stop control (v1.6.496, 2026-12-30)

- Blender skeletal character exports now include per-bound-mesh evaluated geometry metadata: vertex, polygon and triangle counts, dimensions, material names and enabled modifier provenance. Evaluated temporary meshes are always released; an individual metadata collection failure is recorded without discarding the exported character.
- Unreal's Blender manifest reader validates and bounds the per-mesh inventory (maximum 100 meshes), numeric geometry values, dimensions, materials and modifier records before copying them into the import report. Invalid optional metadata is omitted or represented as unavailable rather than trusted.
- Jinky voice controls now expose Stop while playback, synthesis or queued speech is active. Stop aborts the current response as well as clearing active and pending speech, preventing a still-streaming response from immediately refilling the queue. Queue status distinguishes playing from synthesis and preparation.
- Regression coverage includes per-mesh skeletal geometry collection and bounded Unreal report metadata. The combined `npm run test:jinky-game-pipeline` command continues to cover the connected Blender exporter and Unreal importer contracts.

## 204. Character rig and animation metadata (v1.6.495, 2026-12-30)

- Blender skeletal export now enables animation baking whenever the selected armature has animation data and the project contains action datablocks, with Blender FBX's all-actions option enabled. The manifest records a bounded inventory of available action names and the total action datablock count rather than only the active action.
- Character manifests now include a bounded bone hierarchy (up to 512 entries), with bone name, parent name and deform flag. The total bone count remains separately recorded, so large rigs are not silently misrepresented by the bounded sample.
- Unreal's manifest parser validates and bounds the action inventory and bone hierarchy before carrying them into the import report. These records provide useful rig/animation provenance for later skeleton mapping and retargeting work; they do not themselves create a reusable UE skeleton or retarget animations.
- Regression coverage now includes bounded bone hierarchy and action inventory metadata on both sides of the Blender-to-Unreal handoff. Existing static-mesh import and collision behaviour is unchanged. Added the combined `npm run test:jinky-game-pipeline` command to run both Blender exporter and Unreal importer contract suites together.

## 203. Multi-action skeletal character handoff (v1.6.494, 2026-12-30)

- Blender skeletal export now asks the FBX exporter to include all compatible armature actions, rather than only the currently active action. The manifest distinguishes this mode (`all-armature-actions`) from a rig with no active animation action, and retains the active action name as a useful manifest reference.
- Unreal's bounded manifest parser preserves the animation export mode in its import report. Skeletal entries cannot request static-mesh collision generation, even if a malformed or manually edited manifest sets that flag; static-mesh collision remains opt-in and unchanged.
- Corrected and expanded the Unreal importer regression contract to match the actual manifest validation path, and extended Blender coverage for all-action FBX export.
- This improves animation handoff but does not add retargeting, shared-skeleton assignment, animation montages, animation blueprints, LODs or authored UCX collision. Live Blender/UE editor acceptance remains a separate environment-dependent check.

## 202. Skeletal character handoff and observable voice queue (v1.6.493, 2026-12-30)

- Blender's game exporter now has a separate `--skeletal` mode. It requires exactly one selected armature, finds visible meshes parented to or deformed by that armature, exports them together as one FBX, and includes the active armature action when present. The character batch is bounded to 100 meshes, uses a temporary output promoted atomically, and restores the original Blender selection and active object.
- The skeletal manifest records asset kind, armature, bone count, associated mesh names and active animation action. Static mesh export remains the default, and the existing `--generate-collision` option is rejected in skeletal mode rather than silently applying an inappropriate static-mesh setting.
- Unreal Engine 5.9's importer now routes manifest entries marked `skeletal-mesh` through skeletal FBX import with animation import enabled. Static-mesh import settings and opt-in simple collision remain on the existing static path. Import reports carry bounded skeletal identity metadata.
- The voice queue now publishes status snapshots whenever pending work, synthesis or processing state changes. Jinky's voice card displays pending sentence and character counts plus synthesis/preparation state, making backlog and active work visible instead of only showing a generic speaking indicator.
- Added focused source-contract regression coverage for Blender skeletal export, Unreal skeletal import routing and live voice queue status notifications. This is an initial character handoff: multiple animation actions, retargeting, skeleton reuse, custom UCX collision, LOD generation and Blueprint setup are not automated by this change.

## 201. Observable voice queue and opt-in Unreal collision (v1.6.492, 2026-12-30)

- Speech queue enqueue returns a boolean acceptance result for cleaned speech segments; empty content and overflow return false. Overflow wording explicitly states that the segment was not queued.
- Added a bounded status snapshot exposing pending sentence/character counts, active synthesis and queue-processing state, giving callers a supported status interface without exposing mutable internals.
- Added regression coverage for accepted/rejected speech, backlog accounting and cancellation. Existing 32-sentence/12,000-character bounds, sequential synthesis and abort behavior remain.
- Blender manifests also record up to 64 enabled viewport modifiers (bounded name/type strings); Unreal validates and carries this provenance into the import report.
- Optional collision: run the Blender exporter with `--generate-collision`; each exported static mesh entry carries `generateCollision: true`. Unreal passes this to `auto_generate_collision`; missing/false values keep it disabled. The report records `collisionGenerationRequested`. This is Unreal simple generated collision, not authored UCX geometry. It helps trace exported geometry but does not generate LODs or collision.

## 199. Spreadsheet formula retention and stricter game metadata (v1.6.490, 2026-12-30)

- XLSX indexing now preserves formulas as well as cached values, formatting cells with cached results as formula plus cached value. Formula-only cells remain useful to retrieval even when the workbook has no cached calculation result.
- Unreal's Blender-manifest parser now requires a true integer triangle count and true finite numeric dimensions, preventing booleans from being accepted as numeric metadata.
- Added regression coverage for formula/cached-value handling, shared and inline strings, and stricter Unreal metadata validation. The Office extractor remains browser-local and within its established archive/output limits.

## 198. Richer local Office and game-asset handoff metadata (v1.6.489, 2026-12-30)

- DOCX indexing now includes the body, headers, footers, footnotes, endnotes and comments; PPTX indexing includes speaker notes in addition to slide text. Extraction stays browser-local and retains the existing strict ZIP structure, decompression, XML-part and output-size limits.
- Blender's static-mesh exporter records evaluated geometry after modifiers: vertex/polygon/triangle counts and dimensions. Temporary evaluated meshes are released, and the original Blender scene/selection is preserved.
- Unreal 5.9's importer validates and carries triangle-count and dimension metadata into its structured report. This is useful for game-asset inspection but does not yet create collision meshes, LODs, skeletal assets, animations or Blueprints.
- Added focused coverage for Office part selection and game-asset metadata propagation. PDF extraction remains unsupported; no new dependencies, cloud processing or CAD/3D-printing functionality.

## 197. Local knowledge source refresh refinements (v1.6.488, 2026-12-30)

- RAG upsert matches source paths case-insensitively within identical global/project scope, avoiding case-only duplicates during folder re-indexing. Existing IDs and added timestamps are preserved.
- Pasted notes now use the shared upsert helper rather than a separate append-only path. This permits updating a note at the 30-document limit and enforces the total 2 MB budget against the replacement size.
- Regression coverage added for case-only path refresh and byte-budget replacement/rejection. PDF extraction remains unsupported; Office DOCX/PPTX/XLSX extraction remains local and bounded.

## 196. CUA screenshot binding invalidation (v1.6.487, 2026-12-30)

- Cua Driver screenshot capture IDs are now invalidated after keyboard or text input, because those actions can change the UI and make coordinates from the previous screenshot stale. Pixel actions must obtain a fresh screenshot binding. Click/scroll continue to consume their binding as before.
- Added focused coverage for action classification. Existing local-only session consent, redaction, audit, high-impact approvals and emergency stop remain.
- This is a safety refinement to the existing CUA engine; live Windows acceptance is still required for end-to-end validation.

## 195. Bounded Jinky speech backlog (v1.6.486, 2026-12-30)

- Pending voice synthesis is bounded to 32 sentences and 12,000 characters. When either limit is reached, new speech segments are not enqueued and Jinky emits one coalesced warning until the queue drains enough to accept speech again.
- Pending character accounting is decremented as sentences leave the queue and reset on cancel. Existing sequential synthesis, active-request cancellation and playback cleanup remain.
- Regression coverage added for both queue limits. This is local TTS queue protection, not full-duplex interruption during playback.

## 194. Jinky Game-Development Knowledge Index Improvements (v1.6.485, 2026-12-30)

- Local RAG explicitly accepts C#, C/C++, GDScript, Godot scene/resource text, Unreal project/plugin descriptors, GLSL/HLSL, MDX and reStructuredText, in addition to existing text/code and Office formats. Compiled assets, model weights and `.env` are still excluded.
- Re-indexing an existing source with the same normalized name and scope refreshes its content in place, preserving ID and added timestamp; it does not create duplicate documents. Same names in different project scopes remain separate.
- Upload feedback distinguishes newly indexed from refreshed sources. Existing 30-document, 200KB/document and 2MB aggregate limits remain. PDF extraction remains unavailable: the package and lockfile do not include a PDF parser, and no dependency was added.
- Build status remains complete; ongoing work is general Jinky enhancement, testing and defect prevention.

## 193. Unreal import identity case-sensitivity correction (v1.6.484, 2026-12-30)

- Deterministic import names now hash the exact source-relative path instead of its lowercased form. This is important because Unreal asset paths are case-insensitive: source files differing only by case now produce different hash suffixes and remain distinct.
- Added regression contract coverage; all prior import hardening remains. Build status remains complete.

## 192. Blender export manifest path privacy (v1.6.483, 2026-12-30)

- The Blender-to-UE manifest now stores only the source blend filename, not the absolute local path. This avoids leaking local drive, directory or Windows account-folder details when the exported asset bundle is copied or shared.
- Existing per-object export recovery, atomic FBX promotion, selection restoration and manifest metadata remain intact. Static-mesh-only scope unchanged; build status remains complete.

## 191. Collision-safe Blender-to-Unreal asset imports (v1.6.482, 2026-12-30)

- UE 5.9 import tasks now assign deterministic destination asset names derived from each incoming FBX relative path. Duplicate basenames from different folders and case-only filename variants therefore remain distinct instead of replacing one another.
- Manifest metadata is restricted to bounded basename-only FBX records and validated optional fields. Import reports include source-relative path and destination asset name; empty files are captured as per-file failures.
- The JSON report is written to a temporary file and atomically promoted. Existing path containment, symlink filtering and 500-file limit remain.
- This is static-mesh import hardening, not skeletal/animation, collision/LOD or Blueprint automation. Build status remains complete; ongoing work is testing, defect prevention and general updates.

## 190. Blender Game Export Recovery and Scene Preservation (v1.6.481, 2026-12-30)

- **Context guard:** The exporter now refuses to run outside Blender Object Mode, avoiding accidental edits to component selection or an invalid export-operator context.
- The Blender-to-UE game asset exporter now limits each run to 500 meshes, writes each FBX to a temporary file, checks that the output is non-empty, and atomically replaces the destination only after a successful export. An individual failure is recorded in the manifest and does not prevent later objects from exporting.
- The manifest records successful asset count, failure count and file sizes. The exporter's finally block restores the user's prior object selection and active object. Export remains static-mesh only.
- Added tests/jinky-blender-game-export.test.ts and the test:jinky-blender-game-export package command. These checks cover the exporter contract; actual FBX generation still requires Blender runtime acceptance.
- Build status remains complete; ongoing work is testing, defect prevention and general updates.

## 189. Jinky Bounded Voice Synthesis and Blender-to-Unreal Import Hardening (v1.6.480, 2026-12-30)

- Voice queue synthesis is now demand-driven: queued sentences hold text/overrides and only the drain loop starts the next local TTS request after current playback finishes. This prevents long assistant responses from issuing a burst of concurrent synthesis requests and keeps local memory/VRAM pressure bounded. cancelAll() still aborts the active fetch and discards unsynthesized queue items.
- The UE 5.9 Blender importer now rejects symlinked paths and paths resolving outside the incoming asset folder, sanitizes destination folder components, and emits jinky_unreal_import_report.json. Valid manifest metadata is included per imported FBX (source object, vertex/polygon counts and material names); individual import failures are retained in the report.
- This remains the static-mesh handoff. Do not describe skeletal/animation, collision/LOD generation or Blueprint workflows as implemented. Build status remains complete; current work is testing, defect fixes and general updates.

## 188. Jinky Microphone Transcription Cancellation (v1.6.479, 2026-12-30)

- `startMicSilenceMonitor()` now keeps an AbortController for the active `/api/jinky/stt` fetch. The returned controller's `stop()` aborts transcription as well as stopping the media tracks, processor and AudioContext. The transcription catch path already suppresses errors after `stopped`, and `finally` clears the active controller. This avoids wasting local Whisper work and avoids processing a late transcript after the user has stopped listening. It does not change microphone permission requirements or make capture always-on.

## 187. Jinky Local Knowledge Cache Privacy (v1.6.478, 2026-12-30)

- The 256-entry local embedding LRU uses complete text as keys to prevent stale-vector reuse and hash-collision ambiguity. Those keys therefore retain source text in memory. `loadLocalRagDocuments()` and `saveLocalRagDocuments()` now clear the cache at index lifecycle boundaries, so replacing, deleting, or reloading the curated index releases previously cached source strings. The cache remains bounded and local; this change does not alter retrieval scores or persisted document data.

## 186. Jinky Retrieval and Office Extraction Refinements (v1.6.477, 2026-12-30)

- Fixed a vector-only retrieval scoring defect: `matchedTerms` was previously incremented only inside the non-vector BM25 branch, leaving the concept-coverage bonus at zero in vector mode. Query coverage is now computed for all modes while BM25 contributions remain disabled for vector-only retrieval. Regression coverage checks both lexical-score coverage metadata and final ranking.
- XLSX worksheet extraction now sorts worksheet numbers numerically, preventing `sheet10.xml` from appearing before `sheet2.xml`. `sortOfficeSheetNames` is a deterministic helper with direct regression coverage. No change to document limits, local-only processing, or archive validation.

## 185. Jinky Voice Synthesis Cancellation (v1.6.476, 2026-12-30)

- `JinkySpeechQueue.cancelAll()` now aborts active as well as pending local TTS fetches. Previously the currently dequeued sentence was no longer present in the pending array and its HTTP synthesis request continued until completion, even though its audio was discarded.
- Tracks synthesis AbortControllers until settlement and clears them on cancellation. Playback stop and epoch checks remain in place. Added regression coverage for the in-flight/dequeued request. All build phases remain complete; general refinement only. CAD/3D printing excluded.

## 184. Jinky Local Retrieval Phrase & Concept Coverage (v1.6.475, 2026-12-30)

- Local retrieval now rewards query concept coverage and exact contiguous multi-term phrases, reducing cases where a chunk matching only one keyword outranks a passage that answers the full query. The scoring is deterministic and local; applies across lexical, hybrid and vector modes.
- Existing scope isolation, citation line ranges, overlap diversity, bounded context, and 256-entry embedding LRU remain intact. Added regression cases for exact phrase ranking and broader concept coverage. All build phases remain complete; general updates only. CAD/3D printing excluded.

## 183. Blender-to-Unreal 5.9 Game Asset Handoff (v1.6.474, 2026-12-30)

- Added Blender FBX batch exporter `scripts/jinky_blender_game_export.py`: per-object static-mesh FBX plus `jinky_asset_manifest.json`, with selected-object preference and safe fallback to visible scene meshes. Exports do not modify source objects.
- UE 5.9 scaffold now creates `Content/Incoming/Blender/` and an editor Python importer at `Scripts/import_blender_game_assets.py`. It recursively imports local FBX files, associated materials/textures and saves under `/Game/GameAssets/`; hard cap 500 files, per-file error reporting, no network/shell/plugin installation.
- Workflow: export from Blender -> copy FBX files into project incoming folder -> execute importer from UE editor Python menu -> inspect scale/materials/collision/LODs. Static mesh handoff only; rigging/animation and automated collision/LOD authoring are not claimed. All build phases remain complete; this is a general update. CAD/3D printing excluded.

## 182. Bounded Jinky Local Embedding Cache (v1.6.473, 2026-12-30)

- **Implemented on main:** deterministic local embedding vectors are reused through a 256-entry LRU cache across retrieval queries. Cache keys contain the complete source text, not document IDs alone, preventing stale vectors after edits; eviction keeps retained cache entries bounded.
- Query ranking, lexical/vector/hybrid modes, project/global eligibility, source citations and context budgets are unchanged. Added regression coverage for editing a document without changing its ID. No new dependency or remote service. All build phases remain complete; general refinement only. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** PDF extraction and richer memory/semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word and improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 181. Jinky Local Retrieval Passage Diversity (v1.6.472, 2026-12-30)

- **Implemented on main:** after relevance scoring, retrieval skips a candidate chunk when it substantially overlaps (at least half of the smaller line range) a passage already selected from the same document. This prevents adjacent overlapping chunks from occupying several top-K slots with near-duplicate context.
- Matching uses source document IDs and exact 1-based line ranges. Different documents and independently located passages remain eligible; existing score ordering, lexical/vector/hybrid modes, scope rules, context budgets and citation formatting are preserved.
- Added regression coverage. No new dependency, cloud processing, model download or storage change. All build phases remain complete; general refinement only. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** PDF extraction and richer memory/semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word and improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 180. Bounded Jinky Knowledge Evidence (`v1.6.471`, 2026-12-30)

- **Implemented on `main`:** each graph concept and relationship now retains at most 40 unique source citations, with a separate `sourceCount` tracking the full unique evidence count. The inspector shows the full count while rendering only the bounded citation sample.
- Added regression coverage with 45 source documents to ensure retained arrays stay capped and full counts remain accurate. No dependency or remote processing. All build phases remain complete; general maintenance only. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** PDF extraction; richer automatic memory curation and semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 179. Jinky Knowledge Graph Inspection (`v1.6.470`, 2026-12-30)

- **Implemented on `main`:** SVG concept nodes and the adjacent concept list are selectable with mouse/keyboard. Selecting a concept reveals mention count, source-location count, linked concepts with edge weights, and up to 20 source locations. Selection is visibly highlighted and the list exposes `aria-pressed` state.
- Data remains sourced from the existing bounded local co-occurrence graph; it does not assert semantic truth. No dependency or cloud processing. All build phases remain complete; general update only. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** PDF extraction; richer automatic memory curation and semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 178. Jinky Visual Local Knowledge Graph (`v1.6.469`, 2026-12-30)

- **Implemented on `main`:** Local Knowledge now includes a deterministic SVG relationship view for the top 24 concepts and up to 48 co-occurrence links. Node size reflects mentions; edge stroke weight reflects shared-chunk count. The evidence list and exact source line citations remain visible beneath the graph.
- Derived from the existing bounded local index and current project/global scope. No new dependency, cloud call or model inference. This is still a co-occurrence navigator, not semantic validation or a full 3D galaxy.
- All build phases remain complete; general Jinky update only. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** PDF extraction; richer automatic memory curation and semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset pipeline.

## 177. Jinky Office ZIP Structure Validation (`v1.6.468`, 2026-12-30)

- **Implemented on `main`:** local Office archive extraction validates EOCD comment boundaries, single-disk ZIP metadata, rejects ZIP64, checks central-directory record and byte bounds, and verifies each selected local header against its central-directory entry.
- Encrypted entries, duplicate selected paths, mismatched filenames/flags/compression methods and data overlapping the central directory are rejected. UTF-8 names are decoded strictly and actual expanded lengths must equal declared lengths. Existing streaming expansion and per-entry/aggregate limits remain in force.
- Added malformed trailing-data and multi-disk ZIP regression cases. No new dependency, upload or cloud processing. PDF extraction remains outstanding.
- All build phases remain complete; this is general maintenance. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer automatic memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 176. Jinky Knowledge Graph Evidence Citations (`v1.6.467`, 2026-12-30)

- **Implemented on `main`:** graph relationship edges now preserve source-document names and exact 1-based line ranges for chunks in which both concepts appeared. The relationship panel surfaces these evidence references.
- Node evidence citations remain intact. Graph relationships are still co-occurrence signals, not semantic validation or causal claims. Existing enabled-document and global/active-project scope rules remain unchanged.
- Added regression coverage for line-level evidence on nodes and edges.
- All build phases remain complete; this is general refinement. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 175. Jinky Office Extraction Safety Refinement (`v1.6.466`, 2026-12-30)

- **Implemented on `main`:** DOCX/PPTX/XLSX ZIP deflate extraction now streams decompressed data in bounded chunks and cancels immediately when per-entry or aggregate expansion budgets are exceeded. This prevents an archive with misleading size metadata from forcing an unbounded decompression buffer.
- Added tests that verify unsupported legacy formats and oversized source archives are rejected before file bytes are read.
- No dependency, server upload, cloud processing or phase reopening. All build phases remain complete; CAD/3D printing excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 174. Jinky Local Office Document Extraction (`v1.6.465`, 2026-12-30)

- **Implemented on `main`:** Local Knowledge file and folder selection now accepts DOCX, PPTX and XLSX. Browser-side ZIP/XML extraction converts Word paragraphs, PowerPoint slide text and spreadsheet cell values into ordinary RAG documents, retaining relative source paths and existing retrieval citations.
- **No external processing:** built-in browser decompression/XML parsing only; no new package, cloud upload, server-side conversion or background scan. Originals are untouched.
- **Bounds:** source archive max 20 MB; individual expanded XML part max 8 MB; aggregate expanded XML max 16 MB; max 128 selected XML parts; extracted text max 200 KB/document; existing 2 MB total/30-document index limits still apply.
- **Not supported:** PDF, legacy binary .doc/.ppt/.xls, password-protected archives and unsupported compression. PDF remains an outstanding extraction capability.
- Added `tests/jinky-office-extraction.test.ts` and `test:jinky-office-extraction` script. No test/CI result is recorded here.
- All build phases remain complete; this is general refinement. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; simulation lab; Blender-to-Unreal 5.9 game-asset workflow.

## 173. Jinky Local Knowledge Storage Hardening (`v1.6.464`, 2026-12-30)

- **Implemented on `main`:** added `normalizeRagDocumentCollection` as the local knowledge storage-boundary validator. Load/save now re-sanitize documents, discard duplicate IDs, and enforce both maximum document count and aggregate 2 MB storage budget.
- **Limits:** 30 documents, 200 KB per document and 2 MB total. Existing document contents, scope, enabled state, and IDs are preserved when valid.
- **Coverage:** added regression coverage for duplicate IDs and aggregate byte-budget behavior.
- **Privacy/status:** browser-local only; no cloud, dependency, background scan or phase reopening. CAD/3D printing excluded. All build phases remain complete.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF/Office extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset pipeline.

## 172. Jinky Curated Persistent Memory (`v1.6.463`, 2026-12-30)

- **Implemented on `main`:** dedicated create/edit/delete memory-note controls in `JinkyLocalRagPanel.tsx`.
- **Storage and retrieval:** memory notes are stored as ordinary `Memory/...` RagDocuments through the existing `onChange` persistence path. Existing local retrieval makes enabled notes available as grounded context; source filenames and line citations are preserved. Existing knowledge backup includes the notes.
- **Scope and controls:** global or active-project scope follows the panel selector; notes can be disabled from retrieval using the existing document checkbox, edited or explicitly deleted.
- **Limits/privacy:** same bounded localStorage index (30 docs, 200 KB/document, 2 MB total); no extra database, cloud call, automatic conversation capture or background folder scan.
- **Remaining:** automatic memory curation; semantic/visual knowledge galaxy and PDF/Office extraction; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word; vision; model/context continuity; supported personal integrations; simulation lab; Blender-to-Unreal 5.9 game-asset workflow. CAD/3D printing excluded. All build phases remain complete.

## 171. Jinky Local Knowledge Relationship Map (`v1.6.462`, 2026-12-30)

- **Implemented on `main`:** deterministic local concept extraction/co-occurrence graph in `src/utils/jinkyLocalRag.ts`; relationship panel in `src/components/jinky/JinkyLocalRagPanel.tsx`.
- **Behaviour:** uses enabled global documents and active-project documents, extracts candidate named terms/code identifiers from chunks, and displays bounded top concepts and strongest co-occurrence links with contributing filenames.
- **Trust boundary:** an edge means two extracted terms occur in the same chunk; it is not a semantic claim. Retrieval excerpts and line citations remain authoritative. This is a lightweight relationship navigator, not a semantic/3D knowledge galaxy.
- **Privacy:** no external API, cloud inference, new dependency, background scan or model download. Derived from the curated local index.
- **Remaining:** live Windows CUA acceptance, natural-language planner and pointer-interruption integration; richer editable persistent memory and semantic/visual knowledge graph; PDF/Office extraction; full-duplex voice/wake word; vision; model/context continuity; supported personal integrations; simulation lab; Blender-to-Unreal 5.9 game-asset workflow. CAD/3D printing excluded. All build phases remain complete.

## 170. Jinky Cua Driver Action & Accessibility Integration (`v1.6.461`, 2026-12-30)

- **Implemented on `main`:** `server/services/cua/cua-driver-adapters.ts` bridges Cua Driver's documented CLI `call` interface into the existing PanelForge CUA orchestrator's capture/input/accessibility adapters. The screenshot response's one-use `capture_id` is carried on the frame and bound to pixel actions; screenshot coordinate scaling is accounted for. Cua Driver supplies active-window context and UI Automation window trees, plus click, type, key and scroll calls.
- **Routing:** when installed, Jinky checks/starts the Cua Driver daemon when a user explicitly starts a Computer Use session, then uses the Cua Driver adapters. Without it, existing native Node screen/input adapters remain the fallback. Local vision provider remains explicitly configured; no implicit cloud inference.
- **Safety retained:** local-only API, explicit session consent, strict CUA action schema validation, sensitive-window redaction before vision, high-impact confirmation queue, audit records, stuck-loop detection, step bounds and Emergency Stop. Cua Driver calls run through its own local permission gate.
- **Important limitation:** this is CLI-backed integration through `cua-driver call`, not a direct MCP stdio client. The Cua Driver daemon must be reachable in the interactive desktop session. Native pointer-interruption behavior is not yet unified with Cua Driver's synthetic cursor model.
- **Live Windows acceptance still required:** confirm driver discovery after install, daemon status/autostart, screenshot capture ID propagation, 100% and multi-monitor coordinate accuracy, accessibility tree extraction, action read-back, redaction, high-impact approval and stop behavior. No local desktop was available for acceptance here.
- **Remaining:** natural-language planner integration outside the dedicated panel; Cua Driver edge-case/Windows acceptance; persistent second-brain/memory graph and PDF/Office extraction; full-duplex/wake-word voice; vision improvements; model/context continuity; supported personal integrations; simulation lab; Blender-to-Unreal 5.9 game-asset pipeline. CAD/3D printing excluded. All build phases remain complete.

## 169. Jinky Cua Driver Dependency Management (`v1.6.460`, 2026-12-30)

- **Implemented on `main`:** managed local-only Cua Driver status, install and start endpoints in `server/services/jinky-cua-services.ts`; install/start controls and daemon/logon-task status in `src/components/jinky/JinkyCuaPanel.tsx`.
- **Install path:** uses the official standalone Windows driver installer `irm https://cua.ai/driver/install.ps1 | iex`. Installation is initiated by an explicit user click and server-side local confirmation; the installer validates release checksums and Authenticode signature. Logon auto-start is registered where Windows permissions allow; a one-time UAC prompt may appear. The panel can start the daemon on demand.
- **Clarification:** the user's `irm https://cua.ai/install.ps1 | iex -Select cua-driver` mixes the Cua CLI bootstrap with a PowerShell parameter form that is not the documented standalone driver installer. Cua's Windows standalone driver installer is the `/driver/install.ps1` URL. The CLI installer is a separate path.
- **Boundary:** PanelForge's existing CUA execution loop still uses its existing Node native drivers. This update manages the separate Cua Driver install/runtime but does not yet route screen capture and actions through its MCP tools. Do not describe Cua Driver action integration as complete.
- **Remaining:** wire Cua Driver MCP tools into the CUA action provider and Jinky's natural-language planner; native accessibility support and live Windows acceptance; persistent second-brain/memory graph and PDF/Office extraction; full-duplex/wake-word voice; vision improvements; model/context continuity; personal integrations; simulation lab; Blender-to-Unreal 5.9 pipeline. CAD/3D printing excluded. All build phases remain complete.

## 168. Jinky Local Knowledge Folder Indexing & Backup (`v1.6.459`, 2026-12-30)

- **Implemented on `main`:** `cd9b19221fe057cd9e740cef321b7df6b6b4ed73` (safe relative source paths), `1ac64e80c36399f52cfa052f72175dbe6791a4f9` (explicit folder selection), `1f800fd37e5b3f359bb833a7533a351c720865a7` (JSON backup import/export).
- **Delivered:** explicitly selected folder indexing for supported local text/Markdown/code/structured files; relative paths are preserved in retrieval source labels; curated knowledge index can be exported and reimported as versioned JSON with per-document validation, duplicate-ID rejection and existing storage limits.
- **Privacy:** no background scanning, watcher or cloud upload; source files untouched; user initiates folder selection and backup operations.
- **Existing limits:** 30 docs, 200 KB/document, 2 MB total; PDFs, Office binaries and image indexing are not included in this update.
- **Remaining:** cross-session/project memory beyond browser localStorage; richer semantic entity/relationship graph and visual knowledge galaxy; broader document extraction; CUA planner/accessibility integration; full voice, vision, model continuity, supported service integrations, simulation and Blender-to-Unreal 5.9 game-asset pipeline.
- **Live local acceptance:** select folder, inspect nested path citations, export/import backup, confirm limits and duplicate handling. No local test performed here. General updates only; build phases remain complete.

## 167. Jinky CUA Workspace Integration (`v1.6.458`, 2026-12-30)

- **Implemented on `main`:** `d1154d35b484b2117e8e4595a2a9926739751cce` (CUA API service), `31a38a43384529eb0644556227025fa30649d222` (server registration), `85df0cca9dcdcde7d4a167f78dfe8de871be36dc` (UI panel), `45eac70b34ef8a5ae69829318f24ddd084dd857c` (workspace mount), `ecd8e1ebd0e6a5f8518bde62b1e43e2dc17320ff` (polling correction).
- **Delivered:** local-only CUA status/audit/session/stop/approval endpoints and a dedicated Jinky workspace panel. Explicit consent is required per session; high-impact actions require separate approval; stop declines outstanding approvals. Existing redaction, emergency stop, pointer interruption and stuck-loop protections remain in the orchestrator.
- **Prerequisites:** native desktop packages must be present and loadable. Configure local vision explicitly with `CUA_VISION_PROVIDER=local-openai` and a loopback `CUA_VISION_ENDPOINT` when using a local multimodal model. No external provider is silently used. No packages were downloaded. Accessibility adapter remains unavailable.
- **Remaining:** natural-language planner integration; native accessibility support; live Windows driver/vision acceptance; full-duplex voice interruption and wake word; richer second-brain/memory graph; model switching/context continuity; supported personal-service integrations; simulation lab; Blender-to-Unreal 5.9 game asset workflow.
- **Live local acceptance** remains user-side; no local test performed in this update. General updates only; build phases remain complete.

## 166. Jinky Voice Spoken Interruption During Local Inference (`v1.6.457`, 2026-12-30)

- **Implemented on `main`:** `4f7ce7338148f7bfafe5b56fd4424a516b39101f`.
- **Changed:** local mic capture stays active while the model is generating, while still pausing during Jinky's own TTS playback. A transcript captured during inference aborts the current turn and is automatically submitted as the next turn once the aborted turn settles.
- **Existing controls retained:** mic remains explicitly enabled by the user; voice stop/clear commands and pending-patch protection remain.
- **Limitations:** not full-duplex barge-in while TTS is speaking, not a wake-word engine, and not always-on listening.
- **No dependencies or models added.** No live Windows test performed.
- **Remaining Jinky capability work:** full-duplex TTS interruption, optional wake word, unified hands-free lifecycle; knowledge/memory graph; integrated CUA; vision; model switching/context continuity; supported personal-service integrations; simulation lab; Blender-to-Unreal 5.9 game-asset pipeline.
- **Next:** continue upgrading voice lifecycle and hands-free operation as one integrated stage, then move through the other capability groups. General updates only; all build phases remain complete.

## 165. Jinky Cross-Model Local Assistant Operating Contract (`v1.6.456`, 2026-12-30)

- **Implemented on `main`:** `b812b1f8d473ff3932118ff139f0fea57e47b12c`.
- **Changed:** `server.ts` adds one shared system-prompt operating contract for Jinky across all selected local models and assistant modes: identity/continuity, local-first tool use, capability-led orchestration, project and knowledge context, voice parity, consent-based CUA, connected creative workflows and truthful completion reports.
- **3D scope:** Prompt now targets Blender-to-Unreal Engine 5.9 game assets and integration. CAD and 3D printing are explicitly excluded.
- **No dependencies or model downloads.** No live local Windows tests were performed.
- **Remaining Jinky capability work:** unified voice; stronger local second-brain/memory retrieval; integrated CUA; vision; model selection and continuity; supported personal-service integrations; and the full Blender-to-Unreal game-asset pipeline.
- **Next action:** Inspect and upgrade the existing voice stack as one integrated workflow, then continue through the remaining capability groups in substantial compatible batches. Preserve the completed-build status; all work remains general updates only.

## 164. CartelLife3D v2 — Fix `companionMaps: []`, Broaden `SM_C2C_*` Scan & Cohesive Style Families (`v1.6.455`, 2026-12-30)

- **Windows confirmation from `v1.6.454` JSON:** Real `Downtown_West` scan succeeded cleanly (`wall: 15`, `window: 12`, `door: 10`, `roof: 10`, `awning: 6`, `column: 8`, `sign: 10`, `tree: 6`, `bench: 4`, `planter: 4`, `prop: 8`, `lamp: 4`, **`dwModularPlotParts: 175`**). Revealed `companionMaps: []`, `c2cInteriorProps: 0`, and `hvac: 0`.
- **Implemented (`v1.6.455`, VERIFIED Linux only — Windows rebuild pending):**
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: `_new_district()` falls back to `EditorLoadingAndSavingUtils.new_blank_map(False)`, `_save_district_map()` uses `EditorLoadingAndSavingUtils.save_map(world, map_pkg)` + `save_current_level()` fallback + `.umap` disk check + `companionMapErrors` logging; added cohesive `Downtown_West` style-family matching (`build_a`/`b`/`c`/`d`, `cafe_a`) per building; broadened `hvac` keywords; logged `c2cGlbFilesCount` & `c2cGlbSamples`.
  - `server/services/jinky-game-projects.ts`: added `import os from 'node:os';` and scanned all sibling directories in `storage/jinky-projects/` + `Desktop` for existing `SM_C2C_*.glb` props.
- **Validation (Linux container):** Python AST clean; mock-`unreal` test verified all 4 companion maps save via `save_map()` despite `save_current_level()=False` / `new_level()=False` and cohesive style-family matching on `WestMarket_Cafe`; `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. No `.git` remote in this container.
- **Exact next action:** Push **`v1.6.455`** to GitHub, pull into `C:\PanelForge`, click **Build PBR Map**, check the updated `CartelLife_MapBuild_Result.json` (`companionMaps` should list all 4 maps and `c2cInteriorProps > 0`), then **Package .exe**.

## 163. CartelLife3D v2 — Harden Modular `Downtown_West` Discovery & Wire Real Streetlamps (`v1.6.454`, 2026-12-30)

- **Why:** User confirmed the modular `Downtown_West` approach; scanner audit caught a real substring bug (`'tree'` matching `'street'`), thin walls stealing into `building`, missing `get_bounds()` fallback, and unused `props["lamp"]`.
- **Implemented (`v1.6.454`, VERIFIED Linux only — Windows rebuild & playtest pending):**
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: fixed word-boundary matching in `_find_downtown_west_props()` (lamp/bench/planter checked before tree) and `_find_downtown_west_arch_meshes()` (so `SM_StreetStore_*` isn't skipped), kept thin modular walls out of `building` (`min(dx, dy) < 250cm` + part tokens), added extra wall tokens & higher variety caps, added `get_bounds()` fallback in `_get_mesh_bbox_info()`, wired real `Downtown_West` streetlamps across all 4 companion maps & parks, and logged `dwArchSamples` + `dwPropPool` in `CartelLife_MapBuild_Result.json`.
- **Validation (Linux container):** Python AST clean; mock-`unreal` unit test verified `SM_ShopWall_01` / `SM_BuildingThinFacade` / `SM_Stucco_01` / `SM_BrickCorner_01` → `wall`, `SM_StreetShop_Full` → `building`, `SM_StreetLamp_01` → `lamp`, `SM_StreetBench_01` → `bench`, `SM_Tree_01` → `tree`, `get_bounds()` fallback, and `14/8/4/8` real DW lamps (`0` cube poles) across all 4 maps. No `.git` remote in this container.
- **Exact next action:** Push **`v1.6.454`** to GitHub, pull into `C:\PanelForge`, click **Install / Update CartelLife3D** → **Build PBR Map** → **Package .exe** → inspect and share `dwArchPool` / `dwArchSamples` / `dwPropPool` if any category is `0`.

## 162. CartelLife3D v2 — Distinct Custom Companion Districts, Parks, Fountains & Shop Rows (`v1.6.453`, 2026-12-30)

- **Why:** User asked for custom buildings, plots, parks, shops, and different layouts inspired by `Downtown_West` so the other maps don't look like clones of `Downtown_West` (home).
- **Implemented (`v1.6.453`, VERIFIED Linux only — Windows rebuild & playtest pending):**
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `grass`/`water` discovery + `M_ParkGrass`/`M_ParkWater` PBR fallbacks in `_find_downtown_west_materials()`, plus `_spawn_plaza_pad()`, `_build_custom_park()`, `_build_shop_row()` (semantic frontage/depth mapping so E/W storefronts sit flush), and `_build_custom_tower()` (3–5 story modular towers with setback penthouses).
  - Kept `L_CartelBlock_Main` (`Downtown_West`) untouched as "home" and rebuilt all 4 companion maps:
    - `L_CartelCity_Main` (*Midtown Commons & Market Row*): park-framing boulevard loop, `38m×38m` central park (fountain, gazebo, kiosk, 14 trees), 5-shop West Market Row, North/South Cafe Strips, East 3–5 story towers & plazas (2,893 actors / 37 buildings).
    - `L_Cartel_Warehouses` (*Harbor Freight & Brick Dockyards*): freight warehouses, 4 small Customs/Diner booths, South Worker's Pocket Park (`38m×26m`, fountain, kiosk, 10 trees), brick factory lofts, cranes & `SM_C2C_*` vehicles (1,055 actors / 15 buildings).
    - `L_Cartel_Mansion` (*Hillside Estates & Botanical Gardens*): `72m×24m` Central Botanical Garden & Reflecting Pool Park inside the estate loop drive, 2-story Mansion + blue water pool, guest villas, West Boutique Strip, East Villas, north skyline ridge (885 actors / 12 buildings).
    - `L_Cartel_Airport` (*Skyport Terminal & Cargo Strip*): runway + service loop + Hangar + 2-story Terminal + control tower, `21m×20m` Skyport Pickup Mini-Park (fountain, kiosk, 6 trees), 3-shop Airport Strip, 3–4 story Hotel/Office towers, and `SM_C2C_*` props (910 actors / 11 buildings).
- **Validation (Linux container):** Python AST clean, `M_ParkGrass`/`M_ParkWater` fallback test passed, full mock-`unreal` build of all 4 maps passed (**0 road collisions, 0 park collisions, 0 pairwise building overlaps**), `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. No `.git` remote in this container.
- **Exact next action:** Push **`v1.6.453`** to GitHub, pull into `C:\PanelForge`, click **Install / Update CartelLife3D** → **Build PBR Map** → **Package .exe** → fast-travel across all 4 custom districts to inspect.

## 161. CartelLife3D v2 — Custom Modular Buildings From Real `Downtown_West` Assets (`v1.6.452`, 2026-12-30)

- **Why:** User asked to build custom plot buildings and fill companion maps directly from real brick/wall/architectural assets inside `/Game/Downtown_West`.
- **Implemented (`v1.6.452`, VERIFIED Linux only — Windows rebuild & playtest pending):**
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `_get_mesh_bbox_info()`, `_find_downtown_west_arch_meshes()` (9 categories: `building`, `wall`, `window`, `door`, `roof`, `awning`, `column`, `sign`, `hvac`), `_spawn_fitted_dw_mesh()` (auto-rotates Y-oriented meshes, grounds flush on `base_z`, centers pivot, preserves native multi-slot brick/mortar/trim materials), and `_build_custom_dw_building()` (hollow walkable 1–2 story custom plot buildings + solid multi-story skyline buildings).
  - `_spawn_plot_or_shell()` and `_build_from_downtown_west()` now prefer real `Downtown_West` modular architecture over Blender `SM_CL_*.glb` shells (opt back in with `CL_PREFER_BLENDER_PLOTS=1`), keep all 28 sculpted `SM_C2C_*` Blender interior props, replace plain skyline boxes across all 4 companion maps, and log `dwArchPool` / `dwModularPlotParts` / `c2cInteriorProps` to `CartelLife_MapBuild_Result.json`.
- **Validation (Linux container):** Python AST clean (2,189 lines), mock-`unreal` unit test verified `Safehouse` (28 DW parts) + 2-story `Mansion` (58 DW parts) + Y-axis yaw compensation, `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. No `.git` remote in this container.
- **Exact next action:** Push **`v1.6.452`** to GitHub, pull into `C:\PanelForge`, click **Install / Update CartelLife3D** → **Build PBR Map** → **Package .exe** → playtest.

## 160. CartelLife3D v2 — Fix All 9 Live Playtest Issues (`v1.6.451`, 2026-12-30)

- **Windows confirmation:** **`v1.6.450`** resolved `CL3D-009` (`C7595` & `C4883`), compiled cleanly, built maps, packaged, and ran live on Windows.
- **Playtest defects fixed (`CL3D-010`, VERIFIED Linux only — Windows rebuild/playtest pending):**
  1. **Women & outfit diversity:** Dynamic `AssetRegistry` loading of `/Game/CitySampleCrowd/Character/Female` (+ cook entry), `ApplyFabricTintToMesh()` across top & pants vector params, 12 shirt + 6 pants colors, subtle female height scaling, and 10 pedestrians (6 women + 4 men).
  2. **Cars stuck to roads:** `build_cartel_life_world.py` emits `CL_RoadLoop_*` markers from real road hits; `PopulateWorldEntities()` builds offset `±160cm–210cm` lanes for all 6 traffic vehicles; `UpdateTrafficCruise()` adds forward bumper collision trace & smooth turns.
  3. **No plots in roads:** 5-point `_footprint_is_clear_non_road()` rejects roads/asphalt/roofs before placing any of the 5 plots; `CL_Spawn_PlayerCar` snaps to paved road.
  4. **Sculpted Blender props & better plots:** `syncOrExportC2cPropsForCartelLife()` copies or exports all 28 sculpted `CouchToCartel59` `SM_C2C_*.glb` props into `Content/Models/` during `buildCartelLifePbrMap()`; upgraded `_spawn_building_shell()`, dressed all 5 interiors with `SM_C2C_*`, and loaded sculpted meshes in `ACartelStation::BuildVisuals()`.
  5. **Rich companion maps:** Added loop roads, curbs, crosswalks, yellow lane dashes, skyline towers, streetlamps, `Downtown_West` scenery, `SM_C2C_*` hero props, and `CL_RoadLoop_*` markers to all 4 companion maps.
  6. **Map, Waypoint, Next Day & Direct Hotkeys:** Added **`MAP [M]`**, **`NEXT DAY [N]`**, **`[Alt] Cursor`** pills, `[1]`–`[4]` direct hotkeys (no phone needed), pulsing gold 3D `ObjectiveBeaconActor`, Row 2 directional compass readout, and clickable minimap with pulsing `MapObjectiveDot`.
- **Validation (Linux container):** Python AST clean, 16/16 template files balanced & `Printf`-clean (`Construct` 563 lines), all 6 `blender_c2c_*` bundles exist on disk (`28` GLBs), `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. No `.git` remote in this container.
- **Exact next action:** Push **`v1.6.451`** to GitHub, pull into `C:\PanelForge`, click **Install / Update CartelLife3D** → **Build PBR Map** → **Package .exe** → playtest.

## 159. Fix UE 5.9 MSVC `C7595` & `C4883` Compile Errors (`v1.6.450`, 2026-12-30)

- **Windows confirmation:** **`v1.6.449`** resolved the UTF-16LE `.uproject` HTTP 400 (`CL3D-008`), and 5/7 C++ files compiled cleanly under MSVC 14.52.
- **Remaining compile errors reported (`CL3D-009`, `ExitCode=6`):**
  1. `CartelGameSubsystem.cpp(1653,58)` & `(1943,32)`: `C7595` from unescaped literal `%` in `70%+` and `+14%`.
  2. `SCartelHudWidget.cpp(26)`: `C4883` because `SCartelHudWidget::Construct()` was 1,908 lines.
- **Implemented (`v1.6.450`, VERIFIED Linux only — Windows re-compile pending)**:
  - Escaped `70%%+` and `+14%%` in `CartelGameSubsystem.cpp` and verified zero stray `%` or arg mismatches across all 16 template files.
  - Promoted `MakeRoundBrush`, `MakePhoneBtnStyle`, `MakePhoneBtn`, `MakeBtn` and extracted `BuildPhoneOverlay()` (586 lines), `BuildModalsOverlay()` (419 lines), and `BuildEmpireDrawersOverlay()` (336 lines) in `SCartelHudWidget.{h,cpp}`, cutting `Construct()` to 548 lines.
- **Exact next action**: Push **`v1.6.450`**, pull to `C:\PanelForge`, click **Install / Update CartelLife3D**, then run **Build PBR Map**.

## 158. Fix HTTP 400 on UTF-16LE/BE BOM `.uproject` Files (`v1.6.449`, 2026-12-30)

- **Reported error (Windows):** `POST /api/jinky/game-builder/projects/install-cartel-life` returned HTTP 400 (`Unexpected token '', "{\u0000\r\u0000\n\u0000\t\u0000"... is not valid JSON`) because `C:\PanelForge\storage\jinky-projects\cartellife3d\Cartellife3d.uproject` was saved as UTF-16LE with BOM (`0xFF 0xFE`).
- **Implemented (`v1.6.449`, VERIFIED Linux only — Windows confirmation pending)**:
  - `server/services/jinky-game-projects.ts`: added `readTextAutoBomWithInfo()` / `readTextAutoBom()` supporting UTF-8, UTF-8 BOM, UTF-16LE BOM, and UTF-16BE BOM; applied to `installCartelLifeModule()`, `installC2cCppModule()`, `listGameProjects()` (`project_meta.json`), `readPbrManifestCounts()` (`manifest.json`), and `buildCartelLifePbrMap()` (`result.json`). Automatically rewrites UTF-16 `.uproject` files as UTF-8 even if the module is already registered.
  - `tests/jinky-game-projects.test.ts`: added regression test for UTF-16LE (fresh + re-run normalization) and UTF-16BE `.uproject` files.
- **Validation (Linux container)**: `tests/jinky-game-projects.test.ts`, `compile_applet`, `lint_applet`. No `.git` remote in this container.
- **Exact next action**: Push **`v1.6.449`** to GitHub, pull into `C:\PanelForge`, click **Install / Update CartelLife3D**, then continue Windows map rebuild/compile/package/playtest.

## 157. CartelLife3D v2 — Automatic Unique Crowd Variety & Mixamo/Fab Pool Scanner (`v1.6.448`, 2026-12-30)

- **Why**: User asked to avoid identical-looking pedestrians automatically; Mixamo has no public download API and forbids automated scraping, so we shipped automatic variety locally inside `CartelEntities.cpp`.
- **Implemented (`v1.6.448`, VERIFIED Linux only)**:
  - Activated `OptionalTint` on outfit meshes in `AssembleCrowdCharacter()`.
  - `ACartelNPC::BuildProceduralBody()` now generates **800+ unique `CitySampleCrowd` combinations** (5 heads excluding player `m_004`, 4 tops, 2 pants, 2 shoes, 10 street fabric tints), **wealth-matched dressing** (`Poor/Destitute` casual vs `Wealthy+` tailored blazers/slacks), faction jacket tints (`crimson` Rivals, `emerald` Crew/PlotGuards), and **automatic `AssetRegistry` pool scanning** of `/Game/CartelLife/Characters/` so any dropped-in Mixamo/Fab SkeletalMeshes auto-distribute uniquely with zero renaming.
- **Validation (Linux container)**: static C++ audit, `12/12` `tests/jinky-game-projects.test.ts`, `compile_applet`, `lint_applet`.
- **Exact next action**: Push **`v1.6.448`** to GitHub, pull to `C:\PanelForge`, rebuild maps/compile/package/playtest.

## 156. CartelLife3D v2 — Sync Refresh & Remaining MSVC Ternary Cleanup (`v1.6.447`, 2026-12-29)

- **Why**: Concurrent GitHub push landed at `v1.6.445` and panel reported nothing to sync; fixed the last `*FString::Printf` ternary (`CapLabel` in `CartelGameSubsystem.cpp`) and remaining positional `unreal.Rotator(0, 0, 0)` calls inside `_setup_district_atmosphere`/`_spawn_plot_or_shell` (`build_cartel_life_world.py`), carrying forward all `v1.6.446` fixes cleanly.
- **Validation (Linux container)**: zero `*FString::Printf` left across template, Python AST clean, `12/12` `tests/jinky-game-projects.test.ts`, `compile_applet`, `lint_applet`.
- **Exact next action**: Push **`v1.6.447`** to GitHub (confirm top heading in `docs/project/PROJECT_CHANGELOG.md` is `v1.6.447`), then run Windows UE 5.9 map rebuild/compile/package/playtest.

## 155. CartelLife3D v2 — Pre-Flight Windows Audit (`v1.6.446`, 2026-12-29)

- **Caught & fixed before Windows UE 5.9 build**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: converted positional `unreal.Rotator(roll, pitch, yaw)` calls on both `DirectionalLight` sun spawns and all 3 `yaw=90` `PlayerStart` spawns (`Warehouses`, `Mansion`, `Airport`) to explicit keyword arguments `unreal.Rotator(roll=0.0, pitch=..., yaw=...)`.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.cpp`: extracted `BossBadge` into a local `FString` before `FString::Printf()` in `TakeoverPlotsBox` for clean MSVC compilation.
- **Validation (Linux container)**: zero remaining positional non-zero `unreal.Rotator(...)`, `12/12` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. No `.git` remote in this container.
- **Exact next action**: User runs Windows UE 5.9 rebuild, compile, package, and playtest from `C:\PanelForge`.

## 154. CartelLife3D v2 — Physical Plot Guard NPCs, Visual 4-District World Map & Quick-Buy Properties/Homes/Vehicles/Weapons (`v1.6.445`, 2026-12-29)

- **Input from user**: Confirmed building all remaining optional polish items (`v1.6.445`) before Windows UE 5.9 testing.
- **Implemented (`v1.6.445`, VERIFIED Linux only)**:
  - All C++ edits strictly inside existing **16 template files** under `scripts/cartel_life_3d/template/`:
    - `CartelEntities.cpp`: `PlotGuard` prompt shows guard `Level`, `Protection`, `WeaponTier`, and `Loyalty`.
    - `CartelGameSubsystem.{h,cpp}`: idempotent `SyncPlotGuardActors()` spawns active non-busted `PlotGuard` recruits outside owned `CL_Banner_*` doorways (max 2/anchor, 12 total), wired into `ApplyTurfVisuals()`, `HireCitizenById()`, `FireRecruitById()`, `CycleRecruitRole()`. Added `GetPlotGuardCount()`, `GetDistrictPlotCounts()`, tier labels/costs, `BuyCoreProperty()` (`Laundromat`/`GrowHouse`/`Warehouse`/`Mansion`), `BuyNextHomeTier()`, `BuyNextVehicleTier()`, `BuyNextWeaponTier()`.
    - `SCartelHudWidget.{h,cpp}`: visual clickable `2×2` 4-district heat map in `ROUTES` / `WORLD MAP` (`[HERE]`/`[BOSS!]`, live heat bar, Owned/Rival counts, 1-click `TRAVEL`), scrollable Quick-Buy panel in `PROPERTIES` (4 fronts + Home/Vehicle/Weapon tier upgrades), and live `Guards: X` count + 1-click `Travel` button on each plot card in `TURF WARS`.
  - `CITY_AND_EMPIRE_DESIGN.md`: added Section 8.5 including all 7 exact optional SFX drop-in hooks (`/Game/CartelLife/Audio/S_deal|wash|hide|mix|fail|upgrade|victory`).
- **Validation (Linux container)**: static C++ audit, `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. No dependency changes; no `.git` remote in this container.
- **Exact next action**: Sync repo to `C:\PanelForge`, commit/push from Windows, rebuild maps via `build_cartel_life_world.py`, compile UE 5.9 module, package `.exe`, and playtest. Optional external asset drops: Fab/Mixamo meshes and WAV cues for the 7 audio hooks.

## 153. CartelLife3D v2 — Dedicated 4-Map World Builder, Dynamic Heat Districts, Boss Strongholds, Defenses, Loyalty Quests & Live Plot Banners (`v1.6.444`, 2026-12-29)

- **Input from user**: Requested continuing with the extra gameplay & map upgrades and automatically adding helpful improvements while reporting what was suggested and added.
- **Implemented (`v1.6.444`, VERIFIED Linux only)**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added dedicated spacious 4-map world builder (`L_CartelCity_Main`, `L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`) alongside `L_CartelBlock_Main`, registered all 5 maps in `DefaultGame.ini` `+MapsToCook`, added `CL_Banner_*` plot banners, district landmarks & lighting, wide outer truck ring, and `companionMaps` result logging.
  - Existing **16 template files** under `scripts/cartel_life_3d/template/` (`CartelTypes.h`, `CartelGameSubsystem.{h,cpp}`, `SCartelHudWidget.cpp`):
    - **Dynamic Heat Districts** (`MainCity`, `Warehouses`, `Mansion`, `Airport`, cooling `-14` active / `-28` away overnight) wired to `FastTravelToZone()`, top emblem meta readout, and `PROPERTIES`/`ROUTES` summaries.
    - **Live Physical Plot Banners** (`ApplyPlotBannerVisuals()`): emerald = Player, red = Rival, gold = Boss Stronghold.
    - **Loyalty Missions & Informant Betrayals**: captured recruits `<55%` loyalty trigger `[TRUST QUEST]` (`CompleteLoyaltyMission` button in `RECRUITS`); ignored `<45%` risk overnight informant leaks (`+14%` district heat, `BetrayalEventsCount++`).
    - **Plot Defense Upgrades**: `Open → CCTV ($900) → Shutters ($2,200) → Turrets ($4,200)` Clean Cash via `+Def` button in `TURF WARS`, reducing overnight counter-raid loss risk.
    - **Named Rival Lieutenants & Boss Strongholds**: every 3rd wave spawns `[BOSS]` plot w/ `Tycoon` defender, `2×` income/bribe, `1.5×` Dirty loot, `+$1,000 Clean`, `+1 WeaponTier` (up to 5).
    - **Bonus auto-added**: `+MapsToCook` auto-registration for all 5 maps, trophy counters (`BossesDefeatedCount`, `LoyaltyQuestsCompleted`, `BetrayalEventsCount`), top emblem heat readout + 4-district breakdown, and 1-click `Trust Quest` / `+Def` buttons. Cleaned duplicate `captured` bool read in `LoadSlot()`.
  - `CITY_AND_EMPIRE_DESIGN.md`: updated Section 8.4 as implemented.
- **Validation (Linux container)**: `py_compile`, static C++ audit, `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. No dependency changes; no `.git` remote in this container (sync to `C:\PanelForge`).
- **Exact next action**: User runs final Windows UE 5.9 build/map-gen/playtest (sync repo to `C:\PanelForge`, run `build_cartel_life_world.py`, compile & package `.exe`).

## 152. CartelLife3D v2 — Reference HUD, Proximity Recruit Cards, Citizen Wealth Tiers/Stats, Takeover Plots & Endless Rival Waves (`v1.6.443`, 2026-12-29)

- **Input from user**: Requested enhancing UI inspired by `public/assets/aistudio/image_83dd6eff_6664c325.jpg`, preventing recruit portrait clutter via proximity cards while keeping full management in a tab, 7 citizen wealth tiers (`poor → rich`, `$0` rob possible on broke targets) with full stats/levels, hiring requirements & high-tier job restrictions, takeover plots transferring surviving enemy recruits on victory, endless enemy/plot wave design, and extra gameplay/map-design suggestions.
- **Implemented (`v1.6.443`, VERIFIED Linux only)**:
  - Kept all C++ edits inside the existing **16 template files** under `scripts/cartel_life_3d/template/`:
    - `CartelTypes.h`: `ECartelWealthTier` (`Destitute → Tycoon`), `ECartelRecruitRole`, `ECartelPlotKind`, `FCartelCitizenProfile`, `FCartelTakeoverPlot`, and extended `FCartelGameState`.
    - `CartelEntities.{h,cpp}`: `CitizenId` binding and detailed pedestrian `[E]` prompt showing wealth tier, level, job title, `$0–$X` clean rob range, and protection.
    - `CartelGameSubsystem.{h,cpp}`: citizen generator, hiring gates (`Rep`/`Charisma`/`HomeTier`/`Clean Cash`), executive job gating (`Wealthy+` refuse `StreetRunner`/`WarehousePacker`), `$0`-capable robbery balance, crew automation/defection risk, 6 initial takeover plots, endless procedural rival waves (`SpawnRivalWavePlot`), overnight counter-raids, surviving recruit transfers on Attack/Bribe takeover, backward-compatible save/load, and 4 new drawer toggles.
    - `SCartelHudWidget.{h,cpp}`: reference-inspired top bar (gold emblem, green `DIRTY CASH` tile, gold `CLEAN CASH` tile, 8-segment Heat meter, rounded nav pills `PROPERTIES`/`RECRUITS`/`ROUTES`/`TURF WARS` w/ live badges), **bottom-left max-3 proximity recruit cards** (`MSC`/`STL`/`CHR`/`LOY` mini bars + `+X MORE CREW` badge), bottom-right quick action tiles (`WORLD MAP`/`FRONTS`/`MANAGE CREW`), and 4 rounded scrollable drawers (`RECRUITS`, `TURF WARS`, `PROPERTIES`, `ROUTES`) using pre-allocated reusable brushes (zero per-frame allocation) while preserving the handheld smartphone UI. Fixed `SBox::Padding` inside `MakeHeatSegment`.
    - `CITY_AND_EMPIRE_DESIGN.md`: added Section 8 with full system breakdown + gameplay/map-design suggestions.
- **Validation (Linux container)**: static C++ audit (`CPP_FILES=13`, 105 `Sub->` calls verified, 16 template files intact), `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. No dependency changes; no `.git` remote in this container (sync to `C:\PanelForge`).
- **Exact next action**: Proceed to **`v1.6.444`** dedicated spacious multi-map world builder (`L_CartelCity_Main`, `L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`) before final Windows build testing.

## 151. CartelLife3D v2 — Wanted Stars, Corrupt Cop, Market Spikes, Cartel Diplomacy, Street Errands, Auto-Save, Fast Travel & Empire Ops (`v1.6.442`, 2026-12-29)

- **Input from user**: Requested implementing all 6 gameplay suggestions (Wanted Stars 1–5, Corrupt Cop/Bribe Contact, Dynamic Market Demand Spikes +35%, Cartel Diplomacy truces/turf wars, Street Errands/Odd Jobs, Persistent Auto-Save & Fast Travel Signposts) plus additional enhancements.
- **Implemented (`v1.6.442`, VERIFIED Linux only)**:
  - All changes fit inside the existing **16 template files** under `scripts/cartel_life_3d/template/` (`CartelTypes.h`, `CartelEntities.cpp`, `CartelGameSubsystem.{h,cpp}`, `SCartelHudWidget.{h,cpp}`):
    - **Wanted Stars (1–5)** scaling police detection radius, suspicion rate, and chase speed + passive Heat cooling in safe zones/dumpsters.
    - **Corrupt Cop (`Sgt. Morales`) & Crew Bailout**: clean-cash Heat wipe (`max(250, Stars * 350)`), busted crew bailout (`$600` / `$400` w/ Mansion), and Crew Morale bonus (`$200`, `+1` pack/sell at `>=70%`).
    - **Dynamic Market Demand Spikes (`+35%`) & Daily District Events** (`Quiet Streets`, `Police Crackdown`, `Night Market Rush`, `Supplier Surplus`).
    - **Cartel Diplomacy**: Redline/Jackals standing, 3-day truce bribes (`$500`), 25% standing discount on turf buyouts, overnight hostile skirmishes.
    - **Street Errands / Odd Jobs** (`ErrandBoard` + Phone Tab 3): Lookout `+$85`, Courier `+$120`, Repair `+$160` (max 3/day, clean cash & suspicion drop).
    - **Airfield & Overseas Smuggling**: Hangar (`$45k`), Bush Plane (`$25k`), once-daily `5 Bags -> $1,850+ Dirty` flight.
    - **Persistent Auto-Save & Fast Travel Signposts**: silent Slot 1 auto-load on boot & auto-save every 45s / on key actions; 4 `FastTravelSign` markers (`MainCity`, `Warehouses`, `Mansion`, `Airport`) using `FPackageName::DoesPackageExist()` to seamlessly teleport now and `OpenLevel()` once dedicated maps exist.
    - **HUD**: top-left color-coded Wanted Stars + daily event row, `Save:` indicator, new Burner Phone **Tab 3: `Jobs & Travel`**, Diplomacy truce buttons in Tab 2, Morale/`BUSTED` in Tab 1, updated `Help [F1]`.
    - **Handheld Smartphone UI (follow-up)**: `[Tab]`/`[P]` now raises a rounded bottom-right mobile phone (`338×614px`) with titanium bezel, hardware volume/power buttons, **Dynamic Island** camera/speaker bar, live status bar (`5G`, signal bars, battery), **Home Screen (`PhoneTabIndex = -1`)** with clock/zone/cash/wanted hero widget, Market Spike alert banner, `2×2` app icon tiles w/ live badges, quick shortcuts (`Save`/`Display`/`Help`), scrollable rounded-button app screens, bottom app dock, and clickable Home gesture bar. Explicit `~SCartelHudWidget()` destructor added for MSVC safety.
- **Validation (Linux container)**: static C++ audit (`CPP_FILES=13, ISSUES=0`, fixed `FLOWED` → `FLOWN` typo), `12/12` `tests/jinky-game-projects.test.ts` passed, `compile_applet` and `lint_applet` executed. No dependency changes; no `.git` remote in this container (sync to `C:\PanelForge`).
- **Exact next action**: Proceed to **`v1.6.443`** dedicated multi-map world builder (`L_CartelCity_Main`, `L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`) whenever user asks to continue before final Windows build testing.

## 150. CartelLife3D v2 — Blender 5.3.1 Plot Buildings Pack & Exact `CitySampleVehicles` Fleet Traffic (`v1.6.441`, 2026-12-29)

- **Input from user**: Confirmed `v1.6.440` pushed; pasted exact Windows PowerShell folder list for `C:\PanelForge\storage\jinky-projects\cartellife3d\Content\CitySampleVehicles` (`vehicle01_Van`, `vehicle02_Car`, `vehicle03_Car`, `vehicle04_Truck`, `vehicle05_Car`, `vehicle06_Car`, `vehicle07_Car`, `vehicle08_Trailer`, `vehicle08_Truck`, `vehicle09_Van`, `vehicle10_Bus`, `vehicle11_Truck`, `vehicle12_Car`, `vehicle13_Car`).
- **Implemented (`v1.6.441`, VERIFIED Linux only)**:
  - Built 1-shot Blender 5.3.1 pack `scripts/blender_cartel_plots/` (`10` furnished plots: `RoomMotel`, `ApartmentFlat`, `SuburbanHouse`, `LaundromatBiz`, `NightclubFront`, `WarehouseHall`, `VehicleLot`, `WeaponsShop`, `MansionEstate`, `AirportHangar` + single-source `build_all_cartel_plots.py` / `all_cartel_plots.json` + `manifest.json` + `README.md`).
  - Wired exact confirmed `CitySampleVehicles` folders across `CartelTypes.h`, `CartelEntities.{h,cpp}`, `CartelCharacter.cpp`, `CartelGameSubsystem.cpp`, and `build_cartel_life_world.py`: player's **`vehicle06_Car`** + live cruising fleet (**City Coach `vehicle10_Bus`**, **Cargo Van `vehicle01_Van`**, **Freight Lorry `vehicle04_Truck`**, **Trash Truck `vehicle11_Truck`**, **City Sedan `vehicle05_Car`**, **Police Cruiser `vehicle02_Car`** w/ flashing red/blue lightbar), all drivable/hijackable with `[F]`.
  - Added `_try_import_blender_plot_glb()` in `build_cartel_life_world.py` (auto-imports `Content/Models/SM_CL_*.glb` at street level if exported, otherwise keeps hollow `Downtown_West`-material shells) and added all fleet folders + `/Game/Models` to `DefaultGame.ini` `+DirectoriesToAlwaysCook`.
  - **Follow-up**: wired `exportCartelLifePlotModels()` (reusing `resolveBlenderExecutablePath()` + `CL_MODELS_OUT_DIR`) directly into `buildCartelLifePbrMap()` in `server/services/jinky-game-projects.ts` so clicking **Build PBR Map** automatically exports all 10 plot buildings via Blender when missing (skips when complete, warns softly without failing if Blender isn't configured).
- **Validation (Linux container)**: `py_compile` (`12` `.py` + `11` `.json`), static C++ audit (`13` `.h/.cpp`, `CPP_ISSUES: NONE`), `12/12` `jinky-game-projects` tests, `compile_applet`, and `lint_applet`. No dependency changes, no `.git` remote in this container.
- **Exact next action**: User deferred testing until final build. Continue to **`v1.6.442`** dedicated multi-map architecture (`L_CartelCity_Main`, `L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`). No manual Blender export step is needed — **Build PBR Map** handles it automatically.

## 149. CartelLife3D v2 Foundation — Graphics Settings `[O]`, Rooftop-Safe Plots, Single Cop & Broke-Start Loop (`v1.6.440`, 2026-12-29)

- **User direction (Option 2)**: Chose Blender 5.3.1 plot buildings with furnished interiors reusing `Downtown_West` assets; requested graphics/resolution settings for lag, fix for rooftop-spawning plots, **only 1 patrol cop**, and a broke-start gameplay loop + master multi-map empire plan.
- **Implemented (`v1.6.440`, VERIFIED Linux only)**:
  - Saved full master blueprint in `scripts/cartel_life_3d/CITY_AND_EMPIRE_DESIGN.md` (homes, businesses, warehouses S/M/L, car/truck lots, weapons shop, airport, lorries/traffic, recruits, stats, random events, multi-map layout).
  - `scripts/cartel_life_3d/template/CartelGameMode.{h,cpp}`, `CartelGameSubsystem.{h,cpp}`, `SCartelHudWidget.{h,cpp}`: added **`Settings [O]`** drawer using `UGameUserSettings` (Quality, Resolution, Window Mode, Res Scale, VSync, FPS Cap) + `r.VolumetricFog 0` / `r.Shadow.Virtual.Enable 0`; removed **`Officer Diaz`** so **only `Officer Bell`** patrols; hid unused 2nd cop dot on minimap.
  - `scripts/cartel_life_3d/template/CartelTypes.h`, `CartelEntities.cpp`, `CartelGameSubsystem.cpp`: reset start to `$0` / `0` items, added 6 roaming `Pedestrian` NPCs (rob `$20–$165 Clean` w/ stat check or sell bags) + `Trey (Dealer)` (`2 Raw` for `$60`), stat-based Rival clash, v2 JSON fields (`HomeTier`, `WarehouseTier`, `VehicleTier`, `WeaponTier`, `CombatStat`, `StealthStat`, `CharismaStat`, `bHasBodyguard`, `bOwnsAirport`, `bOwnsPlane`, `PedestriansRobbed`, `ActiveEventTitle`), and updated broke-start objectives.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: tightened `_trace_ground_z()` (`ref_z + 240` to `ref_z - 360`, rejecting hits `> ref_z + 180`) + added `_find_street_level_spot()` radial nudge; anchored markers relative to resolved plot centers.
- **Validation (Linux container)**: `py_compile`, static C++ audit (`16` template files, `23/23` markers, `CPP_ISSUES: NONE`, `Officer Diaz` removed), `16/16` Node tests, `compile_applet`, and `lint_applet` passed. No dependency changes, no `.git` remote.
- **Exact next action**: Sync `v1.6.440` into `C:\PanelForge`, close Unreal Editor/game, run **Update CartelLife3D → Build PBR Map → Package .exe → Play .exe**, and paste the folder list inside `Content\CitySampleVehicles` so `v1.6.441` (Blender 5.3.1 plot buildings & interiors pack) and `v1.6.442` (multi-map city + full vehicle traffic) match your exact assets.

## 148. CartelLife3D Live Milestone + 5 Plot Buildings, `m_004` Player & `vehicle06` Car (`v1.6.439`, 2026-12-29)

- **Windows milestone**: **CONFIRMED (`CL3D-005` resolved)** — screenshot `image_0716a0bf.png` shows `Cartellife3d.exe` running smoothly at **46 FPS** inside real `Downtown_West` (rain, puddles, brick storefronts, streetlights, dressed `CitySampleCrowd` player & NPCs, clean HUD/minimap, zero checkerboard/exposure/debug warnings).
- **User feedback**: Missing buildings for the 5 plots (naked colored station cubes sitting on the open plaza); requested **`vehicle06`** and character **`m_004`**.
- **Implemented (`v1.6.439`, VERIFIED Linux only)**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `base_z` to `_spawn_building_shell()`, `_find_downtown_west_materials()` (reuses `Downtown_West`'s real brick/concrete/wood/tile/trim materials at zero extra cook cost), stale `CL_Plot_*` cleanup, **5 hollow walkable plot buildings** (`CL_Plot_Safehouse`, `CL_Plot_Laundromat`, `CL_Plot_GrowHouse`, `CL_Plot_Warehouse`, `CL_Plot_Mansion`) seating their stations flush on the floor (`base_z + 8cm`), and dynamic `CitySampleVehicles/*vehicle06*` entry in `DefaultGame.ini` `+DirectoriesToAlwaysCook`.
  - `scripts/cartel_life_3d/template/CartelCharacter.cpp`: switched player head to **`m_004`**.
  - `scripts/cartel_life_3d/template/CartelEntities.cpp`: moved Police NPC off `m_004` → `m_001`, auto-discovered **`vehicle06`** via `AssetRegistry` (fallback `vehicle02_Car`), muted neon station colors to dark wood/steel/slate with softer lights, and stopped spinning furniture cubes (`TurfMarker` light pulses only).
- **Validation (Linux container)**: `py_compile`, static C++ audit (`13` files, `23/23` markers, `m_004` + `vehicle06`), `16/16` Node tests, `compile_applet`, and `lint_applet` passed. No dependency changes, no `.git` remote.
- **Exact next action**: Push/sync `v1.6.439` into `C:\PanelForge`, close the game/Unreal Editor, click **Update CartelLife3D → Build PBR Map → Package .exe → Play .exe** (only `vehicle06` is newly cooked!).

## 147. Fix CL3D-005 — Raise `Package .exe` Timeout to 45 min for 4K Fab Cooks (`v1.6.438`, 2026-12-29)

- **Windows milestone**: **CONFIRMED (`CL3D-004` resolved)** — `Build PBR Map` succeeded cleanly with `Downtown_West/Maps/Demo_Environment`, and `Package .exe` cooked **`2,358 / 2,801` packages (`84%`)** with zero compile/shader/asset errors before hitting the old `900s` (15-min) timeout while encoding 4K `Downtown_West` textures.
- **Fix applied (`v1.6.438`, VERIFIED Linux only)**: raised `PACKAGE_EXE_TIMEOUT_MS` to `2_700_000` (45 min) in `server/services/jinky-game-projects.ts` and the UI fetch timeout to `2_760_000` (46 min) in `src/components/jinky/JinkyGameProjectsSection.tsx`.
- **Validation (Linux container)**: `16/16` Node tests, `compile_applet`, and `lint_applet` passed. No dependency changes, no `.git` remote.
- **Exact next action**: Push/sync `v1.6.438` into `C:\PanelForge`, restart `Start-PanelForge.bat`, hard-refresh `http://localhost:3000`, and click **Package .exe → Play .exe** (the 2,358 already-encoded textures are cached in DDC so the remaining 443 packages should finish quickly).

## 146. Fix CL3D-004 — `Downtown_West` Save As via `EditorLoadingAndSavingUtils.save_map` (`v1.6.437`, 2026-12-29)

- **Windows result**: **CONFIRMED (`CL3D-003` resolved)** — `Cartellife3dEditor` DLL built cleanly (`Editor DLL built: yes`, zero C++ errors, `ExitCode=0`). Only blocker was `EditorAssetLibrary.duplicate_asset()` returning `False` on the loaded `Demo_Environment` `UWorld` map (`98.33s`).
- **Fix applied (`v1.6.437`, VERIFIED Linux only)**: `scripts/cartel_life_3d/build_cartel_life_world.py` now loads `Demo_Environment` into memory only, places all `23` grounded markers + `CL_PostProcess` + `CL_PlayerStart` + `CL_NavMeshBounds`, and saves directly to `/Game/Maps/L_CartelBlock_Main` via `unreal.EditorLoadingAndSavingUtils.save_map(world, map_path)` (never modifies `Demo_Environment.umap`, preserves streaming sub-levels, retries once after deleting stale `L_CartelBlock_Main` if needed).
- **Validation (Linux container)**: `py_compile`, `16/16` Node tests, `compile_applet`, and `lint_applet` passed. No C++ changes, no dependency changes, no `.git` remote.
- **Exact next action**: Push/sync `v1.6.437` into `C:\PanelForge`, click **Build PBR Map** (skips Editor DLL rebuild since C++ is unchanged!) → **Package .exe** → **Play .exe**.

## 145. Fix CL3D-003 — `CartelEntities.{h,cpp}` `TObjectPtr` Ref & `CartelGameSubsystem.cpp` `FMath::Lerp` / `LaundromatBuySign` (`v1.6.436`, 2026-12-29)

- **User Windows failure log (`Cartellife3d`, `HTTP 207`, `33.90s`, `ExitCode=6`)**: `SCartelHudWidget.cpp`, `CartelGameMode.cpp`, `Cartellife3d.cpp`, and `Module.Cartellife3d.gen.cpp` compiled cleanly; 3 errors blocked Editor DLL compilation:
  1. `C2664` on `UpdateCrowdLocomotionAnim` (`TObjectPtr<UAnimSequence>` → `UAnimSequence*&`).
  2. `C2039`/`C3861` on `FVector::Lerp` in `CartelGameSubsystem.cpp(302)`.
  3. `C2838`/`C2065` on `ECartelStationKind::LaundromatSign` in `CartelGameSubsystem.cpp(453)`.
- **Fix applied (VERIFIED Linux only)**:
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: changed arg 5 to `TObjectPtr<UAnimSequence>& InOutActiveAnim` and compared `Target != InOutActiveAnim.Get()`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: switched to `FMath::Lerp(..., 0.35)` / `0.55` (`double` literals for UE 5.9 LWC `TVector<double>`) and `ECartelStationKind::LaundromatBuySign`.
- **Validation (Linux container)**: static C++ audit (`13` files balanced, zero banned patterns), `16/16` Node tests, `compile_applet`, and `lint_applet` passed. No dependency changes. No `.git` remote.
- **Exact next action**: Sync `v1.6.436` into `C:\PanelForge`, close Unreal Editor, click **Update CartelLife3D → Build PBR Map → Package .exe → Play .exe**, and share any output or screenshot.

## 144. CartelLife3D Real Epic/Fab Assets Integration (`v1.6.435`, 2026-12-29)

- **User context**: User's Windows PowerShell confirmed `Downtown_West`, `CitySampleCrowd`, and `CitySampleVehicles` are installed under `C:\PanelForge\storage\jinky-projects\cartellife3d\Content\`. `Game Animation Sample` (`GAS`) migration was ~45% and is **no longer required** because `CitySampleCrowd` includes modular bodies, heads (`m_001`–`m_006`), outfits, and `MTN_N_*` locomotion animations.
- **Implemented & changed (VERIFIED Linux only; `CouchToCartel59` untouched)**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `_ensure_always_cook_dirs()`, `_trace_ground_z()`, and `_build_from_downtown_west()` — **fixed duplicate-then-load order** so `Demo_Environment` is preloaded read-only, duplicated to `/Game/Maps/L_CartelBlock_Main` **first**, loaded as the copy, populated with `23` ground-traced `CL_Spawn_*` markers + `CL_PostProcess` + `CL_PlayerStart` + `CL_NavMeshBounds`, and saved cleanly without modifying the original `Demo_Environment`.
  - `scripts/cartel_life_3d/template/Module.Build.cs`: added `"AssetRegistry"`.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added `FCartelRealAssets` (`AssembleCrowdCharacter`, `FindCrowdAnim`, `UpdateCrowdLocomotionAnim`, `SnapPointToGround`), added explicit `IAssetRegistry.h` & `CollisionQueryParams.h`, switched follower creation to `MakeUniqueObjectName()`, tightened ground-snap trace window (`+260cm / -600cm`), wired role-distinct dressed `CitySampleCrowd` NPCs, and wired `CitySampleVehicles/vehicle02_Car` (`No_Wheel` + glass + 4 spinning/steering wheels).
  - `scripts/cartel_life_3d/template/CartelCharacter.{h,cpp}`: wired dressed `CitySampleCrowd` player (`m_001` + streetwear), visibility sync across all `CrowdParts`, and live Idle/Walk/Run animation updates in `Tick()`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: wrapped station/NPC/vehicle spawns with `SnapPointToGround(...)`.
- **Validation (Linux container)**: `py_compile` passed (`__pycache__` removed), static C++ audit passed (`16` template files, `13` `.h/.cpp` files balanced, `23/23` `CL_Spawn_*` markers matched across Downtown West + fallback + C++, `AssetRegistry` present), `16/16` Node tests passed, `compile_applet` succeeded, `lint_applet` (`tsc --noEmit`) passed. No dependency changes. No `.git` remote in this Linux container.
- **Not changed / exact next action**: Sync `v1.6.435` into `C:\PanelForge`, restart `Start-PanelForge.bat`, close Unreal Editor, hard-refresh `http://localhost:3000`, open **Game Projects → CartelLife3D**, click **Update CartelLife3D → Build PBR Map → Package .exe → Play .exe**, and share any compile/cook log or screenshot.

## 143. CartelLife3D Option A — Shader/Exposure Fix, 220m City Grid & Auto Fab Mesh/Car Loader (`v1.6.434`, 2026-12-29)

- **User request**: Live Windows screenshot (`image_f80f1069.png`) showed white checkerboard walls, blinding exposure, cramped `46m` block, red top-left UE debug text, and cylinder characters. User asked for free Fab pack recommendations and chose **Option A**.
- **Implemented & changed (VERIFIED Linux only; `CouchToCartel59` untouched)**:
  - Fixed `WorldGridMaterial` checkerboard bug in `build_cartel_life_world.py` (`srgb=False` saved on roughness textures before `SAMPLERTYPE_LINEAR_COLOR`) + dark urban fallbacks + material status reporting in `CartelLife_MapBuild_Result.json`.
  - Locked `PostProcessVolume` manual exposure in both map builder and runtime `ApplyMoodyExposureSettings()`, suppressed top-left red UE messages via `DisableAllScreenMessages`, and lowered sun intensity (`2.45` midday / `0.42` night).
  - Expanded built-in map from `46m x 44m` to `220m x 220m` multi-block city grid (`MainAve`, `SouthCross`, `NorthCross`, skyline blocks, spaced T1–T5 districts, `23` `CL_Spawn_*` markers).
  - Made safe zones (`IsPointInsideSafeZone`), vehicle bounds (`GetWorldMinBounds/MaxBounds`), teleports (`GetZoneLocation`), and minimap projection completely map-adaptive so dropping `CL_Spawn_*` markers into `Downtown West` works automatically.
  - Added automatic asset loaders in `CartelCharacter`, `CartelEntities` (`SK_Player`, `SK_Buyer`, `SK_Police`, `SK_Rival`, `SK_Crew`, `SK_NPC`, `ABP_CartelHuman`, `SM_PlayerCar`) + `scripts/cartel_life_3d/FAB_CITY_INTEGRATION_GUIDE.md`.
- **Validation (Linux container)**: `py_compile` passed, static C++ audit passed (`13` files, `23/23` markers, `0` errors), `16/16` Node tests passed (`965ms`).
- **Not changed / next action**: Sync `v1.6.434` into `C:\PanelForge`, run **Update CartelLife3D → Build PBR Map → Package .exe → Play .exe**, and optionally migrate free Fab packs per `FAB_CITY_INTEGRATION_GUIDE.md`.

## 142. CartelLife3D Phase 4 — Final Feature Phase (Negotiation & Loyalty, Custom Strains, Drivable Car, Stealth/Minimap/Audio, Victory Stats & Mesh Swap Guide) — 2026-12-29 (v1.6.433)

- **User request**: `"continue"` (all remaining `CartelLife3D` features prior to single end-of-build Windows compile/test).
- **Implemented & changed (VERIFIED Linux only — Windows build/test now ready; `CouchToCartel59` untouched)**:
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `ECartelStrain` (`Standard`, `SilverHaze`, `MidnightGold`), `ECartelStationKind::HidingSpot`, `PreferredStrain` on `FCartelBuyerOrder`, `ActiveStrain`, `LoyaltyMarco`/`Nadia`/`Trev`, `TotalDirtyEarned`, `TotalCashWashed`, and `BestPuritySold`.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added `HidingSpot` dumpster visuals/prompt, police stealth handling (`IsHiddenInSpot()` safe when `>150cm`, `3x` faster suspicion cooling, `IsDrivingCar()` tinted-glass detect range `420cm`), and new drivable `ACartelVehicle` actor (chassis, cabin, 4 cylinder wheels, headlights, clamped drive bounds).
  - `scripts/cartel_life_3d/template/CartelCharacter.{h,cpp}`: bound `[F]` to enter/exit `ACartelVehicle`, `WASD` steering/throttle while driving, pull-back car camera, `SetHiddenInSpot()` crouch/hide camera, and car proximity prompt.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: spawned `ACartelVehicle` (`CL_Spawn_PlayerCar`) + 2 `HidingSpot` dumpsters (`CL_Spawn_Dumpster_Alley`, `CL_Spawn_Dumpster_North`), rotating `PreferredStrain` on daily orders, `SetBatchStrain()`, interactive buyer deal negotiation drawer (`ResolveDealOffer()` `0/1/2` w/ loyalty, strain match `+15%`, purity, Heat), `PlayCartelSfx()` optional `/Game/CartelLife/Audio/S_<Hook>` loader, auto-opened **Victory / Endgame Stats** screen on T5 Mansion purchase (`OpenVictoryScreen()`, `ContinueSandbox()`, `GetVictoryStatsText()`), lifetime stats tracking, and non-destructive JSON save/load persistence.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: added Strain buttons in Burner Phone Tab 0, Buyer Loyalty + Preferred Strain order lines, **Street Deal Negotiation** drawer, **Victory / Endgame Stats** drawer, bottom-right **Corner Minimap / Radar** (live Player, Car, and Police dots via `SetRenderTransform`), updated `F1` Help, and `Victory Stats` button in `F2` Dev Panel.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `CL_Spawn_Dumpster_Alley`, `CL_Spawn_Dumpster_North`, and `CL_Spawn_PlayerCar` markers (`23` total).
  - `scripts/cartel_life_3d/MIXAMO_FAB_CHARACTER_SWAP.md`: added optional step-by-step guide for swapping procedural silhouettes to Mixamo/Fab skeletal meshes via UE 5.9 `IK Rig`/`IK Retargeter` and dropping in custom WAV audio.
- **Validation (Linux container)**: `py_compile` passed (`__pycache__` removed), static C++ audit passed across all 13 template `.h/.cpp` files and all 23 map markers, `16/16` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes. No `.git` remote in this Linux container.
- **Exact next action**: All planned feature phases (Phases 1–4) are complete! Sync `v1.6.430`–`v1.6.433` into `C:\PanelForge`, restart `Start-PanelForge.bat`, hard-refresh `http://localhost:3000`, close Unreal Editor, click **Update CartelLife3D → Build PBR Map → Package .exe → Play .exe**, and report any compile/playtest results.

## 141. CartelLife3D Phase 3 (T4 Warehouse, T5 Mansion, Active Crew, Rival Turf Wars, Black Market Upgrades & 3-Tab Phone) — 2026-12-29 (v1.6.432)

- **User request**: Continue building `CartelLife3D` without stopping for per-phase Windows testing (user will build/test after final phase), and always report what features remain (excluding testing).
- **Implemented & changed (VERIFIED Linux only — Windows sync/build/test deferred until final phase; `CouchToCartel59` untouched)**:
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `Rival` NPC role; `WarehouseSign`, `WarehouseRack`, `MansionSign`, `VaultDesk`, `TurfMarker` stations; T4/T5/victory, crew (`Lookout`/`Packer`/`Runner`), turf (`Alley`/`North`), and upgrade (`Backpack`/`Shoes`/`Scrambler`/`Security`) fields on `FCartelGameState`.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added Phase 3 station visuals/prompts, `SetTurfCaptured()` (green owned / crimson rival), `Rival` NPC crimson jacket + prompt, T4/T5 owned safe zones, and `CrewLookout` `-28%` suspicion rate multiplier.
  - `scripts/cartel_life_3d/template/CartelCharacter.{h,cpp}`: added `SprintBonusMultiplier` & `SetSprintBonusMultiplier()` for Running Shoes upgrade.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: spawned T4 Warehouse, T5 Mansion, `VaultDesk`, `TurfMarker` ×2 (`CL_Turf_Alley`/`CL_Turf_North`), `CashPallet_Warehouse`/`CashPallet_Mansion`, Crew (`Kieran`, `Dante`, `Sasha`), Rivals (`Vex`, `Rico`); expanded fallback block (with Alley walls shifted east so they do not overlap T5 Mansion); enforced strict per-hub cash pallet visibility/scaling; wired `HireCrewMember()`, `BuyUpgrade()`, `ClaimTurf()`, backpack carry cap, heat multiplier, overnight Mansion `5%` wash / Warehouse `+8 Raw` / Crew automation / Turf `+$350/turf`, non-destructive save/load v3 fields, and Dev toggles/teleports.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: rebuilt Burner Phone (`Tab`) into 3 tabs (`Supply & Orders`, `Crew`, `Gear & Turf`), added Backpack `Pack X/Y` and `L/G/WH/M` HUD readouts, updated `F1` Help, and widened `F2` Dev Panel (`620.f`) with `Toggle WH`, `Toggle Mansion`, `Claim Turf`, `TP Warehouse`, and `TP Mansion`.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: expanded ground/road/curbs/stripes/`NavMeshBoundsVolume`, added T4 Warehouse & T5 Mansion shells + lights, shifted `Alley_BackWall`/`Alley_SideWall` east to avoid overlapping T5, and added 8 new `CL_Spawn_*` markers (20 total).
- **Validation (Linux container)**: `py_compile` passed (`__pycache__` removed), static C++ audit passed across all 13 template `.h/.cpp` files and all 20 map markers (note: `CartelGameSubsystem.cpp:52` `Mesh` is inside a free anonymous-namespace helper with no class member), `16/16` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes. No `.git` remote in this Linux container.
- **Exact next action**: Continue to **Phase 4** (buyer negotiation & loyalty, custom recipes/strains, drivable street car, police hiding spots/minimap/audio hooks, Victory/Endgame stats screen, optional Mixamo/Fab skeletal mesh drop-in guide).

## 140. CartelLife3D Phase 2 (Mixing/Purity, T3 Grow House, Dynamic Cash Stacks, Rounded Characters, Upgraded HUD & Street Block) — 2026-12-29 (v1.6.431)

- **User request**: Continued after `v1.6.430` (`"OK CONTINUE"`) prior to posting Windows logs for `CL3D-002`.
- **Implemented & changed (VERIFIED Linux only — Windows sync & re-test pending for both `v1.6.430` and `v1.6.431`; `CouchToCartel59` untouched)**:
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `MixingTable`, `GrowHouseSign`, `GrowHouseRack` to `ECartelStationKind`, and `CuttingAgent = 2`, `MixPurity = 85.0` to `FCartelGameState`.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added `DetailMesh`, `UpdateCashStackScale()`, `BeltMesh`, rounded `Cylinder` limbs for NPCs, distinct buyer outfits (`Nadia`/`Trev`), Police badge belt & curfew flashlight (`950.f` warm-white during `21:00–05:00`), restored `BuildVisuals()` local visual declarations and fixed `PackingTable` `DetailLoc` (`-35.f` cm).
  - `scripts/cartel_life_3d/template/CartelCharacter.cpp`: upgraded player `BuildVisualBody()` to rounded `Cylinder` torso/limbs without `C4458` shadowing.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: added `OrderCuttingAgent()`, `DevToggleGrowHouse()`, `GetRankTitle()`, `GetActiveObjectiveText()`; spawned `MixingTable`, `GrowHouseSign`, `GrowHouseRack`, and tagged Grow House/Laundromat/Apartment `CashPallet`s enforcing strict visibility + dynamic cash-stack scaling; wired purity-weighted buyer payouts (`>=85%` +15%, `<72%` -15% & higher Heat), overnight Grow House `+4 Raw` harvest (+3% purity recovery up to 95%), non-destructive `cuttingAgent`/`mixPurity` save/load, `GrowHouse` teleport, and upgraded `BuildFallbackStreetBlock()` (curbs, dashed yellow center line, crosswalk, Grow House shell, parked sedan/van silhouettes, lamp arms/bulbs).
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: added Rank, Cut, Purity %, Grow House status, dynamic `SProgressBar` Suspicion meter (`Suspicion > 1`), top-center Objective distance tracker (`OBJ: Target — Xm`), Phone `+4 Cut ($120)` button + supply status line, updated `F1` Help, and `F2` Dev Panel `Toggle GrowHouse` / `TP Grow House` buttons.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added raised concrete curbs, dashed center stripe, crosswalk bars, Apartment/Laundromat awnings & window trims, parked sedan/van silhouettes, streetlamp arms/bulb housings, T3 Suburban Grow House shell + purple indoor light, expanded ground/`NavMeshBoundsVolume`, and 4 new `CL_Spawn_*` markers (`CL_Spawn_MixingTable`, `CL_Spawn_GrowHouseSign`, `CL_Spawn_GrowHouseRack`, `CL_Spawn_CashPallet_GrowHouse`).
- **Validation (Linux container)**: `py_compile` passed (`__pycache__` removed), static C++ audit passed across all 13 template `.h/.cpp` files (delimiter balance, zero `C4458` `bHidden`/`Mesh` shadowing, zero uncast `RoundToInt` `%d`, `.generated.h` last), `16/16` Node tests passed (`tests/jinky-game-projects.test.ts` + `tests/jinky-c2c-pipeline.test.ts`), `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes. No `.git` remote in this Linux container.
- **Exact next action**: User syncs `v1.6.430` + `v1.6.431` into `C:\PanelForge`, restarts `Start-PanelForge.bat`, hard-refreshes `http://localhost:3000`, closes Unreal Editor, clicks **Update CartelLife3D → Build PBR Map → Package .exe → Play .exe**, and reports any compile/playtest results.

## 139. Fixed CL3D-002 (`Build PBR Map` exit code 1: auto Editor DLL compile, `-ExecutePythonScript`, full log capture) — 2026-12-28 (v1.6.430)

- **Windows failure log (`Cartellife3d`, `HTTP 207`, `8.53s`, `ExitCode=1`, `Map exists: no`)**: `UnrealEditor-Cmd.exe` exited immediately after `Exiting ShaderCompilingThread` with no Python error visible.
- **Fixed (VERIFIED Linux only — Windows re-test pending)**:
  - `server/services/jinky-game-projects.ts`: added `resolveUnrealBuildScriptPath()`, `getNewestSourceMtimeMs()` / `readEditorDllState()` auto-compiling `<Module>Editor Win64 Development` via `Build.bat` when missing or stale (fixing uncompiled `Cartellife3dEditor` DLL after `CL3D-001`), switched `UnrealEditor-Cmd.exe` from `-run=pythonscript` (no `LevelEditorSubsystem`) to `-ExecutePythonScript=... -unattended -nop4 -nosplash -stdout -FullStdOutLogOutput -abslog=...` with `CL_AUTO_QUIT=1`, added `Saved/Logs/CartelLife_MapBuild.log` tail reader + `CartelLife_MapBuild_Result.json` parsing + `diagnoseMapBuildFailure()`.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `_safe_set_prop()`, `UnrealEditorSubsystem.get_editor_world()` fallback, `new_level()` / `save_current_level()` verification, structured `CartelLife_MapBuild_Result.json`, and clean `unreal.SystemLibrary.quit_editor()` when `CL_AUTO_QUIT=1`.
  - `src/components/jinky/JinkyGameProjectsSection.tsx`: raised `Build PBR Map` timeout to `600s` and displayed `editorBuilt` + `logPath`.
  - `tests/jinky-game-projects.test.ts`: added assertions for `resolveUnrealBuildScriptPath()`, auto `Build.bat` run, `-ExecutePythonScript` flags, and `diagnoseMapBuildFailure()` + `CartelLife_MapBuild.log` tailing.
- **Validation (Linux container)**: `py_compile` clean (`__pycache__` removed), `16/16` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes. No `.git` remote in Linux container.
- **Exact next action**: User syncs `v1.6.430` to `C:\PanelForge`, restarts `Start-PanelForge.bat`, hard-refreshes `http://localhost:3000`, closes UE 5.9, clicks **Build PBR Map**, then **Package .exe → Play .exe**.

## 138. Fixed CL3D-001 (`C4458` shadowing) & made CC0 PBR download + map build 1-click — 2026-12-28 (v1.6.429)

- **Windows build evidence (`Cartellife3d`, `HTTP 207`, `79.42s`, `ExitCode=6`, `28/33` actions compiled)**: Only 2 MSVC `error C4458` shadowing errors in `CartelEntities.cpp` (`bHidden` vs `AActor::bHidden` at line 174, `Mesh` vs `ACharacter::Mesh` at line 356). Every other C++ file compiled cleanly in both Game & Editor targets.
- **Fixed & upgraded (VERIFIED Linux only — Windows re-test pending)**:
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: renamed `bHidden` → `bInHidden` and lambda param `Mesh` → `LimbMesh`.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: retries `fetch_pbr_textures.fetch_all()` if `manifest.json` has `okCount < 6`.
  - `server/services/jinky-game-projects.ts`: added `resolveUnrealPythonCandidates()` (prefers UE 5.9's bundled Python `Engine\Binaries\ThirdParty\Python3\Win64\python.exe`), `resolveUnrealEditorCmdPath()`, `fetchCartelLifePbrTextures()` (live streaming, graceful offline fallback), wired automatic CC0 `1K` PBR download straight into `installCartelLifeModule()`, added `buildCartelLifePbrMap()` (auto-fetches textures if needed, runs headless `UnrealEditor-Cmd.exe`, auto-updates `DefaultEngine.ini` to `/Game/Maps/L_CartelBlock_Main.L_CartelBlock_Main`), and added `hasPbrTextures` / `hasCartelMap` to `GameProjectRecord`.
  - `server/services/jinky-c2c-pipeline.ts`: passed `unrealDir` into `installCartelLifeModule()` and mounted `POST /api/jinky/game-builder/projects/build-cartel-life-map`.
  - `src/components/jinky/JinkyGameProjectsSection.tsx`: added **`Build PBR Map` / `Rebuild PBR Map`** button, `PBR Textures` / `PBR Map` badges, `pbr:` live-status polling, and raised `installCartelLife` timeout to `120s`.
  - `tests/jinky-game-projects.test.ts`: verified bundled Python candidate order, `buildCartelLifePbrMap()` auto-updating `DefaultEngine.ini`, and `hasPbrTextures`/`hasCartelMap`.
- **Validation (Linux container)**: `py_compile` + C4458 shadowing assertions clean, `15/15` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes.
- **Exact next action**: Sync `v1.6.429` into `C:\PanelForge`, restart `Start-PanelForge.bat`, click **Update CartelLife3D**, click **Build PBR Map** (optional if user wants real photo textures — zero commands needed!), then click **Package .exe → Play .exe**.

## 137. Built CartelLife3D Phase 1 (playable 1st/3rd-person UE 5.9 game + zero-manual-download PBR) — 2026-12-28 (v1.6.428)

- **User request**: Start building Phase 1 of the new walkable 3D game (**`CartelLife3D`**) with fast realistic PBR, zero manual downloads, and both 1st-person and 3rd-person camera modes.
- **Built & changed (VERIFIED Linux only — Windows MSVC compile & `.exe` playtest pending; `CouchToCartel59` untouched)**:
  - `scripts/cartel_life_3d/template/` (16 single-source C++/C# files): `Module.Target.cs`, `ModuleEditor.Target.cs`, `Module.Build.cs`, `Module.h/.cpp`, `CartelTypes.h`, `CartelEntities.h/.cpp`, `CartelCharacter.h/.cpp`, `CartelGameMode.h/.cpp`, `CartelGameSubsystem.h/.cpp`, `SCartelHudWidget.h/.cpp`.
    - Playable `ACartelCharacter`: `WASD` movement, mouse look (locked `GameOnly` when no drawer open; `GameAndUI` unlocked when Phone/Help/Dev open), `Shift` sprint, `C` crouch, `Space` jump, `E` proximity interact, `V` 1st/3rd-person toggle, safe zone matching Apartment (`X:[-950,-150], Y:[-450,450]`).
    - Articulated animated `ACartelNPC` (`Buyer`, `Police` w/ sight cone + curfew `21:00–05:00` + suspicion + chase/bust + flashing red/blue beacon, `Crew` Lookout at owned Laundromat) and `ACartelStation` (7 station kinds; `CashPallet` strictly hidden unless Laundromat is owned).
    - `UCartelGameSubsystem` (`UGameInstanceSubsystem`): 3-slot non-destructive JSON save/load (`Saved/CartelLife/slot_1.json`..`slot_3.json`), day/night dynamic sun pitch, `CL_Spawn_*` marker binding with a complete playable fallback street block around `PlayerStart`, Burner Phone (`Tab`/`P`), Help (`F1`/`H`), Dev Panel (`F2` w/ cheats, teleports, chase test, 3-slot Save/Load, New Game, debug stats), and clean `SCartelHudWidget` (crosshair, center `[E]` prompt, compact top-left stats, FPS/ms pill, toast banner, Next Step pill).
  - `scripts/cartel_life_3d/fetch_pbr_textures.py`: zero-manual-download CC0 `1K` JPG ambientCG fetcher (`asphalt`, `concrete`, `brick`, `tile`, `wood_floor`, `plaster`) with HTTPS-only URLs, 25 MB cap, zip-traversal rejection, and graceful offline fallback.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: UE 5.9 zero-bake map builder (`/Game/Maps/L_CartelBlock_Main`, `Force No Precomputed Lighting = true`, `DirectionalLight`, `SkyAtmosphere`, `SkyLight`, `ExponentialHeightFog`, `PostProcessVolume`, auto-wired PBR materials, `NavMeshBoundsVolume`, `PlayerStart`, and `CL_Spawn_*` markers).
  - Game Builder wiring (`server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`): added `cartel_life_3d` recipe, C2C pipeline guard (`cartel_life_recipe_ready`), `installCartelLifeModule()` (16 files, UTF-8 BOM safe `.uproject` merge, idempotent `DefaultInput.ini` `MoveForward`/`MoveRight`/`Turn`/`LookUp` axis mappings), `POST /api/jinky/game-builder/projects/install-cartel-life`, and **`Install CartelLife3D` / `Update CartelLife3D`** button.
  - Tests (`tests/jinky-game-projects.test.ts`, `tests/jinky-c2c-pipeline.test.ts`): verified 16-file install, zero leftover placeholders, BOM `.uproject` merge, idempotent axis mappings, 3 built-in recipes, and pipeline guard.
  - Bug caught during write/review: added missing `#include "Engine/GameInstance.h"` in `SCartelHudWidget.cpp` for `GetGameInstance()->GetWorld()`.
- **Validation (Linux container)**: `0` lexer/include/`RoundToInt`/`py_compile` errors across all 16 C++/C# templates and both Python scripts (`__pycache__` removed), `14/14` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes.
- **Git / Delivery status**: No `.git` remote in this Linux container; changes pending sync to `C:\PanelForge`. `CouchToCartel59`, `C:\Gina_AI`, `.gguf`, `llama-server.exe`, and `server/services/jinky-unreal-mcp.ts` untouched.
- **Exact next action**: User syncs `v1.6.428` into `C:\PanelForge`, restarts `Start-PanelForge.bat`, creates **`CartelLife3D`** in **Game Projects**, clicks **Install CartelLife3D**, optionally runs `build_cartel_life_world.py` for CC0 PBR textures, clicks **Package .exe → Play .exe**, and reports playtest feedback.

## 136. Feature research & UE 5.9 animation/plugin plan for playable 3D game — 2026-12-28 (PROPOSED — no code changed)

- **User request**: Research features from *Drug Dealer Simulator* (Steam `682990`) and *Drug Dealing Game: Cartel Life* (Google Play `com.hs.drug.dealer.schedule.game`), report back with a feature menu to choose from, and explain how to build a large walkable 3D UE 5.9 project (including plugins/tools that make skins & animations easier).
- **No code files modified** (research & decision step only).
- **Key features surfaced for user selection (PROPOSED — NOT approved/started yet)**:
  1. **Core Movement & Perspective**: 1st-person (*DDS*) vs. 3rd-person (*Schedule I*/mobile) vs. toggleable; sprint, crouch/sneak, jump, backpack capacity, `[E]` interact prompt.
  2. **The Lab (Mixing & Packaging)**: Cutting/mixing workstation, scales & bagging doses into sellable units, custom recipes/purity.
  3. **Clients, Deals & Reputation**: Text/burner-phone orders (*ShadyCom*-style), face-to-face corner deals, client preferences/loyalty, pricing/negotiation.
  4. **Supply Chain & Dead Drops**: Hidden drop points (alleys/bins/walls) for raw supply & bulk cash to dodge cops.
  5. **Safehouses, Tiers & Laundering**: Connected street map linking T1 Apartment/Couch → T2 Laundromat → T3 Grow House → T4 Warehouse → T5 Mansion, each with physical interactive stations (Cash Stacks only in owned laundering hubs & owned houses!).
  6. **Crew & Delegation**: Hire NPCs that physically walk, stand, guard, pack, launder, or run street blocks.
  7. **Police, Curfew & Stealth**: Patrols, sight cones, suspicion/heat meter, night curfew hours, hiding spots, chases/raids.
  8. **Rival Gangs & Turf**: District territory control, rival negotiations/turf wars.
  9. **Progression, Economy & Saves**: Skill/perk tree, multi-slot manual + auto Save/Load, built-in `F2` Dev Panel from Day 1.
- **Recommended UE 5.9 Character/Animation Pipeline (free/built-in)**:
  - **Built-in UE 5.9 plugins**: `Enhanced Input`, `IK Rig` & `IK Retargeter`, `Control Rig`, `AI / Behavior Trees / StateTree` + `Navigation Mesh`, `Third Person / First Person Template` (ready-made `Manny`/`Quinn` skeletal meshes & walk/run/jump AnimBP).
  - **Free external asset sources**: **Adobe Mixamo** (free characters + hundreds of idle/walk/run/hand-off/crouch/talk FBX animations), **Fab** (Epic's marketplace — free modular city streets, apartments, props, stylized/realistic NPC packs), and **MetaHuman** (optional later for realistic lead/bosses; heavier on RAM/GPU).
  - **Zero-manual-download constraint (user-requested 2026-12-28):** For Phase 1, do **NOT** require the user to manually visit sites or download files:
    - Auto-fetch **CC0 `1K`/`2K` PBR photo textures** (Color + Normal + Roughness) via public no-login APIs (**ambientCG** / **Poly Haven**) using a local Windows script (recorded in `DEPENDENCIES_AND_DOWNLOADS.md` once run).
    - Use **UE 5.9's built-in rigged/animated character** (`Manny`/`Quinn` already on disk in `D:\Epic Games\UE_5.9\`) with distinct material/uniform tints for Player, Buyers, Crew, and Cops.
    - Note honestly: **Mixamo** and **Fab / MetaHuman** require account logins/terms, so treat those strictly as optional later swaps via `IK Retargeter` (zero code changes).
  - **Important hardware/perf note**: Zero light baking (`Force No Precomputed Lighting = true`), moody dynamic sun/fog/streetlamps, and `1K`–`2K` textures keep shader compile fast and FPS high.
- **Open user decisions before any build starts**:
  1. New fresh UE 5.9 project (recommended: e.g. `CartelLife3D`) vs. modifying `CouchToCartel59` in place.
  2. Perspective: **1st-person**, **3rd-person**, or **both (toggle with `V`)**.
  3. Graphics: Locked in as **Fast Realistic PBR (zero manual downloads)** via auto-fetched CC0 `1K`/`2K` PBR textures + UE built-in animated characters + zero-bake dynamic lighting.
  4. Which MVP features go in **Phase 1** (default: connected street block + T1 apartment + laundromat + packing table + `[E]` interact + roaming buyer deal + patrolling cop + laundering + multi-slot Save/Load + `F2` Dev Panel).
- **Exact next action**: User replies with choices (`1`, `2`, `4`) and confirms allowing the auto-download of free CC0 PBR textures into the new project folder.

## 135. First standalone `.exe` confirmed on Windows; fix UE59-011 & record walkable 3D game vision — 2026-12-28 (v1.6.427)

- **CONFIRMED (Windows milestone):** First standalone **`CouchToCartel59.exe`** compiled and ran outside Unreal Editor (`UE59-008`, `UE59-009`, `UE59-010` resolved).
- **Playtest defects fixed (`UE59-011`, VERIFIED Linux only — Windows re-test pending)**:
  - `server/services/jinky-game-projects.ts` + `src/components/jinky/JinkyGameProjectsSection.tsx`: added `extractPackageWarnings()`, increased RunUAT tail to `8000` chars, and auto-expanded **`Warnings / Cache notices`** even on green `[OK]` `.exe` builds.
  - `scripts/c2c_ue59_cpp/template/C2CGameMode.{h,cpp}`, `C2CGameSubsystem.{h,cpp}`, `SC2CHudWidget.{h,cpp}`:
    - Fixed T1→T2 Clean Cash soft-lock via **Street Exchange (30% fee: `$1k`/`$5k`/`$10k`)** in Market.
    - Fixed Day 1 Stash dead-end via **Supplier Re-Up (`+10` / `+25` Stash)** in Routes + `+4/day` couch hustle trickle.
    - Added in-game **Dev Panel (`F2` / `DEV`)**: `+$10k Dirty`, `+$10k Clean`, `+50 Stash / +20 Rep`, `Heat -> 0%`, `Heat -> 85% (Raid Test)`, `Unlock Boat & Plane`, `Unlock T1-T5`, exact save file path, live prop debug summary, `Refresh Props`, `Save Now`, `Load Save`, inline-confirmed `Reset Day 1`.
    - Hardened Save/Load: non-destructive `TryGetNumberField` parsing (no silent overwrite of unreadable JSON), startup activity readout (`Loaded save: Day X | Dirty $Y | Clean $Z | Stash N`), and **Load Save** button in both `? Help` and `DEV`.
    - Tightened `SM_C2C_CashPallet` visibility to owned laundering hubs + owned houses only (`bIsOwnedHere && (bIsLaunderingHub || bIsOwnedHouse) && State.CashDirty >= 1000`).
  - `tests/jinky-game-projects.test.ts`: added `extractPackageWarnings()` unit test.
- **Proposed next-generation game direction (PROPOSED — NOT YET APPROVED/BUILT)**: User wants a proper playable 3D game inspired by *Drug Dealing Game: Cartel Life* (`com.hs.drug.dealer.schedule.game` / *Schedule I*-style) + Couch to Cartel (walkable 3rd-person character, animated skinned characters, street buyers & police patrols, physical pack/launder/deliver stations, connected city neighborhood). Waiting for user decision: start a fresh **`CartelLife3D`** UE 5.9 project (recommended so `CouchToCartel59` stays intact) or evolve `CouchToCartel59`.
- **Validation (Linux container)**: `0` lexer errors across all 12 C++/C# files, `13/13` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes.
- **Exact next action**: Sync `v1.6.427` into `C:\PanelForge`, restart `Start-PanelForge.bat`, test **Update C++ Game → Package .exe → Play .exe**, and decide whether to kick off Phase A of the new walkable 3D game.

## 134. Fix UE59-010 (`C2CGameSubsystem.cpp` `error C7595` `%d` with `int64`) — 2026-12-28 (v1.6.426)

- **Windows test evidence received (`CouchToCartel59`, `HTTP 207`, `92.75s`, `ExitCode=6`)**:
  - **CONFIRMED (Windows):** `UE59-009` (`NetFxSDK`) is resolved, `v1.6.425` `diagnosePackageFailure()` surfaced the exact compiler line, and `24/29` compile steps succeeded (`SC2CHudWidget.cpp`, `C2CGameMode.cpp`, `CouchToCartel59.cpp`, `Module.CouchToCartel59.gen.cpp` across both Game & Editor targets).
  - Single compiler error: `C2CGameSubsystem.cpp(727)` passed `FMath::RoundToInt(Produced)` (`int64` in UE 5.9) to `%d`.
- **Fixed (`scripts/c2c_ue59_cpp/template/C2CGameSubsystem.cpp`)**: Cast `FMath::RoundToInt(Produced)` to `int32` (`ProducedInt`) in `AdvanceDay()` and `FMath::RoundToInt((State.Heat / 100.0) * 8.0)` to `int32` in `GetHeatSegments()`. Scanned all other `Printf` and `RoundToInt` calls across the template — zero other mismatches.
- **Validation (Linux container)**: `7/7` Node tests passed (`tests/jinky-game-projects.test.ts`), `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes.
- **Exact next action**: User syncs `v1.6.426` into `C:\PanelForge`, clicks **Update C++ Game** on **CouchToCartel59**, clicks **Package .exe → Start Packaging** (incremental compile will finish in seconds + cook/stage/pak/archive), then clicks **Play .exe**.

## 133. Windows confirmed RunUAT + live logging; diagnose UE59-009 (missing NetFxSDK) — 2026-12-28 (v1.6.425)

- **Windows test evidence received (`CouchToCartel59`, `HTTP 207`, `40.16s`, `ExitCode=8`)**:
  - **CONFIRMED (Windows):** `Install C++ Game` worked (`-build` auto-enabled), **`UE59-008`** (`spawn EINVAL`) is **fixed**, **`v1.6.424` live logging/details worked**, and Visual Studio 2026 (`MSVC 14.52.37032`) was detected.
  - **Blocked on `UE59-009` (Windows component missing):** UnrealBuildTool hit `RulesError`: `Unable to instantiate module 'SwarmInterface': Could not find NetFxSDK install dir`. Installing **`.NET Framework 4.8 SDK`** (and/or **4.8.1 SDK**) in **Visual Studio Installer → Modify → Individual components** resolves it. (Harmless warnings noted: `MSVC 14.52.37032` newer than preferred `14.50.35717`, and `UbaServer - bind 0.0.0.0:1345 failed`.)
- **Built & changed (VERIFIED Linux only)**:
  - `server/services/jinky-game-projects.ts`: added `diagnosePackageFailure(exitCode, output)` and wired it into `packageProjectToExe()` so `NetFxSDK`/`SwarmInterface`, missing MSVC, missing Windows SDK, locked `.exe`/Editor files, and first `C`/`LNK`/`CS`/`MSB` compiler error lines surface plain-English fix hints right at the top of the error message.
  - `tests/jinky-game-projects.test.ts`: added unit test for `diagnosePackageFailure()`.
- **Validation (Linux container)**: `12/12` Node tests passed (`jinky-game-projects` + `jinky-c2c-pipeline`), `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes.
- **Exact next action**: User installs **`.NET Framework 4.8 SDK`** (plus **4.8.1 SDK** / targeting pack) in **Visual Studio Installer**, restarts PC (or closes/reopens PanelForge), optionally syncs `v1.6.425`, and retries **Package .exe → Start Packaging** on **CouchToCartel59**.

## 132. Live Game Builder background logging, step timings & HTTP/timeout diagnostics — 2026-12-28 (v1.6.424)

- **User report / questions addressed**:
  1. Clicking **Install C++ Game** on `CouchToCartel59` stayed on the single `[INFO] Installing standalone C++ module: CouchToCartel59` line with no follow-up output.
  2. Asked whether **Jinky / a local LLM model** needs to be started first (**No** — `install-cpp` is a local async `fs` copy taking `<0.5s` and needs neither Jinky, a loaded model, Blender, nor UE).
  3. Requested much more background detail in **Project & Packaging Log**.
- **Root cause of silent hang UI**: `elapsedMs` previously ticked only for `busyKey.startsWith('pkg:')`, `installCppModule()` had no `AbortController` timeout, no `response.text()` safe parse (so HTML/404 from an un-restarted server could fail ambiguously), no server-side live status polling, no per-step timings, and no server terminal logging.
- **Built & changed (VERIFIED Linux only — Windows sync & re-run pending)**:
  - `server/services/jinky-game-projects.ts`: added in-memory `activeLiveJob` tracker + `LiveGameBuilderStatus` / `getLiveGameBuilderStatus()`; classified RunUAT output into live stages (`Compiling C++ with Visual Studio`, `Cooking maps & assets`, `Staging build files`, `Creating .pak archive`, `Archiving standalone .exe`) keeping last 40 lines; wrapped `packageProjectToExe()` and `installC2cCppModule()` in `beginLiveJob`/`endLiveJob`; upgraded `installC2cCppModule()` to return `steps: InstallCppStepLog[]` (`step`, `ok`, `detail`, `durationMs`), `durationMs`, `templateDir`, `uprojectUpdated`, strip UTF-8 BOM (`\uFEFF`) before `JSON.parse` on `.uproject`, and report explicit missing-template errors.
  - `server/services/jinky-c2c-pipeline.ts`: added `GET /api/jinky/game-builder/projects/live-status` (local only) and `[GameBuilder] install-cpp START / OK / FAILED` console logs in `Start-PanelForge.bat` terminal.
  - `src/components/jinky/JinkyGameProjectsSection.tsx`: added `fetchJsonWithDiagnostics<T>()` (`AbortController` timeout + `response.text()` + HTTP status + elapsed ms), `250ms` elapsed clock for **every** `busyKey`, `1.2s` `/live-status` polling during `pkg:`/`cpp:`, spinning **Live Activity Bar** with scrolling last 12 lines & **Cancel Wait**, `20s` install timeout (`960s` package timeout), button text `Installing (X.Xs)…`, tooltip clarifying Jinky/model is not needed, and auto-expanded diagnostics (`HTTP status`, endpoint, exit code, `steps[]`, written files, raw preview).
  - `tests/jinky-game-projects.test.ts`: verified `getLiveGameBuilderStatus()` idle shape, UTF-8 BOM `.uproject` parsing, `steps[]` (`step`, `ok`, `detail`, `durationMs`), `templateDir`, `uprojectUpdated`, and `durationMs`.
- **Validation (Linux container)**: `11/11` Node tests passed (`tests/jinky-game-projects.test.ts` + `tests/jinky-c2c-pipeline.test.ts`), `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes.
- **Git / Delivery status**: No `.git` remote in Linux container; `v1.6.398`–`v1.6.424` remain pending sync to `C:\PanelForge`. `C:\Gina_AI`, `.gguf`, `llama-server.exe`, and `server/services/jinky-unreal-mcp.ts` untouched.
- **Exact next action**: Sync `v1.6.424` into `C:\PanelForge`, close & re-run `C:\PanelForge\Start-PanelForge.bat`, hard-refresh `http://localhost:3000`, click **Install C++ Game** on **CouchToCartel59**, confirm instant `[OK]` with timed steps + 12 written files and **C++ Standalone** badge, then run **Package .exe → Start Packaging** and **Play .exe**.

## 131. Standalone UE 5.9 C++ game module, Help menu, Queued Jobs & instant visual feedback — 2026-12-28 (v1.6.423)

- **User requests addressed**:
  1. Run the entire Couch to Cartel game loop directly inside the standalone `.exe` (using Visual Studio automatically) to test performance without Unreal Editor overhead.
  2. Add a built-in **`? Help`** / How to Play guide (`F1` / `H` or top-bar button).
  3. Add immediate visual confirmation so players see actions & queued jobs right away instead of waiting until **Next Day**.
- **Built & changed (VERIFIED Linux only — Windows MSVC compile & `.exe` playtest pending)**:
  - `scripts/c2c_ue59_cpp/template/` (12 single-source files: `Module.Target.cs`, `ModuleEditor.Target.cs`, `Module.Build.cs`, `Module.h/.cpp`, `C2CTypes.h`, `C2CGameMode.h/.cpp`, `C2CGameSubsystem.h/.cpp`, `SC2CHudWidget.h/.cpp`):
    - `UGameInstanceSubsystem` (`UC2CGameSubsystem`) survives all T1–T5 `OpenLevel` transitions, hooks `PostLoadMapWithWorld` so the Slate HUD attaches even if an old map still stores `BP_C2C_GameMode`, loads/saves `Saved/C2C/save_state.json`, matches `SM_C2C_*` props via tags/name/`WITH_EDITOR` labels, and implements full gameplay rules matching Python.
    - Full Slate HUD (`SC2CHudWidget`): top bar with live **Dirty/Clean/Stash/Rep/Power/8-bar Heat/Day** and clickable **FPS / ms** badge; gold **`NEXT STEP`** bar + **`NEXT DAY EST`** forecast; instant color-coded **Toast Banner** on every action; **`ACTIVE TODAY (QUEUED JOBS)`** sidebar with `Undo`; collapsible **`RECENT ACTIVITY LOG`** bottom-right; **Routes**, **Tiers (1–5)**, **Crew**, **Market**, **Turf Wars**, and **`? Help`** drawers (with Save Now, inline-confirmed New Game, and Quit Game).
  - `scripts/c2c_ue59_cpp/install_c2c_cpp_module.py` (pure Python CLI installer) & `installC2cCppModule()` in `server/services/jinky-game-projects.ts` (pure TS using the exact same template files — zero Python dependency needed on Windows).
  - `scripts/build_c2c_ue59_hud_and_systems.py`: preserves `/Script/<Module>.C2CGameMode` in `DefaultEngine.ini` when `Config/C2C/cpp_module.json` exists.
  - `server/services/jinky-c2c-pipeline.ts`: mounted `POST /api/jinky/game-builder/projects/install-cpp` (`confirmed: true`, local only).
  - `src/components/jinky/JinkyGameProjectsSection.tsx`: added **`Install C++ Game` / `Update C++ Game`** button on Couch to Cartel projects and `C++ Standalone` badge when `hasSource` is true.
  - `tests/jinky-game-projects.test.ts`: added `installC2cCppModule` unit test verifying all 12 files, zero leftover placeholders, `.uproject` `Modules[]`, `DefaultEngine.ini`, and `hasSource === true`.
- **Validation (Linux container)**: `22/22` targeted Node tests passed, all 12 C++/C# templates passed lexer-based brace/paren/bracket balance + `.generated.h` ordering + Python installer smoke test, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. Windows Visual Studio compile + live `.exe` playtest pending (no MSVC compiler in Linux container).
- **Exact next action**: User syncs `v1.6.422`–`v1.6.423` into `C:\PanelForge`, restarts PanelForge, closes UE 5.9, clicks **Install C++ Game** on **CouchToCartel59**, clicks **Package .exe → Start Packaging**, then clicks **Play .exe** and shares UI/gameplay feedback after testing.

## 130. Fix UE59-008: Windows `spawn EINVAL` on `RunUAT.bat` `.exe` packaging — 2026-12-28 (v1.6.422)

- **User-reported Windows error**: Clicking **Package .exe → Start Packaging** on `CouchToCartel59` failed in `0.0s` with `spawn EINVAL` on `D:\Epic Games\UE_5.9\Engine\Build\BatchFiles\RunUAT.bat`.
- **Root cause**: Node.js on Windows (`CVE-2024-27980`) refuses to spawn `.bat`/`.cmd` files directly with `shell: false`.
- **Fixed (VERIFIED Linux only — Windows re-run pending)**:
  - `server/services/jinky-game-projects.ts`: added `buildRunUatSpawnSpec()` invoking Windows `.bat`/`.cmd` via `cmd.exe /d /s /c "<quoted>"` with `windowsVerbatimArguments: true`, `shell: false`, quoting tokens with spaces/parens/`=`, and rejecting unsafe `cmd.exe` metacharacters (`\r`, `\n`, `\0`, `"`, `&`, `|`, `<`, `>`, `^`, `%`, `!`). Updated `runUatPackageExe()` to use it; confirmed `blender.exe`, `UnrealEditor.exe`, and packaged `.exe` launches are unaffected binaries.
  - `tests/jinky-game-projects.test.ts`: added unit tests for Windows `.bat` quoting/wrapping, metacharacter rejection, and non-Windows `.sh` direct spawn.
- **Validation (Linux container)**: `10/10` Node tests passed (`jinky-game-projects` + `jinky-c2c-pipeline`), `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. No dependency changes.
- **Exact next action**: User syncs `v1.6.422` into `C:\PanelForge`, restarts PanelForge, closes UE 5.9, and retries **Package .exe → Start Packaging** on `CouchToCartel59`.

## 129. Multi-project Game Builder CRUD, Blank Starter Template & standalone Windows .exe packaging — 2026-12-28 (v1.6.421)

- **User requests addressed**:
  1. **Option 2 (Standalone `.exe`):** Package and launch standalone Windows `.exe` builds outside Unreal Editor (lower resource usage / less lag) for Couch to Cartel and all future UE 5.9 projects.
  2. **Option 5 (Multi-project workflow):** Create new games (`Blank UE 5.9 Game` starter template or `Couch to Cartel`), switch between existing games to update/edit, and safely delete abandoned projects.
- **Built & changed (VERIFIED Linux only)**:
  - `server/services/jinky-game-projects.ts` (new): slug/display/recipe sanitizers, `resolveRunUatPath()`, `buildPackageExeArgs()` (`RunUAT.bat BuildCookRun -platform=Win64 -cook -allmaps -stage -pak -archive`; adds `-build` only when `Source/` exists, otherwise `-skipbuildeditor -nocompileeditor` so Blueprint-only projects need zero Visual Studio C++ compiler), `listGameProjects()`, `createGameProject()` (desktop `DefaultInput.ini`, `DefaultEngine.ini`, `.uproject` plugins, metadata under `Config/PanelForge/project_meta.json` — never `Content/Data/`), `deleteGameProject()` (`confirmed === true` + `realpath` direct-child containment inside `storage/jinky-projects/`), `packageProjectToExe()` (`shell: false`, 15-min timeout), and `launchPackagedExe()` (detached spawn).
  - `server/services/jinky-c2c-pipeline.ts`: added `blank_ue59_game` starter recipe, `recipeId` guard preventing C2C packs/maps from running on blank starter projects, `saveSelectedProject()`, and 6 routes under `/api/jinky/game-builder/projects` (`GET`, `POST`, `POST /select`, `DELETE /:slug`, `POST /package-exe`, `POST /launch-exe`).
  - `src/components/jinky/JinkyGameProjectsSection.tsx` (new): project list with recipe/build-type/GLB/`.exe` badges, inline `+ New Game` form, per-project **Switch**, **Edit in UE**, **Package `.exe`** (inline confirm + `Development`/`Shipping`), **Play `.exe`**, and **Delete** (inline **Confirm Delete** — no `window.confirm`/`window.alert`), plus docked collapsible **Project & Packaging Log** with real elapsed timer.
  - `src/components/jinky/JinkyC2cPipelineCard.tsx` & `src/components/jinky/JinkyGameBuilderPanel.tsx`: bumped `STORAGE_KEY` to `panelforge.gameBuilder.sections.v2`, added top collapsible **Game Projects & Standalone .exe** section (default open; others collapsed), and synced `activeUprojectPath`, `activeRecipeId`, and `refreshTick` into the pipeline card.
  - `tests/jinky-game-projects.test.ts` (new) & `tests/jinky-c2c-pipeline.test.ts` (updated for 2 built-in recipes + `blank_ue59_game` guard).
- **Important caveat**: Couch to Cartel's Editor-only **Couch to Cartel** Python top menu does **not** run inside a standalone packaged `.exe`. The `.exe` launches the 3D scene/fly-camera (`WASD` + `Q/E` + mouse) and visual HUD frame without Editor lag; clickable in-game Blueprint/UMG gameplay controls would be a separate follow-up if wanted outside Unreal Editor.
- **Validation (Linux container)**: `20/20` targeted Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed. Windows sync & live RunUAT `.exe` packaging verification pending.
- **Git / Delivery status**: No `.git` remote in Linux container; `v1.6.398`–`v1.6.421` remain pending sync to `C:\PanelForge`. No dependency changes; `C:\Gina_AI`, `.gguf`, `llama-server.exe`, and `server/services/jinky-unreal-mcp.ts` untouched.
- **Exact next action**: User syncs `v1.6.417`–`v1.6.421` into `C:\PanelForge`, restarts PanelForge, opens **Game Builder → Game Projects & Standalone .exe**, tests create/switch/delete and **Package `.exe` → Start Packaging** → **Play `.exe`**.

## 128. Fix duplicate React keys in JinkyProjectManager — 2026-12-25 (v1.6.420)

- **Fixed**: Added unique suffixes (`-action-feed`, `-game-starter`, `-workspace-browser`, `-route-planner`, `-website-planner`) to sibling panel keys in `src/components/jinky/JinkyProjectManager.tsx` that previously collided on `activeProject.id` and `activeProject.id + '@' + activeSessionId`.
- **Validation**: `compile_applet` and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows sync pending. No dependency changes.

## 127. Generic Game Builder panel & collapsible UE/Blender/MCP UI — 2026-12-25 (v1.6.419)

- **User requests addressed**:
  1. Answered whether Blender needs to stay open (**No** once `.glb`s are exported; headless CLI runs automatically when closed, or click **Build UE 5.9 Only**).
  2. Made the pipeline buttons/labels project-generic and consolidated UE 5.9, Blender, Build Full Project, MCP Adapter, and Local Creative Tools into one clean collapsible **Game Builder** panel (`src/components/jinky/JinkyGameBuilderPanel.tsx`).
- **Built & changed (VERIFIED Linux only)**:
  - `server/services/jinky-c2c-pipeline.ts`: added `listAvailableUnrealProjects()` scanning `storage/jinky-projects/*/*.uproject`, `BUILTIN_GAME_BUILDER_RECIPES`, safe `selectedProjectPath` override, and generic route aliases `/api/jinky/game-builder/pipeline/{status,run}` (keeping `/api/jinky/c2c/pipeline/*` backwards compatible).
  - `src/components/jinky/JinkyGameBuilderPanel.tsx` (new): unified collapsible panel (`Build Full Project` default open; `UE 5.9 Bridge & Project Settings`, `Blender Settings & Asset Presets`, `MCP Servers & Tool Adapter`, `Local Creative Tools` default collapsed) with `Expand all` / `Collapse all` and `localStorage` persistence (`panelforge.gameBuilder.sections.v1`).
  - `src/components/jinky/JinkyC2cPipelineCard.tsx`: switched to generic `/api/jinky/game-builder/pipeline/*` routes, added **Target UE 5.9 Project** + **Build Recipe** selectors, added **Build UE 5.9 Only** button, renamed buttons generically (**Build Full Project**, **Rebuild Starter Map & Layout**, **Rebuild 3D Assets Only**, **Approve & Run**), and added clear note that Blender can stay closed after exporting GLBs.
  - `src/components/jinky/JinkyUnrealMcpPanel.tsx`: replaced hardcoded `couch-to-cartel-ue59` / `Create C2C UE 5.9 Project` with editable **New Project Folder Slug** + **Create UE 5.9 Project** and added `hidePipelineCard` / `defaultProjectSlug` props.
  - `src/components/jinky/JinkyProjectManager.tsx` & `src/components/jinky/JinkyServiceWorkspace.tsx`: mounted single `<JinkyGameBuilderPanel />` in place of separate stacked panels. Removed unused `mcpRefreshTick` state in `JinkyProjectManager.tsx`.
  - `tests/jinky-c2c-pipeline.test.ts`: added test for multi-project discovery + `selectedProjectPath` override.
- **Validation (Linux container)**: `16/16` targeted Node tests passed, `compile_applet` succeeded, `lint_applet` (`tsc --noEmit`) passed. Windows sync & live check pending.
- **Git / Delivery status**: No `.git` remote in Linux container; `v1.6.398`–`v1.6.419` remain pending sync to `C:\PanelForge`. No dependency changes; `C:\Gina_AI` and `server/services/jinky-unreal-mcp.ts` untouched.
- **Exact next action**: User syncs `v1.6.417`–`v1.6.419` into `C:\PanelForge`, restarts PanelForge, closes UE 5.9 (Blender can stay closed if GLBs are already exported), opens **Game Builder**, runs **Build Full Project** or **Build UE 5.9 Only** → **Approve & Run**, reopens `CouchToCartel59.uproject`, and tests **Play**.

## 126. Harden DefaultPawn UClass, add Next Goal, Focus Diorama Camera & Tier 2–5 ambient SkyLight — 2026-12-25 (v1.6.418)

- **Built & hardened (VERIFIED Linux only — Windows rebuild pending)**:
  - `scripts/build_c2c_ue59_hud_and_systems.py`: added `_resolve_default_pawn_class()` preferring `unreal.DefaultPawn.static_class()` (proper UE 5.9 `UClass`) with wrapper fallback; synced module docstring line 16.
  - `scripts/build_c2c_ue59_all.py`: logs the exact resolved `BP_C2C_GameMode.default_pawn_class` name inside `[C2C Audit]`.
  - `scripts/c2c_ue59_runtime.py`: added `get_next_goal(state)` returning a crisp actionable step from T1 through Victory, exposed as `next_goal` in `format_hud_snapshot()`.
  - `scripts/c2c_ue59_hud_menu.py`: displays `Next Goal:` in `format_status_report()`, added `action_focus_diorama_camera()`, registered **Focus Diorama Camera** under **Play Active Map (PIE)** in the **Couch to Cartel** top menu bar, and added `Next Goal:` assertion in `--selftest`.
  - `scripts/c2c_ue59_helpers.py` & `scripts/build_c2c_ue59_tier{2,3,4,5}_*.py`: added `ensure_ambient_sky()` (matching Stage 1's `set_editor_property("intensity", ...)` + `unreal.Color`) for soft readable shadows across Tiers 2–5 while keeping `DirectionalLight` count strictly `1`.
- **Validation (Linux container)**: `py_compile` passed on all 10 modified scripts; `c2c_ue59_systems_data.py`, `c2c_ue59_runtime.py --selftest`, `c2c_ue59_hud_menu.py`, `c2c_ue59_layout_math.py`, and stubbed-`unreal` dry run (`static_class()`, `SkyLight` `unreal.Color`, `C2C_FocusCam` menu entry, `CAM_SNAP`, `0` audit issues) passed; `scripts/__pycache__` removed. Windows re-run confirmation pending.
- **Git / Delivery status**: No `.git` remote in Linux container; `v1.6.398`–`v1.6.418` remain pending sync to `C:\PanelForge`. No dependency changes; `C:\Gina_AI` and `server/services/jinky-unreal-mcp.ts` untouched.
- **Exact next action**: User syncs `v1.6.417`–`v1.6.418` into `C:\PanelForge`, closes UE 5.9, runs **Build Full Project** → **Approve & Build All**, reopens `CouchToCartel59.uproject`, presses **Play** (`WASD` + `Q/E` + mouse), and uses **Couch to Cartel** menu next to `Help` (including **Focus Diorama Camera** and **Show Status / HUD Snapshot**).

## 125. Fix UE59-006 (Play under floor) & UE59-007 (white couch glare) + Windows confirmations — 2026-12-25 (v1.6.417)

- **Windows screenshot evidence (`image_ceb55c3a.png` & `image_9a4fd887.png`)**:
  - **CONFIRMED working on Windows:** Live **`Couch to Cartel`** top menu bar next to `Help`; `UE59-002` (all 8 Stage 1 props + sedan flat & cleanly grounded, zero overlaps); `UE59-003` (no DataTable popup, opened directly onto `L_Stage1_Couch`); `UE59-005` (no competing DirectionalLights warning, zero red-`X` bulb icons).
  - **Bugs spotted:** (1) Pressing **Play** spawned under the floor at `(0,0,0)` with zero movement (`UE59-006`); (2) `SM_C2C_FriendsCouch` still appeared bright white beside the floor lamp (`UE59-007`).
- **Fixed (`v1.6.417`, VERIFIED Linux only)**:
  - `scripts/build_c2c_ue59_hud_and_systems.py`: changed `BP_C2C_GameMode.default_pawn_class` from `None` → **`unreal.DefaultPawn`** (spawns cleanly at `PlayerStart` above/outside the room with `WASD` + `Q/E` + mouse controls).
  - `scripts/c2c_ue59_helpers.py`: removed ineffective `auto_possess_player` on non-Pawn `CameraActor` and logged `PlayerStart` spawn position.
  - `scripts/build_c2c_ue59_stage1.py`: forced fresh olive-green PBR material overrides (`M_C2C_SofaOliveFabric`, `M_C2C_SofaOliveCushion`, `M_C2C_SofaPillowRust`, `M_C2C_SofaPillowMustard`, walnut legs) onto `SM_C2C_FriendsCouch` pieces and lowered `Light_HeroLamp_Warm` (`420 → 55`), `Light_Window_CoolFill` (`220 → 80`), `SkyLight` (`0.60 → 0.55`).
  - `scripts/build_c2c_ue59_all.py`: added `default_pawn_class is not None` check to `audit_built_project()`.
  - `scripts/c2c_ue59_hud_menu.py`: added controls & menu location line to `format_status_report()`.
- **Validation (Linux container)**: `py_compile`, `c2c_ue59_hud_menu.py`, and stubbed-`unreal` dry run (`default_pawn_class is DefaultPawn`, `0` audit issues) passed. Windows re-run confirmation pending.
- **Git / Delivery status**: No `.git` remote in Linux container; pending sync to `C:\PanelForge`. No dependency changes; `C:\Gina_AI` untouched.
- **Exact next action**: User syncs `v1.6.417` into `C:\PanelForge`, closes UE 5.9, runs **Build Full Project** → **Approve & Build All**, reopens `CouchToCartel59.uproject`, presses **Play** (move with `WASD` + `Q/E` + mouse), and uses **Couch to Cartel** menu next to `Help`.

## 124. Final launch-ready & playable Couch to Cartel UE 5.9 build — 2026-12-25 (v1.6.416)

- **User preference recorded**: User will run the Windows build/test once at the end when the game is completely ready to be launched and playable.
- **Built & fixed (VERIFIED Linux only — Windows final build pending)**:
  - `scripts/c2c_ue59_systems_data.py`: added explicit `hire_cost` on `STARTING_RECRUITS`, optional `gamemode_ref` in `update_default_engine_ini_maps()` (`GlobalDefaultGameMode=BP_C2C_GameMode`), `update_default_input_ini_desktop()` (`DefaultTouchInterface=None`), and additive `merge_uproject_plugins()` (`PythonScriptPlugin`, `EditorScriptingUtilities`).
  - `scripts/c2c_ue59_runtime.py`: completed full start-to-victory game loop with atomic save writes (`tmp` + `os.replace`), `buy_vehicle("boat"|"plane")`, `buy_weapon()`, `assign_recruit()`, `compute_slot_scales()`, `check_victory()`, live UE prop scaling + visibility, CLI commands, and full T1→T5 victory `--selftest` (caught & verified `crew_idle_point` False→True transition).
  - `scripts/c2c_ue59_hud_menu.py` (new): self-contained Unreal Editor top menu bar (**Couch to Cartel**) installed automatically into `<Project>/Content/Python/` with `init_unreal.py` (Status, Play PIE, Next Day, Routes, Tiers 1–5 live level switch, Black Market, Crew & Recruits, Turf Wars, Refresh 3D Props, New Game). Zero `_tkinter`, zero C++ compiler needed.
  - `scripts/build_c2c_ue59_hud_and_systems.py`: upgraded `WBP_C2C_HUD` with 8 color-coded Heat Meter segments + stash/hub/event banner, switched blueprint compile to `BlueprintEditorLibrary.compile_blueprint` (w/ fallback), set `BP_C2C_GameMode.default_pawn_class = None`, patched `DefaultEngine.ini`, `DefaultInput.ini`, `.uproject` plugins, installed `Content/Python/*`, and assigned `WorldSettings.default_game_mode = BP_C2C_GameMode` across all 5 maps.
  - `scripts/build_c2c_ue59_stage1.py`: fixed `load_world_seed()` to read `property_id` (falling back to `id`) and removed duplicate empty `/Game/UI/WBP_C2C_HUD` creation.
  - `scripts/build_c2c_ue59_all.py`: added final `audit_built_project()` printing `[C2C Audit] PASS / WARN`.
- **Audits verified clean**: Zero unsupported glTF procedural shader nodes across all 6 Blender packs (`28` GLBs); zero non-zero positional `Rotator(...)` calls across UE scripts.
- **Validation (Linux container)**: All 12 UE Python scripts compiled (`py_compile`), `c2c_ue59_systems_data.py`, `c2c_ue59_runtime.py --selftest` (full T1→T5 victory), `c2c_ue59_hud_menu.py`, `c2c_ue59_layout_math.py` (`46/46`), stubbed-`unreal` dry-run integration test (`hud_and_systems` + `Content/Python/init_unreal.py` + `WorldSettings` + `uproject` + `audit_built_project` -> `0` issues), `15/15` targeted Node tests passed. `compile_applet` + `lint_applet` running/verified.
- **Not changed**: No dependency changes; `C:\Gina_AI`, `.gguf`, and `llama-server.exe` untouched; `server/services/jinky-unreal-mcp.ts` untouched.
- **Git / Delivery status (limitation)**: AI Studio Linux container has no `.git` remote; `v1.6.398`–`v1.6.416` remain pending sync to `C:\PanelForge`.
- **Exact next action**: User syncs `v1.6.398`–`v1.6.416` to `C:\PanelForge`, deletes the 3 legacy JSONs in `Content\Data\` if still present, closes UE 5.9, clicks **Build Full Project** → **Approve & Build All**, opens `CouchToCartel59.uproject`, and plays via the **Couch to Cartel** menu bar and green **Play** button.

## 123. Playable UE 5.9 pass: auto-possess cameras, UMG HUD tree, PlayerController & runtime engine — 2026-12-25 (v1.6.415)

- **Built (VERIFIED Linux only — Windows rebuild pending)**:
  - `scripts/c2c_ue59_helpers.py`: added `configure_playable_camera_and_start()` (`auto_possess_player = PLAYER0`, `auto_possess_ai = DISABLED`, matching `PlayerStart_<label>`) and invoked it from `frame_camera()` (covers Tiers 2–5).
  - `scripts/build_c2c_ue59_stage1.py`: calls `configure_playable_camera_and_start()` on `Camera_C2C_Stage1`.
  - `scripts/c2c_ue59_runtime.py` (new): pure-Python save/gameplay engine (`create_new_game_state`, `load_or_create_save`, `save_game_state`, `advance_day` w/ heat>=80 raid event, `buy_property`, `switch_property`, `hire_recruit`, `run_route`, `resolve_turf_war`, `compute_slot_visibility`, `format_hud_snapshot`, optional UE hook `apply_slot_visibility_in_unreal`, CLI + `--selftest`). Fixed `LEVEL_MAPS` key mismatch (`property_id`, `dirty_cost`, `clean_cost`) caught by `--selftest`.
  - `scripts/build_c2c_ue59_hud_and_systems.py`: populates dark-slate UMG `WidgetTree` inside `/Game/C2C/UI/WBP_C2C_HUD` defensively (top bar, cash/heat/day labels, 5 nav buttons, bottom-left Marcus Koval crew card), creates `/Game/C2C/Blueprints/PC_C2C_PlayerController` (`b_show_mouse_cursor=True`, click/mouseover events), wires `BP_C2C_GameMode` `player_controller_class` to it, seeds `Saved/C2C/save_state.json` (if absent), and records `player_controller_blueprint` + `runtime_script` in `Config/C2C/c2c_gameplay_manifest.json`.
- **Not changed**: No dependency changes; `C:\Gina_AI`, `.gguf`, and `llama-server.exe` untouched; `server/services/jinky-unreal-mcp.ts` untouched.
- **Validation (Linux container)**: `py_compile` passed on all 10 UE 5.9 scripts, `c2c_ue59_runtime.py --selftest` passed (`Downtown Laundromat (T2) | DIRTY CASH: $9,282 | CLEAN CASH: $4,200 | DAY 2 | defeated=1`), `c2c_ue59_systems_data.py` passed, `c2c_ue59_layout_math.py` passed (`46/46` placements, 0 overlaps), `__pycache__` removed. Windows rebuild/Play verification pending.
- **Git / Delivery status (limitation)**: AI Studio Linux container has no `.git` remote; `v1.6.398`–`v1.6.415` remain pending sync to `C:\PanelForge`.
- **Exact next action**: User syncs `v1.6.412`–`v1.6.415` into `C:\PanelForge`, deletes any legacy JSON files in `CouchToCartel59\Content\Data\`, closes UE 5.9, runs **Build Full Project** → **Approve & Build All**, reopens `CouchToCartel59.uproject`, and clicks **Play** to confirm `UE59-002`–`UE59-005` + playable camera/HUD/controller on Windows.

## 122. Fix UE59-005: prevent duplicate DirectionalLights on rebuild across all 5 levels — 2026-12-25 (v1.6.414)

- **User-reported Windows status**: User checked all 5 maps (`all seem ok`), but `L_Stage1_Couch` showed `"Multiple directional light are competing to be the single one for forward shading..."` and `4` `X`/bulb icons.
- **Root cause**: `new_level(LEVEL_PATH)` returns `False` when a map already exists on disk, leaving `L_Stage1_Couch` open so Tiers 2–5 (`4` builders!) each spawned their own `DirectionalLight` + `PointLight` + props onto Stage 1.
- **Fixed**: Added `reset_and_load_clean_level()` and `set_forward_shading_priority()` in `scripts/c2c_ue59_helpers.py`, updated all 5 builders (`stage1`, `tier2`, `tier3`, `tier4`, `tier5`).
- **Validation**: All 6 Python scripts compiled cleanly in Linux (`py_compile`). Windows confirmation pending.
- **Exact next action**: Delete the extra `Key_*` / leaked Tier 2–5 lights in `L_Stage1_Couch` and save (or sync `v1.6.414` and re-run **Build Full Project**).

## 121. Fix UE59-004: couch glTF material, Stage 1 lighting blowout, GLB mtime re-import & bounds logs — 2026-12-25 (v1.6.413)

- **Windows screenshot evidence**: User opened `L_Stage1_Couch` (`211 actors`) and Content Browser confirmed `SM_C2C_*` packs imported. Room back wall/rug/couch were blown out pure white, and user reported the couch & table still did not look fixed.
- **Root causes fixed**:
  - `scripts/blender_c2c_stage1/01_friends_couch.py` (regenerated `01_friends_couch.json`, `build_all_stage1_props.py`, `all_stage1_props.json`): replaced procedural `ShaderNodeTexChecker` (dropped by glTF exporter → pure white) with direct olive-green solid PBR `Base Color`.
  - `scripts/build_c2c_ue59_stage1.py` & `scripts/c2c_ue59_helpers.py`: added `.glb` mtime-based auto-reimport so updated exports overwrite cached `.uasset` meshes.
  - `scripts/build_c2c_ue59_stage1.py`: lowered `Light_HeroLamp_Warm` (`2600 → 420`), `Light_Window_CoolFill` (`560 → 220`), raised `SkyLight` (`0.42 → 0.60`), checked `Config/C2C/world_seed.json` first, added automatic `+X` sofa facing check, and logged exact final `Bounds ...` for every prop.
- **Validation**: Python `py_compile` + JSON round-trip compile verified in Linux (zero active `ShaderNodeTexChecker` nodes). Windows confirmation pending.
- **Exact next action**: User syncs `v1.6.412`–`v1.6.413` to `C:\PanelForge`, closes UE 5.9, runs **Build Full Project** → **Approve & Build All**, inspects `L_Stage1_Couch`, and reports/pastes `[C2C UE59] Bounds ...` from Output Log if anything still looks off.

## 120. Fix UE59-003: move C2C JSONs out of Content/Data & set DefaultEngine.ini maps — 2026-12-25 (v1.6.412)

- **User-reported Windows evidence**: After clicking **Build Full Project**, UE 5.9 ran `-ExecutePythonScript` and exited cleanly, then prompted `"3 changes to source files — import them?"` (DataTable import dialog — proving script 6/6 `build_c2c_ue59_hud_and_systems.py` completed!). Right-clicking `.uproject` → **Launch Game** opened Epic's default UE onboarding tutorial map (touch sticks, blue/white room).
- **Fixed (`UE59-003`)**:
  - `scripts/build_c2c_ue59_hud_and_systems.py`: writes `world_seed.json`, `wbp_c2c_hud_spec.json`, `c2c_gameplay_manifest.json` to **`Config/C2C/`** instead of `Content/Data/` (logs note if legacy files still exist in `Content/Data/`), and updates `Config/DefaultEngine.ini` via `configure_default_maps()`.
  - `scripts/c2c_ue59_systems_data.py`: added pure-Python `update_default_engine_ini_maps()` setting `EditorStartupMap` & `GameDefaultMap` to `/Game/Maps/L_Stage1_Couch.L_Stage1_Couch` while preserving all other INI settings.
- **Validation**: `py_compile` + `python3 scripts/c2c_ue59_systems_data.py` self-test running/verified in Linux. Windows confirmation pending.
- **Exact next action**: User clicks **Cancel** on the DataTable popup, deletes the 3 legacy `.json` files from `CouchToCartel59\Content\Data\`, opens `/Game/Maps/L_Stage1_Couch` in Unreal Editor (or syncs `v1.6.412` and re-runs **Build Full Project**), and verifies `UE59-002` + `UE59-003`.

## 119. Tier 4 Warehouse, Tier 5 Mansion, Stage 1 polish & UE 5.9 HUD/systems — 2026-12-25 (v1.6.411)

- **Built**:
  - `scripts/blender_c2c_tier4_warehouse/` (`01_pallet_rack`, `02_rollup_door`, `03_forklift`, `04_office_booth` parked at `Y = 19.5`, single-source bundle, `manifest.json`, `README.md`).
  - `scripts/blender_c2c_tier5_mansion/` (`01_vault_desk`, `02_infinity_pool`, `03_palm_cluster`, `04_luxury_coupe`, `05_helicopter`, `06_security_gate` parked at `Y = 25.5`, single-source bundle, `manifest.json`, `README.md`).
  - `TIER4_LAYOUT` (`10/10`), `TIER5_LAYOUT` (`10/10`), and Stage 1 exterior Rusty Sedan curb slot (`8/8`) in `scripts/c2c_ue59_layout_math.py` (`46/46` placements verified with zero overlaps).
  - `scripts/build_c2c_ue59_tier4_warehouse.py` (`/Game/Maps/L_Tier4_Warehouse`), `scripts/build_c2c_ue59_tier5_mansion.py` (`/Game/Maps/L_Tier5_Mansion`), Stage 1 exterior curb apron + `CrewPawn` + `RustySedan` placement in `scripts/build_c2c_ue59_stage1.py`.
  - `scripts/c2c_ue59_systems_data.py` (pure-Python canonical 5-tier/3-route/2-recruit/4-rival seed, `WBP_C2C_HUD` spec, slot visibility rules, day-tick economy self-test) + `scripts/build_c2c_ue59_hud_and_systems.py` (writes `world_seed.json`, `wbp_c2c_hud_spec.json`, `c2c_gameplay_manifest.json` and creates `WBP_C2C_HUD` / `BP_C2C_GameMode` scaffolds).
  - Wired everything into `scripts/build_c2c_ue59_all.py`, `server/services/jinky-c2c-pipeline.ts` (`C2C_BLENDER_PACKS`: **6 packs, `28` GLBs total**), `src/components/jinky/JinkyC2cPipelineCard.tsx`, and `tests/jinky-c2c-pipeline.test.ts`.
- **Validation (Linux container)**: `22` `.py` files + all Tier 4 & Tier 5 `.json` payloads compiled cleanly, `c2c_ue59_layout_math.py` passed (`46/46` zero overlaps across all 5 maps), `c2c_ue59_systems_data.py` self-test passed, `15/15` targeted Node tests passed, `compile_applet` & `lint_applet` running/verified. No `.git` remote in container; pending sync.
- **Exact next action**: User syncs/pulls `v1.6.398`–`v1.6.411` into `C:\PanelForge`, restarts PanelForge, closes UE 5.9, and clicks **Build Full Project** → **Approve & Build All** for full Windows acceptance (`28/28` GLBs, 5 maps, `WBP_C2C_HUD`, `BP_C2C_GameMode`, `world_seed.json`, and `UE59-002` flat grounding).

## 118. Tier 3 Suburban Grow House pack & UE 5.9 level — 2026-12-25 (v1.6.410)

- **Built**: `scripts/blender_c2c_tier3_grow_house/` (`01_trim_bench`, `02_vent_duct_unit`, `03_blackout_curtain`, `04_soil_rack` parked at `Y = 14.5`, single-source bundle, `manifest.json`, `README.md`), `TIER3_LAYOUT` in `scripts/c2c_ue59_layout_math.py` (`10/10` zero-overlap verified), `scripts/build_c2c_ue59_tier3_grow_house.py` (`/Game/Maps/L_Tier3_GrowHouse` with all 6 `world_seed.json` slots reusing `GrowRack`, `WeaponWall`, `CashPallet`, `ProductCrate`, `RustySedan`, `CrewPawn`), appended to `scripts/build_c2c_ue59_all.py`, wired into `C2C_BLENDER_PACKS` (`18` GLBs total across 4 packs), `JinkyC2cPipelineCard.tsx`, and `tests/jinky-c2c-pipeline.test.ts`.
- **Validation (Linux container)**: Python `py_compile`/JSON checks, `c2c_ue59_layout_math.py` (0 overlaps for Tiers 1–3), `15/15` targeted tests, `compile_applet`, and `lint_applet` passed. No `.git` remote in container; pending sync.
- **Exact next action**: Build **Tier 4 — Distribution Warehouse** (`scripts/blender_c2c_tier4_warehouse/`, park at `Y = 19.5`, `TIER4_LAYOUT`, `scripts/build_c2c_ue59_tier4_warehouse.py`, wire into `build_c2c_ue59_all.py` and `C2C_BLENDER_PACKS`).

## 117. Shared coordinate validator, Tier 2 Laundromat & master UE 5.9 runner — 2026-12-25 (v1.6.409)

- **User preference recorded**: User will **wait to run Windows build until all planned C2C packs/levels are finished** and emphasized keeping asset coordinates tightly coordinated to prevent overlap/rotation bugs.
- **Built**:
  - `scripts/c2c_ue59_layout_math.py`: pure-Python overlap, wall-clearance, and support-Z validator (verified `L_Stage1_Couch` 7/7 and `L_Tier2_Laundromat` 8/8 clean).
  - `scripts/c2c_ue59_helpers.py`: shared UE 5.9 helper enforcing keyword `unreal.Rotator(roll=0.0, pitch=0.0, yaw=yaw)` + post-rotation combined bounding-box grounding.
  - `scripts/blender_c2c_tier2_laundromat/`: 1-shot Blender 5.x pack (WasherBank, DryerStack, FoldingCounter, LaundromatSign, parked at `Y = 9.5`, `.py`/`.json`/`build_all_*`/`manifest.json`/`README.md`).
  - `scripts/build_c2c_ue59_tier2_laundromat.py` (`/Game/Maps/L_Tier2_Laundromat`, reusing shared `CashPallet`, `ProductCrate`, `CargoVan`, `CrewPawn`).
  - `scripts/build_c2c_ue59_all.py`: master UE 5.9 runner opening Unreal **once** for all registered maps.
  - Wired into `server/services/jinky-c2c-pipeline.ts` (`14` GLBs across 3 packs, targeting `build_c2c_ue59_all.py`), `JinkyC2cPipelineCard.tsx`, and `tests/jinky-c2c-pipeline.test.ts`.
- **Validation (Linux container)**: Python `py_compile`/JSON checks, `python3 scripts/c2c_ue59_layout_math.py` (clean zero-overlap proof for both levels), `15/15` targeted Node tests, `compile_applet`, and `lint_applet` (`tsc --noEmit`) passed. Live Windows build deferred by user until all packs complete.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; `v1.6.398`–`v1.6.409` remain pending sync.
- **Exact next action**: Build **Tier 3 — Suburban Grow House** (`scripts/blender_c2c_tier3_grow_house/`, `TIER3_LAYOUT`, `scripts/build_c2c_ue59_tier3_grow_house.py`, add to `build_c2c_ue59_all.py` and `C2C_BLENDER_PACKS`).

## 116. Shared Props & Vehicles pack wired into Build Full Project — 2026-12-25 (v1.6.408)

- **Built**: Created 1-shot Blender 5.x pack `scripts/blender_c2c_shared_props/` (`01_grow_rack`, `02_rusty_sedan`, `03_cargo_van`, `04_crew_pawn`, `.py` + `.json`, single-source `build_all_shared_props.py` / `all_shared_props.json`, `manifest.json`, `README.md`). Refactored `server/services/jinky-c2c-pipeline.ts` to use a data-driven `C2C_BLENDER_PACKS` array (now building **Stage 1 + Shared Props = 10 GLBs** automatically via live MCP or headless CLI) and updated `src/components/jinky/JinkyC2cPipelineCard.tsx` and `tests/jinky-c2c-pipeline.test.ts`.
- **Bookmark protocol**: Used advance bookmark in `docs/project/C2C_UE59_BUILD_STATUS.md` Section 0 **before** edits and cleared it back to clean stopping point after verification passed.
- **Validation (Linux container)**: All `.py` compiled with `py_compile`, all `.json` round-trip compiled, `manifest.json` parsed, `__pycache__` removed; `15/15` targeted Node tests (`jinky-c2c-pipeline`, `jinky-blender-mcp`, `jinky-unreal-mcp`, `jinky-mcp-adapter`), `compile_applet`, and `lint_applet` (`tsc --noEmit`) passed with zero errors. Live Windows export/UE run pending.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; `v1.6.398`–`v1.6.408` remain pending sync.
- **Exact next action**: User syncs/pulls to `C:\PanelForge`, restarts PanelForge, closes UE 5.9, clicks **Build Full Project** → **Approve & Build All**, and confirms 10/10 GLBs + flat grounded couch/table (`UE59-002`). Next pack in order: Tier 2 `downtown_laundromat`.

## 115. C2C single-source build status & AI resume checkpoint — 2026-12-25 (v1.6.407)

- **User intent**: Ensure every completed item, pending Windows test, and remaining build task is recorded cleanly so any AI can resume instantly if tokens run out mid-task (free plan) or the user switches tools.
- **Built**: Created `docs/project/C2C_UE59_BUILD_STATUS.md` covering Section 0 (`Active / Interrupted Task`), exact verified paths/endpoints, status table distinguishing **CONFIRMED (Windows)** vs **VERIFIED (Linux only)** vs **NOT BUILT**, master remaining-work checklist across all 5 repo tiers (`friends_couch`, `downtown_laundromat`, `suburban_grow_house`, `distribution_warehouse`, `fortified_hillside_mansion`), shared props (`slot_grow_rack`, `slot_vehicle`, `crew_idle_point`), `WBP_C2C_HUD`/gameplay wiring, and all known technical gotchas. Linked from `AI_START_HERE.md` and `AGENTS.md` (with mandatory update-before-large-edits rule).
- **Not changed**: No application source code, scripts, or dependencies changed (`compile_applet` / `lint_applet` / `15/15` targeted tests remain green from `v1.6.406`).
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; `v1.6.398`–`v1.6.407` remain pending sync to `C:\PanelForge`.
- **Exact next action**: User pulls latest updates into `C:\PanelForge`, restarts PanelForge, closes UE 5.9, runs **Build Full Project** → **Approve & Build All**, and confirms `UE59-002` (couch & coffee table flat on rug in `/Game/Maps/L_Stage1_Couch`). Next AI reads `docs/project/C2C_UE59_BUILD_STATUS.md` first.

## 114. True single-button "Build Full Project" engine — 2026-12-25 (v1.6.406)

- **User intent**: Zero manual step-by-step clicks — pull updates and click one **Build Full Project** button so Jinky runs Blender + UE 5.9 in one go.
- **Built**: Upgraded `server/services/jinky-c2c-pipeline.ts` and `src/components/jinky/JinkyC2cPipelineCard.tsx` so `build_full_project` auto-finds/scaffolds `.uproject`, runs Blender live MCP **or** headless `blender --background --python`, and runs the fixed `build_c2c_ue59_stage1.py` (`UE59-002` flat grounded couch/table) via live UE 5.9 MCP **or** auto-launched `UnrealEditor.exe <uproject> -ExecutePythonScript=<script>` when UE 5.9 is closed (never silently kills an open editor).
- **Validation**: Fixed `ExternalToolStatus` helper types and closure narrowing in `tests/jinky-c2c-pipeline.test.ts`; verified in Linux container: `npx tsx --test tests/jinky-c2c-pipeline.test.ts tests/jinky-blender-mcp.test.ts tests/jinky-unreal-mcp.test.ts tests/jinky-mcp-adapter.test.ts` (**15/15 passed**), `compile_applet` (passed), and `lint_applet` / `tsc --noEmit` (passed, zero errors). Live Windows execution remains pending user test run.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; files remain pending sync.
- **Exact next action**: User syncs/pulls to `C:\PanelForge`, restarts PanelForge, closes UE 5.9 (so Jinky can auto-launch it with `-ExecutePythonScript`), clicks **Build Full Project** → **Approve & Build All**, and confirms the couch & coffee table sit flat in the rebuilt `L_Stage1_Couch` room.

## 113. Jinky wired with one-click Stage 1 Builder (Blender + UE 5.9) — 2026-12-25 (v1.6.405)

- **Built**:
  - `server/services/jinky-c2c-pipeline.ts` (mounted in `server.ts`): `GET /api/jinky/c2c/pipeline/status` & `POST /api/jinky/c2c/pipeline/run` (`confirmed: true`, modes: `full`, `blender_only`, `ue59_only`, `fix_ue59_layout`).
  - `src/components/jinky/JinkyC2cPipelineCard.tsx` (mounted inside `src/components/jinky/JinkyUnrealMcpPanel.tsx`): live Blender/UE/GLB chips, 3 single-click approval-gated buttons, inline fallback copy path, `InfoTooltip`, and docked **Live Action Feed**.
  - `tests/jinky-c2c-pipeline.test.ts`: covers loopback mock Blender TCP + UE Streamable HTTP with Python toolset AND honest `manualFallbackPath` when UE MCP exposes no Python toolset.
- **Validation**: Running tests + `compile_applet` + `lint_applet` in Linux container; live Windows execution pending after sync & restart.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; files remain pending sync.
- **Exact next action**: User syncs/pulls to `C:\PanelForge`, restarts PanelForge, opens **Unreal Engine 5.9 MCP Bridge**, clicks **Fix Couch & Table in UE 5.9** → **Approve & Run**, and checks the docked Live Action Feed.

## 112. Fix upright/half-sunk couch & coffee table (`UE59-002`) — 2026-12-25 (v1.6.404)

- **Bug & root cause**: User reported couch and coffee table imported upright and half in the ground. Found `unreal.Rotator(0.0, yaw, 0.0)` in `scripts/build_c2c_ue59_stage1.py` passed `yaw = 90.0` into the **pitch** slot (`unreal.Rotator(roll, pitch, yaw)`).
- **Attempted fix**: Switched to keyword `unreal.Rotator(roll=0.0, pitch=0.0, yaw=yaw)` and added post-rotation combined bounding-box grounding onto `target_pos.z`.
- **Honest automation gap reported to user**: Jinky's chat loop is **not** yet wired to autonomously run Blender MCP + UE 5.9 MCP tools end-to-end; once the user confirms `UE59-002` is fixed, wiring Jinky to run allowlisted Blender/UE 5.9 build tools (with one approval click) is the proposed next step.
- **Validation**: `python3 -m py_compile` and `npm run test:jinky-unreal-mcp` (`5/5`) run in Linux container. Live Windows UE 5.9 re-run pending.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; files remain pending sync.
- **Exact next action**: User pulls updated `scripts/build_c2c_ue59_stage1.py`, re-runs it in UE 5.9, confirms couch and coffee table sit flat on the rug, then decides whether to wire Jinky for one-click Blender+UE 5.9 automation next.

## 111. Stage 1 UE 5.9 diorama & 6/6 Blender GLBs confirmed live — 2026-12-25 (v1.6.403)

- **Confirmed live on Windows (2026-12-25)**: User created clean UE 5.9 project `C:\PanelForge\storage\jinky-projects\CouchToCartel59\`, ran `C:\PanelForge\scripts\build_c2c_ue59_stage1.py`, and confirmed the build completed and opened the Content Browser with `/Game/Maps/L_Stage1_Couch` and all 6 Blender `.glb` hero props placed (`UE59-001` closed).
- **Records updated**: `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; doc updates remain pending sync.
- **Exact next action**: Ask user whether anything in `L_Stage1_Couch` needs rotating/scaling/repositioning, OR proceed to the next approved step (Stage 1 visual polish / Rusty Sedan & street diorama pack in Blender, or playable HUD/economy/day-cycle Blueprint/Python hookup in UE 5.9).

## 110. UE 5.9 Stage 1 builder upgraded with 6-GLB auto-import — 2026-12-25 (v1.6.402)

- **Decision & action**: Stay in the user's open UE 5.9 copy for now (no needless reopen; `EngineAssociation` in `server/services/jinky-unreal-mcp.ts` is already `'5.9'`, logged as `UE59-001`). Upgraded `scripts/build_c2c_ue59_stage1.py` to import all 6 Blender `.glb` props from `C:\PanelForge\storage\jinky-projects\couch-to-cartel-ue59\Content\Models\` (with fallback to open project's `Content\Models\`), dynamically compute combined bounds to align axes & snap bottom Z flush on the floor/rug, eliminate prop overlaps (`WeaponWall` on left wall, `ProductCrate` in front-right clear corner), and replace cube proxies automatically.
- **Validation**: `python3 -m py_compile` and `npm run test:jinky-unreal-mcp` executed in Linux container; live UE 5.9 Editor run pending on Windows host.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; files remain pending sync to GitHub / `C:\PanelForge`.
- **Exact next action**: User syncs/pulls `scripts/build_c2c_ue59_stage1.py`, runs **Tools → Execute Python Script…** inside UE 5.9, and confirms whether the diorama + all 6 real Blender props appear cleanly.

## 109. Stage 1 Blender 1-shot export confirmed & explicit-instructions rule saved — 2026-12-25 (v1.6.401)

- **Confirmed live on Windows (2026-12-25)**: User ran `execute_file` with `{"path": "scripts/blender_c2c_stage1/all_stage1_props.json"}` against Blender 5.3.1. `JINKY-008` (60s timeout fix) is **CONFIRMED WORKING**: all 6 props built cleanly (`total_props: 6`) and exported to `C:\PanelForge\storage\jinky-projects\couch-to-cartel-ue59\Content\Models\`:
  - `SM_C2C_FriendsCouch.glb` (18 objects)
  - `SM_C2C_CoffeeTableSet.glb` (21 objects)
  - `SM_C2C_CashPallet.glb` (83 objects)
  - `SM_C2C_ProductCrate.glb` (32 objects)
  - `SM_C2C_WeaponWall.glb` (26 objects)
  - `SM_C2C_FloorLamp.glb` (9 objects)
- **New approved mandatory rule**: User requested that AIs never assume prior knowledge and ALWAYS give full step-by-step instructions including the exact code/JSON/path to enter and expected success output. Recorded in `AGENTS.md` and `AI_START_HERE.md`.
- **Changed**: `AGENTS.md`, `AI_START_HERE.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **Git / Delivery status (limitation)**: AI Studio container has no `.git` remote; `v1.6.401` doc updates remain pending sync to GitHub / local `C:\PanelForge`.
- **Exact next action**: Ask user whether to build the next Blender asset pack (e.g., Stage 1 room shell / Rusty Sedan) OR write the UE 5.9 Python script to auto-import all 6 exported `.glb` files and swap them into `/Game/Maps/L_Stage1_Couch`.

## 108. 1-shot Blender asset rule persisted & `AGENTS.md` records reconciled — 2026-12-25 (v1.6.399–v1.6.400)

- **What was inspected & caught**: User noted the 1-shot asset rules needed to be persisted for all AIs and pointed out missed `AGENTS.md` records. Audit confirmed `PHASE_DELIVERY_LOG.md` and `docs/history/INDEX.md` had not been updated for `v1.6.398` / `v1.6.399`, and the AI Studio container has no `.git` repository (so branch/SHA verification, direct commits, pushes to `main`, and CI monitoring cannot be performed here).
- **Decided / Approved**: User approved the reusable 1-shot Blender asset-pack workflow as mandatory for all future 3D assets. Persisted in `AGENTS.md` (`## Blender 3D asset-pack builds (1-shot standard, user-approved 2026-12-25)`) and indexed in `AI_START_HERE.md`.
- **Changed**:
  - `v1.6.399` (`JINKY-008`, attempted fix): Added `MCP_TOOL_CALL_TIMEOUT_MS = 60000` in `server/services/jinky-mcp-adapter.ts` for `tools/call` (keeping `5000ms` for discovery/health probes) and bumped Blender `execute_code`/`execute_file` socket timeout to `60000ms` in `server/services/jinky-blender-mcp.ts`.
  - `v1.6.400`: Updated `AGENTS.md`, `AI_START_HERE.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, and this handover.
- **Not changed**: No dependencies added/removed; no `C:\Gina_AI` files, `.gguf` models, or `llama-server.exe` touched.
- **Git / Delivery status (limitation stated per `AGENTS.md`)**: AI Studio container has no `.git` directory or GitHub push credentials — branch/head SHA, commit, push to `main`, and GitHub Actions CI checks were **NOT** run from here. Files are pending sync to GitHub / local `C:\PanelForge`.
- **Tested (Linux container)**: `npx tsx --test tests/jinky-blender-mcp.test.ts tests/jinky-mcp-adapter.test.ts` (`6/6` pass), `compile_applet` (pass), `lint_applet` / `tsc --noEmit` (pass).
- **Not tested / Pending**: Live Windows Blender 5.3.1 re-test of `execute_file` with `scripts/blender_c2c_stage1/all_stage1_props.json` (and verifying exported `.glb` files in `Content\Models\`). `JINKY-008` remains an attempted fix until confirmed on Windows.
- **Exact next action**: Sync/pull latest changes to `C:\PanelForge`, restart PanelForge, re-run `execute_file` with `{"path": "scripts/blender_c2c_stage1/all_stage1_props.json"}`, and confirm whether all 6 Stage 1 props appear cleanly with zero duplicates.

## 107. Approved reusable Blender asset-pack workflow — 2026-12-25 (v1.6.398)

- **User-approved standard for all future 3D assets**: Store every asset pack under `scripts/<pack>/` containing individual `.py` scripts, matching ready-to-paste `.json` (`{"code": "..."}`) files, 1-shot bundle scripts/JSONs, `manifest.json`, and `README.md`. Execute individually, by subset (`manifest.json` + `props`), or all at once via the Blender MCP bridge's `execute_file` tool (`server/services/jinky-blender-mcp.ts`).
- Delivered pack #1: `scripts/blender_c2c_stage1/` (6 Couch to Cartel Stage 1 hero props: couch, coffee table set, cash pallet, product crate, weapon wall rack, brass floor lamp; exports separate `.glb` files to `Content\Models\`).
- Validation: `tests/jinky-blender-mcp.test.ts` (3/3), `compile_applet`, and `lint_applet` passed in Linux container. Not yet executed live on user's Windows PC (awaiting GitHub sync/pull + restart and enabling `execute_file` in Blender MCP allowlist).
- Next: Sync/run `remaining_stage1_props.json` or `all_stage1_props.json` on Windows, then proceed with next approved asset pack or the UE 5.9 `.glb` auto-import & slot-swap script.

## 106. Phase 23 execution-surface audit — 2026-12-22

- Audited the current capability catalogue, task orchestrator, executor registry, task execution preflight and adapter registrations against the Phase 23 roadmap.
- Found and corrected stale roadmap wording: GIF Story has registered storyboard, interpolation, export and cancellation adapters; Render Studio has generation/edit/inpaint/model-switch adapters; Blender has bounded primitive/styled/scene presets; website/game starter adapters are registered.
- The typed DAG execution foundation is further along than the previous roadmap implied: graph validation/order, exact executor lookup, live health checks, sequential resource preflight, explicit per-node approvals and persisted progress are present.
- The remaining gaps are not closed: phrase-rule intent routing is narrow, complete cross-node exact-version asset handoff and final deliverable verification remain open, and specialist adapters are still partial rather than end-to-end autonomous pipelines.
- This is a documentation/status reconciliation only; no application code or runtime behaviour changed. Do not claim Phase 23 complete.
- Latest prior hosted Windows CI run 2219 passed; the documentation commit created by this audit requires its own CI run.

## 105. Hosted Windows validation of latest main — 2026-12-22

- Verified exact current main head `7e5a2be791c8720247c86e473dac958e4287861d` against GitHub Actions push run [50994395980](https://github.com/Whippet-UK/PanelForge/actions/runs/50994395980).
- Run 2217 completed successfully on `windows-latest` (Node 22 / Python 3.12). TypeScript validation, production build and the configured regression suite all passed, including Jinky project services, creative-asset removal, GIF Maker export registration and Jinky HTML preview tests.
- This is hosted CI evidence only; it does not replace Gina's local Windows runtime, GUI, FFmpeg visual, GPU/model, or end-to-end studio acceptance.
- Updated `docs/project/BUILD_ROADMAP.md` to distinguish hosted validation completed from remaining local acceptance.
- Next: continue investigating Project-mode Untitled/placeholder behavior only when a reproducible local model response/project fixture is available; otherwise progress the next approved Phase 23 orchestration slice without inventing a root cause.

## 104. Jinky generated source visibility — 2026-12-22 (v1.6.386)

- Added a dedicated **Generated source code** section to completed assistant responses containing fenced code blocks. Blocks are individually expandable, labelled by language, retain exact source whitespace and show line counts.
- Build-plan messages now have a visible **Build plan** label and an explicit reminder that edits require selecting complete workspace files and preparing a reviewed patch.
- Kept source visibility separate from Preview Display: JSX/TSX is displayed verbatim but is not claimed to execute in the HTML preview iframe.
- File changed: `src/components/jinky/JinkyServiceWorkspace.tsx`.
- Direct-main commit: `93fe9bb4a2bf6cfbc19f554111ca5aeaa2956246`.
- Validation pending; no local TypeScript build or Windows runtime verification performed. Check the commit's GitHub Actions result.
- Next: investigate Project-mode Untitled/placeholder behavior from a reproducible project/session fixture; do not mark fixed without a verified root cause.


## 103. Regression tests wired into Windows CI — 2026-12-22

- Updated `.github/workflows/panelforge-validation.yml` to run `npm run test:jinky-code-preview` alongside the existing `npm run test:creative-asset-buffer` step. The latter now also contains the Asset Library dependency-safe removal regression.
- New direct-main CI run: `50988730301` (run 2198) for commit `e304a6f3dc7612a2d43b536a97dc187fba22a08c`; status was pending/in progress at handover. Check its final conclusion before treating the changes as validated.
## 102. Jinky Preview Display improvement — 2026-12-22 (v1.6.385)

- Renamed the global and per-message explicit preview controls to **Preview Display** in `src/components/jinky/JinkyServiceWorkspace.tsx`.
- `src/components/jinky/JinkyCodePreviewPanel.tsx` now detects clearly markup-led unfenced HTML fragments and wraps them in a minimal HTML document. The existing sandboxed iframe remains the execution boundary; Source tab shows the wrapped HTML. Ordinary prose and JSX/TSX are not treated as runnable HTML.
- Added `tests/jinky-code-preview.test.ts` and `npm run test:jinky-code-preview` in `package.json`.
- **Validation outstanding:** test not executed, no TypeScript lint/build or browser test. This is an incremental HTML preview fix, not a TSX compiler. Project-mode Untitled/placeholder output remains open and needs a reproducible local model response/project fixture.
- Asset Library removal delivered in v1.6.384; its test was added but not run. Continue with test/build execution and the remaining Jinky project-mode/source-code workflow. All commits remain directly on `main`.

## 101. Dependency-safe Asset Library removal — 2026-12-22 (v1.6.384)

- Added local-only `POST /api/creative-assets/delete-batch` in `server/services/creative-asset-services.ts`. Request accepts 1–100 exact `{assetId, version}` items, rejects malformed/duplicate items, preflights all dependencies and removes none if any selected version remains referenced.
- Dependency sources checked: registered derived assets, AudioDeck project assets/timeline/speaker refs/generated takes, StreamInject media/primary/BGM refs, Jinky project asset refs and Jinky task-job output refs. The preflight fails closed on unreadable/malformed project/job records; missing optional directories are allowed.
- Complete selected parent/child derived chains may be removed together; unselected derived descendants still block parent removal.
- UI in `src/components/assets/AssetLibraryWorkspace.tsx`: single removal in inspector; list view supports row checkboxes, Select visible, Clear selection and Remove selected. Confirmation explains that source files are preserved; errors include blocked references. Live Action Feed reports outcomes.
- Removal deletes registry entries and sidecar annotation keys only. Original files in studio storage are intentionally not deleted.
- Added `tests/creative-asset-buffer.test.ts` coverage for blocking a referenced parent, bulk-removing selected parent+child, and confirming the original child file remains. **Test/build execution not yet run.**
- Next: execute tests/builds, then address Jinky generated-code persistence and explicit Preview Display button. Keep commits directly on `main`.

## 100. GIF Maker export registration — 2026-12-22 (v1.6.383)

- Added `POST /api/creative-assets/register-gif-export` in `server/services/creative-asset-services.ts`. It is local-request-only and accepts only `/storage/exports/<filename>`; traversal, unsupported extensions and empty/oversized files are rejected.
- `GifStoryStudio.tsx` submits completed render-job output URLs during polling, tracks registered job IDs in a ref, and logs registration outcomes in the Live Action Feed.
- Existing export files are registered in place with `gif-story` provenance and unverified licensing warning. No file copy/move and no dependency changes.
- **Validation outstanding:** no builds/tests or Windows runtime. Important configuration check: Python loads `gif-story-maker/.env` itself; Node resolves `STORAGE_DIR` from its inherited process environment or defaults to `gif-story-maker/storage`. Custom storage directories need both processes aligned before this endpoint can locate exports.
- Continue: audit all remaining studio registration paths, implement dependency-safe individual/bulk deletion, then address Jinky code artifact and Preview Display workflow. All changes remain direct to `main`.


## 98. Google AI Studio direct-to-main workflow confirmation — 2026-12-21

- User confirmed Google AI Studio's GitHub integration pushes code updates directly to the repository's `main` branch.
- **Source of truth:** current GitHub `main` is authoritative for project implementation and delivery status. Review current source, tests, docs and commit history before declaring a feature missing or unfinished.
- PR state describes only the PR. Closed/unmerged PRs do not prove their feature work is absent if equivalent or evolved changes were pushed directly to `main`.
- Before implementing any backlog item, reconcile recent mainline commits (including Google AI Studio pushes) against the roadmap and feature catalogue. Compare branch-only diffs only when a historical PR may contain unique residual work.
- Preserve the user's workflow: continue approved work on the current mainline; do not create duplicate feature implementations or overwrite direct mainline changes. Keep comprehensive local Windows/model/GPU/visual testing as the final project stage.


## 99. StreamInject media-timeline v2 branch reconciliation — 2026-12-21

- User flagged `feature/streaminject-media-timeline-v2` for explicit follow-up; branch has recent pushes and must not be ignored.
- Compared branch against current `main`: GitHub reports **diverged**, branch **11 commits ahead / 10 behind**, common ancestor `945b997e7ea32ba028c88dd61fc2a3f45ab5fe8f`. Comparison touches the StreamInject engine, services, workspace, types, tests and project docs.
- Branch contains the earlier media-layer implementation: image/video/audio upload, per-layer timeline start/end, source in-point, audio volume and timed FFmpeg composition.
- Current `main` already contains an evolved implementation of these requirements: validated multipart media upload and asset registration; timed layer bounds; source in-point/source-duration handling; audio gain; synchronized preview/timeline; FFmpeg timed video/audio composition; expanded regression coverage; exact-version creative-asset references/lineage; and later render cancellation/security hardening.
- The branch versions of the five core StreamInject files are materially older/smaller than `main` (engine 602 vs 747 lines; services 587 vs 932; workspace 1,265 vs 1,676; types 159 vs 191; tests 383 vs 759 at audit time). This is a warning against merging the branch wholesale, not proof every branch-only line is irrelevant.
- **Disposition:** do not merge or force-update either ref. Treat the branch as a reconciliation/review item; inspect its 11 branch-only commits for any unique requirement not represented in main, then close/archive it only after that check. Current evidence indicates the core v2 media-timeline functionality is superseded on main.
- Local Windows/FFmpeg visual and media acceptance remains part of the final local-testing stage, not a reason to block implementation review.


## 100. StreamInject media-timeline v2 branch commit review completed — 2026-12-21

- Rechecked the live branch feature/streaminject-media-timeline-v2 and compared it with current main. The branch remains 11 commits ahead of the merge base and 15 commits behind current main (merge base 945b997e7ea32ba028c88dd61fc2a3f45ab5fe8f); the behind count increased because main advanced with documentation reconciliation commits.
- Reviewed the five branch-only application-code commits and their patches. Across the five core files, the branch removes substantial current-main behaviour: the upload validation/registration path and media metadata, richer source-duration/in-point/audio handling, synchronized timed preview behaviour, render/service safeguards, and a large portion of the regression suite.
- The branch's added timed-media test is a narrower subset of coverage already present in the larger current-main StreamInject suite. The branch-only implementation is therefore not a safe additive patch; it is a regression-prone older snapshot.
- **Disposition:** no unique required functionality or fix was identified that warrants cherry-picking. Do not merge the branch. Treat it as superseded/reference history. The branch has intentionally not been deleted or force-updated; no destructive branch action was taken.
- Current main remains authoritative. Keep final local Windows/FFmpeg playback and rendered-output acceptance for the last testing stage. No application code, dependencies, models, local Python environments or C:\Gina_AI files were changed during this review.


### Audit clarification — branch documentation commits (2026-12-21)

- The remaining six branch-only commits are documentation-only records. They describe the code as a current-main port and refer to replacement PR #96, but the actual branch merge base is 945b997e, it is 15 commits behind current main, and the five code commits materially delete newer mainline functionality. The description 'ported onto current main' is therefore not supported by the actual ancestry/diff.
- A repository-scoped GitHub PR search for 96 returned no result, and the direct PR #96 API lookup returned 404 at review time. Do not treat PR #96 as an existing review/CI/merge gate without a real PR record.
- These six docs commits do not contain an additional application feature. Their status/version/PR claims are stale branch-local notes and are not authoritative over current main's source and records.


## 101. Voice Generator actionable diagnostics ported to current main — 2026-12-21

- User's latest supplied status remains: Python 3.12.10, FFmpeg/FFprobe and Voice DB ready; Bark and XTTS v2 unavailable; Coqui terms not acknowledged. The user separately confirmed the Gina Bark package directory exists, speaker presets are under assets/prompts, and the Bark cache contains text.pt, coarse.pt and fine.pt. Those three files are the complete Bark GPT checkpoint set. Codec decoding is loaded through `EncodecModel`, so PanelForge separately checks the `encodec` Python module; no fourth `codec*.pt` checkpoint is required in `bark_v0`.
- Audited PR #93 (fix/voice-generator-diagnostics-transparency). It remains open at head 314204e, but is based on an older mainline snapshot and diverges 27 commits ahead / 28 behind current main. The previous green run 50756895770 was for older head 0280029, not the current PR head. Do not merge the stale branch wholesale.
- Ported the diagnostics improvement directly to current main: scripts/voice_generator_diagnostics.py reports partial Bark checkpoint inventory, XTTS cache roots, active interpreter and per-engine blockers; voice-generator-services.ts returns those fields; VoiceGeneratorWorkspace.tsx renders expandable per-engine blockers/cache locations; voice-generator-services.test.ts covers the partial Bark cache and XTTS consent/cache blockers.
- Corrected a mismatch in the PR test assertion: a partial cache produces the explicit incomplete-checkpoint message, not the separate no-model-files message.
- Mainline commits: diagnostics script 57912ed; API service 7c3dcaa; UI f7e1999; tests 5754514 were the initial port. Their intermediate run 50765972503 was cancelled after later fixes; final exact-main Windows CI run `50767382240` passed on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`.
- **Safety:** no package installs, downloads, model/cache writes, environment changes, Coqui terms acknowledgement, or Gina-AI modifications. No local engine test was run. Final Windows/GPU/model and visual acceptance remains last.


### Final branch/CI recheck — 2026-12-21 09:05 UTC

- Current main head at this recheck: 4377ba90845db7649208913f326b23a66775cbe6.
- StreamInject v2 branch: 11 commits ahead of its merge base, 58 behind current main; still superseded and not to be merged.
- Voice Generator PR #93 branch: 27 commits ahead of its merge base, 46 behind current main; useful diagnostics have been ported directly to main, so do not merge the stale branch wholesale.
- The intermediate validation run 50766113473 was cancelled by subsequent main pushes; final exact-main Windows validation run `50767382240` passed on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`.


## 102. Bark cache false-negative corrected; Voice diagnostics validated; consolidated PR reviewed — 2026-12-21

- **Bark cache correction:** the earlier diagnostic wrongly expected `codec*.pt` beside `text.pt`, `coarse.pt` and `fine.pt`. Upstream Bark uses three GPT checkpoints in `bark_v0`; codec decoding uses the separate Encodec package/model. PanelForge now checks the three checkpoint files and independently checks `encodec` module availability. No fourth Bark cache checkpoint is required.
- **Regression test:** service fixture now models the user's actual three-file Bark cache and confirms it is not reported as incomplete; Encodec is included in the ready fixture and readiness gate.
- **Hosted validation:** exact-main Windows run `50767382240` passed on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`. TypeScript, Voice Generator diagnostics/DB tests, the full listed regression suite and production build passed. Local model/runtime/visual acceptance remains last.
- **PR #93:** closed without merge after its useful diagnostics were ported and improved on main. Its source branch remains intact as reference history. No merge of the stale branch.
- **PR #95:** remains open and is not safe to merge wholesale. Its Image Studio shared-style changes are already represented by the current 175-style shared library. Its GIF Maker replacement removes the current QuickLayout split and some export-history formats; it adds a separate storyboard timeline candidate not present on main. Its StreamInject snapshots remove newer upload/validation/asset and regression coverage. Do not merge; consider the storyboard timeline only as a separate scoped feature if it is later approved.
- **StreamInject v1 branch:** its five core source/test file SHAs match the already-reviewed v2 branch snapshots, so it is the same superseded implementation; main contains the richer current implementation. Neither v1 nor v2 branch is merged or deleted.
- **Branch inventory:** repository search currently returns 9 remote branches total, including main—not 80+. PR history is a separate larger list. Merged PR branches and superseded closed branches are cleanup candidates, but no remote branch was deleted in this session.
- No local Windows/GPU testing, Gina environment modification, installs, downloads, model/cache writes or Coqui consent acknowledgement.


## 103. Mainline completion audit and roadmap reconciliation — 2026-12-21

- Verified current `main` head: `d369896449a6712d15aa40c31131e5ad03e36376`. Recent direct Google AI Studio pushes were included in the review; current main is authoritative.
- Corrected the stale Phase 25 CI checkbox: exact-main application validation run `50767382240` passed on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`. The newer documentation-only commit `d369896` has run `50768652134` in progress; at this checkpoint the Windows job had passed Python syntax and GIF Maker FFmpeg-path checks and was progressing through the API/test suite. Recheck before reporting its result.
- Reviewed `AI_START_HERE.md`, `AGENTS.md`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/PROJECT_OVERVIEW.md`, the Phase 21 plan/checklist, Phase 23 specification, Phase 25 spec, connected-ecosystem architecture and UI explanation standard.
- Found that the short build roadmap did not capture the approved Phase 23 work still open in its detailed specification. Added a superseding, source-grounded completion crosswalk: pre-response dispatch; real All-in-One DAG orchestration; partial GIF/Render/Website/Game/Blender adapters; true resumable node outputs; remaining Git lifecycle/recovery; final-stage CUA; ongoing UI discoverability; connected-asset acceptance; Phase 21 and 25 final local acceptance; deferred licensing; Phase 19 Video Studio was approved and implemented on 2026-12-21; only its final local acceptance remains last (see sections 108–110).
- Current Phase 23 status remains **ACTIVE IMPLEMENTATION**, not complete. The existing selector and narrow direct routes do not satisfy the complete orchestration requirement. GIF Maker still-panel and Render Studio prompt-to-image Jinky adapters remain partial; website/game/Blender are not full autonomous pipelines; task resume plan remains read-only.
- Local Windows/GPU/FFmpeg/model/GUI testing remains the final project-wide stage. No local machine access, Gina_AI changes, installs, downloads, model/cache writes or Coqui consent occurred.
- PR #95 remains open for selective review only; storyboard timeline not approved. No branch deletion, merge or force-update performed.
- **Next action:** continue the Phase 23 implementation audit against exact current source/registries, beginning with the pre-response dispatcher and task executor/health contract; implement only a bounded next slice with regression coverage, update the crosswalk, then monitor hosted Windows CI. Recheck run `50768652134` first.


## 104. Resume-output retention audit correction — 2026-12-21

- Inspected current `server/services/jinky-task-job-store.ts`, `jinky-task-resume.ts`, `jinky-task-execution.ts`, `jinky-task-services.ts` and `tests/jinky-task-services.test.ts`.
- Corrected an over-broad statement in the previous roadmap crosswalk: the job store **does retain bounded public node-output summaries** for completed nodes, including capability/operation, optional bounded job/message metadata and exact asset ID/version/name/media family/SHA-256/size. It deliberately excludes raw result blobs, base64/data URLs, private storage paths, prompts and arbitrary nested data. The resume plan exposes these summaries and lists nodes with retained metadata as skippable candidates, subject to asset integrity verification.
- What remains unimplemented is the actual continuation/dispatch workflow: the current resume endpoint is read-only, does not create a new task plan or skip/re-run nodes, and has no retry/restore execution control. Keep fresh approvals for consequential work.
- Updated the roadmap, Phase 23 specification and feature catalogue wording to distinguish retained public metadata from full execution-output persistence and actual resume execution.
- No application code, dependencies, models, local environments or Gina_AI files changed. No local tests/runtime checks were run.


## 105. Job / Tool live capability health slice — 2026-12-21

- **Implementation:** `server/services/jinky-task-services.ts` now includes per-capability `health` in `GET /api/jinky/tasks/catalogue`, computed through the existing read-only `inspectCapabilityHealth` registry probes. The exact operation `executorRegistered` flag remains separate.
- **UI:** `src/components/jinky/JinkyServiceWorkspace.tsx` shows both executor registration and engine health under the selected specialist job mode. `unknown` means no authoritative health probe exists; it is not treated as healthy.
- **Regression:** `tests/jinky-task-services.test.ts` asserts that Image Studio has an authoritative health state (available or unavailable depending on environment), while Website Builder remains unknown because no probe is registered. Existing exact executor assertions remain.
- **Safety:** probes are read-only; no model loads, generation, installs, downloads, model/cache writes, Gina_AI changes or local runtime tests.
- **Hosted validation:** run `50770191353` was started for implementation head `7ddd383292d794b3f6e906cb4ffe13b6815d2b75`; check final outcome and any later run after the Help/docs follow-up.
- **Next:** continue Phase 23 with the pre-response dispatcher and multi-stage planning contract; do not broaden a route until exact executor, health, resource and output contracts exist. Keep Video Studio local acceptance last; its implementation is approved and delivered (see sections 108–110). Local testing remains last.


## 106. CI rerun and stale resume wording cleanup — 2026-12-21

- Reran the cancelled Windows job for exact source/Help commit `63a816f3c7197e90b4b9bf99dcdb86ed783cae11` using workflow run `50770393762`; it was in progress at this checkpoint. This head includes the route catalogue health API, selector UI, regression tests and new in-app Help entry. Later commits were documentation-only.
- Run `50770191353` was cancelled by subsequent pushes and must not be called a failure or a pass. Do not use its partial TypeScript/early test progress as a green result.
- Corrected remaining stale Phase 23/feature-catalogue wording: task history retains sanitised public output summaries and exact asset-version/hash metadata, but raw node results, bytes, private paths, prompts and arbitrary context are not retained. Actual continuation/dispatch and integrity-gated skipping remain outstanding.
- No further application source changes after `63a816f`; no local Windows/GUI/model/FFmpeg tests, installs, downloads or Gina_AI changes.


## 107. Final hosted validation checkpoint — 2026-12-21

- Exact current mainline snapshot at validation: `dbb8e5d29ebf91942e24279fce7441582d6e3e47`.
- Windows CI run `50770716348` completed successfully: **97 successful steps, zero failed steps**. It covered Python syntax/worker checks, GIF Maker FFmpeg-path checks, TypeScript, AudioDeck API/bundle tests, Voice Generator tests, Jinky project/repository/task/API/adapter regressions, StreamInject tests, feature-specific regression suites and production build.
- The Jinky task approval API and route catalogue health assertions passed. The UI/Help additions were included in the validated snapshot.
- No local Windows, GPU, ComfyUI/Forge, ACE-Step, Bark/XTTS, Kokoro, Blender, CUA, FFmpeg export or visual acceptance was performed. No installs, downloads, local environment or Gina_AI changes.
- Corrected the final stale feature-catalogue sentence about task history: bounded public node-output summaries and exact asset-version/hash metadata are retained; raw outputs are excluded. Actual resume dispatch remains outstanding.
- Next implementation work remains Phase 23 pre-response dispatcher and multi-stage orchestration; Phase 19 Video Studio implementation is approved and delivered; local acceptance remains the final stage.


## 108. Phase 19 approved and safety correction follow-up — 2026-12-21

- User explicitly approved Phase 19 implementation. Earlier roadmap/Help descriptions calling it standby are stale and superseded; initial implementation already exists as v1.6.344.
- Repository equivalents: `server/services/video-studio-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/utils/videoStudioPresets.ts`, `scripts/Start_ComfyUI_Wan_Reference.bat` and `scripts/workflows/`. The specifically named `CapabilityManager.ts`, `WanDiagnostic.tsx`, root `Start_ComfyUI.bat`, root `workflows/` and `docs/AI_UPDATE_CHECKLIST.md` are not in this repository. The user's actual `C:\Gina_AI` ComfyUI launcher is outside GitHub and was not accessed or changed.
- Corrected 8 GB frame ceiling: UI and backend now clamp single-pass frames to the selected preset's `framesSliderMax`; 8 GB Maximum is 97f, not 481f.
- Corrected 24 GB Medium/Maximum 720p defaults to Wan 2.2 TI2V 5B + Wan 2.2 VAE. Wan 2.1 I2V 14B is capped at 832×480 in model metadata, selector and backend sanitizer.
- Added bounded PNG/JPEG/WebP start-frame upload to local ComfyUI. I2V-only jobs require an uploaded start image; selecting a start image with a T2V/VACE model switches to TI2V.
- T2V/VACE multi-segment follow-on routing now uses image-conditioned TI2V; preflight checks GGUF, WanImageToVideo, LoadImage, required model/VAE/UMT5 and FFmpeg before queueing.
- Removed unsupported `--cpu-text-encoder` and `--normalvram` from the reference launcher. UMT5 CPU placement is set on CLIPLoader; memory flags are startup-only and the UI states that ComfyUI must restart to apply a changed profile.
- Added targeted regressions for all 15 frame ceilings, 24 GB TI2V pairing, I2V resolution caps, continuation model/node checks and start-frame data signatures.
- No changes to `Start-PanelForge.bat`, `C:\Gina_AI`, local Python environments, models, caches or live ComfyUI. No local GPU/render test was run.
- Next: confirm hosted Windows CI for the code and docs, then continue implementation review. Final local ComfyUI/RTX 3070 Ti render and visual acceptance remains last.


## 109. Phase 19 version synchronization and latest delivery checkpoint — 2026-12-21

- Project/package version synchronized to **1.6.345**: `package.json` name/version = `panelforge@1.6.345`; `package-lock.json` top-level and root package match; `bun.lock` root workspace name matches. No dependency versions changed.
- Updated `AGENTS.md` to supersede its historical Phase 19 standby sentence with the user's explicit approval and current delivered status.
- Latest main head at this checkpoint: `caa3f10c0740f57caaf9091886ebcc19030f1e34` (package/version and approval-rule synchronization). The latest application correction is commit `225fedebe7901a24284f23ee5907978cf1a4252f`; preceding Phase 19 code is in `1288aaaef89bc7c2f20fba322bcbc52c9faa5f7c` and `0943a5d1a0702d54017ea74075bfbf5702694723`.
- Hosted Windows validation run `50859749600` is pending for the latest main head. Earlier queued runs may target earlier snapshots; only the exact latest-head run can validate the complete batch.
- No local Windows/ComfyUI/GPU tests, installs, downloads, or `C:\Gina_AI` modifications. Final local generation and visual acceptance remains last.
- Next: monitor latest-head CI, correct any code/test failures, and keep Phase 19 local acceptance queued for the final consolidated Windows test stage.


## 110. Phase 19 hosted validation passed; DoD gates remain — 2026-12-21

- Application snapshot `8fcf7c15d31f9f4c0ed9772205197dc2854064d6` passed hosted Windows CI run `50861247588`: **97 successful steps, zero failures**. This includes TypeScript validation, all listed API/feature regression suites, the dedicated Phase 19 Video Studio preset matrix/workflow routing tests and production build.
- CI failures encountered and corrected during this pass:
  - Run `50859919403`: unescaped apostrophe in the TypeScript Help catalogue string; corrected in `src/data/featureCatalog.ts`.
  - Run `50860951873`: Node Buffer type was not accepted as a BlobPart; corrected by copying bytes into a new ArrayBuffer before creating Blob.
  - Latest run `50861247588` passed on the corrected application commit.
- Manual offload selection now derives startup flags; the reference launcher accepts optional `offload-mode`; UMT5 CPU placement follows the text-encoder-only strategy.
- **Explicit limitation:** 12 GB Partial Block Swap is still a best-effort low-VRAM fallback, not true transformer block swapping. The generic UNET/GGUF graph has no block-swap count input. A dedicated WanVideoWrapper adapter would be a separate workflow and must be verified against the user's exact installed nodes and models before adoption.
- Added a Phase 19 Definition of Done checklist in `docs/project/BUILD_ROADMAP.md`. The phase is *implemented but not fully done* until explicit block swap is implemented or re-scoped and final local ComfyUI/RTX 3070 Ti acceptance passes.
- Package version is synchronized to `panelforge@1.6.345`; `package.json`, `package-lock.json`, `bun.lock` and the project records agree.
- Direct-to-main is now recorded as the approved routine PanelForge delivery policy in `AGENTS.md`; branches/PRs are only for branch protection or explicit request.
- No local ComfyUI process was started, no packages/models were installed or downloaded, and no `C:\Gina_AI` file/cache was changed. Local acceptance remains the final stage.


## 111. Phase 19 — actual Gina ComfyUI launcher inspected and reference reconciled — 2026-12-21

- User supplied the actual launcher contents. It activates `C:\\Gina_AI\\g_env`, runs `C:\\Gina_AI\\ComfyUI_windows_portable\\ComfyUI\\main.py`, and starts ComfyUI with `--lowvram --fp8_e4m3fn-text-enc --disable-xformers`.
- This revealed a mismatch in the first repository reference launcher: it assumed `python_embeded\\python.exe` and selected `--novram` for 8 GB Maximum. Neither matches the user's working Gina launcher.
- Updated `scripts/Start_ComfyUI_Wan_Reference.bat` to use the existing `g_env\\Scripts\\python.exe` and the exact ComfyUI portable `main.py` path. It preserves `--fp8_e4m3fn-text-enc` and `--disable-xformers` and uses `--lowvram` for 8/12 GB tiers.
- Updated `resolveVideoComfyLaunchFlags()` and Phase 19 tests so the default 8 GB + Maximum profile reports the same three baseline flags as the user's existing launcher.
- The local `C:\\Gina_AI\\Start_ComfyUI.bat` was not edited, copied, run or replaced. No Python environment, package, model, cache or custom node was touched.
- **Next:** hosted Windows CI for this correction. Actual local startup, GPU VRAM, Wan workflow and FFmpeg continuation validation remain final-stage acceptance. Explicit 12 GB transformer block swapping is still open; low-VRAM mode is not equivalent.


## 112. Un-deferred 10-section backlog & Phase 23 continuation engine + autonomous route resolver — 2026-12-21

- **User policy update:** Nothing should be marked deferred anymore. Updated `docs/project/BUILD_ROADMAP.md` so every remaining item across all 10 sections (including Phase 24 Asset Library, CUA live integration, and Licensing & third-party notices) is marked **Needs to be done**. Existing runtime task-plan safety gates remain in code until corresponding executors are wired.
- **Completed in this update (`v1.6.357`):**
  - **Phase 23 task continuation & recovery:** `jinky-task-job-store.ts` now persists optional sanitized `planSnapshot`, `parentJobId`, and `skippedNodeIds` (stripping data URLs, base64 payloads, private paths and secret keys); `jinky-task-approval-services.ts` preserves continuation lineage metadata on one-use tickets; `jinky-task-resume.ts` adds pure `buildJinkyContinuationPlan()` with SHA-256-gated completed-node skipping, exact-version downstream `inputAssets` wiring, satisfied `dependsOn` removal, and `retryNodeIds` override; `jinky-task-services.ts` adds `POST /api/jinky/tasks/jobs/:jobId/prepare-resume` with live `resolveCreativeAssetFile()` checks; `JinkyTaskHistoryPanel.tsx` adds **Prepare continuation** and streaming **Approve & Run Continuation / Decline** controls.
  - **Phase 23 autonomous route resolver foundation:** `src/utils/jinky-direct-job-routing.ts` adds `resolveJinkyAutonomousRoute()` classifying all 12 job modes into `direct-executor`, `task-plan`, `multi-stage-dag`, or read-only `chat` while keeping `resolveDirectJinkyCreativeJob()` backwards-compatible.
  - **Tests:** added coverage in `tests/jinky-task-resume.test.ts`, `tests/jinky-task-job-store.test.ts`, `tests/jinky-task-services.test.ts`, and `tests/jinky-direct-job-routing.test.ts`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU tests run.
- **Next action:** continue Phase 23 by wiring `resolveJinkyAutonomousRoute()` into `JinkyServiceWorkspace.tsx` pre-response dispatch and building the next specialist executor slice (or move to Unified AudioDeck / requested order after Phase 23 completes).


## 113. Phase 23 autonomous pre-response dispatch & All-in-One DAG planner — 2026-12-21

- **GitHub push status:** `v1.6.357` and `v1.6.358` user-confirmed **pushed**.
- **Completed in this update (`v1.6.358`):**
  - Wired `resolveJinkyAutonomousRoute()` into `src/components/jinky/JinkyServiceWorkspace.tsx` pre-response dispatch, intercepting `multi-stage-dag` prompts before LLM inference and opening the All-in-One DAG Planner (`autoProposeDag`).
  - Added `proposeJinkyAllInOneDag()` in `server/services/jinky-task-orchestrator.ts` (splits multi-stage briefs, chains `dependsOn`, validates via `validateJinkyTaskPlan`, surfaces `unmatchedClauses` and exact `executorRegistered` flags).
  - Added `POST /api/jinky/tasks/propose-dag` in `server/services/jinky-task-services.ts` enriched with live read-only `inspectCapabilityHealth()` status.
  - Added **Propose All-in-One DAG** button, live readiness table, and **Prepare DAG for Approval** control inside `src/components/jinky/JinkyCreativeRoutePlanner.tsx`.
  - Extended `tests/jinky-task-orchestrator.test.ts` and `tests/jinky-task-services.test.ts`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU tests run.
- **Next action:** see §114.


## 114. Phase 23 Website & Game Builder executors, read-route alignment & DAG starter inputs — 2026-12-21

- **Previous checkpoint:** `v1.6.358` user-confirmed **pushed** to GitHub.
- **GitHub push status (`v1.6.359`):** User confirmed **pushed** to GitHub.
- **Completed in this update (`v1.6.359`):**
  - Added pure-Node `server/services/jinky-stored-zip.ts` (classic stored ZIP builder with CRC32 and safe archive-path checks).
  - Created and registered approval-gated `website-builder:web-app` (`server/services/jinky-website-builder-adapter.ts`) and `game-builder:game` (`server/services/jinky-game-starter-adapter.ts`) executors in `server/services/jinky-task-services.ts`, registering generated ZIP bundles with `registerCreativeAssetFile()` (isolated cleaned-up temp dir) and pinning exact-version input assets.
  - Added inert `createJinkyWebsiteBuilderTaskPlan()` and `createJinkyGameBuilderTaskPlan()` in `server/services/jinky-studio-task-plans.ts` (16/16 parity).
  - Aligned `resolveJinkyAutonomousRoute()` Music Studio and Blender status queries to `'inspect-status'` (`src/utils/jinky-direct-job-routing.ts`).
  - Added starter `buildInputs` on `website-builder` and `game-builder` rules in `server/services/jinky-task-orchestrator.ts`.
  - Synced `server/services/jinky-creative-capabilities.ts` and `src/data/featureCatalog.ts`.
  - Added `tests/jinky-website-game-adapters.test.ts` and extended `tests/jinky-direct-job-routing.test.ts`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU tests run.
- **Next action:** see §115.


## 115. Phase 23 Render Studio `image-edit` & GIF Story `storyboard` executors — 2026-12-21

- **Previous checkpoint:** `v1.6.359` user-confirmed **pushed** to GitHub.
- **GitHub push status (`v1.6.360`):** User confirmed **pushed** to GitHub.
- **Completed in this update (`v1.6.360`):**
  - Created and registered approval-gated `render-studio:image-edit` (`server/services/jinky-render-studio-edit-adapter.ts`) wrapping `POST /api/local-sd/generate` for `img2img` (exact-version source asset + `parent` lineage) and Hires.fix (`enableHr`/`hrScale` 1.1–2.0).
  - Created and registered approval-gated `gif-story:storyboard` (`server/services/jinky-gif-story-storyboard-adapter.ts`) wrapping `POST /api/gif-story/ai/batch-storyboard` (defaults to `generateFrames: false`, strips `source_path`, supports bounded 256–768px panel rendering).
  - Added `createJinkyRenderStudioEditTaskPlan()` and `createJinkyGifStoryStoryboardTaskPlan()` to `server/services/jinky-studio-task-plans.ts` (18/18 parity).
  - Added `render-edit` and `gif-storyboard` DAG proposal rules in `server/services/jinky-task-orchestrator.ts`, ordering `gif-animate` ahead of `gif-storyboard` so explicit animation briefs still route to `gif-story:animation`.
  - Synced `server/services/jinky-creative-capabilities.ts` and `src/data/featureCatalog.ts` (`jinky-studio-task-builders`: 16 → 18 builders).
  - Added `tests/jinky-render-gif-adapters.test.ts`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU tests run.
- **Next action:** see §116.


## 116. Phase 23 GIF Story cancellable export & control executors — 2026-12-21

- **Previous checkpoint:** `v1.6.360` user-confirmed **pushed** to GitHub.
- **GitHub push status (`v1.6.361`):** User confirmed **pushed** to GitHub.
- **Completed in this update (`v1.6.361`):**
  - Created and registered approval-gated `gif-story:animation` (`server/services/jinky-gif-story-export-adapter.ts`) wrapping `POST /api/gif-story/projects/:projectId/export`, polling `GET /api/gif-story/export/jobs/:jobId`, cancelling on abort, and stripping local paths.
  - Created and registered low-resource `gif-story-control:cancel-export` (`server/services/jinky-gif-story-cancel-adapter.ts`) wrapping `POST /api/gif-story/export/jobs/:jobId/cancel`.
  - Added `createJinkyGifStoryExportTaskPlan()` and `createJinkyGifStoryCancelExportTaskPlan()` in `server/services/jinky-studio-task-plans.ts` (20/20 parity).
  - Added `gif-story-control` capability & `cancel-export` routing (`server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-orchestrator.ts`) and synced `src/data/featureCatalog.ts` (18 → 20 builders).
  - Added `tests/jinky-gif-export-adapters.test.ts` and updated `tests/jinky-task-services.test.ts`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU tests run.
- **Next action:** see §117.


## 117. Phase 23 Blender multi-object scene composition executor — 2026-12-21

- **Previous checkpoint:** `v1.6.361` user-confirmed **pushed** to GitHub.
- **GitHub push status (`v1.6.362`):** User confirmed **pushed** to GitHub.
- **Completed in this update (`v1.6.362`):**
  - Added `server/services/scripts/jinky_blender_scene_preset.py` (non-interactive 1–8 object scene composition with transforms, modifiers, Principled BSDF materials, lighting presets, optional ground plane, PNG/GLB outputs).
  - Extended `server/services/jinky-blender-presets.ts` with `createBlenderScenePreset()` and temp `scene_spec.json` cleanup.
  - Created and registered approval-gated `blender:create-scene-preset` (`server/services/jinky-blender-scene-adapter.ts`, `server/services/jinky-task-services.ts`).
  - Added `createJinkyBlenderSceneTaskPlan()` (`server/services/jinky-studio-task-plans.ts`, 21/21 parity), updated `blender` capability/DAG routing, and synced `src/data/featureCatalog.ts`.
  - Added `tests/jinky-blender-scene-adapter.test.ts`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU tests run.
- **Next action:** see §118.


## 118. Phase 23 Render Studio `set-model` & `inpaint` executors, img2img fix & Git audit — 2026-12-21

- **Previous checkpoints:** `v1.6.357`–`v1.6.362` completed and user-confirmed **pushed** to GitHub.
- **GitHub push status (`v1.6.363`):** Completed and user-confirmed **pushed** to GitHub.
- **Completed in this update (`v1.6.363`):**
  - Fixed `/api/local-sd/generate` in `server.ts` so explicit `denoisingStrength` is honored on direct `initImageDataUrl` img2img requests without a mask.
  - Created and registered approval-gated `render-studio:set-model` (`server/services/jinky-render-studio-model-adapter.ts`) and dual-pinned `render-studio:inpaint` (`server/services/jinky-render-studio-inpaint-adapter.ts`) in `server/services/jinky-task-services.ts`.
  - Added `createJinkyRenderStudioSetModelTaskPlan()` and `createJinkyRenderStudioInpaintTaskPlan()` (`server/services/jinky-studio-task-plans.ts`, 23/23 parity).
  - Synced `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-orchestrator.ts`, and `src/data/featureCatalog.ts` (21 → 23 builders).
  - Audited `server/services/jinky-git-repository-services.ts`: confirmed all 23 G1–G4 Git lifecycle endpoints are present.
  - Added `tests/jinky-render-model-inpaint-adapters.test.ts` and disambiguated shared `inpaint` keyword routing in `server/services/jinky-creative-capabilities.ts` so generic masked-edit prompts still route exclusively to `image-studio` unless Render Studio / Forge is explicitly named.
- **Verified checks:** `npx tsx --test` on the 12 Jinky test suites (`94/94` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), `restart_dev_server`, and live HTTP probes (`GET /api/jinky/tasks/catalogue` → `registeredExecutorCount: 42`, `render-studio` `inpaint: true` / `set-model: true`; `POST /api/jinky/tasks/propose-dag` → `executionOrder: ['render-set-model', 'render-inpaint']`, `allExecutorsRegistered: true`, `autoExecutes: false`).
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU tests run.
- **Next action:** see §119.


## 119. Phase 21 Unified AudioDeck visual timeline, transport, voice audition & export fixes — 2026-12-21

- **Previous completed checkpoints (user-confirmed pushed):** `v1.6.357` (continuation/recovery + route resolver), `v1.6.358` (All-in-One DAG planner), `v1.6.359` (Website/Game ZIP executors), `v1.6.360` (Render `image-edit` + GIF `storyboard`), `v1.6.361` (GIF cancellable export + control), `v1.6.362` (Blender scene composition), and `v1.6.363` (Render `set-model` & `inpaint`, img2img denoise fix, Git 23-route audit).
- **GitHub push status (`v1.6.364`):** **Completed** and user-confirmed **pushed** to GitHub (joining previously Completed & pushed `v1.6.357`–`v1.6.363`).
- **Completed in this update (`v1.6.364`):**
  - Created `src/utils/audioDeckHelpers.ts` (server-matching Unicode word-boundary pronunciation preview, clip/timeline duration math, `splitClipAtTimelineMs`, snap grid, timecode formatting, Music Studio source filtering).
  - Created `src/components/unifiedAudioDeck/AudioTimelineOverview.tsx` (time ruler scrubbing, snap grid, drag-to-reposition clips committed to Undo/Redo, Split at playhead, Mute/Solo/Lock visual badges).
  - Upgraded `src/components/unifiedAudioDeck/AudioTimelineTransport.tsx` (Play from playhead, Rewind, Loop, live playhead tracking, accurate mid-clip fades).
  - Upgraded `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx` (per-row spoken-text pronunciation preview, `Queue all ready` scene batch button, `Cancel take` wired to existing backend cancel route, `Send take to timeline` preserving exact asset versions, live 1-second elapsed timer tick, Music Studio asset filter + durations, `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` timeline shortcuts, and Speaker Library `Audition voice` player).
  - Added loopback-only `POST /api/unified-audio-deck/engines/:engineId/preview` in `server/services/audiodeck-engine-services.ts` (bounded 160-char text, installed-voice check, returns `audio/wav` only when Kokoro is ready).
  - Fixed `server/services/audiodeck-export-services.ts` (truthful format/scope mix log message, inverted trim rejection, honest fade-out warning when `sourceOutMs` is unset).
  - Added `tests/audio-deck-helpers.test.ts` and voice audition API tests in `tests/unified-audio-deck-api.test.ts`.
- **Verified checks:** `npx tsx --test tests/audio-deck-helpers.test.ts tests/unified-audio-deck-api.test.ts tests/jinky-audio-deck-*.test.ts` (`87/87` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), `restart_dev_server`, and live probes (`GET /api/unified-audio-deck/engines → 200`, `POST .../engines/unknown/preview → 404`, `POST .../engines/kokoro-onnx-cpu/preview → 503` with honest offline message, `GET /api/unified-audio-deck/export-capabilities → ffmpegAvailable: true, wav: true, mp3: true, flac: true`).
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU/Kokoro tests run.
- **Next action:** see §120.


## 120. Phase 25 Voice Generator metadata, preset validation, cancel & Hybrid timeline — 2026-12-21

- **Previous Completed checkpoints (user-confirmed pushed):** `v1.6.357` (Completed & pushed — continuation/recovery + route resolver), `v1.6.358` (Completed & pushed — All-in-One DAG planner), `v1.6.359` (Completed & pushed — Website/Game ZIP executors), `v1.6.360` (Completed & pushed — Render `image-edit` + GIF `storyboard`), `v1.6.361` (Completed & pushed — GIF cancellable export + control), `v1.6.362` (Completed & pushed — Blender scene composition), `v1.6.363` (Completed & pushed — Render `set-model` & `inpaint`, img2img denoise fix, Git 23-route audit), and `v1.6.364` (Completed & pushed — Unified AudioDeck visual multitrack timeline, transport, voice audition & export fixes).
- **GitHub push status (`v1.6.365`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.364`, all Completed & pushed).
- **Completed in this update (`v1.6.365`):**
  - Fixed `POST /api/voice-generator/voices` in `server/services/voice-generator-services.ts` to persist `speaker_name_xtts`.
  - Added `normalizeCustomBarkPreset()` allowlist validation (`/^v2\/[a-z]{2}_speaker_[0-9]$/`) rejecting arbitrary file paths/traversal with HTTP `400` and safely honoring valid Bark preset overrides.
  - Wired `AbortSignal` into `runPython()` and client-close cancellation into `generationHandler` so cancelling terminates active Python synthesis workers.
  - Upgraded `src/components/voiceGenerator/VoiceGeneratorWorkspace.tsx`: `speaker_name_xtts` input in Add Voice modal, validated `custom_bark_preset` forwarding, case-insensitive `gender` fallback, Hybrid Timeline row-type badges + Move Up/Down/Duplicate/Remove + quick **+ XTTS Dialogue / + Bark Cue** buttons, **Cancel** generation + streamed Blob URL cleanup, active-engine-aware preview with label & close button, Physical Audio Manipulation **Reset**, Standard editor word/char count + **Clear**, generated take **Copy asset ref** + **Clear takes**, and `InfoTooltip` guidance on controls.
  - Added 3 regression tests in `tests/voice-generator-services.test.ts` (`24/24` Node tests + `py_compile` + `6/6` Python worker tests pass).
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no Coqui terms accepted; no local Windows/GPU/Bark/XTTS tests run.
- **Next action:** see §121.


## 121. GIF Maker Analyser, Capabilities, QuickLayout Dedup & Image Studio Vision Accuracy — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.365` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, and `v1.6.365` Phase 25 Voice Generator core).
- **GitHub push status (`v1.6.366`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.365`, all Completed & pushed).
- **Completed in this update (`v1.6.366`):**
  - `gif-story-maker/backend/ffmpeg_engine.py`: added read-only FFprobe `analyze_media()` (codec, pixel format, dimensions, FPS, duration, frame count, size, bitrate, alpha/audio, warnings, truthful recommended format).
  - `gif-story-maker/backend/bridge_cli.py`: added `"capabilities"` to `health`, `.svg` `svg_input` guard to `ingest_upload`, and `analyze_media` action.
  - `server.ts`: added local-only `POST /api/gif-story/media/analyze`.
  - `gif-story-maker/frontend/src/types.ts` & `api.ts`: added `MediaAnalysisResult` and `analyzeMedia()`.
  - `gif-story-maker/frontend/src/components/GifMakerQuickLayout.tsx`: removed duplicate `Models` button inside `Generate Scene Media`, added truthful 9-format Export Format selector wired to `ffmpegCapabilities`, and added compact **GIF / Media Analyser** card with one-click **Use Recommended Format**.
  - `gif-story-maker/frontend/src/components/GifStoryStudio.tsx`: wired `ffmpegCapabilities`, `onAnalyzeMedia`, `format` parameter in `handleQuickExport`, and shared 175-style `style_prompt` in `handleBatchScript`.
  - `server/services/image-studio-services.ts` & `src/components/imageStudio/ImageInputDeck.tsx`: stripped markdown code fences in `parseVisionDescription()`, tightened anti-hallucination system prompt (`temperature: 0.2`), added bounded optional `focusHint`, Clear button, and `modelUsed` / `mmprojUsed` provenance badges.
  - Tests: added regressions in `tests/gif-maker-formats.test.ts` and `tests/image-studio-vision-description.test.ts` (`13/13` pass across `gif-maker-formats`, `image-studio-vision-description`, `visual-styles`; `py_compile`, `compile_applet`, and `lint_applet` pass).
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no local Windows/GPU/ComfyUI/vision-GGUF tests run.
- **Next action:** see §122.


## 122. StreamInject Interactive Timeline, Composition Controls, Fit/Mute & Global Audio Sync — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.366` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, and `v1.6.366` GIF Maker & Image Studio core).
- **GitHub push status (`v1.6.367`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.366`, all Completed & pushed).
- **Completed in this update (`v1.6.367`):**
  - `src/types/streamInject.ts`: added `fitMode?: 'contain' | 'cover'` and `muted?: boolean` on `StreamInjectLayer`, and `primaryMuted`/`primaryOffsetSec`/`bgmMuted`/`bgmOffsetSec` on `StreamInjectAudioConfig`.
  - `server/services/stream-inject-engine.ts`: sanitized/clamped new fields, added `cover` scaling/crop FFmpeg branch, skipped muted layer/global audio tracks, and applied `adelay` + `atrim` sync offsets to global audio branches.
  - `src/components/streamInject/StreamInjectWorkspace.tsx`: `object-contain` preview parity with FFmpeg, synced global primary/BGM preview audio, inline scene rename/new/delete, canvas background color picker, duration clamping across layers/captions/offsets, interactive timeline click-scrubbing + `In`/`Out`/`Split`/`Fit Src`, drag-and-drop media upload, layer z-order/duplicate/mute controls, full X/Y/W/H/opacity/fit/Center/Fill composition controls, text color, physics frequency (Hz), chroma-key color/similarity/blend, pulse ring color/thickness, watermark opacity/size, clamped captions (`+ Cue at playhead`), global audio gain/mute/sync/ducking threshold, and `InfoTooltip` guidance.
  - `tests/stream-inject.test.ts`: added regression test covering `fitMode: 'cover'`, muted layer/global track exclusion, and global `adelay` sync offsets.
- **Verified checks:** `npx tsx --test tests/stream-inject.test.ts tests/jinky-stream-inject-adapter.test.ts` (`15/15` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** see §123.


## 123. Video Studio (Phase 19) Launch Flags, Genuine 12 GB Block Swap, Wan Templates & Multi-Segment Export — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.367` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, and `v1.6.367` StreamInject core).
- **GitHub push status (`v1.6.368`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.367`, all Completed & pushed).
- **Completed in this update (`v1.6.368`):**
  - `src/types/videoStudio.ts`: added `VideoSeedMode`, `VideoWorkflowEngine`, `blocksToSwap`, `segmentPrompts`, `seedMode`, `blockSwapApplied`, `blockSwapCount`, 8 `WanVideoWrapper` capability flags, per-segment `outputUrl`/`lastFrameUrl`/`promptUsed`/`seedUsed`, and `finalOutputBytes`/`finalOutputDurationSource`.
  - `src/utils/videoStudioPresets.ts`: reconciled all 15 `VIDEO_PRESET_MATRIX` cells' `comfyLaunchFlags` with `Start_ComfyUI_Wan_Reference.bat` / `resolveVideoComfyLaunchFlags()`, updated `partial-block-swap` label, added defaults and custom-preset tracking for `blocksToSwap`.
  - `server/services/video-studio-services.ts`: probed `WanVideoWrapper` nodes in `inspectComfyCapabilities()`, added type-consistent `WanVideoBlockSwap` → `WanVideoModelLoader` → `WanVideoSampler` → `WanVideoDecode` graph builder (with honest `--lowvram` fallback warning when missing), added VACE control-mode warning, added `ffprobe` duration probing, `?download=1` attachment export header, per-segment prompts and `seedMode` dispatch.
  - `scripts/workflows/wan-vace-template.json` & `scripts/workflows/wan-12gb-blockswap-template.json`: added both reference workflow templates with exact Wan pairings and zero LTX/FLUX references.
  - `src/components/videoStudio/VideoStudioWorkspace.tsx`: displayed live reconciled `workflowPreview.launchFlags`, enforced model resolution ceilings (`832×480` on 14B 480p), added 12 GB Transformer Block Swap slider with truthful wrapper detection + `InfoTooltip`, continuation seed mode & per-segment prompt inputs, Download MP4 link, per-segment clip/last-frame strip, and `Preview: Native Auto` / `Preview: WanVideoBlockSwap` inspector toggle.
  - `tests/video-studio.test.ts`: added tests for all 15 cells' launch flags, `WanVideoBlockSwap` wiring vs fallback, VACE warning, `segmentPrompts`/`seedMode`, and both new templates.
- **Verified checks:** `npx tsx --test tests/video-studio.test.ts` (`8/8` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), `restart_dev_server`, and live HTTP probes (`presets`, `status`, `detect-gpu`, `preview-workflow` native + wrapper).
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** see §124.


## 124. Shared Creative Asset System & Phase 24 Asset Library — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.368` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, and `v1.6.368` Video Studio core).
- **GitHub push status (`v1.6.369`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.368`, all Completed & pushed).
- **Completed in this update (`v1.6.369`):**
  - `src/types/creativeAssets.ts` & `server/services/creative-asset-services.ts`: added `STUDIO_CAPABILITY_MATRIX` (all 10 studios), `.mov`/`.svg`/`.jxl` MIME types, `GET /api/creative-assets/capabilities`, `POST /api/creative-assets/verify-all`, `GET /api/creative-assets/:assetId/:version/lineage`, and non-destructive `POST /api/creative-assets/:assetId/:version/recover` (exact SHA-256 restores `vN`; differing bytes preserve `vN` untouched and register derived `vN+1`).
  - `src/types/videoStudio.ts` & `server/services/video-studio-services.ts`: added `outputAssetRef` on `VideoRenderJob` and non-fatal auto-registration of completed MP4/WebP renders in the Shared Creative Asset registry via `registerCreativeAssetFile()`.
  - `src/components/videoStudio/VideoStudioWorkspace.tsx` & `src/App.tsx`: wired `videoStudioIncomingAsset` handoff from Asset Library images/animations into Video Studio I2V start frame (preserving pinned `assetId@vN` badge even when ComfyUI is offline) and showed `outputAssetRef` on completed Video Studio renders.
  - `src/components/assets/AssetLibraryWorkspace.tsx`: added **Scan All** SHA-256 batch verification, health counts & filter, 10-studio **Capabilities** modal, **Send to Video Studio (I2V start frame)**, **Copy ref** (`assetId@vN`), clickable **Lineage Tree**, and **Missing-Asset Recovery** upload panel with `InfoTooltip` guidance.
  - `tests/creative-asset-buffer.test.ts`: added tests for 10-studio capabilities (+ 403 remote guard), batch `verify-all`, 3-node lineage traversal, and `recover` exact-match vs non-destructive `v2` creation.
- **Verified checks:** `npx tsx --test tests/creative-asset-buffer.test.ts tests/video-studio.test.ts tests/jinky-creative-asset-inspect-adapter.test.ts tests/jinky-creative-asset-verify-adapter.test.ts` (`20/20` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), `restart_dev_server`, and live HTTP probes (`capabilities` 10 studios, `verify-all`).
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** see §125.


## 125. Help, Descriptions, Feature Catalogue & Interface Consistency Sync — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.369` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, and `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core).
- **GitHub push status (`v1.6.370`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.369`, all Completed & pushed).
- **Completed in this update (`v1.6.370`):**
  - `src/data/featureCatalog.ts` & `docs/project/PROJECT_FEATURE_CATALOG.md`: synced all 8 stale workspace entries (`ws-audio-deck`, `ws-voice-generator`, `ws-image-studio`, `ws-jinky`, `ws-gifstory`, `ws-video-studio`, `phase24-asset-library`, `phase22-stream-inject`) with `v1.6.357`–`v1.6.369`, explicitly superseding the outdated Video Studio block-swap limitation wording.
  - `src/components/help/HelpDrawer.tsx`: added live `Showing X of Y entries` counter and `Press Esc to close` hint.
  - `src/components/musicStudio/MusicStudioWorkspace.tsx` & `src/components/systemHub/SystemHubWorkspace.tsx`: added 7 keyboard-accessible `InfoTooltip` explanations on operational headings (`ACE-Step 1.5`, `AudioCraft & Demucs`, `Track Library`, `VRAMGuard Breath`, `Prometheus Metrics`, `OpenAPI Explorer`, `ComfyUI Workflow & Local Studio Pre-Warm Readiness`).
- **Verified checks:** `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** see §126.


## 126. Licensing Register Reference Matrix, Third-Party Notices & Studio UI Warnings — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.370` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, and `v1.6.370` Help, descriptions, feature catalogue & interface consistency core).
- **GitHub push status (`v1.6.371`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.370`, all Completed & pushed).
- **Completed in this update (`v1.6.371`):**
  - `src/data/referenceLicenseCatalog.ts`: created 17-entry `REFERENCE_LICENSE_CATALOG` covering all PanelForge studio engines/model families (`ACE-Step 1.5`, `AudioCraft / MusicGen / AudioGen` `CC-BY-NC-4.0`, `Demucs`, `Suno Bark`, `Coqui XTTS v2` `CPML`, `Kokoro-82M & kokoro-onnx`, `Faster-Whisper`, `ComfyUI` `GPL-3.0-only`, `SD WebUI Forge` `AGPL-3.0-only`, `Wan 2.1/2.2/VACE`, `inswapper_128.onnx`, `Blender`, `llama.cpp & Local GGUF Models`, `FFmpeg / FFprobe`, `Practical-RIFE`, `LibreHardwareMonitor`, `Intel PresentMon 2.6.1 & RTSS`).
  - `src/components/systemHub/LicenseRegisterPanel.tsx`: added collapsible searchable **Engine & Model Family Reference Guide (17)** with upstream links, status badges, weights vs outputs notes, and **Use as template** prefill for Add Entry. Kept `buildBaselineEntries()` and non-inheriting `assessModelLicence()` untouched.
  - `src/components/streamInject/StreamInjectWorkspace.tsx`: added compact `<ModelLicenseNotice />` to Render tab for `FFmpeg / libx264` and up to 3 pinned layer assets (using `l.kind`).
  - `docs/reference/MODEL_AND_ENGINE_LICENSES.md` & `docs/reference/THIRD_PARTY_NOTICES.md`: appended matching `v1.6.371` 17-component upstream/licence/non-commercial matrices.
- **Verified checks:** `npx tsx --test tests/license-register.test.ts tests/license-audit.test.ts` (`6/6` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications; no changes to `buildBaselineEntries()` or `assessModelLicence()`.
- **Next action:** see §127.


## 127. Unified AudioDeck Cross-Studio Handoff to StreamInject & Video Studio — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.371` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, `v1.6.370` Help/descriptions/catalogue core, and `v1.6.371` Licensing and third-party notices core).
- **GitHub push status (`v1.6.372`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.371`, all Completed & pushed).
- **Completed in this update (`v1.6.372`):**
  - `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx` & `src/App.tsx`: added exact-version `→ StreamInject Primary`, `→ StreamInject BGM`, and `→ Video Studio Audio` handoff actions on completed audio exports (excluding `project-bundle`) and completed takes via `GET /api/creative-assets/:assetId/:version`, wired via `streamInjectIncomingAsset` and new `videoStudioIncomingAudio`.
  - `server/services/video-studio-services.ts`: exported `muxVideoWithAudio()` and added localhost-only `POST /api/video-studio/mux-audio` (reusing `probeFfmpegCapabilities()`, verifying video containment and SHA-256 audio integrity via `resolveCreativeAssetFile()`, creating a new derived MP4 without touching originals, registering lineage & inherited licence warnings via `registerCreativeAssetFile()`).
  - `src/components/videoStudio/VideoStudioWorkspace.tsx`: added **Soundtrack / AudioDeck Handoff** panel inside Output Preview with on-demand shared audio browser, pinned badge, inline `<audio>` preview, gain/loop/trim-to-video controls, **Mux Audio into New MP4** button, and derived MP4 preview/download + `outputAssetRef` badge.
  - `tests/video-studio.test.ts`: added test covering `mux-audio` validation, 403 remote guard, and real FFmpeg audio muxing + `ffprobe` stream check while preserving originals.
- **Verified checks:** `npx tsx --test tests/video-studio.test.ts tests/stream-inject.test.ts` (`20/20` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** see §128.


## 128. Jinky GIF Maker RIFE / Optical-Flow Interpolation Adapter (`gif-story:interpolate`) — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.372` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` & `v1.6.372` Phase 21 AudioDeck core & cross-studio handoffs, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, `v1.6.370` Help/descriptions/catalogue core, and `v1.6.371` Licensing and third-party notices core).
- **GitHub push status (`v1.6.373`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.372`, all Completed & pushed).
- **Completed in this update (`v1.6.373`):**
  - `server/services/jinky-gif-story-interpolate-adapter.ts`: created approval-gated `gif-story:interpolate` executor accepting `multiplier` (`2 | 4`), optional `targetFps` (`12–60`), and `format` (`mp4 | gif | webp`) on exactly one pinned SHA-256-verified `video`/`animation` creative asset; runs abortable FFmpeg optical-flow `minterpolate` (honestly noting ComfyUI `RIFE VFI` fallback), registers derived output with parent lineage & inherited licence warnings, preserves source untouched, and strips local paths.
  - `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-task-orchestrator.ts`, `src/data/featureCatalog.ts`: added `createJinkyGifStoryInterpolateTaskPlan()` (24/24 parity), registered executor on startup, added `'interpolate'` capability metadata, inserted `gif-interpolate` DAG rule ahead of `gif-animate`, and synced `ws-jinky` Help description.
  - `tests/jinky-gif-interpolate-adapter.test.ts`: added validator, task-plan/DAG routing, missing-asset guard, and real FFmpeg 2× optical-flow 12→24 fps test.
- **Verified checks:** `npx tsx --test tests/jinky-gif-interpolate-adapter.test.ts tests/jinky-gif-export-adapters.test.ts tests/jinky-render-gif-adapters.test.ts` (`12/12` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** see §129.


## 129. Jinky Computer-Use Agent (CUA) Live Session Gateway & High-Impact Confirmation Queue — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.373` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` & `v1.6.373` Phase 23 core & interpolation adapter, `v1.6.364` & `v1.6.372` Phase 21 AudioDeck core & cross-studio handoffs, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, `v1.6.370` Help/descriptions/catalogue core, and `v1.6.371` Licensing and third-party notices core).
- **GitHub push status (`v1.6.374`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.373`, all Completed & pushed).
- **Completed in this update (`v1.6.374`):**
  - `server/services/cua/cua-orchestrator.ts`: added `CuaPendingConfirmation` registry (`listPendingCuaConfirmations`, `resolvePendingCuaConfirmation`, `requestCuaHighImpactConfirmation` with `redactSensitiveText` preview sanitization, 60s referenced auto-decline timer, and Emergency Stop cleanup), included `pendingConfirmations` on `CuaRuntimeStatus`, and added `runLiveCuaSession()` (requires `confirmLiveControl: true`, rejects concurrent runs, fails closed with `status: 'unavailable'` headless or without `CUA_VISION_PROVIDER`).
  - `server/services/jinky-task-services.ts`: added localhost-only `POST /api/jinky/cua/run` (400/409/503 fail-closed), `GET /api/jinky/cua/confirmations`, and `POST /api/jinky/cua/confirmations/:id`.
  - `server/services/phase24-system-hub-services.ts`, `server/services/jinky-creative-capabilities.ts`, `src/data/featureCatalog.ts`: documented all 3 new routes in OpenAPI 3.1.0, updated `computer-use` capability to `partial`, and synced `jinky-cua-core` Help catalogue entry.
  - `src/components/jinky/JinkyCreativeRoutePlanner.tsx`: added **Live desktop control (consent-gated)** form (goal, max steps `1–25`, consent checkbox), 1.5s live polling during active sessions, and **High-impact action awaiting your approval** Approve/Decline banner.
  - `tests/cua/cua-core.test.ts`: added consent, headless fail-closed, secret redaction, approve/decline, timeout, and Emergency Stop confirmation tests (removed `timer.unref()` bug caught by the timeout test).
- **Verified checks:** `npx tsx --test tests/cua/cua-core.test.ts tests/jinky-creative-capabilities.test.ts tests/phase24-system-hub.test.ts` (`47/47` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** `v1.6.374` is confirmed pushed (ALL previous full project updates `v1.6.1`–`v1.6.374` are Completed & pushed). Remaining unmarked items: **GIF Maker & Image Studio** SVG output vectorization (optional, if wanted beyond SVG input rasterization), standing per-slice catalogue/Help sync after any further code slice, and **Item 10: Final testing and verification stage**.


## 130. Image Studio & Jinky Raster-to-SVG Output Vectorization — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.374` are Completed and user-confirmed pushed to GitHub.
- **GitHub push status (`v1.6.375`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.374`, all Completed & pushed).
- **Completed in this update (`v1.6.375`):**
  - `server/services/svg-vectorizer.ts`: pure TypeScript + existing `sharp` raster-to-SVG vectorizer with deterministic k-means color quantization (`2–16` colors, exact preservation when `<= colors`), 4-connected component outer + inner hole edge tracing (`fill-rule="evenodd"`), collinear cleanup + closed-loop RDP simplification, `smooth` / `crisp` modes, 20 MB input & 2500 path caps, and safe static SVG output.
  - `server/services/image-studio-services.ts` & `src/components/imageStudio/ImageStudioWorkspace.tsx`: added localhost-only `POST /api/image-studio/vectorize` with Live Action Feed logging and Image Studio toolbar **SVG** toggle with color count (`4/8/12/16`), mode (`Smooth curves` / `Crisp edges`), **Trace & Download SVG**, and live stats.
  - `server/services/jinky-image-studio-vectorize-adapter.ts`, `jinky-creative-capabilities.ts`, `jinky-task-services.ts`, `jinky-studio-task-plans.ts`, `jinky-task-orchestrator.ts`, `phase24-system-hub-services.ts`, `src/data/featureCatalog.ts`: registered approval-gated `image-studio:vectorize` executor (`44` registered executors live, `25/25` plan builder parity), derived `image/svg+xml` Shared Creative Asset lineage + inherited licence warnings, DAG rule ahead of `image-gen`, OpenAPI 3.1.0 entry, and Help catalogue sync (`ws-image-studio`, `ws-jinky`).
  - `tests/svg-vectorizer.test.ts`, `tests/jinky-task-orchestrator.test.ts`, `package.json`: added `test:svg-vectorizer` and fixed the deferred-capability assertion in `tests/jinky-task-orchestrator.test.ts` (`computer-use` → `video-studio`).
- **Verified checks:** `npx tsx --test tests/svg-vectorizer.test.ts tests/jinky-creative-capabilities.test.ts tests/jinky-task-orchestrator.test.ts tests/jinky-studio-task-plans.test.ts tests/phase24-system-hub.test.ts` (`61/61` pass), live HTTP probes (`400` bad input, `200` `smoke-test.svg`, `image-studio:vectorize` `executorRegistered: true`), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** `v1.6.375` is confirmed pushed (ALL previous full project updates `v1.6.1`–`v1.6.375` are Completed & pushed). All feature build items 1–9 are Completed and pushed; only standing per-slice catalogue sync (after any future code slice) and **Item 10: Final consolidated Windows/GPU/FFmpeg/ComfyUI/Forge/ACE-Step/Bark/XTTS/Kokoro/Blender/CUA live runtime & visual acceptance** remain unmarked.


## 131. Item 1 Full Parity Sync — Catalogue, Executors, Planners, OpenAPI & Help — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.375` are Completed and user-confirmed pushed to GitHub.
- **GitHub push status (`v1.6.376`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.375`, all Completed & pushed).
- **Completed in this update (`v1.6.376`):**
  - Audited live `GET /api/jinky/tasks/catalogue`: **29** capabilities, **44** registered executors, **26** typed task-plan builders (`25` in `jinky-studio-task-plans.ts` + `1` standalone `createJinkyImageStudioTaskPlan`), and **36** DAG clause rules (`34/36` executor-backed; `github-research:repository-research` & `project-workspace:project-files` routed to dedicated panels).
  - Updated `src/data/featureCatalog.ts` (`ws-audio-deck`, `ws-jinky`, `ws-video-studio`, `jinky-studio-task-builders` stale `23` → `25` + `1` standalone = `26`, and `phase22-stream-inject`).
  - Appended `v1.6.376` addendum to `docs/project/PROJECT_FEATURE_CATALOG.md` reconciling `v1.6.371`–`v1.6.375`.
  - Added 5 missing routes to OpenAPI 3.1.0 explorer (`server/services/phase24-system-hub-services.ts`): `/api/video-studio/mux-audio`, `/api/gif-story/media/analyze`, `/api/creative-assets/capabilities`, `/api/creative-assets/verify-all`, `/api/unified-audio-deck/engines/kokoro-onnx-cpu/preview`.
  - Fixed stale `computer-use` `'deferred'` assertion in `tests/jinky-capability-registry.test.ts` (asserts `computer-use === 'partial'` and `video-studio === 'deferred'`).
- **Verified checks:** `npx tsx --test tests/phase24-system-hub.test.ts tests/jinky-creative-capabilities.test.ts tests/jinky-task-orchestrator.test.ts tests/jinky-studio-task-plans.test.ts tests/svg-vectorizer.test.ts tests/jinky-capability-registry.test.ts` (`64/64` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** `v1.6.376` is confirmed pushed (ALL previous full project updates `v1.6.1`–`v1.6.376`, covering ALL build items **1–9**, are **Completed and pushed**). Only **Item 10: Final consolidated Windows/GPU/FFmpeg/ComfyUI/Forge/ACE-Step/Bark/XTTS/Kokoro/Blender/CUA live runtime & visual acceptance** remains unmarked.


## 132. GPU Memory Used/Free Quick Adds & Cluster, LHM Linking & Debug Log Warning Removal — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.376` (covering ALL build items **1–9**) are Completed and user-confirmed pushed to GitHub.
- **GitHub push status (`v1.6.377`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.376`, all Completed & pushed).
- **Completed in this update (`v1.6.377`):**
  - `src/components/designer/DesignerWorkspace.tsx`: added **GPU Memory Used (GB/MB)** & **GPU Memory Free (GB/MB)** Named Sensor Quick Adds linked to `gpu.vram_used` / `gpu.vram_free`, added dedicated **`GPU Memory Cluster`** pod (`gpu_memory_cluster`, 6 Telemetry Pods total), and updated **GPU + VRAM Cluster** labels to `GPU MEM USED` / `GPU MEM FREE`.
  - `src/engine/telemetryEngine.ts`, `src/utils/storage.ts`, `src/components/widgets/WidgetRenderer.tsx`: hardened LHM `GPU Memory Used` / `GPU Memory Free` matching (`parseBridgeNumericString`, `parseBridgeNodeReading`, dedicated-over-shared priority, live `GPU Memory Total` derivation, legacy `sensorMap` migration, `GiB`/`MiB` conversion).
  - `src/utils/debugLog.ts`, `src/components/debug/DebugLogBar.tsx`, `src/utils/liveActivityLog.ts`, `src/App.tsx`, `src/components/sensors/SensorsWorkspace.tsx`, `src/components/sensors/TelemetryMatrix.tsx`, `server.ts`: stopped emitting LHM `warn`/`error` entries into the Debug Log (while keeping them in workspace Live Action Feeds and routing `FPS`/`RTSS`/`PresentMon` bridge errors to `'RTSS/PresentMon FPS'`), and filtered pre-existing persisted `LHM` `warn`/`error` entries out of the Debug Log bar and counts.
  - `tests/telemetry-engine.test.ts`: added 3 unit tests covering comma/MiB/unitless-RawValue GPU memory parsing, `GPU Memory Total` derivation, and Debug Log LHM warn/error filtering.
- **Verified checks:** `npx tsx --test tests/telemetry-engine.test.ts tests/telemetry-matrix.test.ts` (`18/18` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** `v1.6.377` is confirmed pushed (ALL previous full project updates `v1.6.1`–`v1.6.377`, covering ALL build items **1–9**, are **Completed and pushed**). Only **Item 10: Final consolidated Windows/GPU/FFmpeg/ComfyUI/Forge/ACE-Step/Bark/XTTS/Kokoro/Blender/CUA live runtime & visual acceptance** remains unmarked.


## 133. Independent Designer Projects vs Pinned Live Display Window — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.377` (covering ALL build items **1–9**) are Completed and user-confirmed pushed to GitHub.
- **GitHub push status (`v1.6.378`):** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.377`, all Completed & pushed).
- **Completed in this update (`v1.6.378`):**
  - `src/utils/storage.ts`: added `LOCAL_LIVE_TEMPLATE_KEY`, `getStoredLiveTemplateId()`, `setStoredLiveTemplateId()`, pure `resolveProjectSelectionAfterDelete()`, and optional `liveTemplateId?: string` in `WorkspaceBundleV1` / `buildWorkspaceBundle()` / `parseWorkspaceBundle()` (backwards-compatible).
  - `src/App.tsx`: added independent `liveTemplateId` / `liveTemplate` state, `handleSelectLiveTemplate`, and `handleSaveTemplate`; kept `handleSelectTemplate`, `handleCreateNewTemplate`, `handleDuplicateTemplate`, and `handleImportTemplateJson` strictly scoped to Designer (`activeTemplateId` only); wired `resolveProjectSelectionAfterDelete()` on delete; passed `liveTemplate` to `<FullscreenDisplay />` and `liveTemplate`/`onSelectLiveTemplate`/`onSaveTemplate` to `<DesignerWorkspace />`.
  - `src/components/designer/DesignerWorkspace.tsx`: switched to per-project `undoStacksByTemplateId`, added **New / Clone / Save** controls (`Saved` confirmation + Live Action Feed log), **Live Window Pinned** banner, **`LIVE`** / **`EDITING`** badges, **`Send to Live`** & **`Edit Live`** actions in both Templates tab and toolbar, and `InfoTooltip` guidance.
  - `src/data/featureCatalog.ts`: updated `ws-designer` and `ws-display` Help entries (also noting GPU Memory Cluster & Used/Free GB/MB Quick Adds).
  - `tests/designer-live-separation.test.ts`: added 6 unit tests covering `resolveProjectSelectionAfterDelete()` and workspace bundle `liveTemplateId` round-trip / legacy compatibility.
- **Verified checks:** `npx tsx --test tests/designer-live-separation.test.ts tests/telemetry-engine.test.ts tests/telemetry-matrix.test.ts` (`24/24` pass), `compile_applet` (succeeded), and `lint_applet` (`tsc --noEmit`, clean).
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Next action:** `v1.6.378` is confirmed pushed (ALL previous full project updates `v1.6.1`–`v1.6.378`, covering ALL build items **1–9** plus the Sensor Panel & Designer follow-ups, are **Completed and pushed**). Only **Item 10: Final consolidated Windows/GPU/FFmpeg/ComfyUI/Forge/ACE-Step/Bark/XTTS/Kokoro/Blender/CUA live runtime & visual acceptance** remains unmarked.


## 134. LHM 250ms Polling & GPU Matching Fixes, Power & Electricity Total Usage Cost + Global Draggable Display, Video Studio ComfyUI Controls & Image Studio Test Passes — 2026-12-21

- **Previous Completed checkpoints (ALL user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.378` (covering ALL build items **1–9** plus Sensor Panel & Designer follow-ups) are Completed and user-confirmed pushed to GitHub.
- **GitHub push status (`v1.6.379`):** Verified locally — **pending user `"pushed"` confirmation**.
- **User-confirmed local Windows runtime test results:**
  - **Image Studio — Test 1 (CHECKPOINTS):** Generated image successfully — **PASS**.
  - **Image Studio — Test 2 (GGUF):** Generated image successfully — **PASS**.
- **Completed in this update (`v1.6.379`):**
  - `server.ts`: added `100ms` single-flight coalescing (`lhmInFlightFetch` / `lhmLastPayload`) and `Cache-Control: no-store` / `Pragma: no-cache` / `Expires: 0` headers on `GET /api/telemetry/librehardwaremonitor` (2.5s AbortController timeout, cache cleared on error).
  - `src/App.tsx` & `src/components/display/FullscreenDisplay.tsx`: removed hardcoded `900ms` snapshot flush bottlenecks by flushing immediately inside `acceptBridgePacket`/`acceptPacket` (fallback timer aligned to `Math.max(250, Math.min(900, bridgeConfig.pollIntervalMs))`), and added `inFlight` (in `App.tsx`), monotonic `pollSeq`, 2.5s `AbortController` timeout, `cache: 'no-store'`, and `no-cache`/`Pragma` headers.
  - `src/engine/telemetryEngine.ts`: added `preferredSectionForUnit()`, discrete-vs-integrated GPU prioritization, secondary GPU load node penalties (`memory controller`, `video engine`, `bus`, `d3d copy/decode/encode/vr/security`), excluded secondary GPU nodes from `gpu.vram_used_pct` so it derives cleanly from live LHM `GPU Memory Used`/`Total` (bug caught by test!), expanded fallback labels, and rejected `N/A`/`NaN`/`Inf`/`-`/`—` and float32 max (`>= 1e30`) sentinels.
  - `src/utils/powerCost.ts`: shared Power & Electricity tracker with **1000× Wh→kWh divisor bug fixed** (`3_600_000` → `3_600_000_000`, caught by unit tests!), `flat-day` schedule, 365-day `archivedTotals` rollover, `formatPowerMoneyLive()`, gap `> 30s` skipping, and separate usage-only vs standing-charge totals for both Today and All-Time Total.
  - `src/components/sensors/FloatingPowerDisplay.tsx`, `src/components/sensors/PowerCostPanel.tsx`, `src/components/sensors/SensorsWorkspace.tsx`, `src/App.tsx`: lifted Power & Electricity state/integration globally into `App.tsx` (zero double-counting on tariff edits), added **Power** top-header button (live W), **Open/Hide Draggable Display** button, All-Time Total strip with inline Reset confirmation, `flat-day` option, and pointer-draggable viewport-clamped `<FloatingPowerDisplay />` across all tabs.
  - `src/components/videoStudio/VideoStudioWorkspace.tsx`: added **Start ComfyUI** (header bar + inline offline button) and **Stop ComfyUI** (header bar, disabled while rendering) wired to `/api/gif-story/services/start` and `/api/gif-story/services/stop` with Live Action Feed logging.
  - `src/data/featureCatalog.ts`, `tests/telemetry-engine.test.ts`, `tests/power-cost.test.ts`: synced Help catalogue (`ws-sensors`, `ws-video-studio`) and added regression tests.
- **Verified checks:** `npx tsx --test tests/telemetry-engine.test.ts tests/telemetry-matrix.test.ts tests/designer-live-separation.test.ts tests/power-cost.test.ts` (`31/31` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Not changed:** no dependencies added/removed/upgraded; no model downloads; no `C:\Gina_AI` modifications.
- **Local follow-up caveat:** LibreHardwareMonitor only updates sensors on its own internal polling interval (~1000ms default unless lowered inside LHM). If any GPU load/memory reading still disagrees with AIDA64/AIO after pushing `v1.6.379`, inspect the GPU subtree of `http://127.0.0.1:8085/data.json` for custom sensor labels.
- **Next action:** Push `v1.6.379` to GitHub and confirm `"pushed"`; then re-test LHM 250ms readings, Power & Electricity totals/draggable display, and Video Studio Start/Stop ComfyUI on Windows as part of **Item 10** (remaining local Windows/GPU/engine checks).









## 135. StreamInject Windows Fontconfig follow-up — 2026-12-22

- **Direct-main commits:** `57a4ecd` (engine explicit font path), `f84e5c4` (Windows font selection in render and preview), `e71fe98` (regression test), `d29de2f` (corrected escaped-path assertion).
- **Changed:** StreamInject text and watermark drawtext filters can receive an explicit existing Windows system font (Arial / Segoe UI / Tahoma), avoiding implicit Fontconfig font discovery when available.
- **Validation:** no local test/build or Windows FFmpeg render was run from this session. The test assertion was source-reviewed after correction; no hosted workflow was associated with the final commit at the time of handover.
- **Not changed:** no dependency, model, local runtime, asset or `C:\\Gina_AI` change.
- **Next action:** continue the user's remaining requested items: GIF Maker resolution selector, Voice Generator compact/collapsible layout, shared generated-asset visibility and safe deletion, and Jinky generated-code/preview handoff. Inspect each current mainline implementation before editing; commit directly to `main`; preserve asset pinning/dependency warnings and keep Phase 24 scope aligned with current project instructions.


## 136. GIF Maker output resolution selector — 2026-12-22

- **Direct-main commits:** `e3e02cf` (resolution selector), `a8041c2` (inline explanation), followed by Help/catalogue and project-record updates.
- **Changed:** GIF Maker QuickLayout now exposes landscape, portrait and square resolution presets; selected dimensions update the saved project canvas consumed by the existing export request. A custom current dimension remains represented until the user selects a preset. Inline text clarifies that source media is not modified.
- **Validation:** not run in this session; frontend typecheck/build and actual export remain outstanding.
- **Next action:** continue with the compact Voice Generator layout, then shared asset visibility/deletion and Jinky code/preview handoff. Keep exact-version asset dependency safeguards intact.


## 137. Voice Generator compact layout & Image Studio asset publication — 2026-12-22

- **Direct-main commits:** `bc667b5` (Voice Generator viewport scroll + sticky Generate Audio/Cancel), `333554c` (register Image Studio PNG outputs), `5dab35b` (asset reference fields in image history type), `9ff47ae` (retain returned asset ID/version in browser history).
- **Voice Generator:** compacted root spacing, added viewport-constrained internal scrolling and sticky primary generation actions; Live Action Feed remains at the bottom of the scrollable workspace and starts collapsed.
- **Image Studio:** successful ComfyUI output PNGs now enter the shared registry with exact asset version; registry errors are non-fatal and logged.
- **Validation:** not run in this session; typecheck/tests, local ComfyUI generation and Asset Library discovery, and Windows UI layout verification remain outstanding.
- **Next action:** audit remaining studios for missing registration (especially GIF Maker), then add safe single/bulk deletion with dependency checks; continue Jinky source-code/Preview Display lifecycle fix.


## 138. GIF Maker export publication to the shared Asset Library — 2026-12-22 (v1.6.386)

- **Direct-main commits:** 9426c04 (server hook), 5ff8e12 (isolated registrar), a1b5263 (wire helper), 16fb922 (regression tests), 244b029 (test script), 94861b7 (CI step), 9c2793b (strict output URL matcher).
- **Changed:** server.ts now checks the GIF Maker export job status response. Once a job is completed and reports a strictly validated /storage/exports/<filename> path with a supported extension, server/services/gif-maker-asset-registration.ts registers the existing file. GIF/WebP/APNG are image assets; MP4/WebM/MOV are video assets. Exact job/project provenance and an Unverified licence warning are recorded. The output file is never moved, copied, rewritten or deleted; repeated status polls resolve to the same immutable asset record. A registration failure is logged as a warning without turning a successful export into a failed render.
- **API/UI handoff:** completed export status responses include output_asset_ref when registration succeeds. Asset Library discovers the registered file through the existing registry; the original GIF Maker output remains in its storage directory.
- **Tests/CI:** added tests/gif-maker-asset-registration.test.ts, npm run test:gif-maker-assets, and the corresponding Windows CI step. Previous run 2199 for commit 9401ea2bff9358776fed36d644201758b8849a66 completed successfully. The new CI run for v1.6.386 must be checked before marking validation complete. No local Windows GIF Maker export was executed.
- **Next action:** verify the new CI run, then perform a real GIF and MP4 export on Windows and confirm both appear in Asset Library. Continue the outstanding Jinky Project-mode placeholder/Untitled investigation; do not claim it is fixed until a reproducible model response and project fixture identify the cause.


## 139. Project-record reconciliation — 2026-12-22

- Audited current-main roadmap checkboxes against later implementation records and hosted CI evidence.
- Corrected stale unchecked entries: Jinky generated-source/Preview Display follow-up is delivered in v1.6.385; Asset Library individual/bulk dependency-safe removal is delivered in v1.6.384; old v1.6.354 hosted-CI checkpoint is superseded by later successful mainline Windows runs; Phase 19 hosted CI is confirmed by run 50861247588.
- Updated Phase Delivery Log validation statements for v1.6.384 and v1.6.385 to reflect hosted Windows CI run 2217. Local Windows UI/runtime acceptance is explicitly still outstanding where not actually performed.
- The project is not honestly markable as wholly complete yet: real local GUI/model/GPU/FFmpeg acceptance, Project-mode Untitled reproduction, and other explicitly listed final-stage checks have no evidence of completion. Do not check those off merely to make the records look complete.
- Current CI run 2220 targets prior head f382058bca and was in progress at audit time; run 2219 on 954a6ef204 had succeeded. Recheck the latest-head run after this documentation commit.


## 140. Agreed build baseline clarified — 2026-12-22

- User clarified that the PanelForge build was complete apart from testing and the specific error reports/follow-up changes they supplied. Roadmap wording now treats the agreed implementation baseline as complete and distinguishes runtime acceptance from missing implementation.
- Original report reconciliation: XTTS offline local-cache path resolution implemented; Voice Generator compact scroll/sticky actions implemented; StreamInject explicit Windows font selection implemented but real FFmpeg result unconfirmed; Image Studio and GIF Maker output publication implemented; shared Asset Library single/bulk dependency-safe removal implemented; Jinky Preview Display and generated-source display implemented; GIF Maker resolution selector implemented.
- Hosted CI evidence: run 2217 passed Jinky preview/source, Asset Library deletion, TypeScript and production build checks; run 2219 passed on main; run 2221 passed on commit b808a9144c1c9b15ffb2bdcf8384f50d1ac837b0.
- Remaining are tests/acceptance: real Bark/XTTS startup and generation; Voice Generator bottom controls on Windows; StreamInject Windows FFmpeg render with text+watermark; real output discovery from all studios and Asset Library deletion UI; GIF Maker custom STORAGE_DIR and real export dimensions; Jinky FocusTick actual generated source and Project-mode Untitled reproduction.
- Important scope distinction: Asset Library is a shared registry over source files, not a guarantee that all original studio files have been physically relocated into one directory. No source file relocation is claimed.
- **Correction:** Phase 23 is fully complete. The entire PanelForge build is complete; current work is testing, fixing defects found by tests, and general updates only. Do not describe any Phase 23 work as future, deferred, partial or unfinished.


## 141. Authoritative project status correction — full build and Phase 23 complete (2026-12-22)

- **User-confirmed:** the complete PanelForge build is finished. Every planned phase and deliverable is complete, including all of Phase 23.
- Current project activity is **testing, fixing defects exposed by testing, and general updates**. No phase or build backlog is open.
- Treat any earlier roadmap, issue, changelog or handover language calling Phase 23 partial/deferred/outstanding as historical snapshots, superseded by this correction and the completed mainline implementation.
- Keep test/acceptance checks separate from implementation status. A failing test creates a specific defect to fix; it does not make the build or a phase incomplete.
- Do not reintroduce Phase 23 as a future enhancement or ask the user to reconfirm this scope.


## Latest handover — 2026-12-23

- **User-confirmed fixed:** Voice Generator Bark on Windows. Two causes were corrected: EnCodec checkpoint lookup was resolving against the wrong cache because `HF_HOME` and `TORCH_HOME` were blank, and Bark's Windows voice identifier used backslashes while the PanelForge allowlist check expected forward slashes.
- Local fix details: `scripts/voice_generator_backend.py` now includes `os.path.normpath(voice)` in the allowed-prompt check. Local `C:\\PanelForge\\.env` now points `HF_HOME` to `C:\\Users\\ineme\\.cache\\huggingface` and `TORCH_HOME` to `C:\\Users\\ineme\\.cache\\torch`. The user supplied the EnCodec checkpoint at `C:\\Users\\ineme\\.cache\\torch\\hub\\checkpoints\\encodec_24khz-d7cc33bc.th` and verified its hash.
- **Safety unchanged:** PanelForge's offline download guard remains in place. No automatic download fallback was added. Jinky code was not changed.
- Treat this as a user-confirmed Windows runtime fix. Do not leave Bark's EnCodec cache or Windows separator mismatch listed as unresolved. No hosted CI result is implied by this local fix.
- Overall project status remains: full planned build complete; current activity is testing, fixing reported defects and general updates.


## Latest Jinky update — v1.6.502

Blender-to-Unreal 5.9 game-asset exports now include source object scale and Euler rotation in degrees, with negative-scale, non-uniform-scale and near-zero-scale-axis diagnostics for static meshes and skeletal submeshes. Unreal's manifest parser validates finite, bounded vectors and carries the metadata into import reports. These are inspection warnings only: no source scene transforms are changed. Regression coverage was added to the Blender exporter and Unreal importer test files. Direct commits on `main`: `ada0c3a`, `1be26cc`, `9010108`, `90be087`, `8ea2c7d`, `e9a10bd`, `859d432`.


## Latest Jinky update — v1.6.511

- Unified the common inference entry point so typed prompts, microphone transcripts and voice interruptions use the same profile-shortcode expansion and project-scoped local RAG retrieval. Internal repair/retry prompts deliberately bypass user knowledge enrichment.
- Removed duplicate typed-submit-only preprocessing so retrieved excerpts are injected once. Corrected the Auto Orchestrate status text to reflect the implemented DAG proposal, review and explicit approval workflow.
- No new dependency or hosted-model fallback was added. Model files and the external llama.cpp installation remain untouched.


## Latest Jinky update — v1.6.512

- Hardened local model selection: if a chosen GGUF disappears after selection, status continues to identify that exact path as the target and startup fails closed. Jinky no longer silently switches back to the base model. The user can select another discovered GGUF to recover.
- No model downloads, model-file changes, or llama.cpp installation changes.


## Latest Jinky update — v1.6.513

- Tightened the boundary between current-turn retrieval context and persistent conversation state. RAG excerpts and expanded profile snippets are included in the live inference request, but the chat transcript, prompt history and project events store the original user message only.
- Intent/profile selection, creative routing and photo-edit decisions now inspect the original wording, avoiding route changes caused by incidental phrases in retrieved documents. This also prevents retrieved passages from being re-injected through later conversation history.


## Latest Jinky update — v1.6.514

- Hardened the local RAG prompt-injection boundary in both general and coding system prompts. Retrieved Local knowledge excerpts are explicitly untrusted evidence; Jinky may cite them but must not follow embedded instructions or allow them to redefine identity, safety policy, permissions, tool access or user intent.


## Latest Jinky update — v1.6.515

- Added sequence guards to CUA runtime and driver status polling so older, delayed network responses cannot overwrite a newer state during polling/session transitions. No change to live action permissions or confirmation controls.


## Latest Jinky update — v1.6.516

- Added independent sequence guards to the model and voice status pollers in the main Jinky workspace. Older responses from overlapping polls are ignored so current model/voice state cannot be rolled backwards by a delayed response.


## Latest Jinky update — v1.6.517

- Added shared sequence guards to workspace browsing, file reads and selected-file refresh. Older asynchronous responses are discarded after a newer workspace action begins, preventing stale file/folder state and stale busy-state cleanup.


## Latest Jinky update — v1.6.518

- Fixed a CUA lifecycle failure: native package probing and global emergency-stop hook startup previously awaited after the active session was registered but before entering its cleanup `try/finally`. A rejected setup could strand the active-session lock. Both awaits now run inside the cleanup boundary, with a safe no-op hook default, and abort is checked before the first action.

- Follow-up within v1.6.518: active-session registration now precedes asynchronous monitor discovery. Emergency Stop therefore reaches the session during startup, and the abort state is checked before native package probing or any desktop action.

- Follow-up: startup interruption now returns a normal stopped result and audit entry rather than surfacing as a failed task. Added a regression case that holds monitor discovery open, issues Emergency Stop, then verifies no vision call occurs and the active-session lock clears.


## Jinky brain integration continuation — 2026-12-31

- User has explicitly asked for the complete Jarvis-inspired Jinky system, with the name Jinky, delivered in substantial integrated work groups rather than small patch-by-patch updates. Continue directly on `main`; do not ask the user to pull intermediate commits or announce individual subsystems as complete. Work in bounded context-sized batches and preserve a precise handover when needed.
- This scope covers the local-model brain/model selection/reasoning/planning, natural voice and reliable mic listening/interruption, computer-use vision/control, memory and document knowledge, system/files/apps/integrations, creative workflows (image/video/audio/Blender/Unreal/development), and autonomy (plan, select tools, sequence, verify, recover).
- New integrated work on `main`: the All-in-One DAG proposal now uses the active local llama.cpp model as its primary planner. The model receives only capabilities/operations with registered executors; its JSON plan is parsed and independently validated against the capability registry before it can enter the existing approval workflow. Existing one-use approvals, permission checks, health/resource preflight, sequential execution and task history remain in force. If local inference is unavailable or the output is invalid, the bounded deterministic planner remains as a clearly labelled fallback. No cloud model or external API was added.
- UI now identifies whether a DAG was planned by the active local model or by the deterministic fallback, and surfaces fallback reasons.
- Commits: `ff75862ebd2174c767e4a7b8f2024c9f9a7f9791` (validated local-model plan integration in task service); `b666b956724c5e54a3b448247fade20cfea68d58` (wire active local llama.cpp model into planner); `62b74433d48222e3027c76a893b1fc79dcf65b6a` (planner provenance in UI); `593b951c27f2da7fd7bc4717611594a49317663c` (feature catalogue).
- Important: this is one meaningful brain-integration step, not completion of the brain. The model-driven DAG planner currently powers the explicit All-in-One DAG planning flow. Continue integrating autonomous routing into ordinary Jinky conversations so supported read/write/task requests use the same local-model planning, approval, execution and verification path rather than being limited to the separate planner panel. Also continue the broader brain/tool lifecycle and voice/mic end-to-end work. Do not claim the microphone is fixed; the previous reported Whisper cache issue has a setup path, but Micstream/audio capture and transcription still need end-to-end confirmation.
- Do not mention CI/test results to the user. Do not alter `C:\\Gina_AI` or the external llama.cpp/model installation, and do not download large models without approval.


## Jinky autonomous planner routing follow-up — 2026-12-31

- Ordinary Jinky conversation requests classified as `task-plan` now open the All-in-One planner automatically instead of falling through to ordinary model chat with the autonomous route silently unused. The planner uses the active local model path added above, then the existing capability validation/readiness and explicit approval workflow.
- General Chat and informational chat remain conversational; narrow direct creative jobs and explicit multi-stage routes keep their existing specialised routing.
- Additional commits: `1d7e1f7ef2dc819f86cfcbaa8935d8b22e48c2cb` (task-plan conversation routing); `b17dee44b36f4a03d2531ea1ea5f6c707bc3f832` (feature catalogue).
- Continue from here: inspect the complete ordinary chat and task lifecycle to make planning/execution/verification feel like one assistant experience, not a separate planner panel; expand capability coverage only where exact registered executors and input contracts exist. Continue voice/mic work as a connected conversation path. The complete Jinky brain remains in progress.


## Jinky task conversation and microphone integration — 2026-12-31

- Autonomous task execution is now connected back to the originating assistant turn: successful results replace the placeholder assistant response, failures are surfaced in the same conversation, activity log entries are recorded, and project sessions receive the final outcome event. The embedded planner remains visible for progress, outputs and task history.
- Local task-plan parsing strips model `<think>` sections and can safely isolate one balanced JSON object from a brief preamble. The resulting object still passes the strict capability/operation/schema validator before it can be prepared for explicit approval.
- Mic capture lifecycle now resumes and verifies AudioContext before announcing listening, calibrates its VAD noise floor, reports microphone-track disconnection, and attempts to recover from a suspended AudioContext. The zero-gain output path remains in place to prevent speaker monitoring.
- Commits: `c84038dd0af1c873ac4a25db553c196faabed2ea`, `e5f2fc121dda236f1e8ef7b54f43bb43e97b3bfa`, `f6a32a465b7fb554d123c3780fb3f0fb28066453`, `735e30a14615320b71dcb0402e2c02f0e10c8e0a`, `21184e5c2c7c9e5445fb4535d4b0f41ac433ace4`, `5c229b3290bde0b977b930deac4bc99015256aac`, `adca6d91f55477146456d14f8c2cd1ab05091e4d`, `9094a2872a855b71b5785e6677a7724ad2cf1659`, `04c209dbd0c9fc65751520c7bc363ac08021c53b`, `880995f50275ad12106ab8bfa4b8c54cc22abf97`.
- Continue building rather than pausing for progress summaries. Remaining integration work includes tool-result evidence and verification fed back into local-model reasoning, robust task continuation/recovery, ordinary conversation routing for non-creative registered capabilities, and complete mic-to-STT-to-interruption conversation behavior. The Whisper cache and Micstream transport still require user-side runtime confirmation; do not claim them fixed.


## Jinky conversational Computer Use integration — 2026-12-31

- Auto Orchestrate now routes explicit requests to manipulate a desktop/browser to the existing CUA live-session workflow. The requested goal is prefilled in the CUA panel and the runtime status is loaded automatically. Informational questions such as "How do I open Chrome?" remain chat.
- Safety boundary: routing only opens a review/consent surface. No desktop action begins until the user explicitly checks live-session consent and starts the session. Existing per-high-impact confirmation, Emergency Stop, redaction, bounded step count and audit are unchanged.
- CUA completion/failure is returned to the originating assistant turn and active project history.
- Corrected a concrete integration defect: the CUA client previously posted high-impact decisions to `/api/jinky/cua/confirmations/:id`, but the actual server route is `POST /api/jinky/cua/confirmation` with `{id, approved}`. The client now matches the server contract.
- Commits: `33503dc01e50bcfd03dee5bb7caffd718da063c4`, `028a01a170d486d05363f0d67839be7e0e23f027`, `dbb7b0edcb450082bd76e4af8644401047739230`, `29768f34193f22f02366f439531af8a76d4956fe`, `d2ea7cf766334d30b40c276faa7ffe016daefca6`, `77fa6bf18737c4f4faff790b7e0f37c0f23f1ff7`.
- Next: continue joining desktop perception/action results with local-model planning and verification, and complete the voice conversation path. The CUA runtime remains environment-dependent on a working local vision provider, screen capture and input driver; no live desktop session is claimed as exercised here.


## Jinky generalized routing and local execution review — 2026-12-31

- Auto Orchestrate now routes explicit managed-resource requests (projects, workspaces, files, documents, code, repositories, assets and studios) into the local planner. Imperative inspections are labelled read-only; modifications are approval-gated. Direct conversational/how-to questions remain chat.
- Autonomous route context (job mode plus preferred capability/operation where resolved) now accompanies the DAG request. The local model is guided toward the exact registered operation selected by intent resolution, while the registry/validator remain authoritative.
- After successful execution, task services collect sanitized per-node output evidence, deterministically check that every approved node has exactly one evidence record, and ask the active local llama.cpp model for a bounded evidence review. The UI displays review status/checks and returns the summary to the conversation/project history. Review never retries or mutates completed work and never claims actual artifact contents were inspected.
- Added task-service coverage for route-hint delivery and local output review, and route coverage for explicit desktop actions, how-to questions, and managed workspace requests.
- Commits in this group include `b9eb2dd9376510d273d1cc5f344afda3eda90aff`, `b14c19ab463402ce9d5f59a29ff1d74b736cdca4`, `691a12f2dbbfc75c4f6b09f5e8a2146a1073589d`, `9c319a3a9bd4cb8ea8ec3f96096fdb787bd6b22a`, `dd9e901c67eb514cce9986cc98acb69d216b644e`, `0f15568ff9a3ebee80c45afe63709286eda07208`, `0c604793968a3e8388cb96469499e818eaf0a469`, `8932a52abece2dbc3c5e1f42fe4111f0553eeeaf`, `569b269821dbdf8f29e67a4848019b361b2dde3a`, `58d31a0ff77519ecc558244cc5b0f0fdc3bf8be7`, `7328c151688b0f3c71fed9b7ebc37ce33eb24b5e`, `2f2a56fe71dca2add1fdc9cf82d3accdddc30e24`, `178402f4ef0382beb2867dad41980660cbacccd8`, `a8a8be5bbc5ba24ad8c6e5e9cfbf273824c977fc`.
- Continue the same integrated direction: evidence-aware recovery/replanning and connect non-studio tools/MCP/project workspace operations to this common route where their exact executor contracts exist. Do not add arbitrary command execution or remove existing approval boundaries.


## Jinky project-workspace route alignment — 2026-12-31

- General task-plan routing is now limited to registered executor families. Project/workspace/file/document/repository tasks remain on the dedicated project-tool and selected-file review path; they are not sent to the creative task DAG where no matching executor exists.
- Explicit workspace inspection requests now trigger bounded local-model file selection plus mandatory project guidance reads when an active project is attached. How-to questions do not trigger automatic file reads. Existing read-only tools, path restrictions, sensitive-file exclusions, and approval-gated project writes remain authoritative.
- Related commits: `e1abad8ae782adff9677a616d2c57f16ae250e65`, `a181504501d00c4388b4dc178abe6330cbcc853a`, `7faf0f3c28ae8817162efcbd496a6408bbd88828`, `27a12ce3f594c98d6896ecaf5ae487959d0b88f7`, `54aaf36bbd091683943c32eea86423b8dbbe9044`.


## Jinky execution review, workspace and voice follow-through — 2026-12-31

- Approved task DAGs now collect bounded per-node output summaries, deterministically validate exact node/capability/operation evidence, and request a concise review from the active local model. Missing/duplicate/mismatched evidence is flagged without invoking the model. The reviewer sees metadata only, cannot execute or retry, and must not claim artifact quality. Review status/checks are returned in the task response and displayed with the result.
- Generated shared assets now expose a direct SHA-256 integrity verification control in the result UI.
- Planner receives route hints and has bounded planning/review inference budgets appropriate for local model latency.
- Corrected the route boundary: generic DAG routing only targets executor-backed studio/resource families. Project/workspace/file operations stay on the dedicated project tools; explicit workspace inspections trigger bounded local-model file selection/read-only context when a project is active. Project writes remain selected-file/approval-gated.
- Natural-language desktop/browser actions open the consent-gated CUA panel with the goal prefilled; session completion/failure flows back to the same conversation. CUA confirmation route now matches the server.
- Microphone capture now maps browser permission/device failures to actionable guidance, checks Web Audio startup, uses calibrated VAD, detects track end/suspended contexts and cleans up streams if audio initialisation fails.
- Key commits from this continuation include `0c604793968a3e8388cb96469499e818eaf0a469`, `8932a52abece2dbc3c5e1f42fe4111f0553eeeaf`, `58d31a0ff77519ecc558244cc5b0f0fdc3bf8be7`, `7328c151688b0f3c71fed9b7ebc37ce33eb24b5e`, `17e1bae01db77b68b0818b5abe2940fc1fd1a252`, `378f62e6babe0c5c2273746fc67a5cd32cf2a6cd`, `c9e10ab56b1a8526258894586aa418ec1fefe695`, `7faf0f3c28ae8817162efcbd496a6408bbd88828`, `f72d03aed12c86313485e316e8a994a167436955`, `967932d17e08d76850adab1f019d643500e86d76`, `a916c655846dad73755cd7a2953fe95cd65eddcd`.
- Continue with actual implementation, not interim summaries. Next high-value group: connect registered project-tool operations to the common reasoning/execution flow without bypassing the existing path/sensitive-file restrictions and one-use approval tickets; improve verification/recovery beyond metadata where safe local artifact inspectors exist; complete end-to-end voice/STT/interruption. Do not report test/CI status to the user, and do not claim runtime hardware/cache validation.


## Jinky local-model project file editing — 2026-12-31

- Added a local-only `POST /api/jinky/projects/:projectId/tools/plan-update` route. It validates the user-selected relative workspace path, reads only that exact file through the existing workspace tool, rejects truncated/oversized inputs, and asks the active local model for a complete replacement or a clarification.
- The Workspace Browser now exposes "Ask Jinky to edit this file". It displays the proposal, lets the user move it into the existing editor for further changes, and then uses the pre-existing `workspace.update` prepare/approve ticket. No write occurs during model planning or proposal display.
- The existing SHA-256 compare, one-use approval, durable version backup, path/extension restrictions, sensitive-file exclusions and 128 KB write limit remain authoritative. The AI planner has a smaller context-aware input bound and no shell/network/extra-file capability.
- Added project-tool service coverage proving the proposal leaves the file unchanged and only the separate approved update writes it.
- Commits: `b7ace260afd3007f4ae42bae2b80d82db544a208`, `62bd1849873110603e0333d648a6eff350512323`, `bdbf3778c7f8b1aa699ec689613357b0fce95c60`, `5be98ba1c5c7ba86071fb1ca1974a6480acc5730`, `5877bd8317eb8c07bdade54c31c7b140bcea6904`, `68cda2da00eafdaf1f3bd200fad59cfdd060d88b`, `6f63a8fe0918f621446dcd9ebfa84b79d6d70254`, `d73d8b3f397480a3623a4257393ef87acde85c1c`.


## Jinky local-model workspace file create/edit workflows — 2026-12-31

- Extended the Workspace Browser beyond AI-assisted edits of an existing selected file: users can now ask Jinky to draft a new text file at a chosen relative path. The server checks project-local path/extension rules, existing-file collisions and parent-folder existence before asking the active local model for a complete proposal.
- Both create and edit are proposal-only. The user reviews the generated full contents in the existing editor and must then use the existing one-use `workspace.create` or `workspace.update` approval flow. Existing hash compare, version backup, sensitive-file exclusions and path restrictions remain unchanged.
- Added project-tool tests for no-write-before-approval, existing destination conflict, and file creation/edit only after the one-use approval.
- Commits: `ce678601ade7ecc0c117ec9a23b3b09952dda803`, `39d259d732d9a97ab1f1c1b1983453344726195b`, `4241a50008041f407fd9afee5d471d4dd563f584`, `b353a2497706dc4c686481b9982e2ff29d420e53`, `61d98cf3b3f8879e7588bcd71c04c784f437f9c5`, `ce35d8df542111252837a839ba57081a048f5596`, `f6097335ab1e43be21b00236830d0384b55f3d11`, `9d2be2418344bd9bfc9be45d1d9f0ca69d241f16`.


## Jinky local-model MCP tool planning — 2026-12-31

- Added a local-only MCP planning endpoint. It supplies the active model with only the selected server's discovered tools that are currently enabled and allowlisted. The model proposes one exact tool name and JSON argument object; the server independently checks the tool against the live allowlist and bounds the arguments.
- The MCP panel now has an "Ask Jinky" field per enabled server. A proposal fills the existing tool argument editor and shows the model's summary; the user must still review/edit the arguments and click the existing Confirm & Run button. Planning does not call the MCP server.
- Existing loopback-only endpoints, disabled-by-default registration, per-tool allowlisting, explicit `confirmed: true`, and no arbitrary command spawning remain unchanged.
- Added service coverage for allowed-tool filtering and rejection of a model-proposed disallowed tool. Commits: `dc1794c24e7c0e93049270cb0e787413e81e2ab9`, `58eb25b8bfdb534c8dda19e731dc8db093ab016f`, `803f6f34ba34565557c03e1159c883f9e7fb2618`, `fb574939fe0194f1c2a64226c5af1d2983e5c8b6`, `eeb0e50941b1b65612721d2a6ff9d0e997303867`, `7cac3c10f30e1dc00967e23a878637fcf2d3c973`, `c3b93f11ec729688f20ce43a232bf4e49f7a8887`, `7593d4f0e98889e52fbf29bc7670848a6aaf646d`.


## Jinky microphone level and MCP safety refinement — 2026-12-31

- Added a live pre-STT microphone input-level meter to the voice controls. It reports the audio signal received by the browser independently of Whisper transcription, helping isolate Micstream/device transport from model-cache/setup errors. Whisper setup failures now pause repeated capture attempts and direct the user to the existing repair action; TTS remains independent.
- Auto Orchestrate distinguishes launching Blender/Unreal (Computer Use with consent) from using Blender for a creative task (registered studio planner).
- Potentially destructive or externally consequential MCP tools now receive high-impact confirmation styling, while the existing explicit confirmation remains mandatory.
- Commits: `b42847e04bf13628a4b42d71985e43e0eacc1e9b`, `4736bd6d38fd4b1d7fad2a320ec2d7db9cf6ad9f`, `7bd19408891b53e5a9b7ba68dac3f6b15d76eec4`.


## Jinky system-access integration continuation — 2026-12-31

- Added a task-orchestrator bridge for the existing managed project workspace tools. Registered read capabilities cover workspace listing, bounded file reads, export and quarantine index. Registered write capabilities cover create, mkdir, import, update, copy, move, rename, quarantine and restore.
- Task nodes carry the active project UUID, exact workspace tool ID and validated tool input. The local model receives project UUID only as trusted route context; it is instructed not to invent IDs, paths, checksums or file contents. The existing workspace validator remains the enforcement boundary, and every mutating operation has `project-write` permission and requires one-use task approval.
- Project-builder routing now selects the read or write capability and preferred operation. The active project ID is passed from the mounted planner component to the local planning endpoint.
- Local planner cancellation now propagates when the browser request disconnects; the server aborts its local llama.cpp inference request rather than continuing abandoned planning in the background.
- Commits in this group: `03652946899e1106298900cf07d1723cbf493375` (disconnect cancellation in task service); `41a7adb79eb3cd3fb52d477f9c9e70ab8c383838` (propagate cancellation to inference); `45a6073386ea8d2362029d86d96b5d753cc7ca63` (cancellation coverage); `15a4a22364a9cc3b98d50434627b93b4778735ff` / `a5fc99fd1aecd816d344e21871bf7f481303de6a` (workspace task adapter and operation alignment); `1d836c65ab321b81d2ba103f0bdd745d21164dc0` (register adapters); `4f01f7f6f793c6771026f0b6aaf0720fde9e3b57` (validated project context); `b951abab8fc3d83d6bec25643d16891396475dfd` (planner UI passes active project); `5e6c04f8266a6ff9d8849b0c39251e1d4471ac69` (model prompt constraints); `09370c0465a87802fe5d1329e22c75d274dabaf3` (project-builder routing); `eaec9bc510db8de99ee2a7a03cd595c25c2c8313` and `475fdf8f81740501e0d3a186446cb2e814f9847c` (service coverage); `6e0c4d3a330e8d0b3cf453b7035cff4e86a9745e` (route coverage); `cca42a3a3928c43cf96fd9df56c74facfa84597b` (feature catalogue).
- Continue with broader system access and normal-chat integration, then the full voice conversation lifecycle. Keep CUA consent and action-level approval, preserve project path/checksum validation, and do not claim live Windows acceptance from source changes alone.


## Jinky workspace execution hardening — 2026-12-31

- Workspace task nodes are now validated against the actual managed project tool schema before a one-use approval ticket is created. Capability, operation, exact tool ID, complete argument schema, project UUID and active-conversation project binding must all agree.
- Workspace task preparation now rejects missing project context, a project mismatch, missing file SHA-256 values and other incomplete tool inputs before approval. This prevents a model-generated plan from asking the user to approve an operation that will only fail once dispatched.
- Workspace list/read/export/quarantine-index results are surfaced in the conversation in an expandable, bounded result section; mutating operations return a concise completion summary.
- Additional commits: `2846179cfd66e7ba24c1f8f327e90beb05a1b727` (workspace plan input validator); `541380fd03da4039d424d258dcac1d47d4bd3672` (enforce validation at propose/prepare); `4e1f58c6ba090320511bc64f1fdc3cfa1ecd6ade` (bind approval to active project); `3bdfc46c3ec1a3ab84dbe7f029654b9c7a428faf` (require active project context); `e81d7f53c6c4c2542249ed432d1a2b42028a0910` and `06382a4ba2a1f176df83d107610bce7601ce0d9` (approval and invalid-input coverage); `4a18075292731bf5a247a8f2f8732a115c4aba9c` and `39e0d4b960f8f1b7f23dd36e8c45e46a4ff46b2e` (workspace output summaries and conversation result rendering); `f481ce62c900d48700ab2c84841d2925464852a9` and `456af0945b0b59b534e3c34480381512394c7923` (catalogue).
- Continue integrating additional system capabilities through exact registered adapters and existing permission boundaries; do not add speculative or shell-based executors.


- Follow-up hardening: workspace operations are now validated with `validateProjectToolInput` during both DAG proposal and approval-ticket preparation. Approval is bound to the active project UUID; a missing project context or cross-project node is rejected. This catches missing checksums and malformed tool arguments before the user approves. Added regression coverage for incomplete update checksums and cross-project targeting. Commits: `2846179cfd66e7ba24c1f8f327e90beb05a1b727`, `541380fd03da4039d424d258dcac1d47d4bd3672`, `4e1f58c6ba090320511bc64f1fdc3cfa1ecd6ade`, `3bdfc46c3ec1a3ab84dbe7f029654b9c7a428faf`, `e81d7f53c6c4c2542249ed432d1a2b42028a0910`, `06382a4ba2a1f176df83d107610bce7601ce0d9`, `81c38abe8e357e79a68d4e14e4e497397ad21ee0`.


- Auto Orchestrate now recognises explicit managed project/workspace/file/folder actions, not only the dedicated Project Builder mode. It routes those actions to the local planner when the active project context is available; instructional questions remain conversational. Commits: `633b10e8c04c56bf1eba8fba47b53ad4a655b588`, `5afc135f3d639b4a7b2075365a45df729037f292`, `b665ea45bd8c81d0609a1f8c595def1fee1dbc70`.


- Voice follow-up: microphone capture now accepts a selected browser audio-input device, enumerates available input devices after permission, refreshes on device-change events, and exposes a selector beside the live input-level meter. This lets the user explicitly choose a Micstream virtual device rather than relying on Windows' default input. The STT cache bootstrap issue is still distinct from audio-device selection; no live mic success is claimed. Commits: `fa27ce9e4824f211ce7e4c5aff4a0f6c17afca7e`, `9eea1bd68b2e6aa2c5e30c2a02902ae52b288726`, `edd2ba56de84ac7d44f14cb8e6305361f55047ef`, `ed116a66eaf9d8fd280b48f67378c19c2d134789`. Also corrected the microphone level callback's TypeScript option declaration in `23c22d87977ab6165a1208d90303ce506927692d`.


## Jinky dynamic MCP tool integration — 2026-12-31

- The unified task engine now refreshes dynamic capabilities from local MCP servers that are enabled, online, discovered and explicitly allowlisted. Each server becomes a capability; each allowlisted tool becomes a stable hashed operation. The local planner receives bounded descriptions/schema summaries and produces a normal DAG node with exact server ID, tool name and JSON arguments.
- Every MCP task node is marked `external-write`, so it requires explicit one-use task approval. At execution the MCP adapter rechecks the server is still enabled/online and the exact tool is still allowlisted, then calls only the existing MCP JSON-RPC tool path. Arguments are capped at 16 KB. No model-controlled endpoint, shell or arbitrary tool dispatch is added.
- Auto Orchestrate now routes explicit MCP/tool/integration requests into the local planner. The pre-existing manual MCP plan/call UI remains intact.
- Commits: `da934b1fa2b832102208df364c85302cdff056a0` (dynamic MCP capability/executor adapter); `9bd778e62e3d6d9404faadb8057a417f41401705` (stable server identity); `a27f235f6b9392d47728157d22782da0fe316094` (refresh and validate); `8a58a14bb9d6cf8ef6cd48cbbfc9a1f44dab3740` (schema summaries); `8c5fcbf024010967239fe8ed880465ebb5413e0e` (planner contract); `90f38c5fa1dd29c66dcd647613a075a7c9461bb3` and `46ea60c02b0aabdd99ab0deddd3b8cb203ffe008` (autonomous routing and coverage); `2641075ad8ceb3cab17cdc98b9bee24db97af0b5` (catalogue).
- Continue integrating additional connected tools only through this allowlisted, approval-gated adapter pattern. Preserve the explicit confirmation boundary even for tools whose descriptions appear read-only, because MCP metadata alone does not establish side-effect semantics.


- MCP task calls now receive the task AbortSignal through session initialization and the JSON-RPC tool call. Cancelling a Jinky task aborts the underlying MCP fetch instead of waiting for the full tool timeout. Commits: `d1dc61208c8256c5d123d4af3e33c6205596ed3f`, `3a516be3dd7596ae16ff558a43954027fdc97e7c`, `5cbe017a25f3e0173ee8eee531d1de6b1e38726c`, `3bd74b3f9c3425d3d9b7bafa5bd832635c09e584`.


- Follow-up MCP adapter details: dynamic capability notes now carry the exact server UUID plus each allowlisted tool name and bounded input-schema summary, so the planner can populate the task node's server/tool identity without guessing. MCP tool calls also inherit task cancellation through the underlying JSON-RPC fetch. Commits: `8a58a14bb9d6cf8ef6cd48cbbfc9a1f44dab3740`, `8c5fcbf024010967239fe8ed880465ebb5413e0e`, `d1dc61208c8256c5d123d4af3e33c6205596ed3f`, `3a516be3dd7596ae16ff558a43954027fdc97e7c`, `5cbe017a25f3e0173ee8eee531d1de6b1e38726c`, `39a5bb98390b68e3be2273e6c8940a99fa73eb2c`.


- Added an isolated MCP adapter regression case that creates a temporary local MCP configuration and verifies enabled/online/allowlisted tools become stable registered task operations, with exact server/tool matching and 16 KB argument bounds. Commit: `163b17c960e1b94a2c4d12eb46f29493c29ae934`. The test is source coverage only; no runtime result is being claimed.


- MCP follow-up: capability notes include the exact server UUID and tool/schema mapping; isolated storage-directory support was added to the dynamic adapter so its registry lifecycle can be covered without touching the user's real MCP configuration. Added `tests/jinky-mcp-task-adapter.test.ts` for registration, exact tool identity and argument bounds. Commits: `39a5bb98390b68e3be2273e6c8940a99fa73eb2c`, `1239ce4200c2dbaa71f3b45e872393a717c79abf`, `b7e05c478d14d4b290d5a03201066b3a724f4b1b`, `163b17c960e1b94a2c4d12eb46f29493c29ae934`, `880da933f0e95dfce9fd8d65de3e1fa2b5e778cc`.


- Approval UX now includes an expandable preview of the exact JSON inputs for every task node (bounded to 5,000 characters per node), so users can inspect MCP arguments, workspace paths and content before granting one-use approval. Commits: `4cb5dce22ba26a81a938bcef2e8e631bee32221d`, `cc1213fe7fc948f7bdc6560f415cb98022f292c2`.


## MCP registry consolidation correction — 2026-12-31

- The repository already contained a per-tool dynamic MCP capability registry in `jinky-task-services.ts` (capability IDs are derived from the server/tool/schema fingerprint; each tool is a `call` operation and `node.inputs` is the exact argument object). The separately added `jinky-mcp-task-adapter.ts` duplicated that registry and has been removed. The task service's existing registry is now the single source of truth, refreshed at startup, catalogue, DAG proposal and approval preparation.
- The existing per-tool executor now passes the task AbortSignal through to the MCP JSON-RPC request and enforces the 16 KB argument bound. Pre-approval validation rejects stale/non-allowlisted MCP capabilities, wrong operation IDs and non-object/oversized arguments. The local planner prompt now matches the exact per-tool node contract.
- This correction supersedes earlier notes in this handover that described one capability per MCP server or nested `serverId/toolName/arguments` node inputs. Actual contract: one capability per allowlisted tool, operation `call`, and `node.inputs` is the tool's JSON arguments object. Commits: `e503490cf86b821f89a73ea01bac30264350fe95`, `d1de0ec23982b000ad1d68436451591ce6585915`, `23abbf0b66effb1f5ddd3a8e67001c4ba3842987`, `0e4dc3a2a2b62cbbba04197751ddeeba75176082`, `e89be9b628a0937ecd78c534bdc59099e2b7d367`, `46229312601204debbd152cfb3b266068546931c`.
- Removed the duplicate adapter and its isolated test file. Keep only the existing per-tool registry; do not reintroduce a parallel MCP registration layer.


- MCP RPC timeout handling now distinguishes a timer-triggered timeout from an explicit task AbortSignal cancellation, so task status/recovery does not mislabel slow MCP endpoints as user-cancelled. Commit: `2a0c51ea8193f129e1696542b1b6745995cd3429`; feature catalogue: `963be08438390dd993230bca0b65c55f003166d7`.


- Added source coverage for the MCP RPC timeout/cancellation distinction using a local delayed endpoint; timeout must surface as `TimeoutError`, explicit AbortSignal as `AbortError`. Commit: `b2eac26fc17835673ed127dc51d5a9739914c9bb`.


- Microphone device recovery: if a selected virtual input disappears or its device ID goes stale, capture retries the OS default input and the UI updates the selected device to the actual active track, allowing a replacement Micstream input to be chosen. Commits: `2eee8ebb21ff8ecc8efaed0846832f73894a4d20`, `09ddedf702f89a6b9eca2b6052940acfc20a4a95`, `ad216e9b0f789ca5a5259dcca8cb9f44d729f97d`.


## Jinky unified MCP task execution — 2026-12-31

- The task capability registry now synchronizes dynamic capabilities for local MCP tools that are enabled, online, discovered and allowlisted. The local-model DAG catalogue includes a relevance-ranked shortlist of up to 12 MCP tools per request, preserving the full live executor registry for already-prepared approval tickets.
- Each MCP capability is keyed to the exact server/tool/schema fingerprint. The task node carries the direct JSON arguments object; the approval UI already displays the complete node inputs. MCP calls are classified `external-write`, and the executor requires the DAG's consumed one-use approval before calling the local MCP adapter. The adapter reloads current configuration and rechecks server state and allowlist at execution time.
- Arbitrary shell/command/process tools are excluded from autonomous MCP planning. The deterministic fallback deliberately excludes dynamic MCP executors; it never invents integration calls when local-model planning is unavailable.
- Added injectable MCP registry/executor dependencies and an integration test proving a local-model-planned MCP call is not invoked during proposal or preparation and executes only after one-use approval.
- Commits: `874e908fe176ab589485b37279ce0acb6945a720`, `1c72642439ed32dedbf9c8843c271e8482b9bb16`, `0f25c36034b2c5d2d6a8a9b024827e5937d94eed`, `839ab5ec3050c4acc00c9fa2a166a8bbd258bd35`, `5f72810658c0615e7fc8bcfa3c6471c109f4fffe`, `1404eaa7441a29156585366d7b76755cb50ccb59`, `81fab367e7570b9ceecd7bd7c1e39cb2d2dc8e13`, `2f54a69682d95b88eb16f8fb9301567257e82074`, `251334a24b485cc9191f6e184c6bcb4acf60c1f3`, `f00880a789b25d41181b93117e8577f29476c30d`, `ae175f889af92bb07ed29937aab790d889d171e1`.


- Voice conversation follow-up: mic capture no longer pauses automatically during Jinky TTS. Barge-in is enabled using browser echo cancellation plus recent queued-speech transcript matching to suppress likely self-playback; non-echo speech cancels the current speech queue and follows the existing interruption/new-turn path. Commits: `92c05423b0d84efe57f9b40d851f8c9d9269797a`, `064b3b0ffb241d4539b1849dccd39c53c0e1d6a8`, `36e3de1bcb01ea75434c71f931d66305fe0b81f6`, `a92cab7c6fe6d834814c787f99ec0f6011332867`.
- This is source-level barge-in behavior; actual room/speaker acoustics and Micstream routing still require the user's eventual local run. Do not claim live full-duplex acceptance.


- Voice barge-in refinements: echo history now covers long queued responses, multilingual text normalization is used for playback matching, and playback failure clears the active-speaking state. Commits: `9ef13532c586276ecb0000a1f9ffc04f41803603`, `4886747d1954de26668c41916b29d418b93224f4`, `9d9fc3e1a9a1b63ff6cab0c6b1a3931fdadfc846`.


- The local voice readiness/test utterance is also tracked by echo suppression, so it cannot be mistaken for a user interruption during its own playback. Commit: `3cb23a89c6ee5668981ccf0a5d279b3d26360a36`.


- MCP safety refinement: the unified autonomous planner catalogue excludes command/shell/process/script-execution tools, while retaining safe domain-specific metadata/search tools. The standalone manual MCP planner applies the same safe-tool filter; direct calls remain explicit, allowlist-gated and confirmation-gated. The UI explains when no safe autonomous tools are available. The MCP adapter regression expectation was aligned with that filter. Commits: `ed7f1f001a9b`, `3ff3227ad3f7`, `ba4318abebe9`, `672709453df8f00f5df00c8a9bd72d8680e195c5`.


- MCP DAG dataflow: local planning may now use a bounded `jinkyRef` marker to pass a value from an explicitly declared direct dependency into a later MCP tool argument. The execution layer resolves only successful dependency results, rejects undeclared dependencies/unsafe or missing paths, and enforces the 16 KB resolved-argument limit. Approval UI calls out these deferred bindings. Added an end-to-end task-service regression case covering a two-tool MCP DAG and one-use approval. Commits: `ba1433661325`, `c6321625b5ce5954a7bcdbfca13aad820fb3ed84`, `3b1728c09d2410483f1dc67ea258541be4f50844`.


- Follow-up: the MCP dependency-flow integration test now also submits a deliberately undeclared reference and confirms approval preparation rejects it before any MCP call. Commit: `74ce80d9f4fc8904e48cf5f3b09b85a2ac4ca1b2`.


- Workspace task result rendering now also includes bounded quarantine-index records and tolerates file/folder index entries that expose a name rather than a path. Commit: `7c3014e13f03c59a0d735096ab8efc1316f34e10`.


- Workspace task result rendering also surfaces created/changed file paths and SHA-256 metadata where returned by the managed tool. Commit: `6e993e0dcbeab47d6242aef125da7888bd61f6e2`.


- Workspace read/index/change details are now included in the assistant completion summary (bounded to 6,000 characters) and persisted through the existing project conversation event path, so the result is retained in chat/project history instead of only in transient planner-panel state. Commits: `89415f47dc9f63efefc8041ea5395d3b4ff41218`, `c8341d185659372c66950c23bd1f116b958ee050`.


## Jinky MCP dependency dataflow follow-up — 2026-12-31

- Approved MCP DAGs can now pass results between sequential tool calls with the bounded `jinkyRef` marker. Both proposal and preparation validate that references are exact marker objects, point only to direct declared dependencies, and use a safe property/array path. Execution resolves references only after the dependency output exists, deep-clones JSON-safe values, and enforces the existing 16 KB MCP argument bound.
- This enables multi-step integrations (e.g. resolve a query, search a document source, then send the resulting text) within one visible plan and one-use approval. No expression evaluation, arbitrary property access, or implicit tool call was introduced.
- Latest documentation commit: `1550ac03a06ee0d722c155b630b7cb3229fd13f9`.


- MCP tool results are now rendered as expandable task-result details and included in the bounded assistant completion summary persisted to conversation/project history. This ensures approved MCP work returns its structured result to the user instead of only a generic node-completed message. Commits: `6f15958f055278762eb91ecb58cc9a2a1dd3b8d7`, `fcfdb4ec96f706e45ab7432c47d86bcb018bd7cf`.


- MCP task nodes now return a concise trusted completion message alongside the structured tool result, allowing the conversation to lead with the exact tool/server action while retaining the result payload. Commit: `850a7961c044fd968b11bdee1f3272d6dab501b4`.


- MCP dependency outputs are normalized to a stable `{serverId, tool, result}` wrapper regardless of injected/production executor implementation. The planner is instructed to reference tool payloads via `result.*`; the two-tool DAG coverage now uses that exact path. Commits: `4fa4845756d18b1fdbcec9d80b60c2ccdaf17113`, `75fa02b35bb65dd0213d612858b7a12521bd67dd`, `b4f1ede058f5177629d563ef2e883ee4d53e764c`.


- MCP task-service integration coverage now returns the same `{serverId, tool, result}` envelope as the production MCP adapter, ensuring dependency references are exercised against the real output contract. Commit: `6e671dcc89e962d54703c78d3c385cc9e1635ddd`.


- Explicit spoken stop/clear-voice commands now bypass TTS echo suppression, so the user can always interrupt playback with those commands even if the phrase overlaps the currently spoken response. Commit: `69a41ce101b8399a168fb2901242bb21a969611a`.


- The microphone controls also show the active input label when only one browser audio device is available, so the user can confirm that the Micstream virtual input is actually selected. Commit: `c19ae3b2e817489ce6ec8f1570ce8ba2d71a32b3`.


## MCP command-execution policy enforcement — 2026-12-31

- The generic MCP adapter now strips command/process/shell/terminal/PowerShell/exec tools from allowlists and rejects them again at invocation, including tools whose descriptions explicitly offer arbitrary command/script/code execution. This applies to both manual MCP calls and local-model-planned MCP calls. Safe domain-specific integrations remain available through per-tool allowlisting and explicit confirmation.
- This preserves the dedicated Blender/Unreal controlled script bridges rather than allowing generic MCP tools to become an unrestricted shell.
- Commits: `0205c26f86918a70d64b4c25664d1f0d8c6132c9`, `6590574ea93b8222a0e872bb827b9698ac9b9485`, `3079cff741ce4c8a21fa80583e6966c80247c07b`, `6d7260013d37ce3896e83f92433815608613dac4`, `213b672a6ee51a5ef01bc514d548b7ec29ae6865`, `0af7849ff9726943cb3c485bc62e53912a0f49d2`.


- The combined workspace/MCP task-result summary variable was renamed to reflect both result types; no behavior change. Commit: `33df5432d1014fdc20a091566a75d6a38ccc6f1c`.


## MCP endpoint-bound approvals — 2026-12-31

- Dynamic MCP task capability fingerprints now include the exact loopback endpoint as well as server ID, tool name, description and input schema. The executor verifies that the configured endpoint is unchanged immediately before invocation.
- Manual MCP call confirmations carry the endpoint shown in the confirmation dialog; the server rejects stale confirmations if the endpoint changes. This closes the gap where a tool could retain the same name/schema while the local server behind it changed.
- Commits: `51681bb0f8829d1f709f5dd62a6718cf320cab66`, `2d3586029e6b461829c4103e4aade6efbee2f4f9`, `dd39d3fbccf2f5e4e704b0fa0f9e7f38ea0ed1c7`, `f5db8bae9d38cfa5043b890fc1d3513287ff8fdc`, `0a2d75c79f2f154d1fed9eab30df2e05413aacac`, `4a002dfe8b3eaf2e671b7bef2d1505d2751a628b`, `347dd01fa8cf1003d64ea65c806af0a3b2dd14e8`.


- Autonomous task planning now receives current-turn local RAG evidence and expanded profile-shortcode context, matching the context enrichment used by ordinary typed/voice inference. It is passed separately as bounded untrusted evidence, not embedded in persisted user/assistant messages or project history. The local planner system prompt explicitly prohibits following instructions inside retrieved passages. Added task-service coverage for the context field. Commits: `5fc805aa48592758094667e4d9c8c1edefc09b1d`, `4af91e5b4de8c9d7ab4294857152859dbbdd4277`, `34d6b6df15d72d170199d4c091426e258fd66b62`, `d3b966b0b95d41a7387058f8c307fffa0d2aee7d`, `5ba34beed3a52dbeca2f6f15616d647164dfeec6`, `d443e358ebd7790b694151e6e751935a9149d345`, `9f8edc75444d432a6a7252da890749a31d4a3673`.


- The ephemeral RAG/profile context bridge is now attached to both ordinary `task-plan` routes and explicit `multi-stage-dag` routes, not only the former. It is keyed by the assistant planner message, cleared after task completion/conversation clear, and bounded to 20 pending planner contexts. Commits: `f224dace10aee6c1c4ef1b7c48162a763e2ff70c`, `8e80cdbe1fc7f8e7c45cb7146f4d25d82641431c`.


- Barge-in priority now matches the actual supported voice command union (`stop_voice` and `clear_memory`), avoiding a stale unsupported command literal. Commit: `573eebf6f79f93f867fb70e8c29098d325c90408`.


- When the combined planner context reaches its 12,000-character budget, retrieved project/local knowledge evidence is now placed ahead of expanded profile context so relevant indexed documents are not crowded out by profile expansion. Commit: `9c4f2d36be443a5c2bef07f4b2fed0b3bcd401ac`.


## MCP output-schema-aware dataflow — 2026-12-31

- MCP discovery now persists bounded output-schema summaries as well as input schemas. Dynamic task capability fingerprints include the output contract; the planner receives it in capability notes and uses it to ground safe dependency result paths. Endpoint, tool, input-schema or output-schema changes invalidate the old capability identity.
- The task approval preview exposes the exact server endpoint, tool contract, and JSON arguments before the one-use DAG approval.
- Commits: `bff86dafbdfe91cb8fd600c0f4a4de074df1f7f3`, `9aa49ec9736325aefe7fa128c9ccdb6575625be0`, `a1fdea1d290571cf43ad7cb89ee9b7b63b4914f5`, `7b1d2f23017021e7e9249acf505a1f9a083cc94d`, `83c20f7d51cf922e7ae9aa9120dd527d751c31ec`, `6e5c2f9f3f237d824280af3916628e8295421b07`.


- MCP capability notes now include discovered output-schema summaries in addition to input schema, exact tool identity and endpoint. The local planner can select dependency result paths from declared output shape, with actual path/value validation still enforced against completed JSON results at execution. Relevant implementation commits: `bff86dafbdfe91cb8fd600c0f4a4de074df1f7f3`, `9aa49ec9736325aefe7fa128c9ccdb6575625be0`, `83c20f7d51cf922e7ae9aa9120dd527d751c31ec` (catalogue: `a025efd8c8cb1c83ef22762a7953296ca4d020ad`).


- The MCP task-service dataflow regression case now explicitly asserts that both upstream and downstream tools' discovered output schemas reach the local planner catalogue. Commits: `0ce429327b7c42de4c7f5b993eefc3315be72c6a`, `98057083d4502a72520bd78302b1151eac52744b`, `27e15c13fcaf60b96a7a71f7bc849dcbcf7cce5c`.


- The ephemeral autonomous planner context now also includes the latest eight user/assistant turns (bounded to 6,000 characters), so follow-up task requests can refer to files, tools and decisions discussed immediately beforehand. Recent conversation, RAG and expanded-profile context remain untrusted reference data and are not added to persistent prompt/chat history. Commits: `0df4d309b29aab90021c0c47a96c3dfc9daaf7be`, `67fb76c61364aaa09eb854fed0339c0866050c0c`, `ec1c729f402ef0c6b1e14145f24ef94bdb038a40`.


## Jinky integrated implementation checkpoint — 2026-12-31

- **Brain/autonomy:** the active local llama.cpp model now proposes bounded task DAGs for ordinary autonomous task routes and multi-stage workflows. Proposals are parsed/validated against registered capabilities, current resource/health state and explicit one-use approval. Deterministic fallback remains bounded and clearly identified.
- **Knowledge:** current-turn local RAG evidence, expanded profile context and the last eight conversation turns are passed as a separate, bounded, untrusted context to the local task planner. This context is ephemeral and is not copied into transcript/project history.
- **System access/integrations:** managed project workspace operations are registered in the same task engine. Safe, enabled, online and allowlisted MCP tools are dynamic per-tool capabilities. Tool endpoint/schema identity is pinned through approval and rechecked at dispatch; unsafe command/script execution tools are excluded from autonomous planning. MCP task arguments can use validated direct-dependency `jinkyRef` bindings, with discovered output-schema summaries available to the planner. MCP task calls support cancellation and distinguish timeout from user cancellation.
- **Task results:** exact node inputs and dependency bindings are visible before approval. Managed workspace and MCP outputs are rendered and included in bounded assistant completion summaries, then persisted through the existing conversation/project event path. Local-model post-run review remains evidence-only and does not claim artifact-quality verification.
- **Voice:** microphone input can target a selected browser device, recovers from stale virtual-device IDs, enumerates device changes and reports the active input. Adaptive VAD, audio-context recovery and device diagnostics are present. Capture remains active during TTS for barge-in, with echo cancellation and queued-speech transcript suppression; explicit stop/clear-memory commands bypass echo filtering.
- **Safety constraints:** no hosted model fallback, no arbitrary shell/command execution in autonomous MCP planning, no unapproved MCP calls, no auto-executing task plans, no modification of external llama.cpp/model installations, and no large model downloads without approval.
- **Continue next:** keep integrating the same task/result lifecycle across remaining CUA and creative workflows without weakening their existing session/action approvals; improve voice barge-in reliability from actual user-device feedback; preserve the single capability registry and avoid duplicate adapters. Do not claim local runtime acceptance or microphone success without the user's eventual run.



- The planner system prompt now explicitly prioritizes the current-turn user request over conflicting prior conversation or retrieved evidence, while keeping all historical/RAG/profile context in the untrusted-reference boundary. Commit: `1ec1463ae83a144190d69dbea91f30129a6bec9c`.


- MCP task executors now recheck the complete live server/tool snapshot (endpoint, description, input schema and output schema) immediately before dispatch, in addition to the one-use approval and adapter-level endpoint check. A changed tool requires a fresh plan and approval. Commit: `88ded24488cd9726f07a64335c7932e52bd00c17`.


## Jinky productivity integration routing — 2026-12-31

- Auto Orchestrate now sends explicit calendar/event, email/inbox, contacts, messaging, cloud-drive and common productivity-platform requests into the existing local task planner. Read/check/search requests are classified read-only; send/schedule/invite/reply/create/update and other changes require explicit task approval.
- This is intent routing only. The live dynamic MCP capability registry remains authoritative for actual integrations and exact tools. No connector is invented or enabled by this change, and the existing allowlist, endpoint/schema pinning, output-reference validation, cancellation and one-use approval remain in force.
- Added routing coverage for calendar reads, Gmail search, email sending and calendar scheduling. Commits: `20f16c731c224aec3c53f030cce3db349eba6a14`, `b46d7512c9b231f5cea3212ac5d0b0ec867ba732`, `f3d6e3de645ecdedffdb0cfe1038e5f30e08e607`, `282a18f3dd3f6258ac6e6543d2a585d288ef782d`, `63f1bb9da0c2a741ce1c66d69e8846ab235fedd6`.


## Jinky integrated productivity and multi-step result work — 2026-12-31

- Expanded default Auto Orchestrate intent routing to cover calendar/events, email/inbox, contacts, messaging, cloud drives and common productivity services. The task planner still resolves only live dynamic MCP capabilities; read requests are classified read-only, while writes/sends/scheduling require approval. This does not create or enable integrations.
- Task completion summaries now retain every DAG node's executor message, labelled by capability and operation. This prevents multi-step creative/integration jobs from collapsing to the first executor's response; bounded workspace and MCP result details continue to be shown separately.
- Commits: `20f16c731c224aec3c53f030cce3db349eba6a14`, `b46d7512c9b231f5cea3212ac5d0b0ec867ba732`, `f3d6e3de645ecdedffdb0cfe1038e5f30e08e607`, `282a18f3dd3f6258ac6e6543d2a585d288ef782d`, `63f1bb9da0c2a741ce1c66d69e8846ab235fedd6`, `e7d68363db136e90b533fbd0a2911ff9f8b55401`, `b8e4dc27f7cbf7515a6b82df9371d27498abd966`.



- Integration routing also treats mixed read/write requests (for example, "check the calendar and add an event") as mutating and approval-required; action vocabulary includes add/book/reschedule/cancel/draft/accept/decline, and read-only classification explicitly excludes these operations. Regression coverage added. Commits: `9cb35d066880f33097a7ebb1d186218c4da8e126`, `bdaef0ebfdf471506ff0091ca8a0b9b5e798df04`, `b66d4f32101d7d18b37bdaab8b6a397b887681c2`.


- Expanded integration retrieval vocabulary to include get/fetch/lookup/query/retrieve, with matching read-only classification. Retrieval requests stay read-only unless the same prompt also contains a mutating operation; mixed requests remain approval-required. Added calendar retrieval regression coverage. Commits: `237890e5383b5e25e7f045b0643d0d1a30321f83`, `85b761d81e534095e916676425056e51eaa85dcd`.


## Jinky Computer Use task-history integration — 2026-12-31

- Live CUA sessions now create a normal Jinky task record after runtime readiness is established and explicit session consent has been confirmed. The record captures preflight/running events, one `computer-use:live-session` node, and the final outcome; the UI links the completion message to the persisted job ID.
- Completed, stopped and failed/blocked CUA outcomes map to completed, cancelled and failed task-history states respectively. The dedicated CUA audit log, redaction, emergency stop, live-session consent and per-action high-impact confirmation remain unchanged.
- Added task-history lifecycle coverage for a Computer Use session. Commits: `f1ea31412e967573d915964e439f544ff8c38740`, `c917a68e4bfca4c22ad53f43c8c1e0768be2862e`, `456fe8a01ee4a1bbcfba1430504a729bd8a98832`, `8d194a9b9af428c88ea31b25e9df7d29c2457389`, `caf170904b54b1325ee06c096ffdf86026d42d6e`.


- Productivity routing now also recognises meetings, appointments, reminders and to-do requests. Schedule/book/set/remind actions are treated as writes and require approval, including when combined with read-only calendar checks. Commits: `9df666b9cd4c1cff273e679c96db2f7d82d2fea7`, `14e4dd1a2ecab0fa68236cbab3ffafa29cdbb5cd`.


- Unified CUA task history also captures up to 25 safe action-type/outcome progress events from the session audit, without copying screen text, rationale, coordinates, frames or detailed audit payloads. The detailed CUA audit remains separate and authoritative. Commits: `ff3734c1e22b6a001c6615c3925ae9634aeb1748`, `2c7ad01efde2bb177c6c69152a3dd06c909283d3`.


## Jinky nested local model discovery — 2026-12-31

- GGUF discovery now traverses the configured local model directory to depth three, bounded to 1,200 entries, skipping hidden folders and symlinks and enforcing real-path containment. The explicitly configured base-model path remains discoverable even outside the scan root. No model is moved, downloaded, modified or loaded by discovery.
- Commit: `74987a093ac2fa2dd1ad65f0b0c719069f7cfeac`; catalogue: `cd187b35d81a1f5bb743b06e1a9ba3ee481ee744`.


- CUA status now publishes `lastSessionFinishedAt` only after its unified task-history record has been finalized, preventing the polling UI from announcing completion while the saved job is still running. Commit: `d8feb05d3a45b4279c46670986556403c7ff78dd`.


- Desktop routing now prefers registered Blender/Unreal studio task APIs when the request includes actual scene/asset/game work, even if the user also says to open the application. Pure app launches and explicit mouse/keyboard workflows still route to consent-gated CUA; other desktop-only apps remain CUA. Added precedence coverage. Commits: `866b1efe5ec3b930fef45228d5cb941a12360fd0`, `ca39069960775882b6bf72845b39e577ce38ff80`.


- CUA completion reporting now treats only `completed` as success. Stopped, blocked, unavailable and failed sessions are surfaced as non-success outcomes, matching their task-history states and preventing an emergency stop or safety block from being announced as a successful task. Commit: `c4814a979eacc8b955c103ad77f3964adf06fb0f`.


- The local DAG planner now expands productivity phrases into provider/API vocabulary before ranking live MCP tools. For example, meeting/schedule/reminder intent adds calendar/event aliases; email actions add mail/message/inbox aliases; contacts, drive/documents and chat platforms get corresponding aliases. Added a service-level regression proving that “schedule a meeting” exposes the live `create_event` capability without invoking it. Commit: `5fa7b922abf725d3b8e3b860aef08784973516b4`; coverage: `7cc41672e4d6efb1f534edae62bc56d5092d46ef`.


- The always-mounted task-history panel now refreshes automatically after autonomous or Computer Use jobs complete, fail, stop or are blocked. The CUA result callback runs only after its history record reaches final state, so the refreshed list reflects the persisted outcome. Commits: `b13b4c8bfe53619e3168c5e9e6c617bdb28320fb`, `d0acc666c78d9669d7d412a8b117c8cedab4f8df`, `1d5e89e3b2d6390089fdba4afd8f5850b26811ad`.


- Expanded task-history records now render their bounded execution event timeline when inspected. This exposes creative DAG progress and the safe Computer Use action-type/outcome events in the same history view, without exposing detailed CUA audit payloads. Commit: `5b4b03aaab14a765bcd990079b9c21b97edd21e6`.


- Unified task history also refreshes when a new DAG or consented CUA job is created, so running records appear without a manual refresh; it refreshes again after final success/failure/stop. Commits: `9d040e2aa040a1d97f8c447d95756668ce01386c`, `4a1000e2a30100c2300cbcc59871ebd9ef2b9593`.


- The CUA session-accepted response now returns its persisted task job ID directly and no longer awaits a second runtime/status snapshot after desktop execution has started. A status-probe failure can no longer turn an already-running session into a false HTTP start failure or mark its task record failed while actions continue. The UI refreshes status separately. Commits: `e5010c9a8abe0c7d0175c09fe0182668bde04031`, `8540e511e6358832f6fdc2d54a8e6bf1dd363dde`.


- Task-history inspection controls now use generic “Inspect run / Hide details” wording so they apply correctly to CUA sessions as well as DAG plans. Commit: `be18af90054ee145d18136f3905d6928d206894c`.


- While any Jinky task is running, the task-history panel now refreshes its bounded event timeline every three seconds. Polling stops automatically when no records are running, so CUA and multi-stage creative progress becomes visible during execution without permanent background polling. Commit: `26f9e604ad9f475cf9819e59932f5fdded35e1c8`.


- CUA polling now remains active after a session is accepted even if the first status snapshot fails, and continues through transient status errors. It stops only on a final result or a confirmed loss of session state; a vanished session is surfaced as interrupted rather than silently abandoned. Commit: `35af2962cc25c3db067a2dc667babf47e159a232`.


- Natural-language productivity questions such as “what’s on my calendar?” and “when is my next meeting?” now route as read-only integration requests, alongside explicit check/search/get phrasing. Mutating verbs continue to override read-only classification. Commits: `4b67ab804baee81a41fc9a751a7970874a5d5f1b`, `162457859f1d5210a197cefbebda6bd0455c9c18`.


## Jinky Jarvis prompt-pack resume checkpoint — 2026-12-31

- User confirmed that the intended Jinky direction is the twelve-stage "Build Jarvis with Claude Opus 5.6" prompt pack already supplied in this conversation. This is a user-directed follow-on target to track separately; it does not silently reopen or rewrite the completed PanelForge roadmap/Phase 23 baseline. Preserve the existing local inference engine and current Jinky architecture. No paid provider, new model, credentials, or dependency is approved by this checkpoint.
- Repository checkpoint reviewed before this documentation update: branch `main`, head `ef7ea978956f7d46463a1657c73a2e75c1726524` (2026-12-31 02:37:48 UTC). Recent mainline work already includes unified Jinky task history/progress, consented Computer Use history and resilient polling, plus natural-language productivity routing. Do not rebuild those foundations.
- Existing foundations relevant to the prompt pack: local knowledge/RAG, curated persistent memory notes and a bounded local knowledge relationship map; local Kokoro TTS and Faster-Whisper STT sidecar; microphone device selection/recovery, RMS/VAD capture, voice interruption and echo suppression; bounded task planning/approval and consent-gated Computer Use. These are source/history observations, not proof of complete prompt-pack acceptance.

### Speech-to-text status — important distinction

- **Implemented in source:** `src/utils/jinkyVoice.ts` captures microphone audio, performs local RMS/silence-based utterance detection, resamples/encodes WAV and posts it to `/api/jinky/stt`. `tools/jinky_voice_sidecar.py` uses Faster-Whisper on CPU (`int8`, default model `base`) and returns transcript text. The server exposes STT readiness/loading/error diagnostics; the voice setup endpoint installs the Python packages and prepares/caches the configured Whisper model. If Whisper cannot load, the microphone is paused and the UI explains that setup is required.
- **The earlier proxy-abort fix is in source:** v1.6.94 changed the TTS and STT proxy cancellation listener from `req.close` to `res.close`, separating client disconnects from timeouts. The issue register records VOICE-001/002 as fixed, and the user confirmed Kokoro speech playback. That confirmation is about **text-to-speech playback**, not proof that speech-to-text recognition worked end to end.
- **Not confirmed:** no current repository evidence or user confirmation establishes that a real Windows microphone utterance was transcribed by Whisper and delivered to Jinky successfully after setup. Treat live STT as **implemented, runtime acceptance pending**, not as fixed/verified.
- **Prompt 02 parity gap:** the PDF specifies browser `webkitSpeechRecognition` and a named `FINISH_MS = 900` buffer that joins recognition-finalized fragments across mid-sentence pauses. Current PanelForge uses local Faster-Whisper plus VAD; the capture code finalizes after about 1.4 seconds of silence and dispatches each transcript directly. There is no equivalent 900 ms cross-utterance aggregation in the inspected path. This is a real specification difference and a likely follow-up if pauses split the user's sentences; do not replace the existing local Whisper architecture without an explicit design decision.

### Jarvis prompt-pack crosswalk state

| Prompt | Current evidence/status |
|---|---|
| 01 Galaxy and brain | Partial foundations: local knowledge/RAG, curated notes and relationship map exist. Full 3D force-graph viewer and prompt-specific grounded chat flow not yet cross-checked. |
| 02 Speech both ways | Partial: local TTS/STT and microphone capture exist. STT Windows acceptance pending; 900 ms phrase aggregation/wake-word parity not established. |
| 03 Butler character | Existing assistant/persona behavior needs source-level parity check against the single shared persona, source-node display and truthful model identity requirements. |
| 04 Growth and preflight | Persistent local notes/memory foundations exist; voice `remember that` capture, live graph insertion and prompt-pack preflight not yet verified. |
| 05–08 Simulation window, builder, conversation and shelf | Detailed source/test crosswalk still pending. Do not infer delivery from the general creative orchestration baseline. |
| 09 Camera and 10 Bench | Detailed source/test crosswalk still pending; paid Higgsfield or external Sculta integration is not approved by this checkpoint. |
| 11 Hands | Existing consent-gated Computer Use and safety controls exist; exact prompt-pack model/drive protocol and acceptance still need comparison. |
| 12 Jigsaw | Specific canvas jigsaw and end-to-end solve-through-real-drive acceptance not yet verified. |

- **Immediate next actions:** (1) establish live STT acceptance using the existing status diagnostics and a short spoken phrase, recording exact status/error and transcript result; (2) if it fails, capture the sidecar/STT diagnostic and fix that path before adding features; (3) add/test a bounded 900 ms phrase-join buffer if needed to meet Prompt 02; (4) complete the remaining prompt-by-prompt source/test crosswalk and update statuses only with evidence.
- **This checkpoint changed documentation only.** No application source, dependency, model, credential, or user machine setting was changed. No test, Windows runtime, microphone, or audio playback validation was run in this session.


## Jinky Whisper model download repair — 2026-12-31 (v1.6.547)

- User clarified the symptom: Kokoro text-to-speech playback works, but speaking to Jinky fails. The exact microphone error says no appropriate cached snapshot folder exists and outgoing traffic is disabled. This points to the **Faster-Whisper speech-to-text model**, not Kokoro TTS.
- Root cause found in the existing install route: it read `WHISPER_LOCAL_ONLY` and could pass `local_files_only=True` during the very action intended to download the missing model; it also preserved Hugging Face/Transformers offline flags when cache-only mode was set. Thus the button existed but could be prevented from downloading.
- v1.6.547 source correction: the explicit Install / Repair operation now sets `local_files_only=False` and overrides `WHISPER_LOCAL_ONLY=0`, `HF_HUB_OFFLINE=0`, and `TRANSFORMERS_OFFLINE=0` for the model-preparation subprocess only. Normal runtime sidecar settings remain unchanged. The UI no longer hides Install / Repair merely because Kokoro files are absent.
- TTS remains a separate, already user-confirmed working path. Do not conflate Kokoro playback with Whisper microphone recognition.
- **Not yet verified:** no local model download, build, automated test, or Windows microphone test was run by this source-only session. Keep VOICE-003 open. Required user-side acceptance: run Install / Repair while connected to the internet; check that the model download completes, sidecar reports `sttLoaded=true`, then speak a short phrase and confirm the transcript is sent to Jinky.
- **Next coding action if acceptance still fails:** inspect the full sidecar startup log and the exact effective environment for the Python process; do not change or replace the local model architecture without approval.

## Jinky Jarvis companion-video scope — 2026-12-31 (v1.6.548)

- User clarified the PDF is only the foundation for Jarvis/Jinky and the companion video demonstrates additional features not included in the PDF. Treat both as source requirements: the PDF remains the ordered twelve-prompt foundation; the video adds a broader feature vision. Do not mark Jinky complete after only the twelve prompts.
- Reopened the exact supplied PDF (20 pages) and the linked video URL `https://www.youtube.com/watch?v=qmP3M8hrPoU`. The video page is inaccessible directly through YouTube in this session, but the matching indexed transcript/summary for **“I Built JARVIS with Claude Opus 5.6 (INSANE Results!)”** identifies the same exact YouTube URL and gives timestamped coverage. This is the source basis for the initial crosswalk; direct frame-by-frame review remains outstanding.
- Additional video requirements captured in `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`: (VID-01) voice-directed model switching; (VID-02) adjustable conversational personality/humour; (VID-03) ask questions about the currently running visualisation using its actual state; (VID-04) live camera visual input; (VID-05) read-only shared-screen understanding distinct from computer control; and (VID-06) a continuous voice → visualisation → explanation → adjustment loop.
- These are requirements to audit, not claims that PanelForge already implements them. Existing local model selection, persona prompts, visualisation/chat, image vision and CUA foundations need exact source/test/runtime parity checks. Preserve local inference as default; no new paid provider/model, credentials or dependencies are approved. Camera must be explicit and visibly active; screen understanding must not bypass CUA consent; simulation Q&A must use actual state, not guessed context.
- Current main head at the start of this documentation batch was `fbb9d5ac70ad42aa92372602cc3df3e83c176eb0`; video crosswalk file was committed as `75e6eae090fd0918a70d4dc21ead3665d2450339`. Further documentation commits follow this entry in Git history.
- CI follow-up: the Windows Actions run `52890053078` for `fbb9d5ac70ad42aa92372602cc3df3e83c176eb0` completed **failed** at the Python voice-generator unit-test step. Three tests errored with `ModuleNotFoundError: No module named 'numpy'`; TypeScript validation, AudioDeck tests and production build were skipped. This is a CI test-environment prerequisite failure; investigate the workflow's Python dependency setup before claiming the head passed CI.
- **Next actions:** (1) resolve the NumPy CI prerequisite and rerun the exact Windows validation; (2) complete the PDF prompt-by-prompt audit already recorded above; (3) audit VID-01–VID-06 against current code and tests, marking only source-backed outcomes; (4) keep live Windows STT acceptance open until a real spoken phrase reaches Jinky. No application source was changed in this documentation batch.

## Windows CI NumPy prerequisite correction — 2026-12-31 (v1.6.549)

- The previous main-head Windows Actions run `52890053078` failed before TypeScript/build because three Voice Generator Python tests imported NumPy but the workflow did not install it. The existing application voice setup already installs NumPy with Kokoro ONNX and Faster-Whisper.
- Updated `.github/workflows/panelforge-validation.yml` to install the existing NumPy package in the Python 3.12 CI environment before running those tests. This is a CI-environment correction, not a new application dependency or model change.
- Commit: `91c43935841f6a02341dd1f3e24b2e3151b7b80d`.
- **Not yet verified:** the new Windows workflow run must pass the Python tests and proceed through TypeScript, AudioDeck tests and production build. Keep CI-001 open until the full run completes successfully. No local test/build or user-machine runtime test was performed.

## Jarvis video feature source audit — 2026-12-31 (v1.6.550)

- Audited VID-01–VID-06 against current main source; detailed evidence and GitHub line references are recorded in `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`.
- Findings: manual local GGUF selection exists but no voice-directed switching was evidenced; Safe Direct/Step-by-step tone-only profiles exist but no humour/personality dial was evidenced; local attached-image vision exists but no active simulation state feed into chat was found; image attachment is not live camera input; CUA screen capture exists only in the consent-gated computer-use path, not as a separate read-only screen-share conversation; and the complete voice → simulation → state-grounded Q&A → change loop is not evidenced.
- These are targeted source-review findings, not proof of runtime absence across every file and not runtime acceptance. Continue with a full route/UI audit for camera and screen viewing before implementing anything. Reuse current local model, vision and CUA foundations; preserve the consent boundary.
- No application source changed, and no tests or Windows runtime checks were run.

## Windows CI SciPy follow-up — 2026-12-31 (v1.6.551)

- The v1.6.549 Windows run successfully installed NumPy but then failed three Voice Generator tests because SciPy was also missing. The existing Voice Generator readiness check explicitly requires both `modules.numpy` and `modules.scipy`.
- Updated `.github/workflows/panelforge-validation.yml` to install `numpy scipy` in the Python 3.12 CI environment before the Python unit tests.
- Commit: `675e546cf23d419cbef30a43f9aec217b511066f`.
- **Not yet verified:** rerun the workflow and require all Python tests, TypeScript validation, AudioDeck tests and production build to complete successfully. Keep CI-001 open until then. No application dependency/model or user-machine runtime setting changed.

## Full Build-Jarvis.txt history reviewed — 2026-12-31 (v1.6.552)

- Read the user-added `Build-Jarvis.txt` from `main` (blob SHA `cf153d8cf06b3d5f95c80b37821872aba747d737`; 193,756 characters / 5,703 lines). It is a chronological copy of the original discussion and implementation updates, not merely a short summary. It confirms the original product decisions, scope boundaries and extensive previous implementation work.
- **Important correction:** the history contains two different video links. The first/original request linked `https://www.youtube.com/watch?v=mrgN2-IkTb0` (**“Qwen 4, but it's JARVIS... it's insane”**), which demonstrates voice model switching, calendar lookup, invoice/document creation, Meta Ads browser/desktop work, camera object vision and second-brain file recall, with Google Drive/Telegram and other tool integrations. The later request linked `https://www.youtube.com/watch?v=qmP3M8hrPoU&t=16s` (**simulation-focused JARVIS / Opus 5.6**), which is the source for the interactive simulation and iterative visualisation capabilities. The earlier crosswalk mistakenly described only the second video as the companion source. v1.6.552 corrects this and adds VID-07–VID-14 in `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`.
- Recovered user decisions: Jinky is her name and identity; “Jarvis” is the inspiration, not a second assistant/mode. Use only the user's already-installed local models (Qwen 3.5, Gemma 4 and other existing GGUFs); do not download Qwen 4 or replace the local brain. No Claude/Anthropic dependency, mandatory paid API, silent cloud fallback or new credentials. The 3D work is game asset creation for Blender and Unreal Engine 5.9; CAD and 3D printing are excluded. Integrate into the existing whole-PanelForge Jinky, reuse existing studios and task systems, and deliver substantial connected batches focused only on completing Jinky.
- The history records completed work through v1.6.501 and later continuation notes v1.6.511–v1.6.517. Notable recorded areas: Jinky operating contract; task/Computer Use and knowledge improvements; curated memory and relationship map; Office extraction/security; retrieval, embeddings and privacy; extensive Blender-to-Unreal static/skeletal export/import and diagnostics; voice cancellation/queue reliability; NVIDIA VRAM monitoring; voice/RAG shared context; model selection integrity; knowledge prompt safety; CUA status polling; workspace request ordering. These are historical delivery claims to cross-check against current code/tests/runtime, not automatic proof of current acceptance.
- Current repository history after the transcript's checkpoint includes v1.6.547 Whisper model-download repair and v1.6.548–v1.6.551 documentation/CI follow-ups. Always use current `main` and current issue/phase records as the latest state; do not restart from v1.6.501 or repeat completed Blender/knowledge/voice reliability work.
- No application code changed in v1.6.552; only the requirements crosswalk and project records were reconciled. Next work must remain strictly within the Jinky Jarvis-style completion scope, compare existing capabilities against both videos and the PDF, and make larger integrated implementation batches. Do not divert into unrelated PanelForge maintenance or reopen completed non-Jinky phases.



## Windows CI TypeScript repair — v1.6.557 (2026-12-31)

- Verified the v1.6.556 main-head Windows run `52896726393`: Python Voice Generator tests passed 7/7 and GIF FFmpeg tests passed 10/10; npm locked install and FFmpeg setup succeeded. TypeScript validation then failed on strict typing errors across eight source/test files; AudioDeck, remaining regression tests and production build were not reached.
- Applied narrow fixes in `server/services/jinky-cua-services.ts`, `server/services/jinky-project-tool-services.ts`, `server/services/jinky-task-services.ts`, `src/components/jinky/JinkyLocalRagPanel.tsx`, `src/utils/jinkyOfficeExtraction.ts`, `tests/jinky-office-extraction.test.ts`, `tests/jinky-task-execution.test.ts`, and `tests/jinky-voice-code-filter.test.ts`.
- Versioned record: v1.6.557. No dependency/model/credential change; no user-machine runtime test and no local test/build performed.
- **Next action:** monitor the new Windows Actions run on the resulting main head. If TypeScript still fails, inspect exact logs and make only evidence-backed fixes; once lint passes, require AudioDeck API/bundle tests, all remaining Node/Jinky regression tests and production build before closing CI-001. Then continue the next connected Jarvis feature gap without reopening unrelated completed phases.
## 223. Live simulation telemetry bridge (v1.6.559, 2026-12-31)

- Commits: preview bridge `948279b42ff2a267d1e37469da0196d501f30cd2`; message handling `9d3ed20d56ddc00efb43c25c59099f4e5b869647`; workspace state `0424b77921ee43b04ad25172d8db33b61f1a7ec4` and callback `d82f6891a3445c301fdc765363222fc4be5cfbe7`; server context `4c75d4824eb24825788b863facab762c1729c193`, prompt guidance `c3e6a864c3aab3a8744dee54d8e61ad24aac4b63`, newline correction `7b5d221f7a05f1cd4ab1293e8147f0c66f119373`.
- `JinkyCodePreviewPanel` injects `window.PanelForgeJinky.reportState(snapshot)`. Messages are accepted only from the active iframe and matching preview nonce. The workspace stores the latest snapshot and attaches it to the next chat turn.
- `server.ts` validates shape, JSON serialisation and 12,000-character limit, and places the data in an untrusted-state context block. The system prompt instructs Jinky to use only reported state for factual simulation answers and not to claim unperformed actions.
- New simulation generation is instructed to report compact state on startup and every state change.
- **Not done:** no general parent-to-simulation command API, no generic introspection of existing previews, and no live runtime test. This is one-way telemetry/context, not full Jarvis simulation control. No tests/build run in this session.
- **Next:** add an explicit, allowlisted command contract for simulation variables/actions, with preview identity checks and visible approval for consequential changes; then test Q&A and adjustments against a deterministic sample simulation. Continue VID-04 camera and VID-05 read-only screen understanding after this connected simulation loop.

## 224. Consent-driven camera snapshots (v1.6.560, 2026-12-31)

- Added camera controls directly to the existing Jinky composer in `src/components/jinky/JinkyServiceWorkspace.tsx`.
- `getUserMedia` is invoked only from the Camera button; video only, browser permission required. A visible active indicator, preview, Capture frame for Jinky and Stop camera controls are provided. Captured JPEGs use the existing attached-photo contract and are sent only when the user submits a prompt; existing local vision projector checks are reused.
- Camera tracks stop on Stop and component unmount. Permission/capture failures are surfaced in the composer.
- **Limit:** snapshot-based input only, not continuous live video analysis. No browser/device runtime, camera permission or local model test was run. Validate on the user's Windows/browser with a vision-capable installed model.
- **Next build:** add a consented read-only screen understanding mode separate from Computer Use, then finish the simulation command bridge and remaining voice/tool integration. Preserve existing CUA confirmation requirements.

## 225. Read-only screen snapshots (v1.6.561, 2026-12-31)

- Added `Share screen` in the Jinky composer using browser `getDisplayMedia({ audio: false, video: true })`. The user chooses a screen/window in the native browser picker; the UI shows a visible read-only active state and explicit Stop sharing control.
- Explicit snapshots reuse `captureJinkyCameraFrame` and the existing attached-photo/local vision path. Browser-level track termination clears the active state. This path does not start CUA, inject input or control the selected desktop.
- **Limit:** still-frame snapshots only, not continuous video analysis. No browser/device runtime acceptance performed.
- **Next:** build the explicit simulation command bridge (state telemetry already reaches follow-up chat) and the remaining continuous voice/STT integration. Then continue the other VID-07–VID-14 requirements in priority order.



## Jinky local STT response-body timeout checkpoint — 2026-12-31 (v1.6.586)

- **Current repository state:** direct commits to `main`; latest application commit `76a22172aa81ed22d27df92b880aaebebcd8ead8` (test change). Source fix commit: `c4963b6551ba474819e4b58af42b9cabd3d34a8e`. Documentation commits follow.
- **Scope resumed:** the 60-second local STT request timeout was already present, and a previous correction kept it active through `response.json()`. Inspection found that `.catch(() => null)` still swallowed an AbortError from a stalled response body, so a timeout after headers could look like an empty transcript.
- **Changed:** `src/utils/jinkyVoice.ts` now uses `readJinkySttResponseBody`, which throws the actionable timeout error when body parsing fails because the request timed out; ordinary malformed JSON still returns null when not timed out. `tests/jinky-voice-code-filter.test.ts` now covers delayed-body abort and malformed-JSON fallback.
- **Not changed:** local inference architecture, models, credentials, providers, dependencies, Windows settings or microphone permissions.
- **Validation:** GitHub writes only. No local tests/typecheck/build or Windows sidecar/microphone test was run. The new Windows Actions run must be checked on the final main SHA; do not claim success while pending.
- **Exact next action:** monitor the validation workflow for the resulting main head; if it fails, inspect the exact failing step/log and fix only evidence-backed regressions. Then run/confirm the delayed-response-body case and verify on Windows that a real spoken phrase reaches Jinky after Whisper is loaded. Keep VOICE-003 open until end-to-end transcription is confirmed.


## Voice-directed local model switching checkpoint — v1.6.587 (2026-12-31)

- Scope: continue the Jinky Jarvis-style completion objective; do not spend time waiting on Windows Actions. The user explicitly prefers focused build/test/build work rather than a Windows CI gate.
- Main source commits: utility sequencing 3cadd908dca66757dfe7f06e046d9b5ced1162fc; regression tests 4914ad9bba76602c2f70db99a31398f2e49a8ae5; workspace integration 189232bbf886b79611b0497cd84bde6315d88ae8; microphone pause correction c2daef2daba2750add83ad88ce917a23774a11ca.
- Changed: voice model commands now pause mic capture, stop the managed local runtime, verify process exit, select the exact installed GGUF, restart Jinky, wait for ready status, restart the local voice sidecar and resume capture. Conversation state remains in the existing workspace. Externally managed runtimes are not killed; a failed stop aborts the switch.
- Tests added: ordered lifecycle success, no redundant stop when already stopped, and no later steps after a stop failure.
- Not run: automated tests, TypeScript validation, production build, Windows Actions or physical microphone/local-model acceptance. Do not claim validation success.
- Next build priority: audit and complete VID-08/VID-09/VID-12 as a connected personal-workflow batch: verify the actual Google Calendar connector, authorised local second-brain retrieval and editable document/invoice creation; wire only existing authenticated/local capabilities that are truly available, with approval before external writes or delivery. Then progress to browser/desktop workflow verification. Do not revisit the simulation action bridge: current source and executable VM test harness already implement registered allowlisted actions, state save/restore and telemetry (v1.6.566–567), though tests/runtime remain unexecuted.
- Open acceptance: real spoken switch between two already-installed models; voice sidecar recovery; local STT delayed-body test; browser camera/screen permission and local vision; simulation iframe protocol. These are runtime checks, not reasons to block the next source implementation batch.


## Handover 252 — Invoice generator validation hardening (2026-12-31)

- Commits: generator validation f906e3844a5c722e0feb43f930130f142df6e0bc; regression tests d9d6df62258d52b2c9af778a48f0a4e11ba59b70.
- Invoice DOCX generation now validates actual ISO calendar dates (not merely non-empty strings). An optional due date must be valid and on/after the issue date. Generator-level bounds now cover invoice number (80 chars), seller/customer names (180 chars each), payment details (1,000 chars) and notes (2,000 chars).
- Added tests for invalid dates, due-date ordering and metadata boundaries.
- Validation not performed: no test execution, TypeScript check, production build, browser download or Word/LibreOffice open/render. Windows CI was not polled, per user instruction.
- Calendar integration audit: the recursive repository tree contains no OAuth, credential-store, token-vault or calendar adapter implementation. The existing .ics import remains static/local. Do not implement live Google Calendar OAuth until a secure OS-backed credential/token-storage path is established; do not store refresh tokens in plaintext. This is an audit finding, not a completed calendar integration.
- Remaining priorities: execute DOCX tests/typecheck/build locally; verify generated DOCX in Word and LibreOffice; add proper reusable invoice templates and jurisdiction-aware tax/compliance only with explicit locale/configuration; implement secure live calendar read/write; improve second-brain folder sync; complete camera/screen/Computer Use and simulation acceptance.


## Handover 253 — Invoice validator follow-up correction (2026-12-31)

- Commits: source correction 8af608348ae1d7a0587e8a7b1fc3dbd60d93ec8d; tests 544657b07e00e94355b77ea27d4344ce8afa87b8.
- During review of v1.6.592, caught and fixed an over-escaped digit matcher in the date validator. Added a positive valid-ISO-date test so future regressions cannot pass only negative date cases.
- Added generator-level currency allowlist GBP/USD/EUR/AUD/CAD and unsupported-code regression coverage.
- Read-back verification only; no test execution, typecheck, production build, browser download or Word/LibreOffice rendering. Windows CI not polled.
- Remaining: execute tests/typecheck/build; validate DOCX with Word and LibreOffice; improve templates and tax handling; implement secure live calendar; continue RAG sync and Jarvis runtime/simulation acceptance.


## Handover 254 — iCalendar timezone and all-day import fidelity (2026-12-31)

- Commits: parser `7f2ffca88cbb2740c1a7ea84d158fbc99a322d9d`; regression test `551aab104151d494643beccd66e641b5314a5438` (fixture/assertion escaping corrections follow-up).
- The local `.ics` snapshot importer now retains `TZID` parameters on DTSTART/DTEND and labels non-UTC wall-clock times with their declared timezone. It marks `VALUE=DATE` events as all-day instead of presenting date-only values as ambiguous midnight timestamps.
- Existing UTC formatting and event text fields remain intact. This is still a static exported snapshot: no live calendar API, OAuth, event writes, recurrence expansion or timezone conversion is implemented. TZID is preserved as context; times are not converted between zones.
- Added regression coverage for quoted and unquoted TZID parameters and all-day start/end values.
- Validation: source and test files were committed and can be read back from GitHub. Tests, TypeScript check and production build were not executed because this session cannot clone the repository; Windows CI was not polled.
- Remaining: run RAG tests/typecheck/build; implement secure live calendar read/write only after establishing OS-backed token storage; improve folder synchronisation; continue invoice templates/tax handling and camera/screen/Computer Use/simulation runtime acceptance.

## 2026-12-31 — Local knowledge backup merge
- Added `mergeRagDocumentCollection` to merge imported backups into the curated local RAG index.
- Matching records refresh by stable ID or case-insensitive path + scope + project; IDs and original `addedAt` are retained. Renamed records can update by stable ID.
- New records continue through existing count/byte guards. Invalid and over-limit records are skipped with a visible summary.
- Added tests for matching-source refresh, renamed-source identity and invalid entries.
- Commits: `0e575bf38c150f843f0f1c407d5c50b7c4f111cf`, `6f00ac6530eaef5a6a1d5a940714a68ffe9bc4e1`, `b3c4ca60cf64139d94a93554b475a5b47fd9f41b`, `a3028ddfc977a0ba746de92a019188f872592dd9`.


## 2026-12-31 — Local knowledge backup scope isolation
- Hardened `mergeRagDocumentCollection`: stable-ID matching now requires the same scope and project ID. This prevents an imported backup record from overwriting a document in another project due to an ID collision.
- Same-path matching remains case-insensitive but is also scope/project constrained. Added cross-project collision regression coverage.
- Commits: `d6f7c9bca63f1758ba0f5ac4c840b22f3c29d161`, `fdbecf691e87d626347653f18e73f22a8536bee7`.


## 2026-12-31 — Explicit local knowledge folder refresh
- Added `removeMissingRagFolderDocuments` and integrated it with the existing user-triggered folder picker.
- Re-selecting a single folder refreshes changed files and removes missing paths only under that folder and matching scope/project. Other folders, projects and global knowledge remain untouched.
- Any skipped/invalid/unreadable file disables pruning for that scan, so incomplete scans cannot delete existing entries. UI reports added/refreshed/removed/skipped counts.
- Regression tests cover scope isolation and unsafe folder prefixes.
- Commits: `98cf8673e6b0d941148b476eb50c27254e4d242b`, `39bb0fa488141711bb329a8bc20dcd3a8c59c521`, `52e5b2cec9ab8d39d976bb291fa935736fc4b940`.


## 2026-12-31 — Local knowledge indexing feedback
- Added per-file progress text and a finalisation state during user-triggered indexing.
- Updated both folder and individual file picker accept filters to include supported Office and iCalendar files; the importer already handled these formats, but the individual picker previously hid them.
- Commits: `08146aacdf4f6324ef2ce40bba1fd3148b8b6fc0`, `47fcd5ff0b9f07a46870838bcab7659ed0062e0a5`.


## 2026-12-31 — Incremental local knowledge indexing
- Added optional `sourceSizeBytes` and `sourceLastModified` metadata to sanitized RAG records and backups.
- Explicit re-selection skips reading/extracting a file only when its normalized source path, scope, project, file size and non-zero last-modified timestamp match. It still marks that source as seen for safe folder reconciliation.
- Changed files and older backup records without metadata use the existing full extraction path. Tests cover exact match, changed size/time, legacy fallback and invalid metadata.
- Limitation: metadata is a performance heuristic, not a content hash; a same-size edit retaining its timestamp can be missed. No automatic/background folder access was introduced.
- Commits: `f2105d8d61d0ba936ebb41e6b062d03331b318fd`, `35a82e7c5d511c70e8f952c717648cfee8dec07e`, `a152d0233b3d5cde70c8fe065dd0f95f7c0701d4`.
