# Studio 2.0 clean-slate migration

This branch removes 86 obsolete files from the active source tree, including imported legacy API/payment/worker code, old engineering rehearsal adapters, browser-local customer workspace, old price catalogue, old routes, obsolete tests and obsolete phase documentation. The new public route is informational and no checkout or private data is exposed.

## Recovery
- Pre-cleanup Studio 1 main: 89571f3f582d3818b908d545a6d3e5f6e45d2138.
- Prior draft reseller foundation: 36e8a890ede0dadeb819e4ab1716ce6c7627b139.
- Separate Phase 08 pilot PR #9: 060cbe4c9b8bb17a1b526fdb0d05f4915e0ac592.

History is retained; no force push or remote data deletion. Existing browser drafts are not read or removed by Studio 2.0; use the previous version on the original origin to export them if necessary. Old route URLs retire to not-found; production migration needs explicit approval and a draft/export plan.

Retain TanStack/Lovable configuration, lockfile, shared UI kit, Manrope, branding, SSR error/CSRF middleware, PWA public offline fallback and draft reseller policy. Dependency pruning is deferred until a reproducible frozen lockfile update and full CI qualification are possible; reusable UI dependencies are not blindly removed.

Private seller routes must implement server-side invite membership, tenant isolation, no-store, noindex and verified payment evidence. The current robots/header rules are not authorization. No live seller endpoint is implemented. No database, payment, production deployment or existing account data changes.
