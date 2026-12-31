import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

const when=v=>new Date(v).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

export default function AdminStories(){
 const[list,setList]=useState(null),[note,setNote]=useState('');
 const load=async()=>{const{data,error}=await supabase.rpc('admin_panel_stories');setNote(error?.message||'');setList(data||[])};
 useEffect(()=>{load()},[]);
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Stories</h2><p>All live stories, including private ones. Viewing is logged.</p></div><button type="button" onClick={load}>Reload</button></div>
  {note&&<p className="admin-error">{note}</p>}{list&&!list.length&&!note&&<p>No live stories.</p>}
  <div className="admin-stories">{(list||[]).map(s=><article key={s.story_id}><small><b>@{s.author}</b> · {when(s.created_at)} · {s.visibility}</small><p>{s.body}</p><small>Ends {when(s.expires_at)}</small></article>)}</div>
 </section>;
}
