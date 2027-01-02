import React,{useEffect,useState}from'react';
import{toast}from'./ui';

// Small always-there helpers. Each keeps its own timer, so a ticking clock no longer redraws the whole app.
const GREETINGS={morning:['Good morning','Bonjour','Buenos días','Guten Morgen','Buongiorno','Bom dia','おはようございます','早上好','Доброе утро','Dzień dobry','God morgon','Goedemorgen','Καλημέρα','صباح الخير','Selamat pagi'],afternoon:['Good afternoon','Bon après-midi','Buenas tardes','Guten Tag','Buon pomeriggio','Boa tarde','こんにちは','下午好','Добрый день','Dzień dobry','God eftermiddag','Goedemiddag','Καλό απόγευμα','مساء الخير','Selamat siang'],evening:['Good evening','Bonsoir','Buenas noches','Guten Abend','Buonasera','Boa noite','こんばんは','晚上好','Добрый вечер','Dobry wieczór','God kväll','Goedenavond','Καλησπέρα','مساء الخير','Selamat malam']};
function useTick(ms){const[n,set]=useState(0);useEffect(()=>{const t=setInterval(()=>{if(!document.hidden)set(x=>x+1)},ms);return()=>clearInterval(t)},[ms]);return n}
export function Greeting({name}){
 const i=useTick(4000)%GREETINGS.morning.length,h=new Date().getHours();
 return <span key={i} className="welcome-greeting">{GREETINGS[h<12?'morning':h<18?'afternoon':'evening'][i]}, {name}!</span>;
}
export function Clock(){useTick(1000);return <span className="welcome-clock" aria-label="Current local time">{new Date().toLocaleTimeString('en-GB')}</span>}

export function Offline(){
 const[off,setOff]=useState(()=>navigator.onLine===false);
 useEffect(()=>{const f=()=>setOff(!navigator.onLine);window.addEventListener('online',f);window.addEventListener('offline',f);return()=>{window.removeEventListener('online',f);window.removeEventListener('offline',f)}},[]);
 return off?<div className="nsx-offline" role="status">You're offline. Messages will send when you're back.</div>:null;
}

// When a new version of the site goes live, offer a refresh instead of leaving people on the old one.
export function useNewVersion(){
 useEffect(()=>{
  const mine=document.querySelector('script[type=module][src*="/assets/"]')?.getAttribute('src');if(!mine)return;
  let last=Date.now(),told=false;
  const check=async()=>{if(told||document.hidden||Date.now()-last<300000)return;last=Date.now();
   try{const r=await fetch('/',{cache:'no-store'});if(!r.ok)return;const live=/<script type="module"[^>]*src="([^"]*\/assets\/[^"]+)"/.exec(await r.text())?.[1];
    if(live&&live!==mine){told=true;toast('NS Messenger has been updated. Tap to refresh.','keep',()=>window.location.reload())}}catch{}};
  const t=setInterval(check,60000);document.addEventListener('visibilitychange',check);
  return()=>{clearInterval(t);document.removeEventListener('visibilitychange',check)};
 },[]);
}

// On a phone, the back button (or swipe) closes the open chat instead of leaving the site.
export function useBackCloses(open,close){
 useEffect(()=>{if(!open)return;
  window.history.pushState({nsxChat:true},'');
  window.addEventListener('popstate',close);
  return()=>{window.removeEventListener('popstate',close);if(window.history.state?.nsxChat)window.history.back()};
 },[open]);
}

// Tapping a notification opens that chat, whether the app was already open or not.
export function useWantedChat(){
 const[wanted,setWanted]=useState(()=>{try{const u=new URL(window.location.href),c=u.searchParams.get('chat');if(c){u.searchParams.delete('chat');window.history.replaceState(window.history.state,'',u.pathname+u.search+u.hash)}return c}catch{return null}});
 useEffect(()=>{const sw=navigator.serviceWorker;if(!sw)return;const f=e=>{if(e.data?.openChat)setWanted(e.data.openChat)};sw.addEventListener('message',f);return()=>sw.removeEventListener('message',f)},[]);
 return[wanted,()=>setWanted(null)];
}
