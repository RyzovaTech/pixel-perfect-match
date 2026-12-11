/** Keep the current Lovable-compatible SSR behavior; no new public API routes. */
export function secureStudioResponse(request:Request,response:Response):Response{
 const headers=new Headers(response.headers);
 headers.set('Referrer-Policy','no-referrer');
 headers.set('X-Content-Type-Options','nosniff');
 headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 const path=new URL(request.url).pathname;
 const privateSeller=path==='/seller'||path.startsWith('/seller/');
 if(privateSeller)headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
 const type=headers.get('Content-Type')??'';
 if(privateSeller||type.includes('text/html')||path.startsWith('/api/')||path.startsWith('/_server')||request.method!=='GET'){
  headers.set('Cache-Control','private, no-store');
 }
 if(response.status===0 || response.status===101)return response;
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
