import { BUSINESS_WEBSITE, DRAFT_ADDONS, DRAFT_RECURRING } from "./wholesale";
import { parseConfiguration, requestPayload, PACKAGES } from "./configuration";
import { studioRead, studioInsert, type StudioTable } from "./data.server";
import {escapeText,sellerNav,describeOrder,packageLabel,findAcademy,scopePrefill,parseScopePrefill} from "./seller-ui.server";
import {fetchSourceArchive,validManifest} from "./delivery.server";
import {assurance,authSession,sellerIdentity,challengeSeller,logoutSeller} from "./mfa.server";

export type SellerConfig = Readonly<{ origin: string; supabaseUrl: string; publishableKey: string; backendEnabled?: boolean; deliveryEnabled?: boolean; captchaSiteKey?: string }>;
const COOKIE = "__Host-studio-seller";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const MAX_BODY = 4096;
const CORE = "https://tzdoixizwhsuodkfwpim.supabase.co";
const ACCOUNT_PORTAL = "https://account.ryzova.com/";
const PRODUCTION_ORIGIN = "https://studio.ryzova.com";
const CAPTCHA_ORIGIN = "https://challenges.cloudflare.com";
const SITE_KEY = /^[A-Za-z0-9_-]{10,100}$/;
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
    const backend = value("STUDIO_BACKEND_ENABLED") === "true";
    const captchaSiteKey = value("STUDIO_TURNSTILE_SITE_KEY");
    const production = origin === PRODUCTION_ORIGIN || value("VERCEL_ENV") === "production";
    // No metadata-only or CAPTCHA-free production seller mode.
    if (production && (origin !== PRODUCTION_ORIGIN || !backend || !SITE_KEY.test(captchaSiteKey))) return null;
    if (captchaSiteKey && !SITE_KEY.test(captchaSiteKey)) return null;
    return { origin, supabaseUrl: url, publishableKey: key, ...(backend ? {backendEnabled:true,...(value("STUDIO_DELIVERY_ENABLED")==="true"?{deliveryEnabled:true}:{})} : {}), ...(captchaSiteKey ? {captchaSiteKey} : {}) };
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
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title} | Ryzova Studio</title><style>:root{color-scheme:dark;--emerald:oklch(0.72 0.17 160);--royal:oklch(0.6 0.2 265);--royal-deep:oklch(0.35 0.18 265);--gold:oklch(0.8 0.14 85);--primary:oklch(0.64 0.17 160);--on-primary:oklch(0.145 0.031 245)}
  
  *{box-sizing:border-box}body{margin:0;background:#101216;color:#f1f4fa;font:16px Manrope,system-ui,sans-serif;line-height:1.55}main{max-width:1120px;margin:auto;padding:clamp(16px,4vw,32px) clamp(12px,4vw,24px) 60px}header{display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:1px solid #303744;padding-bottom:20px}h1{font-size:clamp(30px,5vw,48px);line-height:1.12;margin:36px 0 16px}h2{font-size:20px}p,li{color:#c4cbd8}a{color:var(--emerald)}label{display:block;margin:18px 0 4px}input{width:100%;padding:12px;color:inherit;background:#161a22;border:1px solid #778298;border-radius:8px;font:inherit}button{padding:12px 18px;background:var(--primary);color:var(--on-primary);border:0;border-radius:8px;font:inherit;font-weight:700;cursor:pointer}form.login{max-width:400px}form.login button{margin-top:24px;width:100%}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px}.card{padding:20px;border:1px solid #343b49;border-radius:14px;background:#171b23}.note{border-left:3px solid var(--gold);padding:12px 16px;background:#1d2027}.price{font-size:30px;font-weight:800;color:#f1f4fa}ul{padding-left:20px}footer{margin-top:40px;color:var(--gold);font-size:14px}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid var(--emerald);outline-offset:3px}header{flex-wrap:wrap}h1,h2,h3,p,dd,code,summary{overflow-wrap:anywhere}select,textarea{width:100%;min-width:0;padding:12px;background:#161a22;color:inherit;border:1px solid #778298;border-radius:8px;font:inherit}input[type=checkbox]{width:auto;min-width:20px;min-height:20px;vertical-align:middle;accent-color:var(--emerald)}button,a,summary{touch-action:manipulation}button{min-height:44px}button.secondary{background:#252d3a;color:#f1f4fa;border:1px solid #778298}.workspace-nav{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:20px 0}.workspace-nav a{padding:12px 14px;border-radius:8px;text-decoration:none;color:#f1f4fa;min-height:44px}.workspace-nav a[aria-current=page]{background:color-mix(in oklab, var(--royal-deep) 35%, #171b23);border:1px solid var(--emerald)}.workspace-nav form{margin-left:auto}section.card{min-width:0;margin-bottom:12px}dl{margin:12px 0}dt{font-size:13px;color:#a3aec2;margin-top:8px}dd{margin:0}hr{border:0;border-top:1px solid #343b49}details{border-top:1px solid #343b49;padding:10px 0}summary{cursor:pointer;min-height:44px;padding:8px 0}.step-list{padding-left:24px}.status{display:inline-block;padding:4px 10px;border:1px solid #778298;border-radius:20px;color:#f1f4fa}.skip-link{position:absolute;left:12px;top:8px;transform:translateY(-200%);background:var(--primary);color:var(--on-primary);padding:12px}.skip-link:focus{transform:none}.action-link{display:inline-block;padding:12px 16px;background:var(--primary);color:var(--on-primary);border-radius:8px;font-weight:700;text-decoration:none}@media(max-width:480px){.workspace-nav form{margin-left:0}.workspace-nav a{padding:10px}.card{padding:14px}h1{margin-top:24px}}
  </style></head><body><a class="skip-link" href="#main-content">Skip to content</a><main id="main-content" tabindex="-1"><header><strong>RYZOVA STUDIO</strong><a href="/">Public website</a></header>${body}<footer>Rise over Horizon.</footer></main></body></html>`, { status, headers: { ...baseHeaders, ...extra } });
}
function unavailable() { return page("Not found", "<h1>Page not found</h1><p>This workspace is unavailable.</p>", 404); }
function loginPage(message = "", status = 200, extra: Record<string,string> = {}, captchaSiteKey?: string) {
  const captcha = captchaSiteKey && SITE_KEY.test(captchaSiteKey) ? `<p>Complete the security check before signing in.</p><div class="cf-turnstile" data-sitekey="${captchaSiteKey}" data-theme="dark"></div><script src="${CAPTCHA_ORIGIN}/turnstile/v0/api.js" async defer></script><noscript><p>JavaScript is required for the sign-in security check.</p></noscript>` : "";
  const headers = captcha ? {...extra,"Content-Security-Policy":baseHeaders["Content-Security-Policy"]+`; script-src ${CAPTCHA_ORIGIN}; frame-src ${CAPTCHA_ORIGIN}`} : extra;
  return page("Seller access", `<h1>Seller access</h1><p>Sign in with your existing Ryzova Account. Studio access is invitation-only and requires separate reseller approval and authenticator verification.</p>${message ? `<p role="alert" class="note">${message}</p>` : ""}<form class="login" action="/seller/login" method="post"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required maxlength="254"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="1024">${captcha}<button>Sign in</button></form><p><a href="${ACCOUNT_PORTAL}" rel="noreferrer">Create or manage your Ryzova Account / reset your password</a>. Return here to sign in after account management. Creating an account does not grant Studio access.</p><p>Need reseller approval or authenticator assistance? <a href="mailto:support@ryzova.com">Contact Ryzova</a>.</p>`, status, headers);
}
function money(cents: number) { return new Intl.NumberFormat("en-US", {style:"currency",currency:"USD"}).format(cents/100); }
function dashboard(backendEnabled = false,deliveryEnabled = false) {
  return page("Private seller workspace", `<h1>Your business workspace</h1><p class="note">Private preview · illustrative wholesale rates only. ${backendEnabled?"Scope requests can be submitted; no checkout or automated payment is enabled.":"No order, invoice or payment can be created yet."}</p>${sellerNav("/seller",backendEnabled,deliveryEnabled)}<section class="card"><h2>Start here</h2><ol class="step-list"><li>Configure a package and review the draft estimate.</li><li>Agree requirements with your customer before submitting a scope request.</li><li>Track approved orders, verified payments, reviews and delivery.</li></ol><a class="action-link" href="/seller/configure">Configure a package</a></section><h2>Wholesale catalogue</h2><div class="grid"><section class="card"><h2>${BUSINESS_WEBSITE.name}</h2><p class="price">${money(BUSINESS_WEBSITE.baseCents)}</p><ul>${BUSINESS_WEBSITE.included.map(v=>`<li>${v}</li>`).join("")}</ul></section><section class="card"><h2>Optional add-ons</h2><ul>${Object.values(DRAFT_ADDONS).map(v=>`<li>${v.name}: ${money(v.cents)}</li>`).join("")}${Object.values(DRAFT_RECURRING).map(v=>`<li>${v.name}: ${money(v.cents)}/month</li>`).join("")}</ul><p>Paid external services are separate. All scopes and rates require final approval.</p></section></div><h2>Operations</h2><div class="grid"><section class="card"><h2>Orders & payments</h2><p>${backendEnabled?"View your requests, approved orders and invoices in the orders workspace.":"Not enabled. No live order data is connected."}</p></section><section class="card"><h2>Projects & deliveries</h2><p>Full verified settlement and QA are required for handoff. ${deliveryEnabled?"Review and download authorized releases in Delivery.":"Source delivery is not enabled."}</p></section><section class="card"><h2>Seller academy</h2><p>You own your customer, brand and retail price. Ryzova provides agreed engineering and does not solicit your customers. Never promise unapproved features or deadlines.</p></section><section class="card"><h2>Support</h2><p>Ask about scope, technical questions or delivery.</p><p><a href="${ACCOUNT_PORTAL}" rel="noreferrer">Manage your Ryzova Account</a>. Account management does not change Studio permissions.</p><a href="mailto:support@ryzova.com">Email Ryzova</a></section></div>`);
}
function configure(fields?: URLSearchParams, error = false, config?: SellerConfig) {
 const v = fields ? parseConfiguration(fields) : null;
 const selected = v?.packageId ?? "business-website";
 const n = (key: keyof typeof DRAFT_ADDONS) => v?.addons[key] ?? 0;
 const checkbox=(key: string, label:string, checked:boolean)=>`<label><input style="width:auto" type="checkbox" name="${key}" value="1"${checked?" checked":""}> ${label}</label>`;
 const quote = v?.estimate;
 return page("Configure package", `${sellerNav("/seller/configure",config?.backendEnabled,config?.deliveryEnabled)}<h1>Configure your wholesale package</h1><p class="note">Draft estimate only. No payment or order is created. All rates and delivery scope require approval.</p>${error?'<p role="alert">Check the package and input values.</p>':""}<div class="grid"><section class="card"><form action="/seller/configure" method="post"><label for="package">Package</label><select id="package" name="package" style="width:100%;padding:12px">${Object.entries(PACKAGES).map(([id,label])=>`<option value="${id}"${id===selected?" selected":""}>${label}</option>`).join("")}</select><p>Only Business Website has provisional rates; other packages require manual quotation.</p><label for="extraPage">Additional standard pages (0–10)</label><input id="extraPage" name="extraPage" type="number" min="0" max="10" value="${n("extraPage")}">${checkbox("authentication","Authentication (+$100)",!!n("authentication"))}${checkbox("database","Basic database/dashboard (+$50)",!!n("database"))}<label for="minorRevision">Additional minor revisions ($10 each)</label><input id="minorRevision" name="minorRevision" type="number" min="0" max="10" value="${n("minorRevision")}">${checkbox("hosting","Managed hosting ($40/month)",!!v?.recurring.includes("hosting"))}${checkbox("maintenance","Maintenance ($50/month)",!!v?.recurring.includes("maintenance"))}<label for="retail">Your retail price (USD, optional)</label><input id="retail" name="retail" type="number" min="0" step=".01" max="9999999.99" value="${v?.retailCents==null?"":(v.retailCents/100).toFixed(2)}"><p><button>Calculate estimate</button></p></form></section><section class="card"><h2>Estimate</h2>${quote?`<ul>${quote.oneTimeLines.map(l=>`<li>${escapeText(l.label)} × ${l.quantity}: ${money(l.cents)}</li>`).join("")}</ul><p>One-time total</p><p class="price">${money(quote.totalCents)}</p><p>Proposed advance: ${money(quote.advanceCents)}</p><p>Proposed balance: ${money(quote.finalCents)}</p><p>Recurring: ${money(quote.monthlyCents)}/month</p>${v?.marginCents==null?"":`<p>Gross retail margin: ${money(v.marginCents)} before expenses</p>`}`:v?"<p>Request a custom quotation through support. No automatic fixed price is available.</p>":"<p>Select a package and calculate your estimate.</p>"}${v&&config?.backendEnabled?`<p><a class="action-link" href="/seller/orders?${escapeText(scopePrefill(v).toString())}#scope-request">Continue to scope request</a></p><p>Retail price stays private and is not transferred.</p>`:""}<p>Paid third-party services are separate. Minor revisions exclude new features; agreed-scope defects are not paid changes.</p></section></div>`);
}
function academy(config:SellerConfig,query="") {
 const search=query.trim().slice(0,100),result=findAcademy(search);
 return page("Seller Academy",`${sellerNav("/seller/academy",config.backendEnabled,config.deliveryEnabled)}<h1>Seller Academy</h1><p>Use these draft guidance notes during discovery. Confirm all scope, terms and delivery dates with Ryzova before promising them.</p><form method="get" action="/seller/academy" role="search"><label for="q">Search questions and sales resources</label><input id="q" name="q" type="search" maxlength="100" value="${escapeText(search)}"><p><button>Search</button> <a href="/seller/academy">Clear search</a></p></form><p role="status">${result.count} questions · ${result.resources.length} templates</p>${result.topics.length?`<nav aria-label="Academy topics" class="workspace-nav">${result.topics.map((topic,i)=>`<a href="#topic-${i}">${escapeText(topic.title)}</a>`).join("")}</nav>`:"<p>No matching questions. Try another keyword or contact Ryzova.</p>"}${result.topics.map((topic,i)=>`<section class="card" id="topic-${i}"><h2>${escapeText(topic.title)}</h2>${topic.entries.map(entry=>`<details${search?" open":""}><summary>${escapeText(entry.q)}</summary><p>${escapeText(entry.a)}</p></details>`).join("")}</section>`).join("")}<h2>Sales resources and templates</h2>${result.resources.map(resource=>`<section class="card"><h3>${escapeText(resource.title)}</h3><p style="white-space:pre-wrap">${escapeText(resource.body)}</p></section>`).join("")||"<p>No matching templates.</p>"}<p><a href="mailto:support@ryzova.com">Ask Ryzova a technical question</a></p>`);
}

async function orders(config: SellerConfig, token: string, fetcher: typeof fetch, prefill = new URLSearchParams()) {
 if (!config.backendEnabled) return page("Orders","<p><a href='/seller'>Back to workspace</a></p><h1>Orders</h1><p>Backend is not enabled. No request can be recorded.</p>",503);
 const names: StudioTable[] = ["requests","orders","invoices","milestones","changes"];
 const [requests=[],approved=[],invoices=[],milestones=[],changes=[]]=await Promise.all(names.map(name=>studioRead(config,token,name,fetcher)));
 const selected=parseScopePrefill(prefill);
 const render=(title:string,rows:Record<string,unknown>[],keys:string[])=>`<section class="card"><h2>${title}</h2>${rows.length?rows.map(row=>`<dl>${keys.map(k=>`<dt>${escapeText(k.replaceAll("_"," "))}</dt><dd>${escapeText(k.endsWith("_cents")&&typeof row[k]==="number"?money(row[k] as number):String(row[k]??""))}</dd>`).join("")}</dl><hr>`).join(""):"<p>No records.</p>"}</section>`;
 return page("Orders",`${sellerNav("/seller/orders",config.backendEnabled,config.deliveryEnabled)}<h1>Orders &amp; project tracking</h1><p class="note">Scope requests are not payable orders. Invoices are issued only by Ryzova after approval. Do not include customer credentials or unnecessary personal information.</p><section class="card" id="scope-request"><h2>Submit a scope request</h2><p>Review any prefilled configuration before submitting. It is not an approved quote.</p><form method="post" action="/seller/orders"><label for="reference">Your internal project reference (not customer contact)</label><input id="reference" name="reference" maxlength="100" required><label for="package">Package</label><select id="package" name="package">${Object.entries(PACKAGES).map(([id,label])=>`<option value="${id}"${id===selected.packageId?" selected":""}>${label}</option>`).join("")}</select><label for="brief">Requirements (20–2000 characters)</label><textarea id="brief" name="brief" minlength="20" maxlength="2000" required style="width:100%;min-height:120px"></textarea><label>Additional pages<input name="extraPage" type="number" min="0" max="10" value="${selected.addons.extraPage}"></label><label><input style="width:auto" name="authentication" type="checkbox" value="1"${selected.addons.authentication?" checked":""}> Authentication</label><label><input style="width:auto" name="database" type="checkbox" value="1"${selected.addons.database?" checked":""}> Database module</label><label>Extra revision rounds<input name="minorRevision" type="number" min="0" max="10" value="${selected.addons.minorRevision}"></label><label><input style="width:auto" name="hosting" type="checkbox" value="1"${selected.recurring.includes("hosting")?" checked":""}> Hosting</label><label><input style="width:auto" name="maintenance" type="checkbox" value="1"${selected.recurring.includes("maintenance")?" checked":""}> Maintenance</label><p><button>Submit scope request</button></p></form></section><div class="grid">${render("Scope requests",requests.map(r=>({...r,package_id:packageLabel(r["package_id"])})),["client_ref","package_id","created_at"])}<section class="card"><h2>Approved orders</h2>${approved.map(o=>{const stage=describeOrder(o);return `<article><p class="status">${escapeText(stage.label)}</p><p>${escapeText(stage.next)}</p><dl><dt>Order ID</dt><dd>${escapeText(String(o["id"]??""))}</dd><dt>Approved one-time total</dt><dd>${typeof o["total_cents"]==="number"?money(o["total_cents"]):"Unavailable"}</dd><dt>Advance</dt><dd>${typeof o["advance_cents"]==="number"?money(o["advance_cents"]):"Unavailable"}</dd><dt>Monthly services</dt><dd>${typeof o["monthly_cents"]==="number"?money(o["monthly_cents"]):"Unavailable"}</dd></dl></article><hr>`;}).join("")||"<p>No approved orders.</p>"}</section>${render("Invoices",invoices,["id","order_id","milestone","amount_cents","currency","issued_at"])}${render("Project milestones",milestones,["order_id","label","completed_at"])}${render("Change requests",changes,["order_id","description","status"])}</div><section class="card"><h2>Request a scope change</h2><form method="post" action="/seller/changes"><label for="order">Order ID</label><select id="order" name="order" required><option value="">Select an eligible order</option>${approved.filter(o=>typeof o["id"]==="string"&&UUID.test(o["id"])&&o["hold"]===false&&["development","qa","awaiting-final"].includes(String(o["status"]))).map(o=>`<option value="${o["id"]}">${escapeText(String(o["id"]))} · ${escapeText(describeOrder(o).label)}</option>`).join("")}</select><label for="description">Change description</label><textarea id="description" name="description" minlength="10" maxlength="2000" required style="width:100%;min-height:100px"></textarea><p><button>Submit for review</button></p></form><p>New work requires a separate approved quotation. No automatic charge is created.</p></section>`);
}

async function deliveryWorkspace(config:SellerConfig,token:string,fetcher:typeof fetch){
 const [previews,acceptances,artifacts,orders]=await Promise.all([
  studioRead(config,token,"preview_reviews",fetcher),studioRead(config,token,"preview_acceptances",fetcher),studioRead(config,token,"source_artifacts",fetcher),studioRead(config,token,"orders",fetcher)]);
 const approved=new Set(acceptances.map(a=>a["preview_id"]));
 const cards=previews.filter(p=>typeof p["id"]==="string"&&UUID.test(p["id"])&&typeof p["order_id"]==="string"&&UUID.test(p["order_id"])&&typeof p["revision"]==="number"&&Number.isSafeInteger(p["revision"])).map(p=>{
  const latest=!previews.some(n=>n["order_id"]===p["order_id"]&&typeof n["revision"]==="number"&&n["revision"]>(p["revision"] as number));
  const order=orders.find(o=>o["id"]===p["order_id"]);
  const canAccept=latest&&!approved.has(p["id"])&&order?.["hold"]===false&&["development","qa"].includes(String(order["status"]));
  return `<section class="card"><h2>Preview revision ${p["revision"]}</h2><p>Order: ${escapeText(String(p["order_id"]))}</p><p>${escapeText(String(p["summary"]??""))}</p><p>Digest: <code style="overflow-wrap:anywhere">${escapeText(String(p["digest"]??""))}</code></p><p>${approved.has(p["id"])?"Accepted":latest?"Current revision":"Superseded"}</p>${canAccept?`<form method="post" action="/seller/delivery"><input type="hidden" name="preview" value="${p["id"]}"><label><input type="checkbox" style="width:auto" name="confirmed" value="yes" required> I reviewed this exact revision against the agreed scope.</label><button>Accept preview</button></form>`:""}</section>`;
 });
 const downloads=artifacts.map(r=>{
  const id=String(r["order_id"]??"");const m=validManifest(r,id);
  return m?`<section class="card"><h2>Source archive</h2><p>Order: ${id}</p><p>${m.size} bytes · SHA-256 <code style="overflow-wrap:anywhere">${m.hash}</code></p><a href="/seller/delivery/download?order=${id}">Download verified ZIP</a></section>`:"<section class='card'><p>Archive unavailable through this interface. Contact support.</p></section>";
 });
 return page("Reviews and delivery",`${sellerNav("/seller/delivery",config.backendEnabled,config.deliveryEnabled)}<h1>Reviews &amp; delivery</h1><p class="note">Review the exact preview through the agreed private channel before acceptance. Download availability requires verified settlement and release approval. No public sharing links.</p><h2>Preview records</h2><div class="grid">${cards.join("")||"<p>No preview records.</p>"}</div><h2>Released source archives</h2><div class="grid">${downloads.join("")||"<p>No available source archives.</p>"}</div>`);
}

const clearCookie = `${COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`;
function sessionCookie(token: string, expiresIn: number) {
  return `${COOKIE}=${token}; Path=/; Max-Age=${Math.min(3600, Math.floor(expiresIn))}; Secure; HttpOnly; SameSite=Strict`;
}
function sessionToken(request: Request, name = COOKIE): string | null {
  const matches = (request.headers.get("Cookie") ?? "").split(";").map(s=>s.trim()).filter(s=>s.startsWith(name+"="));
  if (matches.length !== 1) return null;
  const token = matches[0]?.slice(name.length+1) ?? "";
  return token.length <= 3500 && TOKEN.test(token) ? token : null;
}
const MFA_COOKIE="__Host-studio-mfa";
const clearMfa=MFA_COOKIE+"=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict";
async function verifyUser(config: SellerConfig, token: string, fetcher: typeof fetch): Promise<boolean> {
  // The exact token is validated by Auth before using its assurance claim.
  const user=await sellerIdentity(config,token,fetcher);
  if(!user||!user.factors.length||assurance(token)!=="aal2")return false;
  if(!config.backendEnabled)return true;
  const rows=await studioRead(config,token,"members",fetcher);
  return rows.length===1&&rows[0]?.["user_id"]===user.id;
}
function mfaPage(factors:string[],token:string,expires:number){
 const r=page("Verify authenticator",`<h1>Verify authenticator</h1><p>Use the current six-digit code from your enrolled authenticator.</p><form class="login" method="post" action="/seller/mfa"><label for="factor">Authenticator</label><select id="factor" name="factor">${factors.map((id,i)=>`<option value="${id}">Authenticator ${i+1}</option>`).join("")}</select><label for="code">Code</label><input id="code" name="code" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required><button>Verify</button></form><p>Lost your authenticator? Contact Ryzova.</p>`);
 r.headers.append("Set-Cookie",clearCookie);
 r.headers.append("Set-Cookie",MFA_COOKIE+"="+token+"; Path=/; Max-Age="+Math.min(300,Math.floor(expires))+"; Secure; HttpOnly; SameSite=Strict");
 return r;
}
async function form(request: Request, maxBody = MAX_BODY) {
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
      if (size > maxBody) { await reader.cancel(); return null; }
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
  const login = (message = "", status = 200, extra: Record<string,string> = {}) => loginPage(message,status,extra,config.captchaSiteKey);
  if (path !== "/seller" && path !== "/seller/login" && path !== "/seller/logout" && path !== "/seller/configure" && path !== "/seller/academy" && path !== "/seller/orders" && path !== "/seller/changes" && path !== "/seller/delivery" && path !== "/seller/delivery/download" && path !== "/seller/mfa") return unavailable();
  try {
    if(path==="/seller/delivery"||path==="/seller/delivery/download"){
      if(!config.backendEnabled||!config.deliveryEnabled)return unavailable();
      const token=sessionToken(request);
      if(!token||!(await verifyUser(config,token,fetcher)))return login("Access unavailable. Please sign in again.",401,{"Set-Cookie":clearCookie});
      if(path==="/seller/delivery/download"){
        if(request.method!=="GET")return page("Method not allowed","<h1>Method not allowed</h1>",405);
        const id=url.searchParams.get("order")??"";
        if(url.searchParams.getAll("order").length!==1||!UUID.test(id))return unavailable();
        return await fetchSourceArchive(config,token,id,fetcher)??unavailable();
      }
      if(request.method==="GET")return deliveryWorkspace(config,token,fetcher);
      if(request.method!=="POST")return page("Method not allowed","<h1>Method not allowed</h1>",405);
      if(request.headers.get("Origin")!==config.origin)return page("Access denied","<h1>Access denied</h1>",403);
      const fields=await form(request),id=fields?.get("preview")??"";
      if(!fields||!UUID.test(id)||fields.get("confirmed")!=="yes"||fields.getAll("preview").length!==1||fields.getAll("confirmed").length!==1||[...fields.keys()].some(k=>!["preview","confirmed"].includes(k)))return page("Invalid review","<h1>Invalid review</h1>",400);
      if(!await studioInsert(config,token,"preview_acceptances",{preview_id:id},fetcher))return page("Review not recorded","<h1>Review not recorded</h1><p>Refresh your review list or contact support.</p>",409);
      return new Response(null,{status:303,headers:{...baseHeaders,Location:"/seller/delivery"}});
    }
    if (path === "/seller/orders" || path === "/seller/changes") {
      const token = sessionToken(request);
      if (!token || !(await verifyUser(config,token,fetcher))) return login("Access unavailable. Please sign in again.",401,{"Set-Cookie":clearCookie});
      if (!config.backendEnabled) return page("Orders","<h1>Orders unavailable</h1><p>Backend is not enabled.</p>",503);
      if (request.method==="GET" && path==="/seller/orders") return orders(config,token,fetcher,url.searchParams);
      if (request.method!=="POST") return page("Method not allowed","<h1>Method not allowed</h1>",405);
      if (request.headers.get("Origin")!==config.origin) return page("Access denied","<h1>Access denied</h1>",403);
      const fields=await form(request);
      if (!fields) return page("Invalid request","<h1>Invalid request</h1>",400);
      let data: Record<string,unknown>;
      try {
        if(path==="/seller/orders") data=requestPayload(fields);
        else {
          const order=fields.get("order")??"", description=(fields.get("description")??"").trim();
          if(!UUID.test(order)||description.length<10||description.length>2000||[...fields.keys()].some(k=>!["order","description"].includes(k)||fields.getAll(k).length!==1)) throw new Error("invalid change");
          data={order_id:order,description};
        }
      } catch { return page("Invalid request","<h1>Invalid request</h1><p>Review your scope and input values.</p>",400); }
      const inserted=await studioInsert(config,token,path==="/seller/orders"?"requests":"changes",data,fetcher);
      if(!inserted) return page("Request not recorded","<h1>Request not recorded</h1><p>Check your reference or contact support.</p>",409);
      return new Response(null,{status:303,headers:{...baseHeaders,Location:"/seller/orders"}});
    }
    if (path === "/seller/configure" || path === "/seller/academy") {
      const token = sessionToken(request);
      if (!token || !(await verifyUser(config, token, fetcher))) return login("Access unavailable. Please sign in again.",401,{"Set-Cookie":clearCookie});
      if (request.method === "GET") return path === "/seller/configure" ? configure(undefined,false,config) : academy(config,url.searchParams.get("q")??"");
      if (path !== "/seller/configure" || request.method !== "POST") return page("Method not allowed","<h1>Method not allowed</h1>",405);
      if (request.headers.get("Origin") !== config.origin) return page("Access denied","<h1>Access denied</h1>",403);
      const fields = await form(request);
      if (!fields) return configure(undefined,true,config);
      try { return configure(fields,false,config); } catch { return configure(undefined,true); }
    }
    if (request.method === "GET" && path === "/seller") {
      const token = sessionToken(request);
      if (!token) return login();
      return await verifyUser(config, token, fetcher) ? dashboard(config.backendEnabled,config.deliveryEnabled) : login("Access unavailable. Please sign in again.", 401, {"Set-Cookie":clearCookie});
    }
    if (request.method !== "POST" || path === "/seller") return page("Method not allowed", "<h1>Method not allowed</h1>", 405, {Allow:path === "/seller" ? "GET" : "POST"});
    if (request.headers.get("Origin") !== config.origin) return page("Access denied", "<h1>Access denied</h1>", 403);
    if(path==="/seller/logout"){
      const token=sessionToken(request)??sessionToken(request,MFA_COOKIE);
      let confirmed=true;
      if(token){try{confirmed=await logoutSeller(config,token,fetcher);}catch{confirmed=false;}}
      const r=confirmed?redirect(clearCookie):login("Browser session cleared. Provider sign-out could not be confirmed.",503,{"Set-Cookie":clearCookie});
      r.headers.append("Set-Cookie",clearMfa);return r;
    }
    if(path==="/seller/mfa"){
      const pending=sessionToken(request,MFA_COOKIE),fields=await form(request);
      const factor=fields?.get("factor")??"",code=fields?.get("code")??"";
      if(!pending||!fields||fields.getAll("factor").length!==1||fields.getAll("code").length!==1||[...fields.keys()].some(k=>!["factor","code"].includes(k)))return login("Invalid or expired verification. Sign in again.",401,{"Set-Cookie":clearMfa});
      const session=await challengeSeller(config,pending,factor,code,fetcher);
      if(!session||!(await verifyUser(config,session.token,fetcher)))return login("Verification failed. Sign in again.",401,{"Set-Cookie":clearMfa});
      const r=redirect(sessionCookie(session.token,session.expires));r.headers.append("Set-Cookie",clearMfa);return r;
    }
    const fields = await form(request,8192);
    const email = fields?.get("email")?.trim() ?? "", password = fields?.get("password") ?? "";
    const captchaToken=fields?.get("cf-turnstile-response")??"";
    if (!fields || fields.getAll("email").length !== 1 || fields.getAll("password").length !== 1 || !email || email.length > 254 || !password || password.length > 1024 || [...fields.keys()].some(k=>!["email","password","cf-turnstile-response"].includes(k))) return login("Invalid sign-in details.", 400);
    if (fields.getAll("cf-turnstile-response").length>1 || captchaToken.length>2048 || /\s/.test(captchaToken) || (config.captchaSiteKey && !captchaToken)) return login("Complete a new security check before signing in.",400);
    const response = await fetcher(config.supabaseUrl+"/auth/v1/token?grant_type=password", {
      method:"POST", headers:{apikey:config.publishableKey, "Content-Type":"application/json"},
      body:JSON.stringify({email,password,...(captchaToken ? {gotrue_meta_security:{captcha_token:captchaToken}} : {})}), cache:"no-store", redirect:"error", signal:AbortSignal.timeout(8000),
    });
    if (!response.ok) return login("Sign-in unavailable. Check your details or contact support.", response.status === 429 ? 429 : 401);
    const session=authSession(await response.json());
    if(!session)return login("Sign-in unavailable.",401);
    const user=await sellerIdentity(config,session.token,fetcher);
    if(!user||!user.factors.length)return login("Access unavailable. Contact Ryzova to enroll an approved authenticator.",401);
    return mfaPage(user.factors,session.token,session.expires);
  } catch { return page("Temporarily unavailable", "<h1>Temporarily unavailable</h1><p>Try again later or contact support.</p>", 503); }
}
