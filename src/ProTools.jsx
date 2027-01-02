import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';
import{chatKey,encrypt}from'./crypto';
import{useDayOnes}from'./DayOne';
import{drafts}from'./chatCache';
import{toast}from'./ui';

let prefs={},owner=null;const listeners=new Set();
const publish=()=>listeners.forEach(f=>f(prefs));
async function load(){const{data}=await supabase.rpc('get_pro_prefs');prefs=data&&typeof data==='object'?data:{};publish()}
supabase?.auth.onAuthStateChange((_,s)=>{const id=s?.user?.id||null;if(id===owner)return;owner=id;prefs={};publish();if(id)setTimeout(load,0)});
export function useProPrefs(){const[v,setV]=useState(prefs);useEffect(()=>{listeners.add(setV);setV(prefs);return()=>listeners.delete(setV)},[]);return v}
async function save(next){prefs=next;publish();const{error}=await supabase.rpc('set_pro_prefs',{p:next});if(error){toast(error.message,'bad');load()}}

// Pin, nickname, search and (one-to-one only) schedule. Day One members only.
export function ProBar({me,chatId,friend,priv,onSent,find,onFind}){
 const pro=!!useDayOnes()[me],p=useProPrefs();
 const[panel,setPanel]=useState(''),[nick,setNick]=useState(''),[text,setText]=useState(''),[at,setAt]=useState(''),[list,setList]=useState([]),[conv,setConv]=useState(null),[note,setNote]=useState('');
 useEffect(()=>{setPanel('');setNote('');setConv(null);setList([]);onFind('')},[chatId]);
 if(!pro)return null;
 const pinned=(p.pins||[]).includes(chatId);
 const toggle=name=>{setNote('');if(panel==='search')onFind('');setPanel(panel===name?'':name)};
 async function openSchedule(){
  if(panel==='later')return setPanel('');
  setPanel('later');setText(drafts.get(chatId)||'');setNote('');
  const ids=[me,friend.id].sort();
  const{data}=await supabase.from('conversations').select('id').eq('user_a',ids[0]).eq('user_b',ids[1]).maybeSingle();
  if(!data)return setNote('Send one message first.');
  setConv(data.id);refresh(data.id);
 }
 async function refresh(id){const{data}=await supabase.rpc('my_scheduled',{p_conversation:id});setList(data||[])}
 async function schedule(e){
  e.preventDefault();if(!conv||!text.trim())return;setNote('');
  try{
   const cipher=await encrypt(await chatKey(priv,friend.public_key),text.trim(),`${conv}|${me}`);
   const{error}=await supabase.rpc('schedule_message',{p_conversation:conv,p_iv:cipher.iv,p_ciphertext:cipher.ciphertext,p_text:text.trim(),p_send_at:new Date(at).toISOString()});
   if(error)throw error;setText('');setNote('Scheduled ✓');onSent?.();refresh(conv);
  }catch(err){setNote(err.message||'Could not schedule that.')}
 }
 async function cancel(id){await supabase.rpc('cancel_scheduled',{p_id:id});refresh(conv)}
 return <div className="pro-bar">
  <div className="pro-bar-buttons">
   <button type="button" className={pinned?'on':''} onClick={()=>save({...p,pins:pinned?p.pins.filter(x=>x!==chatId):[...(p.pins||[]),chatId]})}>📌 {pinned?'Pinned':'Pin'}</button>
   {friend&&<button type="button" className={panel==='nick'?'on':''} onClick={()=>{setNick(p.nicks?.[friend.id]||'');toggle('nick')}}>✏️ Nickname</button>}
   <button type="button" className={panel==='search'?'on':''} onClick={()=>toggle('search')}>🔍 Search</button>
   {friend&&<button type="button" className={panel==='later'?'on':''} onClick={openSchedule}>⏰ Later</button>}
  </div>
  {panel==='nick'&&<form onSubmit={e=>{e.preventDefault();const nicks={...(p.nicks||{})};if(nick.trim())nicks[friend.id]=nick.trim();else delete nicks[friend.id];save({...p,nicks});setPanel('')}}><input maxLength="30" autoFocus placeholder="Nickname (only you see it)" value={nick} onChange={e=>setNick(e.target.value)}/><button>Save</button></form>}
  {panel==='search'&&<input autoFocus placeholder="Search this chat" value={find} onChange={e=>onFind(e.target.value)}/>}
  {panel==='later'&&<><form onSubmit={schedule}><input required maxLength="4000" placeholder="Message" value={text} onChange={e=>setText(e.target.value)}/><input required type="datetime-local" aria-label="Send at" value={at} onChange={e=>setAt(e.target.value)}/><button disabled={!conv}>Schedule</button></form>
   {list.map(s=><p key={s.id}><span>{new Date(s.send_at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} · {s.body}</span><button type="button" onClick={()=>cancel(s.id)}>Cancel</button></p>)}</>}
  {note&&<small role="status">{note}</small>}
 </div>;
}
export const matches=(text,find)=>!find.trim()||String(text||'').toLowerCase().includes(find.trim().toLowerCase());
