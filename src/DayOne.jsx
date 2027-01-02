import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';
import{toast}from'./ui';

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
// Photo wallpapers (free Unsplash licence), loaded straight from Unsplash so nothing uses your storage.
const SCENES={Mountains:'1768054110013-a6104347cf79',Lake:'1742105682489-94149abb1009',Snow:'1524992622325-a5b57c403ad3',Forest:'1592288801240-7b18bb06e94f',Jungle:'1771223832331-77c4c1faa029',Pines:'1717467290639-267e9919a6c3'};
const sceneUrl=id=>'url("https://images.unsplash.com/photo-'+id+'?auto=format&fit=crop&w=1200&q=70")';
const WALLS=['None','Sunset','Ocean','Galaxy','Mint','Gold'],BUBBLES=['Classic','Sunset','Neon','Aurora','Candy','Gold'];
const readLook=id=>{try{return JSON.parse(localStorage.getItem('dhm-pro-look:'+id))||{}}catch{return{}}};
export function DayOnePanel({id}){
 const[look,setLook]=useState({}),pro=!!useDayOnes()[id];
 useEffect(()=>{setLook(id?readLook(id):{})},[id]);
 useEffect(()=>{const root=document.documentElement.dataset;if(pro&&look.wall&&look.wall!=='None'&&(look.wall!=='Photo'||RUNNERS[id]))root.proWall=SCENES[look.wall]?'Photo':look.wall;else delete root.proWall;if(pro&&look.bubble&&look.bubble!=='Classic')root.proBubble=look.bubble;else delete root.proBubble;return()=>{delete root.proWall;delete root.proBubble}},[pro,look]);
 // Your own photo wallpaper is only for @daniel and @luke_r. Anyone else's saved photo is deleted from their device.
 useEffect(()=>{if(id&&!RUNNERS[id]){try{localStorage.removeItem('dhm-pro-photo:'+id)}catch{}}},[id]);
 useEffect(()=>{const root=document.documentElement;let url='';try{url=RUNNERS[id]?localStorage.getItem('dhm-pro-photo:'+id)||'':''}catch{}if(SCENES[look.wall])root.style.setProperty('--pro-photo',sceneUrl(SCENES[look.wall]));else if(look.wall==='Photo'&&url)root.style.setProperty('--pro-photo',`url("${url}")`);else root.style.removeProperty('--pro-photo')},[id,look]);
 // Shrunk on the phone and kept there: nothing is uploaded.
 async function photo(e){const file=e.target.files?.[0];e.target.value='';if(!file||!RUNNERS[id])return;try{const img=await createImageBitmap(file),k=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);localStorage.setItem('dhm-pro-photo:'+id,c.toDataURL('image/jpeg',.7));choose({wall:'Photo',at:Date.now()})}catch{toast('Could not use that picture.','bad')}}
 function choose(patch){const next={...look,...patch};setLook(next);try{localStorage.setItem('dhm-pro-look:'+id,JSON.stringify(next))}catch{}}
 const emoji=useDayOnes()[id],[open,setOpen]=useState(false);
 if(!emoji)return null;
 async function pick(e){const{error}=await supabase.rpc('set_my_day_one_emoji',{p_emoji:e});if(error)toast(error.message,'bad');else reloadDayOnes()}
 return <div className="day-one-panel"><button type="button" onClick={()=>setOpen(!open)}>{emoji} Day One</button>
  {open&&<div><b>You're a Day One. Free Pro, just for you.</b><small>Badge next to your name · gold story ring · stories up to 48 hours and 1,000 characters · 4 extra story backgrounds · 3 extra colour themes · chat wallpapers or your own photo · bubble colours · pin chats · nicknames · search chats · schedule messages · 10 minutes to edit or delete</small><span>Photo wallpaper:</span><p>{Object.keys(SCENES).map(w=><button type="button" key={w} className={'pro-choice pro-scene'+(look.wall===w?' on':'')} style={{backgroundImage:sceneUrl(SCENES[w]).replace('w=1200','w=160')}} onClick={()=>choose({wall:w})}>{w}</button>)}</p><span>Colour wallpaper:</span><p>{WALLS.map(w=><button type="button" key={w} className={'pro-choice'+((look.wall||'None')===w?' on':'')} onClick={()=>choose({wall:w})}>{w}</button>)}{RUNNERS[id]&&<label className="pro-choice pro-photo">📷 My photo<input type="file" accept="image/*" hidden onChange={photo}/></label>}</p><span>Your bubble colour:</span><p>{BUBBLES.map(b=><button type="button" key={b} className={'pro-choice'+((look.bubble||'Classic')===b?' on':'')} onClick={()=>choose({bubble:b})}>{b}</button>)}</p><span>Pick your badge:</span><p>{EMOJIS.map(e=><button type="button" key={e} className={e===emoji?'on':''} onClick={()=>pick(e)}>{e}</button>)}</p></div>}</div>;
}
