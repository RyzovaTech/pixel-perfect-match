import {describe,it,expect} from "vitest";
import {assessUnitEconomics,type CostInput} from "./unit-economics";
const example:CostInput={priceCents:25000,engineeringMinutes:480,qaMinutes:120,supportMinutes:60,hourlyCostCents:1200,directCostCents:500,overheadCents:1000,riskReserveCents:1500,fixedPaymentFeeCents:0,paymentFeeBps:300,targetMarginBps:3000};
describe("provisional unit economics",()=>{
 it("includes labor, warranty, risk and fee assumptions",()=>{
  expect(assessUnitEconomics(example)).toMatchObject({laborCents:13200,fixedCostCents:16200,feeCents:750,totalCostCents:16950,contributionCents:8050,marginBps:3220,meetsTarget:true});
 });
 it("does not hide a loss or accept invalid cost inputs",()=>{
  expect(assessUnitEconomics({...example,engineeringMinutes:1800}).meetsTarget).toBe(false);
  expect(assessUnitEconomics({...example,engineeringMinutes:1800}).contributionCents).toBeLessThan(0);
  expect(()=>assessUnitEconomics({...example,paymentFeeBps:8000})).toThrow();
  expect(()=>assessUnitEconomics({...example,hourlyCostCents:0})).toThrow();
 });
 it("proposed minimum clears the margin after fee rounding",()=>{
  const r=assessUnitEconomics(example);
  expect(assessUnitEconomics({...example,priceCents:r.minPriceCents}).meetsTarget).toBe(true);
 });
});
