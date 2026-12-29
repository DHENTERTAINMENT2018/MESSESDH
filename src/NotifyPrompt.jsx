import{useState}from'react';

// Phones only show the Allow box after a tap, so ask with a button.
export default function NotifyPrompt({on,onAllow}){
 const[hidden,setHidden]=useState(()=>{try{return Date.now()<Number(localStorage.getItem('dhm-notify-later')||0)}catch{return false}});
 const ua=navigator.userAgent,ios=/iPhone|iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
 const installed=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 const supported='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
 const needsInstall=ios&&!installed;
 if(on||hidden||(!needsInstall&&(!supported||Notification.permission==='denied')))return null;
 const later=()=>{try{localStorage.setItem('dhm-notify-later',String(Date.now()+86400000))}catch{}setHidden(true)};
 return <div className="notify-prompt" role="status">
  <span><b>Get message notifications</b><small>{needsInstall?'On iPhone: tap Share, then Add to Home Screen. Open NS Messenger from that icon and tap Allow.':(/Android|iPhone|iPad/i.test(ua)?'Tap Allow, then Allow again when your phone asks.':'Click Allow, then Allow again when your browser asks.')}</small></span>
  <div>{!needsInstall&&<button type="button" onClick={onAllow}>Allow</button>}<button type="button" className="secondary" onClick={later}>Later</button></div>
 </div>;
}
