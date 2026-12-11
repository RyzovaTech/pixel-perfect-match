import { describe, expect, it } from "vitest";
import { estimateBusinessWebsite, nextOrderStage, wholesaleOrderingEnabled, type OrderEvidence, type QuoteInput } from "./wholesale";

describe("ST2.0 draft wholesale policy", () => {
  it("keeps the agreed example scope separate from the live retail catalogue", () => {
    const q = estimateBusinessWebsite();
    expect(q).toMatchObject({ currency: "USD", status: "draft-not-orderable", totalCents: 25000, advanceCents: 12500, finalCents: 12500, monthlyCents: 0 });
    expect(wholesaleOrderingEnabled()).toBe(false);
  });
  it("calculates one-time and monthly costs independently", () => {
    const q = estimateBusinessWebsite({ addons: { extraPage: 2, authentication: 1, database: 1, minorRevision: 3 }, recurring: ["hosting", "maintenance"] });
    expect(q.totalCents).toBe(47000);
    expect(q.advanceCents + q.finalCents).toBe(q.totalCents);
    expect(q.monthlyCents).toBe(9000);
    expect(Object.isFrozen(q)).toBe(true);
    expect(Object.isFrozen(q.oneTimeLines[0])).toBe(true);
  });
  it("rejects arbitrary prices, unknown addons and scope overruns", () => {
    for (const input of [
      { totalCents: 1 }, { addons: { unknown: 1 } }, { addons: { authentication: 2 } },
      { addons: { extraPage: -1 } }, { addons: { extraPage: 1.5 } },
      { addons: { minorRevision: 11 } }, { addons: { database: NaN } },
      { recurring: ["hosting", "hosting"] }, { recurring: ["unknown"] },
      { addons: null }, { recurring: null }, { addons: { constructor: 1 } },
    ]) expect(() => estimateBusinessWebsite(input as QuoteInput)).toThrow();
  });
});
describe("ST2.0 order lifecycle policy (not live authorization)", () => {
  const q = estimateBusinessWebsite();
  const empty: OrderEvidence = { approvedScope: false, verifiedAdvanceCents: 0, verifiedFinalCents: 0, qaPassed: false, deliveryRecorded: false, disputed: false };
  const approved = { ...empty, approvedScope: true };
  const funded = { ...approved, verifiedAdvanceCents: q.advanceCents };
  const validated = { ...funded, qaPassed: true };
  const settled = { ...validated, verifiedFinalCents: q.finalCents };
  it("requires approved scope and sufficient verified advance", () => {
    expect(nextOrderStage("scope-review", q, empty)).toBe("scope-review");
    expect(nextOrderStage("scope-review", q, approved)).toBe("awaiting-advance");
    expect(nextOrderStage("awaiting-advance", q, { ...approved, verifiedAdvanceCents: q.advanceCents - 1 })).toBe("awaiting-advance");
    expect(nextOrderStage("awaiting-advance", q, funded)).toBe("development");
  });
  it("requires QA and final payment before handoff", () => {
    expect(nextOrderStage("development", q, funded)).toBe("qa");
    expect(nextOrderStage("qa", q, funded)).toBe("qa");
    expect(nextOrderStage("qa", q, validated)).toBe("awaiting-final");
    expect(nextOrderStage("awaiting-final", q, validated)).toBe("awaiting-final");
    expect(nextOrderStage("awaiting-final", q, { ...settled, qaPassed: false })).toBe("awaiting-final");
    expect(nextOrderStage("awaiting-final", q, settled)).toBe("handoff-ready");
    expect(nextOrderStage("handoff-ready", q, settled)).toBe("handoff-ready");
    expect(nextOrderStage("handoff-ready", q, { ...settled, deliveryRecorded: true })).toBe("delivered");
  });
  it("blocks disputed orders and rejects invalid payment evidence", () => {
    expect(nextOrderStage("awaiting-final", q, { ...settled, disputed: true })).toBe("awaiting-final");
    expect(nextOrderStage("handoff-ready", q, { ...settled, verifiedFinalCents: 0, deliveryRecorded: true })).toBe("handoff-ready");
    expect(() => nextOrderStage("qa", q, { ...validated, verifiedAdvanceCents: -1 })).toThrow();
  });
});
