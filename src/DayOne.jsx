import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

const EMOJIS=['⭐','👑','🔥','💎','🚀','🦄','🧛','🌸','⚡','🐐'];
let map={},loadedFor=null;const listeners=new Set();
export async function reloadDayOnes(){const{data}=await supabase.rpc('get_day_ones');map=Object.fromEntries((data||[]).map(d=>[d.user_id,d.emoji]));listeners.forEach(f=>f(map))}
supabase?.auth.onAuthStateChange((_,s)=>{const id=s?.user?.id||null;if(id===loadedFor)return;loadedFor=id;if(id)setTimeout(reloadDayOnes,0);else{map={};listeners.forEach(f=>f(map))}});
export function useDayOnes(){const[v,setV]=useState(map);useEffect(()=>{listeners.add(setV);setV(map);return()=>listeners.delete(setV)},[]);return v}
export function DayOne({id}){const emoji=useDayOnes()[id];return emoji?<span className="day-one-badge" title="Day One">{emoji}</span>:null}
export function DayOnePanel({id}){
 const emoji=useDayOnes()[id],[open,setOpen]=useState(false);
 if(!emoji)return null;
 async function pick(e){const{error}=await supabase.rpc('set_my_day_one_emoji',{p_emoji:e});if(error)window.alert(error.message);else reloadDayOnes()}
 return <div className="day-one-panel"><button type="button" onClick={()=>setOpen(!open)}>{emoji} Day One</button>
  {open&&<div><b>You're a Day One. Free Pro, just for you.</b><small>Badge next to your name · gold story ring · stories up to 48 hours and 1,000 characters · 4 extra story backgrounds · 3 extra colour themes</small><span>Pick your badge:</span><p>{EMOJIS.map(e=><button type="button" key={e} className={e===emoji?'on':''} onClick={()=>pick(e)}>{e}</button>)}</p></div>}</div>;
}
