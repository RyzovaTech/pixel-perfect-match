import type { IncomingMessage, ServerResponse } from "node:http";
import { getStudioOrder, safeOrder, secureEqual, studioDbReady, tokenDigest } from "./_studio-db";
import { customerEngineReady, customerReceiptReady, isCustomerEligible } from "./_studio-customer";

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); res.statusCode = 405; return res.end(); }
  if (!studioDbReady()) { res.statusCode = 503; return res.end(JSON.stringify({ error: "Order tracking is not configured yet." })); }
  try {
    const chunks: Buffer[] = []; let size = 0;
    for await (const chunk of req) {
      const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += b.length; if (size > 4096) throw new Error("Too large");
      chunks.push(b);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { id?: string; token?: string };
    const id = typeof body.id === "string" ? body.id : "";
    const token = typeof body.token === "string" ? body.token : "";
    if (!/^[a-f0-9]{64}$/.test(token)) { res.statusCode = 403; return res.end(JSON.stringify({ error: "Invalid order access." })); }
    const order = await getStudioOrder(id);
    if (!order || !secureEqual(order.customer_token_hash, tokenDigest(token))) {
      res.statusCode = 404; return res.end(JSON.stringify({ error: "Order not found." }));
    }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({
      ok: true, order: safeOrder(order),
      checkoutAvailable: Boolean(
        process.env.STUDIO_PAYHERE_ENABLED === "true" && process.env.PAYHERE_MERCHANT_ID &&
        process.env.PAYHERE_MERCHANT_SECRET && process.env.STUDIO_SUPABASE_SERVICE_KEY
      ),
      // Starting new AI work requires all payment/model flags. Existing receipts
      // can still be reviewed and delivered after an AI key is disabled.
      customerGenerationAvailable: isCustomerEligible(order) && (
        (customerEngineReady() && ["deposit_paid", "building"].includes(order.status)) ||
        (customerReceiptReady() && ["preview_ready", "final_pending", "paid", "delivered"].includes(order.status))
      ),
    }));
  } catch {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: "Order unavailable. Contact support@ryzova.com." }));
  }
}
