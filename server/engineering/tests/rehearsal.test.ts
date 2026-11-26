import {describe,it,expect} from 'bun:test';
import {createEngineeringRehearsal,startCustomerEngineering} from '../rehearsal';
import {prepareRepairReview} from '../repair-plan';
import {emptyProject} from '../../../src/lib/studio/types';
const brief=()=>({...emptyProject().brief,name:'Example cafe',description:'Create a simple website for a local cafe',objective:'Present cafe services',audience:'Local visitors'});
describe('Internal engineering rehearsal — no live provider',()=>{
 it('executes real static generation and locks ZIP until exact approval and test settlement',async()=>{
  const job=createEngineeringRehearsal(brief(),4501);
  await expect(job.run()).rejects.toThrow();
  expect(()=>job.recordTestSettlement(2250)).toThrow();
  job.recordTestSettlement(2251);
  const result=await job.run();
  expect(result.state).toBe('review-ready');
  expect(result.completed).toEqual(['specification','blueprint','generation','static-validation','preview']);
  expect(result.preview?.pages).toEqual(['index.html','about.html','contact.html']);
  expect(result.validation.every(c=>c.passed)).toBe(true);
  expect(result.workerValidation).toEqual({planPrepared:true,executed:false});
  expect(result.testSettlement.liveVerified).toBe(false);
  expect(result.customerDeliveryAvailable).toBe(false);
  expect(()=>job.exportInternalZip()).toThrow();
  expect(()=>job.approvePreview('wrong-version')).toThrow();
  job.approvePreview(result.version!);
  expect(()=>job.exportInternalZip()).toThrow();
  job.recordTestSettlement(2250);
  const zip=job.exportInternalZip();
  expect(zip.type).toBe('application/zip');
  expect(new DataView(await zip.arrayBuffer()).getUint32(0,true)).toBe(0x04034b50);
  expect(job.snapshot().state).toBe('exported');
  expect(job.snapshot().customerDeliveryAvailable).toBe(false);
 });
 it('handles small orders with full test advance and no second payment',async()=>{
  const job=createEngineeringRehearsal(brief(),3000);
  job.recordTestSettlement(3000);
  const result=await job.run();
  job.approvePreview(result.version!);
  expect(()=>job.recordTestSettlement(0)).toThrow();
  expect(job.exportInternalZip().size).toBeGreaterThan(0);
 });
 it('claims once, freezes the brief and sends revisions to manual review',async()=>{
  const input=brief();
  const job=createEngineeringRehearsal(input,1000);
  input.pages=99;
  job.recordTestSettlement(1000);
  const first=job.run();
  await expect(job.run()).rejects.toThrow();
  const result=await first;
  expect(result.state).toBe('review-ready');
  job.requestRevision(result.version!,'Please review the headline');
  expect(job.snapshot().state).toBe('revision-requested');
  expect(()=>job.approvePreview(result.version!)).toThrow();
  expect(()=>job.exportInternalZip()).toThrow();
 });
 it('never attempts AI even when credentials are configured',async()=>{
  const key=process.env.OPENAI_API_KEY, model=process.env.STUDIO_AI_MODEL;
  const original=globalThis.fetch;
  let calls=0;
  try{
   process.env.OPENAI_API_KEY='test-placeholder';process.env.STUDIO_AI_MODEL='test-model';
   globalThis.fetch=(()=>{calls++;throw new Error('Network forbidden in rehearsal');}) as typeof fetch;
   const job=createEngineeringRehearsal(brief(),1000);job.recordTestSettlement(1000);
   expect((await job.run()).state).toBe('review-ready');expect(calls).toBe(0);
  }finally{
   globalThis.fetch=original;
   if(key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=key;
   if(model===undefined)delete process.env.STUDIO_AI_MODEL;else process.env.STUDIO_AI_MODEL=model;
  }
 });
 it('blocks unsupported scope and production activation',async()=>{
  expect(()=>createEngineeringRehearsal({...brief(),features:['Contact form']},1000)).toThrow();
  await expect(startCustomerEngineering()).rejects.toThrow();
 });
 it('fails closed on invalid output',async()=>{
  const job=createEngineeringRehearsal({...brief(),description:'Create a website for https://example.com'},1000);
  job.recordTestSettlement(1000);
  const result=await job.run();
  expect(result.state).toBe('needs-review');
  expect(result.preview).toBeNull();
  expect(()=>job.exportInternalZip()).toThrow();
 });
});
describe('Repair review preparation',()=>{
 const input={...brief(),category:'repair-0',description:'Fix the broken menu click handler',repository:'https://example.com',expected:'Menu opens',actual:'Menu stays closed',reproduction:'Click menu'};
 it('prepares a scoped file without execution',()=>{
  const result=prepareRepairReview(input,{name:'src/menu.js',content:'const menu = false;'});
  expect(result.input.offerId).toBe('small-fix');expect(result.testsExecuted).toBe(false);
 });
 it('rejects traversal, oversized files and complex repairs',()=>{
  expect(()=>prepareRepairReview(input,{name:'../menu.js',content:'x'})).toThrow();
  expect(()=>prepareRepairReview(input,{name:'menu.js',content:'x'.repeat(10001)})).toThrow();
  expect(()=>prepareRepairReview({...input,category:'repair-6'},{name:'menu.js',content:'x'})).toThrow();
 });
});
