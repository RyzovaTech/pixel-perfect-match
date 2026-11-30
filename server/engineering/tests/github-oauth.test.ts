import {describe,it,expect} from 'bun:test';
import {beginGithubOAuth,finishGithubOAuth,type OAuthAttempt,type OAuthAttemptStore} from '../github-oauth';
const config={clientId:'example-client',clientSecret:'test-secret',callbackUrl:'https://studio.ryzova.com/api/github/callback'};
function storage(){let record:OAuthAttempt|null=null;const store:OAuthAttemptStore={async save(a){record=a;},async consume(hash,p,s,now){if(!record||record.stateHash!==hash||record.projectId!==p||record.sessionId!==s||record.expiresAt<=now)return null;const found=record;record=null;return found;}};return store;}
describe('GitHub OAuth PKCE and state',()=>{
 it('binds and consumes state once; exchanges only on the server',async()=>{
 const store=storage(),url=new URL(await beginGithubOAuth(config,store,'p','s',1000)),state=url.searchParams.get('state')!;let requests=0;
 expect(url.origin).toBe('https://github.com');expect(url.searchParams.get('code_challenge_method')).toBe('S256');expect(url.toString()).not.toContain(config.clientSecret);
 const fetcher=(async (_url:unknown,init?:RequestInit)=>{requests++;expect(String(init?.body)).toContain('code_verifier=');return Response.json({access_token:'ghu_test',expires_in:28800,refresh_token:'discard'});}) as typeof fetch;
 await expect(finishGithubOAuth(config,store,'p','other',state,'code',fetcher,1001)).rejects.toThrow();
 expect(await finishGithubOAuth(config,store,'p','s',state,'code',fetcher,1001)).toEqual({accessToken:'ghu_test',expiresAt:28801001});
 await expect(finishGithubOAuth(config,store,'p','s',state,'code',fetcher,1002)).rejects.toThrow();
 expect(requests).toBe(1);
 });
 it('rejects expired state and nonexpiring tokens',async()=>{const store=storage();const state=new URL(await beginGithubOAuth(config,store,'p','s',0)).searchParams.get('state')!;const fetcher=(async()=>Response.json({access_token:'ghu_test'})) as typeof fetch;await expect(finishGithubOAuth(config,store,'p','s',state,'c',fetcher,600001)).rejects.toThrow();const fresh=new URL(await beginGithubOAuth(config,store,'p','s',0)).searchParams.get('state')!;await expect(finishGithubOAuth(config,store,'p','s',fresh,'c',fetcher,1)).rejects.toThrow();});
});
