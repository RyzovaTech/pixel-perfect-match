import { createHash } from "node:crypto";
import type { StudioOrder } from "./_studio-db";
import { unsealCustomerArtifact } from "./_studio-customer";

/** Existing order table supports final_pending / paid / delivered. No new artifact storage. */
export function finalBalanceCents(order: StudioOrder): number {
  const total = order.quote_total_cents;
  const advance = order.deposit_cents;
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(advance) ||
      total === null || advance === null || total < 100 ||
      advance <= 0 || advance >= total || advance !== Math.ceil(total / 2)) {
    throw new Error("Final balance cannot be verified.");
  }
  return total - advance;
}
export function receiptForFinalPayment(order: StudioOrder, previewToken: unknown) {
  if (typeof previewToken !== "string" || previewToken.length > 900_000) {
    throw new Error("Your private preview receipt is missing.");
  }
  const artifact = unsealCustomerArtifact(order, previewToken);
  if (artifact.mode !== "ai_blueprint" ||
      !artifact.validation.length || !artifact.validation.every(check => check.passed) ||
      !artifact.files.some(file => file.name === "index.html")) {
    throw new Error("This version cannot be delivered automatically. Contact Studio support.");
  }
  return artifact;
}
export function sha256PreviewToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
/** Order stage is persisted; source remains sealed in the customer's local receipt. */
export function eligibleForAutomaticDelivery(order: StudioOrder) {
  return (order.status === "paid" || order.status === "delivered") &&
    !!order.payhere_payment_id;
}
