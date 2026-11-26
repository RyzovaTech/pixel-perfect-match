import type { IncomingMessage, ServerResponse } from "node:http";
import { approveCustomerPreview, downloadCustomerSource } from "./_studio-customer-actions";
import { studioDbReady } from "./_studio-db";
import { readStudioJson, studioReply } from "./_studio-lab-access";
import {
  authenticatedCustomerOrder, customerReceiptReady, isCustomerEligible,
  unsealCustomerArtifact,
} from "./_studio-customer";

type Request = IncomingMessage & { body?: unknown };
const xml = (value: string) => value.replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c] || c);

function plain(value: unknown, limit: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
}
function rows(text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line.length + word.length + 1 > maxWidth && line) {
      lines.push(line);
      line = "";
    }
    line += (line ? " " : "") + word;
    if (lines.length >= maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines.slice(0, maxLines);
}
function svgLines(value: string, x: number, y: number, lineGap: number, size: number,
  fill: string, maxWidth: number, count: number) {
  return rows(value, maxWidth, count).map((line, index) =>
    `<text x="${x}" y="${y + index * lineGap}" font-size="${size}" fill="${fill}">${xml(line)}</text>`).join("");
}

function previewArtwork(artifact: { files: { name: string; content: string }[] }, page: string) {
  const source = artifact.files.find((file) => file.name === page)?.content || "";
  let plan: { projectName?: string; blueprint?: {
    headline?: string; subheading?: string; aboutText?: string;
    features?: { title?: string; description?: string }[];
  } } = {};
  try { plan = JSON.parse(artifact.files.find((file) => file.name === "studio-plan.json")?.content || "{}"); }
  catch { /* Fallback to headings from generated document. */ }
  const title = plain((source.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || plan.blueprint?.headline || plan.projectName), 135)
    .replace(/<[^>]*>/g, "");
  const subtitle = plain(plan.blueprint?.subheading || "A thoughtful new digital experience", 170);
  const brand = plain(plan.projectName || title || "Your project", 65);
  const subpage = page !== "index.html";
  const headline = subpage ? (title || page.replace(/\.html$/i, "")) : (plan.blueprint?.headline || title || brand);
  const text = subpage ? plain(plan.blueprint?.aboutText || subtitle, 230) : subtitle;
  const features = Array.isArray(plan.blueprint?.features)
    ? plan.blueprint.features.slice(0, 3) : [];
  const bg = (source.match(/--bg:\s*(#[0-9a-fA-F]{6})/)?.[1]) || "#f6fbf8";
  const ink = (source.match(/--ink:\s*(#[0-9a-fA-F]{6})/)?.[1]) || "#122d2a";
  const accent = (source.match(/--accent:\s*(#[0-9a-fA-F]{6})/)?.[1]) || "#087f60";
  const titleLines = svgLines(headline, 96, 235, 65, 56, ink, 35, 2);
  const subtitleLines = svgLines(text, 96, 368, 32, 24, ink, 71, 3);
  const cards = features.map((feature, i) => {
    const x = 96 + i * 346;
    return `<rect x="${x}" y="540" width="318" height="142" rx="18" fill="#ffffff" opacity=".82" stroke="${accent}" stroke-opacity=".24"/>
      <circle cx="${x + 28}" cy="570" r="8" fill="${accent}"/>
      ${svgLines(plain(feature.title, 55), x + 24, 607, 20, 18, ink, 25, 1)}
      ${svgLines(plain(feature.description, 125), x + 24, 638, 18, 13, ink, 41, 2)}`;
  }).join("");

  // Image contains *only* watermarked design copy, not the real HTML/CSS files.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="760" viewBox="0 0 1200 760" role="img" aria-label="Watermarked Ryzova design concept">
    <rect width="1200" height="760" fill="${bg}"/>
    <circle cx="1050" cy="140" r="320" fill="${accent}" opacity=".055"/>
    <rect x="48" y="42" width="1104" height="680" rx="26" fill="#ffffff" opacity=".45" stroke="${accent}" stroke-opacity=".12"/>
    <text x="96" y="112" font-size="21" font-weight="750" fill="${ink}">${xml(brand)}</text>
    <text x="970" y="110" font-size="15" fill="${ink}">Home</text>
    <text x="1034" y="110" font-size="15" fill="${ink}">Contact</text>
    <text x="96" y="178" font-size="15" letter-spacing="4" font-weight="700" fill="${accent}">WELCOME</text>
    <g font-family="Arial,Helvetica,sans-serif">
      <g font-weight="750">${titleLines}</g>
      ${subtitleLines}
      <rect x="96" y="455" width="196" height="56" rx="28" fill="${accent}"/>
      <text x="194" y="489" text-anchor="middle" font-size="16" font-weight="700" fill="white">Explore</text>
      ${cards}
      <g transform="rotate(-25 610 374)" opacity=".18">
        <text x="600" y="348" text-anchor="middle" font-size="64" font-weight="900" fill="${ink}">RYZOVA PREVIEW</text>
        <text x="600" y="410" text-anchor="middle" font-size="38" font-weight="800" fill="${ink}">NOT DELIVERED</text>
      </g>
    </g>
    <rect x="48" y="710" width="1104" height="34" rx="10" fill="${ink}" opacity=".86"/>
    <text x="600" y="732" text-anchor="middle" font-family="Arial,Helvetica,sans-serif"
      font-size="14" font-weight="700" fill="white">VISUAL DESIGN CONCEPT · NOT A PIXEL-PERFECT SITE SCREENSHOT · SOURCE CODE WITHHELD</text>
  </svg>`;
}

export default async function handler(req: Request, res: ServerResponse) {
  if (req.method !== "POST") return studioReply(res, 405, { error: "POST required." });
  if (!studioDbReady()) return studioReply(res, 503, { error: "Studio preview is not configured." });
  if (!req.headers.origin || !req.headers.host ||
      req.headers.origin !== "https://" + req.headers.host) {
    return studioReply(res, 403, { error: "Invalid origin." });
  }
  try {
    const body = await readStudioJson(req, 1_000_000) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return studioReply(res, 400, { error: "Invalid request." });
    }
    // The customer uses one protected API for preview, approval and paid delivery.
    // This avoids exceeding the Vercel Hobby serverless function count.
    if (body.action === "approve") return await approveCustomerPreview(body, res);
    if (body.action === "download") return await downloadCustomerSource(body, res);
    if (body.action !== undefined && body.action !== "preview") {
      return studioReply(res, 400, { error: "Unsupported preview action." });
    }
    if (!customerReceiptReady()) return studioReply(res, 503, { error: "Preview is not configured." });
    const order = await authenticatedCustomerOrder(body.id, body.token);
    if (!order || !isCustomerEligible(order)) {
      return studioReply(res, 404, { error: "Order unavailable." });
    }
    if (!["preview_ready", "final_pending", "paid", "delivered"].includes(order.status)) {
      return studioReply(res, 409, { error: "Preview is not ready yet." });
    }
    const artifact = unsealCustomerArtifact(order, body.previewToken);
    const page = typeof body.page === "string" ? body.page : "";
    if (!/^[A-Za-z0-9_.-]{1,80}\.html$/.test(page) ||
        !artifact.files.some((file) => file.name === page)) {
      return studioReply(res, 400, { error: "Invalid preview page." });
    }
    const image = previewArtwork(artifact, page);
    res.statusCode = 200;
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox; style-src 'none'");
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.end(image);
  } catch {
    return studioReply(res, 403, { error: "Preview token invalid or expired." });
  }
}
