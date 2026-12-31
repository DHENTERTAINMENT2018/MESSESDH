import React,{useEffect,useState}from'react';

// Separate installable "NS Admin" app for staff, served from /admin/ with its own manifest (/admin.webmanifest).
// Catch the browser's install offer as early as possible so the card can use it later.
let offer=null;
try{window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();offer=e;window.dispatchEvent(new Event('ns-admin-install-offer'))})}catch{}

const DISMISS_KEY='ns-admin-install-dismissed';
export const inAdminApp=()=>{try{return(window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true)&&/^\/admin(\/|$)/.test(window.location.pathname)}catch{return false}};
const device=()=>{const ua=navigator.userAgent||'';if(/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return'ios';if(/Android/.test(ua))return'android';return'computer'};
const isSafari=()=>{const ua=navigator.userAgent||'';return/Safari/.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Android/.test(ua)};

export default function AdminInstall(){
 const[canPrompt,setCanPrompt]=useState(!!offer),[done,setDone]=useState(false);
 const[hidden,setHidden]=useState(()=>{try{return localStorage.getItem(DISMISS_KEY)==='yes'}catch{return false}});
 useEffect(()=>{
  const got=()=>setCanPrompt(true),installed=()=>{offer=null;setCanPrompt(false);setDone(true)};
  window.addEventListener('ns-admin-install-offer',got);window.addEventListener('appinstalled',installed);
  return()=>{window.removeEventListener('ns-admin-install-offer',got);window.removeEventListener('appinstalled',installed)}},[]);
 // The install offer only belongs to the /admin/ page (that's where the NS Admin manifest is loaded).
 if(inAdminApp()||!/^\/admin\/?$/.test(window.location.pathname))return null;
 if(hidden&&!done)return null;
 const dismiss=()=>{try{localStorage.setItem(DISMISS_KEY,'yes')}catch{}setHidden(true)};
 const install=async()=>{if(!offer)return;try{offer.prompt();const r=await offer.userChoice;if(r?.outcome==='accepted'){setDone(true)}}catch{}offer=null;setCanPrompt(false)};
 const kind=device();
 return <section className="admin-panel admin-install-card">
  <div className="admin-panel-head"><div style={{display:'flex',gap:14,alignItems:'center'}}><img src="/admin-icon-192.png" alt="" width="52" height="52" style={{borderRadius:12,flex:'none'}}/><div><h2>{done?'NS Admin installed':'Install the NS Admin app'}</h2><p>{done?'Open NS Admin from your home screen or app list to go straight to the admin console.':'A separate app just for admins. It opens straight into the admin console, separate from the normal NS Messenger app.'}</p></div></div>{!done&&<button type="button" className="secondary" onClick={dismiss}>Hide</button>}</div>
  {!done&&(canPrompt?<button type="button" onClick={install}>📲 Install NS Admin</button>
   :kind==='ios'?<ol style={{margin:'6px 0 0',paddingLeft:20,lineHeight:1.6}}>{!isSafari()&&<li>Open this page (<b>/admin</b>) in <b>Safari</b>.</li>}<li>Tap the <b>Share</b> button (square with an arrow). You may need to tap <b>•••</b> first.</li><li>Tap <b>Add to Home Screen</b> — it'll be called <b>NS Admin</b>.</li><li>Open NS Admin and sign in with your admin account (iPhone keeps home-screen apps signed in separately).</li></ol>
   :kind==='android'?<ol style={{margin:'6px 0 0',paddingLeft:20,lineHeight:1.6}}><li>In <b>Chrome</b>, tap the <b>⋮</b> menu.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b> — it'll be called <b>NS Admin</b>.</li></ol>
   :<ol style={{margin:'6px 0 0',paddingLeft:20,lineHeight:1.6}}><li>In <b>Chrome</b> or <b>Edge</b>, click the install icon in the address bar, or open the <b>⋮ / …</b> menu.</li><li>Choose <b>Install NS Admin</b> (Chrome: Cast, save and share → Install page as app).</li></ol>)}
 </section>;
}
