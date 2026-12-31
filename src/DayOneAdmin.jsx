import React,{useState}from'react';
import{supabase}from'./supabase';
import{useDayOnes,reloadDayOnes}from'./DayOne';

export default function DayOneAdmin({users}){
 const dayOnes=useDayOnes(),[q,setQ]=useState(''),[busy,setBusy]=useState('');
 async function flip(u){
  const on=!dayOnes[u.user_id];
  if(!on&&!window.confirm('Remove Day One from @'+u.username+'?'))return;
  setBusy(u.user_id);
  const{error}=await supabase.rpc('admin_panel_set_day_one',{p_user:u.user_id,p_on:on});
  if(error)window.alert(error.message);else await reloadDayOnes();
  setBusy('');
 }
 const shown=users.filter(u=>(u.username||'').toLowerCase().includes(q.replace(/[@\s]/g,'').toLowerCase())).sort((a,b)=>!!dayOnes[b.user_id]-!!dayOnes[a.user_id]||(a.username||'').localeCompare(b.username||''));
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Day One (free Pro)</h2><p>{users.filter(u=>dayOnes[u.user_id]).length} Day Ones. Award or remove it below.</p></div></div>
  <div className="tool-filters day-one-search"><input placeholder="Search username" value={q} onChange={e=>setQ(e.target.value)}/></div>
  <div className="day-one-list">{shown.map(u=><div className="tool-row" key={u.user_id}><b>@{u.username} {dayOnes[u.user_id]}</b><small/><button className={dayOnes[u.user_id]?'danger':''} disabled={busy===u.user_id} onClick={()=>flip(u)}>{dayOnes[u.user_id]?'Remove':'Award Day One'}</button></div>)}{!shown.length&&<p>No accounts found.</p>}</div></section>;
}
