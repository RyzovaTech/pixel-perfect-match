import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { buildStudioSite, normalizeStudioBuild } from "./_studio-engine";
import { proposeStudioFix } from "./_studio-fix";

type Request = IncomingMessage & { body?: unknown };
const MAX_REQUEST_BYTES = 22_000;

function reply(res: ServerResponse, status: number, data: unknown) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.statusCode = status;
  res.end(JSON.stringify(data));
}

function secretEqual(a: string, b: string) {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

async function bodyOf(req: Request) {
  if (req.body) {
    if (JSON.stringify(req.body).length > MAX_REQUEST_BYTES) throw new Error("Request exceeds the 22 KB limit.");
    return req.body;
  }
  const parts: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > MAX_REQUEST_BYTES) throw new Error("Request exceeds the 22 KB limit.");
    parts.push(buffer);
  }
  return JSON.parse(Buffer.concat(parts).toString("utf8")) as unknown;
}

/** Staff-only, in-memory test runner. No payment, workspace, repo write or production deployment. */
export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return reply(res, 405, { error: "Method not allowed." });
  }
  const configured = process.env.STUDIO_LAB_SECRET || "";
  if (configured.length < 32) {
    return reply(res, 503, { error: "Studio engineering lab has not been activated." });
  }
  const provided = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!provided || !secretEqual(provided, configured)) {
    return reply(res, 403, { error: "Studio staff access is required." });
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (!req.headers.host || new URL(origin).host !== req.headers.host) {
        return reply(res, 403, { error: "Invalid request origin." });
      }
    } catch {
      return reply(res, 403, { error: "Invalid request origin." });
    }
  }
  if (!(req.headers["content-type"] || "").includes("application/json")) {
    return reply(res, 415, { error: "Expected JSON request." });
  }

  try {
    const request = await bodyOf(req) as Record<string, unknown>;
    if (!request || typeof request !== "object") throw new Error("Invalid request.");
    if (request.mode === "build") {
      const input = normalizeStudioBuild(request.input);
      const artifact = await buildStudioSite(input);
      return reply(res, 200, { ok: true, artifact });
    }
    if (request.mode === "fix") {
      const artifact = await proposeStudioFix(request.input);
      return reply(res, 200, { ok: true, artifact });
    }
    return reply(res, 400, { error: "Choose a supported build or fix request." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Studio engine failed.";
    // No model API keys, code, brief contents or private tokens are logged.
    if (message.includes("provider") || message.includes("model")) {
      return reply(res, 502, { error: message });
    }
    if (error instanceof SyntaxError) return reply(res, 400, { error: "Malformed JSON request." });
    return reply(res, 422, { error: message.slice(0, 200) });
  }
}
