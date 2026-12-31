import React,{useEffect,useState}from'react';
import'./banned.css';

// Full-screen notice for banned accounts. They can sign in, but this is all they can see.
const PLACEHOLDER='Banned before the banned screen existed';
export default function BannedScreen({ban,onSignOut}){
 const until=new Date(ban.banned_until).getTime();
 const[now,setNow]=useState(Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[]);
 const left=Math.max(0,until-now);
 useEffect(()=>{if(!ban.permanent&&left===0)setTimeout(()=>window.location.reload(),1500)},[left===0]);
 const d=Math.floor(left/864e5),h=Math.floor(left/36e5)%24,m=Math.floor(left/6e4)%60,s=Math.floor(left/1e3)%60;
 const pad=n=>String(n).padStart(2,'0');
 const reason=ban.reason&&ban.reason!==PLACEHOLDER?ban.reason:'';
 return <main className="banned-screen" role="alert">
  <div className="banned-glow" aria-hidden="true"/>
  <section className="banned-card">
   <div className="banned-badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/></svg></div>
   <p className="banned-kicker">NS Messenger · Account restricted</p>
   <h1 className="banned-title">BANNED</h1>
   <p className="banned-sub">{ban.permanent?'Your account has been permanently banned.':'Your account has been temporarily banned.'}</p>
   {reason&&<div className="banned-reason"><span>Reason</span>{reason}</div>}
   {ban.permanent?<div className="banned-perm">This ban doesn't end on its own.</div>:left>0?<div className="banned-timer">
    <p className="banned-label">Unbanned in</p>
    <div className="banned-count">{[[d,'Days'],[h,'Hours'],[m,'Minutes'],[s,'Seconds']].map(([v,l],i)=><React.Fragment key={l}>{i>0&&<span className="banned-colon">:</span>}<div><b>{i===0?v:pad(v)}</b><small>{l}</small></div></React.Fragment>)}</div>
    <p className="banned-when">Ends {new Date(until).toLocaleString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})}</p>
   </div>:<p className="banned-label">Your ban has ended. Reloading…</p>}
   <ul className="banned-rules">
    <li>You can't send or read messages</li>
    <li>You can't post or view stories</li>
    <li>Your friends can't message you</li>
   </ul>
   <div className="banned-actions"><a className="banned-btn primary" href="/support">Think this is a mistake? Contact support</a><button type="button" className="banned-btn" onClick={onSignOut}>Sign out</button></div>
  </section>
 </main>;
}
