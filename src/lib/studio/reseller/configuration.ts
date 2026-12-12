/** ST2.3: no customer price or payment authority. All values are draft estimates. */
import { estimateBusinessWebsite, type QuoteInput } from "./wholesale";
export const PACKAGE_IDS = ["landing-page","business-website","ecommerce","web-app","mobile-app","custom"] as const;
export type PackageId = typeof PACKAGE_IDS[number];
export const PACKAGES: Readonly<Record<PackageId,string>> = {
 "landing-page":"Landing Page","business-website":"Business Website","ecommerce":"E-commerce Website",
 "web-app":"Web Application","mobile-app":"Mobile Application","custom":"Custom Engineering"
};
export function parseConfiguration(fields: URLSearchParams) {
 const allowed = ["package","extraPage","authentication","database","minorRevision","hosting","maintenance","retail","reference","brief","action"];
 for (const key of fields.keys()) if(!allowed.includes(key)||fields.getAll(key).length!==1) throw new Error("Invalid form field");
 const pkg=fields.get("package")??"business-website";
 if(!PACKAGE_IDS.includes(pkg as PackageId)) throw new Error("Invalid package");
 function count(key:string,max:number) {
  const raw=fields.get(key)??"0";
  if(!/^\d{1,2}$/.test(raw)||Number(raw)>max) throw new Error("Invalid quantity");
  return Number(raw);
 }
 const addons={extraPage:count("extraPage",10),authentication:count("authentication",1),database:count("database",1),minorRevision:count("minorRevision",10)};
 const recurring: NonNullable<QuoteInput["recurring"]> = [];
 if(count("hosting",1)) recurring.push("hosting");
 if(count("maintenance",1)) recurring.push("maintenance");
 const rawRetail=fields.get("retail")??"";
 if(rawRetail&&!/^\d{1,7}(\.\d{1,2})?$/.test(rawRetail)) throw new Error("Invalid retail price");
 const parts=rawRetail.split(".");
 const retailCents=rawRetail?Number(parts[0])*100+Number((parts[1]??"").padEnd(2,"0")):null;
 const estimate=pkg==="business-website"?estimateBusinessWebsite({addons,recurring}):null;
 return {packageId:pkg as PackageId,addons,recurring,retailCents,estimate,
 marginCents:estimate&&retailCents!==null?retailCents-estimate.totalCents:null};
}
export function requestPayload(fields:URLSearchParams){
 const v=parseConfiguration(fields);
 const client_ref=(fields.get("reference")??"").trim();
 const brief=(fields.get("brief")??"").trim();
 if(!client_ref||client_ref.length>100||brief.length<20||brief.length>2000)throw new Error("Invalid request reference or scope");
 return {client_ref,brief,package_id:v.packageId,extra_pages:v.addons.extraPage,
 authentication:!!v.addons.authentication,database_module:!!v.addons.database,extra_revisions:v.addons.minorRevision,
 hosting:v.recurring.includes("hosting"),maintenance:v.recurring.includes("maintenance")};
}
