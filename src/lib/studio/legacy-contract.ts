import type { Brief } from './types';
import { missingFields } from './brief';

/** Category identifiers are a compatibility mapping, never a price or payment authority. */
const OFFER_MAP: Readonly<Record<string,string>> = {
  landing:'landing','starter-website':'website',portfolio:'portfolio',business:'business-website',
  'advanced-website':'advanced-website',ecommerce:'custom-build','web-app':'interactive-app',mvp:'mvp-lite',
  saas:'saas-prototype',custom:'custom-build','advanced-engineering':'custom-build',
  'repair-0':'small-fix','repair-1':'ui-repair','repair-2':'ui-repair','repair-3':'api-fix',
  'repair-4':'integration','repair-5':'performance-fix','repair-6':'complex-debugging','repair-7':'custom-fix','repair-8':'custom-fix',
};
const STATIC_PAGES: Readonly<Record<string,readonly string[]>> = {
  landing:['home'],website:['home','about','contact'],portfolio:['home','selected work','about'],
  'business-website':['home','services','about','contact'],
};
export function legacyOfferId(category:string):string|null {
  return Object.hasOwn(OFFER_MAP,category)?OFFER_MAP[category]??null:null;
}
export type PilotAssessment={kind:'static-candidate'|'manual-review'|'incomplete';offerId:string|null;reason:string};
/** Static candidate means structurally compatible, NOT paid, approved or executable. */
export function assessLegacyScope(brief:Brief):PilotAssessment {
  const offerId=legacyOfferId(brief.category);
  if(missingFields(brief).length) return {kind:'incomplete',offerId,reason:'Complete the project brief first.'};
  const pages=offerId&&Object.hasOwn(STATIC_PAGES,offerId)?STATIC_PAGES[offerId]:undefined;
  const manual=(reason:string):PilotAssessment=>({kind:'manual-review',offerId,reason});
  if(!pages) return manual('This category needs engineering review; the imported engine is a static website pilot.');
  if(brief.pages!==pages.length) return manual('The requested page count differs from the pilot package.');
  if(brief.features.length || brief.technical.trim() || brief.references.trim() || brief.instructions.trim()) return manual('Additional features, references or technical requirements need engineering review.');
  if(brief.delivery.trim() && brief.delivery!=='Standard delivery') return manual('Non-standard delivery needs engineering review.');
  const requested=brief.requiredPages.split(/[,\n]+/).map(s=>s.trim().toLowerCase()).filter(Boolean);
  if(requested.length && (new Set(requested).size!==pages.length || !pages.every(p=>requested.includes(p)))) return manual('Custom page layouts or page names need engineering review.');
  if(brief.name.trim().length<2 || brief.name.trim().length>120 || brief.description.trim().length<15 || brief.description.trim().length>900 || brief.objective.trim().length>250 || brief.audience.trim().length>300 || brief.design.trim().length>120 || brief.brand.trim().length>200) return manual('The brief exceeds the imported pilot specification limits.');
  return {kind:'static-candidate',offerId,reason:'Fits the imported static website package structure. Final scope and payment must be verified before engineering.'};
}
