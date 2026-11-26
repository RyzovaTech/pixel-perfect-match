# Studio engineering automation — Phase 05

Only Studio is in scope. Phase 04 (Paddle) is deliberately deferred.

- Shared deterministic specification: `src/lib/studio/engineering-spec.ts`; suitable for free planning and UI.
- `rehearsal.ts`: internal, process-local, test-only lifecycle; calls imported renderer with explicit template-only mode even when AI credentials exist; records milestones only on actual work, checks scope/page inventory and ZIP limits, binds review to a SHA-256 version, locks test ZIP until simulated settlement and approval. Revisions stop the job for manual review. No API or customer delivery exposed.
- `repair-plan.ts`: validates bounded single-file repair inputs for existing repair engine, no code executed and no AI called.
- Existing isolated worker remains separate; this phase does not provision its sandbox or run untrusted code.
- Production start is fail-closed. In-memory state is not suitable for real orders, crashes or multiple workers. Next implementation must use durable authenticated order/job state, transactional claims, authenticated artifact storage/receipts, real Paddle webhook settlement, quote policy, explicit approval, protected delivery and retry/refund policies. Do not treat simulated settlement, browser status, or preview metadata as authorization.
- Static validation is not equivalent to browser, functional, accessibility or deployment testing. No full-stack generation claim.

Run tests from root: `bun test server/engineering/tests`. The new tests need no network or provider credentials.
