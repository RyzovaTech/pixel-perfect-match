import { BUSINESS_WEBSITE, DRAFT_ADDONS, DRAFT_RECURRING } from "./wholesale";

export type SellerConfig = Readonly<{ origin: string; supabaseUrl: string; publishableKey: string }>;
const COOKIE = "__Host-studio-seller";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const MAX_BODY = 4096;
const CORE = "https://tzdoixizwhsuodkfwpim.supabase.co";
const asRecord = (v: unknown): Record<string, unknown> | null => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;

export function sellerConfig(runtime: unknown): SellerConfig | null {
  const env = asRecord(runtime);
  function value(key: string): string {
    const v = env?.[key] ?? (typeof process !== "undefined" ? process.env[key] : undefined);
    return typeof v === "string" ? v : "";
  }
  if (value("STUDIO_SELLER_ENABLED") !== "true") return null;
  const origin = value("STUDIO_SELLER_ORIGIN");
  const url = value("STUDIO_SUPABASE_URL");
  const key = value("STUDIO_SUPABASE_PUBLISHABLE_KEY");
  if (url !== CORE || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return null;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "https:" || parsed.origin !== origin) return null;
    return { origin, supabaseUrl: url, publishableKey: key };
  } catch { return null; }
}

const baseHeaders = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
function page(title: string, body: string, status = 200, extra: Record<string, string> = {}) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} | Ryzova Studio</title><style>
  *{box-sizing:border-box}body{margin:0;background:#101216;color:#f1f4fa;font:16px system-ui,sans-serif;line-height:1.55}main{max-width:1000px;margin:auto;padding:32px 24px 70px}header{display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid #303744;padding-bottom:20px}h1{font-size:clamp(30px,5vw,48px);line-height:1.12;margin:36px 0 16px}h2{font-size:20px}p,li{color:#c4cbd8}a{color:#adc2ff}label{display:block;margin:18px 0 4px}input{width:100%;padding:12px;color:inherit;background:#161a22;border:1px solid #778298;border-radius:8px;font:inherit}button{padding:12px 18px;background:#c2d0ff;color:#14203e;border:0;border-radius:8px;font:inherit;font-weight:700;cursor:pointer}form.login{max-width:400px}form.login button{margin-top:24px;width:100%}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px}.card{padding:20px;border:1px solid #343b49;border-radius:14px;background:#171b23}.note{border-left:3px solid #b8a16a;padding:12px 16px;background:#1d2027}.price{font-size:30px;font-weight:800;color:#f1f4fa}ul{padding-left:20px}footer{margin-top:40px;color:#a3aec2;font-size:14px}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #e0c583;outline-offset:3px}
  </style></head><body><main><header><strong>RYZOVA STUDIO</strong><a href="/">Public website</a></header>${body}<footer>Rise over Horizon.</footer></main></body></html>`, { status, headers: { ...baseHeaders, ...extra } });
}
function unavailable() { return page("Not found", "<h1>Page not found</h1><p>This workspace is unavailable.</p>", 404); }
function login(message = "", status = 200, extra: Record<string,string> = {}) {
  return page("Seller access", `<h1>Seller access</h1><p>Invitation-only access for approved Ryzova Studio resellers.</p>${message ? `<p role="alert" class="note">${message}</p>` : ""}<form class="login" action="/seller/login" method="post"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required maxlength="254"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="1024"><button>Sign in</button></form><p>Need access or assistance? <a href="mailto:support@ryzova.com">Contact Ryzova</a>.</p>`, status, extra);
}
function money(cents: number) { return new Intl.NumberFormat("en-US", {style:"currency",currency:"USD"}).format(cents/100); }
function dashboard() {
  return page("Private seller workspace", `<h1>Your business workspace</h1><p class="note">Private preview · illustrative wholesale rates only. No order, invoice or payment can be created yet.</p><form action="/seller/logout" method="post"><button>Sign out</button></form><h2>Wholesale catalogue</h2><div class="grid"><section class="card"><h2>${BUSINESS_WEBSITE.name}</h2><p class="price">${money(BUSINESS_WEBSITE.baseCents)}</p><ul>${BUSINESS_WEBSITE.included.map(v=>`<li>${v}</li>`).join("")}</ul></section><section class="card"><h2>Optional add-ons</h2><ul>${Object.values(DRAFT_ADDONS).map(v=>`<li>${v.name}: ${money(v.cents)}</li>`).join("")}${Object.values(DRAFT_RECURRING).map(v=>`<li>${v.name}: ${money(v.cents)}/month</li>`).join("")}</ul><p>Paid external services are separate. All scopes and rates require final approval.</p></section></div><h2>Operations</h2><div class="grid"><section class="card"><h2>Orders & payments</h2><p>Not enabled. No live order data is connected.</p></section><section class="card"><h2>Projects & deliveries</h2><p>Not enabled. Full verified settlement and QA are required for handoff.</p></section><section class="card"><h2>Seller academy</h2><p>You own your customer, brand and retail price. Ryzova provides agreed engineering and does not solicit your customers. Never promise unapproved features or deadlines.</p></section><section class="card"><h2>Support</h2><p>Ask about scope, technical questions or delivery.</p><a href="mailto:support@ryzova.com">Email Ryzova</a></section></div>`);
}
const clearCookie = `${COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`;
function sessionCookie(token: string, expiresIn: number) {
  return `${COOKIE}=${token}; Path=/; Max-Age=${Math.min(3600, Math.floor(expiresIn))}; Secure; HttpOnly; SameSite=Strict`;
}
function sessionToken(request: Request): string | null {
  const matches = (request.headers.get("Cookie") ?? "").split(";").map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+"="));
  if (matches.length !== 1) return null;
  const token = matches[0]?.slice(COOKIE.length+1) ?? "";
  return token.length <= 3500 && TOKEN.test(token) ? token : null;
}
async function verifyUser(config: SellerConfig, token: string, fetcher: typeof fetch): Promise<boolean> {
  const response = await fetcher(config.supabaseUrl+"/auth/v1/user", { headers: { apikey: config.publishableKey, Authorization: "Bearer "+token }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
  if (!response.ok) return false;
  const user = asRecord(await response.json());
  const meta = asRecord(user?.["app_metadata"]);
  // Reject MFA-enrolled accounts until a qualified MFA challenge flow is implemented.
  const factors = user?.["factors"];
  return typeof user?.["id"] === "string" && UUID.test(user["id"]) &&
    user["is_anonymous"] === false && user["role"] === "authenticated" &&
    meta?.["studio_reseller"] === "active" &&
    (factors === undefined || (Array.isArray(factors) && factors.length === 0));
}
async function form(request: Request) {
  if (!(request.headers.get("Content-Type") ?? "").toLowerCase().startsWith("application/x-www-form-urlencoded")) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, raw = "";
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); return null; }
      raw += decoder.decode(value, {stream:true});
    }
    raw += decoder.decode();
  } finally { reader.releaseLock(); }
  return new URLSearchParams(raw);
}
function redirect(cookie: string) {
  return new Response(null, {status:303, headers:{...baseHeaders, Location:"/seller", "Set-Cookie":cookie}});
}
export async function handleSellerRequest(request: Request, config: SellerConfig | null, fetcher: typeof fetch = fetch): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/seller" && !url.pathname.startsWith("/seller/")) return null;
  if (!config || url.origin !== config.origin) return unavailable();
  const path = url.pathname;
  if (path !== "/seller" && path !== "/seller/login" && path !== "/seller/logout") return unavailable();
  try {
    if (request.method === "GET" && path === "/seller") {
      const token = sessionToken(request);
      if (!token) return login();
      return await verifyUser(config, token, fetcher) ? dashboard() : login("Access unavailable. Please sign in again.", 401, {"Set-Cookie":clearCookie});
    }
    if (request.method !== "POST" || path === "/seller") return page("Method not allowed", "<h1>Method not allowed</h1>", 405, {Allow:path === "/seller" ? "GET" : "POST"});
    if (request.headers.get("Origin") !== config.origin) return page("Access denied", "<h1>Access denied</h1>", 403);
    if (path === "/seller/logout") return redirect(clearCookie);
    const fields = await form(request);
    const email = fields?.get("email")?.trim() ?? "", password = fields?.get("password") ?? "";
    if (!fields || fields.getAll("email").length !== 1 || fields.getAll("password").length !== 1 || !email || email.length > 254 || !password || password.length > 1024) return login("Invalid sign-in details.", 400);
    const response = await fetcher(config.supabaseUrl+"/auth/v1/token?grant_type=password", {
      method:"POST", headers:{apikey:config.publishableKey, "Content-Type":"application/json"},
      body:JSON.stringify({email,password}), cache:"no-store", redirect:"error", signal:AbortSignal.timeout(8000),
    });
    if (!response.ok) return login("Sign-in unavailable. Check your details or contact support.", response.status === 429 ? 429 : 401);
    const data = asRecord(await response.json());
    const token = data?.["access_token"], expires = data?.["expires_in"];
    if (typeof token !== "string" || token.length > 3500 || !TOKEN.test(token) || typeof expires !== "number" || !Number.isFinite(expires) || expires < 1 || !(await verifyUser(config, token, fetcher))) return login("Sign-in unavailable. Check your details or contact support.",401);
    return redirect(sessionCookie(token, expires));
  } catch { return page("Temporarily unavailable", "<h1>Temporarily unavailable</h1><p>Try again later or contact support.</p>", 503); }
}
