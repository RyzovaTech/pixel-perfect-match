// @vitest-environment jsdom
import {describe,it,expect,vi} from "vitest";
import {handleSellerRequest,type SellerConfig} from "./access.server";
import {describeOrder,parseScopePrefill,scopePrefill,findAcademy} from "./seller-ui.server";
import {parseConfiguration} from "./configuration";
const origin="https://studio.example";
const config:SellerConfig={origin,supabaseUrl:"https://tzdoixizwhsuodkfwpim.supabase.co",publishableKey:"sb_publishable_test",backendEnabled:true,deliveryEnabled:true};
const id="00000000-0000-4000-8000-000000000001";
const token="header."+btoa(JSON.stringify({aal:"aal2"})).replace(/=+$/,"")+".signature";
const approved={id,role:"authenticated",is_anonymous:false,email_confirmed_at:"2026-01-01T00:00:00Z",app_metadata:{studio_reseller:"active"},factors:[{id,factor_type:"totp",status:"verified"}]};
const fake=()=>vi.fn(async(input:RequestInfo|URL)=>{
 const u=String(input);
 if(u.includes("/auth/v1/user"))return Response.json(approved);
 if(u.includes("/rest/v1/members"))return Response.json([{user_id:id}]);
 if(u.includes("/rest/v1/orders"))return Response.json([{id,status:"development",hold:false,total_cents:25000,advance_cents:12500,monthly_cents:0}]);
 return Response.json([]);
});
const request=(path:string,body?:string,signed=true)=>new Request(origin+path,{method:body?"POST":"GET",headers:{...(signed?{Cookie:"__Host-studio-seller="+token}:{}),...(body?{Origin:origin,"Content-Type":"application/x-www-form-urlencoded"}:{})},...(body?{body}:{})});
async function doc(path:string,body?:string,signed=true,cfg=config){
 const r=await handleSellerRequest(request(path,body,signed),cfg,fake());
 return {status:r?.status,headers:r?.headers,dom:new DOMParser().parseFromString(await r?.text()??"","text/html")};
}
describe("ST2.8C seller experience",()=>{
 it("uses consistent private navigation and never shows disabled operations",async()=>{
  for(const path of ["/seller","/seller/configure","/seller/academy","/seller/orders","/seller/delivery"]){
   const r=await doc(path);expect(r.status).toBe(200);expect(r.dom.querySelector('nav[aria-label="Seller workspace"] a[aria-current="page"]')?.getAttribute("href")).toBe(path);
   expect(r.dom.querySelector('a[href="#main-content"]')).not.toBeNull();
   expect(r.headers?.get("Content-Security-Policy")).toContain("default-src 'none'");
  }
  const disabled=await doc("/seller",undefined,true,{...config,backendEnabled:false,deliveryEnabled:false});
  expect(disabled.dom.querySelector('nav a[href="/seller/orders"]')).toBeNull();
  expect(disabled.dom.querySelector('nav a[href="/seller/delivery"]')).toBeNull();
  const denied=await doc("/seller/academy",undefined,false);
  expect(denied.status).toBe(401);expect(denied.dom.querySelector("nav")).toBeNull();
 });
 it("carries only validated configuration into a scope request",async()=>{
  const r=await doc("/seller/configure","package=business-website&extraPage=2&authentication=1&retail=600");
  const href=r.dom.querySelector('a[href^="/seller/orders?"]')?.getAttribute("href")??"";
  expect(href).toContain("extraPage=2");expect(href).not.toContain("retail");expect(href).not.toContain("600");
  const form=(await doc(href.split("#")[0]!)).dom;
  expect(form.querySelector('input[name="extraPage"]')?.getAttribute("value")).toBe("2");
  expect(form.querySelector('input[name="authentication"]')?.hasAttribute("checked")).toBe(true);
  expect(form.querySelector('select[name="order"] option[value="'+id+'"]')).not.toBeNull();
 });
 it("filters Academy and escapes reflected search",async()=>{
  expect(findAcademy("authentication").count).toBeGreaterThan(0);
  const r=await doc("/seller/academy?q="+encodeURIComponent('<img src=x onerror=alert(1)>'));
  expect(r.dom.querySelector("img")).toBeNull();expect(r.dom.body.textContent).toContain("No matching questions");
  expect(r.dom.querySelector('input[name="q"]')?.getAttribute("value")).toBe('<img src=x onerror=alert(1)>');
 });
 it("prioritizes holds and never converts unknown status into progress",()=>{
  expect(describeOrder({status:"delivered",hold:true}).label).toBe("On hold");
  expect(describeOrder({status:"unknown"}).label).toBe("Status unavailable");
  const v=parseConfiguration(new URLSearchParams("package=business-website&retail=999"));
  expect(scopePrefill(v).has("retail")).toBe(false);
  expect(parseScopePrefill(new URLSearchParams("extraPage=999")).addons.extraPage).toBe(0);
 });
});
