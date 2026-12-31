import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';
import{when}from'./when';
import'./quickadmin.css';

// Reports and streaks on the chat page, for staff the database lists in private.quick_admin.
export default function QuickAdmin({id}){
 const[perms,setPerms]=useState([]),[open,setOpen]=useState(false),[tab,setTab]=useState('reports'),[reports,setReports]=useState([]),[chats,setChats]=useState([]),[find,setFind]=useState(''),[edit,setEdit]=useState(null),[days,setDays]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false);
 const canReports=perms.includes('reports'),canStreaks=perms.includes('streaks');
 useEffect(()=>{setPerms([]);setOpen(false);if(!id)return;let live=true;supabase.rpc('my_quick_admin').then(({data})=>{if(live&&Array.isArray(data)){setPerms(data);setTab(data.includes('reports')?'reports':'streaks')}});return()=>{live=false}},[id]);
 async function loadReports(){const{data,error}=await supabase.rpc('admin_panel_reports');if(error)setNote("Couldn't load reports. Try again.");else setReports(data||[])}
 async function loadChats(){const{data,error}=await supabase.rpc('admin_panel_chats');if(error)setNote("Couldn't load chats. Try again.");else setChats(data||[])}
 useEffect(()=>{if(!canReports)return;loadReports();const t=setInterval(()=>{if(!document.hidden)loadReports()},60000);return()=>clearInterval(t)},[canReports]);
 useEffect(()=>{if(open&&canStreaks)loadChats()},[open,canStreaks]);
 useEffect(()=>{if(!open)return;const esc=e=>{if(e.key==='Escape')setOpen(false)};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc)},[open]);
 if(!perms.length)return null;
 const waiting=reports.filter(r=>r.status!=='resolved').length;
 async function mark(r,status){setBusy(true);setNote('');const{error}=await supabase.rpc('admin_panel_update_report',{p_report_id:r.id,p_status:status});if(error)setNote("That didn't save. Try again.");else await loadReports();setBusy(false)}
 async function setStreak(chat,value){
  setNote('');if(value!==null&&(!Number.isSafeInteger(value)||value<0||value>100000)){setNote('Enter a whole number from 0 to 100000.');return}
  setBusy(true);const{error}=await supabase.rpc('admin_panel_set_streak',{p_chat_id:chat.chat_id,p_streak:value});
  if(error)setNote("That didn't save. Try again.");else{setEdit(null);setNote(value===null?'Streak is back to automatic.':'Streak set to '+value+'.');await loadChats()}setBusy(false);
 }
 const shown=chats.filter(c=>c.label.toLowerCase().includes(find.trim().toLowerCase()));
 return <>
  <div className="quick-admin"><button type="button" onClick={()=>{setNote('');setOpen(true)}}>🛡 Admin tools{waiting>0&&<i>{waiting}</i>}</button></div>
  {open&&<div className="social-modal-backdrop" onClick={()=>setOpen(false)}><section className="social-modal quick-admin-box" role="dialog" aria-modal="true" aria-label="Admin tools" onClick={e=>e.stopPropagation()}>
   <header><h2>Admin tools</h2><button type="button" className="secondary" onClick={()=>setOpen(false)}>Close</button></header>
   <nav>{canReports&&<button type="button" className={tab==='reports'?'on':''} onClick={()=>{setTab('reports');setNote('')}}>Reports{waiting>0?' ('+waiting+')':''}</button>}{canStreaks&&<button type="button" className={tab==='streaks'?'on':''} onClick={()=>{setTab('streaks');setNote('')}}>Streaks</button>}</nav>
   {note&&<p role="status">{note}</p>}
   {tab==='reports'&&<div className="quick-admin-list">{reports.map(r=><article key={r.id}><b>@{r.reported_username}</b><small>Reported by @{r.reporter_username} · {when(r.created_at)} · {r.status}</small><blockquote>{r.message_excerpt}</blockquote><p>Reason: {r.reason}</p><div>{r.status==='open'&&<button type="button" disabled={busy} onClick={()=>mark(r,'reviewing')}>Looking into it</button>}{r.status!=='resolved'?<button type="button" disabled={busy} onClick={()=>mark(r,'resolved')}>Mark sorted</button>:<button type="button" disabled={busy} onClick={()=>mark(r,'open')}>Reopen</button>}</div></article>)}{!reports.length&&<p>No reports.</p>}</div>}
   {tab==='streaks'&&<><input type="search" placeholder="Find a chat" aria-label="Find a chat" value={find} onChange={e=>setFind(e.target.value)}/><div className="quick-admin-list">{shown.map(c=><article key={c.chat_id}><b>{c.label}</b><small>{c.streak===null||c.streak===undefined?'Automatic streak':'Set to '+c.streak+' 🔥'}</small>{edit===c.chat_id?<form onSubmit={e=>{e.preventDefault();setStreak(c,days.trim()===''?NaN:Number(days))}}><input autoFocus inputMode="numeric" aria-label="Streak in days" placeholder="Days" value={days} onChange={e=>setDays(e.target.value)}/><button disabled={busy}>Save</button><button type="button" onClick={()=>setEdit(null)}>Cancel</button></form>:<div><button type="button" disabled={busy} onClick={()=>{setEdit(c.chat_id);setDays(c.streak==null?'':String(c.streak));setNote('')}}>Edit streak</button>{c.streak!=null&&<button type="button" disabled={busy} onClick={()=>setStreak(c,null)}>Back to automatic</button>}</div>}</article>)}{!shown.length&&<p>No chats found.</p>}</div></>}
  </section></div>}
 </>;
}
