import React,{useCallback,useEffect,useRef,useState}from'react';
import{createRoot}from'react-dom/client';
import{ChevronLeft,ChevronRight,Pause,Play,Maximize2,Minimize2,X}from'lucide-react';
import'@fontsource/barlow/500.css';
import'@fontsource/barlow-condensed/600.css';
import'@fontsource/barlow-condensed/700.css';
import{supabase}from'../supabase';
import'./business.css';

// Made for people walking past: one photo and a few big words at a time.
const SAVED='dh-business-feed-2',REFRESH=15*60*1000,HOLD={intro:6000,service:6000,review:7000,contact:9000};
const ALLOWED='dh-business-allowed',allowed=()=>{try{return localStorage.getItem(ALLOWED)==='1'}catch{return false}};
const saved=()=>{try{return JSON.parse(localStorage.getItem(SAVED))}catch{return null}};

function Gate({children}){
 const[state,setState]=useState('checking');
 useEffect(()=>{let live=true,t;const check=async()=>{
  let now='error';
  try{
   if(supabase){
    const{data}=await supabase.auth.getSession();
    if(!data.session)now=navigator.onLine===false?'error':'signin';
    else{const{data:perms,error}=await supabase.rpc('admin_panel_my_permissions');now=error?'error':perms?.length?'ok':'denied'}
   }
  }catch{}
  if(!live)return;
  try{if(now==='ok')localStorage.setItem(ALLOWED,'1');else if(now!=='error')localStorage.removeItem(ALLOWED)}catch{}
  // No internet: a screen that was already allowed carries on with its saved slides. Either way, keep checking.
  setState(now==='error'&&allowed()?'ok':now);
  if(now==='error')t=setTimeout(check,15000);
 };check();return()=>{live=false;clearTimeout(t)}},[]);
 if(state==='ok')return children;
 const text={checking:['Checking access…'],signin:['Admin sign-in needed','Sign in with your admin account, then open this page again.'],denied:['Admins only','Your account doesn’t have admin access.'],error:['Couldn’t check your access','Check the internet. This page will keep trying by itself.']}[state];
 return <main className="bp-message"><h1>{text[0]}</h1>{text[1]&&<p>{text[1]}</p>}{state==='signin'&&<a href="/secretlogin">Sign in</a>}{state==='denied'&&<a href="/">Back to Messenger</a>}{state==='error'&&<button onClick={()=>location.reload()}>Reload</button>}</main>;
}

// Never stretch a photo past what it can take. Big ones fill the screen, smaller ones sit in a frame at a sharp size.
const STRETCH=1.3;
function Photo({src}){
 const[size,setSize]=useState(null),[tries,setTries]=useState(0),[view,setView]=useState([innerWidth,innerHeight]);
 useEffect(()=>{const f=()=>setView([innerWidth,innerHeight]);addEventListener('resize',f);return()=>removeEventListener('resize',f)},[]);
 // A photo that fails to load is asked for again, so a wifi drop doesn't leave a blank slide all day.
 const again=useRef();useEffect(()=>()=>clearTimeout(again.current),[]);
 const upright=view[1]>view[0],fills=size&&Math.max(view[0]/size[0],view[1]/size[1])<=STRETCH;
 return <figure className={!size?'waiting':fills?'fills':upright?'top':'framed'}><img key={tries} src={src} alt="" style={size&&!fills&&!upright?{width:size[0]*STRETCH}:undefined} onLoad={e=>setSize([e.target.naturalWidth,e.target.naturalHeight])} onError={()=>{setSize(null);clearTimeout(again.current);again.current=setTimeout(()=>setTries(n=>n+1),30000)}}/></figure>;
}

function Show(){
 const[feed,setFeed]=useState(saved),[failed,setFailed]=useState(false),[at,setAt]=useState(0),[playing,setPlaying]=useState(true),[full,setFull]=useState(false),[idle,setIdle]=useState(false);
 const load=useCallback(async()=>{try{const r=await fetch('/api/business?v=2');if(!r.ok)throw 0;const d=await r.json();if(!d.slides?.length)throw 0;setFeed(d);setFailed(false);try{localStorage.setItem(SAVED,JSON.stringify(d))}catch{}}catch{setFailed(true)}},[]);
 useEffect(()=>{load();const t=setInterval(load,REFRESH);addEventListener('online',load);return()=>{clearInterval(t);removeEventListener('online',load)}},[load]);
 // Nothing to show yet, so try again sooner than the usual refresh.
 useEffect(()=>{if(!failed||feed)return;const t=setInterval(load,15000);return()=>clearInterval(t)},[failed,feed,load]);
 const slides=feed?[...feed.slides,{kind:'contact',title:'Planning an event?',line:feed.freeQuotes?'Scan for a free quote':'Scan to get in touch'}]:[];
 const n=slides.length,i=n?at%n:0,hold=n?HOLD[slides[i].kind]:0;
 const go=useCallback(d=>setAt(x=>n?(x%n+d+n)%n:0),[n]);
 useEffect(()=>{if(!playing||n<2)return;const t=setTimeout(()=>go(1),hold);return()=>clearTimeout(t)},[playing,i,n,hold,go]);
 const toggleFull=useCallback(()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{})},[]);
 useEffect(()=>{const f=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',f);return()=>document.removeEventListener('fullscreenchange',f)},[]);
 useEffect(()=>{const k=e=>{if(e.target.closest?.('button,a')&&e.key===' ')return;if(e.key==='ArrowRight')go(1);else if(e.key==='ArrowLeft')go(-1);else if(e.key===' '){e.preventDefault();setPlaying(p=>!p)}else if(e.key==='f')toggleFull()};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k)},[go,toggleFull]);
 // Controls stay hidden until someone touches the screen or moves the mouse.
 useEffect(()=>{let t;const wake=()=>{setIdle(false);clearTimeout(t);t=setTimeout(()=>setIdle(true),3000)};wake();const ev=['pointermove','pointerdown','keydown'];ev.forEach(e=>window.addEventListener(e,wake));return()=>{clearTimeout(t);ev.forEach(e=>window.removeEventListener(e,wake))}},[]);
 // Stop a TV or tablet going to sleep while this is showing.
 useEffect(()=>{let lock;const ask=async()=>{if(document.visibilityState==='visible')try{lock=await navigator.wakeLock?.request('screen')}catch{}};ask();document.addEventListener('visibilitychange',ask);return()=>{document.removeEventListener('visibilitychange',ask);lock?.release().catch(()=>{})}},[]);
 const touch=useRef(null);
 if(!n)return <main className="bp-message"><h1>{failed?'Couldn’t load the website':'Loading…'}</h1>{failed&&<><p>The page will keep trying by itself.</p><button onClick={load}>Try again</button></>}</main>;
 return <main className={'bp'+(idle?' idle':'')} onTouchStart={e=>{touch.current=e.touches[0].clientX}} onTouchEnd={e=>{const d=e.changedTouches[0].clientX-(touch.current??0);if(Math.abs(d)>60)go(d<0?1:-1)}}>
  {/* Every slide stays loaded, so changes are instant with no blank gap. */}
  {slides.map((s,x)=><article key={s.kind+s.title} className={s.kind+(x===i?' on':'')} aria-hidden={x!==i}>
   {s.image&&<Photo key={s.image} src={s.image}/>}
   <div className="bp-text"><h1>{s.title}</h1><p>{s.line}</p>{s.kind==='contact'&&feed.phone&&<strong>{feed.phone}</strong>}</div>
   {s.kind==='contact'&&<img className="bp-qr" src="/business-qr.svg" alt="QR code for the D.H Entertainment contact page"/>}
  </article>)}
  <footer>{feed.logo&&<img src={feed.logo} alt=""/>}<b>D.H Entertainment</b>{feed.phone&&slides[i].kind!=='contact'&&<a href={'tel:'+feed.phone.replace(/ /g,'')}>{feed.phone}</a>}</footer>
  <div className="bp-progress"><span key={i+String(playing)} style={playing?{animationDuration:hold+'ms'}:{animation:'none'}}/></div>
  <div className="bp-controls"><button aria-label="Previous" onClick={()=>go(-1)}><ChevronLeft/></button><button aria-label={playing?'Pause':'Play'} onClick={()=>setPlaying(!playing)}>{playing?<Pause/>:<Play/>}</button><button aria-label="Next" onClick={()=>go(1)}><ChevronRight/></button><span>{i+1} of {n}</span>
   {document.fullscreenEnabled&&<button aria-label={full?'Leave full screen':'Full screen'} onClick={toggleFull}>{full?<Minimize2/>:<Maximize2/>}</button>}<a href="/admin" aria-label="Back to admin"><X/></a></div>
 </main>;
}
createRoot(document.getElementById('root')).render(<Gate><Show/></Gate>);
