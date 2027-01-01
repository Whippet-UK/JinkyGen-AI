## Personal workflow capability audit — v1.6.590 update (2026-12-31)

- **Editable invoices:** the local DOCX builder now supports up to 40 line items, per-line quantity/unit prices, rounded subtotal, optional manually entered tax percentage, total due, payment details and notes. The prior single-line input remains compatible. No tax-rate determination, compliance validation, sequential numbering or delivery is provided. Focused test source exists; execution/build/Office rendering remain pending.
- **Calendar:** user-exported .ics snapshot ingestion only; secure live Google Calendar OAuth/API access, search, availability and event writes remain unimplemented.
- **Second brain:** browser-local curated sources and bounded retrieval; no background disk crawler or automatic sync.

## Personal workflow capability audit — v1.6.589 update (2026-12-31)

- **Editable documents/invoices:** v1.6.589 adds local editable DOCX document generation and a basic one-line invoice builder in `JinkyLocalRagPanel`. Generation is browser-local using a minimal Office Open XML package writer; it does not upload or send documents. Invoice fields include seller/customer, number, issue/due dates, one line item, quantity, unit price, currency, computed subtotal/total and notes. VAT/tax, payment instructions, sequential numbering, multi-line invoices and delivery are not implemented. Test source exists but execution and Word/LibreOffice compatibility are pending.
- **Calendar:** user-exported .ics snapshot ingestion exists (v1.6.588); live Google Calendar OAuth/API access, search, availability and event mutations remain unimplemented in JinkyGen AI.
- **Second brain:** browser-local curated files/folders and source-cited retrieval remain the current boundary; no background disk crawler or automatic sync.

## Personal workflow capability audit — v1.6.588 (2026-12-31)

- Local second-brain retrieval: the existing Jinky RAG index is browser-local and user-curated. It supports individual files, folder selection, Office text extraction, bounded hybrid retrieval with source/line citations, memory notes and knowledge backup import/export. v1.6.588 adds .ics calendar-export snapshots and readable VEVENT extraction. It does not silently crawl arbitrary folders or sync background changes.
- Calendar access: the repository contains no live Google Calendar OAuth/API adapter. An .ics file exported by the user can now be imported as a static local snapshot. Live event listing/search, availability and event mutations are not implemented in JinkyGen AI. Do not describe the ChatGPT-side Google Calendar connector as an app integration.
- Editable documents/invoices: the audited code has Office document text extraction and local knowledge JSON backup export, but no end-to-end editable DOCX invoice/document generator was evidenced in this pass. This remains outstanding; do not treat HTML/JSON export or extracted Office text as an editable Office deliverable.
- Approval boundary: calendar writes and any external document delivery must remain explicit, reviewable actions. No external write/delivery path was added in this change.
- Validation: source and test files were read back through GitHub. Tests, TypeScript, production build, browser import/retrieval and Office compatibility were not executed.

## VID-02 — adjustable conversational character — v1.6.575

**Improved, source-level delivery:** the existing Jinky workspace now exposes a persisted Humour selector with Off, Subtle wit and Playful levels. The local prompt builder applies a bounded directive, with explicit constraints for serious/high-stakes topics, accuracy, empathy, truthfulness and safety. This is a conversational style control, not a separate persona or identity. Automated and browser acceptance remain pending.

## Simulation action schema grammar — v1.6.574

The registered action schema subset is now structurally validated recursively at preview and server ingress. Nested field types, required-key references, count/depth bounds, numeric/string range constraints and allowed keywords are checked before Jinky receives the catalogue. This remains a bounded application-specific schema subset, not full JSON Schema. Runtime acceptance remains pending.

## Simulation action catalogue boundary — v1.6.573

The preview message receiver and local chat server now share one strict catalogue sanitizer for action IDs, descriptions, optional schemas, duplicate detection and size/count limits. Malformed catalogues are rejected instead of being silently truncated/filtered. Runtime acceptance remains pending.

## Simulation action argument schema — v1.6.570

The active preview may register bounded JSON Schema-style argument metadata alongside an action. Jinky's proposal context includes that metadata; the preview rejects schema-invalid proposals and edited arguments before sending. This improves structured control but does not replace per-handler validation or explicit user approval. Automated and browser validation remain pending.

# Jinky / Jarvis — video feature crosswalk beyond the PDF

**Status:** Initial source-grounded requirements capture, 2026-12-31. This document supplements the twelve-prompt PDF; it does not replace it.

## Latest implementation update — v1.6.572 (2026-12-31)

- PDF Stage 7 / live simulation iteration has a source-level natural-language proposal path: the active preview's bounded registered-action catalogue is passed to local Jinky chat; Jinky can return a structured `jinky-action` block; the preview offers a review-only load into its JSON editor; explicit Send approved action remains mandatory.
- PDF Stage 8 now has an opt-in runtime-state persistence contract: simulations can register `window.PanelForgeJinky.registerStateAdapter(save, restore)`; users explicitly save a bounded JSON snapshot to the local shelf; reopening sends it to the registered restore callback after adapter discovery. Simulations without adapters remain HTML-only.
- v1.6.569–572 extend action registration with bounded object argument schemas, feed them to Jinky, reject invalid proposal/manual arguments before sending, harden schema registration and correct the injected bridge's JavaScript syntax. Stage 7/8 remain partially delivered pending automated validation and browser acceptance of natural-language control, save/reload/reopen/restore and state correctness.

## Source hierarchy and interpretation

- **Foundation:** the supplied PDF, *Build Jarvis with Claude Opus 5.6* (Zubair Trabzada / AI Workshop, December 2026), defines the twelve ordered build prompts and their explicit verification requirements.
- **Broader feature vision:** two companion videos are part of the original chat history: [Qwen 4, but it's JARVIS... it's insane](https://www.youtube.com/watch?v=mrgN2-IkTb0), the first video linked in the original request, and [I Gave JARVIS Opus 5.6 and Now It Can Simulate ANYTHING!](https://www.youtube.com/watch?v=qmP3M8hrPoU&t=16s), the later simulation-focused reference. Both demonstrate capabilities not fully specified in the PDF. The full source set and corrected requirements are recorded below.
- **Implementation base:** JinkyGen AI's existing Jinky architecture, local inference, local knowledge, task history, studio integrations and consent-gated Computer Use remain the starting point. The video does not authorise replacing local inference with a paid cloud model, adding credentials, or installing a new provider/dependency.
- **Evidence rule:** a feature shown in the video is a demonstrated product capability, not proof that JinkyGen AI already implements it. Each item below needs a source/code/test/runtime cross-check before it can be marked delivered.

## PDF foundation — retained as the ordered baseline

The PDF defines:
1. 3D knowledge galaxy and notes-grounded brain.
2. Two-way voice, speech interruption and wake-word behaviour.
3. Consistent butler persona and truthful model identity.
4. Persistent memory capture, live graph insertion and end-to-end preflight.
5. Isolated simulation window and control bridge.
6. Model-driven simulation generation with visible progress.
7. Voice-driven changes to a running simulation.
8. Persistent simulation shelf and reopen-without-rebuild.
9. Cinematic still/video generation.
10. 3D modelling bench with separate parts and fit tolerances.
11. Computer Use with visible progress, stop conditions and safety boundary.
12. Jigsaw puzzle solved through the real Computer Use loop.

The PDF's standing safety requirements remain: generated code executes outside the host page in an isolated window; the UI identifies the model that actually did the work; saved simulations reopen rather than being rebuilt; and Computer Use stops before final Send/Post/Publish/Pay/Buy/Order/Delete/Confirm actions.

**Stage 8 status (v1.6.563–565): partial source delivery.** The existing Jinky workspace has a browser-local Simulation shelf that saves HTML previews independently of conversation history and reopens them without model regeneration. It is bounded to 12 items, 500,000 HTML characters per artifact and 3,000,000 aggregate HTML characters. v1.6.565 adds an opt-in `registerStateAdapter(save, restore)` contract and a 12,000-character JSON snapshot stored with the shelf item; the preview discovers the adapter after load and supplies the saved state to its restore callback. Simulations without an adapter remain HTML-only. Automated and browser save/reload/restore acceptance remain outstanding.

## Additional capabilities demonstrated in the video

The companion video shows or describes the following beyond the PDF's explicit prompt-level requirements:

| ID | Additional demonstrated capability | What the demonstration establishes | JinkyGen AI audit status |
|---|---|---|---|
| VID-01 | Voice-directed model switching | The user asks JARVIS to switch its active brain from one model to another and receives confirmation. | **Implemented in source (v1.6.556) — explicit voice/typed commands select only an already-installed local GGUF model; Jinky must be stopped first. STT/device acceptance pending.** |
| VID-02 | Adjustable conversational character / humour | The assistant's response style or humour level is adjusted as a user-facing behaviour. | **Implemented & unit-tested (v1.6.575–576; `tests/jinky-response-style.test.ts` PASS).** Persisted Off / Subtle wit / Playful selector with bounded tone directives; browser/live-model acceptance pending. |
| VID-03 | Local simulation Q&A and iterative control | Live preview telemetry, session save/restore and explicit registered action commands are implemented in source with preview identity checks and bounded argument schemas. Existing previews must opt in; protocol/browser runtime acceptance remains pending. | Partial — bidirectional allowlisted command bridge now exists in source; generic arbitrary code control is intentionally not supported. |
| VID-04 | Camera as visual input / “eyes” | The video describes enabling a camera so JARVIS can see the user and an object being held up, then respond to that visual input. | **Partial — v1.6.560 adds user-initiated camera preview and still-frame capture with visible active state, stop and track cleanup. Frames use the existing local vision path; device/runtime acceptance and continuous video remain outstanding.** |
| VID-05 | User-shared screen as visual context | The video demonstrates sharing a screen/window and asking JARVIS to understand what is visible. | **Partial — v1.6.561 adds separate browser `getDisplayMedia` read-only screen/window snapshots to the existing local vision chat path.** No CUA control is invoked; continuous screen video and runtime acceptance remain outstanding. |
| VID-06 | Continuous conversational use while interacting with generated content | The demonstration combines spoken requests, visual exploration, spoken explanations and follow-up changes without treating the simulation as a one-shot output. | **Partial.** v1.6.559–565 connect opt-in telemetry, user-approved simulation actions, structured natural-language action proposals and opt-in session-state persistence. STT user-machine acceptance, continuous voice interaction and end-to-end browser runtime verification remain outstanding. |

### Video evidence notes

The timestamped video summary supports these observations:
- Model switch and persona adjustment are shown/described around 02:16–02:52.
- Interactive solar-system exploration and a question about Saturn's rings are shown around 03:34–04:38.
- Questions about black-hole lensing and a star's disruption are shown around 05:34–06:32.
- A tornado explanation and a galaxy-collision explanation are shown around 07:09–08:55.
- The distinction between interactive simulations and separately generated, non-interactive films is discussed around 09:40–10:24.
- The volcano example demonstrates a complete generate → inspect → adjust variables → ask follow-up questions loop around 11:04–15:30.
- The presenter describes always-on voice recognition and notes the risk of accidental activation; the demonstration instead uses an explicit input control around 16:47.
- Camera interaction and shared-screen capability are described around 22:40–23:11.

The video is a product demonstration. Its reported timings, simulation values and success examples are not independent scientific, engineering or reliability validation. In particular, do not treat generated simulation explanations as scientifically verified without checking their equations, units and source assumptions.

## Integration constraints and design interpretation

- Keep JinkyGen AI's local inference as the default brain. A model-switching capability, if present, must operate only over already configured and approved local models unless the user separately approves a provider, credentials and costs.
- Preserve the existing CUA permission and emergency-stop boundary. Read-only screen understanding must be a distinct operation from mouse/keyboard control; neither should start invisibly.
- Camera access must be explicit, visibly active, stoppable, local-first where supported, and must not silently record or retain frames.
- Simulation Q&A must be grounded in the actual active project and its live control/state data. If that data is unavailable, Jinky must say so rather than inventing an explanation of unseen content.
- Persona adjustment must change presentation, not override truthfulness, safety, user approvals or capability limits.
- Interactive simulation and generated film are separate artifact types. A rendered film cannot stand in for an editable/interactive simulation.
- Do not duplicate existing JinkyGen AI studios or introduce a parallel assistant architecture. Reuse registered capabilities and project/asset history.

## Required audit sequence

1. Complete the PDF prompt-by-prompt source/test/runtime crosswalk; keep STT acceptance pending until a real spoken phrase reaches Jinky.
2. Audit VID-01 and VID-02 against existing model-selection and persona controls; record exact code paths and test coverage.
3. Audit VID-03 and VID-06 by tracing active simulation identity/state into follow-up chat and voice turns.
4. Audit VID-04 for live camera capture, permission, visible status, stop, frame handling and retention.
5. Audit VID-05 separately for read-only screen understanding versus consented computer control.
6. For every gap, propose the smallest reuse-first implementation and validation plan. Do not start provider/model/dependency changes without approval.

## Current repository checkpoint

- Repository: `Whippet-UK/JinkyGen-AI`
- Branch: `main`
- Main head at audit start: `fbb9d5ac70ad42aa92372602cc3df3e83c176eb0`
- This document is an initial requirements capture only. No application source, model, dependency, provider, credential or runtime configuration is changed by this document.
- The Windows GitHub Actions run for that head completed **failed** before TypeScript/build validation: three Python voice-generator unit tests errored because `numpy` was not installed in the test environment. This is a CI setup/test prerequisite issue, not evidence of a Jinky runtime regression. Track and resolve it before treating that head as CI-validated.


## Initial JinkyGen AI source audit — 2026-12-31 (after v1.6.549)

This is a targeted source review, not runtime acceptance. It checks the existing implementation against the six additional video requirements.

| ID | Source evidence found | Updated finding |
|---|---|---|
| VID-01 | `src/components/jinky/JinkyServiceWorkspace.tsx` has a local GGUF dropdown and `selectModel()` posts to `/api/jinky/model`. The selector is disabled while the local server is running/ready; the UI instructs the user to stop Jinky before switching. | **Partial — manual local-model selection exists; voice-directed switching is not evidenced.** No paid/cloud provider switching is authorised. |
| VID-02 | The same workspace exposes **Response Style (Tone Only)**, including Safe Direct and Step-by-step. Its own help text says tone/structure only and cannot bypass safety or approvals. | **Partial — bounded response-style profiles exist; a user-adjustable humour/personality control matching the video is not evidenced.** |
| VID-03 | v1.6.559 injects `window.PanelForgeJinky.reportState(snapshot)` into the sandboxed preview; `JinkyCodePreviewPanel` accepts messages only from the active iframe and preview nonce; `JinkyServiceWorkspace` attaches the latest snapshot to the next chat request; `server.ts` bounds it to 12,000 JSON characters and frames it as untrusted runtime evidence. | **Partial — source implementation delivered.** Existing previews must opt in; no generic introspection or command/adjustment bridge yet; runtime acceptance pending. |
| VID-04 | The chat path supports explicitly attached image files with a compatible local vision projector. The inspected Jinky workspace has photo attachment support; no live webcam/camera capture lifecycle was found in the reviewed files. | **Not evidenced as live camera input.** Image attachments are not a camera feed. Audit the full UI/runtime before concluding there is no other camera path. |
| VID-05 | `server/services/jinky-cua-services.ts` retains its local-only confirmed CUA path. Separately, v1.6.561 adds `getDisplayMedia` directly in the Jinky composer, a read-only visible stream, explicit still capture and Stop handling; the still is attached to the existing local vision route. | **Partial — read-only screen snapshots implemented in source.** No mouse/keyboard control; continuous video and browser runtime acceptance pending. |
| VID-06 | Local TTS queue and Faster-Whisper STT plumbing exist, but live STT remains unaccepted; simulation context is not shown flowing through the voice/chat loop. | **Not yet evidenced end-to-end.** Requires STT runtime acceptance plus live simulation context/state integration. |

### Source references reviewed
- [Local model selector and model switch handler](https://github.com/Whippet-UK/JinkyGen-AI/blob/main/src/components/jinky/JinkyServiceWorkspace.tsx#L1640-L1680) and [selector UI](https://github.com/Whippet-UK/JinkyGen-AI/blob/main/src/components/jinky/JinkyServiceWorkspace.tsx#L3450-L3520).
- [Response Style (Tone Only) UI](https://github.com/Whippet-UK/JinkyGen-AI/blob/main/src/components/jinky/JinkyServiceWorkspace.tsx#L4810-L4845).
- [Local vision summary passed to Image Studio](https://github.com/Whippet-UK/JinkyGen-AI/blob/main/server.ts#L5150-L5185) and [attached-image handling in chat](https://github.com/Whippet-UK/JinkyGen-AI/blob/main/server.ts#L3325-L3370).
- [Consent-gated local Computer Use session](https://github.com/Whippet-UK/JinkyGen-AI/blob/main/server/services/jinky-cua-services.ts).

### Audit conclusion
The source review finds useful partial foundations for model selection, response style, image vision and screen capture, but it does **not** establish parity with the video's voice-directed model switching, humour/personality adjustment, active-simulation Q&A, live camera eyes, read-only screen sharing or continuous simulation conversation. These remain targeted audit/acceptance items. No application source changed in this audit.


## Corrected source set and expanded video requirements — 2026-12-31

The newly committed `Build-Jarvis.txt` chat history establishes that **two distinct companion videos** were part of the original conversation. The previous version of this crosswalk treated only the simulation-focused video as the broader video source. That was incomplete. Both videos now belong to the requirements set:

1. **Local personal-assistant demonstration:** [Qwen 4, but it's JARVIS... it's insane](https://www.youtube.com/watch?v=mrgN2-IkTb0). This was the first video linked in the original request. Its published description and chapter list demonstrate local model switching by voice, Google Calendar, client-invoice/document creation, browser/desktop work in Meta Ads Manager, camera-based object understanding and second-brain file retrieval, with Google Drive and Telegram mentioned as connected tools. The transcript in `Build-Jarvis.txt` also records Gmail/Canva as examples of connected tools.
2. **Simulation-focused demonstration:** [I Gave JARVIS Opus 5.6 and Now It Can Simulate ANYTHING!](https://www.youtube.com/watch?v=qmP3M8hrPoU&t=16s). This is the later video linked alongside the twelve-prompt PDF. Its simulation, conversational iteration, saved work and creative demonstration requirements are represented by VID-01–VID-06 above.

The first video is the missing source that must not be overlooked. The requirements below extend the existing table rather than replacing the simulation requirements.

### Additional requirements from the original local-assistant video

| ID | Capability | Demonstrated outcome / acceptance target | JinkyGen AI audit status |
|---|---|---|---|
| VID-07 | Voice-directed local brain switching | Change between already-installed local models by natural-language voice command. Keep Jinky's identity, active conversation, memory, tool permissions and task state; confirm the model actually loaded. | Implemented in source (v1.6.587). The voice command pauses capture, stops the managed runtime, selects an installed GGUF, restarts and verifies readiness, then restarts the local voice sidecar. Conversation UI state is retained; runtime acceptance remains pending. |
| VID-08 | Real calendar workflows | Retrieve the user's authorised calendar information conversationally; event creation/changes should use connected authenticated tools and the existing approval model. | **Not yet audited against current connected-tool registry and runtime.** Existing natural-language calendar routing was added in recent mainline work; that alone does not prove a working authenticated calendar connector or read/write acceptance. |
| VID-09 | Document and invoice production | Find authorised customer/project records and existing templates, create a real editable invoice/document in the approved destination, validate its contents and return the actual file/link. Never invent customer data, prices, dates or payment terms; require confirmation for consequential external delivery. | **Implemented & unit-tested locally (v1.6.589–593; `tests/jinky-docx-generator.test.ts` PASS).** Multi-line editable DOCX generator with tax presets, sequential numbering, strict dates, currency allowlist, and templates. Live Word/LibreOffice rendering and external delivery remain pending. |
| VID-10 | Browser/desktop task execution in real applications | Understand the visible application, complete a multi-step workflow such as preparing an advertising campaign, detect and correct a configuration error, show progress and stop at the agreed draft/review boundary. | **Partial foundation.** Consent-gated CUA, screen capture, task history and approvals exist. A real Windows workflow with reliable visual grounding, interruption and verification remains to be accepted. Never publish or spend without explicit final approval. |
| VID-11 | Live camera visual input | User explicitly enables a camera, shows an object and asks Jinky to describe/identify it; she communicates uncertainty and can be stopped immediately. | **Implemented in source (v1.6.560, v1.6.578, v1.6.580).** Explicit user-initiated camera preview, still snapshot, Cancel pending request, and track cleanup wired into the local vision route. Continuous video & physical device acceptance pending. |
| VID-12 | Second-brain file and folder recall | Search authorised local files/folders, retrieve the correct source material, cite or open the evidence, and use it in the current conversation and relevant task. The visible knowledge representation should reflect the user's curated scope. | **Implemented & unit-tested (v1.6.592–594; `tests/jinky-second-brain.test.ts` PASS).** 3D holographic folders/glass cards with paginated pop-up rows × columns grid, Force/Tree/Size modes, content search, Markdown/media preview, bookmarks, and recent/changed tracking. Browser visual check pending. |
| VID-13 | Connected personal and work tools | Use authenticated, user-authorised tools such as Calendar, Drive, Gmail, Telegram and other configured services; choose the right tool, map results into a task and verify the result. | **Not yet audited as a complete set.** Existing MCP adapters and natural-language routing (fixed in v1.6.594; `tests/jinky-direct-job-routing.test.ts` PASS) do not prove each named provider is connected, permitted and tested. Only expose providers actually configured by the user; no invented connection or credential. |
| VID-14 | Hardware-aware local model choice | Inspect actual RAM/VRAM/GPU and inference compatibility, discover installed models, explain quantisation/context trade-offs and recommend only models that fit. | **Implemented & unit-tested (v1.6.595; `tests/jinky-model-fit.test.ts` PASS).** 10s-cached read-only `nvidia-smi` VRAM + `os.totalmem()` probe wired into `/api/jinky/status` and the Local GGUF Model Selector with fit badges and quantisation trade-off explanations. Windows GPU visual check pending. |

### User decisions recovered from the chat history

These are explicit scope decisions, not assumptions:

- The assistant is **Jinky** (she/her). “Jarvis” is the inspiration/reference, not a second assistant, product name or mode.
- The feature must be integrated into the Jinky that already exists throughout JinkyGen AI. It is not a new standalone application or a second assistant panel competing with her current systems.
- Use the user's existing local models. The history names Qwen 3.5, Gemma 4 and other already-installed models; the Qwen 4 model in the demonstration is not a request to download or replace the user's models.
- Keep local inference as the default. No Claude/Anthropic dependency, mandatory paid API, silent cloud fallback, new credentials or model download.
- The 3D work is **game asset creation for Blender and Unreal Engine 5.9**: props, characters, weapons, vehicles, buildings, environments, procedural meshes, materials, UVs, rigging/animation, optimisation and a usable game-ready handoff. CAD, engineering-fit modelling and 3D printing are explicitly out of scope.
- Existing JinkyGen AI studios, project history, asset provenance, task orchestrator, capability registry, approvals, resource scheduler and action feed must be reused and upgraded where needed; a visible feature or registered capability is not proof of an executable end-to-end workflow.
- The user's requested working style is substantial, connected implementation batches (ideally several areas together), not repeated tiny changes or progress summaries. The sole active build objective is completing and wiring up Jinky's expanded Jarvis-style capabilities; do not drift into unrelated JinkyGen AI maintenance or reopen unrelated completed phases.

### Historical implementation record in Build-Jarvis.txt

The uploaded chat-history file is a 193 KB, 5,700+ line chronological record. It documents substantial work already completed and must be used alongside current source and Git history to avoid redoing it. Notable recorded deliveries include:
- v1.6.456 shared Jinky operating contract and subsequent Computer Use, knowledge and CUA improvements.
- v1.6.462 relationship map; v1.6.463 curated persistent memory; v1.6.464 knowledge storage hardening; v1.6.465–468 Office extraction/security/evidence work; v1.6.469–473 graph, evidence, retrieval and embedding-cache improvements.
- v1.6.474 onward: Blender-to-Unreal 5.9 asset handoff and extensive iterative exporter/importer validation, including static meshes, collision options, skeletal export/import, animation metadata, rig structure, optimisation and geometry/shading diagnostics. The history explicitly says this was not yet a complete automated character/animation pipeline at those checkpoints.
- v1.6.479–504: voice cancellation/queue/resource handling, local knowledge retrieval/indexing/privacy, document extraction and related regression coverage.
- v1.6.505: live NVIDIA GPU/VRAM reporting.
- Later continuation records v1.6.511–517: shared typed/voice knowledge enrichment, model-selection integrity, knowledge/conversation separation, retrieved-document safety, CUA polling reliability, model/voice status consistency and workspace request ordering.
- Subsequent repository history (outside the uploaded transcript's earlier checkpoint) includes the v1.6.547 Whisper model download repair and the v1.6.548–551 documentation/CI work. These newer commits must be checked in current Git history; do not treat the chat file's last recorded version as today's repository head.

**Important:** The chat history contains both earlier assistant assessments and later corrections. Treat statements such as “implemented” as historical claims to verify against current source, tests, current branch and real runtime. A commit or UI control alone is not end-to-end acceptance.


## v1.6.559 source update — simulation context bridge

VID-03 is now partially implemented in source: live previews can publish structured runtime state to Jinky's next chat turn through the sandbox bridge. This is not full simulation parity: existing previews must opt in, and the parent cannot yet issue controlled changes to the running simulation. VID-06 is correspondingly partial; speech-to-text acceptance and bidirectional simulation control remain outstanding. No runtime acceptance is claimed.


## v1.6.560 source update — explicit camera snapshots

VID-04 now has a user-consented camera snapshot path in the Jinky composer. It is not always-on: the user starts the camera, sees the live preview/indicator, captures a still and submits it through the existing local vision route. Runtime acceptance and continuous video understanding remain open.


## v1.6.561 source update — read-only screen sharing

VID-05 now has a separate browser permission-based screen/window snapshot path in Jinky. It is intentionally read-only and does not invoke Computer Use. Continuous shared-screen video analysis and runtime acceptance remain outstanding.


## v1.6.587 source update — voice-directed local model switching

VID-07 now has a complete source-level switch lifecycle using only installed GGUF models. It pauses microphone capture, stops and verifies the PanelForge-managed runtime, selects the uniquely matched model, restarts and waits for ready status, then restarts the local voice sidecar before resuming capture. The conversation remains in the existing Jinky workspace. Test execution and local runtime acceptance remain pending.


## v1.6.592 source update — invoice validation

Invoice generation now validates strict calendar dates, enforces due-date ordering and applies generator-level metadata length limits, with regression coverage. This hardens VID-09 document creation but does not complete invoice templates, tax compliance or delivery. Tests/build and Office rendering remain pending.


## v1.6.593 source update — invoice validation correction

Follow-up review corrected the ISO date matcher added in v1.6.592 and added positive valid-date regression coverage. Invoice generation now also rejects unsupported currency codes outside GBP/USD/EUR/AUD/CAD. Source-level change only; tests/build and Office rendering remain unverified.
