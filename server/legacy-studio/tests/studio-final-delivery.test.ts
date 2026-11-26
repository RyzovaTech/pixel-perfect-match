import { afterEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import previewHandler from "../api/studio-customer-preview";
import checkoutHandler from "../api/studio-checkout";
import notifyHandler from "../api/studio-payhere-notify";

import { sealCustomerArtifact } from "../api/_studio-customer";
import type { StudioOrder } from "../api/_studio-db";
import type { StudioArtifact } from "../api/_studio-engine";

const id = "11111111-2222-4333-8444-555555555555";
const token = "ab".repeat(32);
const merchant = "merchant-test";
const secret = "gateway-test-secret";
const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();

type StubRequest = EventEmitter & {
  method: string; headers: Record<string, string>; body: unknown;
};
class StubResponse extends EventEmitter {
  statusCode = 200;
  headers: Record<string, string> = {};
  chunks: (string | Buffer)[] = [];
  writableEnded = false;
  setHeader(name: string, value: string) { this.headers[name.toLowerCase()] = value; }
  flushHeaders() {}
  write(value: string | Buffer) { this.chunks.push(value); return true; }
  end(value?: string | Buffer) {
    if (value) this.chunks.push(value);
    this.writableEnded = true;
    return this;
  }
  text() { return this.chunks.map((c) => c.toString()).join(""); }
  json() { return JSON.parse(this.text()); }
}
function req(body: unknown, origin = "https://www.ryzova.com"): StubRequest {
  return Object.assign(new EventEmitter(), {
    method: "POST", body, headers: {
      origin, host: "www.ryzova.com", "content-type": "application/json",
    },
  });
}
function payment(stage: "deposit" | "final", amount: string, paymentId: string, status = "2") {
  const orderId = "studio-" + id + "-" + stage;
  return {
    merchant_id: merchant, order_id: orderId, payment_id: paymentId,
    payhere_amount: amount, payhere_currency: "USD", status_code: status,
    md5sig: md5(merchant + orderId + amount + "USD" + status + md5(secret)),
  };
}
const env = {
  STUDIO_CUSTOMER_GENERATION_ENABLED: "true",
  STUDIO_SUPABASE_URL: "https://studio-stub.supabase.test",
  STUDIO_SUPABASE_SERVICE_KEY: "test-service-secret",
  STUDIO_ORDER_LINK_SECRET: "test-private-link-secret-".repeat(3),
  STUDIO_PAYHERE_ENABLED: "true",
  PAYHERE_MERCHANT_ID: merchant,
  PAYHERE_MERCHANT_SECRET: secret,
  OPENAI_API_KEY: "test-ai-provider-key",
  STUDIO_AI_MODEL: "test-model",
  STUDIO_PREVIEW_SEAL_SECRET: "test-preview-seal-secret-".repeat(3),
};
const envBefore = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
const oldFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = oldFetch;
  for (const key of Object.keys(env)) {
    if (envBefore[key] === undefined) delete process.env[key];
    else process.env[key] = envBefore[key];
  }
});

describe("Studio approval → final payment → source release", () => {
  test("blocks delivery until signed final payment, then releases ZIP bound to the private receipt", async () => {
    Object.assign(process.env, env);
    let status = "preview_ready";
    let auditStatus = "";
    const order: StudioOrder = {
      id, submission_key: "test-submission", status, brief_type: "project", selected_offer: "landing",
      customer_name: "Example Customer", customer_email: "customer@example.test",
      customer_token_hash: createHash("sha256").update(token).digest("hex"),
      quote_total_cents: 1001, deposit_cents: 501, quote_currency: "USD",
      quote_description: "One-page static site with review and source delivery",
      quote_expires_at: "2026-12-01T00:00:00.000Z",
      payhere_payment_id: "verified-advance-payment", created_at: "2026-11-21T00:00:00.000Z",
      brief: {},
    };
    const site: StudioArtifact = {
      kind: "static_website", mode: "ai_blueprint", packageId: "landing",
      summary: "Static landing-page draft with reviewed copy and visual",
      validation: [{ label: "Static checks passed", passed: true }],
      files: [
        { name: "index.html", content: "<!doctype html><html lang=\"en\"><body><h1>Hello Coffee</h1></body></html>" },
        { name: "studio-plan.json", content: "{\"projectName\":\"Hello Coffee\"}" },
      ],
    };
    const previewToken = sealCustomerArtifact(order, site);
    globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const address = String(url);
      if (address.includes("/rest/v1/studio_orders")) {
        if (init?.method === "PATCH") {
          const expected = new URL(address).searchParams.get("status");
          if (expected !== "eq." + status) {
            return new Response("[]", { status: 200 });
          }
          status = (JSON.parse(String(init.body)) as { status: string }).status;
        }
        return new Response(JSON.stringify([{ ...order, status }]), { status: 200 });
      }
      if (address.includes("/rest/v1/studio_payment_events")) {
        auditStatus = (JSON.parse(String(init?.body)) as { event_status: string }).event_status;
        return new Response(null, { status: 201 });
      }
      throw new Error("Unexpected request: " + address);
    }) as typeof fetch;

    const preApprovedCheckout = new StubResponse();
    await checkoutHandler(req({ id, token, stage: "final", previewToken,
      phone: "+94112223344", city: "Colombo", address: "Test Street", country: "Sri Lanka",
    }) as never, preApprovedCheckout as never);
    expect(preApprovedCheckout.statusCode).toBe(409);

    const approved = new StubResponse();
    await previewHandler(req({ id, token, previewToken, action: "approve", confirmed: true }) as never, approved as never);
    expect(approved.statusCode).toBe(200);
    expect(status).toBe("final_pending");
    expect(approved.json().finalBalanceCents).toBe(500);

    const unpaidSource = new StubResponse();
    await previewHandler(req({ id, token, previewToken, action: "download" }) as never, unpaidSource as never);
    expect(unpaidSource.statusCode).toBe(409);
    expect(unpaidSource.text()).not.toContain("<!doctype");

    const checkout = new StubResponse();
    await checkoutHandler(req({ id, token, stage: "final", previewToken,
      phone: "+94112223344", city: "Colombo", address: "Test Street", country: "Sri Lanka",
    }) as never, checkout as never);
    expect(checkout.statusCode).toBe(200);
    const result = checkout.json();
    expect(result.fields.amount).toBe("5.00");
    expect(result.fields.order_id).toBe("studio-" + id + "-final");
    expect(result.fields.hash).toBe(md5(
      merchant + result.fields.order_id + "5.00" + "USD" + md5(secret)
    ));

    const forged = new StubResponse();
    await notifyHandler(req({ ...payment("final", "5.00", "final-payment-001"), md5sig: "0".repeat(32) }) as never, forged as never);
    expect(forged.statusCode).toBe(403);
    expect(status).toBe("final_pending");

    const wrongAmount = new StubResponse();
    await notifyHandler(req(payment("final", "6.00", "final-payment-001")) as never, wrongAmount as never);
    expect(wrongAmount.statusCode).toBe(400);
    expect(status).toBe("final_pending");

    const verified = new StubResponse();
    await notifyHandler(req(payment("final", "5.00", "final-payment-001")) as never, verified as never);
    expect(verified.statusCode).toBe(200);
    expect(status).toBe("paid");
    expect(auditStatus).toBe("2-final");

    const unauthorized = new StubResponse();
    await previewHandler(req({ id, token: "cd".repeat(32), previewToken, action: "download" }) as never, unauthorized as never);
    expect(unauthorized.statusCode).toBe(404);

    const badReceipt = new StubResponse();
    await previewHandler(req({ id, token, action: "download", previewToken: previewToken.slice(0, -4) + "ABCD" }) as never, badReceipt as never);
    expect(badReceipt.statusCode).toBe(422);

    const source = new StubResponse();
    await previewHandler(req({ id, token, previewToken, action: "download" }) as never, source as never);
    expect(source.statusCode).toBe(200);
    expect(source.headers["content-type"]).toBe("application/zip");
    expect(source.chunks.some(c => Buffer.isBuffer(c) && c.subarray(0, 2).toString() === "PK")).toBe(true);
    expect(status).toBe("delivered");

    const retry = new StubResponse();
    await previewHandler(req({ id, token, previewToken, action: "download" }) as never, retry as never);
    expect(retry.statusCode).toBe(200);

    // PayHere may repeat the original deposit notification days after settlement.
    const duplicateAdvance = new StubResponse();
    await notifyHandler(req(payment("deposit", "5.01", "verified-advance-payment")) as never, duplicateAdvance as never);
    expect(duplicateAdvance.statusCode).toBe(200);
    expect(status).toBe("delivered");
  });

  test("source remains locked when a client invents a paid status or skips approval", async () => {
    Object.assign(process.env, env);
    const unauthorized = new StubResponse();
    globalThis.fetch = (async (url: RequestInfo | URL) => {
      if (String(url).includes("/rest/v1/studio_orders")) {
        return new Response(JSON.stringify([{
          id, status: "preview_ready", brief_type: "project",
          selected_offer: "landing", deposit_cents: 501,
          quote_total_cents: 1001, quote_currency: "USD",
          payhere_payment_id: "verified-advance-payment",
          customer_token_hash: createHash("sha256").update(token).digest("hex"),
        }]), { status: 200 });
      }
      throw Error("Unexpected");
    }) as typeof fetch;
    await previewHandler(req({ id, token, action: "download", status: "paid", previewToken: "fake" }) as never, unauthorized as never);
    expect(unauthorized.statusCode).toBe(409);
  });
});
