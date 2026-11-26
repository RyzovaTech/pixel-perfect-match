import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { getStudioOrder, secureEqual, studioDbReady, tokenDigest, updateStudioOrder } from "./_studio-db";
import { customerPaymentsReady, isCustomerEligible } from "./_studio-customer";
import { finalBalanceCents, receiptForFinalPayment } from "./_studio-final";

type Request = IncomingMessage & { body?: unknown };
function json(res: ServerResponse, status: number, value: unknown) {
  res.statusCode = status; res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store"); res.end(JSON.stringify(value));
}
async function getBody(req: Request) {
  if (req.body) return req.body;
  const chunks: Buffer[] = []; let size = 0;
  for await (const part of req) {
    const b = Buffer.isBuffer(part) ? part : Buffer.from(part);
    size += b.length; if (size > 950_000) throw new Error("Too large");
    chunks.push(b);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
const md5 = (data: string) => createHash("md5").update(data).digest("hex").toUpperCase();
const checkoutEnabled = () => process.env.STUDIO_PAYHERE_ENABLED === "true" &&
  !!process.env.PAYHERE_MERCHANT_ID && !!process.env.PAYHERE_MERCHANT_SECRET && studioDbReady();

export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== "POST") return json(res, 405, { error: "POST required." });
  if (!checkoutEnabled()) return json(res, 503, { error: "Studio advance payments are not available yet." });
  const origin = req.headers.origin;
  if (!origin || origin !== "https://www.ryzova.com") return json(res, 403, { error: "Invalid origin." });
  try {
    const body = await getBody(req) as Record<string, unknown>;
    const id = String(body.id || ""), token = String(body.token || "");
    const stage = body.stage === "final" ? "final" : "deposit";
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const city = String(body.city || "").trim();
    const country = String(body.country || "").trim();
    if (!/^[a-f0-9]{64}$/.test(token) || !/^\+?[0-9\s()-]{7,25}$/.test(phone) ||
        !address || address.length > 200 || !city || city.length > 100 ||
        !/^[A-Za-z ]{2,80}$/.test(country)) return json(res, 400, { error: "Please check your payment details." });
    const order = await getStudioOrder(id);
    if (!order || !secureEqual(order.customer_token_hash, tokenDigest(token))) return json(res, 404, { error: "Order not found." });
    if (stage === "final") {
      if (!customerPaymentsReady() || !isCustomerEligible(order) || order.status !== "final_pending") {
        return json(res, 409, { error: "A verified advance and approved preview are required." });
      }
      try {
        finalBalanceCents(order);
        receiptForFinalPayment(order, body.previewToken);
      } catch {
        return json(res, 409, {
          error: "The approved encrypted preview receipt is unavailable or expired. Final checkout remains locked. Contact Studio support.",
        });
      }
    } else if (!["quoted", "deposit_pending"].includes(order.status) ||
        !order.deposit_cents || !order.quote_total_cents ||
        !order.quote_expires_at || new Date(order.quote_expires_at).getTime() <= Date.now()) {
      return json(res, 409, { error: "This quotation is no longer available for checkout." });
    }

    const updated = stage === "deposit" && order.status === "quoted"
      ? await updateStudioOrder(id, "quoted", { status: "deposit_pending" }) : order;
    if (!updated) return json(res, 409, { error: "Order was updated. Refresh and try again." });

    const merchantId = process.env.PAYHERE_MERCHANT_ID!;
    const secret = process.env.PAYHERE_MERCHANT_SECRET!;
    const orderId = "studio-" + order.id + "-" + stage;
    const amountCents = stage === "final" ? finalBalanceCents(order) : order.deposit_cents!;
    const amount = (amountCents / 100).toFixed(2);
    const currency = order.quote_currency;
    const fullNameParts = order.customer_name.trim().split(/\s+/);
    const firstName = fullNameParts[0] || "Customer";
    const lastName = fullNameParts.slice(1).join(" ") || firstName;
    const fields = {
      merchant_id: merchantId, return_url: "https://www.ryzova.com/studio/order?id=" + encodeURIComponent(id),
      cancel_url: "https://www.ryzova.com/studio/order?id=" + encodeURIComponent(id),
      notify_url: "https://www.ryzova.com/api/studio-payhere-notify",
      order_id: orderId, items: stage === "final"
        ? "Ryzova Studio final approved balance" : "Ryzova Studio 50% advance",
      currency, amount,
      first_name: firstName.slice(0, 100), last_name: lastName.slice(0, 100),
      email: order.customer_email, phone, address, city, country,
      hash: md5(merchantId + orderId + amount + currency + md5(secret)),
    };
    const sandbox = process.env.STUDIO_PAYHERE_MODE === "sandbox";
    return json(res, 200, { ok: true, gatewayUrl: sandbox
      ? "https://sandbox.payhere.lk/pay/checkout" : "https://www.payhere.lk/pay/checkout", fields });
  } catch {
    return json(res, 502, { error: "Checkout is temporarily unavailable." });
  }
}
