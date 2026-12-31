## 224. Jinky explicit simulation action bridge (v1.6.562, 2026-12-31)

### Repository state
- Repository: `Whippet-UK/PanelForge`, branch `main`.
- Implementation commits: preview action bridge `dff4e5d0c102a8cba2dbd8c03eac189ed79f8337`; builder export/argument hardening `116a65ac95bcd3a553c0d0c59f8a9e57b16035b8`; 20-action cap `7908723bbee23427e4217f2b9212ac028538af81`; server prompt guidance `2bbe27f80840334b237cb0b558f9c6f54db11e41`; source tests `828fab4ac152a03104b5feb916636e533ea1ab3f`.
- Files: `src/components/jinky/JinkyCodePreviewPanel.tsx`, `server.ts`, `tests/jinky-code-preview.test.ts`, and the six project tracking records.

### Delivered
- Added `window.PanelForgeJinky.registerAction(id, description, handler)` to the isolated preview bridge. A preview can advertise up to 20 named local handlers; handlers receive JSON-only payloads.
- The parent only accepts bridge messages from the active iframe with its expected preview ID/nonce. The child accepts commands only from `window.parent` with the expected source tag and nonce.
- A user-facing Simulation controls section displays the registered description and JSON arguments. The user must click **Send approved action** to send a command. Results are bounded and displayed; simulation code can then report updated state through the existing telemetry bridge.
- Jinky's generation instructions now require argument validation, bounded local state changes and no external side effects. No eval/Function or parent-page code execution is exposed.

### Remaining / acceptance
1. Run the new bridge tests and full application type/build validation.
2. Generate or adapt a small interactive simulation that registers one action (e.g. set a bounded parameter), approve it in the preview, and verify both the returned result and subsequent telemetry update.
3. Add natural-language proposed action cards from Jinky chat only after the explicit action protocol is runtime proven; do not auto-run model-generated commands.
4. Continue remaining Jarvis scope: STT acceptance, simulation shelf/reopen, continuous voice interaction, CUA workflow integration and configured connected-service workflows.
5. Keep camera/screen device acceptance and task planner end-to-end acceptance pending until directly exercised.

### Truthful status
- **Source implementation:** committed; latest source commit `7908723bbee23427e4217f2b9212ac028538af81`.
- **Latest bridge test source commit:** `73e19d88330db9010a4ca3e27df57e35fa45227c`.
- **Documentation head immediately before this handover update:** `86ce962dd2e8769deac7c5615a5d2e3363a6af1d`.
- **Automated test/build:** not run in this session.
- **Browser/runtime:** not run; preview must opt in by registering handlers.
- **User acceptance:** pending.

