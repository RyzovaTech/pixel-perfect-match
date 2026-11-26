import type { IncomingMessage, ServerResponse } from "node:http";
import { createStudioOrder, studioDbReady } from "./_studio-db";
import { getStudioOffer } from "../src/lib/studio-offers";
import { createStudioSpecification } from "./_studio-spec";

type AttachmentMeta = { name: string; size: number; type: string };
type RepositoryInfo = {
  studioBriefVersion: string;
  studioDetails: Record<string, string>;
  selectedOffer: string;
  repositoryProvider: string;
  repositoryUrl: string;
  targetBranch: string;
};

type ProjectBrief = RepositoryInfo & {
  briefType: "project";
  submissionKey: string;
  fullName: string;
  email: string;
  company: string;
  country: string;
  projectName: string;
  projectType: string;
  idea: string;
  problem: string;
  howUsed: string;
  userActions: string;
  userTypes: string[];
  mainUsers: string;
  productGoal: string;
  success: string;
  features: string;
  essentialFeatures: string;
  laterFeatures: string;
  stylePreferences: string[];
  existingDesign: string;
  productFeel: string;
  designReferences: string;
  referenceLikes: string;
  branding: string;
  brandDetails: string;
  productStatus: string;
  existingUrl: string;
  improvement: string;
  budget: string;
  timeline: string;
  deadline: string;
  leadSource: string;
  additional: string;
  attachments: AttachmentMeta[];
};

type ProblemBrief = RepositoryInfo & {
  briefType: "problem";
  submissionKey: string;
  fullName: string;
  email: string;
  company: string;
  role: string;
  problemDescription: string;
  affectedGroups: string[];
  currentApproach: string;
  currentProcess: string;
  impacts: string[];
  impactDetails: string;
  desiredOutcome: string;
  solutionReadiness: string;
  timeline: string;
  budget: string;
  additional: string;
};

type StudioBrief = ProjectBrief | ProblemBrief;

type VercelResponse = ServerResponse & {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
};

type VercelRequest = IncomingMessage & { body?: unknown };

const STUDIO_EMAIL = "Studio.Ryzova@gmail.com";
const MAX_BODY_BYTES = 200_000;

const fieldLabels: Array<[keyof ProjectBrief, string]> = [
  ["fullName", "Full Name"],
  ["email", "Email"],
  ["company", "Company / Business"],
  ["country", "Country"],
  ["projectName", "Project Name"],
  ["projectType", "Project Type"],
  ["idea", "Core Project Idea"],
  ["problem", "Problem to Solve"],
  ["howUsed", "How should people use it?"],
  ["userActions", "What should users be able to do?"],
  ["userTypes", "Who is the product for?"],
  ["mainUsers", "Main Users"],
  ["productGoal", "Main Product Goal"],
  ["success", "What would make the project successful?"],
  ["features", "Important Features"],
  ["essentialFeatures", "Essential First-Version Features"],
  ["laterFeatures", "Future / Roadmap Features"],
  ["stylePreferences", "Preferred Design Style"],
  ["existingDesign", "Existing Design"],
  ["productFeel", "Product Feel"],
  ["designReferences", "Reference Websites / Apps"],
  ["referenceLikes", "What they like about references"],
  ["branding", "Existing Brand Identity"],
  ["brandDetails", "Branding Information"],
  ["productStatus", "New or Existing Product"],
  ["existingUrl", "Existing URL"],
  ["improvement", "What should be improved / rebuilt?"],
  ["budget", "Budget Range"],
  ["timeline", "Timeline"],
  ["deadline", "Deadline"],
  ["leadSource", "How did you hear about us?"],
  ["additional", "Additional Information"],
];

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean) : [];
}

const knownPlaceholders = new Set([
  "your full name",
  "you@example.com",
  "your company or business name",
  "where are you based?",
  "what would you like to call it?",
  "select a project type",
  "describe your idea in your own words. don't worry about technical details.",
  "what challenge, frustration, or unmet need should this product address?",
  "who are the people you most want to help? describe them in simple terms.",
  "what is the most important outcome you want from this product?",
  "what would make you look at the finished product and say, ‘this worked’?",
  "list the things you definitely want the product to do. you don't need to know how they will be built.",
  "what absolutely needs to be there for the first version to be useful?",
  "what could wait until a future version or roadmap?",
  "for example: simple, premium, fast, friendly, professional, futuristic, trustworthy...",
  "paste reference urls or describe the products you like.",
  "tell us what you like — navigation, colors, layout, dashboard, animations, typography, etc.",
  "describe your logo, colors, typography, brand guidelines, or anything else we should know. you can attach brand files on the final step.",
  "https://example.com",
  "what should work better, look better, or feel easier than it does today?",
  "anything else you would like ryzova to know about your project?",
]);

function normalizeUserText(value: unknown): string {
  const normalized = text(value);
  return knownPlaceholders.has(normalized.toLocaleLowerCase()) ? "" : normalized;
}

function normalizeList(value: unknown): string[] {
  return list(value).filter((item) => !knownPlaceholders.has(item.toLocaleLowerCase()));
}

function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function getLocalToday(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isPastDeadline(value: string): boolean {
  return Boolean(value) && (!isValidCalendarDate(value) || value < getLocalToday());
}

const STUDIO_DETAIL_KEYS = [
  "audience", "sitePages", "siteContent", "primaryAction", "featureDescription",
  "userFlow", "authentication", "dataNeeds", "integrations", "visualStyle",
  "referenceLinks", "techStack", "constraints", "errorMessage", "reproductionSteps",
  "expectedResult", "currentBehavior",
] as const;

function normalizeStudioDetails(source: unknown): Record<string, string> {
  if (!source || typeof source !== "object" || Array.isArray(source)) return {};
  const raw = source as Record<string, unknown>;
  return Object.fromEntries(STUDIO_DETAIL_KEYS.map((key) => [key, normalizeUserText(raw[key]).slice(0, 6000)]));
}

function normalizeRepositoryInfo(source: Record<string, unknown>): RepositoryInfo {
  return {
    studioBriefVersion: source.studioBriefVersion === "adaptive-v1" ? "adaptive-v1" : "",
    studioDetails: normalizeStudioDetails(source.studioDetails),
    selectedOffer: normalizeUserText(source.selectedOffer).slice(0, 80),
    repositoryProvider: normalizeUserText(source.repositoryProvider).slice(0, 30),
    repositoryUrl: normalizeUserText(source.repositoryUrl).slice(0, 2000),
    targetBranch: normalizeUserText(source.targetBranch).slice(0, 120),
  };
}

function validRepositoryInfo(data: StudioBrief): boolean {
  if (data.selectedOffer) {
    const selection = getStudioOffer(data.selectedOffer);
    if (!selection || selection.track !== (data.briefType === "project" ? "build" : "fix")) return false;
  }
  if (data.studioBriefVersion === "adaptive-v1" && !data.selectedOffer) return false;
  if (!data.repositoryProvider) return !data.repositoryUrl && !data.targetBranch;
  const hosts: Record<string, string> = { github: "github.com", gitlab: "gitlab.com", codeberg: "codeberg.org" };
  const expectedHost = hosts[data.repositoryProvider];
  if (!expectedHost || !data.repositoryUrl) return false;
  if (data.targetBranch && !/^[A-Za-z0-9._/-]{1,120}$/.test(data.targetBranch)) return false;
  try {
    const url = new URL(data.repositoryUrl);
    return url.protocol === "https:" && url.hostname === expectedHost && !url.username &&
      !url.password && !url.search && !url.hash &&
      url.pathname.split("/").filter(Boolean).length >= 2;
  } catch { return false; }
}

function normalizePayload(input: unknown): StudioBrief | null {
  if (!input || typeof input !== "object") return null;
  const source = input as Record<string, unknown>;
  const rawSubmissionKey = text(source.submissionKey).slice(0, 120);
  const submissionKey = /^[A-Za-z0-9_-]{8,120}$/.test(rawSubmissionKey) ? rawSubmissionKey : "";
  const briefType = source.briefType === "problem" ? "problem" : "project";

  if (briefType === "problem") {
    return {
      briefType: "problem",
      submissionKey,
      ...normalizeRepositoryInfo(source),
      fullName: normalizeUserText(source.fullName).slice(0, 200),
      email: normalizeUserText(source.email).slice(0, 320),
      company: normalizeUserText(source.company).slice(0, 200),
      role: normalizeUserText(source.role).slice(0, 200),
      problemDescription: normalizeUserText(source.problemDescription).slice(0, 8000),
      affectedGroups: normalizeList(source.affectedGroups).slice(0, 20),
      currentApproach: normalizeUserText(source.currentApproach).slice(0, 200),
      currentProcess: normalizeUserText(source.currentProcess).slice(0, 8000),
      impacts: normalizeList(source.impacts).slice(0, 20),
      impactDetails: normalizeUserText(source.impactDetails).slice(0, 8000),
      desiredOutcome: normalizeUserText(source.desiredOutcome).slice(0, 8000),
      solutionReadiness: normalizeUserText(source.solutionReadiness).slice(0, 240),
      timeline: normalizeUserText(source.timeline).slice(0, 160),
      budget: normalizeUserText(source.budget).slice(0, 160),
      additional: normalizeUserText(source.additional).slice(0, 8000),
    };
  }

  const attachments = Array.isArray(source.attachments)
    ? source.attachments
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
        .slice(0, 5)
        .map((item) => ({
          name: text(item.name).slice(0, 200),
          size: typeof item.size === "number" && Number.isFinite(item.size) ? Math.max(0, item.size) : 0,
          type: text(item.type).slice(0, 120),
        }))
        .filter((item) => item.name)
    : [];

  return {
    briefType: "project",
    submissionKey,
    ...normalizeRepositoryInfo(source),
    fullName: normalizeUserText(source.fullName).slice(0, 200),
    email: normalizeUserText(source.email).slice(0, 320),
    company: normalizeUserText(source.company).slice(0, 200),
    country: normalizeUserText(source.country).slice(0, 120),
    projectName: normalizeUserText(source.projectName).slice(0, 200),
    projectType: normalizeUserText(source.projectType).slice(0, 120),
    idea: normalizeUserText(source.idea).slice(0, 8000),
    problem: normalizeUserText(source.problem).slice(0, 8000),
    howUsed: normalizeUserText(source.howUsed).slice(0, 8000),
    userActions: normalizeUserText(source.userActions).slice(0, 8000),
    userTypes: normalizeList(source.userTypes).slice(0, 20),
    mainUsers: normalizeUserText(source.mainUsers).slice(0, 8000),
    productGoal: normalizeUserText(source.productGoal).slice(0, 8000),
    success: normalizeUserText(source.success).slice(0, 8000),
    features: normalizeUserText(source.features).slice(0, 8000),
    essentialFeatures: normalizeUserText(source.essentialFeatures).slice(0, 8000),
    laterFeatures: normalizeUserText(source.laterFeatures).slice(0, 8000),
    stylePreferences: normalizeList(source.stylePreferences).slice(0, 20),
    existingDesign: normalizeUserText(source.existingDesign).slice(0, 160),
    productFeel: normalizeUserText(source.productFeel).slice(0, 8000),
    designReferences: normalizeUserText(source.designReferences).slice(0, 8000),
    referenceLikes: normalizeUserText(source.referenceLikes).slice(0, 8000),
    branding: normalizeUserText(source.branding).slice(0, 160),
    brandDetails: normalizeUserText(source.brandDetails).slice(0, 8000),
    productStatus: normalizeUserText(source.productStatus).slice(0, 200),
    existingUrl: normalizeUserText(source.existingUrl).slice(0, 2000),
    improvement: normalizeUserText(source.improvement).slice(0, 8000),
    budget: normalizeUserText(source.budget).slice(0, 160),
    timeline: normalizeUserText(source.timeline).slice(0, 160),
    deadline: text(source.deadline).slice(0, 80),
    leadSource: normalizeUserText(source.leadSource).slice(0, 160),
    additional: normalizeUserText(source.additional).slice(0, 8000),
    attachments,
  };
}

function isValidEmail(value: string): boolean {
  return /^\S+@\S+\.\S+$/.test(value);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>\"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '\"': "&quot;", "'": "&#39;" })[character] ?? character);
}

function displayValue(value: string | string[]): string {
  if (Array.isArray(value)) return value.length ? value.map(escapeHtml).join(", ") : "Not provided";
  return value ? escapeHtml(value).replace(/\n/g, "<br>") : "Not provided";
}

function sectionHtml(title: string, rows: Array<[string, string | string[]]>): string {
  return `<h2 style="margin:28px 0 10px;font-size:17px;color:#18224a;">${escapeHtml(title)}</h2><table style="width:100%;border-collapse:collapse;">${rows.map(([label, value]) => `<tr><td style="width:31%;padding:8px 10px;border-top:1px solid #e5e7eb;vertical-align:top;font-weight:600;color:#4b5563;">${escapeHtml(label)}</td><td style="padding:8px 10px;border-top:1px solid #e5e7eb;vertical-align:top;color:#111827;line-height:1.55;">${displayValue(value)}</td></tr>`).join("")}</table>`;
}

function buildProjectStudioEmail(data: ProjectBrief): string {
  const sections: Array<[string, Array<[string, string | string[]]>]> = [
    ["1. About You", [["Full Name", data.fullName], ["Email", data.email], ["Company / Business", data.company], ["Country", data.country]]],
    ["2. Project", [["Project Name", data.projectName], ["Project Type", data.projectType], ["Selected pilot package", data.selectedOffer], ["Who is the product for?", data.userTypes]]],
    ["3. Idea", [["Core Project Idea", data.idea], ["Problem to Solve", data.problem], ["How should people use it?", data.howUsed], ["What should users be able to do?", data.userActions]]],
    ["4. Users & Goals", [["Main Users", data.mainUsers], ["Main Product Goal", data.productGoal], ["Success", data.success]]],
    ["5. Features", [["Important Features", data.features], ["Essential First-Version Features", data.essentialFeatures], ["Future / Roadmap Features", data.laterFeatures]]],
    ["6. Design & Experience", [["Preferred Design Style", data.stylePreferences], ["Existing Design", data.existingDesign], ["Product Feel", data.productFeel], ["Reference Websites / Apps", data.designReferences], ["What they like about references", data.referenceLikes]]],
    ["7. Branding", [["Existing Brand Identity", data.branding], ["Branding Information", data.brandDetails]]],
    ["8. Existing Product", [["New or Existing Product", data.productStatus], ["Existing URL", data.existingUrl], ["What should be improved / rebuilt?", data.improvement]]],
    ["9. Planning", [["Budget Range", data.budget], ["Timeline", data.timeline], ["Deadline", data.deadline], ["How did you hear about us?", data.leadSource]]],
    ["10. Additional Information", [["Additional Information", data.additional]]],
    ["11. Repository (reference only; no access granted)", [["Provider", data.repositoryProvider], ["Repository URL", data.repositoryUrl], ["Preferred branch", data.targetBranch]]],
  ];

  const attachmentRows = data.attachments.length
    ? data.attachments.map((file, index) => [`File ${index + 1}`, `${file.name}${file.type ? ` (${file.type})` : ""} — ${file.size.toLocaleString()} bytes`] as [string, string])
    : [];

  return `<!doctype html><html><body style="margin:0;background:#f6f8fc;font-family:Arial,Helvetica,sans-serif;color:#111827;"><div style="max-width:760px;margin:32px auto;background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:28px;"><div style="border-bottom:2px solid #d4af37;padding-bottom:18px;"><div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#9a7b14;font-weight:700;">Ryzova Studio</div><h1 style="margin:8px 0 0;font-size:25px;color:#101a3b;">New Ryzova Studio Project Brief</h1><p style="margin:8px 0 0;color:#6b7280;">Submitted from the Ryzova Studio Project Brief form.</p></div>${sections.map(([title, rows]) => sectionHtml(title, rows)).join("")}${sectionHtml("12. Attachments Information", attachmentRows.length ? attachmentRows : [["Attachments", "None selected"]])}<p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">Attachments remain local in the client browser and are not uploaded or stored by this form.</p></div></body></html>`;
}

function buildProjectClientEmail(data: ProjectBrief): string {
  return `<!doctype html><html><body style="margin:0;background:#f6f8fc;font-family:Arial,Helvetica,sans-serif;color:#111827;"><div style="max-width:620px;margin:32px auto;background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:28px;"><div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#9a7b14;font-weight:700;">Ryzova Studio</div><h1 style="margin:10px 0 0;font-size:24px;color:#101a3b;">We received your project brief</h1><p style="margin:18px 0 0;line-height:1.65;color:#4b5563;">Hi ${escapeHtml(data.fullName)},</p><p style="margin:10px 0 0;line-height:1.65;color:#4b5563;">Thank you for sharing <strong>${escapeHtml(data.projectName)}</strong> with Ryzova Studio. Your project brief has been received successfully.</p><p style="margin:10px 0 0;line-height:1.65;color:#4b5563;">Ryzova Studio will review your information and get back to you with the next steps.</p><div style="margin-top:24px;padding-top:20px;border-top:1px solid #e5e7eb;"><div style="font-size:15px;font-weight:700;color:#101a3b;">Project Communication</div><p style="margin:12px 0 0;line-height:1.65;color:#4b5563;">Ryzova Studio handles project discussions and development coordination through written communication to keep requirements, decisions, and feedback clearly documented.</p><p style="margin:10px 0 0;line-height:1.65;color:#4b5563;">We will review your brief and follow up by email with the next steps. Questions or additional information? Contact <a href="mailto:support@ryzova.com" style="color:#3156b8;font-weight:600;text-decoration:none;">support@ryzova.com</a>.</p><p style="margin:12px 0 0;line-height:1.6;color:#6b7280;font-size:12px;">If your project originated through a third-party marketplace, please continue to follow that platform's communication, contract, and payment policies.</p></div><p style="margin:22px 0 0;line-height:1.65;color:#4b5563;">Best,<br><strong>Ryzova Studio</strong></p></div></body></html>`;
}

function buildProblemStudioEmail(data: ProblemBrief): string {
  const sections: Array<[string, Array<[string, string | string[]]>]> = [
    ["1. About You", [["Full Name", data.fullName], ["Email", data.email], ["Company / Organization", data.company], ["Role", data.role]]],
    ["2. The Problem", [["What problem are you trying to solve?", data.problemDescription], ["Who experiences this problem?", data.affectedGroups]]],
    ["3. Current Situation", [["How is it handled today?", data.currentApproach], ["Current process", data.currentProcess]]],
    ["4. Impact", [["Business / user impact", data.impacts], ["Additional impact context", data.impactDetails]]],
    ["5. Goals", [["Successful outcome", data.desiredOutcome], ["Existing solution idea", data.solutionReadiness], ["Preferred timeline", data.timeline], ["Budget range", data.budget], ["Anything else to know", data.additional]]],
    ["6. Service selection & repository (reference only)", [["Selected pilot package", data.selectedOffer], ["Provider", data.repositoryProvider], ["Repository URL", data.repositoryUrl], ["Preferred branch", data.targetBranch]]],
  ];

  return "<!doctype html><html><body style=\"margin:0;background:#f6f8fc;font-family:Arial,Helvetica,sans-serif;color:#111827;\"><div style=\"max-width:760px;margin:32px auto;background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:28px;\"><div style=\"border-bottom:2px solid #d4af37;padding-bottom:18px;\"><div style=\"font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#9a7b14;font-weight:700;\">Ryzova Studio</div><h1 style=\"margin:8px 0 0;font-size:25px;color:#101a3b;\">New Ryzova Studio Problem Brief</h1><p style=\"margin:8px 0 0;color:#6b7280;\">Brief type: Problem · Submitted from the Ryzova Studio Problem Brief.</p></div>" + sections.map(([title, rows]) => sectionHtml(title, rows)).join("") + "<p style=\"margin:28px 0 0;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;\">The client is asking Ryzova Studio to understand the problem first and recommend an appropriate technical approach where useful.</p></div></body></html>";
}

function buildProblemClientEmail(data: ProblemBrief): string {
  return `<!doctype html><html><body style="margin:0;background:#f6f8fc;font-family:Arial,Helvetica,sans-serif;color:#111827;"><div style="max-width:620px;margin:32px auto;background:#fff;border:1px solid #e5e7eb;border-radius:18px;padding:28px;"><div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#9a7b14;font-weight:700;">Ryzova Studio</div><h1 style="margin:10px 0 0;font-size:24px;color:#101a3b;">We received your problem brief</h1><p style="margin:18px 0 0;line-height:1.65;color:#4b5563;">Hi ${escapeHtml(data.fullName)},</p><p style="margin:10px 0 0;line-height:1.65;color:#4b5563;">Thank you for explaining the problem you are trying to solve. Your problem brief has been received successfully.</p><p style="margin:10px 0 0;line-height:1.65;color:#4b5563;">Ryzova Studio will review the current situation, impact, and desired outcome before recommending next steps or a technical approach.</p><div style="margin-top:24px;padding-top:20px;border-top:1px solid #e5e7eb;"><div style="font-size:15px;font-weight:700;color:#101a3b;">Project Communication</div><p style="margin:12px 0 0;line-height:1.65;color:#4b5563;">Ryzova Studio handles project discussions and development coordination through written communication to keep requirements, decisions, and feedback clearly documented.</p><p style="margin:10px 0 0;line-height:1.65;color:#4b5563;">We will review your brief and follow up by email with the next steps. Questions or additional information? Contact <a href="mailto:support@ryzova.com" style="color:#3156b8;font-weight:600;text-decoration:none;">support@ryzova.com</a>.</p><p style="margin:12px 0 0;line-height:1.6;color:#6b7280;font-size:12px;">If your project originated through a third-party marketplace, please continue to follow that platform's communication, contract, and payment policies.</p></div><p style="margin:22px 0 0;line-height:1.65;color:#4b5563;">Best,<br><strong>Ryzova Studio</strong></p></div></body></html>`;
}

function buildStudioEmail(data: StudioBrief): string {
  const base = data.briefType === "problem" ? buildProblemStudioEmail(data) : buildProjectStudioEmail(data);
  if (data.studioBriefVersion !== "adaptive-v1") return base;
  const spec = createStudioSpecification(data);
  const section = sectionHtml("AI-ready project specification — review only, not executed", [
    ["Specification", JSON.stringify(spec, null, 2)],
  ]);
  return base.replace("</body>", section + "</body>");
}

function buildClientEmail(data: StudioBrief, orderUrl = ""): string {
  const base = data.briefType === "problem" ? buildProblemClientEmail(data) : buildProjectClientEmail(data);
  if (!orderUrl) return base;
  const section = '<p style="margin:16px 0;padding:14px;border-radius:12px;background:#e8f7ef;">Your private order page: <a href="' +
    escapeHtml(orderUrl) + '">View your Studio order</a>. This link grants access to your quote; do not forward it.</p>';
  return base.replace("</body>", section + "</body>");
}

async function sendEmail(payload: { to: string; subject: string; html: string; replyTo?: string }, idempotencyKey: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL,
      to: [payload.to],
      subject: payload.subject,
      html: payload.html,
      ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
    }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof result?.message === "string" ? result.message : "Email provider rejected the request.");
  return result;
}

function sendJson(res: VercelResponse, status: number, body: unknown) {
  res.status(status).json(body);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    return sendJson(res, 500, { error: "Email service is not configured." });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return sendJson(res, 403, { error: "Invalid request origin." });
    } catch {
      return sendJson(res, 403, { error: "Invalid request origin." });
    }
  }

  let body: unknown = req.body;
  if (!body) {
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buffer.length;
      if (total > MAX_BODY_BYTES) return sendJson(res, 413, { error: "Request is too large." });
      chunks.push(buffer);
    }
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      return sendJson(res, 400, { error: "Invalid JSON request." });
    }
  }

  const data = normalizePayload(body);
  if (!data) return sendJson(res, 400, { error: "Invalid Studio brief." });
  // Never trust the browser to change a cheap package into a different
  // technical project type. Prices remain staff-reviewed and server-owned.
  if (data.briefType === "project" && data.studioBriefVersion === "adaptive-v1") {
    const selected = getStudioOffer(data.selectedOffer);
    if (selected?.track === "build") data.projectType = selected.projectType;
  }
  if (!data.fullName || !isValidEmail(data.email)) {
    return sendJson(res, 400, { error: "Please provide a valid name and email address." });
  }
  if (!validRepositoryInfo(data)) {
    return sendJson(res, 400, { error: "Please check the selected service and repository URL. Never include access tokens or passwords." });
  }

  if (data.briefType === "project") {
    if (!data.projectName || !data.projectType || !data.idea) {
      return sendJson(res, 400, { error: "Please provide all required project brief information." });
    }
    if (isPastDeadline(data.deadline)) {
      return sendJson(res, 400, { error: "Please choose today or a future date." });
    }
  } else {
    const tailored = data.studioBriefVersion === "adaptive-v1" && Boolean(getStudioOffer(data.selectedOffer));
    if (!data.problemDescription || !data.desiredOutcome ||
        (!tailored && (!data.currentApproach || !data.impacts.length || !data.solutionReadiness))) {
      return sendJson(res, 400, { error: "Please provide the required problem brief information." });
    }
  }

  const submissionId = data.submissionKey || crypto.randomUUID();
  const isProblemBrief = data.briefType === "problem";
  const studioSubject = isProblemBrief
    ? "New Ryzova Studio Problem Brief — " + (data.company || data.fullName)
    : "New Ryzova Studio Project Brief — " + data.projectName;
  const clientSubject = isProblemBrief
    ? "We received your Ryzova Studio problem brief"
    : "We received your Ryzova Studio project brief";
  const idempotencyPrefix = isProblemBrief ? "problem-brief" : "project-brief";

  try {
    // Orders persist only when the server-only Studio storage credentials exist.
    // Legacy email-only intake remains available otherwise.
    let orderUrl = "";
    if (studioDbReady()) {
      const persisted = await createStudioOrder({
        submissionKey: submissionId,
        briefType: data.briefType,
        fullName: data.fullName,
        email: data.email,
        selectedOffer: data.selectedOffer,
        brief: {
          ...(data as unknown as Record<string, unknown>),
          specification: createStudioSpecification(data),
        },
      });
      orderUrl = "https://www.ryzova.com/studio/order?id=" +
        encodeURIComponent(persisted.order.id) + "#token=" + encodeURIComponent(persisted.token);
    }

    await sendEmail(
      {
        to: STUDIO_EMAIL,
        subject: studioSubject,
        html: buildStudioEmail(data),
        replyTo: data.email,
      },
      idempotencyPrefix + "/studio/" + submissionId,
    );

    await sendEmail(
      {
        to: data.email,
        subject: clientSubject,
        html: buildClientEmail(data, orderUrl),
      },
      idempotencyPrefix + "/client/" + submissionId,
    );

    return sendJson(res, 200, { ok: true, briefType: data.briefType, orderCreated: Boolean(orderUrl) });
  } catch (error) {
    console.error("Studio brief email delivery failed", error);
    return sendJson(res, 502, { error: "We could not send the Studio brief emails. Please try again." });
  }
}
