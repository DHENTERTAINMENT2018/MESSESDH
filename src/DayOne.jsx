import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

const EMOJIS=['⭐','👑','🔥','💎','🚀','🦄','🧛','🌸','⚡','🐐'];
let map={},loadedFor=null;const listeners=new Set();
export async function reloadDayOnes(){const{data}=await supabase.rpc('get_day_ones');map=Object.fromEntries((data||[]).map(d=>[d.user_id,d.emoji]));listeners.forEach(f=>f(map))}
supabase?.auth.onAuthStateChange((_,s)=>{const id=s?.user?.id||null;if(id===loadedFor)return;loadedFor=id;if(id)setTimeout(reloadDayOnes,0);else{map={};listeners.forEach(f=>f(map))}});
export const isPro=id=>!!map[id];
export function useDayOnes(){const[v,setV]=useState(map);useEffect(()=>{listeners.add(setV);setV(map);return()=>listeners.delete(setV)},[]);return v}
// The two people who run NS Messenger: @daniel and @luke_r.
// The first member to join: @unicorn_mia.
const FIRST_USER='d41af484-7cd3-4f74-9ec7-26480195828f';
export const RUNNERS={'39495659-4431-4246-b582-1a4e6678e667':true,'504c9e69-5afd-4153-8a42-f5be61840c66':true};
export function DayOne({id}){const emoji=useDayOnes()[id];return <>{RUNNERS[id]&&<span className="runner-badge" title="Runs NS Messenger">😎</span>}{id===FIRST_USER&&<span className="runner-badge first-user-badge" title="First NS Messenger member">🥇</span>}{emoji&&<span className="day-one-badge" title="Day One">{emoji}</span>}</>}
const WALLS=['None','Sunset','Ocean','Galaxy','Mint','Gold'],BUBBLES=['Classic','Sunset','Neon','Aurora','Candy','Gold'];
const readLook=id=>{try{return JSON.parse(localStorage.getItem('dhm-pro-look:'+id))||{}}catch{return{}}};
export function DayOnePanel({id}){
 const[look,setLook]=useState({}),pro=!!useDayOnes()[id];
 useEffect(()=>{setLook(id?readLook(id):{})},[id]);
 useEffect(()=>{const root=document.documentElement.dataset;if(pro&&look.wall&&look.wall!=='None')root.proWall=look.wall;else delete root.proWall;if(pro&&look.bubble&&look.bubble!=='Classic')root.proBubble=look.bubble;else delete root.proBubble;return()=>{delete root.proWall;delete root.proBubble}},[pro,look]);
 useEffect(()=>{const root=document.documentElement;let url='';try{url=localStorage.getItem('dhm-pro-photo:'+id)||''}catch{}if(look.wall==='Photo'&&url)root.style.setProperty('--pro-photo',`url("${url}")`);else root.style.removeProperty('--pro-photo')},[id,look]);
 // Shrunk on the phone and kept there: nothing is uploaded.
 async function photo(e){const file=e.target.files?.[0];e.target.value='';if(!file)return;try{const img=await createImageBitmap(file),k=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);localStorage.setItem('dhm-pro-photo:'+id,c.toDataURL('image/jpeg',.7));choose({wall:'Photo',at:Date.now()})}catch{window.alert('Could not use that picture.')}}
 function choose(patch){const next={...look,...patch};setLook(next);try{localStorage.setItem('dhm-pro-look:'+id,JSON.stringify(next))}catch{}}
 const emoji=useDayOnes()[id],[open,setOpen]=useState(false);
 if(!emoji)return null;
 async function pick(e){const{error}=await supabase.rpc('set_my_day_one_emoji',{p_emoji:e});if(error)window.alert(error.message);else reloadDayOnes()}
 return <div className="day-one-panel"><button type="button" onClick={()=>setOpen(!open)}>{emoji} Day One</button>
  {open&&<div><b>You're a Day One. Free Pro, just for you.</b><small>Badge next to your name · gold story ring · stories up to 48 hours and 1,000 characters · 4 extra story backgrounds · 3 extra colour themes · chat wallpapers or your own photo · bubble colours · pin chats · nicknames · search chats · schedule messages · 10 minutes to edit or delete</small><span>Chat wallpaper:</span><p>{WALLS.map(w=><button type="button" key={w} className={'pro-choice'+((look.wall||'None')===w?' on':'')} onClick={()=>choose({wall:w})}>{w}</button>)}<label className="pro-choice pro-photo">📷 My photo<input type="file" accept="image/*" hidden onChange={photo}/></label></p><span>Your bubble colour:</span><p>{BUBBLES.map(b=><button type="button" key={b} className={'pro-choice'+((look.bubble||'Classic')===b?' on':'')} onClick={()=>choose({bubble:b})}>{b}</button>)}</p><span>Pick your badge:</span><p>{EMOJIS.map(e=><button type="button" key={e} className={e===emoji?'on':''} onClick={()=>pick(e)}>{e}</button>)}</p></div>}</div>;
}
