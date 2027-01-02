## Video Studio Soundtrack nested in preview & StreamInject missing framed preview window / live progress — v1.6.617 (2027-01-02)

- **Symptom (confirmed via user screenshots of `localhost:3000`):**
  - Video Studio still showed `Soundtrack / AudioDeck Handoff` inside the `#080A0E` Output Preview area and lacked step-by-step ComfyUI WebSocket progress/intermediate preview frames.
  - StreamInject had no framed preview window card (`Stage Preview IDLE` spanned edge-to-edge), had a hand-rolled bottom `Live Action Feed` outside a preview card, and had no embedded MP4 playback player or real render progress bar.
- **Attempted fix (`v1.6.617`):** Replaced the partial `v1.6.614` layout tweaks with Image-Studio-matched framed preview windows in both studios, real ComfyUI WebSocket + SSE progress/preview streaming in Video Studio, real FFmpeg `-progress pipe:1` / RGBA frame progress + inline HTTP byte-range MP4 streaming in StreamInject, docked `LiveActivityLogPanel` (`variant="preview-dock"`) inside both preview cards, and moved Soundtrack/AudioDeck Handoff outside Video Studio's preview card.
- **Verification issue caught & fixed during `v1.6.617`:** `lint_applet` (`tsc --noEmit`) flagged `activeJobRef` narrowed to `never` in `server/services/video-studio-services.ts`, revealing that `POST /api/video-studio/jobs` had not yet wired `ensureComfyWs()`, `activeJobRef`, `activePromptId`, `activeNodeTypes`, `client_id`, and `setLiveStage()`. Wired all of them cleanly and re-verified.
- **Status:** Verified in Linux (`compile_applet` PASS, `lint_applet` PASS, 35/35 Video Studio & StreamInject tests PASS, dev server restarted). Live Windows visual layout, ComfyUI WebSocket step/preview frames, and StreamInject render playback remain pending user sync/restart and confirmation.

## Image Studio SSE preview mismatch, Describe fallback, Vision timeout, IP-Adapter v2+ detection & Asset delete ENOENT — v1.6.614 (2027-01-02)

- **Symptoms reported:**
  1. Image seemed stuck in Describe instead of Slot 1; returning to Image Studio appeared to trigger/replay generation; Jinky image generation stalled until tab switch; Vision Describe aborted with timeout.
  2. IP-Adapter logged `"IP-Adapter custom nodes not installed in ComfyUI — skipped without failing."` despite model files installed under `C:\JinkyGen-AI\ComfyUI_windows_portable\ComfyUI\models\ipadapter\` and `models\loras\`.
  3. Asset delete failed with `ENOENT: no such file or directory, open 'C:\JinkyGen-AI\storage\jinky-projects\cartellife3d\project.json'`. User also reported assets disappearing on refresh.
  4. Video Studio and StreamInject preview windows were too small and lacked Image Studio-style live status/output info bars.
- **Evidence / causes:**
  1. `image-studio-services.ts` emitted SSE `preview: { seq, src }` while `ImageStudioWorkspace.tsx` read `snap.previewDataUrl` and treated `preview` event payloads as raw strings; `lastLogSeqRef` started at `0` on remount so old logs replayed; `ImageInputDeck.tsx` silently rendered `activeGeneratedUrl` inside the Describe box when `describeSource` was empty; Vision `/describe` timed out at `45s`.
  2. `image-studio-services.ts` required legacy `IPAdapterApply`, missing `ComfyUI_IPAdapter_plus` v2+ `IPAdapterAdvanced` / `IPAdapter` and `IPAdapterModelLoader` + `CLIPVisionLoader` fallback.
  3. `creative-asset-services.ts` `findAssetDependencies()` threw on `ENOENT` when any `jinky-projects/<dir>/` lacked `project.json` (such as UE 5.9 folder `cartellife3d`). Also note: `server/services/storage/creative-assets/registry.v1.json` is not covered by `.gitignore`'s root-level `storage/creative-assets/` rule and contained stale `/tmp/` fixture entries (flagged for user review; not silently wiped).
- **Attempted fixes (`v1.6.614`):** Patched SSE parsing and idle log seeding, explicit Describe source selection, `150s` Vision timeout, full IP-Adapter v2+ node discovery/wiring with clear missing-custom-node diagnostics, `ENOENT` ignore inside `findAssetDependencies()` with regression test, and larger Image-Studio-style preview containers + collapsed Video Studio preset matrix.
- **Status:** Verified in Linux (`compile_applet`, `lint_applet`, 47/47 targeted tests PASS). Live Windows ComfyUI/IP-Adapter/Jinky runtime behavior and asset persistence across Windows refreshes remain pending user verification.

## Gmail & Google Drive returned HTTP 403 access denied — v1.6.598 (2027-01-01)

- **Symptom:** User saw `"Gmail access was denied. Disconnect and sign in again to approve Gmail access."` and `"Google Drive access was denied. Disconnect and sign in again to approve Drive access."` in **Jinky → Workspace**.
- **Causes (evidence from source review; live 403 payload pending user re-check):**
  1. `src/utils/googleCalendarAuth.ts` did not set `prompt: 'consent'` or `include_granted_scopes: 'true'`, so re-signing in after Gmail/Drive permissions were added could silently reuse a prior Calendar-only grant or leave checkboxes unshown.
  2. `src/components/jinky/JinkyWorkspaceTabs.tsx` discarded Google's actual HTTP `403` error reason/message, hiding whether the issue was missing scope consent (`insufficientPermissions` / `ACCESS_TOKEN_SCOPE_INSUFFICIENT`) or a disabled API in Google Cloud project `gen-lang-client-0953933539` (`accessNotConfigured`).
- **Attempted fix (`v1.6.598`):** Added `createGoogleWorkspaceProvider(forceConsent)` (`prompt: 'consent'`, `include_granted_scopes: 'true'`), structured `reason` extraction + `formatWorkspaceErrorInfo()` in `src/utils/googleWorkspaceApi.ts`, displayed Google's real returned error detail in `JinkyWorkspaceTabs.tsx`, wired a one-click **Re-approve permissions** button in `JinkyGoogleCalendarPanel.tsx`, and auto-reloaded Gmail/Drive tabs on token refresh.
- **Status:** Attempted fix verified by automated tests (`tests/google-workspace-api.test.ts` 3/3), `compile_applet`, and `lint_applet`; awaiting live user confirmation after re-approval.
- **Confirmed root cause (`2027-01-01`, from user paste of `Google returned:`):** Google returned `accessNotConfigured` on Cloud project **`54791147957`** (`"Gmail API has not been used in project 54791147957 before or it is disabled."`), NOT `firebase-applet-config.json`'s `176654445906` (`gen-lang-client-0953933539`). `54791147957` does not appear in the repo; user's OAuth client/token is tied to `54791147957`. User also noted `"No recent Gmail messages found."` / `"No Google Drive files found."` still appeared underneath the error banner.
- **Follow-up fix (`v1.6.599`):** Removed hardcoded `gen-lang-client-0953933539` from `formatWorkspaceErrorInfo()`, extracted the real project number & safe Google Cloud Console enable URL dynamically into clickable **Enable API** buttons, and hid empty-state boxes whenever an error is present across Calendar, Gmail, and Drive.
- **Current status:** Code fix verified (`tests/google-workspace-api.test.ts` 3/3, `compile_applet`, `lint_applet`); live Gmail/Drive resolution requires enabling **Gmail API** and **Google Drive API** on project **`54791147957`**.

## Routing blocked calendar/meeting lookups & misclassified set-reminder writes — v1.6.594 (2026-12-31)

- **Symptom:** Running the full 790-test Node/TS suite failed `tests/jinky-direct-job-routing.test.ts` (`"What's on my calendar tomorrow?"` returned `'chat'` instead of `'task-plan'`, and `"Set a reminder to review the release notes tomorrow."` returned `requiresApproval: false`).
- **Root cause:** `isInstructionalQuestion` matched `/^what\b/` and `/^when\b/` unconditionally, blocking read-only personal-resource queries; and `readOnlyIntent`'s write-verb exclusion regex omitted `set|remind`, so `"review"` flipped `"Set a reminder to review..."` to read-only.
- **Fix:** Allowed non-instructional `what`/`when` queries targeting calendar/event/meeting/appointment/reminder/todo/email resources through to `task-plan`, and added `set|remind` to the write-verb exclusion regex in `src/utils/jinky-direct-job-routing.ts`.
- **Status:** Confirmed by automated tests (`18/18` passed in `tests/jinky-direct-job-routing.test.ts` and `tests/gif-maker-asset-registration.test.ts`).

## Music Studio worker path missed root music-studio-engine.py — v1.6.594 (2026-12-31)

- **Symptom:** `server/services/music-studio-services.ts` looked for `music-studio-engine.py` exclusively inside `server/services/` after the server service reorganization, while `music-studio-engine.py` remained at the repository root.
- **Fix:** Added `resolveMusicWorkerPath()` checking `server/services/music-studio-engine.py` first and falling back to `../../music-studio-engine.py` (repo root), and set `cwd` to `path.dirname(worker)`.
- **Status:** Verified via TypeScript/build; live Windows Music Studio worker execution pending user restart.

## GIF Maker asset registration test used path.join instead of path.resolve — v1.6.594 (2026-12-31)

- **Symptom:** `tests/gif-maker-asset-registration.test.ts:18` failed on Linux (`'/app/applet/C:/...'` vs `'C:/...'`) because it asserted with `path.join` while `server/services/gif-maker-asset-registration.ts` calls `path.resolve`.
- **Fix:** Switched the test assertion to `path.resolve(...)` so behavior matches identically on Windows and Linux.
- **Status:** Confirmed (`2/2` passed).

## Invoice export allowed incomplete line rows — v1.6.591 (2026-12-31)

- **Gap:** adding an invoice row could leave it blank or with invalid numeric values until the user clicked export; totals were not previewed in the form.
- **Fix:** added a live subtotal/tax/total preview and disabled export until every row has a non-empty description, positive finite quantity, non-negative finite unit price and the tax percentage is within 0–100.
- **Validation:** source read-back only; UI runtime, TypeScript, tests and build remain unverified.

## Multi-line invoices and tax calculations missing — v1.6.590 (2026-12-31)

- **Gap:** the initial DOCX invoice builder supported only one line and had no tax calculation or payment-details field.
- **Fix:** added up to 40 editable line items, per-line quantity/unit-price calculations, manually entered tax percentage, optional payment details and notes. Totals use two-decimal rounding; invalid line counts, descriptions, quantities, prices, tax rates and numeric overflow are rejected. Existing single-line generator input remains supported.
- **Validation:** regression-test source covers multiple lines, tax totals, payment details and invalid inputs. Tests, TypeScript, build and Office-app rendering have not been run.
- **Limitations:** this is not accounting/tax software. It does not determine applicable tax rates, validate tax registration, issue sequential numbers, or submit/send invoices.

## Editable document and invoice creation missing — v1.6.589 (2026-12-31)

- **Gap:** Jinky could extract text from DOCX/PPTX/XLSX and export a JSON knowledge backup, but had no user-facing editable Word document or invoice creation path.
- **Fix:** added local DOCX generation with a document title/body editor and a one-line invoice builder. The output is an actual Office Open XML ZIP package, not HTML renamed to .docx. User content remains in-browser.
- **Validation:** added round-trip tests using the existing DOCX extraction utility, including invoice totals and invalid inputs. Tests have not been run. Word/LibreOffice compatibility, page layout and accessibility still require runtime inspection.
- **Limitations:** invoice template is intentionally basic; it does not calculate VAT/tax, add bank/payment details, manage sequential numbering, or submit/send invoices.

## Local calendar context missing from Jinky knowledge import — v1.6.588 (2026-12-31)

- Gap: the local RAG file importer accepted text/code and DOCX/PPTX/XLSX, but not exported iCalendar files. Calendar context therefore had to be manually rewritten before retrieval.
- Fix: added .ics acceptance and a bounded parser that converts VEVENT records into readable local knowledge notes. Handles folded lines, common escaped characters, timestamps, locations, descriptions, organisers and RRULE metadata.
- Boundary: this is an imported snapshot only. It does not authenticate to Google Calendar, perform live sync, or create/update/delete events.
- Validation: regression-test source added; no test execution, typecheck, build or browser acceptance performed.

## STT timeout ended before response body was consumed — v1.6.585 (2026-12-31)

- **Defect:** v1.6.584 cleared its deadline as soon as `fetch()` returned headers. A server that stalled while streaming its JSON body could still hold the capture loop in `transcribing` indefinitely.
- **Fix:** consume and parse the JSON body inside the same timed request scope; clear the deadline only after parsing settles.
- **Validation:** source read-back only. Test/build/device validation pending.

## Local STT request could remain pending indefinitely — v1.6.584 (2026-12-31)

- **Defect:** the browser awaited `/api/jinky/stt` without a deadline. A stalled local sidecar request left `transcribing=true`, preventing later utterances from being captured.
- **Fix:** abort the individual STT request after 60 seconds, surface a recoverable timeout message, clear the timer in all fetch outcomes, and allow the existing `finally` path to restore listening state. User-initiated stop remains silent.
- **Validation:** source read-back only; no tests/typecheck/build/device runtime performed.

## Post-playback echo grace was bypassed — v1.6.583 (2026-12-31)

- **Defect:** transcript handling called the echo detector only when `voiceSpeakingRef.current` was true. This made the v1.6.582 post-playback grace ineffective as soon as the speaking callback changed to false.
- **Fix:** call the detector for all non-explicit-stop/clear transcripts; its own time-window check cheaply returns false outside playback and the six-second grace period.
- **Validation:** source read-back only. Runtime and test execution pending.

## Delayed STT result after TTS playback — v1.6.582 (2026-12-31)

- **Observed weakness:** TTS echo history was cleared immediately when playback reported `speaking=false`. Microphone VAD/transcription runs independently and can return a Whisper transcript after playback has already ended, so Jinky could treat its own delayed audio as a new user utterance.
- **Fix:** retain the bounded spoken-text history for six seconds after playback ends; clear it on expiry when the next transcript is evaluated, or immediately on explicit cancellation/playback error.
- **Coverage:** added test source for grace-window boundary and cancellation. Execution/runtime validation pending.

## TTS echo matcher regex escaping — v1.6.581 (2026-12-31)

- **Observed defect:** the TTS echo matcher used doubled backslashes in regex literals (`\\p` and `\\s` in source), so Unicode character classes and whitespace patterns did not operate as intended.
- **Impact:** while Jinky was speaking, its own playback could be transcribed as user speech and incorrectly trigger barge-in or a new request.
- **Fix:** moved matching into `isLikelyJinkyTtsEcho` in `src/utils/jinkyVoice.ts`, using Unicode letter/number classes and normalized whitespace. Workspace now calls the shared helper against the current bounded spoken-text history.
- **Coverage:** added focused unit-test source. No test/typecheck/build/audio runtime execution performed.

## Pending camera/screen permission request cancellation — v1.6.580 (2026-12-31)

- **Observed UX gap:** the previous lifecycle fix handled Stop during a pending permission request, but the UI only displayed Stop after a stream existed. A user could not cancel/invalidate a request from Jinky while the browser's native permission prompt was open.
- **Fix attempt:** show a pending status and Cancel request control; disable duplicate start buttons. Cancel increments the request generation and clears pending UI. If the browser later resolves the permission promise, the stale stream is stopped.
- **Status:** source correction committed; no browser/device acceptance performed.

## STT MIME metadata type confusion — v1.6.579 (2026-12-31)

- **Observed weakness:** the initial v1.6.577 validator defaulted any non-string MIME metadata to `audio/wav`, conflating malformed supplied metadata with an omitted optional field.
- **Fix attempt:** only undefined/null metadata defaults to WAV; any other non-string value is rejected as unsupported.
- **Coverage added:** regression-test source for object-valued MIME metadata.
- **Status:** source/test changes committed; no test/typecheck/build/runtime execution.

## Camera/screen capture lifecycle races — v1.6.578 (2026-12-31)

- **Observed weakness:** overlapping asynchronous getUserMedia/getDisplayMedia requests could resolve after Stop or after a newer request. Old track-ended events could also clear the state of a newer stream because the handlers unconditionally nulled the active stream.
- **Fix attempt:** added monotonic request IDs, stale-result stream shutdown, active-stream identity checks, replacement cleanup and unmount invalidation/cleanup.
- **Status:** source correction committed; no automated, typecheck, build or real-device browser acceptance performed.

## Local STT ingress validation and payload bounds — v1.6.577 (2026-12-31)

- **Observed weakness:** the local `/api/jinky/stt` route forwarded caller-provided base64 and MIME type directly to the voice sidecar. It did not enforce the frontend's WAV-only contract, a payload size bound, base64 syntax or a WAV container header.
- **Fix attempt:** shared validation now caps encoded payloads at 8 MiB, checks canonical base64, accepts only WAV and WAV alias MIME types, and normalizes to `audio/wav`. The server additionally verifies RIFF/WAVE bytes after decoding before forwarding.
- **Coverage added:** test source for valid payloads, missing/malformed/oversized payloads, MIME rejection and canonical MIME output.
- **Status:** source/test changes committed; tests, typecheck, build and actual microphone/Whisper runtime acceptance not performed.

## Humour preference persistence dependency — v1.6.576 (2026-12-31)

- **Observed defect:** v1.6.575 included `humourLevel` in the serialized preferences object but omitted it from the React effect dependency list. The selected value could therefore remain unsaved until another preference changed or the component remounted.
- **Fix attempt:** added `humourLevel` to the persistence effect dependencies.
- **Status:** source correction committed; no automated or browser validation performed.

## Adjustable Jinky conversational character — v1.6.575 (2026-12-31)

- **Gap:** VID-02 was only partially addressed by Standard/Direct/Step-by-step response profiles; there was no user-adjustable humour/personality preference.
- **Fix attempt:** added persisted Off/Subtle wit/Playful preference to the existing workspace and passed it to the local prompt builder. Directives explicitly prohibit forced jokes or humour that undermines empathy, accuracy, high-stakes handling, safety or approval boundaries.
- **Coverage added:** accepted values, fallback for unknown values, off directive, subtle/playful constraints.
- **Status:** source/test changes committed; test execution, typecheck, build and browser acceptance not performed.

## Nested simulation schema definition validation — v1.6.574 (2026-12-31)

- **Observed weakness:** v1.6.573 checked schema size and root type, but a compact malformed nested schema or unsupported keyword could still enter the model context. The runtime validator could then ignore an unknown constraint or fail only after a proposal was made.
- **Fix attempt:** define and enforce a bounded supported schema grammar recursively. Require valid typed property/item schemas, known keywords, consistent required keys, bounded properties/enums and non-inverted numeric/string ranges. Reject unsupported definitions at catalogue ingress and during direct argument validation.
- **Coverage added:** malformed nested property, unknown required key, inverted numeric bounds and unsupported keyword.
- **Status:** source/test changes committed; no tests/typecheck/build/browser acceptance run.

## Simulation action catalogue boundary consistency — v1.6.573 (2026-12-31)

- **Observed weakness:** preview and server independently filtered action metadata, silently truncating catalogues and potentially accepting duplicate identifiers. The two boundaries could therefore disagree about which action a proposal referred to.
- **Fix attempt:** centralised validation in `sanitizeJinkySimulationActionCatalog`; both preview ingress and server request ingress now apply the same caps and reject the complete invalid catalogue rather than silently changing it.
- **Coverage added:** malformed list, duplicate IDs, invalid ID, blank description, invalid/oversized schema, over-limit action count and successful normalization.
- **Status:** source/test changes committed; automated execution, typecheck, build and browser confirmation not performed.

## Simulation action catalogue boundary consistency — v1.6.573 (2026-12-31)

- **Observed weakness:** preview and server independently filtered action metadata, silently truncating catalogues and potentially accepting duplicate identifiers. The two boundaries could therefore disagree about which action a proposal referred to.
- **Fix attempt:** centralised validation in `sanitizeJinkySimulationActionCatalog`; both preview ingress and server request ingress now apply the same caps and reject the complete invalid catalogue rather than silently changing it.
- **Coverage added:** malformed list, duplicate IDs, invalid ID, blank description, invalid/oversized schema, over-limit action count and successful normalization.
- **Status:** source/test changes committed; automated execution, typecheck, build and browser confirmation not performed.

## Generated preview schema syntax defect — v1.6.572 (2026-12-31)

- **Observed defect:** a TypeScript-only type assertion was inserted into the JavaScript string injected into the sandbox. That syntax is invalid in the browser runtime and would prevent bridge initialization.
- **Fix attempt:** replaced it with a plain JavaScript property check. The existing VM harness executes the injected script and schema registration tests cover the affected path.
- **Status:** correction committed; test execution and browser acceptance pending.

## Simulation action schema envelope hardening — v1.6.571 (2026-12-31)

- **Observed defect:** v1.6.570's source-level regression assertion still expected the old three-parameter function declaration, and schema acceptance did not require an object root. Child message serialization also needed a guarded path for malformed/cyclic metadata.
- **Fix attempt:** require a root `type: object`, safely serialize/cap child metadata, reject invalid registrations and mirror the root-type check at the server boundary; update the stale assertion and add malformed/oversized registration cases.
- **Status:** committed source/test changes only. No automated execution or browser confirmation; treat as an attempted fix pending runtime validation.

## Simulation action schema enforcement — v1.6.570 (2026-12-31)

- **Gap:** v1.6.569 made schemas available to Jinky but the final UI send path still relied on handler-side validation.
- **Fix attempt:** added a client-side validator and run it both when loading a proposal and immediately before sending edited JSON. Legacy actions without schemas retain previous behaviour.
- **Coverage added:** required fields, integer/numeric bounds, enum, unexpected properties and schema-less compatibility.
- **Status:** source/test changes committed; no test execution, typecheck, build or browser confirmation. Handler validation remains mandatory and authoritative.

## Typed simulation action arguments — v1.6.569 (2026-12-31)

- **Gap:** registered actions exposed only IDs and descriptions. Jinky had no machine-readable source for argument names, types or required values, so natural-language proposals could be structurally plausible but wrong.
- **Fix:** added optional bounded JSON Schema-style metadata to registerAction, surfaced it in the preview controls and active chat catalogue, and instructed Jinky to use only declared constraints. Existing registrations without schemas remain supported; they do not gain invented constraints.
- **Safety:** schema is JSON-only, object-shaped and capped at 2,000 characters; it remains untrusted metadata. The user must still explicitly approve every command.
- **Validation:** VM test source extended; tests/build/runtime not executed.

## Generated simulation restore consistency — v1.6.568 (2026-12-31)

- **Observed gap:** the bridge exposed a safe save/restore contract, but generation guidance described it at a high level without prescribing ordering or deterministic restore behaviour. Generated simulations could therefore register late, restore only part of their state, or replay transient effects.
- **Attempted fix:** specify an authoritative state object, register the adapter before asynchronous setup, validate each restored field/range, apply state without replaying events or external effects, then rerender and report. Require durable state only and visible restore feedback.
- **Regression coverage:** added a source assertion for the lifecycle requirements in the Jinky preview test suite.
- **Status:** guidance and test source committed; test execution and generated-simulation browser acceptance remain pending. This is not evidence that every model will follow the contract.

## Jinky simulation shelf runtime-state persistence — v1.6.565 (2026-12-31)

- **Observed gap:** v1.6.563 preserved the HTML artifact, but reopening a simulation recreated its initial JavaScript runtime and lost the user's current simulation progress.
- **Implementation:** added an opt-in sandbox adapter contract, `registerStateAdapter(save, restore)`. The parent requests adapter availability after iframe load; once available, it supplies a saved snapshot. If the restore request arrives before the adapter is registered, the sandbox queues it and applies it after registration.
- **Save flow:** the preview exposes Save session state only when an adapter is registered and the HTML artifact is already on the shelf. The adapter's result must serialize to at most 12,000 characters. The shelf stores it as JSON with a timestamp; restore results are capped at 4,000 characters.
- **Safety / compatibility:** existing simulations are not modified and do not gain guessed state. The adapter is opt-in, preview-scoped and local to the sandbox. The system prompt asks generated simulations to validate and restore only their own state. No external side effects, executable payloads or secrets are part of the contract.
- **Files / commits:** `server.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/components/jinky/JinkySimulationShelfPanel.tsx`, `src/utils/jinkySimulationShelf.ts`, `tests/jinky-code-preview.test.ts`, `tests/jinky-simulation-shelf.test.ts`; commits d07e641165ce3635a83cd770b1ff7dd497f5de72, 97fb798d3d5a1c42933d9202b294fcf9264f1440, e4c992bb73fd862a8f03204231cc96f8c726e749, bb85779c9ff962b5cde121b7d0c420b297cb8d7e, 287c19a87a764b3ada7926366767237e32f9f6e1, b5b13d6a85433be58b22a342e1b082296e178393, 28be8faeeb3eb541bd0f0d7f5a703b4b5828fc03, d82ff590542def164ddc5c62170aef4bc210ae82, ae943983dd91ccf91f37f43bb77325eb3b9716d6, 2bdbb7dc7717543e2dd10a6e2051acdc59d753e1, 35130f26793778dc9c1c46d5464ff224c9890f6f, 697ed3f27e4bb9492bdf9b528f84b0bfc197f800, 523b614c4d6f5daa3e4d086bf24a9b972342e622, 1aec29e6798d01559711e378bedbc83d93f507fa, 1c5db37d0de321ebe10f9db42b0d328713c8c0ba.
- **Tests added:** adapter bridge source assertions; bounded save/update, missing shelf item and oversized state tests; shelf-load validation for valid and oversized optional snapshots. Tests have not been executed.
- **Status:** implemented in source, not runtime-verified. The feature is available only for simulations that implement the adapter; all others remain HTML-only. Browser reload/reopen, restore timing and state correctness remain acceptance items.

## Jinky natural-language simulation action proposal bridge — v1.6.564 (2026-12-31)

- **Gap addressed:** the preview action bridge exposed registered actions and accepted explicit JSON, but ordinary Jinky chat did not know which actions were registered and could not prepare a reviewable proposal.
- **Implementation:** active-preview action metadata is forwarded with the chat request; the server validates bounds and adds it as untrusted context. System instructions constrain proposals to exact IDs and forbid guessed arguments or execution claims. A strict parser accepts only a bounded `jinky-action` JSON block, checks the ID against the current preview's registry and uses only the latest assistant response.
- **Preview lifecycle:** action metadata is cleared on preview reload/content change and scoped to the preview ID; the parent requests the registry again after iframe load.
- **Load handshake:** the parent requests the action registry after iframe load, and the child republishes its registered actions. A regression assertion covers the handshake message.
- **Approval boundary:** the preview offers Load proposal for review; the user must inspect the JSON and separately click Send approved action. This is not auto-execution and does not grant external permissions.
- **Files / commits:** `server.ts`, `src/components/jinky/JinkyCodePreviewPanel.tsx`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `src/utils/jinkySimulationActions.ts`, `tests/jinky-code-preview.test.ts`; commits 89179aae447f270d190b6ce8ebb8c4b0d1ac5752, c8060ff75ffdf3ab3d678aaf8ab34c7d1a06e9eb, ade129173905d8cefd231d2b34734183c17cee7f, a1d5ef6cc7daac7fd71e3f6b4eab5e158d4e8636, 69dfd0dc8b85ff515a0ed1cf920f8058c8e1d843, a4c38d3f9edd1babcbfdba07f30e44b1b53eb0ff, a204264705b3c807c1a4458db975f4ff61b7bbd4, e000910be27a61b4d13ba75bfa07b0be08f9f9b8, 34f2de735392e7667ec94fb5fe04117b08efe338, bbf7110bc68badb1679918d44f9daee2265cee03, c27e81f574b1f8dd91692d836bbf78347bf5acfd, 31026f6542e2be217789b24dbb025037dd03b05b, 8a6b7cc2ba9423fafa52612703ebb4ea0022805d, bc1c06ff26adb275f68eb4936963670a6a143d7c.
- **Tests:** added parser cases for valid structure, malformed IDs, array arguments and size limit. Test execution, TypeScript/build and browser runtime were not performed. Treat as implemented in source, validation pending.
- **Status:** source-level bridge delivered; end-to-end simulation control acceptance remains open until a generated preview registers actions, Jinky proposes an action from natural language, the user approves it, the handler returns success and a subsequent state snapshot is visible.

## Jinky simulation shelf persistence — v1.6.563 (2026-12-31)

- Gap: active previews could be reopened from conversation history, but clearing/removing conversation messages also removed the only route to that preview.
- Implementation: added a separate localStorage shelf and Jinky workspace panel. Save to shelf captures the current preview HTML and metadata; Open reuses the saved artifact in the existing sandboxed preview; Delete removes only the selected shelf entry.
- Bounds: 12 items, 500,000 characters per HTML artifact, 3,000,000 aggregate HTML characters. Stored records are type-checked and malformed/oversized entries are ignored on load.
- Tests: added coverage for newest-first ordering, same-ID replacement, item count, size rejection, removal and title extraction. Added test:jinky-simulation-shelf package script.
- Status: source and tests committed; no test/build/browser storage runtime was run. The shelf is browser-local, not cloud-synced; runtime state inside a simulation is not serialized, so reopening restores its saved HTML, not an in-memory simulation session.

## Jinky simulation conversation control bridge — v1.6.562 (2026-12-31)

- **Observed gap:** v1.6.559 delivered one-way simulation telemetry, so Jinky could discuss reported state but had no bounded route to request changes to a running preview.
- **Implemented attempt:** the preview shim now accepts up to 20 explicitly registered action handlers with lowercase IDs and short descriptions. The parent lists those actions and presents a JSON argument field plus a deliberate Send approved action control. Parent commands are scoped to the active iframe and preview nonce; the child verifies the parent window, message source tag and nonce before dispatch. Only JSON payloads reach the registered handler; no eval/Function or arbitrary parent-page code path is added.
- **Bounds:** 4 KB command arguments, 4 KB action results, 12 KB telemetry, 20 actions per preview. Action handlers are supplied by generated preview code and must validate their own argument schemas/ranges. External side effects are prohibited by Jinky generation instructions.
- **Tests added:** source-level tests assert registration API, message checks, payload bounds and absence of dynamic evaluation.
- **Status:** implementation committed; no test/build/browser runtime has run in this session. Existing previews must opt in with `window.PanelForgeJinky.registerAction(...)`; action availability and runtime correctness remain unaccepted. This is an explicit user-driven control surface, not yet natural-language auto-execution by Jinky.


## Jinky voice-directed local model selection — v1.6.556 (2026-12-31)

- **Implemented:** explicit model command parsing and exact/strong matching against installed GGUF choices only; microphone transcripts can invoke the command even when the inference server is stopped.
- **Safety:** refuses to switch while the local server is running/ready; no silent stop/restart. Preserves conversation; selects the model using the existing local API and asks the user to start Jinky. Ambiguous names request clarification; unknown names never trigger downloads or fallback.
- **Tests added:** exact Qwen 3.5 4B alias; Gemma 4 12B alias; ambiguous Qwen 3.5 family; unknown Qwen 4; ordinary question must not be classified as a command.
- **Validation state:** source and tests committed; automated Windows workflow has not yet completed on the final main head. Do not mark runtime voice acceptance complete until the user speaks a command on Windows and confirms the selected local model.
- **Earlier CI-001 syntax fix:** v1.6.555 had one remaining apostrophe in a second server prompt literal. Corrected in commit `f34eb7ba17b9adc749ac40a23159b5581c82800d`; the previous run had only the resulting parser error at `server.ts(5307)`, and was cancelled after the correction.

## CI-001 follow-up — TypeScript parser blockers (2026-12-31, v1.6.555)

- **Evidence:** Windows Actions run [52893166597](https://github.com/Whippet-UK/PanelForge/actions/runs/52893166597), checked out commit `30ea25782bf49844a4955d8e0624dfe976a1c8c2`. The Python checks passed (Voice Generator 7/7; GIF FFmpeg 10/10), but TypeScript failed before AudioDeck/regression/build steps.
- **Root causes identified from the compiler log and source:** apostrophes in single-quoted prompt/test literals in `server.ts` and `tests/jinky-task-services.test.ts`; a stray duplicate JSX node-render fragment in `src/components/jinky/JinkyLocalRagPanel.tsx`. The later server diagnostics were parser cascades from the broken prompt literals.
- **Attempted fix (v1.6.555):** replaced the affected apostrophes with typographic apostrophes and removed only the duplicate JSX fragment. The existing graph node/edge renderers are retained.
- **Status:** **fix committed; validation pending.** The current main head must complete TypeScript, AudioDeck API/bundle, all remaining Node/Jinky tests and production build before CI-001 can close. No local test runner was available in this GitHub-only session.

## CI-001 follow-up — TypeScript syntax blockers after Python test repair (2026-12-31, v1.6.554)

- **Run:** [Windows Actions 52893166597](https://github.com/Whippet-UK/PanelForge/actions/runs/52893166597), head `30ea25782bf49844a4955d8e0624dfe976a1c8c2`, completed **failure**.
- **Passed:** Python syntax validation; all 7 Voice Generator backend tests; all 10 GIF FFmpeg engine tests; locked npm dependency installation; FFmpeg installation. This confirms the v1.6.553 WAV test-fixture correction works.
- **Blocking failure:** `npm run lint` / `tsc --noEmit` reports parser/syntax errors in `server.ts` (around lines 1820–1821 and 5230–5347), `src/components/jinky/JinkyLocalRagPanel.tsx` (around lines 359 and 625–671), and `tests/jinky-task-services.test.ts` (around line 669). The detailed diagnostics are in the linked Actions job log. AudioDeck tests, remaining Node regression tests and production build were skipped.
- **Required:** inspect current source and commit blame/history to identify the origin and intended syntax; make the smallest safe correction; add/retain regression coverage; rerun the complete Windows workflow. Do not attribute these diagnostics to v1.6.553 without evidence.
- **Status:** OPEN — Python prerequisites and fixture errors resolved; TypeScript is now the next gate. Do not mark CI-001 complete until every required workflow step passes.

## CI-001 follow-up — invalid hybrid WAV test fixtures (2026-12-31, v1.6.553)

- **New evidence:** Windows Actions run [52892516506](https://github.com/Whippet-UK/PanelForge/actions/runs/52892516506) installed both NumPy and SciPy successfully, then ran all seven Voice Generator backend tests. Two hybrid tests failed because their mocked synthesizers wrote arbitrary marker bytes (`b"xtts"` and `b"row"`) to paths passed into the real SciPy WAV reader. The resulting errors were `File format b'xtts' not understood` and `File format b'row' not understood`; this is a test-fixture defect, not evidence of invalid production WAV output.
- **Attempted fix (v1.6.553):** the two hybrid test stubs now write a valid short 24 kHz mono PCM WAV using Python's standard-library `wave` module. This preserves the real normalizer/stitcher in the test path and removes the invalid-container shortcut.
- **Files changed:** `tests/voice_generator_backend_test.py` plus project delivery records.
- **Status:** FIX COMMITTED; CI VALIDATION PENDING. Re-run the Windows workflow and inspect the complete Python, TypeScript, AudioDeck and production-build results. Keep CI-001 open until all required checks pass.

## Jinky requirements source reconciliation — 2026-12-31 (v1.6.552)

- **Finding:** the original `Build-Jarvis.txt` conversation includes two distinct video sources. The first original link (`mrgN2-IkTb0`) demonstrates the local personal-assistant experience: voice-directed model switching, Calendar, invoice/document creation, browser/desktop workflows, camera vision and second-brain file recall. The later link (`qmP3M8hrPoU`) demonstrates simulation creation and conversational iteration.
- **Correction:** the earlier video crosswalk covered only the later simulation video. It now covers both sources and adds VID-07–VID-14 for the local-assistant capabilities. See `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`.
- **Recovered user constraints:** assistant is Jinky (she/her); use already-installed Qwen 3.5, Gemma 4 and other local models only; do not download Qwen 4; no Claude/Anthropic or mandatory paid API; Blender + Unreal Engine 5.9 game-asset creation is in scope; CAD/3D printing are excluded; work must extend existing Jinky in substantial connected batches and stay focused on Jinky completion.
- **Status:** requirements history reconciled; full source/test/runtime parity audit and implementation remain in progress. Historical chat statements are not runtime proof.

# Current project status — authoritative (2026-12-22)

**PanelForge's full planned build is COMPLETE. Every phase, including all Phase 23 work, is complete.** This register is now for testing findings, defects, fixes and general maintenance only. Historical entries that describe implementation as deferred, partial, outstanding or not yet complete are snapshots from their original dates; they are superseded by the completed current-main implementation and later delivery records. Do not treat historical Phase 23 gaps as current backlog or reopen completed build scope. An open issue here means a reported defect or a test/acceptance item, not an unfinished phase.

---

## CL3D-010 — Live playtest batch: no women/variety, cars off-road, plots on roads, missing Map/Waypoint/Next Day, cursor lock, blocky wood plots, bare companion maps (2026-12-30)

- **Symptom (user live Windows playtest of `v1.6.450`):** (1) No women / pedestrians dressed the same, (2) traffic cars not sticking to roads, (3) buildings spawning in the middle of roads, (4) no map button, (5) no objective waypoint, (6) no Next Day option, (7) unable to click top tabs without opening the phone, (8) plots & plot assets looked wood-only/blocky compared to `CouchToCartel59` sculpted Blender assets, and (9) some companion maps were bare with no roads or `Downtown_West` assets.
- **Attempted fix (`v1.6.451`):**
  - `server/services/jinky-game-projects.ts`: added `syncOrExportC2cPropsForCartelLife()` copying or Blender-exporting all 28 sculpted `SM_C2C_*.glb` props from the 6 `scripts/blender_c2c_*` packs into `Content/Models/` during `buildCartelLifePbrMap()`.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: upgraded `_spawn_building_shell()` (no wood-only walls), dressed all 5 plots with `SM_C2C_*` props, added 5-point non-road lot placement (`_footprint_is_clear_non_road()`), emitted `CL_RoadLoop_*` markers from real paved roads, added `CitySampleCrowd/Character/Female` cook entry, and populated all 4 companion maps with loop roads, curbs, crosswalks, lane dashes, skyline towers, streetlamps, `Downtown_West` props, and `SM_C2C_*` props.
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: added `Female` `CitySampleCrowd` dynamic discovery, multi-parameter fabric tinting for tops & pants (`ApplyFabricTintToMesh()`), 12 shirt + 6 pants colors, sculpted `SM_C2C_*` station meshes, and traffic forward obstacle avoidance.
  - `scripts/cartel_life_3d/template/CartelGameMode.{h,cpp}`, `CartelGameSubsystem.{h,cpp}`, `SCartelHudWidget.{h,cpp}`: bound `[1-4]`, `[M]` Map, `[N]` Next Day, and `[Alt]/[G]` Free Cursor Toggle; locked all 6 vehicles to `CL_RoadLoop_*` lanes; expanded `PedNames` to 6 women + 4 men; added 3D pulsing gold `ObjectiveBeaconActor`, directional compass strip, clickable minimap with pulsing `MapObjectiveDot`, and top-bar **`MAP [M]`**, **`NEXT DAY [N]`**, **`[Alt] Cursor`** pills.
  - **Follow-up enhancement (`v1.6.452`):** `scripts/cartel_life_3d/build_cartel_life_world.py` now scans `/Game/Downtown_West` for real modular architectural `StaticMesh` parts (`building`, `wall`, `window`, `door`, `roof`, `awning`, `column`, `sign`, `hvac`), preserves their native multi-slot brick/mortar/trim materials, builds all 5 walkable plot buildings out of them (keeping all 28 sculpted `SM_C2C_*` interior props), and replaces plain skyline boxes across all 4 companion maps with real `Downtown_West` buildings or multi-story custom modular buildings.
  - **Follow-up enhancement (`v1.6.453`):** Rebuilt all 4 companion maps into genuinely distinct custom neighborhoods inspired by `Downtown_West` (keeping `L_CartelBlock_Main` untouched as "home"): added `grass`/`water` material slots (`M_ParkGrass`/`M_ParkWater` PBR fallbacks), `_build_custom_park()` (fountains, gazebos, kiosks, trees, benches, planters, lanterns), `_build_shop_row()` (varied 1–2 story storefronts with semantic axis mapping), and `_build_custom_tower()` (3–5 story modular towers w/ setback penthouses). Verified **0 road, park, or pairwise building overlaps** across all 4 maps in mock-`unreal` testing (2,893 / 1,055 / 885 / 910 actors).
  - **Follow-up fix (`v1.6.454`):** Fixed `'tree'`-in-`'street'` substring bug in `_find_downtown_west_props()` / `_find_downtown_west_arch_meshes()` (word-boundary regex + priority order), hardened thin modular wall vs. full-building classification, bumped variety caps (`wall: 18`, `window: 12`, `door: 10`, etc.), added `get_bounds()` fallback in `_get_mesh_bbox_info()`, wired real `Downtown_West` streetlamp meshes (`props["lamp"]`) across all 4 custom districts & parks (0 cube poles when present), and logged `dwArchSamples` + `dwPropPool` in `CartelLife_MapBuild_Result.json`.
  - **Windows `v1.6.454` JSON confirmed + `v1.6.455` fixes:** Live `CartelLife_MapBuild_Result.json` confirmed real `Downtown_West` pools (`wall: 15`, `window: 12`, `door: 10`, `roof: 10`, `awning: 6`, `column: 8`, `sign: 10`, `tree: 6`, `bench: 4`, `planter: 4`, `prop: 8`, `lamp: 4`, **`dwModularPlotParts: 175`**) and exposed `companionMaps: []`, `c2cInteriorProps: 0`, and `hvac: 0`. Fixed via `EditorLoadingAndSavingUtils.new_blank_map`/`save_map` + `companionMapErrors` logging, scanning all sibling project folders + `Desktop` for `SM_C2C_*.glb`, cohesive `build_a/b/c/d`/`cafe_a` style-family matching per building, broadened `hvac` keywords, and `c2cGlbFilesCount`/`c2cGlbSamples` diagnostics.
- **Validation status:** Attempted fix **VERIFIED (Linux only)**; Windows rebuild (`Install / Update CartelLife3D` → `Build PBR Map` → `Package .exe`) & live playtest confirmation pending.

## CL3D-009 — `Build PBR Map` compile error: `C7595` unescaped `%` in `CartelGameSubsystem.cpp` & `C4883` `SCartelHudWidget::Construct` function size (2026-12-30)

- **Symptom (user Windows log, `ExitCode=6`):** `Cartellife3d.cpp`, `CartelGameMode.cpp`, `Module.Cartellife3d.gen.cpp`, `CartelCharacter.cpp`, and `CartelEntities.cpp` compiled cleanly. Two files failed under MSVC 14.52:
  1. `CartelGameSubsystem.cpp(1653,58)` & `(1943,32)`: `error C7595` — unescaped literal `%` in `70%+` and `+14%` inside `FString::Printf(TEXT(...))`.
  2. `SCartelHudWidget.cpp(26)`: `error C4883` — `'SCartelHudWidget::Construct': function size suppresses optimizations` (`1,908` lines).
- **Attempted fix (`v1.6.450`):**
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: escaped `70%+` → `70%%+` and `+14%` → `+14%%`. Audited all `Printf` format strings across all 16 template files (0 mismatches, 0 stray `%`).
  - `scripts/cartel_life_3d/template/SCartelHudWidget.{h,cpp}`: promoted `MakeRoundBrush`, `MakePhoneBtnStyle`, `MakePhoneBtn`, `MakeBtn` and split `Construct()` into `BuildPhoneOverlay()` (586 lines), `BuildModalsOverlay()` (419 lines), and `BuildEmpireDrawersOverlay()` (336 lines), reducing `Construct()` to **548 lines**.
- **Validation status:** **CONFIRMED (Windows)** — `v1.6.450` compiled cleanly, built maps, packaged, and ran live on Windows (playtest findings tracked in `CL3D-010`).

## CL3D-008 — `Install CartelLife3D` HTTP 400 on UTF-16LE BOM `.uproject` (`Unexpected token '', "{\u0000\r\u0000\n\u0000\t\u0000"...`) (2026-12-30)

- **Symptom (user Windows log):** `POST /api/jinky/game-builder/projects/install-cartel-life` failed with HTTP 400 (`0.02s`) on `C:\PanelForge\storage\jinky-projects\cartellife3d\Cartellife3d.uproject`: `Unexpected token '', "{\u0000\r\u0000\n\u0000\t\u0000"... is not valid JSON`.
- **Evidence / Root cause:** `Cartellife3d.uproject` on Windows was encoded as **UTF-16LE with BOM (`0xFF 0xFE`)**. Both `installC2cCppModule` and `installCartelLifeModule` read it with `fs.readFile(safeUproject, 'utf8').replace(/^\uFEFF/, '')`, which only strips a UTF-8 BOM and corrupts UTF-16LE/BE files.
- **Attempted fix (`v1.6.449`):**
  - `server/services/jinky-game-projects.ts`: added `readTextAutoBomWithInfo()` / `readTextAutoBom()` to decode UTF-8, UTF-8 BOM, UTF-16LE BOM, and UTF-16BE BOM, applied across `.uproject` and JSON metadata reads (`project_meta.json`, `Textures/manifest.json`, map-build `result.json`), and rewrites UTF-16 `.uproject` files cleanly to UTF-8 even if the module is already registered.
  - `tests/jinky-game-projects.test.ts`: added regression test for UTF-16LE (fresh & already-registered) and UTF-16BE `.uproject` files.
- **Validation status:** **CONFIRMED (Windows)** — `Build PBR Map` subsequently parsed `Cartellife3d.uproject` cleanly and proceeded straight into UnrealBuildTool compile (`v1.6.450` fixes the resulting `C7595`/`C4883` compile errors).

## CL3D-007 — Live playtest feedback: lag with no graphics options, plots spawning on `Downtown_West` roofs, 2 patrol cops & starter loop redesign (2026-12-29)

- **Symptom (user live Windows feedback):** Game felt laggy with no graphics/resolution menu, some plots spawned on top of `Downtown_West` roofs (only reachable via TP), user wanted **only 1 patrol cop**, and requested starting broke (`$0`/nothing) by robbing pedestrians → buying from a local dealer → selling → washing.
- **Evidence / Root cause:** `_trace_ground_z()` started at `ref_z + 1800cm` and accepted the first downward hit, landing plots on `Downtown_West` rooftops; no `UGameUserSettings` drawer or `r.VolumetricFog`/`r.Shadow.Virtual.Enable` defaults existed; `PopulateWorldEntities()` spawned both `Officer Bell` and `Officer Diaz`.
- **Attempted fix (`v1.6.440`):**
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: tightened `_trace_ground_z()` (`ref_z + 240` down to `ref_z - 360`, rejecting hits `> ref_z + 180`) + added `_find_street_level_spot()` radial nudge; placed markers relative to resolved plot centers.
  - `scripts/cartel_life_3d/template/CartelGameMode.{h,cpp}`, `CartelGameSubsystem.{h,cpp}`, `SCartelHudWidget.{h,cpp}`: added **`Settings [O]`** drawer backed by `UGameUserSettings` (Quality, Resolution, Window Mode, Res Scale, VSync, FPS Cap) + `r.VolumetricFog 0` / `r.Shadow.Virtual.Enable 0`; removed `Officer Diaz` (keeping **1 patrol cop `Officer Bell`**) and hid unused 2nd minimap cop dot.
  - `scripts/cartel_life_3d/template/CartelTypes.h`, `CartelEntities.cpp`, `CartelGameSubsystem.cpp`: reset start to `$0`/`0` items (`Street` tier), added 6 roaming `Pedestrian` NPCs (rob `$20–$165 Clean` or sell bags) + `Trey (Dealer)` (`2 Raw` for `$60`), stat-based Rival clash, v2 JSON fields, and `CITY_AND_EMPIRE_DESIGN.md` blueprint.
- **Validation status:** Attempted fix verified in Linux (`py_compile`, static C++ audit, `16/16` Node tests, `compile_applet`, `lint_applet`); Windows rebuild/playtest pending.

## CL3D-006 — Live `Downtown_West` screenshot (`image_0716a0bf.png`): bare stations on open plaza without plot buildings + user requested `vehicle06` & `m_004` (2026-12-29)

- **Symptom (user live Windows screenshot `image_0716a0bf.png`, 46 FPS):** Real `Downtown_West` city, puddles, rain, streetlights, dressed `CitySampleCrowd` player/NPCs, and minimap all look awesome — only the previous placeholder stations (`PackingTable`, `MixingTable`, `ApartmentBed`, `CashPallet`) sat out in the open brick plaza as bare colored/spinning cubes without plot buildings. User also requested **`vehicle06`** and character **`m_004`**.
- **Attempted fix (`v1.6.439`):**
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: added `base_z` support to `_spawn_building_shell()`, added `_find_downtown_west_materials()` (reusing `Downtown_West`'s real brick/concrete/wood/tile/trim materials at zero extra texture cook cost), removed stale `CL_Plot_*` actors on rebuild, spawned **all 5 grounded hollow walkable plot buildings** (`CL_Plot_Safehouse`, `CL_Plot_Laundromat`, `CL_Plot_GrowHouse`, `CL_Plot_Warehouse`, `CL_Plot_Mansion`) with open doorways/awnings and interior lighting seating their matching `CL_Spawn_*` stations flush on the floor (`base_z + 8cm`), and dynamically added `CitySampleVehicles/*vehicle06*` to `Config/DefaultGame.ini` `+DirectoriesToAlwaysCook`.
  - `scripts/cartel_life_3d/template/CartelCharacter.cpp`: switched player head from `m_001` to **`m_004`**.
  - `scripts/cartel_life_3d/template/CartelEntities.cpp`: switched Police NPC head from `m_004` to `m_001` (keeping `m_004` unique to the player), auto-discovered **`vehicle06`** via `AssetRegistry` inside `/Game/CitySampleVehicles` (falling back to `vehicle02_Car`), muted neon station colors to gritty dark wood/steel/slate with softer lights, and stopped spinning furniture cubes (`TurfMarker` light pulses only).
- **Validation status:** Attempted fix verified in Linux (`py_compile`, static C++ audit, `23/23` markers, `16/16` Node tests, `compile_applet`, `lint_applet`); Windows rebuild/playtest pending.

## CL3D-005 — `Package .exe` timed out at `900s` (15 min) at `2,358 / 2,801` packages cooked (2026-12-29)

- **Symptom (user Windows log, `Cartellife3d`, `HTTP 207`, `900.02s`):** `Build PBR Map` succeeded (confirming `CL3D-004` resolved!), and `Package .exe` cooked `2,358` / `2,801` packages (`84%`) with zero compile/shader/asset errors before hitting the hardcoded `15 minute` (`900_000ms`) timeout while encoding 4K (`4096x4096`) `Downtown_West` textures.
- **Attempted fix (`v1.6.438`):**
  - `server/services/jinky-game-projects.ts`: raised `PACKAGE_EXE_TIMEOUT_MS` from `900_000` (15 min) to `2_700_000` (45 min).
  - `src/components/jinky/JinkyGameProjectsSection.tsx`: raised `package-exe` fetch timeout from `960_000` (16 min) to `2_760_000` (46 min).
- **Validation status:** **CONFIRMED (Windows)** — `Cartellife3d.exe` packaged cleanly and ran live at 46 FPS inside `Downtown_West` (`image_0716a0bf.png`)!

## CL3D-004 — `Build PBR Map`: `Could not duplicate /Game/Downtown_West/Maps/Demo_Environment to /Game/Maps/L_CartelBlock_Main` (2026-12-29)

- **Symptom (user Windows log, `Cartellife3d`, `HTTP 207`, `98.33s`, `ExitCode=0`, `Editor DLL built: yes`):** `Cartellife3dEditor` compiled cleanly (confirming `CL3D-003` fixed!), `build_cartel_life_world.py` detected `/Game/Downtown_West/Maps/Demo_Environment`, and then `EditorAssetLibrary.duplicate_asset()` returned `False`.
- **Evidence / Root cause:** `EditorAssetLibrary.duplicate_asset()` fails on a loaded `UWorld` level package (especially classic maps with streaming sub-levels like `Downtown_West/Maps/Sub-Levels/*`).
- **Attempted fix (`v1.6.437`):**
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: replaced `duplicate_asset()` + reload with UE 5.x's official Save As API (`unreal.EditorLoadingAndSavingUtils.save_map(world, "/Game/Maps/L_CartelBlock_Main")`) after editing `Demo_Environment` in memory only (never saving/modifying the original `Demo_Environment.umap`), plus `EditorLevelLibrary.get_editor_world()` fallback and delete-and-retry if `save_map` initially returns `False`.
- **Validation status:** **CONFIRMED (Windows)** — `Build PBR Map` succeeded and `Package .exe` proceeded directly into cooking `2,358 / 2,801` `Downtown_West` packages!

## CL3D-003 — `CartelCharacter.cpp`, `CartelEntities.cpp`, `CartelGameSubsystem.cpp`: `C2664`, `C2039`, `C2838` during `Build PBR Map` Editor DLL compile (2026-12-29)

- **Symptom (user Windows log, `Cartellife3d`, `HTTP 207`, `33.90s`, `ExitCode=6`):** `SCartelHudWidget.cpp`, `CartelGameMode.cpp`, `Cartellife3d.cpp`, and `Module.Cartellife3d.gen.cpp` compiled cleanly, while 3 files hit compile errors:
  1. `CartelCharacter.cpp(139, 442)` & `CartelEntities.cpp(786, 1061)`: `error C2664` — cannot convert `TObjectPtr<UAnimSequence>` to `UAnimSequence*&` in `FCartelRealAssets::UpdateCrowdLocomotionAnim`.
  2. `CartelGameSubsystem.cpp(302)`: `error C2039`/`C3861` — `'Lerp'` is not a member of `UE::Math::TVector<double>` (`FVector::Lerp`).
  3. `CartelGameSubsystem.cpp(453)`: `error C2838`/`C2065` — `ECartelStationKind::LaundromatSign` does not exist (enum member is `LaundromatBuySign`).
- **Attempted fix (`v1.6.436`):**
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: changed parameter 5 of `UpdateCrowdLocomotionAnim` to `TObjectPtr<UAnimSequence>& InOutActiveAnim` and compared `Target != InOutActiveAnim.Get()`.
  - `scripts/cartel_life_3d/template/CartelGameSubsystem.cpp`: replaced `FVector::Lerp(..., 0.35f/0.55f)` with `FMath::Lerp(..., 0.35/0.55)` (`double` literals for UE 5.9 LWC `TVector<double>`) and changed `LaundromatSign` to `LaundromatBuySign`.
- **Validation status:** **CONFIRMED (Windows)** — next run (`98.33s`) reported `Editor DLL built: yes` with zero C++ compile errors.

## CL3D-002 — `Build PBR Map` exited with code 1 in 8.53s with no visible Python error (2026-12-28)

- **Symptom (user Windows log, `Cartellife3d`, `HTTP 207`, `8.53s`, `ExitCode=1`, `Map exists: no`):** `UnrealEditor-Cmd.exe` initialized Zen/SM5/SM6 and immediately exited after `LogShaderCompilers: Display: Exiting ShaderCompilingThread` without printing any Python or module error line.
- **Evidence / Root causes (3 combined gaps):**
  1. `Cartellife3d` had not finished compiling its C++ Editor DLL (`CL3D-001` stopped at `28/33`), so `UnrealEditor-Cmd.exe` in `-unattended` mode exits with code 1 instead of compiling missing modules at runtime.
  2. `buildCartelLifePbrMap()` launched `UnrealEditor-Cmd.exe` with `-run=pythonscript` (commandlet mode, where `LevelEditorSubsystem`/`EditorActorSubsystem` are unavailable) instead of `-ExecutePythonScript=...`.
  3. `-stdout`, `-FullStdOutLogOutput`, and `-abslog=<project>/Saved/Logs/CartelLife_MapBuild.log` were not passed, and the backend did not read `Saved/Logs/CartelLife_MapBuild.log` on failure.
- **Attempted fix (`v1.6.430`):**
  - `server/services/jinky-game-projects.ts`: added `resolveUnrealBuildScriptPath()`, `readEditorDllState()` / `getNewestSourceMtimeMs()` auto-compiling `<Module>Editor Win64 Development` via `Build.bat` when missing or stale, switched `UnrealEditor-Cmd.exe` to `-ExecutePythonScript=... -unattended -nop4 -nosplash -stdout -FullStdOutLogOutput -abslog=...` with `CL_AUTO_QUIT=1`, added `CartelLife_MapBuild_Result.json` + `Saved/Logs/CartelLife_MapBuild.log` reading, and added `diagnoseMapBuildFailure()`.
  - `scripts/cartel_life_3d/build_cartel_life_world.py`: updated docstring to `-ExecutePythonScript`, added `_safe_set_prop()`, `UnrealEditorSubsystem.get_editor_world()` fallback, `new_level()` / `save_current_level()` checks, structured `CartelLife_MapBuild_Result.json`, and clean `quit_editor()` when `CL_AUTO_QUIT=1`.
  - `src/components/jinky/JinkyGameProjectsSection.tsx`: raised `Build PBR Map` timeout to `600s` and surfaced `editorBuilt` + `logPath`.
- **Validation status:** Attempted fix verified in Linux (`py_compile`, `16/16` Node tests, `compile_applet`, `lint_applet` passed); Windows re-test pending.

## CL3D-001 — `CartelEntities.cpp`: `error C4458` shadowing `AActor::bHidden` & `ACharacter::Mesh` + manual PBR map step (2026-12-28)

- **Symptom (user Windows log, `Cartellife3d`, `HTTP 207`, `79.42s`, `ExitCode=6`, `28/33` actions compiled):** Every other C++ file compiled cleanly in both Game and Editor targets (`Cartellife3d.cpp`, `CartelGameMode.cpp`, `CartelCharacter.cpp`, `CartelGameSubsystem.cpp`, `SCartelHudWidget.cpp`, `Module.Cartellife3d.gen.cpp`). Only `CartelEntities.cpp` failed with two MSVC `C4458` shadowing errors:
  1. Line 174: `ACartelStation::SetStationHidden(bool bHidden)` hid `AActor::bHidden`.
  2. Line 356: `SetupLimb` lambda parameter `UStaticMeshComponent* Mesh` hid `ACharacter::Mesh`.
  - Also, the user requested automatic photorealistic PBR texture downloads with zero manual Command Prompt steps.
- **Attempted fix (`v1.6.429`):**
  - `scripts/cartel_life_3d/template/CartelEntities.{h,cpp}`: renamed `bHidden` → `bInHidden` and lambda param `Mesh` → `LimbMesh`.
  - `server/services/jinky-game-projects.ts` + `server/services/jinky-c2c-pipeline.ts` + `src/components/jinky/JinkyGameProjectsSection.tsx` + `scripts/cartel_life_3d/build_cartel_life_world.py`: `installCartelLifeModule()` now automatically runs `fetch_pbr_textures.py` using UE 5.9's bundled Python (`Engine\Binaries\ThirdParty\Python3\Win64\python.exe`, falling back to `python`/`py`), added 1-click **`Build PBR Map`** button (`POST /api/jinky/game-builder/projects/build-cartel-life-map`) running headless `UnrealEditor-Cmd.exe` and auto-updating `DefaultEngine.ini`, added `PBR Textures` / `PBR Map` badges, and streamed progress in the Live Activity Bar.
- **Validation status:** Attempted fix verified in Linux (`py_compile`, C4458 assertion check, `15/15` Node tests, `compile_applet`, `lint_applet` passed); Windows **Update CartelLife3D → Build PBR Map → Package .exe** re-test pending.

## UE59-011 — First `.exe` playtest: T1→T2 Clean Cash soft-lock, Day 1 stash dead-end, missing Dev Panel, hidden build warnings, Save/Load clarity & Cash Stack map rule (2026-12-28)

- **Symptom (user Windows playtest after first successful `CouchToCartel59.exe` build):**
  1. Cache/warning lines were hidden after a successful compile (`exitCode === 0`).
  2. No in-game **Dev Panel**.
  3. After Day 1 routes, Stash hit `0` with `friends_couch` producing `0/day` and no Supplier Re-Up option.
  4. Tier 2 Laundromat required `$14,000 Clean Cash`, with no way to launder cash in Tier 1 (soft-lock).
  5. Unclear Save/Load state & full save file path (user wanted explicit Save/Load and suspected money reset).
  6. `SM_C2C_CashPallet` showed on non-laundering/unowned maps instead of only owned laundering hubs & owned houses.
- **Attempted fix (`v1.6.427`):**
  - `server/services/jinky-game-projects.ts` + `src/components/jinky/JinkyGameProjectsSection.tsx`: added `extractPackageWarnings()`, bumped output tail to `8000` chars, and auto-expanded **`Warnings / Cache notices`** even on green `[OK]` `.exe` builds.
  - `scripts/c2c_ue59_cpp/template/C2CGameMode.{h,cpp}`, `C2CGameSubsystem.{h,cpp}`, `SC2CHudWidget.{h,cpp}`: added **Street Exchange (30% fee)** in Market, **Supplier Re-Up (+10 / +25 Stash)** in Routes + `+4/day` couch hustle trickle, **Dev Panel (`F2` / `DEV`)** with economy cheats + Save/Load + Reset + full save path + live prop debug readout, **Load Save** button in Help & Dev, non-destructive `TryGetNumberField` save loading + startup activity summary, and strict Cash Stack visibility rule (owned laundering hubs + owned houses only).
- **Validation status:** Attempted fix verified in Linux (`0` lexer errors across 12 C++/C# templates, `13/13` Node tests, `compile_applet`, `lint_applet` passed); Windows **Update C++ Game → Package .exe** re-test pending.

## UE59-010 — `C2CGameSubsystem.cpp(727)`: `error C7595` (`'%d' expects 32-bit integral arg`) (2026-12-28)

- **Symptom (user Windows log, `HTTP 207`, `92.75s`, `ExitCode=6`, `24/29` steps compiled):** `SC2CHudWidget.cpp`, `C2CGameMode.cpp`, `CouchToCartel59.cpp`, and `Module.CouchToCartel59.gen.cpp` all compiled cleanly; only `C2CGameSubsystem.cpp(727)` failed in UE 5.9's compile-time `TCheckedFormatStringPrivate` with `DNeedsSmallerIntegerArg: '%d' expects 32-bit integral arg`.
- **Evidence / Root cause:** In UE 5.9, `FMath::RoundToInt(double)` returns `int64` (`__int64`). Passing `FMath::RoundToInt(Produced)` directly to `%d` inside `FString::Printf` triggered compile-time format checking.
- **Fix that worked (`v1.6.426`):** Cast `FMath::RoundToInt(Produced)` to `int32` (`const int32 ProducedInt = static_cast<int32>(FMath::RoundToInt(Produced));`) in `AdvanceDay()` and `FMath::RoundToInt((State.Heat / 100.0) * 8.0)` in `GetHeatSegments()` in `scripts/c2c_ue59_cpp/template/C2CGameSubsystem.cpp`.
- **Validation status:** **CONFIRMED RESOLVED (Windows, 2026-12-28):** User confirmed first standalone **`CouchToCartel59.exe`** compiled and launched outside Unreal Editor.

## UE59-009 — C++ `.exe` package stopped with `RulesError`: `Could not find NetFxSDK install dir` (`SwarmInterface`) (2026-12-28)

- **Symptom (user Windows log, `HTTP 207`, `40.16s`, `ExitCode=8`):** `Install C++ Game`, `RunUAT.bat`, and Visual Studio 2026 (`MSVC 14.52.37032`) all ran cleanly; UnrealBuildTool stopped with `Unable to instantiate module 'SwarmInterface': Could not find NetFxSDK install dir; this will prevent SwarmInterface from installing. Install a version of .NET Framework SDK at 4.6.0 or higher.`
- **Evidence / Root cause:** `CouchToCartel59Editor` pulls in `UnrealEd -> SwarmInterface`, which requires the Windows **.NET Framework 4.8 SDK** (or **4.8.1 SDK**) registry directory (`NetFxSDK`) — an unchecked Individual Component in Visual Studio 2026 Community.
- **App improvement (`v1.6.425`):** Added `diagnosePackageFailure()` in `server/services/jinky-game-projects.ts` so **Project & Packaging Log** translates `NetFxSDK`, missing MSVC, missing Windows SDK, locked files, and first compiler error lines into plain-English fix hints.
- **Validation status:** **CONFIRMED RESOLVED (Windows, 2026-12-28):** After installing `.NET Framework SDK`, UnrealBuildTool passed rules evaluation and compiled `24/29` steps (`SC2CHudWidget.cpp`, `C2CGameMode.cpp`, etc.), and `v1.6.425` `diagnosePackageFailure()` surfaced the next single C++ format line (`UE59-010`).

## UE59-008 — Package `.exe` failed immediately with `spawn EINVAL` on Windows (2026-12-28)

- **Symptom (user Windows log):** Clicking **Package .exe → Start Packaging** on `CouchToCartel59` failed in `0.0s` with `spawn EINVAL` on `D:\Epic Games\UE_5.9\Engine\Build\BatchFiles\RunUAT.bat`.
- **Evidence / Root cause:** `server/services/jinky-game-projects.ts` called `spawn(runUatPath, args, { shell: false })` directly on a `.bat` file. Modern Node.js on Windows rejects spawning `.bat`/`.cmd` files directly without a command interpreter (`CVE-2024-27980`), throwing `EINVAL` before `RunUAT.bat` starts.
- **Fix that worked (`v1.6.422`):** Added `buildRunUatSpawnSpec()` in `server/services/jinky-game-projects.ts` to run Windows `.bat`/`.cmd` files via `cmd.exe /d /s /c "<quoted command>"` with `windowsVerbatimArguments: true`, `shell: false`, path/arg quoting for spaces/parens/`=`, and strict metacharacter rejection (`\r`, `\n`, `\0`, `"`, `&`, `|`, `<`, `>`, `^`, `%`, `!`). Non-Windows `.sh` runners continue to spawn directly. Added unit tests in `tests/jinky-game-projects.test.ts`.
- **Validation status:** **CONFIRMED (Windows, 2026-12-28):** User's `HTTP 207` packaging log ran `RunUAT.bat BuildCookRun` through MSBuild/UnrealBuildTool for `40.16s` with live output streaming (stopped only at missing `NetFxSDK` in Visual Studio — tracked as `UE59-009`).

## UE59-007 — Stage 1 couch still glowing white in `image_ceb55c3a.png` (2026-12-25)

- **Symptom (Windows screenshot `image_ceb55c3a.png`):** All 8 Stage 1 props + exterior sedan are flat, cleanly positioned, and non-overlapping, with no red-`X` bulb icons; however, `SM_C2C_FriendsCouch` still appears bright white beside the floor lamp.
- **Root cause hypothesis:** Cached white glTF/Interchange material assets inside `Content/C2C/Models/SM_C2C_FriendsCouch/` and/or `Light_HeroLamp_Warm` (`intensity = 420.0`) still overexposing the adjacent sofa cushions.
- **Attempted fix (`v1.6.417`):** In `scripts/build_c2c_ue59_stage1.py`, created fresh material asset names (`M_C2C_SofaOliveFabric`, `M_C2C_SofaOliveCushion`, `M_C2C_SofaPillowRust`, `M_C2C_SofaPillowMustard`) and explicitly assigned them to every `SM_C2C_FriendsCouch` piece (`leg`→walnut wood, `pillow`→rust/mustard, `cushion`→olive cushion, rest→olive fabric) inside `spawn_glb_prop_grounded()`. Lowered `Light_HeroLamp_Warm` (`420 → 55`), `Light_Window_CoolFill` (`220 → 80`), and `SkyLight` (`0.60 → 0.55`).
- **Validation status:** Attempted fix verified via Python `py_compile` in Linux; live Windows re-run confirmation pending.

## UE59-006 — Pressing Play / Launch Game spawned under the floor at `(0,0,0)` and unable to move (2026-12-25)

- **Symptom (Windows screenshot `image_9a4fd887.png`):** Clicking **Play** placed the camera stuck inside the dark horizontal gap between `Backdrop_Slab` and the underside of `Floor_Hardwood` with zero movement controls.
- **Evidence / Root cause:** `scripts/build_c2c_ue59_hud_and_systems.py` set `BP_C2C_GameMode.default_pawn_class = None` while `configure_playable_camera_and_start()` set `auto_possess_player = PLAYER0` on a non-Pawn `CameraActor`. With `default_pawn_class = None`, UE 5.9 never spawns a pawn at `PlayerStart_Stage1` and leaves the `PlayerController` stranded at world origin `(0, 0, 0)` (literally under the floor!).
- **Attempted fix (`v1.6.417`):** Set `BP_C2C_GameMode.default_pawn_class = unreal.DefaultPawn` in `scripts/build_c2c_ue59_hud_and_systems.py` (spawns at `PlayerStart` in open air above/outside the room with built-in `WASD` + `Q/E` + mouse movement), removed the ineffective `auto_possess_player` property call from `scripts/c2c_ue59_helpers.py`, added a `default_pawn_class is not None` check to `audit_built_project()` in `scripts/build_c2c_ue59_all.py`, and added an explicit controls/menu hint line in `scripts/c2c_ue59_hud_menu.py`.
- **Validation status:** Attempted fix verified via Linux `py_compile` + stubbed-`unreal` dry run (`default_pawn_class is DefaultPawn`, `0` audit issues); live Windows re-run confirmation pending.

## UE59-005 — "Multiple directional lights competing" warning & 4 red-X bulb icons in `L_Stage1_Couch` (2026-12-25)

- **Symptom (user Windows check):** User confirmed all 5 maps seem ok, but **Stage 1 (`L_Stage1_Couch`)** displays `"Multiple directional light are competing to be the single one for forward shading, translucent, water or volumetric fog, please adjust their ForwardShadingPriority..."` with **4** `X`/bulb icons on screen.
- **Root cause:** `build_c2c_ue59_stage1.py` and `build_c2c_ue59_tier2..5_*.py` all called `level_sub.new_level(LEVEL_PATH)` without checking its return value or clearing existing actors. When a map already existed on disk, UE 5.9's `new_level(existing_path)` returned `False` and **left `L_Stage1_Couch` open**, so Tiers 2, 3, 4, and 5 each spawned their own `DirectionalLight` (`4` total!) + `PointLight` + props right on top of `L_Stage1_Couch` (UE shows a red `X` over overlapping stationary lights beyond 4).
- **Attempted fix (`v1.6.414`):** Added shared `reset_and_load_clean_level(level_path)` in `scripts/c2c_ue59_helpers.py` (loads existing map and destroys all non-system actors for 100% idempotent clean rebuilds, or creates new level and raises on failure), switched all 5 level builders (`stage1`, `tier2`, `tier3`, `tier4`, `tier5`) to call it, and added `set_forward_shading_priority(key, 1)` on each Tier 2–5 `DirectionalLight`.
- **Validation status:** **CONFIRMED (Windows screenshot `image_ceb55c3a.png`):** No competing DirectionalLights warning and zero red-`X` bulb icons visible in `L_Stage1_Couch`.

## UE59-004 — Stage 1 couch exported pure white, room lighting blown out, stale GLB cache & missing bounds logs (2026-12-25)

- **Symptom (Windows screenshot `L_Stage1_Couch`, 211 actors):** All 28 GLBs imported into `Content/C2C/Models/` and `CashPallet`, `ProductCrate`, `WeaponWall`, and `FloorLamp` are visible; however, the back wall/rug/couch area is washed out pure white, the couch color is missing/white, and exact bounds/facing of `FriendsCouch` and `CoffeeTableSet` weren't printed in UE's Output Log.
- **Root causes found in code:**
  1. `scripts/blender_c2c_stage1/01_friends_couch.py` wired `ShaderNodeTexChecker` into `Principled BSDF.Base Color`. Blender's glTF/GLB exporter drops procedural checker nodes and exports pure white.
  2. `Light_HeroLamp_Warm` (`intensity = 2600.0`) and `Light_Window_CoolFill` (`intensity = 560.0`) blew out the back wall, rug, and couch.
  3. `import_glb_meshes()` skipped re-importing updated `.glb` files whenever `/Game/C2C/Models/<asset>/` already contained `.uasset` files.
  4. `spawn_glb_prop_grounded()` did not auto-orient `SM_C2C_FriendsCouch` toward `+X` (toward `CoffeeTableSet` and camera) or log final world bounds.
- **Attempted fix (`v1.6.413`):** Replaced `ShaderNodeTexChecker` with solid olive-green `Base Color` PBR values in `01_friends_couch.py` and regenerated `01_friends_couch.json`, `build_all_stage1_props.py`, and `all_stage1_props.json`; lowered `Light_HeroLamp_Warm` (`2600 → 420`), `Light_Window_CoolFill` (`560 → 220`), raised `SkyLight` (`0.42 → 0.60`); added `.glb` mtime-based auto-reimport in `build_c2c_ue59_stage1.py` & `c2c_ue59_helpers.py`; added automatic `+X` sofa facing check + per-prop `Bounds ...` logging in `build_c2c_ue59_stage1.py` and `Config/C2C/world_seed.json` lookup first.
- **Validation status:** Attempted fix verified via Python compilation and bundle round-trip checks in Linux; Windows re-run confirmation pending.

## UE59-003 — "3 source files changed" DataTable reimport prompt & Launch Game opened UE tutorial map (2026-12-25)

- **Symptom:** After running **Build Full Project** (UE 5.9 ran `-ExecutePythonScript` and exited cleanly): (1) opening `CouchToCartel59.uproject` showed `"3 changes to source files have been changed — would you like to import them?"` leading to a DataTable import dialog; (2) right-clicking `.uproject` → **Launch Game** opened Epic's default UE tutorial level (blue/white room with touch sticks).
- **Evidence / Root cause:**
  1. `scripts/build_c2c_ue59_hud_and_systems.py` wrote `world_seed.json`, `wbp_c2c_hud_spec.json`, and `c2c_gameplay_manifest.json` directly inside `Content/Data/`. UE auto-watches `Content/` and treats `.json` files as DataTable import sources (which also confirms the master builder ran all the way through script 6/6!).
  2. `build_c2c_ue59_all.py` loaded `/Game/Maps/L_Stage1_Couch` in the Editor viewport only; it did not update `Config/DefaultEngine.ini`, so `EditorStartupMap` and `GameDefaultMap` still pointed at the template's tutorial map.
- **Attempted fix (v1.6.412):** Moved the 3 JSON files in `scripts/build_c2c_ue59_hud_and_systems.py` from `Content/Data/` to `Config/C2C/` (logging a note if legacy copies still sit in `Content/Data/`) and added `update_default_engine_ini_maps()` in `scripts/c2c_ue59_systems_data.py` so `Config/DefaultEngine.ini` sets both `EditorStartupMap` and `GameDefaultMap` to `/Game/Maps/L_Stage1_Couch.L_Stage1_Couch`.
- **Validation status:** **CONFIRMED (Windows screenshot `image_ceb55c3a.png`):** No DataTable import popup, opened directly onto `L_Stage1_Couch`, and **Couch to Cartel** menu bar appeared live next to `Help`.

## UE59-002 — Couch and coffee table imported standing upright and half in the ground (2026-12-25)

- **Symptom:** User reported the couch and coffee table in `/Game/Maps/L_Stage1_Couch` appeared upright (tipped 90°) and half sunk into the floor.
- **Root cause:** `spawn_glb_prop_grounded` in `scripts/build_c2c_ue59_stage1.py` called `unreal.Rotator(0.0, yaw, 0.0)` positionally. In UE Python, `unreal.Rotator`'s positional parameter order is `(roll, pitch, yaw)`, so passing `yaw = 90.0` (only triggered for `SM_C2C_FriendsCouch` and `SM_C2C_CoffeeTableSet`, which had `long_axis_pref = "Y"`) set **pitch = 90°** instead of yaw = 90°, standing both props upright and pushing half below `target_pos.z`.
- **Attempted fix (v1.6.404):** Switched all `unreal.Rotator(...)` calls to explicit keyword args (`roll=0.0, pitch=0.0, yaw=yaw`) and added a post-rotation combined bounding-box pass to snap `final_min_z` flush onto `target_pos.z`.
- **Update (2026-12-25 Windows screenshot):** User reported the couch and table still did not look fixed in `L_Stage1_Couch` (211 actors). Confirmed `v1.6.413` adds explicit `Bounds ...` logging, auto-reimport of newer `.glb` files, solid olive-green couch material, sofa `+X` auto-facing, and lowered lighting so exact runtime bounds/orientation can be confirmed on next run.
- **Validation status:** **CONFIRMED (Windows screenshot `image_ceb55c3a.png`):** Couch, coffee table, cash pallet, crate, weapon wall, floor lamp, crew pawn, and exterior rusty sedan all sit flat and non-overlapping on the floor/rug/curb. (White couch color tracked separately under `UE59-007`.)

## UE59-001 — UE 5.9 prompted to open `CouchToCartel.uproject` as a "copy" (2026-12-25)

- **Symptom:** User reported UE 5.9 warned the project was an older UE project and recommended opening a copy.
- **Evidence checked:** `server/services/jinky-unreal-mcp.ts` already sets `EngineAssociation: '5.9'`. Exact Windows-side UE build/association reason remains unverified.
- **Resolution & confirmation (v1.6.402–v1.6.403):** User created a clean UE 5.9 project (`C:\PanelForge\storage\jinky-projects\CouchToCartel59\`) and ran `C:\PanelForge\scripts\build_c2c_ue59_stage1.py`. Because the script reads `.glb` files from `C:\PanelForge\storage\jinky-projects\couch-to-cartel-ue59\Content\Models\`, it worked cleanly inside the new project and the user confirmed it completed (`DONE! Saved /Game/Maps/L_Stage1_Couch with 6/6 Blender GLBs placed...`).
- **Validation status:** **CONFIRMED on Windows (2026-12-25)** for Stage 1 build + 6/6 GLB placement. (Visual rotation/scale spot-check in viewport remains optional if user reports any tweaks.)

## JINKY-008 — `execute_file` aborted after 5 seconds (`This operation was aborted`) (2026-12-25)

- **Symptom:** Running `execute_file` on `scripts/blender_c2c_stage1/all_stage1_props.json` returned `This operation was aborted`.
- **Cause:** `POST /api/jinky/mcp/servers/:id/call` in `server/services/jinky-mcp-adapter.ts` called `postMcpJsonRpc` with the default 5-second discovery timeout (`MCP_TIMEOUT_MS = 5000`), aborting multi-prop Blender builds/GLB exports before the Blender socket bridge finished.
- **Fix that worked (v1.6.399):** Added `MCP_TOOL_CALL_TIMEOUT_MS = 60000` for `tools/call` requests (keeping `5000ms` for fast discovery/health probes) and aligned `execute_code`/`execute_file` Blender socket timeouts in `server/services/jinky-blender-mcp.ts` to `60000ms`.
- **Validation status:** **CONFIRMED on Windows (2026-12-25).** User ran `execute_file` with `{"path": "scripts/blender_c2c_stage1/all_stage1_props.json"}` against live Blender 5.3.1 and received `total_props: 6` with all 6 `.glb` files exported to `C:\PanelForge\storage\jinky-projects\couch-to-cartel-ue59\Content\Models\` (`SM_C2C_FriendsCouch.glb` 18 objs, `SM_C2C_CoffeeTableSet.glb` 21 objs, `SM_C2C_CashPallet.glb` 83 objs, `SM_C2C_ProductCrate.glb` 32 objs, `SM_C2C_WeaponWall.glb` 26 objs, `SM_C2C_FloorLamp.glb` 9 objs).

## JINKY-007 — Generated source blocks hard to distinguish (2026-12-22)

- **Symptom:** Fenced code in assistant replies was only embedded in the ordinary response text, making generated source difficult to find and inspect as a distinct artifact.
- **Change (v1.6.386):** Added a dedicated Generated source code section for fenced code blocks, with language labels, line counts and expandable verbatim source. Build-plan replies also receive a distinct label.
- **Limit:** This is source visibility, not a compiler. JSX/TSX still needs a project build; Project-mode Untitled/placeholder behavior remains a final local reproduction test.
- **Validation:** Hosted Windows CI run 2217 passed the focused Jinky code-preview regression, TypeScript validation and production build. Local model-response/Project-mode visual acceptance remains pending.

## JINKY-006 — Preview Display not obvious / unfenced HTML not previewable (2026-12-22)

- **Symptom:** Users could receive raw HTML without a Markdown fence and not get a previewable artifact; the preview control was labelled "Open app preview" / "Preview app".
- **Change (v1.6.385):** Renamed the explicit action to **Preview Display** and taught the preview extractor to wrap clearly markup-led unfenced HTML fragments. The existing sandboxed preview and Source tab remain the display surface.
- **Limit:** JSX/TSX is not executable HTML and is not silently converted or compiled. Project-mode placeholder/Untitled-page behavior still needs a reproducible runtime case and separate investigation.
- **Validation:** Added `tests/jinky-code-preview.test.ts`; focused regression, TypeScript validation and production build passed hosted Windows CI run 2217. Local browser/model acceptance remains a final test.

## ASSET-LIBRARY-005 — Individual and bulk asset removal (2026-12-22)

- **Request:** Allow users to remove one asset or a selection of assets from the shared Asset Library.
- **Change (v1.6.384):** Added inspector-level single removal and list-view multi-selection. The server performs an all-or-nothing dependency preflight across derived assets, AudioDeck, StreamInject and Jinky project/job references. Referenced assets are blocked; a bulk operation is not partially applied. A complete selected derived chain may be removed together.
- **Safety:** Removal deletes registry records and matching annotation sidecars only. It deliberately preserves the original files in their studio storage locations. Dependency scans fail closed for unreadable/malformed project or task records instead of assuming they contain no references.
- **Validation:** `tests/creative-asset-buffer.test.ts` coverage for blocked parent deletion, selected parent/child bulk removal, and original file preservation passed hosted Windows CI run 2217. Windows UI acceptance remains a final test.

## ASSET-LIBRARY-004 — GIF Maker exports missing from shared library (2026-12-22)

- **Cause:** GIF Maker wrote completed exports into its own `storage/exports` directory but did not register those files with the shared Creative Asset Registry.
- **Change (v1.6.383):** Added a local-only Node registration endpoint with filename/path/extension/size checks and wired completed render-job polling to register outputs. GIF, WebP, APNG, MP4, WebM, MOV, AVIF and JXL exports are assigned the matching media family.
- **Safety:** Registration references the existing export file in place; it does not move or rewrite it. Provenance is `gif-story` / `export`; licensing remains unverified with a review warning. The endpoint rejects arbitrary paths and non-export URLs.
- **Validation status:** Focused GIF Maker registration regression, TypeScript validation and production build passed hosted Windows CI run 2221. Real Windows export and custom Python `STORAGE_DIR` visibility remain final runtime tests.

# Project issues and fixes

Additive record. Prior entries remain in git history.

## GIF-STORY-001 — Procedural fallback / ComfyUI offline (2026-12-15)

- **Symptom**: GIF Story Generate Panel shows green concentric procedural art; UI reports Procedural Fallback (ComfyUI Offline).
- **Evidence**: `gif-story-maker/backend/ai_engine.py` falls back when ComfyUI at `127.0.0.1:8188` is offline; Gina hosts ComfyUI under `C:\\Gina_AI`.
- **Attempted fix (v1.6.87)**: Added Start GIF Story Services toolbar + server `/api/gif-story/services/start` to launch Gina ComfyUI; App wiring via bootstrap self-heal.
- **Status**: **Attempted / unconfirmed** — awaiting user runtime confirmation that the button starts ComfyUI and real panels generate.

## GIF-STORY-002 — "Windows cannot find '-'" when starting ComfyUI (2026-12-15)

- **Symptom**: Clicking Start GIF Story Services pops a dialog titled "-": *Windows cannot find '-'. Make sure you've typed the name correctly.*
- **Root cause**: `spawn('cmd.exe', ['/c','start','"<title>"', ...])` — Node re-quotes each argv entry on Windows (embedded quotes become `\"`), which cmd does not understand, so `start` mis-parses the title/program. The earlier "empty title" attempt (`'""'` as a JS string) is mangled the same way.
- **Fix**: build the command line ourselves and pass it with `windowsVerbatimArguments: true`: `cmd /d /s /c "start "ComfyUI" /D "<dir>" cmd /k "<Start_ComfyUI.bat>""`. Applied in `server.ts` bootstrap, `scripts/apply-gif-story-services.mjs` and `scripts/server.gifstory-services.patch` (the latter two previously re-introduced the bug when run).
- **Status**: Patcher output verified to parse/apply; **not run on Windows** — awaiting user runtime confirmation.

## GIF-STORY-003 - Generated panels were stills, not animation (2026-12-15)

- **Symptom**: Prompt "a whippet turns its head and winks" produced one static image; badge in the studio header kept saying "Procedural Fallback (ComfyUI Offline)" after ComfyUI was ready.
- **Root cause**: `ai_engine._try_comfyui_generate` is a single-frame txt2img workflow (`batch_storyboard`/`continue_panel` also forced `media_type: image`). Motion presets are only ffmpeg zoom/pan at export. The header badge read a health snapshot taken once at page load.
- **Fix**: after the still, `_try_comfyui_animate` uploads it to ComfyUI and runs LTX-Video image-to-video (LTXVImgToVideo + distilled 8-step sigmas, core nodes only), encodes the frames to MP4 with ffmpeg and returns a `video` panel. If anything fails the still is kept and `animation_error` is shown in the UI. Bridge timeouts for generation raised (3 min -> 15 min / 60 min). Studio polls health every 6 s.
- **Config**: `GIFSTORY_ANIMATE`, `GIFSTORY_ANIM_SECONDS`, `GIFSTORY_ANIM_FPS`, `GIFSTORY_ANIM_LONG_SIDE`, `LTXV_CHECKPOINT`, `LTXV_TEXT_ENCODER`, `LTXV_SIGMAS` (see `.env.example`).
- **Status**: Verified against a mock ComfyUI (workflow wiring, upload, frame fetch, MP4 encode, fallback path). **Not yet run against the real ComfyUI / RTX 3070 Ti** - awaiting user confirmation. Needs a T5 text encoder in `models/text_encoders`.

## GIF-STORY-004 - Stop services, ComfyUI terminal would not close, no visibility into generation (2026-12-15)

- **Symptoms**: no way to stop ComfyUI from the app; Ctrl+C in the ComfyUI window did not close it; nothing showed what the pipeline was doing.
- **Root causes**: (1) the launcher used `cmd /k`, which deliberately keeps the window open after ComfyUI exits, and a .bat prompts "Terminate batch job (Y/N)?" on Ctrl+C; (2) ComfyUI was started detached, so PanelForge kept no handle on it; (3) the bridge only returns one JSON result per call, so nothing could stream.
- **Fix**: new `gif-story-services.ts` module (wired in by `scripts/gif-story-patch-lib.mjs`):
  - ComfyUI runs as a *managed hidden process*; Stop Services kills the whole process tree (`taskkill /T /F`), with a safe fallback that finds the python process listening on port 8188. PanelForge also kills it on Ctrl+C / console close / exit (and now exits within 2 s of Ctrl+C).
  - Live stream (`GET /api/gif-story/live/stream`, SSE): ComfyUI console output, node-by-node progress and step counts, live latent previews (ComfyUI websocket, `preview_method: auto` sent with each prompt), and engine stages (still / animate / encode) posted by the Python bridge to `/live/ingest`.
  - UI: Stop Services, Cancel Generation (ComfyUI `/interrupt` + queue clear; the engine aborts cleanly instead of falling back to a placeholder), and a Live drawer (preview, progress, stage chips, filterable log).
- **Config**: `GIFSTORY_COMFY_CONSOLE=1` for a visible console window; live previews/steps need Node.js 22+ (built-in WebSocket).
- **Status**: Verified against mock ComfyUI (websocket/SSE/preview), a fake ComfyUI process (start, log capture, stop, Ctrl+C cleanup) and the real PanelForge server booted through the bootstrap. **Not yet run on Windows with the real ComfyUI** - awaiting user confirmation.

## LAUNCHER-001 — Windows launch runs bootstrap restore and exits with `EADDRINUSE: 0.0.0.0:3000` (2026-12-16)

- **Symptom**: Running `Start-PanelForge.bat` prints `[bootstrap] App.tsx GIF Story Start toolbar ready ...`, `[bootstrap] Restoring server.ts ... Restarting...`, and then crashes with `Error: listen EADDRINUSE: address already in use 0.0.0.0:3000` (`Exit code 1`).
- **Evidence / Root cause**:
  1. Local `C:\PanelForge\server.ts` still contained the legacy `Temporary bootstrap` stub (`server.bootstrap-backup.ts`), which overwrote `server.ts` from older GitHub SHA `4574114f...` and spawned a child `tsx server.ts` process.
  2. Another `node.exe` / PanelForge instance was already listening on port `3000`, while `Start-PanelForge.bat` did not check or clear stale Node listeners on port `3000` before `call npm run dev` and `server.ts` had no `httpServer.on('error', ...)` handler.
- **Attempted fix (v1.6.91)**:
  - Updated `Start-PanelForge.bat` (`:open_browser`) to warn if `server.ts` contains `Temporary bootstrap` and to inspect TCP port `3000` before `npm run dev` — automatically stopping stale `node` listeners on port `3000` or aborting cleanly with the conflicting process name/PID if held by another app.
  - Added an `httpServer.on('error', ...)` handler in `server.ts` to log a clear port-in-use message and exit cleanly instead of throwing an unhandled `EventEmitter` exception.
- **Affected files**: `Start-PanelForge.bat`, `server.ts` (`v1.6.91`).
- **Status**: **Attempted / unconfirmed** — awaiting user syncing the updated files into `C:\PanelForge` (replacing the old bootstrap `server.ts`) and re-testing `Start-PanelForge.bat` on Windows.

## APP-001 — Browser opens `http://localhost:3000` with title and dark background, but UI is completely blank (2026-12-16)

- **Symptom**: After syncing updated files into `C:\PanelForge`, `http://localhost:3000` loads `index.html` (`PanelForge Telemetry` tab title and dark `#0A0C10` canvas) with an empty blank screen and no error banner.
- **Evidence / Root cause**: `src/App.tsx` in the repository was still the truncated 493-line stub ending in `return null;` (`// NOTE: remainder of App.tsx continues unchanged from repository main...`). Previously, the legacy `server.ts` bootstrap stub had masked this by downloading `4ec96918335ce0f90cbd81ce8dc61f96138e2273/src/App.tsx` at server startup; once `server.ts` was updated to the real server, `src/App.tsx` remained `return null;` so React mounted nothing.
- **Attempted fix (v1.6.92)**: Restored the full 989-line `src/App.tsx` (via `scripts/fix-app-gif-toolbar.mjs` from commit `4ec96918335ce0f90cbd81ce8dc61f96138e2273`, preserving `GifStoryServicesToolbar` and `JinkyServiceWorkspace` routing).
- **Affected files**: `src/App.tsx` (`v1.6.92`).
- **Status**: **Attempted / unconfirmed** — awaiting user copying the restored `src/App.tsx` into `C:\PanelForge\src\App.tsx` and confirming the UI renders in the browser.

## VOICE-001 — Jinky runs and shows sidecar online, but does not speak and Voice Mode started off (2026-12-16)

- **Symptom**: After loading Jinky (`llama-server.exe` `Ready`), the user still had to click `Voice Mode` manually, and Jinky still did not speak; the Local Voice Sidecar card showed green `Online` alongside small text `Install Python packages: pip install kokoro-onnx faster-whisper numpy`.
- **Evidence / Root cause**:
  1. `tools/jinky_voice_sidecar.py` reported `ttsReady: false` (`kokoro_onnx` / `numpy` not installed in the resolved `python` interpreter — user synced updated files without re-running `Install-PanelForge.bat`, or packages lived in another Python such as `py -3`), yet `JinkyServiceWorkspace.tsx` displayed green `Online` instead of an amber setup warning and had no in-app installer button.
  2. `readStoredVoiceMode()` defaulted `voiceMode` to `false` and persisted `'false'` to `localStorage` on first visit, forcing users to press `Voice Mode` manually even after starting Jinky.
- **Attempted fix (v1.6.93)**:
  - Defaulted `voiceMode` to ON (`panelforge.jinky.voice-mode.v2 !== 'false'`) and ensured the CPU voice sidecar auto-starts whenever Jinky LLM is already active/loading (respecting manual stop).
  - Updated `server.ts` to probe `JINKY_VOICE_PYTHON` / `.venv-voice` / `venv` / `python` / `py -3` for `kokoro_onnx` and added `POST /api/jinky/voice/install` (`pip install --upgrade kokoro-onnx faster-whisper numpy` + automatic sidecar restart).
  - Updated `JinkyServiceWorkspace.tsx` to show an amber `Setup required` state when `!ttsReady` with one-click **Install Voice Packages** and **Test Voice** buttons, and updated `Install-PanelForge.bat` (`[5b/7]`) with `py -3` fallback and strict post-install import verification.
- **Affected files**: `server.ts`, `src/utils/jinkyVoice.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx`, `Install-PanelForge.bat` (`v1.6.93`).
- **Status**: **Confirmed fixed** together with **VOICE-002** (`Install Voice Packages` installed Python packages and user confirmed live Kokoro speech playback on Windows: `"ok she is talking now"`).

## VOICE-002 — `/api/jinky/tts` and `/api/jinky/stt` silently abort before calling sidecar on Node 18+/22+/26+; no inline install/test feedback (2026-12-16)

- **Symptom**: After clicking `Install Voice Packages` (`Test Voice` button appeared), clicking `Test Voice` or sending a prompt produced no speech audio and no visible error; user also saw no visible progress/result feedback inside the Local Voice Sidecar card during install.
- **Evidence / Root cause**:
  1. Both `POST /api/jinky/tts` and `POST /api/jinky/stt` in `server.ts` attached `req.on('close', abortUpstream)`. On Node.js 18+/22+/26+ (user running Node v26.14.0), once `express.json()` finishes reading the JSON body, `req` immediately emits `'close'` while `res.writableEnded` is still `false`. That invoked `controller.abort()` before `fetch(sidecar/tts)` completed, and `if (controller.signal.aborted) return;` exited the handler without sending an HTTP response (leaving browser `fetch('/api/jinky/tts')` hanging with zero audio or error).
  2. `notice` was only rendered below the prompt composer at the bottom of the workspace, off-screen when interacting with the top Local Voice Sidecar card.
- **Attempted fix (v1.6.94)**:
  - Replaced `req.on('close', abortUpstream)` with `res.on('close', abortUpstream)` / `res.off('close', abortUpstream)` on `/api/jinky/tts` and `/api/jinky/stt`, added distinct `clientDisconnected` and `timedOut` flags (returning HTTP `504`/`503` instead of hanging), and logged upstream failures to `DebugLog`.
  - Added inline `voiceCardFeedback` inside the Local Voice Sidecar card showing pip install progress/result, `Test Voice` synthesis status, and any TTS/playback errors directly next to the controls.
- **Affected files**: `server.ts`, `src/components/jinky/JinkyServiceWorkspace.tsx` (`v1.6.94`).
- **Status**: **Confirmed fixed** — user synced `v1.6.94` to `C:\PanelForge` and confirmed Kokoro speech playback works (`"ok she is talking now"`).

## GIF-STORY-005 — Separate `Live` preview/log drawer above workspace; LTX-Video preview panel appeared stuck on still frame (2026-12-16)

- **Symptom**: In GIF Story, clicking `Generate Panel` auto-opened a separate `Live` preview + console log panel above the workspace, while the original preview output panel sat paused on frame 0 even after LTX-Video finished (`media_type: "video"`, `3.04s`), leaving the user unsure whether the preview updated to the animated LTX-Video clip.
- **Evidence / Root cause**:
  1. `GifStoryServicesToolbar.tsx` auto-opened `GifStoryLiveDrawer` (separate 320px preview + log panel) instead of routing live previews and stage progress into `GifStoryStudio.tsx`'s main Program Monitor.
  2. In `GifStoryStudio.tsx`, the `<video>` element only passed `autoPlay={playing}` on initial mount with no `videoRef` or `.play()`/`.pause()`/`playbackRate`/`currentTime` sync — so when a panel mounted while `playing` was `false`, clicking **Play** advanced `playheadSec` while keeping `<video>` frozen on frame 0.
  3. `activeSegment` used `playheadSec >= s.start && playheadSec <= s.end`, locking to Panel 1 at exact boundary transitions (`playheadSec = seg.end`), and `handleGenerateFromPrompt` did not advance `playheadSec` or auto-play newly generated LTX-Video panels.
- **Attempted fix (v1.6.96)**:
  - Removed `GifStoryLiveDrawer` and the `Live` toggle from `GifStoryServicesToolbar.tsx` so it stays a compact single-row toolbar (`AI` status, `Start`/`Stop`, `Cancel`, inline stage summary).
  - Wired `useGifStoryLive` directly into `GifStoryStudio.tsx`'s original Monitor Frame Stage (showing live still/ComfyUI sampling previews, `Still` / `LTX Animate` / `MP4` stage badges, step progress bar, elapsed time, and Cancel inside the original preview panel).
  - Emitted the finished Stage 1 still URL (`_emit("preview", ...)` in `ai_engine.py`, handled in `gif-story-services.ts`) so the original monitor updates smoothly from Stage 1 still -> live LTX denoising -> final MP4.
  - Added `videoRef` + full HTML5 `<video>` play/pause/`playbackRate`/`currentTime` + Ping-Pong loop sync, fixed `activeSegment` boundary matching, added auto-jump & auto-play on generated `video` panels, and added truthful `LTX-Video MP4 · Playing/Paused` / `Still Image` media badges plus timeline `LTX MP4` / `STILL` tags.
- **Affected files**: `gif-story-maker/backend/ai_engine.py`, `gif-story-services.ts`, `server.ts`, `gif-story-maker/frontend/src/components/GifStoryServicesToolbar.tsx`, `gif-story-maker/frontend/src/components/GifStoryStudio.tsx` (`v1.6.96`).
- **Status**: **Attempted / unconfirmed** — awaiting user syncing updated files to `C:\PanelForge` and confirming live generation + LTX playback in the original preview panel.

## GIF-STORY-006 — ComfyUI rejects `Wan T2V` + `RIFE 2x` on `RIFE VFI` node `21` (`torch_compile`, `dtype`, `batch_size` missing) and banner labels procedural fallback as still image (2026-12-16)

- **Symptom**: Running GIF Story with `Wan2_1-T2V-1_3B_fp8_e4m3fn` and `RIFE 2x` (`v47`) triggered a ComfyUI HTTP 400 validation error on node `21`: `"node_errors": {"21": {"errors": [{"type": "required_input_missing", "details": "torch_compile"}, {"type": "required_input_missing", "details": "dtype"}, {"type": "required_input_missing", "details": "batch_size"}]}}`, causing the generator to fall back to a procedural canvas placeholder while displaying `"Panel created as a still image - animation skipped: ..."` in the warning banner.
- **Evidence / Root cause**:
  1. In `_try_comfyui_wan_t2v` (`gif-story-maker/backend/ai_engine.py`), node `21` is `RIFE VFI` (`ComfyUI-Frame-Interpolation`). `_maybe_attach_rife_vfi` built a fixed 7-key input dict (`ckpt_name`, `frames`, `clear_cache_after_n_frames`, `multiplier`, `fast_mode`, `ensemble`, `scale_factor`) without checking ComfyUI `/object_info/RIFE VFI` for newer required inputs (`torch_compile`, `dtype`, `batch_size`).
  2. In `GifStoryStudio.tsx` (`handleGenerateFromPrompt`), any panel warning without a video path used the prefix `"Panel created as a still image - animation skipped: "`, even when `ai_provider` indicated procedural fallback after an upstream Wan T2V failure.
- **Attempted fix (v1.6.100)**:
  - Added `_fill_required_defaults(info, inputs, candidates)` in `gif-story-maker/backend/ai_engine.py` to query ComfyUI `/object_info/<Node>` live required inputs, populate any missing required fields from node defaults / first combo choices / type defaults, and force `torch_compile` disabled (`False`/`off`/`disable`) to avoid Windows Triton compilation failures.
  - Updated `_maybe_attach_rife_vfi` and loader/conditioning builders (`UNETLoader`, `UnetLoaderGGUF`, `CLIPLoader`/`CLIPLoaderGGUF`, `DualCLIPLoader`/`DualCLIPLoaderGGUF`, `VAELoader`, `LTXVImgToVideo`, `WanImageToVideo`, `EmptyHunyuanLatentVideo`) to apply `_fill_required_defaults`.
  - Updated `GifStoryStudio.tsx` to prefix procedural fallback warnings with `"ComfyUI generation failed (procedural fallback shown): "`.
- **Affected files**: `gif-story-maker/backend/ai_engine.py`, `gif-story-maker/frontend/src/components/GifStoryStudio.tsx` (`v1.6.100`).
- **Status**: **Attempted / unconfirmed** — `py_compile`, `npm run lint`, and `npm run build` passed; awaiting user sync to `C:\PanelForge` and live Wan T2V + RIFE 2x test.

## GIF-STORY-007 — Heavy models (Wan 2.1 14B / Flux) cause multi-minute step slowdowns on 8 GB GPUs due to Stage 1->2 VRAM retention & system RAM offload (2026-12-16)

- **Symptom**: `SDXL + LTX-Video` runs cleanly with no slowdown, whereas switching to heavier models (such as `Juggernaut-XL` -> `wan2.1-i2v-14b-480p-Q4_K_M`) takes ~7+ minutes for just 6/20 steps while ComfyUI logs `loaded partially; 3738.93 MB usable, 3624.86 MB loaded, 7318.37 MB offloaded` on an 8 GB RTX 3070 Ti.
- **Evidence / Root cause**:
  1. `generate_panel_media` (`gif-story-maker/backend/ai_engine.py`) did not call `/free` (`unload_models`) between Stage 1 (Still, e.g. 6.5 GB SDXL) and Stage 2 (Video), leaving ~4+ GB of VRAM occupied/fragmented (`3,738 MB usable` out of `8,192 MB`), and `DEFAULT_COMFY_SETTINGS.pre_purge_vram` defaulted to `false`.
  2. 14B parameter Wan models (`~10.9 GB` even at Q4_K_M) exceed 8 GB physical VRAM, forcing ComfyUI to stream ~7.3 GB of weights across system RAM/PCIe every sampler step—compounded by default `720px / 3s / 20 steps` presets and picking `14B` ahead of `1.3B` models.
  3. Fallback `main.py` spawning in `gif-story-services.ts` passed `--lowvram` unconditionally, and `POST /comfyui/free` returned `{ ok: true }` without `purged: true`, causing manual VRAM Purge clicks to log a warning banner.
- **Attempted fix (v1.6.101)**:
  - Added `_get_gpu_vram_mb()` and inter-stage `/free` VRAM purging (with 0.45s CUDA settle pause) inside `gif-story-maker/backend/ai_engine.py` so Stage 1's still model is unloaded before Stage 2 (`wan_i2v` / `ltxv` on <=10 GB GPUs or when `pre_purge_vram` is enabled).
  - Defaulted `pre_purge_vram` to `true`, tuned Wan/Flux presets for <=10 GB GPUs (preferring `1.3B`/`5B`, `Q4`/`Q5`/`fp8`, `512px`, `2s`, `10–12 steps`, and auto-matching installed speed LoRAs like `lightx2v`/`causvid`), and added a live **GPU VRAM Fit & Speed Advisory** banner + **Optimize for 8 GB GPU** button inside `ComfyModelsModal.tsx`.
  - Updated `gif-story-services.ts` to warn clearly in the Live Action Feed whenever ComfyUI reports `>= 1500 MB` system RAM offload, removed hardcoded `--lowvram` from fallback `main.py` launch, and added `purged: true` to `POST /comfyui/free`.
- **Affected files**: `gif-story-maker/backend/ai_engine.py`, `gif-story-services.ts`, `gif-story-maker/frontend/src/components/ComfyModelsModal.tsx`, `gif-story-maker/frontend/src/components/GifStoryStudio.tsx` (`v1.6.101`).
- **Status**: **Attempted / unconfirmed** — `py_compile`, `npm run lint`, and `npm run build` passed; awaiting user sync to `C:\PanelForge` and live test with Wan / Flux on RTX 3070 Ti.

## GIF-STORY-008 — `Animating with Wan I2V` stayed stuck at `Worked for 71m 16s` after ComfyUI finished, with no measured `it/s` readout (2026-12-16)

- **Symptom**: After ComfyUI logged `Prompt executed in 00:15:56` / `Prompt finished in 956.6s`, the GIF Story Monitor overlay, top toolbar, and Live Action Feed stayed stuck in active running state (`Worked for 71m 16s` / `Animating with Wan I2V` + Cancel spinner) indefinitely, and neither GIF Story nor PanelForge Render Studio showed measured `it/s` or step ETA.
- **Evidence / Root cause**:
  1. In `gif-story-maker/backend/ai_engine.py`, `ANIM_TIMEOUT_SEC` was `900s` (below the `956.6s` Wan 2.1 14B 8 GB offload run), and in `server.ts`, `continue_panel` timed out at `900_000ms` (15 min) while leaving `gif-story-services.ts`'s `live.run.active = true` stuck whenever the Node bridge timed out, errored, or lost the final `stage("finalize", "done")` event.
  2. Clicking `Cancel` set `cancelling = true` without force-resetting an already dead/timed-out ComfyUI/Python run, and `monitorTimer` had no orphan-run watchdog.
  3. Neither `gif-story-services.ts` (ComfyUI WS `progress` node events) nor `PanelForgeRenderStudio.tsx` (`/sdapi/v1/progress`) tracked sliding-window step timestamps to compute real measured `it/s` (`s/it`) and remaining step ETA.
- **Attempted fix (v1.6.102)**:
  - Raised `STILL_TIMEOUT_SEC` (`300 -> 600`) & `ANIM_TIMEOUT_SEC` (`900 -> 2400`) in `gif-story-maker/backend/ai_engine.py`, added frame-download/FFmpeg encode diagnostics and explicit `_stage("finalize", "done", ...)`, and raised `continue_panel` (`900s -> 2700s`) / `batch_storyboard` (`3600s -> 5400s`) in `server.ts`.
  - Wired `notifyBridgeStarted`/`notifyBridgeFinished` in `gif-story-services.ts` and `server.ts` so `live.run.active` always clears cleanly on bridge exit/timeout/error, added `POST /api/gif-story/live/reset` (**Force Reset** UI button when `cancelling`), and added orphaned-run auto-recovery in `monitorTimer` when ComfyUI queue is idle (`running=0`, `pending=0`).
  - Added measured sliding-window `iterPerSec`, `secPerIter`, and `stepEtaSec` tracking in `gif-story-services.ts` (surfaced in `useGifStoryLive.ts`, `GifStoryStudio.tsx`, `MonitorLiveFeed.tsx`, and `GifStoryServicesToolbar.tsx`) plus `POST /api/local-sd/progress` 800 ms polling with real `it/s` & ETA in `PanelForgeRenderStudio.tsx`.
- **Affected files**: `gif-story-maker/backend/ai_engine.py`, `gif-story-services.ts`, `server.ts`, `gif-story-maker/frontend/src/useGifStoryLive.ts`, `gif-story-maker/frontend/src/api.ts`, `gif-story-maker/frontend/src/components/MonitorLiveFeed.tsx`, `gif-story-maker/frontend/src/components/GifStoryServicesToolbar.tsx`, `gif-story-maker/frontend/src/components/GifStoryStudio.tsx`, `src/components/vector/PanelForgeRenderStudio.tsx` (`v1.6.102`).
- **Status**: **Attempted / unconfirmed** — awaiting Windows sync and runtime confirmation during a Wan I2V / SDXL generation.

## LOGS-001 — LHM default threshold alerts flood `Debug Log` (`176 err / 24 warn`) while background FFmpeg/GIF Story events are missing (2026-12-16)

- **Symptom**: `DebugLogBar` saturated at `200/200 (176 err · 24 warn)` with `[LHM] [sensors] CRITICAL threshold triggered on lhm.sensor...ethernet.2.throughput.upload.speed` and `used.space.instance-2`, masking real logs, while FFmpeg scene splitting, audio muxing, renders, and ComfyUI events did not appear in the Debug Log.
- **Evidence / Root cause**:
  1. `extractDiscoveredBridgeSensors` in `src/engine/telemetryEngine.ts` fell back to `max = 100` for unrecognized units (`KB/s`, `MB/s`, `B/s`) and assigned `85% / 97%` warn/crit thresholds to every discovered `lhm.*` sensor (including network throughput, cumulative `Data` counters, storage `Used Space`, clocks, voltages, and fans). `App.tsx` then forwarded every threshold state change via `pushWorkspaceActivity` -> `reportClientDebugLog`.
  2. `DebugLogSubsystem` lacked `'GIF Story / ComfyUI'` and `'FFmpeg Export'`, ring buffer capped at `200`, and `gif-story-maker/backend/ffmpeg_engine.py` / `server.ts` did not emit FFmpeg or ComfyUI events into the Debug Log.
- **Attempted fix (v1.6.102)**:
  - Added `disableDefaultAlerts?: boolean` to `SensorDefinition` (`src/types/telemetry.ts`) and disabled default auto-alerts on noisy `lhm.*` throughput, cumulative `Data`, `Used Space`, clocks, voltages, fans, and unknown units in `src/engine/telemetryEngine.ts` (while keeping temperatures, % load, and custom user `SensorThresholdRule` rules active).
  - Added `'GIF Story / ComfyUI'` & `'FFmpeg Export'` subsystems (`server.ts`, `src/utils/debugLog.ts`, `src/components/debug/DebugLogBar.tsx`), raised ring buffer to `500`, routed ComfyUI/bridge lifecycle events via `gif-story-services.ts`, and instrumented `gif-story-maker/backend/ffmpeg_engine.py` (`split_video_scenes`, `mux_audio_track`, `RenderQueueManager`) + `server.ts` upload/stitch/storyboard/export handlers.
- **Affected files**: `src/types/telemetry.ts`, `src/engine/telemetryEngine.ts`, `src/utils/debugLog.ts`, `src/components/debug/DebugLogBar.tsx`, `server.ts`, `gif-story-services.ts`, `gif-story-maker/backend/ffmpeg_engine.py` (`v1.6.102`).
- **Status**: **Attempted / unconfirmed** — awaiting Windows sync and runtime verification.


## MUSIC-001 — Phase 20 Music Studio engine execution and truthful capability boundaries (2026-12-17)

- **Observed state**: The Music Studio workspace exposed seven modes and three engine labels, but the original UI only checked ACE-Step health/model inventory. AudioCraft and Demucs generation were not wired to a backend job lifecycle.
- **Evidence / root cause**: The existing music-studio-services.ts only exposed a read-only ACE-Step /health and /v1/model_inventory proxy. The existing music-studio-engine.py provided offline MusicGen/AudioGen and Demucs worker commands but no Express endpoints, model inventory UI, job status, cancellation, or output delivery.
- **Implementation attempt (v1.6.108)**: Added local model inventory, offline worker execution, import storage, sequential heavy-job guard, job status/log polling, cancellation, WAV delivery, MusicGen/AudioGen UI controls, Demucs stem workflow, and Help/documentation updates. ACE-Step singing now uses the local asynchronous release_task/query_result API. The AI Lyrics Generator is now connected to the configured local Jinky/llama-server model; cover, extend and region-edit task workflows remain pending.
- **Affected files**: music-studio-services.ts, src/components/musicStudio/MusicStudioWorkspace.tsx, server.ts, src/utils/debugLog.ts, src/data/featureCatalog.ts, PROJECT_FEATURE_CATALOG.md, README.md, BUILD_ROADMAP.md, .env.example, .gitignore.
- **Hardware refinement**: The existing worker now routes 1.5B MusicGen Medium and AudioGen Medium models to CPU by default on the 8 GB profile; MusicGen Small may use CUDA. AudioCraft's official AudioGen guide specifies a 16 GB GPU target for the Medium model.
- **Status**: **Implemented in source / unverified at runtime**. npm lint/build, Python package/checkpoint detection, mocked endpoint/worker tests and Windows GPU runtime verification remain pending. Do not treat as confirmed until validation is performed.


## MUSIC-002 — Music Studio Song Cover, Extend and Edit modes were visible but not executable (2026-12-17)

- **Symptom**: Song Cover, Extend and Edit appeared in the Music Studio mode selector but were explicitly disabled; the backend accepted only lyrics-based ACE-Step `text2music` jobs.
- **Evidence / root cause**: `src/components/musicStudio/MusicStudioWorkspace.tsx` displayed unavailable-mode copy and omitted source-track/time-range controls. `music-studio-services.ts` only submitted singing requests and did not pass source audio paths or task types to `/release_task`.
- **Implementation attempt (v1.6.109)**: Added local-only ACE-Step task routing for `cover`, `complete` and `repaint`. Cover/repaint pass an imported source as `src_audio_path`; continuation passes it as `reference_audio_path`. Added source-track selection, cover-strength control, continuation duration and repaint start/end inputs, request validation, task lifecycle logging, and output WAV registration. Updated in-app help, master catalog, README and roadmap.
- **API contract**: ACE-Step 1.5 documents `task_type` values including `cover`, `complete` and `repaint`, and documents `src_audio_path`, `reference_audio_path`, `audio_cover_strength`, `repainting_start` and `repainting_end`. See the upstream API documentation linked in the phase record.
- **Status**: **Implemented in source / unverified at runtime**. TypeScript lint/build, endpoint tests, real ACE-Step task acceptance, audio playback, cover quality, continuation boundaries and repaint preservation remain pending. Do not describe these workflows as runtime-confirmed until tested on Windows.


## MUSIC-003 — Music Studio Track Library was session-only and generated outputs could not be reused as source tracks (2026-12-17)

- **Symptom**: The Track Library was held only in React state. Reopening Music Studio lost the visible track list even though imported/generated audio remained on disk. Source-audio modes and Demucs also depended on the current session's in-memory track entries.
- **Evidence / root cause**: `MusicStudioWorkspace.tsx` created object URLs and populated the library only during the current mount/job lifecycle. `music-studio-services.ts` had no local track discovery or guarded persistent-file playback endpoint.
- **Implementation attempt (v1.6.110)**: Added loopback-only `GET /api/music-studio/tracks` discovery for imported/generated/stem folders, a guarded file-serving endpoint that accepts only files within Music Studio storage, startup library hydration, stable local playback URLs, refresh after job completion, and reuse of discovered track paths for ACE-Step cover/complete/repaint and Demucs. The file-serving guard resolves real paths and rejects symlinks escaping the Music Studio storage root. Updated in-app Help, master catalog, README and roadmap.
- **Status**: **Implemented in source / unverified at runtime**. Verify persistence after workspace reload/restart, local file playback, imported/generated source selection, and path traversal rejection during final Windows validation.


## MUSIC-004 — Music Studio musical controls lacked the approved preset catalog and explicit instrumental routing (2026-12-17)

- **Symptom**: Text to Song exposed free-text genre, mood and tempo fields, had no vocal-style selector, and relied on users to infer instrumental routing from engine selection.
- **Evidence / root cause**: The Phase 20 roadmap specifies 24 genre, 16 mood, 12 voice and 8 tempo presets plus an Instrumental toggle. The workspace did not expose those controls.
- **Implementation attempt (v1.6.111)**: Added 24 genre, 16 mood, 12 vocal-style and 8 BPM presets. Added Instrumental-only routing that clears lyrics, switches to automatic MusicGen routing, and prevents the ACE-Step singing branch from being selected. `Surprise Me` does not get sent as a literal vocal instruction. Follow-up source review also corrected the Text to Song enable condition so a lyrics-only ACE-Step request can start without requiring redundant prompt text. Updated in-app Help, master feature catalog, README and roadmap.
- **Status**: **Implemented in source / unverified at runtime**. Verify preset selection, ACE-Step vocal-style handling, Instrumental-to-MusicGen routing and 8 GB hardware defaults during final Windows validation.


## MUSIC-005 — Text to Song lacked the approved Basic and Expert workspaces (2026-12-17)

- **Symptom**: Text to Song exposed one flat control surface instead of the approved Basic and Expert modes.
- **Evidence / root cause**: Phase 20's roadmap explicitly lists Text to Song (`Basic` & `Expert`), but the workspace did not provide a mode switch or progressively disclosed advanced controls.
- **Implementation attempt (v1.6.112)**: Added Basic/Expert mode selection. Basic presents the common prompt, musical presets, instrumental toggle, lyrics and duration. Expert additionally exposes engine/model selection, vocal detail, negative style, guidance and temperature. Updated in-app Help, master catalog, README and roadmap.
- **Follow-up correction**: Returning to Basic resets engine selection to Automatic so hidden Expert-only engine choices cannot silently block Basic generation.
- **Status**: **Implemented in source / unverified at runtime**. Verify mode switching, retained control values and both generation routes during final Windows validation.


## PLAN-001 — Video Studio deferred to final implementation stage due to hardware limits (2026-12-17)

- **Decision**: The user explicitly directed that Video Studio be the last feature implemented and remain on standby. Current hardware makes long-video production difficult, so the architecture must be discussed in depth before implementation.
- **Execution order**: Keep the original Phase 19 identifier for traceability, but move its implementation to after all other project phases. Do not start Video Studio coding, install video dependencies, download video models, or enable its workflows while it is on standby.
- **Hardware baseline**: RTX 3070 Ti 8 GB VRAM + Ryzen 5 5600X. This is a planning baseline, not a claim that any proposed model or duration is safe.
- **Mandatory design review**: Measure VRAM/RAM and disk peaks; define short-clip limits; plan long-video segmentation, resumable rendering and stitching; set resolution/FPS/frame-count ceilings; evaluate sequential model loading, CPU fallback/offload and interpolation costs; add preflight estimates and CUDA OOM recovery. Defaults must be based on measured results, not assumptions.
- **Next stage**: Phase 21 Voice Audio Generation (`UnifiedAudioDeck` — Bark + XTTS v2) is the next requirements-review stage. It is not marked approved for implementation; review licensing, local availability, resource use, sequential engine operation and local-only voice sample handling first.
- **Status**: **Video Studio deferred / final stage. Phase 21 review next.** No Video Studio dependencies or models were installed or downloaded as part of this decision.


## PLAN-002 — Phase 21 voice-engine selection requires hardware and licence review (2026-12-17)

- **Review scope**: Begin the next planned stage, Phase 21 `UnifiedAudioDeck` (Bark + XTTS v2), without treating the proposed engines as approved for installation or implementation.
- **Repository evidence**: Existing Jinky conversation voice support is already present: `tools/jinky_voice_sidecar.py` runs Kokoro ONNX TTS and Faster-Whisper STT on CPU; `src/utils/jinkyVoice.ts` implements streaming sentence playback/microphone capture; `src/components/jinky/JinkyServiceWorkspace.tsx` exposes the existing Jinky Voice Mode. Recursive repository inspection found no Bark or XTTS implementation. The standalone `UnifiedAudioDeck` remains unbuilt.
- **Bark findings**: Official Suno documentation states MIT licensing/commercial availability, around 12 GB VRAM for the full model, and small-model/CPU-offload settings for lower-VRAM cards. Typical generations are around 13–14 seconds; Bark does not support custom voice cloning. Treat it as an expressive short-segment engine, not a proven long-form narration engine. Source: https://github.com/suno-ai/bark
- **XTTS v2 findings**: Model weights are under the Coqui Public Model License (CPML), which limits model and output use to non-commercial purposes. Source: https://huggingface.co/coqui/XTTS-v2/blob/main/LICENSE.txt and https://coqui.ai/cpml.txt. Do not select XTTS unless the user's intended use is compatible with this restriction; otherwise evaluate an alternative with suitable terms.
- **Hardware baseline**: RTX 3070 Ti 8 GB VRAM + Ryzen 5 5600X. Proposed policy is one heavy voice engine at a time, no simultaneous Bark/XTTS GPU residency, measured CPU fallback/offload and memory tests, short-chunk generation with resumable stitching, and Kokoro CPU as the existing lightweight fallback.
- **Privacy/safety**: Keep voice samples and voice-library metadata local. Voice cloning requires explicit user action and must not upload or share reference samples automatically.
- **Status**: **Requirements review in progress; no Phase 21 implementation, dependency installation, model download or model selection approved yet.** User confirmation is needed on whether XTTS's non-commercial restriction is acceptable or whether all selected engines must permit commercial use.


## PLAN-003 — Project-wide licensing, attribution and rights visibility (2026-12-17)

- **Requirement:** User requested recommended licences for PanelForge and clear warnings where a feature/model is restricted to non-commercial use, plus licence documentation linked from relevant features.
- **Decision:** PanelForge-owned source code uses MIT; original project documentation uses CC BY 4.0. Third-party components retain their own terms. This does not grant commercial rights to model weights, voices, fonts, datasets or generated outputs.
- **Evidence:** GitHub's licensing guidance explains that a public repository without a licence does not grant general reuse rights. Official Bark documentation identifies MIT; XTTS v2 uses CPML with non-commercial restrictions.
- **Implemented documentation foundation (v1.6.115):** Added root `LICENSE`, documentation licence, model/engine register, third-party notices, output/content rights, privacy/data handling and security policy. Linked the material from README and master feature catalogue; added Help reference and roadmap requirements.
- **Outstanding audit:** Exact revisions and terms for existing Kokoro assets, Faster-Whisper stack, ACE-Step, AudioCraft/MusicGen/AudioGen, Demucs weights, SD/SDXL/FLUX/Wan/LTX assets, Qwen models, fonts, binaries, extensions and transitive npm dependencies are not all verified. They remain labelled Unverified in the register.
- **Outstanding implementation:** Add actual in-app licence status metadata and mandatory pre-download/pre-activation warnings to model pickers and generation flows. This documentation commit does not claim those runtime controls already exist.
- **Dependencies/downloads/transfers:** None added or downloaded. No Gina_AI files, environments or models copied or modified.
- **Status:** Documentation foundation committed; full artefact audit and runtime warning UI remain open.


## LIC-001 — Runtime model licence warnings and conservative unknown handling

- **Observed gap:** v1.6.115 established the licence documentation and Help references, but selected local models were not yet shown a licence status in the workspaces.
- **Evidence / scope:** Image Studio selects checkpoints, UNET/GGUF models, CLIP encoders, VAEs and LoRAs; GIF Story selects still/video ComfyUI artefacts; Music Studio selects AudioCraft or ACE-Step models.
- **Attempted fix (v1.6.116):** Added `src/utils/modelLicensing.ts` with exact-identifier-only known entries and an Unverified default, plus `src/components/common/ModelLicenseNotice.tsx`. Wired warnings into Image Studio's Model tab, GIF Story's ComfyUI model settings modal and Music Studio's active engine/model surface. Updated in-app Help and licence/roadmap documentation.
- **Status:** Implemented in GitHub source; not build-tested or runtime-confirmed. Existing exact model revisions and hashes remain unaudited. Download/import interception and mandatory generation acknowledgement are not yet implemented. Do not mark this issue confirmed until tested on the user's Windows installation.

## DOC-ARCH-001 — Master exact-source archive append failed for large archive file

- **Observed symptom:** The attempt to append the v1.6.116 exact snapshots to the 8.29 MB `PROJECT_CODE_CHANGE_ARCHIVE.md` failed at the GitHub connector transport layer (`error reading a body from connection`); no successful commit was returned for that master-archive update.
- **Evidence / root cause:** The existing master archive is approximately 8.29 million characters. The full-file replacement request failed; the cause is recorded as a connector/payload limitation hypothesis, not a confirmed GitHub API limit.
- **Workaround attempted:** Created and refreshed `PROJECT_CODE_CHANGE_ARCHIVE_v1.6.116.md`, containing the complete exact snapshots for all source, Help and project-record files changed in v1.6.116.
- **Status:** Versioned exact archives `PROJECT_CODE_CHANGE_ARCHIVE_v1.6.116.md` and `PROJECT_CODE_CHANGE_ARCHIVE_v1.6.117.md` are committed. The required append to the master `PROJECT_CODE_CHANGE_ARCHIVE.md` remains outstanding and must not be represented as complete. Revisit with a Git-data workflow that can safely preserve the existing blob without sending the entire multi-megabyte file through the contents updater.

## LIC-002 — Extend runtime licence status to remaining active model and asset selectors

- **Observed gap:** The v1.6.116 shared warning covered Image Studio, GIF Story and Music Studio but not Render Studio, Jinky GGUF/vision, the Kokoro/Whisper voice sidecar or Font Studio.
- **Attempted fix (v1.6.117):** Reused the shared conservative warning panel in Render Studio's active checkpoint/refiner/LoRA controls, Jinky's selected GGUF/mmproj area, the Jinky voice settings card, and each Font Studio card before activation. Updated in-app Help and compliance documentation.
- **Status:** Implemented in GitHub source; no build or Windows runtime validation run. All newly covered third-party assets remain Unverified until exact versions, sources and hashes are audited.

## PLAN-004 — Phase 21 UnifiedAudioDeck implementation plan prepared (2026-12-17)

- **Intent:** Convert the existing Phase 21 requirements and Connected Creative Ecosystem baseline into a repository-specific, staged implementation plan before any application code or model/dependency work.
- **Repository evidence reviewed:** `AGENTS.md`, current changelog and handover, `BUILD_ROADMAP.md`, `docs/CONNECTED_CREATIVE_ECOSYSTEM.md`, Music Studio UI/backend/worker, `server.ts`, feature catalogue and Jinky voice client path. The inspected main baseline was `9e231e712a2174070145e490def0b249b59ca134`.
- **Recommended plan:** `docs/PHASE_21_UNIFIED_AUDIO_DECK_IMPLEMENTATION_PLAN.md`. It defines the minimum shared asset contract/registry, Music Studio publishing and AudioDeck consumption, project/script/speaker/job/take/timeline models, candidate engine adapter strategy, hardware/resource gates, staged 21.1–21.7 delivery, target files and acceptance/regression tests.
- **Important constraints:** AudioDeck remains separate from Jinky chat voice. Bark/XTTS/Kokoro remain candidates pending exact compatibility, licence, local availability and measured hardware review. XTTS v2 CPML non-commercial terms must be visible if selected. No engine is selected or downloaded by this plan.
- **Approval:** User explicitly approved the plan on 2026-12-17. Stage 21.1 implementation is authorised; later stages remain separately gated.
- **Stage 21.1 action (v1.6.122):** Added shared asset contracts and local registry, safe registration/hash verification, Music Studio generated/imported output publishing, AudioDeck project types/storage APIs, server route registration, storage ignore rules and environment-variable documentation.
- **Status:** Stage 21.1 backend foundation committed; build/lint, automated API tests and Windows runtime validation pending. No dependency/model downloads or cross-project transfers. Phase 24 full Asset Library remains undecided; Phase 19 Video Studio remains final-stage standby; licensing work remains deferred.


## UI-DISC-001 — Missing or unclear explanations across tabs and controls
- **Reported:** 2026-12-17 by the user. Many PanelForge tabs and controls do not explain what they are or what they do.
- **Evidence:** User identified the Local GGUF Model Selector tooltip as a positive example; broader UI audit has not yet been performed.
- **Decision:** Approved project-wide UI explanation/discoverability standard in `docs/UI_EXPLANATION_STANDARDS.md`.
- **Required approach:** Use concise tab/section descriptions, inline helper text, mouseover/focus tooltips, contextual Help or fuller guides depending on the item. Do not force every explanation into Help. Avoid clutter and do not rely on hover-only content for essential warnings/instructions.
- **Current status:** Standard documented; existing UI audit and implementation remain outstanding. Apply the standard to every new UI element and improve existing areas incrementally when touched.
- **Validation:** Documentation write/read-back only; no UI source changes or runtime validation in this checkpoint.


## Phase 21.2 — Script and Speaker Management delivery record (v1.6.124)
- **Scope:** Introduce project-persisted script rows, speaker metadata, and a first AudioDeck workspace UI for project/scene/script/speaker management.
- **Implementation:** Source changes are recorded in v1.6.124. Older schema-v1 projects read with an empty scriptRows collection; opening alone does not rewrite project files.
- **Known limitation:** Speech generation, voice cloning, engine loading, audio timeline and export are not implemented in this stage and are explicitly described as unavailable in the UI.
- **Validation status:** GitHub writes/read-back only. Build, lint, API tests and Windows runtime behaviour remain unverified until the final test window.


## v1.6.125 — AudioDeck script integrity and editing safeguards
- **Observed gap:** The initial editor could not reorder script rows, edit pronunciation overrides or reorder/rename/delete scenes. The project API validated the outer project shape and shared asset references but did not verify scene and speaker relationships inside script rows.
- **Change attempted:** Added editor controls and server-side checks for unique scene/row/speaker IDs, valid scene and speaker references, valid status/pause/override data, bounded text fields, and continuous scene/row ordering. Scene/speaker deletion now explains and confirms the related in-memory changes.
- **Files:** `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx`, `unified-audio-deck-services.ts`.
- **Status:** Implemented in source; not runtime-confirmed. Build/API/runtime testing is deferred to the agreed final test window.


## v1.6.126 — AudioDeck engine inventory and resource preflight
- **Observed gap:** AudioDeck had engine/resource type placeholders but no live inventory or host resource preflight. Source review also found an unescaped apostrophe in the AudioDeck feature catalogue how-to string.
- **Change attempted:** Added a read-only local Kokoro sidecar health adapter and resource endpoint. The adapter validates loopback-only endpoints, reports real sidecar readiness and actual voice IDs, marks exact model/voice rights Unverified, and leaves GPU metrics null pending a real probe. Added a visible Engines & Resources tab and corrected the catalogue string quoting.
- **Files:** `audiodeck-engine-services.ts`, `src/types/unifiedAudioDeck.ts`, `server.ts`, `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx`, `src/data/featureCatalog.ts`.
- **Status:** Implemented in source and queued for final validation; not runtime-confirmed. No Jinky sidecar source changes.

## v1.6.127 — AudioDeck generation, timeline, export and cross-studio implementation
- Observed gaps: AudioDeck had script/speaker editing and engine discovery but no runnable speech adapter, generation lifecycle, non-destructive timeline, export, portable bundle round-trip, backup restore or direct Music Studio handoff.
- Changes attempted: Added a typed local Kokoro CPU adapter; persistent serial scheduler and resource modes; snapshot-based chunked speech generation with local recovery/retry; WAV assembly and registry publishing; track/clip timeline editing and validation; Web Audio synchronized preview and decoded waveforms; local audio import; master/track/clip export with encoder detection; stored ZIP project bundle export/import with CRC/path/reference checks; backup restore; Music Studio handoff; asset licensing metadata propagation.
- Important limitations: Only Kokoro CPU is implemented. Voice cloning and other candidate engines are not implemented. Exact model/voice rights remain Unverified. No dependencies or models were added.
- Affected files: see the v1.6.127 section in PHASE_DELIVERY_LOG.md.
- Status: Implemented in source and GitHub read-back verified; not runtime-confirmed. No build, lint, API, FFmpeg, ZIP round-trip, Windows or model synthesis tests have been run. Retain as pending final validation.


## v1.6.128 — AudioDeck generation used stale saved script content
- **Observed gap:** The Generate take action submitted a request against the server's saved project without first saving the current editor state. Unsaved script text, readiness, speaker, language or pronunciation changes could therefore be rejected or ignored, making the generated take differ from what the editor displayed.
- **Evidence/root cause:** `generateRow` posted directly to `/api/unified-audio-deck/projects/:id/script-rows/:rowId/generate`; unlike export, it did not call the existing project save routine first. The server intentionally reads the persisted row and snapshots that exact data into the take.
- **Fix attempted:** Generation now saves the current project first and only queues the take if the save succeeds. The pronunciation tooltip now accurately states that whole-word, case-insensitive replacements are applied before synthesis.
- **Affected file:** `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx`.
- **Status:** Source change committed/read back; runtime confirmation pending final test window.


## v1.6.129 — Clarify metadata-only voice direction fields
- **Observed gap:** Speaker accent/voice notes and script delivery notes were displayed next to generation controls without clearly stating that the current Kokoro adapter does not use free-text direction or accent conditioning. This could imply those notes changed the generated performance.
- **Evidence/root cause:** The speech adapter request accepts text, voice ID, language and speed only; `runSpeechJob` does not pass delivery/accent notes to the sidecar.
- **Change:** Added contextual tooltips to both fields explaining that they are preserved as project metadata and do not alter current Kokoro synthesis. Updated the Phase 21 specification and README.
- **Affected files:** `src/components/unifiedAudioDeck/UnifiedAudioDeckWorkspace.tsx`, `src/data/featureCatalog.ts`, `README.md`, `docs/PHASE_21_UNIFIED_AUDIO_DECK_IMPLEMENTATION_PLAN.md`.
- **Status:** Source/documentation change committed; runtime UI confirmation pending final test window.


## v1.6.130 — Reject unavailable AudioDeck voice IDs before queueing
- **Observed gap:** Speaker profiles allow a manually entered Kokoro voice ID. An unknown ID could be accepted into the generation queue and fail later inside the sidecar, after a job/take had already been created.
- **Change:** The generation API now compares the selected/default voice ID against the live engine inventory when that inventory provides voice IDs. It returns a clear 400 response before creating a job if the voice is not installed/available. When the sidecar does not report a voice list, the adapter's normal synthesis error remains authoritative.
- **Affected file:** `unified-audio-deck-services.ts`.
- **Status:** Source committed/read back; runtime validation pending.


## v1.6.131 — Add repeatable repository validation workflow
- **Observed gap:** The repository had no GitHub Actions workflow to run its existing TypeScript validation (`npm run lint`) and production build (`npm run build`) after source changes.
- **Change:** Added `.github/workflows/panelforge-validation.yml` for pushes and pull requests targeting `main`, plus manual `workflow_dispatch`. It uses Node.js 22, `npm ci`, `npm run lint` and `npm run build`. Permissions are read-only and concurrency cancels superseded runs.
- **Status:** Workflow file committed and enabled. GitHub reports no workflow runs yet; no passing CI result is claimed. The current connector could not dispatch a run.


## v1.6.132 — Final CI validation and AudioDeck API test coverage
- **Observed issues from automated validation:** (1) `npm ci` initially failed because `package.json` declared `playwright-core@^1.66.0` while the lockfile root dependency and package entry were missing; (2) after lock correction, TypeScript identified the widened `engineLicenseStatus: 'unverified'` literal in the generation job object; (3) new integration-test runs exposed test-harness omissions (the Creative Asset routes were not registered in the test Express app) and a missing test response type field.
- **Fixes:** Added the exact registry integrity entry for the already-declared Playwright Core package to `package-lock.json`; preserved the licence status as a literal with `as const`; registered Creative Asset routes in the integration-test harness; corrected the imported-project test type.
- **New automated coverage:** Project creation; rejection of a missing scene reference; valid script/speaker save and reopen; rejection of an unavailable voice ID; local adapter synthesis through a mock loopback Kokoro sidecar; generated WAV registration/content resolution; portable ZIP bundle export/import including generated asset remapping.
- **Final evidence:** GitHub Actions run `50006448839` completed successfully: `npm ci`, `npm run lint`, `npm run test:audiodeck` (5 tests, 5 passed, 0 failed), and `npm run build`. npm audit reported 0 vulnerabilities in that run.
- **Status:** Linux CI checks pass. Windows runtime, actual installed Kokoro model synthesis, FFmpeg encoder/export, actual user project storage, RTX/RAM behaviour and Jinky/Music Studio regression remain untested on the user's PC.


## v1.6.133 — Expand AudioDeck timeline and asset integrity test coverage
- **Change:** Extended the AudioDeck API integration suite to verify rejection of negative timeline positions and rejection of references to missing exact asset versions.
- **Evidence:** GitHub Actions run `50006735059` completed successfully: `npm ci`, TypeScript validation, AudioDeck API tests (6 tests total, 6 passed, 0 failed) and production build all passed; npm audit reported 0 vulnerabilities.
- **Status:** Automated Linux checks pass. Actual Windows, model, FFmpeg and hardware integration remain pending.


## v1.6.134 — Windows project-bundle path validation
- **Observed gap:** The first Windows CI run passed TypeScript and the API setup tests but failed the project-bundle export/import subtest with `Project file resolved outside its managed directory.` Linux passed. The export service compared `fs.realpath(file)` directly with a `path.resolve` path; Windows canonical paths may differ in representation (including extended-length prefixes/casing). The download path guard also used string `startsWith`, which is not a safe cross-platform containment check.
- **Fix:** Resolve the managed project/export roots with `fs.realpath`, compare project files to the expected direct child using `path.relative` with Windows case handling, and use a path-relative containment check for export downloads. Symlink/path-escape protection remains enforced.
- **Verification:** GitHub Actions run `50007494174` passed on both `ubuntu-latest` and `windows-latest`: npm ci, TypeScript, 6/6 API tests, production build; npm audit reported 0 vulnerabilities on both runners.
- **Status:** Cross-platform CI passes. Actual user-PC Windows runtime, Kokoro model, FFmpeg, GPU and Jinky/Music Studio regression remain outstanding.


## v1.6.135 — Platform-specific CI concurrency and Windows acceptance handover
- **Observed issue:** A first attempt to include the matrix OS in workflow-level concurrency failed because the matrix context is not available at workflow scope; GitHub created a failed run with no jobs. A later run using a unique run ID worked but allowed redundant platform runs to overlap.
- **Fix:** Moved concurrency to the matrix job, where the OS context is available, and keyed it by branch/ref plus OS. Linux and Windows jobs no longer cancel each other, while stale runs for the same platform are superseded.
- **Added:** `docs/PHASE_21_WINDOWS_ACCEPTANCE_CHECKLIST.md` with no-PowerShell steps for actual local Kokoro, script/speaker, generation, timeline, Music Studio handoff, exports, bundle import, recovery, Jinky regression and hardware checks.
- **Evidence:** GitHub Actions run `50007868789` passed both Linux and Windows jobs. The latest workflow concurrency layout also completed both jobs successfully on run `50007868789` before this documentation-only checklist was added.


## v1.6.136 — Confirm latest per-platform workflow run
- **Change:** Re-ran the final workflow after moving concurrency into the matrix job. Both platform jobs completed successfully on the archive/checklist commit.
- **Evidence:** GitHub Actions run `50008231138` completed with overall conclusion `success`; Ubuntu and Windows jobs both passed npm ci, TypeScript validation, 6/6 AudioDeck API tests and production build. npm audit reported 0 vulnerabilities on both runners.
- **Status:** Latest source/docs checkpoint passes hosted Linux and Windows CI. Actual local Windows acceptance remains pending.


## v1.6.137 — Exercise AudioDeck FFmpeg master export in CI
- **Change:** The cross-platform workflow now installs FFmpeg only on ephemeral GitHub runners. The AudioDeck API test adds a generated WAV to a timeline, checks the live encoder inventory, exports and downloads a master WAV, and conditionally exercises MP3/FLAC when those encoders are reported available.
- **Evidence:** Latest run `50008687699` has completed Ubuntu successfully, including npm ci, TypeScript, all six API tests and production build. Its Windows matrix job is still queued/pending; do not claim the new FFmpeg export test passed on Windows yet. The previous Windows run `50008231138` passed the non-FFmpeg extended suite.
- **Status:** Linux FFmpeg master WAV path passed. Windows FFmpeg export test pending. No FFmpeg package was added to PanelForge or installed on the user's PC.


## v1.6.138 — FFmpeg export integration passes on both platforms
- **Evidence:** GitHub Actions run `50009256331` completed successfully on both Ubuntu and Windows. Each job passed npm ci, TypeScript, all six AudioDeck API tests (including mock-sidecar generation, generated WAV registry, FFmpeg master WAV export/download and portable project bundle round-trip), and production build. npm audit reported 0 vulnerabilities on both runners.
- Windows CI installed FFmpeg only on the ephemeral hosted runner through Chocolatey; Ubuntu used apt. No FFmpeg installation or project dependency was added to the user's PC.
- **Status:** Cross-platform hosted CI now covers the FFmpeg master WAV path. MP3/FLAC export is exercised conditionally when the installed encoder inventory reports support. Actual user-PC encoders/audio playback and hardware remain pending.


## v1.6.139 — Reconcile stale AudioDeck status in project guides
- **Observed gap:** README and feature/architecture catalogues retained historical Stage 21.1/21.2 wording claiming there was no user-facing AudioDeck, no speech generation, no timeline and no export. Those statements contradicted the current v1.6.127–v1.6.138 implementation.
- **Change:** Rewrote the current-status sections to describe the full source implementation, distinguish the still-undecided Phase 24 general Asset Library, and accurately separate hosted CI passes from the remaining actual-PC acceptance gate. Historical v1.6.122/1.6.124 checkpoints are explicitly labelled historical/superseded rather than deleted.
- **Affected files:** `README.md`, `PROJECT_FEATURE_CATALOG.md`, `docs/CONNECTED_CREATIVE_ECOSYSTEM.md`.
- **Status:** Documentation reconciled; runtime acceptance still pending.


## v1.6.157 — Jinky project workspace tool endpoint was not registered

- **Observed symptom:** `JinkyWorkspaceBrowser` posted list/read requests to `/api/jinky/projects/:projectId/tools/run` and create requests to a project workspace `/files` endpoint, but the current backend did not register either route. The component therefore could not complete its advertised workspace actions.
- **Evidence/root cause:** Read-back of `server.ts` and `jinky-project-services.ts` showed project and history routes but no project-tool route. Repository code search also found no registration for the requested endpoint. The v1.6.156 tests exercised the runner in isolation and did not cover the UI-to-HTTP integration.
- **Fix attempted in v1.6.157:** Added `jinky-project-tool-services.ts`, registered it from `server.ts`, and routed list/read/create through the local-only allowlisted API. Added create-only `workspace.create` to the runner and changed the UI to use the registered endpoint for file creation.
- **Tests added:** real managed-project create/list/read/no-overwrite test and HTTP integration test including rejection of non-local requests. CI validation is pending at the time of this record.
- **Affected files:** `jinky-project-tool-services.ts`, `jinky-tool-runner.ts`, `src/components/jinky/JinkyWorkspaceBrowser.tsx`, `server.ts`, `tests/jinky-tool-runner.test.ts`, `tests/jinky-project-tool-services.test.ts`, `package.json`, `.github/workflows/panelforge-validation.yml`.
- **Status:** Hosted validation passed in GitHub Actions run `50197672890` on Ubuntu and Windows, including the new runner/API integration tests and production builds. The actual Windows workspace browser has not been exercised on the user's machine, so user-visible runtime behaviour remains unconfirmed.


## v1.6.160 — Jinky planner validation fixes and bounded large-document reads

- **Issue:** CI run `50199841309` exposed an unescaped apostrophe in the project policy system-prompt string. Fixed in commit `263af7578d5fab664e57c7ff07928e3399a981ba`.
- **Issue:** The next TypeScript run `50200273048` found the planner used `latestQuery` before its declaration and logged to an unregistered debug subsystem. Fixed in commit `0f03fd7007b6e8b3219ca78f7265ed6ad530f7e9`; the planner now uses the already-available raw prompt and has an explicit `Jinky / Project tools` category.
- **Guidance-read gap:** The 128 KB per-file limit prevented the current project changelog from being read. `readWorkspaceText` now returns the latest bounded 128 KB tail for Markdown/text files up to 2 MB, while retaining the 128 KB cap and rejecting large non-Markdown/text files. Added a filesystem regression test.
- **Validation:** Run `50200498392` completed successfully on Ubuntu and Windows. Both passed TypeScript, all existing and new Jinky regression tests (including the new large-document and JSON planner tests), and production builds.
- **Status:** Resolved. No dependencies, models, downloads, external transfers or Gina_AI files changed. No local Windows UI/runtime acceptance is claimed.


## v1.6.161 — Source reorganisation exposed stale imports (2026-12-18)

- **Symptom:** TypeScript validation failed immediately after moving the 22 root server modules into `server/services/`.
- **Evidence:** CI run `50201569520` reported missing `./src/types/creativeAssets.ts` from the moved archive service and missing root-level imports in `JinkyCreativeRoutePlanner.tsx`, `JinkyGameStarter.tsx`, `JinkyWebsiteAssetPlanner.tsx` and `JinkyWebsitePreview.tsx`. The resulting implicit-any errors were downstream type-resolution failures.
- **Cause:** The initial relocation updated server entry and test imports but missed frontend consumers and one service-to-shared-types relative path.
- **Fix attempt:** Updated the four component imports to `../../../server/services/` and the archive service type import to `../../src/types/` in commit `6e0e9dc4a3a04ac17293dcf9772c49a430d93cf4`.
- **Status:** Resolved by the import corrections; CI run `50201831086` passed on Ubuntu and Windows. The final combined validation run `50202323542` also passed both platforms, including TypeScript and production builds.

## v1.6.162 — Workspace writes require explicit approval

- **Risk:** The local project tool API previously exposed create-only workspace writes on the same direct run endpoint as read-only tools.
- **Change:** Direct run endpoint now permits only list/read. Create requests use a prepare/approve sequence with a project-bound, short-lived, one-use server ticket and explicit UI confirmation. Preparation does not write; cancellation and replay do not write.
- **Coverage:** API integration test covers prepare/no-write, cancel, replay rejection, approved creation and non-local denial. CI run `50201831086` passed on Ubuntu and Windows. The later full run `50202323542` also passed both platforms.
- **Status:** Source and CI validation passed. No destructive or external tools were added.


## v1.6.163 — Cancellation and retry validation

- **Implementation:** Added AbortSignal support to workspace listing and reads, propagated HTTP response disconnects to the operation signal, and bounded transient read retries to one cancellable 100 ms retry. Writes are never retried.
- **Validation evidence:** GitHub Actions run `50202323542` passed on Ubuntu and Windows, including TypeScript, all configured Jinky tests and production builds.
- **Status:** Source and CI validation passed. Actual user-machine UI cancellation behaviour has not been manually acceptance-tested.


## v1.6.164 — Reviewed patch approval boundary

- **Previous behaviour:** Patch apply required local access and a client-supplied `approved: true`, with a UI confirmation dialog. This was a UI gate but the server did not bind approval to a specific reviewed patch.
- **Change:** Added a server-issued ticket containing the exact validated patch, target file paths and base hashes. Ticket expires after two minutes, is project-bound and single-use. Apply consumes the ticket and rechecks source hashes immediately before writing.
- **No-write cases:** Prepare/dry-run, cancellation, expired ticket, replay, wrong project, stale base hashes and invalid patch all leave source files unchanged.
- **Tests:** Added tests for exact payload, single-use consumption, project binding, cancellation and expiry. CI run `50203122840` pending.
- **Status:** Implemented; awaiting CI. No destructive/external tool family added.


## v1.6.164 — Patch approval UI type correction

- **Symptom:** CI run `50203122840` failed TypeScript validation because the declined-patch activity event used severity `warning`, while `recordActivity` accepts only `normal`, `success` or `error`.
- **Fix:** Changed the severity to `normal` in commit `2f6cc5107b9d0c29540ac46282341f5fa5c025d3`. Full corrected component snapshot appended to the v1.6.164 archive.
- **Status:** Corrected in source; replacement CI pending.


## v1.6.164 — Patch approval ticket CI validation

- **Initial CI failure:** Run `50203122840` identified unsupported `warning` activity severity in the declined-patch UI branch. Fixed to `normal` in `2f6cc5107b9d0c29540ac46282341f5fa5c025d3`.
- **Final validation:** Run `50203454695` passed on Ubuntu and Windows, including TypeScript, all configured regression tests (including patch approval tickets) and production builds.
- **Status:** Resolved at source and CI level. No local desktop UI acceptance test was performed.


## v1.6.165 — Bounded GitHub activity summaries

- **Gap:** Existing Jinky GitHub research reported repository metadata, tree structure and selected source files, but did not summarise recent commits, open pull requests or open issues despite those being within the approved Phase 23 research scope.
- **Change:** Added bounded read-only activity retrieval and normalization: five commits, five open pull requests and five open issues; issue results exclude pull requests. Commit subjects/authors/dates, draft state, labels and GitHub links are capped and normalized.
- **Safety:** Uses the existing HTTPS GitHub API client, request AbortSignal, response-size limit and short-lived cache. No clone, repository code execution, dependency installation or mutation. GitHub-provided content remains untrusted.
- **Tests:** Added pure helper coverage for bounds, malformed entries, PR exclusion and link validation. Cross-platform CI pending.
- **Status:** Implemented on `phase-23/github-research-activity`; merged in PR #4; PR run 50204726306 and merge-commit run 50204778957 passed on Ubuntu and Windows. Documentation/archive PR #5 is pending CI. No local test or Windows runtime acceptance performed.


## WORKFLOW-001 — AI contributor left routine merge to user (2026-12-18)

- **Symptom:** The user had to manually merge a project branch after the assistant completed the code/documentation work and asked the user to merge the remaining PR. This violated the intended hands-off delivery workflow.
- **Evidence / root cause:** The prior handover explicitly asked the assistant to seek user approval before merging PR #5, and the assistant followed that outdated instruction instead of owning routine Git delivery. The project rules did not yet clearly state that the AI contributor must perform ordinary commits, pushes and merges.
- **Corrective action (v1.6.166):** Added a mandatory Git delivery ownership section to `AGENTS.md`. The rule requires the AI agent to manage branch/commit/push/PR/check/merge lifecycle, verify the resulting `main` SHA, and ask the user only for genuine product/scope/risk decisions or report hard capability/permission blockers.
- **Status:** Rule committed to the working branch; PR #5 updated-head Windows validation pending at time of entry. Behavioural compliance will be demonstrated by completing PR #5 merge without asking the user to merge it.


**Resolution (v1.6.167):** PR #5 was merged by the AI agent into `main` as `7a5ebbeb76ac0c77824c60440e72247e2bd4acad` after GitHub Actions run `50205923339` passed on Ubuntu and Windows. The Git-delivery rule is confirmed present on `main`; the specific prior handoff failure is resolved for this delivery. Ongoing compliance remains a standing requirement for future work.


## GH-RESEARCH-002 — Pull request diffs unavailable in Jinky repository research (2026-12-18)

- **Symptom:** The existing /github repository report listed open PR metadata but could not inspect a selected PR's commit sequence, changed files, patch excerpts or related issue references.
- **Evidence / root cause:** v1.6.165 intentionally bounded the first increment to repository metadata/tree/key files and recent activity; full PR diffs were explicitly deferred in the Phase 23 specification.
- **Attempted fix (v1.6.168):** Added a read-only PR URL parser and inspector using GitHub PR, files, commits and issue endpoints. Added bounded patch and commit summaries, textual issue-reference resolution, sensitive-path patch withholding, /github PR routing and regression tests.
- **Status:** **Validated and merged** — final PR-head run 50207073870 passed on Ubuntu and Windows; post-merge main run 50207297424 also passed on both. TypeScript validation, GitHub research regression tests and production builds passed. Local Windows desktop runtime acceptance remains unperformed. A final security hardening pass also escapes a repository-supplied untrusted-context closing delimiter before the report is passed to Jinky.


## JINKY-CAP-001 — Capability route order changed by registry sorting (2026-12-18)

- **Symptom:** The first PR-head CI run failed the existing mixed-deliverable routing regression. The expected website → music → narration capability order was returned alphabetically instead.
- **Evidence / root cause:** The new registry's public listing is intentionally sorted by stable ID, but the operation resolver reused that sorted listing. The existing route-planner API has a tested registration/route order contract.
- **Attempted fix (v1.6.170):** Kept deterministic alphabetical ordering for registry catalogue listing while changing operation resolution to preserve feature registration order. Refreshed the exact-source archive.
- **Validation:** Initial run 50216219040 failed the creative-capability test on Ubuntu; TypeScript and earlier test steps passed. Corrective commit 048d33d67bd9081071ee75fafb69b96d53e71320; archive refresh commit e5b24412d1a67c8f415b097264915f4f70146bb1. Corrected PR run 50216351173 is pending.
- **Status:** Corrective source change committed; awaiting Ubuntu/Windows CI confirmation.

### JINKY-CAP-001 validation close-out — 2026-12-18

- Validation result: Corrected PR-head workflow run 50216470047 and post-merge main run 50216874326 both passed Ubuntu and Windows.
- Status: Resolved; the registry preserves the existing mixed-deliverable route order while catalogue listing remains sorted.

## JINKY-PLAN-001 — Malformed task-plan asset references must fail safely (2026-12-18)

- Symptom: During source review of the new task-plan validator, a null item in an inputAssets array could be recorded as invalid and then still be dereferenced while building the normalized preview.
- Root cause: Validation and normalization were not gated by the same per-field validity result.
- Fix attempt (v1.6.171): Normalize exact-version asset references only after every reference passes object/key/ID/version validation; added a null-reference regression case.
- Status: Corrective source/test change committed on phase-23/task-plan-contracts; hosted Ubuntu/Windows CI pending. Do not mark validated until both jobs pass.

## JINKY-STUDIO-001 — Direct studio inspection must be read-only and cancellable (2026-12-18)

- **Risk:** A first direct engine integration could accidentally reuse generation side effects or leave upstream requests running after the UI disconnects.
- **Fix:** Added a dedicated ComfyUI inspection adapter restricted to `GET /system_stats` and `GET /object_info/CheckpointLoaderSimple`, with strict URL validation, caller cancellation, bounded timeout, progress stages and typed errors. The local-only API route aborts on response disconnect.
- **Regression coverage:** Verifies only the two read-only endpoints are requested, checkpoint choices are normalized, GPU metadata is parsed, malformed catalogues/upstream failures are surfaced, an already-aborted signal prevents requests, request deadlines time out, and caller cancellation aborts an in-flight request.
- **Status:** Implemented on `phase-23/comfyui-readonly-adapter-clean`; hosted Ubuntu/Windows CI pending.


## JINKY-EXEC-001 — Task plans must not bypass approval or dispatch safety (2026-12-18)

- **Risk:** A validated task graph could otherwise be treated as permission to run model-selected operations, dispatch unsupported handlers, or continue after a failed dependency.
- **Fix:** Added a separate execution boundary that revalidates the plan, requires an exact approval set for non-read nodes, checks direct executor registration and live capability health before dispatch, then runs sequentially with dependency outputs, progress and cancellation. Missing adapters, unavailable capabilities, approval mismatches and altered preview order fail closed.
- **Regression coverage:** Tests explicit approval, deterministic dependency order, dependency result passing, fail-stop behavior, live health preflight before dispatch, altered preview rejection, cancellation and missing executor handling.
- **Protected boundary:** No generation executor or user-facing execution trigger is enabled yet. Existing Image Studio generation remains authoritative; the next adapter must reuse its validation/cancellation/output pipeline.
- **Status:** Implemented on `phase-23/approval-gated-task-execution`; hosted Ubuntu/Windows CI pending.


## JINKY-EXEC-002 — Client-supplied approval lists must not be an API trust boundary (2026-12-18)

- **Risk:** The execution library accepts approved node IDs as an internal argument. Exposing that argument directly through an API would let a caller self-assert approval.
- **Fix:** Added server-held, short-lived, one-use task approval tickets. The prepare route stores a sanitized validated preview; the approve route requires an explicit decision, consumes the ticket before execution, and derives approved node IDs exclusively from the stored preview. Client-supplied approval lists are not accepted.
- **Additional safeguards:** Local-request guard, expiry/replay/decline rejection, request-disconnect cancellation and fail-closed missing-executor handling.
- **Regression coverage:** Ticket lifecycle tests cover successful consumption, single-use enforcement, decline, expiry and unknown IDs.
- **Status:** Implemented on `phase-23/server-task-approval-gateway`; hosted Ubuntu/Windows CI pending. No direct studio executor is registered yet.


## JINKY-EXEC-003 — Task node operation inputs need a strict data boundary (2026-12-18)

- **Risk:** Typed task plans previously carried purpose, asset references and output formats but no operation-specific values. Adding arbitrary inputs without bounds could admit oversized payloads, prototype-pollution keys or unexpected structures.
- **Fix:** Added bounded plain-JSON `inputs` to task nodes with limits on nesting depth, object/array size, string length and total serialized length. Reject custom prototypes and dangerous keys. Approval tickets preserve the sanitized inputs.
- **Image Studio adapter:** Applies a narrower operation-specific allowlist and validates prompt, dimensions, steps, CFG, seed, sampler and scheduler. It forces a single image and disables automatic VRAM purge. Calls the existing generation/cancel routes only.
- **Regression coverage:** Valid and invalid input values, unsafe JSON keys, oversize prompt, dimensions/steps validation, loopback-only adapter origin, existing-route reuse, cancellation and output response handling.
- **Status:** Implemented on `phase-23/image-studio-task-adapter`; hosted Ubuntu/Windows CI pending. Live engine generation and Windows UI runtime remain unverified.


### JINKY-EXEC-003 regression coverage extension
- Added local HTTP integration coverage for the prepare/approve routes, including exact input retention, explicit ticket approval, replay rejection and executor-unavailable fail-closed response. Hosted Ubuntu/Windows validation pending.


## JINKY-ASSET-001 — Generated outputs need exact-version shared asset records (2026-12-18)

- **Risk:** Returning only a base64 preview leaves a generated result outside the shared Creative Asset Registry, preventing safe cross-studio handoff and integrity verification.
- **Fix:** Added bounded PNG buffer registration. Bytes are validated, written with unique create-only names inside registry-managed storage, registered with SHA-256, source studio/operation, dimensions and unverified licence metadata. Failure removes the newly written file; existing assets are never overwritten.
- **Adapter:** The approved Image Studio executor validates the PNG data URL, registers the bytes and returns the exact asset ID/version to the UI. It does not automatically pin the asset to a project.
- **Regression coverage:** Valid registration and exact-byte resolution, SHA-256, MIME/provenance, invalid signature, empty buffer and unsupported origin.
- **Status:** Implemented on `phase-23/creative-asset-output-registration`; hosted Ubuntu/Windows CI pending.


## JINKY-ASSET-002 — Project attachment must be a separate explicit decision (2026-12-18)

- **Risk:** Automatically adding a generated shared asset to the active project as a side effect of generation would conflate consent to create an asset with consent to modify project metadata.
- **Fix:** Added a distinct project-link action to the Jinky result panel. It sends the exact shared asset ID/version to the existing local project reference API only after the user clicks the link action. No project context means no project write.
- **Regression coverage:** Existing project-service integration tests cover exact-version linking, project asset listing, preservation of shared asset bytes and unlink semantics.
- **Status:** Implemented on `phase-23/project-asset-linking-ui`; hosted Ubuntu/Windows CI pending.


## JINKY-RESOURCE-001 — Prevent task dispatch beyond measured host headroom (2026-12-18)

- **Risk:** Declared task resource estimates were displayed in the preview but were not compared with current host measurements before an approved executor started. Unknown GPU/VRAM could be mistaken for available capacity.
- **Fix:** Added a fresh execution-time resource assessment. Known RAM demand is compared with measured free RAM after a 1.5 GB / 12% reserve; known free VRAM is compared only when supplied by an authoritative provider. Insufficient known capacity and non-sequential plans block dispatch. Unknown/stale telemetry is explicitly warned about, never fabricated.
- **Regression coverage:** Deterministic tests cover sufficient RAM with unknown VRAM, RAM shortage, VRAM shortage, stale telemetry and non-sequential plans.
- **Status:** Implemented on `phase-23/measured-resource-preflight`; hosted Ubuntu/Windows CI pending. No local GPU runtime acceptance claimed.


## JINKY-FLOW-001 — Show actual task stages and propagate cancellation (2026-12-18)

- **Risk:** The approved task API returned only a final JSON response; the workspace showed no per-node progress while an engine task was running, and users had no explicit cancellation control on the approval stream.
- **Fix:** Added a local SSE execution endpoint that forwards the executor's real progress events. Disconnecting the client aborts the server execution signal; the Image Studio adapter already maps that signal to its existing cancel route. The UI renders a truthful timeline and Stop task action.
- **Regression coverage:** Local HTTP test registers a test-only capability/executor and verifies streamed preflight, running progress and final output.
- **Status:** Implemented on `phase-23/live-task-progress-agent-flow`; hosted Ubuntu/Windows CI pending. Full Agent Flow canvas, multi-node job persistence and local Windows UI acceptance remain outstanding.


## JINKY-RESOURCE-002 — Use live engine VRAM instead of permanently unknown GPU capacity (2026-12-18)

- **Risk:** The host profile correctly left GPU/VRAM unknown, but Image Studio had a read-only ComfyUI system-statistics endpoint that could provide actual device free memory. The scheduler could not yet consume capability-specific telemetry.
- **Fix:** Added an optional capability resource-probe contract and wired Image Studio to the existing ComfyUI inspection result. Execution preflight checks the reported free VRAM before dispatch; insufficient known capacity blocks, and missing values remain unknown.
- **Regression coverage:** Capability metadata test verifies the Image Studio probe is registered; task-execution test injects low free VRAM and proves no executor is called.
- **Status:** Implemented on `phase-23/comfyui-vram-resource-probe`; hosted Ubuntu/Windows CI pending. No live local GPU acceptance claimed.


## JINKY-FLOW-002 — Retain approved task audit history across server restarts (2026-12-18)

- **Risk:** Live SSE progress disappeared when the browser closed or the server restarted; completed/failed task outcomes were not available as a recent history list.
- **Fix:** Added a bounded local persistent job store, UUID list/detail APIs and a recent-history view. Job records contain only generic task/capability/node metadata and bounded stage events; task input payloads and base64 outputs are excluded.
- **Regression coverage:** Store tests verify ordered concurrent progress writes, completed status, bounded metadata and absence of prompt/base64 content. HTTP integration test verifies streamed task completion can be retrieved from history.
- **Status:** Implemented on `phase-23/persistent-task-history`; hosted Ubuntu/Windows CI pending. Restart resumption and stale-running reconciliation remain open.


## JINKY-FLOW-003 — Avoid stale running task status after server restart (2026-12-18)

- **Risk:** A persisted job could remain marked running indefinitely after PanelForge restarted, even though the original HTTP execution process no longer existed. The external engine's state may nevertheless be unknown.
- **Fix:** Store the originating server process ID and reconcile a still-running record from a previous process to failed with `server-restarted`. Record explicitly says completion/cancellation could not be confirmed and asks the user to inspect the studio before retrying.
- **Safety:** No automatic retry, no process kill, no claim of engine cancellation, and no output deletion.
- **Regression coverage:** Previous-process job fixture is loaded and verified as a terminal failed record with a persisted recovery event.
- **Status:** Implemented on `phase-23/task-history-reconciliation`; hosted Ubuntu/Windows CI pending.


## JINKY-FLOW-004 — Visualize validated task dependencies and live node state (2026-12-18)

- **Risk:** The initial Agent Flow surface was only a textual progress timeline; dependency order and relationships were not visible as a graph.
- **Fix:** Added a deterministic DAG layout and pannable/zoomable SVG graph with dependency edges. Node status is driven by actual server progress events. The first Image Studio task now displays its approved plan graph.
- **Regression coverage:** Pure layout tests cover dependency layers, sibling rows, fan-in edges and empty/unknown dependency handling.
- **Status:** Implemented on `phase-23/agent-flow-graph-canvas`; hosted Ubuntu/Windows CI pending. Graph editing and multi-node planner UI remain open.


## JINKY-RESOURCE-002 — Concurrent task plans can contend for an exclusive GPU (2026-12-18)

- **Risk:** Sequential execution inside one plan does not prevent two separately approved plans from entering the same GPU-backed engine simultaneously.
- **Fix:** Added a process-wide FIFO lease acquired around each task node whose capability declares exclusive GPU use. Lease release is guaranteed on success, handler failure and cancellation.
- **Queue behaviour:** Cancellation removes a waiting plan; queue wait is bounded to ten minutes; timeout is surfaced as `resource-unavailable`. CPU/non-exclusive work bypasses the lease.
- **Tests:** FIFO handoff, cancelled waiter, non-GPU independence and end-to-end task executor serialization.
- **Limit:** Does not coordinate multiple server processes or other applications using the GPU. Provider-native reservation/queue telemetry remains future work.
- **Status:** Implemented on `phase-23/exclusive-gpu-lease`; hosted Ubuntu/Windows CI pending.


## JINKY-FLOW-001 — The Agent Flow preview was single-node only (2026-12-18)

- **Risk:** A graph canvas over a hard-coded one-node plan demonstrates progress but not an actual multi-step workflow.
- **Fix:** Added a bounded pure builder and editable Jinky step list for one-to-four sequential Image Studio generation nodes. Each node has its own user-authored prompt and explicit predecessor dependency. The complete graph is prepared and approved as one one-use ticket.
- **Execution:** Reuses the existing Image Studio executor per node; nodes remain sequential and all outputs are registered as versioned shared assets. The result panel aggregates previews/assets and task history stores the plan summary.
- **Tests:** Plan defaults, stable IDs, dependency chain, prompt trimming, empty/overlong prompts and max-step bound. Existing task-execution tests cover deterministic sequential execution and cancellation.
- **Limit:** Specialist-role planning, graph edge editing, multi-studio orchestration and model-authored plan execution remain future work.
- **Status:** Implemented on `phase-23/multi-node-agent-flow-planning`; hosted Ubuntu/Windows CI pending.

- **Route-planner validation update:** Windows Actions run [50624165628](https://github.com/Whippet-UK/PanelForge/actions/runs/50624165628) passed TypeScript but failed the creative-capability routing test because the generic Image Studio `image` rule also matched an explicitly named Render Studio request. The planner now excludes the generic Image Studio operation when the request explicitly names Render Studio/Forge, and adds a separate GIF Maker still-panel route. The Render Studio adapter-specific test was not reached in that run; fresh CI pending.

- **Follow-up route correction:** The first planner filter excluded only the generic `image` operation. CI showed that the generic create-image rule is actually `generate`, so explicit Render Studio prompts still also selected Image Studio. The filter now excludes both `image` and `generate` for an explicit Forge/Render Studio request. Fresh hosted validation pending.

- **Route-planner overlaps, continued (v1.6.295, v1.6.297) — attempted fixes, NOT confirmed:** Symptom: a request naming one studio also selected a second exclusive-GPU capability, or was intercepted before the planner. Evidence: a 48-request corpus run in a Linux sandbox found "Create an image for GIF Story…" selecting GIF Story + Image Studio, "Check Music Studio status" selecting the GPU music generator, and the direct Auto Orchestrate image path intercepting requests that named Render Studio or GIF Story. Attempted fix (v1.6.295): generic-keyword supersession table in the capability planner and a wider GIF still-panel rule. Attempted fix (v1.6.297): the direct image path now defers when another studio is named. Both are attempted fixes; unit tests pass in a Linux sandbox, but hosted Windows CI and user runtime confirmation are pending. Root cause (hypothesis, consistent with the evidence): ad-hoc per-case exclusions let loose generic keywords keep matching beside studio-specific rules.

- **Project record files truncated (resolved 2026-12-20):** Six files had lost historical content and some revisions began with `undefined`; the cause remains unknown. Restored the pre-truncation Git revisions of `PROJECT_CHANGELOG.md`, `WORK_SESSION_HANDOVER.md`, `PROJECT_ISSUES_AND_FIXES.md`, `PHASE_DELIVERY_LOG.md`, `PROJECT_FEATURE_CATALOG.md` and `PHASE_23_JINKY_CREATIVE_STUDIO_SPECIFICATION.md`, then preserved the surviving v1.6.293–v1.6.304 entries on top. Historical content is now restored on `main`; continue additive updates only.

- **CI workflow missing the token-speed watchdog test step (found 2026-12-20, open):** Symptom: `.github/workflows/panelforge-validation.yml` in the received snapshot had no step running `npm run test:jinky-token-speed-watchdog`, although v1.6.296 records said it was added; the `package.json` script existed, so the test would never have run in CI. Cause: unknown (hypothesis: the workflow edit was not in the earlier upload batch). Attempted fix (v1.6.299): added the step, plus a step for the new matrix test. NOT confirmed: the workflow has not run. Confirm in the next hosted run that both steps appear and pass.

- **Project record restoration follow-up:** At the earlier v1.6.298 session the available ZIP had no `.git` directory, so restoration could not be done then. This was resolved later using the GitHub repository history; see the resolved entry above.



- **Jinkymark Studio startup failure — duplicate Image Studio executor (2026-12-20, v1.6.302):** Symptom: startup aborts with `An executor is already registered for image-studio:generate`, originating from `registerJinkyTaskExecutor` via `registerJinkyImageStudioTaskExecutor` and `registerJinkyTaskServices`. **Root cause confirmed:** `server.ts` separately registered the Image Studio generate executor, then `registerJinkyTaskServices` registered it again and already retained its unregister handle. **Attempted fix v1.6.302:** removed the redundant import/call from `server.ts`; central task-services registration remains the sole owner and the duplicate-registration guard remains intact. **Status:** source fix committed; hosted Windows run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731) passed TypeScript, configured regressions and production build. Actual local Windows Jinkymark startup remains part of final acceptance.


- **Phase 23 regression suites absent from Windows CI (2026-12-20, v1.6.303):** Symptom: the current workflow did not run `test:jinky-token-speed-watchdog`, `test:telemetry-matrix` or `test:jinky-task-resume`, although prior notes said the steps had been added. Evidence: inspected `.github/workflows/panelforge-validation.yml` and the actual successful hosted run [50632141620](https://github.com/Whippet-UK/PanelForge/actions/runs/50632141620); none of the three suites appeared in its job steps. **Attempted fix v1.6.303:** added all three Windows CI steps and added HTTP coverage for `GET /api/jinky/tasks/jobs/:jobId/resume-plan` in `tests/jinky-task-services.test.ts` (completed job, no-store, read-only/fresh-approval/output flags, missing-job 404). **Status:** committed to `main`; all three suites and the resume-plan HTTP route test passed in hosted Windows run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731). The earlier run remains valid only for the tests it actually ran.

- **Jinky task resume plan not visible in the UI (2026-12-20, v1.6.304):** The read-only planner and HTTP endpoint existed, but Jinkymark Studio had no way to inspect task history or the plan. **Fix:** added `src/components/jinky/JinkyTaskHistoryPanel.tsx` and mounted it below the Project Manager in `JinkyServiceWorkspace.tsx`. It lists the latest 30 jobs and fetches the plan only when a user expands a job. It displays node states, guidance, safety notes, fresh-approval requirement, non-execution and non-retention flags. **Safety boundary:** this is inspection only; no retry/continue/approve action is present. **Status:** hosted Windows TypeScript/build validation passed in run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731); final local visual acceptance remains pending.

- **ACE-Step launcher exits before API health confirmation (reported 2026-12-20):** Symptom: Music Studio reported that the configured Gina launcher exited with code 1 before the API became healthy. **Changes:** prefer a discovered uv.exe and run the same command/env configuration as the supplied Gina BAT directly; if uv cannot be found, use the unchanged BAT with the ACE-Step checkout as its working directory. Capture stdout/stderr in a PanelForge-owned storage/music-studio/logs/ace-step-launch.log; include the final log lines in the status error; allow an 8-second post-exit health grace period for detached startup. The supplied Gina BAT was inspected read-only: it has an explicit code-1 exit when it cannot locate uv.exe (and another if the ACE-Step pyproject is absent). PanelForge now searches PATH and additional standard uv install locations, prefers the same uv command/flags directly, and retains the configured BAT as fallback. The established 8101 default is retained because the current roadmap records that as the supplied launcher port; ACESTEP_API_URL remains configurable. **Status:** hosted Windows TypeScript/build validation passed in run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731); actual local ACE-Step startup and model-health acceptance remain pending. If startup still exits, the log preserves the launcher diagnostic.
- **Voice Generator has no explicit startup action (reported 2026-12-20):** Added a local-only POST /api/voice-generator/start and visible Start Voice Engine / Start Both Engines control. The route checks engine readiness and serially runs a short Bark and/or XTTS warm-up through the existing resource queue, then deletes the temporary audio. It performs no installation/download, does not register an output asset, and truthfully reports that models are not kept resident between jobs. **Status:** Voice Generator route tests, TypeScript and production build passed in hosted Windows run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731); final local Bark/XTTS warm-up remains pending.
- **GIF Maker layout does not match the approved Jinky screenshot (reported 2026-12-20):** Replaced the default visible workspace with the reference-matched two-column asset/generation layout. The prior storyboard monitor/timeline/Live Action Feed remains available in a collapsed Advanced workspace, and the prior batch/script/export tools remain available under Advanced generation tools; they were not deleted. **Status:** hosted Windows TypeScript/build validation passed in run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731); final local visual acceptance pending.
- **GIF Maker generation/export error on Windows (reported 2026-12-20):** The screenshot shows a Python process-launch failure inside the GIF generation fallback. The tracked GIF Maker .env currently sets FFMPEG_BIN=ffmpeg and FFPROBE_BIN=ffprobe (command names, not absolute paths); if the local Windows PATH does not include the user's installed FFmpeg directory, Python may fail to resolve the executable. The exact local launch failure remains unverified. **Fix:** accept an executable path or bin directory, check FFMPEG_HOME and the known C:\\ffmpeg\\bin location when only the command name is configured, retain PATH fallback, and surface a clear error if FFmpeg still cannot start or create the fallback frame. Added model-free tests for path resolution and exact-duration sequence construction. **Status:** GIF path, duration, interpolation and SQLite persistence tests plus TypeScript/build passed in hosted Windows run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731); final local GIF generation validation pending.
- **GIF Maker options not wired to local export (reported 2026-12-20):** Added working scene selection/export scope, frame trim, FPS/frame delay, per-panel interpolation multiplier with the encoded FPS increased to retain interpolated frames (capped at 60), target duration, loop/continuous/ping-pong sequence construction and Wan generation controls in the reference layout, including per-scene random/fixed seeds and previous-frame continuity. Added SQLite columns and idempotent migrations so those scene options survive reloads. **Status:** GIF path, duration, interpolation and SQLite persistence tests plus TypeScript/build passed in hosted Windows run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731); final local end-to-end GIF validation pending.

- **GIF Maker local interpolation callback TypeScript error (2026-12-20):** The first hosted validation of the new quick layout reported `TS2552: Cannot find name 'updatePanel'` in the local interpolation selector. Corrected the handler to call the supplied `onUpdatePanel` callback with the selected scene ID. The final current-main Windows run [50645588731](https://github.com/Whippet-UK/PanelForge/actions/runs/50645588731) passed TypeScript and production build.

- **GIF Maker style selection did not influence generated media (reported 2026-12-20):** Added a 175-entry searchable, multi-select style catalogue with descriptive prompt instructions; selection is persisted in project settings and passed through prompt continuation, selected-scene and sequential generation into the ComfyUI positive prompt. User-authored scene prompts remain unchanged. Styles do not transform imported/local assets. **Status:** source writes/read-back and static wiring inspection completed; hosted CI and runtime generation verification pending. Do not mark user-visible behavior confirmed until CI and final local acceptance pass.

- **GIF Maker style catalogue tuple typing (2026-12-20):** First hosted Windows CI run [50647635069](https://github.com/Whippet-UK/PanelForge/actions/runs/50647635069) caught that the style data rows were inferred as catalogue objects rather than five-field tuples. **Attempt 1:** initial catalogue declaration failed TypeScript validation. **Fix attempt 2:** changed the source declaration to an explicit five-string tuple array; awaiting the next hosted TypeScript/build result. Do not mark confirmed until CI passes.


- **GIF Maker visual style catalogue — delivery/validation update (2026-12-20, v1.6.307):** PR #89 was merged into `main` at `a1009eed097e0d9f914552834d61a4a3be4312ba`. Replacement Windows CI run [50647843025](https://github.com/Whippet-UK/PanelForge/actions/runs/50647843025) passed all 84 steps, including TypeScript, configured regression suites and production build. The earlier tuple typing failure and correction remain part of the historical record. Live ComfyUI prompt behaviour and local visual acceptance are still unverified and remain final-stage tests.

- **Jinky `panelforge_tools` SSE framing corruption (2026-12-20, v1.6.331):** Symptom: whenever Jinky automatically read project files before answering (`projectToolEvents.length > 0`), the `panelforge_tools` SSE chunk ended with literal `\\n\\n` instead of real newlines (`server.ts:3325`), causing the client SSE parser (`processEventLine` in `JinkyServiceWorkspace.tsx`) to pass invalid trailing characters into `JSON.parse()` and abort the streamed response. **Root cause confirmed:** double-escaped `\\n\\n` inside the template literal at `server.ts:3325`. Audited all other `res.write(...)` calls across `server.ts` and `server/services/` plus all `\\n` occurrences in `server.ts`, `server/services/`, and `src/` — no other runtime double-escaping bugs found (only intentional C#/Python code-generation strings in `server.ts:482` and `src/utils/vectorBezelEngine.ts:730-752`). **Attempted fix v1.6.331:** replaced `})}\\n\\n` with `})}\n\n` at `server.ts:3325`. **Status:** source fix applied and container build/type-check verified; live local Jinky project-read streaming acceptance remains pending final Windows testing.


## IMAGE-STUDIO-STYLE-001 — Selected visual style loses influence in long prompts (2026-12-21)

- **Symptom:** User reports that short prompts retain selected styles more reliably than long descriptions; long descriptions sometimes produce photorealistic-looking output despite a selected stylized CGI treatment.
- **Evidence:** Before v1.6.345, `ImageStudioWorkspace.tsx` appended the selected style instruction after the entire user prompt. The user's test prompt also included detailed photographic/rendering phrases. Prompt ordering is a plausible contributing factor; checkpoint/model bias and phrase interactions remain unisolated hypotheses.
- **Attempted fix (v1.6.345):** Added style-first `composeVisualPrompt()`, preserving the complete user prompt and optional intent suffix; added regression coverage for order and preservation.
- **Status:** **Implemented — validation pending.** Requires controlled same-model/same-seed user retest; not yet confirmed to solve style adherence.

## VIDEO-STUDIO-PREVIEW-001 — Maximum render output generated but preview did not load (2026-12-21)

- **Symptom:** User reports Video Studio Minimum (2 seconds) and Medium (4 seconds) passed; Maximum generated a video but it did not load in the preview.
- **Evidence:** Before v1.6.345, backend marked a job completed after assigning a URL without checking that the final output file existed and had non-zero size; the UI rendered a video element without playback/error handlers. Exact maximum failure cause is unknown.
- **Attempted fix (v1.6.345):** Verify the saved output file before marking the job complete; report browser can-play success or the actual media error code in the preview.
- **Status:** **Implemented — validation pending.** Need the next maximum run's browser error and, where available, FFprobe/container/codec metadata to isolate the underlying cause.


## GIF-MAKER-PR90-CI — GIF Maker workspace JSX compile failure (2026-12-21)

- **Symptom:** PR #90 Windows CI TypeScript validation failed with TS17008 at `GifStoryStudio.tsx:1063` and TS1381/TS1005 at the file end.
- **Evidence/root cause:** The main workspace wrapper opened at line 1394 was not closed before the Advanced Render Drawer and modal siblings. This left the root JSX tree unbalanced.
- **Attempted fix:** Added the missing wrapper close on PR #90 branch commit `d66efe016ec2ecf9c9f562605e9723d7afc365a8`.
- **Status:** **Fix authored; rerun CI pending.** The previous failed run applies to the prior branch head; do not call this resolved until the updated branch is validated.

## STREAM-INJECT-PR91-CI — Filtergraph test expected the wrong audio label (2026-12-21)

- **Symptom:** PR #91 Windows CI failed one assertion in `tests/stream-inject.test.ts`: expected `[aout]`, actual `[abase]`.
- **Evidence/root cause:** The tested project mixes primary audio and BGM with no timed audio layers. `buildStreamInjectFiltergraph()` returns the named base mix `[abase]`; `[aout]` is not emitted by this implementation.
- **Attempted fix:** Corrected the test expectation to `[abase]` on PR #91 branch commit `c7c5731a4576a42d0e46202fccb16f736b0b4c9b`.
- **Status:** **Test correction authored; rerun CI pending.** Do not treat the PR as passed until the updated branch is validated.


## RECORD-RECONCILIATION-003 — PR state confused with delivered feature state (2026-12-21)
- **Problem:** previous handover reported PR #90/#91 closed/unmerged as if their product work was absent. User reported project was updated through Google AI and current UI contained 175 styles.
- **Verified current main:** 175 shared style entries; GIF Maker shared style selector/workspace/media upload; StreamInject media upload and timed active-window timeline with source duration; corresponding tests. Subsequent mainline commits independently updated the relevant areas.
- **Correction:** PR #90/#91 remain closed/unmerged, but must not be treated as a list of missing features. Review their unique diff against current main only if needed. PR #89 is merged.
- **Prevention:** reconcile main tree, commit history, tests and user runtime evidence before deriving the remaining-work list from PR status or stale handover notes.


## STREAMINJECT-V2-BRANCH — Diverged media-timeline branch requires uniqueness review (2026-12-21)

- **Finding:** `feature/streaminject-media-timeline-v2` diverges from current `main` (11 commits ahead, 10 behind; common ancestor `945b997e`).
- **Branch content:** earlier upload and timed media layer implementation covering image/video/audio, timeline start/end, source in-point, volume and FFmpeg composition.
- **Current mainline evidence:** equivalent and extended behavior exists in the current StreamInject engine/services/workspace/types/tests, including hardened multipart upload, asset registration and exact-version references, source duration/in-point, audio gain, synchronized preview/timeline, FFmpeg timed composition, asset lineage and render cancellation.
- **Risk:** merging the branch wholesale would reintroduce older snapshots across five core StreamInject files and could regress newer mainline behavior.
- **Disposition:** no merge performed. Review the 11 branch-only commits for unique functionality/fixes. If none are missing from main, document the branch as superseded and archive/close it. Final local media/FFmpeg acceptance remains pending until the final test stage.


## STREAMINJECT-V2-BRANCH — Commit-level uniqueness review completed (2026-12-21)

- **Review:** inspected the five branch-only application-code commits and their patches across the engine, service layer, workspace, shared types and tests.
- **Finding:** the branch removes current-main upload validation/asset registration and metadata, richer source timing/audio behaviour, synchronized preview/service safeguards, and substantial regression tests. Its added timed-media test is already covered more comprehensively on main.
- **Resolution:** no unique fix or requirement was identified for cherry-picking. Branch is superseded; do not merge. Leave remote branch intact as reference history. No branch deletion or force update performed.
- **Remaining:** final local Windows/FFmpeg media acceptance is still pending for the final test stage; this is not a blocker to the code-history disposition.


### Audit clarification — branch documentation commits (2026-12-21)

- The remaining six branch-only commits are documentation-only records. They describe the code as a current-main port and refer to replacement PR #96, but the actual branch merge base is 945b997e, it is 15 commits behind current main, and the five code commits materially delete newer mainline functionality. The description 'ported onto current main' is therefore not supported by the actual ancestry/diff.
- A repository-scoped GitHub PR search for 96 returned no result, and the direct PR #96 API lookup returned 404 at review time. Do not treat PR #96 as an existing review/CI/merge gate without a real PR record.
- These six docs commits do not contain an additional application feature. Their status/version/PR claims are stale branch-local notes and are not authoritative over current main's source and records.


## VOICEGEN-DIAGNOSTICS — Generic unavailable status did not identify Bark/XTTS blockers (2026-12-21)

- **Symptom:** user reported Bark and XTTS v2 unavailable despite the existing Bark package directory, speaker preset files and three Bark cache checkpoints being present.
- **Root cause in PanelForge diagnostics:** the script returned only basic module/cache booleans; the API/UI hid cache search paths and per-engine requirements. The detector falsely required a fourth `codec*.pt` file in `bark_v0`, although Bark uses three GPT checkpoints and a separate Encodec model.
- **Fix on current main:** read-only checkpoint inventory for Bark text/coarse/fine plus separate Encodec module detection; XTTS v2 model.pth/config.json cache detection; configured/default cache roots; active interpreter and per-engine blocker messages; API forwarding and expandable UI details.
- **Regression:** test fixture models text/coarse/fine present with Encodec checked separately and asserts the explicit missing-checkpoint message, plus XTTS cache and explicit-consent blockers.
- **Validation:** the intermediate run 50765972503 was cancelled after later commits. Final exact-main hosted Windows run `50767382240` passed on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`. Real Bark/XTTS startup remains final local acceptance.
- **Safety:** no package/model downloads, installs, cache writes, Gina environment changes or automatic Coqui consent.


### Final branch/CI recheck — 2026-12-21 09:05 UTC

- Current main head at this recheck: 4377ba90845db7649208913f326b23a66775cbe6.
- StreamInject v2 branch: 11 commits ahead of its merge base, 45 behind current main; still superseded and not to be merged.
- Voice Generator PR #93 branch: 27 commits ahead of its merge base, 46 behind current main; useful diagnostics have been ported directly to main, so do not merge the stale branch wholesale.
- The earlier intermediate run 50766113473 was cancelled; exact-main Windows CI subsequently passed in run `50767382240` on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`.


## VOICEGEN-BARK-CACHE — False missing-codec checkpoint corrected (2026-12-21)

- **Earlier detector error:** it looked for `codec*.pt` alongside Bark's text/coarse/fine GPT checkpoints. This is incorrect for upstream Bark: codec decoding uses `EncodecModel` from the separate Encodec dependency; there is no fourth codec checkpoint in the Bark cache directory.
- **Fix:** require only text/coarse/fine files in the Bark cache; detect the `encodec` module separately; include Encodec in the Bark readiness gate and blocker list.
- **Regression:** fixture models the user's three present GPT files and asserts no fourth codec file is requested. Ready fixture includes Encodec.
- **Validation:** exact-main Windows CI run `50767382240` passed on `946fb642d71e2a12bf2edc51c016d57ba77ccef5`.
- **Remaining:** real Bark import/preload/warm-up and XTTS runtime checks are local final-stage acceptance only. No Gina environment repair or Coqui consent was performed.


## VIDEO-STUDIO-PRESET-SAFETY — Frame ceilings, I2V pairing and startup flags (2026-12-21)

- **Found:** initial Phase 19 advertised 8 GB Maximum at 81–97 frames but allowed both the UI slider and backend sanitizer to reach 481 frames in a single pass on GPUs below 32 GB.
- **Found:** 24 GB Medium/Maximum selected the Wan 2.1 I2V 14B 480p model at 1280×704. The I2V model also lacked a UI start-image upload path.
- **Found:** T2V-only first segments were switched to I2V mode for continuation while retaining the T2V model; continuation prerequisites were not fully checked before queueing.
- **Found:** reference launcher included `--cpu-text-encoder` and `--normalvram`, absent from current upstream ComfyUI CLI args. UMT5 CPU placement is already configured on the Wan CLIPLoader node.
- **Fix on main:** align UI/server frame ceilings; default 24 GB 720p presets to TI2V 5B/Wan 2.2 VAE; cap I2V 14B at 832×480; add local ComfyUI start-frame upload; use TI2V for T2V/VACE continuation; preflight nodes and installed model/VAE/UMT5/FFmpeg; remove unsupported flags; explain startup-only memory profiles.
- **Validation:** targeted regression tests added for all 15 frame ceilings, 24 GB TI2V pairing, I2V dimension cap, continuation routing/node preflight and start-frame signature validation. Hosted Windows CI pending; final local ComfyUI/GPU/render acceptance remains last.
- **Safety:** no local ComfyUI process started, no packages/models installed or downloaded, and no `C:\Gina_AI` files or caches changed.


### VIDEO-STUDIO-PRESET-SAFETY — affected-file cross-reference

- **v1.6.345 application files:** `src/types/videoStudio.ts`, `src/utils/videoStudioPresets.ts`, `server/services/video-studio-services.ts`, `src/components/videoStudio/VideoStudioWorkspace.tsx`, `tests/video-studio.test.ts`, `scripts/Start_ComfyUI_Wan_Reference.bat`.
- **Version sync:** `package.json` and `package-lock.json` identify `panelforge@1.6.345`; `bun.lock` root workspace is `panelforge`; `AGENTS.md` no longer contradicts the explicit Phase 19 approval.
- **Status:** implementation committed on main; hosted Windows CI pending; user-visible generation behaviour remains unconfirmed until final local ComfyUI/GPU acceptance.


## VIDEO-STUDIO-BLOCK-SWAP — Explicit 12 GB transformer block swap remains open (2026-12-21)

- **Requirement:** 12 GB Medium/Maximum requested partial transformer block swapping.
- **Finding:** the current generic ComfyUI `UNETLoader` / `UnetLoaderGGUF` graph returns a standard Comfy `MODEL` and has no block-swap count input. The current implementation therefore maps the profile to supported `--lowvram --reserve-vram 0.75` startup flags and warns that this is a fallback, not true block swapping.
- **Why not silently switch:** WanVideoWrapper exposes dedicated block-swap nodes, but it uses a separate `WANVIDEOMODEL` workflow path and must be checked against the user's exact UMT5 FP8 model, GGUF models, VAE and installed node versions before adoption. No custom node was installed and no local ComfyUI environment was changed.
- **Current UI:** labels the mode as “Partial Block Swap (best-effort low-VRAM fallback)” and includes a warning. The reference launcher supports the matching low-VRAM flags.
- **Status:** open DoD item. Next decision should be based on the actual installed ComfyUI node inventory during final local acceptance; then either implement a compatible optional WanVideoWrapper adapter or explicitly re-scope the 12 GB setting.


## VIDEO-STUDIO-GINA-LAUNCHER — Preserve existing Gina Python and ComfyUI startup flags (2026-12-21)

- User supplied the actual launcher: activates `C:\\Gina_AI\\g_env`, runs the existing `ComfyUI_windows_portable\\ComfyUI\\main.py`, and starts with `--lowvram --fp8_e4m3fn-text-enc --disable-xformers`.
- Previous PanelForge reference launcher incorrectly assumed the portable embedded Python path and used `--novram` for 8 GB Maximum. That did not match the user's real installation/startup.
- Corrected the repository reference launcher to call the existing `g_env\\Scripts\\python.exe` directly and preserve both extra CLI flags. Corrected backend flag reporting and tests so 8 GB Maximum uses `--lowvram`.
- No local Gina files, Python packages, models, caches, or actual launcher were modified. Final local startup/render validation remains deferred to the final stage.


## STREAMINJECT-WINDOWS-FONTCONFIG — Explicit drawtext font selection

- **Observed symptom:** user reported `Fontconfig error: Cannot load default config file: File not found` during StreamInject FFmpeg rendering.
- **Hypothesis:** FFmpeg drawtext's implicit font-family lookup invokes Fontconfig in the Windows runtime where its default configuration is missing.
- **Attempted fix (v1.6.380, 2026-12-22):** pass an existing Windows system font file (Arial, then Segoe UI, then Tahoma) explicitly to drawtext for both text layers and watermark. Keep fallback behaviour unchanged if none of those files exists. Added filtergraph regression coverage for Windows path escaping.
- **Status:** implementation committed on main; hosted Windows validation is recorded on subsequent mainline snapshots. Runtime resolution remains unconfirmed until a Windows FFmpeg render containing both text and watermark succeeds. If Fontconfig still emits the error, collect complete stderr and inspect the selected font path.
- **Affected application files:** `server/services/stream-inject-engine.ts`, `server/services/stream-inject-services.ts`, `tests/stream-inject.test.ts`.


## CREATIVE-ASSET-IMAGE-STUDIO — Register generated Image Studio PNGs

- **Observed gap:** Image Studio returned ComfyUI output images as data URLs and retained them only in its local browser history; successful renders were not published to the shared Creative Asset Registry, so Asset Library could not discover them.
- **Attempted fix (v1.6.382, 2026-12-22):** register each returned PNG using `registerCreativeAssetBuffer`, with Image Studio provenance, filename, dimensions, model engine ID and an Unverified licence warning. Registry failure is non-fatal and produces a live service warning. Browser history retains optional asset ID/version.
- **Status:** implementation is present on main. Hosted Windows build/validation passed on subsequent mainline CI; local ComfyUI generation + Asset Library discovery remain final tests. This does not by itself prove every studio's outputs are registered.
- **Affected files:** `server/services/image-studio-services.ts`, `src/types/imageStudio.ts`, `src/components/imageStudio/ImageStudioWorkspace.tsx`.


## CREATIVE-ASSET-GIF-MAKER — Publish completed GIF Maker exports

- **Observed gap:** GIF Maker export files were saved under the app's shared /storage/exports static directory, but the standard UI export status route did not register those files in the Creative Asset Registry. This meant successful exports were absent from Asset Library even though the source file existed.
- **Fix (v1.6.386, 2026-12-22):** completed export status polling now validates the exact /storage/exports/<filename> URL and supported output extension, then registers the already-existing file from the GIF Maker storage root. The registry entry records gif-maker provenance, job/project IDs and an Unverified licence warning. The output file is not copied, moved, rewritten or deleted; repeated polling returns the same immutable registry record. Registration failures are warnings and do not hide a successful export.
- **Status:** code and regression tests committed directly to main; hosted Windows CI run 2221 passed. Local GIF/WebP/MP4 export-to-Asset-Library discovery remains a final Windows test.
- **Affected files:** server.ts, server/services/gif-maker-asset-registration.ts, tests/gif-maker-asset-registration.test.ts.


## VOICE-BARK-003 — Windows offline Bark EnCodec cache and voice-name normalisation (2026-12-23)

- **User-confirmed resolution:** Bark generation was blocked by two independent Windows-specific conditions. First, Bark could not find its EnCodec codec checkpoint in the cache location it resolved, attempted a download, and PanelForge's offline guard correctly blocked that network request. Second, Bark reported the installed voice as `v2\\en_speaker_6`, while PanelForge's allowlist check compared only the forward-slash form `v2/en_speaker_6`.
- **Code fix:** in `C:\\PanelForge\\scripts\\voice_generator_backend.py`, inside `bark_generate`, voice validation now checks `voice in ALLOWED_PROMPTS or os.path.normpath(voice) in ALLOWED_PROMPTS or os.path.isfile(voice)`. On Windows, `os.path.normpath()` normalises the separator so the installed voice is accepted without weakening the allowlist or file-path check.
- **Environment fix:** in `C:\\PanelForge\\.env`, set `HF_HOME=C:\\Users\\ineme\\.cache\\huggingface` and `TORCH_HOME=C:\\Users\\ineme\\.cache\\torch`. Previously both values were blank; the script only fills these variables when they are empty, so blank settings caused cache resolution to use the wrong location.
- **Offline codec:** user manually placed the EnCodec checkpoint at `C:\\Users\\ineme\\.cache\\torch\\hub\\checkpoints\\encodec_24khz-d7cc33bc.th`; its hash was checked and confirmed intact.
- **Safety / scope:** the offline network protection remains unchanged. Jinky code was not changed. No online fallback or automatic download was introduced.
- **Status:** user reports the issue is fixed. Record as a user-confirmed Windows runtime fix; no separate hosted CI claim is made for the local environment/configuration change.
- **Affected local files:** `scripts/voice_generator_backend.py`, `.env`; added local cache file `encodec_24khz-d7cc33bc.th`.

### Hybrid Bark + XTTS audio format mismatch

- Fixed hybrid/stitching to decode each engine WAV into finite, 1-D mono `numpy.float32` samples before concatenation. Signed and unsigned PCM are scaled to normalized floating point; floating-point samples are sanitized and clipped strictly inside `(-1, 1)`.
- Bark's 24 kHz and XTTS's 24 kHz/22.05 kHz outputs are aligned to 24 kHz with SciPy polyphase resampling. Multichannel arrays are downmixed to mono rather than flattened as interleaved time samples.
- Timeline gaps are inserted as 24 kHz float32 silence, and the stitched WAV is written as 24 kHz mono float32 before the existing post-processing/export stage.
- Added a model-free regression covering int16 stereo Bark, float32 22.05 kHz XTTS, resampling, amplitude bounds, and final WAV metadata.


## VOICE-003 — Local Whisper speech-to-text end-to-end acceptance and Prompt 02 pause-buffer parity (2026-12-31)

- **What is implemented:** `src/utils/jinkyVoice.ts` captures a selected microphone, detects utterances using RMS/VAD-style silence monitoring, encodes mono 16 kHz WAV and calls `POST /api/jinky/stt`. `tools/jinky_voice_sidecar.py` loads Faster-Whisper on CPU using `int8` and the configured model (default `base`). The server reports `sttAvailable`, `sttLoaded`, model/repository/cache policy and `sttError`; the local setup endpoint installs `faster-whisper`/NumPy dependencies and prepares the configured model cache. The UI pauses microphone listening and explains setup when the local Whisper model cannot load.
- **Earlier route fix:** v1.6.94 corrected the shared TTS/STT proxy's premature abort by listening for response close rather than request close and distinguishing timeouts from client disconnects. VOICE-001/002 are recorded as fixed; the user's explicit playback confirmation was for Kokoro TTS. It does not confirm actual Whisper transcription.
- **Unconfirmed acceptance:** No post-fix user-confirmed Windows test or repository evidence found in this review proves that microphone audio was transcribed successfully and routed into Jinky. Do not label STT runtime verified until a real transcript is observed.
- **Specification difference:** Prompt 02 asks for browser `webkitSpeechRecognition` plus `FINISH_MS = 900` to combine recognition-finalized fragments when the speaker pauses mid-sentence. PanelForge currently uses local Faster-Whisper and microphone VAD; the inspected code waits approximately 1.4 seconds of silence, then sends each transcript directly to the next turn. No 900 ms cross-utterance aggregation was found. This is a parity gap, not evidence that the Whisper engine itself is absent or broken.
- **Next action:** Verify current Windows sidecar status (`sttAvailable`/ `sttLoaded` and `sttError`), speak a short known phrase and confirm the exact transcript reaches Jinky. If unavailable, repair package/model cache or capture diagnostics first. Then add a bounded, tested phrase-join buffer aligned with the 900 ms requirement while retaining the existing local Whisper path unless the user approves a different design.
- **Status:** **Implemented in source; live STT acceptance pending; Prompt 02 pause-buffer parity outstanding.** No source change or runtime test was made in this documentation checkpoint.

- **User-reported failure detail (2026-12-31):** Kokoro TTS playback works, but talking to Jinky fails with a microphone input error: `Cannot find an appropriate cached snapshot folder for the specified revision on the local disk and outgoing traffic has been disabled.` This identifies the immediate failure as Whisper STT model availability/cache loading, not TTS playback. The previous install route derived `local_files_only` from `WHISPER_LOCAL_ONLY` and only cleared Hugging Face offline flags when that setting was not enabled, so an explicit repair click could still be blocked by cache-only configuration.
- **Attempted source fix (v1.6.547):** the install route now always calls Faster-Whisper with `local_files_only=False` for the explicit download/preparation step and overrides `WHISPER_LOCAL_ONLY`, `HF_HUB_OFFLINE` and `TRANSFORMERS_OFFLINE` to allow that one operation. Runtime sidecar settings are not changed. The Install / Repair button is also no longer hidden merely because Kokoro model/voice files are absent.
- **Validation status:** source-level change only. No Windows model download or microphone-to-Jinky test has been performed. Keep this issue open until the user clicks Install / Repair while online, the model cache succeeds, `sttLoaded` becomes true, and a spoken phrase is visibly transcribed and reaches Jinky.

## CI-001 — Windows validation blocked by missing NumPy in Python test environment (2026-12-31)

- **Symptom / evidence:** GitHub Actions run [52890053078](https://github.com/Whippet-UK/PanelForge/actions/runs/52890053078) for main commit `fbb9d5ac70ad42aa92372602cc3df3e83c176eb0` completed with failure in **Validate offline Voice Generator backend syntax and worker behavior**. Three tests errored with `ModuleNotFoundError: No module named 'numpy'` (including hybrid audio normalization and hybrid worker tests). Python reported `Ran 7 tests`, `FAILED (errors=3)`.
- **Impact:** the workflow stopped before dependency install, TypeScript validation, AudioDeck tests and production build. The run does not establish whether those later checks pass or fail.
- **Root cause currently known:** the hosted Python 3.12 test environment did not install NumPy before running tests that import/use it. Whether the workflow should install the already-declared runtime requirement or tests should isolate/mimic the optional dependency needs a small source/workflow review.
- **Attempted fix (v1.6.549):** `.github/workflows/panelforge-validation.yml` now installs `numpy` after setting up Python 3.12 and before running the Voice Generator Python tests. NumPy is already installed by PanelForge's existing voice setup; no application dependency/version was added or changed.
- **Follow-up result:** the v1.6.549 run installed NumPy successfully but then failed three tests with `ModuleNotFoundError: No module named 'scipy'`. The Voice Generator runtime readiness check already requires both NumPy and SciPy.
- **Follow-up fix (v1.6.551):** the workflow now installs `numpy scipy` before the Python tests. No application dependency/version changed.
- **Status:** FIX ATTEMPTED; CI VALIDATION PENDING. A fresh Windows workflow run must pass the Python tests and continue through TypeScript, AudioDeck tests and production build before this issue can be closed.

## Jinky Jarvis broader video requirements — 2026-12-31

- **User clarification:** the supplied twelve-prompt PDF is the foundation; the companion video demonstrates additional Jarvis/Jinky capabilities not included in the PDF.
- **Record:** the initial six-item video crosswalk is in `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`. It is a requirements capture, not a claim that these features are missing or already delivered. Audit existing source and tests before classifying each one.
- **Status:** requirements captured; source/test/runtime parity audit pending. Preserve local inference and existing safety architecture; no new provider, model, credential or dependency is approved.


## CI-001 follow-up — TypeScript validation surfaced after Python prerequisites (2026-12-31)

- **Evidence:** Windows Actions run [52896726393](https://github.com/Whippet-UK/PanelForge/actions/runs/52896726393) passed the 7 Voice Generator Python tests, 10 GIF FFmpeg tests, locked npm install and FFmpeg setup, then failed `npm run lint` / `tsc --noEmit` with strict typing errors across Computer Use task metadata, Express route params, task DAG MCP scoring/parsed-plan narrowing, Local RAG import byte accounting, Office ZIP BlobPart typing, and test fixtures.
- **Attempted fix (v1.6.557):** corrected the nullable/optional values, typed the reducer and validated plan before accessing its nodes, initialized the existing-document byte total before backup import, copied the Office compressed bytes into an ArrayBuffer-compatible buffer, and corrected test fixture types/required task node fields.
- **Status:** FIX ATTEMPTED; fresh Windows CI validation pending. This run did not reach AudioDeck tests, the remaining Node regression suite or production build. Keep CI-001 open until a complete fresh run passes. No user-machine runtime acceptance is implied.


## JINKY-TASK-UI-001 — Task DAG orchestration was not reachable from ordinary Jinky workspace (2026-12-31)

- **Observed gap:** backend routes already supported local DAG proposal, capability/executor validation, one-use approval tickets, explicit approve/decline, streamed execution and task history. The main Jinky workspace loaded the capability catalogue and displayed task history, but had no direct user-facing route to propose and approve a new conversational task.
- **Implementation attempt (v1.6.558):** added `src/components/jinky/JinkyTaskPlannerPanel.tsx` and mounted it in `JinkyServiceWorkspace.tsx`. The panel calls `/api/jinky/tasks/propose-dag`, displays plan nodes with health/permission/executor readiness, calls `/api/jinky/tasks/prepare`, and requires an explicit Approve & Run or Decline action. Approved execution streams job/progress/complete/error events and refreshes Task Execution History.
- **Safety:** proposal is user initiated and does not execute; approval ticket is one-use; decline starts no nodes; no project identifier is guessed; the selected project ID is passed only when present. No automatic publishing/spend behavior was introduced.
- **Status:** **implemented in source; runtime acceptance pending.** No local tests/typecheck/build or user-machine execution was available in this change session. Verify a read-only/local task, an approval-required task, decline behavior, progress stream, and task-history refresh. Keep CI-001 separate and open until its own evidence is available.


## JINKY-SIM-STATE-001 — Live preview state was not available to Jinky follow-up chat (2026-12-31)

- **Observed gap:** the sandboxed Live App Preview reported runtime errors but had no structured state channel. Chat received no active simulation identity or state, so Jinky could not reliably answer questions about live entities/metrics/variables.
- **Implementation (v1.6.559):** added `window.PanelForgeJinky.reportState(snapshot)` to the injected preview shim; the parent accepts messages only from the active iframe and matching preview ID/nonce. Workspace includes the latest state with the next chat turn. Server validates required fields and enforces a 12,000-character JSON cap, then frames it as untrusted data rather than instructions. Jinky's generation prompt now asks new interactive previews to report compact state at startup and on changes.
- **Status:** **bridge implemented in source; runtime acceptance pending.** Existing previews must call the bridge; arbitrary generated code will not be introspected automatically. No local tests/build or runtime simulation was executed. Bidirectional simulation controls and a registered action contract remain outstanding.


## JINKY-CAMERA-001 — Jinky had no direct camera-to-chat input (2026-12-31)

- **Observed gap:** existing attached-photo vision supported static uploads, but no explicit browser camera capture path was available in the main Jinky composer.
- **Implementation (v1.6.560):** added user-initiated `getUserMedia` camera start (video only), visible active state, explicit frame capture to JPEG, attachment to the existing Jinky photo pipeline, and Stop/cleanup handling. The frame is sent only when the user submits a chat prompt; the existing local vision projector readiness and honesty behavior remain in force.
- **Safety/privacy:** no camera starts automatically; browser permission is required; no audio track; visible indicator and stop action; no continuous background frame upload.
- **Status:** **implemented in source; device/browser runtime acceptance pending.** Test permission grant/denial, capture, attach/send to a local vision-capable model, stop, and unmount cleanup. Do not claim continuous live video understanding.


## JINKY-SCREEN-001 — Read-only screen understanding was not distinct from Computer Use (2026-12-31)

- **Observed gap:** screen capture existed within consent-gated Computer Use, but there was no separate read-only share-to-chat path.
- **Implementation (v1.6.561):** added a direct user-initiated `getDisplayMedia` picker in the Jinky composer, video-only capture, visible read-only active indicator, explicit frame snapshot, and stop handling. Snapshots reuse the same local photo/vision pipeline as camera frames. Browser stop ends the stream and clears UI state.
- **Safety:** no CUA start, no keyboard/mouse injection and no automatic action. Sharing requires the browser's picker/permission and frames are sent only after explicit capture and prompt submission.
- **Status:** **implemented in source; browser/device runtime acceptance pending.** This is read-only snapshots, not continuous shared-screen video analysis.


## JINKY-SIM-STATE-002 — Duplicate restore handshake and indefinitely pending state save (2026-12-31)

- **Observed risk:** the preview can report state-adapter availability through both the registration notification and the parent's post-load catalogue request. The parent previously sent the saved snapshot on every positive availability message, so a simulation with a non-idempotent restore callback could apply the same snapshot more than once. Separately, if a save adapter never resolved or the iframe stopped responding, the UI could remain in its saving state indefinitely.
- **Implementation attempt (v1.6.566):** deduplicate restore dispatch by the exact preview nonce, reset that guard when the preview identity/content changes, and add a 15-second save-response timeout. The timeout clears the pending request and busy state, surfaces a retry message, and is cleared on response, preview change or component unmount.
- **Affected files:** `src/components/jinky/JinkyCodePreviewPanel.tsx`, `tests/jinky-code-preview.test.ts`.
- **Status:** **fix attempted; automated and browser validation pending.** The regression test source asserts the deduplication and timeout paths, but it has not been executed. Confirm with a stateful generated simulation, including a deliberately delayed save callback, a non-idempotent restore callback, preview reload and unmount.


## JINKY-SIM-BRIDGE-TEST-001 — Simulation bridge lacked executable protocol-level regression coverage (2026-12-31)

- **Observed gap:** earlier preview tests asserted that bridge methods and message names appeared in generated HTML, but did not execute the injected protocol code. Those assertions could not catch message lifecycle, callback, serialization or late-registration regressions.
- **Implementation attempt (v1.6.567):** added a dependency-free Node `vm` harness that runs the actual injected preview shim with a controlled `window.parent` and message listener. Added coverage for save, restore, telemetry, registered action execution/result, queued restore before adapter registration, and rejection of non-parent messages.
- **Affected files:** `tests/jinky-code-preview.test.ts`.
- **Status:** **test harness implemented; execution pending.** The new tests have not been run. Execute `npm run test:jinky-code-preview` in the project environment and fix any failures before treating protocol behavior as verified. Browser/iframe integration remains a separate acceptance step.


## VOICE-003 follow-up — STT timeout after response headers (v1.6.586, 2026-12-31)

- **Observed risk:** the 60-second STT timeout was extended to cover `response.json()`, but the JSON parse fallback used `.catch(() => null)`. If the sidecar sent headers and then stalled while streaming the response body, aborting the body read could be mistaken for malformed JSON and silently produce an empty transcript.
- **Fix attempt (v1.6.586):** introduced `readJinkySttResponseBody`. An abort caused by the active timeout now raises the actionable timeout error; malformed JSON still falls back to null when the request did not time out, and intentional stop does not surface a timeout. Added regression tests for both paths.
- **Affected files:** `src/utils/jinkyVoice.ts`, `tests/jinky-voice-code-filter.test.ts`.
- **Status:** fix committed to main; automated test execution, typecheck, production build and real Windows delayed-body/microphone acceptance pending. Do not close VOICE-003 until a real spoken phrase is transcribed and delivered to Jinky after model setup.


## JINKY-VOICE-MODEL-SWITCH-001 — Voice model command did not complete a live switch (v1.6.587, 2026-12-31)

- Observed gap: voice commands could be parsed and matched to installed GGUF files, but a running Jinky instance caused the workspace to defer the request with “Stop Jinky before switching”. The user therefore had to manually stop, select, restart and restore microphone listening; this was not the voice-directed model switching demonstrated by the Jarvis reference.
- Implementation: added a sequential switch lifecycle. When the runtime is running, microphone capture pauses, the managed process is stopped and polled until stopped, the requested uniquely matched installed model is selected, Jinky restarts, and status is polled until ready. If microphone capture was active, the local voice sidecar is restarted before capture resumes. Existing conversation UI/state is retained.
- Safety: model resolution remains restricted to the installed model catalogue. No downloads or provider fallback. A runtime not managed by PanelForge is not killed; a failed stop aborts the sequence before selection/restart. If loading fails or times out, the UI reports the failure rather than claiming success.
- Regression coverage added: successful running-runtime sequence, already-stopped sequence and stop-failure short-circuit.
- Status: implementation committed; test execution, typecheck, production build and actual Windows local model/voice acceptance remain pending.


## JINKY-INVOICE-002 — Invoice dates and unbounded metadata (v1.6.592, 2026-12-31)

- Gap: invoice generation accepted any non-empty date strings and relied mainly on UI input constraints. Direct callers could supply impossible dates, due dates preceding issue dates, or oversized metadata.
- Fix: validate strict YYYY-MM-DD calendar dates, require due date >= issue date, and enforce generator-level field length bounds for invoice number, seller/customer, payment details and notes.
- Regression coverage added for invalid calendar dates, date ordering and all new limits.
- Status: source and tests committed; automated execution, typecheck, production build and Word/LibreOffice rendering remain pending.


## JINKY-INVOICE-003 — Date validator escape and currency validation (v1.6.593, 2026-12-31)

- Follow-up source inspection identified an escaping defect in the date-regex introduced in v1.6.592. The matcher treated the digit token literally, so valid ISO dates would be rejected. Corrected the regex and added a positive valid-date regression assertion alongside invalid-date tests.
- Added a strict currency allowlist matching the UI's supported currencies (GBP, USD, EUR, AUD, CAD), with a clear error for unsupported codes.
- Status: corrected source and regression tests committed; automated test execution/typecheck/build and Office rendering remain outstanding.


## Local knowledge backup merge
- Backup import previously ignored matching document IDs, which meant a backup containing newer content could not refresh an existing source.
- Import now refreshes matching ID/path sources, preserves citation identity and original added timestamp, and enforces existing collection limits. Records that cannot be validated or fit are skipped and counted.


## Local knowledge backup cross-project ID collision
- Backup merge previously treated IDs as globally unique. A crafted or independently-created backup could reuse an ID from another project and replace its content across scope boundaries.
- ID matches are now accepted only when scope and project ID also match; path matching remains scoped. Added a regression test proving both projects retain their own content.


## Local RAG folder refresh
- Added explicit folder reconciliation to the user-triggered folder picker. Only paths under the selected top-level folder and matching scope/project are eligible for removal; unrelated folders, projects and global documents are preserved.
- Missing paths are pruned only after a complete successful scan. Any skipped or failed file prevents pruning, protecting the index from partial scans.


## Local RAG picker and progress consistency
- The individual-file picker now includes supported DOCX/PPTX/XLSX and ICS files, matching the folder picker and importer capability.
- Added polite live progress announcements while files are indexed. This is status feedback, not a cancellable background job; indexing remains explicitly user-triggered.


## Incremental folder indexing
- Imported documents now retain optional source size and last-modified metadata. Exact metadata matches in the same source path and scope/project are skipped on subsequent user-triggered scans. Changed or legacy records fall back to full extraction.
- This is a metadata heuristic, not cryptographic content verification. Filesystems that preserve timestamps on same-size edits may not report such changes; a content-hash pass remains a possible future improvement.
