import { createHash } from "node:crypto";
import { calculateBundleFingerprint, prepareStudioWorkerJob } from "../legacy-studio/studio-worker/policy.mjs";
import { executeStudioWorker } from "../legacy-studio/studio-worker/run.mjs";
import { zipStudioFiles } from "../legacy-studio/src/lib/studio-zip";

type Source = { name: string; content: string };
type Spec = { profile: "task-list-cli-v1"; title: string; objective: string; requirements: readonly string[] };
type Request = { spec: Spec; previous?: readonly Source[]; failedCheck?: string };
export type Generator = (request: Request) => Promise<unknown>;
type WorkerInput = { mode: "javascript_checks"; files: Source[]; expectedBundleSha256: string };
type Worker = (input: WorkerInput) => Promise<unknown>;
type State = "planned" | "running" | "review-ready" | "needs-review" | "approved" | "exported";
const GENERATED = ["src/tasks.mjs", "src/format.mjs"] as const;
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// These tests, entry point, and documentation are controlled by Studio, not by the model.
const trustedFiles: Source[] = [
  { name: "src/cli.mjs", content: `import { applyActions } from "./tasks.mjs";
import { summarize } from "./format.mjs";
try {
  const tasks = applyActions(JSON.parse(process.argv[2] ?? "[]"));
  console.log(JSON.stringify({ tasks, summary: summarize(tasks) }));
} catch { process.stderr.write("Invalid task actions.\\n"); process.exitCode = 1; }
` },
  { name: "tests/tasks.test.mjs", content: `import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { applyActions } from "../src/tasks.mjs";
import { summarize } from "../src/format.mjs";
test("task behavior and input validation", () => {
  const actions = [{type:"add",title:"First"},{type:"add",title:"Second"},{type:"complete",id:1}];
  const expected = [{id:1,title:"First",done:true},{id:2,title:"Second",done:false}];
  assert.deepEqual(applyActions(actions), expected);
  assert.deepEqual(applyActions([]), []);
  assert.deepEqual(summarize(expected), {total:2,completed:1,remaining:1});
  assert.deepEqual(summarize([]), {total:0,completed:0,remaining:0});
  assert.throws(() => applyActions([{type:"add",title:" "}]));
  assert.throws(() => applyActions([{type:"complete",id:99}]));
  assert.throws(() => applyActions([{type:"unknown"}]));
  assert.throws(() => applyActions(null));
  assert.deepEqual(applyActions(actions), expected);
});
test("CLI produces expected JSON and rejects invalid input", () => {
  const result = spawnSync(process.execPath, ["src/cli.mjs", JSON.stringify([{type:"add",title:"One"}])], {encoding:"utf8",timeout:2000});
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), {tasks:[{id:1,title:"One",done:false}],summary:{total:1,completed:0,remaining:1}});
  const invalid = spawnSync(process.execPath, ["src/cli.mjs", "not json"], {encoding:"utf8",timeout:2000});
  assert.equal(invalid.status, 1);
});
` },
  { name: "README.md", content: "Internal Studio task-list CLI pilot. Node.js 24; no external dependencies. Run node --test tests/tasks.test.mjs. Run node src/cli.mjs '[{\"type\":\"add\",\"title\":\"One\"}]'. Ephemeral input only; no persistence, accounts, deployment or browser UI. Human review required.\n" },
];

export function planTaskListPilot(input: { profile: string; title: string; objective: string }): Spec {
  if (input.profile !== "task-list-cli-v1") throw new Error("Unsupported scope: manual review required");
  const title = input.title.trim(), objective = input.objective.trim();
  if (title.length < 2 || title.length > 100 || objective.length < 10 || objective.length > 400) throw new Error("Invalid pilot brief");
  return { profile: "task-list-cli-v1", title, objective, requirements: [
    "Apply ordered add and complete actions to an initially empty task list",
    "Assign sequential integer IDs, reject blank titles, unknown actions and missing IDs",
    "Return tasks with id, title and done; summarize total, completed and remaining",
    "Use only dependency-free JavaScript ES modules; no network, disk persistence or credentials",
  ] };
}

function assemble(value: unknown): Source[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid generated bundle");
  const files = (value as { files?: unknown }).files;
  if (!Array.isArray(files) || files.length !== GENERATED.length) throw new Error("Unexpected generated file inventory");
  const output: Source[] = [];
  for (const name of GENERATED) {
    const matches = files.filter(f => f && f.name === name);
    if (matches.length !== 1 || typeof matches[0].content !== "string" || !matches[0].content.trim() ||
        Buffer.byteLength(matches[0].content, "utf8") > 32_000) throw new Error("Invalid generated file");
    output.push({ name, content: matches[0].content });
  }
  // Model cannot supply a manifest, test, CLI, dependency, command or execution setting.
  return [...output, ...structuredClone(trustedFiles)];
}

function makeWorkerInput(files: Source[]): WorkerInput {
  const expectedBundleSha256 = calculateBundleFingerprint(files).bundleSha256;
  const input: WorkerInput = { mode: "javascript_checks", files: structuredClone(files), expectedBundleSha256 };
  prepareStudioWorkerJob(input); // path, credential signature, size and fingerprint checks
  return input;
}

function inspectReport(value: unknown, input: WorkerInput): { passed: boolean; failedCheck?: string } {
  if (!value || typeof value !== "object") throw new Error("Missing worker evidence");
  const report = value as Record<string, any>;
  const job = prepareStudioWorkerJob(input);
  if (report.schemaVersion !== "ryzova.studio.worker-report.v1" || report.reportType !== "isolated_worker_validation_only" ||
      report.mode !== input.mode || report.bundleSha256 !== input.expectedBundleSha256 ||
      report.totalBytes !== job.totalBytes || report.filesVerified !== job.inventory.length ||
      report.cleanupWarning !== null || !Array.isArray(report.checks) || report.checks.length < 1 ||
      report.checks.length > job.plan.length) throw new Error("Invalid worker evidence");
  for (let i = 0; i < report.checks.length; i++) {
    const actual = report.checks[i], expected = job.plan[i];
    if (!actual || actual.check !== expected.type || actual.file !== expected.file ||
        typeof actual.passed !== "boolean" || (actual.passed && actual.exitCode !== 0)) throw new Error("Unexpected worker check");
    if (!actual.passed) {
      if (report.status !== "checks_failed" || i !== report.checks.length - 1) throw new Error("Inconsistent worker failure");
      // Never send raw logs, source from the sandbox, or credentials to the provider.
      return { passed: false, failedCheck: expected.type + ":" + expected.file };
    }
  }
  if (report.status !== "checks_passed" || report.checks.length !== job.plan.length) throw new Error("Incomplete worker checks");
  return { passed: true };
}

/** Trusted internal callers only. Injected dependencies are not customer-controlled.
 * No public route, real payment, persistent state, arbitrary project execution or customer delivery.
 */
export function createTaskListEngineeringPilot(input: Parameters<typeof planTaskListPilot>[0], deps: {
  generate: Generator; worker: Worker; evidence: "simulated" | "isolated-worker";
}) {
  const spec = planTaskListPilot(input);
  const scopeHash = digest(spec);
  let state: State = "planned";
  let completed = ["A", "B", "C"];
  let attempts = 0, checks = 0;
  let artifact: Source[] | null = null, version: string | null = null, approved: string | null = null, reviewed: string | null = null;
  let reason: string | null = null;
  function snapshot() {
    return { state, completed: [...completed], spec: structuredClone(spec), scopeHash, attempts, checks,
      evidence: deps.evidence, version, reason, customerDeliveryAvailable: false as const,
      preview: artifact && version ? { kind: "source-inventory-and-tested-cli-contract" as const,
        files: artifact.map(f => f.name), version, browserPreviewAvailable: false as const } : null };
  }
  async function run(expectedScopeHash: string) {
    if (state !== "planned" || expectedScopeHash !== scopeHash) throw new Error("Exact staff scope approval required; duplicate execution blocked");
    state = "running";
    let request: Request = { spec: structuredClone(spec) };
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        attempts++;
        const files = assemble(await deps.generate(structuredClone(request)));
        if (!completed.includes("D")) completed.push("D");
        const workerInput = makeWorkerInput(files);
        if (!completed.includes("E")) completed.push("E");
        const result = inspectReport(await deps.worker(structuredClone(workerInput)), workerInput);
        checks++;
        if (result.passed) {
          if (!completed.includes("F")) completed.push("F");
          completed.push("G", "H");
          artifact = structuredClone(files); version = workerInput.expectedBundleSha256;
          state = "review-ready"; return snapshot();
        }
        if (attempt === 1) { reason = "Validation failed after bounded repair"; break; }
        request = { spec: structuredClone(spec), previous: files.filter(f => GENERATED.includes(f.name as typeof GENERATED[number])),
          failedCheck: result.failedCheck! };
      }
    } catch { reason = "Generation, bundle validation or worker evidence failed"; }
    state = "needs-review"; artifact = null; version = null;
    return snapshot();
  }
  // Trusted staff only: review exact source as inert text; never render or execute it on the host.
  function reviewInternalSource(expectedVersion: string) {
    if (state !== "review-ready" || !artifact || !version || expectedVersion !== version) throw new Error("Exact review version required");
    reviewed = version;
    return structuredClone(artifact);
  }
  function approve(expectedVersion: string) {
    if (state !== "review-ready" || !version || expectedVersion !== version || reviewed !== version) throw new Error("Exact artifact source review and approval required");
    approved = version; state = "approved"; return snapshot();
  }
  function exportInternalZip() {
    if (state !== "approved" || !artifact || !version || approved !== version ||
        calculateBundleFingerprint(artifact).bundleSha256 !== version) throw new Error("Internal handover locked");
    const archive = zipStudioFiles(artifact);
    state = "exported"; completed.push("I"); return archive;
  }
  return { snapshot, run, reviewInternalSource, approve, exportInternalZip };
}

/** Explicitly enabled, staff-operated adapter to the existing network-denied microVM worker.
 * SDK must be supplied from the worker's trusted runtime; never accept it from an HTTP body.
 */
export function staffIsolatedWorker(SandboxSDK: Parameters<typeof executeStudioWorker>[1]): Worker {
  return async input => {
    if (process.env.STUDIO_PHASE08_ENABLED !== "true" || process.env.STUDIO_WORKER_RUN_ENABLED !== "true")
      throw new Error("Staff sandbox disabled");
    return executeStudioWorker(input, SandboxSDK);
  };
}
