// Serves pictures from the public website through this domain, because the site's security policy only allows its own images.
import{UA,own,isPicture}from'./_odoo.js';
export async function onRequestGet({request}){
 const src=new URL(request.url).searchParams.get('src')||'';
 const url=src.startsWith('/')&&!src.startsWith('//')?own(src):null;
 if(!url||!isPicture(url.pathname))return new Response('Not found',{status:404});
 const res=await fetch(url,{headers:UA,signal:AbortSignal.timeout(12000),cf:{cacheTtl:86400,cacheEverything:true}}).catch(()=>null);
 const type=res?.headers.get('content-type')||'';
 if(!res?.ok||res.url&&!own(res.url)||!type.startsWith('image/'))return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});
 return new Response(res.body,{headers:{'content-type':type,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; sandbox"}});
}
