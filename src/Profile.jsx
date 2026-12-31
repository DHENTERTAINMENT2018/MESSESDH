import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';
import'./profile.css';

// Text-only profiles (no uploads). Visible to the person, their friends and staff (database rules).
const AVATARS=['😎','🦖','🐱','🐶','🦊','🐼','🐸','🦄','👑','⚡','🔥','🌸','🎮','⚽','🎧','🍕','🚀','💎','🌈','👻'];
const clean=(v,max)=>String(v||'').trim().slice(0,max);

export function ProfileEditor({me,username,onClose}){
 const[f,setF]=useState(null),[interest,setInterest]=useState(''),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 useEffect(()=>{supabase.from('profile_details').select('*').eq('user_id',me).maybeSingle().then(({data,error})=>{if(error)setNote(error.message);setF(data||{display_name:'',bio:'',status:'',avatar_emoji:'',interests:[],songs:[]})})},[me]);
 if(!f)return <Modal onClose={onClose}><p>Loading your profile…</p></Modal>;
 const set=patch=>setF({...f,...patch});
 function addInterest(e){e?.preventDefault();const v=clean(interest,30);if(!v||f.interests.length>=10||f.interests.some(x=>x.toLowerCase()===v.toLowerCase()))return setInterest('');set({interests:[...f.interests,v]});setInterest('')}
 async function save(e){
  e.preventDefault();setBusy(true);setNote('');
  const row={user_id:me,display_name:clean(f.display_name,40)||null,bio:clean(f.bio,200)||null,status:clean(f.status,60)||null,avatar_emoji:f.avatar_emoji||null,interests:f.interests.slice(0,10),songs:(f.songs||[]).map(s=>clean(s,80)).filter(Boolean).slice(0,5),birthday_day:f.birthday_month&&f.birthday_day?Number(f.birthday_day):null,birthday_month:f.birthday_month&&f.birthday_day?Number(f.birthday_month):null,updated_at:new Date().toISOString()};
  const{error}=await supabase.from('profile_details').upsert(row);
  setBusy(false);if(error)setNote(error.message);else{setNote('Saved ✓');setTimeout(onClose,600)}
 }
 return <Modal onClose={onClose}><form className="profile-form" onSubmit={save}>
  <h2>Edit your profile</h2><p className="profile-hint">Only your friends (and NS Messenger staff) can see this.</p>
  <label>Avatar</label><div className="profile-avatars">{AVATARS.map(a=><button type="button" key={a} className={f.avatar_emoji===a?'on':''} onClick={()=>set({avatar_emoji:f.avatar_emoji===a?'':a})}>{a}</button>)}</div>
  <label>Display name<input maxLength={40} value={f.display_name||''} onChange={e=>set({display_name:e.target.value})} placeholder={'@'+(username||'you')}/></label>
  <label>Status<input maxLength={60} value={f.status||''} onChange={e=>set({status:e.target.value})} placeholder="e.g. revising for exams 📚"/></label>
  <label>Bio<textarea maxLength={200} rows={3} value={f.bio||''} onChange={e=>set({bio:e.target.value})} placeholder="A little about you"/><small>{(f.bio||'').length}/200</small></label>
  <label>Birthday <small>(optional — friends get a reminder on the day, no year needed)</small></label>
  <div className="profile-add"><select value={f.birthday_day||''} onChange={e=>set({birthday_day:e.target.value||null})}><option value="">Day</option>{Array.from({length:31},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select><select value={f.birthday_month||''} onChange={e=>set({birthday_month:e.target.value||null})}><option value="">Month</option>{['January','February','March','April','May','June','July','August','September','October','November','December'].map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select></div>
  <label>Interests <small>(up to 10)</small></label>
  <div className="profile-chips">{f.interests.map(x=><button type="button" key={x} onClick={()=>set({interests:f.interests.filter(y=>y!==x)})} title="Remove">{x} ✕</button>)}</div>
  {f.interests.length<10&&<div className="profile-add"><input maxLength={30} value={interest} onChange={e=>setInterest(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')addInterest(e)}} placeholder="e.g. football, gaming, music"/><button type="button" className="secondary" onClick={addInterest}>Add</button></div>}
  <label>Favourite songs <small>(up to 5)</small></label>
  {[0,1,2,3,4].map(i=><input key={i} maxLength={80} value={(f.songs||[])[i]||''} onChange={e=>{const s=[...(f.songs||[])];s[i]=e.target.value;set({songs:s})}} placeholder={i===0?'Song – Artist':''}/>)}
  {note&&<p className="profile-note">{note}</p>}
  <div className="profile-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={busy}>{busy?'Saving…':'Save profile'}</button></div>
 </form></Modal>;
}

export function ProfileView({id,username,onClose,onBlock,onRemoveFriend}){
 const[p,setP]=useState(undefined),[note,setNote]=useState('');
 useEffect(()=>{supabase.from('profile_details').select('*').eq('user_id',id).maybeSingle().then(({data,error})=>{if(error)setNote(error.message);setP(data||null)})},[id]);
 return <Modal onClose={onClose}><div className="profile-view">
  {p===undefined?<p>Loading…</p>:<>
   <div className="profile-big">{p?.avatar_emoji||'🙂'}</div>
   <h2>{p?.display_name||'@'+username}</h2>{p?.display_name&&<small>@{username}</small>}
   {p?.status&&<p className="profile-status">{p.status}</p>}
   {p?.bio&&<p>{p.bio}</p>}
   {p?.interests?.length>0&&<><h3>Interests</h3><div className="profile-chips">{p.interests.map(x=><span key={x}>{x}</span>)}</div></>}
   {p?.songs?.length>0&&<><h3>Favourite songs</h3><ol className="profile-songs">{p.songs.map((s,i)=><li key={i}>🎵 {s}</li>)}</ol></>}
   {!p&&!note&&<p className="profile-hint">@{username} hasn't set up their profile yet.</p>}
   {note&&<p className="profile-note">{note}</p>}
  </>}
  <div className="profile-actions profile-view-actions">{onRemoveFriend&&<button type="button" className="secondary" onClick={()=>{onClose();onRemoveFriend()}}>Remove friend</button>}{onBlock&&<button type="button" className="danger-button" onClick={()=>{onClose();onBlock()}}>Block @{username}</button>}<button type="button" onClick={onClose}>Close</button></div>
 </div></Modal>;
}

export function useAvatar(id){const[a,setA]=useState('');useEffect(()=>{if(!id)return;let live=true;supabase.from('profile_details').select('avatar_emoji').eq('user_id',id).maybeSingle().then(({data})=>{if(live)setA(data?.avatar_emoji||'')});return()=>{live=false}},[id]);return a}

function Modal({children,onClose}){
 useEffect(()=>{const k=e=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k)},[]);
 return <div className="social-modal-backdrop profile-backdrop" onClick={onClose}><section className="social-modal profile-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>{children}</section></div>;
}
