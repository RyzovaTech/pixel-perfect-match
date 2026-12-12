import type { SellerConfig } from "./access.server";
const selections={
 members:"user_id",
 requests:"id,client_ref,package_id,created_at",
 orders:"id,status,total_cents,advance_cents,monthly_cents,hold,qa_passed,created_at",
 invoices:"id,order_id,milestone,amount_cents,currency,issued_at",
 milestones:"id,order_id,label,completed_at",
 changes:"id,order_id,description,status,created_at",
 preview_reviews:"id,order_id,revision,digest,summary,created_at",
 preview_acceptances:"preview_id,accepted_at",
 source_artifacts:"order_id,preview_id,object_name,sha256,byte_size",
} as const;
export type StudioTable=keyof typeof selections;
function headers(config:SellerConfig,token:string) {
 return {apikey:config.publishableKey,Authorization:"Bearer "+token,"Accept-Profile":"studio"};
}
export async function studioRead(config:SellerConfig,token:string,table:StudioTable,fetcher:typeof fetch=fetch):Promise<Record<string,unknown>[]>{
 if(!config.backendEnabled) throw new Error("Studio backend disabled");
 const response=await fetcher(config.supabaseUrl+"/rest/v1/"+table+"?select="+selections[table]+"&limit=100",{headers:headers(config,token),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw new Error("Studio read unavailable");
 const data:unknown=await response.json();
 if(!Array.isArray(data)||data.some(v=>!v||typeof v!=="object"||Array.isArray(v)))throw new Error("Invalid Studio response");
 return data as Record<string,unknown>[];
}
export async function studioInsert(config:SellerConfig,token:string,table:"requests"|"changes"|"preview_acceptances",payload:Record<string,unknown>,fetcher:typeof fetch=fetch){
 if(!config.backendEnabled)throw new Error("Studio backend disabled");
 const response=await fetcher(config.supabaseUrl+"/rest/v1/"+table,{method:"POST",headers:{...headers(config,token),"Content-Profile":"studio","Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(payload),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
 return response.status===201;
}
