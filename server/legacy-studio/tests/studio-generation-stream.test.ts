import { describe, expect, test } from "bun:test";
import { EventEmitter } from "node:events";
import generationHandler from "../api/studio-engine-stream";

type FakeRequest = EventEmitter & {
  method: string;
  body: unknown;
  headers: Record<string, string>;
};

class FakeResponse extends EventEmitter {
  statusCode = 200;
  headers: Record<string, string> = {};
  chunks: string[] = [];
  writableEnded = false;
  setHeader(name: string, value: string) { this.headers[name.toLowerCase()] = value; }
  flushHeaders() { /* no-op in test */ }
  write(chunk: string) {
    if (this.writableEnded) throw new Error("Response ended");
    this.chunks.push(chunk);
    return true;
  }
  end(chunk?: string) {
    if (chunk) this.chunks.push(chunk);
    this.writableEnded = true;
    return this;
  }
}
function request(secret: string, body: unknown): FakeRequest {
  return Object.assign(new EventEmitter(), {
    method: "POST",
    headers: {
      authorization: "Bearer " + secret,
      "content-type": "application/json",
      host: "www.ryzova.com",
      origin: "https://www.ryzova.com",
    },
    body,
  });
}

describe("Streamed Studio generation contract", () => {
  test("sends real ordered milestones and only then a complete static preview", async () => {
    const secret = "studio-test-secret-40-characters-long-for-tests";
    const old = process.env.STUDIO_LAB_SECRET;
    const oldKey = process.env.OPENAI_API_KEY;
    const oldModel = process.env.STUDIO_AI_MODEL;
    process.env.STUDIO_LAB_SECRET = secret;
    delete process.env.OPENAI_API_KEY;
    delete process.env.STUDIO_AI_MODEL;
    try {
      const response = new FakeResponse();
      await generationHandler(request(secret, {
        mode: "build",
        input: {
          offerId: "landing", projectName: "Example Coffee",
          goal: "Introduce our cafe and let local customers discover our products.",
          audience: "Local customers", sections: "Coffee, About",
          suppliedContent: "A friendly small business.",
          primaryAction: "Learn more", visualStyle: "Minimal & clean",
        },
      }) as never, response as never);
      expect(response.statusCode).toBe(200);
      expect(response.headers["content-type"]).toContain("application/x-ndjson");
      const events = response.chunks.join("").trim().split("\n").map((line) => JSON.parse(line));
      expect(events.map((event) => [event.type, event.stage, event.status])).toEqual([
        ["progress", "brief", "complete"],
        ["progress", "plan", "active"],
        ["progress", "plan", "complete"],
        ["progress", "generate", "active"],
        ["progress", "generate", "complete"],
        ["progress", "validate", "active"],
        ["progress", "validate", "complete"],
        ["progress", "preview", "active"],
        ["complete", undefined, undefined],
      ]);
      const artifact = events.at(-1)?.artifact;
      expect(artifact.mode).toBe("template");
      expect(artifact.files.some((file: { name: string }) => file.name === "index.html")).toBe(true);
      expect(artifact.validation.every((check: { passed: boolean }) => check.passed)).toBe(true);
    } finally {
      if (old === undefined) delete process.env.STUDIO_LAB_SECRET;
      else process.env.STUDIO_LAB_SECRET = old;
      if (oldKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = oldKey;
      if (oldModel === undefined) delete process.env.STUDIO_AI_MODEL;
      else process.env.STUDIO_AI_MODEL = oldModel;
    }
  });

  test("rejects missing staff access without leaking generation events", async () => {
    const old = process.env.STUDIO_LAB_SECRET;
    process.env.STUDIO_LAB_SECRET = "studio-test-secret-40-characters-long-for-tests";
    try {
      const res = new FakeResponse();
      await generationHandler(request("wrong-secret", { mode: "build" }) as never, res as never);
      expect(res.statusCode).toBe(403);
      expect(res.chunks.join("")).not.toContain("progress");
    } finally {
      if (old === undefined) delete process.env.STUDIO_LAB_SECRET;
      else process.env.STUDIO_LAB_SECRET = old;
    }
  });
});
