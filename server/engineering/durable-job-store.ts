import { Database } from 'bun:sqlite';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

type JobStatus='payment-locked'|'needs-review'|'canceled';
type JobRow={id:string;token_hash:string;status:JobStatus;scope_hash:string;created_at:number;updated_at:number};
const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
const validHash=(s:string)=>/^[a-f0-9]{64}$/.test(s);
const validId=(s:string)=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const publicJob=(r:JobRow)=>({id:r.id,status:r.status,createdAt:r.created_at,updatedAt:r.updated_at,customerDeliveryAvailable:false as const});

/** Local worker reference only. No public endpoints; no real payment authority.
 * Requires an operator-owned persistent volume, never a serverless /tmp path.
 * Stores metadata and hashes only, not customer briefs, artifacts or plaintext tokens.
 */
export function openDurableJobStore(filename:string){
 if(!filename||filename===':memory:')throw new Error('A durable database path is required');
 const db=new Database(filename,{create:true});
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
 db.exec(`CREATE TABLE IF NOT EXISTS studio_jobs(
 id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, scope_hash TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('payment-locked','needs-review','canceled')),
 created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS studio_access_budget(
 bucket TEXT PRIMARY KEY, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL);`);
 function createLockedJob(scopeHash:string){
  if(!validHash(scopeHash))throw new Error('Invalid scope fingerprint');
  const id=randomUUID(),token=randomBytes(32).toString('hex'),now=Date.now();
  db.query('INSERT INTO studio_jobs VALUES (?,?,?,?,?,?)').run(id,digest(token),scopeHash,'payment-locked',now,now);
  return {id,token,status:'payment-locked' as const};
 }
 // Transactional budget, keyed by a trusted caller-supplied identifier, not raw IP or token.
 // An HTTP adapter must derive a trusted key and apply shared global/IP limits before calling.
 const consume=db.transaction((bucket:string,now:number)=>{
  db.query('DELETE FROM studio_access_budget WHERE window_start < ?').run(now-60_000);
  const old=db.query('SELECT window_start,attempts FROM studio_access_budget WHERE bucket=?').get(bucket) as {window_start:number;attempts:number}|null;
  if(old&&old.attempts>=12)return false;
  db.query('INSERT INTO studio_access_budget VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1').run(bucket,now);
  return true;
 });
 function readJob(id:string,token:string,trustedCallerKey:string){
  if(typeof trustedCallerKey!=='string'||!trustedCallerKey||trustedCallerKey.length>256)throw new Error('Trusted caller context required');
  if(!consume.immediate(digest(trustedCallerKey),Date.now()))return {kind:'rate-limited' as const};
  if(!validId(id)||!validHash(token))return {kind:'not-found' as const};
  const row=db.query('SELECT * FROM studio_jobs WHERE id=?').get(id) as JobRow|null;
  if(!row||!timingSafeEqual(Buffer.from(row.token_hash,'hex'),Buffer.from(digest(token),'hex')))return {kind:'not-found' as const};
  return {kind:'ok' as const,job:publicJob(row)};
 }
 // Trusted worker-side CAS only. No customer route may call this.
 function markNeedsReview(id:string){
  return db.query("UPDATE studio_jobs SET status='needs-review',updated_at=? WHERE id=? AND status='payment-locked'").run(Date.now(),id).changes===1;
 }
 function cancelLockedJob(id:string){
  return db.query("UPDATE studio_jobs SET status='canceled',updated_at=? WHERE id=? AND status IN ('payment-locked','needs-review')").run(Date.now(),id).changes===1;
 }
 return {createLockedJob,readJob,markNeedsReview,cancelLockedJob,close:()=>db.close()};
}
