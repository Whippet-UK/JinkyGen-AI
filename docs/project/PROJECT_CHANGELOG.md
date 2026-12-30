## v1.6.492 — 2026-12-30 — Observable voice queue and opt-in Unreal collision

- JinkySpeechQueue.enqueue now returns whether a cleaned speech segment was actually accepted, rather than silently returning no outcome when input is empty or the bounded backlog is full. Overflow messaging now accurately says that the segment was not queued.
- Added getQueueStatus() with pending sentence/character counts plus active synthesis and queue-processing indicators, allowing workspace controls to show real backlog state without inspecting internal queue data.
- Added regression coverage for accepted/rejected segments, pending accounting, active synthesis, cancellation and queue status. Existing sequential synthesis, cancellation and backlog limits remain unchanged.
- Blender manifests now record the names and types of enabled viewport modifiers applied to each exported static mesh. Unreal validates and carries this bounded modifier provenance into its import report, alongside topology and dimensions.
- Added an explicit `--generate-collision` option to the Blender exporter. When selected, the manifest requests Unreal's simple static-mesh collision generation; the importer defaults to collision generation off when the option is absent and records the applied preference in its report. This does not create custom UCX collision meshes.

## v1.6.490 — 2026-12-30 — Spreadsheet formula retention and stricter game metadata

- XLSX local knowledge extraction now preserves formulas alongside cached cell values, and retains formulas when workbooks do not contain cached results. Shared strings, inline strings and ordinary values keep their existing handling.
- Unreal's Blender import manifest validation now rejects boolean values masquerading as triangle counts or dimensions, and continues to reject non-finite/out-of-range dimensions.
- Added focused regression coverage. Extraction remains local and bounded; no dependency, cloud processing or CAD/3D-printing functionality was added.

## v1.6.489 — 2026-12-30 — Richer local Office and game-asset handoff metadata

- Local DOCX extraction now includes document body, headers, footers, footnotes, endnotes and comments. PPTX extraction now includes speaker notes as well as slide text. All selected XML parts continue through the existing ZIP validation, decompression and output-size budgets; processing remains browser-local.
- Blender static-mesh exports now record evaluated mesh topology after modifiers, including vertex, polygon and triangle counts plus object dimensions. Evaluated temporary meshes are always released; the source scene and object selection remain untouched.
- Unreal 5.9's local FBX import report now carries validated triangle counts and dimensions alongside the existing object, topology and material metadata. These are inspection/reporting fields, not automatic collision, LOD or skeletal-mesh generation.
- Added focused regression coverage for supported Office XML part selection and game-asset metadata propagation. PDF extraction remains unsupported; no new dependency or cloud service was introduced.

## v1.6.488 — 2026-12-30 — Reliable local knowledge source refresh

- Local RAG source upsert now compares normalized paths case-insensitively within the same scope/project, so folder re-indexing on Windows does not create duplicate entries when path casing changes. A refresh preserves the original document ID and added timestamp while adopting the current source path/content.
- Manual pasted notes now use the same bounded upsert path as file indexing. Existing notes can be refreshed even when the 30-document index is full, and replacement byte accounting subtracts the previous document before enforcing the 2 MB total limit.
- Added regression coverage for case-only path changes and replacement byte-budget acceptance/rejection. No new dependencies or cloud processing.

## v1.6.487 — 2026-12-30 — CUA screenshot binding invalidation

- The Cua Driver desktop adapter now discards its one-use screenshot capture ID after text entry or keyboard input. Subsequent pixel-coordinate actions therefore require a new screenshot instead of accidentally reusing coordinates bound to an older desktop state.
- Click and scroll continue to consume their capture ID when issued. Non-input control actions do not needlessly invalidate it. This tightens the existing screenshot-bound coordinate safety model without changing session consent or high-impact approvals.
- Added focused action-classification coverage; no new dependency or remote desktop service.

