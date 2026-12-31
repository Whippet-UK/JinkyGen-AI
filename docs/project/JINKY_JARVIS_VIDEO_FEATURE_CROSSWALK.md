# Jinky / Jarvis — video feature crosswalk beyond the PDF

**Status:** Initial source-grounded requirements capture, 2026-12-31. This document supplements the twelve-prompt PDF; it does not replace it.

## Source hierarchy and interpretation

- **Foundation:** the supplied PDF, *Build Jarvis with Claude Opus 5.6* (Zubair Trabzada / AI Workshop, December 2026), defines the twelve ordered build prompts and their explicit verification requirements.
- **Broader feature vision:** the companion demonstration video, [I Built JARVIS with Claude Opus 5.6 (INSANE Results!)](https://www.youtube.com/watch?v=qmP3M8hrPoU), demonstrates additional capabilities that are not fully specified in the PDF. The video must be treated as an additional requirements source, not merely as a promotional summary of the twelve prompts.
- **Implementation base:** PanelForge's existing Jinky architecture, local inference, local knowledge, task history, studio integrations and consent-gated Computer Use remain the starting point. The video does not authorise replacing local inference with a paid cloud model, adding credentials, or installing a new provider/dependency.
- **Evidence rule:** a feature shown in the video is a demonstrated product capability, not proof that PanelForge already implements it. Each item below needs a source/code/test/runtime cross-check before it can be marked delivered.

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

## Additional capabilities demonstrated in the video

The companion video shows or describes the following beyond the PDF's explicit prompt-level requirements:

| ID | Additional demonstrated capability | What the demonstration establishes | PanelForge audit status |
|---|---|---|---|
| VID-01 | Voice-directed model switching | The user asks JARVIS to switch its active brain from one model to another and receives confirmation. | **Partial — manual local-model selection exists; voice-directed switching is not evidenced.** The selector requires Jinky to be stopped. No new model/provider is approved. |
| VID-02 | Adjustable conversational character / humour | The assistant's response style or humour level is adjusted as a user-facing behaviour. | **Partial — bounded response-style profiles exist; a user-adjustable humour/personality control is not evidenced.** |
| VID-03 | Ask questions about the live visualisation | The user explores a running simulation (for example, orbit/zoom or adjust the view) and asks contextual questions about the object or phenomenon currently shown. | **Not evidenced as delivered.** General image vision and Image Studio do not prove active simulation identity/state reaches follow-up chat. |
| VID-04 | Camera as visual input / “eyes” | The video describes enabling a camera so JARVIS can see the user and an object being held up, then respond to that visual input. | **Not yet audited.** Existing image/vision helpers are not proof of a live camera capture, consent lifecycle, frame delivery, privacy indicator or conversational grounding. |
| VID-05 | User-shared screen as visual context | The video demonstrates sharing a screen/window and asking JARVIS to understand what is visible. | **Partial — consent-gated screen capture exists inside Computer Use.** A separate read-only screen-share conversation path was not evidenced. |
| VID-06 | Continuous conversational use while interacting with generated content | The demonstration combines spoken requests, visual exploration, spoken explanations and follow-up changes without treating the simulation as a one-shot output. | **Not evidenced end-to-end.** STT runtime acceptance and simulation state/context integration remain outstanding. |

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

- Keep PanelForge's local inference as the default brain. A model-switching capability, if present, must operate only over already configured and approved local models unless the user separately approves a provider, credentials and costs.
- Preserve the existing CUA permission and emergency-stop boundary. Read-only screen understanding must be a distinct operation from mouse/keyboard control; neither should start invisibly.
- Camera access must be explicit, visibly active, stoppable, local-first where supported, and must not silently record or retain frames.
- Simulation Q&A must be grounded in the actual active project and its live control/state data. If that data is unavailable, Jinky must say so rather than inventing an explanation of unseen content.
- Persona adjustment must change presentation, not override truthfulness, safety, user approvals or capability limits.
- Interactive simulation and generated film are separate artifact types. A rendered film cannot stand in for an editable/interactive simulation.
- Do not duplicate existing PanelForge studios or introduce a parallel assistant architecture. Reuse registered capabilities and project/asset history.

## Required audit sequence

1. Complete the PDF prompt-by-prompt source/test/runtime crosswalk; keep STT acceptance pending until a real spoken phrase reaches Jinky.
2. Audit VID-01 and VID-02 against existing model-selection and persona controls; record exact code paths and test coverage.
3. Audit VID-03 and VID-06 by tracing active simulation identity/state into follow-up chat and voice turns.
4. Audit VID-04 for live camera capture, permission, visible status, stop, frame handling and retention.
5. Audit VID-05 separately for read-only screen understanding versus consented computer control.
6. For every gap, propose the smallest reuse-first implementation and validation plan. Do not start provider/model/dependency changes without approval.

## Current repository checkpoint

- Repository: `Whippet-UK/PanelForge`
- Branch: `main`
- Main head at audit start: `fbb9d5ac70ad42aa92372602cc3df3e83c176eb0`
- This document is an initial requirements capture only. No application source, model, dependency, provider, credential or runtime configuration is changed by this document.
- The Windows GitHub Actions run for that head completed **failed** before TypeScript/build validation: three Python voice-generator unit tests errored because `numpy` was not installed in the test environment. This is a CI setup/test prerequisite issue, not evidence of a Jinky runtime regression. Track and resolve it before treating that head as CI-validated.


## Initial PanelForge source audit — 2026-12-31 (after v1.6.549)

This is a targeted source review, not runtime acceptance. It checks the existing implementation against the six additional video requirements.

| ID | Source evidence found | Updated finding |
|---|---|---|
| VID-01 | `src/components/jinky/JinkyServiceWorkspace.tsx` has a local GGUF dropdown and `selectModel()` posts to `/api/jinky/model`. The selector is disabled while the local server is running/ready; the UI instructs the user to stop Jinky before switching. | **Partial — manual local-model selection exists; voice-directed switching is not evidenced.** No paid/cloud provider switching is authorised. |
| VID-02 | The same workspace exposes **Response Style (Tone Only)**, including Safe Direct and Step-by-step. Its own help text says tone/structure only and cannot bypass safety or approvals. | **Partial — bounded response-style profiles exist; a user-adjustable humour/personality control matching the video is not evidenced.** |
| VID-03 | `server.ts` passes local vision readiness/model/projector information to Image Studio through `getJinkyVisionSummary`. Chat can send user-attached image pixels when a compatible `--mmproj` projector is loaded. No inspected path supplied the active simulation's identity and live control state to follow-up chat. | **Not evidenced as delivered.** General image vision and Image Studio are not equivalent to grounded Q&A about the running simulation. |
| VID-04 | The chat path supports explicitly attached image files with a compatible local vision projector. The inspected Jinky workspace has photo attachment support; no live webcam/camera capture lifecycle was found in the reviewed files. | **Not evidenced as live camera input.** Image attachments are not a camera feed. Audit the full UI/runtime before concluding there is no other camera path. |
| VID-05 | `server/services/jinky-cua-services.ts` exposes a local-only CUA session requiring `confirmed === true`; the CUA orchestrator supplies screen capture and input adapters. | **Partial — consent-gated screen capture exists as part of computer control.** A distinct read-only screen-share/“look at this” conversation mode was not evidenced. Do not bypass the CUA consent boundary. |
| VID-06 | Local TTS queue and Faster-Whisper STT plumbing exist, but live STT remains unaccepted; simulation context is not shown flowing through the voice/chat loop. | **Not yet evidenced end-to-end.** Requires STT runtime acceptance plus live simulation context/state integration. |

### Source references reviewed
- [Local model selector and model switch handler](https://github.com/Whippet-UK/PanelForge/blob/main/src/components/jinky/JinkyServiceWorkspace.tsx#L1640-L1680) and [selector UI](https://github.com/Whippet-UK/PanelForge/blob/main/src/components/jinky/JinkyServiceWorkspace.tsx#L3450-L3520).
- [Response Style (Tone Only) UI](https://github.com/Whippet-UK/PanelForge/blob/main/src/components/jinky/JinkyServiceWorkspace.tsx#L4810-L4845).
- [Local vision summary passed to Image Studio](https://github.com/Whippet-UK/PanelForge/blob/main/server.ts#L5150-L5185) and [attached-image handling in chat](https://github.com/Whippet-UK/PanelForge/blob/main/server.ts#L3325-L3370).
- [Consent-gated local Computer Use session](https://github.com/Whippet-UK/PanelForge/blob/main/server/services/jinky-cua-services.ts).

### Audit conclusion
The source review finds useful partial foundations for model selection, response style, image vision and screen capture, but it does **not** establish parity with the video's voice-directed model switching, humour/personality adjustment, active-simulation Q&A, live camera eyes, read-only screen sharing or continuous simulation conversation. These remain targeted audit/acceptance items. No application source changed in this audit.
