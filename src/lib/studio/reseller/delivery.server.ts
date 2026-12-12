import type {SellerConfig} from "./access.server";
import {studioRead} from "./data.server";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SHA=/^[0-9a-f]{64}$/;
export const MAX_SOURCE_BYTES=4*1024*1024;
export function validManifest(row:Record<string,unknown>,orderId:string){
 const hash=row["sha256"],size=row["byte_size"],name=row["object_name"];
 if(!UUID.test(orderId)||row["order_id"]!==orderId||typeof hash!=="string"||!SHA.test(hash)||typeof size!=="number"||!Number.isSafeInteger(size)||size<1||size>MAX_SOURCE_BYTES||name!==orderId+"/"+hash+".zip")return null;
 return {hash,size,name};
}
export async function fetchSourceArchive(config:SellerConfig,token:string,orderId:string,fetcher:typeof fetch=fetch){
 if(!config.backendEnabled||!config.deliveryEnabled||!UUID.test(orderId))return null;
 async function manifest(){
  const rows=await studioRead(config,token,"source_artifacts",fetcher);
  const matching=rows.filter(r=>r["order_id"]===orderId);
  return matching.length===1?validManifest(matching[0]!,orderId):null;
 }
 const m=await manifest();
 if(!m)return null;
 const response=await fetcher(config.supabaseUrl+"/storage/v1/object/authenticated/studio-source-private/"+m.name,{headers:{apikey:config.publishableKey,Authorization:"Bearer "+token},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
 if(!response.ok||!response.body)return null;
 const reader=response.body.getReader(),bytes=new Uint8Array(m.size);
 let received=0;
 try{
  for(;;){
   const chunk=await reader.read();
   if(chunk.done)break;
   if(received+chunk.value.byteLength>m.size){await reader.cancel();return null;}
   bytes.set(chunk.value,received);received+=chunk.value.byteLength;
  }
 }finally{reader.releaseLock();}
 if(received!==m.size)return null;
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 if(hash!==m.hash)return null;
 const current=await manifest();
 if(!current||current.hash!==m.hash||current.size!==m.size)return null;
 return new Response(bytes,{headers:{"Content-Type":"application/zip","Content-Disposition":'attachment; filename="studio-'+orderId+'.zip"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow, noarchive"}});
}
