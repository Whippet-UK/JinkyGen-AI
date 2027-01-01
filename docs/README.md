# JinkyGen AI — Build & Product Document Map

> **AI agents:** start at [AI_START_HERE.md](../AI_START_HERE.md) and follow [AGENTS.md](../AGENTS.md) before reading code or making changes.

Obsolete raw build-request transcripts and completed one-off implementation plans were cleared in `v1.6.597` to keep this map clean. **All build rules, stage tracking, changelog entries, product info, active specs, and compliance records remain intact.**

## 1. Product, Help & Guides
- [Project overview](PROJECT_OVERVIEW.md) — what JinkyGen AI & Jinky do today (all studios, Tool Armory, Workspace, 3D Second Brain).
- [Feature catalogue](project/PROJECT_FEATURE_CATALOG.md) — user-facing capability/status record synced with the in-app Help Drawer (`src/data/featureCatalog.ts`).
- [Connected Creative Ecosystem](CONNECTED_CREATIVE_ECOSYSTEM.md) — shared versioned asset contract across studios.
- [UI explanation standards](UI_EXPLANATION_STANDARDS.md) — rules for tooltips, inline help, and discoverability.
- [Installation guide](user-guides/INSTALL.txt) — local Windows setup steps.

## 2. Build Rules, Roadmap & Stage Tracking (Keep & Update Every Session)
- [AGENTS.md](../AGENTS.md) — mandatory operating rules, delivery rules, Blender 1-shot rules, and free-plan resume safety.
- [Work-session handover](WORK_SESSION_HANDOVER.md) — latest live checkpoint, status, blockers, validation, and exact next action.
- [Build roadmap](project/BUILD_ROADMAP.md) — phase order, approved scope, and deferred work.
- [Project changelog](project/PROJECT_CHANGELOG.md) — chronological versioned record (`vX.Y.Z`) of every change and why.
- [Phase delivery log](project/PHASE_DELIVERY_LOG.md) — affected files per phase and current batch status.
- [Issues and fixes](project/PROJECT_ISSUES_AND_FIXES.md) — additive log of bugs, root causes, failed attempts, and confirmed fixes.
- [Dependencies and downloads](project/DEPENDENCIES_AND_DOWNLOADS.md) — inventory of installed/declared packages, tools, and models.
- [Cross-project transfer ledger](project/CROSS_PROJECT_TRANSFER_LEDGER.md) — exact log of copied/transferred files.
- [C2C UE 5.9 build status](project/C2C_UE59_BUILD_STATUS.md) — live resume checkpoint for Couch to Cartel (Blender 5.3.1 + UE 5.9).
- [Jinky / Jarvis video feature crosswalk](project/JINKY_JARVIS_VIDEO_FEATURE_CROSSWALK.md) — tracked parity matrix (`VID-01`–`VID-14`).

## 3. Active Product Specs & Acceptance Checklists
- [Phase 21 Unified AudioDeck plan](PHASE_21_UNIFIED_AUDIO_DECK_IMPLEMENTATION_PLAN.md) — referenced by `jinky-tool-planner.ts` & tests.
- [Phase 21 Windows acceptance checklist](PHASE_21_WINDOWS_ACCEPTANCE_CHECKLIST.md) — final local Windows test steps.
- [Phase 23 Jinky specification](PHASE_23_JINKY_CREATIVE_STUDIO_SPECIFICATION.md) — referenced by `jinky-tool-planner.ts` & tests.
- [Phase 25 Voice Generator specification](PHASE_25_VOICE_GENERATOR_SPEC.md) — Bark + XTTS v2 runtime/data safety contract.

## 4. Reference, Security & Licences
- [Reference documents index](reference/README.md) — [Source layout](reference/SOURCE_CODE_LAYOUT.md), [Model & engine licences](reference/MODEL_AND_ENGINE_LICENSES.md), [Third-party notices](reference/THIRD_PARTY_NOTICES.md), [Output rights](reference/OUTPUT_AND_CONTENT_RIGHTS.md), [Privacy](reference/PRIVACY_AND_DATA_HANDLING.md), [Security](reference/SECURITY.md).

## 5. Lightweight History Index
- [History index](history/INDEX.md) — one-line version archive (exact source diffs live in Git history).
- [History folder README](history/README.md)
