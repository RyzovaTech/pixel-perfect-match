import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const url = () => process.env.STUDIO_SUPABASE_URL || "";
const key = () => process.env.STUDIO_SUPABASE_SERVICE_KEY || "";
const linkSecret = () => process.env.STUDIO_ORDER_LINK_SECRET || "";

export const studioDbReady = () => Boolean(url() && key() && linkSecret());

export function studioToken(submissionKey: string) {
  if (!linkSecret()) throw new Error("Studio order links are not configured");
  return createHmac("sha256", linkSecret()).update("studio-customer-v1:" + submissionKey).digest("hex");
}
export function tokenDigest(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function secureEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
export type StudioOrder = {
  id: string; submission_key: string; brief_type: string; customer_name: string;
  customer_email: string; selected_offer: string; status: string;
  customer_token_hash: string; quote_total_cents: number | null;
  deposit_cents: number | null; quote_currency: "LKR" | "USD";
  quote_description: string | null; quote_expires_at: string | null;
  payhere_payment_id: string | null; created_at: string; updated_at?: string;
  brief?: Record<string, unknown> | null;
};
async function callTable(path: string, options: RequestInit = {}) {
  if (!studioDbReady()) throw new Error("Studio storage is not configured");
  const res = await fetch(url().replace(/\/$/, "") + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: key(),
      Authorization: "Bearer " + key(),
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    console.error("Studio DB request failed", res.status);
    throw new Error("Studio database operation failed");
  }
  const content = await res.text();
  return content ? JSON.parse(content) : null;
}
export async function createStudioOrder(input: {
  submissionKey: string; briefType: "project" | "problem"; fullName: string; email: string;
  selectedOffer: string; brief: Record<string, unknown>;
}) {
  const token = studioToken(input.submissionKey);
  const rows = await callTable("studio_orders?on_conflict=submission_key", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({
      submission_key: input.submissionKey, brief_type: input.briefType,
      customer_name: input.fullName, customer_email: input.email.toLowerCase(),
      selected_offer: input.selectedOffer, brief: input.brief,
      customer_token_hash: tokenDigest(token),
    }),
  }) as StudioOrder[];
  const existing = rows?.[0] || (await callTable(
    "studio_orders?submission_key=eq." + encodeURIComponent(input.submissionKey) + "&select=*",
  ))?.[0] as StudioOrder | undefined;
  if (!existing || !secureEqual(existing.customer_token_hash, tokenDigest(token)) ||
      existing.customer_email !== input.email.toLowerCase()) {
    throw new Error("Studio order conflict");
  }
  return { order: existing, token };
}
export async function getStudioOrder(id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;
  const rows = await callTable("studio_orders?id=eq." + encodeURIComponent(id) + "&select=*") as StudioOrder[];
  return rows?.[0] || null;
}
export async function updateStudioOrder(
  id: string, status: string, fields: Record<string, unknown>,
) {
  const rows = await callTable(
    "studio_orders?id=eq." + encodeURIComponent(id) +
    "&status=eq." + encodeURIComponent(status) + "&select=*",
    {
      method: "PATCH", headers: { Prefer: "return=representation" },
      body: JSON.stringify({ ...fields, updated_at: new Date().toISOString() }),
    },
  ) as StudioOrder[];
  return rows?.[0] || null;
}
export async function recordStudioPayment(
  order: StudioOrder, paymentId: string, amount: number, currency: string,
  stage: "deposit" | "final" = "deposit",
) {
  await callTable("studio_payment_events?on_conflict=gateway,payment_id,event_status", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({
      order_id: order.id, gateway: "payhere", payment_id: paymentId,
      event_status: stage === "deposit" ? "2" : "2-final", amount_cents: amount, currency,
    }),
  });
}
export function safeOrder(order: StudioOrder) {
  return {
    id: order.id, status: order.status, selectedOffer: order.selected_offer,
    quoteTotalCents: order.quote_total_cents, depositCents: order.deposit_cents,
    currency: order.quote_currency, quoteDescription: order.quote_description,
    quoteExpiresAt: order.quote_expires_at, createdAt: order.created_at,
  };
}
