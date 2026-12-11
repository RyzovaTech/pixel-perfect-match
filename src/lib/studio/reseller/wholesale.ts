/** ST2.0: internal draft wholesale policy. Not a live rate card or checkout.
 * Keep this module server-side when wiring the seller workspace. All money is integer USD cents.
 */
export const WHOLESALE_VERSION = "st2-draft-1";
export const WHOLESALE_LIVE = false;
export const BUSINESS_WEBSITE = {
  id: "business-website",
  name: "Business Website",
  baseCents: 25000,
  includedPages: 5,
  includedRevisionRounds: 2,
  supportDaysFromDelivery: 14,
  included: [
    "Up to five standard pages", "Responsive design", "Contact form",
    "Basic SEO configuration", "Two minor revision rounds",
    "Source code and deployment documentation",
    "14-day technical support and agreed-scope defect coverage",
  ],
} as const;

export const DRAFT_ADDONS = {
  extraPage: { name: "Additional standard page", cents: 2000, max: 10 },
  authentication: { name: "Scoped authentication module", cents: 10000, max: 1 },
  database: { name: "Basic scoped database/dashboard module", cents: 5000, max: 1 },
  minorRevision: { name: "Additional minor revision round", cents: 1000, max: 10 },
} as const;
export const DRAFT_RECURRING = {
  hosting: { name: "Managed domain and hosting", cents: 4000 },
  maintenance: { name: "Bounded maintenance", cents: 5000 },
} as const;

type Addon = keyof typeof DRAFT_ADDONS;
type Recurring = keyof typeof DRAFT_RECURRING;
export type QuoteInput = {
  addons?: Partial<Record<Addon, number>>;
  recurring?: Recurring[];
};
export type PriceLine = Readonly<{ id: string; label: string; quantity: number; cents: number }>;
export type WholesaleEstimate = Readonly<{
  version: string;
  currency: "USD";
  status: "draft-not-orderable";
  oneTimeLines: readonly PriceLine[];
  recurringLines: readonly PriceLine[];
  totalCents: number;
  advanceCents: number;
  finalCents: number;
  monthlyCents: number;
}>;
function own(object: object, key: string) {
  return Object.prototype.hasOwnProperty.call(object, key);
}
export function estimateBusinessWebsite(input: QuoteInput = {}): WholesaleEstimate {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid quote input");
  for (const key of Object.keys(input)) {
    if (key !== "addons" && key !== "recurring") throw new Error("Unknown quote field");
  }
  const addons = input.addons === undefined ? {} : input.addons;
  if (!addons || typeof addons !== "object" || Array.isArray(addons)) throw new Error("Invalid addons");
  const oneTimeLines: PriceLine[] = [
    Object.freeze({ id: BUSINESS_WEBSITE.id, label: BUSINESS_WEBSITE.name, quantity: 1, cents: BUSINESS_WEBSITE.baseCents }),
  ];
  for (const [key, quantity] of Object.entries(addons).sort(([a], [b]) => a.localeCompare(b))) {
    if (!own(DRAFT_ADDONS, key)) throw new Error("Unknown add-on");
    const item = DRAFT_ADDONS[key as Addon];
    if (typeof quantity !== "number" || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > item.max) {
      throw new Error("Add-on quantity exceeds draft limits; custom quote required");
    }
    if (quantity) oneTimeLines.push(Object.freeze({ id: key, label: item.name, quantity, cents: item.cents * quantity }));
  }
  const recurring = input.recurring === undefined ? [] : input.recurring;
  if (!Array.isArray(recurring)) throw new Error("Invalid recurring services");
  if (new Set(recurring).size !== recurring.length) throw new Error("Duplicate recurring service");
  const recurringLines: PriceLine[] = [];
  for (const key of [...recurring].sort()) {
    if (typeof key !== "string" || !own(DRAFT_RECURRING, key)) throw new Error("Unknown recurring service");
    const item = DRAFT_RECURRING[key];
    recurringLines.push(Object.freeze({ id: key, label: item.name, quantity: 1, cents: item.cents }));
  }
  const totalCents = oneTimeLines.reduce((sum, line) => sum + line.cents, 0);
  const advanceCents = Math.ceil(totalCents / 2);
  return Object.freeze({
    version: WHOLESALE_VERSION, currency: "USD", status: "draft-not-orderable",
    oneTimeLines: Object.freeze(oneTimeLines), recurringLines: Object.freeze(recurringLines),
    totalCents, advanceCents, finalCents: totalCents - advanceCents,
    monthlyCents: recurringLines.reduce((sum, line) => sum + line.cents, 0),
  });
}

/** Proposed workflow predicates only; caller must load authorization, signed scope,
 * payment verification and QA evidence from trusted server records, never client claims.
 * This is deliberately not an order API or permission check.
 */
export type OrderStage = "scope-review" | "awaiting-advance" | "development" | "qa" | "awaiting-final" | "handoff-ready" | "delivered";
export type OrderEvidence = Readonly<{
  approvedScope: boolean;
  verifiedAdvanceCents: number;
  verifiedFinalCents: number;
  qaPassed: boolean;
  deliveryRecorded: boolean;
  disputed: boolean;
}>;
export function nextOrderStage(stage: OrderStage, quote: WholesaleEstimate, evidence: OrderEvidence): OrderStage {
  const { verifiedAdvanceCents: advance, verifiedFinalCents: final } = evidence;
  if (![advance, final].every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error("Invalid verified payment totals");
  if (evidence.disputed || !evidence.approvedScope) return stage;
  const funded = advance >= quote.advanceCents;
  const settled = funded && final >= quote.finalCents;
  switch (stage) {
    case "scope-review": return "awaiting-advance";
    case "awaiting-advance": return funded ? "development" : stage;
    case "development": return funded ? "qa" : stage;
    case "qa": return funded && evidence.qaPassed ? "awaiting-final" : stage;
    case "awaiting-final": return settled && evidence.qaPassed ? "handoff-ready" : stage;
    case "handoff-ready": return settled && evidence.qaPassed && evidence.deliveryRecorded ? "delivered" : stage;
    case "delivered": return stage;
    default: throw new Error("Unknown order stage");
  }
}
/** All live order/payment/handoff endpoints remain unavailable in ST2.0. */
export function wholesaleOrderingEnabled(): boolean { return WHOLESALE_LIVE; }
