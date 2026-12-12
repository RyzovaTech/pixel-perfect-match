import { describe, expect, it, vi } from "vitest";
import { handleSellerRequest, sellerConfig, type SellerConfig } from "./access.server";

const origin = "https://studio.example";
const config: SellerConfig = { origin, supabaseUrl:"https://tzdoixizwhsuodkfwpim.supabase.co", publishableKey:"sb_publishable_test" };
const token = "header.payload.signature";
const approved = { id:"ba87aa39-8223-4c1d-924a-602bcc4ca91c", role:"authenticated", is_anonymous:false, app_metadata:{studio_reseller:"active"}, factors:[] };
const fakeAuth = (user: unknown = approved) => vi.fn(async (input: RequestInfo | URL) => String(input).includes("/token?") ? Response.json({access_token:token,expires_in:7200}) : Response.json(user));
const req = (path:string, init?: RequestInit) => new Request(origin+path, init);
const signed = () => req("/seller",{headers:{Cookie:"__Host-studio-seller="+token}});
const signIn = (source=origin) => req("/seller/login",{method:"POST",headers:{Origin:source,"Content-Type":"application/x-www-form-urlencoded"},body:"email=seller%40example.com&password=test-password"});
async function body(response: Response | null) { return await response?.text() ?? ""; }

describe("private seller boundary", () => {
  it("requires explicit configuration and rejects secret keys or wrong project", () => {
    const env = {STUDIO_SELLER_ENABLED:"true", STUDIO_SELLER_ORIGIN:origin, STUDIO_SUPABASE_URL:config.supabaseUrl, STUDIO_SUPABASE_PUBLISHABLE_KEY:config.publishableKey};
    expect(sellerConfig(env)).toEqual(config);
    expect(sellerConfig({...env,STUDIO_SELLER_ENABLED:"false"})).toBeNull();
    expect(sellerConfig({...env,STUDIO_SUPABASE_URL:"https://wrong.supabase.co"})).toBeNull();
    expect(sellerConfig({...env,STUDIO_SUPABASE_PUBLISHABLE_KEY:"sb_secret_test"})).toBeNull();
    expect(sellerConfig({...env,STUDIO_SELLER_ORIGIN:"http://studio.example"})).toBeNull();
  });
  it("does not expose catalogue when disabled, unauthorized, or on unknown paths", async () => {
    const f = fakeAuth();
    expect(await handleSellerRequest(req("/"),config,f)).toBeNull();
    for (const response of [await handleSellerRequest(req("/seller"),null,f),await handleSellerRequest(req("/seller/not-a-route"),config,f),await handleSellerRequest(new Request("https://other.example/seller"),config,f)]) {
      expect(response?.status).toBe(404);
      expect(await body(response)).not.toContain("$250");
    }
    const login = await handleSellerRequest(req("/seller"),config,f);
    expect(await body(login)).toContain("Invitation-only");
    expect(f).not.toHaveBeenCalled();
  });
  it("authorizes only server-verified approved identities on each request", async () => {
    const f = fakeAuth();
    const r = await handleSellerRequest(signed(),config,f);
    expect(r?.status).toBe(200);
    expect(r?.headers.get("Cache-Control")).toBe("private, no-store");
    expect(r?.headers.get("X-Robots-Tag")).toContain("noindex");
    expect(await body(r)).toContain("$250.00");
    expect(f).toHaveBeenCalledOnce();
    for(const user of [
      {...approved,app_metadata:{},user_metadata:{studio_reseller:"active"}},
      {...approved,app_metadata:{studio_reseller:"revoked"}},
      {...approved,is_anonymous:true},
      {...approved,factors:[{status:"verified"}]},
    ]){
      const denied=await handleSellerRequest(signed(),config,fakeAuth(user));
      expect(denied?.status).toBe(401);
      expect(await body(denied)).not.toContain("$250");
    }
  });
  it("signs in with a short secure host-only cookie, blocks cross-origin posts and clears on logout", async () => {
    const f=fakeAuth();
    const denied=await handleSellerRequest(signIn("https://attacker.example"),config,f);
    expect(denied?.status).toBe(403);
    expect(f).not.toHaveBeenCalled();
    const login=await handleSellerRequest(signIn(),config,f);
    expect(login?.status).toBe(303);
    const cookie=login?.headers.get("Set-Cookie");
    expect(cookie).toContain("Max-Age=3600");
    expect(cookie).toContain("Secure; HttpOnly; SameSite=Strict");
    expect(cookie).not.toContain("Domain=");
    expect(f).toHaveBeenCalledTimes(2);
    const logout=await handleSellerRequest(req("/seller/logout",{method:"POST",headers:{Origin:origin}}),config,f);
    expect(logout?.headers.get("Set-Cookie")).toContain("Max-Age=0");
  });
  it("fails closed on auth provider errors", async () => {
    const f=vi.fn(async()=>{throw new Error("offline")});
    const r=await handleSellerRequest(signed(),config,f);
    expect(r?.status).toBe(503);
    expect(await body(r)).not.toContain("$250");
  });
});

describe("private configurator and academy",()=>{
 it("keeps all new pages behind Auth",async()=>{
  for(const path of ["/seller/configure","/seller/academy"]){
   const denied=await handleSellerRequest(req(path),config,fakeAuth());
   expect(denied?.status).toBe(401);
  }
 });
 it("calculates only after verified identity and same-origin POST",async()=>{
  const input={method:"POST",headers:{Origin:origin,Cookie:"__Host-studio-seller="+token,"Content-Type":"application/x-www-form-urlencoded"},body:"package=business-website&authentication=1&retail=600"};
  const r=await handleSellerRequest(req("/seller/configure",input),config,fakeAuth());
  expect(r?.status).toBe(200);expect(await body(r)).toContain("$350.00");
 });
});
