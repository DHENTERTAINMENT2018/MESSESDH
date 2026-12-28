import React,{useEffect,useState}from'react';
const read=k=>{try{return Number(localStorage.getItem(k))||0}catch{return 0}};
const write=(k,v)=>{try{localStorage.setItem(k,String(v))}catch{}};
// 30 second countdown. start() is for server locks; fail() counts wrong tries locally.
export function useLock(key){
 const[until,setUntil]=useState(()=>read(key+'-until')),[now,setNow]=useState(Date.now());
 const left=Math.max(0,Math.ceil((until-now)/1000));
 useEffect(()=>{if(!left)return;const t=setTimeout(()=>setNow(Date.now()),500);return()=>clearTimeout(t)},[left,now]);
 const start=s=>{if(!s)return;const t=Date.now()+s*1000;write(key+'-until',t);setNow(Date.now());setUntil(t)};
 const fail=()=>{const n=read(key+'-fails')+1;write(key+'-fails',n>=4?0:n);if(n>=4)start(30)};
 const clear=()=>write(key+'-fails',0);
 return{left,start,fail,clear};
}
export function LockNotice({left}){return left?<p className="security-lock" role="alert">🔒 SECURITY LOCK<br/><small>Too many wrong attempts. Try again in {left}s.</small></p>:null}
