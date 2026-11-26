import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import generateHandler from "../api/studio-customer-generate";
import previewHandler from "../api/studio-customer-preview";
import { unsealCustomerArtifact } from "../api/_studio-customer";
import type { StudioOrder } from "../api/_studio-db";

const id = "11111111-2222-4333-8444-555555555555";
const token = "ab".repeat(32);

type StubRequest = EventEmitter & { method: string; headers: Record<string, string>; body: unknown };
class StubResponse extends EventEmitter {
  statusCode = 200;
  headers: Record<string, string> = {};
  chunks: string[] = [];
  writableEnded = false;
  setHeader(key: string, value: string) { this.headers[key.toLowerCase()] = value; }
  flushHeaders() {}
  write(value: string) { this.chunks.push(value); return true; }
  end(value?: string) { if (value) this.chunks.push(value); this.writableEnded = true; return this; }
}
function request(body: unknown): StubRequest {
  return Object.assign(new EventEmitter(), {
    method: "POST", body,
    headers: {
      origin: "https://www.ryzova.com", host: "www.ryzova.com",
      "content-type": "application/json",
    },
  });
}

describe("Customer deposit → AI generation → gated visual preview integration", () => {
  test("genuine paid-order status is checked, generation progresses, raw source is withheld", async () => {
    const vars = [
      "STUDIO_CUSTOMER_GENERATION_ENABLED", "STUDIO_SUPABASE_URL", "STUDIO_SUPABASE_SERVICE_KEY",
      "STUDIO_ORDER_LINK_SECRET", "STUDIO_PAYHERE_ENABLED", "PAYHERE_MERCHANT_ID",
      "PAYHERE_MERCHANT_SECRET", "OPENAI_API_KEY", "STUDIO_AI_MODEL", "STUDIO_PREVIEW_SEAL_SECRET",
    ];
    const before = Object.fromEntries(vars.map(k => [k, process.env[k]]));
    const originalFetch = globalThis.fetch;
    Object.assign(process.env, {
      STUDIO_CUSTOMER_GENERATION_ENABLED: "true",
      STUDIO_SUPABASE_URL: "https://stub.supabase.test",
      STUDIO_SUPABASE_SERVICE_KEY: "test-db-server-key",
      STUDIO_ORDER_LINK_SECRET: "test-private-link-secret-".repeat(3),
      STUDIO_PAYHERE_ENABLED: "true",
      PAYHERE_MERCHANT_ID: "test-merchant",
      PAYHERE_MERCHANT_SECRET: "test-gateway-secret",
      OPENAI_API_KEY: "test-model-key",
      STUDIO_AI_MODEL: "test-structured-model",
      STUDIO_PREVIEW_SEAL_SECRET: "test-preview-secret-".repeat(4),
    });
    let status = "deposit_paid";
    let aiCalls = 0;
    const paidOrder = {
      id, status, brief_type: "project", selected_offer: "landing",
      payhere_payment_id: "verified-gateway-notification",
      deposit_cents: 250, quote_total_cents: 500, quote_currency: "USD",
      customer_token_hash: createHash("sha256").update(token).digest("hex"),
      brief: {
        projectName: "Example Coffee",
        idea: "Build a warm, accessible website for a neighborhood coffee shop.",
        studioDetails: { sitePages: "Coffee, Our story, Contact", visualStyle: "Minimal & clean",
          siteContent: "Fresh coffee in an inviting local café." },
      },
    } as unknown as StudioOrder;
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const href = String(url);
      if (href.includes("stub.supabase.test/rest/v1/studio_orders")) {
        const expectedStatus = href.includes("status=eq.deposit_paid") ? "deposit_paid" :
          href.includes("status=eq.building") ? "building" : "";
        if (init?.method === "PATCH") {
          if (status !== expectedStatus) return new Response("[]", { status: 200 });
          status = JSON.parse(String(init.body)).status;
        }
        return new Response(JSON.stringify([{ ...paidOrder, status }]), { status: 200 });
      }
      if (href === "https://api.openai.com/v1/responses") {
        aiCalls++;
        return new Response(JSON.stringify({ output: [{
          content: [{ type: "output_text", text: JSON.stringify({
            headline: "Example Coffee", subheading: "A welcoming place for excellent local coffee.",
            introduction: "Great coffee, good company.", aboutTitle: "Our story",
            aboutText: "We serve thoughtful coffee in a friendly neighborhood.",
            actionLabel: "Visit us", contactTitle: "Come say hello",
            contactText: "Visit our local shop.", features: [
              { title: "Coffee", description: "Fresh cups made with care." },
              { title: "Atmosphere", description: "A warm place to relax." },
              { title: "Community", description: "Bringing neighbors together." },
            ],
          }) }],
        }] }), { status: 200 });
      }
      throw new Error("Unexpected external request: " + href);
    }) as typeof fetch;
    try {
      const res = new StubResponse();
      await generateHandler(request({ id, token }) as never, res as never);
      expect(res.statusCode).toBe(200);
      expect(aiCalls).toBe(1);
      expect(status).toBe("preview_ready");
      const chunks = res.chunks.join("");
      const events = chunks.trim().split("\n").map(x => JSON.parse(x));
      expect(events.at(-1).type).toBe("complete");
      expect(events.at(-1).artifact.kind).toBe("protected_visual_preview");
      expect(chunks).not.toContain("<!doctype html>");
      expect(chunks).not.toContain("Fresh cups made with care.");
      const receipt = events.at(-1).artifact;
      const restored = unsealCustomerArtifact({ ...paidOrder, status }, receipt.previewToken);
      expect(restored.files.some(file => file.name === "index.html")).toBe(true);

      const view = new StubResponse();
      await previewHandler(request({ id, token, previewToken: receipt.previewToken,
        page: "index.html" }) as never, view as never);
      expect(view.statusCode).toBe(200);
      expect(view.headers["content-type"]).toContain("image/svg+xml");
      expect(view.chunks.join("")).toContain("RYZOVA PREVIEW");
      expect(view.chunks.join("")).not.toContain("<!doctype html>");

      const denied = new StubResponse();
      await previewHandler(request({ id, token: "cd".repeat(32),
        previewToken: receipt.previewToken, page: "index.html" }) as never, denied as never);
      expect(denied.statusCode).toBe(404);
    } finally {
      globalThis.fetch = originalFetch;
      for (const key of vars) {
        if (before[key] === undefined) delete process.env[key];
        else process.env[key] = before[key];
      }
    }
  });
  test("AI failures lock the paid order for staff review rather than allowing unlimited retries", async () => {
    const required = {
      STUDIO_CUSTOMER_GENERATION_ENABLED: "true", STUDIO_SUPABASE_URL: "https://stub.supabase.test",
      STUDIO_SUPABASE_SERVICE_KEY: "test-db", STUDIO_ORDER_LINK_SECRET: "link-secret-".repeat(5),
      STUDIO_PREVIEW_SEAL_SECRET: "seal-secret-".repeat(5),
      STUDIO_PAYHERE_ENABLED: "true", PAYHERE_MERCHANT_ID: "merchant",
      PAYHERE_MERCHANT_SECRET: "gateway-secret",
      OPENAI_API_KEY: "fake-provider-key", STUDIO_AI_MODEL: "fake-provider-model",
    };
    const originals = Object.fromEntries(Object.keys(required).map(k => [k, process.env[k]]));
    const previousFetch = globalThis.fetch;
    Object.assign(process.env, required);
    let currentStatus = "deposit_paid";
    let aiCalls = 0;
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const address = String(url);
      if (address.includes("/rest/v1/studio_orders")) {
        if (init?.method === "PATCH") currentStatus = JSON.parse(String(init.body)).status;
        return new Response(JSON.stringify([{
          id, status: currentStatus, brief_type: "project", selected_offer: "landing",
          payhere_payment_id: "signed-payment-receipt", deposit_cents: 250,
          customer_token_hash: createHash("sha256").update(token).digest("hex"),
          brief: {
            projectName: "Example Cafe",
            idea: "Make a responsive landing site to show our new cafe to local visitors.",
            studioDetails: { sitePages: "About, Coffee, Contact" },
          },
        }]), { status: 200 });
      }
      if (address === "https://api.openai.com/v1/responses") {
        aiCalls++;
        return new Response("Provider unavailable", { status: 502 });
      }
      throw new Error("Unexpected request");
    }) as typeof fetch;
    try {
      const first = new StubResponse();
      await generateHandler(request({ id, token }) as never, first as never);
      const events = first.chunks.join("").trim().split("\n").map(x => JSON.parse(x));
      expect(events.at(-1).type).toBe("error");
      expect(events.some(x => x.type === "complete")).toBe(false);
      expect(currentStatus).toBe("needs_review");

      const second = new StubResponse();
      await generateHandler(request({ id, token }) as never, second as never);
      expect(second.statusCode).toBe(409);
      expect(aiCalls).toBe(1);
    } finally {
      globalThis.fetch = previousFetch;
      for (const key of Object.keys(required)) {
        if (originals[key] === undefined) delete process.env[key];
        else process.env[key] = originals[key];
      }
    }
  });

});
