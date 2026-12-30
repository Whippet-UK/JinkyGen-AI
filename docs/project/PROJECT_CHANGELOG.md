## v1.6.487 — 2026-12-30 — CUA screenshot binding invalidation

- The Cua Driver desktop adapter now discards its one-use screenshot capture ID after text entry or keyboard input. Subsequent pixel-coordinate actions therefore require a new screenshot instead of accidentally reusing coordinates bound to an older desktop state.
- Click and scroll continue to consume their capture ID when issued. Non-input control actions do not needlessly invalidate it. This tightens the existing screenshot-bound coordinate safety model without changing session consent or high-impact approvals.
- Added focused action-classification coverage; no new dependency or remote desktop service.

