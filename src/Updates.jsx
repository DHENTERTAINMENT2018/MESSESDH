import React,{useEffect,useState}from'react';
import{VERSION}from'./version';
import{supabase}from'./supabase';

const LABELS={wip:'Work in progress',added:'Added'};
const day=v=>new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const load=async set=>{const{data,error}=await supabase.rpc('get_site_updates');set(error?false:data||[])};

export default function UpdatesPage(){
 const[list,setList]=useState(null);
 useEffect(()=>{load(setList)},[]);
 return <main className="status-page"><section>
  <h1>NS Messenger updates</h1><p className="updates-version">You're on version <b>v{VERSION}</b></p>
  {list===null&&<p>Loading…</p>}{list===false&&<p>Couldn’t load updates. Try again shortly.</p>}
  {list&&['wip','added'].map(k=>{const items=list.filter(u=>u.status===k);return items.length?<React.Fragment key={k}><h2 className="updates-head">{LABELS[k]}</h2>{items.map(u=><div className="status-row" key={u.id}><span><b>{u.title}</b>{u.body&&<small>{u.body}</small>}{k==='added'&&<small>{day(u.created_at)}</small>}</span></div>)}</React.Fragment>:null})}
  <a href="/">← Back to NS Messenger</a>
  <footer className="site-slogan">Made by friends, for friends.<small className="site-free-note">We keep NS Messenger free for you. Please be kind and use it respectfully, so we never have to shut it down. 💙</small><small className="site-version">NS Messenger v{VERSION}</small></footer>
 </section></main>;
}

export function UpdatesAdmin(){
 const empty={id:null,title:'',body:'',status:'added'};
 const[list,setList]=useState([]),[form,setForm]=useState(empty),[busy,setBusy]=useState(false),[edit,setEdit]=useState(null),[armed,setArmed]=useState(null),[note,setNote]=useState('');
 useEffect(()=>{load(setList)},[]);
 async function send(u,status){setBusy(true);const{error}=await supabase.rpc('admin_panel_save_update',{p_id:u.id,p_title:u.title,p_body:u.body,p_status:status});setBusy(false);if(error){setNote(error.message);return}setNote('');if(!u.id)setForm(empty);setEdit(null);setArmed(null);load(setList)}
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Updates page</h2><p>Everyone can read this at <a href="/updates">/updates</a>, so don’t put private info here.</p></div></div>
  <form className="tool-form" onSubmit={e=>{e.preventDefault();send(form,form.status)}}><input required maxLength="100" placeholder="Title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/><input maxLength="500" placeholder="Short description (optional)" value={form.body} onChange={e=>setForm({...form,body:e.target.value})}/><select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="added">Added</option><option value="wip">Work in progress</option></select><button disabled={busy}>Add to page</button></form>
  {note&&<p className="error" role="alert">{note}</p>}
  {(list||[]).map(u=>edit?.id===u.id
   ?<form className="tool-form update-edit" key={u.id} onSubmit={e=>{e.preventDefault();send(edit,edit.status)}}><input required autoFocus maxLength="100" aria-label="Title" value={edit.title} onChange={e=>setEdit({...edit,title:e.target.value})}/><input maxLength="500" aria-label="Description" placeholder="Short description (optional)" value={edit.body||''} onChange={e=>setEdit({...edit,body:e.target.value})}/><select aria-label="Status" value={edit.status} onChange={e=>setEdit({...edit,status:e.target.value})}><option value="added">Added</option><option value="wip">Work in progress</option></select><button disabled={busy}>Save</button><button type="button" onClick={()=>setEdit(null)}>Cancel</button></form>
   :<div className="tool-row" key={u.id}><b>{u.title}</b><small>{LABELS[u.status]}</small><button type="button" onClick={()=>{setEdit(u);setArmed(null)}}>Edit</button><button type="button" className="danger" disabled={busy} onClick={()=>armed===u.id?send(u,null):setArmed(u.id)}>{armed===u.id?'Tap again to delete':'Delete'}</button></div>)}
 </section>;
}
