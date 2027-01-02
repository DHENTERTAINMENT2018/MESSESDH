// Reads the public D.H Entertainment website and boils it down to a few quick slides for /admin/businesspage.
// Only public website content is used, so this needs no sign-in. Results are cached for 15 minutes.
import{ORIGIN,TTL,UA,own,isPicture}from'./_odoo.js';
const PAGES=['/','/our-services','/pricing','/about-us','/contactus'],MAX_POSTS=5;

// What the business does, in words short enough to read while walking past.
// A slide only shows while the website still mentions that service (says). photo picks its picture by
// file name, heading or the text beside it; if that picture is ever removed, an unused one is taken.
const SERVICES=[
 {says:/\bPA systems?\b/i,title:'PA & sound hire',line:'Small gatherings to big productions',photo:/IMG_7841|services we offer|PA system/i},
 {says:/two-way radio/i,title:'Two-way radio hire',line:'Keep your whole team connected',photo:/two-way radio/i},
 {says:/\blighting\b/i,title:'Event lighting',line:'Set the scene for your event',photo:/concert|lighting/i},
 {says:/clear-?com/i,title:'Clear-Com headsets',line:'Hands-free crew comms for shows and theatre',photo:/clear-?com/i},
 {says:/equipment/i,title:'Event equipment hire',line:'We’ll look to match comparable quotes',lineSays:/match comparable quotes/i,photo:/sound engineer|equipment/i},
];
const WORDS=[['Sound',/\bsound\b/i],['Lighting',/\blighting\b/i],['Staging',/\bstaging\b/i],['Radios',/\bradios?\b/i],['Power',/\bpower\b/i]];

const clean=s=>s.replace(/&nbsp;|\u00a0/g,' ').replace(/&amp;/g,'&').replace(/&#0?39;|&rsquo;|&lsquo;/g,'’').replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#(\d+);/g,(_,n)=>{try{return String.fromCodePoint(+n)}catch{return''}}).replace(/[\u200b\ufeff]/g,'').replace(/\s+/g,' ').trim();
const attr=v=>clean(v||'').replace(/’/g,"'");

// Odoo puts shrunken copies on its pages and notes the full-size upload beside them. Use the full-size one,
// except for access_token pictures: their originals are private and come back as a tiny placeholder.
function picture(el,base){
 const style=/background-image:\s*url\(["']?(.*?)["']?\)/i.exec(attr(el.getAttribute('style')))?.[1];
 const shown=el.tagName==='img'?attr(el.getAttribute('src')):style;if(!shown)return null;
 const big=attr(el.getAttribute('data-original-src'));
 const u=own(big&&!shown.includes('access_token')?big:shown,base);
 if(!u||!isPicture(u.pathname)||/_default_image/.test(u.pathname))return null;
 return{src:'/api/business-image?src='+encodeURIComponent(u.pathname+u.search),file:decodeURIComponent(u.pathname.split('/').pop()),heading:'',beside:''};
}

async function get(url){const r=await fetch(url,{headers:UA,signal:AbortSignal.timeout(12000),cf:{cacheTtl:TTL,cacheEverything:true}});if(!r.ok||!own(r.url||url))throw new Error(url+' returned '+r.status);return r}

async function readPage(url){
 const res=await get(url);
 const page={logo:null,title:'',lines:[],pictures:[]};
 let text='',level=0,skip=0,main=0,heading='',waiting=null;
 const flush=()=>{const t=clean(text);text='';if(!t)return;if(level){heading=t;if(level===1&&!page.title)page.title=t}if(waiting&&t.length>2){waiting.beside=t;waiting=null}page.lines.push(t)};
 const closing=(el,fn)=>{try{el.onEndTag(fn);return true}catch{return false}};
 const hide=el=>{if(closing(el,()=>{text='';skip--}))skip++};
 await new HTMLRewriter()
  .on('header img',{element(el){page.logo||=picture(el,url)?.src}})
  .on('main',{element(el){main++;closing(el,()=>{flush();main--})},text(t){if(!skip)text+=t.text}})
  .on('main script, main style, main form, main noscript, main nav, main button, main a.btn',{element:hide})
  .on('main section',{element(el){flush();heading='';waiting=null;closing(el,flush)}})
  .on('main h1, main h2, main h3',{element(el){flush();level=Number(el.tagName[1]);closing(el,()=>{flush();level=0})}})
  // One handler per element: a second onEndTag on the same element would replace the first.
  // Notice boxes (closures, holidays) are left out on purpose.
  .on('main div, main p, main li, main blockquote, main h4, main h5, main h6, main td',{element(el){flush();if(/(^| )(s_alert|modal|css_editable_mode_hidden)( |$)/.test(el.getAttribute('class')||''))hide(el);else closing(el,flush)}})
  .on('main img, main [style*="background-image"]',{element(el){if(skip)return;const p=picture(el,url);if(p&&!page.pictures.some(x=>x.src===p.src)){p.heading=heading;page.pictures.push(p);waiting=p}}})
  .transform(res).arrayBuffer();
 return page;
}

async function build(){
 let posts=[];
 try{const xml=await(await get(ORIGIN+'/sitemap.xml')).text();posts=[...xml.matchAll(/<loc>\s*(.*?)\s*<\/loc>/g)].map(m=>own(m[1])?.pathname).filter(p=>/^\/blog\/[^/]+\/[^/]+$/.test(p||'')&&!/\/feed$/.test(p)).slice(0,MAX_POSTS)}catch{}
 const[home,...rest]=await Promise.all([...PAGES,...posts].map(p=>readPage(ORIGIN+p).catch(e=>{if(p==='/')throw e;return null})));
 const pages=[home,...rest.filter(Boolean)],lines=pages.flatMap(p=>p.lines),all=lines.join('\n');
 const pictures=[...new Map(pages.flatMap(p=>p.pictures).map(p=>[p.src,p])).values()],used=new Set();
 // Best match first: file name, then the text right beside it, then its heading.
 const take=re=>{const free=pictures.filter(p=>!used.has(p.src));const hit=re&&(free.find(p=>re.test(p.file))||free.find(p=>re.test(p.beside))||free.find(p=>re.test(p.heading)));if(hit)used.add(hit.src);return hit?.src||null};
 const slides=[{kind:'intro',title:home.title||'Event services, done right.',line:WORDS.filter(([,re])=>re.test(all)).map(([w],i)=>i?w.toLowerCase():w).join(', ').replace(/, (\w+)$/,' and $1'),image:home.pictures[0]?.src||null}];
 if(slides[0].image)used.add(slides[0].image);
 for(const s of SERVICES)if(s.says.test(all))slides.push({kind:'service',title:s.title,line:!s.lineSays||s.lineSays.test(all)?s.line:'',image:take(s.photo)});
 // Customer quotes are shown word for word, first sentence only.
 const review=lines.map(l=>/^["“](.{20,}?[.!])(\s|["”]|$)/.exec(l)?.[1]).find(l=>l&&l.length<110);
 if(review)slides.push({kind:'review',title:'“'+review+'”',line:'Customer review',image:take(/outdoor event|festival/i)});
 for(const s of slides)s.image||=take(/./);
 const phone=/(?:\+44\s?|\b0)(7\d{3})\s?(\d{3})\s?(\d{3})\b/.exec(all);
 return{updated:new Date().toISOString(),logo:home.logo||null,phone:phone?'0'+phone[1]+' '+phone[2]+phone[3]:null,freeQuotes:/free quotes?/i.test(all),slides};
}

const reply=(status,body,cache)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':cache,'x-content-type-options':'nosniff'}});
export async function onRequestGet({request,waitUntil}){
 const cache=caches.default,key=new Request(new URL('/api/business?v=2',request.url));
 const hit=await cache.match(key);if(hit)return hit;
 try{const res=reply(200,await build(),'public, max-age='+TTL);waitUntil(cache.put(key,res.clone()));return res}
 catch(e){console.error('business feed failed',e?.message);return reply(502,{error:'Could not read the website right now.'},'no-store')}
}
