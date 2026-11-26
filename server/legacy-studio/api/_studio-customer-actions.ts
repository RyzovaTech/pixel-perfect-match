import type { ServerResponse } from "node:http";
import {
  authenticatedCustomerOrder, customerPaymentsReady, isCustomerEligible,
} from "./_studio-customer";
import { eligibleForAutomaticDelivery, finalBalanceCents, receiptForFinalPayment } from "./_studio-final";
import { studioDbReady, updateStudioOrder } from "./_studio-db";
import { makeStudioDeliveryDraft } from "./_studio-delivery-draft";
import { zipStudioFiles } from "../src/lib/studio-zip";
import { studioReply } from "./_studio-lab-access";

/**
 * Authenticated sub-actions for the EXISTING preview function.
 * No extra Vercel serverless routes (Hobby function-count limit).
 */
export async function approveCustomerPreview(body: Record<string, unknown>, res: ServerResponse) {
  if (!customerPaymentsReady()) return studioReply(res, 503, { error: "Final payment is not enabled." });
  if (body.confirmed !== true) {
    return studioReply(res, 400, { error: "Review and accept the preview concept before continuing." });
  }
  try {
    const order = await authenticatedCustomerOrder(body.id, body.token);
    if (!order || !isCustomerEligible(order)) return studioReply(res, 404, { error: "Order not found." });
    if (order.status !== "preview_ready") {
      return studioReply(res, 409, { error: "This order is not awaiting preview approval." });
    }
    receiptForFinalPayment(order, body.previewToken);
    const balance = finalBalanceCents(order);
    const changed = await updateStudioOrder(order.id, "preview_ready", { status: "final_pending" });
    if (!changed) return studioReply(res, 409, { error: "Order changed. Refresh your order." });
    return studioReply(res, 200, {
      ok: true, status: "final_pending", finalBalanceCents: balance,
      message: "Preview concept accepted. Verified final checkout is now available.",
    });
  } catch {
    return studioReply(res, 422, {
      error: "Private preview receipt unavailable or expired. No final payment is due. Contact support@ryzova.com.",
    });
  }
}

export async function downloadCustomerSource(body: Record<string, unknown>, res: ServerResponse) {
  if (!studioDbReady()) return studioReply(res, 503, { error: "Source delivery is unavailable." });
  try {
    const order = await authenticatedCustomerOrder(body.id, body.token);
    if (!order || !isCustomerEligible(order)) return studioReply(res, 404, { error: "Order not found." });
    if (!eligibleForAutomaticDelivery(order)) {
      return studioReply(res, 409, {
        error: "Source remains locked until a signed gateway notification verifies final payment.",
      });
    }
    const artifact = receiptForFinalPayment(order, body.previewToken);
    // Independent server-side inventory, secrets and filename validation.
    const manifest = makeStudioDeliveryDraft({
      packageId: order.selected_offer, artifactKind: artifact.kind,
      files: artifact.files, staffPreviewReviewed: true,
      target: { provider: "", repositoryUrl: "", proposedBranch: "" },
    });
    if (manifest.files.length !== artifact.files.length || manifest.totalBytes <= 0) {
      throw new Error("Incomplete bundle inventory.");
    }
    const zip = zipStudioFiles(artifact.files);
    const bytes = Buffer.from(await zip.arrayBuffer());
    if (!bytes.length || bytes.length > 500_000) {
      throw new Error("The ZIP exceeds the permitted size.");
    }
    if (order.status === "paid") {
      // Minimize retention of the original brief once the verified ZIP handover
      // is authorized. Payment/quote metadata remain for accounting and disputes.
      const completed = await updateStudioOrder(order.id, "paid", {
        status: "delivered", brief: {},
      });
      if (!completed) {
        const updated = await authenticatedCustomerOrder(body.id, body.token);
        if (!updated || updated.status !== "delivered") {
          return studioReply(res, 409, { error: "Order changed. Please refresh." });
        }
      }
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", "attachment; filename=\"ryzova-studio-source.zip\"");
    res.setHeader("Content-Length", String(bytes.length));
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    return res.end(bytes);
  } catch {
    return studioReply(res, 422, {
      error: "The sealed source receipt is unavailable or needs staff review. No extra payment is required. Contact support@ryzova.com.",
    });
  }
}
