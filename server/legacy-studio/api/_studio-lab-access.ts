import { createHash, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

export type StudioApiRequest = IncomingMessage & { body?: unknown };
const MAX_BODY_BYTES = 450_000;

export function studioReply(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

/** Lab-only staff access. Does not prove a customer paid, approved, or authorized Git operations. */
export function requireStudioLabAccess(req: StudioApiRequest, res: ServerResponse): boolean {
  const configured = process.env.STUDIO_LAB_SECRET || "";
  if (configured.length < 32) {
    studioReply(res, 503, { error: "Studio engineering lab is not configured." });
    return false;
  }
  const provided = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!provided || provided.length > 256) {
    studioReply(res, 403, { error: "Studio staff access is required." });
    return false;
  }
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(configured).digest();
  if (!timingSafeEqual(a, b)) {
    studioReply(res, 403, { error: "Studio staff access is required." });
    return false;
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      const url = new URL(origin);
      const forwardedHost = req.headers["x-forwarded-host"];
      const host = typeof forwardedHost === "string" ? forwardedHost : req.headers.host;
      if (url.protocol !== "https:" || !host || url.host !== host) {
        studioReply(res, 403, { error: "Invalid request origin." });
        return false;
      }
    } catch {
      studioReply(res, 403, { error: "Invalid request origin." });
      return false;
    }
  }
  return true;
}

export async function readStudioJson(req: StudioApiRequest, maxBytes = MAX_BODY_BYTES): Promise<unknown> {
  if (!(req.headers["content-type"] || "").includes("application/json")) {
    throw new Error("Expected JSON request.");
  }
  if (req.body !== undefined) {
    const encoded = Buffer.from(JSON.stringify(req.body));
    if (encoded.length > maxBytes) throw new Error("Request too large.");
    return req.body;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += part.length;
    if (size > maxBytes) throw new Error("Request too large.");
    chunks.push(part);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
