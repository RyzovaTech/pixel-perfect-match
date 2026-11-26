import { describe, expect, test } from "bun:test";
import {
  customerBuildInput, customerEngineReady, isCustomerEligible,
  sealCustomerArtifact, unsealCustomerArtifact,
} from "../api/_studio-customer";
import type { StudioOrder } from "../api/_studio-db";
import type { StudioArtifact } from "../api/_studio-engine";

const order = {
  id: "11111111-2222-4333-8444-555555555555",
  brief_type: "project",
  selected_offer: "landing",
  status: "deposit_paid",
  deposit_cents: 250,
  payhere_payment_id: "verified-payhere-payment-1",
  brief: {
    projectName: "Sample Café",
    idea: "A welcoming one-page website with information about our neighborhood cafe.",
    studioDetails: {
      sitePages: "Home, About, Contact",
      siteContent: "Coffee served in a friendly space.",
      primaryAction: "Visit our café",
      visualStyle: "Minimal & clean",
      audience: "Local residents",
    },
  },
} as unknown as StudioOrder;

const artifact: StudioArtifact = {
  kind: "static_website", packageId: "landing", mode: "template",
  summary: "Test-only source",
  files: [
    { name: "index.html", content: "<!doctype html><html><body>Private generated source</body></html>" },
    { name: "studio-plan.json", content: "{}" },
  ],
  validation: [{ label: "Mock document check", passed: true }],
};

describe("Customer payment-gated generation guardrails", () => {
  test("requires verified payment reference and a supported website package", () => {
    expect(isCustomerEligible(order)).toBe(true);
    expect(isCustomerEligible({ ...order, payhere_payment_id: null })).toBe(false);
    expect(isCustomerEligible({ ...order, deposit_cents: null })).toBe(false);
    expect(isCustomerEligible({ ...order, selected_offer: "saas-prototype" })).toBe(false);
    expect(isCustomerEligible({ ...order, brief_type: "problem" })).toBe(false);
  });

  test("takes the saved server-side brief, not a client supplied prompt", () => {
    const input = customerBuildInput(order);
    expect(input.offerId).toBe("landing");
    expect(input.projectName).toBe("Sample Café");
    expect(input.sections).toContain("About");
    expect(input.primaryAction).toBe("Visit our café");
    expect(() => customerBuildInput({ ...order, selected_offer: "interactive-app" })).toThrow();
  });

  test("AES-GCM sealed source is private, bound to one order, and tamper resistant", () => {
    const old = process.env.STUDIO_PREVIEW_SEAL_SECRET;
    process.env.STUDIO_PREVIEW_SEAL_SECRET = "test-only-secret-".repeat(5);
    try {
      const sealed = sealCustomerArtifact(order, artifact);
      expect(sealed.startsWith("v1.")).toBe(true);
      expect(sealed).not.toContain("Private generated source");
      expect(unsealCustomerArtifact(order, sealed).files[0].content).toContain("Private generated source");
      const altered = sealed.slice(0, -3) + "ABC";
      expect(() => unsealCustomerArtifact(order, altered)).toThrow();
      expect(() => unsealCustomerArtifact({ ...order, id: "66666666-2222-4333-8444-555555555555" }, sealed)).toThrow();
    } finally {
      if (old === undefined) delete process.env.STUDIO_PREVIEW_SEAL_SECRET;
      else process.env.STUDIO_PREVIEW_SEAL_SECRET = old;
    }
  });

  test("paid customer generation remains off unless explicitly activated", () => {
    const old = process.env.STUDIO_CUSTOMER_GENERATION_ENABLED;
    delete process.env.STUDIO_CUSTOMER_GENERATION_ENABLED;
    try {
      expect(customerEngineReady()).toBe(false);
    } finally {
      if (old !== undefined) process.env.STUDIO_CUSTOMER_GENERATION_ENABLED = old;
    }
  });
});
