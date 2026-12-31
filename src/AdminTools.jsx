import React,{useEffect,useState}from'react';
import{supabase,functionError}from'./supabase';
import Chats from'./Chats';
import{StatusAdmin}from'./Status';
import{UpdatesAdmin}from'./Updates';
import DayOneAdmin from'./DayOneAdmin';

const PERMS={view_users:'See accounts',moderate:'Ban and unban',delete_users:'Delete users',view_messages:'View messages (needs messages password)',delete_chats:'Delete chats and manage groups',support:'Support inbox',reports:'Reports',announcements:'Announcements',maintenance:'Maintenance mode',streaks:'Edit streaks'};
const when=v=>v?new Date(v).toLocaleString('en-GB'):'—';
async function call(name,args){const{data,error}=await supabase.rpc(name,args);if(error){window.alert(error.message);return null}return data}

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
  <div className="tool-filters"><select value={user} onChange={e=>setUser(e.target.value)}><option value="">Choose a person…</option>{users.filter(u=>u.role!=='admin'&&!['daniel','luke_r'].includes(u.username)).map(u=><option key={u.user_id} value={u.user_id}>@{u.username}</option>)}</select><select value={role} onChange={e=>setRole(e.target.value)}><option value="">Choose a role…</option>{data.roles.map(r=><option key={r.name}>{r.name}</option>)}</select><button disabled={!user||!role} onClick={()=>assign(user,role)}>Give role</button></div>
  {users.filter(u=>['daniel','luke_r'].includes(u.username)).map(u=><div className="tool-row" key={u.user_id}><b>@{u.username}</b><small>Super Admin · protected account</small></div>)}{data.members.map(m=><div className="tool-row" key={m.user_id}><b>@{m.username}</b><small>{m.role_name}</small><button className="danger" onClick={()=>assign(m.user_id,null)}>Remove admin</button></div>)}</section>
  <section className="admin-panel"><div className="admin-panel-head"><div><h2>Staff activity</h2><p>Latest changes to roles, chats and streaks.</p></div><button onClick={load}>Reload</button></div><div className="tool-messages">{log.map((l,i)=><p key={i}><b>@{l.username||'deleted'}</b> {l.action} <small>{when(l.created_at)} · {l.detail}</small></p>)}{!log.length&&<p>Nothing yet.</p>}</div></section></>;
}

function SignupSwitch(){
 const[off,setOff]=useState(null);
 const load=async()=>{const d=await call('get_maintenance_status');if(d)setOff(!!d.signup_disabled)};
 useEffect(()=>{load()},[]);
 async function flip(){if(await call('admin_panel_set_signup',{p_disabled:!off}))load()}
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Public sign-up: {off===null?'…':off?'OFF':'ON'}</h2><p>Stops people creating accounts on the website. You can still create accounts here.</p></div><button disabled={off===null} onClick={flip}>{off?'Turn sign-up on':'Turn sign-up off'}</button></div></section>;
}

function CreateUser(){
 const[username,setUsername]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function submit(e){
  e.preventDefault();setBusy(true);setMessage('');
  const{data,error}=await supabase.functions.invoke('admin-create-user',{body:{username:username.trim().toLowerCase(),password}});
  if(error||data?.error){setMessage(data?.error||await functionError(error,'Could not create account.'));setBusy(false);return}
  setMessage(data?.warning||'Account created successfully: @'+(data?.username||username.trim()));
  setUsername('');setPassword('');setBusy(false);
 }
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Create a user account</h2><p>Create a standard member account directly. Only the owner can use this tool.</p></div></div>
  <form className="tool-form create-user" onSubmit={submit}>
   <input required minLength="3" maxLength="24" pattern="[A-Za-z0-9_]+([.\-][A-Za-z0-9_]+)*" autoComplete="off" placeholder="Username (3–24 letters, numbers, _ . -)" value={username} onChange={e=>setUsername(e.target.value)}/>
   <input required minLength="12" maxLength="128" type="password" autoComplete="new-password" placeholder="Temporary password (at least 12 characters)" value={password} onChange={e=>setPassword(e.target.value)}/>
   <button disabled={busy}>{busy?'Creating account…':'Create member account'}</button>
  </form>
  {message&&<p className="admin-muted create-note" role="status">{message}</p>}
  <p className="admin-muted create-note">This creates a normal member account, not an administrator. Give the username and temporary password to the intended person privately. They should change the password after signing in if password-change settings are available.</p>
 </section>;
}

export default function AdminTools({tab,has,users}){
 if(tab==='site')return has('maintenance')?<><StatusAdmin/><UpdatesAdmin/><SignupSwitch/></>:null;
 if(tab==='users')return <>{has('owner')&&<CreateUser/>}{has('owner')&&<DayOneAdmin users={users}/>}{has('owner')&&<Roles users={users}/>}</>;
 if(tab==='messages'&&(has('view_messages')||has('delete_chats')||has('streaks')))return <Chats has={has}/>;
 return null;
}
