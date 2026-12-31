import React,{useEffect,useState}from'react';
import{RUNNERS}from'./DayOne';
import'./loginintro.css';

// Dramatic "access granted" intro for the people who run NS Messenger.
// Shows once each time the app is opened, and can be switched off in the menu.
const pref=id=>'dhm-dramatic-login:'+id;
export const dramaticOn=id=>{try{return localStorage.getItem(pref(id))!=='off'}catch{return true}};

export function DramaticToggle({id}){
 const[on,setOn]=useState(()=>dramaticOn(id));
 if(!RUNNERS[id])return null;
 function flip(){const next=!on;setOn(next);try{localStorage.setItem(pref(id),next?'on':'off')}catch{}}
 return <button type="button" className="secondary" onClick={flip} title="The dramatic intro when you open the app">🎬 Dramatic login: {on?'On':'Off'}</button>;
}

const LINES=['Verifying identity…','Bypassing nothing (you own the place)…','Loading the cool-guy protocols…'];

export default function LoginIntro({id,name}){
 const[show,setShow]=useState(()=>{if(!RUNNERS[id]||!dramaticOn(id))return false;try{if(sessionStorage.getItem('dhm-intro-shown:'+id))return false;sessionStorage.setItem('dhm-intro-shown:'+id,'1')}catch{}return true});
 const[step,setStep]=useState(0);
 useEffect(()=>{if(!show)return;const t=setTimeout(()=>{if(step<LINES.length+1)setStep(step+1);else setShow(false)},step<LINES.length?550:step===LINES.length?1600:500);return()=>clearTimeout(t)},[show,step]);
 if(!show)return null;
 return <div className={'intro'+(step>LINES.length?' intro-out':'')} onClick={()=>setShow(false)} role="status" aria-label="Welcome back">
  <div className="intro-scan" aria-hidden="true"/>
  <div className="intro-box">
   <small className="intro-brand">NS MESSENGER · COMMAND CENTRE</small>
   <pre>{LINES.slice(0,step).join('\n')}</pre>
   {step>=LINES.length&&<><h1 className="intro-granted">ACCESS GRANTED</h1><p className="intro-name">Welcome back, <b>@{name}</b> 😎</p></>}
   <small className="intro-skip">Tap to skip</small>
  </div>
 </div>;
}
