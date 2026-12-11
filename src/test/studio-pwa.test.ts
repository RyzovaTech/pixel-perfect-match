import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const read=(file:string)=>readFileSync(resolve(process.cwd(),'public',file),'utf8');
describe('Studio PWA privacy contract',()=>{
 it('has a standalone manifest with local icons and a root start URL',()=>{
  const manifest=JSON.parse(read('manifest.webmanifest'));
  expect(manifest.display).toBe('standalone');expect(manifest.start_url).toBe('/');
  for(const icon of manifest.icons){expect(icon.src.startsWith('/')).toBe(true);expect(read(icon.src.slice(1))).toContain('<svg');}
 });
 it('keeps the offline fallback separate from customer data',()=>{
  const worker=read('studio-sw.js');
  expect(worker).toContain("const OFFLINE='/studio-offline.html'");
  expect(worker).toContain("credentials:'omit'");
  expect(worker).not.toContain('cache.put(');
  expect(worker).toContain("url.pathname.startsWith('/seller/')");
  expect(read('studio-offline.html')).toContain('No payment, engineering job or delivery can run offline');
 });
});
