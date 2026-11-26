import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITS, calculateBundleFingerprint, prepareStudioWorkerJob } from "../policy.mjs";
import { executeStudioWorker } from "../run.mjs";

const files = [
  { name: "index.html", content: '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'"></head><body>Hello</body></html>' },
  { name: "README.md", content: "Internal test preview only." },
];
function job(mode = "static_site", entries = files) {
  return { mode, files: entries, expectedBundleSha256: calculateBundleFingerprint(entries).bundleSha256 };
}

test("static website pilot creates fixed, network-independent commands and matching fingerprint", () => {
  const ready = prepareStudioWorkerJob(job());
  assert.equal(ready.bundleSha256, job().expectedBundleSha256);
  assert.equal(ready.plan[0].type, "html_structure");
  assert.equal(ready.plan[0].cmd, "node");
  assert.ok(ready.plan[0].args.includes("--eval"));
  assert.equal(ready.plan.length, 1);
});

test("allows isolated JavaScript checks but not arbitrary shell commands", () => {
  const source = [
    { name: "src/demo.mjs", content: "export const answer = 42;\n" },
    { name: "tests/demo.test.mjs", content: 'import {test} from "node:test";test("ok",()=>{});' },
  ];
  const ready = prepareStudioWorkerJob(job("javascript_checks", source));
  assert.ok(ready.plan.every((item) => item.cmd === "node"));
  assert.ok(ready.plan.some((item) => item.type === "syntax"));
  assert.ok(ready.plan.some((item) => item.type === "unit_test"));
  assert.ok(ready.plan.every((item) => !item.args.includes("bash")));
});

test("rejects mismatched approved artifact fingerprints and dangerous inputs", () => {
  assert.throws(() => prepareStudioWorkerJob({ ...job(), expectedBundleSha256: "0".repeat(64) }), /fingerprint/i);
  assert.throws(() => prepareStudioWorkerJob(job("static_site", [
    { name: "../.env", content: "token=something" },
  ])), /Unsafe/i);
  assert.throws(() => prepareStudioWorkerJob(job("static_site", [
    { name: "index.html", content: "ghp_0123456789ABCDEFGHIJKLMNOPQRST" },
  ])), /credential/i);
  assert.throws(() => prepareStudioWorkerJob(job("arbitrary_shell")), /Unsupported/i);
  assert.throws(() => prepareStudioWorkerJob(job("static_site", [
    { name: "index.html", content: "ok" },
    { name: "INDEX.HTML", content: "duplicate" },
  ])), /Duplicate/i);
});

test("uses ephemeral single-vCPU network-disabled sandbox, calls stop and never unlocks delivery", async () => {
  const events = [];
  const mock = {
    create: async (options) => {
      events.push({ action: "create", options });
      return {
        mkDir: async (path) => events.push({ action: "mkdir", path }),
        writeFiles: async (value) => events.push({ action: "write", count: value.length }),
        runCommand: async (command) => {
          events.push({ action: "run", command });
          return { exitCode: 0, stdout: async () => "Checks passed", stderr: async () => "" };
        },
        stop: async () => events.push({ action: "stop" }),
      };
    },
  };
  const report = await executeStudioWorker(job(), mock);
  assert.equal(report.status, "checks_passed");
  assert.equal(report.releaseGates.finalPaymentVerified, false);
  assert.equal(report.releaseGates.sourceDeliveryAuthorized, false);
  assert.equal(events[0].options.networkPolicy, "deny-all");
  assert.equal(events[0].options.persistent, false);
  assert.equal(events[0].options.resources.vcpus, 1);
  assert.equal(events[0].options.timeout, LIMITS.sandboxTimeoutMs);
  assert.equal(events.at(-1).action, "stop");
});

test("stops sandbox on failed command and returns a failed report", async () => {
  let stopped = false;
  const mock = { create: async () => ({
    mkDir: async () => {}, writeFiles: async () => {},
    runCommand: async () => ({ exitCode: 1, stdout: async () => "", stderr: async () => "test failed" }),
    stop: async () => { stopped = true; },
  }) };
  const report = await executeStudioWorker(job(), mock);
  assert.equal(report.status, "checks_failed");
  assert.equal(report.checks[0].passed, false);
  assert.equal(stopped, true);
});

test("stops sandbox even if the worker crashes before running any checks", async () => {
  let stopped = false;
  const mock = { create: async () => ({
    mkDir: async () => { throw new Error("sandbox storage failure"); },
    stop: async () => { stopped = true; },
  }) };
  await assert.rejects(executeStudioWorker(job(), mock), /sandbox storage failure/);
  assert.equal(stopped, true);
});
