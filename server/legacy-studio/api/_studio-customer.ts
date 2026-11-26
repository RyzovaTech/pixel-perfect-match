import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getStudioOffer } from "../src/lib/studio-offers";
import { normalizeStudioBuild, type StudioArtifact, type StudioBuildInput } from "./_studio-engine";
import { getStudioOrder, secureEqual, studioDbReady, tokenDigest, type StudioOrder } from "./_studio-db";

export const CUSTOMER_PREVIEW_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_TOKEN_LENGTH = 900_000;
const MAX_CIPHERTEXT = 600_000;
const FEATURE_FLAG = "STUDIO_CUSTOMER_GENERATION_ENABLED";

/** Preview/paid recovery must remain possible if AI generation is disabled later. */
export function customerReceiptReady() {
  return studioDbReady() && !!process.env.STUDIO_PREVIEW_SEAL_SECRET &&
    process.env.STUDIO_PREVIEW_SEAL_SECRET.length >= 32;
}
export function customerPaymentsReady() {
  return customerReceiptReady() && process.env.STUDIO_PAYHERE_ENABLED === "true" &&
    !!process.env.PAYHERE_MERCHANT_ID && !!process.env.PAYHERE_MERCHANT_SECRET;
}
export function customerEngineReady() {
  return process.env[FEATURE_FLAG] === "true" && customerPaymentsReady() &&
    Boolean(process.env.OPENAI_API_KEY && process.env.STUDIO_AI_MODEL);
}

export function isCustomerEligible(order: StudioOrder) {
  const offer = getStudioOffer(order.selected_offer);
  return order.brief_type === "project" && offer?.track === "build" &&
    offer.category === "websites" && Number.isInteger(order.deposit_cents) &&
    (order.deposit_cents || 0) > 0 && typeof order.payhere_payment_id === "string" &&
    order.payhere_payment_id.length > 0;
}

export function customerBuildInput(order: StudioOrder): StudioBuildInput {
  if (!isCustomerEligible(order)) throw new Error("This package needs manual engineering review.");
  const brief = order.brief;
  if (!brief || typeof brief !== "object") throw new Error("Original project brief is unavailable.");
  const details = typeof brief.studioDetails === "object" && brief.studioDetails !== null
    ? brief.studioDetails as Record<string, unknown> : {};
  const string = (value: unknown) => typeof value === "string" ? value : "";
  const style = Array.isArray(brief.stylePreferences) ? brief.stylePreferences[0] : "";
  return normalizeStudioBuild({
    offerId: order.selected_offer,
    projectName: brief.projectName,
    goal: brief.idea,
    audience: details.audience || brief.mainUsers,
    sections: details.sitePages || brief.features || "About, Services, Contact",
    suppliedContent: details.siteContent || brief.additional || "",
    primaryAction: details.primaryAction || "Get in touch",
    visualStyle: details.visualStyle || style || "Minimal & clean",
  });
}

export async function authenticatedCustomerOrder(id: unknown, token: unknown) {
  if (typeof id !== "string" || typeof token !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(id) || !/^[a-f0-9]{64}$/.test(token) ||
      !studioDbReady()) return null;
  const order = await getStudioOrder(id);
  if (!order || !secureEqual(order.customer_token_hash, tokenDigest(token))) return null;
  return order;
}

function sealingKey(): Buffer {
  const secret = process.env.STUDIO_PREVIEW_SEAL_SECRET;
  if (!secret || secret.length < 32) throw new Error("Preview sealing is not configured.");
  return createHash("sha256").update("ryzova-studio-customer-preview-v1:" + secret).digest();
}

type SealedPreviewPayload = {
  version: 1; orderId: string; offerId: string; issued: number;
  artifact: StudioArtifact;
};

/** Transports encrypted ephemeral source to the same customer's session. No extra DB/storage table. */
export function sealCustomerArtifact(order: StudioOrder, artifact: StudioArtifact): string {
  if (artifact.kind !== "static_website" || artifact.packageId !== order.selected_offer) {
    throw new Error("The generated artifact does not match the paid package.");
  }
  const payload: SealedPreviewPayload = {
    version: 1, orderId: order.id, offerId: order.selected_offer,
    issued: Date.now(), artifact,
  };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sealingKey(), iv);
  cipher.setAAD(Buffer.from(order.id));
  const plain = Buffer.from(JSON.stringify(payload), "utf8");
  if (plain.length > MAX_CIPHERTEXT) throw new Error("The generated bundle exceeds pilot limits.");
  const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
  return ["v1", iv.toString("base64url"), ciphertext.toString("base64url"),
    cipher.getAuthTag().toString("base64url")].join(".");
}

export function unsealCustomerArtifact(order: StudioOrder, sealed: unknown): StudioArtifact {
  if (typeof sealed !== "string" || sealed.length > MAX_TOKEN_LENGTH ||
      !/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{22}$/.test(sealed)) {
    throw new Error("Invalid preview session.");
  }
  const [, iv, ciphertext, tag] = sealed.split(".");
  const decipher = createDecipheriv("aes-256-gcm", sealingKey(), Buffer.from(iv, "base64url"));
  decipher.setAAD(Buffer.from(order.id));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  let data: SealedPreviewPayload;
  try {
    const decoded = Buffer.concat([
      decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final(),
    ]);
    if (decoded.length > MAX_CIPHERTEXT) throw new Error("Preview is too large.");
    data = JSON.parse(decoded.toString("utf8")) as SealedPreviewPayload;
  } catch {
    throw new Error("Preview session could not be verified.");
  }
  if (data.version !== 1 || data.orderId !== order.id || data.offerId !== order.selected_offer ||
      !Number.isFinite(data.issued) || data.issued > Date.now() + 60_000 ||
      // After a verified final settlement, the customer's sealed receipt remains
      // decryptable for source recovery; before settlement it expires in 24h.
      (Date.now() - data.issued > CUSTOMER_PREVIEW_TTL_MS &&
        order.status !== "paid" && order.status !== "delivered") ||
      data.artifact?.kind !== "static_website" || data.artifact.packageId !== order.selected_offer ||
      !Array.isArray(data.artifact.files)) {
    throw new Error("Preview session expired or does not match this order.");
  }
  return data.artifact;
}
