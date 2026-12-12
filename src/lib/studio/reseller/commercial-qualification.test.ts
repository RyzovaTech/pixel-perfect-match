import {describe,it,expect} from "vitest";
import {assessCommercialLine,COMMERCIAL_SCENARIOS,DRAFT_RATES,type CostedLine} from "./commercial-qualification";
describe("ST2.8D draft rate qualification",()=>{
 it("assesses every published draft line, never approves a commercial price",()=>{
  for(const line of Object.keys(DRAFT_RATES) as CostedLine[]){
   const result=assessCommercialLine(line,COMMERCIAL_SCENARIOS[line]);
   expect(result.priceCents).toBe(DRAFT_RATES[line]);expect(result.liveApproved).toBe(false);
   expect(result.decision).not.toBe("founder-review-required");
  }
 });
 it("flags database and revision economics instead of masking losses or low margins",()=>{
  expect(assessCommercialLine("database",COMMERCIAL_SCENARIOS.database).decision).toBe("reprice-or-rescope");
  expect(assessCommercialLine("minorRevision",COMMERCIAL_SCENARIOS.minorRevision).decision).toBe("reprice-or-rescope");
  expect(assessCommercialLine("business-website",COMMERCIAL_SCENARIOS["business-website"]).meetsTarget).toBe(true);
 });
 it("provides a feasible maximum engineering duration and refuses the next minute",()=>{
  const input=COMMERCIAL_SCENARIOS["business-website"];
  const cap=assessCommercialLine("business-website",input).maxEngineeringMinutes;
  expect(cap).not.toBeNull();
  expect(assessCommercialLine("business-website",{...input,engineeringMinutes:cap!}).meetsTarget).toBe(true);
  expect(assessCommercialLine("business-website",{...input,engineeringMinutes:cap!+1}).meetsTarget).toBe(false);
 });
 it("treats even measured evidence as pending founder review and accounts for collection fees",()=>{
  const input=COMMERCIAL_SCENARIOS["business-website"];
  expect(assessCommercialLine("business-website",{...input,evidenceKind:"measured",evidenceReference:"synthetic test measurement"}).decision).toBe("founder-review-required");
  expect(assessCommercialLine("business-website",{...input,fixedFeePerCollectionCents:100}).totalCostCents).toBe(assessCommercialLine("business-website",input).totalCostCents+200);
  expect(()=>assessCommercialLine("business-website",{...input,collectionCount:0})).toThrow();
  expect(()=>assessCommercialLine("hosting",{...COMMERCIAL_SCENARIOS.hosting,evidenceReference:""})).toThrow();
 });
});
