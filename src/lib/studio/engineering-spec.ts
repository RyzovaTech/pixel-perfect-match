import type { Brief } from './types';
import { assessLegacyScope } from './legacy-contract';
import { categoryFor } from './catalogue';

const pagePlans: Readonly<Record<string, readonly string[]>> = {
 landing:['index.html'], website:['index.html','about.html','contact.html'],
 portfolio:['index.html','work.html','about.html'],
 'business-website':['index.html','services.html','about.html','contact.html'],
};
export type EngineeringSpec = {
 route:'static-pilot'|'manual-review'|'incomplete';
 offerId:string|null; category:string; reason:string;
 architecture:string; expectedPages:readonly string[];
 checks:readonly string[]; limitations:readonly string[];
};
/** Free, deterministic planning. Neither approval nor proof of execution. */
export function planEngineering(brief:Brief, attachmentCount=0):EngineeringSpec {
 const scope=assessLegacyScope(brief);
 const candidate=scope.kind==='static-candidate' && attachmentCount===0;
 const route=scope.kind==='incomplete'?'incomplete':candidate?'static-pilot':'manual-review';
 return {
  route,offerId:scope.offerId,category:categoryFor(brief.category)?.name??'Unselected',
  reason:attachmentCount>0&&scope.kind!=='incomplete'?'Reference attachments need engineering review.':scope.reason,
  architecture:candidate?'Self-contained static HTML/CSS':'Architecture requires engineering review',
  expectedPages:candidate&&scope.offerId?[...(pagePlans[scope.offerId]??[])]:[],
  checks:candidate?['Requested page inventory','Static document structure','Safe local file names','No active scripts or network dependencies','ZIP package integrity']:[],
  limitations:candidate?['No functional forms, backend or database','No deployment or browser tests included in static checks','Final scope and payment verification required']:['No automatic execution for this scope'],
 };
}
