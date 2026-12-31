// Reads the public D.H Entertainment website and returns it as slides for /admin/businesspage.
// Only public website content is used, so this needs no sign-in. Results are cached for 15 minutes.
import{ORIGIN,TTL,UA,own,isPicture}from'./_odoo.js';
const MAX_PAGES=30,MAX_SLIDES_PER_PAGE=12;
const SKIP=/^\/(fr|web|my|shop\/(cart|checkout|payment|wishlist|compare)|website|portal|mail|calendar|forum|slides|survey|privacy|terms|cookie-policy|contactus-thank-you|report|jobs\/apply|sitemap|robots|profile|livechat|im_livechat|discuss|odoo)(\/|$|\.)|^\/blog(\/[^/]+)?$|\/(page|tag|feed|author)(\/|$)|\.(xml|pdf|txt)$/i;
const clean=s=>s.replace(/&nbsp;|\u00a0/g,' ').replace(/&amp;/g,'&').replace(/&#0?39;|&rsquo;|&lsquo;/g,'’').replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&pound;/g,'£').replace(/&ndash;/g,'–').replace(/&mdash;/g,'—').replace(/&hellip;/g,'…').replace(/&#(\d+);/g,(_,n)=>{try{return String.fromCodePoint(+n)}catch{return''}}).replace(/[\u200b\ufeff]/g,'').replace(/\s+/g,' ').trim();
const attr=v=>clean(v||'').replace(/’/g,"'");
const image=(src,base)=>{const u=src&&own(attr(src),base);return u&&isPicture(u.pathname)&&!/_default_image/.test(u.pathname)?'/api/business-image?src='+encodeURIComponent(u.pathname+u.search):null};
const background=el=>/background-image:\s*url\(["']?(.*?)["']?\)/i.exec(attr(el.getAttribute('style')))?.[1];

async function get(url){const r=await fetch(url,{headers:UA,signal:AbortSignal.timeout(12000),cf:{cacheTtl:TTL,cacheEverything:true}});if(!r.ok||!own(r.url||url))throw new Error(url+' returned '+r.status);return r}

async function readPage(url){
 const res=await get(url);
 if(!/text\/html/.test(res.headers.get('content-type')||''))return null;
 const page={url,title:'',description:'',logo:null,links:[],slides:[]};
 let slide=null,text='',heading=0,skip=0,main=0;
 const fresh=()=>{slide={heading:'',lines:[],images:[]};page.slides.push(slide)};
 // Called at the edge of every block, so text is kept whether it sits in a paragraph or loose in a box.
 const flush=()=>{const t=clean(text);text='';if(!t||!slide)return;if(heading&&!slide.heading)slide.heading=t;else if(t!==slide.heading&&!slide.lines.includes(t))slide.lines.push(t)};
 const addImage=src=>{const i=image(src,url);if(i&&slide&&!slide.images.includes(i))slide.images.push(i)};
 const closing=(el,fn)=>{try{el.onEndTag(fn);return true}catch{return false}};
 await new HTMLRewriter()
  .on('head > title',{text(t){page.title+=t.text}})
  .on('meta[name="description"]',{element(el){page.description=clean(el.getAttribute('content')||'')}})
  .on('header img',{element(el){if(!page.logo)page.logo=image(el.getAttribute('src'),url)}})
  .on('a[href]',{element(el){const u=own(attr(el.getAttribute('href')),url);if(u&&el.getAttribute('href')!=='')page.links.push(u.pathname)}})
  .on('main',{element(el){main++;fresh();closing(el,()=>{flush();main--})},text(t){if(!skip)text+=t.text}})
  .on('main script, main style, main form, main noscript, main nav, main button, main a.btn, main ol.breadcrumb',{element(el){if(closing(el,()=>{skip--}))skip++}})
  .on('main section',{element(el){flush();if(el.getAttribute('id')==='o_wblog_post_footer'){if(closing(el,()=>{text='';skip--}))skip++;return}fresh();closing(el,flush)}})
  .on('main h1, main h2, main h3, main h4',{element(el){flush();heading++;closing(el,()=>{flush();heading--})}})
  // One handler per element: a second onEndTag on the same element would replace the first.
  // A notice box gets a slide of its own, then the section it was in carries on.
  .on('main div, main p, main li, main blockquote, main h5, main h6, main td, main article',{element(el){
   flush();const cls=' '+(el.getAttribute('class')||'')+' ';
   if(/ (modal|css_editable_mode_hidden) /.test(cls)||el.getAttribute('id')==='o_wblog_post_info'){if(closing(el,()=>{text='';skip--}))skip++;return}
   if(/ s_alert /.test(cls)){const outer=slide;fresh();slide.notice=true;closing(el,()=>{flush();slide=outer});return}
   closing(el,flush);
  }})
  .on('main [style*="background-image"]',{element(el){if(!skip)addImage(background(el))}})
  .on('main img',{element(el){if(!skip)addImage(el.getAttribute('data-src')||el.getAttribute('src'))}})
  .transform(res).arrayBuffer();
 page.title=clean(page.title).split(/\s[|]\s/)[0];
 return page;
}

async function build(){
 const home=await readPage(ORIGIN+'/');
 let listed=[];
 try{const xml=await(await get(ORIGIN+'/sitemap.xml')).text();listed=[...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map(m=>own(m[1].replace(/&amp;/g,'&'))?.pathname).filter(Boolean)}catch{}
 // Menu order first, then anything else the sitemap lists.
 const paths=[...new Set([...home.links,...listed].map(p=>p.replace(/\/$/,'')||'/'))].filter(p=>p!=='/'&&p!=='/home'&&!SKIP.test(p)).slice(0,MAX_PAGES-1);
 const rest=await Promise.all(paths.map(p=>readPage(ORIGIN+p).catch(()=>null)));
 const seen=new Set(),pages=[];
 for(const p of[home,...rest]){
  if(!p)continue;
  const slides=[],name=p===home?'D.H Entertainment':p.title;
  for(const s of p.slides)s.lines=s.lines.filter(l=>l.length>2&&l!==home.title);
  // Pictures on their own belong with the words next to them.
  p.slides.forEach((s,i)=>{if(s.heading||s.lines.length||!s.images.length)return;const near=[p.slides[i-1],p.slides[i+1]].find(x=>x&&!x.notice&&!x.images.length&&(x.heading||x.lines.length));if(near){near.images=s.images;s.images=[]}});
  for(const s of p.slides){
   const lines=s.lines;
   if(s.notice&&!s.heading){s.heading='Please note';if(lines[0])lines[0]=lines[0].replace(/^please note:\s*/i,'')}
   if(!s.heading&&lines.length)s.heading=lines[0].length<=90?lines.shift():name;
   if(!s.heading&&!s.images.length)continue;
   if(!lines.length&&!s.images.length)continue;
   const key=s.heading+'|'+lines.join('|')+'|'+(lines.length?'':s.images.join());
   if(seen.has(key))continue;seen.add(key);
   slides.push({heading:s.heading||name,lines,images:s.images.slice(0,8)});
   if(slides.length>=MAX_SLIDES_PER_PAGE)break;
  }
  if(slides.length)pages.push({title:p===home?'Home':p.title,path:new URL(p.url).pathname,slides});
 }
 if(!pages.length)throw new Error('No content found on the website');
 return{source:ORIGIN,updated:new Date().toISOString(),name:home.title,description:home.description,logo:home.logo,pages};
}

const reply=(status,body,cache)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':cache,'x-content-type-options':'nosniff'}});
export async function onRequestGet({request,waitUntil}){
 const cache=caches.default,key=new Request(new URL('/api/business',request.url));
 const hit=await cache.match(key);if(hit)return hit;
 try{const res=reply(200,await build(),'public, max-age='+TTL);waitUntil(cache.put(key,res.clone()));return res}
 catch(e){console.error('business feed failed',e?.message);return reply(502,{error:'Could not read the website right now.'},'no-store')}
}
