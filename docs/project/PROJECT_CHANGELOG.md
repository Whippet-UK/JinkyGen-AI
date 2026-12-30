## v1.6.486 — 2026-12-30 — Bounded Jinky speech backlog

- The local speech queue now caps pending work at 32 sentences and 12,000 characters, in addition to its existing one-at-a-time synthesis/playback behaviour. When the backlog reaches either limit, further speech is held back rather than allowing an unbounded in-memory queue and long playback delay.
- A single coalesced warning explains that the voice queue is full; the warning state resets as the queue drains. Cancellation clears pending accounting and aborts active synthesis as before.
- Added regression coverage for sentence-count and character-budget overflow. No external speech provider or new dependency.

