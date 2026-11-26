# Launchpad Studio migration

Source: RyzovaTech/ryzova-launchpad at commit fc6b9a25feef9d45094c539ad67e13d2c20d9445.
Imported source is intentionally outside public routes, root /api and src. No secrets, live orders, production credentials or customer data are copied. The SQL is a reference snapshot, not an executable migration.

- api/: original Node HTTP handlers, static generation, repair, order access, preview seals, checkout, payment callbacks, final ZIP delivery, staff lab.
- src/lib/: original offer catalogue, generation progress, ZIP and delivery target helpers.
- studio-worker/: original staff-operated validation worker and tests. Do not run untrusted workloads on the web host.
- tests/: original Bun tests plus new contract test.
- bridge.ts: validates the new brief and maps supported static scopes to the imported engine. It does not execute or authorize a build.
- ../../src/lib/studio/legacy-contract.ts: shared deterministic scope compatibility mapping.

## Activation gates (not implemented by copying)
1. Match approved service catalogue and price on the server. Legacy prices are indicative; current frontend prices remain explicitly demo-only. The static engine has fixed page plans and no functional forms, backend or live integrations. Manual review for unsupported scope.
2. Reconcile new USD payment policy (<=30 full, >30 half advance) with legacy generated deposit_cents and PayHere-specific events, checkout, order state and verified payment ID. Select and implement the approved payment provider; preserve legacy order access and callbacks. Test with a non-production database first.
3. Review server-only credential configuration and database privileges; reference SQL is not deployed. Do not put service credentials in VITE_ variables. Reconcile privacy/retention and customer contact collection.
4. Implement framework-compatible server endpoints, authenticated order creation, persisted scope/quote, replay protection, generation idempotency and recovery. Never authorize from browser demo state. No AI calls until verified payment.
5. Preview is a protected design concept, not a live application. Maintain source lock and settlement checks; integrate the separate worker only with isolated infrastructure.
6. Test the new portal end-to-end before redirecting Launchpad routes. No old service code has been removed.

## Tests
Run from repository root: bun test server/legacy-studio/tests; node --test server/legacy-studio/studio-worker/tests/worker.test.mjs. Tests use mock data and must run with no live credentials. Frontend Vitest remains separate.
