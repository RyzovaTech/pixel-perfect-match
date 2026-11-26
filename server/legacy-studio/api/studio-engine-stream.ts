import type { IncomingMessage, ServerResponse } from "node:http";
import { buildStudioSite, normalizeStudioBuild } from "./_studio-engine";
import { normalizeStudioFix, proposeStudioFix } from "./_studio-fix";
import { readStudioJson, requireStudioLabAccess, studioReply } from "./_studio-lab-access";

type Request = IncomingMessage & { body?: unknown };
type Stage = "brief" | "plan" | "generate" | "validate" | "preview";
type Event = {
  type: "progress" | "complete" | "error";
  stage?: Stage;
  status?: "active" | "complete";
  detail?: string;
  artifact?: unknown;
  error?: string;
};

export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    studioReply(res, 405, { error: "Method not allowed." });
    return;
  }
  if (!requireStudioLabAccess(req, res)) return;

  let body: Record<string, unknown>;
  try {
    const input = await readStudioJson(req, 22_000);
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new Error("Invalid Studio request.");
    }
    body = input as Record<string, unknown>;
    if (body.mode === "build") normalizeStudioBuild(body.input);
    else if (body.mode === "fix") normalizeStudioFix(body.input);
    else throw new Error("Unsupported Studio task.");
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Invalid request.";
    studioReply(res, 400, { error: reason.slice(0, 160) });
    return;
  }

  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.statusCode = 200;
  res.flushHeaders?.();

  let disconnected = false;
  res.on("close", () => { disconnected = true; });
  const send = (event: Event) => {
    if (!disconnected && !res.writableEnded) res.write(JSON.stringify(event) + "\n");
  };
  const completed = (stage: Stage, detail: string) =>
    send({ type: "progress", stage, status: "complete", detail });
  const active = (stage: Stage, detail: string) =>
    send({ type: "progress", stage, status: "active", detail });

  completed("brief", "The submitted task and package were validated.");
  active("plan", body.mode === "build"
    ? "Preparing the site blueprint…" : "Reviewing the code and preparing a patch suggestion…");

  const onProgress = (stage: "plan" | "generate" | "validate") => {
    if (stage === "plan") {
      completed("plan", body.mode === "build"
        ? "Site blueprint is ready." : "AI patch proposal is ready.");
      active("generate", body.mode === "build"
        ? "Rendering responsive pages…" : "Packaging the proposed source…");
    } else if (stage === "generate") {
      completed("generate", body.mode === "build"
        ? "Website files were created." : "Proposed source and review notes were created.");
      active("validate", "Checking the draft's supported safety requirements…");
    } else {
      completed("validate", body.mode === "build"
        ? "Static document checks passed (not a deployed application test)."
        : "Proposal structure checked; automated build/tests were NOT run.");
      active("preview", "Preparing the local review area…");
    }
  };

  try {
    const artifact = body.mode === "build"
      ? await buildStudioSite(normalizeStudioBuild(body.input), onProgress)
      : await proposeStudioFix(body.input, onProgress);
    // The last tick is only shown once the client actually receives and
    // verifies the complete artifact in the terminal event.
    send({ type: "complete", artifact });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    // Do not expose raw SDK, model-provider or network responses to the client.
    const publicError = /^(Please|Invalid|The AI|The proposed|The generated|The pilot|Studio|Static build|One or more|Remove|Use a|Choose|A code)/.test(message)
      ? message.slice(0, 180) : "Generation failed. No preview was produced; retry with a smaller brief or contact support.";
    send({ type: "error", error: publicError });
  } finally {
    if (!res.writableEnded) res.end();
  }
}
