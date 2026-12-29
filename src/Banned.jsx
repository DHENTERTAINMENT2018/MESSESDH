import React,{useEffect,useState}from'react';
import'./banned.css';

// Full-screen notice for banned accounts. They can sign in, but this is all they can see.
export default function BannedScreen({ban,onSignOut}){
 const until=new Date(ban.banned_until).getTime();
 const[now,setNow]=useState(Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[]);
 const left=Math.max(0,until-now);
 useEffect(()=>{if(!ban.permanent&&left===0)setTimeout(()=>window.location.reload(),1500)},[left===0]);
 const d=Math.floor(left/864e5),h=Math.floor(left/36e5)%24,m=Math.floor(left/6e4)%60,s=Math.floor(left/1e3)%60;
 const pad=n=>String(n).padStart(2,'0');
 return <main className="banned-screen" role="alert">
  <div className="banned-card">
   <div className="banned-icon">⛔</div>
   <h1>BANNED</h1>
   <p className="banned-sub">Your NS Messenger account has been banned{ban.permanent?' permanently.':'.'}</p>
   {ban.reason&&<p className="banned-reason"><b>Reason:</b> {ban.reason}</p>}
   {ban.permanent?<div className="banned-perm">This ban does not end on its own.</div>:left>0?<>
    <p className="banned-label">Your account will be unbanned in</p>
    <div className="banned-count">{[[d,'days'],[h,'hours'],[m,'mins'],[s,'secs']].map(([v,l],i)=><div key={l}><b>{i===0?v:pad(v)}</b><small>{l}</small></div>)}</div>
    <p className="banned-when">{new Date(until).toLocaleString([], {dateStyle:'full',timeStyle:'short'})}</p>
   </>:<p className="banned-label">Your ban has ended. Reloading…</p>}
   <p className="banned-help">You can't send messages, view chats or use any features while banned. If you think this is a mistake, <a href="/support">contact support</a>.</p>
   <button type="button" onClick={onSignOut}>Sign out</button>
  </div>
 </main>;
}
