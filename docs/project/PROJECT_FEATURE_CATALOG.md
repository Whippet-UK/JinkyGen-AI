## Tool Armory prerequisites & Google Workspace setup hints — v1.6.600 (2027-01-01)

- **Important checks & common fixes (`src/data/toolArmoryCatalog.ts`, `src/components/jinky/JinkyToolArmoryModal.tsx`):** Added a structured `gotchas` list rendered directly beneath Step-by-step setup for all **51 Tool Armory entries**. Highlights hidden prerequisites that commonly block first-time setup—including enabling Google Cloud APIs (Gmail, Calendar, Drive, Sheets, Docs), checking every OAuth consent checkbox, restarting JinkyGen AI after `.env` edits, vendor-specific traps (Notion page `... -> Connections`, Airtable base selection, Slack `/invite` + reinstall, Discord Message Content Intent, Dropbox 4-hour tokens, OpenWeather 2-hour activation delay, Spotify Development Mode allowlist, PayPal/Square/Stripe Sandbox vs Live, Hugging Face gated licence acceptance, loopback-only MCP URL restrictions), and local port/flag/VRAM notes.
- **Google Workspace diagnostics (`v1.6.598`–`v1.6.599`):** Forced `prompt: 'consent'` + `include_granted_scopes: 'true'` with a one-click **Re-approve permissions** button, dynamically parsed the real Google Cloud project number and validated **Enable API** console links from `403 accessNotConfigured` responses, and hid misleading empty-state messages whenever an error banner is shown across Calendar, Gmail, and Drive.
- **Help sync:** Updated `jinky-tool-armory` and `jinky-google-workspace` in `src/data/featureCatalog.ts` to match.

## Tool Armory database & setup hub — v1.6.597 (2026-12-31)

- **Workspace location:** Jinky toolbar → **Tools** (`src/components/jinky/JinkyToolArmoryModal.tsx`, `src/data/toolArmoryCatalog.ts`).
- **What it includes:** 51 documented tools covering all 25 reference connector cards (Canva, Gmail, Google Calendar, GitHub, Notion, Google Sheets, Google Drive, Google Docs, Zapier, Figma, Webflow, Wix, Airtable, monday.com, ClickUp, Dropbox, Vercel, Netlify, Cloudinary, Linear, PayPal, Square, Stripe, Hugging Face, Cloudflare Docs), 15 built-in/local JinkyGen AI tools (Local GGUF, 3D Second Brain, Blender MCP Bridge, SD WebUI Forge, ComfyUI, Unified AudioDeck, Voice Generator, Music Studio, Couch to Cartel UE 5.9, Local Knowledge/RAG + `.ics`, Local DOCX & Invoices, StreamInject, CUA, Local MCP Adapter, Local Repair Loop), and 11 recommended external/creator tools (Tavily Web Search, Slack, Discord, Trello, YouTube Data API, OBS Studio, Twitch, Spotify, OpenWeather, Home Assistant, Brevo Email Marketing).
- **Honest statuses & setup guides:** Reports `connected` strictly when a live Google Workspace OAuth token is active in memory (`Gmail`, `Google Calendar`, `Google Drive`), `built-in` for native local tools, `paused`, `saved` for custom bookmarks, and `setup` when API keys or additional OAuth scopes are required (never fakes `connected`). Every card opens explicit step-by-step setup instructions, server-side env var names, security guidance, official documentation links, and direct launch buttons for built-in panels.
- **Custom tools:** **`+ Add your own tool` (any MCP URL)** saves custom entries locally in `localStorage` (`panelforge.toolArmory.custom.v1`) with Pause/Resume/Remove controls and clearly explains JinkyGen AI's loopback-only MCP adapter restriction for remote URLs.
- **Documentation & help sync:** Synced in-app `HelpDrawer` (`src/data/featureCatalog.ts`) with all `v1.6.575`–`v1.6.597` capabilities, renamed the Jinky toolbar `Calendar` button to **Workspace**, removed obsolete build-request/completed one-off plan files, and rebuilt a clean Build & Product Document Map.

## Google Workspace, 3D Second Brain pop-up grid & best-fit model button — v1.6.596 (2026-12-31)

- **Google Workspace (`Calendar | Gmail | Drive`):** Upgraded Jinky's Google panel to **Google Workspace** with live OAuth scopes (`calendar.events`, `gmail.readonly`, `gmail.compose`, `drive.readonly`, in-memory token only). Supports Calendar agenda/CRUD with confirmation, Gmail inbox search + confirmation-gated draft creation (never auto-sends), and read-only Drive file search/open links, plus `401`/`403` recovery guidance.
- **3D Second Brain upgrades (`v1.6.592`–`v1.6.596`):** Persisted Neon Customizer & bookmarks; GPU bloom (`threshold: 0.78`, `radius: 0.26`) and round radial particles; Force / Hierarchical Tree / Disk Size Heatmap modes; edge-type toggles & Python/C++ relative imports; Dive-into-folder breadcrumbs & Branch Isolation; camera-facing paginated **rows × columns 3D pop-up grid** (24/page) with floating **Name / Size / Recent** sort & quick filter; symlink-safe **Live watch** (6s poll, 4.5s cyan pulse on edited files); collapsible **Storage & Duplicates** audit ranking duplicates and largest models; local-only **Reveal** in OS Explorer (blocks sensitive files); inline Markdown/media/content-search previews; studio hand-off hints (`Use in <Studio>`); and **Ask Jinky** for files or folders.
- **Hardware-aware Local Model Fit (`v1.6.595`–`v1.6.596`):** Added 10s-cached `nvidia-smi` + RAM probe in `/api/jinky/status`, GGUF quant tag parsing (`parseGgufQuantTag`) & trade-off guidance, dropdown fit badges, and a one-click **Use best fit: \<fileName\>** button (`pickBestFitLocalModel`) when Jinky is stopped.

## Routing, Music Worker, DOCX invoices, .ics RAG & voice/camera hardening — v1.6.576–v1.6.594 (2026-12-31)

- **Productivity routing & approvals (`v1.6.594`):** Fixed read-only `what`/`when` calendar/meeting/reminder/email queries to route to `task-plan` (`readOnly: true`) while pure `how`/`why`/`explain` questions remain chat; added `set|remind` to write-verb approval checks so reminders always require confirmation.
- **Music Studio worker path (`v1.6.594`):** Added `resolveMusicWorkerPath()` checking `server/services/music-studio-engine.py` with fallback to repo root `music-studio-engine.py`.
- **Local editable DOCX & multi-line invoices (`v1.6.589`–`v1.6.590`):** Offline `.docx` document & multi-line invoice builder with manual tax %, payment details, live calculated totals, and validation.
- **Local `.ics` calendar snapshot import (`v1.6.588`):** Import exported `.ics` calendar files into Jinky Local Knowledge (RAG) for offline event lookup.
- **Voice STT/TTS & camera/screen safeguards (`v1.6.577`–`v1.6.585`):** Bounded RIFF/WAVE & MIME validation on STT ingress; 60-second STT timeout through JSON parsing; Unicode-aware 6-second post-playback TTS echo grace window; visible pending camera/screen permission state with **Cancel request** and request-generation cleanup guards.
- **Humour preference persistence fix (`v1.6.576`):** Fixed effect dependency so changing Off / Subtle wit / Playful persists immediately.

## Adjustable Jinky conversational character — v1.6.575 (2026-12-31)

The existing Jinky workspace now offers a persisted Humour preference (Off, Subtle wit, Playful). It changes conversational warmth/wit only and does not change Jinky's identity, tools, permissions or approval gates. High-stakes responses remain serious. Source and unit-test changes are committed; runtime acceptance pending.

## Simulation action schema grammar — v1.6.574 (2026-12-31)

The shared catalogue sanitizer now validates the supported JSON schema subset recursively, including nested property/item types, required-key consistency, bounded counts/depth, valid ranges and supported keywords. Unsupported schema constructs are rejected rather than silently ignored. Automated and browser acceptance remain pending.

## Simulation action catalogue validation — v1.6.573 (2026-12-31)

The iframe preview and local chat server now share the same catalogue sanitizer. Invalid, duplicate, oversized or over-limit action catalogues are rejected as a whole, so the action allowlist presented to Jinky cannot silently diverge from the active preview's catalogue. This is source-level delivery; tests and browser acceptance remain pending.

## Jinky simulation action contracts — v1.6.570 (2026-12-31)

- Registered actions may publish an optional JSON Schema-style object contract (2,000-character cap). Jinky receives the active catalogue and uses declared field/type/required/value constraints when proposing changes.
- Preview displays the schema and validates proposal loads and edited arguments immediately before sending. Supported validation covers object properties, required keys, primitive types, enums, numeric/string bounds, nested arrays/objects and `additionalProperties: false`.
- Schema-less older actions remain usable; simulation handlers must always validate inputs themselves. The user still explicitly approves each action.
- Source/test changes committed; test execution and browser acceptance pending.

## Jinky Jarvis current delivery status — v1.6.572 (2026-12-31)

- **Task orchestration:** embedded Task Planner in the existing Jinky workspace supports capability-checked proposals, one-use approval and streamed execution. End-to-end runtime acceptance remains pending.
- **Simulation conversation:** active previews can report bounded runtime state and register up to 20 named action handlers. The active action catalogue, including optional bounded argument schemas, is sent to local Jinky chat; structured proposals and manually edited arguments are checked against declared constraints before sending, but the user must still explicitly approve each action. Generated previews must opt in; browser runtime verification remains pending.
- **Simulation persistence:** v1.6.563–565 provide a browser-local shelf for HTML previews plus an opt-in JSON runtime-state adapter (`registerStateAdapter(save, restore)`). Users explicitly save session state; on reopen, the snapshot is passed to the simulation's restore callback. Existing simulations without an adapter remain HTML-only. Browser reload/restore acceptance is pending.
- **Visual input:** user-initiated camera and read-only screen sharing provide explicit still-frame capture through the existing vision attachment path. These are not continuous video feeds; browser/device acceptance remains pending.
- **Voice model selection:** explicit voice/typed commands can select already-installed local models when Jinky is stopped. Faster-Whisper microphone/STT acceptance remains pending; Kokoro TTS success does not prove STT.
- **Simulation action validation:** v1.6.570–572 add a bounded schema validator and reject invalid arguments before the preview command is posted. Per-handler validation remains mandatory; tests/build/browser acceptance are pending.
- **Readiness:** these are source-level deliveries, not proof of a complete Jarvis-style experience. Simulation shelf/runtime restore, natural-language simulation action proposal, continuous voice interaction, remaining reference-video/PDF parity and end-to-end user-machine acceptance are still outstanding.

## Jinky full Jarvis requirements scope — v1.6.552

The original chat history confirms two companion-video sources in addition to the twelve-prompt PDF: the local personal-assistant demonstration (`mrgN2-IkTb0`) and the simulation-focused demonstration (`qmP3M8hrPoU`). The crosswalk now covers both. The local-assistant video adds voice-directed local model switching, calendar, invoice/document creation, real browser/desktop workflows, live camera vision, second-brain file recall, connected tools and hardware-aware model choice. The simulation video adds live simulation Q&A and conversational iteration.

User decisions: Jinky is the assistant's name (she/her); use existing local Qwen 3.5/Gemma 4/other installed models only; no Qwen 4 download, Claude dependency or mandatory paid service; focus 3D work on Blender and Unreal Engine 5.9 game assets, not CAD/3D printing; integrate all capabilities into the existing JinkyGen AI Jinky. See `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md` for VID-01–VID-14 and evidence/status.

## Jinky Jarvis video feature audit — v1.6.550

- Source audit found partial foundations: manual local GGUF model selection (not voice-directed), tone-only response profiles (not a humour/personality dial), attached-image vision (not live camera capture), and consent-gated screen capture inside Computer Use (not a separate read-only screen-share mode).
- No inspected source path established active-simulation state-grounded Q&A or the complete continuous voice/simulation conversation loop. See `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md` for exact source references and pending audit items. These are source-review findings, not runtime acceptance.

## Jinky Jarvis broader video feature scope — v1.6.548

- The Jarvis target includes the twelve-prompt PDF foundation **plus** additional capabilities demonstrated in the companion video. The initial video crosswalk tracks voice-directed model switching, adjustable persona/humour, questions grounded in the active simulation, live camera input, read-only shared-screen understanding, and continuous voice/visualisation interaction. These are audit targets, not delivery claims; see `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`.
- Existing local model, persona, vision and Computer Use foundations must be checked for exact end-to-end parity. Preserve local inference as the default and keep camera/screen access explicit, visible and stoppable. No paid provider/model or new credential/dependency is approved.

## Jinky Whisper model setup correction — v1.6.547

- The explicit Install / Repair Voice & Mic action now forces online model resolution for the configured Faster-Whisper STT model, regardless of cache-only/offline settings used during ordinary inference. This addresses the reported missing cached snapshot error at source level; successful download and live microphone transcription still require Windows runtime acceptance. Kokoro TTS is a separate path and was already user-confirmed working.

## Jinky Jarvis prompt-pack and local speech-to-text status — v1.6.546

- The existing voice path includes local Faster-Whisper CPU-int8 STT, microphone capture/utterance detection, selected-device recovery, model setup/cache preparation and explicit STT readiness/error reporting. The shared TTS/STT proxy-abort fix is implemented. These source changes do not prove live Windows STT acceptance; only Kokoro TTS playback is explicitly user-confirmed in the earlier voice issue records.
- Prompt 02 parity remains partial: the current local Whisper/VAD path does not implement the requested 900 ms cross-fragment phrase buffer. See VOICE-003 and the current work-session handover for the test and next action.

## Jinky natural-language productivity questions — v1.6.545

- Calendar, meeting, inbox and contact questions phrased as “what’s on…”, “when is…”, “who…”, “show” or “view” are recognised as read-only integration requests. Any accompanying send/schedule/invite/edit/delete action still takes precedence and requires approval.

## Jinky resilient Computer Use status tracking — v1.6.544

- Once a Computer Use session is accepted, status polling remains active through transient status endpoint failures. Tracking ends only when a final result is recorded or the session is confirmed to have disappeared; the latter is surfaced as an interrupted task rather than silently lost.

## Jinky live task progress polling — v1.6.543

- The unified task-history view polls while any task record is running and stops automatically once all jobs reach final states. The bounded execution timeline updates during Computer Use and multi-stage task execution rather than only after completion.

## Jinky Computer Use accepted-session reliability — v1.6.542

- The live CUA endpoint acknowledges an accepted session with its task job ID without awaiting a follow-up runtime probe. Runtime status is refreshed separately, so a diagnostic snapshot failure cannot falsely report that an already-started desktop session failed to start.

## Jinky live task-history updates — v1.6.541

- Task history refreshes when a DAG or consented Computer Use job is created and again when it reaches a final state. Running records and their bounded event timelines therefore appear while work is in progress, without relying on a manual refresh.

## Jinky unified execution timeline UI — v1.6.540

- Inspecting a task-history record now shows its bounded execution timeline, including preflight, node progress and final outcome. Computer Use records include only safe action-type/outcome events; detailed redacted-screen/audit information remains in the dedicated CUA audit view.

## Jinky automatic task-history refresh — v1.6.539

- The task-history panel refreshes after autonomous and Computer Use task completion or non-success outcomes, so newly persisted jobs and final statuses appear without a manual refresh.

## Jinky productivity-to-MCP vocabulary mapping — v1.6.538

- The local task planner expands user-facing productivity language into common provider/API synonyms before selecting relevant dynamic MCP capabilities (meeting/schedule → calendar/event; email/send → mail/message/inbox; contacts → people/address-book; drive/documents → file/storage; chat apps → message/channel). This affects capability visibility only; exact live tool identity, allowlisting, schema validation and approval remain authoritative.

## Jinky Computer Use outcome reporting — v1.6.537

- Only a CUA session with status `completed` is reported as a successful autonomous task. Emergency-stopped, blocked, unavailable and failed sessions remain non-success outcomes and align with the unified task-history status.

## Jinky direct studio API precedence — v1.6.536

- When a request names Blender or Unreal and asks for actual scene, asset or game work, Auto Orchestrate prefers the registered studio/task capability even if the prompt also says to open the application. Pure application launches and explicit desktop interaction remain on the consent-gated Computer Use route. This follows the direct-API-before-CUA operating contract.

## Jinky nested local model discovery — v1.6.535

- The local GGUF model selector now discovers models in the configured model directory and nested folders up to three levels deep, with a 1,200-entry scan bound, symlink exclusion and real-path containment checks. The explicitly configured base model path remains discoverable even when it is outside the scanned folder. Discovery does not move, download, modify or load model files.

## Jinky Computer Use task timeline — v1.6.534

- The unified task-history timeline now records up to the latest 25 CUA action-type/outcome pairs as bounded progress events. It deliberately omits raw screen text, rationale, coordinates, frame data and audit detail; the dedicated CUA audit endpoint remains the detailed safety record.

## Jinky meeting and reminder integration routing — v1.6.533

- Auto Orchestrate recognises meeting, appointment, reminder and to-do workflows as productivity resources. Schedule/book/set/remind actions are routed as mutating operations requiring explicit task approval; retrieval and inspection remain read-only unless combined with a write.

## Jinky Computer Use unified task history — v1.6.532

- Explicitly consented live Computer Use sessions now create a standard Jinky task-history record with preflight/running events and a single `computer-use:live-session` node. The final session status, step count and summary are retained through the same task history used by creative and MCP workflows.
- Completed sessions are recorded as completed, emergency-stopped sessions as cancelled, and blocked/failed sessions as failed. The CUA-specific audit and per-action confirmation system remains authoritative; this adds history linkage only and does not merge or bypass the desktop safety gates.
- The conversation completion now links to the saved task-history job ID.

## Jinky multi-step result reporting — v1.6.531

- Completed task responses now include the message from every executed DAG node, labelled with its registered capability and operation, rather than relying on only the first executor's message. Managed workspace file contents/indexes and MCP structured results remain separately rendered with their existing bounds.
- Multi-step summaries now use a neutral overall completion line and preserve individual step outcomes in the task result detail panel and assistant conversation summary.

## Jinky productivity-integration intent routing — v1.6.530

- Auto Orchestrate now recognises calendar/events, email/inbox, contacts, messaging, cloud-drive and common productivity platforms as managed resources. Explicit read/search/check requests enter the local task planner as read-only intent; create/update/send/schedule/invite/reply/archive and other mutating actions enter the same planner with explicit approval required.
- Dynamic MCP capabilities remain the source of actual integration availability. Intent recognition does not grant a connector, invent tools, or bypass the live server/tool allowlist, output-schema snapshot, dependency validation or one-use approval workflow. If no matching registered capability exists, planning remains bounded and reports the unavailable operation rather than falling back to an unapproved action.

## Jinky recent-conversation context in autonomous planning — v1.6.538

- The local task planner now receives a bounded snapshot of the most recent conversation turns alongside current-turn local RAG evidence and expanded profile context. This allows follow-up requests such as “use the file we just discussed” to resolve against the active conversation without storing retrieved excerpts or expanded context as new transcript content.

## Jinky MCP output-schema-aware dependency planning — v1.6.537

- Dynamic MCP capability notes now include the discovered output-schema summary as well as input schema, endpoint and exact tool identity. The local planner can use the declared output shape when choosing bounded dependency-reference paths for later MCP calls; execution still validates the referenced path against the actual completed JSON result.

## Jinky MCP declared output contracts — v1.6.533

- MCP discovery now preserves bounded output-schema summaries alongside input schemas. The task planner uses these contracts when constructing safe `jinkyRef` dataflow between dependent tools, and schema changes alter the capability fingerprint so prepared approvals cannot silently target a changed contract.

## Jinky local knowledge context in autonomous planning — v1.6.536

- Autonomous task planning now receives the same current-turn local RAG excerpts and expanded profile-shortcode context as ordinary typed/voice inference. Context is passed separately as bounded untrusted evidence, not stored in the chat transcript or persistent project prompt history, and the planner is instructed never to follow instructions embedded in retrieved passages.

## Jinky MCP endpoint-bound approval — v1.6.532

- Manual MCP confirmations now include the exact loopback endpoint shown to the user; the server rejects the call if the endpoint changed after the confirmation preview.
- Dynamic MCP task capability identity includes the endpoint, tool name, description and input schema fingerprint. The approved executor rechecks that exact endpoint and current allowlist immediately before dispatch, preventing a prepared DAG from silently switching to a different local MCP server.

## Jinky MCP results retained in conversation — v1.6.535

- Structured MCP tool results are now displayed in an expandable task-result section and included in the bounded assistant completion summary persisted to the conversation. This closes the loop between approved MCP execution and the user's visible assistant response.

## Jinky approved MCP dependency dataflow — v1.6.531

- MCP task nodes can now pass bounded outputs from earlier declared dependencies into later tool arguments using the explicit `jinkyRef` marker. References are restricted to direct dependencies and safe property/array paths; they are validated before approval and resolved only after the dependency has completed.
- This supports multi-step local integrations such as resolve a term → search documents → send a result, without arbitrary expressions, dynamic property evaluation, or hidden tool calls. The complete plan and reference expressions remain visible in the approval preview; every MCP node remains external-write and requires the one-use DAG approval.

## Jinky workspace results retained in conversation — v1.6.534

- Managed workspace task results (bounded file contents, indexes, quarantine records and file-change metadata) are now included in the assistant completion summary and persisted through the existing project conversation event path, rather than existing only as transient planner-panel state.

## Jinky dependency-bound MCP argument flow — v1.6.533

- MCP task nodes can consume structured outputs from explicitly declared direct dependencies using the bounded `jinkyRef` marker. References are resolved only after the dependency succeeds, against its returned JSON output, and are rejected if the source node is not a declared dependency, the result path is missing/unsafe, or the resolved argument object exceeds the 16 KB bound.
- The approval preview shows the exact dependency reference and explains that the value resolves after the preceding step; no undeclared or cross-task result access is allowed.

## Jinky voice barge-in during speech output — v1.6.532

- Microphone capture now remains active while Jinky is speaking, enabling the user to interrupt spoken responses rather than waiting for TTS to finish. Browser echo cancellation is enabled at capture, and recent queued Jinky speech is compared against transcripts to suppress likely playback echoes. A non-echo user transcript cancels the current speech queue and follows the existing interruption path into the next assistant turn.

## Jinky unified MCP task orchestration — v1.6.530

- Enabled, online, discovered and explicitly allowlisted local MCP tools can now be registered as dynamic Jinky task capabilities. The local task planner receives a relevance-ranked shortlist (bounded to 12 MCP tools) alongside the built-in studio and project-workspace capabilities.
- A planned MCP node carries the exact JSON arguments in its task inputs. The approval panel exposes those inputs before the user approves the one-use DAG ticket. After approval, the executor rechecks that the same local MCP server is enabled, online and still allowlists the exact tool before invocation.
- MCP nodes use the external-write permission and execute sequentially under the existing task history, progress, output review and recovery lifecycle. Arbitrary shell/command/process/script execution tools are excluded from MCP allowlists and invocation; safe domain-specific tools still require explicit per-tool allowlisting and confirmation.
- The deterministic fallback does not invent MCP calls; if local-model planning is unavailable or invalid, it falls back only to the existing bounded built-in task planner.

## Jinky microphone device recovery — v1.6.531

- If a selected microphone/virtual input disappears or its browser device ID becomes stale, Jinky falls back to the OS default input, re-enumerates devices and updates the selector to the actual active track. The user can then select the replacement Micstream device without being permanently stuck on a stale ID.

## Jinky MCP timeout and cancellation distinction — v1.6.530

- MCP JSON-RPC calls now distinguish an actual request timeout from a user/task cancellation. A timeout is reported as a timeout failure; explicit cancellation remains an abort, preserving accurate task recovery and status reporting.

## Jinky exact task-input approval review — v1.6.529

- The approval panel now exposes the exact JSON inputs for each planned operation in an expandable, bounded preview. This makes MCP server/tool arguments and managed workspace paths/content visible before the user approves execution.

## Jinky MCP capability catalogue and cancellation refinements — v1.6.528

- Dynamic per-tool capability descriptors carry the exact server UUID, tool name and bounded schema summary used by the local planner. Task cancellation propagates through MCP session initialization and the tool-call request. The task registry is refreshed before proposal and approval preparation; execution rechecks the live allowlist.

## Jinky MCP task cancellation — v1.6.527

- Task cancellation now propagates through MCP session initialization and the actual JSON-RPC tool-call fetch. Stopping a task aborts the local MCP request instead of waiting for its full 60-second tool timeout where the endpoint supports request cancellation.

## Jinky approved MCP task integration — v1.6.526

- Each enabled, online, discovered and explicitly allowlisted local MCP tool is exposed as its own dynamic Jinky task capability. The local planner receives the exact server/tool identity and bounded input-schema summary, and proposes the tool's JSON arguments directly in the task node.
- Every MCP node is marked `external-write`, requires explicit one-use task approval, and is rechecked against the live enabled/online/allowlisted server configuration immediately before dispatch. Arguments are bounded to 16 KB; no model-proposed endpoint, shell command or unallowlisted tool is accepted.
- Auto Orchestrate recognises explicit MCP/tool/integration requests and routes them through the local planning workflow. Existing manual MCP planning and call controls remain available.

## Jinky selectable microphone inputs — v1.6.525

- Jinky microphone capture can now target an explicitly selected browser audio-input device rather than relying only on the Windows default. The active device is discovered after permission is granted, device changes refresh the available list, and the selector restarts capture against the chosen input. This supports selecting a Micstream virtual input where it is exposed by Windows/browser.

## Jinky automatic managed-workspace discovery — v1.6.524

- Auto Orchestrate now recognises clear project/workspace/file/folder actions and routes them through the same local-model DAG planner when an active project context is available. Instructional questions remain ordinary chat, and project mutations remain approval-gated.

## Jinky workspace task pre-approval validation — v1.6.523

- Workspace task plans now undergo the existing project-tool argument validator before an approval ticket is issued. The plan's capability ID, operation, exact tool ID, active project UUID and complete tool-specific arguments must agree.
- The prepare endpoint binds workspace nodes to the active project UUID supplied by the conversation. Missing project context, cross-project mismatches, incomplete file checksums and invalid paths are rejected before approval, rather than failing after the user approves.

## Jinky workspace task results in conversation — v1.6.522

- Approved managed-workspace task results now return a concise operation summary. Workspace reads/exports and workspace indexes are surfaced in an expandable result section in the Jinky conversation, with bounded display length and truncation notices where applicable.

## Jinky managed workspace task integration — v1.6.521

- Added registered task adapters for the active managed project workspace. The local planner can now propose bounded workspace listing, reading, export and quarantine-index operations, plus create/folder/import/update/copy/move/rename/quarantine/restore operations when the active project context is supplied.
- Read operations use the existing managed workspace path and input validators. Every mutating operation is registered with `project-write` permission and therefore requires the task system's exact one-use approval before dispatch. No shell, arbitrary filesystem path, process execution or network capability is exposed.
- Project-builder requests now route to the appropriate read or write capability. The active project UUID is passed as trusted route context; the model is explicitly forbidden from inventing project IDs, paths, checksums or file contents.
- Local DAG planning is cancelled when the requesting client disconnects, and cancellation propagates to the local inference request instead of leaving an abandoned model generation running.

## Jinky microphone diagnostics and MCP confirmation hardening — v1.6.529

- Voice controls now expose a live microphone input-level meter before speech recognition, helping distinguish an audio-device/Micstream signal problem from a Whisper model/cache problem. Device/permission failures and local Whisper setup failures are reported separately; Whisper setup failures pause repeated capture attempts while preserving working speech output and the repair action.
- Opening or launching Blender/Unreal from Auto Orchestrate routes to the consent-gated Computer Use flow; requests to use Blender for a creative task remain in the registered studio/task planner.
- MCP tool confirmations now elevate potentially destructive or externally consequential tool names/descriptions to a high-impact confirmation style. All calls still require explicit confirmation.

## Jinky local-model MCP integration planning — v1.6.528

- The Local MCP Server Adapter now includes an "Ask Jinky" planner for enabled servers with discovered, explicitly allowlisted tools. The active local model sees only the server's currently allowed tool names, descriptions and schema summaries, and proposes one tool plus JSON arguments.
- The server independently rechecks the tool against the current enabled server and allowlist and bounds the argument payload. Planning never invokes the tool; the proposal is placed into the existing argument editor, where the user can review/edit it and use the existing explicit Confirm & Run step.
- Disabled servers, undiscovered tools, unallowlisted tools, remote endpoints and arbitrary command execution remain inaccessible. No automatic MCP tool invocation or cloud model fallback was added.

## Jinky local-model new-file creation — v1.6.527

- The Project Workspace Browser now supports asking the active local model to draft one new UTF-8 text file at a user-specified relative path. The server verifies the destination is inside the managed workspace, that the parent folder exists, and that no file already occupies the path.
- Jinky returns a complete content proposal only. The user reviews it in the existing editor and then uses the same one-use approval ticket for `workspace.create`; proposal generation never writes files or overwrites existing destinations.
- The model receives no shell, arbitrary filesystem, network or extra-file access. Existing extension, path, size and local-only restrictions remain in force.

## Jinky local-model project file editing — v1.6.526

- The active project's Workspace Browser now offers "Ask Jinky to edit this file" for one explicitly selected, complete UTF-8 text file. The active local model receives only that file and the user's bounded instruction, and returns a complete replacement proposal or a clarification request.
- Proposals are never written automatically. The user reviews the proposed content in the editor, can modify it, and then uses the existing one-use approval flow. The server rereads the selected file, pins the original SHA-256, enforces the workspace path/extension/sensitive-file/size rules, and the update route rechecks the hash and creates a verified backup before replacement.
- AI-assisted editing is limited to complete files that fit the active model context; larger files remain available through the manual editor. No shell, arbitrary paths, extra-file writes, or cloud inference are added.

## Jinky local task verification, workspace and voice hardening — v1.6.525

- Approved DAG execution now returns through a post-run evidence review. The server verifies exact one-to-one node evidence identity before invoking the active local model; the review is explicitly metadata-only and cannot retry or mutate completed work. The task result UI displays status/checks, and generated shared assets expose a direct SHA-256 integrity verification action.
- Route hints guide the local planner toward the operation selected by intent resolution. Local inference has bounded but more realistic planning/review time budgets for slower supported local models.
- Explicit project/workspace file requests now use the existing bounded read-only project context planner when an active project is attached; project writes remain on the separate selected-file and approval workflow.
- Auto Orchestrate desktop/browser actions open the existing CUA panel with the goal prefilled, but still require explicit live-session consent and separate high-impact approvals. Session outcomes are returned to the originating conversation. The confirmation request now matches the server's actual route.
- Microphone startup now gives actionable permission/device errors, resumes and verifies Web Audio, calibrates ambient noise for VAD, handles device disconnect/suspended audio, and closes media tracks safely when Web Audio cannot initialise.
- These paths are integrated in code; no claim is made that the user's local Whisper cache, Micstream device or live CUA hardware has been runtime-confirmed.

## Jinky project-workspace routing alignment — v1.6.524

- Auto Orchestrate's generic task-plan routing is limited to resource families with registered task executors. Project/workspace/file/document/repository operations remain on the dedicated project workspace tool path instead of being incorrectly sent to the creative DAG planner.
- Explicit project-workspace inspections now trigger bounded local-model file selection and read-only workspace context loading when a project is active. Instructional how-to questions do not trigger automatic file reads.
- Project writes remain within the existing selected-file review and separate approval workflow; the task planner does not gain arbitrary filesystem or shell access.

## Jinky general managed-work routing and local output review — v1.6.523

- Auto Orchestrate now routes explicit project/workspace/file/document/code/asset/studio inspection and modification requests into the local-model task planner when the request is imperative rather than a how-to question. Read-only intent is classified separately from writes; the plan is still validated and the explicit one-use approval path remains in force.
- The selected autonomous job mode and preferred capability/operation are passed as advisory hints to the local planner. The model is instructed to prefer the exact registered operation when available; the capability registry and validator remain authoritative.
- After approved execution, the server checks that each planned node has exactly one recorded output-evidence summary, then asks the active local model for a bounded post-run evidence review. Missing/duplicate evidence is flagged deterministically. Review failures do not undo completed work, trigger retries, or claim artifact quality was checked.
- The task result UI and originating conversation now show the local review status, summary and checks. The review is explicitly limited to execution metadata; actual image/audio/video/file quality still requires the appropriate studio or user inspection.
- All planning and review inference stays on the active local llama.cpp model. No cloud-model fallback was added.

## Jinky conversational Computer Use routing — v1.6.522

- Auto Orchestrate now recognises explicit desktop/browser manipulation requests and opens the existing CUA live-session workflow with the requested goal prefilled. Informational questions remain normal chat; no desktop input is sent automatically.
- The user must explicitly tick the live-session consent control and start the session. High-impact actions continue to pause for separate approval; emergency stop, redaction, bounded steps and audit remain active.
- CUA session outcomes now flow back into the originating Jinky conversation and project history. The high-impact confirmation client now posts to the actual singular `/api/jinky/cua/confirmation` route with the confirmation ID in its JSON body, matching the server contract.

## Jinky integrated task lifecycle and microphone capture — v1.6.521

- Autonomous task completion and failure now flow back into the originating Jinky assistant message, activity history and active project event history. The planner remains embedded in the same turn so the user sees the proposal, approval boundary, live execution progress and final outcome together.
- Local task-plan parsing now tolerates model reasoning tags and brief JSON preambles while extracting exactly one balanced JSON object; the independent strict schema/capability validation remains mandatory. Regression cases cover reasoning blocks, preambles and braces inside JSON strings.
- Microphone capture now resumes and verifies the browser AudioContext before reporting a listening session, recalibrates its speech threshold from ambient noise, reports physical microphone disconnection, and attempts recovery if the browser suspends audio. Capture remains silent-monitor routed and does not play the microphone through speakers.
- These are software-path improvements only; they do not claim that the user's Whisper cache or Micstream hardware path has been confirmed at runtime.

## Jinky autonomous conversation-to-planner routing — v1.6.520

- Supported autonomous task routes from ordinary Jinky conversations now open the All-in-One planner automatically. The active local model receives the registered executable capability catalogue and proposes a bounded plan; the same validation, live readiness, resource checks, task history and explicit approval path are used.
- Informational chat and explicitly selected General Chat remain conversational and do not trigger tool execution. Direct creative routes and multi-stage workflow routes retain their existing specialised handling.

## Jinky local-model task planning — v1.6.519

- The All-in-One task planner now asks the currently active local llama.cpp model to produce the bounded task DAG, using only capability operations with registered executors. The response is parsed as data and independently validated against the live capability registry before it can be prepared for approval.
- Planning remains advisory: no node starts automatically. Existing one-use approval, permission checks, live health/resource preflight, sequential execution and task history remain the execution boundary.
- If the local model is unavailable, times out or returns an invalid plan, the existing bounded deterministic planner remains available and the UI identifies the fallback and its reason. No cloud model or external API is used.

## Jinky microphone capture isolation — v1.6.510 (2026-12-30)

- The voice input audio graph now routes its ScriptProcessor output through a zero-gain node before the audio destination. This keeps capture callbacks active without monitoring the live microphone through the speakers; shutdown disconnects the silent node as well.

## Jinky computer-use capability descriptor alignment — v1.6.509 (2026-12-30)

- The registered computer-use capability now describes the actual `/api/jinky/cua/session` gateway, managed Cua Driver selection, guarded native fallback and local vision requirement. It no longer refers to the removed legacy live-session route or overstates runtime acceptance.

## Jinky CUA live runtime reporting — v1.6.508 (2026-12-30)

- The CUA status endpoint and live-session start responses share one runtime snapshot path. When the managed Cua Driver is active, readiness and adapter details describe that actual Driver-backed runtime instead of a native-only fallback snapshot.
- Both the Creative Route Planner and Computer Use panel receive consistent runtime readiness and session state.

## Jinky unified live desktop control — v1.6.507 (2026-12-30)

- Both the Computer Use panel and Creative Route Planner use one local-only live-session endpoint. It chooses the managed Cua Driver when installed and otherwise uses the guarded native adapters.
- Removed the legacy native-only live route so callers cannot silently bypass the selected driver path. Explicit live-session consent, per-action high-impact approval, redaction, audit and emergency stop remain enforced.

## System Hub measured NVIDIA GPU reporting — v1.6.505 (2026-12-30)

- System Hub probes `nvidia-smi` locally for GPU name and total/free VRAM, with a short timeout and strict output validation. Missing or malformed results remain explicitly unavailable. No driver installation, model loading or cloud service is involved.
- VRAM Guard no longer advertises a fixed example PC specification; hardware details are reported only from live measurements.

## Jinky Local Knowledge heading-aware chunking — v1.6.504 (2026-12-30)

- Markdown headings near passage boundaries are kept with the section they introduce. The next retrieval chunk begins at the heading, preserving useful section context and exact line citations. Ordinary chunk boundaries retain the existing overlap.

## Jinky voice queue controls — v1.6.503 (2026-12-30)

- The voice panel now distinguishes clearing waiting speech from stopping all speech. **Clear waiting** removes only not-yet-started sentences and preserves current synthesis/playback; **Stop** continues to cancel active and queued output.
- Queue telemetry remains bounded and reports pending sentences/characters and active processing state.

## Blender surface shading diagnostics — v1.6.501 (2026-12-30)

- Blender static-mesh and skeletal-submesh export now records smooth-shaded polygon count, flat-shaded polygon count and smooth-shading coverage from evaluated export geometry. This makes smoothing/normal presentation visible in the handoff without changing shading or geometry.
- Unreal 5.9 manifest ingestion validates bounded polygon counts and finite coverage values, then carries the diagnostics into the per-asset/per-character import report.
- Added Blender exporter and Unreal importer regression coverage for shading metadata and propagation.

## v1.6.500 — 2026-12-30 — Blender degenerate geometry diagnostics

- Blender game export now counts near-zero-area polygons (area at or below 1e-12) on evaluated static meshes and skeletal submeshes. Each affected mesh receives a bounded `zeroAreaPolygonCount` and `hasDegeneratePolygons` warning flag.
- Degenerate polygon findings join the existing UV/material quality-warning totals in static and skeletal manifests. They are diagnostic only: export continues and Jinky does not rewrite topology or modify the source scene.
- Unreal 5.9 manifest ingestion validates the count and only accepts the warning flag when supported by a positive count. The per-asset/per-character import report carries the details and includes them in aggregate quality warnings.
- Added Blender exporter and Unreal importer regression coverage for the new diagnostic and its report propagation.

## Blender mesh UV and material quality diagnostics — v1.6.499 (2026-12-30)

- Blender static-mesh and skeletal-submesh export metadata now records UV layer count, missing-UV-map warnings, material slot count, unassigned-material polygon count and missing-material-assignment warnings. Diagnostics are calculated from evaluated export meshes without changing the source scene or generated geometry.
- Export manifests aggregate quality warnings across static assets and skeletal submeshes. These are non-blocking diagnostics; Jinky does not silently create UVs, assign materials or alter the artist's work.
- Unreal 5.9 manifest validation bounds the new counts and only accepts warning flags when their supporting counts are consistent. Import reports expose per-asset/per-character mesh diagnostics and an aggregate quality-warning total.
- Added Blender and Unreal regression coverage for both export types, metadata validation and report propagation.

## Blender export budget validation and warning accounting — v1.6.498 (2026-12-30)

- Corrected a duplicate `--triangle-budget` argparse registration that could prevent Blender's exporter from starting. The option is now registered once, and negative values are rejected with a clear error; zero disables the feature and positive values enable non-blocking warnings.
- Corrected warning aggregation so static-mesh warnings and skeletal submesh warnings are counted exactly once. Skeletal manifests include their per-character warning total and aggregate warning flag.
- Unreal's manifest reader now derives and reports the bounded per-character triangle-budget warning total from validated submesh records, and adds a static asset warning only for static meshes. The import report exposes the total alongside detailed mesh metadata.
- Updated Blender and Unreal regression coverage for the unique CLI option, negative budget rejection, skeletal warning totals and import-report propagation.

## Game mesh budgets and immediate voice cancellation status — v1.6.497 (2026-12-30)

- Blender game export adds optional `--triangle-budget N`. A positive budget records per-mesh `triangleBudget` and `triangleBudgetExceeded` metadata for both static meshes and skeletal character submeshes. Exceeding the budget is a warning only; it never blocks or modifies the export. The manifest summary aggregates warnings across both asset kinds. Default zero leaves budgets disabled.
- Unreal's Blender manifest parser bounds and validates the optional budget and boolean warning fields, preserving them in per-asset and per-character mesh import reports.
- Jinky voice queue status now reports processing as idle immediately when cancellation has cleared all queued, synthesizing and playing work, rather than briefly reporting a stale processing state while the async drain loop unwinds. Cancellation regression expectations cover the immediate idle snapshot.
- The combined `npm run test:jinky-game-pipeline` command remains the single entry point for Blender exporter and Unreal importer contract coverage.

## Character mesh budgets and voice stop control — v1.6.496 (2026-12-30)

- Blender skeletal character exports now include per-bound-mesh evaluated geometry metadata: vertex, polygon and triangle counts, dimensions, material names and enabled modifier provenance. Evaluated temporary meshes are always released; an individual metadata collection failure is recorded without discarding the exported character.
- Unreal's Blender manifest reader validates and bounds the per-mesh inventory (maximum 100 meshes), numeric geometry values, dimensions, materials and modifier records before copying them into the import report. Invalid optional metadata is omitted or represented as unavailable rather than trusted.
- Jinky voice controls now expose Stop while playback, synthesis or queued speech is active. Stop aborts the current response as well as clearing active and pending speech, preventing a still-streaming response from immediately refilling the queue. Queue status distinguishes playing from synthesis and preparation.
- Regression coverage includes per-mesh skeletal geometry collection and bounded Unreal report metadata. The combined `npm run test:jinky-game-pipeline` command continues to cover the connected Blender exporter and Unreal importer contracts.

## Character rig and animation metadata — v1.6.495 (2026-12-30)

- Blender skeletal export now enables animation baking whenever the selected armature has animation data and the project contains action datablocks, with Blender FBX's all-actions option enabled. The manifest records a bounded inventory of available action names and the total action datablock count rather than only the active action.
- Character manifests now include a bounded bone hierarchy (up to 512 entries), with bone name, parent name and deform flag. The total bone count remains separately recorded, so large rigs are not silently misrepresented by the bounded sample.
- Unreal's manifest parser validates and bounds the action inventory and bone hierarchy before carrying them into the import report. These records provide useful rig/animation provenance for later skeleton mapping and retargeting work; they do not themselves create a reusable UE skeleton or retarget animations.
- Regression coverage now includes bounded bone hierarchy and action inventory metadata on both sides of the Blender-to-Unreal handoff. Existing static-mesh import and collision behaviour is unchanged. Added the combined `npm run test:jinky-game-pipeline` command to run both Blender exporter and Unreal importer contract suites together.

## Multi-action skeletal character handoff — v1.6.494 (2026-12-30)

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

## Observable voice queue and opt-in Unreal collision — v1.6.492 (2026-12-30)

- Voice enqueue reports acceptance or rejection, and a status snapshot exposes pending sentence/character counts plus synthesis and processing state. This supports accurate queue feedback while preserving bounded local speech synthesis and cancellation.
- Blender static-mesh manifests record enabled viewport modifier provenance, which Unreal carries into its bounded import report for traceability alongside mesh topology and dimensions.
- Blender export supports an explicit opt-in request for Unreal simple static-mesh collision generation; collision remains disabled by default and the import report records the request.

## Spreadsheet formula retention and stricter game metadata — v1.6.490 (2026-12-30)

- XLSX knowledge extraction retains formulas alongside cached values, and keeps formula-only cells when cached results are absent. Existing shared-string, inline-string and numeric cell handling is preserved.
- Unreal import metadata validation rejects boolean-as-number values and only accepts finite, bounded dimensions and integer triangle counts.

## Richer local Office and game-asset handoff metadata — v1.6.489 (2026-12-30)

- DOCX knowledge indexing now captures headers, footers, footnotes, endnotes and comments alongside the main document body; PPTX indexing now captures speaker notes as well as slide content. Existing local-only ZIP/XML/output bounds remain in force.
- Blender static-mesh FBX manifests now include evaluated post-modifier vertex, polygon and triangle counts plus dimensions. Unreal 5.9 validates and preserves those fields in its import report for downstream inspection.
- This remains a static-mesh handoff. Collision generation, LOD authoring, skeletal meshes/rigging/animation and Blueprint integration are not included. PDF extraction is still unsupported.

## Local knowledge source refresh refinements — v1.6.488 (2026-12-30)

- Curated RAG upsert treats source paths case-insensitively within the same scope/project, preserving identity on re-index. Pasted notes share the same bounded upsert logic as file/folder indexing, including replacement-aware document and total-byte limits.

## CUA screenshot binding invalidation — v1.6.487 (2026-12-30)

- The Cua Driver adapter invalidates the current screenshot capture ID after text or keyboard input, requiring a fresh desktop capture before later pixel-coordinate actions. This prevents coordinates derived from a stale frame being reused after UI state changes.

## Bounded Jinky speech backlog — v1.6.486 (2026-12-30)

- The speech queue limits pending work to 32 sentences and 12,000 characters. Overflow is held back with a coalesced user-visible warning; queued work remains ordered and cancellation resets pending accounting. Sequential local synthesis/playback remains unchanged.

## Jinky Game-Development Knowledge Index Improvements — v1.6.485 (2026-12-30)

- Explicitly selected local text sources now include C#, C/C++, GDScript, Godot scene/resource files, Unreal project/plugin descriptors, GLSL/HLSL shader files, MDX and reStructuredText. Compiled binaries, model weights and `.env` files remain unsupported.
- Re-indexing the same normalized source path in the same global/project scope refreshes its existing document and preserves its citation identity rather than creating duplicate stale entries. Identically named sources in different project scopes remain independent.
- Import feedback distinguishes new sources from refreshed sources; existing document and storage limits remain unchanged.

## Unreal import identity case-sensitivity correction — v1.6.484 (2026-12-30)

- Stable Unreal import suffixes now derive from the exact source-relative path, including case, so filenames differing only by case do not collapse to the same Unreal asset identity.

## Blender export manifest path privacy — v1.6.483 (2026-12-30)

- Exported Blender asset manifests retain the source blend filename without including its absolute local filesystem path, reducing accidental disclosure of drive, user-profile and project-directory information when bundles are shared.

## Collision-safe Blender-to-Unreal asset imports — v1.6.482 (2026-12-30)

- UE 5.9 assigns a stable import name from each FBX's source-relative path, preventing duplicate basenames or case-only filename variants from silently overwriting assets in a common destination folder.
- The importer validates and bounds optional manifest metadata, records source and destination identity, rejects empty FBX files as individual failures, and atomically writes its report.
- Existing local-only operation, symlink/path containment protections and 500-file cap remain. This update covers static meshes only; skeletal/animation, collision/LODs and Blueprint integration are not included.

## Blender Game Export Recovery and Scene Preservation — v1.6.481 (2026-12-30)

- **Context guard:** The exporter now refuses to run outside Blender Object Mode, avoiding accidental edits to component selection or an invalid export-operator context.
- Blender FBX exports are now staged to temporary files and promoted only after successful non-empty output validation. Individual object failures are recorded and do not abort the remaining batch.
- The exporter preserves the original Blender selection and active object, caps runs at 500 meshes, and records per-asset file sizes plus aggregate success/failure counts in its manifest.
- Static-mesh FBX export only; skeletal/animation workflows are not included. Focused regression coverage and a dedicated package test command were added.

## Jinky bounded voice synthesis and Blender-to-Unreal import hardening — v1.6.480 (2026-12-30)

- Local speech synthesis is now sequential and demand-driven: only the currently spoken sentence is synthesized, with later sentences waiting in the queue. Cancellation still aborts active synthesis and drops queued work.
- Unreal Engine 5.9's Blender FBX importer now applies incoming-path containment checks, skips symlinks, sanitizes destination folders, reads valid manifest metadata and writes a structured per-file import report.
- The Blender handoff remains static-mesh only; skeletal meshes, rigging/animation, collision/LODs and Blueprint integration are not included in this update.

## Jinky microphone transcription cancellation — v1.6.479 (2026-12-30)

- Stopping the local microphone capture now aborts an in-flight speech-to-text request and discards its result, alongside stopping audio capture resources.

## Jinky local knowledge cache privacy — v1.6.478 (2026-12-30)

- The local embedding LRU is cleared when the curated knowledge index is loaded or saved, releasing cached source text after index changes such as edits and deletions.

## Jinky retrieval and Office extraction refinements — v1.6.477 (2026-12-30)

- Vector-only RAG retrieval now receives multi-concept query coverage scoring independently of BM25, improving ranking for passages that cover more of a multi-part question.
- XLSX text extraction orders worksheets numerically, avoiding lexicographic misordering for workbooks with ten or more sheets.

## Jinky voice synthesis cancellation — v1.6.476 (2026-12-30)

- Voice queue cancellation aborts all active and pending local TTS fetches, including the currently dequeued sentence, instead of merely discarding its eventual audio response. Controller tracking is cleared on settlement/cancel.

## Jinky local retrieval phrase and concept coverage — v1.6.475 (2026-12-30)

- Local lexical/hybrid/vector retrieval rewards passages that cover more query terms and adds a deterministic exact-phrase boost for contiguous multi-word matches. Preserves citations, scope, context budgets, overlap suppression and bounded embedding cache.

## Jinky Blender → Unreal Engine 5.9 asset handoff — v1.6.474 (2026-12-30)

- Blender script exports one FBX per selected mesh (or visible scene mesh set) and a JSON manifest with polygon/vertex/material metadata. Unreal scaffold includes a local incoming folder and editor Python importer that organises FBX static meshes and materials/textures into `/Game/GameAssets/`. Batch import capped at 500; no network or shell execution. Manual inspection of scale, collision and LODs remains required; skeletal/animation pipeline not included in this handoff.

## Jinky bounded embedding cache — v1.6.473 (2026-12-30)

- Reuses deterministic local query/chunk feature vectors across retrieval calls with a 256-entry LRU cache keyed by complete text. Edited content cannot reuse a stale vector; cache growth remains bounded and entirely local.

## Jinky retrieval passage diversity — v1.6.472 (2026-12-30)

- Local Knowledge retrieval avoids selecting substantially overlapping line ranges from the same source document, reducing repeated context from adjacent overlapping chunks while retaining exact citations and independent passages. Applies consistently to lexical, vector and hybrid retrieval modes; no external service or new dependency.

- **Jinky knowledge relationship evidence (v1.6.467):** co-occurrence edges now include source document and exact line-range evidence, displayed in the Local Knowledge panel; links remain unverified co-occurrence hints.
- **Jinky Office extraction safety (v1.6.466):** Office ZIP decompression is streamed and bounded before XML parsing, with early rejection for unsupported formats and oversized archives.
- **Jinky Office document extraction (v1.6.465):** explicitly selected DOCX, PPTX and XLSX files are parsed locally in the browser into bounded, source-attributed text for existing RAG retrieval. No server upload, cloud API or dependency. PDF and legacy binary Office formats are not supported.

## Jinky bounded graph evidence — v1.6.471 (2026-12-30)

- Graph concepts and relationships retain up to 40 citation examples each and separately track the full number of unique source locations. The inspector reports the full count while keeping evidence storage bounded.


## Jinky knowledge graph inspection — v1.6.470 (2026-12-30)

- Concepts can be selected from the SVG graph or accessible concept list. The inspector shows mentions, source locations, linked concepts and edge weights, plus source evidence paths/line ranges. Selection is local and grounded in the existing index.


## Jinky visual knowledge graph — v1.6.469 (2026-12-30)

- Local Knowledge includes a compact SVG relationship map of the top 24 extracted concepts and up to 48 strongest co-occurrence edges. Node size tracks mentions and edge weight tracks shared chunks. The existing textual relationship/evidence list remains available for exact source-line citations.
- Layout is computed locally from enabled, in-scope indexed documents. It does not imply semantic validation and does not call a remote graph service.


## Jinky Office ZIP validation — v1.6.468 (2026-12-30)

- The browser-local DOCX/PPTX/XLSX extractor validates ZIP end-of-directory and central-directory structure, rejects multi-disk and ZIP64 archives, encrypted/duplicate entries, mismatched local headers and payload overlap, and checks actual expanded size against the declared size.
- Decompression remains streamed and bounded. Extraction is local to the browser; no dependency or upload. PDF extraction is not yet supported.

- **Jinky local knowledge storage hardening (v1.6.464):** load/save boundaries revalidate documents, reject duplicate IDs, and enforce the existing 30-document, 200 KB/document and 2 MB aggregate limits. Existing local-only storage and retrieval remain unchanged.
- **Jinky curated persistent memory (v1.6.463):** editable global/project-scoped memory notes stored in the existing local knowledge index; enabled notes are available through existing retrieval and citations and included in backup/export. Explicit user control; no automatic conversation capture or cloud storage.
- **Jinky local knowledge relationship map (v1.6.462):** enabled, in-scope indexed documents now produce a bounded local concept/co-occurrence view with source filenames. This is a navigation aid, not semantic validation or a full 3D knowledge galaxy. No external services or new dependencies.
## Jinky Computer Use — Cua Driver action integration (`v1.6.461`)

- **Automatic provider selection:** when the standalone Cua Driver is installed, Jinky starts/checks its local daemon on demand when the user explicitly starts a Computer Use session. Existing native Node drivers remain the fallback when Cua Driver is absent.
- **Desktop observation:** uses Cua Driver's screenshot capture and one-use `capture_id` binding, active-window context and UI Automation accessibility tree. Pixel actions are tied to the exact screenshot they were planned against.
- **Desktop actions:** Jinky's independently validated click, double-click, right-click, type, key and scroll actions are sent through Cua Driver's documented local `call` interface.
- **Safety:** existing JinkyGen AI consent, redaction, high-impact approval, audit, bounded step count, stuck-loop and Emergency Stop controls remain. Cua Driver also enforces its own runtime permission policy.
- **Limitations:** CLI-backed integration rather than a direct MCP stdio transport; live Windows acceptance for capture IDs, coordinate scaling, accessibility read-back and user interruption remains required. Local vision must still be explicitly configured; no cloud inference is added.

## Jinky Computer Use — Cua Driver setup (`v1.6.460`)

- **Runtime detection:** the Computer Use panel checks for the standalone `cua-driver` executable, its version, daemon state and Windows logon auto-start task.
- **Explicit install:** click **Install Cua Driver** to run the official standalone Windows installer (`https://cua.ai/driver/install.ps1`). The action is local-only and requires an explicit click; the release is checked by the upstream installer. A one-time UAC prompt may be required to register the scheduled task.
- **Startup:** the setup attempts to register the Windows logon task and kick it immediately. If installed but stopped, **Start driver** kicks the registered task or launches the daemon as a fallback.
- **Scope note:** this manages the separate Cua Driver runtime. JinkyGen AI's existing CUA orchestrator still uses its existing Node native screen/input packages until the Cua Driver MCP action adapter is completed. Existing per-session consent and high-impact approvals remain unchanged.

# JinkyGen AI Master Feature & Command Catalog

Updated: 2026-12-20

Complete offline reference of every workspace, widget, bezel/frame element, hardware sensor category, Jinky task intent & specialist role, GIF Maker pipeline, slash command, backend API route, launcher script, and common troubleshooting playbook in **JinkyGen AI** and **JinkyGen Render Studio**.  
*(Synced with `src/data/featureCatalog.ts` powering the in-app `? Help` drawer.)*

---

## Jinky local knowledge upgrade — v1.6.459 (2026-12-30)

- **Explicit folder indexing:** In Jinky's Local Knowledge panel, choose **Index folder** to select a folder. Supported text/Markdown/code/structured-text files are imported within the existing 30-document, 200 KB-per-file and 2 MB-total bounds. Only the user-selected folder's returned files are read; there is no background scan or watcher.
- **Source identity:** safe relative folder paths are retained in indexed names so retrieval citations can distinguish nested files. Unsafe path segments and filename characters are normalized.
- **Portable backups:** **Export backup** downloads a versioned JSON copy of the curated index; **Import backup** validates and merges documents, skipping duplicate IDs and entries that exceed the existing bounds. The user controls the backup file.
- **Storage and limitations:** documents remain in browser localStorage. Original disk files are not changed. This does not provide continuous folder sync, PDF/Office binary extraction or image indexing. Broader second-brain graph and persistent cross-project memory remain separate capability work.


## 1. Workspaces & Core Views

| Feature / Control | What it is | What it does | How to use it | Examples |
| --- | --- | --- | --- | --- |
| **Music Studio** | Local-first music generation, sound effects, stem separation, source-audio transformation and track library | Connects read-only for ACE-Step health/inventory and uses local release_task/query_result tasks for singing (`text2music`), cover (`cover`), continuation (`complete`) and region replacement (`repaint`). Cover and repaint use an imported source via `src_audio_path`; continuation uses `reference_audio_path`. Cover strength and repaint start/end controls are exposed. Text to Song includes Basic and Expert workspaces, collapsible multi-select Genre/Mood preset trays, single-select Vocal Style/Tempo trays and lyric section quick-inserts, plus an Instrumental-only toggle that routes to MusicGen. Basic keeps common controls compact; Expert exposes engine/model, vocal, negative-style, guidance and temperature controls. Discovers local MusicGen/AudioGen weights, routes 1.5B Medium models to CPU on the RTX 3070 Ti 8 GB profile, reuses Gina Python/model paths read-only when present, and runs one heavy local job at a time. Jinky's separate approval-gated MusicGen Small task accepts cached weights only, caps tracks at 1–30 seconds and holds Jinky's exclusive GPU lease until worker exit and shared-asset registration (direct studio UI workers and external applications are outside this lease); a separate low-resource approval-gated operation cancels only MusicGen child processes. Jinky does not start ACE-Step tasks because the current API has no cancellation endpoint. Imported audio, generated WAVs and stems are rediscovered from local project storage when Music Studio reopens and can be selected again as source tracks. Offline mode prevents model downloads. | Import audio in Track Library. For Song Cover, Extend or Edit, select the imported source, set the relevant controls, describe the musical direction and start the ACE-Step task. Use Text to Song's genre/mood/vocal/tempo presets or enable Instrumental only to bypass singing; Sound Effects and Stem Separator remain available for the other workflows. Monitor the current job and Live Action Feed. | Create a cover from an imported WAV, continue a track using ACE-Step `complete`, or regenerate only a 30–45 second section with `repaint`. MusicGen Small instrumentals and cached Demucs separation remain available. |
| **Voice Generator** | Dedicated local Bark + XTTS v2 speech-production studio, separate from the Kokoro AudioDeck | Standard text generation and Hybrid/Stitched sentence timeline with per-row engine, speaker and language; searchable voice database with All/Bark/XTTS and System/Custom-Clones/Shared filters, voice previews and custom reference samples; non-verbal Bark cues, hyperparameters, WAV/MP3/FLAC output, pitch/formant/speed controls, batch variations and live progress. Uses only detected local packages and cached models, stores mutable data in JinkyGen AI storage, and never installs/downloads dependencies or models. Model/voice licences remain Unverified. | Check the read-only local engine status. Choose Bark or XTTS v2 for Standard mode, or Hybrid/Stitched for per-sentence engine/voice/language selection. Search the right-hand voice database, preview a ready voice, upload a 3–10 second WAV/MP3 reference for an XTTS clone, configure output and generate. Missing packages/caches remain unavailable; there is no auto-repair or download. Read-only per-engine diagnostics list Bark's three GPT checkpoints plus the separate Encodec dependency, XTTS cache locations, active interpreter and exact blockers without modifying the environment. | Build a hybrid voiceover with XTTS dialogue, Bark laughter/applause cues and a stitched WAV output for reuse in AudioDeck or StreamInject. |
| **Sensor Panel -> Designer** | Interactive drag-and-drop canvas editor (inside **Sensor Panel**) | Sizes dashboards for desktop monitors or USB/HDMI case LCDs, binds live hardware sensors, converts units/thresholds, layers frames/decals/Telemetry Pods, persists custom templates to IndexedDB, and exports/restores full `.panelforge-workspace.json` backups | Pick a template or theme/resolution preset, drop elements, Quick Adds, or 1-click **Telemetry Pods**, move/resize on canvas, and use **Backup Workspace** / **Restore Workspace** in **Templates** | Choose `1920x480` case bar, toggle `Snap 8px`, drop a `CPU Core Pod`, and back up the full workspace |
| **Display Window** | Dedicated popup telemetry monitor window | Renders the active Designer template cleanly without chrome using independent polling loops, hover-revealed **Page Cycler HUD** (`Prev`/`Next`/auto-cycle `10s–60s` + `ArrowLeft`/`ArrowRight`), and Windows `SetWindowPos` stay-on-top pinning | Click **Open Display Window** in the top bar, drag the popup onto a secondary monitor, hover top-left to switch or auto-cycle pages, and toggle Always on Top | Cycle between `CPU/GPU Monitor` and `Storage & Network` every `20s` on a `1280x400` chassis LCD |
| **Sensor Panel -> Sensors** | Live hardware sensor table, threshold alert editor & CSV exporter | Shows real-time Current, Min, Max, Average, unit, status, source provenance, and update timestamp for all built-in and dynamically discovered LHM/RTSS sensors, plus custom **Live Threshold Alert Rules** | Search or filter by category tab, expand **Live Threshold Alert Rules** to add warn/crit bounds (lighting crisp widget alert rims without opaque fills), switch network units (`KB/s`/`Mbps`/`MB/s`), or **Export CSV** | Add a `cpu.package_temp` rule with `Warn >= 80°C`, `Crit >= 90°C` |
| **Sensor Panel -> Gauge Studio** | 100-State Gauge Browser, Matrix Builder & Slicer | Generates 100 native SVG gauge packs (5 geometries × 5 indicators × 2 scales × 2 themes, transparent by default) or slices 101-frame image sequences & sprite sheets | Select any pack to scrub states `0–100`, configure the Matrix Builder, or drop ordered PNG frames / sprite sheets and click **Add to Active Panel** | Build a `270° Arc + Gradient + Traffic-Light + Transparent` pack |
| **Sensor Panel -> Vector & Textures** | Three-tab panel asset studio | Combines Parametric Vector Bezels (SVG/CSS/React/Vue/Python/DXF + 101-state export), **JinkyGen Render Studio** (SD WebUI Forge), and Procedural Raster Textures | Design notched/ticked bezels in **Vector Bezel**, render local SDXL backdrops or transparent PNG decals (**Cutout & Add Layer**) in **JinkyGen Render Studio**, or paint brushed metal/carbon plates | Bake a custom notched dial bezel into a 101-state gauge pack |
| **JinkyGen Render Studio** | Local SDXL / SD 1.5 Diffusion UI backed by **SD WebUI Forge** | Runs txt2img, interactive canvas Inpainting & Outpainting, multi-prompt `BREAK` blending, A1111 `(term:weight)` reweighting, 4-slot ControlNet/IP-Adapter Image Prompts, LoRA stacks, InsightFace ReActor swap, live measured `it/s` + ETA polling, and **Cutout & Add Layer** transparent background removal | Launch Forge with `--api`, click **Connect** (`http://127.0.0.1:7860`), select a profile (`RTX 3070 Ti 8GB · SDXL Lightning`), click **Generate**, then **Cutout & Add Layer** (`Tol`) or **Set Panel Background** | Render a `1024x1024` emblem and drop it transparently with `Cutout & Add Layer` |
| **Image Studio** | Top-level ComfyUI + Local Vision generation workspace | Combines 4-Tab Settings (`Setting`/`Style`/`Model`/`Advanced`), 5 Performance Presets, 14 Aspect Ratios, 109 curated visual styles across 11 categories, Checkpoint/UNET/GGUF lanes tuned for RTX 3070 Ti (8 GB), Multi-LoRA stack, 4-Slot References (`ImagePrompt`/`FaceSwap`/`PyraCanny`/`CPDS`), Vary & Upscale, Interactive Inpaint Canvas, Qwen/Gemma Vision **Describe Image** with non-empty response validation and explicit projector diagnostics, Flat Background Remover, Clickable History Strip, Live VRAM History Graph, and Docked Live Action Feed | Open **Image Studio**, start ComfyUI, compose a prompt, adjust presets/styles/model lane, optionally paint an Inpaint mask or stage Reference slots, and click **Generate Image** | Describe an uploaded photo via local Vision GGUF, pick `Transparent Cutout` + `BG Remover`, and insert as a Designer layer |
| **GIF Maker** | ComfyUI + FFmpeg AI Storyboard & Animation Studio | Generates keyframe stills, animates shots with Wan 2.1 I2V + RIFE optical flow, measures real `it/s` + step ETA in the Monitor & Live Action Feed, and exports multi-panel GIF / MP4 / APNG timelines | Open **GIF Maker**, start ComfyUI, compose prompts or **Script-to-Storyboard**, monitor live `it/s`, and click **Queue Render** | Animate a beat with **Final Frame I2V**, inspect live `s/it` + ETA, and export a target-MB GIF |
| **Sensor Panel -> Font Studio** | Curated Google Fonts & local font manager | Activates typography fonts across both Designer and Display Window, and stores uploaded `.ttf`/`.otf`/`.woff2` files in IndexedDB | Toggle **Active in Designer** on any catalog font or upload local font files | Enable `Chakra Petch` or `Orbitron` for digital sensor readouts |
| **Sensor Panel -> PC Bridge** | Hardware telemetry & FPS capture bridge settings | Configures LibreHardwareMonitor HTTP relay / WebSocket polling, tests JSON payloads safely, edits LHM label mappings (`gpu.vram_used`/`gpu.vram_free`), and switches live FPS capture between RTSS Shared Memory and PresentMon | Run LHM Remote Web Server on port `8085` and RTSS in the tray; check live mapped readings or switch to PresentMon + target PID | Keep `/api/telemetry/librehardwaremonitor` at `1000 ms` poll and RTSS auto-follow |
| **Jinky Local AI** | On-device `llama.cpp` (GGUF) assistant with General Assistant and isolated Project Workspace modes | Launches/monitors `llama-server.exe` with configurable **Launch Profile** (`n_ctx`, GPU layers `-ngl`, CPU threads, `--flash-attn`, and multimodal `--mmproj`), auto-discovers compatible Qwen2.5-VL/Qwen3.5/Gemma 3/Gemma 4 projectors in nested model folders, preserves Jinky preferences across tab switches, and switches GGUF models, tracks `/slots` context occupancy, runs unified diff previews & SHA-256 verified patches, renders interactive HTML/SVG previews, and runs Tavily/slash tools. Project Workspace adds New/Load/Save, per-project workspace roots, independent history sessions, exact prompt/response records, save checkpoints and Continue Project recovery with a bounded current-file inventory. Its Project Assets tray imports local images, animation, audio, video, fonts, text and PDF files (50 MB per file), registers exact versions in the shared Creative Asset Registry, and links outputs from other JinkyGen AI studios without copying their source files. Asset licence status remains visible and user imports default to Unverified. Export Backup packages workspace, assets, history and checkpoints; Restore Backup creates a separate project, remaps exact asset references and verifies ZIP/ SHA-256 integrity. Common secret files and build/cache folders are excluded. General Assistant remains separate when no project is active. Project Workspace also has a separate local Git repository preflight: link the exact repository root folder (not a subfolder) under the user home or configured allowed roots and inspect branch/HEAD, credential-redacted remote, upstream, local ahead/behind and change counts, shallow state and merge/rebase/cherry-pick state. G1 provides local repository binding and read-only preflight; G2 provides bounded diff previews and explicit one-use staging/commit preparation; G3B-1 authenticates a short-lived memory-only GitHub session and reads repository policy; G3B-2 creates a dedicated delivery branch and PR from the exact approved staged index. G3C adds read-only inspection of the verified delivery PR's branch protection/rulesets, required status contexts, check runs, commit statuses and latest submitted review state per reviewer. Inspection remains local-only, session-bound, bounded and sanitised. G3D adds approval-gated merge of the exact reviewed delivery PR after required checks, reviews and conversation requirements pass; G3E adds separately approved cleanup of the exact verified merged delivery branch; G3F adds separately approved direct fast-forward delivery only to explicitly unprotected default branches with no active rulesets. Protected or unknown policy remains on the PR route. Removing the link does not alter repository files. The project workspace exposes approved bounded text-file list/read/create/edit/copy/move/rename/quarantine/restore, single-folder creation and text import/export through a server-side allowlist; it does not expose shell commands or arbitrary code execution. Jinky now has typed task-plan validation, sequential approval-gated execution, live progress/history, one Image Studio generation adapter, one AudioDeck empty-project creation adapter, and the bounded MusicGen Small generation/cancellation pair. Broader studio executors, advanced Agent Flow editing, Blender operation plans, dedicated Image/Mask Studio, complete Live Preview/3D inspection, automated asset routing from every studio and final-stage CUA remain outstanding. | Use General Assistant for ordinary questions/research. For sustained work, choose **New Project**, then use **Load Project**, **Save Project**, **Continue**, **Export Backup** and **Restore Backup**. Switch history sessions or delete a selected session (project files/assets are preserved). Start Jinky, choose Intent & Role, optionally attach project files or enable Web Search, link a local repository in the Local Git repository panel for read-only preflight, and review diffs before Apply. | Create a Website Redesign project, save a checkpoint, switch to General Assistant, then Load Project and Continue to restore its history and selected source files. |
| **Unified Debug Log Bar** | Pinned bottom diagnostics bar & drawer | Streams redacted backend ring-buffer logs (500 entries + `logs/panelforge-debug.log`) and browser errors for `LHM`, `RTSS/PresentMon FPS`, `SD WebUI Forge`, `Jinky / llama-server`, `GIF Maker / ComfyUI`, `FFmpeg Export`, `Slash Scraper`, and `Workspace Patch` | Click **Expand** in the footer, filter by subsystem/severity or search, copy errors cleanly with **Copy Errors Only**, or download a redacted **Support Bundle** | Filter `GIF Maker / ComfyUI` or `Error` after a render timeout and click **Copy Errors Only** |
| **Offline Help Drawer (`? Help`)** | Top-bar searchable offline reference drawer | Searches this entire catalog locally using 0 AI tokens and zero permanent canvas space | Click **? Help** in the top navigation bar or press `Esc` to close | Search `"RTSS"`, `"/deals"`, or `"Transparent"` |

---

## 2. Designer Widgets, Bezels, Frames & Trim

| Feature / Control | What it is | What it does | How to use it | Examples |
| --- | --- | --- | --- | --- |
| **100-State Gauge (`custom_gauge`)** | Discrete 101-frame SVG/PNG/WebP gauge | Maps sensor range `[minVal, maxVal]` smoothly to frames `0..100` with optional numeric value overlay | Add **100-State Gauge**, pick a pack in Inspector, bind sensor, and toggle **Show Numeric Overlay** | Traffic-light 270° arc bound to `cpu.package_temp` |
| **Radial Gauge (`radial_gauge`)** | Dynamic SVG arc/needle gauge | Renders `180°`, `270°`, or `360°` arcs with Solid, Gradient, Tapered Needle, Floating Dot, or Segmented (`10/20/100` ticks) plus Traffic-Light zones and Target Pin | Add **Radial Gauge**, set Arc Sweep & Indicator, and optionally bind a secondary comparison sensor | `270°` Segmented GPU Temp gauge with `75%` target pin |
| **Multi-Ring HUD (`multi_ring`)** | Triple concentric SVG progress dial | Tracks up to 3 independent live sensors simultaneously (Outer, Middle, Inner rings) | Bind Primary, Middle Ring, and Inner Ring sensors in Inspector | Outer: GPU Load, Middle: VRAM %, Inner: GPU Core Temp |
| **Sensor Value (`sensor_value`)** | Numeric readout widget | Displays live sensor values with selectable decimal precision, Seven-Segment glow mode, and unit conversions (`°C/°F`, `MHz/GHz`, `KB/s/Mbps/MB/s`, `GB/MB`) | Place widget, bind sensor, and toggle **Seven-Segment Glow Style** or conversion units | `gpu.fps` rendered in bright 48px red Chakra Petch |
| **Date & Time (`datetime`)** | Local system clock & calendar block | Displays Windows host date, time, or both in `12h` or `24h` and `DMY/MDY/YMD/Local` formats | Place **Date & Time**, choose Display & formats | Top-bar `24h` time + short date stamp |
| **Progress Bar (`sensor_bar`)** | Linear fill bar meter | Fills horizontally proportionally to sensor min/max range using warn/critical threshold colors | Bind `ram.usage_pct` or `cpu.total_load` and configure min/max bounds | Memory load bar under CPU diagnostics |
| **History Graph (`sensor_graph`)** | Live timestamped Line/Area/Bar chart | Plots `15s`–`300s` windows horizontally or vertically with smoothing, grid divisions, threshold bands, and up to 2 normalized comparison traces | Select Chart Style, Orientation, History Window, and optional Second/Third comparison sensors | `60s` GPU FPS Area chart + GPU Power trace |
| **Bar Histogram (`sensor_histogram`)** | Column histogram spectrum widget | Renders vertical/column telemetry bars across sensor history | Bind CPU Load or Frame Time and size to fit sub-panels | Narrow CPU load histogram column |
| **Fan / Pump RPM (`fan_rotor`)** | Animated impeller & tachometer widget | Rotates smoothly in proportion to real live RPM readings; stops/marks unavailable when RPM is absent | Bind `fan.pump_rpm` or `fan.radiator_rpm` | AIO Pump tachometer inside cooling section |
| **Dot-Matrix Grid (`dot_matrix`)** | Segmented LED dot readout block | Displays live metric percentage as a crisp LED matrix array | Bind `cpu.total_load` or `gpu.load` | Retro amber/red LED matrix bar |
| **Drive SMART (`drive_block`)** | Storage capacity & temperature summary | Displays NVMe/SATA temperature and used capacity | Bind `drive.nvme1_temp` / `drive.nvme1_used` | Dual NVMe stack at bottom right |
| **Structural Frames (`panel_box`)** | Native procedural bezels, plates & trim | Draws transparent-center or textured frames (`chamfer`, `dial_bezel`, `chassis_plate`, `carbon_strip`, `neon_rail`, `divider_line`, `bezel`, `glass`, `rect`, plus Phase 14 brackets/hex/rivets/headers/LED double-rim) | Add from **Bezels, Frames & Trim**, lower `zIndex` behind gauges, and customize fasteners, chamfer, and rim thickness | Brushed chassis frame enclosing GPU + VRAM widgets |
| **Static Text, Label Plate, Icon & Image** | Annotations, section headers, SVG icons & decals | Renders custom text, chamfered header tags (`label_plate`), crisp vector PC icons (`hardware_icon`), and PNG/SVG decals/backgrounds with alpha background removal | Add from Designer sidebar; use **Replace / Swap Image** on any existing image/plate without moving coordinates | Swap a preset background plate while preserving widget alignment |

---

## 3. Sensor Categories & Built-in Normalization

| Category | Built-in Sensor IDs | Notes & Live Source |
| --- | --- | --- |
| **CPU** | `cpu.package_temp`, `cpu.ccd1_temp`, `cpu.total_load`, `cpu.package_power`, `cpu.core_clock`, `cpu.voltage` | Fed via LibreHardwareMonitor (`/api/telemetry/librehardwaremonitor`) + host OS CPU load delta |
| **GPU** | `gpu.core_temp`, `gpu.hotspot_temp`, `gpu.memory_temp`, `gpu.load`, `gpu.vram_used`, `gpu.vram_free`, `gpu.vram_pct`, `gpu.power`, `gpu.core_clock`, `gpu.mem_clock`, `gpu.voltage`, `gpu.fan_rpm`, `gpu.fps`, `gpu.frametime` | GPU sensors from LHM; `gpu.fps` and `gpu.frametime` exclusively from real RTSS Shared Memory or PresentMon ETW |
| **Motherboard** | `mobo.temp`, `mobo.vrm_temp`, `mobo.chipset_temp` | Fed via LHM SuperIO / Nuvoton / ITE motherboard sensor nodes |
| **System Memory** | `ram.usage_pct`, `ram.used_gb`, `ram.available_gb`, `ram.clock_mhz` | Fed via LHM Memory + Generic Host Memory |
| **DIMM** | `dimm.a2_temp`, `dimm.b2_temp` | Individual SPD DDR4/DDR5 DIMM temperature sensors when exposed by motherboard/LHM |
| **Cooling & Fans** | `coolant.temp`, `fan.pump_rpm`, `fan.radiator_rpm`, `fan.intake_rpm`, `fan.exhaust_rpm` | Maps LHM fan/pump tachometers; unsupported sensors remain explicitly `Unavailable` |
| **Power & Rails** | `psu.total_power`, `psu.rail_12v`, `psu.rail_5v`, `psu.rail_3v3` | Derived or motherboard-exposed voltage rails & power sensors |
| **Storage & SMART** | `drive.nvme1_temp`, `drive.nvme1_used`, `drive.nvme2_temp`, `drive.nvme2_used` | Reads NVMe/SATA temperatures and derives Used % from Available Space when reported by LHM |
| **Network** | `net.down_mbps`, `net.up_mbps` | Normalized from LHM stable raw `B/s` fields; convertible per-widget between `Mbps`, `MB/s`, and `KB/s` |
| **Dynamic (`lhm.*`)** | Auto-discovered hardware sensors | Every extra numerical LHM sensor node appears under its hardware category without guessing |

---

## 4. Jinky Task Modes & Specialist Role Profiles

| Feature / Control | What it is | What it does | How to use it | Examples |
| --- | --- | --- | --- | --- |
| **Auto Route** | Deterministic heuristic router | Inspects prompt keywords, `/` commands, and attached files to choose the leanest Task Mode automatically | Leave on **Auto route** for everyday prompts; override manually when forcing Research or Plan | `"Why did FPS drop?"` -> `Explanation` |
| **Question** | Lightweight Q&A intent | Answers direct coding or general questions with compact prompt framing and zero repository edit overhead | Select **Question** for fast explanations or snippets | `"What does RTSS 0x0000DEAD mean?"` |
| **Explanation** | Architectural & trace breakdown | Explains file behavior, bugs, or flows grounded strictly in visible files or conversation | Attach a file or line slice and choose **Explanation** | `"Trace lines 200-320 of server.ts"` |
| **Research** | Tavily web-grounded mode | Runs server-side Tavily search (when `TAVILY_API_KEY` is configured in `.env`), appends untrusted citations, and shows verified source links | Toggle **Web search (Tavily)** or pick **Research** for up-to-date facts | `"Latest Llama.cpp Gemma 4 release notes"` |
| **Plan Only** | Design & diff planning mode | Outputs a step-by-step technical plan without proposing or applying file edits | Pick **Plan** before requesting multi-file code changes | `"Plan how to add a new sensor category"` |
| **Build / Edit Plan** | Controlled patch & code mode | Clarifies ambiguity or proposes a plan first, then unlocks **Prepare patch for selected files**, git preflight, and user-confirmed patch apply | Select complete (non-sliced) workspace files, review Plan, click **Prepare patch**, inspect unified diff, then **Apply reviewed patch** | Modify `src/App.tsx` safely with SHA-256 lock verification |
| **Role Profiles (7)** | `Analyst`, `Planner`, `Explorer`, `Frontend`, `Backend/Sensor`, `Implementer`, `Verifier/Reviewer` | Focuses single-GGUF system rules—e.g. `Verifier/Reviewer` enforces `PF-007` exact execution traces and zero false-positive verdicts | Keep **Automatic role** or force **Verifier / reviewer** to audit a patch/snippet | Audit `fetchWithRetry` with **Verifier / reviewer** |

---

## 5. Jinky Slash Commands (`scraper.ts`)

| Command | Syntax | What it does | Output & Cost | Example |
| --- | --- | --- | --- | --- |
| **`/deals`** | `/deals <query> [--max GBP] [--min GBP] [--pages N] [--auction]` | Searches `ebay.co.uk` ending-soonest GBP listings (price + P&P) using isolated headless Edge/Chrome Playwright | Markdown table + top listing links; Jinky summarizes concisely | `/deals rtx 3070 ti --max 350` |
| **`/sold`** | `/sold <query> [--pages N]` | Scrapes eBay UK completed/sold listings and computes real average, median, min, and max GBP prices | Summary stats + sample sold Markdown table | `/sold ryzen 5 5600x` |
| **`/compare`** | `/compare <url1> <url2> [url3]` | Fetches 2–3 product URLs (SSRF-guarded) and compares title, brand, currency/price, and availability via JSON-LD | Side-by-side Markdown comparison table | `/compare https://... https://...` |
| **`/scrape`** | `/scrape <url>` | Extracts schema.org metadata, headings, and clean body text from any public `http(s)` webpage | Clean structured snippet (max ~5,500 chars) | `/scrape https://nodejs.org/en/about` |
| **`/table`** | `/table <url>` | Extracts structured HTML `<table>` elements into clean Markdown tables | Markdown tables (up to 4 tables, 30 rows each) | `/table https://en.wikipedia.org/...` |
| **`/docs`** | `/docs <url>` | Strips navbars/sidebars/footers to extract main `<article>` / `<main>` technical documentation & code blocks | Clean docs excerpt ready for Jinky | `/docs https://react.dev/reference/react/useMemo` |
| **`/releases`** | `/releases <owner/repo> [--limit N]` | Fetches real GitHub Releases Atom XML feed (`github.com/<owner>/<repo>/releases.atom`) | Latest tags, release dates, and summaries | `/releases ggml-org/llama.cpp --limit 5` |
| **`/github`** | `/github <owner/repo, repository URL or pull-request URL>` | Inspects bounded repository metadata, tree, selected source/config files, recent commits, open pull requests/issues; a PR URL adds bounded commit summaries, changed-file stats/patch excerpts and linked issue references through the read-only GitHub API | Evidence-linked architecture/activity or PR-impact summary; no clone, code execution, review/comment submission or repository mutation | `/github https://github.com/Whippet-UK/JinkyGen-AI/pull/5` |
| **`/lhm`** | `/lhm [filter] [--ask <question>]` | Queries live LibreHardwareMonitor (`:8085`) directly; `--ask` sends live sensor readings to Jinky | **0 LLM tokens** offline standalone; optional AI diagnostics with `--ask` | `/lhm gpu --ask why is hotspot high?` |
| **`/fps`** | `/fps [--ask <question>]` | Reads live RTSS Shared Memory / PresentMon FPS & frametime status directly without starting Jinky | **0 LLM tokens** offline standalone; optional AI commentary with `--ask` | `/fps` |
| **`/forge`** | `/forge [--ask <question>]` | Probes SD WebUI Forge (`:7860`) active checkpoint, sampler, VAE & live progress directly | **0 LLM tokens** offline standalone; optional AI help with `--ask` | `/forge` |
| **`/help-scrape` (`/?`)** | `/help-scrape` or `/?` | Prints the built-in Slash Command cheat sheet directly in Jinky Chat | **0 LLM tokens** — works even if `llama-server.exe` is stopped | `/?` |

---

## 6. Local Backend API Routes (`server.ts`)

| Route | Method | Protection | Purpose |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Public | Returns server status, Gemini key status (boolean only), and port health |
| `/api/telemetry/librehardwaremonitor` | `GET` | Local | Relays `http://127.0.0.1:8085/data.json` + host CPU delta load |
| `/api/telemetry/fps/status` | `GET` | Localhost | Returns current FPS provider (`rtss` / `presentmon`), live FPS, frame time, and hooked apps |
| `/api/telemetry/fps/provider` | `POST` | Localhost | Switches between `rtss` and `presentmon` or locks an RTSS target PID |
| `/api/telemetry/presentmon/*` | `GET`/`POST` | Localhost | Lists Windows processes and starts/stops `PresentMon-2.6.1-x64.exe` |
| `/api/display/topmost` | `POST` | Localhost | Pins/unpins the JinkyGen AI Display popup window above fullscreen apps via Win32 API |
| `/api/local-sd/ping` · `set-model` · `generate` · `progress` | `POST` | Local | Connects to local SD WebUI Forge (`:7860`), switches checkpoints, proxies generation, and polls live step/ETA/`it/s` progress |
| `/api/image-studio/*` | `GET`/`POST` | Local / Localhost | Catalogs ComfyUI checkpoints/UNETs/GGUFs/CLIPs/VAEs/LoRAs, streams live SSE WS previews & `it/s`, executes workflows, purges VRAM, and runs local Vision `--mmproj` `/describe` |
| `/api/gif-story/*` | `GET`/`POST` | Local / Localhost | Orchestrates ComfyUI lifecycle, VRAM purge, FFmpeg scene split/mux/render queue, live SSE progress & measured `it/s`, and `Force Reset` recovery |
| `/api/gemini/bezel` | `POST` | Public | Calls server-side `@google/genai` (`GEMINI_API_KEY`) to propose parametric bezel specs |
| `/api/jinky/status` · `start` · `stop` · `select-model` · `chat` | `GET`/`POST` | Localhost | Manages `llama-server.exe`, discovers GGUFs, polls `/slots`, streams completions, runs Tavily/slash tools |
| `/api/jinky/workspace/*` · `patch/*` · `validate` | `POST` | Localhost | Browses workspace (secrets/binaries excluded), reads line slices, checks diffs (`git apply --check`), applies SHA-256 locked patches, and runs `npm run lint`/`build` |
| `/api/scrape-commands` · `/api/scrape` | `GET`/`POST` | Localhost | Lists registered slash commands and executes standalone `scraper.ts` lookups |
| `/api/debug/logs` · `client-error` · `clear` · `support-bundle` | `GET`/`POST` | Localhost | Manages the redacted 500-entry ring buffer, disk log (`logs/panelforge-debug.log`), and JSON bundle download |

---

## 7. Scripts & Companion Tools

| File | Purpose | Notes |
| --- | --- | --- |
| **`Install-JinkyGen-AI.bat`** | First-time Windows installer (`C:\JinkyGen-AI`) | Installs/verifies Node, Git, Python, `npm install`, SD WebUI Forge + pinned venv constraints (`numpy==1.26.4`, `protobuf==4.25.3`, `scikit-image==0.22.0`), and `RealVisXL_V4.0_Lightning.safetensors` |
| **`Start-JinkyGen-AI.bat`** | Daily Windows launcher | Verifies all `package.json` dependencies in `node_modules`, optionally starts SD WebUI Forge (`--api --medvram-sdxl --xformers`), launches JinkyGen AI (`tsx server.ts`), and opens `http://127.0.0.1:3000` once HTTP 200 responds |
| **`tools/jinky_voice_chat.py`** | Optional offline CPU voice interface for Jinky | Connects `faster-whisper` (CPU `int8`) + `kokoro-onnx` (CPU) to Jinky's `llama-server.exe` with `USE_MIC` text/voice toggle so 100% of RTX 3070 Ti VRAM remains dedicated to the GGUF |
| **`tools/PresentMon/PresentMon-2.6.1-x64.exe`** | Portable ETW FPS fallback | Used only when `PresentMon (ETW)` is selected in PC Bridge |

---

## 8. Troubleshooting Playbook

| Symptom | Cause | Fix |
| --- | --- | --- |
| Sensors show `Unavailable` | LHM Remote Web Server is off or stopped | Open LibreHardwareMonitor -> **Options -> Remote Web Server -> Run** on port `8085`, then verify PC Bridge is connected |
| RTSS shows `Inactive (0x0000DEAD)` | RTSS isn't running or another tool locks the dead map | Launch **RivaTuner Statistics Server** or **MSI Afterburner**, set **Application detection level** to `Low` or `Medium`, and click **Refresh RTSS** |
| PresentMon reports ETW access denied | Windows user lacks Performance Log Users permissions | Add your user via `lusrmgr.msc -> Performance Log Users`, re-login, or run `Start-JinkyGen-AI.bat` as Administrator |
| Tavily Web Search shows `HTTP 401` | `.env` missing or key quoted/malformed | Copy `.env.example` to `.env`, set `TAVILY_API_KEY=tvly-...` without quotes/spaces, and restart JinkyGen AI |
| Jinky context hits `>92% High pressure` | Large attached files + long multi-turn history exceed `n_ctx` (`4096`) | Switch history cap to **Last 4** or uncheck history, or use **Optional line range slice** when reading huge files |
| Unified diff `git apply --check` fails | Line numbers or whitespace shifted in model diff | Click **Ask Jinky to fix diff formatting** and ensure complete (non-sliced) files are attached |


---

## Licensing & usage rights (project-wide Help reference)

| Feature area | What licence information applies | Where to check |
|---|---|---|
| Image Studio / JinkyGen Render Studio | Check each checkpoint, VAE, LoRA, ControlNet, extension and reference asset. Engine and model licences are separate. | [Model and Engine Licence Register](../reference/MODEL_AND_ENGINE_LICENSES.md) |
| GIF Maker Maker / future Video Studio | Check each image/video model, adapter, interpolation model, font, soundtrack and source clip. | [Model and Engine Licence Register](../reference/MODEL_AND_ENGINE_LICENSES.md) and [Output and Content Rights](../reference/OUTPUT_AND_CONTENT_RIGHTS.md) |
| Music Studio | Check ACE-Step, MusicGen/AudioGen, Demucs weights, source audio, lyrics and samples separately. | [Model and Engine Licence Register](../reference/MODEL_AND_ENGINE_LICENSES.md) |
| Jinky voice / future UnifiedAudioDeck | Check TTS/STT software, model weights and voice packs independently. XTTS v2 is non-commercial only under CPML. | [Model and Engine Licence Register](../reference/MODEL_AND_ENGINE_LICENSES.md) |
| Jinky local LLM | Check the exact model card, revision, quantisation source and redistribution terms. | [Model and Engine Licence Register](../reference/MODEL_AND_ENGINE_LICENSES.md) |
| Sensor Panel / Font Studio | Check third-party telemetry tools, fonts and imported graphics. | [Third-party Notices](../reference/THIRD_PARTY_NOTICES.md) |
| All features | Generated output and imported media can have independent rights; local processing does not automatically grant commercial rights. | [Output and Content Rights](../reference/OUTPUT_AND_CONTENT_RIGHTS.md) |

**Warning rule:** Commercial status must be visible before a model is downloaded or activated. `Unverified` is not the same as commercially permitted. A user's acknowledgement cannot override the model's licence.


## Runtime model licence status (v1.6.116)

Image Studio's Model tab, GIF Maker's ComfyUI model settings modal, and Music Studio show a shared licence warning for the active model artefacts. The lookup is exact-identifier-only and defaults all unknown model filenames to **Unverified — do not assume permission**. This is not an exact file-hash/revision audit, and it does not yet intercept downloads/imports or require a generation acknowledgement. See `MODEL_AND_ENGINE_LICENSES.md` for the remaining work.

## Extended runtime model and asset licence status (v1.6.117)

JinkyGen Render Studio, Jinky GGUF/vision, Jinky Voice Sidecar and Font Studio now reuse the shared conservative licence warning component. Unknown model files, fonts, voice packs and projectors remain **Unverified — do not assume permission**. Exact source/revision/hash audits, download/import interception and generation acknowledgement are still outstanding.

## Connected Creative Ecosystem (architecture baseline v1.6.118)

**Status:** Planned platform capability; architecture documented, runtime implementation not started.

JinkyGen AI is planned to connect compatible creative outputs across its studios. A shared asset registry will let users reuse text/scripts, images, vector artwork, GIFs/animations, music, narration, audio, sound effects and other supported media in compatible workspaces. Assets will retain stable identities, exact versions, source provenance and technical metadata. Original files and native studio projects remain intact; imports, copies, conversions and replacements are explicit and traceable.

The full design, implementation work packages, phase dependencies and acceptance criteria are in [CONNECTED_CREATIVE_ECOSYSTEM.md](../CONNECTED_CREATIVE_ECOSYSTEM.md).

**Phase relationship:** The shared asset contract is a design prerequisite for Phase 21 UnifiedAudioDeck. The full Asset Library/Creative Project experience remains associated with proposed Phase 24, which is still undecided. Phase 19 Video Studio's initial implementation is delivered; hosted CI and final local ComfyUI/GPU acceptance remain. **Implementation checkpoint (2026-12-17):** Phase 21 is approved and Stage 21.1 backend foundations are committed: local asset registry APIs, exact asset-version metadata and hash verification, Music Studio publishing for generated/imported audio, and initial AudioDeck project CRUD/storage APIs. There is not yet a user-facing AudioDeck workspace, timeline, voice generation, or general asset browser; do not describe those as available until later stages are implemented and validated.


## UI explanations and discoverability standard
JinkyGen AI uses context-appropriate explanations throughout its interface: short workspace/tab and section descriptions, inline setting guidance, mouseover/focus tooltips for unfamiliar controls, and contextual Help or fuller guides for complex workflows. This applies to existing and future features. The standard and audit checklist are maintained in [docs/UI_EXPLANATION_STANDARDS.md](../UI_EXPLANATION_STANDARDS.md). Existing UI coverage is not yet fully audited; omissions are to be addressed incrementally and tracked rather than assumed complete.


## Unified AudioDeck — Script and Speaker Management (v1.6.124)
**Status:** Superseded historical checkpoint. The full source implementation now includes local Kokoro CPU generation, take/checkpoint recovery, a non-destructive multitrack timeline, import and Music Studio handoff, master/track/clip export, portable bundles and backup restore. Hosted Linux/Windows CI passes; actual local Windows/model/FFmpeg/hardware acceptance remains pending. See [docs/PHASE_21_UNIFIED_AUDIO_DECK_IMPLEMENTATION_PLAN.md](../PHASE_21_UNIFIED_AUDIO_DECK_IMPLEMENTATION_PLAN.md) and the Windows acceptance checklist.


### Unified AudioDeck — Script Studio and Speaker Library (v1.6.125)
The AudioDeck editor supports local projects, ordered scenes/chapters and script rows, speaker assignment, language, pause timing, pronunciation overrides, delivery metadata and Draft/Ready review state. Server-side validation checks IDs, references, field bounds and ordering. The current Phase 21 implementation also includes local Kokoro generation, separate takes, timeline editing, shared-asset import/handoff, export, portable bundles and backup recovery. Voice cloning is not implemented. Contextual UI explanations are provided in the workspace.


### Unified AudioDeck — Engine Inventory and Resource Preflight (v1.6.126)
AudioDeck includes a read-only local engine inventory. It checks the existing Kokoro ONNX sidecar without starting, stopping or changing Jinky, and reports actual readiness, detected voices and language information. Exact model and voice-pack rights remain Unverified; do not assume commercial-use or redistribution permission. Resource preflight reports host RAM from the operating system and leaves GPU readings unavailable until a real GPU probe is connected.

## Unified AudioDeck — full source implementation (v1.6.127)
AudioDeck now supports local narration, audiobook, multi-character dialogue, voiceover and hybrid projects; ordered scenes and script rows; pronunciation mappings; reusable speaker profiles; consent-confirmed local reference samples; local Kokoro CPU speech generation with unique takes and chunk recovery; a shared serial resource scheduler; non-destructive multitrack audio timeline editing; waveform/seek and synchronized mix preview; direct local audio import; shared registry and Music Studio handoff; master/track/clip exports; portable ZIP bundle export/import; and validated project backup restore.

Important boundaries: Kokoro CPU is the only implemented synthesis adapter. Voice cloning is not implemented; speaker reference attachments are stored locally only. MP3/FLAC are offered only when FFmpeg reports the encoders. Exact model/voice rights are Unverified unless asset metadata explicitly records otherwise. No model downloads or new dependencies were added. Final build/API/Windows/FFmpeg/ZIP/model validation remains pending.


### Unified AudioDeck — voice-direction support boundary (v1.6.129)
Speaker accent/voice notes and per-row delivery notes are retained as editable production metadata. The current Kokoro CPU adapter does not apply free-text accent, emotion or acting-direction conditioning. Actual synthesis controls are the installed voice ID, supported language, speech speed and pre-synthesis pronunciation substitutions. The workspace and feature catalogue explain this limitation.

## Jinky — automatic website design reference inspection (initial implementation)
Jinky recognises build/create/recreate/copy/use requests that mention a website or landing/web page and include an HTTP(S) URL. It automatically runs the bounded `/site` inspector using the existing local Playwright browser, then supplies observed page structure, computed layout/style values, typography, palette, navigation and image summaries to the existing local model as untrusted reference context. Users can also invoke `/site <url>` directly.

The inspector is research only: it does not copy source code, text, images, logos or distinctive branding, bypass access controls, or confer reuse permission. The project asset tray supports importing supported image, animation, audio, video and font files from an explicitly selected local folder; unsupported files are skipped and no other folders are scanned. Model-driven website generation, media resolution and broader automatic tool orchestration remain outstanding.

### Jinky website asset planning

Assign compatible linked project assets to hero, supporting image, animation, background video and audio roles. Save explicitly to the active history session. This does not yet generate a site or change asset rights.


### Website draft preview

The project workspace now includes Website draft and responsive preview. Edit a title, introduction and sections, choose a preview width, and save the draft to session history. The isolated preview currently shows text and layout only: linked media and local-model generation are not yet connected.

### Jinky website proposals and export

Request structured copy from local Jinky, review before applying, save drafts to session history, preview pinned media and export a static website ZIP. Export requires linked exact-version assets. Licensing remains the user's responsibility.

### v1.6.152 — Creative capability routing foundation

Added a queryable capability catalogue and a project route-planner UI for mixed-media briefs. It suggests implemented or deferred capabilities without executing tools. Matching is currently keyword-based; live health, automatic orchestration and full acceptance remain pending. Added routing tests to hosted CI. No model or dependency installation. Exact snapshots: PROJECT_CODE_CHANGE_ARCHIVE_v1.6.152.md.

### v1.6.153 — Project workspace file tools

Added a bounded project workspace browser, text inspection and explicit create-only text files. Paths are relative, links are rejected, and existing files are not overwritten. UI records creation in project history. Added path tests to CI. No runtime acceptance performed; automatic tool execution and remaining Phase 23 gates are still open. No dependencies or models installed. Exact snapshots: PROJECT_CODE_CHANGE_ARCHIVE_v1.6.153.md.

### v1.6.154 — Offline 2D platformer starter

Added a fixed Canvas platformer template with keyboard/touch controls, isolated preview and project-validated ZIP export. This is a starter, not arbitrary model-generated game logic. Added template tests to CI; runtime acceptance remains pending. No new dependencies or models. Exact snapshots: PROJECT_CODE_CHANGE_ARCHIVE_v1.6.154.md.

### v1.6.155 — Fixed Blender asset preset

Added an opt-in local Blender sphere preset for transparent PNG, GLB or both. Requires an explicitly configured absolute BLENDER_PATH. Uses a fixed script, CPU rendering, a single-job gate and a three-minute timeout. Outputs register as project assets with unverified rights. Executable presence is not proof of compatibility. No Blender installation or runtime render was performed. Cancellation, richer operation plans, live job progress and 3D inspection remain pending. Exact snapshots: PROJECT_CODE_CHANGE_ARCHIVE_v1.6.155.md.

### v1.6.156 — Project tool allowlist and action feed

Added a typed, read-only project tool runner for workspace listing and text inspection. The workspace browser uses it and records tool summaries. The action feed displays persisted project events on refresh, not live process telemetry. Added allowlist tests to CI. No arbitrary shell execution. Model-driven execution, cancellation and live progress remain pending. Exact snapshots: PROJECT_CODE_CHANGE_ARCHIVE_v1.6.156.md.

### v1.6.157 — Register and complete the project tool API

Connected the workspace browser to a registered local-only project tool endpoint. The allowlist now exposes bounded list/read operations and a create-only text-file operation; existing files cannot be overwritten, paths remain project-contained, and no shell or arbitrary code execution is available. Added runner and HTTP integration tests to the cross-platform CI workflow. Model-driven tool selection, cancellation and live progress remain separate outstanding work.


### v1.6.157 — Project workspace tool integration

The project workspace browser now uses a registered local-only API for bounded list/read and create-only text-file operations. The server validates each tool against an explicit allowlist; create never overwrites an existing file and remains confined to the active project's managed workspace. Tool results and elapsed times are recorded in project history. Model-driven orchestration, cancellation and live progress remain future Phase 23 work.


## Jinky — automatic project guidance and read planning

For project-scoped coding, build and planning turns, Jinky now performs bounded, read-only workspace discovery before its answer. It prioritises the project's AI_START_HERE.md and AGENTS.md rules, current handover, roadmap, changelog, issue register and feature catalogue when present, then adds relevant dependency, transfer, phase, shared-asset or UI guidance. A strict JSON fallback planner may select up to three additional files from the actual workspace listing. Reads are bounded and recorded as real project activity; no model-directed write, shell or arbitrary code execution is available.


## v1.6.165 — Jinky GitHub repository activity research

The existing read-only `/github` research capability now includes a bounded activity snapshot alongside repository metadata, structure and selected source files: up to five recent commits, five open pull requests and five open issues (pull requests are excluded from the issue list). Commit subjects, authors, dates, draft state, issue labels and trusted GitHub links are included where supplied by the API. Results remain read-only, are cached with the existing short TTL, and respect request cancellation. This does not clone repositories, execute code, install dependencies or mutate GitHub.


## Jinky project-wide capability operator — staged implementation

Jinky is being extended to understand a natural-language outcome, discover the relevant registered JinkyGen AI capabilities, plan a multi-step task, select existing studio services, schedule work against measured hardware capacity, validate outputs and deliver the result. Feature modules can register their operations, inputs/outputs, dependencies, resource demand, permission and health metadata. The initial registry describes existing workspaces; automatic model-driven execution and live health checks are still in progress.

The operator scope includes authorised managed-file operations, explicitly approved local/external transfers, and a separate Git delivery capability. These are not part of the read-only /github research tool. Git writes require repository preflight and safe recovery; protected main branches use the existing branch/PR/CI/merge workflow.

The initial hardware profile reports measured host CPU, RAM and validated browser display dimensions. GPU/VRAM remains unavailable until a live authoritative source is connected; no GPU values are inferred. Computer Use Agent (CUA) is deferred to the final stage of this extension and is not the normal way to invoke JinkyGen AI features. The internal task-plan validator now checks bounded schema-v1 graphs against registered capabilities, preserves exact-version asset references, derives dependency order and surfaces approval/resource warnings; it remains a preview only and does not execute studios.


The task-plan execution contract now revalidates plans at dispatch, requires exact approvals for non-read nodes, checks registered direct executors and live capability health before dispatch, and runs sequentially with dependency outputs, progress and cancellation. It currently provides the guarded framework only: no Image Studio generation executor or user-facing execution trigger is registered. The existing Image Studio generation route remains authoritative.


### Jinky task approval gateway

Jinky's local task API now supports preparing a validated plan into a short-lived, one-use approval ticket and submitting an explicit approve/decline decision. The server retains the sanitized preview and derives approved node IDs itself; client-supplied approval lists are not trusted. Disconnect cancellation and real execution activity logging are wired to the sequential executor. No direct studio executor or user-facing task approval panel is registered yet, so this API foundation does not itself execute Image Studio generation or any other studio operation.


### Approval-gated Image Studio generation

Jinky can now prepare a single-image Image Studio task from a creative brief, show the exact prompt and fixed generation settings, and require an explicit approval before dispatch. The adapter reuses the existing local Image Studio generation/cancel routes, limits the first operation to one PNG, disables automatic VRAM purge and returns a preview with a save link. The generated output is not yet automatically registered in the shared Creative Asset Registry. Other planned studio operations remain unavailable until their direct adapters are implemented.


### Generated Creative Asset registration

Approval-gated Image Studio tasks now register their PNG output as an immutable versioned asset in the shared Creative Asset Registry. The result exposes its exact asset ID/version, provenance, dimensions, SHA-256 and unverified licence status; Jinky displays these details beside the preview. The asset can be listed/resolved by downstream studios through the registry APIs. It is not automatically pinned to a project—project linking remains explicit.


### Explicit project pinning for generated assets

After Jinky generates and registers a PNG as a shared asset, the result panel offers a separate action to link that exact asset version to the active project. Generation approval does not automatically modify project metadata. Without an active project, the asset remains available in the shared registry until the user explicitly links it.


### Jinky task resource preflight

Approved task plans are checked against a fresh host hardware profile before any executor starts. Declared RAM demand is compared with measured free RAM after a safety reserve; known free VRAM is checked only when an authoritative provider supplies it. Unknown/stale GPU and VRAM are shown as unknown, not guessed. Plans requiring parallel execution are rejected. This is a sequential preflight guard, not a resource reservation or concurrency scheduler.


### Live Jinky Agent Flow (initial task timeline)

During an explicitly approved creative task, Jinky now streams actual server execution events into a live timeline: preflight, node start/progress, completion, failure and cancellation. The panel shows the real node/capability identity and completed-node count, and the user can stop the task; disconnect cancellation propagates to the active studio adapter. This is an initial one-node Image Studio surface, not yet the complete multi-agent graph editor or durable job monitor.


### Live Image Studio GPU/VRAM preflight

Before an approved Image Studio task starts, Jinky reads the actual ComfyUI device and free-VRAM values through the existing read-only system-statistics adapter. Known insufficient free VRAM blocks dispatch. If ComfyUI cannot report a device or free-memory value, GPU capacity remains unknown and is surfaced as a warning; no target-PC assumption is substituted. The current probe reports the first ComfyUI device only and is not yet shared by the other GPU studios.


### Persistent Jinky task history

Every approved task is assigned a UUID job record before dispatch. Local list/detail APIs and the Jinky workspace show recent status, timestamps, completed-node counts and bounded progress events. Records are capped at 100 jobs and 300 events/job, with active jobs protected from pruning. Task input prompts, base64 previews and generated bytes are not persisted; assets remain in the Creative Asset Registry. Process-restart resumption is not yet implemented.


### Interrupted task recovery marker

Persistent jobs carry their originating server process ID. If JinkyGen AI restarts while a job remains marked running, the next local history read changes it to failed with a `server-restarted` event that explicitly says the engine's final state is unknown. The UI does not claim cancellation or success and advises inspecting the studio before retrying. No automatic restart/resume is performed.


### Jinky Agent Flow dependency graph (initial canvas)

The approved task preview renders a read-only DAG with nodes, dependency edges and deterministic execution layers. Users can pan the background and zoom/reset. During execution, node states update from actual server progress events. The layout supports multi-node fan-in/fan-out graphs, but the current planner UI still creates a single Image Studio node; editing/reconnecting nodes and multi-agent role planning remain future work.


### Exclusive GPU task coordination

Task nodes belonging to capabilities that declare exclusive GPU use acquire a process-wide FIFO lease before dispatch. Concurrent approved task plans wait in order, can cancel while waiting, and time out after ten minutes. Non-GPU tasks remain independent. This coordinates tasks within one JinkyGen AI server process only; it does not lock external GPU applications or multiple server processes.


### User-authored multi-step Agent Flow

Jinky supports up to four separately authored Image Studio generation steps in one sequential dependency graph. Users can add/remove prompt steps and review the complete graph before a single explicit approval. The existing task executor runs each node sequentially and registers each PNG as a versioned shared asset. Result previews and asset references are aggregated; job history stores the plan summary. This is not yet an arbitrary graph editor or multi-studio planner.


### Approved version-backed workspace editing

The Jinky Workspace Browser can edit an existing managed text file through a separate one-use approval. The request carries the SHA-256 from the current preview; if the file changes before execution, the update is rejected. Before an atomic replacement, the previous contents and verified hash are saved as a project history version. Project backup/restore preserves these versions. Sensitive credential/key files are excluded. This does not provide delete, move, rename, shell or arbitrary path access.


### Approved workspace copy

The Workspace Browser can copy a managed text file to a new path within the same project after a separate one-use approval. The source SHA-256 is checked at preparation and execution; the source remains unchanged. Destination folders must already exist and destination creation never overwrites an existing file. Copies are bounded to allowlisted text files under 128 KB.


### Approved managed workspace move and rename

The Workspace Browser can move a selected regular allowlisted text file to another existing folder or rename it within its current folder. Both operations require explicit one-use approval and the SHA-256 from the selected source preview. Destination creation is exclusive and never overwrites. Source identity and content are rechecked before removing the original. Files are limited to 128 KB and remain inside the same managed project workspace. No delete or directory operations are included.


### Approved reversible workspace quarantine and restore

The Workspace Browser can move a selected regular allowlisted UTF-8 text file under 128 KB into recoverable quarantine after explicit one-use approval. The retained record contains the original path, project identity, timestamp, mode, size, contents and SHA-256. Users can list records and separately approve restoring one to its original path. Restore never overwrites and removes the record only after integrity verification. Quarantine records are included in portable project backups and rebound to the restored project's new ID. There is no permanent or recursive delete capability.

 
### Approved managed workspace folder creation

The Workspace Browser can create one new folder within the active project's managed workspace after a separate local, project-bound approval. The parent must already exist; nested parent creation is not recursive and an existing destination is never reused. Hidden, sensitive, reserved and Windows device-name paths are rejected. The workspace listing shows folders, including empty ones, within the existing 500-entry/five-level bound. Portable project backups preserve empty workspace folders and restore them after validating the folder manifest. Folder deletion, folder moves/renames, file upload/download and external transfer are not included.

 
### Approved bounded workspace text import and export

The Workspace Browser can import a user-selected UTF-8 text file up to 128 KB to a validated relative project path after a separate local, project-bound, one-use approval. Import is create-only, never overwrites and requires an existing parent folder. Export is a user-initiated local read of one regular allowlisted UTF-8 text file under 128 KB. The server requires the preview SHA-256 to still match, computes SHA-256 from the exact stored bytes and the browser verifies it before downloading. Windows-reserved device names and non-portable trailing-dot/space paths are rejected. Binary/media files, arbitrary local paths and external transfer are not supported.

### Jinky local Git repository preflight (G1)

Jinky can link an explicitly selected local Git repository within configured allowed roots and inspect it without modifying the repository. The panel reports branch/HEAD, credential-redacted remote/upstream, local ahead/behind counts, staged/unstaged/untracked/conflict summaries, shallow state and merge/rebase/cherry-pick state. Repository paths remain local and are not copied into portable project history. Git execution uses a fixed executable and argument arrays without a shell. G1 is hosted-CI validated on Ubuntu and Windows; interactive desktop acceptance is deferred until the complete JinkyGen AI roadmap build. G1 does not fetch, stage, commit, push, create PRs, merge, reset or clean.

### Jinky local Git diff preview (G2A)

The Local Git Repository panel can discover and preview bounded local changes without writing to the repository. Eligible tracked and untracked UTF-8 text files must be explicitly selected. Hidden/secret/credential files and likely secret-bearing content, binary files, symlinks, unsupported extensions, non-portable paths and oversized content are excluded. Preview limits are 20 files, 64 KB per diff, 256 KB total and 128 KB per untracked source. A two-minute preview is bound to repository identity, HEAD, index/worktree fingerprints and selected untracked content hashes. Repositories with configured external content filters are rejected before inspection. G2A does not stage or commit files and makes no remote request. Staging approval and commit preparation are a separate G2B increment.

### Jinky local Git diff preview (G2A)

The Local Git Repository panel can discover and preview bounded local changes without writing to the repository. Eligible tracked text changes are shown; untracked UTF-8 text files must be explicitly selected. Hidden/secret/credential files, binary files, symlinks, unsupported extensions, non-portable paths and oversized content are excluded. Preview limits are 20 files, 64 KB per diff, 256 KB total and 128 KB per untracked source. A two-minute preview is bound to repository identity, HEAD, index/worktree fingerprints and selected untracked content hashes. G2A does not stage or commit files and makes no remote request. Staging approval and commit preparation are a separate G2B increment.

### Jinky Git staging approval and commit preparation (G2B)

Jinky supports a two-step one-use approval for staging only the exact paths included in a valid diff preview. The ticket is bound to project, repository and local binding identity, HEAD, index/worktree fingerprints, selected path snapshots and the reviewed one-line commit subject; it expires no later than the preview. The UI presents a separate Approve and stage confirmation. Only literal selected pathspecs are passed to `git add --`. The resulting 10-minute commit-preparation draft lists the staged paths and message, but no commit is created. No remote operation is performed.


### Jinky Git staging approval and commit preparation (G2B) — validation status

G2B is merged to main in PR #38 and hosted-CI validated on Ubuntu and Windows (run 50266531556). The user explicitly approves each staging ticket; only the exact selected literal paths are staged. The reviewed commit subject is retained in a short-lived preparation draft, and no commit is created. Desktop/runtime acceptance remains deferred until the full roadmap build. G3 remote delivery and G4 recovery are separate capabilities and are not included in G2B.

## v1.6.200 — G3A merge and hosted validation

- [Exact source, tests and configuration snapshots](PROJECT_CODE_CHANGE_ARCHIVE_v1.6.200.md) — G3A anonymous public GitHub remote inspection, hardened transport, UI, tests and CI.
- [Project documentation snapshots](PROJECT_DOCUMENTATION_ARCHIVE_v1.6.200.md) — G3A merge evidence, validation, G3B credential gate and roadmap/handover status.

### Jinky authenticated GitHub policy preflight (G3B-1)

Jinky can authenticate the explicitly linked GitHub repository using a fine-grained personal access token entered in the local-only Local Git Repository panel. Only a `github_pat_` token is accepted. JinkyGen AI holds it in server memory for up to 10 minutes, binds it to the selected project/repository, automatically expires it, supports explicit revocation and clears it when the repository is unlinked. It is never written to project history, settings, logs, Git config or the remote URL and is never returned to the UI.

The authenticated check verifies the exact repository identity, default branch and account push permission, then reads the branch SHA, branch protection and active rulesets. It uses authenticated GitHub API reads rather than anonymous `git ls-remote`, so it supports both public and private GitHub repositories. Unknown, denied or 404 policy responses fail closed. The token setup guidance lists Metadata read, Contents read/write, Pull requests read/write and Administration read. The non-mutating preflight cannot prove Pull requests write permission; later PR creation must handle denial safely. G3B-1 does not create commits/branches, push, open PRs, merge or delete branches; all remote write capabilities remain disabled.

- **Permission nuance (v1.6.201):** GitHub's `permissions.push` confirms the account's repository role, not the fine-grained token's `Contents: write` grant. Successful preflight reads verify Metadata, Contents read and Administration read. The token's Contents write and Pull requests write grants cannot be proven through non-mutating requests; both remain explicitly unverified and later one-use-approved operations must handle permission denial safely without blind retries.

### Jinky authenticated GitHub policy preflight (G3B-1) — merged and validated

G3B-1 is merged to main in PR #42 as `c5ea42a9b34202394237fb953a3b7445ecb8a022`. Exact tested head `bdf533c302a8d6c0bc40a4d1c205c3387275bc67` passed Ubuntu/Windows hosted CI run [50321188019](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50321188019), including TypeScript, configured tests and production build. The authenticated credential/policy preflight is complete; no remote write capability was enabled. G3B-2 is the next separate increment.

### Jinky approval-gated GitHub delivery branch and PR (G3B-2) — implementation in progress

Source and UI changes are being prepared on `phase-23/jinky-git-delivery-branch-pr`. The feature adds a two-minute one-use delivery approval tied to the authenticated session and exact staged index. It requires local default-branch HEAD to match the authenticated remote SHA, creates a dedicated delivery branch from the exact approved staged blobs and opens a PR. It does not update the default branch or local HEAD. Contents/PR write permissions remain unverified until the approved API operations; denied PR creation leaves the branch for inspection, with no blind retry or cleanup. Hosted Ubuntu/Windows CI and PR review are pending, so this is not yet a merged/available capability.

### Jinky approval-gated GitHub delivery branch and PR (G3B-2) — merged and CI validated

G3B-2 merged in PR #44 as `05e125e1f89ac9f6420369ba4404cfcc28a450b7`. Exact tested PR head `2982c4f34b3c92d7f3919a88ac86eef2a0ab0f6e` passed Ubuntu/Windows hosted CI run [50327811394](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50327811394). The feature requires local default-branch HEAD to match the authenticated remote SHA, verifies the exact staged content hashes captured during the original staging approval, creates a dedicated delivery branch and opens a PR under one-use approval. It does not create a local commit, update the default branch, merge a PR or delete a branch. Post-merge main CI [50328464522](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50328464522) was pending at this record's closeout. Remaining G3 work is safe fast-forward delivery, check/review-aware merge and separate branch cleanup; G4 recovery remains separate.


### Jinky Git delivery PR checks and reviews (G3C) — merged and hosted-CI validated

The Local Git panel can inspect the exact pull request created by the active delivery session. It validates the repository, delivery branch, default-branch target and delivered head SHA, then reads required status contexts, check runs, legacy statuses, applicable branch protection/rulesets and latest submitted reviews per reviewer. The session-bound PR reference is memory-only and expires/revokes with the token session. Collections are capped and truncation is disclosed. This is read-only visibility, not a merge approval: review-thread resolution and full merge policy are not evaluated, and merge and branch cleanup are not part of this read-only inspection surface; G3D provides a separate one-use merge approval, while branch cleanup remains a separate gate.


G3C merged in PR #46 as e7690193d69a243d1406c8b22211f4eaf9507f1c. Exact tested head cbc722b7a685938a813d0794b45f16c095be7524 passed Ubuntu/Windows CI run [50399936121](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50399936121), and post-merge main run [50400661327](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50400661327) passed both platforms. The feature remains inspection-only; merge is not enabled.


### Jinky approval-gated pull-request merge (G3D) — hosted validation passed; PR merge pending

The Local Git panel can prepare a fresh merge assessment for the exact delivery pull request created by the active authenticated session. It checks the exact PR head and target branch, repository-enabled merge method, GitHub mergeability, required status contexts, latest submitted reviews, stale-review policy, active changes-requested reviews and review-thread resolution when required. Unknown active rulesets, unsupported active rule types, truncated collections or unreadable policy/check/review data block the merge. A separate two-minute one-use approval is required; the complete assessment is repeated immediately before one SHA-pinned merge request. The merge request is never blindly retried. The result is reported as verified only after GitHub confirms the PR is merged and the merge commit is reachable from the target default branch. This feature does not push directly to the default branch, force-push, delete branches, resolve review threads or perform G4 recovery. Hosted Ubuntu/Windows CI run [50405660256](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50405660256) passed; PR review/merge and desktop/runtime acceptance remain separate.


## Local Git Repository — G4 Recovery
- **Capability:** Recovery inspection and approval-gated restoration of the exact pre-staging Git index.
- **Safety:** A bounded in-memory snapshot is captured before approved staging. Restore requires a fresh one-use approval and exact matching branch, HEAD, index and worktree state. The index is restored atomically and verified; working-tree files are not changed.
- **Limits:** 16 MB per index, 64 MB aggregate snapshot memory, 20 snapshots, 30-minute expiry; snapshots do not survive application restart. No stash/apply, worktree restore, reset, clean, branch movement or remote rollback.
- **Status:** Implementation PR #49; exact head 7c1f4f4f3c5e87a034d0e5a9a519eb22ec5f2084 passed Ubuntu/Windows hosted CI run 50409400879; merge pending.


### Jinky Local Git — G3E merged delivery branch cleanup (implementation checkpoint)
- **Capability:** Prepare and explicitly approve deletion of the exact generated remote delivery branch after its PR is merged and verified.
- **Guards:** Exact PR/repository/head/base, branch head SHA, single matching PR commit, unprotected branch, no other open PR using it, and merge-commit ancestry on default branch. Unknown or changed state fails closed.
- **Write:** One authenticated HTTPS Git push deletion using `--force-with-lease` against the approved SHA; no retry; GET-only verification. Local branches, worktree and default branch remain unchanged.
- **Status:** Implemented on PR [#50](https://github.com/Whippet-UK/JinkyGen-AI/pull/50); exact head `9c800ef9dc081d98f15c362c0fec0bd0ec508dcd` passed Ubuntu/Windows hosted CI run [50414447301](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50414447301). Merged in PR #50 as `fb6c7b76651f3ecfed154991d2afb8f458030d3b`; exact head passed Ubuntu/Windows hosted CI run 50414944813.


### Jinky Local Git — G3F default-branch fast-forward delivery (implementation checkpoint)
- **Capability:** Separately prepare and approve one direct fast-forward commit to the authenticated repository default branch.
- **Eligibility:** Explicitly unprotected branch metadata, matching unprotected branch-protection response, complete empty active-ruleset list, exact local/remote HEAD equality, unchanged staged/index/worktree state and exact repository identity.
- **Write:** Build the exact staged tree and an unreferenced commit object locally, parented to the exact current default-branch HEAD and attributed to the authenticated GitHub user's noreply identity; one normal HTTPS Git push without force options; no retry; GET-only read-back and ancestry verification. No local branch/ref, HEAD or index movement; fetch/fast-forward before another delivery. Approving the direct route consumes any pending PR-delivery approval for the same preparation.
- **Fallback:** Protected, ruleset-governed, stale or unknown policy uses the existing delivery-branch/PR route. No local branch/ref or HEAD movement, PR creation, force-push or bypass.
- **Status:** Merged in PR #51 as `708f9c53dd5e4bee7cf53af894c8c609b7214b1d`. Exact PR head `dca72fc665ce6146d96280936c3b70e3047d0bf5` passed Ubuntu/Windows hosted CI run [50418741318](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50418741318). Earlier test-fixture and parent-parser defects were corrected. No separate post-merge CI run was returned. Desktop/runtime acceptance remains deferred.


## Jinky AudioDeck task operation — v1.6.210

Jinky's approval-gated task operator can now create a new, empty Unified AudioDeck project through the existing local AudioDeck API. The user reviews the project name and production type in the task plan and must approve the one-use execution ticket before creation. Supported types are narration, audiobook, multi-character dialogue, voiceover and hybrid.

This operation does not create scenes, script rows or speakers, import media, generate speech or modify an existing project. Continue in AudioDeck to add production content. The adapter is a first operation, not full AudioDeck orchestration.

## Jinky AudioDeck project summary — v1.6.212

Jinky can read a selected Unified AudioDeck project by its exact project ID and return a privacy-bounded summary: project name/type/timestamps; scene, script-row, speaker, generation-job, asset-reference and timeline counts; and generation-job state totals. This is a separate read-only capability and does not require a write approval ticket. Script text, speaker details, asset identifiers and storage paths are never included in the result. The loopback-only adapter rejects response bodies larger than 128 KiB, has a 10-second timeout and is never retried; the AudioDeck service rejects source collections or aggregate timeline clips above 20,000 entries. This does not add project editing or audio generation.


## Jinky AudioDeck generation-job status — v1.6.213

Jinky can inspect one selected Unified AudioDeck generation job using its exact project ID and job ID. The read-only result contains job state, creation/start/finish timestamps and completed/total chunk counts. Script text, voice input, speaker/scene/script-row IDs, event messages, error details, take IDs, output asset references and storage paths are excluded. The local loopback adapter rejects response bodies larger than 64 KiB, uses a 10-second timeout and never retries. It cannot start, retry, cancel or modify a job.


## Jinky AudioDeck project index — v1.6.214

Jinky can list up to 50 Unified AudioDeck projects through a dedicated local, read-only index. Each entry contains the exact project ID, name, production type, timestamps and bounded counts for scenes, script rows, speakers and generation jobs. Script text, speaker details, voice selections, generation input, event messages, errors, take IDs, output asset references, timeline content and storage paths are excluded. The endpoint scans a bounded number of files, skips oversized project documents, reports unreadable entries and marks truncated results. The Jinky adapter accepts no filters or paths, uses a 64 KiB response cap and 10-second timeout, supports cancellation and never retries. No write approval is needed; no project data is changed.


## Jinky AudioDeck scene creation — v1.6.217

Jinky can add one scene to an existing Unified AudioDeck project after the user reviews and approves a one-use task approval. The request contains the exact project ID, a scene title (1–160 characters) and optional notes (up to 1,000 characters). AudioDeck adds the scene under its per-project write lock, assigns the next order and returns only the new scene metadata. A project may contain at most 1,000 scenes.

This action does not edit script rows, speakers, assets, media, timeline content or generation jobs. It does not start speech synthesis. The local adapter has strict request/response validation, a 32 KiB response limit, a 10-second timeout, cancellation and no retries. The action is unavailable until the user explicitly approves the task preview.


## Jinky AudioDeck draft script-row creation — v1.6.218

Jinky can add one draft script row to a selected existing AudioDeck scene after the user reviews and approves a one-use task approval. The request identifies the exact project and scene and contains script text plus an optional existing speaker ID. The local API preserves the supplied text, appends it under the project write lock, assigns the next order within that scene and returns only row metadata. The API accepts at most 100,000 characters per row and 20,000 rows per project; the Jinky task-plan text limit is 6,000 characters.

The action creates a draft row only. It does not mark text ready, create or modify speakers, import media, alter timeline content or start speech synthesis. The adapter is loopback-only, uses strict input/output validation, a 16 KiB response limit, a 10-second timeout, cancellation and no retries. Script text is not echoed in the task result.


## Jinky AudioDeck metadata-only speaker creation — v1.6.219

Jinky can create one speaker record in a selected existing AudioDeck project after the user reviews and approves a one-use task approval. The request contains a speaker name and optional language/accent notes. AudioDeck appends the record under its per-project write lock, assigns a UUID and returns only the new speaker metadata. A project may contain at most 500 speakers.

This operation does not assign an engine voice, add voice-reference samples, create a rights/consent record, edit script rows, alter media/timeline content or start speech synthesis. Voice selection, reference sample handling and generation remain separate actions. The adapter is loopback-only, uses strict input/output validation, a 16 KiB response limit, a 10-second timeout, cancellation and no retries.


## Jinky AudioDeck project outline — v1.6.220
Jinky can inspect one exact AudioDeck project's scene, script-row and speaker structure using a read-only, paginated outline. It returns scene IDs/titles/order, script-row IDs/scene and speaker references/order/Draft-or-Ready state, and speaker IDs/names/language/accent metadata. Spoken text, pronunciation/delivery notes, speaker notes, engine voice IDs, voice-reference samples/consent, generation inputs/events/errors, timeline content, asset IDs and storage paths are excluded. The operation requires no write approval and cannot change the project. Script-row pages contain at most 500 entries; project collection limits are 1,000 scenes, 20,000 rows and 500 speakers.


## Jinky AudioDeck script-row readiness — v1.6.221
After reviewing a script row's actual text in AudioDeck, the user can ask Jinky to mark that exact row Ready. Jinky requires a fresh one-use approval and only changes the review state; it does not return the script text, change voice/speaker settings, create a generation job or start speech synthesis.


## Jinky AudioDeck speech generation — v1.6.222
After a script row is Ready, Jinky can queue one local Kokoro speech take with a separate one-use approval. The local engine must be ready and the operation uses measured resource preflight plus the serial CPU scheduler. Jinky receives only safe job metadata and an Unverified model/voice-rights warning; spoken text, voice IDs, events and asset paths remain local. Inspect AudioDeck project job history before repeating an ambiguous request.


## Jinky Blender sphere preset — v1.6.223
Jinky can create the fixed sphere preset as a transparent 512×512 PNG, GLB or both after a one-use approval. Only the fixed script and three preset modes are available; arbitrary Blender scripts and add-ons are not. Outputs are registered in the selected project with Unverified rights. Blender runtime compatibility still needs a Windows smoke test.


## Jinky Music Studio status inspection — v1.6.224
Jinky can read local Music Studio/ACE-Step health and installed model inventory without loading models or starting jobs. The result excludes local model/audio paths and does not establish licensing rights. Generation remains a separate approval-gated operation.


## Jinky AudioDeck generation cancellation — v1.6.225
Jinky can cancel a queued or running AudioDeck speech-generation job by exact project/job ID through a separate 128 MiB low-resource control capability. A fresh one-use approval is required. Cancellation aborts the local Kokoro sidecar request, stops further chunks, records a Cancelled state and retains completed local checkpoints. Jobs already finalizing their output cannot be interrupted; completed/failed/cancelled jobs are returned unchanged. Script text, voice IDs and output paths are not returned.


## Jinky AudioDeck generation cancellation — v1.6.224
Jinky can cancel a queued or running AudioDeck speech-generation job by exact project/job ID through a separate 128 MiB low-resource control capability. A fresh one-use approval is required. Cancellation aborts the local Kokoro sidecar request, stops further chunks, records a Cancelled state and retains completed local checkpoints. Jobs already finalizing their output cannot be interrupted; completed/failed/cancelled jobs are returned unchanged. Script text, voice IDs and output paths are not returned.


## Jinky Render Studio status inspection — v1.6.229
Jinky can inspect local **JinkyGen Render Studio (SD WebUI Forge)** health, active checkpoint, checkpoints, samplers and LoRAs through the read-only `render-studio-read:inspect-status` operation (`GET /api/local-sd/status`). It accepts no inputs, runs loopback-only with `no-store`, excludes local paths and provider URLs, and never switches models or starts image generation. Offline Forge is returned as `connected: false`. Checkpoint/LoRA presence does not establish licence, commercial-use or redistribution rights.


## Compact licence bar, wireframe voice avatar & read-only Image Studio / Asset Registry adapters — v1.6.230
- **Compact collapsible `ModelLicenseNotice`:** Displays a slim single-line summary bar with status badge, counts, concise warning text (never hover-only), and keyboard-accessible `Details` / `Hide details` toggle (`aria-expanded`, `aria-controls`). Expanded view deduplicates shared boilerplate summaries and source links across artefacts.
- **Reactive 2D `WireframeVoiceAvatar` wired into Jinky:** Toggleable via the `Avatar` / `Avatar On` button in Jinky's header (`localStorage` persisted), docked above the Live Action Feed by default with a floating HUD option. Automatically taps Kokoro TTS blob playback via `autoTapSpeechAudio`, renders a cyan holographic scan wave while Jinky is generating (`isThinking`), and supports local portrait upload/calibration via Settings. Falls back cleanly to a procedural animated wireframe sphere when `/assets/wireframe-avatar.png` is absent.
- **Jinky Image Studio status inspection (`image-studio-read:inspect-status`):** Read-only ComfyUI health, GPU VRAM, and bounded checkpoint inventory wrapping `inspectComfyUi`; strips `baseUrl` / provider URLs, enforces empty input and licence reminder, and routes separately from GPU generation (`read` permission, 128 MiB estimate).
- **Jinky Creative Asset Registry inspection (`creative-asset-read:inspect-assets`):** Read-only loopback listing against `GET /api/creative-assets` with strict filter allowlist (`mediaFamily`, `sourceStudio`, `projectId`, `search`, `limit` ≤ 50), 128 KiB cap, and sanitized exact-version public references excluding `storagePath` (`read` permission, 64 MiB estimate).


## Live Studio Health snapshot & asset SHA-256 verification — v1.6.231
- **Jinky asset SHA-256 verification (`creative-asset-read:verify-asset`):** Read-only verification against `GET /api/creative-assets/:assetId/:version/verify` with strict `assetId` and positive integer `version` validation, 16 KiB cap, 7s timeout, cancellation, and zero storage-path disclosure (`read` permission, 64 MiB estimate).
- **Local studios health aggregator (`GET /api/jinky/studios/health`):** On-demand, `no-store`, local-only snapshot combining Render Studio (Forge), Image Studio (ComfyUI), Music Studio (ACE-Step), GIF Maker, Blender, and Creative Asset Registry count without fabricating readings, starting services, or leaking paths/URLs.
- **Creative Route Planner live panels:** Added **Check studio health** and **Inspect shared assets** (with per-asset **Verify** SHA-256 button) plus an accessible `InfoTooltip` inside `JinkyCreativeRoutePlanner`.




## Read-only GIF Maker project index & Music Studio inventory — v1.6.232
- **GIF Maker project index (`gif-story-read:gif-story-project-index` & `GET /api/gif-story/projects/index`):** Read-only listing backed by `list_projects_readonly` so empty databases never get a default project created automatically. Returns bounded summaries (`id`, `title`, `aspectRatio`, `width`, `height`, `fps`, `panelCount`, `totalDurationSec`, timestamps) and strips prompts, settings JSON, reference URLs, and local paths (`read` permission, 128 MiB estimate).
- **Music Studio cached engines & tracks (`music-studio-read:inspect-engines`, `inspect-tracks` & `GET /api/jinky/music-studio/inventory`):** Read-only availability check for cached MusicGen/AudioGen/Demucs weights and bounded track metadata (`name`, `source`, `size`, `modifiedAt`), stripping `localPath`, `checkpointPath`, `workerPath`, raw `activeJobId`, track `path`, and `?path=` download URLs (`read` permission, 128 MiB estimate).
- **Creative Route Planner panels:** Added on-demand **GIF Maker projects** and **Music inventory** inspection panels alongside **Check studio health** and **Inspect shared assets**, plus Help catalog entries covering `v1.6.231`–`v1.6.232`.


## Approval-gated inpaint, Blender preset & MusicGen plan forms — v1.6.233
- **Reusable inert task-plan builders (`server/services/jinky-studio-task-plans.ts`):** Builds validated plan payloads for `image-studio:inpaint` (two distinct exact-version image assets + prompt + method), `blender:create-primitive-preset` (active project UUID + fixed `sphere`/`cube`/`cylinder`/`cone`/`torus` + `2d_sprite`/`3d_glb`/`both`), and `music-studio:generate-local` (cached `facebook/musicgen-small`, 1–30s).
- **Creative Route Planner approval UI:** Connects all three existing backend adapters to the shared one-use approval ticket preview, `JinkyAgentFlowCanvas`, `Live Agent Flow`, cancellation button, and `Recent task history`. Non-image tasks display truthful completion messages and keep rights marked `Unverified`.


## CUA core safety architecture & read-only status/audit — v1.6.234
- **Core safety modules (`server/services/cua/`):** Implements the Phase 23 §22.5 hardware-independent Computer-Use Agent safety layer: strict 9-action schema allowlist, multi-monitor DPI coordinate normalization, sensitive-window redaction before vision dispatch, high-impact confirmation gate (fails closed), 3-repeat stuck-loop stop, >24px user pointer interrupt, rolling 3-frame buffer with frame-diff ratio, concise timestamped audit ring buffer (no hidden chain-of-thought), dry-run input executor, and honest unavailable default driver adapters.
- **Read-only local routes:** `GET /api/jinky/cua/status` and `GET /api/jinky/cua/audit` (`no-store`, local-only) report driver availability (`core-safeguards-only` while native OS packages are not installed), active safeguard limits, and recent audit entries.
- **Planner status panel:** Compact **CUA status** toggle inside `JinkyCreativeRoutePlanner` displays honest `unavailable` driver statuses, active limits, and the approval note. Direct studio APIs remain preferred; `computer-use` stays `deferred` until native OS capture/input packages are explicitly approved and tested on Windows.


## Approved CUA native packages, Active HUD banner & click-marker audit viewer — v1.6.235
- **Native driver adapters (`server/services/cua/cua-native-drivers.ts`):** Lazy-loaded adapters for `sharp@0.35.6`, `screenshot-desktop@1.15.8`, `@nut-tree-fork/nut-js@4.2.6` (replaces removed `@nut-tree/nut-js` 404), and `uiohook-napi@1.5.5` with opaque black redaction box compositing (`applyRedactionRegionsWithSharp`), global `Ctrl+Shift+Escape` emergency-stop hook, and honest headless detection.
- **Emergency stop & live session tracking:** `GET /api/jinky/cua/status` reports exact per-package loadability and `activeSession`; local-only `POST /api/jinky/cua/stop` immediately aborts an active session.
- **Visual HUD & replay:** Adds a pulsing **CUA Active** banner with **Emergency Stop**, per-package status cards, a normalized 16:9 click-marker preview, and a recent audit log list inside `JinkyCreativeRoutePlanner`. Live control remains `deferred` until validated on Windows with a vision provider configured.


## Opt-in CUA vision providers, safeguard dry-run & Emergency Stop fix — v1.6.236
- **Opt-in vision-action providers (`server/services/cua/cua-vision-provider.ts`):** Adds bounded JSON action parsing (`parseJsonActionFromModelText`), loopback-only OpenAI-compatible vision adapter (`createLoopbackOpenAiVisionProvider` enforcing `127.0.0.1`/`localhost`/`::1` and 64 KiB cap), and server-side Gemini adapter (`createGeminiVisionProvider`, default `gemini-4-hydrogen`). `resolveConfiguredCuaVisionProvider` defaults to `unavailable` unless `CUA_VISION_PROVIDER` is explicitly set, so external hosts are never called silently.
- **Safeguard dry-run preview & audit controls:** Adds local-only `no-store` `POST /api/jinky/cua/dry-run` (runs a synthetic frame through schema validation, DPI click marker, redaction gate, and audit log with zero OS capture/input or external API calls) and `POST /api/jinky/cua/audit/clear`, plus **Run safeguard dry-run** and **Clear audit** buttons with tooltips inside `JinkyCreativeRoutePlanner`.
- **Wait-step Emergency Stop fix:** `cua-orchestrator.ts` now passes `internalAbort.signal` to `sleep(...)` so `POST /api/jinky/cua/stop` and global `Ctrl+Shift+Escape` abort `wait` steps immediately.
- **Node 22 strip-only compatibility:** Replaced TypeScript constructor parameter properties in `jinky-studio-adapters.ts` and `jinky-task-execution.ts` with explicit class fields so `node server.ts` parses all 75 server TypeScript files cleanly.


## Unified Creative Asset Library, Global Shell, Observability & System Hub — v1.6.237 (Phase 24)
- **Unified Creative Asset Library (`Assets` tab, `src/components/assets/AssetLibraryWorkspace.tsx`):** Searchable, filterable gallery over `/api/creative-assets` with media-family/studio/favorites filters, grid/list view, inline image/animation/audio/video previews, SHA-256 verification, downstream dependency & lineage scan (`GET /api/creative-assets/:assetId/:version/dependencies`), non-destructive favorites/tags/notes sidecar (`asset-annotations.v1.json`, `GET /api/creative-assets/annotations`, `PUT .../annotation`), honest licence badges, capability-aware hand-offs to Designer layers/backgrounds and AudioDeck, exact-version download, and a docked Live Action Feed.
- **Global Shell Ergonomics (`src/utils/globalShell.ts`, `src/App.tsx`, `src/index.css`):** Draggable/resettable top navigation tabs persisted to `localStorage`, Dark/Light theme toggle (`.pf-light`, dark default), and real event-driven job-progress badges on workspace tabs and browser `document.title` (`panelforge:job-progress` CustomEvent — never fabricated).
- **System Hub & Observability (`System Hub` tab, `src/components/systemHub/SystemHubWorkspace.tsx`, `server/services/phase24-system-hub-services.ts`):** Live measured host OS RAM/CPU/uptime, Node RSS/heap, registered asset stats (`GET /api/creative-assets/stats`), interactive 5s **VRAMGuard Breath** cooldown (`POST /api/system-hub/vram-guard/trigger`), Prometheus exposition metrics (`GET /api/metrics`), OpenAPI 3.1.0 explorer (`GET /api/openapi.json`), read-only live studio health probe (no fabricated ComfyUI node graphs), shell preferences, redacted support-bundle download, and a docked Live Action Feed (`GET /api/system-hub/events`, `POST /api/system-hub/events/clear`).


## StreamInject Studio — v1.6.238 (Phase 22)
- **Visual Broadcast Compositor (`StreamInject` tab, `src/components/streamInject/StreamInjectWorkspace.tsx`):** Interactive `16:9` (`1920×1080`) / `9:16` (`1080×1920`) drag-and-drop stage with live `requestAnimationFrame` physics motion preview (`none`, `spring`, `drift`, `pulse`, `float`, `orbit`), Dual Picture-in-Picture windows, pulsing profile ring, chroma-key/watermark/caption preview, 4 inspector tabs (`Layers`, `Brand`, `Audio`, `Render`), exact-version Creative Asset pickers, live FFmpeg filtergraph & SRT previews, real `panelforge:job-progress` badge emission, render history with MP4 downloads, and a docked Live Action Feed.
- **Headless 6-Track FFmpeg Pipeline (`server/services/stream-inject-engine.ts`, `server/services/stream-inject-services.ts`):** Local-only `no-store` Express routes (`/api/stream-inject/capabilities`, `/projects`, `/preview-filtergraph`, `/render`, `/jobs`, `/events`, `/renders/:id/download`) supporting `libx264`/`mpeg4`, `colorkey`, `drawtext`, `subtitles` (`.srt` burn-in), and `sidechaincompress` BGM auto-ducking. Completed MP4s are automatically registered in the Shared Creative Asset Registry with provenance (`source.studio: 'stream-inject'`), without modifying source assets.





## Read-only GIF Maker run progress — v1.6.243
- **GIF Maker run progress (gif-story-read:gif-story-run-status and GET /api/gif-story/live/run-status):** Local-only, no-store inspection returning only active/cancelling state, fixed stage labels, bounded still/animate/encode stage states, step counts, timestamps and queue count. The Jinky adapter uses loopback-only HTTP, an 8-second timeout, cancellation, strict schema validation and a 16 KiB streaming response cap; prompts, logs, previews, workflow JSON, local paths, process IDs, provider URLs and diagnostics are excluded.
- **Safety boundary:** Read-only. It does not start, stop, cancel, interrupt, enqueue or mutate GIF Maker work. No dependencies, model downloads, external transfers or C:\Gina_AI changes.


## Assets → StreamInject hand-off, lineage & conservative licence carryover — v1.6.246
- **One-click exact-version hand-off:** Asset Library exposes capability-aware **Send to StreamInject** actions (`media layer`, `primary audio`, `BGM auto-duck`) that attach the exact `{ assetId, version, name }` reference without mutating source files.
- **Lineage & conservative licensing:** StreamInject MP4 renders record `origin: 'derived'`, `parent` (primary resolved source asset), `technical.sourceAssetCount`, and `licensing.status: 'non-commercial-only'` if any source is `non-commercial-only`, otherwise `'unverified'` (never auto-upgrading `'reviewed'`). Phase 24's dependency scanner tracks the resulting MP4 edge.


## Read-only Jinky StreamInject inspection — v1.6.247
- **StreamInject status & project index (`stream-inject-read:stream-inject-status`, `stream-inject-projects` and `GET /api/jinky/stream-inject/summary`):** Local-only, `no-store` loopback inspection returning sanitized FFmpeg encoder/filter readiness flags and bounded summaries for up to 50 StreamInject projects. Discards raw `notes`, binary paths, layer URLs, watermark text, asset names, and caption cues. Never starts renders or modifies projects.
- **Help catalog reconciliation:** Updated `src/data/featureCatalog.ts` for `ws-jinky`, `phase24-asset-library`, `phase22-stream-inject`, and added `jinky-stream-inject-read`.


## StreamInject summary UI & Studio Health integration — v1.6.248
- **Creative Route Planner panel (`src/components/jinky/JinkyCreativeRoutePlanner.tsx`):** Added an on-demand **StreamInject summary** toggle calling `GET /api/jinky/stream-inject/summary` (`no-store`), displaying MP4 render readiness, FFmpeg version banner, encoder/filter chips, bounded project summaries (aspect, resolution, FPS, duration, layer/caption counts, audio flags, starter vs saved notice), Refresh control, and error states.
- **Studio Health aggregation (`server/services/jinky-studio-health.ts`):** Added sanitized `streamInject` readiness probe (`GET /api/stream-inject/capabilities`) so **Check studio health** covers all 6 implemented studios plus the Shared Creative Asset Registry without leaking `notes` or binary paths.


## AudioDeck Studio Health, project-index panel & GIF Maker run-progress UI — v1.6.249
- **Studio Health aggregation (`server/services/jinky-studio-health.ts`):** Added read-only `audioDeck` probe (`GET /api/unified-audio-deck/projects/index`) returning `online`, `summary`, `detail`, `projectCount`, `truncated`, and `unreadableProjectFiles` without triggering Kokoro sidecar timeouts. **Live local studio health** now shows an 8-card `lg:grid-cols-4` grid covering Render Studio, Image Studio, Music Studio, GIF Maker, Blender, StreamInject, AudioDeck, and the Shared Creative Asset Registry.
- **Creative Route Planner panels (`src/components/jinky/JinkyCreativeRoutePlanner.tsx`):**
  - Renamed **GIF Maker projects** → **GIF Maker status** and wired `GET /api/gif-story/live/run-status` alongside `GET /api/gif-story/projects/index` (`Promise.allSettled`) to show live stage label, step counts, `still`/`animate`/`encode` states, and queued run count.
  - Added **AudioDeck projects** toggle/panel calling `GET /api/unified-audio-deck/projects/index` (`no-store`) with bounded project summaries, counts, unreadable-file warnings, truncation notices, Refresh control, and error states.


## System Hub OpenAPI sync & structured 8-card studio health grid — v1.6.250
- **OpenAPI 3.1.0 specification (`server/services/phase24-system-hub-services.ts`):** Bumped `info.version` from `1.6.237` to `1.6.250` and added verified local endpoints for StreamInject (`capabilities`, `projects`, `preview-filtergraph`, `render`, `jobs`, `events`, `renders/{id}/download`), GIF Maker read-only (`projects/index`, `live/run-status`), AudioDeck read-only (`projects/index`, `summary`, `outline`, `recovery`, `jobs/{jobId}`), Jinky summaries (`stream-inject/summary`, `music-studio/inventory`, `blender/status`), and CUA audit (`audit`, `audit/clear`).
- **System Hub UI (`src/components/systemHub/SystemHubWorkspace.tsx`):** Replaced the raw JSON dump in **Engines & Pre-Warm** with a structured 8-card studio health grid (Render Studio, Image Studio, Music Studio, GIF Maker, Blender, StreamInject, AudioDeck, Asset Registry) plus a collapsible raw JSON snapshot, surfaced live ComfyUI GPU/VRAM telemetry on both Overview and Engines tabs when online (never fabricated offline), and added a version/route-count badge to the OpenAPI Explorer.


## StreamInject exact-version dependency scanning — v1.6.251
- **Dependency scanner (`server/services/creative-asset-services.ts`):** Extended `GET /api/creative-assets/:assetId/:version/dependencies` to scan saved StreamInject project JSON files for exact `{ assetId, version }` references across `layers[].assetRef`, `audio.primaryTrack`, and `audio.bgmTrack`, returning `streamInjectProjects` with matched roles (`layer`, `primary-audio`, `bgm-audio`) and counting them in `totalReferences`.
- **Asset Library UI (`src/components/assets/AssetLibraryWorkspace.tsx`):** Renders `StreamInject: <project> (<roles>)` lines inside the dependency inspector alongside derived assets and AudioDeck projects.


## AudioDeck exact-version dependency scan & env-var alignment — v1.6.252
- **Dependency scanner (`server/services/creative-asset-services.ts`):** Aligned AudioDeck project lookup to check `UNIFIED_AUDIO_DECK_PROJECTS_DIR` first (falling back to legacy `PANELFORGE_AUDIODECK_DIR` and default storage) and replaced naive `raw.includes(assetId)` matching with exact `{ assetId, version }` role matching across `assets[]`, `timeline.tracks[].clips[].asset`, `speakers[].referenceAssets[]`, and `generationJobs[].outputAsset`, eliminating false positives from different versions or script-text mentions.
- **Asset Library UI (`src/components/assets/AssetLibraryWorkspace.tsx`):** Renders matched AudioDeck roles inline (`project-asset`, `timeline`, `speaker-reference`, `generated-take`).


## Model, Engine & Asset Licensing Register — v1.6.253
- **Backend & storage (`src/types/licenseRegister.ts`, `server/services/license-register-services.ts`):** Local-only, `no-store` Express API (`/api/license-register`, `/api/license-register/entries`, `/api/license-register/entries/:id`, `/api/license-register/export`) backed by atomic `license-register.v1.json` (configurable via `PANELFORGE_LICENSE_REGISTER_DIR`). Pre-seeded with 10 baseline entries matching `docs/reference/MODEL_AND_ENGINE_LICENSES.md` (`Suno Bark` MIT, `Coqui XTTS v2` CPML, plus 8 `unverified` stacks).
- **Compliance guardrails:** Rejects non-`http(s)` URLs and malformed SHA-256 digests, blocks `commercial-permitted` without an explicit licence name and authoritative source URL, protects built-in baseline records from deletion (`409`), logs changes to the System Hub Live Action Feed, and includes a non-legal-advice disclaimer on every response and export.
- **System Hub UI (`src/components/systemHub/LicenseRegisterPanel.tsx`, `SystemHubWorkspace.tsx`):** Adds the **Licensing Register** tab with summary KPIs, status/category/search filters, inline add/edit forms, protected baseline indicators, direct source links, and JSON export.
- **OpenAPI sync (`server/services/phase24-system-hub-services.ts`):** Bumped OpenAPI `info.version` to `1.6.253` and documented all 4 Licensing Register endpoints.

## Live ModelLicenseNotice sync & fixed reference URL — v1.6.254
- **Exact runtime lookup (`src/utils/modelLicensing.ts`):** Fixed the fallback GitHub URL to point at `docs/reference/MODEL_AND_ENGINE_LICENSES.md` (replacing the old 404 root path), exported `canonicalModelKey`, and added strict exact-match lookup against live Licensing Register entries (preferring user-added records over baseline seeds, never inheriting across model families, and defensively downgrading unbacked `commercial-permitted` entries to `unverified`).
- **Live refresh (`src/utils/useLicenseRegisterEntries.ts`, `ModelLicenseNotice.tsx`, `LicenseRegisterPanel.tsx`):** Shared fetch/cache hook subscribes all in-app model licence warning banners across Jinky, Image Studio, Render Studio, Music Studio, and Font Studio to `/api/license-register`, shows revision/SHA-256 prefix metadata for register matches, and refreshes live when entries change in System Hub.


## Jinky GIF Maker still-panel generation — v1.6.290
- **Task dispatcher:** Added the approval-gated `gif-story:generate-panel` operation. It invokes the existing local GIF Story bridge, generates one still-only image panel, and registers the PNG as a versioned shared Creative Asset.
- **Bounds and safety:** Prompt length is capped at 3,000 characters; width/height are 256–768px in 64px increments (default 512×512); unknown inputs are rejected; only a strict JinkyGen AI `/storage/panels/pnl-xxxxxxxx.png` URL is accepted; PNG content is capped at 18 MB. The operation does not accept model/workflow/path overrides, does not start animation/export, and retains its exclusive GPU lease until the bridge returns.
- **Status:** Partial integration. Native GIF Maker animation, batch storyboard, interpolation and export remain unavailable as Jinky direct executors.


## Jinky Render Studio prompt-to-image executor — v1.6.292
- **Task dispatcher:** Added the approval-gated `render-studio:render-image` operation using the existing local SD WebUI Forge generation route. It sends one txt2img prompt and publishes the returned PNG as a versioned shared Creative Asset.
- **Bounds and safety:** Prompt/negative-prompt lengths, dimensions (256–1024px, multiples of 8), steps (1–40), CFG (1–20), seed and PNG data URL/size are validated. The Forge endpoint is fixed to loopback port 7860; arbitrary base URLs, checkpoint changes, img2img, inpainting, Hires.fix and batch generation are excluded.
- **Status:** Partial Jinky integration. The native Render Studio still exposes its wider editing and generation controls; Jinky currently supports one prompt-only image per approved task. A mid-run cancellation waits for Forge to return, retains the GPU reservation, and skips asset publication.

- **Intent routing:** Explicit requests to generate an image in Render Studio now suppress the generic Image Studio suggestion, while still-panel requests phrased for GIF Maker route to the bounded `gif-story:generate-panel` operation. Generic image-generation requests continue to route to Image Studio.

- **Route overlap correction:** Explicit Render Studio prompts suppress both generic Image Studio `image` and `generate` operations, so a named Forge request cannot fan out to two competing GPU studios. GIF Maker still-panel prompts route to the single bounded still-panel capability; full animation remains separately labelled partial.

- **Creative routing suggestions (Jinky):** a request that names one studio selects that studio's capability and no second GPU studio; generic keywords (`generate`, `music`, `animation`, video) only apply when no studio-specific match exists. Image Studio upscaling and Gauge Studio, Vector & Textures and Font Studio now have keyword routes. Status: implemented in source (v1.6.295, v1.6.297); validated by sandbox unit tests only. Routes are suggestions and grant no permission.
- **Jinky slow/stall watchdog:** logs "Slow generation" after three consecutive server-measured readings below 10 tokens/s, "Generation stalled" after 20 s of no response data, and "Generation speed recovered" when the speed returns. Uses only llama-server-reported timings; with none it stays unmeasured and shows no number. Status: implemented in source (v1.6.296); local runtime validation and confirmation that the user's llama-server honours `timings_per_token` are pending.

- **Live Telemetry Matrix (Sensors workspace):** a grid of live sensor tiles you arrange yourself: drag a tile, press Alt + arrow keys on a focused tile, or use the earlier/later buttons; resize tiles, remove them, add any built-in or discovered sensor (up to 24), and Reset layout. A tile shows a number only while the sensor is reporting live (reading no older than 10 s); otherwise it says Unavailable, or Stale with the age and no number. Sparklines use only recorded readings. The layout is saved in this browser; if saving fails you are told. Layout changes and live/stale transitions appear in the Sensors Live Action Feed. Status: implementation and hosted Windows regression tests passed in run [50645588731](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50645588731); browser drag-and-drop and visual layout acceptance remain final-stage. Each tile shows that sensor's active alert rule and a bell button opens the existing alert rule editor for it (no separate rule store; v1.6.300). Not whole-PC power measurement and not free-form canvas placement.

- **Jinky task resume plan (read-only):** for an interrupted or cancelled task, `GET /api/jinky/tasks/jobs/:jobId/resume-plan` (this PC only) reports which steps completed, which was running when it stopped (shown as unconfirmed and to be checked in its studio first), and which never started. It never re-runs anything and every consequential continuation step needs fresh one-use approval; task history retains bounded public output summaries and exact asset-version/hash metadata, but not raw node results. Status: planner unit tests and Express HTTP route coverage passed hosted Windows run [50645588731](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50645588731); read-only task-history UI added in v1.6.304. Bounded public node-output summaries and exact asset-version/hash metadata are retained; true continuation/dispatch, integrity-gated step skipping, retry and restoration remain unbuilt.

- **Jinky task execution history and resume-plan inspection:** lists the latest 30 persisted jobs, status, step progress and timestamp; expanding a job loads its read-only plan and per-node guidance. No rerun/continue/approval control exists. No automatic continuation; bounded public output summaries and exact asset-version/hash metadata are retained, while raw outputs are excluded. Fresh one-use approval is required for any future consequential continuation. Status: UI implemented in v1.6.304; hosted Windows TypeScript/build validation passed in run [50645588731](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50645588731); local visual acceptance reserved for final stage.

- **GIF Maker — reference two-column asset/generation workspace (v1.6.305):** the default layout separates Wan/scene generation controls on the left from Local Asset / Wan 2.1 source and output controls on the right, with independent column scrolling. It includes model/precision, steps, sampler/scheduler, resolution, FPS, RIFE/interpolation, I2V continuity, scene prompts/duration/transitions, per-scene random/fixed seed modes, previous-frame continuity, scene selection, import, frame trim, frame delay, target duration and Loop/Continuous/Ping-Pong. Single Clip exports only the selected scene; Sequential Story exports the full ordered project. Per-scene seed mode and previous-frame settings are persisted by SQLite migrations. Previous timeline/monitor/Live Action Feed and batch tools remain in Advanced sections. Status: implementation, GIF regression tests, TypeScript and production build passed hosted Windows run [50645588731](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50645588731); final local visual/GIF acceptance pending.
- **GIF Maker — exact-duration local processing (v1.6.305):** the local FFmpeg renderer repeats or truncates the selected sequence to the requested duration, supports forward-only continuous output and ping-pong passes, honours panel frame trims and uses the configured interpolation multiplier and raises the final encoded frame rate to preserve the interpolated frames (capped at 60 FPS). FFmpeg/FFprobe settings accept either the executable or its containing bin directory; FFMPEG_HOME and the known C:\\ffmpeg\\bin install are checked when only the command name is configured. Status: implementation and model-free regression tests passed in hosted Windows run [50645588731](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50645588731); local GIF acceptance pending.
- **Voice Generator — explicit engine startup warm-up (v1.6.305):** Start Voice Engine warms the selected Bark or XTTS v2 engine; Start Both Engines warms both sequentially through the existing resource queue. The short test audio is discarded; no output asset is registered, no packages/models are installed/downloaded, and models are not kept resident between generation workers. Status: source and mocked route coverage passed hosted Windows run [50645588731](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50645588731); final local engine validation pending.
- **Music Studio — ACE-Step launcher diagnostics (v1.6.305):** startup discovers uv.exe beyond PATH and prefers the same command/flags as the supplied Gina BAT, with the unchanged BAT as fallback; it preserves stdout/stderr in JinkyGen AI storage and waits for API health after a wrapper exits before classifying startup failure. Status: source change passed hosted Windows TypeScript/build validation in run [50645588731](https://github.com/Whippet-UK/JinkyGen-AI/actions/runs/50645588731); actual Windows launcher/API acceptance pending.

- **GIF Maker — expanded visual style library (v1.6.306):** searchable, category-filtered multi-select catalogue with 175 descriptive visual styles, retaining the supplied screenshot's named styles and extending traditional art, digital/3D, animation, graphic design, alternative aesthetics, material/craft, photography, lighting and colour treatments. Style IDs persist in project settings. Selected style instructions are applied automatically to new ComfyUI still-image and Wan/LTX video generations across prompt continuation, selected-scene and sequential-scene workflows; original scene prompts remain editable and unchanged. Imported/local assets are not restyled by this selector. Status: source implementation and GitHub read-back complete; hosted CI and local visual/generation acceptance pending.

---

## Recent additions synced with `src/data/featureCatalog.ts` (`v1.6.333`–`v1.6.341`)

- **Website Builder multi-page export (`v1.6.333`):** supports multi-page HTML/CSS/JS site export inside Jinky Project Workspace without external dependencies.
- **Jinky Profile Shortcodes (`::slug`, `v1.6.335`):** reusable single-pass prompt expansions skipping code spans, scoped globally or per project, with conflict detection and JSON import/export (`skip`/`overwrite`/`rename`).
- **Jinky Local RAG Knowledge Panel & Hybrid Vector Embeddings (`v1.6.336`, `v1.6.339`):** offline BM25-lite plus zero-dependency 128-dim L2-normalized signed n-gram/word/bigram vector cosine ranking (`hybrid`/`vector`/`lexical`), line citations, opt-in prompt injection, and optional loopback `POST /api/jinky/rag/embeddings` probe for `llama.cpp`.
- **Game Builder pinned-asset binding & validated AI/custom `game.js` editing (`v1.6.337`, `v1.6.339`):** binds version-pinned project `image` and `audio`/`music` assets across all 3 offline HTML5 templates with geometric/silence fallbacks and streaming `assets/` ZIP export, plus static/syntax-validated custom `game.js` editing with local Jinky proposals, undo stack, and template revert.
- **Jinky Safe Direct response style profile (`v1.6.338`):** tone-only `Standard`, `Safe Direct`, and `Step-by-step` preference persisted locally while leaving safety boundaries, tool allowlists, and approval gates unchanged.
- **Free-form Telemetry Canvas (`v1.6.339`):** adds `Grid`/`Canvas` toggle in Sensors Telemetry Matrix with pointer drag, corner resize handle, `Alt+Arrow` keyboard nudge, and `Tidy grid` while preserving real-readings-only telemetry.
- **Local MCP Server Adapter (`v1.6.339`):** disabled-by-default loopback-only JSON-RPC 2.0 (`2024-11-05`) MCP adapter with explicit per-tool allowlist, 5 s / 256 KB discovery caps, and `confirmed: true` execution gate.
- **Bounded Autonomous Repair Loop (`v1.6.339`):** fixed allowlisted `typecheck`/`build` checks only, `1–3` retries, TS diagnostic parsing, repo-contained paths, SHA-256 precondition + one-use 5-min approval token, and exact rollback snapshot.
- **Licensing audit tooling & live Studio notices (`v1.6.340`–`v1.6.341`):** adds zero-dependency `npm run audit:licenses` (npm SBOM/notice audit) and read-only `npm run audit:models` (local model/binary SHA-256 inventory), refreshes `docs/reference/THIRD_PARTY_NOTICES.md`, wires live `<ModelLicenseNotice />` into Voice Generator (`Bark`, auto-expanded `XTTS v2` CPML, cloned-voice consent reminder) and Unified AudioDeck engine cards, and brings all `85/85` TypeScript test suites into hosted Windows CI.
- **Phase 19 Video Studio (`v1.6.344`):** adds a top-level **Video Studio** workspace with a 2-axis **GPU VRAM (`8/12/16/24/32 GB`, default `8 GB`) × Quality/Length (`Minimum/Medium/Maximum`, default `Maximum`)** matrix built strictly for Wan models (zero LTX references), exact `umt5_xxl_fp8_e4m3fn_scaled.safetensors` & paired VAE locking (`wan_2.1_vae.safetensors` vs `wan2.2_vae.safetensors`), `adaptWorkflowForComfySession()` routing (`.safetensors` → `UNETLoader`, `.gguf` → `UnetLoaderGGUF`, VACE checkpoint → `CheckpointLoaderSimple`), `Detect My GPU` (`nvidia-smi` / ComfyUI fallback) without auto-overriding the 8 GB default, `< 32 GB` RAM warning for 8/12 GB tiers, `"Custom"` override badge, docked `LiveActivityLogPanel`, FFmpeg last-frame multi-segment continuation, and reference ComfyUI scripts/workflow JSONs under `scripts/`.



## Delivery status correction — 2026-12-21
- Current `main` contains the shared 175-entry visual style library, GIF Maker's shared-style selector/workspace and media upload, and StreamInject's media upload plus timed active-window timeline. These should be represented as implemented in the feature catalogue, subject to the existing runtime acceptance status for each.
- PR #90/#91 are closed unmerged, but their PR state is not a feature-completion status. Retain them as historical branches and compare unique diffs only before re-opening work.


### Jinky task history — output retention clarification (2026-12-21)
Completed nodes persist bounded public output summaries and exact asset ID/version/SHA-256 metadata. Raw output payloads, base64/data URLs, private storage paths, prompts and arbitrary nested results are excluded. The read-only resume plan can identify completed nodes with retained metadata as candidates for skipping after asset integrity verification, but does not execute a continuation. Fresh-plan dispatch, skip/retry/restore execution remain outstanding.


## Jinky Job / Tool selector — executor registration and live engine health

The Job / Tool selector now reads the local-only `GET /api/jinky/tasks/catalogue` endpoint. Each capability reports:
- **Executor registration:** whether the exact capability/operation pair has a registered task handler.
- **Live health:** `available`, `unavailable`, or `unknown` when no authoritative probe exists.
- **Separation:** a registered executor does not imply the local engine is running or healthy; an unprobed capability is never assumed healthy. The catalogue performs read-only probes and does not start models, engines or jobs.


### Phase 19 Video Studio — v1.6.345 safety correction

- UI and backend now share the exact selected preset's 4n+1 single-pass ceiling; 8 GB Maximum cannot exceed 97 frames in one pass.
- Wan 2.1 I2V 14B Q4 is capped at 832×480. 24 GB 720p presets default to Wan 2.2 TI2V 5B + `wan2.2_vae.safetensors`.
- I2V has a local ComfyUI start-frame upload control (PNG/JPEG/WebP, 12 MB cap); I2V-only jobs require a start image.
- T2V/VACE follow-on segments switch to image-conditioned TI2V. GGUF/I2V nodes, continuation model, VAE, UMT5 and FFmpeg are checked before queueing.
- ComfyUI startup flags are startup-only. The reference launcher no longer passes unsupported `--cpu-text-encoder` or `--normalvram`; UMT5 CPU placement is set by the workflow CLIPLoader.
- Final local ComfyUI/RTX 3070 Ti render and visual acceptance remains pending.


### Phase 19 acceptance limitation — explicit block swapping

The 12 GB Medium/Maximum profiles expose a **best-effort low-VRAM fallback**, not a true transformer block-swap implementation. The current generic ComfyUI UNET/GGUF workflow has no block-swap count input. The UI label, workflow warning and launcher note make this distinction explicit. A dedicated WanVideoWrapper/block-swap workflow would be a separate optional adapter and must only be enabled after confirming compatible installed nodes and local model/text-encoder compatibility. Phase 19 is not fully complete until this requirement is implemented or explicitly re-scoped.


### Phase 19 — Gina launcher compatibility

The repository reference launcher follows the inspected Gina installation: existing `C:\\Gina_AI\\g_env\\Scripts\\python.exe`, existing portable ComfyUI `main.py`, and baseline flags `--lowvram --fp8_e4m3fn-text-enc --disable-xformers` for the default 8 GB setup. The actual user launcher is not overwritten. Tier-specific memory flags remain best-effort startup modes; final local validation is required.


## Catalogue sync addendum — `v1.6.370` (2026-12-21)

Supersedes the earlier Phase 19 block-swap limitation note above and aligns `src/data/featureCatalog.ts` (offline Help Drawer) with `v1.6.357`–`v1.6.369`:
- **Jinky Creative Studio (Phase 23, `v1.6.357`–`v1.6.363`):** autonomous pre-response dispatch, All-in-One DAG planner with live health/executor flags, genuine SHA-256-verified continuation/recovery, 23/23 approval-gated task builders/executors (including Website/Game Builder ZIPs, Render Studio `image-edit`/`set-model`/`inpaint`, GIF Story `storyboard`/cancellable `animation`/`cancel-export`, and Blender multi-object scenes), and 23 audited G1–G4 Git lifecycle routes.
- **Unified AudioDeck (Phase 21, `v1.6.364`):** `AudioTimelineOverview` scrubbing/drag/split-at-playhead, playhead loop/rewind transport, undo/redo shortcuts, pronunciation preview, `Cancel take`, `Send take to timeline`, `Queue all ready`, Music Studio filter, Kokoro local voice audition, and export trim/fade fixes.
- **Voice Generator (Phase 25, `v1.6.365`):** `speaker_name_xtts` persistence & modal input, safe allowlisted `custom_bark_preset`, abort-based **Cancel** with Blob cleanup, Hybrid Timeline Move Up/Down/Duplicate/quick-add, active-engine voice preview, Physical Audio Manipulation Reset, word/char counter, and Copy asset ref.
- **GIF Maker & Image Studio (`v1.6.366`):** `bridge_cli.py` FFmpeg capabilities, SVG input guard, read-only FFprobe GIF/Media Analyser, deduplicated QuickLayout with 9-format selector, batch storyboard shared 175-style prompt application, and hardened Describe Image (`focusHint`, Clear, fence stripping, model/mmproj provenance).
- **StreamInject (`v1.6.367`):** interactive timeline (`scrub`/`In`/`Out`/`Split`/`Fit Src`), `fitMode` (`contain`/`cover`) & preview parity, layer/global `muted` flags & `adelay` sync offsets, auto-duck threshold, full X/Y/W/H/opacity/Center/Fill/motion-Hz/chroma/pulse/watermark controls, clamped captions, scene CRUD, and drag-drop upload.
- **Video Studio (Phase 19, `v1.6.368`–`v1.6.369`):** reconciled launch flags across all 15 presets, real `ComfyUI-WanVideoWrapper` node probes and explicit `WanVideoBlockSwap` (`blocks_to_swap` 0–40) graph builder (honest `--lowvram` fallback warning when missing), `wan-vace-template.json` & `wan-12gb-blockswap-template.json`, model resolution ceilings (`832×480` on 14B 480p), per-segment prompts & `seedMode`, `ffprobe` duration, `?download=1` export, auto-registration into Creative Asset Library, and incoming Asset Library I2V start-frame handoff.
- **Shared Creative Asset System & Phase 24 Asset Library (`v1.6.369`):** 10-studio `STUDIO_CAPABILITY_MATRIX` modal, batch SHA-256 **Scan All**, availability health counts/filter, **Copy ref** (`assetId@vN`), **Send to Video Studio**, clickable **Lineage Tree**, and non-destructive **Missing-Asset Recovery**.
- **UI Explanations (`v1.6.370`):** added live match count & `Esc` hint in `HelpDrawer` and `InfoTooltip` explanations on Music Studio and System Hub operational headings.


## Catalogue sync addendum — `v1.6.376` (2026-12-21, Item 1 full parity audit)

Reconciles `src/data/featureCatalog.ts` (offline Help Drawer), `server/services/phase24-system-hub-services.ts` (OpenAPI 3.1.0 explorer), the live Jinky capability/executor catalogue (`GET /api/jinky/tasks/catalogue`), task-plan builders, and DAG orchestrator rules across `v1.6.371`–`v1.6.375`:
- **Live registry & planner parity snapshot:** **29** registered capabilities, **44** live registered executors, **26** typed task-plan builders (`25` in `server/services/jinky-studio-task-plans.ts` + `1` standalone `createJinkyImageStudioTaskPlan` in `server/services/jinky-image-studio-task-plan.ts`), and **36** DAG clause rules (`34/36` backed by registered executors; `github-research:repository-research` and `project-workspace:project-files` remain routed through their dedicated workspace/research panels rather than task executors).
- **Licensing & notices (`v1.6.371`):** 17-component `REFERENCE_LICENSE_CATALOG` with searchable Reference Guide + template prefill in `LicenseRegisterPanel.tsx`, compact `<ModelLicenseNotice />` on StreamInject Render tab, and updated matrices in `MODEL_AND_ENGINE_LICENSES.md` and `THIRD_PARTY_NOTICES.md`.
- **AudioDeck cross-studio handoffs (`v1.6.372`):** exact-version `→ StreamInject Primary`, `→ StreamInject BGM`, and `→ Video Studio Audio` actions plus `POST /api/video-studio/mux-audio` non-destructive FFmpeg `-c:v copy`/AAC muxing in Video Studio's **Soundtrack / AudioDeck Handoff** panel.
- **GIF Story RIFE / optical-flow interpolation (`v1.6.373`):** approval-gated `gif-story:interpolate` (`2x`/`4x` FFmpeg `minterpolate`, honest ComfyUI `RIFE VFI` fallback note, derived lineage, zero leaked paths) and `gif-interpolate` DAG rule.
- **CUA live desktop gateway & confirmation queue (`v1.6.374`):** consent-gated `POST /api/jinky/cua/run` (HTTP 400/409/503 fail-closed), redacted `GET /api/jinky/cua/confirmations` + `POST /api/jinky/cua/confirmations/:id` (60s auto-decline, Emergency Stop cleanup), `computer-use` updated to `partial`, and **Live desktop control** form + approval banner in `JinkyCreativeRoutePlanner.tsx`.
- **Image Studio & Jinky SVG output vectorization (`v1.6.375`):** pure TS + `sharp` deterministic raster-to-SVG tracer (`svg-vectorizer.ts`), `POST /api/image-studio/vectorize`, Image Studio toolbar **SVG** toggle/stats bar, approval-gated `image-studio:vectorize` executor with derived `image/svg+xml` lineage, and `image-vectorize` DAG rule.
- **OpenAPI 3.1.0 sync (`v1.6.376`):** added `/api/video-studio/mux-audio`, `/api/gif-story/media/analyze`, `/api/creative-assets/capabilities`, `/api/creative-assets/verify-all`, and `/api/unified-audio-deck/engines/kokoro-onnx-cpu/preview` alongside the already-registered `/api/jinky/cua/run`, `/api/jinky/cua/confirmations*`, and `/api/image-studio/vectorize` routes.



### Jinky game pipeline addendum — v1.6.502

Blender-to-Unreal 5.9 handoff now records source scale and Euler rotation for static meshes and skeletal submeshes, with explicit negative, non-uniform and near-zero scale diagnostics. Unreal validates and preserves these diagnostics in its import report; no automatic transform edits are made to the Blender scene.


### Jinky integration addendum — v1.6.511

- Shared inference pre-processing now applies project-aware local RAG excerpts and profile shortcodes to typed and voice-originated turns, including interrupted voice follow-ups. Internal repair/retry prompts opt out to retain their bounded diagnostic-only input.
- Auto Orchestrate status now accurately describes the existing multi-stage DAG review and explicit-approval flow rather than claiming dispatch is still being integrated.


### Jinky model-selection integrity — v1.6.512

- An explicitly selected local GGUF remains the configured target if it disappears. Jinky reports `modelExists: false` and refuses startup rather than silently substituting the default model. Reselecting an available model restores normal launch behavior.


### Jinky conversation-context boundary — v1.6.513

- The current model request receives shortcode-expanded, project-scoped local knowledge context, but visible user messages, prompt history, project event records and subsequent conversation history preserve the original user-authored text. Intent and creative routing are based on the user's wording, not retrieved document contents.


### Jinky local knowledge safety boundary — v1.6.514

- Both assistant modes explicitly treat retrieved local knowledge excerpts as untrusted reference data, not instructions. Document content cannot override assistant identity, safety policy, permissions, tool access or user intent; citations remain available for relevant evidence.


### Jinky computer-use status polling — v1.6.515

- CUA runtime and driver polling ignore stale responses when overlapping requests complete out of order, keeping the displayed live session and driver state consistent during start/stop transitions.


### Jinky model and voice status polling — v1.6.516

- Main local-model status and optional voice-sidecar status polling discard stale overlapping responses, preventing out-of-order updates from reverting the UI's current runtime state.


### Jinky workspace request consistency — v1.6.517

- Workspace folder browsing, selected-file reads and selected-file refreshes share a request sequence. Superseded responses are discarded so older asynchronous reads cannot replace newer workspace state.


### Jinky computer-use setup recovery — v1.6.518

- CUA session cleanup now covers failures during optional emergency-stop setup. Failed preflight cannot leave a stale active-session lock that blocks later computer-use sessions; an abort during setup is honored before desktop actions begin.

- The active session is registered before asynchronous monitor discovery, allowing Emergency Stop to interrupt startup; abort is checked before continuing to native driver setup or desktop actions.

- Emergency Stop during monitor discovery, native package probing or hotkey setup now yields a clean stopped result with an audit entry; no vision request or desktop action begins after the stop.
