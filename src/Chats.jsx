import AdminStories from'./AdminStories';
import React,{useEffect,useRef,useState}from'react';
import{supabase}from'./supabase';
import{useLock,LockNotice}from'./useLock';

const when=v=>v?new Date(v).toLocaleString('en-GB'):'—';
async function call(name,args){const{data,error}=await supabase.rpc(name,args);if(error){window.alert(error.message);return null}return data}

function Gate({has,status,onDone}){
 const[pass,setPass]=useState(''),[admin,setAdmin]=useState(''),[change,setChange]=useState(false),[note,setNote]=useState(''),[busy,setBusy]=useState(false);
 const lock=useLock('messages');
 const setting=has('owner')&&(change||status.has_password===false);
 async function submit(e){
  e.preventDefault();if(lock.left)return;setBusy(true);setNote('');
  const{data,error}=setting?await supabase.rpc('admin_messages_set_password',{p_new:pass,p_admin_password:admin}):await supabase.rpc('admin_messages_unlock',{p_password:pass});
  setBusy(false);
  if(error){setNote(error.message);return}
  if(!data){const{data:wait}=await supabase.rpc('admin_lock_seconds');lock.start(setting?wait?.admin:wait?.messages);setNote(setting?'Wrong admin password.':'Wrong messages password.');return}
  setPass('');setAdmin('');setChange(false);if(setting)setNote('Saved. Now enter it to open messages.');onDone();
 }
 if(!status.has_password&&!has('owner'))return <p className="chat-empty">The owner has not set a messages password yet.</p>;
 return <form className="chat-gate" onSubmit={submit}>
  <h3>{setting?'Set a messages password':'Messages are locked'}</h3>
  <input type="password" required minLength={setting?12:1} maxLength="72" autoComplete="new-password" placeholder={setting?'New messages password (12+ characters)':'Messages password'} value={pass} onChange={e=>setPass(e.target.value)}/>
  {setting&&<input type="password" required autoComplete="off" placeholder="Your admin password, to confirm" value={admin} onChange={e=>setAdmin(e.target.value)}/>}
  <LockNotice left={lock.left}/><button disabled={busy||lock.left>0}>{setting?'Save password':'Unlock messages'}</button>
  {has('owner')&&status.has_password&&<button type="button" className="link" onClick={()=>{setChange(!change);setPass('');setNote('')}}>{change?'Cancel':'Change or reset messages password'}</button>}
  {note&&<p role="status">{note}</p>}
 </form>;
}

export default function Chats({has}){
 const[chats,setChats]=useState([]),[kind,setKind]=useState('all'),[q,setQ]=useState(''),[open,setOpen]=useState(null),[msgs,setMsgs]=useState([]),[members,setMembers]=useState([]),[status,setStatus]=useState(null),[find,setFind]=useState(''),[hits,setHits]=useState(null);
 const box=useRef(null),lastId=useRef(null);
 const canRead=has('view_messages'),unlocked=!!status?.unlocked;
 const load=async()=>setChats(await call('admin_panel_chats')||[]);
 const check=async()=>{if(!canRead)return;const{data}=await supabase.rpc('admin_messages_status');setStatus(data||null);if(!data?.unlocked){setMsgs([]);setHits(null)}};
 useEffect(()=>{load();check()},[]);
 useEffect(()=>{setMembers([]);if(!open||open.kind!=='group'||!has('delete_chats'))return;let live=true;call('admin_panel_group_members',{p_group_id:open.chat_id}).then(d=>{if(live)setMembers(d||[])});return()=>{live=false}},[open?.chat_id]);
 useEffect(()=>{setMsgs([]);lastId.current=null;if(!open||!unlocked)return;let live=true,timer;
  const poll=async()=>{const{data,error}=await supabase.rpc('admin_panel_chat_messages',{p_kind:open.kind,p_chat_id:open.chat_id});if(!live)return;if(error){check();return}setMsgs([...(data||[])].reverse());timer=setTimeout(poll,5000)};poll();
  return()=>{live=false;clearTimeout(timer)}},[open?.chat_id,unlocked]);
 useEffect(()=>{const last=msgs.at(-1)?.message_id;if(box.current&&last&&last!==lastId.current){box.current.scrollTop=box.current.scrollHeight;lastId.current=last}},[msgs]);
 async function lock(){if(await call('admin_messages_lock')){setMsgs([]);setHits(null);setFind('');await check()}}
 async function search(e){e.preventDefault();if(!find.trim()){setHits(null);return}const d=await call('admin_panel_message_history',{p_search:find.trim(),p_limit:100,p_offset:0});if(d)setHits(d);else check()}
 async function remove(){if(!window.confirm('Permanently delete the chat “'+open.label+'” and all its messages?'))return;if(await call('admin_panel_delete_chat',{p_kind:open.kind,p_chat_id:open.chat_id})){setOpen(null);load()}}
 async function kick(m){if(!window.confirm('Remove @'+m.username+' from this group?'))return;const d=await call('admin_panel_group_members',{p_group_id:open.chat_id,p_remove:m.user_id});if(d)setMembers(d)}
 async function addMember(e){e.preventDefault();const form=e.currentTarget,name=form.elements.username.value.trim();if(!name)return;if(await call('admin_panel_group_add',{p_group_id:open.chat_id,p_username:name})){form.reset();setMembers(await call('admin_panel_group_members',{p_group_id:open.chat_id})||[])}}
 async function streak(){const label=open.kind==='group'?'group-chat':'direct-chat';const v=window.prompt('Set '+label+' streak in days (leave empty to return to automatic):',open.streak??'');if(v===null)return;const n=v.trim()===''?null:Number(v);if(n!==null&&(!Number.isSafeInteger(n)||n<0)){window.alert('Enter a whole number, 0 or more.');return}if(await call('admin_panel_set_streak',{p_chat_id:open.chat_id,p_streak:n})){setOpen({...open,streak:n});load()}}
 const shown=chats.filter(c=>(kind==='all'||c.kind===kind)&&c.label.toLowerCase().includes(q.toLowerCase()));
 return <><section className="admin-panel"><div className="admin-panel-head"><div><h2>Messages and groups</h2><p>Pick a chat on the side. Viewing is logged.</p></div><div className="chat-head-actions">{unlocked&&<button onClick={lock}>🔒 Lock messages</button>}<button onClick={()=>{load();check()}}>Reload</button></div></div>
  <div className={'chat-viewer'+(open?' has-open':'')}>
   <aside>
    <div className="chat-side-tools"><select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All chats</option><option value="direct">Direct</option><option value="group">Groups</option></select><input placeholder="Search name or group" value={q} onChange={e=>setQ(e.target.value)}/>
     {unlocked&&<form onSubmit={search}><input placeholder="Search message text" value={find} onChange={e=>{setFind(e.target.value);if(!e.target.value)setHits(null)}}/></form>}</div>
    <div className="chat-side-list">{hits?<>{hits.map(h=><button key={h.message_id} onClick={()=>{const c=chats.find(c=>c.chat_id===h.conversation_id);if(c)setOpen(c)}}><b>@{h.sender_username} → {h.recipient_label}</b><small>{h.message_content}</small></button>)}{!hits.length&&<p>No matches.</p>}</>
     :<>{shown.map(c=><button key={c.chat_id} className={open?.chat_id===c.chat_id?'selected':''} onClick={()=>setOpen(c)}><b>{c.label}</b><small>{c.kind} · {c.messages} messages · {when(c.last_at)}</small></button>)}{!shown.length&&<p>No chats found.</p>}</>}</div>
   </aside>
   <div className="chat-main">
    {open&&<><div className="chat-main-head"><button className="chat-back" onClick={()=>setOpen(null)}>←</button><b>{open.label}</b>{has('streaks')&&<button onClick={streak}>Streak{open.streak!=null?' ('+open.streak+')':''}</button>}{has('delete_chats')&&<button className="danger" onClick={remove}>Delete chat</button>}</div>
     {!!members.length&&<div className="chat-members">{members.map(m=><button key={m.user_id} onClick={()=>kick(m)} title="Remove from group">@{m.username} ✕</button>)}</div>}{open.kind==='group'&&has('delete_chats')&&<form className="group-add" key={open.chat_id} onSubmit={addMember}><input name="username" placeholder="Add someone by username" autoCapitalize="none" autoCorrect="off"/><button>Add to group</button></form>}</>}
    {canRead&&status&&!unlocked?<Gate has={has} status={status} onDone={check}/>
     :!open?<p className="chat-empty">Select a chat.</p>
     :!canRead?<p className="chat-empty">You can manage this chat but not read it.</p>
     :<div className="chat-thread" ref={box}>{msgs.map(m=><article key={m.message_id}><small><b>@{m.sender}</b> · {when(m.sent_at)}</small><div>{m.content}</div></article>)}{!msgs.length&&<p className="chat-empty">No messages.</p>}</div>}
   </div>
  </div></section>{canRead&&unlocked&&<AdminStories/>}</>;
}
