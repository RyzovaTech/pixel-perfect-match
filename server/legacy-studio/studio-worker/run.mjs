import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { LIMITS, prepareStudioWorkerJob, safeWorkerOutput } from "./policy.mjs";

const ROOT = "/vercel/sandbox/studio-work";

/**
 * Staff-operated isolated execution pilot.
 * Caller supplies a verified source inventory; there is no payment or Git API here.
 * SDK injection makes lifecycle tests possible without running paid microVMs.
 */
export async function executeStudioWorker(input, SandboxSDK) {
  const job = prepareStudioWorkerJob(input);
  const sandbox = await SandboxSDK.create({
    image: "vercel/sandbox/node:24",
    persistent: false,
    networkPolicy: "deny-all",
    ports: [],
    timeout: LIMITS.sandboxTimeoutMs,
    resources: { vcpus: 1 },
  });
  const results = [];
  let stopError = null;
  try {
    await sandbox.mkDir(ROOT);
    const dirs = new Set();
    for (const item of job.files) {
      const segments = item.name.split("/");
      segments.pop();
      for (let index = 1; index <= segments.length; index++) {
        dirs.add(ROOT + "/" + segments.slice(0, index).join("/"));
      }
    }
    for (const dir of [...dirs].sort((a, b) => a.length - b.length)) {
      await sandbox.mkDir(dir);
    }
    await sandbox.writeFiles(job.files.map((file) => ({
      path: ROOT + "/" + file.name,
      content: Buffer.from(file.content, "utf8"),
    })));
    for (const check of job.plan) {
      let command;
      try {
        command = await sandbox.runCommand({
          cmd: check.cmd, args: check.args, cwd: ROOT,
        });
      } catch {
        results.push({ check: check.type, file: check.file, passed: false,
          exitCode: null, output: "Isolated worker command failed or timed out." });
        break;
      }
      const passed = command.exitCode === 0;
      let stdout = "";
      let stderr = "";
      try {
        const streams = await Promise.all([command.stdout(), command.stderr()]);
        stdout = safeWorkerOutput(streams[0]);
        stderr = safeWorkerOutput(streams[1]);
      } catch { stderr = "Command output unavailable."; }
      results.push({
        check: check.type, file: check.file, passed, exitCode: command.exitCode ?? null,
        output: passed ? stdout : stderr || stdout,
      });
      if (!passed) break;
    }
  } finally {
    try { await sandbox.stop(); }
    catch { stopError = "Worker cleanup should be checked in Vercel.";}
  }
  const passed = !stopError && results.length === job.plan.length &&
    results.every((result) => result.passed);
  return {
    schemaVersion: "ryzova.studio.worker-report.v1",
    status: passed ? "checks_passed" : "checks_failed",
    reportType: "isolated_worker_validation_only",
    mode: job.mode,
    bundleSha256: job.bundleSha256,
    totalBytes: job.totalBytes,
    filesVerified: job.inventory.length,
    checks: results,
    cleanupWarning: stopError,
    releaseGates: {
      customerApprovalVerified: false,
      finalPaymentVerified: false,
      gitAuthorizationVerified: false,
      sourceDeliveryAuthorized: false,
    },
  };
}

async function main() {
  if (process.env.STUDIO_WORKER_RUN_ENABLED !== "true") {
    throw new Error("Staff-only sandbox execution is disabled. Explicitly enable STUDIO_WORKER_RUN_ENABLED=true.");
  }
  if (process.argv.length !== 3) {
    throw new Error("Usage: STUDIO_WORKER_RUN_ENABLED=true node run.mjs ./job.json");
  }
  const filename = resolve(process.argv[2]);
  const raw = await readFile(filename, { encoding: "utf8" });
  if (Buffer.byteLength(raw, "utf8") > 450_000) throw new Error("Job file exceeds size limit.");
  const input = JSON.parse(raw);
  const { Sandbox } = await import("@vercel/sandbox");
  const report = await executeStudioWorker(input, Sandbox);
  process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  if (report.status !== "checks_passed") process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    // Do not print raw SDK/network errors that might contain request headers or tokens.
    process.stderr.write("Studio worker failed: " +
      (error instanceof SyntaxError ? "Malformed job JSON." :
       error instanceof Error && /^(Invalid|Unsafe|Unsupported|Expected|Artifact|Source|Staff|Job|Static|JavaScript)/.test(error.message)
        ? error.message : "Sandbox execution or configuration error.") + "\n");
    process.exitCode = 1;
  });
}
