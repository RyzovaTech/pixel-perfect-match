import { describe,it,expect,vi } from "vitest";
import { studioRead,studioInsert } from "./data.server";
const config={origin:"https://studio.example",supabaseUrl:"https://tzdoixizwhsuodkfwpim.supabase.co",publishableKey:"sb_publishable_test",backendEnabled:true};
describe("Studio authenticated REST adapter",()=>{
 it("uses seller bearer token and Studio schema only",async()=>{
 const f=vi.fn(async(_url:RequestInfo|URL,_init?:RequestInit)=>Response.json([{id:"one"}]));
 expect(await studioRead(config,"test-token","orders",f)).toEqual([{id:"one"}]);
 const [url,init]=f.mock.calls[0]!;
 expect(String(url)).toContain("/rest/v1/orders?");
 expect(init?.headers).toMatchObject({Authorization:"Bearer test-token","Accept-Profile":"studio"});
 });
 it("fails closed when disabled or database unavailable",async()=>{
 const f=vi.fn(async()=>new Response(null,{status:403}));
 await expect(studioRead({...config,backendEnabled:false},"test","orders",f)).rejects.toThrow();
 expect(f).not.toHaveBeenCalled();
 await expect(studioRead(config,"test","orders",f)).rejects.toThrow();
 });
 it("submits only non-financial request payload and respects response status",async()=>{
 const f=vi.fn(async(_url:RequestInfo|URL,_init?:RequestInit)=>new Response(null,{status:201}));
 expect(await studioInsert(config,"test","requests",{client_ref:"test"},f)).toBe(true);
 expect(f.mock.calls[0]?.[1]?.headers).toMatchObject({"Content-Profile":"studio",Prefer:"return=minimal"});
 });
});
