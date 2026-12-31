## Jinky simulation conversation control bridge — v1.6.562 (2026-12-31)

- **Observed gap:** v1.6.559 delivered one-way simulation telemetry, so Jinky could discuss reported state but had no bounded route to request changes to a running preview.
- **Implemented attempt:** the preview shim now accepts up to 20 explicitly registered action handlers with lowercase IDs and short descriptions. The parent lists those actions and presents a JSON argument field plus a deliberate Send approved action control. Parent commands are scoped to the active iframe and preview nonce; the child verifies the parent window, message source tag and nonce before dispatch. Only JSON payloads reach the registered handler; no eval/Function or arbitrary parent-page code path is added.
- **Bounds:** 4 KB command arguments, 4 KB action results, 12 KB telemetry, 20 actions per preview. Action handlers are supplied by generated preview code and must validate their own argument schemas/ranges. External side effects are prohibited by Jinky generation instructions.
- **Tests added:** source-level tests assert registration API, message checks, payload bounds and absence of dynamic evaluation.
- **Status:** implementation committed; no test/build/browser runtime has run in this session. Existing previews must opt in with `window.PanelForgeJinky.registerAction(...)`; action availability and runtime correctness remain unaccepted. This is an explicit user-driven control surface, not yet natural-language auto-execution by Jinky.

