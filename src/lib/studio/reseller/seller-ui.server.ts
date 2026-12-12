import {PACKAGES,parseConfiguration} from "./configuration";
import {ACADEMY} from "./academy";
import {SALES_RESOURCES} from "./sales-resources";
export const escapeText=(value:string)=>value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]??""));
export function sellerNav(active:string,backend=false,delivery=false){
 const pages=[["/seller","Overview"],["/seller/configure","Configure"],...(backend?[["/seller/orders","Orders & projects"]]:[]),...(backend&&delivery?[["/seller/delivery","Delivery"]]:[]),["/seller/academy","Academy"]];
 return `<nav class="workspace-nav" aria-label="Seller workspace">${pages.map(([href,label])=>`<a href="${href}"${href===active?' aria-current="page"':""}>${label}</a>`).join("")}<form action="/seller/logout" method="post"><button class="secondary">Sign out</button></form></nav>`;
}
export function describeOrder(row:Record<string,unknown>){
 if(row["hold"]===true)return {label:"On hold",next:"Contact Ryzova for reconciliation before continuing."};
 switch(row["status"]){
 case "awaiting-advance":return {label:"Awaiting advance",next:"Review the approved invoice and agreed payment instructions."};
 case "development":return {label:"In development",next:"Review milestones and the latest preview when available."};
 case "qa":return {label:"Quality review",next:"Review the current preview and confirm agreed scope."};
 case "awaiting-final":return {label:"Awaiting final payment",next:"Review the final invoice; release requires verified settlement."};
 case "handoff-ready":return {label:"Ready for handoff",next:"Wait for authorized source release."};
 case "delivered":return {label:"Delivered",next:"Review available delivery records and agreed support coverage."};
 case "cancelled":return {label:"Cancelled",next:"Contact Ryzova if reconciliation is outstanding."};
 default:return {label:"Status unavailable",next:"Contact Ryzova for confirmation."};
 }
}
export function packageLabel(id:unknown){return typeof id==="string"&&Object.hasOwn(PACKAGES,id)?PACKAGES[id as keyof typeof PACKAGES]:"Custom / unspecified";}
export function findAcademy(query:string){
 const q=query.trim().slice(0,100).toLowerCase();
 const topics=ACADEMY.map(t=>({title:t.title,entries:t.entries.filter(e=>!q||[t.title,e.q,e.a].some(v=>v.toLowerCase().includes(q)))})).filter(t=>t.entries.length);
 const resources=SALES_RESOURCES.filter(r=>!q||[r.title,r.body].some(v=>v.toLowerCase().includes(q)));
 return {topics,resources,count:topics.reduce((n,t)=>n+t.entries.length,0)};
}
/** Configuration only: never carry retail price, client identity, brief or claimed price in a link. */
export function scopePrefill(v:ReturnType<typeof parseConfiguration>){
 const p=new URLSearchParams({package:v.packageId,extraPage:String(v.addons.extraPage),authentication:String(v.addons.authentication),database:String(v.addons.database),minorRevision:String(v.addons.minorRevision),hosting:v.recurring.includes("hosting")?"1":"0",maintenance:v.recurring.includes("maintenance")?"1":"0"});
 return p;
}
export function parseScopePrefill(p:URLSearchParams){
 const keys=["package","extraPage","authentication","database","minorRevision","hosting","maintenance"];
 try{if([...p.keys()].some(k=>!keys.includes(k)))throw new Error("Invalid prefill");return parseConfiguration(p);}catch{return parseConfiguration(new URLSearchParams());}
}
