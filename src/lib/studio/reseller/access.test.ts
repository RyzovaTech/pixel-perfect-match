import {describe,it,expect,vi} from "vitest";
import {handleSellerRequest,sellerConfig,type SellerConfig} from "./access.server";
const origin="https://studio.example";
const config:SellerConfig={origin,supabaseUrl:"https://tzdoixizwhsuodkfwpim.supabase.co",publishableKey:"sb_publishable_test"};
const jwt=(aal:string)=>"header."+btoa(JSON.stringify({aal})).replace(/=+$/,"")+".signature";
const token=jwt("aal2"),pending=jwt("aal1");
const factor="ba87aa39-8223-4c1d-924a-602bcc4ca91d";
const approved={id:"ba87aa39-8223-4c1d-924a-602bcc4ca91c",role:"authenticated",is_anonymous:false,email_confirmed_at:"2026-01-01T00:00:00Z",app_metadata:{studio_reseller:"active"},factors:[{id:factor,factor_type:"totp",status:"verified"}]};
const fake=(user:unknown=approved,elevated=token)=>vi.fn(async(input:RequestInfo|URL)=>{
 const u=String(input);
 if(u.includes("/token?"))return Response.json({access_token:pending,expires_in:7200});
 if(u.endsWith("/challenge"))return Response.json({id:factor});
 if(u.endsWith("/verify"))return Response.json({access_token:elevated,expires_in:7200});
 if(u.includes("/logout?"))return new Response(null,{status:204});
 return Response.json(user);
});
const req=(path:string,init?:RequestInit)=>new Request(origin+path,init);
const signed=(t=token,path="/seller")=>req(path,{headers:{Cookie:"__Host-studio-seller="+t}});
const post=(path:string,body:string,cookie="",source=origin)=>req(path,{method:"POST",headers:{Origin:source,Cookie:cookie,"Content-Type":"application/x-www-form-urlencoded"},body});
const login=()=>post("/seller/login","email=seller%40example.com&password=test-password");
const mfa=(id=factor,code="123456",source=origin)=>post("/seller/mfa","factor="+id+"&code="+code,"__Host-studio-mfa="+pending,source);
describe("private seller authentication and MFA",()=>{
 it("requires explicit Core config and rejects privileged keys",()=>{
  const env={STUDIO_SELLER_ENABLED:"true",STUDIO_SELLER_ORIGIN:origin,STUDIO_SUPABASE_URL:config.supabaseUrl,STUDIO_SUPABASE_PUBLISHABLE_KEY:config.publishableKey};
  expect(sellerConfig(env)).toEqual(config);
  expect(sellerConfig({...env,STUDIO_SELLER_ENABLED:"false"})).toBeNull();
  expect(sellerConfig({...env,STUDIO_SUPABASE_PUBLISHABLE_KEY:"sb_secret_test"})).toBeNull();
  expect(sellerConfig({...env,STUDIO_SUPABASE_URL:"https://wrong.supabase.co"})).toBeNull();
 });
 it("does not expose private routes to unauthenticated or disabled visitors",async()=>{
  const f=fake();
  expect(await handleSellerRequest(req("/"),config,f)).toBeNull();
  expect((await handleSellerRequest(req("/seller"),null,f))?.status).toBe(404);
  expect((await handleSellerRequest(req("/seller/not-a-route"),config,f))?.status).toBe(404);
  expect((await handleSellerRequest(req("/seller/configure"),config,f))?.status).toBe(401);
  expect((await handleSellerRequest(req("/seller/academy"),config,f))?.status).toBe(401);
  expect(f).not.toHaveBeenCalled();
 });
 it("password login creates only a five-minute pending session",async()=>{
  const r=await handleSellerRequest(login(),config,fake());
  expect(r?.status).toBe(200);expect(await r?.text()).toContain("Verify authenticator");
  const cookie=r?.headers.get("Set-Cookie");
  expect(cookie).toContain("__Host-studio-mfa="+pending);expect(cookie).toContain("Max-Age=300");
  expect(cookie).not.toContain("__Host-studio-seller="+pending);
  expect(cookie).toContain("Secure; HttpOnly; SameSite=Strict");
 });
 it("provider verification is required for AAL2 and uses only enrolled factors",async()=>{
  const f=fake();
  expect((await handleSellerRequest(mfa(approved.id),config,f))?.status).toBe(401);
  expect((await handleSellerRequest(mfa(factor,"123456","https://attacker.example"),config,f))?.status).toBe(403);
  const r=await handleSellerRequest(mfa(),config,f);
  expect(r?.status).toBe(303);expect(r?.headers.get("Set-Cookie")).toContain("__Host-studio-seller="+token);
  expect(r?.headers.get("Set-Cookie")).toContain("Max-Age=3600");
  expect((await handleSellerRequest(mfa(),config,fake(approved,pending)))?.status).toBe(401);
 });
 it("rejects AAL1, revoked metadata, anonymous, unconfirmed and no-factor accounts",async()=>{
  expect((await handleSellerRequest(signed(pending),config,fake()))?.status).toBe(401);
  for(const u of [{...approved,app_metadata:{},user_metadata:{studio_reseller:"active"}},{...approved,app_metadata:{studio_reseller:"revoked"}},{...approved,is_anonymous:true},{...approved,email_confirmed_at:null},{...approved,factors:[]}]){
   const r=await handleSellerRequest(signed(),config,fake(u));expect(r?.status).toBe(401);expect(await r?.text()).not.toContain("$250");
  }
  const r=await handleSellerRequest(signed(),config,fake());expect(r?.status).toBe(200);expect(await r?.text()).toContain("$250.00");expect(r?.headers.get("Cache-Control")).toBe("private, no-store");
 });
 it("requires current membership when the backend is enabled",async()=>{
  const f=vi.fn(async(input:RequestInfo|URL)=>String(input).includes("/rest/v1/members")?Response.json([]):Response.json(approved));
  expect((await handleSellerRequest(signed(),{...config,backendEnabled:true},f))?.status).toBe(401);
 });
 it("clears both cookies and requests provider logout",async()=>{
  const f=fake();const r=await handleSellerRequest(post("/seller/logout","","__Host-studio-seller="+token),config,f);
  expect(r?.status).toBe(303);expect(r?.headers.get("Set-Cookie")).toContain("__Host-studio-mfa=;");
  expect(f.mock.calls.some(c=>String(c[0]).includes("/logout?scope=local"))).toBe(true);
 });
 it("fails closed when Auth is unavailable",async()=>{
  const f=vi.fn(async()=>{throw new Error("offline");});
  expect((await handleSellerRequest(signed(),config,f))?.status).toBe(503);
 });
 it("allows calculation only after elevated identity and same-origin post",async()=>{
  const r=await handleSellerRequest(post("/seller/configure","package=business-website&authentication=1&retail=600","__Host-studio-seller="+token),config,fake());
  expect(r?.status).toBe(200);expect(await r?.text()).toContain("$350.00");
 });
});

describe("private Studio corporate presentation",()=>{
 it("uses corporate palette without altering the private CSP or loading external fonts",async()=>{
  const response=await handleSellerRequest(req("/seller"),config,fake());
  const html=await response?.text();
  expect(html).toContain("--emerald:oklch(0.72 0.17 160)");
  expect(html).toContain("--royal:oklch(0.6 0.2 265)");
  expect(html).toContain("--gold:oklch(0.8 0.14 85)");
  expect(html).toContain("Manrope,system-ui,sans-serif");
  expect(html).not.toContain("fonts.googleapis.com");
  expect(response?.headers.get("Content-Security-Policy")).toBe("default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
  expect(response?.headers.get("Cache-Control")).toBe("private, no-store");
 });
});

describe("ACT.1 shared Ryzova Account identity",()=>{
 it("links only to the fixed central account portal, never passes identity or session material",async()=>{
  const f=fake();
  const r=await handleSellerRequest(req("/seller?next=https://attacker.example&access_token=untrusted"),config,f);
  const html=await r?.text();
  expect(r?.status).toBe(200);
  expect(html).toContain('href="https://account.ryzova.com/" rel="noreferrer"');
  expect(html).toContain("existing Ryzova Account");
  expect(html).toContain("Creating an account does not grant Studio access.");
  expect(html).not.toContain("attacker.example");
  expect(html).not.toContain("untrusted");
  expect(r?.headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(f).not.toHaveBeenCalled();
 });
 it("does not grant seller access to a normal confirmed central account",async()=>{
  const f=fake({...approved,app_metadata:{},user_metadata:{studio_reseller:"active"}});
  const r=await handleSellerRequest(login(),config,f);
  expect(r?.status).toBe(401);
  expect(r?.headers.get("Set-Cookie")).toBeNull();
  const dashboard=await handleSellerRequest(signed(),config,f);
  expect(dashboard?.status).toBe(401);
  expect(await dashboard?.text()).not.toContain("$250.00");
  expect(f.mock.calls.every(c=>String(c[0]).startsWith(config.supabaseUrl+"/auth/v1/"))).toBe(true);
 });
 it("links approved sellers to central management without changing the Studio session boundary",async()=>{
  const r=await handleSellerRequest(signed(),config,fake());
  expect(r?.status).toBe(200);
  expect(await r?.text()).toContain('href="https://account.ryzova.com/" rel="noreferrer"');
  expect(r?.headers.get("Cache-Control")).toBe("private, no-store");
  expect(r?.headers.get("Set-Cookie")).toBeNull();
 });
 it("does not introduce a seller signup or cross-domain callback",async()=>{
  const f=fake();
  for(const path of ["/seller/signup","/seller/register","/seller/auth/callback"]){
   expect((await handleSellerRequest(req(path),config,f))?.status).toBe(404);
  }
  expect(f).not.toHaveBeenCalled();
 });
});

describe("ACT.2A production access and CAPTCHA",()=>{
 const productionEnv={STUDIO_SELLER_ENABLED:"true",STUDIO_SELLER_ORIGIN:"https://studio.ryzova.com",STUDIO_SUPABASE_URL:config.supabaseUrl,STUDIO_SUPABASE_PUBLISHABLE_KEY:config.publishableKey,VERCEL_ENV:"production"};
 const captchaSiteKey="synthetic-site-key";
 const secured={...config,captchaSiteKey,backendEnabled:true};
 it("fails closed unless production has membership backend and valid explicit CAPTCHA config",()=>{
  expect(sellerConfig(productionEnv)).toBeNull();
  expect(sellerConfig({...productionEnv,STUDIO_BACKEND_ENABLED:"true"})).toBeNull();
  expect(sellerConfig({...productionEnv,STUDIO_TURNSTILE_SITE_KEY:captchaSiteKey})).toBeNull();
  expect(sellerConfig({...productionEnv,STUDIO_BACKEND_ENABLED:"true",STUDIO_TURNSTILE_SITE_KEY:'invalid"key'})).toBeNull();
  expect(sellerConfig({...productionEnv,STUDIO_SELLER_ORIGIN:origin,STUDIO_BACKEND_ENABLED:"true",STUDIO_TURNSTILE_SITE_KEY:captchaSiteKey})).toBeNull();
  expect(sellerConfig({...productionEnv,STUDIO_BACKEND_ENABLED:"true",STUDIO_TURNSTILE_SITE_KEY:captchaSiteKey})?.backendEnabled).toBe(true);
 });
 it("limits CAPTCHA script and frame permission to the login document",async()=>{
  const r=await handleSellerRequest(req("/seller"),secured,fake());
  expect(await r?.text()).toContain('data-sitekey="'+captchaSiteKey+'"');
  expect(r?.headers.get("Content-Security-Policy")).toContain("script-src https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com");
  const f=vi.fn(async(input:RequestInfo|URL)=>String(input).includes("/rest/v1/members")?Response.json([{user_id:approved.id}]):Response.json(approved));
  const dash=await handleSellerRequest(signed(),secured,f);
  expect(dash?.status).toBe(200);
  expect(dash?.headers.get("Content-Security-Policy")).not.toContain("challenges.cloudflare.com");
  expect(await dash?.text()).not.toContain("turnstile/v0/api.js");
 });
 it("rejects missing, duplicate or oversized CAPTCHA before calling Auth",async()=>{
  const f=fake();
  for(const suffix of ["","&cf-turnstile-response=one&cf-turnstile-response=two","&cf-turnstile-response="+("x".repeat(2049))]){
   const r=await handleSellerRequest(post("/seller/login","email=seller%40example.com&password=test-password"+suffix),secured,f);
   expect(r?.status).toBe(400);
  }
  expect(f).not.toHaveBeenCalled();
 });
 it("forwards the CAPTCHA response to Auth and fails on provider rejection",async()=>{
  const f=vi.fn(async(_input:RequestInfo|URL,_init?:RequestInit)=>Response.json({code:"captcha_failed"},{status:400}));
  const r=await handleSellerRequest(post("/seller/login","email=seller%40example.com&password=test-password&cf-turnstile-response=synthetic-token"),secured,f);
  expect(r?.status).toBe(401);
  expect(r?.headers.get("Set-Cookie")).toBeNull();
  expect(f).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(f.mock.calls[0]?.[1]?.body))).toEqual({email:"seller@example.com",password:"test-password",gotrue_meta_security:{captcha_token:"synthetic-token"}});
 });
 it("rejects an elevated seller after membership disappears or TOTP is removed",async()=>{
  const f=vi.fn(async(input:RequestInfo|URL)=>String(input).includes("/rest/v1/members")?Response.json([]):Response.json(approved));
  expect((await handleSellerRequest(signed(),secured,f))?.status).toBe(401);
  expect((await handleSellerRequest(signed(),secured,fake({...approved,factors:[]})))?.status).toBe(401);
 });
});
