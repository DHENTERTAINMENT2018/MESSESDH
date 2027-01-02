import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

const fmt=v=>v?new Date(v).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';

// Every page of NS Messenger, so admins can jump straight to any of them.
export const SITES=[
 {group:'Member pages',items:[
  ['💬','Messenger','/','Chats, stories and friends'],
  ['👥','Group chats','/groups','The full group chat page'],
  ['🎮','Games','/games','Games with friends'],
  ['✨','What\'s new','/updates','Release notes members see'],
  ['❓','Help','/help','Install and notification guides'],
  ['🟢','Status page','/status','Live service health'],
  ['🛟','Support','/support','Members contact the admin team'],
  ['▶️','About','/about','Intro video and case study'],
  ['💡','Suggestions','/suggestions','Members send ideas to the team'],
 ]},
 {group:'Admin pages',items:[
  ['🛡️','Admin console','/admin','You are here'],
  ['🗑️','Deletion controls','/admin/deletion','Owner only'],
  ['💷','Money','/money','Finance dashboard'],
  ['📺','Business page','/admin/businesspage','Everything D.H Entertainment does, on autoplay'],
  ['🔑','Admin sign-in','/secretlogin','Works during login lockdown'],
 ]},
 {group:'Previews',items:[
  ['🥂','Simply Prosecco','/simplyproseccoapp','Events, staff, stock and vans'],
 ]},
 {group:'Addresses',items:[
  ['🌐','nsmessages.co.uk','https://nsmessages.co.uk','Main address'],
  ['↪️','Old address','https://messages.dhentertainment.co.uk','Shows the "we\'ve moved" screen'],
 ]},
];

export function AdminSites(){
 return <section className="admin-panel admin-sites"><div className="admin-panel-head"><div><h2>Sites</h2><p>Every page of NS Messenger. They open in a new tab, so this panel stays unlocked.</p></div></div>
  {SITES.map(g=><div key={g.group} className="admin-sites-group"><h3>{g.group}</h3><div className="admin-sites-grid">
   {g.items.map(([icon,name,href,desc])=><a key={href} className="admin-site" href={href} target="_blank" rel="noopener"><span className="admin-site-icon">{icon}</span><span><b>{name}</b><small>{desc}</small><code>{href.replace('https://','')}</code></span></a>)}
  </div></div>)}
 </section>;
}

const DURATIONS=[['1 hour',60],['6 hours',360],['24 hours',1440],['7 days',10080],['30 days',43200],['Until I turn it back on',52560000]];

// Voice notes switch: off for any amount of time, plus today's numbers.
export function AdminVoice({onChange}){
 const[info,setInfo]=useState(null),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[amount,setAmount]=useState('2'),[unit,setUnit]=useState('60');
 const load=async()=>{const{data,error}=await supabase.rpc('admin_voice_overview');if(error)setErr(error.message);else{setInfo(data);onChange?.(data)}};
 useEffect(()=>{load()},[]);
 const set=async mins=>{setBusy(true);setErr('');const{error}=await supabase.rpc('admin_set_voice_disabled',{p_minutes:mins});if(error)setErr(error.message);await load();setBusy(false)};
 const custom=()=>{const n=Math.floor(Number(amount));if(!n||n<1){setErr('Enter how long, for example 2 hours.');return}set(n*Number(unit))};
 const off=!!info?.disabled_until,forever=off&&new Date(info.disabled_until)-Date.now()>1000*86400*365*5;
 return <section className="admin-panel admin-voice"><div className="admin-panel-head"><div><h2>🎤 Voice notes</h2><p>Members can send 10-second voice notes: 5 a day each in chats, and 15 a day per group. Each plays once, then it's deleted.</p></div><strong className={off?'is-off':'is-on'}>{info?off?'OFF':'ON':'…'}</strong></div>
  {info&&<div className="admin-voice-stats"><div><b>{info.today}</b><small>sent today</small></div><div><b>{info.waiting}</b><small>waiting to be listened to</small></div><div><b>{off?(forever?'Until turned on':fmt(info.disabled_until)):'Now'}</b><small>{off?'turned off until':'available'}</small></div></div>}
  {off?<div className="admin-row-actions"><button disabled={busy} onClick={()=>set(0)}>Turn voice notes back ON</button></div>:<>
   <p className="admin-label">Turn voice notes off for…</p>
   <div className="admin-row-actions admin-voice-quick">{DURATIONS.map(([label,mins])=><button key={label} className={mins>=52560000?'danger':''} disabled={busy} onClick={()=>set(mins)}>{label}</button>)}</div>
   <div className="admin-voice-custom"><label>Or choose your own<span><input type="number" min="1" max="9999" value={amount} onChange={e=>setAmount(e.target.value)}/><select value={unit} onChange={e=>setUnit(e.target.value)}><option value="1">minutes</option><option value="60">hours</option><option value="1440">days</option><option value="10080">weeks</option></select><button disabled={busy} onClick={custom}>Turn off</button></span></label></div>
  </>}
  {err&&<p className="admin-error">{err}</p>}
  <p className="admin-muted">While voice notes are off, the mic button disappears for everyone. Voice notes already sent can still be played.</p>
 </section>;
}

// Live switches shown at the top of the Overview, so you can see at a glance what's on.
export function AdminSwitches({maintenance,announcement,glitch,voice,go}){
 const items=[
  ['Messaging',maintenance?.enabled?'Paused':'Working',!maintenance?.enabled,'site'],
  ['Sign-in',maintenance?.login_disabled?'Locked down':'Open',!maintenance?.login_disabled,'site'],
  ['Sign-ups',maintenance?.signup_disabled?'Off':'Open',!maintenance?.signup_disabled,'site'],
  ['Voice notes',voice?voice.disabled_until?'Off':'On':'…',!voice?.disabled_until,'voice'],
  ['Offline notice',announcement?.enabled?'Showing':'Hidden',!announcement?.enabled,'site'],
  ['Breakdown mode',glitch?'Level '+glitch:'Off',!glitch,'site'],
 ];
 return <section className="admin-switches">{items.map(([name,state,ok,tab])=><button type="button" key={name} className={ok?'ok':'warn'} onClick={()=>go(tab)}><i/><span><small>{name}</small><b>{state}</b></span></button>)}</section>;
}

// Suggestions from members: read, set a status and reply.
const SUG_STATUS=[['new','New'],['planned','Planned'],['done','Done'],['declined','Not doing']];
export function AdminSuggestions(){
 const[list,setList]=useState(null),[filter,setFilter]=useState('open'),[err,setErr]=useState(''),[drafts,setDrafts]=useState({}),[saving,setSaving]=useState('');
 const load=async()=>{const{data,error}=await supabase.rpc('admin_suggestions');if(error)setErr(error.message);else setList(data||[])};
 useEffect(()=>{load()},[]);
 const save=async(s,status)=>{setSaving(s.id);const reply=drafts[s.id]??s.admin_reply??'';const{error}=await supabase.rpc('admin_update_suggestion',{p_id:s.id,p_status:status||s.status,p_reply:reply});if(error)setErr(error.message);await load();setSaving('')};
 const shown=(list||[]).filter(s=>filter==='all'?true:filter==='open'?['new','planned'].includes(s.status):s.status===filter);
 const counts=k=>(list||[]).filter(s=>k==='open'?['new','planned'].includes(s.status):k==='all'||s.status===k).length;
 return <section className="admin-panel admin-sugg"><div className="admin-panel-head"><div><h2>💡 Suggestions</h2><p>Ideas members send from <a href="/suggestions" target="_blank" rel="noopener">/suggestions</a>. Only the person who sent it sees your status and reply.</p></div></div>
  <div className="admin-sugg-filters">{[['open','Open'],['new','New'],['planned','Planned'],['done','Done'],['declined','Not doing'],['all','All']].map(([k,l])=><button type="button" key={k} className={filter===k?'on':''} onClick={()=>setFilter(k)}>{l} <span>{counts(k)}</span></button>)}</div>
  {err&&<p className="admin-error">{err}</p>}
  {list===null?<p className="admin-muted">Loading…</p>:!shown.length?<p className="admin-muted">Nothing here.</p>:<div className="admin-sugg-list">{shown.map(s=><article key={s.id} className={'admin-sugg-item st-'+s.status}>
   <div className="admin-sugg-top"><b>{s.title}</b><small>@{s.username||'deleted account'} · {s.category} · {fmt(s.created_at)}</small></div>
   {s.body&&<p>{s.body}</p>}
   <div className="admin-sugg-status">{SUG_STATUS.map(([k,l])=><button type="button" key={k} className={s.status===k?'on':''} disabled={saving===s.id} onClick={()=>save(s,k)}>{l}</button>)}</div>
   <label>Reply to @{s.username||'member'} <small>(optional, they’ll see it on their suggestions page)</small><textarea rows={2} maxLength={600} value={drafts[s.id]??s.admin_reply??''} onChange={e=>setDrafts(d=>({...d,[s.id]:e.target.value}))}/></label>
   <div className="admin-row-actions"><button type="button" disabled={saving===s.id} onClick={()=>save(s)}>{saving===s.id?'Saving…':'Save reply'}</button></div>
  </article>)}</div>}
 </section>;
}
