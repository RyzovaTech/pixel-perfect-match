import { createHash } from "node:crypto";

export const LIMITS = Object.freeze({
  maxFiles: 16, maxFileBytes: 125_000, maxBundleBytes: 400_000,
  maxJsChecks: 12, maxTestFiles: 4, maxCommands: 18,
  maxOutputChars: 2_400, sandboxTimeoutMs: 60_000, commandTimeoutMs: 9_000,
});
const allowedExtension = /\.(?:html|css|js|mjs|cjs|ts|tsx|jsx|json|md|txt|svg)$/i;
const safePath = /^[A-Za-z0-9_][A-Za-z0-9_.\/-]{0,159}$/;
const knownSecrets = [
  /gh[pousr]_[A-Za-z0-9_]{20,}/i, /github_pat_[A-Za-z0-9_]{20,}/i,
  /glpat-[A-Za-z0-9_-]{18,}/i, /sk-[A-Za-z0-9_-]{20,}/i,
  /AKIA[0-9A-Z]{16}/, /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

function validateName(name) {
  if (!safePath.test(name) || !allowedExtension.test(name) || name.includes("//") ||
    name.includes("..") || name.startsWith("/") || name.endsWith("/") ||
    name.includes("\\") || name.split("/").some((part) =>
    part.startsWith(".") || ["node_modules", "dist", "vendor"].includes(part))) {
    throw new Error("Unsafe or unsupported source path.");
  }
}
export function calculateBundleFingerprint(files) {
  const inventory = files.map((f) => ({
    name: f.name, sha256: sha256(Buffer.from(f.content, "utf8")),
    bytes: Buffer.byteLength(f.content, "utf8"),
  })).sort((a, b) => a.name.localeCompare(b.name));
  const bundleSha256 = sha256(JSON.stringify(inventory.map((f) =>
    [f.name, f.sha256, f.bytes])));
  return { inventory, bundleSha256 };
}

// Script is defined by Ryzova, never assembled from an untrusted brief.
const HTML_CHECK_SCRIPT = [
  'import {readFileSync,readdirSync} from "node:fs";',
  'import {join} from "node:path";',
  'const root=process.argv[1];',
  'const pages=readdirSync(root,{recursive:true}).filter(p=>p.endsWith(".html"));',
  'if(!pages.includes("index.html"))process.exit(2);',
  'for(const path of pages){',
  ' const html=readFileSync(join(root,path),"utf8");',
  ' const forbidden=/<script\\b|<iframe\\b|<form\\b|<object\\b|<embed\\b|<link\\b|\\bon\\w+\\s*=|(?:https?:)?\\/\\//i;',
  ' const valid=/<!doctype html>/i.test(html)&&/<html\\b/i.test(html)&&/<\\/html>/i.test(html)&&',
  '  /name="viewport"/i.test(html)&&/Content-Security-Policy/i.test(html)&&',
  "  /script-src 'none'/i.test(html)&&!forbidden.test(html);",
  ' if(!valid){process.stderr.write("Invalid static document: "+path);process.exit(3);}',
  '}',
  'process.stdout.write("Static document checks passed for "+pages.length+" HTML files.");',
].join("\n");

export function prepareStudioWorkerJob(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid worker job.");
  if (!["static_site", "javascript_checks"].includes(input.mode)) {
    throw new Error("Unsupported execution profile.");
  }
  if (!Array.isArray(input.files) || input.files.length < 1 || input.files.length > LIMITS.maxFiles) {
    throw new Error("Invalid source file count.");
  }
  const files = [];
  const names = new Set();
  let totalBytes = 0;
  for (const item of input.files) {
    if (!item || typeof item !== "object" || typeof item.name !== "string" ||
        typeof item.content !== "string") throw new Error("Expected text source files.");
    validateName(item.name);
    if (names.has(item.name.toLowerCase())) throw new Error("Duplicate source file path.");
    names.add(item.name.toLowerCase());
    const bytes = Buffer.byteLength(item.content, "utf8");
    if (bytes < 1 || bytes > LIMITS.maxFileBytes) throw new Error("Source file exceeds size limit.");
    totalBytes += bytes;
    if (totalBytes > LIMITS.maxBundleBytes) throw new Error("Source bundle exceeds 400 KB.");
    if (knownSecrets.some((pattern) => pattern.test(item.content))) {
      throw new Error("Known credential signature detected; remove secrets before testing.");
    }
    files.push({ name: item.name, content: item.content });
  }
  if (input.mode === "static_site" && !names.has("index.html")) {
    throw new Error("Static site needs index.html.");
  }
  if (input.mode === "javascript_checks" && !files.some((f) =>
    /\.(?:js|mjs|cjs)$/i.test(f.name))) {
    throw new Error("JavaScript checks require a .js, .mjs or .cjs file.");
  }
  const { inventory, bundleSha256 } = calculateBundleFingerprint(files);
  if (typeof input.expectedBundleSha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(input.expectedBundleSha256) ||
      bundleSha256 !== input.expectedBundleSha256) {
    throw new Error("Artifact fingerprint mismatch; re-review the exact source version.");
  }
  const checks = files.filter((f) => /\.(?:js|mjs|cjs)$/i.test(f.name))
    .slice(0, LIMITS.maxJsChecks).map((f) => ({
      type: "syntax", cmd: "node",
      args: ["--check", "/vercel/sandbox/studio-work/" + f.name], file: f.name,
    }));
  const tests = input.mode === "javascript_checks" ? files.filter((f) =>
    /(?:^|\/)tests\/[A-Za-z0-9_.-]+\.test\.(?:js|mjs)$/i.test(f.name)
  ).slice(0, LIMITS.maxTestFiles).map((f) => ({
    type: "unit_test", cmd: "node",
    args: ["--test", "/vercel/sandbox/studio-work/" + f.name], file: f.name,
  })) : [];
  const plan = input.mode === "static_site"
    ? [{ type: "html_structure", cmd: "node",
       args: ["--input-type=module", "--eval", HTML_CHECK_SCRIPT, "/vercel/sandbox/studio-work"],
       file: "index.html" }, ...checks]
    : [...checks, ...tests];
  if (!plan.length || plan.length > LIMITS.maxCommands) throw new Error("Plan too large.");
  return { mode: input.mode, files, inventory, totalBytes, bundleSha256, plan };
}
export function safeWorkerOutput(value) {
  if (typeof value !== "string") return "";
  return value.slice(0, LIMITS.maxOutputChars)
    .replace(/gh[pousr]_[A-Za-z0-9_]{12,}/gi, "[redacted]")
    .replace(/glpat-[A-Za-z0-9_-]{12,}/gi, "[redacted]")
    .replace(/sk-[A-Za-z0-9_-]{12,}/gi, "[redacted]");
}
