## v1.6.485 — 2026-12-30 — Jinky Game-Development Knowledge Index Improvements

- **Broader text-source support:** the local knowledge index now accepts common game-development source formats including C#, C/C++, GDScript, Godot scene/resource text, Unreal project/plugin descriptors, GLSL/HLSL shaders, MDX and reStructuredText. Binary assets, compiled engine assets, model files and `.env` files remain excluded; indexing is still explicit and user-selected.
- **Safe re-indexing:** selecting an already indexed source with the same normalized name and scope now refreshes its content in place, preserving its document ID and original added timestamp. It no longer creates stale duplicate citations or consumes another document slot. Same-named sources in different project scopes remain distinct.
- **Clear import feedback:** the panel reports new documents separately from refreshed sources. Existing per-document and total-index byte caps, document-count cap, folder-path citations and local-only processing remain.
- No PDF parser was found in the project's declared dependencies or lockfile; no unapproved parser dependency was added.

## v1.6.484 — 2026-12-30 — Unreal import identity case-sensitivity correction

- Corrected deterministic UE asset identity to hash the original source-relative path without lowercasing it. Case-only filename variants now receive different stable suffixes as well as distinct preserved stems, avoiding collisions in Unreal's case-insensitive asset namespace.
- Added focused importer contract coverage. Existing path validation, manifest bounds, source traceability and atomic report writes remain unchanged.

## v1.6.483 — 2026-12-30 — Blender export manifest path privacy

- The Blender game-export manifest now records only the source blend filename rather than the full local filesystem path. Exported game-asset bundles no longer disclose the user's absolute project directory or Windows account-folder path through this metadata field.
- Asset counts, geometry/material metadata, atomic FBX writes, selection restoration and the static-mesh-only contract are unchanged. No new dependencies or external services.

## v1.6.482 — 2026-12-30 — Collision-safe Blender-to-Unreal asset imports

- **Deterministic asset identity:** the UE 5.9 importer now assigns each incoming FBX a stable destination asset name derived from its relative source path. Same-named files from separate Blender folders, or names that differ only by case, no longer silently replace one another in a shared Unreal destination folder.
- **Manifest hardening:** only bounded, basename-only FBX manifest entries are accepted. Optional source-object, mesh-count and material metadata is type-checked and length-bounded before it is copied into the import report; FBX import remains authoritative.
- **Traceable import reports:** reports now include the relative source path and assigned Unreal asset name. Empty FBX files are recorded as individual failures. Report writes use a temporary file and atomic replacement so an interrupted write does not leave a truncated final report.
- **Scope:** this improves the existing static-mesh pipeline only. It does not add skeletal meshes, rigging/animation, collision/LOD generation or Blueprint integration. No new dependencies, cloud services, model downloads or CAD/3D-printing features.

## v1.6.481 — 2026-12-30 — Blender Game Export Recovery and Scene Preservation

- **Context guard:** The exporter now refuses to run outside Blender Object Mode, avoiding accidental edits to component selection or an invalid export-operator context.
- **Recoverable per-object FBX export (`scripts/jinky_blender_game_export.py`):** The Blender game exporter now caps a batch at 500 mesh objects, exports each object to a temporary FBX before atomically replacing its destination, checks for a non-empty output, records individual failures and continues with remaining objects. The versioned manifest now includes exported/failure counts and output file sizes for each asset.
- **Scene-state preservation:** The exporter restores the original object selection and active object in a finally block, including after an individual export failure. It explicitly exports mesh objects only; this remains a static-mesh FBX handoff and does not claim skeletal animation export.
- **Regression coverage:** Added focused exporter contract coverage and a package script test:jinky-blender-game-export. No dependency, cloud service, model download or CAD/3D-printing feature added.

## v1.6.480 — 2026-12-30 — Jinky Bounded Voice Synthesis and Blender-to-Unreal Import Hardening

- **Bounded local speech synthesis (src/utils/jinkyVoice.ts):** Queue entries now retain text and voice overrides rather than starting synthesis immediately. The drain loop starts one TTS request only when the preceding sentence has finished playback, bounding local TTS concurrency and avoiding a burst of simultaneous Kokoro/sidecar synthesis work for long responses. Active synthesis remains abortable through cancelAll(); queued items have not yet opened network requests and are discarded on cancellation.
- **Blender-to-Unreal import hardening (server/services/jinky-unreal-mcp.ts):** UE importer now ignores symlinked folders/files, verifies resolved incoming paths remain inside Content/Incoming/Blender, sanitizes relative destination folder segments, and retains the 500-FBX batch limit. It reads the versioned Blender manifest when valid and writes jinky_unreal_import_report.json with imported asset paths, source object, mesh counts, materials and per-file failures. Manifest data is advisory; FBX import remains the authoritative operation.
- **Coverage:** voice queue regression checks sequential synthesis and cancellation of the active request; Unreal importer coverage checks containment, symlink filtering, folder sanitization and report generation.
- **Scope:** static-mesh FBX handoff only. This does not add skeletal mesh/animation, collision authoring, LOD generation or Blueprint integration. No new dependency, cloud service, model download or CAD/3D-printing capability.

## v1.6.479 — 2026-12-30 — Jinky Microphone Transcription Cancellation

- The local microphone capture lifecycle now tracks the active speech-to-text request with an AbortController. Stopping microphone capture aborts an in-flight `/api/jinky/stt` request instead of merely ignoring its eventual response. Abort errors after an intentional stop remain silent, and the controller is cleared when transcription settles. Existing local transcription, capture limits and audio cleanup are retained.

## v1.6.478 — 2026-12-30 — Jinky Local Knowledge Cache Privacy

- Clear the bounded in-memory embedding cache whenever the local knowledge index is loaded or saved. Cache keys contain complete source text to prevent stale-vector collisions, so clearing on index lifecycle boundaries ensures deleted or edited document text is not retained in the retrieval cache after the index changes.

## v1.6.477 — 2026-12-30 — Jinky Retrieval and Office Extraction Refinements

- Fixed vector-mode local retrieval so query-concept coverage is calculated independently of BM25 scoring. Vector results now receive the same multi-concept coverage signal as lexical and hybrid retrieval, without enabling BM25 scoring in vector-only mode.
- Corrected XLSX worksheet ordering to sort sheet numbers numerically (sheet1, sheet2, sheet10) rather than lexicographically. Exposed the small deterministic ordering helper and added regression coverage.

## v1.6.476 — 2026-12-30 — Jinky Voice Synthesis Cancellation

- Fixed voice queue cancellation so `cancelAll()` aborts every in-flight TTS request, including the sentence currently being synthesized after it has already been dequeued from the pending queue. Previously only still-queued items were aborted; the active request was merely ignored after it returned.
- Active synthesis controllers are tracked until their request settles and cleared on cancellation. Playback cancellation, epoch guards, voice ordering and the local TTS endpoint remain unchanged. Added regression coverage for cancelling the dequeued in-flight request.

## v1.6.475 — 2026-12-30 — Jinky Local Retrieval Phrase & Concept Coverage

- Improved local RAG scoring with a bounded multi-term query coverage bonus and an exact-phrase bonus. Passages containing more of the user's requested concepts rank ahead of partial matches; contiguous multi-word phrases receive an additional deterministic boost.
- Applies to lexical and hybrid retrieval and adds the same phrase/coverage signals to vector-only ranking without changing retrieval scope, line citations, overlap suppression, context budgets or the 256-entry embedding cache. No model, dependency, cloud service or background indexing.

## v1.6.474 — 2026-12-30 — Blender-to-Unreal 5.9 Game Asset Handoff

- Added `scripts/jinky_blender_game_export.py`: exports selected mesh objects (or visible scene meshes when none are selected) as individual FBX files, with a JSON asset manifest containing source object names, polygon/vertex counts and material names. Source Blender objects are not modified; modifier application is confined to exported output.
- Unreal 5.9 project scaffolding now creates `Content/Incoming/Blender/` and `Scripts/import_blender_game_assets.py`. The editor-side importer recursively discovers local FBX files, applies bounded import settings, imports static meshes and available materials/textures into `/Game/GameAssets/`, and reports per-file outcomes. It rejects batches above 500 FBX files and performs no network, shell or plugin installation actions.
- This is a practical first handoff for static game assets, not a claim of automatic skeletal rig, animation, collision authoring or LOD generation. Those remain explicit review/refinement tasks in Unreal. CAD and 3D printing remain excluded. No new runtime dependency or model download.

## v1.6.473 — 2026-12-30 — Bounded Local Embedding Cache

- Added a 256-entry least-recently-used cache for deterministic local query/chunk vectors. Repeated searches can reuse previously computed vectors rather than re-tokenising and re-hashing every unchanged passage on each query.
- Cache keys use the complete source text rather than document IDs or hashes alone, so editing a document cannot reuse stale vectors. The strict entry bound limits retained memory; retrieval ranking, scope, citations and context budgets are unchanged.
- Added regression coverage for vector retrieval after editing a document while preserving its ID. No new dependency, remote processing or model download.
- All build phases remain complete; general Jinky refinement only. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** PDF extraction and richer memory/semantic knowledge modelling; live Windows CUA acceptance plus planner/pointer-interruption refinement; full-duplex voice/wake word and improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.472 — 2026-12-30 — Jinky Local Retrieval Passage Diversity

- Local hybrid/lexical/vector retrieval now suppresses substantially overlapping chunks from the same source after ranking. The index's intentional two-line chunk overlap remains available for citation continuity, but repeated adjacent passages no longer consume multiple top-K slots when they contain mostly the same lines.
- Diversity is determined from exact source document IDs and 1-based line ranges; independent passages and other documents remain eligible. Scoring, project/global scope, enabled flags, context character limits and source citations are unchanged.
- Added regression coverage for overlapping passages. No new dependency, cloud call, model download or storage change.
- All build phases remain complete; general Jinky refinement only. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** PDF extraction and richer memory/semantic knowledge modelling; live Windows CUA acceptance plus planner/pointer-interruption refinement; full-duplex voice/wake word and improved vision; model/context continuity; supported personal integrations; conversational simulation lab; Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.471 — 2026-12-30 — Bounded Jinky Knowledge Evidence

- Capped retained evidence citations at 40 per concept and relationship while tracking the full unique source-location count separately. This prevents graph evidence arrays growing without bound as the local index grows, without hiding the total evidence count.
- Updated the graph inspector to show the full source-location count and added regression coverage for truncation/count integrity. Existing displayed citations remain real document/line references.
- All build phases remain complete; general refinement only. CAD and 3D printing excluded.
- **Remaining Jinky capabilities:** PDF extraction; richer automatic memory curation and semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.470 — 2026-12-30 — Jinky Knowledge Graph Inspection

- Made graph concepts selectable by mouse or keyboard and added a selected-concept evidence view showing mention/source counts, connected concepts and bounded source locations. The concept list mirrors selection and exposes pressed state for assistive technology.
- Selection is derived from the current graph; clearing or changing the knowledge scope naturally resets the visible evidence when the selected concept is no longer present. No new dependency or remote processing.
- All build phases remain complete; this is a general update. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** PDF extraction; richer automatic memory curation and semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.469 — 2026-12-30 — Jinky Visual Local Knowledge Graph

- Added a bounded SVG relationship view to the existing Local Knowledge panel, plotting up to 24 highest-ranked concepts and up to 48 co-occurrence links with weight-scaled strokes and mention-scaled nodes.
- Kept the evidence-backed edge list and source line citations alongside the visual, so the graph remains traceable. Layout is deterministic and derived from the existing in-browser index; no external graph service, model call or dependency.
- The graph remains a co-occurrence navigation aid, not a semantic ontology. All build phases remain complete; this is a general update. CAD/3D printing excluded.
- **Remaining Jinky capabilities:** PDF extraction; richer automatic memory curation and semantic knowledge modelling; live Windows CUA acceptance and planner/pointer-interruption refinement; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.468 — 2026-12-30 — Jinky Office ZIP Structure Validation

- Hardened the local DOCX/PPTX/XLSX archive reader to validate the end-of-central-directory comment boundary, single-disk layout, ZIP64 markers, central-directory byte bounds and entry record lengths before extraction.
- Selected entries now reject encryption, duplicate names, mismatched local/central filenames, flags or compression methods, and compressed payloads that overlap the central directory. UTF-8 filenames are decoded strictly and declared uncompressed sizes must match actual output.
- Added malformed and multi-disk archive regression cases. Existing streaming decompression and document/index limits remain in force; PDF extraction is still outstanding. No dependency, cloud processing or server upload.
- **Project status:** general refinement to the completed build; no phase reopened. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer automatic memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.467 — 2026-12-30 — Jinky Knowledge Graph Evidence Citations

- Knowledge relationship edges now retain the source document and exact 1-based line range for each observed co-occurrence, rather than only a filename.
- The Local Knowledge relationship panel displays those line-level evidence references, making graph links easier to trace back to their source.
- Added regression coverage for node and edge evidence citations.
- Graph links remain deterministic co-occurrence hints, not model-verified semantic claims. Existing scope and enabled-document filtering is unchanged.
- **Project status:** general update to the completed build; no phase reopened. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.466 — 2026-12-30 — Jinky Office Extraction Safety Refinement

- Hardened DOCX/PPTX/XLSX ZIP decompression: deflate streams are consumed incrementally and cancelled as soon as per-entry or aggregate expansion limits are exceeded, rather than buffering untrusted expanded content first.
- Added early rejection coverage for unsupported formats and oversized source archives.
- Preserved local-only extraction and the existing index size/document limits. No dependency or cloud processing introduced.
- **Project status:** general maintenance to the completed build; no phase reopened. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.465 — 2026-12-30 — Jinky Local Office Document Extraction

- Added explicit, browser-local text extraction for DOCX, PPTX and XLSX files in the existing Local Knowledge index. Word paragraphs, PowerPoint slide text and spreadsheet cell values are converted to bounded, cited text documents.
- Uses the browser's built-in ZIP decompressor and XML parser; no new package, server upload, cloud API or background folder scan. The original file is never modified.
- Safety bounds: 20 MB compressed source file, 8 MB per extracted XML part, 16 MB aggregate XML expansion, 128 selected XML parts, and the existing 200 KB extracted-document/2 MB index limits.
- PDF and legacy binary Office formats (.doc, .ppt, .xls) remain unsupported. Password-protected or unsupported-compression archives may be skipped with a local error.
- Added supported-format coverage and a dedicated `test:jinky-office-extraction` script.
- **Project status:** general update to the completed build; no phase reopened. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.464 — 2026-12-30 — Jinky Local Knowledge Storage Hardening

- Hardened the existing local knowledge persistence boundary: loaded and saved collections are revalidated, duplicate document IDs are discarded, and both the 30-document and 2 MB total limits are enforced even for legacy or externally edited browser-storage data.
- The same normalization helper is reusable by future import paths; individual documents remain capped at 200 KB. No document content leaves the browser through this change.
- Added regression coverage for duplicate IDs and aggregate-size enforcement.
- **Project status:** general maintenance/update to the completed build; no phase reopened. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer memory curation and semantic/visual knowledge galaxy; PDF/Office extraction; full-duplex voice/wake word; improved vision; model/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.463 — 2026-12-30 — Jinky Curated Persistent Memory

- Added a dedicated persistent-memory editor to the existing Local Knowledge panel. Users can create, edit and delete named memory notes, with global or active-project scope.
- Memory notes are stored as ordinary, bounded local knowledge documents, so existing persistence, enabled/disabled controls, retrieval injection, source citations and JSON backup/import/export all continue to apply. No second storage system or duplicate retrieval path was introduced.
- Notes remain user-curated and editable; nothing is silently inferred or saved from conversation. Limits remain the existing local index limits (30 documents, 200 KB per document, 2 MB total).
- **Privacy:** browser-local storage only; no cloud calls, model downloads, background scanning or external dependency.
- **Project status:** general update to the completed build; no phase reopened. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer automatic memory curation and semantic/visual knowledge galaxy; PDF/Office extraction; full-duplex voice/wake word; improved vision; model switching/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.462 — 2026-12-30 — Jinky Local Knowledge Relationship Map

- Added deterministic local concept/co-occurrence graph generation to the curated knowledge index. It extracts candidate named terms and code identifiers from enabled, in-scope document chunks, records source locations, and ranks bounded nodes and links.
- Added a relationship panel showing frequent concepts and strongest co-occurrences with contributing source filenames.
- Derived locally from indexed text; no model download, cloud call, background scan, external database or dependency. Respects global/project scope and document enabled state.
- **Accuracy boundary:** edges mean two extracted terms appeared in the same chunk. This is an explainable navigation aid, not a model-verified semantic ontology or full 3D knowledge galaxy. Existing retrieval excerpts and line citations remain authoritative.
- **Project status:** general update to the completed build; no phase reopened. CAD and 3D printing remain excluded.
- **Remaining Jinky capabilities:** live Windows CUA acceptance and planner/pointer-interruption refinement; richer editable persistent memory and semantic/visual knowledge galaxy; PDF/Office extraction; full-duplex voice/wake word; improved vision; model switching/context continuity; supported personal integrations; conversational simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.

## v1.6.461 — 2026-12-30 — Jinky: Cua Driver Actions, Capture & Windows UI Automation

- Added `server/services/cua/cua-driver-adapters.ts`: discovers the installed `cua-driver` executable, checks daemon status, starts the daemon on demand, and bridges Cua Driver CLI calls into PanelForge's existing CUA screen-capture, input and accessibility interfaces.
- When Cua Driver is installed, Jinky now uses its desktop screenshot capture (including the one-use `capture_id` binding), local active-window context, Windows UI Automation accessibility tree, and click/type/key/scroll actions. The selected local vision model still plans each step; Cua Driver performs the OS interaction and reports its result.
- The daemon is checked and started when a user explicitly starts a Computer Use session; registered logon auto-start remains available. If Cua Driver is absent, the existing native Node capture/input route remains the fallback.
- Existing PanelForge controls remain in force: explicit session consent, independent action-schema validation, redaction before vision dispatch, high-impact action approval, audit trail, bounded steps, stuck-loop stop and Emergency Stop. No model inference is sent to Cua or another cloud service by this adapter.
- **Scope boundary:** Jinky uses Cua Driver's CLI-backed action tools; this is not a direct MCP stdio client. The bridge uses Cua Driver's documented `call` interface and active daemon. Live Windows acceptance is still required, particularly for screenshot capture IDs, multi-monitor scaling and UI Automation read-back.
- No new npm dependency or model download. All PanelForge build phases remain complete; this is general updating only. CAD and 3D printing remain excluded.
- **Remaining Jinky capability work:** live Windows Cua Driver acceptance and edge-case hardening; deeper CUA natural-language planner integration beyond the dedicated panel; persistent second-brain/memory graph and PDF/Office extraction; full-duplex/wake-word voice; improved vision; model/context continuity; personal integrations; simulation lab; and Blender-to-Unreal 5.9 game-asset workflow.

## v1.6.460 — 2026-12-30 — Jinky: Managed Cua Driver Installation & Lifecycle

- Added local-only Cua Driver status, install and start endpoints to `server/services/jinky-cua-services.ts`.
- Added a Jinky Computer Use panel section to detect the standalone Windows Cua Driver, display version/daemon/logon-task status, install it after an explicit user click, register its Windows logon auto-start task where permitted, and start its daemon on demand.
- Uses the official standalone Windows installer at `https://cua.ai/driver/install.ps1` rather than the supplied `cua.ai/install.ps1` CLI bootstrap syntax. The installer performs release checksum and executable-signature checks. One-time UAC approval may be required for the scheduled task.
- All endpoints are local-request-only. Installation requires explicit confirmation; the app does not silently execute a remote PowerShell script in the background.
- **Important boundary:** this adds dependency setup and daemon lifecycle management. The existing PanelForge CUA action loop still uses its current native Node drivers; routing screen/action execution through Cua Driver MCP is a separate integration step, not claimed complete here.
- No model downloads, cloud inference or CAD/3D-printing scope added. All build phases remain complete; this is a general update.
- **Remaining Jinky capability work:** complete Cua Driver action-provider integration and natural-language routing; native accessibility and live Windows acceptance; persistent second-brain/memory graph and PDF/Office extraction; full-duplex/wake-word voice; stronger vision; model/context continuity; personal integrations; simulation lab; and Blender-to-Unreal 5.9 game-asset workflow.

# Current status correction — full build complete (2026-12-22)

- User-confirmed status: **the entire PanelForge build is complete, including every Phase 23 deliverable**.
- All planned implementation phases and build scope are delivered. The project has moved to testing, fixing defects discovered by tests, and general updates.
- Phase 23 is **COMPLETE**, not deferred, partial, proposed or future work. Any older entries in this changelog that recorded Phase 23 gaps are dated historical snapshots and are superseded by the completed implementation and this status correction.
- Do not turn testing/acceptance checks into implementation backlog items. If a test reveals a defect, track and fix that defect specifically.

---

## v1.6.459 — 2026-12-30 — Jinky Knowledge: Explicit Folder Indexing & Portable Backups

- **What changed:**
  - `src/components/jinky/JinkyLocalRagPanel.tsx`: added an explicit folder-selection workflow for indexing supported text, Markdown, code and structured-text files. The browser receives only files the user selected; each is still subject to existing per-file, total-size and document-count bounds.
  - Relative folder paths are retained in indexed source names (with path traversal and unsafe filename characters stripped) so citations can distinguish similarly named files in different subfolders.
  - Added versioned JSON export/import for the curated local knowledge index. Import validates each document, ignores duplicate IDs and enforces existing count/size limits.
  - `src/utils/jinkyLocalRag.ts`: safe relative-path normalization.
- **Privacy and storage:** no background disk scanning, file watcher, cloud upload, external embedding service or automatic folder permission. Index remains local browser storage; user explicitly selects folders and controls backup files. Original files are never modified.
- **Limitations retained:** browser localStorage bounds remain 30 documents, 200 KB per document and 2 MB total; supported formats remain text/Markdown/code/structured text. This is not continuous folder sync and does not index binary PDFs, Office documents or images.
- **Remaining before the agreed Jinky capability target:** persistent cross-session/project memory beyond the browser-local curated index; richer semantic entity/relationship graph and visual knowledge galaxy; broader document extraction (PDF/Office) where local dependencies are available; CUA planner integration/accessibility; remaining voice, vision, model-continuity, service-integration, simulation and Blender-to-Unreal game-asset capabilities.
- **Live local acceptance:** select a small test folder, confirm nested paths appear in citations, export a backup, clear/reimport into the index, and verify duplicates/size limits are handled. No live local tests were performed here.
- **Project status:** general update only; all build phases remain complete. CAD and 3D printing remain excluded.

## v1.6.458 — 2026-12-30 — Jinky: Connect Existing CUA Engine to Assistant Workspace

- **What changed:**
  - Added `server/services/jinky-cua-services.ts` with local-only status, audit, session start, per-action confirmation and stop endpoints.
  - Registered the service in `server.ts`.
  - Added `src/components/jinky/JinkyCuaPanel.tsx` and mounted it in Jinky's workspace. Users can inspect native driver readiness, state an explicit desktop task, grant consent for that session, approve/decline high-impact actions individually, inspect the last result and stop a session.
  - Stabilised panel polling so status refresh does not create a rapid re-render/request loop.
- **Safety:** Live control requires a local request and explicit per-session consent. High-impact actions still require separate approval; pending approvals are declined on stop/timeout. Existing screen redaction, emergency stop, user pointer interruption and stuck-loop controls remain in the orchestrator. No arbitrary shell execution was added.
- **Dependencies/configuration:** no packages downloaded or installed. Native CUA packages are probed at runtime. The local vision provider must be explicitly configured (for example `CUA_VISION_PROVIDER=local-openai` and a loopback `CUA_VISION_ENDPOINT`); no external provider is called implicitly. Accessibility automation remains unavailable until a supported adapter is connected.
- **Remaining before the agreed Jinky capability target:** integrate CUA with normal natural-language task routing (rather than only its dedicated panel); connect a real accessibility adapter; add fuller vision context and app-aware workflows; finish full-duplex voice interruption/wake-word controls; expand local second-brain and memory graph; improve model switching/context continuity; add supported personal-service integrations; simulation lab; and complete Blender-to-Unreal 5.9 game-asset workflow.
- **Live local acceptance:** On Windows, confirm native driver availability, explicitly configure the local multimodal vision endpoint, start with a harmless desktop task, test a high-impact approval prompt, and verify emergency stop and pointer interruption. No live local tests were performed here.
- **Project status:** general update only. All planned build phases remain complete; CAD and 3D printing remain out of scope.

## v1.6.457 — 2026-12-30 — Jinky Voice: Spoken Interruption During Local Inference

- **What changed:** `src/components/jinky/JinkyServiceWorkspace.tsx` now keeps the local microphone monitor active while Jinky is generating a response (it still pauses during Jinky's own TTS playback). When local STT captures a new utterance during inference, Jinky cancels the current generation and speech queue, then automatically submits the interruption as the next turn after the previous turn has settled.
- **User experience:** Spoken corrections and follow-up requests no longer have to wait for the current model response to finish. Existing voice commands, pending-patch protections, and explicit microphone enable/disable behaviour remain in place.
- **Scope:** This is an incremental upgrade to the existing local voice stack, not a claim of full-duplex barge-in while TTS is actively speaking, a wake-word engine, or always-on listening. No new dependency or model download.
- **Remaining Jinky capability work:** full-duplex interruption during TTS; optional local wake-word activation; unified voice lifecycle and hands-free controls; stronger second-brain/memory retrieval and relationship graph; integrated CUA; vision; hardware-aware model selection and context continuity; supported personal-service integrations; interactive simulation lab; and Blender-to-Unreal 5.9 game-asset pipeline.
- **Live local acceptance:** Try enabling Voice Mode and microphone, ask Jinky a question that takes time, then speak a correction while the model is generating. Confirm the first turn stops and the new request is handled. No live Windows tests were run here.
- **Dependencies:** none added, removed, upgraded or downloaded.

## v1.6.456 — 2026-12-30 — Jinky: Strengthen Cross-Model Local Assistant Operating Contract

- **Why:** Begin the user-approved Jinky capability upgrade as a general update to the completed PanelForge project. Jinky needs one consistent operating contract across local models, specialist profiles, typed/voice requests and connected studios, with the user's actual game-development workflow represented accurately.
- **What changed:**
  - `server.ts`: added a shared Jinky operating contract to every system prompt covering single-assistant identity and continuity, local-first execution, capability-led orchestration, project/knowledge context, voice parity, consent-based CUA, connected creative production and truthful completion reporting.
  - Replaced the generic 3D-assets prompt with a Blender-to-Unreal Engine 5.9 game-asset workflow covering game-ready assets and integration; explicitly excludes CAD and 3D printing.
  - Bumped the prompt policy version to `v1.6.456`.
- **Scope:** Prompt and routing guidance only. No model files, external runtimes, dependencies or user data were changed. This does not reopen or alter any completed build phase.
- **Remaining work before the agreed Jinky capability target is complete:** Audit and upgrade the live voice pipeline; expand local knowledge/memory and relationship retrieval; bring CUA to a fully integrated assistant workflow while retaining its safety gates; improve vision and model selection/continuity; connect personal-service integrations where supported; and deliver the Blender-to-Unreal game-asset workflow end to end. CAD and 3D printing remain out of scope.
- **Live local acceptance:** Runtime behaviour on the user's Windows installation remains for local confirmation; no live local tests were performed as part of this source update.
- **Dependencies:** none added, removed, upgraded or downloaded.

## v1.6.455 — 2026-12-30 — CartelLife3D v2: Fix `companionMaps: []`, Broaden `SM_C2C_*` Sibling Prop Scan & Add Cohesive `Downtown_West` Style Families

- **Why**: User shared live Windows `CartelLife_MapBuild_Result.json` from `v1.6.454`, confirming huge real `Downtown_West` pools (`wall: 15`, `window: 12`, `door: 10`, `roof: 10`, `awning: 6`, `column: 8`, `sign: 10`, `tree: 6`, `bench: 4`, `planter: 4`, `prop: 8`, `lamp: 4`, **`dwModularPlotParts: 175`**) while exposing two real bugs: **`companionMaps: []`** and **`c2cInteriorProps: 0`** (plus `hvac: 0`).
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`:
    - Added `_save_district_map()` using `EditorLoadingAndSavingUtils.save_map(world, map_pkg)` (matching `L_CartelBlock_Main`) with `save_current_level()` fallback + `.umap` disk check + `companionMapErrors` reporting, and added `EditorLoadingAndSavingUtils.new_blank_map(False)` fallback in `_new_district()`.
    - Added cohesive `Downtown_West` architectural style-family grouping (`cafe_a`, `build_a`/`b`/`c`/`d`, etc.) inside `_build_custom_dw_building()` so each building uses matching bricks, windows, doors, trims, and pillars.
    - Broadened `hvac` keyword matching (`ac_`, `_ac`, `exhaust`, `cooler`, `cooling`, `roofunit`, `rooftop`, `fan`).
    - Logged `companionMapErrors`, `c2cGlbFilesCount`, and `c2cGlbSamples` in `Saved/Logs/CartelLife_MapBuild_Result.json`.
  - `server/services/jinky-game-projects.ts`:
    - Added `import os from 'node:os';` and upgraded `syncOrExportC2cPropsForCartelLife()` to scan **every sibling project directory** under `storage/jinky-projects/` (e.g. `CouchToCartel59`, `couchtocartel59`, `couch-to-cartel-ue59`) plus `Desktop` fallback for `SM_C2C_*.glb` props.
- **Validation (Linux container)**: Python AST clean; mock-`unreal` test verified all 4 companion maps save via `save_map()` even when `save_current_level()` returns `False` and `new_level()` returns `False`, and verified single cohesive style family on `WestMarket_Cafe`; `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. **VERIFIED (Linux only); Windows rebuild & playtest pending.**
- **Dependencies**: none added, removed, or upgraded.

## v1.6.454 — 2026-12-30 — CartelLife3D v2: Harden Modular `Downtown_West` Discovery, Fix `'tree'`-in-`'street'` Substring Bug & Wire Real `Downtown_West` Streetlamps

- **Why**: User confirmed moving forward with the modular `Downtown_West` build; auditing the scanner caught a real substring bug where `'tree'` matched `'street'` (so `SM_StreetLamp_*`/`SM_StreetBench_*` could classify as trees and `SM_StreetShop_*` got skipped), plus unused `props["lamp"]` and missing `get_bounds()` fallback.
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`:
    - `_find_downtown_west_props()`: uses regex word-boundary matching for trees/shrubs and checks `lamp` → `bench` → `planter` → `tree` → `prop` so `SM_StreetLamp_*`/`SM_StreetBench_*` never classify as trees.
    - `_find_downtown_west_arch_meshes()`: fixed `skip_words` (`'tree'` regex boundary so `SM_StreetStore_*` isn't skipped), prevented thin modular wall bays (`SM_ShopWall_*`, `min(dx, dy) < 250cm`) from being classified as full `building` meshes, added wall tokens (`stucco`, `plaster`, `stone`, `siding`, `modular`, `pier`, `arch`, `block`), and bumped caps (`building: 12`, `wall: 18`, `window: 12`, `door: 10`, `roof: 10`, `awning: 8`, `column: 8`, `sign: 10`, `hvac: 8`).
    - `_get_mesh_bbox_info()`: added `mesh.get_bounds()` fallback alongside `mesh.get_bounding_box()`.
    - `_spawn_streetlamp()` + `_build_companion_district_maps()`: wired real `Downtown_West` streetlamp meshes (`props["lamp"]`) across all 4 custom districts and parks (fallback to pole mesh only when absent).
    - Logged `dwArchSamples` and `dwPropPool` alongside `dwArchPool` in `Saved/Logs/CartelLife_MapBuild_Result.json`.
- **Validation (Linux container)**: Python AST clean, mock-`unreal` unit test verified `SM_ShopWall_01` / `SM_BuildingThinFacade` / `SM_Stucco_01` / `SM_BrickCorner_01` → `wall`, `SM_StreetShop_Full` → `building`, `SM_StreetLamp_01` → `lamp`, `SM_StreetBench_01` → `bench`, `SM_Tree_01` → `tree`, `get_bounds()` fallback, and `14/8/4/8` real DW lamps with `0` cube poles across all 4 companion maps. **VERIFIED (Linux only); Windows rebuild & playtest confirmation pending.**
- **Dependencies**: none added, removed, or upgraded.

## v1.6.453 — 2026-12-30 — CartelLife3D v2: Rebuild All 4 Companion Maps as Distinct `Downtown_West`-Inspired Custom Neighborhoods With Parks, Fountains, Shops & Varied Towers

- **Why**: User requested custom buildings, plots, parks, shops, and genuinely different layouts across the companion maps — keeping `Downtown_West` (`L_CartelBlock_Main`) untouched as "home" while building every other district out of `Downtown_West`'s real kit so none feel like clones of home.
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`:
    - Added `"grass"` and `"water"` slots to `_find_downtown_west_materials()` (allowing `/Game/Downtown_West` foliage-path grass/lawn materials while still excluding decals/leaves/bark) with rich procedural PBR fallbacks (`M_ParkGrass`, `M_ParkWater`) when absent.
    - Added `_spawn_plaza_pad()`, `_build_custom_park()` (raised curb, grass lawn, crossed brick paths, central stone hub, optional blue-water fountain + jet + glow, optional gazebo pavilion, optional 1-story coffee/newsstand kiosk, real `Downtown_West` trees/benches/planters/props, warm lanterns), `_build_shop_row()` (semantic `(frontage_width, building_depth)` axis mapping so east/west rows align flush with streets), and `_build_custom_tower()` (3–5 story modular towers with setback penthouse on tall 4+ story blocks).
    - Rebuilt all 4 companion maps (`Downtown_West` / `L_CartelBlock_Main` untouched as "home"):
      - **`L_CartelCity_Main` (*Midtown Commons & Market Row*)**: park-framing inner boulevard loop (no road through center), `38m×38m` **Midtown Commons Central Park** (fountain, gazebo, kiosk, 14 trees), tight 5-shop **West Market Row**, 3-shop **North/South Cafe Strips**, 3–5 story **East Highrise District** + brick plazas, 2,893 actors / 37 custom buildings.
      - **`L_Cartel_Warehouses` (*Harbor Freight & Brick Dockyards*)**: freight warehouses, 4 small 1-story **Customs & Diner** booths separating yard from south road, **South Worker's Pocket Park** (`38m×26m`, fountain, kiosk, 10 trees), 2–3 story brick factory lofts, dock cranes, and `SM_C2C_*` hero vehicles/racks (1,055 actors / 15 buildings).
      - **`L_Cartel_Mansion` (*Hillside Estates & Botanical Gardens*)**: `72m×24m` **Central Botanical Garden & Reflecting Pool Park** inside the estate loop drive (fountain, gazebo, 10 trees), main 2-story Mansion + blue water pool, guest villas, West **Hillside Boutique & Café Strip**, East Estate Villas, distant north skyline ridge (885 actors / 12 buildings).
      - **`L_Cartel_Airport` (*Skyport Terminal & Cargo Strip*)**: runway + service loop + Hangar + 2-story Terminal + control tower, **Skyport Pickup Mini-Park** (`21m×20m`, fountain, kiosk, 6 trees), 3-shop **Airport Strip** (Car Rental, Diner, Duty-Free), 3–4 story **Airport Hotel & Office** towers, and `SM_C2C_*` helicopter/van/forklift/rack props (910 actors / 11 buildings).
- **Validation (Linux container)**: Python AST clean, fallback `M_ParkGrass`/`M_ParkWater` test passed, full mock-`unreal` build of all 4 maps passed with **0 road collisions, 0 park collisions, and 0 pairwise building overlaps** across all 4 maps, `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. **VERIFIED (Linux only); Windows rebuild & playtest confirmation pending.**
- **Dependencies**: none added, removed, or upgraded.

## v1.6.452 — 2026-12-30 — CartelLife3D v2: Assemble Custom Plot & District Buildings Directly From Real `Downtown_West` Modular Brick/Wall/Window/Door/Cornice Meshes

- **Why**: User asked to build custom plot buildings and fill companion maps directly out of the real brick/wall/architectural assets from `/Game/Downtown_West` so every plot and district matches the rest of the city.
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`:
    - Added `_get_mesh_bbox_info()` and `_find_downtown_west_arch_meshes()` scanning `/Game/Downtown_West` recursively via `AssetRegistry` across 9 real architectural categories (`building`, `wall`, `window`, `door`, `roof`, `awning`, `column`, `sign`, `hvac`) filtered by bounding-box dimensions (skipping collision/LOD/foliage/ground/road slabs).
    - Added `_spawn_fitted_dw_mesh()` aligning modular pieces along their natural wide axis (`+90°` auto-rotation when `dy > dx`), grounding flush on `base_z` via `min_z`, compensating pivot offsets in world XY, and preserving `Downtown_West`'s native multi-slot brick/mortar/trim materials (`mat_override=None`).
    - Added `_build_custom_dw_building()` assembling walkable hollow multi-story plot buildings (1–2 stories) with tiled real `Downtown_West` brick/facade wall bays, windows, doorway cutouts, doors, awnings, signs, corner columns, cornice parapets, and rooftop HVAC units (graceful fallback per slot to the detailed textured shell if a mesh category is absent).
    - Upgraded `_spawn_plot_or_shell()` and `_build_from_downtown_west()` to **prefer** `_build_custom_dw_building()` over Blender `SM_CL_*.glb` plot shells whenever `Downtown_West` modular wall meshes exist (opt back in with `CL_PREFER_BLENDER_PLOTS=1`), while keeping all 28 sculpted `SM_C2C_*` Blender props dressing every interior.
    - Upgraded `_spawn_skyline_ring()` across all 4 companion maps (`L_CartelCity_Main`, `L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`) to place real `Downtown_West` full `building` meshes or custom multi-story modular brick/window/cornice buildings instead of plain stretched cubes.
    - Logged `dwArchPool`, `dwModularPlotParts`, and `c2cInteriorProps` inside `Saved/Logs/CartelLife_MapBuild_Result.json`.
- **Validation (Linux container)**: Python AST clean (2,189 lines), mock-`unreal` unit test verified `Safehouse` (28 real DW parts, exact `base_z` grounding) + 2-story `Mansion` (58 real DW parts) + Y-oriented mesh yaw compensation, `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. **VERIFIED (Linux only); Windows rebuild & playtest confirmation pending.**
- **Dependencies**: none added, removed, or upgraded.

## v1.6.451 — 2026-12-30 — CartelLife3D v2: Fix All 9 Live Playtest Issues (`CL3D-010`) — Women/Outfit Variety, Road-Locked Cars & Plots, Sculpted `SM_C2C_*` Interiors, Rich Companion Maps, Map/Waypoint/Next Day & Direct Hotkeys

- **Why**: After confirming **`v1.6.450`** compiled, built maps, packaged, and ran live on Windows (`CL3D-009` closed), the user reported 9 concrete live playtest issues: (1) no women / identical outfits, (2) cars driving off roads, (3) buildings spawning in the middle of roads, (4) no map button, (5) no objective waypoint, (6) no Next Day option, (7) couldn't open top tabs without opening the phone, (8) wood-only / blocky plot buildings & assets, and (9) bare companion maps lacking roads and `Downtown_West` scenery.
- **What changed**:
  - `server/services/jinky-game-projects.ts`: added `C2C_PROP_PACK_BUNDLES` (all 6 `scripts/blender_c2c_*/build_all_*.py` packs), `CARTEL_EXPECTED_C2C_PROPS` (28 `SM_C2C_*.glb` filenames), and `syncOrExportC2cPropsForCartelLife()` (fast-copies sibling `couch-to-cartel-ue59/Content/Models/SM_C2C_*.glb` if present, otherwise runs Blender with an in-memory `OUT_DIR` redirect + XY/minZ centering wrapper without modifying the source packs), wired into `buildCartelLifePbrMap()`.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`:
    - Upgraded `_spawn_building_shell()` with foundation pad, interior floor, parapet coping, rooftop HVAC/vent, corner pilasters, wainscot plinth, recessed tinted glass windows + frames + sills, door jambs, awning, illuminated fascia sign bar, and entry step (eliminated all-wood walls).
    - Added `_spawn_glb_prop()` & `_dress_plot_interior()` furnishing all 5 plots (`Safehouse`, `Laundromat`, `GrowHouse`, `Warehouse`, `Mansion`) with the 28 sculpted `CouchToCartel59` Blender `SM_C2C_*.glb` props.
    - Upgraded ground tracing (`_ROAD_TOKENS`, `_is_road_surface()`, `_footprint_is_clear_non_road()`, `_find_buildable_lot_spot()`, `_find_road_spot()`) so plots reject roads/asphalt/roofs across a 5-point footprint, `CL_Spawn_PlayerCar` snaps to paved road, and `CL_RoadLoop_*` markers emit real paved road coordinates.
    - Added `/Game/CitySampleCrowd/Character/Female` (when present) to `+DirectoriesToAlwaysCook`.
    - Upgraded all 4 companion maps (`L_CartelCity_Main`, `L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`) with perimeter loop roads, curbs, crosswalks, yellow lane dashes, skyline towers, streetlamps, `Downtown_West` trees/benches/planters/props, `SM_C2C_*` hero props, and `CL_RoadLoop_*` traffic markers.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added dynamic `AssetRegistry` discovery of `/Game/CitySampleCrowd/Character/Female` bodies/heads/tops/bottoms/shoes (graceful Male fallback if absent), `ApplyFabricTintToMesh()` via UE 5.x `GetAllVectorParameterInfo()` + `SetVectorParameterValueByInfo()` on both top and pants (skipping skin/eye/hair/lip/brow/teeth), expanded `StreetPalette` (12 colors) + `PantsPalette` (6 colors), female name detection & subtle height scaling, sculpted `/Game/Models/SM_C2C_*` mesh auto-loading inside `ACartelStation::BuildVisuals()`, and forward bumper collision avoidance + smooth turning in `ACartelVehicle::UpdateTrafficCruise()`.
  - `scripts/cartel_life_3d/template/CartelGameMode.{h,cpp}` & `CartelGameSubsystem.{h,cpp}`:
    - Bound direct hotkeys `[1]` Properties, `[2]` Recruits, `[3]`/`[M]` Map & Routes, `[4]` Turf Wars, `[N]` Next Day, and `[Alt]`/`[G]` Free Cursor Toggle (no phone required!).
    - Locked all 6 ambient fleet vehicles to discovered `CL_RoadLoop_*` markers with opposite-direction `±160cm–210cm` lane offsets; expanded `PedNames` to 10 diverse citizens (6 women + 4 men).
    - Added 3D pulsing gold `ObjectiveBeaconActor` + shared `GetActiveObjectiveLocation()` & directional `GetObjectiveCompassText()`.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: added top-bar **`MAP [M]`**, **`NEXT DAY [N]`**, and **`[Alt] Cursor`** pills (with `[1]`–`[4]` labels on existing tabs), directional compass waypoint readout in Row 2, clickable minimap opening `WORLD MAP` with pulsing gold `MapObjectiveDot`, rewired `MAP` quick tile to `ToggleRoutes()`, and updated controls/Help text. `Construct()` remains 563 lines (well below MSVC 14.52's `C4883` limit).
- **Validation (Linux container)**: Python AST clean (1,762 lines), 16/16 template files audited (balanced braces/parens/brackets, 0 `Printf` mismatches or stray `%`, `Construct` 563 lines / `BuildPhoneOverlay` 586 lines / `BuildModalsOverlay` 419 lines), all 6 Blender bundle paths verified on disk (`28` `SM_C2C_*.glb` props), `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` passed. **Attempted fix — VERIFIED (Linux only); Windows rebuild & playtest confirmation pending.**
- **Dependencies**: none added, removed, or upgraded.

## v1.6.450 — 2026-12-30 — Fix UE 5.9 MSVC `C7595` Unescaped `%` & `C4883` `SCartelHudWidget::Construct` Size Error (`CL3D-009`)

- **Why**: After confirming **`v1.6.449`** fixed the Windows UTF-16LE `.uproject` HTTP 400 (`CL3D-008`), `Build PBR Map` compiled 5 of 7 C++ files cleanly and failed only on 2 unescaped literal `%` characters in `CartelGameSubsystem.cpp` (`C7595`) and `SCartelHudWidget::Construct` exceeding MSVC 14.52's function-size optimization limit (`C4883`).
- **What changed**:
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: escaped `70%+` → `70%%+` (line 1653) and `+14%` → `+14%%` (line 1943). Audited every `FString::Printf` across all 16 template files: zero remaining mismatches or stray `%`.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: extracted `MakeRoundBrush`, `MakePhoneBtnStyle`, `MakePhoneBtn`, `MakeBtn`, `BuildPhoneOverlay()`, `BuildModalsOverlay()`, and `BuildEmpireDrawersOverlay()` so `SCartelHudWidget::Construct()` drops from **1,908 lines to 548 lines** (every extracted builder stays under 600 lines; no `#pragma warning(disable)` hack).
- **Validation (Linux container)**: brace/paren/bracket balance across all 16 template files, zero `Printf` arg mismatches or stray `%`, font-scope check on every extracted method, `13/13` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **Attempted fix — VERIFIED (Linux only); Windows re-compile confirmation pending.**
- **Dependencies**: none added, removed, or upgraded.

## v1.6.449 — 2026-12-30 — Fix HTTP 400 on UTF-16LE/BE BOM `.uproject` Files (`installCartelLifeModule` / `installC2cCppModule`)

- **Why**: User on Windows hit `POST /api/jinky/game-builder/projects/install-cartel-life` HTTP 400 (`Unexpected token '', "{\u0000\r\u0000\n\u0000\t\u0000"... is not valid JSON`) immediately after updating because `Cartellife3d.uproject` was encoded as UTF-16LE with BOM (`0xFF 0xFE`).
- **What changed**:
  - `server/services/jinky-game-projects.ts`: added `readTextAutoBomWithInfo()` and `readTextAutoBom()` helpers supporting UTF-8, UTF-8 BOM (`0xEF 0xBB 0xBF`), UTF-16LE BOM (`0xFF 0xFE`), and UTF-16BE BOM (`0xFE 0xFF`). Wired into `installCartelLifeModule()`, `installC2cCppModule()`, `listGameProjects()` (`project_meta.json`), `readPbrManifestCounts()` (`manifest.json`), and `buildCartelLifePbrMap()` (`result.json`). Automatically normalizes UTF-16 `.uproject` files back to clean UTF-8 on write — even when the module is already registered.
  - `tests/jinky-game-projects.test.ts`: added regression test covering UTF-16LE BOM (fresh + already-registered re-run) for `installCartelLifeModule` and UTF-16BE BOM for `installC2cCppModule`.
- **Validation (Linux container)**: `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **Attempted fix — VERIFIED (Linux only); Windows confirmation pending.**
- **Dependencies**: none added, removed, or upgraded.

## v1.6.448 — 2026-12-30 — CartelLife3D v2: Automatic Unique Crowd Variety & Custom Mixamo/Fab Pool Auto-Scanner

- **Why**: User asked for automated character/pedestrian diversity so citizens don't all look or dress the same without violating Mixamo's lack of a public download API or scraping Adobe accounts.
- **What changed**:
  - `scripts/cartel_life_3d/template/CartelEntities.cpp`:
    - Activated `OptionalTint` inside `FCartelRealAssets::AssembleCrowdCharacter()` via dynamic material parameters (`Color`, `BaseColor`, `TintColor`, `ShirtColor`, `JacketColor`) so tops vary visually without altering MetaHuman faces.
    - Upgraded `ACartelNPC::BuildProceduralBody()` to deterministically randomize **5 heads** (keeping `m_004` player-exclusive), **4 tops**, **2 pants**, **2 shoes**, and **10 street fabric tints** — giving **800+ unique looks** out of the box using your already-installed `CitySampleCrowd`, with **wealth-matched dressing** (`Poor/Destitute` casual open shirts/jeans vs `Wealthy/Elite/Tycoon` tailored tie/turtleneck blazers/slacks) and faction-tinted jackets (`crimson` Rivals, `emerald` Crew/PlotGuards).
    - Added **automatic `/Game/CartelLife/Characters/` SkeletalMesh pool scanning** via `AssetRegistry`: drop any number of Mixamo/Fab characters into that folder (no renaming required!) and each Pedestrian/Buyer/Crew member automatically picks a distinct mesh by name hash.
- **Validation (Linux container)**: static C++ audit, `12/12` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **VERIFIED (Linux only)**.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.447 — 2026-12-29 — CartelLife3D v2 Sync Refresh: Full Explicit `Rotator` Keyword Args & Remaining MSVC Ternary Cleanup

- **Why**: User reported GitHub sync showed nothing to sync after a concurrent push stopped at `v1.6.445`; completed a genuine follow-up cleanup covering the last `*FString::Printf` ternary and remaining positional `Rotator(0, 0, 0)` calls inside `_setup_district_atmosphere`/`_spawn_plot_or_shell` so all `v1.6.446` + `v1.6.447` changes queue cleanly for GitHub sync.
- **What changed**:
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: extracted `CapLabel` local `FString` in `GetSettingsSummaryText()` (zero `*FString::Printf` ternaries remaining across all C++ template files).
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: converted remaining positional `unreal.Rotator(0, 0, 0)` calls inside `_setup_district_atmosphere()` and `_spawn_plot_or_shell()` to explicit `unreal.Rotator(roll=0.0, pitch=0.0, yaw=0.0)`.
  - Preserves all **`v1.6.446`** fixes (`DirectionalLight` sun & 3 companion `PlayerStart` `Rotator` keyword args + `BossBadge` local `FString` in `SCartelHudWidget.cpp`).
- **Validation (Linux container)**: zero `*FString::Printf` remaining across `scripts/cartel_life_3d/template/`, Python AST clean, `12/12` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **VERIFIED (Linux only)**.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.446 — 2026-12-29 — CartelLife3D v2 Pre-Flight Audit: UE 5.9 `unreal.Rotator` Keyword Fix & MSVC Ternary Safety

- **Why**: Pre-flight audit before the user's Windows UE 5.9 map rebuild and `.exe` package caught positional `unreal.Rotator(roll, pitch, yaw)` bugs in `build_cartel_life_world.py` and an MSVC-sensitive ternary mixing `*FString::Printf(...)` and `TEXT("")` in `SCartelHudWidget.cpp`.
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: switched both `DirectionalLight` sun spawns (`_setup_district_atmosphere` and `build_world`) and all 3 `yaw=90` `PlayerStart` spawns (`L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`) to explicit keyword arguments `unreal.Rotator(roll=0.0, pitch=..., yaw=...)` (previously passed `90` as pitch and `sun_pitch` as roll!).
  - `scripts/cartel_life_3d/template/SCartelHudWidget.cpp`: extracted `BossBadge` into a local `FString` before `FString::Printf()` in `TakeoverPlotsBox` for clean MSVC compilation.
- **Validation (Linux container)**: Python AST check, zero non-zero positional `unreal.Rotator(...)` calls remaining, static C++ audit, `12/12` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **VERIFIED (Linux only)**.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.445 — 2026-12-29 — CartelLife3D v2: Physical Plot Guard NPCs, Visual 4-District World Map & Quick-Buy Properties/Homes/Vehicles/Weapons

- **Why**: User asked to build all remaining optional polish items before Windows UE 5.9 testing.
- **What changed** (all C++ changes strictly inside the existing 16 template files under `scripts/cartel_life_3d/template/` so `installCartelLifeModule()` remains exact at 16 files):
  - `scripts/cartel_life_3d/template/CartelEntities.cpp`: upgraded `ACartelNPC::GetPromptText()` for recruited `PlotGuard` NPCs (`CitizenId` lookup displaying `Level`, `Protection`, `WeaponTier`, and `Loyalty`).
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: implemented idempotent `SyncPlotGuardActors()` spawning active non-busted `PlotGuard` recruits outside owned `CL_Banner_*` plot/hub doorways (max 2/anchor, 12 total for FPS), wired into `ApplyTurfVisuals()`, `HireCitizenById()`, `FireRecruitById()`, and `CycleRecruitRole()`. Added `GetPlotGuardCount()`, `GetDistrictPlotCounts()`, `GetHomeTierLabel()`, `GetVehicleTierLabel()`, `GetWeaponTierLabel()`, `GetNextHomeTierCost()`, `GetNextVehicleTierCost()`, `GetNextWeaponTierCost()`, `BuyCoreProperty()` (`Laundromat`/`GrowHouse`/`Warehouse`/`Mansion`), `BuyNextHomeTier()`, `BuyNextVehicleTier()`, and `BuyNextWeaponTier()`.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: replaced text-only `ROUTES` top block with a visual clickable `2×2` 4-district heat map (`MainCity`, `Warehouses`, `Mansion`, `Airport`, live color-coded heat bars, `[HERE]`/`[BOSS!]` badges, Owned/Rival plot counts, 1-click `TRAVEL`), added scrollable **Quick-Buy** section inside `PROPERTIES` (4 core fronts + Home/Vehicle/Weapon tier upgrade cards), and added live `Guards: X` count + 1-click `Travel` button on every plot card in `TURF WARS`.
  - `scripts/cartel_life_3d/CITY_AND_EMPIRE_DESIGN.md`: added Section 8.5 documenting `v1.6.445` and listing all 7 exact optional SFX drop-in hook names (`S_deal`, `S_wash`, `S_hide`, `S_mix`, `S_fail`, `S_upgrade`, `S_victory`).
- **Validation (Linux container)**: static C++ audit, `12/12` `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **VERIFIED (Linux only)** — Windows UE 5.9 map-gen, compile, and playtest pending. No `.git` remote in this container.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.444 — 2026-12-29 — CartelLife3D v2: Dedicated 4-Map World Builder, Dynamic Heat Districts, Boss Strongholds, Defenses, Loyalty Quests & Live Plot Banners

- **Why**: User asked to continue building the remaining planned upgrades plus extra gameplay suggestions and automatically include worthwhile improvements.
- **What changed** (all C++ changes inside the existing 16 template files under `scripts/cartel_life_3d/template/` so `installCartelLifeModule()` remains exact at 16 files; `L_CartelBlock_Main.umap` kept as primary startup map):
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `_ensure_always_cook_dirs()` `+MapsToCook` registration for all 5 maps (`L_CartelBlock_Main`, `L_CartelCity_Main`, `L_Cartel_Warehouses`, `L_Cartel_Mansion`, `L_Cartel_Airport`), `_spawn_plot_banner()`, `_setup_district_atmosphere()`, `_spawn_plot_or_shell()`, and `_build_companion_district_maps()` building all 4 spacious district maps (2-ring boulevard + Clock Tower + wide outer truck ring for `vehicle04_Truck`/`vehicle10_Bus`, Industrial Dockyard + Dock Cranes, Scenic Hillside Mansion + warm villa lighting, Regional Airfield + striped runway + beacon tower). Invoked from both `_build_from_downtown_west()` (also spawning `CL_Banner_*` tags on `L_CartelBlock_Main`) and PBR fallback `build_world()`, recording `companionMaps` in `CartelLife_MapBuild_Result.json`.
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `bLoyaltyQuestActive` on `FCartelCitizenProfile`; `SecurityUpgradeLevel`, `bIsBossStronghold`, and `BossLieutenantName` on `FCartelTakeoverPlot`; and `HeatMainCity`, `HeatWarehouses`, `HeatMansion`, `HeatAirport`, `BossesDefeatedCount`, `LoyaltyQuestsCompleted`, and `BetrayalEventsCount` on `FCartelGameState`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: implemented Dynamic Heat Districts (`GetDistrictHeat`, `AddDistrictHeat`, `GetAllDistrictHeatSummary`, cooling `-14` active / `-28` away overnight, saving/restoring per-district heat during `FastTravelToZone()`), Live Plot Banner swaps (`ApplyPlotBannerVisuals()` emerald/red/gold), Loyalty Missions (`CompleteLoyaltyMission()`) & overnight informant leak betrayals (`+14%` district heat when ignored below `45%` loyalty), Plot Defense Upgrades (`GetSecurityUpgradeLabel`, `GetPlotDefenseUpgradeCost`, `UpgradePlotDefense`: `Open → CCTV $900 → Shutters $2,200 → Turrets $4,200` Clean Cash slashing counter-raid risk), Named Rival Lieutenants & every-3rd-wave **Boss Strongholds** (`[BOSS]`, `Tycoon` defender, `2×` income/bribe, `1.5×` Dirty loot, `+$1,000 Clean`, `+1 WeaponTier` up to 5), backward-compatible save/load persistence (cleaned duplicate `captured` bool read in `LoadSlot()`), and updated Victory/Properties/Routes summaries.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.cpp`: added current district heat readout `(H:X%)` in `GetHudTopMetaText()`, `Bosses`/`Quests` trophy counts in `GetTurfWarsHeaderText()`, `[TRUST QUEST]` amber badge + 1-click `Trust Quest` button in `RecruitsRosterBox`, and `[BOSS: Name]` gold title, `Sec:` tier readout, and 1-click `+Def ($Cost)` button in `TakeoverPlotsBox`.
  - `scripts/cartel_life_3d/CITY_AND_EMPIRE_DESIGN.md`: updated Section 8.4 marking all upgrades implemented plus bonus auto-added improvements.
- **Validation (Linux container)**: `py_compile`, static C++ audit (all 13 `.h/.cpp`, `Sub->` calls, 16 template files, zero brush leaks), `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **VERIFIED (Linux only)** — Windows UE 5.9 build/map-gen/playtest pending. No `.git` remote in this container.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.443 — 2026-12-29 — CartelLife3D v2: Reference-Inspired HUD, Proximity Recruit Cards, Citizen Wealth Tiers/Stats, Takeover Plots & Endless Rival Waves

- **Why**: User asked to enhance the HUD inspired by `/public/assets/aistudio/image_83dd6eff_6664c325.jpg`, prevent recruit portrait clutter with proximity cards, add rich citizen wealth tiers (`Destitute → Tycoon`, `$0` possible on poor targets) with deep stats/levels, hiring requirements & high-tier job gating, takeover plots that transfer surviving enemy recruits on victory, and an endless enemy/plot loop.
- **What changed** (all inside the existing 16 template files under `scripts/cartel_life_3d/template/` so `installCartelLifeModule()` remains exact at 16 files):
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `ECartelWealthTier` (7 tiers: `Destitute → Tycoon`), `ECartelRecruitRole` (8 roles), `ECartelPlotKind` (5 kinds), `FCartelCitizenProfile`, `FCartelTakeoverPlot`, and extended `FCartelGameState` with `RivalWaveNumber`, `PlotsTakenOverCount`, `RecruitsCapturedCount`, `NextCitizenSerial`, `NextPlotSerial`, `AvailableCitizens`, `RecruitedCrew`, and `TakeoverPlots`.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added `CitizenId` binding on `ACartelNPC` and updated pedestrian `[E]` prompts to show wealth tier, level, job title, clean-cash rob range (`$0–$X`), protection rating, and daily picked-clean state.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: implemented 7-tier citizen generation, hiring requirement gates (`Reputation`, `Charisma`, `HomeTier`, `Clean Cash`), executive job gating (`Wealthy`/`Elite`/`Tycoon` refuse `StreetRunner`/`WarehousePacker`), `$0`-capable tiered robbery with `Protection`/`Weapons`/`Level` combat balance and bodyguard bonus, overnight crew automation/defection risk, executive wash & broker deal multipliers, 6 starter takeover plots + **endless procedural rival waves (`SpawnRivalWavePlot`)** + overnight rival counter-raids, **surviving enemy recruit transfers** on Attack/Bribe takeover, backward-compatible JSON save/load for recruits & plots, and 4 new drawer toggles (`Recruits`, `TurfWars`, `Properties`, `Routes`).
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: rebuilt HUD inspired by the reference mockup (gold-bordered `CARTEL LIFE 3D` emblem, green `DIRTY CASH` tile, gold `CLEAN CASH` tile, **8-segment Heat Level bar**, rounded pill nav buttons `PROPERTIES`/`RECRUITS`/`ROUTES`/`TURF WARS` w/ live badges, slim secondary objective/stats/FPS row, bottom-right `WORLD MAP`/`FRONTS`/`MANAGE CREW` quick action tiles beside the minimap), **bottom-left proximity recruit cards (max 3 shown + `+X MORE CREW` badge)**, and 4 rounded scrollable drawers (`RECRUITS`, `TURF WARS`, `PROPERTIES`, `ROUTES`). Reused pre-allocated rounded brushes (`Hud*Brush`) inside `RebuildDynamicPanels()` (rebuilt only on `UiRevision` change — zero per-frame allocation or brush leaks), preserved the full handheld mobile smartphone UI, and fixed `SBox::Padding` in `MakeHeatSegment` by placing spacing on `SHorizontalBox::Slot()`.
  - `scripts/cartel_life_3d/CITY_AND_EMPIRE_DESIGN.md`: added Section 8 covering citizen wealth tiers/stats/job gating, endless takeover loop, proximity cards, and bonus gameplay/map-design suggestions.
- **Validation (Linux container)**: static C++ audit (`CPP_FILES=13`, balanced braces/parens/brackets, all 105 `Sub->` calls verified, zero brush growth on rebuild, explicit `~SCartelHudWidget()` destructor, 16 template files intact), `tests/jinky-game-projects.test.ts`, `compile_applet`, and `lint_applet` executed. **VERIFIED (Linux only)** — Windows UE 5.9 compile/playtest pending. No `.git` remote in this container.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.442 — 2026-12-29 — CartelLife3D v2 Gameplay Systems: Wanted Stars, Corrupt Cop, Market Spikes, Cartel Diplomacy, Street Errands, Auto-Save, Fast Travel & Empire Ops

- **Why**: User requested implementing all 6 gameplay suggestions from `CITY_AND_EMPIRE_DESIGN.md` plus additional enhancements before final-build testing.
- **What changed** (all within existing 16 template files under `scripts/cartel_life_3d/template/` so `installCartelLifeModule()` remains exact at 16 files):
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `ECartelNpcRole::CorruptCop`, `ECartelStationKind::ErrandBoard`, `ECartelStationKind::FastTravelSign`, and v2 gameplay state fields (`bCrewLookoutBusted`, `bCrewPackerBusted`, `bCrewRunnerBusted`, `CrewMorale`, `RedlineStanding`, `JackalsStanding`, `RedlineTruceDays`, `JackalsTruceDays`, `bSmugglingRunDoneToday`, `DemandSpikeStrain`, `DemandSpikeNeighborhood`, `DemandSpikeMultiplier`, `MarketEventTitle`, `ErrandsCompletedToday`, `TotalErrandsCompleted`, `BribesPaidCount`, `CurrentZoneName`, `LastAutoSaveLabel`).
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: implemented **Wanted Stars (1–5)** (`GetWantedStars`/`GetWantedStarsString`) with passive Heat cooling inside safe zones/hiding spots; **Corrupt Cop / Bribe Contact (`Sgt. Morales`)** (`BribeCorruptCop`, `GetHeatBribeCost`) + **Crew Bailout** (`BailOutCrewMember`, `GetCrewBailCost`); **Dynamic Market Demand Spikes (+35%)** & rotating **Daily District Events** (`RollDailyMarketAndEvent`, `GetMarketMultiplierForSale`); **Cartel Diplomacy** (`NegotiateTruce`, `GetTurfBribeCost` with 25% standing discount, overnight hostile skirmishes); **Street Errands / Odd Jobs** (`RunStreetErrand`: Lookout `+$85`, Courier `+$120`, Repair `+$160`, max 3/day, clean cash & suspicion drop); **Crew Morale** (`BoostCrewMorale`, `+1` pack/sell bonus at `>=70%`); **Airfield & Overseas Smuggling** (`BuyAirportAsset`, `RunOverseasSmuggling` `5 Bags -> $1,850+ Dirty`, once/day); **Persistent Auto-Save** (non-destructive Slot 1 auto-load on boot + silent save every 45s & on key actions); and **Fast Travel Signposts** (`FastTravelToZone` supporting both current-map teleports and automatic `OpenLevel()` via `FPackageName::DoesPackageExist("/Game/Maps/" + TargetMap)` once multi-map levels exist). Added `ErrandBoard`, 4 `FastTravelSign` markers, and `Sgt. Morales` to `PopulateWorldEntities()`; expanded Burner Phone to tabs `0..3`; fixed `FLOWED` → `FLOWN` typo in `GetOpsAndTravelSummary()`.
  - `scripts/cartel_life_3d/template/CartelEntities.cpp`: added `ErrandBoard`, `FastTravelSign`, and `CorruptCop` visuals/prompts; scaled `UpdatePoliceBehavior()` detection radius, suspicion rate, and chase speed by Wanted Stars + `Police Crackdown` event multiplier and respected `!St.bCrewLookoutBusted`.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: added color-coded top-left **Wanted Stars** + daily `MarketEventTitle` row, `Save:` indicator in clock row, new Burner Phone **Tab 3: `Jobs & Travel`** (Errands, Corrupt Cop/Crew Ops, Airfield/Smuggling, Fast Travel), Redline/Jackals Truce buttons + standing/discount readout in Tab 2 (`Gear & Turf`), Morale/`BUSTED` readout in Tab 1 (`Crew`), and updated `Help [F1]` text.
  - **Follow-up (`v1.6.442` mobile smartphone UI)**: redesigned the Burner Phone drawer into a **handheld smartphone** anchored bottom-right (`338×614px`, fits cleanly at 720p+) using `FSlateRoundedBoxBrush` / `FButtonStyle` with metallic rounded titanium bezel, clickable side power/lock button & left volume/mute switches, **Dynamic Island** camera/speaker pill, live status bar (`FormatClock()`, signal bars, `5G`, time-scaled battery), **Home Screen (`PhoneTabIndex = -1`)** with big clock/zone/cash/wanted hero card, Market Spike alert banner, `2×2` rounded app icon tiles with live notification badges (`Supply`, `Crew`, `Gear & Turf`, `Jobs & Travel`), quick shortcuts (`Save`, `Display`, `Help`), scrollable app screens, translucent bottom app dock, and clickable Home gesture bar. Added explicit `~SCartelHudWidget()` destructor in `.cpp` for MSVC incomplete-type safety on forward-declared Slate structs.
- **Validation (Linux container)**: static C++ audit (`CPP_FILES=13, ISSUES=0`), `12/12` `tests/jinky-game-projects.test.ts` passed (`816ms`), `compile_applet` and `lint_applet` executed. **VERIFIED (Linux only)** — Windows UE 5.9 compile/playtest pending. No `.git` remote in this container.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.441 — 2026-12-29 — CartelLife3D v2: Blender 5.3.1 1-Shot Plot Buildings Pack & Confirmed `CitySampleVehicles` Fleet Traffic

- **Why**: User confirmed `v1.6.440` was pushed and provided exact Windows PowerShell folder listing for `cartellife3d\Content\CitySampleVehicles` (`vehicle01_Van`, `vehicle02_Car`, `vehicle03_Car`, `vehicle04_Truck`, `vehicle05_Car`, `vehicle06_Car`, `vehicle07_Car`, `vehicle08_Trailer`, `vehicle08_Truck`, `vehicle09_Van`, `vehicle10_Bus`, `vehicle11_Truck`, `vehicle12_Car`, `vehicle13_Car`).
- **What changed**:
  - `scripts/blender_cartel_plots/` (new 1-shot Blender 5.3.1 pack following `AGENTS.md`): 10 individual `.py` + matching `{"code": ...}` `.json` files (`01_room_motel`, `02_apartment_flat`, `03_suburban_house`, `04_laundromat_business`, `05_nightclub_front`, `06_warehouse_hall`, `07_vehicle_lot`, `08_weapons_shop`, `09_mansion_estate`, `10_airport_hangar`), single-source-of-truth `build_all_cartel_plots.py` / `all_cartel_plots.json`, `manifest.json`, and `README.md`. Exports separate `SM_CL_*.glb` files to `cartellife3d\Content\Models\` with Desktop fallback.
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `ECartelVehicleKind` (`PlayerSedan`, `TrafficCar`, `CargoVan`, `FreightLorry`, `CityCoach`, `TrashTruck`, `PoliceCruiser`).
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: upgraded `ACartelVehicle` with `ConfigureVehicle()`, `Tick()` ambient route cruising (auto-brakes when player steps into lane, spins all 4 wheels, snaps Z to ground), folder-specific `AssetRegistry` lookup across confirmed `CitySampleVehicles` folders with class-sized primitive fallbacks, and flashing red/blue roof lightbar for `PoliceCruiser`.
  - `scripts/cartel_life_3d/template/CartelCharacter.cpp`: updated enter/exit toasts to display the actual driven vehicle label (`GetVehicleLabel()`) so players can drive/hijack any fleet vehicle with `[F]`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: kept player's `vehicle06_Car` and spawned live ambient traffic loop (`vehicle10_Bus` City Coach, `vehicle01_Van` Cargo Van, `vehicle04_Truck` Freight Lorry, `vehicle11_Truck` Trash Truck, `vehicle05_Car` City Sedan, and `vehicle02_Car` Police Cruiser).
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: updated `_ensure_always_cook_dirs()` to cook all confirmed fleet folders (`vehicle06_Car`, `vehicle01_Van`, `vehicle02_Car`, `vehicle04_Truck`, `vehicle05_Car`, `vehicle08_Truck`, `vehicle10_Bus`, `vehicle11_Truck`) plus `/Game/Models` when present; added `_try_import_blender_plot_glb()` so exported `Content/Models/SM_CL_*.glb` plot buildings auto-import at street level (falling back seamlessly to hollow `Downtown_West`-material shells).
  - `scripts/cartel_life_3d/CITY_AND_EMPIRE_DESIGN.md`: updated delivery sequence status for `v1.6.441` / `v1.6.442`.
  - **Follow-up (`v1.6.441` auto-export)**: added `os.environ.get("CL_MODELS_OUT_DIR")` to all 10 plot scripts + `build_all_cartel_plots.py`/`all_cartel_plots.json`; added `CARTEL_EXPECTED_PLOT_GLBS`, `PlotModelsExportSummary`, and `exportCartelLifePlotModels()` to `server/services/jinky-game-projects.ts` (reusing `resolveBlenderExecutablePath()`) and wired it automatically into `buildCartelLifePbrMap()` before launching `UnrealEditor-Cmd.exe` (skips cleanly once all 10 `.glb`s exist, non-blocking fallback if Blender isn't configured); added unit test in `tests/jinky-game-projects.test.ts`.
- **Validation (Linux container)**: `py_compile` passed (`12` `.py` files + `11` `.json` payloads, `__pycache__` cleaned), static C++ audit passed (`13` `.h/.cpp` files, `CPP_ISSUES: NONE`), `12/12` `jinky-game-projects` tests passed, `compile_applet` and `lint_applet` run at turn end. No `.git` remote in this container.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.440 — 2026-12-29 — CartelLife3D v2 Foundation: Graphics Settings (`[O]`), Rooftop-Safe Plot Spawning, Single Patrol Cop & Start-From-Nothing Loop

- **Why**: User selected **Option 2** (Blender 5.3.1 plot buildings with furnished interiors reusing `Downtown_West` assets) and reported live issues: lag with no graphics options menu, some plots spawning on top of `Downtown_West` roofs, wanting only **1 patrol cop**, and wanting to start broke (`$0`/nothing) by robbing pedestrians → buying from a local dealer → selling → laundering, plus a master multi-map empire design.
- **What changed**:
  - `scripts/cartel_life_3d/CITY_AND_EMPIRE_DESIGN.md`: new master blueprint for Option 2 (all plots, homes, businesses, warehouses S/M/L, car/truck lots, weapons shop, airport, vehicles/lorries, recruit roles, stats, random events, multi-map architecture, and delivery sequence).
  - `scripts/cartel_life_3d/template/CartelTypes.h`: added `Pedestrian` and `Dealer` to `ECartelNpcRole`; reset starter values to broke/street (`CashDirty=0`, `CashClean=0`, `RawUnits=0`, `BaggedUnits=0`, `CuttingAgent=0`, `DeadDropReadyUnits=0`, `Reputation=0`, `Heat=0.0`); added v2 progression/stat fields (`HomeTier`, `WarehouseTier`, `VehicleTier`, `WeaponTier`, `CombatStat`, `StealthStat`, `CharismaStat`, `bHasBodyguard`, `bOwnsAirport`, `bOwnsPlane`, `PedestriansRobbed`, `ActiveEventTitle`).
  - `scripts/cartel_life_3d/template/CartelGameMode.{h,cpp}`: bound `EKeys::O` (`bExecuteWhenPaused = true`) to `OnToggleSettings()`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: added `bSettingsOpen` / `ToggleSettings()` and persistent `UGameUserSettings` controls (`Low`/`Med`/`High`/`Epic`, `1280x720`–`2560x1440`, `Fullscreen`/`Borderless`/`Windowed`, Res Scale `50%`–`100%`, `VSync`, FPS Cap `30`/`60`/`120`/`Unlimited`); added gentle FPS cvars (`r.VolumetricFog 0`, `r.Shadow.Virtual.Enable 0`); removed **`Officer Diaz`** so **only 1 patrol cop (`Officer Bell`)** patrols the district; spawned 6 roaming `Pedestrian` NPCs and 1 local `Dealer` (`Trey (Dealer)`); implemented pedestrian robbery (`$20–$165 Clean` with stat check & fightback risk), bag sales to pedestrians, `$60` Raw buys from `Trey (Dealer)`, stat-based Rival clashes, non-destructive JSON persistence for v2 fields, and updated broke-start objectives.
  - `scripts/cartel_life_3d/template/CartelEntities.cpp`: added `Pedestrian` (varied outfits/heads keeping `m_004` exclusive to player) and `Dealer` visuals, patrol movement, and prompts.
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: added **`Settings [O]`** button and full **Graphics & Display Settings** overlay drawer, hid unused 2nd cop dot on minimap, and updated `F1` Help & controls strip.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: fixed rooftop-spawning plots by tightening `_trace_ground_z()` (`ref_z + 240` down to `ref_z - 360`, rejecting hits `> ref_z + 180`) and adding `_find_street_level_spot()` radial nudge; anchored markers relative to resolved street-level plot centers.
- **Validation (Linux container)**: `py_compile`, static C++ audit (`16` template files, `23/23` markers, `CPP_ISSUES: NONE`, `Officer Diaz` removed), `16/16` Node tests, `compile_applet`, and `lint_applet` passed. Windows rebuild/playtest pending.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.439 — 2026-12-29 — CartelLife3D: 5 Real Plot Buildings (`Downtown_West` Materials), `m_004` Player, `vehicle06` Car & Grounded Station Polish

- **Why**: Live Windows screenshot (`image_0716a0bf.png`, 46 FPS) confirmed real `Downtown_West` city + `CitySampleCrowd` player/NPCs working cleanly; user reported missing buildings for the 5 plots (naked colored station cubes on the open plaza) and requested **`vehicle06`** and character **`m_004`**.
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `base_z` to `_spawn_building_shell()`, added `_find_downtown_west_materials()` (reuses real `Downtown_West` brick/concrete/wood/tile/trim materials with zero extra cook cost), strips stale `CL_Plot_*` actors on rebuild, spawns 5 hollow walkable plot buildings (`CL_Plot_Safehouse`, `CL_Plot_Laundromat`, `CL_Plot_GrowHouse`, `CL_Plot_Warehouse`, `CL_Plot_Mansion`) seating their stations flush inside (`base_z + 8cm`), and dynamically adds `CitySampleVehicles/*vehicle06*` to `DefaultGame.ini` `+DirectoriesToAlwaysCook`.
  - `scripts/cartel_life_3d/template/CartelCharacter.cpp`: switched player head from `m_001` to `m_004`.
  - `scripts/cartel_life_3d/template/CartelEntities.cpp`: gave Police NPC head `m_001` (player uniquely owns `m_004`), added `AssetRegistry` auto-discovery for **`vehicle06`** (falling back to `vehicle02_Car`), muted neon station colors to gritty dark wood/steel/slate with softer lights, and stopped spinning furniture cubes (`TurfMarker` light pulses only, keeping `PulseAccum` advancing).
- **Validation (Linux container)**: `py_compile`, static C++ audit (`13` files, `23/23` markers, `m_004` + `vehicle06`), `16/16` Node tests, `compile_applet`, and `lint_applet` passed. Windows rebuild/playtest pending.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.438 — 2026-12-29 — Fix CL3D-005 (Raise `Package .exe` timeout to 45 minutes for 4K Fab texture cooks)

- **Why**: Windows confirmed `Build PBR Map` succeeded (`CL3D-004` resolved!), and `Package .exe` cooked `2,358 / 2,801` packages (`84%`) with zero errors before hitting the old `15 minute` (`900_000ms`) timeout while encoding 4K `Downtown_West` textures.
- **What changed**:
  - `server/services/jinky-game-projects.ts`: raised `PACKAGE_EXE_TIMEOUT_MS` from `900_000` (15 min) to `2_700_000` (45 min).
  - `src/components/jinky/JinkyGameProjectsSection.tsx`: raised `package-exe` UI timeout from `960_000` (16 min) to `2_760_000` (46 min).
- **Validation (Linux container)**: `16/16` Node tests, `compile_applet`, and `lint_applet` passed. Windows re-package pending.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.437 — 2026-12-29 — Fix CL3D-004 (`build_cartel_life_world.py` Save As via `EditorLoadingAndSavingUtils.save_map`)

- **Why**: Windows confirmed `Cartellife3dEditor` DLL compiled cleanly (`CL3D-003` resolved), and `build_cartel_life_world.py` detected `/Game/Downtown_West/Maps/Demo_Environment`, but `EditorAssetLibrary.duplicate_asset()` failed on the loaded `UWorld` map with streaming sub-levels.
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: replaced `duplicate_asset()` + reload with `unreal.EditorLoadingAndSavingUtils.save_map(world, "/Game/Maps/L_CartelBlock_Main")` (UE 5.x official Save As API — keeps all streaming sub-levels, properly renames the `UWorld` package, and never saves/modifies `Demo_Environment.umap`), with `EditorLevelLibrary.get_editor_world()` fallback and delete-and-retry if needed.
- **Validation (Linux container)**: `py_compile` passed (`__pycache__` removed), `16/16` Node tests passed, `compile_applet` and `lint_applet` passed. Windows re-test pending.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.436 — 2026-12-29 — Fix CL3D-003 (`CartelEntities.{h,cpp}` `TObjectPtr`, `CartelGameSubsystem.cpp` `FMath::Lerp` & `LaundromatBuySign`)

- **Why**: Windows `Build PBR Map` Editor DLL compile (`ExitCode=6`, `33.90s`) hit 3 C++ errors (`C2664` `TObjectPtr<UAnimSequence>` binding, `C2039` `FVector::Lerp`, `C2838` `ECartelStationKind::LaundromatSign`); `SCartelHudWidget.cpp`, `CartelGameMode.cpp`, `Cartellife3d.cpp`, and `Module.Cartellife3d.gen.cpp` compiled cleanly.
- **What changed**:
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: changed `UpdateCrowdLocomotionAnim` parameter 5 from `UAnimSequence*&` to `TObjectPtr<UAnimSequence>&` and compared `Target != InOutActiveAnim.Get()`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: changed `FVector::Lerp(..., 0.35f/0.55f)` to `FMath::Lerp(..., 0.35/0.55)` (`double` literals for UE 5.9 `TVector<double>`) and changed `ECartelStationKind::LaundromatSign` to `ECartelStationKind::LaundromatBuySign`.
- **Validation (Linux container)**: static C++ audit (`13` `.h/.cpp` files balanced, zero banned patterns), `16/16` Node tests, `compile_applet`, and `lint_applet` passed. Windows re-test pending.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.435 — 2026-12-29 — CartelLife3D Real Epic/Fab Assets Integration (`Downtown_West`, `CitySampleCrowd`, `CitySampleVehicles`)

- **Why**: User's Windows PowerShell confirmed `Downtown_West`, `CitySampleCrowd`, and `CitySampleVehicles` are already installed inside `cartellife3d\Content\` (exact paths verified; `GAS` migration still ~45% and no longer required because `CitySampleCrowd` ships full bodies, outfits, heads, and `MTN_N_*` locomotion animations). Wired all three directly into `CartelLife3D` with zero manual asset renaming or marker placement.
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `_ensure_always_cook_dirs()` (writes `+DirectoriesToAlwaysCook` into `Config/DefaultGame.ini` for `/Game/CartelLife`, `/Game/CitySampleCrowd/Character/Male`, `/Game/CitySampleCrowd/Character/Anims`, `/Game/CitySampleVehicles/vehicle02_Car`), `_trace_ground_z()`, and `_build_from_downtown_west()` — **fixed clone order** to preload `Demo_Environment` read-only, delete/duplicate to `/Game/Maps/L_CartelBlock_Main` **first**, open the copy, place all `23` ground-traced `CL_Spawn_*` markers + `CL_PostProcess` + `CL_PlayerStart` + `CL_NavMeshBounds`, and save **only** `L_CartelBlock_Main` (leaving original `Demo_Environment` untouched).
  - `scripts/cartel_life_3d/template/Module.Build.cs`: added `"AssetRegistry"` to `PrivateDependencyModuleNames`.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added `FCartelRealAssets` helper (`AssembleCrowdCharacter`, `FindCrowdAnim`, `UpdateCrowdLocomotionAnim`, `SnapPointToGround`), explicit `AssetRegistry/IAssetRegistry.h` & `CollisionQueryParams.h`, `MakeUniqueObjectName()` for `CrowdParts`, awning-safe `+260cm / -600cm` ground trace, role-distinct dressed `CitySampleCrowd` NPCs (Police, Rival, Crew, Buyers), and `CitySampleVehicles/vehicle02_Car` (`No_Wheel` + glass + 4 spinning/steering wheels with origin-aware axle offset).
  - `scripts/cartel_life_3d/template/CartelCharacter.{h,cpp}`: wired dressed `CitySampleCrowd` player (`m_001` head + streetwear), visibility sync across all `CrowdParts` in 1st/3rd/hide/drive camera modes, and live Idle/Walk/Run animation updates in `Tick()`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: wrapped station, NPC, and vehicle spawns with `FCartelRealAssets::SnapPointToGround(...)`.
- **Validation (Linux container)**: `py_compile` passed (`__pycache__` removed), static C++ audit passed (`16` template files, `13` `.h/.cpp` files balanced, `23/23` `CL_Spawn_*` markers matched, `AssetRegistry` present), `16/16` Node tests passed, `compile_applet` succeeded, `lint_applet` (`tsc --noEmit`) passed. Windows cook/build/playtest pending.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.434 — 2026-12-29 — CartelLife3D Option A Overhaul (Checkerboard Shader Fix, Exposure Lock, 220m Multi-Block City & Auto Fab Mesh/Car Loader)

- **Why**: Live Windows screenshot (`image_f80f1069.png`) revealed white `WorldGridMaterial` checkerboard walls, blinding overexposure, red top-left UE screen warning behind HUD, a cramped `46m x 44m` block making the car useless, and cylinder/cube characters. User selected **Option A** (real free Fab packs + full core lighting/material/scale fix).
- **What changed**:
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: fixed UE 5.x roughness shader error (`srgb=False` before `SAMPLERTYPE_LINEAR_COLOR`) that caused white `WorldGridMaterial` fallbacks; added dark urban fallback colors + material compile report inside `CartelLife_MapBuild_Result.json`; locked `PostProcessVolume` manual exposure (`auto_exposure_method=AEM_MANUAL`, `bloom_intensity=0.14`, balanced overcast sun `2.35` & skylight `0.55`); expanded world to a `220m x 220m` multi-block city grid (`MainAve`, `SouthCross`, `NorthCross`, skyline blocks, raised curbs, spaced T1–T5 hubs, `23` `CL_Spawn_*` markers).
  - `scripts/cartel_life_3d/template/CartelCharacter.{h,cpp}`: added auto-loader for `/Game/CartelLife/Characters/SK_Player` (`SK_NPC` fallback + optional `ABP_CartelHuman`) hiding placeholder cylinders automatically; delegated `IsInsideApartment()` to `UCartelGameSubsystem::IsPointInsideSafeZone`; pulled car camera back for larger streets.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added role-specific auto-loader (`SK_Police`, `SK_Buyer`, `SK_Rival`, `SK_Crew`, `SK_NPC` fallback + `ABP_CartelHuman`) on `ACartelNPC`; added optional `SM_PlayerCar` loader on `ACartelVehicle`; boosted car speed (`1480` fwd) and clamped driving to `Sub->GetWorldMinBounds/MaxBounds`; switched police safe-zone checks to `Sub->IsPointInsideSafeZone`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.{h,cpp}`: added `RecomputeWorldBounds()`, `ApplyMoodyExposureSettings()` (runtime exposure lock + `DisableAllScreenMessages` to hide red top-left UE debug warnings), `IsPointInsideSafeZone()`, `GetZoneLocation()`; updated fallback block & NPC spawns to `220m` district coordinates; lowered day/night sun intensities (`2.45` midday / `0.42` night).
  - `scripts/cartel_life_3d/template/SCartelHudWidget.cpp`: updated `UpdateMinimapDots()` to dynamically project against `Sub->GetWorldMinBounds/MaxBounds`.
  - `scripts/cartel_life_3d/FAB_CITY_INTEGRATION_GUIDE.md`: added step-by-step guide for free Epic/Fab packs (`Downtown West Modular Pack`, `City Sample Vehicles`, `City Sample Crowds`, `Game Animation Sample`), auto-swap mesh names, and dropping `CL_Spawn_*` markers inside a real city map.
- **Validation (Linux container)**: `py_compile` passed (`__pycache__` removed), static C++ audit passed (`13` files, `23/23` markers, `0` errors), `16/16` Node tests passed. Windows build/playtest pending.
- **Dependencies**: none added, removed, or upgraded.

## v1.6.433 — 2026-12-29 — CartelLife3D Phase 4 (Negotiation & Loyalty, Custom Strains, Drivable Car, Stealth/Minimap/Audio, Victory Stats & Mesh Swap Guide)

- **Why**: Complete all remaining planned `CartelLife3D` Phase 4 features before the user's end-of-build Windows compile & playtest.
- **Gameplay & entities (`scripts/cartel_life_3d/template/*`)**: Added `ECartelStrain` (`Standard`/`SilverHaze`/`MidnightGold`) + buyer `PreferredStrain` (`+15%` match bonus), repeat-customer Loyalty (`Marco`/`Nadia`/`Trev`), interactive **Street Deal Negotiation** drawer (`Fair 100%` / `Push +15%` / `Hardball +30%`), drivable `ACartelVehicle` street sedan (`[F]` enter/exit, headlights, clamped drive bounds), `HidingSpot` dumpsters (`3x` faster suspicion cooling), `PlayCartelSfx()` optional `/Game/CartelLife/Audio/S_*` drop-in hooks, **Victory / Endgame Stats** screen with lifetime tracking (`TotalDirtyEarned`, `TotalCashWashed`, `BestPuritySold`, `TimesBusted`), and non-destructive JSON save/load persistence.
- **HUD, map & guide (`SCartelHudWidget.{h,cpp}`, `build_cartel_life_world.py`, `MIXAMO_FAB_CHARACTER_SWAP.md`)**: Added Strain buttons in Phone Tab 0, bottom-right live **Corner Minimap / Radar** (Player, Car, Police dots), Deal & Victory drawers, updated `F1` Help & `F2` Dev Panel (`Victory Stats`), 3 new `CL_Spawn_*` markers (`23` total), and an optional step-by-step Mixamo/Fab skeletal mesh + audio drop-in guide.
- Files: `scripts/cartel_life_3d/template/CartelTypes.h`, `scripts/cartel_life_3d/template/CartelEntities.h`, `scripts/cartel_life_3d/template/CartelEntities.cpp`, `scripts/cartel_life_3d/template/CartelCharacter.h`, `scripts/cartel_life_3d/template/CartelCharacter.cpp`, `scripts/cartel_life_3d/template/CartelGameSubsystem.h`, `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`, `scripts/cartel_life_3d/template/SCartelHudWidget.h`, `scripts/cartel_life_3d/template/SCartelHudWidget.cpp`, `scripts/cartel_life_3d/build_cartel_life_world.py`, `scripts/cartel_life_3d/MIXAMO_FAB_CHARACTER_SWAP.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `py_compile` passed, static C++ audit passed across 13 `.h/.cpp` files & 23 map markers, `16/16` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows build/test now ready.
- Dependencies: none.

## v1.6.432 — 2026-12-29 — CartelLife3D Phase 3 (T4 Warehouse, T5 Mansion, Active Crew, Rival Turf Wars, Black Market Upgrades & 3-Tab Phone)

- **Why**: Complete Phase 3 empire progression, crew delegation, rival turf control, upgrades, and expanded T1–T5 neighborhood for `CartelLife3D` (Windows testing deferred until final phase per user).
- **Gameplay & entities (`scripts/cartel_life_3d/template/*`)**: Added `Rival` NPC role, `WarehouseSign`/`WarehouseRack`/`MansionSign`/`VaultDesk`/`TurfMarker` stations, T4 Warehouse (`$28k Clean`, `+8 Raw/day`, safe hub), T5 Hillside Mansion (`$65k Clean` victory, `5%` auto-wash, safe hub), Active Crew (`Kieran` Lookout `-28%` suspicion, `Dante` Packer `4 Raw/night`, `Sasha` Runner `3 Bags/night`), Rival Turf Wars (`Alley / Redline`, `North Block / Iron Jackals`, bribe or fight, `+$350 Dirty/day` each), Black Market Upgrades (`Backpack`, `Shoes`, `Scrambler`, `Security`), strict per-hub `CashPallet` visibility, non-destructive save/load fields, and updated `BuildFallbackStreetBlock()` (Alley walls shifted east to avoid T5 overlap).
- **HUD & map (`SCartelHudWidget.{h,cpp}`, `build_cartel_life_world.py`)**: Upgraded Burner Phone (`Tab`) to 3 tabs (`Supply & Orders`, `Crew`, `Gear & Turf`), added Backpack `Pack X/Y` & `L/G/WH/M` HUD readouts, updated `F1` Help, added T4/T5/Turf controls to `F2` Dev Panel, expanded ground/road/curbs/stripes/`NavMeshBoundsVolume`, added T4/T5 building shells + lights, shifted Alley walls east, and added 8 new `CL_Spawn_*` markers (20 total).
- Files: `scripts/cartel_life_3d/template/CartelTypes.h`, `scripts/cartel_life_3d/template/CartelEntities.h`, `scripts/cartel_life_3d/template/CartelEntities.cpp`, `scripts/cartel_life_3d/template/CartelCharacter.h`, `scripts/cartel_life_3d/template/CartelCharacter.cpp`, `scripts/cartel_life_3d/template/CartelGameSubsystem.h`, `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`, `scripts/cartel_life_3d/template/SCartelHudWidget.h`, `scripts/cartel_life_3d/template/SCartelHudWidget.cpp`, `scripts/cartel_life_3d/build_cartel_life_world.py`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `py_compile` passed, static C++ audit passed across 13 `.h/.cpp` files & 20 map markers, `16/16` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows build/test deferred until final phase.
- Dependencies: none.

## v1.6.431 — 2026-12-29 — CartelLife3D Phase 2 (Mixing/Purity lab, T3 Grow House, dynamic cash stacks, rounded characters, upgraded HUD & PBR street block)

- **Why**: Continue building `CartelLife3D` realism and gameplay depth (Phase 2) without manual downloads or touching `CouchToCartel59`.
- **Gameplay & characters (`scripts/cartel_life_3d/template/*`)**: Added `MixingTable` (`1 Raw + 1 Cut -> 2 Raw`, lowers purity), buyable T3 Suburban **Grow House** (`$12,000 Clean`, `+4 Raw/day` passive harvest + slight purity recovery), strict per-hub `CashPallet` visibility with `UpdateCashStackScale()`, rounded `Cylinder` player/NPC limbs, distinct buyer outfits (`Nadia`/`Trev`), Police duty belt & curfew flashlight (`21:00–05:00`), purity-weighted buyer payouts & Heat, non-destructive `cuttingAgent`/`mixPurity` save/load, `GetRankTitle()`, and `GetActiveObjectiveText()`. Also restored dropped `BuildVisuals()` local declarations and fixed `PackingTable` `DetailLoc` (`-35.f` cm) in `CartelEntities.cpp`.
- **HUD & world (`SCartelHudWidget.{h,cpp}`, `CartelGameSubsystem.cpp`, `build_cartel_life_world.py`)**: Added Rank, Cut, Purity %, Grow House status, dynamic `SProgressBar` Suspicion meter, top-center Objective distance tracker (`OBJ: Target — Xm`), Phone `+4 Cut ($120)` button, updated `F1` Help & `F2` Dev Grow House controls, raised concrete curbs, dashed yellow center line, crosswalk bars, awnings/window trims, parked sedan/van silhouettes, streetlamp arms/bulbs, T3 Grow House shell, expanded `NavMeshBoundsVolume`, and 4 new `CL_Spawn_*` markers.
- Files: `scripts/cartel_life_3d/template/CartelTypes.h`, `scripts/cartel_life_3d/template/CartelEntities.h`, `scripts/cartel_life_3d/template/CartelEntities.cpp`, `scripts/cartel_life_3d/template/CartelCharacter.cpp`, `scripts/cartel_life_3d/template/CartelGameSubsystem.h`, `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`, `scripts/cartel_life_3d/template/SCartelHudWidget.h`, `scripts/cartel_life_3d/template/SCartelHudWidget.cpp`, `scripts/cartel_life_3d/build_cartel_life_world.py`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `py_compile` passed, static C++ template checks clean across 13 `.h/.cpp` files, `16/16` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows sync & test pending (`v1.6.430` + `v1.6.431`).
- Dependencies: none.

## v1.6.430 — 2026-12-28 — Fix CL3D-002 (`Build PBR Map` exit code 1: auto Editor DLL compile, `-ExecutePythonScript`, full log diagnostics)

- **Why**: User's Windows **Build PBR Map** run exited in `8.53s` with code `1` right after `Exiting ShaderCompilingThread` and no Python error output (`CL3D-002`). Three causes: missing/uncompiled `Cartellife3dEditor` DLL, `-run=pythonscript` lacking `LevelEditorSubsystem`, and missing `-stdout -FullStdOutLogOutput -abslog=...`.
- **Fixed (`server/services/jinky-game-projects.ts`, `scripts/cartel_life_3d/build_cartel_life_world.py`, `src/components/jinky/JinkyGameProjectsSection.tsx`)**: Auto-compiles `<Module>Editor Win64 Development` via `Build.bat` when missing/stale, launches `UnrealEditor-Cmd.exe` with `-ExecutePythonScript=... -unattended -nop4 -nosplash -stdout -FullStdOutLogOutput -abslog=...` and `CL_AUTO_QUIT=1`, writes `CartelLife_MapBuild_Result.json`, reads `Saved/Logs/CartelLife_MapBuild.log` + `diagnoseMapBuildFailure()` on failure, adds `_safe_set_prop()` + `UnrealEditorSubsystem` fallback + `quit_editor()`, and raises UI timeout to `600s` with `editorBuilt`/`logPath` output.
- **Tests (`tests/jinky-game-projects.test.ts`)**: Added coverage for `resolveUnrealBuildScriptPath()`, auto `Build.bat` invocation, `-ExecutePythonScript` flags, and `diagnoseMapBuildFailure()` + log tail extraction.
- Files: `server/services/jinky-game-projects.ts`, `scripts/cartel_life_3d/build_cartel_life_world.py`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `tests/jinky-game-projects.test.ts`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `py_compile` clean, `16/16` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows re-test pending.
- Dependencies: none.

## v1.6.429 — 2026-12-28 — Fix CL3D-001 (`C4458` shadowing) & automate CC0 PBR texture download + 1-click Build PBR Map button

- **Windows progress**: `Cartellife3d` compiled `28/33` MSVC actions cleanly on the first attempt; fixed the only two `error C4458` shadowing errors in `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}` (`bHidden` → `bInHidden`, `Mesh` → `LimbMesh`).
- **Zero-manual-download PBR & 1-click map build (`server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `scripts/cartel_life_3d/build_cartel_life_world.py`)**: `installCartelLifeModule()` now automatically runs `fetch_pbr_textures.py` using UE 5.9's bundled Python; added **`Build PBR Map`** button (`POST /api/jinky/game-builder/projects/build-cartel-life-map`) running headless `UnrealEditor-Cmd.exe` and auto-updating `DefaultEngine.ini`, plus `PBR Textures`/`PBR Map` badges and live `pbr:` progress streaming.
- **Tests (`tests/jinky-game-projects.test.ts`)**: Added tests for `resolveUnrealPythonCandidates()` and `buildCartelLifePbrMap()`.
- Files: `scripts/cartel_life_3d/template/CartelEntities.h`, `scripts/cartel_life_3d/template/CartelEntities.cpp`, `scripts/cartel_life_3d/build_cartel_life_world.py`, `server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `tests/jinky-game-projects.test.ts`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `py_compile` + C4458 assertions clean, `15/15` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows re-package pending.
- Dependencies: none.

## v1.6.428 — 2026-12-28 — CartelLife3D Phase 1 (playable 1st/3rd-person UE 5.9 game, auto ambientCG PBR fetcher, Game Builder recipe)

- **New standalone 3D game (`scripts/cartel_life_3d/template/*`)**: Added 16 single-source UE 5.9 C++/C# template files (`Module.*`, `CartelTypes.h`, `CartelEntities.{h,cpp}`, `CartelCharacter.{h,cpp}`, `CartelGameMode.{h,cpp}`, `CartelGameSubsystem.{h,cpp}`, `SCartelHudWidget.{h,cpp}`) with `WASD`/mouse look, `Shift` sprint, `C` crouch, `Space` jump, `E` interact, `V` 1st/3rd-person camera toggle, animated Buyers/Police/Crew, curfew (`21:00–05:00`), chase/bust + flashing beacon, Burner Phone (`Tab`/`P`), Help (`F1`/`H`), Dev Panel (`F2`), 3-slot JSON saves (`F5`/`F9`), day/night dynamic sun, strict owned-hub Cash Pallet visibility, playable fallback street block, and `CL_Spawn_*` marker binding.
- **Zero-manual-download PBR & zero-bake map builder (`scripts/cartel_life_3d/fetch_pbr_textures.py`, `scripts/cartel_life_3d/build_cartel_life_world.py`)**: Added CC0 `1K` JPG ambientCG fetcher (HTTPS-only, 25 MB cap, zip-traversal check, offline fallback) and UE 5.9 dynamic zero-bake neighborhood builder wiring real PBR materials, `NavMeshBoundsVolume`, `PlayerStart`, and `CL_Spawn_*` markers.
- **Game Builder integration (`server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`)**: Added `cartel_life_3d` recipe, C2C pipeline guard, `installCartelLifeModule()` (16 files, UTF-8 BOM safe `.uproject`, idempotent `DefaultInput.ini` axes), `POST /api/jinky/game-builder/projects/install-cartel-life`, and **`Install CartelLife3D` / `Update CartelLife3D`** button.
- **Tests (`tests/jinky-game-projects.test.ts`, `tests/jinky-c2c-pipeline.test.ts`)**: Added `installCartelLifeModule()` unit test and updated recipe count (`3`) + guard test.
- Files: `scripts/cartel_life_3d/template/*` (16 files), `scripts/cartel_life_3d/fetch_pbr_textures.py`, `scripts/cartel_life_3d/build_cartel_life_world.py`, `server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `tests/jinky-game-projects.test.ts`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `0` lexer/include/`RoundToInt`/`py_compile` errors, `14/14` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows MSVC compile & playtest pending.
- Dependencies: none.

## v1.6.427 — 2026-12-28 — First Windows `.exe` milestone; fix UE59-011 (soft-lock, stash dead-end, Dev Panel, Save/Load, Cash Stack rule, hidden build warnings)

- **Windows milestone**: First standalone **`CouchToCartel59.exe`** compiled and ran outside Unreal Editor (`UE59-010` confirmed resolved).
- **Build warning visibility (`server/services/jinky-game-projects.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`)**: Added `extractPackageWarnings()`, widened RunUAT tail to `8000` chars, and auto-expanded **`Warnings / Cache notices`** even on successful `[OK]` `.exe` builds.
- **Gameplay & Dev Panel fixes (`scripts/c2c_ue59_cpp/template/C2CGameMode.{h,cpp}`, `C2CGameSubsystem.{h,cpp}`, `SC2CHudWidget.{h,cpp}`)**: Added **Street Exchange (30% fee)** in Market, **Supplier Re-Up (+10/+25)** in Routes + `+4/day` couch hustle, **Dev Panel (`F2` / `DEV`)**, **Load Save** in Help/Dev, non-destructive save loading + startup cash readout, and strict Cash Stack visibility (owned laundering hubs & owned houses only).
- **Tests (`tests/jinky-game-projects.test.ts`)**: Added `extractPackageWarnings()` unit test.
- Files: `server/services/jinky-game-projects.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `scripts/c2c_ue59_cpp/template/C2CGameMode.h`, `scripts/c2c_ue59_cpp/template/C2CGameMode.cpp`, `scripts/c2c_ue59_cpp/template/C2CGameSubsystem.h`, `scripts/c2c_ue59_cpp/template/C2CGameSubsystem.cpp`, `scripts/c2c_ue59_cpp/template/SC2CHudWidget.h`, `scripts/c2c_ue59_cpp/template/SC2CHudWidget.cpp`, `tests/jinky-game-projects.test.ts`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `0` lexer errors across 12 C++/C# files, `13/13` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows re-test pending.
- Dependencies: none.

## v1.6.426 — 2026-12-28 — Fix UE59-010 (`C2CGameSubsystem.cpp` `error C7595` `int64` `%d` format mismatch)

- **Windows progress**: `UE59-009` (`NetFxSDK`) confirmed resolved; `24/29` MSVC compile steps succeeded and `v1.6.425` `diagnosePackageFailure()` surfaced the lone compiler error in `C2CGameSubsystem.cpp(727)`.
- **Fixed (`scripts/c2c_ue59_cpp/template/C2CGameSubsystem.cpp`)**: Cast `FMath::RoundToInt(double)` (returns `int64` in UE 5.9) to `int32` in `AdvanceDay()` (`ProducedInt`) and `GetHeatSegments()`. Audited all remaining `Printf`/`RoundToInt` calls across the 12-file template.
- Files: `scripts/c2c_ue59_cpp/template/C2CGameSubsystem.cpp`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `7/7` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows re-package pending.
- Dependencies: none.

## v1.6.425 — 2026-12-28 — Plain-English RunUAT/UBT error hints & Windows confirmation of UE59-008 + live logs

- **Windows confirmations**: User's `CouchToCartel59` packaging run (`HTTP 207`, `40.16s`) confirmed `Install C++ Game`, `UE59-008` (`spawn EINVAL` fix), and `v1.6.424` live logging/details all work on Windows. Packaging stopped on missing `.NET Framework SDK` (`UE59-009`: `SwarmInterface` / `NetFxSDK`).
- **Improved (`server/services/jinky-game-projects.ts`)**: Added `diagnosePackageFailure()` turning common UE 5.9 Windows build errors (`NetFxSDK`/`SwarmInterface`, missing MSVC, missing Windows SDK, locked `.exe`/Editor files, first `C`/`LNK`/`CS`/`MSB` compiler error) into plain-English fix hints right in the log summary.
- **Tests (`tests/jinky-game-projects.test.ts`)**: Added unit tests for `diagnosePackageFailure()`.
- Files: `server/services/jinky-game-projects.ts`, `tests/jinky-game-projects.test.ts`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `12/12` Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; user Visual Studio `.NET Framework 4.8 SDK` install & re-package pending.
- Dependencies: none.

## v1.6.424 — 2026-12-28 — Live Game Builder activity feed, step-by-step install timings & HTTP/timeout diagnostics

- **Why**: Clicking **Install C++ Game** could appear stuck on the initial `[INFO]` line with no elapsed timer, no timeout, no HTTP/HTML diagnostics, and no live server-side stage output.
- **Backend live tracker & step logs (`server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`)**: Added `activeLiveJob` + `getLiveGameBuilderStatus()`, RunUAT stage classification & 40-line rolling buffer, `GET /api/jinky/game-builder/projects/live-status`, `[GameBuilder]` console logging for `install-cpp`, per-step `InstallCppStepLog[]` (`step`, `ok`, `detail`, `durationMs`), `durationMs`, `templateDir`, `uprojectUpdated`, UTF-8 BOM stripping before `JSON.parse` on `.uproject`, and explicit missing-template error messages.
- **Frontend live diagnostics (`src/components/jinky/JinkyGameProjectsSection.tsx`)**: Added `fetchJsonWithDiagnostics<T>()` (`AbortController` timeout + safe `response.text()` parse + HTTP status + elapsed ms), `250ms` elapsed ticker for every busy action, `1.2s` `/live-status` polling during `pkg:`/`cpp:`, spinning **Live Activity Bar** with scrolling RunUAT/compiler lines & **Cancel Wait**, `Installing (X.Xs)…` button label, `20s` install timeout, tooltip noting Jinky/model is not required, and auto-expanded step/error details.
- **Tests (`tests/jinky-game-projects.test.ts`)**: Added assertions for idle `getLiveGameBuilderStatus()`, UTF-8 BOM `.uproject` parsing, `steps[]`, `durationMs`, `templateDir`, and `uprojectUpdated`.
- Files: `server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `tests/jinky-game-projects.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `11/11` Node tests passed (`jinky-game-projects` + `jinky-c2c-pipeline`), `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows sync/re-run pending.
- Dependencies: none.

## v1.6.423 — 2026-12-28 — Standalone UE 5.9 C++ game module, Help menu, Queued Jobs & instant feedback HUD

- **Standalone C++ game module (`scripts/c2c_ue59_cpp/template/*`)**: Added 12 single-source UE 5.9 C++/C# template files implementing `AC2CGameMode`, `AC2CPlayerController` (`F1`/`H` Help, `R` Camera, `Esc` Close), `UC2CGameSubsystem` (persistent across T1–T5 maps, `PostLoadMapWithWorld` auto-HUD attach, `Saved/C2C/save_state.json`, tag/name/editor-label prop visibility), and `SC2CHudWidget` (top counters, 8-bar Heat Meter, live **FPS / ms** badge, **`NEXT STEP`** bar, **`NEXT DAY EST`** forecast, instant color-coded **Toast Banner**, **`ACTIVE TODAY (QUEUED JOBS)`** panel with `Undo`, collapsible **`RECENT ACTIVITY LOG`**, and **Routes / Tiers / Crew / Market / Turf / `? Help`** drawers).
- **Installers & pipeline wiring (`scripts/c2c_ue59_cpp/install_c2c_cpp_module.py`, `server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `scripts/build_c2c_ue59_hud_and_systems.py`, `src/components/jinky/JinkyGameProjectsSection.tsx`)**: Added single-source Python + TypeScript installers writing `Source/<Module>/...`, merging `.uproject` `Modules[]`, patching `DefaultEngine.ini` + `Config/C2C/cpp_module.json` (preserved on rebuilds), exposing `POST /api/jinky/game-builder/projects/install-cpp`, and adding the **`Install C++ Game` / `Update C++ Game`** button + `C++ Standalone` badge.
- **Tests (`tests/jinky-game-projects.test.ts`)**: Added `installC2cCppModule` integration test.
- Files: `scripts/c2c_ue59_cpp/install_c2c_cpp_module.py`, `scripts/c2c_ue59_cpp/template/Module.Target.cs`, `ModuleEditor.Target.cs`, `Module.Build.cs`, `Module.h`, `Module.cpp`, `C2CTypes.h`, `C2CGameMode.h`, `C2CGameMode.cpp`, `C2CGameSubsystem.h`, `C2CGameSubsystem.cpp`, `SC2CHudWidget.h`, `SC2CHudWidget.cpp`, `scripts/build_c2c_ue59_hud_and_systems.py`, `server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `tests/jinky-game-projects.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `22/22` targeted Node tests passed, all 12 C++/C# templates passed lexer balance + UHT `.generated.h` ordering + Python installer smoke test, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows MSVC compile & live `.exe` test pending.
- Dependencies: none.

## v1.6.422 — 2026-12-28 — Fix UE59-008 (Windows `spawn EINVAL` when running `RunUAT.bat`)

- **Fixed (`server/services/jinky-game-projects.ts`)**: Added `buildRunUatSpawnSpec()` so Windows `.bat`/`.cmd` scripts (such as `RunUAT.bat`) run via `cmd.exe /d /s /c "<quoted>"` with `windowsVerbatimArguments: true`, `shell: false`, proper path/argument quoting, and strict metacharacter rejection instead of direct `spawn(runUatPath, args, { shell: false })` (which throws `spawn EINVAL` on modern Node.js on Windows). Non-Windows `.sh` runners still spawn directly.
- **Tests (`tests/jinky-game-projects.test.ts`)**: Added unit tests verifying Windows `.bat` wrapping/quoting, unsafe character rejection, and direct `.sh` invocation.
- Files: `server/services/jinky-game-projects.ts`, `tests/jinky-game-projects.test.ts`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `10/10` targeted Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows re-run confirmation pending.
- Dependencies: none.

## v1.6.421 — 2026-12-28 — Multi-project Game Builder CRUD, Blank Starter Template & standalone Windows .exe packaging

- **Standalone Windows `.exe` packaging & launching (`server/services/jinky-game-projects.ts`)**: Added `resolveRunUatPath()`, `buildPackageExeArgs()` (`RunUAT.bat BuildCookRun -platform=Win64 -cook -allmaps -stage -pak -archive`; skips `-build` for Blueprint-only projects so no Visual Studio C++ compiler is required), `packageProjectToExe()` (`shell: false`, 15-min timeout), and `launchPackagedExe()` (detached launch outside Unreal Editor).
- **Multi-project management & blank starter template (`server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`)**: Added `listGameProjects()`, `createGameProject()` (metadata stored in `Config/PanelForge/project_meta.json`, avoiding `Content/Data/` DataTable popups), `deleteGameProject()` (`confirmed === true` + `realpath` direct-child containment), `saveSelectedProject()`, `blank_ue59_game` starter recipe with C2C pipeline guard, and 6 routes under `/api/jinky/game-builder/projects`.
- **Game Projects UI & live packaging log (`src/components/jinky/JinkyGameProjectsSection.tsx`, `src/components/jinky/JinkyGameBuilderPanel.tsx`, `src/components/jinky/JinkyC2cPipelineCard.tsx`)**: Added top collapsible **Game Projects & Standalone .exe** section (default open; other sections collapsed, storage key bumped to `v2`) with inline `+ New Game`, **Switch**, **Edit in UE**, **Package `.exe`** (`Development`/`Shipping`), **Play `.exe`**, inline **Confirm Delete**, docked **Project & Packaging Log**, and synced project/recipe selection into the pipeline card.
- **Tests (`tests/jinky-game-projects.test.ts`, `tests/jinky-c2c-pipeline.test.ts`)**: Added unit tests for slug sanitization, RunUAT arg generation (Blueprint-only vs C++), project create/list/delete safety, and updated recipe assertions (`2` recipes + `blank_ue59_game` guard).
- Files: `server/services/jinky-game-projects.ts`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameProjectsSection.tsx`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `src/components/jinky/JinkyGameBuilderPanel.tsx`, `tests/jinky-game-projects.test.ts`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `20/20` targeted Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows sync/live packaging pending.
- Dependencies: none.

## v1.6.420 — 2026-12-25 — Fix duplicate React keys in JinkyProjectManager

- Gave each sibling panel in `src/components/jinky/JinkyProjectManager.tsx` a unique React `key` suffix (`-action-feed`, `-game-starter`, `-workspace-browser`, `-route-planner`, `-website-planner`) to eliminate the 4 duplicate-key console errors on `activeProject.id` and `activeProject.id + '@' + activeSessionId`.
- Files: `src/components/jinky/JinkyProjectManager.tsx`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `compile_applet` and `lint_applet` (`tsc --noEmit`) run.
- Dependencies: none.

## v1.6.419 — 2026-12-25 — Generic Game Builder panel & collapsible UE/Blender/MCP UI

- **Project-generic pipeline backend (`server/services/jinky-c2c-pipeline.ts`)**: Added `listAvailableUnrealProjects()` scanning `storage/jinky-projects/*/*.uproject`, `BUILTIN_GAME_BUILDER_RECIPES`, safe `selectedProjectPath` override, and generic `/api/jinky/game-builder/pipeline/{status,run}` aliases while preserving `/api/jinky/c2c/pipeline/*` compatibility.
- **Unified collapsible Game Builder UI (`src/components/jinky/JinkyGameBuilderPanel.tsx`)**: Consolidated **Build Full Project**, **UE 5.9 Bridge & Project Settings**, **Blender Settings & Asset Presets**, **MCP Servers & Tool Adapter**, and **Local Creative Tools** into one panel with independent collapsible sections, `Expand all` / `Collapse all`, and `localStorage` persistence.
- **Generic buttons & workflow (`src/components/jinky/JinkyC2cPipelineCard.tsx`, `src/components/jinky/JinkyUnrealMcpPanel.tsx`)**: Added **Target UE 5.9 Project** + **Build Recipe** selectors, **Build UE 5.9 Only** button (reuses exported GLBs without Blender open), editable **New Project Folder Slug**, and renamed buttons generically (**Build Full Project**, **Create UE 5.9 Project**, **Rebuild Starter Map & Layout**, **Rebuild 3D Assets Only**, **Approve & Run**).
- **Wired across workspace (`src/components/jinky/JinkyProjectManager.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`)**: Replaced separate stacked panels with a single `<JinkyGameBuilderPanel />` and removed unused `mcpRefreshTick` state in `JinkyProjectManager.tsx`.
- Files: `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyGameBuilderPanel.tsx`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `src/components/jinky/JinkyUnrealMcpPanel.tsx`, `src/components/jinky/JinkyProjectManager.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `16/16` targeted Node tests passed, `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed in Linux; Windows sync/check pending.
- Dependencies: none.

## v1.6.418 — 2026-12-25 — Harden DefaultPawn UClass, add Next Goal, Focus Diorama Camera & Tier 2–5 ambient SkyLight

- **DefaultPawn UClass hardening (`scripts/build_c2c_ue59_hud_and_systems.py`, `scripts/build_c2c_ue59_all.py`)**: Added `_resolve_default_pawn_class()` preferring `unreal.DefaultPawn.static_class()` (with wrapper fallback), synced docstring, and logged the exact resolved class name in `[C2C Audit]`.
- **Player guidance & camera snap (`scripts/c2c_ue59_runtime.py`, `scripts/c2c_ue59_hud_menu.py`)**: Added `get_next_goal(state)` (exposed in `format_hud_snapshot()` and **Show Status / HUD Snapshot**), added `action_focus_diorama_camera()`, and registered **Focus Diorama Camera** in the **Couch to Cartel** top menu bar.
- **Tier 2–5 ambient fill (`scripts/c2c_ue59_helpers.py`, `scripts/build_c2c_ue59_tier{2,3,4,5}_*.py`)**: Added `ensure_ambient_sky()` using Stage 1's `set_editor_property("intensity", ...)` + `unreal.Color` pattern (`0.30`–`0.38`) so shadowed undersides stay readable while keeping `DirectionalLight` count strictly `1`.
- Files: `scripts/build_c2c_ue59_hud_and_systems.py`, `scripts/build_c2c_ue59_all.py`, `scripts/c2c_ue59_runtime.py`, `scripts/c2c_ue59_hud_menu.py`, `scripts/c2c_ue59_helpers.py`, `scripts/build_c2c_ue59_tier2_laundromat.py`, `scripts/build_c2c_ue59_tier3_grow_house.py`, `scripts/build_c2c_ue59_tier4_warehouse.py`, `scripts/build_c2c_ue59_tier5_mansion.py`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Linux `py_compile` (10 scripts), `c2c_ue59_systems_data.py`, `c2c_ue59_runtime.py --selftest`, `c2c_ue59_hud_menu.py`, `c2c_ue59_layout_math.py`, and stubbed-`unreal` dry run (`static_class()`, `SkyLight` `unreal.Color`, `C2C_FocusCam`, `0` audit issues) passed; Windows re-run confirmation pending.
- Dependencies: none.

## v1.6.417 — 2026-12-25 — Fix UE59-006 (Play under floor) & UE59-007 (white couch glare)

- **Windows confirmations (`image_ceb55c3a.png`)**: Live **Couch to Cartel** top menu bar, `UE59-002` (flat props), `UE59-003` (no DataTable popup), and `UE59-005` (no competing lights / red-`X` icons) confirmed on Windows.
- **Fix `UE59-006` (`scripts/build_c2c_ue59_hud_and_systems.py`, `scripts/c2c_ue59_helpers.py`, `scripts/build_c2c_ue59_all.py`, `scripts/c2c_ue59_hud_menu.py`)**: Changed `BP_C2C_GameMode.default_pawn_class` from `None` to `unreal.DefaultPawn` so **Play** spawns at `PlayerStart` above the room with `WASD` + `Q/E` + mouse flight instead of stranded at `(0,0,0)` under the floor; removed ineffective `CameraActor.auto_possess_player`, added `default_pawn_class` check to `[C2C Audit]`, and noted menu/controls in status report.
- **Fix `UE59-007` (`scripts/build_c2c_ue59_stage1.py`)**: Assigned fresh olive-green/walnut/rust/mustard PBR material assets (`M_C2C_SofaOlive*`, `M_C2C_SofaPillow*`) directly onto `SM_C2C_FriendsCouch` mesh pieces and lowered `Light_HeroLamp_Warm` (`420 → 55`), `Light_Window_CoolFill` (`220 → 80`), and `SkyLight` (`0.60 → 0.55`).
- Files: `scripts/build_c2c_ue59_hud_and_systems.py`, `scripts/c2c_ue59_helpers.py`, `scripts/build_c2c_ue59_stage1.py`, `scripts/build_c2c_ue59_all.py`, `scripts/c2c_ue59_hud_menu.py`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Linux `py_compile`, `c2c_ue59_hud_menu.py`, and stubbed-`unreal` dry run (`default_pawn_class is DefaultPawn`, `0` audit issues) passed; Windows re-run confirmation pending.
- Dependencies: none.

## v1.6.416 — 2026-12-25 — Final Launch-Ready & Playable Couch to Cartel UE 5.9 Build

- **Complete winnable campaign loop (`scripts/c2c_ue59_runtime.py`, `scripts/c2c_ue59_systems_data.py`)**: Added `hire_cost`, atomic save writes, `buy_vehicle("boat"|"plane")`, `buy_weapon()`, `assign_recruit()`, `compute_slot_scales()`, `check_victory()`, live UE actor scaling + visibility, and a full Tier 1→Tier 5 victory `--selftest`.
- **Self-contained live UE 5.9 playable menu (`scripts/c2c_ue59_hud_menu.py`, `scripts/build_c2c_ue59_hud_and_systems.py`)**: Installed `c2c_ue59_systems_data.py`, `c2c_ue59_runtime.py`, `c2c_ue59_hud_menu.py`, and `init_unreal.py` directly into `<Project>/Content/Python/`, auto-registering a clickable **Couch to Cartel** top menu bar inside Unreal Editor (Status, Play PIE, Next Day, Routes, T1–T5 map switching, Black Market, Crew, Turf Wars, Refresh 3D Props, New Game).
- **Clean launch defaults & single HUD (`scripts/build_c2c_ue59_hud_and_systems.py`, `scripts/build_c2c_ue59_stage1.py`, `scripts/c2c_ue59_systems_data.py`)**: Set `GlobalDefaultGameMode=BP_C2C_GameMode` (`default_pawn_class=None`) in `DefaultEngine.ini` and `WorldSettings` on all 5 maps, cleared `DefaultTouchInterface=None` in `DefaultInput.ini`, enabled `PythonScriptPlugin` & `EditorScriptingUtilities` in `.uproject`, upgraded `WBP_C2C_HUD` with 8 color-coded Heat Meter segments + event banner, switched compile to `BlueprintEditorLibrary.compile_blueprint`, fixed `load_world_seed()` `property_id` lookup, and removed duplicate empty `/Game/UI/WBP_C2C_HUD`.
- **Final build audit (`scripts/build_c2c_ue59_all.py`)**: Added `audit_built_project()` verifying all 5 maps, single DirectionalLight, cameras, PlayerStarts, HUD, GameMode, PlayerController, INIs, save state, and `Content/Python/` scripts.
- Files: `scripts/c2c_ue59_systems_data.py`, `scripts/c2c_ue59_runtime.py`, `scripts/c2c_ue59_hud_menu.py`, `scripts/build_c2c_ue59_hud_and_systems.py`, `scripts/build_c2c_ue59_stage1.py`, `scripts/build_c2c_ue59_all.py`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: All 12 UE Python scripts compiled, `c2c_ue59_systems_data.py`, `c2c_ue59_runtime.py --selftest` (full T1→T5 victory), `c2c_ue59_hud_menu.py`, `c2c_ue59_layout_math.py` (`46/46`), stubbed-`unreal` dry-run integration test (`0` audit issues), and `15/15` targeted Node tests passed in Linux. Zero unsupported glTF shader nodes across all 6 Blender packs. Windows final build/play pending.
- Dependencies: none.

## v1.6.415 — 2026-12-25 — Playable UE 5.9 Pass (auto-possess cameras, UMG HUD tree, PlayerController & runtime engine)

- **Playable cameras & starts (`scripts/c2c_ue59_helpers.py`, `scripts/build_c2c_ue59_stage1.py`)**: Added `configure_playable_camera_and_start()` setting `auto_possess_player = PLAYER0`, `auto_possess_ai = DISABLED`, and spawning matching `PlayerStart_<label>` across all 5 maps (Stage 1 + Tiers 2–5).
- **Pure-Python runtime & save engine (`scripts/c2c_ue59_runtime.py`)**: Added save/load, day-cycle ticks with heat>=80 raid event, property buy/switch (enforcing both `dirty_cost` and `clean_cost` via `LEVEL_MAPS["property_id"]`), crew hiring, route runs, turf war resolution, dynamic slot visibility, HUD snapshot formatting, optional UE actor visibility hook, CLI commands, and `--selftest`. Fixed an initial `LEVEL_MAPS` key mismatch (`id`/`cost_clean` → `property_id`/`dirty_cost`/`clean_cost`) caught by `--selftest`.
- **UMG HUD, PlayerController & save seeding (`scripts/build_c2c_ue59_hud_and_systems.py`)**: Populates dark-slate UMG `WidgetTree` inside `/Game/C2C/UI/WBP_C2C_HUD` defensively, creates `/Game/C2C/Blueprints/PC_C2C_PlayerController` (`b_show_mouse_cursor=True`, click/mouseover events), wires `BP_C2C_GameMode` `player_controller_class` to it, seeds `Saved/C2C/save_state.json` if missing, and logs both into `Config/C2C/c2c_gameplay_manifest.json`.
- Files: `scripts/c2c_ue59_helpers.py`, `scripts/build_c2c_ue59_stage1.py`, `scripts/c2c_ue59_runtime.py`, `scripts/build_c2c_ue59_hud_and_systems.py`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Linux `py_compile` passed on all 10 UE 5.9 scripts, `c2c_ue59_runtime.py --selftest`, `c2c_ue59_systems_data.py`, and `c2c_ue59_layout_math.py` (`46/46`) passed cleanly. Windows rebuild confirmation pending.
- Dependencies: none.

## v1.6.414 — 2026-12-25 — Fix UE59-005 (idempotent clean level rebuilds across all 5 C2C maps)

- **Root cause**: UE 5.9's `new_level(existing_path)` returns `False` when a map already exists on disk, leaving `L_Stage1_Couch` open so Tiers 2–5 stacked `4` `DirectionalLight`s + overlapping lights onto Stage 1 (causing the forward-shading warning and `4` red-`X` bulb icons).
- **Fixed**: Added shared `reset_and_load_clean_level()` (loads existing map and destroys all non-system actors, or creates new and raises on failure) and `set_forward_shading_priority(key, 1)` in `scripts/c2c_ue59_helpers.py`; updated `build_c2c_ue59_stage1.py`, `tier2_laundromat.py`, `tier3_grow_house.py`, `tier4_warehouse.py`, and `tier5_mansion.py`.
- Files: `scripts/c2c_ue59_helpers.py`, `scripts/build_c2c_ue59_stage1.py`, `scripts/build_c2c_ue59_tier2_laundromat.py`, `scripts/build_c2c_ue59_tier3_grow_house.py`, `scripts/build_c2c_ue59_tier4_warehouse.py`, `scripts/build_c2c_ue59_tier5_mansion.py`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Linux `py_compile` passed on all 6 scripts; user confirmed all 5 maps looked ok on Windows prior to cleanup; re-run confirmation of `UE59-005` pending.
- Dependencies: none.

## v1.6.413 — 2026-12-25 — Fix UE59-004 (couch glTF material, Stage 1 lighting, GLB auto-reimport & bounds logs)

- **Solid PBR couch material (`scripts/blender_c2c_stage1/01_friends_couch.py`)**: Replaced `ShaderNodeTexChecker` (dropped by Blender's glTF exporter → pure white) with solid olive-green `Base Color`, and regenerated `01_friends_couch.json`, `build_all_stage1_props.py`, and `all_stage1_props.json` from single source.
- **Auto-reimport & diagnostics (`scripts/build_c2c_ue59_stage1.py`, `scripts/c2c_ue59_helpers.py`)**: Added `.glb` mtime check to re-import updated Blender exports automatically; lowered `Light_HeroLamp_Warm` (`2600 → 420`) and `Light_Window_CoolFill` (`560 → 220`), raised `SkyLight` (`0.42 → 0.60`), added `Config/C2C/world_seed.json` lookup first, added `+X` auto-facing check for `SM_C2C_FriendsCouch`, and logged exact `Bounds ...` for every spawned prop.
- Files: `scripts/blender_c2c_stage1/01_friends_couch.py`, `01_friends_couch.json`, `build_all_stage1_props.py`, `all_stage1_props.json`, `scripts/build_c2c_ue59_stage1.py`, `scripts/c2c_ue59_helpers.py`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Linux `py_compile` + JSON round-trip compile passed (verified zero active `ShaderNodeTexChecker` nodes). Windows confirmation pending.
- Dependencies: none.

## v1.6.412 — 2026-12-25 — Fix UE59-003 (DataTable reimport prompt + DefaultEngine.ini default maps)

- **Fixed DataTable import prompt**: Moved the 3 generated JSON files (`world_seed.json`, `wbp_c2c_hud_spec.json`, `c2c_gameplay_manifest.json`) in `scripts/build_c2c_ue59_hud_and_systems.py` from `Content/Data/` to `Config/C2C/` so Unreal Engine does not auto-prompt to import them as DataTables. Logs an informational note if legacy copies still sit in `Content/Data/`.
- **Fixed Launch Game / Editor startup map**: Added pure-Python `update_default_engine_ini_maps()` in `scripts/c2c_ue59_systems_data.py` and called it from `scripts/build_c2c_ue59_hud_and_systems.py` to set `EditorStartupMap` and `GameDefaultMap` to `/Game/Maps/L_Stage1_Couch.L_Stage1_Couch` in `Config/DefaultEngine.ini` without disturbing other settings.
- Files: `scripts/c2c_ue59_systems_data.py`, `scripts/build_c2c_ue59_hud_and_systems.py`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Linux `py_compile` + `c2c_ue59_systems_data.py` self-test (tests both replacing `Lvl_Tutorial` and creating missing `[GameMapsSettings]` section). Live Windows confirmation pending.
- Dependencies: none.

## v1.6.411 — 2026-12-25 — Tier 4 Warehouse, Tier 5 Hillside Mansion, Stage 1 Polish & UE 5.9 HUD/Systems (`28` GLBs)

- **New 1-shot Blender 5.x packs**:
  - `scripts/blender_c2c_tier4_warehouse/` (`SM_C2C_PalletRack`, `SM_C2C_RollupDoor`, `SM_C2C_Forklift`, `SM_C2C_OfficeBooth` parked at `Y = 19.5`).
  - `scripts/blender_c2c_tier5_mansion/` (`SM_C2C_VaultDesk`, `SM_C2C_InfinityPool`, `SM_C2C_PalmCluster`, `SM_C2C_LuxuryCoupe`, `SM_C2C_Helicopter`, `SM_C2C_SecurityGate` parked at `Y = 25.5`).
- **Verified UE 5.9 levels & Stage 1 polish**: Added `TIER4_LAYOUT` (`10/10`), `TIER5_LAYOUT` (`10/10`), and Stage 1 exterior Rusty Sedan curb slot (`8/8`) in `scripts/c2c_ue59_layout_math.py`; added `scripts/build_c2c_ue59_tier4_warehouse.py` and `scripts/build_c2c_ue59_tier5_mansion.py`; updated `scripts/build_c2c_ue59_stage1.py` with exterior street curb apron, `SM_C2C_RustySedan`, `SM_C2C_CrewPawn`, and wider camera framing.
- **UE 5.9 HUD & Gameplay Data**: Added pure-Python `scripts/c2c_ue59_systems_data.py` (5 tiers, 3 routes, 2 starting recruits, 4 rivals, slot visibility rules, day-tick economy self-test, `WBP_C2C_HUD` layout spec) and `scripts/build_c2c_ue59_hud_and_systems.py` (writes `Content/Data/world_seed.json`, `wbp_c2c_hud_spec.json`, `c2c_gameplay_manifest.json` and scaffolds `WBP_C2C_HUD` + `BP_C2C_GameMode`).
- **Wired into Build Full Project**: Updated `scripts/build_c2c_ue59_all.py`, `server/services/jinky-c2c-pipeline.ts` (`6` packs, `28` GLBs total), `src/components/jinky/JinkyC2cPipelineCard.tsx`, and `tests/jinky-c2c-pipeline.test.ts`.
- Files: `scripts/blender_c2c_tier4_warehouse/*`, `scripts/blender_c2c_tier5_mansion/*`, `scripts/c2c_ue59_layout_math.py`, `scripts/c2c_ue59_systems_data.py`, `scripts/build_c2c_ue59_stage1.py`, `scripts/build_c2c_ue59_tier4_warehouse.py`, `scripts/build_c2c_ue59_tier5_mansion.py`, `scripts/build_c2c_ue59_hud_and_systems.py`, `scripts/build_c2c_ue59_all.py`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `22` `.py` files + all Tier 4 & Tier 5 `.json` payloads compiled cleanly, `c2c_ue59_layout_math.py` (`46/46` placements, 0 overlaps), `c2c_ue59_systems_data.py` self-test, `15/15` targeted Node tests, `compile_applet`, and `lint_applet` passed in Linux. Live Windows acceptance pending.
- Dependencies: none.

## v1.6.410 — 2026-12-25 — Tier 3 Suburban Grow House Pack & Verified UE 5.9 Level (`18` GLBs)

- **New 1-shot Blender 5.x pack (`scripts/blender_c2c_tier3_grow_house/`)**: `SM_C2C_TrimBench`, `SM_C2C_VentDuctUnit`, `SM_C2C_BlackoutCurtain`, `SM_C2C_SoilRack` parked cleanly at `Y = 14.5` with single-source bundle, `manifest.json`, and `README.md`.
- **Verified UE 5.9 level (`scripts/c2c_ue59_layout_math.py`, `scripts/build_c2c_ue59_tier3_grow_house.py`)**: `TIER3_LAYOUT` (`10/10` zero-overlap verified) builds `/Game/Maps/L_Tier3_GrowHouse` with all 6 `world_seed.json` slots (`GrowRack`, `WeaponWall`, `CashPallet`, `ProductCrate`, `RustySedan`, `CrewPawn`).
- **Wired into Build Full Project**: Appended to `scripts/build_c2c_ue59_all.py`, `C2C_BLENDER_PACKS` (`18` GLBs total across 4 packs), `JinkyC2cPipelineCard.tsx`, and `tests/jinky-c2c-pipeline.test.ts`.
- Files: `scripts/blender_c2c_tier3_grow_house/*`, `scripts/c2c_ue59_layout_math.py`, `scripts/build_c2c_ue59_tier3_grow_house.py`, `scripts/build_c2c_ue59_all.py`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Python `py_compile`/JSON checks, `c2c_ue59_layout_math.py` (0 overlaps across Tiers 1–3), `15/15` targeted tests, `compile_applet`, and `lint_applet` passed in Linux. Windows build deferred by user until all packs complete.
- Dependencies: none.

## v1.6.409 — 2026-12-25 — Shared Coordinate Validator, Tier 2 Downtown Laundromat & Master Single-Launch UE 5.9 Runner (`14` GLBs)

- **Shared coordinate & grounding safety**: Added pure-Python `scripts/c2c_ue59_layout_math.py` (verifies room bounds, wall clearances, and zero floor-footprint overlaps before UE 5.9 runs) and `scripts/c2c_ue59_helpers.py` (permanently enforces keyword `unreal.Rotator(roll=0.0, pitch=0.0, yaw=yaw)` + post-rotation bounding-box grounding for every future tier).
- **Tier 2 Downtown Laundromat (`scripts/blender_c2c_tier2_laundromat/`, `scripts/build_c2c_ue59_tier2_laundromat.py`)**: 1-shot Blender 5.x pack parked cleanly at `Y = 9.5` (`SM_C2C_WasherBank`, `SM_C2C_DryerStack`, `SM_C2C_FoldingCounter`, `SM_C2C_LaundromatSign`) + `/Game/Maps/L_Tier2_Laundromat` builder reusing shared `CashPallet`, `ProductCrate`, `CargoVan` (curb apron), and `CrewPawn`.
- **Single-launch master runner (`scripts/build_c2c_ue59_all.py`)**: Runs Stage 1 + Tier 2 in one UE 5.9 launch; wired into `server/services/jinky-c2c-pipeline.ts` (`C2C_BLENDER_PACKS`, `14` GLBs total), `src/components/jinky/JinkyC2cPipelineCard.tsx`, and `tests/jinky-c2c-pipeline.test.ts`.
- Files: `scripts/c2c_ue59_layout_math.py`, `scripts/c2c_ue59_helpers.py`, `scripts/blender_c2c_tier2_laundromat/*`, `scripts/build_c2c_ue59_tier2_laundromat.py`, `scripts/build_c2c_ue59_all.py`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Python `py_compile`/JSON checks, `python3 scripts/c2c_ue59_layout_math.py` (`L_Stage1_Couch` 7/7 + `L_Tier2_Laundromat` 8/8 clean), `15/15` targeted Node tests, `compile_applet`, and `lint_applet` passed in Linux container. Windows build deferred by user until all packs complete.
- Dependencies: none.

## v1.6.408 — 2026-12-25 — Shared Props & Vehicles 1-Shot Blender Pack + Data-Driven Pipeline (`10` GLBs)

- **New 1-shot Blender 5.x pack (`scripts/blender_c2c_shared_props/`)**: Added individual `.py` + `.json`, single-source `build_all_shared_props.py` / `all_shared_props.json`, `manifest.json`, and `README.md` for `01_grow_rack` (`SM_C2C_GrowRack.glb`, `slot_grow_rack`), `02_rusty_sedan` (`SM_C2C_RustySedan.glb`, `slot_vehicle_sedan`), `03_cargo_van` (`SM_C2C_CargoVan.glb`, `slot_vehicle`), and `04_crew_pawn` (`SM_C2C_CrewPawn.glb`, `crew_idle_point`). Each script removes/recreates its own collection (no duplicates) and sits non-overlapping at `Y = 4.5`.
- **Pack-driven Build Full Project (`server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyC2cPipelineCard.tsx`)**: Added `C2C_BLENDER_PACKS` so every registered pack executes automatically (live MCP or headless CLI fallback) and reports combined GLB inventory (`10` total). Updated UI copy and `tests/jinky-c2c-pipeline.test.ts` (asserting 4-step live MCP run, 2-pack headless CLI fallback, and `totalCount === 10`).
- **Updated resume checkpoint (`docs/project/C2C_UE59_BUILD_STATUS.md`)**: Practiced advance-bookmark rule before editing and updated Sections 0–3 on completion.
- Files: `scripts/blender_c2c_shared_props/*`, `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/C2C_UE59_BUILD_STATUS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Python `py_compile`, JSON round-trip compile, `manifest.json` check, `15/15` targeted Node tests, `compile_applet`, and `lint_applet` (`tsc --noEmit`) passed in Linux container. Live Windows Blender/UE 5.9 execution pending.
- Dependencies: none.

## v1.6.407 — 2026-12-25 — C2C Single-Source Build Status & Free-Plan AI Resume Checkpoint

- **New single-source checkpoint (`docs/project/C2C_UE59_BUILD_STATUS.md`)**: Recorded exact current build point, verified environment/paths, Windows-confirmed vs Linux-only vs not-built status table, complete remaining-work checklist grounded in `server/services/jinky-godot-syndicate-data.ts` (`friends_couch`, `downtown_laundromat`, `suburban_grow_house`, `distribution_warehouse`, `fortified_hillside_mansion`, shared props, `WBP_C2C_HUD`, economy/gameplay wiring), known technical pitfalls, and a low-token update-before-large-edits protocol so any AI can resume cleanly after interruption.
- **Indexed across AI entry points**: Linked `docs/project/C2C_UE59_BUILD_STATUS.md` in `AI_START_HERE.md` (required reading order) and `AGENTS.md` (mandatory update rule for all C2C work).
- Files: `docs/project/C2C_UE59_BUILD_STATUS.md`, `AI_START_HERE.md`, `AGENTS.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Documentation-only update; cross-checked all tier IDs, slots, paths, and asset filenames directly against repository files (`manifest.json`, `jinky-godot-syndicate-data.ts`, `jinky-godot-syndicate.ts`, `jinky-unreal-mcp.ts`). Prior code verification (`v1.6.406`) stands at `15/15` targeted tests, `compile_applet`, and `lint_applet` passed.
- Dependencies: none.

## v1.6.406 — 2026-12-25 — True Single-Button "Build Full Project" (Auto-Scaffold + Live/Headless Blender + UE 5.9 Auto-Launch)

- **Upgraded `server/services/jinky-c2c-pipeline.ts`**: Added `build_full_project` mode so the user only pulls updates and clicks **Build Full Project**:
  1. Auto-finds `CouchToCartel59.uproject`, configured `.uproject`, or `couch-to-cartel-ue59/CouchToCartel.uproject` — or scaffolds a fresh project automatically if none exist.
  2. Builds & exports all 6 Blender Stage 1 `.glb` props via live Blender Lab MCP socket (`127.0.0.1:9876`) **or** automatically falls back to headless `blender --background --python scripts/blender_c2c_stage1/build_all_stage1_props.py` (`shell: false`) when Blender is closed.
  3. Runs the fixed `scripts/build_c2c_ue59_stage1.py` (`UE59-002` flat grounded couch/table) via live UE 5.9 MCP Python execution **or** automatically launches `UnrealEditor.exe <uproject> -ExecutePythonScript=<script>` (`shell: false`) when UE 5.9 is not already running. Never silently kills an open UE 5.9 editor.
- **Upgraded `src/components/jinky/JinkyC2cPipelineCard.tsx`**: Promoted a single hero **Build Full Project** button with live/headless/auto-launch readiness badges and docked **Live Action Feed**.
- Files: `server/services/jinky-c2c-pipeline.ts`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Fixed `ExternalToolStatus` helper types and closure narrowing in `tests/jinky-c2c-pipeline.test.ts`. Verified in Linux container: `15/15` targeted Node tests passed (`jinky-c2c-pipeline`, `jinky-blender-mcp`, `jinky-unreal-mcp`, `jinky-mcp-adapter`), `compile_applet` succeeded, and `lint_applet` (`tsc --noEmit`) passed cleanly. Live Windows execution pending after sync & restart.
- Dependencies: none.

## v1.6.405 — 2026-12-25 — Jinky One-Click Stage 1 Builder (Blender 5.x + UE 5.9 MCP Pipeline)

- **New backend pipeline (`server/services/jinky-c2c-pipeline.ts`, mounted in `server.ts`)**: Added local-only `GET /api/jinky/c2c/pipeline/status` (honest live probes for Blender `127.0.0.1:9876`, UE 5.9 MCP `http://127.0.0.1:8000/mcp`, script existence, and `.glb` inventory) and approval-gated `POST /api/jinky/c2c/pipeline/run` (`confirmed: true`, modes: `full`, `blender_only`, `ue59_only`, `fix_ue59_layout`). Executes `scripts/blender_c2c_stage1/all_stage1_props.json` over Blender's TCP `\0`-framed socket, probes UE 5.9 MCP for a Python execution toolset to run the fixed `scripts/build_c2c_ue59_stage1.py` (`v1.6.404`), and returns honest discovered toolsets + exact manual script path fallback if the local UE 5.9 build does not expose a Python runner.
- **New approval-gated UI card (`src/components/jinky/JinkyC2cPipelineCard.tsx`, mounted in `src/components/jinky/JinkyUnrealMcpPanel.tsx`)**: Added **Jinky One-Click Stage 1 Builder (Blender + UE 5.9)** with live readiness chips, 3 single-click buttons (**Run Full Stage 1**, **Fix Couch & Table in UE 5.9**, **Rebuild 6 Blender Props Only**), inline approval bar, one-click fallback path copy, `InfoTooltip`, and a docked chronological **Live Action Feed** (elapsed timer, expand/collapse, clear).
- Files: `server/services/jinky-c2c-pipeline.ts`, `server.ts`, `src/components/jinky/JinkyC2cPipelineCard.tsx`, `src/components/jinky/JinkyUnrealMcpPanel.tsx`, `tests/jinky-c2c-pipeline.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `tests/jinky-c2c-pipeline.test.ts` + `tests/jinky-blender-mcp.test.ts` + `tests/jinky-unreal-mcp.test.ts`, `compile_applet`, and `lint_applet` executed in Linux container; live Windows run pending after sync & restart.
- Dependencies: none.

## v1.6.404 — 2026-12-25 — Fix Upright / Half-Sunk Couch & Coffee Table in UE 5.9 (`UE59-002`)

- **Root cause:** `unreal.Rotator(0.0, yaw, 0.0)` in `scripts/build_c2c_ue59_stage1.py` passed `yaw` into the **pitch** slot (`unreal.Rotator(roll, pitch, yaw)`), tipping the couch and coffee table 90° upright and pushing half below the rug surface.
- **Fix:** Switched to explicit keyword args (`unreal.Rotator(roll=0.0, pitch=0.0, yaw=yaw)`) across `spawn_glb_prop_grounded` and proxy spawns, and re-measured combined actor bounds **after** applying rotation so every prop snaps flush onto the floor/rug.
- Files: `scripts/build_c2c_ue59_stage1.py`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `python3 -m py_compile` and `npm run test:jinky-unreal-mcp` run in Linux container; live Windows UE 5.9 re-run pending user confirmation.
- Dependencies: none.

## v1.6.403 — 2026-12-25 — Confirm Stage 1 UE 5.9 Diorama & 6/6 Blender GLB Import on Windows

- **Confirmed live on Windows**: User created clean UE 5.9 project `C:\PanelForge\storage\jinky-projects\CouchToCartel59\`, ran `C:\PanelForge\scripts\build_c2c_ue59_stage1.py`, and confirmed it completed the Stage 1 build (`/Game/Maps/L_Stage1_Couch`) and imported all 6 Blender `.glb` hero props.
- Files: `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: User-confirmed Windows UE 5.9 execution (no code changed in this entry).
- Dependencies: none.

## v1.6.402 — 2026-12-25 — UE 5.9 Stage 1 Script Auto-Imports & Grounds All 6 Blender GLBs

- **Upgraded `scripts/build_c2c_ue59_stage1.py`**: Added automatic `.glb` import into `/Game/C2C/Models/<asset>/` reading from `C:\PanelForge\storage\jinky-projects\couch-to-cartel-ue59\Content\Models\` first (so it works inside a UE 5.9 "copy" project too) with fallback to the open project's `Content\Models\`. Computes combined mesh bounds dynamically to align long axis and snap every prop flush onto the hardwood floor / area rug with zero overlap (`WeaponWall` flush along left wall clear of the window, `ProductCrate` in front-right clear corner), and skips blockout cube proxies whenever the real Blender `.glb` imports.
- **Note on UE 5.9 "open a copy" prompt**: Checked `server/services/jinky-unreal-mcp.ts` — `EngineAssociation` is already `'5.9'`; keeping the user in their open copy safely requires no extra reopen.
- Files: `scripts/build_c2c_ue59_stage1.py`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: `python3 -m py_compile scripts/build_c2c_ue59_stage1.py` and `npm run test:jinky-unreal-mcp` verified in Linux container. Live UE 5.9 Editor execution pending on user's Windows host.
- Dependencies: none.

## v1.6.401 — 2026-12-25 — Explicit Step-by-Step Instruction Rule & Confirmed Stage 1 Blender 1-Shot Export

- **New mandatory rule (`AGENTS.md`, `AI_START_HERE.md`)**: Never assume the user knows what to click, where to paste, or what JSON/code/command to enter. Always provide exact ordered UI steps, exact copy-paste payload/command, and expected success output.
- **Confirmed runtime result (`JINKY-008`, `v1.6.398`–`v1.6.399`)**: User confirmed live Windows execution of `execute_file` with `{"path": "scripts/blender_c2c_stage1/all_stage1_props.json"}` completed all 6 Stage 1 props and exported all 6 `.glb` files (`SM_C2C_FriendsCouch.glb`, `SM_C2C_CoffeeTableSet.glb`, `SM_C2C_CashPallet.glb`, `SM_C2C_ProductCrate.glb`, `SM_C2C_WeaponWall.glb`, `SM_C2C_FloorLamp.glb`) to `C:\PanelForge\storage\jinky-projects\couch-to-cartel-ue59\Content\Models\`.
- Files: `AGENTS.md`, `AI_START_HERE.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Documentation-only update; `JINKY-008` and `scripts/blender_c2c_stage1/all_stage1_props.json` confirmed live by user on Windows.
- Dependencies: none.

## v1.6.400 — 2026-12-25 — Persist 1-Shot Blender Asset-Pack Standard & Reconcile `AGENTS.md` Records

- **Persisted 1-shot Blender asset-pack rules (`AGENTS.md`, `AI_START_HERE.md`)**: Documented the user-approved standard for all future multi-asset Blender packs (individual `.py` + `.json`, 1-shot `all_*` & `remaining_*` bundles generated from single source, `manifest.json`, `README.md`, idempotent collection replacement with zero duplicates, separate `.glb` exports, `execute_file` scoped to `scripts/` & `storage/`, `60s`+ execute timeouts, and `py_compile`/JSON validation before finishing).
- **Reconciled missed `AGENTS.md` records**: Backfilled `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, and `docs/WORK_SESSION_HANDOVER.md` for `v1.6.398`–`v1.6.400`. Explicitly noted the AI Studio container limitation (no `.git` directory / cannot verify branch SHA, commit, or push directly to GitHub `main`).
- Files: `AGENTS.md`, `AI_START_HERE.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- Validation: Documentation-only update; prior code verification for `v1.6.398`–`v1.6.399` passed `6/6` targeted Node tests, `compile_applet`, and `lint_applet` in Linux container. Live Windows execution remains pending.
- Dependencies: none.

## v1.6.399 — 2026-12-25 — Fix 5s Abort on Multi-Prop MCP `tools/call` (`execute_file` / `execute_code`)

- **Root cause:** `POST /api/jinky/mcp/servers/:id/call` inherited the `5s` `MCP_TIMEOUT_MS` discovery timeout, aborting 1-shot Blender multi-prop builds/GLB exports with `This operation was aborted`.
- **Fix:** Added `MCP_TOOL_CALL_TIMEOUT_MS = 60000` in `server/services/jinky-mcp-adapter.ts` for `tools/call` (leaving discovery/init probes at `5000ms`) and matched `execute_code` / `execute_file` Blender socket timeouts to `60000ms` in `server/services/jinky-blender-mcp.ts`.
- Files: `server/services/jinky-mcp-adapter.ts`, `server/services/jinky-blender-mcp.ts`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: `jinky-mcp-adapter` and `jinky-blender-mcp` tests, `compile_applet`, and `lint_applet` run in Linux container; live Windows Blender 5.3.1 re-test pending after pull & restart.
- Dependencies: none.

## v1.6.398 — 2026-12-25 — C2C Stage 1 Blender Prop Pack (JSON + Python + 1-Shot Bundles) & `execute_file` MCP Tool

- **Saved reusable C2C Stage 1 Blender prop library (`scripts/blender_c2c_stage1/`)**: Added standalone `.py` scripts and ready-to-paste `.json` (`{"code": "..."}`) payloads for all 6 Stage 1 hero props (`01_friends_couch`, `02_coffee_table_set`, `03_cash_pallet`, `04_product_crate`, `05_weapon_wall`, `06_floor_lamp`), plus 1-shot bundles (`build_all_stage1_props.py` / `all_stage1_props.json` and `build_remaining_stage1_props.py` / `remaining_stage1_props.json`), `manifest.json`, and `README.md`.
- **Direct file execution in Blender MCP bridge (`server/services/jinky-blender-mcp.ts`)**: Added `execute_file` tool (restricted strictly via `realpath` checks to `.json` / `.py` files inside `scripts/` or `storage/`, rejecting UNC paths and traversal, capped at 256 KB) supporting single `.py`, single `{"code": "..."}` `.json`, and `manifest.json` (all props or optional `props: [...]` subset). Increased `execute_code` / `execute_file` socket timeout from `15s` to `30s` for multi-prop GLB export runs.
- Files: `scripts/blender_c2c_stage1/*`, `server/services/jinky-blender-mcp.ts`, `tests/jinky-blender-mcp.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: Python `py_compile`, JSON round-trip compilation, `tests/jinky-blender-mcp.test.ts`, `lint_applet`, and `compile_applet` verified in Linux container. Live Blender 5.3.1 execution of the saved bundles and `execute_file` pending on user's Windows host after pulling and restarting PanelForge.
- Dependencies: none.

## v1.6.397 — 2026-12-24 — In-Prompt Photo Upload, Photo Edit / Face Swap Card & Vision Forwarding

- **In-prompt photo upload composer (`src/components/jinky/JinkyServiceWorkspace.tsx`)**: Replaced the plain chat textarea with a unified rounded composer containing an inline multi-photo upload strip (`Attach photos` button up to 4 images, drag-and-drop overlay, and `Ctrl+V` clipboard paste). Each attached thumbnail supports one-click removal and an explicit role selector (`Base`, `Face`, `Ref`, `Edges`). Base64 `dataUrl` payloads are stripped via `stripPhotoDataUrlsFromMessage` before writing chat history to `localStorage`.
- **Inline Photo Edit & Face Swap card (`src/components/jinky/JinkyPhotoEditCard.tsx`, `src/utils/jinkyPhotoAttachments.ts`)**: Edit/swap prompts route directly to an approval-gated inline card wired to PanelForge's existing local `POST /api/image-studio/generate` and `POST /api/image-studio/cancel` routes (`inpaintImageDataUrl`, `varyUpscaleMode`, `denoise`, `references` for `FaceSwap`/`ImagePrompt`/`PyraCanny`, and shared asset registration). Includes editable prompt, edit strength slider, reference influence slider, collapsible advanced settings (negative prompt, matched aspect-ratio dimensions, steps, CFG), honest ComfyUI-offline/error reporting, Before/After preview, **Save PNG**, and **Use as new base** chaining.
- **Multimodal chat forwarding (`server.ts`)**: Extended `POST /api/jinky/chat` to validate up to 4 optional `attachedImages` (`png`/`jpeg`/`webp` data URLs, <= 28 MB base64 length). Forwards OpenAI-compatible `image_url` content parts strictly when a local vision projector (`config.mmprojPath`) is loaded; when no projector is loaded, keeps text-only payloads safe and appends a truthful note indicating Jinky cannot inspect pixels directly.
- Files: `src/utils/jinkyPhotoAttachments.ts`, `src/components/jinky/JinkyPhotoEditCard.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `server.ts`, `tests/jinky-photo-attachments.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: `tests/jinky-photo-attachments.test.ts` and existing Jinky scheduler/execution/task tests passed (`31/31`); TypeScript lint and Vite production build run in Linux container. Live ComfyUI editing (`ReActorFaceSwap` / `IPAdapter`) and `--mmproj` vision forwarding require testing on the user's Windows host with those local backends loaded.
- Dependencies: none.

## v1.6.396 — 2026-12-24 — Jinky Low RAM/VRAM Override & Decluttered Chat Approval Preview

- **Problem 1 (`resource-unavailable` blocking approved Image Studio runs)**: `image-studio` declares worst-case `4096 MB RAM` / `7000 MB VRAM` estimates. When a user explicitly approved running `"create an image of a mage"` with Jinky/Windows/browser already using part of RAM/VRAM, `executeJinkyTaskPlan` hard-blocked execution with no way to proceed even though ComfyUI manages its own VRAM offloading.
- **Fix**: Added `canOverride` on `JinkyResourceAssessment` (`true` only for soft RAM/VRAM estimate blockers, `false` for structural blockers like `sequentialOnly: false` or invalid demand), added opt-in `allowLowResources?: boolean` on `executeJinkyTaskPlan` and `/api/jinky/tasks/approve{,/stream}`, surfaced `canOverrideResources` on `resource-unavailable` errors, and added both an **"Allow running below RAM/VRAM estimate"** checkbox next to **Approve and run** and a one-click **"Run anyway (ignore RAM/VRAM estimate)"** recovery button (which re-prepares a fresh one-use ticket for the exact plan and executes with `allowLowResources: true`). Truthful preflight warnings are still emitted; default behavior stays strict and no measurements are fabricated.
- **Problem 2 (Cluttered Creative Brief toolbar in Jinky chat preview)**: Jinky's chat preview always displayed the **Creative route planner** summary, **Creative brief** textarea, and 9 studio/status buttons (`Suggest routes`, `Propose All-in-One DAG`, `Check studio health`, `Inspect shared assets`, `GIF Story status`, `AudioDeck projects`, `Music inventory`, `StreamInject summary`, `CUA status`).
- **Fix**: Added `showBriefControls` prop (default `false`) to `JinkyCreativeRoutePlanner`. Chat preview now hides the Creative Brief header, textarea, 9-button toolbar, and redundant catalogue list while keeping the streamlined approval-gated studio workflow, Agent Flow graph, and output preview directly visible. `JinkyProjectManager` passes `showBriefControls` so project-manager controls remain accessible there.
- Files: `server/services/jinky-resource-scheduler.ts`, `server/services/jinky-task-execution.ts`, `server/services/jinky-task-services.ts`, `src/components/jinky/JinkyCreativeRoutePlanner.tsx`, `src/components/jinky/JinkyProjectManager.tsx`, `tests/jinky-resource-scheduler.test.ts`, `tests/jinky-task-execution.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: targeted unit tests, TypeScript lint, and Vite production build run in Linux container; live Windows ComfyUI generation re-test pending on host.
- Dependencies: none.

## v1.6.395 — 2026-12-23 — One-Click "Send Mesh to Blender" (.glb → Framed Material Preview .blend)

- Added a **Send Mesh to Blender** button right inside the **Image to 3D** result panel (`src/components/imageStudio/ImageStudioWorkspace.tsx`) that imports the actual generated `.glb` 3D mesh (not a flat image plane) into Blender via new headless script `server/services/scripts/jinky_blender_open_glb.py`.
- The script clears the default cube, imports the `.glb`, frames the camera + 3-point studio lighting onto the mesh bounds, switches all 3D viewports automatically to **Material Preview** shading (so textures appear immediately on open), packs textures, saves `<stem>.blend`, and launches Blender GUI automatically.
- Added `sendMesh3dJobToBlender` in `server/services/image-to-3d-mesh.ts`, mounted `POST /api/image-studio/mesh3d/jobs/:jobId/send-to-blender`, and allowed `.blend` downloads on the mesh file route (`application/x-blender`).
- Also updated `server/services/scripts/jinky_blender_image_import.py` so saved image-plane `.blend` files open in **Material Preview** shading automatically too, and renamed the top-bar flat-plane button from **Send to Blender** to **Image to Blender** to prevent confusion.
- Files: `server/services/scripts/jinky_blender_open_glb.py`, `server/services/scripts/jinky_blender_image_import.py`, `server/services/image-to-3d-mesh.ts`, `server/services/image-studio-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `tests/image-to-3d-mesh.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: Python syntax check, unit tests, TypeScript lint, and Vite production build run in Linux container; live Blender 5.3 launch pending on Windows host.
- Dependencies: none.

## v1.6.394 — 2026-12-23 — Fix Missing Triangles in Image-to-3D Preview, Character Depth & Edge Halos

- **Root cause of shredded / missing-strips 3D preview**: `samplePreviewTriangles` previously stride-skipped triangles (`t += Math.ceil(totalTris / 950)`), skipping ~85% of the mesh rows on a 5,860-triangle character and displaying horizontal holes. Replaced with `collectAllPreviewTriangles` (rendering every triangle directly for meshes up to 6,500 tris, or building a complete hole-free `resolution = 46` proxy mesh when larger — never skipping triangles).
- **Natural character proportions**: Scaled `inflated_character` depth from the tight silhouette width ratio instead of full height, eliminating bloated front-to-back pillowing on tall slim characters.
- **Anti-white-halo texture dilation**: Added `dilateTextureEdges` (6 passes outward into masked background pixels) on the embedded `.glb` PNG texture so linear texture filtering never bleeds white backdrop fringes around the silhouette rim.
- **3D preview lighting & controls**: Upgraded `src/components/imageStudio/Mesh3dPreviewCanvas.tsx` with brighter 3-point lighting, higher canvas resolution (`420×320`), hairline-free triangle strokes, displayed triangle count, and **Front / 3/4 / Side / Back** camera preset buttons.
- Files: `server/services/image-to-3d-mesh.ts`, `src/components/imageStudio/Mesh3dPreviewCanvas.tsx`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: unit tests, TypeScript lint, and Vite production build run in Linux container.
- Dependencies: none.

## v1.6.393 — 2026-12-23 — Fix Image Studio Blank Grey Render (Denoise on Empty Latent) & Dropped References/LoRAs/Batch

- **Root cause of flat grey square with cyan specks**: Selecting `Reference Edit (img2img)` dropped `denoise` to `0.55`, and when no inpaint/vary base image was attached, `/api/image-studio/generate` created an `EmptyLatentImage` (blank zeros) and passed `denoise = 0.55` to `KSampler` — leaving 45% un-denoised flat grey latent noise with only faint cyan rune glow bleeding through.
- **Fix**: Force `effectiveDenoise = 1.0` whenever `EmptyLatentImage` / `EmptySD3LatentImage` is used (txt2img) and log a clear warning in the Live Action Feed.
- **Payload mismatch fix**: `ImageStudioWorkspace.tsx` sent `batchSize` instead of `imageNumber` and omitted `enabled: true` on `loraSlots` and `references`, causing the backend to silently drop all Reference Slots, all LoRAs, and force batch size to 1. Fixed on both frontend and backend (`imageNumber ?? batchSize`, `enabled !== false`).
- Files: `server/services/image-studio-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: TypeScript lint and Vite production build run in Linux container; live ComfyUI SDXL render re-test pending on user's Windows host (GPU/ComfyUI runs locally on Windows).
- Dependencies: none.

## v1.6.392 — 2026-12-23 — Built-in Local Image-to-3D Mesher (.glb / .obj + Interactive 3D Preview)

- Built a zero-cloud, zero-Blender-required local **Image-to-3D Mesh** engine (`server/services/image-to-3d-mesh.ts`) powered by `sharp` with border BFS flood-fill background removal (preserving matching interior colors), 2-pass Chamfer Euclidean Distance Transform (EDT) volumetric inflation, Gaussian smoothing, luminance relief, and a zero-dependency spec-compliant **glTF 2.0 binary (`.glb`)** writer with embedded PNG texture, smooth vertex normals, UVs, and `.obj` export.
- Supports 3 meshing modes: **Volumetric Inflated 3D** (rounded front/back stitched seamlessly at the silhouette rim), **Solid Extruded Cutout** (crisp flat-faced props/tokens with watertight side walls), and **3D Relief / Bas-Relief** (double-sided pillow or flat-backed slab).
- Mounted local-only routes `/api/image-studio/mesh3d/status`, `/api/image-studio/mesh3d/generate`, and `/api/image-studio/mesh3d/jobs/:jobId/file/:filename` in `server/services/image-studio-services.ts`, plus optional truthful health probe for an external local AI sidecar (`IMAGE_TO_3D_URL`, e.g., TripoSR/TRELLIS).
- Added **Image to 3D** button and inline drawer beside **Send to Blender** in `src/components/imageStudio/ImageStudioWorkspace.tsx`, plus a lightweight zero-dependency Canvas 2D drag-to-orbit / zoom / wireframe **3D Preview** (`src/components/imageStudio/Mesh3dPreviewCanvas.tsx`) and one-click `.glb` and `.obj` downloads.
- Files: `server/services/image-to-3d-mesh.ts`, `server/services/image-studio-services.ts`, `src/components/imageStudio/Mesh3dPreviewCanvas.tsx`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `tests/image-to-3d-mesh.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: unit tests validating glTF 2.0 GLB binary header/chunks, EDT inflation, background removal, cutout/relief modes, and path safety, plus TypeScript lint and Vite production build run in Linux container.
- Dependencies: none (reuses existing `sharp`).

## v1.6.391 — 2026-12-23 — Image Studio "Send to Blender" (.glb / .blend Export & Reference Bridge)

- Added a **Send to Blender** action button and inline export drawer inside Image Studio's Render Viewport toolbar (`src/components/imageStudio/ImageStudioWorkspace.tsx`), right beside `SVG`.
- Added local-only backend routes under `/api/image-studio/blender/*` (`status`, `send`, `jobs/:jobId/file/:filename`, `jobs/:jobId/open`) wired in `server/services/image-studio-services.ts` and implemented in `server/services/jinky-blender-image-bridge.ts`.
- Added bounded headless Blender Python script `server/services/scripts/jinky_blender_image_import.py` supporting 3 modes: **Reference / Billboard** (vertical aspect-locked `.glb` plane + `.blend`), **Textured 3D Slab** (UV-mapped solid slab `.glb` + `.blend`), and **Sculpt Reference Workspace** (locked faded concept art behind origin + studio lighting/camera saved to `.blend` + `.glb`), compatible with Blender 3.6 / 4.x / 5.x.
- Validates image data URLs + magic bytes (`PNG`/`JPEG`/`WebP`), enforces strict UUID/filename path checks, packs textures into `.glb`/`.blend`, offers one-click **Download `.glb`**, **Download `.blend`**, and **Open in Blender**, and reports honestly when Blender is not installed on the current host (no fabricated `.glb` outputs).
- Clarified in UI helper text that plain 2D images import as planes, slabs, or modeling references rather than auto-sculpted 3D humanoid meshes.
- Files: `server/services/scripts/jinky_blender_image_import.py`, `server/services/jinky-blender-image-bridge.ts`, `server/services/image-studio-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `tests/jinky-blender-image-bridge.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: unit tests, Python syntax check, TypeScript lint, and Vite production build run in Linux container; live Blender headless execution & GUI launch pending on Windows host with `BLENDER_PATH` / Blender 5.3 installed.
- Dependencies: none.

## v1.6.390 — 2026-12-23 — 3D Nightfall Survivor Emergent Spellcrafting, Reactions, Hazards & Risk-Reward Pacts

- Added modular **Spellcrafting Modifiers** (`Prism Splitter` perpendicular split shots on hit, `Ricochet Sigil` bounce to nearest foe, `Horizon Lance` giant size + distance-scaled damage, `On-Kill Parasite` corpse blasts + venom shards) plus `Corpse Harvest` sustain.
- Added **Elemental Reactions** & **Blight Cloud (Poison DoT)**: Fire + Ice = **MELT / THERMAL SHOCK**, Ice + Lightning = **SUPERCONDUCT**, Fire + Poison = **IGNITE** AoE blasts — plus destructible **Volatile Oil Barrels** (explosive fire ring) and **Frost Crystals** (AOE freeze shatter) spawning around the courtyard.
- Added **Time & Space Abilities**: **Gravity Well** (purple vortex pulling enemies into tight AoE kill zones), **Chrono Warp** (slows all enemies 70% while speeding up player cooldowns 42%), and **Doom Mark** (executes marked foes below 35% HP with `ERASED!` AoE blast & bonus XP).
- Added **High-Risk, High-Reward Pacts** (`Blood Tithe`: full heal + STR/SP for -18% Max HP; `Glass Cannon`: +70% Crit DMG & +1 Bolt for -50% Defense; `Reckless Greed`: +55% XP & higher loot luck for +20% enemy speed/spawn rate) and **Cursed Reroll** (`[R]` on Level-Up spends 10% current HP to reshuffle choices).
- Extracted combo/reaction/hazard/reroll GDScript into `server/services/jinky-godot-survivor-3d-combos.ts`.
- Files: `server/services/jinky-godot-survivor-3d-combos.ts`, `server/services/jinky-godot-survivor-3d-data.ts`, `server/services/jinky-godot-survivor-3d-world.ts`, `server/services/jinky-godot-survivor-3d-combat.ts`, `server/services/jinky-godot-survivor-3d.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`, `tests/jinky-godot-survivor-3d.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: static GDScript audit, unit tests, TypeScript lint, and Vite production build run in Linux container; live Godot 4.8 runtime verification pending on Windows host after rebuilding the 3D project (Godot binary not installed in container).
- Dependencies: none.

## v1.6.389 — 2026-12-23 — 3D Nightfall Survivor Action-RPG Expansion (4 Heroes, Loot, Chests, Stats & Spells)

- Added **4 selectable 3D heroes** with live turntable preview (`1/2/3/4` or click, `←/→` preview): **Wizard** (high Spell Power, fast CDs, Fireball & Glacial Shard, low HP/Def), **Titan Robot** (huge HP/Def, Thorns, Aegis Shield & Arcane Turret, lower dmg/speed), **Knight** (high Strength, twin Orbs & Consecrated Nova), and **Rogue** (highest Speed/Crit/Dodge, 2x damaging Dash & Chain Lightning, fragile HP).
- Added **11 RPG stats** (`Max HP`, `Defense` damage mitigation, `Strength`, `Spell Power`, `Move Speed`, `Crit Chance`, `Cooldown Reduction`, `Dodge`, `HP Regen`, `Magnet Radius`, `Thorns`) plus a centered **Stats & Equipped Gear** sheet (`I` / `Tab`).
- Added **Loot Chests** (spawning across the courtyard, gold diamonds on radar), guaranteed **Dread Lord Boss Drops** (Epic/Golden light pillar + Magnet All Orb + XP + Hearts), **5 Gear Slots** (`Chest Armour`, `Boots`, `Weapon`, `Gauntlets`, `Leg Armour`), **4 Rarities** (**Green** 1–2 rolls, **Blue** 3–5, **Epic** 6–8, **Golden** 9–15), Equip vs. Salvage (`+XP/+HP`) comparison card, and **Magnet All Orbs** that pull every XP gem on the map.
- Added **Dash upgrades** (multi-charge 1–5, damage trail/impact, longer distance, faster recharge, dash-finish nova), **Arcane Magnet** radius upgrades, and **stackable multi-ability spells** with unique 3D animations: **Fireball** (AoE explosion + burn DoT), **Glacial Shard** (pierce + slow + 3D ice cube freeze & shatter bonus), **Chain Lightning** (arcing 3D bolts + stun), **Aegis Shield** (translucent 3D barrier + contact/break thorns scaled by CDR), **Meteor Strike** (ground targeting rune + sky rock impact), and **Arcane Turret** (auto-firing rune pylon).
- Split the 3D GDScript generator cleanly into modular files under `server/services/`: `jinky-godot-survivor-3d-data.ts`, `jinky-godot-survivor-3d-world.ts`, and `jinky-godot-survivor-3d-combat.ts`.
- Files: `server/services/jinky-godot-survivor-3d.ts`, `server/services/jinky-godot-survivor-3d-data.ts`, `server/services/jinky-godot-survivor-3d-world.ts`, `server/services/jinky-godot-survivor-3d-combat.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`, `tests/jinky-godot-survivor-3d.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: static GDScript audit, unit tests, TypeScript lint, and Vite production build run in Linux container; live Godot 4.8 runtime verification pending on Windows host after rebuilding the 3D project (Godot binary not installed in container).
- Dependencies: none.

## v1.6.388 — 2026-12-23 — Fix 3D Nightfall Survivor camera, hero readability, turning & HUD anchors

- Fixed root cause of elevated sky-only view / missing hero / hidden ground & projectiles reported from live Godot 4.8 screenshot: `camera.look_at()` was previously called **before** `add_child(camera)` and never updated per frame. Moved initial framing into `_snap_camera()` after `add_child(camera)` and added per-frame `_update_camera()` tracking looking down at `(player_pos.x, 1.0, player_pos.z)` (including while paused or on Game Over).
- Added interactive camera rotation and zoom: `turn_left`/`turn_right` (`Q`/`E`), right- or middle-mouse drag orbit, and mouse-wheel zoom (`8.5..24.0`), with camera-relative WASD movement and camera-rotated mini-radar.
- Improved hero readability & animation: scaled hunter (`1.18`), brighter rim-lit steel-blue armor/cloak & gold pauldrons, cyan glowing ground halo ring (`player_ring`), hip lantern orb, articulated swinging boots (`player_leg_l`/`player_leg_r`), smooth aim-turning toward the nearest enemy while idle, and slightly larger bolts with muzzle spark puffs.
- Replaced hardcoded 1280×720 HUD pixel coordinates with full-rect responsive Godot `Control` anchors (`PRESET_TOP_LEFT`, `PRESET_TOP_RIGHT`, `PRESET_CENTER_TOP`, `PRESET_CENTER_BOTTOM`), `CenterContainer` modals for Level-Up / Pause / Game Over, `MOUSE_FILTER_IGNORE` pass-through so camera drag/scroll works everywhere, a bottom control-hint bar, and `window/stretch/mode="canvas_items"` / `aspect="expand"` in `project.godot`.
- Files: `server/services/jinky-godot-survivor-3d.ts`, `tests/jinky-godot-survivor-3d.test.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: unit tests, TypeScript lint, and Vite production build run in Linux container; live Godot 4.8 runtime re-test pending on Windows host after rebuilding the 3D project (Godot binary is not installed in the container).
- Dependencies: none.

## v1.6.387 — 2026-12-23 — Auto-run Godot for GDScript replies & 3D Nightfall Survivor (PBR)

- Recreated Jinky's automatic GDScript workflow: added an **Auto-run Godot** toggle (ON by default, persisted in UI preferences) next to **Auto-preview HTML** in the composer bar. When a reply finishes with a ```` ```gdscript ```` (or ```` ```gd ````) block, PanelForge generates a complete Godot 4.8 project (`project.godot` with WASD/Arrow/Space/Shift Input Maps, `Main.tscn` matching the script's `extends` node type, and `main.gd`), runs Godot `--headless --check-only --log-file`, and launches the game window directly when clean.
- Added per-block **Run in Godot**, **Open in Editor**, **Play**, **VS Code**, and—when Godot flags a script error—a one-click **Ask Jinky to fix** action inside **Generated source code**. Fixed stale `runId` lookup when creating and opening a quick-run project in one click.
- Added **3D: Nightfall Survivor (PBR)** as a new automated Godot 4.8 pipeline template alongside 2D Nightfall Survivor and 3D Rover Delivery, with zero-dependency procedural PBR textures (`cobble_albedo/normal/roughness`, `stone_wall_albedo/normal`, `metal_albedo`), 3 atmosphere presets (Moonlit Courtyard, Blood Moon Eclipse, Foggy Crypt), Forward+ lighting/shadows/glow/fog/ACES tonemapping (with GL Compatibility option), flickering flame braziers, multi-part armored hunter with cape & lantern, 4 enemy archetypes (Shadow Bats, Crypt Brutes, Lantern Wraiths, and Dread Lord mini-bosses), Arcane Dash, Consecrated Nova shockwave, floating 3D damage popups, spark/ember particles, camera shake, and a live mini-radar.
- Added local-only routes `/api/jinky/godot/quick-run`, `/api/jinky/godot/quick-run/open`, `/api/jinky/projects/:projectId/godot-pipeline/survivor-3d`, and `/api/jinky/projects/:projectId/godot-pipeline/survivor-3d/open`, plus unit tests `tests/jinky-godot-quickrun.test.ts` and `tests/jinky-godot-survivor-3d.test.ts`.
- Files: `server/services/jinky-godot-quickrun.ts`, `server/services/jinky-godot-survivor-3d.ts`, `server/services/jinky-project-archive-services.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`, `tests/jinky-godot-quickrun.test.ts`, `tests/jinky-godot-survivor-3d.test.ts`, `package.json`, `docs/project/PROJECT_CHANGELOG.md`.
- Validation: unit tests, TypeScript lint, and Vite production build run in Linux container; live Godot 4.8 GUI/engine `--check-only` and runtime visual acceptance remain pending on Windows host (Godot binary is not installed in the container).
- Dependencies: none.

## v1.6.386 — 2026-12-22 — Explicit generated source display in Jinky

- Assistant responses containing fenced source blocks now also expose a dedicated **Generated source code** section with language labels, line counts, expandable source and preserved whitespace.
- Build-plan responses receive a distinct visible **Build plan** label and reminder that file changes still require selecting complete workspace files and explicitly preparing a reviewed patch.
- Source display is intentionally separate from Preview Display. JSX/TSX is shown verbatim and is not represented as executable in the HTML iframe; a project build is still required.
- File: `src/components/jinky/JinkyServiceWorkspace.tsx`.
- Validation: committed directly to `main`; automated CI result pending. No local TypeScript build or Windows runtime verification performed in this session.
- Dependencies: none.

## v1.6.385 — 2026-12-22 — Jinky Preview Display and unfenced HTML detection

- Jinky's explicit preview action is now labelled **Preview Display** in the conversation header and on assistant messages.
- `extractPreviewArtifact` now recognizes clearly markup-led, unfenced HTML fragments and wraps them in a minimal HTML document so they can open in the existing sandboxed Live App Preview. Ordinary prose and JSX/TSX are intentionally not treated as runnable HTML.
- Added `tests/jinky-code-preview.test.ts` for fenced HTML, unfenced HTML fragments, and rejection of prose/JSX; added `npm run test:jinky-code-preview`.
- Files: `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `tests/jinky-code-preview.test.ts`, `package.json`.
- Validation: test coverage and script added; execution and UI verification not yet run. This improves HTML preview detection but does not claim to compile React/TSX projects or resolve every Project-mode placeholder/Untitled-page case.
- Dependencies: none.

## v1.6.384 — 2026-12-22 — Dependency-safe Asset Library removal

- Added a local-only batch removal endpoint for exact asset ID/version pairs. It preflights every selected version against registered derived assets, AudioDeck projects, StreamInject projects, Jinky projects and Jinky task jobs; if any external reference remains, the entire batch is rejected without partial removal.
- Bulk removal may include a complete selected derived-asset chain. Dependency inspection now fails closed when project/job files cannot be read or parsed; absent optional project directories remain valid on fresh installs.
- Added single-version removal in the inspector and multi-select removal in Asset Library list view, with confirmation, blocked-reference details, selection cleanup and Live Action Feed reporting.
- Removal deletes registry entries and their sidecar annotations only. Original studio files are deliberately preserved in place to avoid destructive source-file deletion.
- Files: `server/services/creative-asset-services.ts`, `src/components/assets/AssetLibraryWorkspace.tsx`, `tests/creative-asset-buffer.test.ts`.
- Validation: added an automated test for dependency blocking, bulk removal of a selected parent/child pair, registry removal and source-file preservation. Test/build execution has not yet been run in this environment.
- Dependencies: none.

## v1.6.383 — 2026-12-22 — Register GIF Maker exports in the shared Asset Library

- Added a local-only registration endpoint for completed GIF Maker export files. It accepts only a basename under the approved `storage/exports` directory, validates supported output extensions and file size, and registers the immutable file with GIF Maker provenance and an unverified licensing warning.
- GIF Maker now submits completed render-job output URLs to the endpoint during job polling and reports successful or failed registration in its Live Action Feed. Existing export files are not copied, rewritten or moved.
- Files: `server/services/creative-asset-services.ts`, `gif-story-maker/frontend/src/components/GifStoryStudio.tsx`.
- Validation: source review only; no TypeScript build, automated test suite, GIF export, or Windows runtime validation was available. Custom `STORAGE_DIR` deployments require runtime confirmation that the Node server inherits the same environment setting as the Python service.
- Dependencies: none.


 
## v1.6.350 — 2026-12-21 — Confirm Google AI Studio Direct-to-Main Workflow

- **User confirmation:** Google AI Studio's GitHub integration pushes code updates directly to the repository's `main` branch.
- **Process clarification:** current `main` source, tests, documentation and commit history are the authority for implementation status. PR state describes only the PR and must not be used as a proxy for missing features.
- **Workflow:** reconcile direct mainline commits before carrying historical PR checklist items forward; do not duplicate or overwrite work already delivered on `main`.
- **Validation:** documentation-only process update. No application code, dependencies, models, local environments or Gina_AI files changed.


## v1.6.351 — 2026-12-21 — Reconcile StreamInject media-timeline v2 branch

- Compared `feature/streaminject-media-timeline-v2` with current `main`: diverged, 11 commits ahead / 10 behind, common ancestor `945b997e`.
- Confirmed the branch's core media timeline work is already represented in a more evolved form on main, including validated upload/asset registration, timed layers, source in-point/duration, audio gain, preview synchronization, timed FFmpeg composition, exact-version asset lineage and expanded tests.
- No merge or ref update performed. A commit-level review of the 11 branch-only commits remains before deciding whether the branch can be retired.
- Documentation-only record; no application code, dependencies, models, local environments or Gina_AI files changed.


## StreamInject media-timeline v2 branch review completed — 2026-12-21

- Rechecked the live branch and reviewed all five branch-only application-code commits, including their patches across the StreamInject engine, services, workspace, types and tests.
- The branch removes substantial current-main functionality and test coverage; its added timed-media test is a narrower subset of tests already on main. No unique requirement or fix was found that should be cherry-picked.
- **Outcome:** branch marked superseded; no merge, cherry-pick, deletion or force-update performed. Preserve it as reference history. Current main remains authoritative.
- At the initial branch audit it was 11 commits ahead / 15 behind; current recheck is 11 ahead / 58 behind `main` (merge base `945b997e`). This is a branch-history reconciliation only; no application code or local environments changed.


### Audit clarification — branch documentation commits (2026-12-21)

- The remaining six branch-only commits are documentation-only records. They describe the code as a current-main port and refer to replacement PR #96, but the actual branch merge base is 945b997e, it is 15 commits behind current main, and the five code commits materially delete newer mainline functionality. The description 'ported onto current main' is therefore not supported by the actual ancestry/diff.
- A repository-scoped GitHub PR search for 96 returned no result, and the direct PR #96 API lookup returned 404 at review time. Do not treat PR #96 as an existing review/CI/merge gate without a real PR record.
- These six docs commits do not contain an additional application feature. Their status/version/PR claims are stale branch-local notes and are not authoritative over current main's source and records.


## Voice Generator diagnostics transparency — 2026-12-21

- Ported PR #93's useful diagnostics changes directly onto current main rather than merging its diverged branch.
- Bark diagnostics now distinguish a partial cache from a complete one and list required text/coarse/fine GPT checkpoints plus the separate Encodec dependency. XTTS diagnostics expose model cache detection and Coqui terms consent separately. Both report cache search roots and per-engine blockers, alongside the active Python interpreter.
- Voice Generator UI now shows expandable per-engine blocker details, cache paths, Bark checkpoint inventory and searched locations. API regression coverage includes the observed partial Bark cache (three GPT checkpoints present; Encodec checked separately).
- Fixed the PR branch's inconsistent test expectation for the partial-cache blocker text.
- Mainline commit sequence: 57912ed, 7c3dcaa, f7e1999, 5754514. Hosted Windows CI run 50765972503 is pending for the exact final test head. No local runtime validation is claimed.
- No installs, downloads, cache writes, environment repairs or Coqui terms acknowledgement; Gina-AI remains untouched.


### Final branch/CI recheck — 2026-12-21 09:05 UTC

- Current main head at this recheck: 4377ba90845db7649208913f326b23a66775cbe6.
- StreamInject v2 branch: 11 commits ahead of its merge base, 45 behind current main; still superseded and not to be merged.
- Voice Generator PR #93 branch: 27 commits ahead of its merge base, 46 behind current main; useful diagnostics have been ported directly to main, so do not merge the stale branch wholesale.
- The earlier intermediate run 50766113473 was cancelled; exact-main Windows CI subsequently passed in run `50767382240` on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`.


## Voice Generator Bark cache detection correction — 2026-12-21

- Corrected the previous false-positive requirement for a fourth `codec*.pt` file in the Bark cache. Upstream Bark stores three GPT checkpoints (`text`, `coarse`, `fine`) in `bark_v0`; codec decoding uses EncodecModel separately.
- Read-only diagnostics now report the three checkpoint files and independently report whether the `encodec` Python module is available. Bark readiness includes Encodec.
- Updated the Voice Generator regression fixture to match the user's three-checkpoint cache and verify no nonexistent codec checkpoint is requested.
- Exact-main Windows CI passed in run `50767382240` on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`.
- PR #93 closed without merge after the port. PR #95 remains open but must not be merged wholesale; its only isolated candidate is a new GIF storyboard timeline, deferred pending separate approval/review.


## v1.6.352 — 2026-12-21 — Reconcile mainline completion roadmap

- Audited the current mainline feature catalogue and detailed Phase 21, 23 and 25 specifications against the short build roadmap.
- Corrected the stale Phase 25 CI entry: exact-main Windows run `50767382240` passed on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`. New documentation-only head `d369896` has a separate run `50768652134` in progress at the time of this update.
- Added an explicit outstanding-work crosswalk for Phase 23 pre-response dispatch, multi-stage DAG orchestration, partial specialist adapters, resumable execution, Git lifecycle/recovery, final-stage CUA, UI discoverability, shared-asset acceptance, Phase 21/25 final local acceptance, deferred licensing and Phase 19 Video Studio standby.
- No application source, dependency, model, local environment or Gina_AI file changed. No local Windows/GPU/FFmpeg/model testing, branch deletion, merge or force-update performed.


## v1.6.353 — 2026-12-21 — Clarify Jinky checkpoint output retention

- Audited the live Jinky task job store, resume planner, executor, service routes and regression tests.
- Corrected documentation that said task history retained no outputs: bounded public output summaries are persisted for completed nodes, including exact asset ID/version/SHA-256 metadata and limited status/job text. Raw output payloads, base64/data URLs, private storage paths, prompts and arbitrary nested results are intentionally excluded.
- Clarified that the resume-plan endpoint remains read-only; actual fresh-plan continuation, integrity-gated skipping, retry and restoration execution remain outstanding.
- Updated the roadmap, handover, Phase 23 specification, feature catalogue, delivery log and history index. No application code/dependency/local environment/Gina_AI change and no local runtime test.


## v1.6.354 — 2026-12-21 — Separate Jinky executor registration from live engine health

- Extended the local-only Jinky task catalogue with a read-only live health state for each capability, separate from exact operation-level executor registration.
- Updated the Job / Tool selector to show both facts; unprobed capabilities remain Unknown rather than being assumed healthy.
- Added regression coverage for probed Image Studio health and unprobed Website Builder health.
- Updated the Phase 23 specification, in-app Help catalogue and project feature catalogue. Initial hosted runs `50770191353` and `50770393762` were cancelled by subsequent pushes. The consolidated current mainline snapshot `dbb8e5d29ebf91942e24279fce7441582d6e3e47` subsequently passed Windows CI run `50770716348` (97 successful steps, no failures); final local GUI/engine acceptance remains last.
- No dependencies, models, downloads, Python environments or Gina_AI files changed.


## v1.6.355 — 2026-12-21 — Correct resume metadata wording and CI rerun status

- Corrected remaining historical Phase 23 and feature-catalogue text: completed nodes retain bounded public output summaries and exact asset-version/hash metadata, but raw handler results, file bytes, private paths, prompts and arbitrary execution context are excluded. The resume-plan endpoint remains read-only; actual continuation/dispatch and integrity-gated skipping are outstanding.
- Recorded that initial Windows run `50770191353` was cancelled by subsequent pushes, not failed or passed. Rerun `50770393762` validates exact source/Help head `63a816f3c7197e90b4b9bf99dcdb86ed783cae11` and was in progress at this update.
- Documentation-only correction; no additional application source changes or local tests.


## v1.6.356 — 2026-12-21 — Consolidated Windows CI passed

- Current mainline snapshot `dbb8e5d29ebf91942e24279fce7441582d6e3e47` passed hosted Windows CI run `50770716348`: 97 successful steps, zero failures.
- Confirms TypeScript, AudioDeck API/bundle, Voice Generator, Jinky task/adapter/API, StreamInject, GIF/Blender and other listed regression suites, plus production build.
- The Jinky route catalogue now exposes live capability health separately from executor registration; the targeted API regression passed.
- Final local Windows/GPU/model/FFmpeg/GUI acceptance remains outstanding and deliberately last. No local environment or Gina_AI changes.


## v1.6.345 — 2026-12-21 — Phase 19 Wan safety and I2V continuation corrections

- Enforced each preset's 4n+1 single-pass frame ceiling in both UI and server (8 GB Maximum: 97f maximum, not 481f).
- Corrected 24 GB Medium/Maximum defaults to Wan 2.2 TI2V 5B with `wan2.2_vae.safetensors`; Wan 2.1 I2V 14B is capped at 832×480.
- Added actual PNG/JPEG/WebP start-frame upload to local ComfyUI and require a start image when the I2V-only model is selected.
- Added image-conditioned continuation model routing for T2V/VACE segment follow-ons and preflight checks for GGUF, WanImageToVideo, LoadImage, required models/VAE/UMT5 and FFmpeg before queueing.
- Removed unsupported `--cpu-text-encoder` and `--normalvram` flags from the reference launcher; UMT5 CPU placement is set on CLIPLoader, and the UI explains that ComfyUI startup flags require a restart.
- Hosted CI and local GPU/ComfyUI acceptance pending. No changes to `Start-PanelForge.bat`, `C:\Gina_AI`, Python environments, model files or caches.


### v1.6.345 affected-file and version-synchronization record

- **Application:** `src/types/videoStudio.ts`; `src/utils/videoStudioPresets.ts`; `server/services/video-studio-services.ts`; `src/components/videoStudio/VideoStudioWorkspace.tsx`; `tests/video-studio.test.ts`; `scripts/Start_ComfyUI_Wan_Reference.bat`.
- **Package/release identity:** `package.json`, `package-lock.json`, and the root workspace name in `bun.lock` are synchronized to package `panelforge`, version `1.6.345`.
- **Project rules and records:** `AGENTS.md`; `docs/project/BUILD_ROADMAP.md`; `docs/project/PROJECT_CHANGELOG.md`; `docs/project/PROJECT_ISSUES_AND_FIXES.md`; `docs/project/PHASE_DELIVERY_LOG.md`; `docs/project/PROJECT_FEATURE_CATALOG.md`; `docs/WORK_SESSION_HANDOVER.md`; `docs/history/INDEX.md`; `src/data/featureCatalog.ts`.
- No dependency versions were added, removed or upgraded. No model download, package installation, Python environment or Gina_AI file was touched.


### v1.6.345 hosted validation and offload-mode clarification

- Latest application snapshot `8fcf7c15d31f9f4c0ed9772205197dc2854064d6` passed hosted Windows workflow `50861247588`: 97 successful steps, zero failures, including Phase 19 Video Studio tests and production build.
- Manual offload mode now derives the actual ComfyUI startup flags; text-encoder-only forces UMT5 to CPU and no-offload forces it to the main device.
- The 12 GB Partial Block Swap selection is explicitly labelled as a best-effort low-VRAM fallback. The current generic UNET/GGUF workflow cannot set an explicit transformer block-swap count; this remains an open DoD item.
- The reference launcher accepts an optional third `offload-mode` argument. No unsupported CLI flags remain.
- Phase 19 remains implemented but not fully done: final local ComfyUI/RTX 3070 Ti acceptance and true block-swap integration/re-scope are outstanding.


### v1.6.345 follow-up — preserve Gina's existing ComfyUI launch environment

- Reconciled Phase 19 startup guidance with the actual user-provided launcher: use `C:\\Gina_AI\\g_env\\Scripts\\python.exe` and the existing portable ComfyUI `main.py`, retaining `--fp8_e4m3fn-text-enc` and `--disable-xformers`.
- 8 GB Maximum now reports `--lowvram`, matching the user's proven current startup mode; no `--novram` substitution.
- Updated the repository reference launcher and regression assertions. The user's actual `Start_ComfyUI.bat` was not changed, executed, or replaced.


## v1.6.357 — 2026-12-21 — Un-defer Build Backlog & Phase 23 Continuation Engine + Autonomous Route Resolver

- **Backlog policy updated (user instruction):** Nothing is marked deferred anymore in `docs/project/BUILD_ROADMAP.md` or `docs/WORK_SESSION_HANDOVER.md`; all 10 build sections (including CUA live integration, Phase 24 Asset Library, and Licensing & third-party notices) are now active **Needs to be done** items. Runtime task-plan safety gates remain intact where executor adapters are not yet registered.
- **Phase 23 genuine task continuation & recovery:**
  - `server/services/jinky-task-job-store.ts`: added optional `parentJobId`, `skippedNodeIds`, and sanitized `planSnapshot` (`sanitizeJinkyTaskPlanSnapshot` strips data URLs, base64 payloads, private paths and secret keys).
  - `server/services/jinky-task-approval-services.ts`: preserved optional `parentJobId` and `skippedNodeIds` lineage metadata across one-use approval tickets.
  - `server/services/jinky-task-resume.ts`: added pure `buildJinkyContinuationPlan()` to verify retained asset SHA-256 hashes before skipping completed steps, attach verified exact-version assets to downstream `inputAssets`, strip satisfied `dependsOn` edges, honor explicit `retryNodeIds` overrides, and require fresh one-use approval.
  - `server/services/jinky-task-services.ts`: added `POST /api/jinky/tasks/jobs/:jobId/prepare-resume` with live `resolveCreativeAssetFile()` SHA-256 verification and persisted continuation lineage/snapshots in `approve()`.
  - `src/components/jinky/JinkyTaskHistoryPanel.tsx`: added **Prepare continuation**, skipped/remaining summary, and streaming **Approve & Run Continuation / Decline** controls.
- **Phase 23 autonomous route resolver foundation:**
  - `src/utils/jinky-direct-job-routing.ts`: added `resolveJinkyAutonomousRoute()` covering all 12 job modes (`direct-executor`, `task-plan`, `multi-stage-dag`, read-only `chat`) while keeping `resolveDirectJinkyCreativeJob()` backwards-compatible.
- **Regression tests:** extended `tests/jinky-task-resume.test.ts`, `tests/jinky-task-job-store.test.ts`, `tests/jinky-task-services.test.ts`, and `tests/jinky-direct-job-routing.test.ts`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/jinky-task-job-store.ts`, `server/services/jinky-task-approval-services.ts`, `server/services/jinky-task-resume.ts`, `server/services/jinky-task-services.ts`, `src/utils/jinky-direct-job-routing.ts`, `src/components/jinky/JinkyTaskHistoryPanel.tsx`, `tests/jinky-task-resume.test.ts`, `tests/jinky-task-job-store.test.ts`, `tests/jinky-task-services.test.ts`, `tests/jinky-direct-job-routing.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** User confirmed **pushed**.


## v1.6.358 — 2026-12-21 — Phase 23 Autonomous Pre-Response Dispatch & All-in-One DAG Planner

- **Phase 23 workspace pre-response dispatch:** `src/components/jinky/JinkyServiceWorkspace.tsx` now dispatches through `resolveJinkyAutonomousRoute()`, keeping single-step direct executors intact and intercepting `multi-stage-dag` prompts before inference to open the All-in-One DAG Planner (`autoProposeDag`).
- **Phase 23 All-in-One multi-stage DAG proposal:**
  - `server/services/jinky-task-orchestrator.ts`: added `proposeJinkyAllInOneDag()` splitting multi-stage briefs into dependency-chained, validated `JinkyTaskPlan` graphs with exact `executorRegistered` flags and unmatched-clause reporting.
  - `server/services/jinky-task-services.ts`: added `POST /api/jinky/tasks/propose-dag` enriching every proposed node with live read-only `inspectCapabilityHealth()` status.
  - `src/components/jinky/JinkyCreativeRoutePlanner.tsx`: added **Propose All-in-One DAG**, live stage readiness/health table, and **Prepare DAG for Approval** (reusing one-use approval tickets; never auto-executes).
- **Regression tests:** extended `tests/jinky-task-orchestrator.test.ts` and `tests/jinky-task-services.test.ts`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/jinky-task-orchestrator.ts`, `server/services/jinky-task-services.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/components/jinky/JinkyCreativeRoutePlanner.tsx`, `tests/jinky-task-orchestrator.test.ts`, `tests/jinky-task-services.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** User confirmed **pushed**.


## v1.6.359 — 2026-12-21 — Phase 23 Website & Game Builder Executors, Autonomous Read-Route Alignment & DAG Starter Inputs

- **New shared utility:** `server/services/jinky-stored-zip.ts` adds a pure-Node stored (uncompressed) classic ZIP builder with CRC32 and traversal/Windows-reserved-name path safety guards.
- **Specialist executors registered (approval-gated, zero auto-execution):**
  - `server/services/jinky-website-builder-adapter.ts` (`website-builder:web-app`): strictly validates draft copy/theme/layout, wires optional exact-version pinned input assets into matching slots via `resolveCreativeAssetFile()`, packages static HTML/CSS + media into a versioned ZIP asset via `registerCreativeAssetFile()` in a cleaned-up temp directory, and preserves conservative `unverified` licensing status.
  - `server/services/jinky-game-starter-adapter.ts` (`game-builder:game`): strictly validates `platformer` / `arena-dodger` / `brick-breaker` config options, wires optional exact-version image/audio input assets, and registers the offline HTML5 Canvas game ZIP bundle in the shared Creative Asset Registry.
  - Registered both executors in `server/services/jinky-task-services.ts`.
- **Task-plan builder parity (16/16):** added `createJinkyWebsiteBuilderTaskPlan()` and `createJinkyGameBuilderTaskPlan()` to `server/services/jinky-studio-task-plans.ts`.
- **Autonomous route & DAG parity:**
  - `src/utils/jinky-direct-job-routing.ts`: aligned read-only Music Studio and Blender status queries to the exact registered `'inspect-status'` executor operation.
  - `server/services/jinky-task-orchestrator.ts`: added executable starter `buildInputs` on `website-builder` and `game-builder` DAG proposal rules (including `brick-breaker` and `arena-dodger` keyword matching).
- **Catalogue & Help sync:** updated `game-builder` descriptor in `server/services/jinky-creative-capabilities.ts` and `jinky-studio-task-builders` entry in `src/data/featureCatalog.ts` (14 → 16 builders).
- **Regression tests:** created `tests/jinky-website-game-adapters.test.ts`; extended `tests/jinky-direct-job-routing.test.ts`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/jinky-stored-zip.ts`, `server/services/jinky-website-builder-adapter.ts`, `server/services/jinky-game-starter-adapter.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-task-orchestrator.ts`, `server/services/jinky-creative-capabilities.ts`, `src/utils/jinky-direct-job-routing.ts`, `src/data/featureCatalog.ts`, `tests/jinky-website-game-adapters.test.ts`, `tests/jinky-direct-job-routing.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** User confirmed **pushed**.


## v1.6.360 — 2026-12-21 — Phase 23 Render Studio `image-edit` & GIF Story `storyboard` Executors

- **Specialist executors registered (approval-gated, zero auto-execution):**
  - `server/services/jinky-render-studio-edit-adapter.ts` (`render-studio:image-edit`): wraps local `POST /api/local-sd/generate` for `img2img` (pinning an exact-version source image via `resolveCreativeAssetFile()` and recording `parent` lineage) and Hires.fix (`enableHr`/`hrScale` 1.1–2.0), registering the PNG output via `registerCreativeAssetBuffer()` with `unverified` licensing.
  - `server/services/jinky-gif-story-storyboard-adapter.ts` (`gif-story:storyboard`): wraps local `POST /api/gif-story/ai/batch-storyboard`, defaulting to `generateFrames: false` (script-splitting specs only with no GPU rendering) and supporting bounded 256–768px `generateFrames: true`; strips local `source_path` from sanitized panel outputs.
  - Registered both executors in `server/services/jinky-task-services.ts`.
- **Task-plan builder parity (18/18):** added `createJinkyRenderStudioEditTaskPlan()` and `createJinkyGifStoryStoryboardTaskPlan()` in `server/services/jinky-studio-task-plans.ts`.
- **DAG proposal rules:** added `render-edit` (`render-studio:image-edit`) and `gif-storyboard` (`gif-story:storyboard`) rules in `server/services/jinky-task-orchestrator.ts`, ordering `gif-animate` ahead of `gif-storyboard` so explicit animation briefs route to `gif-story:animation`.
- **Catalogue & Help sync:** updated `render-studio` and `gif-story` capability notes in `server/services/jinky-creative-capabilities.ts` and synced `jinky-studio-task-builders` in `src/data/featureCatalog.ts` (16 → 18 builders).
- **Regression tests:** created `tests/jinky-render-gif-adapters.test.ts`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/jinky-render-studio-edit-adapter.ts`, `server/services/jinky-gif-story-storyboard-adapter.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-task-orchestrator.ts`, `server/services/jinky-creative-capabilities.ts`, `src/data/featureCatalog.ts`, `tests/jinky-render-gif-adapters.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** User confirmed **pushed**.


## v1.6.361 — 2026-12-21 — Phase 23 GIF Story Cancellable Export & Control Executors

- **Specialist executors registered (approval-gated, zero auto-execution):**
  - `server/services/jinky-gif-story-export-adapter.ts` (`gif-story:animation`): starts tracked local FFmpeg exports via `POST /api/gif-story/projects/:projectId/export` (`gif`, `mp4`, `webm`, `mov`, `whatsapp`, `webp`, `apng`), polls status with progress reporting, cancels remote workers when aborted, and strips local paths (keeping only sanitized `/storage/exports/` URLs).
  - `server/services/jinky-gif-story-cancel-adapter.ts` (`gif-story-control:cancel-export`): low-resource control executor cancelling active export jobs via `POST /api/gif-story/export/jobs/:jobId/cancel`.
  - Registered both executors in `server/services/jinky-task-services.ts`.
- **Task-plan builder parity (20/20):** added `createJinkyGifStoryExportTaskPlan()` and `createJinkyGifStoryCancelExportTaskPlan()` in `server/services/jinky-studio-task-plans.ts`.
- **Routing, catalogue & Help sync:** added `gif-story-control` capability and `cancel-export` routing rule in `server/services/jinky-creative-capabilities.ts`, added `gif-cancel-export` rule in `server/services/jinky-task-orchestrator.ts`, and synced `jinky-studio-task-builders` in `src/data/featureCatalog.ts` (18 → 20 builders).
- **Regression tests:** created `tests/jinky-gif-export-adapters.test.ts` and updated `tests/jinky-task-services.test.ts` catalogue assertions.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/jinky-gif-story-export-adapter.ts`, `server/services/jinky-gif-story-cancel-adapter.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-orchestrator.ts`, `src/data/featureCatalog.ts`, `tests/jinky-gif-export-adapters.test.ts`, `tests/jinky-task-services.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** User confirmed **pushed**.


## v1.6.362 — 2026-12-21 — Phase 23 Blender Multi-Object Scene Composition Executor

- **Fixed non-interactive scene composition script:** `server/services/scripts/jinky_blender_scene_preset.py` builds 1–8 validated primitive objects with location/rotation/scale transforms, modifiers, Principled BSDF material presets, optional ground plane, `studio`/`dramatic`/`soft` lighting preset, camera angle, and PNG/GLB outputs. Zero arbitrary Python, add-ons, or external paths are accepted.
- **Preset engine & executor registered:** extended `server/services/jinky-blender-presets.ts` with `createBlenderScenePreset()` (cleaning up `scene_spec.json` in `finally`), created `server/services/jinky-blender-scene-adapter.ts` (`blender:create-scene-preset`), and registered it in `server/services/jinky-task-services.ts`.
- **Task-plan builder parity (21/21):** added `createJinkyBlenderSceneTaskPlan()` in `server/services/jinky-studio-task-plans.ts`.
- **Routing, catalogue & Help sync:** updated `blender` capability & routing in `server/services/jinky-creative-capabilities.ts`, added `blender-scene` DAG rule in `server/services/jinky-task-orchestrator.ts`, and synced `jinky-studio-task-builders` in `src/data/featureCatalog.ts` (20 → 21 builders).
- **Regression tests:** created `tests/jinky-blender-scene-adapter.test.ts`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/scripts/jinky_blender_scene_preset.py`, `server/services/jinky-blender-presets.ts`, `server/services/jinky-blender-scene-adapter.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-orchestrator.ts`, `src/data/featureCatalog.ts`, `tests/jinky-blender-scene-adapter.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** User confirmed **pushed**.


## v1.6.363 — 2026-12-21 — Phase 23 Render Studio `set-model` & `inpaint` Executors, img2img Denoise Fix & Git Audit

- **Bug fix:** `server.ts` (`/api/local-sd/generate`) now honors an explicit `denoisingStrength` on direct `initImageDataUrl` img2img edits without a mask instead of overriding it with the `imagePrompts[0]?.weight` fallback.
- **Specialist executors registered (approval-gated, zero auto-execution):**
  - `server/services/jinky-render-studio-model-adapter.ts` (`render-studio:set-model`): wraps `POST /api/local-sd/set-model` on loopback with strict checkpoint title validation.
  - `server/services/jinky-render-studio-inpaint-adapter.ts` (`render-studio:inpaint`): pins two exact-version image assets (source image + PNG mask, verified by PNG magic bytes), forwards mask parameters to `POST /api/local-sd/generate`, and registers derived PNG output with `parent` lineage and `unverified` licensing.
  - Registered both executors in `server/services/jinky-task-services.ts`.
- **Task-plan builder parity (23/23):** added `createJinkyRenderStudioSetModelTaskPlan()` and `createJinkyRenderStudioInpaintTaskPlan()` in `server/services/jinky-studio-task-plans.ts`.
- **Routing, catalogue & Help sync:** updated `render-studio` capability and routing in `server/services/jinky-creative-capabilities.ts` (including disambiguating generic `inpaint` requests so they still route exclusively to `image-studio` unless Render Studio / Forge is named), added `render-set-model` and `render-inpaint` DAG rules in `server/services/jinky-task-orchestrator.ts`, and synced `jinky-studio-task-builders` in `src/data/featureCatalog.ts` (21 → 23 builders).
- **Git lifecycle audit:** confirmed `server/services/jinky-git-repository-services.ts` already provides 23 approval-gated G1–G4 routes covering bind/unbind, status, preflight, diff preview, stage, recovery, fast-forward/delivery, PR preflight/merge/cleanup, and remote auth.
- **Regression tests & verification:** created `tests/jinky-render-model-inpaint-adapters.test.ts`; verified `94/94` Jinky tests pass, production build succeeds, `tsc --noEmit` passes, and live API probes report `registeredExecutorCount: 42` with `render-studio:inpaint` and `render-studio:set-model` active and `POST /api/jinky/tasks/propose-dag` returning `['render-set-model', 'render-inpaint']`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server.ts`, `server/services/jinky-render-studio-model-adapter.ts`, `server/services/jinky-render-studio-inpaint-adapter.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-orchestrator.ts`, `src/data/featureCatalog.ts`, `tests/jinky-render-model-inpaint-adapters.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** Completed and user-confirmed **pushed** to GitHub (joining previously completed & pushed updates `v1.6.357`–`v1.6.362`).


## v1.6.364 — 2026-12-21 — Phase 21 Unified AudioDeck Visual Timeline, Playhead Transport, Voice Audition & Export Fixes

- **Previous completed updates (user-confirmed pushed):** `v1.6.357` (continuation/recovery + route resolver), `v1.6.358` (All-in-One DAG planner), `v1.6.359` (Website/Game ZIP executors), `v1.6.360` (Render `image-edit` + GIF `storyboard`), `v1.6.361` (GIF cancellable export + control), `v1.6.362` (Blender scene composition), and `v1.6.363` (Render `set-model` & `inpaint`, img2img denoise fix, Git 23-route audit).
- **AudioDeck helpers & visual multitrack timeline:**
  - Created `src/utils/audioDeckHelpers.ts` with Unicode word-boundary pronunciation preview (matching `unified-audio-deck-services.ts`), clip/timeline duration calculation, arbitrary-offset `splitClipAtTimelineMs()`, snap grid, timecode formatting, and Music Studio / speech asset filtering.
  - Created `src/components/unifiedAudioDeck/AudioTimelineOverview.tsx` with interactive time ruler scrubbing, snap-to-grid selector (`Off` / `0.1s` / `0.25s` / `0.5s` / `1.0s`), per-track clip bars showing Mute/Solo/Lock state, drag-to-reposition clips committed to Undo/Redo, and **Split at playhead**.
  - Upgraded `src/components/unifiedAudioDeck/AudioTimelineTransport.tsx` with live playhead tracking, **Play from playhead**, **Rewind**, **Loop**, and accurate fade ramping on mid-clip seeks.
- **Workspace production controls (`UnifiedAudioDeckWorkspace.tsx`):**
  - **Script Studio:** added per-row collapsible spoken-text preview showing exact pronunciation-override output and replacement counts, plus **Queue all ready** batch queueing for the active scene.
  - **Generation Queue & Takes:** added **Cancel take** wired to existing `POST /api/unified-audio-deck/projects/:id/jobs/:jobId/cancel` and **Send take to timeline** quick action preserving exact asset versions (auto-creating a `Narration` track if needed); added a live 1-second timer tick for active operations.
  - **Audio Timeline:** added Music Studio / Speech source filter, duration display on shared asset options, and `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` keyboard shortcuts.
  - **Speaker Library:** added real **Audition voice** action with inline WAV playback (revoking prior object URLs on update/unmount) backed by the local Kokoro adapter.
- **Backend fixes & voice audition route:**
  - `server/services/audiodeck-engine-services.ts`: added loopback-only `POST /api/unified-audio-deck/engines/:engineId/preview` (160-char bound, installed-voice check, returns `audio/wav` with `Cache-Control: no-store` only when Kokoro is actually ready).
  - `server/services/audiodeck-export-services.ts`: fixed the hardcoded `PCM WAV master` log message to report the actual output format/scope (`WAV`/`MP3`/`FLAC` and `master`/`track`/`clip`), rejected inverted `sourceOutMs <= sourceInMs` trims explicitly, and logged a warning when `fadeOutMs > 0` is configured without a `sourceOutMs` bound.
- **Tests & verification:** created `tests/audio-deck-helpers.test.ts` and added voice audition API tests to `tests/unified-audio-deck-api.test.ts`; verified `87/87` AudioDeck tests pass, production build succeeds, `tsc --noEmit` passes, and live API probes report `unknown/preview → 404`, `kokoro-onnx-cpu/preview → 503` (honest offline message), and `export-capabilities → ffmpegAvailable: true (wav/mp3/flac)`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/utils/audioDeckHelpers.ts`, `src/components/unifiedAudioDeck/AudioTimelineOverview.tsx`, `src/components/unifiedAudioDeck/AudioTimelineTransport.tsx`, `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx`, `server/services/audiodeck-engine-services.ts`, `server/services/audiodeck-export-services.ts`, `tests/audio-deck-helpers.test.ts`, `tests/unified-audio-deck-api.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining previously Completed & pushed updates `v1.6.357`–`v1.6.363`).


## v1.6.365 — 2026-12-21 — Phase 25 Voice Generator Metadata, Preset Validation, Cancel & Hybrid Timeline

- **Status:** **Completed and user-confirmed pushed to GitHub** (joining ALL previous full project updates `v1.6.1`–`v1.6.364`, all Completed & pushed).
- **Previous Completed updates (user-confirmed pushed):** all previous full project updates `v1.6.1`–`v1.6.356`, plus `v1.6.357` (Completed & pushed — continuation/recovery + route resolver), `v1.6.358` (Completed & pushed — All-in-One DAG planner), `v1.6.359` (Completed & pushed — Website/Game ZIP executors), `v1.6.360` (Completed & pushed — Render `image-edit` + GIF `storyboard`), `v1.6.361` (Completed & pushed — GIF cancellable export + control), `v1.6.362` (Completed & pushed — Blender scene composition), `v1.6.363` (Completed & pushed — Render `set-model` & `inpaint`, img2img denoise fix, Git 23-route audit), and `v1.6.364` (Completed & pushed — Unified AudioDeck visual multitrack timeline, playhead transport, split-at-playhead, voice audition & export fixes).
- **Server fixes (`server/services/voice-generator-services.ts`):**
  - Fixed `POST /api/voice-generator/voices` dropping `speaker_name_xtts` when creating XTTS speaker-ID voices.
  - Added `normalizeCustomBarkPreset()` validating explicit custom Bark preset codes against `/^v2\/[a-z]{2}_speaker_[0-9]$/` (normalizing `<lang>_speaker_<digit>` to `v2/...` and rejecting arbitrary file paths/traversal with HTTP `400` via `ClientValidationError`).
  - Wired `AbortSignal` into `runPython()` and client-close cancellation into `generationHandler` so aborting a generation terminates the child Python worker instead of leaving orphaned jobs.
- **UI & Gina-style workflow upgrades (`src/components/voiceGenerator/VoiceGeneratorWorkspace.tsx`):**
  - Added `speaker_name_xtts` (XTTS Model Speaker ID) input to the Add Voice modal for `xtts`/`both` engines and avoided writing display names into `speaker_name_xtts` for Bark-only voices.
  - Forwarded validated `custom_bark_preset` on Standard Bark generation and fixed case-insensitive `gender` fallback (`'Male'` vs `'male'`).
  - Upgraded **Hybrid / Stitched Timeline** with row-type badges (`Dialogue` / `Non-Verbal Cue`), **Move Up / Move Down / Duplicate / Remove** row actions, and quick **+ XTTS Dialogue** / **+ Bark Cue** add buttons.
  - Added **Cancel** button during active generation runs via `AbortController`, plus revocation of streamed `URL.createObjectURL()` blob URLs on re-run/unmount.
  - Updated voice preview to prefer the active engine when a voice supports both Bark and XTTS v2, displaying the previewed voice/engine label with a close button.
  - Added **Reset** button on Physical Audio Manipulation (`0 st / 1.00x / 1.00x`), **Clear** + word/char counter on Standard text editor, **Copy asset ref** (`assetId@vN`) + **Clear takes** on generated takes, and `InfoTooltip` guidance on Custom Bark Preset Code, Hybrid Timeline, Hyperparameters, Output Hub, Physical Audio Manipulation, and Batch Variations.
- **Tests & verification:** added 3 new regression tests in `tests/voice-generator-services.test.ts`; verified `24/24` Node Voice Generator tests (`tests/voice-generator-database.test.ts`, `tests/voice-generator-services.test.ts`), `python3 -m py_compile`, and `6/6` Python worker tests (`tests/voice_generator_backend_test.py`).
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/voice-generator-services.ts`, `src/components/voiceGenerator/VoiceGeneratorWorkspace.tsx`, `tests/voice-generator-services.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.364`).


## v1.6.366 — 2026-12-21 — GIF Maker Analyser, Capabilities, QuickLayout Dedup & Image Studio Vision Accuracy

- **Status:** **Completed and user-confirmed pushed to GitHub** (joining ALL previous full project updates `v1.6.1`–`v1.6.365`, all Completed & pushed).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.365` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, and `v1.6.365` Phase 25 Voice Generator core).
- **GIF Maker backend & API (`gif-story-maker/backend/ffmpeg_engine.py`, `gif-story-maker/backend/bridge_cli.py`, `server.ts`):**
  - Added read-only FFprobe `analyze_media()` reporting exact codec, pixel format, dimensions, FPS, duration, frame count (`container`/`counted`/`estimated`), file size, bitrate, alpha/audio flags, warnings (large/long/high-FPS GIFs, >1280p), and truthful format recommendations backed by `probe_ffmpeg_capabilities()`.
  - Fixed `bridge_cli.py` `health` action to include `"capabilities": ffmpeg_engine.probe_ffmpeg_capabilities()` so Node-hosted GIF Maker UI accurately displays codec availability (`gif`/`webp`/`apng`/`mp4`/`webm`/`mov`/`whatsapp`/`avif`/`jxl`/`svg_input`).
  - Added `.svg` upload guard checking `svg_input` (`librsvg`) capability in `bridge_cli.py` `ingest_upload` (matching `main.py`).
  - Added local-only `POST /api/gif-story/media/analyze` in `server.ts`.
- **GIF Maker UI (`gif-story-maker/frontend/src/types.ts`, `api.ts`, `GifMakerQuickLayout.tsx`, `GifStoryStudio.tsx`):**
  - Added `MediaAnalysisResult` type and `analyzeMedia()` client helper.
  - Removed the duplicate `Models` button from inside `Generate Scene Media` so only the single canonical header model selector remains.
  - Added a truthful 9-format **Export Format** selector directly inside QuickLayout wired to live `ffmpegCapabilities` and updated `handleQuickExport` to honor the chosen format instead of hardcoding `'gif'`.
  - Added a compact **GIF / Media Analyser** card inside QuickLayout with one-click **Use Recommended Format**.
  - Applied the shared 175-style `style_prompt` to `handleBatchScript` (`batchStoryboard`) so batch storyboards match single/sequential generation.
- **Image Studio Describe Image (`server/services/image-studio-services.ts`, `src/components/imageStudio/ImageInputDeck.tsx`):**
  - Updated `parseVisionDescription()` to strip markdown code fences (` ```json ... ``` `) before JSON parsing.
  - Tightened `/api/image-studio/describe` system prompt (explicitly forbidding invention of unreadable text/brands/locations, lower `temperature: 0.2`) and added bounded optional `focusHint` (max 180 chars).
  - Added optional Focus Hint input, Clear button, and exact `modelUsed` + `mmprojUsed` provenance display in `ImageInputDeck.tsx`.
- **Tests & verification:** added regression checks in `tests/gif-maker-formats.test.ts` (including live FFmpeg GIF encode + `analyze_media()` smoke test) and `tests/image-studio-vision-description.test.ts`; verified `13/13` tests pass (`gif-maker-formats`, `image-studio-vision-description`, `visual-styles`), `python3 -m py_compile`, `compile_applet`, and `lint_applet` (`tsc --noEmit`).
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `gif-story-maker/backend/ffmpeg_engine.py`, `gif-story-maker/backend/bridge_cli.py`, `server.ts`, `server/services/image-studio-services.ts`, `gif-story-maker/frontend/src/types.ts`, `gif-story-maker/frontend/src/api.ts`, `gif-story-maker/frontend/src/components/GifMakerQuickLayout.tsx`, `gif-story-maker/frontend/src/components/GifStoryStudio.tsx`, `src/components/imageStudio/ImageInputDeck.tsx`, `tests/gif-maker-formats.test.ts`, `tests/image-studio-vision-description.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.365`).


## v1.6.367 — 2026-12-21 — StreamInject Interactive Timeline, Composition Controls, Fit/Mute & Global Audio Sync

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.366`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.366` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, and `v1.6.366` GIF Maker & Image Studio core).
- **Types & FFmpeg engine (`src/types/streamInject.ts`, `server/services/stream-inject-engine.ts`):**
  - Added optional `fitMode?: 'contain' | 'cover'` and `muted?: boolean` to `StreamInjectLayer`.
  - Added optional `primaryMuted?: boolean`, `primaryOffsetSec?: number`, `bgmMuted?: boolean`, and `bgmOffsetSec?: number` to `StreamInjectAudioConfig`.
  - Updated `sanitizeStreamInjectProject()` to preserve and clamp the new fields safely (sync offsets bounded to `0..durationSec`).
  - Updated `buildStreamInjectFiltergraph()` to emit `scale=W:H:force_original_aspect_ratio=increase,crop=W:H,format=rgba` for `cover` fit mode, skip muted audio/video layer audio branches, exclude muted global Primary/BGM tracks (disabling sidechain ducking when either is muted), and apply `adelay` + `atrim` sync offsets to global audio tracks.
- **Workspace UI (`src/components/streamInject/StreamInjectWorkspace.tsx`):**
  - Aligned live preview media scaling to match FFmpeg (`object-contain` default, `object-cover` when selected), clamped preview seeks to `sourceDurationSec`, and added live synced preview `<audio>` playback for global Primary Voice and BGM tracks (with loop + offset + mute).
  - Added inline scene **Rename**, **New**, and **Delete** (inline confirmation, no browser `window.confirm`) plus canvas **Background** color picker and duration clamping across layers, captions, playhead, and audio offsets.
  - Upgraded Timeline to support click-to-scrub playhead positioning, **In = playhead**, **Out = playhead**, **Split** at playhead (preserving source `inPointSec` continuity), and **Fit Src** (when `sourceDurationSec` is known) plus remaining-source overrun warning.
  - Added drag-and-drop media upload onto the Layers panel, uploaded filename/MIME readout, layer **Move Up / Down** (`zIndex`), **Duplicate**, and **Mute / Unmute** buttons.
  - Added full **Composition** inspector controls (X, Y, Width, Height, Opacity, Fit Mode, Slot Color, **Center**, **Fill**), Text color picker, Physics **Speed (Hz)** slider, Chroma-key color/similarity/blend controls, Pulse ring color/thickness controls, Watermark opacity/size sliders, clamped SRT caption editing (**+ Cue at playhead**), and full global Audio **Gain / Mute / Sync (s)** + Auto-duck **Threshold** controls with `InfoTooltip` explanations.
- **Tests & verification:** added regression test in `tests/stream-inject.test.ts` verifying `fitMode: 'cover'`, muted layer/global track exclusion, and global `adelay` sync offsets; verified `15/15` tests pass (`stream-inject.test.ts`, `jinky-stream-inject-adapter.test.ts`), `compile_applet`, and `lint_applet` (`tsc --noEmit`).
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/types/streamInject.ts`, `server/services/stream-inject-engine.ts`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/stream-inject.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.366`).


## v1.6.368 — 2026-12-21 — Video Studio (Phase 19) Reconciled Launch Flags, Genuine 12 GB Block Swap, Wan Templates & Multi-Segment Export

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.367`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.367` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, and `v1.6.367` StreamInject core).
- **Presets & launch flag reconciliation (`src/types/videoStudio.ts`, `src/utils/videoStudioPresets.ts`):**
  - Updated all 15 `VIDEO_PRESET_MATRIX` cells so `comfyLaunchFlags` match `scripts/Start_ComfyUI_Wan_Reference.bat` and `resolveVideoComfyLaunchFlags()` (`--fp8_e4m3fn-text-enc --disable-xformers` plus `--lowvram` / none / `--highvram` / `--gpu-only`).
  - Added `blocksToSwap`, `segmentPrompts`, `seedMode` (`increment`/`fixed`/`random`), `workflowEngine`, `blockSwapApplied`, `blockSwapCount`, per-segment `outputUrl`/`lastFrameUrl`/`promptUsed`/`seedUsed`, and `finalOutputBytes`/`finalOutputDurationSource` types.
- **Genuine 12 GB explicit block swap & workflow templates (`server/services/video-studio-services.ts`, `scripts/workflows/`):**
  - Extended `inspectComfyCapabilities()` to probe real `ComfyUI-WanVideoWrapper` nodes (`WanVideoModelLoader`, `WanVideoBlockSwap`, `WanVideoTextEncode`, `WanVideoVAELoader`, `WanVideoEmptyEmbeds`, `WanVideoImageToVideoEncode`, `WanVideoSampler`, `WanVideoDecode`).
  - Built a type-consistent `WanVideoWrapper` workflow path inside `adaptWorkflowForComfySession()` emitting `WanVideoBlockSwap` (`blocks_to_swap` 0–40) → `WanVideoModelLoader` → `WanVideoSampler` → `WanVideoDecode` when wrapper nodes are detected (or explicitly previewed offline with `engine: 'wan-video-wrapper'`); keeps honest `--lowvram` fallback and warning when absent.
  - Added honest VACE warning when `wan2.1_vace_1.3B_fp16.safetensors` runs without a control video/mask node.
  - Added reference workflow templates `scripts/workflows/wan-vace-template.json` and `scripts/workflows/wan-12gb-blockswap-template.json` (zero LTX/FLUX references, exact Wan UMT5 and VAE pairings).
- **Multi-segment continuation, export & UI (`server/services/video-studio-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`):**
  - Added per-segment prompt override dispatch, `seedMode` handling, per-segment clip/last-frame output URLs, `ffprobe` duration probing (`finalOutputDurationSource`), file byte readout, and `?download=1` attachment export header on `/api/video-studio/outputs/:fileName`.
  - Updated `VideoStudioWorkspace.tsx` to display reconciled live `workflowPreview.launchFlags`, enforce model-specific width/height ceilings (`832×480` on `wan2.1-i2v-14b-480p`), add the 12 GB Transformer Block Swap slider with truthful wrapper detection + `InfoTooltip`, add continuation seed mode and per-segment prompt inputs, add the Download MP4 link and per-segment clip/frame strip, and add the `Preview: Native Auto` / `Preview: WanVideoBlockSwap` inspector toggle.
- **Tests & verification:** expanded `tests/video-studio.test.ts` (all 15 cells' launch flags, explicit `WanVideoBlockSwap` graph vs fallback, VACE warning, `segmentPrompts`/`seedMode`, and both new templates); verified `8/8` tests pass, `compile_applet`, `lint_applet` (`tsc --noEmit`), `restart_dev_server`, and live HTTP probes (`presets`, `status`, `detect-gpu`, `preview-workflow` native + wrapper).
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/types/videoStudio.ts`, `src/utils/videoStudioPresets.ts`, `server/services/video-studio-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `scripts/workflows/wan-vace-template.json`, `scripts/workflows/wan-12gb-blockswap-template.json`, `tests/video-studio.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.367`).


## v1.6.369 — 2026-12-21 — Shared Creative Asset System & Phase 24 Asset Library (Capabilities, Batch Verify, Lineage, Recovery & Video Studio Handoffs)

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.368`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.368` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, and `v1.6.368` Video Studio core).
- **Shared asset contract & backend (`src/types/creativeAssets.ts`, `server/services/creative-asset-services.ts`):**
  - Added `CreativeAssetLineageNode`, `CreativeAssetLineageGraph`, `CreativeAssetBatchVerifySummary`, `CreativeAssetRecoveryResult`, and optional `label` on `CreativeStudioCapabilities`.
  - Added `.mov`, `.svg`, and `.jxl` MIME mappings plus the exported 10-studio `STUDIO_CAPABILITY_MATRIX` (`image-studio`, `render-studio`, `gif-story`, `video-studio`, `music-studio`, `voice-generator`, `unified-audio-deck`, `stream-inject`, `designer`, `jinky`).
  - Added localhost-only routes `GET /api/creative-assets/capabilities`, `POST /api/creative-assets/verify-all`, `GET /api/creative-assets/:assetId/:version/lineage`, and `POST /api/creative-assets/:assetId/:version/recover` (exact SHA-256 match restores `vN` in place; different bytes keep `vN` untouched and create derived `vN+1` with `parent` link and `origin: 'user-file'`).
- **Video Studio registration & cross-studio handoff (`src/types/videoStudio.ts`, `server/services/video-studio-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/App.tsx`):**
  - Added optional `outputAssetRef?: { assetId: string; version: number }` on `VideoRenderJob`; auto-registered completed Video Studio MP4/WebP renders in the Shared Creative Asset registry via non-fatal `registerCreativeAssetFile()`.
  - Added `VideoStudioIncomingAsset` prop handling so Asset Library images/animations pin and upload straight to ComfyUI as I2V/TI2V start frames (keeping the pinned `assetId@vN` badge visible even if ComfyUI is offline), wired via `videoStudioIncomingAsset` in `src/App.tsx`.
- **Phase 24 Asset Library UI (`src/components/assets/AssetLibraryWorkspace.tsx`):**
  - Added batch **Scan All** SHA-256 verification button, availability health counts (`available` / `missing` / `integrity issue(s)`), and availability filter (`all` / `available` / `issues`).
  - Added **Capabilities** modal displaying declared media families, formats, and import/ref/preview/edit/export flags across all 10 studios.
  - Added **Send to Video Studio (I2V start frame)** action for `image`/`animation`, **Copy ref** (`assetId@vN`) button, clickable **Lineage Tree** (`Ancestors` → current → `Derived Descendants`), and **Missing-Asset Recovery** upload panel with `InfoTooltip` explanations.
- **Tests & verification:** expanded `tests/creative-asset-buffer.test.ts` covering 10-studio capabilities (+ 403 remote block), batch `verify-all` (available/missing/tampered), 3-node lineage graph, and `recover` (exact SHA-256 restore + non-destructive `v2` creation); verified `20/20` tests pass across `creative-asset-buffer`, `jinky-creative-asset-inspect-adapter`, `jinky-creative-asset-verify-adapter`, and `video-studio`, plus `compile_applet`, `lint_applet` (`tsc --noEmit`), `restart_dev_server`, and live HTTP probes (`capabilities`, `verify-all`).
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/types/creativeAssets.ts`, `server/services/creative-asset-services.ts`, `src/types/videoStudio.ts`, `server/services/video-studio-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/components/assets/AssetLibraryWorkspace.tsx`, `src/App.tsx`, `tests/creative-asset-buffer.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.368`).


## v1.6.370 — 2026-12-21 — Help, Descriptions, Feature Catalogue & Interface Consistency Sync

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.369`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.369` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, and `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core).
- **Offline Help Drawer & Feature Catalogue (`src/data/featureCatalog.ts`, `src/components/help/HelpDrawer.tsx`, `docs/project/PROJECT_FEATURE_CATALOG.md`):**
  - Updated all 8 stale workspace descriptions (`ws-audio-deck`, `ws-voice-generator`, `ws-image-studio`, `ws-jinky`, `ws-gifstory`, `ws-video-studio`, `phase24-asset-library`, `phase22-stream-inject`) to match `v1.6.357`–`v1.6.369`, explicitly removing the outdated Video Studio block-swap fallback wording.
  - Added a live match count (`Showing X of Y entries`) and `Press Esc to close` hint to `HelpDrawer.tsx`.
  - Appended a `v1.6.370` sync addendum to `docs/project/PROJECT_FEATURE_CATALOG.md` superseding the earlier Phase 19 block-swap limitation note.
- **Contextual tooltips (`src/components/musicStudio/MusicStudioWorkspace.tsx`, `src/components/systemHub/SystemHubWorkspace.tsx`):**
  - Added keyboard-accessible `InfoTooltip` explanations on Music Studio (`ACE-Step 1.5 · Local audio engine`, `AudioCraft & Demucs · Offline inventory`, `Track Library`) and System Hub (`VRAMGuard Breath`, `Prometheus Metrics`, `OpenAPI Explorer`, `ComfyUI Workflow & Local Studio Pre-Warm Readiness`).
- **Verification:** `compile_applet` (succeeded) and `lint_applet` (`tsc --noEmit`, clean), plus `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/data/featureCatalog.ts`, `src/components/help/HelpDrawer.tsx`, `src/components/musicStudio/MusicStudioWorkspace.tsx`, `src/components/systemHub/SystemHubWorkspace.tsx`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.369`).


## v1.6.371 — 2026-12-21 — Licensing Register Reference Matrix, Third-Party Notices & Studio UI Warnings

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.370`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.370` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, and `v1.6.370` Help, descriptions, feature catalogue & interface consistency core).
- **Reference catalogue & System Hub UI (`src/data/referenceLicenseCatalog.ts`, `src/components/systemHub/LicenseRegisterPanel.tsx`):**
  - Created `src/data/referenceLicenseCatalog.ts` exporting `ReferenceLicenseEntry` and the 17-entry `REFERENCE_LICENSE_CATALOG` covering `ACE-Step 1.5`, `AudioCraft / MusicGen / AudioGen` (`CC-BY-NC-4.0` weights), `Demucs`, `Suno Bark`, `Coqui XTTS v2` (`CPML` non-commercial), `Kokoro-82M & kokoro-onnx`, `Faster-Whisper`, `ComfyUI` (`GPL-3.0-only`), `SD WebUI Forge` (`AGPL-3.0-only`), `Wan 2.1 / Wan 2.2 / Wan VACE`, `inswapper_128.onnx` (non-commercial research only), `Blender` (`GPL-2.0-or-later`), `llama.cpp & Local GGUF Models`, `FFmpeg / FFprobe`, `Practical-RIFE`, `LibreHardwareMonitor` (`MPL-2.0`), and `Intel PresentMon 2.6.1 & RTSS`.
  - Kept `buildBaselineEntries()` in `server/services/license-register-services.ts` and strict non-inheriting `assessModelLicence()` unchanged to preserve tested conservative compliance guarantees (`6/6` tests passing).
  - Added a collapsible, searchable **Engine & Model Family Reference Guide (17)** section to `LicenseRegisterPanel.tsx` showing upstream licence links, status badges, weights vs output terms, and a **Use as template** button that prefills the Add Entry form.
- **Studio UI warning (`src/components/streamInject/StreamInjectWorkspace.tsx`):**
  - Added a compact `<ModelLicenseNotice />` inside the StreamInject Render tab covering `FFmpeg / libx264` and up to 3 pinned layer assets (fixing `l.kind` instead of `l.type` during TypeScript check), closing the last studio workspace UI-warning gap.
- **Reference documentation (`docs/reference/MODEL_AND_ENGINE_LICENSES.md`, `docs/reference/THIRD_PARTY_NOTICES.md`):**
  - Appended the `v1.6.371` 17-component reference matrix to `MODEL_AND_ENGINE_LICENSES.md` and the **External engines, media tools & non-commercial weight notices — `v1.6.371`** addendum to `THIRD_PARTY_NOTICES.md` with upstream source links, SPDX/licence labels, and non-commercial weight restrictions.
- **Verification:** `npx tsx --test tests/license-register.test.ts tests/license-audit.test.ts` (`6/6` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/data/referenceLicenseCatalog.ts`, `src/components/systemHub/LicenseRegisterPanel.tsx`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `docs/reference/MODEL_AND_ENGINE_LICENSES.md`, `docs/reference/THIRD_PARTY_NOTICES.md`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.370`).


## v1.6.372 — 2026-12-21 — Unified AudioDeck Cross-Studio Handoff to StreamInject & Video Studio

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.371`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.371` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` Phase 21 AudioDeck core, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, `v1.6.370` Help, descriptions, feature catalogue & interface consistency core, and `v1.6.371` Licensing and third-party notices core).
- **AudioDeck handoff controls (`src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx`, `src/App.tsx`):**
  - Added `onSendToStreamInject` (`primary-audio` / `bgm-audio`) and `onSendToVideoStudioAudio` callbacks wired in `src/App.tsx` through existing `streamInjectIncomingAsset` and new `videoStudioIncomingAudio` state.
  - Added `sendAssetHandoff()` fetching authoritative exact-version `CreativeAssetPublicRecord` metadata via `GET /api/creative-assets/:assetId/:version`.
  - Added **→ StreamInject Primary**, **→ StreamInject BGM**, and **→ Video Studio Audio** buttons on completed audio exports (excluding `project-bundle`) and completed generated takes.
- **Video Studio non-destructive FFmpeg audio muxing (`server/services/video-studio-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`):**
  - Added exported `muxVideoWithAudio()` helper (`-c:v copy -c:a aac -b:a 192k`, optional `volumeDb` `-36..+12`, `loopAudio`, `trimToVideo`/`-shortest`, `+faststart`) preserving original video and audio assets untouched.
  - Added localhost-only `POST /api/video-studio/mux-audio` verifying video file containment, FFmpeg/FFprobe availability via `probeFfmpegCapabilities()`, exact-version SHA-256 audio asset resolution via `resolveCreativeAssetFile()`, media-family validation (`audio`/`music`), derived MP4 registration with parent lineage via `registerCreativeAssetFile()`, and conservative inherited licence status/warning.
  - Added **Soundtrack / AudioDeck Handoff** panel inside Video Studio Output Preview with on-demand shared audio browser, pinned asset/licence badge, inline `<audio>` preview, gain/loop/trim controls, **Mux Audio into New MP4** button, and derived MP4 preview/download + `outputAssetRef` badge.
- **Tests & verification:** added `muxVideoWithAudio` + route validation/localhost-guard test (including real FFmpeg mux + `ffprobe` stream check) in `tests/video-studio.test.ts`; verified `npx tsx --test tests/video-studio.test.ts tests/stream-inject.test.ts` (`20/20` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/video-studio-services.ts`, `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/App.tsx`, `tests/video-studio.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.371`).


## v1.6.373 — 2026-12-21 — Jinky GIF Maker RIFE / Optical-Flow Interpolation Adapter (`gif-story:interpolate`)

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.372`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.372` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` Phase 23 core, `v1.6.364` & `v1.6.372` Phase 21 AudioDeck core & cross-studio handoffs, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, `v1.6.370` Help/descriptions/catalogue core, and `v1.6.371` Licensing and third-party notices core).
- **Interpolation executor (`server/services/jinky-gif-story-interpolate-adapter.ts`):**
  - Added strict allowlisted input validator (`multiplier`: `2 | 4`, optional `targetFps`: `12–60`, `format`: `'mp4' | 'gif' | 'webp'`).
  - Requires exactly one pinned exact-version `video` or `animation` Shared Creative Asset resolved & SHA-256 verified via `resolveCreativeAssetFile()`.
  - Runs abortable FFmpeg optical-flow `minterpolate=fps=${targetFps}:mi_mode=mci:mc_mode=aobmc:vsbmc=1` (honestly reporting `engineUsed: 'ffmpeg-minterpolate'` with ComfyUI `RIFE VFI` fallback note), registers the derived output in the Shared Creative Asset Registry with parent lineage and inherited conservative licence status/warning, preserves the original asset untouched, and strips all local filesystem paths from returned outputs.
- **Planner, capability registry, orchestrator & Help sync (`server/services/jinky-studio-task-plans.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-task-orchestrator.ts`, `src/data/featureCatalog.ts`):**
  - Added `createJinkyGifStoryInterpolateTaskPlan()` (24/24 task-plan builder parity), registered `registerJinkyGifStoryInterpolateExecutor()` on task startup, added `'interpolate'` to `gif-story` capability metadata, inserted the `gif-interpolate` DAG proposal rule ahead of `gif-animate`, and updated `ws-jinky` in `featureCatalog.ts`.
- **Tests & verification:** added `tests/jinky-gif-interpolate-adapter.test.ts` (validator bounds, task-plan/DAG routing, missing-asset guard, and real FFmpeg 2× optical-flow 12→24 fps run confirming derived registration, preserved source, and zero leaked paths); verified `npx tsx --test tests/jinky-gif-interpolate-adapter.test.ts tests/jinky-gif-export-adapters.test.ts tests/jinky-render-gif-adapters.test.ts` (`12/12` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/jinky-gif-story-interpolate-adapter.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-task-orchestrator.ts`, `src/data/featureCatalog.ts`, `tests/jinky-gif-interpolate-adapter.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.372`).


## v1.6.374 — 2026-12-21 — Jinky Computer-Use Agent (CUA) Live Session Gateway & High-Impact Confirmation Queue

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.373`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.373` are Completed and user-confirmed pushed to GitHub (including `v1.6.357`–`v1.6.363` & `v1.6.373` Phase 23 core & interpolation adapter, `v1.6.364` & `v1.6.372` Phase 21 AudioDeck core & cross-studio handoffs, `v1.6.365` Phase 25 Voice Generator core, `v1.6.366` GIF Maker & Image Studio core, `v1.6.367` StreamInject core, `v1.6.368` Video Studio core, `v1.6.369` Shared Creative Asset System & Phase 24 Asset Library core, `v1.6.370` Help/descriptions/catalogue core, and `v1.6.371` Licensing and third-party notices core).
- **CUA live orchestrator & confirmation queue (`server/services/cua/cua-orchestrator.ts`):**
  - Added `CuaPendingConfirmation`, `listPendingCuaConfirmations()`, `resolvePendingCuaConfirmation()`, and `requestCuaHighImpactConfirmation()` with `redactSensitiveText()` preview sanitization, 60s referenced auto-decline timer, and immediate auto-decline on Emergency Stop (`stopActiveCuaSession()`).
  - Exposed `pendingConfirmations` on `CuaRuntimeStatus` and added `runLiveCuaSession()` requiring explicit `confirmLiveControl: true`, rejecting concurrent sessions, wiring real lazy-loaded native drivers + configured vision provider, and failing closed (`status: 'unavailable'`) when a GUI display or vision provider is absent.
- **API, OpenAPI & catalogue sync (`server/services/jinky-task-services.ts`, `server/services/phase24-system-hub-services.ts`, `server/services/jinky-creative-capabilities.ts`, `src/data/featureCatalog.ts`):**
  - Added localhost-only `POST /api/jinky/cua/run` (`400` missing consent/goal, `409` active session, `503` unavailable), `GET /api/jinky/cua/confirmations`, and `POST /api/jinky/cua/confirmations/:id`.
  - Documented all 3 new routes in OpenAPI 3.1.0, updated `computer-use` capability to `partial` (keeping `video-studio` `deferred` as tested), and synced `jinky-cua-core` in `src/data/featureCatalog.ts`.
- **UI (`src/components/jinky/JinkyCreativeRoutePlanner.tsx`):**
  - Added **Live desktop control (consent-gated)** form (goal, max steps `1–25`, explicit consent checkbox, disabled unless `mode === 'ready'`), 1.5s live status polling during active runs, and **High-impact action awaiting your approval** alert banner with **Approve action** / **Decline & Stop** buttons.
- **Tests & verification:** added consent, fail-closed headless, secret-redaction, approve/decline, timeout, and Emergency Stop confirmation tests in `tests/cua/cua-core.test.ts` (caught and removed `timer.unref()` so timeout auto-decline always resolves cleanly); verified `npx tsx --test tests/cua/cua-core.test.ts tests/jinky-creative-capabilities.test.ts tests/phase24-system-hub.test.ts` (`47/47` pass), `compile_applet` (succeeded), and `lint_applet` (`tsc --noEmit`, clean).
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server/services/cua/cua-orchestrator.ts`, `server/services/jinky-task-services.ts`, `server/services/phase24-system-hub-services.ts`, `server/services/jinky-creative-capabilities.ts`, `src/components/jinky/JinkyCreativeRoutePlanner.tsx`, `src/data/featureCatalog.ts`, `tests/cua/cua-core.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.373`).


## v1.6.375 — 2026-12-21 — Image Studio & Jinky Raster-to-SVG Output Vectorization (`image-studio:vectorize`)

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.374`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.374` are Completed and user-confirmed pushed to GitHub.
- **SVG vectorizer engine (`server/services/svg-vectorizer.ts`):**
  - Added zero-new-dependency pure TypeScript + `sharp` raster-to-SVG tracer featuring deterministic frequency/farthest-point k-means color quantization (`2–16` colors, exact preservation when image already uses `<= colors`), 4-connected component outer & inner hole edge tracing (`fill-rule="evenodd"`), collinear cleanup + closed-loop Ramer–Douglas–Peucker simplification, `smooth` (quadratic midpoint curves) & `crisp` (`shape-rendering="crispEdges"`) modes, 20 MB input cap, 2500-path cap, and safe static SVG output (zero `<script>`, `<foreignObject>`, handlers, or external URLs).
- **Image Studio API & UI (`server/services/image-studio-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`):**
  - Added localhost-only `POST /api/image-studio/vectorize` with base64 data-URL validation, safe filename sanitization, real Live Action Feed logging, and HTTP `400`/`422`/`500` error mapping.
  - Added **SVG** toggle button beside **PNG** in the active asset toolbar with compact inline palette (`4`/`8`/`12`/`16`), mode (`Smooth curves` / `Crisp edges`), **Trace & Download SVG**, and live color/path/node/size/elapsed feedback.
- **Jinky Phase 23 & OpenAPI/Help sync (`server/services/jinky-image-studio-vectorize-adapter.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-task-orchestrator.ts`, `server/services/phase24-system-hub-services.ts`, `src/data/featureCatalog.ts`):**
  - Added approval-gated `image-studio:vectorize` executor registering derived `image/svg+xml` Shared Creative Assets with exact-version `parent` lineage, inherited `non-commercial-only` / `unverified` licence warnings, and zero leaked local paths.
  - Added `createJinkyImageStudioVectorizeTaskPlan()` (`25/25` parity), registered executor on startup (`44` registered executors live), added `image-vectorize` DAG clause rule ahead of generic `image-gen`, added `/api/image-studio/vectorize` to OpenAPI 3.1.0, and synced `ws-image-studio` and `ws-jinky` Help entries.
- **Tests & regression fix (`tests/svg-vectorizer.test.ts`, `tests/jinky-task-orchestrator.test.ts`, `package.json`):**
  - Added `test:svg-vectorizer` covering hollow multi-color hole tracing, determinism, crisp vs smooth modes, safety invariants, invalid input rejections, routing/DAG parity, and derived asset lineage/licence inheritance.
  - Fixed `tests/jinky-task-orchestrator.test.ts` deferred-capability rejection case to assert `video-studio` (since `computer-use` moved from `deferred` to `partial` in `v1.6.374`).
  - Verified `npx tsx --test tests/svg-vectorizer.test.ts tests/jinky-creative-capabilities.test.ts tests/jinky-task-orchestrator.test.ts tests/jinky-studio-task-plans.test.ts tests/phase24-system-hub.test.ts` (`61/61` pass), live HTTP probes (`400` invalid, `200` valid `smoke-test.svg`, `image-studio:vectorize` `executorRegistered: true`), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded (uses existing `sharp ^0.35.6`).
- **Affected files:** `server/services/svg-vectorizer.ts`, `server/services/jinky-image-studio-vectorize-adapter.ts`, `server/services/image-studio-services.ts`, `server/services/jinky-creative-capabilities.ts`, `server/services/jinky-task-services.ts`, `server/services/jinky-studio-task-plans.ts`, `server/services/jinky-task-orchestrator.ts`, `server/services/phase24-system-hub-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `src/data/featureCatalog.ts`, `tests/svg-vectorizer.test.ts`, `tests/jinky-task-orchestrator.test.ts`, `package.json`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.374`).


## v1.6.376 — 2026-12-21 — Item 1 Full Parity Sync: Tool Catalogue, Executor Registry, Task Planner, OpenAPI, Help & Feature Catalogue

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.375`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.375` are Completed and user-confirmed pushed to GitHub.
- **Live audit findings & fixes:**
  - Verified live `GET /api/jinky/tasks/catalogue`: **29** capabilities, **44** registered executors, **26** typed task-plan builders (`25` in `server/services/jinky-studio-task-plans.ts` + `1` in `server/services/jinky-image-studio-task-plan.ts`), and **36** DAG clause rules (`34/36` backed by registered executors; `github-research:repository-research` and `project-workspace:project-files` remain handled by their dedicated panels).
  - Updated `src/data/featureCatalog.ts` (`ws-audio-deck` cross-studio handoffs, `ws-jinky` exact live counts, `ws-video-studio` AudioDeck mux handoff, `jinky-studio-task-builders` from stale `23` → `25` + `1` standalone = `26` with `gif-story:interpolate` & `image-studio:vectorize`, `phase22-stream-inject` `<ModelLicenseNotice />`).
  - Appended `v1.6.376` sync addendum to `docs/project/PROJECT_FEATURE_CATALOG.md` reconciling `v1.6.371`–`v1.6.375`.
  - Added 5 missing routes to OpenAPI 3.1.0 explorer in `server/services/phase24-system-hub-services.ts`: `/api/video-studio/mux-audio`, `/api/gif-story/media/analyze`, `/api/creative-assets/capabilities`, `/api/creative-assets/verify-all`, and `/api/unified-audio-deck/engines/kokoro-onnx-cpu/preview`.
  - Fixed stale `computer-use` `'deferred'` assertion in `tests/jinky-capability-registry.test.ts` (asserts `computer-use === 'partial'` and `video-studio === 'deferred'`).
- **Verification:** `npx tsx --test tests/phase24-system-hub.test.ts tests/jinky-creative-capabilities.test.ts tests/jinky-task-orchestrator.test.ts tests/jinky-studio-task-plans.test.ts tests/svg-vectorizer.test.ts tests/jinky-capability-registry.test.ts` (`64/64` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/data/featureCatalog.ts`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `server/services/phase24-system-hub-services.ts`, `tests/jinky-capability-registry.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.375`).


## v1.6.377 — 2026-12-21 — GPU Memory Used/Free Quick Adds & Cluster, LHM Sensor Linking Fixes & Debug Log Warning Removal

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.376`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.376` (including all build items 1–9) are Completed and user-confirmed pushed to GitHub.
- **Changes:**
  - `src/components/designer/DesignerWorkspace.tsx`: updated `RIGHT · GPU` Named Sensor Quick Adds with **GPU Memory Used (GB)**, **GPU Memory Used (MB)**, **GPU Memory Free (GB)**, and **GPU Memory Free (MB)** bound to `gpu.vram_used` and `gpu.vram_free`; added dedicated **`gpu_memory_cluster` (`GPU Memory Cluster`)** pod (6 Telemetry Pods total) containing `gpu.vram_used_pct`, `gpu.vram_used`, and `gpu.vram_free`; aligned **GPU + VRAM Cluster** labels to `GPU MEM USED` / `GPU MEM FREE`.
  - `src/engine/telemetryEngine.ts`: aligned `gpu.vram_used` / `gpu.vram_free` labels/descriptions with LibreHardwareMonitor (`GPU Memory Used`, `GPU Memory Free`), expanded fallback labels (`GPU Dedicated Memory Used/Free`, `D3D Dedicated Memory Used`), added locale-safe `parseBridgeNumericString()` and `parseBridgeNodeReading()` (fixing comma thousands separators like `"5,120.0 MB"` and preserving unit-bearing `Value` strings alongside unitless numeric `RawValue`), prioritized exact dedicated GPU matches over shared memory, and added real derived `Used`/`Free` calculation from live LHM `GPU Memory Total` when one of the pair is omitted.
  - `src/utils/storage.ts`: added legacy `sensorMap` migration for `'VRAM Used'` / `'VRAM Free'` → `'GPU Memory Used'` / `'GPU Memory Free'`.
  - `src/components/widgets/WidgetRenderer.tsx`: extended `vramFactor` to convert `GiB`/`MiB` source units in addition to `GB`/`MB`.
  - `src/utils/debugLog.ts`, `src/components/debug/DebugLogBar.tsx`: added `isHiddenDebugLogEntry()` / `filterVisibleDebugLogEntries()` hiding `LHM` `warn`/`error` entries (including pre-existing persisted lines) from the Debug Log display and counts; updated empty-state description.
  - `src/utils/liveActivityLog.ts`: respected explicit `mirrorToDebugBar: false` even for `warn`/`error` entries and routed `bridge` scope logs from `FPS`/`RTSS`/`PresentMon` to `'RTSS/PresentMon FPS'`.
  - `src/App.tsx`, `src/components/sensors/SensorsWorkspace.tsx`, `src/components/sensors/TelemetryMatrix.tsx`: passed `mirrorToDebugBar: false` on sensor offline/stale, stream paused, lost matrix reading, and threshold-triggered events so they remain in workspace Live Action Feeds without entering the Debug Log.
  - `server.ts`: removed `appendDebugLog('LHM', 'warn', ...)` calls from `/api/telemetry/librehardwaremonitor` while keeping HTTP 502 error responses intact.
  - `tests/telemetry-engine.test.ts`: added 3 unit tests covering comma/MiB/unitless-RawValue GPU memory parsing & dedicated-over-shared matching, live `GPU Memory Total` derivation, and Debug Log LHM warn/error filtering.
- **Verification:** `npx tsx --test tests/telemetry-engine.test.ts tests/telemetry-matrix.test.ts` (`18/18` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/components/designer/DesignerWorkspace.tsx`, `src/engine/telemetryEngine.ts`, `src/utils/storage.ts`, `src/components/widgets/WidgetRenderer.tsx`, `src/utils/debugLog.ts`, `src/components/debug/DebugLogBar.tsx`, `src/utils/liveActivityLog.ts`, `src/App.tsx`, `src/components/sensors/SensorsWorkspace.tsx`, `src/components/sensors/TelemetryMatrix.tsx`, `server.ts`, `tests/telemetry-engine.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.376`).


## v1.6.378 — 2026-12-21 — Independent Designer Projects vs Pinned Live Display Window

- **Status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous full project updates `v1.6.1`–`v1.6.377`).
- **Previous Completed updates (user-confirmed pushed):** ALL previous full project updates `v1.6.1`–`v1.6.377` (including all build items 1–9) are Completed and user-confirmed pushed to GitHub.
- **Changes:**
  - `src/utils/storage.ts`: added `LOCAL_LIVE_TEMPLATE_KEY` (`panelforge_live_template_id`), `getStoredLiveTemplateId()`, `setStoredLiveTemplateId()`, and pure helper `resolveProjectSelectionAfterDelete()` so deleting a draft never disturbs Live and deleting Live safely falls back without disturbing an unrelated active draft. Added optional `liveTemplateId?: string` to `WorkspaceBundleV1`, `buildWorkspaceBundle()`, and `parseWorkspaceBundle()` (backwards-compatible with older backups omitting it).
  - `src/App.tsx`: added independent `liveTemplateId` state and `liveTemplate` memo; added `handleSelectLiveTemplate` and `handleSaveTemplate` (forces `saveTemplateToDB({ ...tpl, updatedAt: Date.now() })`); kept `handleSelectTemplate`, `handleCreateNewTemplate`, `handleDuplicateTemplate`, and `handleImportTemplateJson` strictly scoped to Designer (`activeTemplateId` only — never touches Live); updated `handleDeleteTemplate` to use `resolveProjectSelectionAfterDelete()`; persisted/restored optional `liveTemplateId` in workspace backup export/import; passed `liveTemplate`, `onSelectLiveTemplate`, `onSaveTemplate` to `<DesignerWorkspace />` and `template={liveTemplate}` / `onSelectTemplate={handleSelectLiveTemplate}` to `<FullscreenDisplay />`.
  - `src/components/designer/DesignerWorkspace.tsx`: replaced the single shared `undoStack` with per-project `undoStacksByTemplateId: Record<string, PanelTemplate[]>` so switching between projects never leaks Undo snapshots; added `handleSaveCurrentProject()` (`Saved` confirmation + Live Action Feed log) and `handleSendToLive(tpl)`; updated the **Templates** tab with a **Live Window Pinned** banner (plus **Edit Live** button), a 3-column **New / Clone / Save** action bar, **`LIVE`** (emerald) and **`EDITING`** (red) badges, and one-click **`Send to Live`** on every non-live card; updated the **Designer toolbar** with a `LIVE:` / `DRAFT:` status pill, **`Send to Live`** / **`Edit Live`** actions when editing a draft, **`Save`** button with `Saved` confirmation, and `InfoTooltip` guidance.
  - `src/data/featureCatalog.ts`: updated `ws-designer` and `ws-display` Help entries to document independent Designer project creation/editing/saving vs the pinned Live Display Window (and GPU Memory Cluster / Quick Adds).
  - `tests/designer-live-separation.test.ts`: added 6 unit tests covering `resolveProjectSelectionAfterDelete()` (draft deletion, live deletion with unrelated active draft, matching active+live deletion, empty list) and `buildWorkspaceBundle()` / `parseWorkspaceBundle()` optional `liveTemplateId` round-trip & legacy backwards compatibility.
- **Verification:** `npx tsx --test tests/designer-live-separation.test.ts tests/telemetry-engine.test.ts tests/telemetry-matrix.test.ts` (`24/24` pass), `compile_applet` (succeeded), and `lint_applet` (`tsc --noEmit`, clean after adding missing fixture fields in `tests/designer-live-separation.test.ts`).
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `src/utils/storage.ts`, `src/App.tsx`, `src/components/designer/DesignerWorkspace.tsx`, `src/data/featureCatalog.ts`, `tests/designer-live-separation.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** **Completed** and user-confirmed **pushed** to GitHub (joining ALL previous completed & pushed updates `v1.6.1`–`v1.6.377`).


## v1.6.379 — 2026-12-21 — LHM 250ms Polling & GPU Matching Fixes, Power & Electricity Total Usage Cost + Global Draggable Display, Video Studio ComfyUI Controls & Image Studio Test Passes

- **Status:** Implemented & verified locally — **pending user `"pushed"` confirmation** (all previous full project updates `v1.6.1`–`v1.6.378` remain **Completed and user-confirmed pushed** to GitHub).
- **User-confirmed local Windows runtime test results:**
  - **Image Studio — Test 1 (CHECKPOINTS):** Generated image successfully — **PASS**.
  - **Image Studio — Test 2 (GGUF):** Generated image successfully — **PASS**.
- **Changes:**
  - **LHM / Live Panel 250ms update interval & GPU sensor matching:**
    - `server.ts`: added `LHM_COALESCE_TTL_MS = 100` single-flight coalescing (`lhmInFlightFetch` / `lhmLastPayload`) and `Cache-Control: no-store` / `Pragma: no-cache` / `Expires: 0` headers on `GET /api/telemetry/librehardwaremonitor` so Main + Display Window polling never double-hammers `127.0.0.1:8085/data.json` (2.5s AbortController timeout, cache cleared immediately on error).
    - `src/App.tsx`: removed hardcoded `900ms` UI flush throttle by adding `alertRulesRef`, `bridgeConfigRef`, `bridgeConnectedRef`, and `flushTelemetrySnapshot()` (called immediately inside `acceptBridgePacket` and aligned fallback interval to `Math.max(250, Math.min(900, bridgeConfig.pollIntervalMs))`); upgraded HTTP `poll()` with single-flight `inFlight`, monotonic `pollSeq`, 2.5s `AbortController` timeout, `cache: 'no-store'`, and `no-cache`/`Pragma` headers.
    - `src/components/display/FullscreenDisplay.tsx`: added immediate `flushDisplaySnapshotRef` flush inside `acceptPacket`, aligned fallback timer to `Math.max(250, Math.min(900, bridgeConfig.pollIntervalMs))`, and added `pollSeq`, 2.5s `AbortController`, and `no-store`/`no-cache` headers on `displayWindow.fetch`.
    - `src/engine/telemetryEngine.ts`: added `preferredSectionForUnit()`, discrete-vs-integrated GPU prioritization, secondary GPU load node penalties (`memory controller`, `video engine`, `bus`, `d3d copy/decode/encode/vr/security`), blocked `gpu.vram_used_pct` from falsely matching secondary GPU load nodes (bug caught by unit test!), derived missing `gpu.vram_free`, `gpu.vram_used`, and `gpu.vram_used_pct` strictly from live LHM `GPU Memory Total`, expanded fallback labels, and hardened `parseBridgeNumericString()` to reject `N/A`/`NaN`/`Inf`/`-`/`—` and float32 max sentinels (`>= 1e30`).
  - **Power & Electricity cumulative usage cost & global draggable display:**
    - `src/utils/powerCost.ts`: created shared tracker/math module with `flat-day` tariff option, 365-day `archivedTotals` rollover, `formatPowerMoneyLive()` (4 decimals when `0 < £ < 0.01`), `integratePowerSample()` (gaps `> 30s` ignored), and `computePowerCostSummary()` separating usage-only electric cost from standing charges for both Today and All-Time Total. **Bug fixed:** corrected Wh→kWh divisor from `3_600_000` to `3_600_000_000` (previously inflated kWh and cost 1000×; caught immediately by unit tests!).
    - `src/components/sensors/FloatingPowerDisplay.tsx`: new pointer-draggable, viewport/resize-clamped floating overlay (persisted position & compact/expanded mode in `localStorage`) visible across all tabs with live CPU/GPU/total W, today & cumulative electric used kWh/cost, total cost incl. standing charges, Settings shortcut, and Close button.
    - `src/components/sensors/PowerCostPanel.tsx`: updated to consume shared global props, added **Open/Hide Draggable Display** button, All-Time Total strip (`Total electric used`, `Total cost for electric used`, `Total cost incl. standing charges`, inline Confirm/Cancel **Reset**), and `flat-day` schedule option.
    - `src/components/sensors/SensorsWorkspace.tsx` & `src/App.tsx`: lifted Power & Electricity state & `integratePowerSample()` loop into `App.tsx` (tracks continuously across all tabs with zero double-counting when editing tariff settings), added top-header **Power** toggle button with live wattage readout, passed props through `SensorsWorkspace`, and mounted `<FloatingPowerDisplay />` globally.
  - **Video Studio ComfyUI service controls:**
    - `src/components/videoStudio/VideoStudioWorkspace.tsx`: added **Start ComfyUI** (when offline, in both header bar and inline in Prompt & Generation card) and **Stop ComfyUI** (when online, disabled while `activeJob` is running) reusing `/api/gif-story/services/start` and `/api/gif-story/services/stop` with `videostudio` Live Action Feed logging.
  - **Help catalogue & tests:**
    - `src/data/featureCatalog.ts`: updated `ws-sensors` and `ws-video-studio` descriptions.
    - `tests/telemetry-engine.test.ts`: added multi-GPU discrete-over-iGPU, section scoring, secondary-load exclusion, `gpu.vram_used_pct` derivation, and sentinel rejection tests.
    - `tests/power-cost.test.ts`: new unit test suite covering kWh conversion, gap skipping, unselected/flat-day schedules, usage vs standing charge totals, 365-day archiving, and `formatPowerMoneyLive()`.
- **Verification:** `npx tsx --test tests/telemetry-engine.test.ts tests/telemetry-matrix.test.ts tests/designer-live-separation.test.ts tests/power-cost.test.ts` (`31/31` pass), `compile_applet` (succeeded), `lint_applet` (`tsc --noEmit`, clean), and `restart_dev_server`.
- **Dependencies:** no dependencies added, removed, or upgraded.
- **Affected files:** `server.ts`, `src/engine/telemetryEngine.ts`, `src/components/display/FullscreenDisplay.tsx`, `src/utils/powerCost.ts`, `src/components/sensors/FloatingPowerDisplay.tsx`, `src/components/sensors/PowerCostPanel.tsx`, `src/components/sensors/SensorsWorkspace.tsx`, `src/App.tsx`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `src/data/featureCatalog.ts`, `tests/telemetry-engine.test.ts`, `tests/power-cost.test.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.
- **GitHub push status:** Local workspace changes verified — **pending user `"pushed"` confirmation**.









## v1.6.380 — 2026-12-22 — StreamInject Windows drawtext font resolution

- **Issue:** Windows FFmpeg renders using text or watermark layers emitted `Fontconfig error: Cannot load default config file: File not found` when drawtext attempted implicit font discovery.
- **Change:** `stream-inject-engine.ts` now accepts an optional explicit drawtext font path and adds it to both text-layer and watermark filters. `stream-inject-services.ts` selects an existing Arial, Segoe UI or Tahoma font from the Windows Fonts directory for both preview and render filtergraphs; non-Windows behaviour remains unchanged.
- **Regression coverage:** added a filtergraph assertion for an escaped Windows font path.
- **Validation:** source updated directly on `main`; tests/build and Windows FFmpeg runtime were not executable from this GitHub-only session. Treat as an attempted fix pending hosted checks and user runtime confirmation.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/stream-inject-engine.ts`, `server/services/stream-inject-services.ts`, `tests/stream-inject.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/project/BUILD_ROADMAP.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.


## v1.6.381 — 2026-12-22 — GIF Maker output resolution selector

- **Change:** added an Output Resolution selector to GIF Maker QuickLayout. It offers aspect-ratio-aware 480p, 720p, 1080p and 1440p presets for 16:9 and 9:16, plus square 512/768/1024/1536 presets. The selection updates the persisted project canvas `width` and `height`, which the existing export flow already passes to the render worker.
- **Safety / behaviour:** export scaling does not modify imported source media. Existing custom dimensions remain selectable as the current value until a preset is chosen.
- **Discoverability:** added inline helper text and updated the GIF Maker Help catalogue.
- **Validation:** source changes committed directly to `main`; frontend typecheck/build and end-to-end export were not run in this session.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `gif-story-maker/frontend/src/components/GifMakerQuickLayout.tsx`, `src/data/featureCatalog.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.


## v1.6.382 — 2026-12-22 — Voice Generator layout and Image Studio shared-asset registration

- **Voice Generator:** reduced root panel padding/spacing, constrained the workspace to a viewport-height internal scroll area, and made Generate Audio / Cancel a sticky action bar so the primary action stays accessible while scrolling. Existing per-engine diagnostic details remain collapsible.
- **Image Studio:** each successful ComfyUI PNG output is now registered into the shared Creative Asset Registry with source studio, output filename, dimensions, selected model provenance and an Unverified licence warning. Registration failures are logged as warnings and do not discard successful image generation. The local history record now retains optional asset ID/version references.
- **Validation:** code committed directly to `main`; TypeScript checks, tests, and local Windows generation/layout verification were not run in this session.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/components/voiceGenerator/VoiceGeneratorWorkspace.tsx`, `server/services/image-studio-services.ts`, `src/types/imageStudio.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `src/data/featureCatalog.ts`, `docs/project/BUILD_ROADMAP.md`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, `docs/WORK_SESSION_HANDOVER.md`.


## v1.6.386 — 2026-12-22 — GIF Maker exports published to shared Asset Library

- **GIF Maker:** when an export job reaches a completed state and reports a safe /storage/exports/<filename> URL, the server now registers the existing output file in the shared Creative Asset Registry. GIF/WebP/APNG outputs are classified as images; MP4/WebM/MOV outputs as video. Registration is idempotent by exact storage path, preserves the original export file in GIF Maker storage, and records job/project provenance plus an Unverified licensing warning. A registration failure does not turn a successful render into a failed export; it is logged as a warning. The export status response includes an exact output_asset_ref when registration succeeds.
- **Validation:** added focused tests for completed image/video exports and rejection of unfinished, unsupported or unsafe output URLs; wired them into Windows CI. The previous mainline CI run 2199 passed all existing checks; the new run for this change is pending. No local Windows export was run.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** server.ts, server/services/gif-maker-asset-registration.ts, tests/gif-maker-asset-registration.test.ts, package.json, .github/workflows/panelforge-validation.yml, docs/project/BUILD_ROADMAP.md, docs/project/PROJECT_CHANGELOG.md, docs/project/PROJECT_ISSUES_AND_FIXES.md, docs/project/PHASE_DELIVERY_LOG.md, docs/history/INDEX.md, docs/WORK_SESSION_HANDOVER.md.


### 2026-12-22 — Agreed build baseline and final-test reconciliation

- Clarified that the originally agreed PanelForge build is implementation-complete; remaining checks are local Windows/runtime acceptance and defect follow-up, not a blanket unfinished-build status.
- Reconciled the original user-reported Voice Generator offline XTTS and layout issues, StreamInject Fontconfig mitigation, shared Asset Library publication/deletion, Jinky source/Preview Display, and GIF Maker resolution selector against current-main source and hosted CI evidence.
- Explicitly retained local runtime tests where hosted CI cannot prove the result. The shared Asset Library is a shared registry/catalogue and currently preserves source files in their studio storage locations; it is not represented as a physical move of every source into one directory.
- Reclassified the broader Phase 23 orchestration extensions as separately scoped future enhancements, not blockers to the agreed baseline.
- Hosted evidence: Windows CI run 2217 passed Jinky preview/source and Asset Library deletion checks; run 2219 passed on main; run 2221 passed on documentation/registration commit b808a9144c1c9b15ffb2bdcf8384f50d1ac837b0.


### 2026-12-23 — Voice Generator Bark offline Windows fix (user-confirmed)

- Resolved Bark's EnCodec lookup failure by setting the local Hugging Face and Torch cache roots in `C:\\PanelForge\\.env` to the user's existing cache directories and placing the verified `encodec_24khz-d7cc33bc.th` checkpoint in Torch's expected hub checkpoint folder.
- Fixed Windows Bark voice allowlist matching in `scripts/voice_generator_backend.py` by applying `os.path.normpath(voice)` before comparing against `ALLOWED_PROMPTS`. This accepts Windows backslash separators while preserving the existing allowlist and file check.
- User confirmed the issue is fixed. Offline protection was not changed; no automatic download fallback was added; Jinky code was untouched.
- This is a user-confirmed local Windows runtime/configuration fix, not a claim of hosted CI validation.

- Fixed hybrid Bark/XTTS audio stitching: normalize sample dtype/amplitude, downmix to mono, resample to 24 kHz, and write a unified float32 WAV; added regression coverage.

## v1.6.387 — 2026-12-22 — Expanded Music Studio voice and style presets (Text to Song & AI Lyrics Generator)
- Extracted the Music Studio tag catalogs into `src/data/musicStudioPresets.ts`, keeping the existing 8 BPM presets and expanding the list to cover all 12 requested categories: Voice / delivery (47), Genres (93), Moods (54), Tempo & Pacing (8), Lead & Melodic Instruments (20), Rhythm, Drums & Bass (15), Rhythm & Groove Feel (9), Production & Mix Aesthetic (14), Era & Decade Vibe (8), Song Structure & Arc (8), Atmosphere & Sound Design (8), and Use Case & Context (8).
- Updated **Text to Song** to display Voice / delivery and all 12 style groups in collapsible, scrollable multi-select trays with live selected-tag counts, a cross-category search filter, and a Clear style button.
- Updated **AI Lyrics Generator** to share the same searchable preset trays via a reusable `PresetTagTray` component: Mood presets toggle into the dedicated `mood` field, while Voice / delivery and the remaining style groups toggle into the `style` field (with Clear buttons for both) so selections carry straight into Jinky lyric generation and back to Text to Song.
- **Validation:** `tsc --noEmit` and Vite production build (`compile_applet`) passed; preset counts and per-category uniqueness verified with `tsx`. No runtime generation against local ACE-Step/AudioCraft/Jinky models was performed in this container.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/data/musicStudioPresets.ts`, `src/components/musicStudio/MusicStudioWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.

## v1.6.388 — 2026-12-22 — Jinky Task History clear/delete controls & StreamInject Studio parity
- **Jinky Task History:** Added `deleteJinkyTaskJob(id)` and `clearJinkyTaskJobs()` to `server/services/jinky-task-job-store.ts` (preserving any active `running` jobs), exposed localhost-guarded `POST /api/jinky/tasks/jobs/clear` and `DELETE /api/jinky/tasks/jobs/:jobId` routes in `server/services/jinky-task-services.ts`, and added inline-confirmed **Clear history** and per-row **Delete** controls to `src/components/jinky/JinkyTaskHistoryPanel.tsx`.
- **StreamInject Studio:** Extended `src/types/streamInject.ts` and added `src/data/streamInjectPresets.ts` with 9 Studio Quick Presets (5 Physics FX, 4 Classic), 5 background themes, 7 background palettes, 6 text swatches, and 7 physics FX tags.
- **StreamInject Engine:** Updated `server/services/stream-inject-engine.ts` to sanitize optional `presetId`, `canvas`, `vfx`, and text styling (`strokeColor`, `strokeWidthPx`, `glowColor`, `glowBlurPx`, `trackingPx`), add `bounce` motion support, and emit corresponding optional FFmpeg filters (`drawgrid`, `vignette`, `bordercolor`/`borderw`, `rgbashift`, `noise`) while preserving backward-compatible defaults.
- **StreamInject UI:** Added the default **Studio** inspector tab to `src/components/streamInject/StreamInjectWorkspace.tsx` with Studio Quick Presets (filterable All / Physics FX / Classic), Canvas & Duration Settings, Part 1: Kinetic VFX Matrix, and Kinetic Typography Layers editor. Upgraded the preview stage with inline Duration and 16:9/9:16 controls, Guides ON/OFF with safe-area guides and pixel readouts, live background/VFX previews, Reset-to-0s playback control, Arrow-key nudging, and the Layer Transform & Position Controls dock.
- **Validation:** `npm run test:stream-inject` (13/13), `npm run test:jinky-task-job-store` (5/5), `npm run test:jinky-task-services` (5/5), `tsc --noEmit`, and Vite production build (`compile_applet`) all passed. Dev server restarted cleanly.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/jinky-task-job-store.ts`, `server/services/jinky-task-services.ts`, `src/components/jinky/JinkyTaskHistoryPanel.tsx`, `src/types/streamInject.ts`, `src/data/streamInjectPresets.ts`, `server/services/stream-inject-engine.ts`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/jinky-task-job-store.test.ts`, `tests/stream-inject.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.

## v1.6.389 — 2026-12-22 — StreamInject native FFmpeg VFX expansion (29 effects)
- **FFmpeg VFX Engine:** Wired previously preview-only core effects (`volumetricBloom`, `screenShake`, `shockwave`, `wave_line`, `liquid_flow`, `datamosh`, `page_curl`) and added 22 new native FFmpeg effects across four categories in `server/services/stream-inject-engine.ts`: **Optical & Light** (`volumetric_glow`, `anamorphic_flare`, `god_rays`, `caustics`), **Distortion & Warp** (`shockwave`, `wave_line`, `heat_haze`, `liquid_flow`, `pinch_bulge`, `fisheye_wide`, `vortex_swirl`, `kaleidoscope`), **Retro & Glitch** (`crt_scanlines`, `vhs_tracking`, `pixelate`, `bayer_dither`, `halftone_dots`, `datamosh`), and **Stylize & Motion** (`edge_glow`, `duotone_cyber`, `dissolve_burn`, `motion_trails`, `film_grain`, `vignette_pulse`, `posterize`, `solarize`, `emboss_relief`, `color_invert`, `page_curl`). Heavy `geq` filters (`caustics`, `vortex_swirl`) run at half resolution before upscaling back for faster exports; `page_curl` uses numeric vignette coordinates after live FFmpeg test caught `iw`/`ih` parsing error.
- **Types & Presets:** Expanded `StreamInjectPhysicsFxTag` in `src/types/streamInject.ts` and organized `STREAM_INJECT_FX_CATEGORIES` + `STREAM_INJECT_PHYSICS_FX_OPTIONS` with descriptions, underlying FFmpeg filter labels, and heavy-export indicators in `src/data/streamInjectPresets.ts`.
- **Studio UI & Live Preview:** Upgraded **Part 1: Kinetic VFX Matrix** in `src/components/streamInject/StreamInjectWorkspace.tsx` with categorized effect racks, tooltips, active count, and Clear FX button, plus matching CSS/SVG live stage preview overlays and active-FX export chips.
- **Validation:** `npm run test:stream-inject` (14/14, including a live FFmpeg execution test across all 29 VFX tags), `tsc --noEmit`, and Vite production build (`compile_applet`) all passed. Dev server restarted cleanly.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/types/streamInject.ts`, `src/data/streamInjectPresets.ts`, `server/services/stream-inject-engine.ts`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/stream-inject.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.




## v1.6.390 — 2026-12-22 — StreamInject true physics & pixel-buffer simulations

- **Shared Deterministic Simulation Engine (`src/utils/streamInjectSimEngine.ts`):** Added a zero-dependency pure TypeScript pixel-buffer simulation module shared identically between the live browser Canvas preview and headless Node.js/FFmpeg export:
  - **2D Water & Buoyancy (`water_buoyancy`):** Multi-harmonic Gerstner waves with Fresnel depth fog, underwater caustic bands, specular foam crest, and floating beacon buoys using Archimedes buoyancy and wave-slope rotational torque.
  - **Verlet Cloth & Rope (`verlet_cloth`):** Point-mass Verlet-integrated hanging banner cloth (14×9 structural + shear constraint mesh with turbulent wind gusts and slope shading) and swinging neon cables (`both` / `banner` / `ropes` modes).
  - **Metaballs (`metaballs`):** 2D inverse-square SDF fluid blobs with bounding-box culling, analytical normal Fresnel rim lighting, specular liquid sheen, and soft plasma halos (`3..10` blobs).
  - **Pixel Sorting (`pixel_sorting`):** Direct RGBA pixel-buffer luminance sorting (`vertical` or `horizontal`, configurable threshold) using an O(N) 256-bucket counting sort.
- **Headless FFmpeg Piping (`server/services/stream-inject-engine.ts`, `server/services/stream-inject-services.ts`):**
  - Sanitized and clamped `vfx.simulations` settings.
  - Piped deterministic rawvideo RGBA overlay frames into FFmpeg `pipe:0` with backpressure handling when overlay simulations are active (scaled smoothly to project resolution and composited before post-VFX).
  - Added a 2-pass RGBA decode → `applyPixelSortingInPlace()` → encode pass when `pixel_sorting` is enabled while preserving full audio (`-c:a copy`).
  - Upgraded `activeProcesses` tracking to support cancelling multi-process jobs cleanly.
- **Studio UI & Live Preview (`src/components/streamInject/StreamInjectSimCanvas.tsx`, `src/components/streamInject/StreamInjectWorkspace.tsx`):** Added **Part 2: Physics & Pixel-Buffer Simulations** inside the **Studio** tab with toggles, Intensity/Speed/Accent Color controls, per-sim parameters, active `sim:*` stage chips, and live `<canvas>` preview overlay.
- **Validation:** `npm run test:stream-inject` (18/18, including deterministic frame checks, monotonic luminance pixel sorting verification, and real end-to-end FFmpeg MP4 render with all 4 simulations active), `tsc --noEmit`, and Vite production build (`compile_applet`) all passed. Dev server restarted cleanly.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/types/streamInject.ts`, `src/data/streamInjectPresets.ts`, `src/utils/streamInjectSimEngine.ts`, `server/services/stream-inject-engine.ts`, `server/services/stream-inject-services.ts`, `src/components/streamInject/StreamInjectSimCanvas.tsx`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/stream-inject.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.

### v1.6.391 — StreamInject unified 55-FX matrix, Audio-Reactive FFT bridge, 10 physics simulations & Python sidecar (2026-12-22)
- **Unified Part 1 Kinetic VFX Matrix (55 unique FX, zero duplicates):** Removed the separate legacy 4-checkbox block and eliminated the duplicate `Volumetric Bloom Glow` / `Volumetric Glow` pairing (keeping a single `volumetric_glow` entry). Styled all 55 FX identically inside one 4-category button grid (`Optical & Light` 10, `Distortion & Warp` 15, `Retro & Glitch` 13, `Stylize & Motion` 17) with engine/cost indicator dots (`FFmpeg native`, `RGBA pixel-buffer`, `2-pass codec`, `Heavier CPU`). Legacy `vfx` booleans (`glitchFlicker`, `screenShake`, `volumetricBloom`, `chromaticAberration`) automatically migrate into unified `physicsFx` tags inside `sanitizeStreamInjectProject`.
- **Part 1 Engine Expansion (+23 new FX → 55 total):**
  - Added 11 native FFmpeg filters verified directly against the installed FFmpeg build: `anamorphic_streak`, `phosphor_persistence` (`lagfun`), `tilt_shift_bokeh`, `prism_dispersion` (`rgbashift`), `radial_lens` (`lenscorrection`), `tape_roll` (`scroll`), `chroma_subsampling` (`yuv410p`), `temporal_echo_stutter` (`tmix + framestep`), `sobel_kirsch` (`convolution`), `motion_amplify` (`amplify`), and `temporal_median` (`tmedian`).
  - Added 10 zero-dependency RGBA pixel-buffer FX in `src/utils/streamInjectPixelFx.ts` (`temporal_rgb_echo`, `slit_scan`, `optical_flow_warp`, `droste_zoom`, `voronoi_shatter`, `jpeg_dct_blocks`, `ascii_braille`, `kuwahara_oil`, `bitplane_slicing`, `blue_noise_dither`), executed live inside `StreamInjectSimCanvas.tsx` and exported in a single unified 2-pass RGBA buffer loop alongside `pixel_sorting`.
  - Added 2-pass codec FX in `server/services/stream-inject-services.ts`: `motion_vectors` (`mpeg4` + `-flags2 +export_mvs -vf codecview=mv=pf+bf+bb`) and portable `bitstream_datamosh` (long-GOP `mpeg4 -g 999 -keyint_min 999 -sc_threshold 0 -q:v 22` + `lagfun=decay=0.9,chromashift`), preserving full audio via `-c:a copy`.
- **Global Audio-Reactive FFT Bridge (`src/utils/streamInjectAudioReactive.ts`):** Extracts mono 44.1 kHz `f32le` PCM via FFmpeg when a primary or BGM audio track is linked, computes Hann-tapered radix-2 Cooley-Tukey FFT bands (`subBass`, `bass`, `mid`, `treble`, `rms`) per frame, and modulates both Part 1 pixel-buffer FX and Part 2 physics simulations (including pixel-sorting thresholds). Fixed tail zero-padding spectral leakage by tapering the Hann window over available tail samples.
- **Part 2 Physics & Pixel-Buffer Simulations (+6 new → 10 total):** Extended `src/utils/streamInjectSimEngine.ts` with `ripple_tank`, `gray_scott`, `falling_sand`, `particle_boids`, `eulerian_fluid`, and `pressurized_jelly` alongside `water_buoyancy`, `verlet_cloth`, `metaballs`, and `pixel_sorting`. Added **Audio-Reactive FFT Bridge** toggle and **Gain** slider in the Studio UI with an honest helper note when no audio track is linked.
- **Companion Python Sidecar (`server/services/stream-inject-py-worker.py`):** Added an optional vectorized NumPy/SciPy/OpenCV/ffmpeg-python companion worker script documenting the FFmpeg 6+ `-bsf:v noise=drop=...` datamosh variant; this Linux container does not have `numpy`, `scipy`, `cv2`, or `ffmpeg-python` installed, so live execution runs 100% natively in Node.js + TypeScript + FFmpeg.
- **Validation:** `npm run test:stream-inject` passed **20/20** (all 43 native FFmpeg FX tags verified in live FFmpeg, all 9 overlay sims deterministic, all 10 pixel-buffer FX verified on animated sequences, FFT bass/treble separation verified, and real 3-pass MP4 render with sims + pixel-buffer FX + pixel sorting + `motion_vectors` + `bitstream_datamosh` passed).
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/types/streamInject.ts`, `src/data/streamInjectPresets.ts`, `src/utils/streamInjectAudioReactive.ts`, `src/utils/streamInjectPixelFx.ts`, `src/utils/streamInjectSimEngine.ts`, `server/services/stream-inject-engine.ts`, `server/services/stream-inject-services.ts`, `server/services/stream-inject-py-worker.py`, `src/components/streamInject/StreamInjectSimCanvas.tsx`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/stream-inject.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.

### v1.6.392 — StreamInject Part 1 card redesign & collapsible Studio panels (2026-12-22)
- **Part 1 matches Part 2 card layout (`src/components/streamInject/StreamInjectWorkspace.tsx`):** Restyled all 55 FX inside **Part 1: Kinetic VFX Matrix** into the same 2-column card design used by Part 2 (`label`, monospace engine badge `FFmpeg` / `FFmpeg · Heavy` / `Pixel Buffer` / `2-Pass Codec`, and description line), grouped inside 4 collapsible categories (`Optical & Light`, `Distortion & Warp`, `Retro & Glitch`, `Stylize & Motion`) with per-category active counts.
- **Collapsible panels defaulted to collapsed:** Made all Studio panels (**Studio Quick Presets**, **Canvas & Duration Settings**, **Part 1: Kinetic VFX Matrix** + its 4 category drawers, **Part 2: Physics & Pixel-Buffer Simulations**, **Kinetic Typography Layers**) and the **Layer Transform & Position Controls** dock keyboard-accessible collapsible sections, all collapsed by default on load. Header actions (`Clear FX`, `Clear Sims`, layer pills, `+ Add Layer`, preset filters) stop propagation so they operate cleanly; clicking a layer pill or `+ Add Layer` automatically expands its panel.
- **Validation:** `compile_applet` and `lint_applet` (`tsc --noEmit`) verified cleanly.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/components/streamInject/StreamInjectWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.

### v1.6.393 — StreamInject Part 1 (+2 FX to 57), Part 2 Cinematic Intro Effects (10 presets) & Part 3 Phase 1 Zero-Copy API/Master Schema (2026-12-22)

- **Part 1: Kinetic VFX Matrix (+2 unique FX → 57 total):** Added `iridescence` (Optical & Light — thin-film spectral phase interference sheen) and `reaction_diffusion_edge` (Stylize & Motion — luminance edge-seeded fast Laplacian Turing coral outlines) in `src/types/streamInject.ts`, `src/data/streamInjectPresets.ts`, `src/utils/streamInjectPixelFx.ts`, `server/services/stream-inject-engine.ts`, and companion `server/services/stream-inject-py-worker.py`. Deduplicated overlapping names (retained existing `temporal_rgb_echo`, `slit_scan`, and `phosphor_persistence`).
- **Part 2: Modular Cinematic Intro Effects (10 presets):** Created `server/services/intro_effects.py` operating on cropped RGBA layer bounding boxes with cached `np.meshgrid` / radial coordinate grids (`_GRID_CACHE`), finite-difference `velocity` derivative, and all 10 presets (`z_fly_in`, `slam_shake`, `rgb_split`, `light_sweep`, `slit_reveal`, `tracking_expand`, `god_rays`, `vhs_sync`, `perspective_tilt`, `shockwave`). Added zero-dependency live-preview companion `src/utils/streamInjectIntroEffects.ts`, sanitized `introEffect` / `introDurationMs` / `introIntensity` / `introEasing` on `StreamInjectLayer`, and added Studio typography controls + live stage animations in `src/components/streamInject/StreamInjectWorkspace.tsx`. Note: this Linux container lacks `numpy` and `opencv-python`, so live preview executes via TypeScript/CSS while `intro_effects.py` is syntax-verified for local workstations.
- **Part 3 — Phase 1 ONLY (Zero-Copy File Picker, HTTP 206 Byte-Range Streamer & `MasterProject` Schema):** Added `src/types/streamInjectMaster.ts` and `server/services/stream-inject-master.ts` (mounted inside `registerStreamInjectServices`):
  - `POST /api/system/pick-file` (OS multi/single-file picker via `python3` + `tkinter.filedialog` with honest error on headless hosts) and safe `POST /api/system/list-dir` fallback.
  - `GET /api/media/stream?path=<encoded>` with HTTP `206 Partial Content` byte-range streaming (`Accept-Ranges: bytes`, `416` on invalid ranges, localhost-only guard, resolved realpath regular-file verification, media extension allowlist).
  - `POST /api/media/probe` (`ffprobe` metadata returning dimensions, fps, duration, codec, container, and `browserCompatible` flag).
  - `sanitizeMasterProject` (even dims, transition clamped ≤ 40% of shorter adjacent clip), `extractShowPackageTemplate` / `instantiateShowPackageTemplate`, `POST /api/master-project/validate`, `GET /api/master-project/default`, and `POST /api/project/load`.
  - **Scope boundary honored:** Part 3 Phase 2 (timeline segment UI / overlay extensions) and Phase 3 (`assembler.py`) are held pending user confirmation of the `MasterProject` schema.
- **Validation:** `npm run test:stream-inject` passed **24/24**; `python3 -m py_compile` passed for `intro_effects.py` and `stream-inject-py-worker.py`.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/types/streamInject.ts`, `src/types/streamInjectMaster.ts`, `src/data/streamInjectPresets.ts`, `src/utils/streamInjectPixelFx.ts`, `src/utils/streamInjectIntroEffects.ts`, `server/services/stream-inject-engine.ts`, `server/services/stream-inject-services.ts`, `server/services/stream-inject-master.ts`, `server/services/intro_effects.py`, `server/services/stream-inject-py-worker.py`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/stream-inject.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.

### v1.6.394 — StreamInject Part 3 Phases 2 & 3: Master Pipeline Stitcher UI & assembler.py Engine (2026-12-22)

- **Part 3 Phase 2 — Master Pipeline Stitcher UI (`src/components/streamInject/MasterPipelinePanel.tsx`):** Added an **Assemble** tab (`pipeline`) in `StreamInjectWorkspace.tsx` exposing full multi-segment assembly controls: zero-copy file picker with automatic local directory browser fallback, HTTP `206` `<video>` preview with non-HTML5 proxy warnings, procedural scene insertion, segment reorder/trim/volume/transition (`cut`, `crossfade`, `dip_to_black`, `dip_to_white`, `wipe_left`, `wipe_right`) with live `<= 40%` clamping, anchored overlays (`segment_start` / `segment_end`, offset, fades, `playbackMode`, chroma-key + `despill`), audio tracks (`autoDuck`), subtitle files, Show Package template extract/export/load JSON, and live assembly jobs with chronological activity logs.
- **Part 3 Phase 3 — Modular Python/FFmpeg Assembler (`server/services/assembler.py` & `server/services/stream-inject-master.ts`):** Created zero-dependency Python 3 stdlib `assembler.py` normalizing segments to uniform dimensions/fps/48kHz stereo PCM, stitching with FFmpeg `xfade`/`acrossfade` or hard cuts, applying anchored overlays (`colorkey`, `despill`, alpha fades, `loop`/`freeze_last`), burning in subtitles when libass is available, mixing audio with `sidechaincompress` auto-ducking, and normalizing integrated loudness (`loudnorm`). Wired localhost-guarded `/api/master-project/assemble`, `/assemblies`, `/assemblies/:id/cancel`, and `/assemblies/:id/download` routes launching `assembler.py` without a shell and enforcing resolved output-directory confinement.
- **Validation:** `npm run test:stream-inject` passed **25/25** (including end-to-end `assembler.py` MP4 assembly & download); `python3 -m py_compile server/services/assembler.py`, `compile_applet`, and `lint_applet` (`tsc --noEmit`) passed.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/types/streamInjectMaster.ts`, `server/services/assembler.py`, `server/services/stream-inject-master.ts`, `src/components/streamInject/MasterPipelinePanel.tsx`, `src/components/streamInject/StreamInjectWorkspace.tsx`, `tests/stream-inject.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.395 — Jinky vibe-coding generation/truncation fixes & Blender 5.3 path support (2026-12-23)
- **Fixed Jinky code-block extraction & line count (`src/components/jinky/JinkyServiceWorkspace.tsx`):** Fixed a double-escaped regex (`\\t` / `\\r` / `\\n` / `\\s` / `\\S`) and `block.code.split('\\n')` bug that prevented the **Generated source code** panel from recognizing fenced code blocks and made line counts report `1 lines`. Added a per-block **Copy** button.
- **Fixed silent mid-sentence / mid-code cut-offs (`server.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`):**
  - Set an explicit generous `max_tokens` (`Math.min(8192, Math.max(1536, config.contextSize - 1024))`) for code/app/website/game requests and general auto/detailed turns so `llama-server.exe` never falls back to a tiny default cap; kept `240` (voice) / `450` (concise) caps only for non-code casual chat.
  - Scaled automatic read-only `projectToolContext` budget dynamically to `config.contextSize` (`Math.min(20000, Math.max(3000, Math.round(config.contextSize * 1.4)))`) instead of unconditionally injecting up to `24,000` chars into a `4,096`-token context window.
  - Expanded launch context presets to support `16384` tokens (`2048 | 4096 | 8192 | 16384`).
  - Parsed `choices[0].finish_reason` from the SSE stream and detected unclosed code fences; displayed a clear amber cut-off banner with a one-click **Continue generating** button for truncated, stopped, or interrupted partial replies.
- **Fixed vibe-coding system prompt (`server.ts`):** Added `promptLooksLikeVibeCodeBuild` and updated `getJinkySystemPrompt` (`JINKY_PROMPT_POLICY_VERSION = 'v1.6.395'`) so standalone app/website/game/code requests instruct Jinky to emit complete, runnable, self-contained fenced code blocks (preferring single-file ```` ```html ```` for Live App Preview) instead of plans, disclaimers, or placeholders, while keeping all truthfulness, safety, approval-gate, and attached-file patch workflows intact. Trimmed `JINKY_CODING_REVIEW_RULES` on standalone greenfield builds to preserve context headroom.
- **Linked Blender 5.3 path support (`server/services/jinky-blender-presets.ts`, `.env.example`, `src/components/jinky/JinkyBlenderPreset.tsx`, `server/services/scripts/jinky_blender_*.py`):** Added `resolveBlenderExecutablePath()` accepting either an executable file path or an install directory (resolving `blender.exe` on Windows) plus automatic Windows fallback check at `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` when `BLENDER_PATH` is unset. Guarded deprecated `Material.use_nodes` writes and `Principled BSDF` socket checks for Blender 5.x compatibility. Documented the Windows example in `.env.example`.
- **Validation:** 42/42 Jinky & Blender unit tests passed (`npx tsx --test`); `python3 -m py_compile` passed for all 3 Blender scripts. Live `llama-server.exe` inference and Windows Blender 5.3 runtime execution could not be executed in this Linux container and remain pending verification on the user's Windows PC.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/components/jinky/JinkyBlenderPreset.tsx`, `server/services/jinky-blender-presets.ts`, `server/services/scripts/jinky_blender_primitive.py`, `server/services/scripts/jinky_blender_styled_asset.py`, `server/services/scripts/jinky_blender_scene_preset.py`, `.env.example`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.396 — Expose Auto-preview HTML toggle in Jinky composer bar (2026-12-23)
- **Discoverability fix (`src/components/jinky/JinkyServiceWorkspace.tsx`):** Exposed the existing `autoPreview` checkbox (which defaulted to `true` but was previously visible only after Live App Preview was already open inside `JinkyCodePreviewPanel.tsx`) right next to **Model thinking (`<think>`)** in the composer controls bar, with a tooltip explaining what opens automatically.
- **Validation:** Verified via `compile_applet` and `lint_applet` (`tsc --noEmit`).
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/components/jinky/JinkyServiceWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.397 — Silence Voice Mode code readouts, stitch continuations & raise default ctx to 8192 (2026-12-23)
- **Silenced Voice Mode code reading (`src/utils/jinkyVoice.ts`, `server.ts`):**
  - Upgraded `StreamingThoughtFilter` to suppress fenced ```` ```...``` ```` code blocks across SSE token chunks (emitting one short spoken cue like `"I have written the HTML app. You can view it in the live preview panel."` instead of reading every line of HTML/CSS/JS out loud).
  - Added `startInsideCodeBlock()` for continuations that resume inside an unclosed fence, and taught `cleanForSpeech()` to drop raw unfenced HTML/CSS/JS lines.
  - Adjusted `voiceDirective` in `server.ts` for standalone coding turns so Jinky still emits a single fenced code block while keeping spoken prose brief.
- **Fixed continuation stitching & Live App Preview opening (`src/components/jinky/JinkyServiceWorkspace.tsx`):**
  - Added `stitchContinuationText()` and `continueMessageId` support to `runInferenceTurn()` so clicking **Continue generating** appends directly onto the truncated assistant message (preventing duplicate opening fences or split keywords like `const` + `const dateObj`).
  - Evaluated `hasUnclosedCodeFence`, `wasTruncated`, `generatedCodeBlocks`, and `extractPreviewArtifact()` on the full stitched message, eliminating the false `"Reply hit the token/context limit"` banner when a continuation closed the fence and ensuring Live App Preview opens automatically once `</html>` completes.
- **Increased default context headroom (`server.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`):** Raised default `ctxSize` from `4096` to `8192` for 7B/8B/9B models (including the **RTX 3070 Ti Optimal** button) so single-file web apps finish cleanly in one shot without overflowing 4K context.
- **Validation:** Added `tests/jinky-voice-code-filter.test.ts`; verified tests, `compile_applet`, and `lint_applet`.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/utils/jinkyVoice.ts`, `server.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `tests/jinky-voice-code-filter.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.398 — One-click "Ask Jinky to fix" button in Live App Preview error banner (2026-12-23)
- **Preview repair loop shortcut (`src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`):** Added an **Ask Jinky to fix** button beside **Dismiss** on the amber runtime-error alert inside Live App Preview. When clicked, it sends the exact reported error lines back to Jinky in build mode (`forceThinkingOff: true`, `detailed` length) requesting the complete corrected single-file ```` ```html ```` document, and logs the action in the Live Action Feed.
- **Validation:** Verified via `compile_applet` and `lint_applet` (`tsc --noEmit`).
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.399 — Ignore pasted AI Studio chat screenshots and remove session screenshots (2026-12-23)
- **Gitignore cleanup (`.gitignore`):** Added `public/assets/aistudio/image_*.png` and `public/assets/aistudio/Screenshot_*.png` alongside `Paste_*` so chat attachments saved automatically by AI Studio are excluded from future project uploads. `public/assets/aistudio/aida64_panel_redesign_1440p_ef9fa00c.png` remains unignored because `src/data/defaultTemplates.ts:42` actively references it.
- **Session screenshot cleanup (`public/assets/aistudio/`):** Removed only the 4 unreferenced chat screenshots pasted during this session (`image_d93efa1d.png`, `image_84f3c5a5.png`, `image_fe826432.png`, `image_a8316873.png`). Older pre-existing files under `public/assets/aistudio/` were left untouched.
- **Validation:** Verified via `grep` that none of the removed files were referenced in code and that `aida64_panel_redesign_1440p_ef9fa00c.png` remains intact.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `.gitignore`, `public/assets/aistudio/image_d93efa1d.png` (deleted), `public/assets/aistudio/image_84f3c5a5.png` (deleted), `public/assets/aistudio/image_fe826432.png` (deleted), `public/assets/aistudio/image_a8316873.png` (deleted), `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.400 — Wire creative toolchain detection & launcher + offline Phaser folder (2026-12-23)
- **Creative toolchain service (`server/services/jinky-external-tools.ts`, `server/services/jinky-project-archive-services.ts`):** Added read-only local detection and a localhost-guarded, shell-free allowlisted launcher (`GET /api/jinky/external-tools/status`, `POST /api/jinky/external-tools/launch`) for **Blender 5.3** (`BLENDER_PATH`, reusing `resolveBlenderExecutablePath`), **Godot 4.8** (`GODOT_PATH`, auto-checking `C:\Tools\Godot` and `C:\Tools\Godbot` and skipping `*_console.exe`), **Pixelorama** (`PIXELORAMA_PATH`), **Krita** (`KRITA_PATH`), and **VS Code** (`VSCODE_PATH` + safe `PATH` scan), plus offline **Phaser 4** detection (`PHASER_JS_PATH` or `public/vendor/phaser/phaser.min.js` / `phaser.js`).
- **UI integration (`src/components/jinky/JinkyExternalToolsPanel.tsx`, `src/components/jinky/JinkyProjectManager.tsx`):** Added a collapsible **Creative toolchain** panel right beside Blender and Game Starter with `InfoTooltip`, honest detected/missing status rows, safe **Open** buttons, local Phaser script URL guidance, and Live Action Feed history recording (`external_tools.checked`, `external_tools.launched`).
- **Config & drop-in folder (`.env.example`, `public/vendor/phaser/README.txt`):** Documented optional `GODOT_PATH`, `KRITA_PATH`, `PHASER_JS_PATH`, `PIXELORAMA_PATH`, and `VSCODE_PATH` overrides and created the ready-to-use `public/vendor/phaser/` drop-in folder.
- **Validation:** Added `tests/jinky-external-tools.test.ts`; verified tests, `compile_applet`, and `lint_applet`. Live Windows executable launching remains pending verification on the user's Windows PC.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/jinky-external-tools.ts`, `server/services/jinky-project-archive-services.ts`, `src/components/jinky/JinkyExternalToolsPanel.tsx`, `src/components/jinky/JinkyProjectManager.tsx`, `public/vendor/phaser/README.txt`, `.env.example`, `tests/jinky-external-tools.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.401 — On-demand open/close/switch lifecycle control for Jinky's creative tools (2026-12-23)
- **Process tracking & graceful close (`server/services/jinky-external-tools.ts`, `server/services/jinky-project-archive-services.ts`):**
  - Added real OS process inspection (`tasklist /FO CSV /NH` on Windows, `ps -eo pid=,comm=` on POSIX, no shell) merged with PanelForge-tracked PIDs so `GET /api/jinky/external-tools/status` reports honest `running`, `runningPids`, and `managedByPanelForge` per allowlisted tool.
  - Updated `POST /api/jinky/external-tools/launch` to avoid duplicate windows when already running and support `closeOthers: true` (gracefully closing the other creative tools first to keep RAM/VRAM free).
  - Added localhost-guarded `POST /api/jinky/external-tools/close` (graceful close by default so apps prompt to save unsaved work; optional `force: true`) and `POST /api/jinky/external-tools/close-all`.
- **Direct zero-LLM chat commands (`server.ts`):** Added strict `matchExternalToolCommand()` + `executeExternalToolCommand()` handling inside `/api/jinky/chat` (localhost-guarded, 0 LLM tokens) for short explicit commands like `open godot`, `switch to pixelorama`, `close krita`, `force close blender`, `close all tools`, and `/tools`. Normal coding prompts still go to the LLM untouched.
- **UI controls (`src/components/jinky/JinkyExternalToolsPanel.tsx`):** Added live **Running / Closed (ready) / Not found** badges, **Open** / **Close** (plus conditional **Force** if a graceful close stays open), **Close all**, and an **Auto-close others when opening** toggle, logging actions to the Live Action Feed.
- **Validation:** Expanded `tests/jinky-external-tools.test.ts` (8/8 passing); verified `compile_applet` and `lint_applet`. Live Windows `tasklist` / `taskkill` behavior remains pending verification on the user's Windows PC.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/jinky-external-tools.ts`, `server/services/jinky-project-archive-services.ts`, `server.ts`, `src/components/jinky/JinkyExternalToolsPanel.tsx`, `tests/jinky-external-tools.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.402 — Automated headless Blender 5.3 -> Godot 4.8 Rover Delivery pipeline (2026-12-23)
- **Headless Blender 5.x asset pack (`server/services/scripts/jinky_blender_rover_pack.py`):** Builds `rover_delivery.blend` (organized into `Rover`, `GroundBlock`, `PackageCrate` collections) and exports `rover.glb` (beveled `-Y`-forward chassis + 4 distinct spinning wheel cylinders `Wheel_FL`, `Wheel_FR`, `Wheel_BL`, `Wheel_BR` with geometry-centered origins), `ground_block.glb` (20m × 20m × 0.5m slab with top at `Z = 0` + 4 corner buildings), and `package.glb` (0.8m glowing emissive crate) using Blender 5.x-safe material guards. Runs `--background --factory-startup --disable-autoexec --python-exit-code 1` and closes automatically.
- **Automated pipeline service (`server/services/jinky-godot-pipeline.ts`, `server/services/jinky-project-archive-services.ts`):** Generates complete Godot 4.8 project files (`project.godot` with pre-wired WASD + Arrow Input Map and `GL Compatibility` / `Forward Plus` renderer option, `PlayerRover.tscn`, `Package.tscn`, `Main.tscn`, `player_rover.gd`, `game_manager.gd`, `README.md`), executes Blender headless export and closes it, runs Godot headless `--import --quit` and closes it, and optionally opens the finished project in Godot 4.8 or VS Code. Exposed via localhost-guarded `POST /api/jinky/projects/:projectId/godot-pipeline/rover` and `/open`.
- **UI panel (`src/components/jinky/JinkyGodotPipelinePanel.tsx`, `src/components/jinky/JinkyProjectManager.tsx`):** Added the one-click **Automated 3D game pipeline (Blender 5.3 → Godot 4.8)** panel with title/renderer/timer controls, step-by-step live results (duration, status, expandable process output), and **Open in Godot** / **Open in VS Code** buttons. Logs completed runs to the Live Action Feed.
- **Validation:** `python3 -m py_compile` passed for `jinky_blender_rover_pack.py`; added `tests/jinky-godot-pipeline.test.ts` (3/3 passing); verified `compile_applet` and `lint_applet`. Live Windows Blender 5.3 / Godot 4.8 headless execution remains pending verification on the user's Windows PC.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/scripts/jinky_blender_rover_pack.py`, `server/services/jinky-godot-pipeline.ts`, `server/services/jinky-project-archive-services.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`, `src/components/jinky/JinkyProjectManager.tsx`, `tests/jinky-godot-pipeline.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.403 — Automated 2D Nightfall Survivor (Vampire Survivors-style) Godot 4.8 pipeline (2026-12-23)
- **Zero-dependency sprite generator & Godot 4.8 game (`server/services/jinky-godot-survivor.ts`):**
  - Generates 8 original transparent RGBA PNG pixel-art sprites (`hero.png`, `enemy_bat.png`, `enemy_brute.png`, `gem_xp.png`, `projectile.png`, `lantern_orb.png`, `heart.png`, `floor_tile.png`) using pure Node `node:zlib` (no external image libraries required; swappable anytime with Pixelorama/Krita exports).
  - Writes a complete Godot 4.8 Vampire Survivors-style game (`project.godot` with nearest-neighbor `default_texture_filter=0` and WASD/Arrow Input Map, `Main.tscn`, `main.gd`, `README.md`) featuring an infinite tiling floor, auto-aimed silver bolts, orbiting lantern orbs, escalating bat & brute waves, XP gems with magnet pull, healing hearts, 3-choice level-up cards (`1`/`2`/`3` or click), live HUD (HP/XP/Timer/Kills/Level), and Game Over / retry loop.
  - Runs headless Godot `--import --quit` and closes cleanly, plus supports launching **directly as a playable game (`--path` without editor)**, opening in the Godot editor, or opening in VS Code.
- **Routes & UI (`server/services/jinky-project-archive-services.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`):** Exposed localhost-guarded `POST /api/jinky/projects/:projectId/godot-pipeline/survivor` and `/survivor/open`, and upgraded the panel to offer both **2D: Nightfall Survivor (Horde)** (default) and **3D: Rover Delivery (Blender → Godot)** with a **Play game (no editor)** button and live step-by-step logs.
- **Validation:** Added `tests/jinky-godot-survivor.test.ts` (3/3 passing; 14/14 total across external-tools, rover, and survivor suites); verified `compile_applet` and `lint_applet`. Live Windows Godot launch verification pending on the user's Windows PC.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/jinky-godot-survivor.ts`, `server/services/jinky-project-archive-services.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`, `tests/jinky-godot-survivor.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.404 — Fix Nightfall Survivor grey-window hazards & add Godot --check-only validation (2026-12-23)
- **Root-cause fix (`server/services/jinky-godot-survivor.ts`):**
  - Hardened generated `main.gd` against Godot 4.8 strict GDScript type-inference and `Variant` issues that can prevent `_ready()` from running (leaving a solid grey viewport): replaced `var pool := upgrade_pool.duplicate()` with explicit `var pool: Array = ...`, explicitly typed all `Array[Dictionary]` lookups and local variables (`p`, `e`, `g`, `h`, `enemy_data`, `target_data`, `chosen`), switched `max`/`min`/`clamp`/`round`/`floor` to `maxf`/`minf`/`clampf`/`roundf`/`floorf`/`maxi`/`mini`, replaced `int(elapsed_time) / 60` with `floori(elapsed_time / 60.0)`, replaced `pow(...)` on `Variant` with typed squared-radius math, and explicitly cast `InputEventKey` (also checking `physical_keycode`).
  - Added `RenderingServer.set_default_clear_color(Color(0.06, 0.08, 0.13, 1.0))`, a safe `_load_sprite()` fallback (`load` → `Image.load_from_file` → solid `Image.create_empty` texture), non-negative `floor_sprite.region_rect`, separate `card_bg.duplicate()` for Game Over panel, `break` after `_open_level_up()`, and `return` after `_trigger_game_over()`.
- **Real Godot script validation (`server/services/jinky-godot-survivor.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`):**
  - Updated Step 3 to pass `--log-file` (capturing errors even from the Windows GUI `Godot` binary without `_console.exe`) and added Step 3b running `--headless --path <dir> --check-only --script res://main.gd` to detect and surface exact GDScript parse/resource errors instead of silently returning `ok: true` and opening a blank grey window. Pauses auto-play when Step 3 detects an error, and displays non-OK summary text in rose instead of emerald.
- **Validation:** Extended `tests/jinky-godot-survivor.test.ts` with GDScript 4.8 safety assertions; verified unit tests, `compile_applet`, and `lint_applet`. Live Windows Godot 4.8 runtime execution could not be run in this Linux container and remains pending verification on the user's Windows PC.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/jinky-godot-survivor.ts`, `src/components/jinky/JinkyGodotPipelinePanel.tsx`, `tests/jinky-godot-survivor.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`.


### v1.6.405 — Local TripoSR 360° AI Image-to-3D sidecar, Windows installer, and UI integration (2026-12-23)
- **Local FastAPI sidecar (`scripts/triposr_sidecar.py`):** Added loopback-only (`127.0.0.1:8195`) HTTP service exposing truthful `GET /health` (repo, weights, PyTorch/CUDA, VRAM, marching cubes backend), `POST /unload` (frees GPU VRAM for 8 GB RTX 3070 Ti co-existence with ComfyUI), and `POST /generate` (runs `stabilityai/TripoSR` with `rembg` background removal, Y-up grounding for Blender/Godot, `.glb` + `.obj` export via `trimesh`, and NumPy vertex-clustered hole-free `previewTriangles`). Includes a pure-Python `scikit-image` `torchmcubes` fallback shim when Visual C++ Build Tools are absent on Windows. Never fakes output when missing repo/weights.
- **One-click Windows scripts (`scripts/Install-TripoSR.bat`, `scripts/Start-TripoSR.bat`):** Creates an isolated `triposr-runtime\venv`, clones `VAST-AI-Research/TripoSR`, installs PyTorch CUDA 12.1 + FastAPI/Uvicorn/trimesh/rembg/scikit-image, attempts optional native `torchmcubes`, and pre-downloads `stabilityai/TripoSR` (`config.yaml` + `model.ckpt`, ~1.7 GB) into `triposr-runtime\models\TripoSR`. **Not executed in the Linux cloud container** — user must run `scripts\Install-TripoSR.bat` once on their Windows host.
- **Backend & Image Studio UI (`server/services/image-to-3d-mesh.ts`, `server/services/image-studio-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`):**
  - Added `engine: 'builtin' | 'triposr'`, truthful `triposr` status inspection, managed loopback Start/Stop/Free VRAM routes (`POST /api/image-studio/mesh3d/triposr/{start,stop,unload}`), and TripoSR `.glb`/`.obj`/`.png` persistence into the shared job store so **Download `.glb`**, **Download `.obj`**, **3D Preview**, and **Send Mesh to Blender** work identically for both engines.
  - Added **Built-in Fast (2.5D)** vs **TripoSR AI (360°)** engine toggle, live status badge, Start/Stop/Free VRAM buttons, and `MC Res` / `FG Ratio` / `Height` / `Auto Remove BG` controls in the Image to 3D drawer.
- **Validation:** Extended `tests/image-to-3d-mesh.test.ts` with TripoSR validation, offline error, status probe, and stubbed sidecar persistence tests; verified Python syntax (`py_compile`), `compile_applet`, and `lint_applet`. Live GPU inference awaits running `scripts\Install-TripoSR.bat` on the user's Windows PC.
- **Dependencies:** No npm packages changed. Python packages & Hugging Face weights declared in `scripts/Install-TripoSR.bat` (recorded in `docs/project/DEPENDENCIES_AND_DOWNLOADS.md`; **not downloaded in this cloud container**).
- **Affected files:** `scripts/triposr_sidecar.py`, `scripts/Install-TripoSR.bat`, `scripts/Start-TripoSR.bat`, `server/services/image-to-3d-mesh.ts`, `server/services/image-studio-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `tests/image-to-3d-mesh.test.ts`, `docs/project/PROJECT_CHANGELOG.md`, `docs/project/DEPENDENCIES_AND_DOWNLOADS.md`.


### v1.6.406 — Fix TripoSR FastAPI HTTP 422 validation bug and slow /health status timeout (2026-12-24)
- **Root cause:** `scripts/triposr_sidecar.py` combined `from __future__ import annotations` with a nested `GenerateRequest` model inside `build_app()`, causing FastAPI to treat `req` as a required query parameter and return HTTP 422 on `POST /generate`. Simultaneously, `/health` imported `torch`/`skimage` on every poll against a tight 1.5s timeout, causing the status pill to time out and show `TripoSR Not Installed`.
- **Fixes:**
  - `scripts/triposr_sidecar.py`: Removed `from __future__ import annotations`, hoisted `GenerateRequest` to module scope, and cached the torch/CUDA/marching-cubes probe so `/health` responds immediately without re-importing heavy modules.
  - `server/services/image-to-3d-mesh.ts`: Resolved `triposr-runtime` from both `process.cwd()` and module repo root, raised `/health` probe timeout to 4s, and formatted FastAPI array `detail` errors into readable messages.
  - `src/components/imageStudio/ImageStudioWorkspace.tsx`: Hid the first-time setup prompt when the sidecar is online and explicitly listed missing runtime pieces (`venv`, `TripoSR repo`, or `model weights`) + checked path when not installed.
- **Validation:** Added HTTP 422 detail decoding test in `tests/image-to-3d-mesh.test.ts`; verified Python `py_compile`, tests, `compile_applet`, and `lint_applet`. Live Windows re-test pending restarting `scripts\Start-TripoSR.bat`.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `scripts/triposr_sidecar.py`, `server/services/image-to-3d-mesh.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `tests/image-to-3d-mesh.test.ts`, `docs/project/PROJECT_CHANGELOG.md`.


### v1.6.407 — Replace misleading "Missing weights" TripoSR label with exact readiness diagnostics (2026-12-24)
- **Root cause:** `ImageStudioWorkspace.tsx` displayed a hardcoded `TripoSR Online (Missing weights)` badge whenever `triposrStatus.online && !triposrStatus.ready`, even if the actual failure was `torchReady === false`, `repoReady === false`, or `marchingCubesBackend === 'none'`. `scripts/triposr_sidecar.py` also swallowed PyTorch/marching-cubes import exceptions and only checked `self.model_dir` without checking the Hugging Face snapshot cache.
- **Fixes:**
  - `scripts/triposr_sidecar.py`: Captured exact `torchError` and `mcError`, returned `missing: string[]`, and added fallback lookup under `~/.cache/huggingface/hub/models--stabilityai--TripoSR/snapshots/`.
  - `server/services/image-to-3d-mesh.ts`: Forwarded `missing`, `torchReady`, `repoDir`, `modelDir`, `torchError`, and `mcError` from `/health`.
  - `src/components/imageStudio/ImageStudioWorkspace.tsx`: Displayed the exact `missing` list in the badge and rendered an inline diagnostic line showing the expected paths and underlying error when online but not ready.
- **Validation:** Verified Python `py_compile`, `tests/image-to-3d-mesh.test.ts`, `tests/jinky-blender-image-bridge.test.ts`, `compile_applet`, and `lint_applet`. Live Windows check pending restarting `scripts\Start-TripoSR.bat`.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `scripts/triposr_sidecar.py`, `server/services/image-to-3d-mesh.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`.


### v1.6.408 — Add one-click Download Weights button for TripoSR (~1.7 GB) (2026-12-24)
- **Feature:** Added `TripoSRRuntime.download_weights()` + `POST /download-weights` in `scripts/triposr_sidecar.py` (using `huggingface_hub.hf_hub_download` for `config.yaml` and `model.ckpt`), `downloadTriposrWeights()` + `POST /api/image-studio/mesh3d/triposr/download-weights`, and a **Download Weights (~1.7 GB)** button directly in the Image to 3D banner when the sidecar is online with missing weights.
- **Validation:** Verified Python `py_compile`, tests, `compile_applet`, and `lint_applet`. Live Hugging Face download requires user clicking the button on their Windows PC after restarting `scripts\Start-TripoSR.bat`.
- **Dependencies:** none added, removed or upgraded (`stabilityai/TripoSR` remains declared for user-triggered local host download only).
- **Affected files:** `scripts/triposr_sidecar.py`, `server/services/image-to-3d-mesh.ts`, `server/services/image-studio-services.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`.


### v1.6.409 — Harden Start-PanelForge.bat Forge detection & diagnostics (2026-12-24)
- **Root-cause check:** Confirmed `scripts/Install-TripoSR.bat`, `scripts/Start-TripoSR.bat`, and recent commits never modified `Start-PanelForge.bat` or `forge-webui\`. However, `Start-PanelForge.bat` previously checked only `forge-webui\webui-user.bat` (ignoring `forge-webui\webui.bat` even though `:write_forge_cfg` can recreate `webui-user.bat`) and did not print the exact `%ROOT%\forge-webui` path it checked.
- **Change (`Start-PanelForge.bat`):** If `forge-webui\webui.bat` exists without `webui-user.bat`, automatically recreate `webui-user.bat` and launch Forge; otherwise print the exact checked `%ROOT%\forge-webui` directory path so folder mismatches after re-extracting are obvious.
- **Validation:** Static batch syntax inspection only (cannot execute Windows `.bat` inside Linux container).
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `Start-PanelForge.bat`, `docs/project/PROJECT_CHANGELOG.md`.


### v1.6.410 — TripoSR direct weight-download fallback & persistent Image Studio prompt/assets/history (2026-12-24)
- **TripoSR weight download fallback (`server/services/image-to-3d-mesh.ts`):** When `POST /download-weights` returns `404` (older running `triposr_sidecar.py` process) or the sidecar is unreachable, automatically runs the isolated `triposr-runtime\venv` Python with `huggingface_hub.hf_hub_download` (passing `TRIPOSR_MODEL_DIR` via env var, zero shell interpolation) to fetch `config.yaml` and `model.ckpt` directly into `triposr-runtime\models\TripoSR`.
- **Persistent prompt & active image (`src/components/imageStudio/ImageStudioWorkspace.tsx`):** Added `jinkymark.imageStudio.prompt.v1` and `jinkymark.imageStudio.activeAsset.v1` `localStorage` persistence so the last prompt and selected image remain across reloads and restarts until changed. Added one-click **Prompt** reuse on Render History cards.
- **Persistent Saved Assets & quota-safe Render History (`src/components/imageStudio/ImageStudioWorkspace.tsx`):**
  - Replaced base64-heavy `localStorage` history serialization (which silently hit the ~5 MB quota and dropped images) with permanent `/api/creative-assets/:assetId/:version/content` URLs and raised `MAX_HISTORY_ITEMS` from `16` to `48`.
  - Added a **Saved Assets** tab in Image Studio reading directly from `GET /api/creative-assets?mediaFamily=image` (persisted on disk until explicitly deleted via `POST /api/creative-assets/delete-batch`, honoring dependency checks).
  - Added `resolveImageDataUrl()` so **Image to 3D / TripoSR**, **Image to Blender**, **SVG Vectorize**, **Inpaint**, **Ref Slot**, **Designer Layer**, and **Set Panel BG** all work seamlessly on any saved asset or render history item.
- **Validation:** Verified `tests/image-to-3d-mesh.test.ts`, `tests/jinky-blender-image-bridge.test.ts`, `compile_applet`, and `lint_applet`.
- **Dependencies:** none added, removed or upgraded.
- **Affected files:** `server/services/image-to-3d-mesh.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`, `docs/project/PROJECT_CHANGELOG.md`.






