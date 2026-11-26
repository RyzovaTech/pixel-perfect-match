import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { getStudioOrder, recordStudioPayment, secureEqual, studioDbReady, updateStudioOrder } from "./_studio-db";
import { finalBalanceCents } from "./_studio-final";
import { isCustomerEligible } from "./_studio-customer";

type Request = IncomingMessage & { body?: unknown };
function md5(s: string) { return createHash("md5").update(s).digest("hex").toUpperCase(); }
async function params(req: Request): Promise<URLSearchParams> {
  if (req.body && typeof req.body === "object") {
    const p = new URLSearchParams();
    for (const [k,v] of Object.entries(req.body as Record<string, unknown>)) {
      if (typeof v === "string") p.set(k,v);
    }
    return p;
  }
  const chunks: Buffer[] = []; let total = 0;
  for await (const chunk of req) {
    const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += b.length;
    if (total > 16_000) throw new Error("Notification too large");
    chunks.push(b);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}
export default async function handler(req: Request, res: ServerResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "text/plain");
  if (req.method !== "POST") { res.statusCode = 405; return res.end("Method not allowed"); }
  if (!studioDbReady() || process.env.STUDIO_PAYHERE_ENABLED !== "true" ||
      !process.env.PAYHERE_MERCHANT_ID || !process.env.PAYHERE_MERCHANT_SECRET) {
    res.statusCode = 503; return res.end("Unavailable");
  }
  try {
    const form = await params(req);
    const merchantId = form.get("merchant_id") || "";
    const orderId = form.get("order_id") || "";
    const paymentId = form.get("payment_id") || "";
    const amount = form.get("payhere_amount") || "";
    const currency = form.get("payhere_currency") || "";
    const status = form.get("status_code") || "";
    const signature = form.get("md5sig") || "";
    const secret = process.env.PAYHERE_MERCHANT_SECRET!;
    const expected = md5(merchantId + orderId + amount + currency + status + md5(secret));
    if (merchantId !== process.env.PAYHERE_MERCHANT_ID ||
        !/^[A-F0-9]{32}$/i.test(signature) || !secureEqual(signature.toUpperCase(), expected)) {
      res.statusCode = 403; return res.end("Invalid signature");
    }
    if (!/^studio-[a-f0-9-]{36}-(deposit|final)$/i.test(orderId) ||
        !/^[0-9]+\.[0-9]{2}$/.test(amount) || !paymentId || paymentId.length > 120) {
      res.statusCode = 400; return res.end("Invalid notification");
    }
    if (status !== "2") {
      // Never set paid for canceled, pending, failed or charged-back events.
      res.statusCode = 200; return res.end("Acknowledged");
    }
    const stage: "deposit" | "final" = orderId.endsWith("-final") ? "final" : "deposit";
    const id = orderId.slice("studio-".length, stage === "final" ? -"-final".length : -"-deposit".length);
    const order = await getStudioOrder(id);
    if (!order) { res.statusCode = 404; return res.end("Unknown order"); }
    const [whole, fraction] = amount.split(".");
    const cents = Number(whole) * 100 + Number(fraction);
    let expectedAmount: number;
    try { expectedAmount = stage === "final" ? finalBalanceCents(order) : order.deposit_cents!; }
    catch { res.statusCode = 409; return res.end("Invalid quote balance"); }
    if (!Number.isSafeInteger(cents) || expectedAmount !== cents ||
        order.quote_currency !== currency) {
      res.statusCode = 400; return res.end("Amount mismatch");
    }
    if (stage === "deposit") {
      // Signed duplicate gateway notifications are expected even after work has begun.
      if (order.payhere_payment_id === paymentId && [
        "deposit_paid", "building", "needs_review", "preview_ready", "final_pending", "paid", "delivered",
      ].includes(order.status)) {
        res.statusCode = 200; return res.end("Already verified");
      }
      if (order.status !== "deposit_pending") {
        res.statusCode = 409; return res.end("Order not awaiting deposit");
      }
      const changed = await updateStudioOrder(order.id, "deposit_pending", {
        status: "deposit_paid", deposit_paid_at: new Date().toISOString(), payhere_payment_id: paymentId,
      });
      if (!changed) { res.statusCode = 409; return res.end("Order changed"); }
      try {
        await recordStudioPayment(changed, paymentId, cents, currency, "deposit");
      } catch (error) {
        console.error("Studio advance receipt audit failed", error);
      }
    } else {
      if (["paid", "delivered"].includes(order.status)) {
        res.statusCode = 200; return res.end("Already settled");
      }
      if (order.status !== "final_pending" || !isCustomerEligible(order)) {
        res.statusCode = 409; return res.end("Order not awaiting final settlement");
      }
      const changed = await updateStudioOrder(order.id, "final_pending", {
        status: "paid",
      });
      if (!changed) { res.statusCode = 409; return res.end("Order changed"); }
      try {
        await recordStudioPayment(changed, paymentId, cents, currency, "final");
      } catch (error) {
        console.error("Studio final receipt audit failed", error);
      }
    }
    res.statusCode = 200;
    return res.end("Verified");
  } catch (error) {
    console.error("Studio PayHere notification processing error", error);
    res.statusCode = 502; return res.end("Processing error");
  }
}
