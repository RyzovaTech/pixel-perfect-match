# Phase 06 — PWA, privacy and security foundation

Scope: Studio only. No migration of the main site, no production deployment, no Paddle setup.

## PWA
Manifest, standalone mode, SVG icons, root registration, install UI and offline notice. Service worker caches only the public offline document; it never stores private HTML, API responses, preview files or deliverables. Offline cold starts show the notice, not a full offline workspace. HTTPS, installation and iOS/Android behavior must be verified on real devices. Some platforms may need PNG icons. Registration is disabled during development.

## Local privacy
Browser drafts and demo orders remain local and are not an authentication mechanism. Settings can clear all Studio project data and theme, with confirmation. Existing browser data is not encrypted at rest; shared profiles can read it. Exports and files outside browser storage are not deleted. Do not enter secrets. The app currently stores attachment metadata only. Root boundary reporting is development-only; hosting or third-party platform telemetry must still be reviewed.

## Job access
`server/engineering/durable-job-store.ts` is an isolated Bun SQLite reference for a dedicated worker with a persistent disk. It persists locked job metadata, uses random 256-bit capabilities (only hashes stored), constant-time comparison, transactional attempt limits and atomic status transitions. It stores no customer brief or artifact. No HTTP route is connected and no live job can start or deliver. Scope fingerprint is not payment proof. Caller identifiers must be derived by a future trusted HTTP adapter; rate limiting is not yet public API enforcement. The local file is not an appropriate production database on ephemeral serverless hosting. No Lovable-managed schema is changed.

## Remaining production requirements
Provision approved durable storage, authenticated order/receipt persistence, expiry and revocation, privacy retention/deletion policy, distributed abuse controls, job leases and recovery, isolated worker execution, protected artifact storage and version-bound delivery authorization. Phase 04 must verify Paddle webhooks and approved settlement before real engineering. Review CSP and framing at final host (Lovable preview compatibility), logs and third-party telemetry. Do not expose or reuse test-only settlement methods.

## Validation
CI runs frontend build, TypeScript, frontend tests, migrated engine tests, worker policy tests and engineering tests. Real device and deployed HTTP checks remain separate.
