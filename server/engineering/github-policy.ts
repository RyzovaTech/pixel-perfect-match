/** Server-only authorization policy. The caller MUST resolve these records from
 * authenticated project ownership, verified GitHub App API responses and durable
 * approval storage; never accept them from a browser. No live API routes yet. */
export type VerifiedRepositoryGrant={
 projectId:string;repositoryId:number;installationId:number;
 userCanRead:boolean;userCanWrite:boolean;installationActive:boolean;
 selectedRepository:boolean;contents:'read'|'write'|'none';pullRequests:'write'|'read'|'none';
};
export type SyncIntent={projectId:string;repositoryId:number;branch:string;commit:string};
export type PushApproval={projectId:string;repositoryId:number;baseCommit:string;artifactSha256:string;branch:string;expiresAt:number;revoked:boolean};
const sha=(v:string)=>/^[a-f0-9]{40}$/i.test(v);
const hash=(v:string)=>/^[a-f0-9]{64}$/i.test(v);
const safeBranch=(v:string)=>/^[A-Za-z0-9][A-Za-z0-9._/-]{0,119}$/.test(v)&&!v.includes('..')&&!v.includes('//')&&!v.endsWith('/')&&!v.split('/').some(p=>p.startsWith('.')||p.endsWith('.lock'))&&!v.endsWith('.');
export function allowSync(grant:VerifiedRepositoryGrant,intent:SyncIntent){
 return grant.installationActive&&grant.selectedRepository&&grant.userCanRead&&grant.contents!=='none'&&Number.isSafeInteger(grant.installationId)&&grant.installationId>0&&grant.projectId===intent.projectId&&grant.repositoryId===intent.repositoryId&&safeBranch(intent.branch)&&sha(intent.commit);
}
export function allowPush(grant:VerifiedRepositoryGrant,intent:SyncIntent,approval:PushApproval|null,artifactSha256:string,now:number){
 return Boolean(allowSync(grant,intent)&&grant.userCanWrite&&grant.contents==='write'&&grant.pullRequests==='write'&&approval&&!approval.revoked&&Number.isFinite(now)&&approval.expiresAt>now&&approval.projectId===intent.projectId&&approval.repositoryId===intent.repositoryId&&approval.baseCommit===intent.commit&&hash(artifactSha256)&&approval.artifactSha256===artifactSha256&&safeBranch(approval.branch)&&approval.branch.startsWith('ryzova-studio/')&&approval.branch!==intent.branch);
}
/** No token minting, fetch, sync or push until verified app credentials and a durable customer grant exist. */
export function githubIntegrationUnavailable():never{throw new Error('GitHub App customer authorization is not configured.');}
