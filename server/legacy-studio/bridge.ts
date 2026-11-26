import type { Brief } from '../../src/lib/studio/types';
import { assessLegacyScope } from '../../src/lib/studio/legacy-contract';
import { normalizeStudioBuild, type StudioBuildInput } from './api/_studio-engine';
/** Pure server-side mapping. Does not create orders, approve payment or start AI. */
export function prepareLegacyBuild(brief:Brief):StudioBuildInput {
 const assessment=assessLegacyScope(brief);
 if(assessment.kind!=='static-candidate'||!assessment.offerId) throw new Error(assessment.reason);
 const goal=[brief.description.trim(),brief.objective.trim()].filter(Boolean).join('\n');
 return normalizeStudioBuild({offerId:assessment.offerId,projectName:brief.name,goal,audience:brief.audience,sections:brief.requiredPages||'About, Services, Contact',suppliedContent:brief.brand? 'Brand: '+brief.brand:'',primaryAction:'Get in touch',visualStyle:brief.design});
}
