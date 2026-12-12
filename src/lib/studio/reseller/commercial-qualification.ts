import {BUSINESS_WEBSITE,DRAFT_ADDONS,DRAFT_RECURRING} from "./wholesale";
import {assessUnitEconomics,type CostInput} from "./unit-economics";

export type CostedLine="business-website"|keyof typeof DRAFT_ADDONS|keyof typeof DRAFT_RECURRING;
export const DRAFT_RATES:Readonly<Record<CostedLine,number>>={
 "business-website":BUSINESS_WEBSITE.baseCents,extraPage:DRAFT_ADDONS.extraPage.cents,
 authentication:DRAFT_ADDONS.authentication.cents,database:DRAFT_ADDONS.database.cents,
 minorRevision:DRAFT_ADDONS.minorRevision.cents,hosting:DRAFT_RECURRING.hosting.cents,
 maintenance:DRAFT_RECURRING.maintenance.cents
};
export type EvidenceKind="illustrative"|"measured";
export type CommercialInputs=Omit<CostInput,"priceCents"|"fixedPaymentFeeCents">&{
 fixedFeePerCollectionCents:number;collectionCount:number;evidenceKind:EvidenceKind;evidenceReference:string
};
/** Uses a conservative separate cent reserve for each percentage fee rounding.
 * Evidence status never constitutes founder approval or payment eligibility. */
export function assessCommercialLine(line:CostedLine,input:CommercialInputs){
 if(!Object.hasOwn(DRAFT_RATES,line))throw new Error("Unknown priced line");
 if(!Number.isSafeInteger(input.collectionCount)||input.collectionCount<1||input.collectionCount>12||
 !Number.isSafeInteger(input.fixedFeePerCollectionCents)||input.fixedFeePerCollectionCents<0||input.fixedFeePerCollectionCents>100000||
 input.hourlyCostCents>100000||input.engineeringMinutes+input.qaMinutes+input.supportMinutes>60000||
 !["illustrative","measured"].includes(input.evidenceKind)||typeof input.evidenceReference!=="string"||!input.evidenceReference.trim()||input.evidenceReference.length>500)throw new Error("Invalid cost evidence");
 const priceCents=DRAFT_RATES[line];
 const fixedPaymentFeeCents=input.fixedFeePerCollectionCents*input.collectionCount+(input.paymentFeeBps?input.collectionCount-1:0);
 const cost=assessUnitEconomics({...input,priceCents,fixedPaymentFeeCents});
 // Use exact same cost function and rounding as the price qualification.
 let lo=0,hi=60000-input.qaMinutes-input.supportMinutes;
 const at=(minutes:number)=>assessUnitEconomics({...input,engineeringMinutes:minutes,priceCents,fixedPaymentFeeCents}).meetsTarget;
 let maxEngineeringMinutes:number|null=null;
 if(at(0)){
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(at(mid))lo=mid;else hi=mid-1;}
  maxEngineeringMinutes=lo;
 }
 return {...cost,priceCents,maxEngineeringMinutes,
  decision:!cost.meetsTarget?"reprice-or-rescope":input.evidenceKind==="measured"?"founder-review-required":"measurement-required",
  liveApproved:false as const};
}
/** Illustrative assumptions only: includes founder time, QA, revision/support and risk.
 * Add-ons are incremental; subscription lines are assessed per service month.
 * One-time cost model assumes two collections for base; add-ons bundled in same invoices.
 */
const shared={hourlyCostCents:1200,paymentFeeBps:300,targetMarginBps:3000,
 fixedFeePerCollectionCents:0,collectionCount:1,evidenceKind:"illustrative" as const,evidenceReference:"ST2.8D hypothetical assumptions; not vendor rates or observed hours"};
export const COMMERCIAL_SCENARIOS:Readonly<Record<CostedLine,CommercialInputs>>={
 "business-website":{...shared,engineeringMinutes:480,qaMinutes:120,supportMinutes:60,directCostCents:500,overheadCents:1000,riskReserveCents:1500,collectionCount:2},
 extraPage:{...shared,engineeringMinutes:40,qaMinutes:10,supportMinutes:5,directCostCents:0,overheadCents:100,riskReserveCents:100},
 authentication:{...shared,engineeringMinutes:180,qaMinutes:60,supportMinutes:30,directCostCents:0,overheadCents:500,riskReserveCents:500},
 database:{...shared,engineeringMinutes:180,qaMinutes:60,supportMinutes:15,directCostCents:0,overheadCents:300,riskReserveCents:300},
 minorRevision:{...shared,engineeringMinutes:20,qaMinutes:10,supportMinutes:5,directCostCents:0,overheadCents:50,riskReserveCents:50},
 hosting:{...shared,engineeringMinutes:20,qaMinutes:10,supportMinutes:15,directCostCents:1500,overheadCents:200,riskReserveCents:300},
 maintenance:{...shared,engineeringMinutes:90,qaMinutes:30,supportMinutes:30,directCostCents:0,overheadCents:300,riskReserveCents:500}
};
