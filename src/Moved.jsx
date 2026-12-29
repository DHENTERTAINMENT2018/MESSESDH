import React,{useEffect,useState}from'react';
import'./moved.css';

// NS Messenger moved from messages.dhentertainment.co.uk to nsmessages.co.uk.
// Turn MOVE_LIVE on only once https://nsmessages.co.uk serves the site.
export const MOVE_LIVE=true;
export const NEW_ORIGIN='https://nsmessages.co.uk';
export const OLD_HOST='messages.dhentertainment.co.uk';
export const onOldHost=()=>MOVE_LIVE&&window.location.hostname===OLD_HOST;
const installed=()=>{try{return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}catch{return false}};

// Shown on the old address. Browser tabs move on by themselves; the old home-screen app explains what to do.
export default function MovedScreen(){
 const target=NEW_ORIGIN+window.location.pathname+window.location.search;
 const app=installed();
 const[left,setLeft]=useState(app?null:15);
 useEffect(()=>{if(left===null)return;if(left<=0){window.location.replace(target);return}const t=setTimeout(()=>setLeft(left-1),1000);return()=>clearTimeout(t)},[left]);
 return <main className="moved-screen">
  <section className="moved-card">
   <p className="moved-kicker">✨ A new chapter starts now</p>
   <h1>Fresh start.<br/>Same squad.</h1>
   <p className="moved-sub">We've levelled up to <span>nsmessages.co.uk</span>. Bigger plans, better features, and the same friends who make it worth it.</p>
   {app?<>
    <p>One quick step and you're in. Swap the old app for the new one to keep your messages and notifications coming:</p>
    <ol>
     <li><b>Delete this app</b> from your home screen (press and hold the icon, then Remove App).</li>
     <li>Open <b>nsmessages.co.uk</b> in Safari or Chrome.</li>
     <li>Add it to your home screen again (Share, then Add to Home Screen) and sign in.</li>
    </ol>
    <p className="moved-note">Everything you've built here comes with you: chats, friends and settings. Sign in once and you're back. 💪</p>
   </>:<>
    <p className="moved-go">{left>0?`Your new home opens in ${left}…`:'Here we go…'} Every chat and every friend is coming with you. 🚀</p>
    <div className="moved-reinstall"><b>Added NS Messenger to your home screen?</b> Delete the old app (press and hold the icon, then Remove App), then open <b>nsmessages.co.uk</b> and add it to your home screen again. The old app won't get messages or notifications any more.</div>
   </>}
   <a className="moved-btn" href={target}>Let's go → nsmessages.co.uk</a>
  </section>
 </main>;
}

// One-time note on the new address for people who had the old app.
export function MovedWelcome(){
 const adminPage=/^\/(admin|secretlogin|money)(\/|$)/.test(window.location.pathname);
 const[show,setShow]=useState(()=>{try{return MOVE_LIVE&&!adminPage&&!localStorage.getItem('ns-moved-welcome')}catch{return false}});
 if(!show)return null;
 const close=()=>{try{localStorage.setItem('ns-moved-welcome','1')}catch{}setShow(false)};
 return <div className="moved-welcome" role="status"><span><b>Welcome to nsmessages.co.uk</b><small>NS Messenger has a new address. If you had the old app on your home screen, delete it and add this one instead.</small></span><button type="button" onClick={close}>Got it</button></div>;
}
