import { describe, it, expect } from "vitest";
import { secureStudioResponse } from "@/lib/studio/response-security";
describe("Studio response privacy", () => {
  it.each(["/seller", "/seller/orders", "/api/order", "/_server/action"])("prevents caching %s", path => {
    const response = secureStudioResponse(new Request("https://studio.example" + path), new Response("test", { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=600" } }));
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    if (path.startsWith("/seller")) expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow, noarchive");
  });
  it("preserves immutable public assets", () => {
    const response = secureStudioResponse(new Request("https://studio.example/assets/app.js"), new Response("js", { headers: { "Content-Type": "application/javascript", "Cache-Control": "public, max-age=31536000, immutable" } }));
    expect(response.headers.get("Cache-Control")).toContain("immutable");
  });
});
