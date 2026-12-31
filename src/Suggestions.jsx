import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';
import{VERSION}from'./version';
import'./suggestions.css';

// /suggestions: members send ideas to the admin team and see how each one is going.
const CATS=[['idea','💡 Idea'],['feature','✨ New feature'],['design','🎨 Look & feel'],['bug','🐞 Something’s broken'],['other','💬 Other']];
const STATUS={new:['Sent','#94a3b8'],planned:['Planned','#a78bfa'],done:['Done','#4ade80'],declined:['Not doing','#f87171']};
const when=v=>new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
export const statusLabel=s=>STATUS[s]||STATUS.new;
export const categoryLabel=c=>(CATS.find(x=>x[0]===c)||CATS[0])[1];

export default function SuggestionsPage(){
 const[session,setSession]=useState(undefined),[title,setTitle]=useState(''),[body,setBody]=useState(''),[cat,setCat]=useState('idea'),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[mine,setMine]=useState([]);
 const load=async()=>{const{data}=await supabase.rpc('my_suggestions');setMine(data||[])};
 useEffect(()=>{supabase.auth.getSession().then(({data})=>{setSession(data?.session||null);if(data?.session)load()})},[]);
 const send=async e=>{e.preventDefault();setErr('');setMsg('');
  if(title.trim().length<3){setErr('Give your suggestion a short title (at least 3 characters).');return}
  setBusy(true);const{error}=await supabase.rpc('submit_suggestion',{p_title:title.trim().slice(0,80),p_body:body.trim().slice(0,1000),p_category:cat});setBusy(false);
  if(error){setErr(/today/.test(error.message||'')?error.message:'Your suggestion couldn’t be sent. Try again in a moment.');return}
  setTitle('');setBody('');setCat('idea');setMsg('Thanks! Your suggestion has gone to the NS Messenger team. 💜');load()};
 return <main className="sugg-page">
  <header className="sugg-head"><a href="/" className="sugg-back">← Back to NS Messenger</a><img src="/ns-logo-96.png" alt="" width="64" height="64"/><h1>Suggestions</h1><p>Got an idea to make NS Messenger better? Tell us. Every suggestion is read by the team.</p></header>
  {session===undefined?<p className="sugg-muted">Loading…</p>:!session?<section className="sugg-card"><h2>Sign in to send a suggestion</h2><p className="sugg-muted">Suggestions are linked to your account so we can reply to you.</p><a className="sugg-btn" href="/">Sign in</a></section>:<>
   <form className="sugg-card" onSubmit={send}>
    <h2>Send a suggestion</h2>
    <label>What kind of suggestion?<span className="sugg-cats">{CATS.map(([v,l])=><button type="button" key={v} className={cat===v?'on':''} aria-pressed={cat===v} onClick={()=>setCat(v)}>{l}</button>)}</span></label>
    <label>Title<input value={title} maxLength={80} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Let us react to messages with emojis"/></label>
    <label>Tell us more <small>(optional)</small><textarea value={body} maxLength={1000} rows={5} onChange={e=>setBody(e.target.value)} placeholder="What would it do, and why would it help?"/><small className="sugg-count">{body.length}/1000</small></label>
    {err&&<p className="sugg-err" role="alert">{err}</p>}{msg&&<p className="sugg-ok" role="status">{msg}</p>}
    <button className="sugg-btn" disabled={busy}>{busy?'Sending…':'Send suggestion'}</button>
   </form>
   <section className="sugg-card"><h2>Your suggestions</h2>
    {mine.length?<ul className="sugg-list">{mine.map(s=>{const[l,c]=statusLabel(s.status);return <li key={s.id}><div className="sugg-row"><b>{s.title}</b><span className="sugg-status" style={{color:c,borderColor:c}}>{l}</span></div><small className="sugg-muted">{categoryLabel(s.category)} · {when(s.created_at)}</small>{s.body&&<p>{s.body}</p>}{s.admin_reply&&<p className="sugg-reply"><b>Reply from the team:</b> {s.admin_reply}</p>}</li>})}</ul>:<p className="sugg-muted">You haven’t sent any yet. Your first one could be the next big update!</p>}
   </section>
  </>}
  <footer className="sugg-foot">Made by friends, for friends. <small>NS Messenger v{VERSION}</small></footer>
 </main>;
}
