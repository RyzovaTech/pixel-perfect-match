import {createHash} from 'node:crypto';
import {allowPush,allowSync,type VerifiedRepositoryGrant,type SyncIntent,type PushApproval} from './github-policy';
type Session={projectId:string;githubUserId:number;installationId:number;repositoryId:number;accessToken:string;expiresAt:number};
type Repository={id:number;full_name:string;private:boolean;default_branch:string;permissions?:{pull?:boolean;push?:boolean};archived?:boolean;disabled?:boolean};
type Installation={id:number;suspended_at:string|null;permissions:{contents?:'read'|'write';pull_requests?:'read'|'write'}};
type FileChange={path:string;content:string};
type Ref={object:{sha:string}};
type Tree={sha:string;truncated?:boolean;tree:{path:string;type:string;mode:string;sha:string;size?:number}[]};
const sha=(s:string)=>/^[0-9a-f]{40}$/i.test(s);
const validId=(n:number)=>Number.isSafeInteger(n)&&n>0;
const pathSafe=(p:string)=>p.length<=240&&/^[A-Za-z0-9_./-]+$/.test(p)&&!p.startsWith('/')&&!p.split('/').some(s=>!s||s==='.'||s==='..'||s.toLowerCase()==='.git'||s.toLowerCase()==='.github'||s.toLowerCase().startsWith('.env')||/^(?:id_rsa|id_ed25519|credentials|secrets)(?:\.|$)/i.test(s))&&!/\.(?:pem|key|p12|pfx)$/i.test(p);
const enc=(s:string)=>encodeURIComponent(s);
export function artifactFingerprint(files:readonly FileChange[]){
 return createHash('sha256').update(JSON.stringify([...files].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0).map(f=>({path:f.path,content:f.content})))).digest('hex');
}
/** Server-only client. Use GitHub App user token (intersection of user and app permissions).
 * Caller must load the session and project entitlement from trusted durable storage, never browser input.
 * This adapter is intentionally not exposed by a public route. */
export function githubRepositoryClient(session:Session,fetcher:typeof fetch=fetch,clock=Date.now){
 async function api<T>(path:string,method='GET',body?:unknown):Promise<T>{
  if(!session.accessToken.startsWith('ghu_')||session.expiresAt<=clock())throw new Error('Reconnect GitHub');
  const response=await fetcher('https://api.github.com'+path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+session.accessToken,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!response.ok)throw new Error('GitHub request failed ('+response.status+')');
  const text=await response.text();
  if(Buffer.byteLength(text)>10_000_000)throw new Error('GitHub response too large');
  return JSON.parse(text) as T;
 }
 async function find<T>(path:string,key:string,predicate:(x:T)=>boolean):Promise<T>{
  for(let page=1;page<=10;page++){
   const data=await api<Record<string,T[]>>(path+'?per_page=100&page='+page);
   const list=data[key];if(!Array.isArray(list))throw new Error('Invalid GitHub response');
   const item=list.find(predicate);if(item)return item;if(list.length<100)break;
  }
  throw new Error('Selected repository or installation not accessible');
 }
 async function verify(installationId:number,repositoryId:number){
  if(installationId!==session.installationId||repositoryId!==session.repositoryId||!validId(installationId)||!validId(repositoryId)||!validId(session.githubUserId)||!session.projectId)throw new Error('Invalid project connection');
  const user=await api<{id:number}>('/user');if(user.id!==session.githubUserId)throw new Error('GitHub identity mismatch');
  const install=await find<Installation>('/user/installations','installations',x=>x.id===installationId);
  if(install.suspended_at!==null||!install.permissions)throw new Error('GitHub installation unavailable');
  const repo=await find<Repository>('/user/installations/'+installationId+'/repositories','repositories',x=>x.id===repositoryId);
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo.full_name))throw new Error('Invalid repository');
  const root='/repos/'+repo.full_name.split('/').map(enc).join('/');
  const current=await api<Repository>(root);
  if(current.id!==repositoryId||current.disabled||current.archived||!current.permissions?.pull)throw new Error('Repository unavailable');
  const grant:VerifiedRepositoryGrant={projectId:session.projectId,repositoryId,installationId,userCanRead:true,userCanWrite:current.permissions.push===true,installationActive:true,selectedRepository:true,contents:install.permissions.contents??'none',pullRequests:install.permissions.pull_requests??'none'};
  return {grant,root,repository:current};
 }
 async function branchHead(root:string,branch:string){
  const ref=await api<Ref>(root+'/git/ref/heads/'+branch.split('/').map(enc).join('/'));
  if(!sha(ref.object.sha))throw new Error('Invalid branch head');return ref.object.sha;
 }
 async function sync(installationId:number,intent:SyncIntent,paths:readonly string[]){
  const {grant,root,repository}=await verify(installationId,intent.repositoryId);
  if(!allowSync(grant,intent)||paths.length>40||new Set(paths).size!==paths.length||paths.some(p=>!pathSafe(p)))throw new Error('Sync scope not authorized');
  if(await branchHead(root,intent.branch)!==intent.commit)throw new Error('Branch changed; review source again');
  const source=await api<{tree:{sha:string}}>(root+'/git/commits/'+intent.commit);
  if(!sha(source.tree.sha))throw new Error('Invalid source tree');
  const tree=await api<Tree>(root+'/git/trees/'+source.tree.sha+'?recursive=1');
  if(tree.truncated)throw new Error('Repository tree exceeds sync limit');
  const files:FileChange[]=[];let bytes=0;
  for(const path of paths){
   const item=tree.tree.find(x=>x.path===path);
   if(!item||item.type!=='blob'||!['100644','100755'].includes(item.mode)||!sha(item.sha)||typeof item.size!=='number'||item.size>200_000)throw new Error('Unsupported source file');
   const blob=await api<{encoding:string;content:string;sha:string}>(root+'/git/blobs/'+item.sha);
   if(blob.sha!==item.sha||blob.encoding!=='base64')throw new Error('Invalid source blob');
   const raw=Buffer.from(blob.content,'base64');bytes+=raw.length;
   if(raw.length!==item.size||bytes>1_000_000||raw.includes(0))throw new Error('Source size or type unsupported');
   const content=new TextDecoder('utf-8',{fatal:true}).decode(raw);
   files.push({path,content});
  }
  return {repositoryId:repository.id,branch:intent.branch,commit:intent.commit,files};
 }
 /** consumeApproval must atomically check verified settlement, scope ownership, exact approval and
  * one-time use in durable storage. If any remote operation fails, stop for manual reconciliation.
  * Never retries a mutation or updates an existing branch. */
 async function pushApproved(installationId:number,intent:SyncIntent,approval:PushApproval,files:readonly FileChange[],consumeApproval:(approval:PushApproval,intent:SyncIntent)=>Promise<boolean>){
  approval=structuredClone(approval);intent=structuredClone(intent);
  const changes=structuredClone([...files]),fingerprint=artifactFingerprint(changes);
  const {grant,root,repository}=await verify(installationId,intent.repositoryId);
  if(!allowPush(grant,intent,approval,fingerprint,clock())||approval.branch===repository.default_branch||changes.length===0||changes.length>40||new Set(changes.map(f=>f.path.toLowerCase())).size!==changes.length||changes.some(f=>changes.some(g=>g.path!==f.path&&g.path.toLowerCase().startsWith(f.path.toLowerCase()+'/'))||!pathSafe(f.path)||Buffer.byteLength(f.content)>200_000||f.content.includes('\0'))||changes.reduce((n,f)=>n+Buffer.byteLength(f.content),0)>1_000_000)throw new Error('Push scope not authorized');
  if(await branchHead(root,intent.branch)!==intent.commit)throw new Error('Base branch changed; new approval required');
  const base=await api<{tree:{sha:string}}>(root+'/git/commits/'+intent.commit);
  if(!sha(base.tree.sha))throw new Error('Invalid base tree');
  const inventory=await api<Tree>(root+'/git/trees/'+base.tree.sha+'?recursive=1');
  if(inventory.truncated||changes.some(f=>{const exact=inventory.tree.find(x=>x.path===f.path);return (exact&&!(exact.type==='blob'&&exact.mode==='100644'))||inventory.tree.some(x=>x.type!=='tree'&&f.path.startsWith(x.path+'/'));}))throw new Error('Unsupported existing file or tree');
  if(!(await consumeApproval(approval,intent)))throw new Error('Verified payment and unused approval required');
  const tree=await api<{sha:string}>(root+'/git/trees','POST',{base_tree:base.tree.sha,tree:changes.map(f=>({path:f.path,mode:'100644',type:'blob',content:f.content}))});
  if(!sha(tree.sha))throw new Error('Invalid tree response');
  const commit=await api<{sha:string}>(root+'/git/commits','POST',{message:'Ryzova Studio: approved changes',tree:tree.sha,parents:[intent.commit]});
  if(!sha(commit.sha))throw new Error('Invalid commit response');
  if(await branchHead(root,intent.branch)!==intent.commit)throw new Error('Base branch changed; stop for review');
  await api(root+'/git/refs','POST',{ref:'refs/heads/'+approval.branch,sha:commit.sha});
  const pr=await api<{number:number;html_url:string}>(root+'/pulls','POST',{title:'Ryzova Studio: approved changes',head:approval.branch,base:intent.branch,body:'Customer-approved Studio changes. Review before merging.'});
  return {commit:commit.sha,branch:approval.branch,pullRequest:pr.number,url:pr.html_url};
 }
 return {verify,sync,pushApproved};
}
