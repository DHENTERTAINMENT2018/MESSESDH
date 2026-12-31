import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState}from'react';
import{createRoot}from'react-dom/client';
import{ChevronLeft,ChevronRight,Pause,Play,Maximize2,Minimize2,X}from'lucide-react';
import'@fontsource/barlow/400.css';
import'@fontsource/barlow/500.css';
import'@fontsource/barlow-condensed/600.css';
import{supabase}from'../supabase';
import'./business.css';

const SAVED='dh-business-feed',REFRESH=15*60*1000;
const saved=()=>{try{return JSON.parse(localStorage.getItem(SAVED))}catch{return null}};
// Longer slides stay up longer, so there is time to read them.
const holdFor=s=>Math.min(18000,Math.max(8000,5000+(s.heading+s.lines.join(' ')).split(/\s+/).length*260));

// One website section can hold a lot of text. Split it so nothing is ever cut off on screen.
function toSlides(feed){
 return feed.pages.flatMap((page,p)=>page.slides.flatMap(s=>{
  const groups=[[]];let size=0;
  for(const line of s.lines){if(groups.at(-1).length&&(size+line.length>340||groups.at(-1).length>=6)){groups.push([]);size=0}groups.at(-1).push(line);size+=line.length}
  return groups.map((lines,i)=>({page:p,title:page.title,heading:s.heading,lines,image:s.images.length?s.images[i%s.images.length]:null,extra:i===0?s.images.slice(1,5):[]}));
 }));
}

function Gate({children}){
 const[state,setState]=useState('checking');
 useEffect(()=>{let live=true;(async()=>{
  if(!supabase)return setState('error');
  const{data}=await supabase.auth.getSession();if(!live)return;
  if(!data.session)return setState('signin');
  const{data:perms,error}=await supabase.rpc('admin_panel_my_permissions');if(!live)return;
  setState(error?'error':perms?.length?'ok':'denied');
 })();return()=>{live=false}},[]);
 if(state==='ok')return children;
 const text={checking:['Checking access…'],signin:['Admin sign-in needed','Sign in with your admin account, then open this page again.'],denied:['Admins only','Your account doesn’t have admin access.'],error:['Couldn’t check your access','Check your connection and reload the page.']}[state];
 return <main className="bp-message"><h1>{text[0]}</h1>{text[1]&&<p>{text[1]}</p>}{state==='signin'&&<a href="/secretlogin">Sign in</a>}{state==='denied'&&<a href="/">Back to Messenger</a>}{state==='error'&&<button onClick={()=>location.reload()}>Reload</button>}</main>;
}

function Show(){
 const[feed,setFeed]=useState(saved),[failed,setFailed]=useState(false),[at,setAt]=useState(0),[playing,setPlaying]=useState(true),[full,setFull]=useState(false),[idle,setIdle]=useState(false),[broken,setBroken]=useState({});
 const load=useCallback(async()=>{try{const r=await fetch('/api/business');if(!r.ok)throw 0;const d=await r.json();if(!d.pages?.length)throw 0;setFeed(d);setFailed(false);try{localStorage.setItem(SAVED,JSON.stringify(d))}catch{}}catch{setFailed(true)}},[]);
 useEffect(()=>{load();const t=setInterval(load,REFRESH);return()=>clearInterval(t)},[load]);
 const slides=useMemo(()=>feed?toSlides(feed):[],[feed]);
 const n=slides.length,i=n?at%n:0,slide=slides[i];
 const go=useCallback(d=>setAt(x=>n?(x%n+d+n)%n:0),[n]);
 const hold=slide?holdFor(slide):0;
 useEffect(()=>{if(!playing||n<2)return;const t=setTimeout(()=>go(1),hold);return()=>clearTimeout(t)},[playing,i,n,hold,go]);
 useEffect(()=>{const next=slides[(i+1)%n];if(next?.image)new Image().src=next.image},[i,n,slides]);
 const toggleFull=useCallback(()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{})},[]);
 useEffect(()=>{const f=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',f);return()=>document.removeEventListener('fullscreenchange',f)},[]);
 useEffect(()=>{const k=e=>{if(e.target.closest?.('button,a')&&e.key===' ')return;if(e.key==='ArrowRight')go(1);else if(e.key==='ArrowLeft')go(-1);else if(e.key===' '){e.preventDefault();setPlaying(p=>!p)}else if(e.key==='f')toggleFull()};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k)},[go,toggleFull]);
 // Controls fade out when nobody is touching the screen.
 useEffect(()=>{let t;const wake=()=>{setIdle(false);clearTimeout(t);t=setTimeout(()=>setIdle(true),4000)};wake();const ev=['pointermove','pointerdown','keydown'];ev.forEach(e=>window.addEventListener(e,wake));return()=>{clearTimeout(t);ev.forEach(e=>window.removeEventListener(e,wake))}},[]);
 // Stop a TV or tablet going to sleep while this is showing.
 useEffect(()=>{let lock;const ask=async()=>{if(document.visibilityState==='visible')try{lock=await navigator.wakeLock?.request('screen')}catch{}};ask();document.addEventListener('visibilitychange',ask);return()=>{document.removeEventListener('visibilitychange',ask);lock?.release().catch(()=>{})}},[]);
 const touch=useRef(null),words=useRef(null);
 // Shrink the text a little when a slide has too much to fit, so nobody has to scroll a TV.
 useLayoutEffect(()=>{const fit=()=>{const el=words.current;if(!el)return;let f=1;el.style.setProperty('--fit',f);while(f>.55&&el.scrollHeight>el.clientHeight+1){f-=.05;el.style.setProperty('--fit',f)}};fit();document.fonts?.ready.then(fit);window.addEventListener('resize',fit);return()=>window.removeEventListener('resize',fit)},[slide,broken]);
 if(!slide)return <main className="bp-message"><h1>{failed?'Couldn’t load the website':'Loading…'}</h1>{failed&&<><p>The page will keep trying by itself.</p><button onClick={load}>Try again</button></>}</main>;
 const image=slide.image&&!broken[slide.image]?slide.image:null;
 const extra=slide.extra.filter(x=>!broken[x]);
 const bad=src=>setBroken(b=>({...b,[src]:true}));
 return <main className={'bp'+(idle&&playing?' idle':'')} onTouchStart={e=>{touch.current=e.touches[0].clientX}} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-(touch.current??0);if(Math.abs(d)>60)go(d<0?1:-1)}}>
  <header>{feed.logo&&!broken[feed.logo]?<img src={feed.logo} alt="D.H Entertainment" onError={()=>bad(feed.logo)}/>:<b>D.H Entertainment</b>}
   <nav aria-label="Pages">{feed.pages.map((p,x)=><button key={p.path} aria-current={x===slide.page?'page':undefined} onClick={()=>setAt(slides.findIndex(s=>s.page===x))}>{p.title}</button>)}</nav></header>
  <article key={i} className={image?'':'no-image'} aria-live={playing?'off':'polite'}>
   {image&&<figure><img src={image} alt="" onError={()=>bad(image)}/></figure>}
   <div className="bp-text" ref={words}><h1>{slide.heading}</h1>
    {slide.lines.length>2&&slide.lines.every(l=>l.length<90)?<ul>{slide.lines.map(l=><li key={l}>{l}</li>)}</ul>:slide.lines.map(l=><p key={l}>{l}</p>)}
    {extra.length>0&&<div className="bp-extra">{extra.map(x=><img key={x} src={x} alt="" onError={()=>bad(x)}/>)}</div>}
   </div>
  </article>
  <footer>
   <div className="bp-progress"><span key={i+String(playing)} style={playing?{animationDuration:hold+'ms'}:{animation:'none'}}/></div>
   <div className="bp-controls"><button aria-label="Previous" onClick={()=>go(-1)}><ChevronLeft/></button><button aria-label={playing?'Pause':'Play'} onClick={()=>setPlaying(!playing)}>{playing?<Pause/>:<Play/>}</button><button aria-label="Next" onClick={()=>go(1)}><ChevronRight/></button><span>{i+1} of {n}</span>
    {document.fullscreenEnabled&&<button aria-label={full?'Leave full screen':'Full screen'} onClick={toggleFull}>{full?<Minimize2/>:<Maximize2/>}</button>}<a href="/admin" aria-label="Back to admin"><X/></a></div>
  </footer>
 </main>;
}
createRoot(document.getElementById('root')).render(<Gate><Show/></Gate>);
