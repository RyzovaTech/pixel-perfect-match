# Ryzova Studio isolated worker (Phase 5 pilot)

This is an **optional standalone staff-operated tool**, not part of the public Studio website build and **not** a paid-customer automation service.

Its goal is to validate small text-source bundles in a separate short-lived Firecracker VM before **human review**. It does not use a project database, collect payments, access private repositories, or deliver files to customers.

## Run local policy tests first (no network required)
```bash
cd studio-worker
node --test tests/worker.test.mjs
```
The Node built-in tests use a mock Sandbox SDK, so they do not create paid VMs or require `npm install`.

## Run the live isolated worker (staff only)

1. Configure Vercel Sandbox permissions and OIDC for your trusted host. On Vercel, the SDK can use deployment OIDC; locally, follow the Vercel Sandbox authentication docs. Do not place credentials into job JSON.
2. Install the **worker-local dependency only** (does not change the website's existing lockfile):
   ```bash
   cd studio-worker
   npm install
   ```
3. Generate a safe sample (this will create an ignored `examples/demo.job.json`):
   ```bash
   npm run demo
   ```
4. Explicitly enable *this one staff-initiated run*:
   ```bash
   STUDIO_WORKER_RUN_ENABLED=true node run.mjs examples/demo.job.json
   ```

The worker creates one VM with **network denied**, **1 vCPU**, a **60s lifetime**, **no ports** and **persistence disabled**. It writes small validated source files into `/vercel/sandbox/studio-work`, runs only the predefined check commands, then calls `stop()` in a `finally` block. Vercel Sandbox usage may incur compute charges: do not enable this for public traffic.

## Input format
```json
{
  "mode": "static_site",
  "expectedBundleSha256": "<64-character SHA-256 computed by calculateBundleFingerprint>",
  "files": [
    {"name":"index.html", "content":"<!doctype html>..."},
    {"name":"README.md", "content":"Internal draft"}
  ]
}
```

The fingerprint algorithm matches the sorted `[name, sha256, bytes]` inventory from `api/_studio-delivery-draft.ts` (Phase 4). A matching digest confirms **byte consistency**, not customer approval or a signed release record. Regenerate the fingerprint when source changes.

## Supported profiles
- `static_site`: a fixed Node.js HTML structure/CSP validation inside the sandbox, plus Node syntax checks for any included `.js/.mjs/.cjs` files. Static checks reject embedded scripts, forms, remote URLs, frames and inline event handlers in HTML. **These checks are narrow and not a security certification.**
- `javascript_checks`: Node.js `--check` on limited JS files, then `node --test` for up to four `tests/*.test.js|mjs` files. All test code executes **inside the microVM** with network disabled. This does **not** compile or test React/Next/Vite projects or install third-party dependencies.

Other source files (TS, TSX, JSX, CSS, JSON, MD) may be included in the inventory but are not compiled or fully verified by this worker. A full app build requires a trusted dependency cache, locked package manifest, isolated install policy, time/memory budgets and separate checks.

## Risk limits and failure handling
- Max 16 text files, 125 KB per file, 400 KB total; reject traversal, symlinks by path, hidden files, known credential formats, unexpected profiles and mismatched digest.
- Fixed command allowlist; customer cannot submit a shell command, new network policy, port or runtime.
- Only bounded/redacted stdout/stderr appears in the report; all source files remain out of the report.
- If sandbox startup fails, no source code should be executed elsewhere. If a command times out, fails or VM stops, the result is **failed**, never paid or delivered. Errors should trigger staff investigation.
- Release flags for final payment, customer approval, Git authorization and code handover are **hardcoded false**.
- This is ephemeral: no recovery after the worker exits. No durable job queue; no stored source between sessions.

## What is still needed
The Phase 5 worker is deliberately not callable from `/studio` or `/studio/engine-lab`. Before connecting it to an API, implement staff authorization, request idempotency, rate limits, job timeout cancellation and cost caps, trusted artifact storage with short retention, and verified payment/approval transitions. Later, add a full-stack prebuilt image, dependency allowlists, and protected GitHub/GitLab/Codeberg integration.

For more context see `STUDIO_PHASE5_GUIDE.md` at the repo root. Existing unmerged PR #49 contains Phases 3–5 on the Phase 2.5 branch.
