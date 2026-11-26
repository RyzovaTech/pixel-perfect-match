import {describe,it,expect} from 'vitest';
import {planEngineering} from '@/lib/studio/engineering-spec';
import {emptyProject} from '@/lib/studio/types';
const brief={...emptyProject().brief,name:'Example cafe',description:'Create a simple website for a local cafe',objective:'Present cafe services',audience:'Local visitors'};
describe('Engineering specification',()=>{
 it('maps compatible briefs to a constrained static plan',()=>{expect(planEngineering(brief)).toMatchObject({route:'static-pilot',expectedPages:['index.html','about.html','contact.html']});});
 it('does not label an attachment or unsupported feature as automatic',()=>{expect(planEngineering(brief,1).route).toBe('manual-review');expect(planEngineering({...brief,features:['Contact form']}).route).toBe('manual-review');});
 it('keeps incomplete briefs incomplete',()=>{expect(planEngineering(emptyProject().brief).route).toBe('incomplete');});
});
