import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

const LABELS={wip:'Work in progress',added:'Added'};
const day=v=>new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const load=async set=>{const{data,error}=await supabase.rpc('get_site_updates');set(error?false:data||[])};

export default function UpdatesPage(){
 const[list,setList]=useState(null);
 useEffect(()=>{load(setList)},[]);
 return <main className="status-page updates-scene"><section>
  <h1>NS Messenger updates</h1>
  {list===null&&<p>Loading…</p>}{list===false&&<p>Couldn’t load updates. Try again shortly.</p>}
  {list&&['wip','added'].map(k=>{const items=list.filter(u=>u.status===k);return items.length?<React.Fragment key={k}><h2 className="updates-head">{LABELS[k]}</h2>{items.map(u=><div className="status-row" key={u.id}><span><b>{u.title}</b>{u.body&&<small>{u.body}</small>}{k==='added'&&<small>{day(u.created_at)}</small>}</span></div>)}</React.Fragment>:null})}
  <a href="/">← Back to NS Messenger</a>
  <footer className="site-slogan">Made by friends, for friends.</footer>
 </section></main>;
}

export function UpdatesAdmin(){
 const empty={id:null,title:'',body:'',status:'added'};
 const[list,setList]=useState([]),[form,setForm]=useState(empty),[busy,setBusy]=useState(false);
 useEffect(()=>{load(setList)},[]);
 async function send(u,status){setBusy(true);const{error}=await supabase.rpc('admin_panel_save_update',{p_id:u.id,p_title:u.title,p_body:u.body,p_status:status});setBusy(false);if(error){window.alert(error.message);return}setForm(empty);load(setList)}
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Updates page</h2><p>Everyone can read this at <a href="/updates">/updates</a>, so don’t put private info here.</p></div></div>
  <form className="tool-form" onSubmit={e=>{e.preventDefault();send(form,form.status)}}><input required maxLength="100" placeholder="Title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})}/><input maxLength="500" placeholder="Short description (optional)" value={form.body} onChange={e=>setForm({...form,body:e.target.value})}/><select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="added">Added</option><option value="wip">Work in progress</option></select><button disabled={busy}>{form.id?'Save changes':'Add to page'}</button>{form.id&&<button type="button" onClick={()=>setForm(empty)}>Cancel</button>}</form>
  {(list||[]).map(u=><div className="tool-row" key={u.id}><b>{u.title}</b><small>{LABELS[u.status]}</small><button type="button" onClick={()=>setForm(u)}>Edit</button><button type="button" className="danger" disabled={busy} onClick={()=>window.confirm('Remove “'+u.title+'”?')&&send(u,null)}>Delete</button></div>)}
 </section>;
}
