import React,{useEffect,useRef,useState}from'react';
import'./introfilm.css';

// The NS Messenger intro film (Clair de Lune). Opens full screen; sound starts on the viewer's tap.
export const playIntro=()=>{try{window.dispatchEvent(new Event('ns-play-intro'))}catch{}};
export default function IntroFilm({onClose}){
 const v=useRef(null),[playing,setPlaying]=useState(false),[ended,setEnded]=useState(false);
 useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',k);document.body.style.overflow='hidden';return()=>{window.removeEventListener('keydown',k);document.body.style.overflow=''}},[]);
 const start=()=>{const el=v.current;if(!el)return;el.muted=false;el.currentTime=0;el.play().then(()=>setPlaying(true)).catch(()=>{el.muted=true;el.play().then(()=>setPlaying(true)).catch(()=>{})})};
 return <div className="intro-film" role="dialog" aria-modal="true" aria-label="NS Messenger intro">
  <video ref={v} src="/showcase/ns-intro-2.mp4" poster="/showcase/ns-intro-poster.jpg" playsInline preload="auto" onEnded={()=>{setEnded(true);setTimeout(onClose,600)}} onClick={()=>{if(!playing)start()}}/>
  {!playing&&!ended&&<div className="intro-film-start"><img src="/ns-logo-96.png" alt="" width="72" height="72"/><h2>Welcome to the new NS Messenger</h2><p>Turn your sound on 🔊</p><button type="button" className="intro-film-play" onClick={start}>▶ Play the intro</button></div>}
  <button type="button" className="intro-film-skip" onClick={onClose}>{playing?'Skip ⏭':'Not now'}</button>
 </div>;
}
