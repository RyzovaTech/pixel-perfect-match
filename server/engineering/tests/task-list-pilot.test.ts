import { describe, expect, it } from "bun:test";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { prepareStudioWorkerJob } from "../../legacy-studio/studio-worker/policy.mjs";
import { createTaskListEngineeringPilot, planTaskListPilot, staffIsolatedWorker } from "../task-list-pilot";
import { lovablePilotGenerator } from "../lovable-pilot-generator";

const input = { profile: "task-list-cli-v1", title: "Internal task sample", objective: "Track simple tasks during a synthetic staff exercise." };
// Reviewed fixed fixture only; never execute model or customer source on the CI host.
const fixture = { files: [
  { name: "src/tasks.mjs", content: `export function applyActions(actions) {
  if (!Array.isArray(actions)) throw new Error("Invalid actions");
  const tasks = [];
  for (const action of actions) {
    if (action.type === "add" && typeof action.title === "string" && action.title.trim()) {
      tasks.push({id:tasks.length+1,title:action.title.trim(),done:false});
    } else if (action.type === "complete") {
      const task = tasks.find(t => t.id === action.id);
      if (!task) throw new Error("Unknown ID");
      task.done = true;
    } else throw new Error("Invalid action");
  }
  return tasks;
}` },
  { name: "src/format.mjs", content: `export function summarize(tasks) {
  const completed = tasks.filter(t => t.done).length;
  return {total:tasks.length,completed,remaining:tasks.length-completed};
}` },
] };
type WorkerInput = Parameters<Parameters<typeof createTaskListEngineeringPilot>[1]["worker"]>[0];
function report(input: WorkerInput, pass = true) {
  const job = prepareStudioWorkerJob(input);
  return { schemaVersion: "ryzova.studio.worker-report.v1", reportType: "isolated_worker_validation_only",
    mode: input.mode, bundleSha256: input.expectedBundleSha256, totalBytes: job.totalBytes,
    filesVerified: job.inventory.length, cleanupWarning: null,
    status: pass ? "checks_passed" : "checks_failed",
    checks: (pass ? job.plan : job.plan.slice(0,1)).map(c => ({check:c.type,file:c.file,passed:pass,exitCode:pass?0:1})),
  };
}
const make = (overrides: Partial<Parameters<typeof createTaskListEngineeringPilot>[1]> = {}) =>
  createTaskListEngineeringPilot(input, { generate: async () => fixture, worker: async job => report(job), evidence: "simulated", ...overrides });

describe("Phase 08 bounded internal software pipeline", () => {
  it("approves exact scope, claims once and locks archive to reviewed version", async () => {
    const job = make();
    await expect(job.run("wrong")).rejects.toThrow();
    const scope = job.snapshot().scopeHash;
    const running = job.run(scope);
    await expect(job.run(scope)).rejects.toThrow();
    const ready = await running;
    expect(ready.state).toBe("review-ready");
    expect(ready.completed).toEqual(["A","B","C","D","E","F","G","H"]);
    expect(ready.evidence).toBe("simulated");
    expect(ready.preview?.browserPreviewAvailable).toBe(false);
    expect(ready.customerDeliveryAvailable).toBe(false);
    expect(() => job.exportInternalZip()).toThrow();
    expect(() => job.approve("wrong")).toThrow();
    expect(() => job.approve(ready.version!)).toThrow();
    expect(() => job.reviewInternalSource("wrong")).toThrow();
    const reviewed = job.reviewInternalSource(ready.version!);
    expect(reviewed).toHaveLength(5);
    reviewed[0].content = "modified external copy";
    job.approve(ready.version!);
    const zip = job.exportInternalZip();
    expect(new DataView(await zip.arrayBuffer()).getUint32(0,true)).toBe(0x04034b50);
    expect(job.snapshot().completed.at(-1)).toBe("I");
    expect(() => job.exportInternalZip()).toThrow();
  });
  it("runs fixed acceptance tests against a known reviewed fixture, not model output", async () => {
    const folder = await mkdtemp(join(tmpdir(),"studio-pilot-"));
    try {
      const job = make({worker: async bundle => {
        for (const file of bundle.files) {
          const path = join(folder,file.name);
          await mkdir(dirname(path),{recursive:true}); await writeFile(path,file.content);
        }
        const result = spawnSync("node",["--test","tests/tasks.test.mjs"],{cwd:folder,timeout:10000,encoding:"utf8"});
        expect(result.status).toBe(0);
        return report(bundle);
      }});
      expect((await job.run(job.snapshot().scopeHash)).state).toBe("review-ready");
    } finally { await rm(folder,{recursive:true,force:true}); }
  });
  it("repairs once using only the failed check identifier and exact previous source", async () => {
    let calls = 0, workers = 0;
    const job = make({generate: async request => {
      calls++;
      if (calls === 2) {
        expect(request.failedCheck).toBe("syntax:src/tasks.mjs");
        expect(request.previous).toEqual(fixture.files);
      }
      return fixture;
    },worker: async bundle => report(bundle,++workers===2)});
    expect((await job.run(job.snapshot().scopeHash)).state).toBe("review-ready");
    expect(calls).toBe(2);
  });
  it("stops after one repair and never releases failed source", async () => {
    const job = make({worker: async bundle => report(bundle,false)});
    const result = await job.run(job.snapshot().scopeHash);
    expect(result.state).toBe("needs-review"); expect(result.attempts).toBe(2);
    expect(result.preview).toBeNull(); expect(() => job.exportInternalZip()).toThrow();
  });
  it("rejects extra paths, credential signatures, bad fingerprint, partial checks and cleanup failure", async () => {
    const cases = [
      make({generate:async()=>({files:[...fixture.files,{name:"package.json",content:"{}"}]})}),
      make({generate:async()=>({files:[fixture.files[0],{name:"src/format.mjs",content:"ghp_"+"x".repeat(40)}]})}),
      make({worker:async bundle=>({...report(bundle),bundleSha256:"0".repeat(64)})}),
      make({worker:async bundle=>({...report(bundle),checks:report(bundle).checks.slice(0,1)})}),
      make({worker:async bundle=>({...report(bundle),cleanupWarning:"stop failed"})}),
    ];
    for (const job of cases) {
      const result = await job.run(job.snapshot().scopeHash);
      expect(result.state).toBe("needs-review"); expect(result.attempts).toBe(1); expect(result.version).toBeNull();
    }
  });
  it("rejects unknown scope and unsupported real runtime without calling dependencies", async () => {
    expect(()=>planTaskListPilot({...input,profile:"full-stack"})).toThrow();
    const old = process.env.STUDIO_PHASE08_ENABLED;
    try {
      delete process.env.STUDIO_PHASE08_ENABLED;
      const mockFetch = (()=>{throw new Error("unexpected network");}) as typeof fetch;
      await expect(lovablePilotGenerator(mockFetch)({spec:planTaskListPilot(input)})).rejects.toThrow("disabled");
      await expect(staffIsolatedWorker({create(){throw new Error("unexpected VM");}} as never)({mode:"javascript_checks",files:[],expectedBundleSha256:""})).rejects.toThrow("disabled");
    } finally { if(old===undefined) delete process.env.STUDIO_PHASE08_ENABLED; else process.env.STUDIO_PHASE08_ENABLED=old; }
  });
  it("uses a fixed gateway URL, model config and bounded JSON in a mocked request", async () => {
    const keys = ["STUDIO_PHASE08_ENABLED","STUDIO_PHASE08_MODEL","LOVABLE_API_KEY"] as const;
    const old = keys.map(k=>process.env[k]);
    try {
      process.env.STUDIO_PHASE08_ENABLED="true"; process.env.STUDIO_PHASE08_MODEL="google/test-model"; process.env.LOVABLE_API_KEY="synthetic-key";
      const mockFetch = (async (url, opts) => {
        expect(url).toBe("https://ai.gateway.lovable.dev/v1/chat/completions");
        expect(opts?.redirect).toBe("error");
        expect(JSON.parse(String(opts?.body)).model).toBe("google/test-model");
        return new Response(JSON.stringify({choices:[{finish_reason:"stop",message:{content:JSON.stringify(fixture)}}]}));
      }) as typeof fetch;
      expect(await lovablePilotGenerator(mockFetch)({spec:planTaskListPilot(input)})).toEqual(fixture);
      const huge = (async()=>new Response("x".repeat(180001))) as typeof fetch;
      await expect(lovablePilotGenerator(huge)({spec:planTaskListPilot(input)})).rejects.toThrow("too large");
    } finally { keys.forEach((k,i)=>{if(old[i]===undefined)delete process.env[k];else process.env[k]=old[i];}); }
  });
});
