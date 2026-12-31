import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

const DANIEL='39495659-4431-4246-b582-1a4e6678e667';

export function MagicWordScreen(){
 const[on,setOn]=useState(false);
 useEffect(()=>{if(!supabase||/^\/(admin|secretlogin|status)(\/|$)/.test(window.location.pathname))return;let live=true;const check=async()=>{const{data:s}=await supabase.auth.getSession();if(!s.session){if(live)setOn(false);return}const{data,error}=await supabase.rpc('get_magic_word');if(live&&!error)setOn(data===true)};check();const t=setInterval(check,5000);return()=>{live=false;clearInterval(t)}},[]);
 if(!on)return null;
 return <div className="magic-word" role="alertdialog" aria-label="You didn't say the magic word">
  <b className="magic-finger" aria-hidden="true">☝️</b>
  <h1>AH AH AH!</h1>
  <div aria-hidden="true">{Array.from({length:14},(_,i)=><p key={i} style={{animationDelay:i*.25+'s'}}>YOU DIDN’T SAY THE MAGIC WORD!</p>)}</div>
 </div>;
}

export function MagicWordButton(){
 const[me,setMe]=useState(false),[on,setOn]=useState(false),[busy,setBusy]=useState(false);
 useEffect(()=>{supabase.auth.getUser().then(async({data})=>{if(data?.user?.id!==DANIEL)return;setMe(true);const r=await supabase.rpc('set_magic_word');setOn(r.data===true)})},[]);
 if(!me)return null;
 async function flip(){if(!on&&!window.confirm('Lock everyone else’s screen with the magic word prank?'))return;setBusy(true);const{data,error}=await supabase.rpc('set_magic_word',{p_on:!on});setBusy(false);if(error)window.alert(error.message);else setOn(data===true)}
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>🦖 Magic word</h2><p>Only you see this. Everyone else’s screen gets locked until you turn it off.</p></div><button type="button" className={on?'secondary':'danger'} disabled={busy} onClick={flip}>{on?'Turn it off':'You didn’t say the magic word'}</button></div></section>;
}
