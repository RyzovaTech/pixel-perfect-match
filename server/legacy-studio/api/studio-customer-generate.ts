import type { IncomingMessage, ServerResponse } from "node:http";
import { readStudioJson, studioReply } from "./_studio-lab-access";
import { buildStudioSite } from "./_studio-engine";
import {
  authenticatedCustomerOrder, customerBuildInput, customerEngineReady,
  isCustomerEligible, sealCustomerArtifact,
} from "./_studio-customer";
import { updateStudioOrder } from "./_studio-db";

type Request = IncomingMessage & { body?: unknown };
type Stage = "brief" | "plan" | "generate" | "validate" | "preview";
type ProgressEvent = { type: "progress"; stage: Stage; status: "active" | "complete"; detail: string };

export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return studioReply(res, 405, { error: "POST required." });
  }
  if (!customerEngineReady()) {
    return studioReply(res, 503, { error: "Customer generation is not enabled." });
  }
  // Protect the customer's private capability token from cross-origin request forgery.
  const origin = req.headers.origin;
  if (!origin || !req.headers.host || origin !== "https://" + req.headers.host) {
    return studioReply(res, 403, { error: "Invalid request origin." });
  }

  let order;
  let input;
  try {
    const data = await readStudioJson(req, 4_096) as Record<string, unknown>;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return studioReply(res, 400, { error: "Invalid request." });
    }
    order = await authenticatedCustomerOrder(data.id, data.token);
    if (!order) return studioReply(res, 404, { error: "Order not found." });
    if (order.status !== "deposit_paid" || !isCustomerEligible(order)) {
      return studioReply(res, 409, {
        error: "A verified advance and an eligible website package are required before generation.",
      });
    }
    input = customerBuildInput(order);
  } catch {
    return studioReply(res, 422, { error: "This project requires a manual brief review. Contact support@ryzova.com." });
  }

  // Atomic compare-and-set prevents duplicate starts, races and repeated AI charges.
  const claimed = await updateStudioOrder(order.id, "deposit_paid", { status: "building" });
  if (!claimed) return studioReply(res, 409, { error: "Another generation has already started." });

  res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.statusCode = 200;
  res.flushHeaders?.();

  let closed = false;
  res.on("close", () => { closed = true; });
  const send = (event: unknown) => {
    if (!closed && !res.writableEnded) res.write(JSON.stringify(event) + "\n");
  };
  const tick = (stage: Stage, status: "active" | "complete", detail: string) =>
    send({ type: "progress", stage, status, detail } satisfies ProgressEvent);

  tick("brief", "complete", "Payment-verified project brief and package checked.");
  tick("plan", "active", "Preparing your AI website blueprint…");
  const progress = (stage: "plan" | "generate" | "validate") => {
    if (stage === "plan") {
      tick("plan", "complete", "Website blueprint prepared.");
      tick("generate", "active", "Creating website pages…");
    } else if (stage === "generate") {
      tick("generate", "complete", "Generated website files are ready.");
      tick("validate", "active", "Checking static page integrity…");
    } else {
      tick("validate", "complete", "Static checks passed; full application tests were not run.");
      tick("preview", "active", "Preparing your protected visual preview…");
    }
  };

  try {
    const artifact = await buildStudioSite(input, progress);
    if (artifact.mode !== "ai_blueprint" || !artifact.validation.every((check) => check.passed)) {
      throw new Error("AI generation or validation was not completed.");
    }
    // Source is AES-GCM sealed before returning to the customer's browser.
    // Never deliver the source files or plaintext HTML in this response.
    const previewToken = sealCustomerArtifact(order, artifact);
    const completed = await updateStudioOrder(order.id, "building", {
      status: "preview_ready",
    });
    if (!completed) throw new Error("The order changed while generating.");
    send({
      type: "complete",
      artifact: {
        kind: "protected_visual_preview", packageId: artifact.packageId,
        mode: artifact.mode,
        pages: artifact.files.filter((file) => file.name.endsWith(".html")).map((file) => file.name),
        previewToken,
        note: "Watermarked design concept, not executable website source.",
      },
    });
  } catch {
    // Fail closed: do NOT allow repeated paid AI calls without a staff review.
    // "needs_review" is an existing allowed database status; no new table is added.
    await updateStudioOrder(order.id, "building", { status: "needs_review" }).catch(() => {});
    send({ type: "error", error: "Generation needs manual review. You will not be charged again. Contact support@ryzova.com." });
  } finally {
    if (!res.writableEnded) res.end();
  }
}
