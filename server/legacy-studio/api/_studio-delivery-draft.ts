import { createHash } from "node:crypto";
import { getStudioOffer } from "../src/lib/studio-offers";
import { parseStudioDeliveryTarget } from "../src/lib/studio-delivery-target";
import type { StudioDeliveryTarget } from "../src/lib/studio-delivery-target";

type StudioSourceFile = { name: string; content: string };
export type StudioDeliveryDraftInput = {
  packageId: string;
  artifactKind: "static_website" | "fix_proposal";
  files: StudioSourceFile[];
  target: unknown;
  staffPreviewReviewed: boolean;
};

type StudioHashedFile = { name: string; sha256: string; bytes: number };

/** Immutable, untrusted artifact inventory only. Not an execution or release authorization. */
export type StudioDeliveryDraft = {
  schemaVersion: "ryzova.studio.delivery-draft.v1";
  status: "not_authorized_for_delivery";
  createdAt: string;
  package: { id: string; name: string; startingPriceUsd: number | null };
  kind: StudioDeliveryDraftInput["artifactKind"];
  files: StudioHashedFile[];
  bundleSha256: string;
  totalBytes: number;
  target: StudioDeliveryTarget;
  staffPreviewReviewed: boolean;
  gates: {
    customerPreviewApproved: false;
    finalPaymentVerified: false;
    repositoryAccessGranted: false;
    codeExecutionVerified: false;
    deliveryAuthorized: false;
  };
  nextSteps: string[];
};

const pathRegex = /^[A-Za-z0-9_][A-Za-z0-9_.\/-]{0,159}$/;
const secretPatterns = [
  /gh[pousr]_[A-Za-z0-9_]{20,}/i,
  /github_pat_[A-Za-z0-9_]{20,}/i,
  /glpat-[A-Za-z0-9_-]{18,}/i,
  /sk-[A-Za-z0-9_-]{20,}/i,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");

function acceptablePath(path: string) {
  if (!pathRegex.test(path) || path.includes("..") || path.includes("//") ||
      path.endsWith("/") || path.startsWith("/")) return false;
  const parts = path.split("/");
  if (parts.some((part) => part === "." || part === ".." || part.startsWith("."))) return false;
  if (parts.some((part) => ["node_modules", "dist", ".git", ".env"].includes(part.toLowerCase()))) return false;
  if (/\.(?:pem|p12|pfx|key)$/i.test(path)) return false;
  return true;
}

function verifyFiles(files: unknown): { inventory: StudioHashedFile[]; totalBytes: number } {
  if (!Array.isArray(files) || files.length < 1 || files.length > 16) {
    throw new Error("Provide between 1 and 16 source files.");
  }
  const names = new Set<string>();
  let totalBytes = 0;
  const inventory: StudioHashedFile[] = [];
  for (const raw of files) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid source file.");
    const file = raw as Record<string, unknown>;
    if (typeof file.name !== "string" || typeof file.content !== "string") throw new Error("Invalid source file.");
    const name = file.name;
    const content = file.content;
    if (!acceptablePath(name) || names.has(name.toLowerCase())) throw new Error("Unsafe or duplicate source file path.");
    names.add(name.toLowerCase());
    const bytes = Buffer.byteLength(content, "utf8");
    if (!bytes || bytes > 125_000) throw new Error("Source file exceeds the pilot size limit.");
    totalBytes += bytes;
    if (totalBytes > 400_000) throw new Error("Source bundle exceeds the 400 KB pilot limit.");
    if (secretPatterns.some((pattern) => pattern.test(content))) {
      throw new Error("Potential credentials found. Remove secrets before preparing a delivery draft.");
    }
    inventory.push({ name, sha256: sha256(content), bytes });
  }
  inventory.sort((a, b) => a.name.localeCompare(b.name));
  return { inventory, totalBytes };
}

export function makeStudioDeliveryDraft(input: unknown): StudioDeliveryDraft {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid handover request.");
  const raw = input as Record<string, unknown>;
  const offer = getStudioOffer(raw.packageId);
  if (!offer) throw new Error("Unknown Studio package.");
  if (raw.artifactKind !== "static_website" && raw.artifactKind !== "fix_proposal") {
    throw new Error("Invalid artifact type.");
  }
  if ((raw.artifactKind === "static_website" && offer.track !== "build") ||
      (raw.artifactKind === "fix_proposal" && offer.track !== "fix")) {
    throw new Error("Package and artifact type do not match.");
  }
  const { inventory, totalBytes } = verifyFiles(raw.files);
  if (raw.artifactKind === "static_website" &&
      !inventory.some((item) => item.name === "index.html")) {
    throw new Error("Website draft must include index.html.");
  }
  const target = parseStudioDeliveryTarget(raw.target);
  const hashInput = JSON.stringify(inventory.map((item) => [item.name, item.sha256, item.bytes]));
  const bundleSha256 = sha256(hashInput);
  const reviewed = raw.staffPreviewReviewed === true;

  return {
    schemaVersion: "ryzova.studio.delivery-draft.v1",
    status: "not_authorized_for_delivery",
    createdAt: new Date().toISOString(),
    package: { id: offer.id, name: offer.name, startingPriceUsd: offer.startingUsd },
    kind: raw.artifactKind,
    files: inventory,
    bundleSha256,
    totalBytes,
    target,
    staffPreviewReviewed: reviewed,
    gates: {
      customerPreviewApproved: false,
      finalPaymentVerified: false,
      repositoryAccessGranted: false,
      codeExecutionVerified: false,
      deliveryAuthorized: false,
    },
    nextSteps: [
      reviewed ? "Staff preview reviewed; independent customer approval still required." : "Review the preview or code diff.",
      "Obtain signed customer approval for the exact version/hash.",
      "Verify the final payment through an independent server-side gateway callback.",
      ...(target.mode === "proposed_pull_request"
        ? ["Obtain narrowly scoped Git provider authorization and verify repository permissions.", "Create a NEW branch and propose a PR for customer approval."]
        : ["Arrange an expiring, authenticated customer ZIP delivery link."]),
      "Run isolated build/tests and review for secrets before releasing source.",
      "Provide recovery/refund and support options for failures.",
    ],
  };
}
