import React,{useEffect,useRef,useState}from'react';
import'./eastereggs.css';

// Harmless, browser-only easter eggs. Nothing here talks to Supabase or changes any data.
// Only mounted inside the unlocked admin console (Admin.jsx), never on the public site.
const KONAMI=['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
const typing=e=>{const t=e.target;return t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))};

const HACK_LINES=['Connecting to mainframe…','Bypassing firewall… 12%','Bypassing firewall… 67%','Bypassing firewall… 100%','Downloading more RAM…','Granting root access to everyone…','ERROR: nice try 😎','Access level: still just you.'];

function Rain({emoji,onDone}){
 useEffect(()=>{const t=setTimeout(onDone,4200);return()=>clearTimeout(t)},[]);
 return <div className="egg-rain" aria-hidden="true">{Array.from({length:40},(_,i)=><span key={i} style={{left:Math.random()*100+'%',animationDelay:Math.random()*1.5+'s',fontSize:18+Math.random()*26+'px'}}>{emoji[i%emoji.length]}</span>)}</div>;
}

function Toast({text,onDone}){
 useEffect(()=>{const t=setTimeout(onDone,3500);return()=>clearTimeout(t)},[text]);
 return <div className="egg-toast" role="status">{text}</div>;
}

function Sudo({onClose}){
 const[n,setN]=useState(0);
 useEffect(()=>{if(n>=HACK_LINES.length)return;const t=setTimeout(()=>setN(n+1),550);return()=>clearTimeout(t)},[n]);
 return <div className="egg-overlay egg-terminal" onClick={onClose}><pre>{'$ sudo make-me-admin\n'+HACK_LINES.slice(0,n).join('\n')}{n<HACK_LINES.length&&<span className="egg-cursor">█</span>}</pre>{n>=HACK_LINES.length&&<small>Tap anywhere to close</small>}</div>;
}

function Teapot({onClose}){
 return <div className="egg-overlay egg-teapot" onClick={onClose}><div className="egg-card"><div className="egg-big">🫖</div><h1>418</h1><p>I’m a teapot. The admin console refuses to brew coffee.</p><small>Tap anywhere to close</small></div></div>;
}

function SelfDestruct({onClose}){
 const[n,setN]=useState(10);
 useEffect(()=>{if(n<=0)return;const t=setTimeout(()=>setN(n-1),1000);return()=>clearTimeout(t)},[n]);
 return <div className={'egg-overlay egg-destruct'+(n<=3&&n>0?' egg-shake':'')}><div className="egg-card">{n>0?<><div className="egg-warn">⚠️ ADMIN SELF-DESTRUCT SEQUENCE ⚠️</div><div className="egg-count">{n}</div><p>All messages will be turned into rubber ducks.</p></>:<><div className="egg-big">🦆</div><h1>Just kidding.</h1><p>Nothing was destroyed. The ducks are fine.</p><button type="button" onClick={onClose}>Back to the admin console</button></>}</div></div>;
}

export default function EasterEggs(){
 const[menu,setMenu]=useState(false),[rain,setRain]=useState(null),[toast,setToast]=useState(''),[sudo,setSudo]=useState(false),[teapot,setTeapot]=useState(false),[boom,setBoom]=useState(false);
 const keys=useRef([]),word=useRef('');
 useEffect(()=>{
  function onKey(e){
   if(typing(e)||e.ctrlKey||e.metaKey||e.altKey)return;
   const k=e.key.length===1?e.key.toLowerCase():e.key;
   keys.current=[...keys.current,k].slice(-KONAMI.length);
   if(keys.current.join()===KONAMI.join()){keys.current=[];setRain(['🎉','🦖','⭐','🎮','🔥']);setToast('Cheat code accepted. +30 lives.')}
   if(e.key.length!==1)return;
   word.current=(word.current+k).slice(-12);
   const w=word.current;
   if(w.endsWith('luke')){word.current='';setToast('👀 Luke was here.')}
   else if(w.endsWith('danny')){word.current='';setToast('👑 All hail Danny, keeper of the servers.')}
   else{
    if(w.endsWith('sudo')){word.current='';setSudo(true)}
    else if(w.endsWith('coffee')){word.current='';setTeapot(true)}
    else if(w.endsWith('party')){word.current='';setRain(['🥳','🎈','🍕','🪩']);setToast('Admin party mode: engaged.')}
   }
  }
  window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
 },[]);
 const pick=f=>()=>{setMenu(false);f()};
 const eggMenu=<div className="egg-menu">{menu&&<div className="egg-menu-panel">
  <button type="button" onClick={pick(()=>{setRain(['🎉','🦖','⭐','🎮','🔥']);setToast('Cheat code accepted. +30 lives.')})}>🎮 Cheat code rain</button>
  <button type="button" onClick={pick(()=>setSudo(true))}>💻 Fake hack (sudo)</button>
  <button type="button" onClick={pick(()=>setTeapot(true))}>🫖 418 Teapot</button>
  <button type="button" onClick={pick(()=>{setRain(['🥳','🎈','🍕','🪩']);setToast('Admin party mode: engaged.')})}>🥳 Party mode</button>
  <button type="button" onClick={pick(()=>setToast('👀 Luke was here.'))}>👀 Luke was here</button>
  <button type="button" onClick={pick(()=>setToast('👑 All hail Danny, keeper of the servers.'))}>👑 All hail Danny</button>
  <button type="button" onClick={pick(()=>setBoom(true))}>💣 Self-destruct</button>
 </div>}<button type="button" className="egg-menu-toggle" aria-expanded={menu} onClick={()=>setMenu(!menu)}>🥚<span className="egg-label"> Easter eggs</span></button></div>;
 return <>{eggMenu}{<button type="button" className="egg-graffiti" onClick={()=>{setRain(['✍️','🦖','😎']);setToast('Dan & Luke were here. Est. 2026.')}}>✍️ Dan &amp; Luke were here</button>}{rain&&<Rain emoji={rain} onDone={()=>setRain(null)}/>}{toast&&<Toast text={toast} onDone={()=>setToast('')}/>}{sudo&&<Sudo onClose={()=>setSudo(false)}/>}{teapot&&<Teapot onClose={()=>setTeapot(false)}/>}{boom&&<SelfDestruct onClose={()=>setBoom(false)}/>}</>;
}
