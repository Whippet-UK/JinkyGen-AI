## v1.6.562 — Jinky explicit simulation action bridge (2026-12-31)

### Scope
Close the one-way telemetry gap by enabling a running isolated preview to advertise named local actions and receive user-approved JSON commands.

### Files changed
- `src/components/jinky/JinkyCodePreviewPanel.tsx`
- `server.ts`
- `tests/jinky-code-preview.test.ts` (extended existing suite)
- `docs/project/PROJECT_CHANGELOG.md`
- `docs/project/PROJECT_ISSUES_AND_FIXES.md`
- `docs/project/PHASE_DELIVERY_LOG.md`
- `docs/history/INDEX.md`
- `docs/WORK_SESSION_HANDOVER.md`
- `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`
- `docs/project/PROJECT_FEATURE_CATALOG.md`

### Behavior and boundaries
- Preview code can register at most 20 named handlers. Parent validates the active iframe source and preview identity; child checks parent source and matching nonce.
- Commands pass JSON data only (4 KB); results are bounded to 4 KB; state remains bounded to 12 KB.
- The preview UI exposes action description and JSON arguments; the user explicitly clicks Send approved action. Results are displayed from the preview's response.
- No dynamic eval/Function, arbitrary code execution in the parent, external publishing/spending, or automatic execution is introduced. Generated action handlers must validate their own arguments and mutate only local simulation state.
- Existing previews are not retrofitted automatically; they must register supported actions.

### Acceptance
- Source and regression tests committed. No local test/build or browser runtime session was available/performed in this work batch. Do not mark runtime acceptance complete until a generated simulation registers an action, the user approves it, the preview changes state, and the reported result/state is observed.

