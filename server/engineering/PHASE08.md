# Phase 08 — internal executable engineering pilot

This is an additional bounded **task-list CLI** software profile, not a general app builder. The existing static-site rehearsal and imported legacy sources remain unchanged. No customer route, actual payment, account, database, or persistent job queue is enabled.

| Stage | Implemented boundary |
| --- | --- |
| A | Staff-selected task-list profile and bounded synthetic idea |
| B | Fixed explicit acceptance contract |
| C | Two ES module architecture, trusted CLI and acceptance tests |
| D | Injected generation adapter, opt-in Lovable gateway implementation |
| E | Exact inventory, no dependencies, worker path/size/credential checks |
| F | Existing network-denied microVM syntax and unit-test worker adapter |
| G | At most one repair, only against a failed check ID; malformed results or worker failures stop |
| H | Exact-version source inventory and internal source review; no deployed or browser preview |
| I | Explicit version approval and internal ZIP; no paid customer handover |

## Staff-only use (not connected to public Studio)

Use only synthetic non-sensitive briefs. The operator must review the proposed scope before sending it to the model and explicitly approve the exact reviewed artifact before exporting. Do not pass real customer data to the provider. No public or browser import of these server modules.

```ts
import { createTaskListEngineeringPilot, staffIsolatedWorker } from "./task-list-pilot";
import { lovablePilotGenerator } from "./lovable-pilot-generator";
// Obtain Sandbox from the existing worker's separately installed SDK in a trusted runtime.
const job = createTaskListEngineeringPilot({
  profile: "task-list-cli-v1",
  title: "Synthetic task sample",
  objective: "Track simple tasks for an internal staff exercise.",
}, {
  generate: lovablePilotGenerator(),
  worker: staffIsolatedWorker(Sandbox),
  evidence: "isolated-worker",
});
// Review scope, then explicitly call job.run(reviewedScopeHash).
// If review-ready, read job.reviewInternalSource(reviewedVersion) as inert text.
// Human review and explicit job.approve(reviewedVersion) precede job.exportInternalZip().
```

Live operation requires separately approved Lovable project credentials and a supported chat model, provisioned Vercel Sandbox access, worker-local SDK installation, and the operator-only enable flags STUDIO_PHASE08_ENABLED=true and STUDIO_WORKER_RUN_ENABLED=true. Configure STUDIO_PHASE08_MODEL and LOVABLE_API_KEY only in trusted server-side secret storage. No live model or sandbox request is performed by CI. Live provider compatibility, costs and actual sandbox execution remain unverified. The existing worker's 60-second VM lifetime, network denial, no ports, and cleanup behavior apply. At most two model requests and two worker calls per process-local job; this is not a shared budget or durable rate limiter.

## Validation and limitations

Run `bun test server/engineering/tests/task-list-pilot.test.ts`. Tests exercise the fixed reviewed fixture with Node, verify mocked worker reports, reject wrong versions, invalid artifacts and partial evidence, and use only a mocked gateway response. CI also runs the preexisting worker SDK mock tests. Mock reports are labeled simulated and do not imply an actual sandbox ran. Generated code is never executed on the CI host by this pilot.

The fixed tests verify a small functional contract, not arbitrary code correctness or security. Model output is untrusted; it can be adversarial and even attempt to interfere with its own tests. Worker exit codes are limited evidence and cannot replace independent review, stronger sandbox isolation and adversarial testing before a production release. No dependency installations, database, browser UI, functional web preview, generalized full-stack generation, customer delivery, real payment, or Git repository mutation are part of this pilot. Existing production boundary remains fail-closed. Staff source inspection is not proof of human review by itself; only trusted operator code may call these methods. Durable authenticated authorization, independent test harness, real build profiles, protected artifacts and payment authority are required before public use.
