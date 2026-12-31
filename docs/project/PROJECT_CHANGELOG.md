## v1.6.562 — 2026-12-31 — Explicit simulation action bridge for Jinky

- Extended the isolated live-preview shim with a registration API for up to 20 named simulation actions. Each action has a bounded identifier/description and a handler that receives JSON data only; no dynamic code evaluation or parent-page execution is exposed.
- Added preview-to-parent action discovery and parent-to-preview command messages bound to the active preview identity. Command arguments and returned results are JSON-serialised and limited to 4 KB; existing simulation state remains limited to 12 KB.
- Added an explicit user-facing Simulation controls area in the preview. The user reviews/enters JSON arguments and presses Send approved action; results are shown from the preview response. Generated simulations are instructed to validate arguments, keep handlers local to simulation state, and never register external side effects.
- Exported the sandbox builder and added regression tests for bridge registration, origin/source checks, payload bounds and absence of eval/Function.
- **Validation:** source and tests committed; automated test/build and browser runtime execution have not been run in this session. The bridge is opt-in: existing previews must register actions. No generated simulation has yet been runtime-verified against it.
- **No dependency or model changes.**
- **Files changed:** `src/components/jinky/JinkyCodePreviewPanel.tsx`, `server.ts`, `tests/jinky-code-preview.test.ts`, `docs/project/PROJECT_FEATURE_CATALOG.md`, `docs/project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md`, `docs/project/PROJECT_ISSUES_AND_FIXES.md`, `docs/project/PHASE_DELIVERY_LOG.md`, `docs/history/INDEX.md`, and `docs/WORK_SESSION_HANDOVER.md`.

