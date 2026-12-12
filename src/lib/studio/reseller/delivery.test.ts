import {describe,it,expect,vi} from "vitest";
import {fetchSourceArchive,validManifest,MAX_SOURCE_BYTES} from "./delivery.server";
const config={origin:"https://studio.example",supabaseUrl:"https://example.supabase.co",publishableKey:"sb_publishable_test",backendEnabled:true,deliveryEnabled:true};
const order="00000000-0000-4000-8000-000000000001";
const bytes=new TextEncoder().encode("synthetic archive fixture");
async function manifest(){
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
 return {order_id:order,sha256:hash,byte_size:bytes.length,object_name:order+"/"+hash+".zip"};
}
describe("private source download integrity",()=>{
 it("returns only matching bytes after a second access check",async()=>{
  const m=await manifest();
  const f=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json([m])).mockResolvedValueOnce(new Response(bytes)).mockResolvedValueOnce(Response.json([m]));
  const r=await fetchSourceArchive(config,"test",order,f);
  expect(r?.headers.get("Content-Disposition")).toContain("attachment");expect(await r?.text()).toBe("synthetic archive fixture");
  expect(f).toHaveBeenCalledTimes(3);
 });
 it("blocks disabled or inaccessible artifacts and unexpected paths",async()=>{
  const f=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json([]));
  expect(await fetchSourceArchive({...config,deliveryEnabled:false},"test",order,f)).toBeNull();
  expect(f).not.toHaveBeenCalled();
  expect(await fetchSourceArchive(config,"test",order,f)).toBeNull();
  const m=await manifest();
  expect(validManifest({...m,object_name:"../other.zip"},order)).toBeNull();
  expect(validManifest({...m,byte_size:MAX_SOURCE_BYTES+1},order)).toBeNull();
 });
 it("rejects modified, oversized or newly revoked source data",async()=>{
  const m=await manifest();
  for(const data of [new Uint8Array(bytes.length),new Uint8Array(bytes.length+1)]){
   const f=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json([m])).mockResolvedValueOnce(new Response(data));
   expect(await fetchSourceArchive(config,"test",order,f)).toBeNull();
  }
  const f=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json([m])).mockResolvedValueOnce(new Response(bytes)).mockResolvedValueOnce(Response.json([]));
  expect(await fetchSourceArchive(config,"test",order,f)).toBeNull();
 });
});
