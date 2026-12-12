/** Internal cost model, never a binding price or a public rate card. */
export type CostInput = Readonly<{
 priceCents:number;
 engineeringMinutes:number;
 qaMinutes:number;
 supportMinutes:number;
 hourlyCostCents:number;
 directCostCents:number;
 overheadCents:number;
 riskReserveCents:number;
 fixedPaymentFeeCents:number;
 paymentFeeBps:number;
 targetMarginBps:number;
}>;
export function assessUnitEconomics(v:CostInput){
 const ints=[v.priceCents,v.engineeringMinutes,v.qaMinutes,v.supportMinutes,v.hourlyCostCents,v.directCostCents,v.overheadCents,v.riskReserveCents,v.fixedPaymentFeeCents,v.paymentFeeBps,v.targetMarginBps];
 if(ints.some(n=>!Number.isSafeInteger(n)||n<0||n>100000000)||v.priceCents===0||v.hourlyCostCents===0||v.paymentFeeBps+v.targetMarginBps>=10000)throw new Error("Invalid cost assumptions");
 const laborCents=Math.ceil((v.engineeringMinutes+v.qaMinutes+v.supportMinutes)*v.hourlyCostCents/60);
 const fixedCostCents=laborCents+v.directCostCents+v.overheadCents+v.riskReserveCents+v.fixedPaymentFeeCents;
 const feeCents=Math.ceil(v.priceCents*v.paymentFeeBps/10000);
 const totalCostCents=fixedCostCents+feeCents;
 const contributionCents=v.priceCents-totalCostCents;
 // Conservative rounding: reserve a cent for upward payment-fee rounding.
 const minPriceCents=Math.ceil((fixedCostCents+(v.paymentFeeBps?1:0))*10000/(10000-v.paymentFeeBps-v.targetMarginBps));
 if(![laborCents,totalCostCents,minPriceCents].every(Number.isSafeInteger))throw new Error("Cost exceeds supported range");
 return {laborCents,fixedCostCents,feeCents,totalCostCents,contributionCents,marginBps:Math.floor(contributionCents*10000/v.priceCents),minPriceCents,meetsTarget:contributionCents*10000>=v.priceCents*v.targetMarginBps};
}
