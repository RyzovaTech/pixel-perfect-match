import { createHash, randomUUID } from 'node:crypto';
import type { Brief } from '../../src/lib/studio/types';
import { planEngineering } from '../../src/lib/studio/engineering-spec';
import { prepareLegacyBuild } from '../legacy-studio/bridge';
import { buildStudioSite, type StudioArtifact } from '../legacy-studio/api/_studio-engine';
import { zipStudioFiles } from '../legacy-studio/src/lib/studio-zip';
import { calculateBundleFingerprint, prepareStudioWorkerJob } from '../legacy-studio/studio-worker/policy.mjs';

type State='awaiting-test-advance'|'running'|'review-ready'|'revision-requested'|'approved'|'needs-review'|'exported';
type Step='specification'|'blueprint'|'generation'|'static-validation'|'preview';
type Revision={version:string; note:string};
const fingerprint=(files:StudioArtifact['files'])=>createHash('sha256').update(JSON.stringify([...files].sort((a,b)=>a.name.localeCompare(b.name)))).digest('hex');

/** Internal test-only in-memory workflow. No routes, real payments, AI or persistent customer data.
 * The supplied amounts are test fixtures, never executable quotations. Do not reuse its
 * settlement methods for production. Phase 04 must supply verified server-side settlement. */
export function createEngineeringRehearsal(brief:Brief,totalCents:number){
 if(!Number.isSafeInteger(totalCents)||totalCents<=0)throw new Error('Invalid rehearsal amount');
 const locked=structuredClone(brief);
 const spec=planEngineering(locked);
 if(spec.route!=='static-pilot')throw new Error('Manual engineering review required');
 const input=prepareLegacyBuild(locked);
 const id=randomUUID();
 const advance=totalCents<=3000?totalCents:Math.ceil(totalCents/2);
 let testPaid=0;
 let state:State='awaiting-test-advance';
 let completed:Step[]=[];
 let artifact:StudioArtifact|null=null;
 let version:string|null=null;
 let approvedVersion:string|null=null;
 let revisions:Revision[]=[];
 let workerPlanPrepared=false;
 function snapshot(){
  return {id,mode:'internal-rehearsal' as const,state,completed:[...completed],spec:structuredClone(spec),version,
   testSettlement:{totalCents,advanceCents:advance,recordedCents:testPaid,liveVerified:false as const},
   validation:artifact?.validation.map(c=>({...c}))??[],revisions:structuredClone(revisions),
   preview:artifact&&version?{kind:'conceptual' as const,pages:artifact.files.filter(f=>f.name.endsWith('.html')).map(f=>f.name),version}:null,
   workerValidation:{planPrepared:workerPlanPrepared,executed:false as const},
   customerDeliveryAvailable:false as const};
 }
 function recordTestSettlement(cents:number){
  if(state!=='awaiting-test-advance'&&state!=='approved')throw new Error('Test settlement not allowed at this stage');
  const required=state==='awaiting-test-advance'?advance:totalCents-testPaid;
  if(required<=0||cents!==required)throw new Error('Incorrect test settlement amount');
  testPaid+=cents;
  return snapshot();
 }
 async function run(){
  if(state!=='awaiting-test-advance'||testPaid!==advance)throw new Error('Test advance required; duplicate execution blocked');
  // Claim synchronously before the first await. This is process-local only.
  state='running';completed=['specification'];
  try{
   const output=await buildStudioSite(input,step=>{
    if(step==='plan')completed.push('blueprint');
    if(step==='generate')completed.push('generation');
    if(step==='validate')completed.push('static-validation');
   },{mode:'template-only'});
   const names=output.files.map(f=>f.name);
   const pages=names.filter(n=>n.endsWith('.html'));
   if(output.mode!=='template'||output.packageId!==spec.offerId||!output.validation.length||
     !output.validation.every(c=>c.passed)||new Set(names.map(n=>n.toLowerCase())).size!==names.length||
     pages.length!==spec.expectedPages.length||!spec.expectedPages.every(p=>pages.includes(p)))throw new Error('Artifact fails scope validation');
   // Exercise archive constraints without exposing the source to the caller.
   zipStudioFiles(output.files);
   const workerFingerprint=calculateBundleFingerprint(output.files).bundleSha256;
   prepareStudioWorkerJob({mode:'static_site',files:output.files,expectedBundleSha256:workerFingerprint});
   workerPlanPrepared=true;
   artifact=output;version=fingerprint(output.files);completed.push('preview');state='review-ready';
  }catch{artifact=null;version=null;workerPlanPrepared=false;state='needs-review';}
  return snapshot();
 }
 function requestRevision(expectedVersion:string,note:string){
  if(state!=='review-ready'||expectedVersion!==version||!note.trim()||note.trim().length>2000)throw new Error('Invalid review request');
  revisions.push({version:expectedVersion,note:note.trim()});approvedVersion=null;state='revision-requested';
  // No automatic regeneration or repeated model calls. A new scope/version needs staff review.
  return snapshot();
 }
 function approvePreview(expectedVersion:string){
  if(state!=='review-ready'||!version||expectedVersion!==version)throw new Error('Preview version cannot be approved');
  approvedVersion=version;state='approved';return snapshot();
 }
 function exportInternalZip(){
  if((state!=='approved'&&state!=='exported')||testPaid!==totalCents||!artifact||!version||
   approvedVersion!==version||fingerprint(artifact.files)!==version)throw new Error('Internal archive remains locked');
  const zip=zipStudioFiles(artifact.files);state='exported';return zip;
 }
 return {snapshot,recordTestSettlement,run,requestRevision,approvePreview,exportInternalZip};
}

/** Fail-closed production boundary until an authenticated Paddle-backed authority exists. */
export async function startCustomerEngineering():Promise<never>{
 throw new Error('Customer engineering disabled: verified server-side payment and durable job authority are not configured.');
}
