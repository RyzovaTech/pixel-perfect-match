import { describe,it,expect } from "vitest";
import { parseConfiguration,requestPayload } from "./configuration";
describe("ST2.3 private draft configurator",()=>{
 it("calculates cents, recurring totals and margin separately",()=>{
  const v=parseConfiguration(new URLSearchParams("package=business-website&extraPage=2&authentication=1&database=1&minorRevision=3&hosting=1&maintenance=1&retail=750.25"));
  expect(v.estimate?.totalCents).toBe(47000);expect(v.estimate?.monthlyCents).toBe(9000);expect(v.marginCents).toBe(28025);
 });
 it("requires custom quote for other packages",()=>{expect(parseConfiguration(new URLSearchParams("package=web-app")).estimate).toBeNull();});
 it("rejects tampering and invalid inputs",()=>{
  for(const s of ["package=bad","extraPage=11","retail=1e9","database=2","extraPage=1&extraPage=2","totalCents=1","seller_id=other"])expect(()=>parseConfiguration(new URLSearchParams(s))).toThrow();
 });
 it("does not put retail price, payment state, seller identity or authoritative amount in request data",()=>{
  const p=requestPayload(new URLSearchParams("reference=client-1&brief=Create+a+five+page+business+website&retail=500&authentication=1"));
  expect(p).toMatchObject({client_ref:"client-1",package_id:"business-website",authentication:true});
  for(const k of ["retail","retailCents","seller_id","totalCents","status"])expect(p).not.toHaveProperty(k);
 });
});
