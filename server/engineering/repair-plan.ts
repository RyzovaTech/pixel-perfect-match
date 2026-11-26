import type { Brief } from '../../src/lib/studio/types';
import { legacyOfferId } from '../../src/lib/studio/legacy-contract';
import { categoryFor } from '../../src/lib/studio/catalogue';
import { missingFields } from '../../src/lib/studio/brief';
import { normalizeStudioFix } from '../legacy-studio/api/_studio-fix';

/** Prepare only a single-file repair review. No repository cloning, code execution, AI calls or auto-push. */
export function prepareRepairReview(brief:Brief,file:{name:string;content:string}){
 const category=categoryFor(brief.category);
 const offerId=legacyOfferId(brief.category);
 if(category?.kind!=='repair'||!offerId||missingFields(brief).length)throw new Error('Complete repair brief required');
 if(!['repair-0','repair-1','repair-2'].includes(brief.category))throw new Error('Manual review required for complex repair');
 if(file.content.length>10000||file.name.length>160||brief.description.length>1400||brief.expected.length>900)throw new Error('Repair exceeds pilot limits');
 return {input:normalizeStudioFix({offerId,fileName:file.name,sourceCode:file.content,problem:brief.description,expectedResult:brief.expected}),
  status:'manual-review' as const,testsExecuted:false as const,
  next:'Review the exact file and scope; run isolated tests before any verified delivery.'};
}
