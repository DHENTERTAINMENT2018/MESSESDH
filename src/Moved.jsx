import React,{useEffect,useState}from'react';
import'./moved.css';
import{supabase}from'./supabase';
import IntroFilm from'./IntroFilm';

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
 useEffect(()=>{window.location.replace(target)},[]);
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

// The browser's own "install app" offer (Android and computers), kept so the pop-up can use it.
let installOffer=null;
try{window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installOffer=e})}catch{}
const seen=k=>{try{return!!localStorage.getItem(k)}catch{return true}};
const mark=k=>{try{localStorage.setItem(k,'1')}catch{}};
const device=()=>{const ua=navigator.userAgent||'';if(/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return'ios';if(/Android/.test(ua))return'android';return'computer'};

// On the new address: first a note that old sign-in details still work, then (once signed in) how to add it to the home screen.
export function MovedWelcome(){
 const adminPage=/^\/(admin|secretlogin|money)(\/|$)/.test(window.location.pathname);
 const[meta,setMeta]=useState({});
 const[signedIn,setSignedIn]=useState(null),[step,setStep]=useState(null),[canInstall,setCanInstall]=useState(!!installOffer),[film,setFilm]=useState(false);
 useEffect(()=>{const open=()=>setFilm(true);window.addEventListener('ns-play-intro',open);return()=>window.removeEventListener('ns-play-intro',open)},[]);
 useEffect(()=>{if(!MOVE_LIVE||adminPage)return;let live=true;
  supabase.auth.getSession().then(({data})=>{if(live){setSignedIn(!!data?.session);setMeta(data?.session?.user?.user_metadata||{})}});
  const{data:l}=supabase.auth.onAuthStateChange((_e,session)=>{if(live){setSignedIn(!!session);setMeta(session?.user?.user_metadata||{})}});
  const onOffer=()=>setCanInstall(true);window.addEventListener('beforeinstallprompt',onOffer);
  return()=>{live=false;l?.subscription?.unsubscribe();window.removeEventListener('beforeinstallprompt',onOffer)}},[]);
 useEffect(()=>{if(signedIn===null||step)return;
  if(!signedIn&&!seen('ns-welcome-login')){setStep('login');return}
  if(signedIn&&meta.ns_intro_seen)mark('ns-intro-film');
  if(signedIn&&!meta.ns_intro_seen&&seen('ns-intro-film')&&!film)supabase.auth.updateUser({data:{ns_intro_seen:true}}).then(()=>setMeta(x=>({...x,ns_intro_seen:true}))).catch(()=>{});
  if(signedIn&&!meta.ns_intro_seen&&!seen('ns-intro-film')){const t=setTimeout(()=>{mark('ns-intro-film');supabase.auth.updateUser({data:{ns_intro_seen:true}}).catch(()=>{});setFilm(true)},1800);return()=>clearTimeout(t)}
  if(signedIn&&!film&&!installed()&&!seen('ns-welcome-install')){const t=setTimeout(()=>setStep('install'),1500);return()=>clearTimeout(t)}
 },[signedIn,step,film,meta.ns_intro_seen]);
 if(film)return <IntroFilm onClose={()=>setFilm(false)}/>;
 if(!step)return null;
 const close=()=>{mark(step==='login'?'ns-welcome-login':'ns-welcome-install');mark('ns-moved-welcome');setStep(null)};
 const install=async()=>{try{installOffer?.prompt();const r=await installOffer?.userChoice;if(r?.outcome==='accepted')close()}catch{}};
 const d=device();
 return <div className="welcome-pop-back" onClick={close}><section className="welcome-pop" role="dialog" aria-modal="true" aria-labelledby="welcome-pop-title" onClick={e=>e.stopPropagation()}>
  <img src="/ns-logo-96.png" alt="" width="64" height="64"/>
  {step==='login'?<>
   <h2 id="welcome-pop-title">Welcome to the new NS Messenger 👋</h2>
   <p className="welcome-pop-lead"><b>Your old username and password still work.</b> Sign in just like before, and every chat, friend and group will be waiting for you.</p>
   <p className="welcome-pop-small">No new account needed. Once you're in, we'll show you how to add NS Messenger to your home screen.</p>
   <button type="button" className="welcome-pop-main" onClick={close}>Got it, let me sign in</button>
  </>:<>
   <h2 id="welcome-pop-title">You're in! Now add it to your home screen 📲</h2>
   <p className="welcome-pop-small">{d==='computer'?'If you installed the old app, uninstall it first (open it, then the ⋮ menu, then Uninstall). Then:':'If you had the old app, delete it first (press and hold its icon, then Remove App). Then:'}</p>
   {d==='ios'&&<ol><li>Tap the <b>Share</b> button <span className="welcome-pop-key">⬆︎</span> at the bottom (or top) of Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. Open NS Messenger from your home screen from now on.</li></ol>}
   {d==='android'&&(canInstall?<p className="welcome-pop-lead">Tap the button below, then <b>Install</b>.</p>:<ol><li>Tap the <b>⋮</b> menu at the top right of Chrome.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li><li>Tap <b>Install</b>. Open NS Messenger from your home screen from now on.</li></ol>)}
   {d==='computer'&&(canInstall?<p className="welcome-pop-lead">Click the button below, then <b>Install</b>, and NS Messenger opens in its own window.</p>:<ol><li>In Chrome or Edge, click the <b>install icon</b> at the right of the address bar, or open the <b>⋮</b> menu.</li><li>Choose <b>Install NS Messenger</b>.</li><li>It opens in its own window, like an app.</li></ol>)}
   <p className="welcome-pop-small">Then open it and tap <b>Allow</b> when it asks about notifications, so you never miss a message.</p>
   {canInstall&&d!=='ios'&&<button type="button" className="welcome-pop-main" onClick={install}>Install NS Messenger</button>}
   <button type="button" className={canInstall&&d!=='ios'?'welcome-pop-later':'welcome-pop-main'} onClick={close}>{canInstall&&d!=='ios'?'Maybe later':'Done'}</button>
   <a className="welcome-pop-help" href="/help">More help with installing</a>
  </>}
 </section></div>;
}
