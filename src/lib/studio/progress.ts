import { missingFields } from './brief';
import { estimate } from './pricing';
import type { Project, Stage } from './types';
/** Local intake completion only. Browsing a stage is never evidence of work or payment. */
export function completedIntakeStages(project:Project):Stage[]{
 const stages:Stage[]=[];
 if(project.submitted && project.brief.description.trim())stages.push('idea');
 const valid=missingFields(project.brief).length===0;
 if(valid)stages.push('brief');
 if(valid&&project.approved&&!estimate(project.brief).reviewRequired)stages.push('pricing');
 return stages;
}
