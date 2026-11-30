import {describe,it,expect} from 'bun:test';
import {githubRepositoryClient,artifactFingerprint} from '../github-repository';
import type {SyncIntent,PushApproval} from '../github-policy';
const base='a'.repeat(40),tree='b'.repeat(40),blob='c'.repeat(40),next='d'.repeat(40);
const session={projectId:'p',githubUserId:7,installationId:8,repositoryId:9,accessToken:'ghu_test',expiresAt:100000};
const repo={id:9,full_name:'owner/repo',private:true,default_branch:'main',permissions:{pull:true,push:true}};
const intent:SyncIntent={projectId:'p',repositoryId:9,branch:'main',commit:base};
const files=[{path:'src/app.ts',content:'export const x=2;'}];
const approval:PushApproval={projectId:'p',repositoryId:9,baseCommit:base,artifactSha256:artifactFingerprint(files),branch:'ryzova-studio/change',expiresAt:2000,revoked:false};
function mock(){
 const calls:{path:string;method:string;body:unknown}[]=[];
 const fetcher=(async(url:unknown,init?:RequestInit)=>{
 const path=new URL(String(url)).pathname,method=init?.method??'GET';calls.push({path,method,body:init?.body?JSON.parse(String(init.body)):null});
 let data:unknown;
 if(path==='/user')data={id:7};
 else if(path==='/user/installations')data={installations:[{id:8,suspended_at:null,permissions:{contents:'write',pull_requests:'write'}}]};
 else if(path==='/user/installations/8/repositories')data={repositories:[repo]};
 else if(path==='/repos/owner/repo')data=repo;
 else if(path.endsWith('/git/ref/heads/main'))data={object:{sha:base}};
 else if(path.endsWith('/git/commits/'+base))data={tree:{sha:tree}};
 else if(path.endsWith('/git/trees/'+tree))data={sha:tree,tree:[{path:'src/app.ts',type:'blob',mode:'100644',sha:blob,size:3}]};
 else if(path.endsWith('/git/blobs/'+blob))data={sha:blob,encoding:'base64',content:'b2xk'};
 else if(path.endsWith('/git/trees')&&method==='POST')data={sha:tree};
 else if(path.endsWith('/git/commits')&&method==='POST')data={sha:next};
 else if(path.endsWith('/git/refs')&&method==='POST')data={ref:'refs/heads/'+approval.branch};
 else if(path.endsWith('/pulls')&&method==='POST')data={number:1,html_url:'https://github.com/owner/repo/pull/1'};
 else return new Response('',{status:404});
 return Response.json(data);
 }) as typeof fetch;
 return {client:githubRepositoryClient(session,fetcher,()=>1000),calls};
}
describe('Customer GitHub repository adapter',()=>{
 it('syncs only selected text files at pinned branch commit',async()=>{const {client,calls}=mock();expect(await client.sync(8,intent,['src/app.ts'])).toEqual({repositoryId:9,branch:'main',commit:base,files:[{path:'src/app.ts',content:'old'}]});expect(calls.every(c=>c.method==='GET')).toBe(true);});
 it('rejects other repository and sensitive paths',async()=>{const {client,calls}=mock();await expect(client.sync(8,{...intent,repositoryId:10},[])).rejects.toThrow();expect(calls.length).toBe(0);await expect(client.sync(8,intent,['.env'])).rejects.toThrow();});
 it('requires paid, unused exact approval before mutation',async()=>{const {client,calls}=mock();await expect(client.pushApproved(8,intent,approval,files,async()=>false)).rejects.toThrow();expect(calls.every(c=>c.method==='GET')).toBe(true);});
 it('creates a new branch and pull request without updating the default branch',async()=>{const {client,calls}=mock();const result=await client.pushApproved(8,intent,approval,files,async(a,i)=>a.artifactSha256===artifactFingerprint(files)&&i.commit===base);expect(result.pullRequest).toBe(1);expect(calls.filter(c=>c.method==='POST').map(c=>c.path.split('/').at(-1))).toEqual(['trees','commits','refs','pulls']);expect(calls.find(c=>c.path.endsWith('/git/refs'))?.body).toEqual({ref:'refs/heads/'+approval.branch,sha:next});});
 it('rejects tampered artifacts',async()=>{const {client,calls}=mock();await expect(client.pushApproved(8,intent,approval,[{path:'src/app.ts',content:'different'}],async()=>true)).rejects.toThrow();expect(calls.every(c=>c.method==='GET')).toBe(true);});
});
