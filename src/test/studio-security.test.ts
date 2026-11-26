import {describe,it,expect} from 'vitest';
import {secureStudioResponse} from '@/lib/studio/response-security';
describe('Studio response privacy',()=>{
 it('disallows caching workspace HTML and sensitive API responses',()=>{
  for(const [path,type] of [['/projects/id','text/html'],['/api/order','application/json']]){
   const response=secureStudioResponse(new Request('https://studio.example'+path),new Response('test',{headers:{'Content-Type':type??'text/plain','Cache-Control':'public, max-age=600'}}));
   expect(response.headers.get('Cache-Control')).toBe('private, no-store');
   expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
   expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  }
 });
 it('preserves public immutable assets and status',()=>{
  const response=secureStudioResponse(new Request('https://studio.example/assets/app.js'),new Response('js',{status:200,headers:{'Content-Type':'application/javascript','Cache-Control':'public, max-age=31536000, immutable'}}));
  expect(response.headers.get('Cache-Control')).toContain('immutable');expect(response.status).toBe(200);
 });
});
