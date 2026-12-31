import React,{useEffect,useState}from'react';
import{VERSION}from'./version';
import{supabase}from'./supabase';

export const STATES={operational:['Operational','#16845c'],issues:['Possible issues','#d29200'],degraded:['Having problems','#d9641e'],offline:['Offline','#c23b4a']};
const when=v=>new Date(v).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

export default function StatusPage(){
 const[list,setList]=useState(null),[failed,setFailed]=useState(false),[checked,setChecked]=useState(null);
 useEffect(()=>{let live=true;const load=async()=>{const{data,error}=await supabase.rpc('get_service_statuses');if(!live)return;setFailed(!!error);if(!error){setList(data||[]);setChecked(new Date())}};load();const t=setInterval(load,30000);return()=>{live=false;clearInterval(t)}},[]);
 const rank=['operational','issues','degraded','offline'],worst=(list||[]).reduce((w,s)=>Math.max(w,rank.indexOf(s.state)),0),down=(list||[]).filter(s=>s.state==='offline').length;
 const headline=failed?'Can’t reach our servers':!list?'Checking…':worst===0?'All systems operational':down===list.length?'Services are offline':worst===3?'Some services are offline':worst===2?'Some services are having problems':'Some services may have issues';
 return <main className="status-page"><section>
  <h1>NS Messenger status</h1>
  <div className="status-head" style={{background:failed?STATES.offline[1]:!list?'#52657d':STATES[rank[worst]][1]}} role="status">{headline}</div>
  {(list||[]).map(s=><div className="status-row" key={s.key}><span><b>{s.name}</b>{s.note&&<small>{s.note}</small>}</span><em style={{color:STATES[s.state][1]}}><i style={{background:STATES[s.state][1]}}/>{STATES[s.state][0]}</em></div>)}
  <p>{checked?'Checked '+when(checked)+' · updates every 30 seconds':''}</p>
  <a href="/">← Back to NS Messenger</a>
  <footer className="site-slogan">Made by friends, for friends.<small className="site-free-note">We keep NS Messenger free for you. Please be kind and use it respectfully, so we never have to shut it down. 💙</small><small className="site-version">NS Messenger v{VERSION}</small></footer>
 </section></main>;
}
export function StatusLink(){return <a className="status-link" href="/status"><i/>Service status</a>}

export function StatusAdmin(){
 const[list,setList]=useState([]),[busy,setBusy]=useState('');
 const load=async()=>{const{data}=await supabase.rpc('get_service_statuses');setList(data||[])};
 useEffect(()=>{load()},[]);
 const edit=(key,patch)=>setList(l=>l.map(s=>s.key===key?{...s,...patch}:s));
 async function save(s){setBusy(s.key);const{error}=await supabase.rpc('admin_panel_set_service_status',{p_key:s.key,p_state:s.state,p_note:s.note});if(error)window.alert(error.message);await load();setBusy('')}
 async function all(state){if(!window.confirm('Set every service to “'+STATES[state][0]+'”?'))return;setBusy('all');for(const s of list){const{error}=await supabase.rpc('admin_panel_set_service_status',{p_key:s.key,p_state:state,p_note:s.note});if(error){window.alert(error.message);break}}await load();setBusy('')}
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Status page</h2><p>What members see at <a href="/status">/status</a>. Lockdown, maintenance and sign-up off show as Offline automatically.</p></div></div>
  <div className="status-admin">{list.map(s=><div key={s.key}><b>{s.name}</b><select aria-label={s.name+' status'} value={s.state} onChange={e=>edit(s.key,{state:e.target.value})}>{Object.entries(STATES).map(([k,v])=><option key={k} value={k}>{v[0]}</option>)}</select><input maxLength="200" placeholder="Note (optional)" value={s.note} onChange={e=>edit(s.key,{note:e.target.value})}/><button type="button" disabled={!!busy} onClick={()=>save(s)}>{busy===s.key?'Saving…':'Save'}</button></div>)}
   <footer><button type="button" disabled={!!busy} onClick={()=>all('operational')}>All operational</button><button type="button" disabled={!!busy} onClick={()=>all('offline')}>All offline</button></footer></div></section>;
}
