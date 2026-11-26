import { ADDITIONAL_PAGE_PRICE, categoryFor, FEATURE_PRICES, featuresFor } from './catalogue';
import type { Brief, Quote } from './types';
export const usd = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(value);
export function paymentTerms(total: number) {
  if (!Number.isFinite(total) || total < 0 || total > Number.MAX_SAFE_INTEGER/100) throw new RangeError('Invalid project total');
  const cents=Math.round(total*100);
  const advance=cents<=3000?cents:Math.ceil(cents/2);
  return {upfront:advance/100,balance:(cents-advance)/100};
}
const manualQuote=():Quote=>({reviewRequired:true,lines:[],total:0,upfront:0,balance:0});
export function estimate(brief: Brief): Quote {
  const category=categoryFor(brief.category);
  if (!category || category.manual || !Number.isInteger(brief.pages) || brief.pages < 1 || brief.pages > 20 || (category.kind==='repair'&&(!brief.repository.trim()||!brief.actual.trim()))) return manualQuote();
  const allowed=featuresFor(category.kind);
  if(brief.features.some(feature=>!allowed.includes(feature))) return manualQuote();
  const lines=[{label:category.name,amount:category.base}];
  if(category.kind!=='repair'&&brief.pages>category.includedPages) lines.push({label:`${brief.pages-category.includedPages} additional page(s)`,amount:(brief.pages-category.includedPages)*ADDITIONAL_PAGE_PRICE});
  for(const feature of new Set(brief.features)){const amount=FEATURE_PRICES[feature];if(amount!==undefined)lines.push({label:feature,amount});}
  const total=lines.reduce((sum,line)=>sum+line.amount,0);
  return {reviewRequired:false,lines,total,...paymentTerms(total)};
}
