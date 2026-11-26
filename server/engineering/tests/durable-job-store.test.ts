import {describe,it,expect} from 'bun:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openDurableJobStore} from '../durable-job-store';
const scope='a'.repeat(64);
describe('Durable locked-job reference',()=>{
 it('persists across close/reopen and never exposes the stored capability or scope hash',()=>{
  const dir=mkdtempSync(join(tmpdir(),'studio-job-'));const file=join(dir,'jobs.db');
  let store=openDurableJobStore(file);
  try{
   const job=store.createLockedJob(scope);
   store.close();store=openDurableJobStore(file);
   expect(store.readJob(job.id,'b'.repeat(64),'caller')).toEqual({kind:'not-found'});
   const found=store.readJob(job.id,job.token,'caller');
   expect(found).toMatchObject({kind:'ok',job:{id:job.id,status:'payment-locked',customerDeliveryAvailable:false}});
   expect(JSON.stringify(found)).not.toContain(job.token);
   expect(JSON.stringify(found)).not.toContain(scope);
   expect(store.markNeedsReview(job.id)).toBe(true);
   expect(store.markNeedsReview(job.id)).toBe(false);
   expect(store.cancelLockedJob(job.id)).toBe(true);
   expect(store.cancelLockedJob(job.id)).toBe(false);
   expect(store.readJob(job.id,job.token,'caller')).toMatchObject({kind:'ok',job:{status:'canceled'}});
  }finally{store.close();rmSync(dir,{recursive:true,force:true});}
 });
 it('keeps per-caller attempt budgets across restart and cannot unlock delivery',()=>{
  const dir=mkdtempSync(join(tmpdir(),'studio-rate-'));const file=join(dir,'jobs.db');
  let store=openDurableJobStore(file);
  try{
   const job=store.createLockedJob(scope);
   for(let i=0;i<12;i++)expect(store.readJob(job.id,'b'.repeat(64),'caller')).toEqual({kind:'not-found'});
   store.close();store=openDurableJobStore(file);
   expect(store.readJob(job.id,job.token,'caller')).toEqual({kind:'rate-limited'});
   expect(store.readJob(job.id,job.token,'another')).toMatchObject({kind:'ok',job:{customerDeliveryAvailable:false}});
  }finally{store.close();rmSync(dir,{recursive:true,force:true});}
 });
});
