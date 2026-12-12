import type {SellerConfig} from "./access.server";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const tokenPattern=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const obj=(v:unknown):Record<string,unknown>|null=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function assurance(token:string):string|null{
 try{
  const payload=token.split(".")[1];if(!payload)return null;
  const decoded=JSON.parse(atob(payload.replace(/-/g,"+").replace(/_/g,"/")));
  const claims=obj(decoded);return typeof claims?.["aal"]==="string"?claims["aal"]:null;
 }catch{return null;}
}
export function authSession(raw:unknown){
 const data=obj(raw),token=data?.["access_token"],expires=data?.["expires_in"];
 return typeof token==="string"&&token.length<=3500&&tokenPattern.test(token)&&typeof expires==="number"&&Number.isFinite(expires)&&expires>=1?{token,expires}:null;
}
async function call(config:SellerConfig,token:string,path:string,fetcher:typeof fetch,body?:unknown){
 return fetcher(config.supabaseUrl+"/auth/v1"+path,{method:body===undefined?"GET":"POST",headers:{apikey:config.publishableKey,Authorization:"Bearer "+token,...(body===undefined?{}:{"Content-Type":"application/json"})},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000),...(body===undefined?{}:{body:JSON.stringify(body)})});
}
export async function sellerIdentity(config:SellerConfig,token:string,fetcher:typeof fetch){
 const r=await call(config,token,"/user",fetcher);if(!r.ok)return null;
 const u=obj(await r.json()),meta=obj(u?.["app_metadata"]);
 if(typeof u?.["id"]!=="string"||!uuid.test(u["id"])||u["is_anonymous"]!==false||u["role"]!=="authenticated"||meta?.["studio_reseller"]!=="active"||typeof u["email_confirmed_at"]!=="string"||!Number.isFinite(Date.parse(u["email_confirmed_at"])))return null;
 const factors=Array.isArray(u["factors"])?u["factors"].map(obj).filter(f=>typeof f?.["id"]==="string"&&uuid.test(f["id"])&&f["factor_type"]==="totp"&&f["status"]==="verified").map(f=>f!["id"] as string):[];
 return {id:u["id"],factors};
}
export async function challengeSeller(config:SellerConfig,token:string,factor:string,code:string,fetcher:typeof fetch){
 if(!uuid.test(factor)||!/^\d{6}$/.test(code))return null;
 const identity=await sellerIdentity(config,token,fetcher);
 if(!identity||!identity.factors.includes(factor))return null;
 const challenge=await call(config,token,"/factors/"+factor+"/challenge",fetcher,{});
 const id=challenge.ok?obj(await challenge.json())?.["id"]:null;
 if(typeof id!=="string"||!uuid.test(id))return null;
 const verified=await call(config,token,"/factors/"+factor+"/verify",fetcher,{challenge_id:id,code});
 return verified.ok?authSession(await verified.json()):null;
}
export async function logoutSeller(config:SellerConfig,token:string,fetcher:typeof fetch){
 const r=await call(config,token,"/logout?scope=local",fetcher,{});return r.ok;
}
