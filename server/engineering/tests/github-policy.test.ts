import {describe,it,expect} from 'bun:test';
import {allowSync,allowPush,githubIntegrationUnavailable,type VerifiedRepositoryGrant,type SyncIntent,type PushApproval} from '../github-policy';
const grant:VerifiedRepositoryGrant={projectId:'project',repositoryId:1,installationId:2,userCanRead:true,userCanWrite:true,installationActive:true,selectedRepository:true,contents:'write',pullRequests:'write'};
const intent:SyncIntent={projectId:'project',repositoryId:1,branch:'main',commit:'a'.repeat(40)};
const artifact='b'.repeat(64);
const approval:PushApproval={projectId:'project',repositoryId:1,baseCommit:intent.commit,artifactSha256:artifact,branch:'ryzova-studio/change-1',expiresAt:2000,revoked:false};
describe('GitHub authorization policy',()=>{
 it('requires selected repository, active grant and user access',()=>{expect(allowSync(grant,intent)).toBe(true);expect(allowSync({...grant,userCanRead:false},intent)).toBe(false);expect(allowSync({...grant,selectedRepository:false},intent)).toBe(false);expect(allowSync(grant,{...intent,repositoryId:2})).toBe(false);});
 it('requires exact scoped push approval and write access',()=>{expect(allowPush(grant,intent,approval,artifact,1000)).toBe(true);expect(allowPush(grant,intent,null,artifact,1000)).toBe(false);expect(allowPush({...grant,userCanWrite:false},intent,approval,artifact,1000)).toBe(false);expect(allowPush(grant,intent,approval,'c'.repeat(64),1000)).toBe(false);expect(allowPush(grant,intent,approval,artifact,2000)).toBe(false);expect(allowPush(grant,intent,{...approval,branch:'main'},artifact,1000)).toBe(false);});
 it('never enables live access by itself',()=>expect(()=>githubIntegrationUnavailable()).toThrow());
});
