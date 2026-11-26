import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { getStudioOrder, updateStudioOrder, studioDbReady, studioToken } from "./_studio-db";

type Request = IncomingMessage & { body?: unknown };
function reply(res: ServerResponse, status: number, body: unknown) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.statusCode = status;
  return res.end(JSON.stringify(body));
}
async function readBody(req: Request) {
  if (req.body) return req.body;
  const chunks: Buffer[] = []; let size = 0;
  for await (const part of req) {
    const b = Buffer.isBuffer(part) ? part : Buffer.from(part); size += b.length;
    if (size > 32_000) throw new Error("Invalid body");
    chunks.push(b);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
/** Internal quoting endpoint. Requires an independent admin secret; never expose it to clients. */
export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== "POST") return reply(res, 405, { error: "POST required." });
  const secret = process.env.STUDIO_ADMIN_QUOTE_SECRET || "";
  const incoming = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!secret || secret.length < 32 || incoming.length !== secret.length ||
      !timingSafeEqual(Buffer.from(incoming), Buffer.from(secret))) return reply(res, 403, { error: "Forbidden." });
  if (!studioDbReady()) return reply(res, 503, { error: "Storage not configured." });
  try {
    const body = await readBody(req) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    const cents = typeof body.totalCents === "number" ? body.totalCents : Number.NaN;
    const currency = body.currency;
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const expiresAt = typeof body.expiresAt === "string" ? body.expiresAt : "";
    if (!Number.isSafeInteger(cents) || cents < 100 || cents > 100_000_000 ||
        !["LKR", "USD"].includes(String(currency)) || description.length < 10 || description.length > 2000 ||
        !expiresAt || Number.isNaN(Date.parse(expiresAt)) || Date.parse(expiresAt) < Date.now()) {
      return reply(res, 400, { error: "Invalid quotation." });
    }
    const previous = await getStudioOrder(id);
    if (!previous || previous.status !== "pending_review") return reply(res, 409, { error: "Order not awaiting a quote." });
    const changed = await updateStudioOrder(id, "pending_review", {
      quote_total_cents: cents, quote_currency: currency,
      quote_description: description, quote_expires_at: expiresAt,
      quoted_at: new Date().toISOString(), status: "quoted",
    });
    if (!changed) return reply(res, 409, { error: "Order updated elsewhere." });
    let notification = "not_configured";
    if (process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL) {
      try {
        const privateUrl = "https://www.ryzova.com/studio/order?id=" +
          encodeURIComponent(changed.id) + "#token=" + studioToken(changed.submission_key);
        const escaped = description.replace(/[&<>"']/g, char =>
          ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char] || char);
        const result = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + process.env.RESEND_API_KEY,
            "Content-Type": "application/json",
            "Idempotency-Key": "studio-quoted/" + changed.id,
          },
          body: JSON.stringify({
            from: process.env.RESEND_FROM_EMAIL, to: [changed.customer_email],
            subject: "Your Ryzova Studio quotation is ready",
            html: "<p>We've reviewed your Studio request.</p><p>" + escaped.replace(/\n/g, "<br>") +
              "</p><p><strong>View your private quotation:</strong> <a href=\"" +
              privateUrl + "\">View Studio order</a></p><p>You can review your quote on your private order page. Ryzova only accepts a deposit through its verified checkout when available. Questions? support@ryzova.com</p>",
          }),
        });
        if (!result.ok) throw new Error("Resend rejected quote notification");
        notification = "sent";
      } catch (emailError) {
        console.error("Studio quote notification failed", emailError);
        notification = "failed";
      }
    }
    return reply(res, 200, { ok: true, id: changed.id, status: changed.status,
      depositCents: changed.deposit_cents, notification });
  } catch {
    return reply(res, 502, { error: "Could not save quote." });
  }
}
