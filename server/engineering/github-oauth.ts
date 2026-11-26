import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';

export type GithubOAuthConfig={clientId:string;clientSecret:string;callbackUrl:string};
export type OAuthAttempt={projectId:string;sessionId:string;stateHash:string;verifier:string;expiresAt:number};
export type OAuthAttemptStore={
 save(attempt:OAuthAttempt):Promise<void>;
 /** Atomically return/delete only an unexpired matching attempt for this authenticated session/project. */
 consume(stateHash:string,projectId:string,sessionId:string,now:number):Promise<OAuthAttempt|null>;
};
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
function checkConfig(config:GithubOAuthConfig){
 const url=new URL(config.callbackUrl);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!config.clientId||!config.clientSecret)throw new Error('GitHub App configuration incomplete');
}
export async function beginGithubOAuth(config:GithubOAuthConfig,store:OAuthAttemptStore,projectId:string,sessionId:string,now=Date.now()){
 checkConfig(config);
 if(!projectId||!sessionId)throw new Error('Authenticated project session required');
 const state=randomBytes(32).toString('hex'),verifier=randomBytes(32).toString('base64url');
 await store.save({projectId,sessionId,stateHash:hash(state),verifier,expiresAt:now+600_000});
 const url=new URL('https://github.com/login/oauth/authorize');
 url.search=new URLSearchParams({client_id:config.clientId,redirect_uri:config.callbackUrl,state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'}).toString();
 return url.toString();
}
/** Returns credentials to a trusted server caller ONLY. Do not serialize to browser or logs. */
export async function finishGithubOAuth(config:GithubOAuthConfig,store:OAuthAttemptStore,projectId:string,sessionId:string,state:string,code:string,fetcher:typeof fetch=fetch,now=Date.now()){
 checkConfig(config);
 if(!projectId||!sessionId||!/^[0-9a-f]{64}$/.test(state)||!code||code.length>512)throw new Error('Invalid authorization response');
 const stateHash=hash(state),attempt=await store.consume(stateHash,projectId,sessionId,now);
 if(!attempt||attempt.projectId!==projectId||attempt.sessionId!==sessionId||attempt.expiresAt<=now||! /^[0-9a-f]{64}$/.test(attempt.stateHash)||!timingSafeEqual(Buffer.from(stateHash,'hex'),Buffer.from(attempt.stateHash,'hex')))throw new Error('Authorization expired or invalid');
 const response=await fetcher('https://github.com/login/oauth/access_token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,code,redirect_uri:config.callbackUrl,code_verifier:attempt.verifier})});
 if(!response.ok)throw new Error('GitHub authorization failed');
 const data=await response.json() as {access_token?:string;expires_in?:number;error?:string};
 if(data.error||!data.access_token?.startsWith('ghu_')||!Number.isSafeInteger(data.expires_in)||!data.expires_in||data.expires_in<=0||data.expires_in>28800)throw new Error('Expiring GitHub App user token required');
 // Deliberately do not retain refresh tokens: explicit reconnection after expiry.
 return {accessToken:data.access_token,expiresAt:now+data.expires_in*1000};
}
