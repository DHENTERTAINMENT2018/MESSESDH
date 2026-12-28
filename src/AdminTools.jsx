import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

const PERMS={view_users:'See accounts',moderate:'Ban and unban',delete_users:'Delete users',view_messages:'View chats live',delete_chats:'Delete chats and manage groups',support:'Support inbox',reports:'Reports',announcements:'Announcements',maintenance:'Maintenance mode',streaks:'Edit streaks'};
const when=v=>v?new Date(v).toLocaleString('en-GB'):'—';
async function call(name,args){const{data,error}=await supabase.rpc(name,args);if(error){window.alert(error.message);return null}return data}

function Chats({has}){
 const[chats,setChats]=useState([]),[kind,setKind]=useState('all'),[q,setQ]=useState(''),[open,setOpen]=useState(null),[msgs,setMsgs]=useState([]),[members,setMembers]=useState([]);
 const load=async()=>setChats(await call('admin_panel_chats')||[]);
 useEffect(()=>{load()},[]);
 useEffect(()=>{setMsgs([]);setMembers([]);if(!open)return;let live=true,timer;
  if(open.kind==='group'&&has('delete_chats'))call('admin_panel_group_members',{p_group_id:open.chat_id}).then(d=>{if(live)setMembers(d||[])});
  if(has('view_messages')){const poll=async()=>{const{data,error}=await supabase.rpc('admin_panel_chat_messages',{p_kind:open.kind,p_chat_id:open.chat_id});if(!live||error)return;setMsgs(data||[]);timer=setTimeout(poll,5000)};poll()}
  return()=>{live=false;clearTimeout(timer)}},[open?.chat_id]);
 async function remove(){if(!window.confirm('Permanently delete the chat “'+open.label+'” and all its messages?'))return;if(await call('admin_panel_delete_chat',{p_kind:open.kind,p_chat_id:open.chat_id})){setOpen(null);load()}}
 async function kick(m){if(!window.confirm('Remove @'+m.username+' from this group?'))return;const d=await call('admin_panel_group_members',{p_group_id:open.chat_id,p_remove:m.user_id});if(d)setMembers(d)}
 async function streak(){const label=open.kind==='group'?'group-chat':'direct-chat';const v=window.prompt('Set '+label+' streak in days (leave empty to return to automatic):',open.streak??'');if(v===null)return;const n=v.trim()===''?null:Number(v);if(n!==null&&(!Number.isSafeInteger(n)||n<0)){window.alert('Enter a whole number, 0 or more.');return}if(await call('admin_panel_set_streak',{p_chat_id:open.chat_id,p_streak:n})){setOpen({...open,streak:n});load()}}
 const shown=chats.filter(c=>(kind==='all'||c.kind===kind)&&c.label.toLowerCase().includes(q.toLowerCase()));
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Chats and groups</h2><p>{has('view_messages')?'Open a chat to watch it update every few seconds. Viewing is logged.':'Select a chat to manage it.'}</p></div><button onClick={load}>Reload</button></div>
  <div className="tool-filters"><select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All chats</option><option value="direct">Direct</option><option value="group">Groups</option></select><input placeholder="Search name or group" value={q} onChange={e=>setQ(e.target.value)}/></div>
  <div className="tool-split"><div className="tool-list">{shown.map(c=><button key={c.chat_id} className={open?.chat_id===c.chat_id?'selected':''} onClick={()=>setOpen(c)}><b>{c.label}</b><small>{c.kind} · {c.messages} messages · {when(c.last_at)}</small></button>)}{!shown.length&&<p>No chats found.</p>}</div>
  <div>{open?<><h3>{open.label}</h3><div className="tool-actions">{has('streaks')&&<button onClick={streak}>Edit {open.kind==='group'?'group streak':'streak'}{open.streak!=null?' (set to '+open.streak+')':''}</button>}{has('delete_chats')&&<button className="danger" onClick={remove}>Delete chat</button>}</div>
   {!!members.length&&<div className="tool-actions">{members.map(m=><button key={m.user_id} onClick={()=>kick(m)} title="Remove from group">@{m.username} ✕</button>)}</div>}
   {has('view_messages')&&<div className="tool-messages">{msgs.map(m=><p key={m.message_id}><b>@{m.sender}</b> <small>{when(m.sent_at)}</small><br/>{m.content}</p>)}{!msgs.length&&<p>No messages.</p>}</div>}</>:<p>Select a chat.</p>}</div></div></section>;
}

function Roles({users}){
 const[data,setData]=useState({roles:[],members:[]}),[name,setName]=useState(''),[perms,setPerms]=useState([]),[user,setUser]=useState(''),[role,setRole]=useState(''),[log,setLog]=useState([]);
 const load=async()=>{const d=await call('admin_panel_roles');if(d)setData(d);setLog(await call('admin_panel_activity')||[])};
 useEffect(()=>{load()},[]);
 async function save(e){e.preventDefault();if(await call('admin_panel_save_role',{p_name:name,p_permissions:perms})){setName('');setPerms([]);load()}}
 async function drop(r){if(window.confirm('Delete the role “'+r+'”? Everyone with it loses admin access.')&&await call('admin_panel_save_role',{p_name:r,p_permissions:null}))load()}
 async function assign(id,r){if(await call('admin_panel_assign_role',{p_user_id:id,p_role:r}))load()}
 return <><section className="admin-panel"><div className="admin-panel-head"><div><h2>Admin roles</h2><p>Make a role, tick what it can do, then give it to someone. They open /admin and create their own admin password.</p></div></div>
  <form className="tool-form" onSubmit={save}><input required minLength="2" maxLength="30" placeholder="Role name, e.g. Moderator" value={name} onChange={e=>setName(e.target.value)}/><div className="tool-checks">{Object.entries(PERMS).map(([k,v])=><label key={k}><input type="checkbox" checked={perms.includes(k)} onChange={e=>setPerms(p=>e.target.checked?[...p,k]:p.filter(x=>x!==k))}/>{v}</label>)}</div><button>Save role</button></form>
  {data.roles.map(r=><div className="tool-row" key={r.name}><b>{r.name}</b><small>{r.permissions.map(p=>PERMS[p]).join(', ')||'No permissions'}</small><button onClick={()=>{setName(r.name);setPerms(r.permissions)}}>Edit</button><button className="danger" onClick={()=>drop(r.name)}>Delete</button></div>)}
  <div className="tool-filters"><select value={user} onChange={e=>setUser(e.target.value)}><option value="">Choose a person…</option>{users.filter(u=>u.role!=='admin').map(u=><option key={u.user_id} value={u.user_id}>@{u.username}</option>)}</select><select value={role} onChange={e=>setRole(e.target.value)}><option value="">Choose a role…</option>{data.roles.map(r=><option key={r.name}>{r.name}</option>)}</select><button disabled={!user||!role} onClick={()=>assign(user,role)}>Give role</button></div>
  {data.members.map(m=><div className="tool-row" key={m.user_id}><b>@{m.username}</b><small>{m.role_name}</small><button className="danger" onClick={()=>assign(m.user_id,null)}>Remove admin</button></div>)}</section>
  <section className="admin-panel"><div className="admin-panel-head"><div><h2>Staff activity</h2><p>Latest changes to roles, chats and streaks.</p></div><button onClick={load}>Reload</button></div><div className="tool-messages">{log.map((l,i)=><p key={i}><b>@{l.username||'deleted'}</b> {l.action} <small>{when(l.created_at)} · {l.detail}</small></p>)}{!log.length&&<p>Nothing yet.</p>}</div></section></>;
}

function CreateUser(){
 const[username,setUsername]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function submit(e){
  e.preventDefault();setBusy(true);setMessage('');
  const{data,error}=await supabase.functions.invoke('admin-create-user',{body:{username:username.trim().toLowerCase(),password}});
  if(error||data?.error){setMessage(data?.error||error?.message||'Could not create account.');setBusy(false);return}
  setMessage(data?.warning||'Account created successfully: @'+(data?.username||username.trim()));
  setUsername('');setPassword('');setBusy(false);
 }
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Create a user account</h2><p>Create a standard member account directly. Only the owner can use this tool.</p></div></div>
  <form className="tool-form create-user" onSubmit={submit}>
   <input required minLength="3" maxLength="24" pattern="[A-Za-z0-9_]+" autoComplete="off" placeholder="Username (3–24 letters, numbers or underscores)" value={username} onChange={e=>setUsername(e.target.value)}/>
   <input required minLength="12" maxLength="128" type="password" autoComplete="new-password" placeholder="Temporary password (at least 12 characters)" value={password} onChange={e=>setPassword(e.target.value)}/>
   <button disabled={busy}>{busy?'Creating account…':'Create member account'}</button>
  </form>
  {message&&<p className="admin-muted create-note" role="status">{message}</p>}
  <p className="admin-muted create-note">This creates a normal member account, not an administrator. Give the username and temporary password to the intended person privately. They should change the password after signing in if password-change settings are available.</p>
 </section>;
}

export default function AdminTools({has,users}){return <>{has('owner')&&<CreateUser/>}{(has('view_messages')||has('delete_chats')||has('streaks'))&&<Chats has={has}/>}{has('owner')&&<Roles users={users}/>}</>}
