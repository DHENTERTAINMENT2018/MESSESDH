import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

export function SiteDownGate({children}){
 const[down,setDown]=useState(null);
 useEffect(()=>{let live=true;const check=()=>supabase.rpc('get_site_closed_until').then(({data,error})=>{if(live)setDown(!error&&!!data)},()=>{if(live)setDown(false)});check();const t=setInterval(check,12000);return()=>{live=false;clearInterval(t)}},[]);
 if(down===null)return null;
 return down?<div className="site-down">site down</div>:children;
}

export function CloseSite(){
 const[amount,setAmount]=useState(1),[unit,setUnit]=useState(60),[until,setUntil]=useState(null),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 useEffect(()=>{supabase.rpc('get_site_closed_until').then(({data})=>setUntil(data||null))},[]);
 async function set(minutes){setBusy(true);setNote('');const{data,error}=await supabase.rpc('admin_panel_close_site',{p_minutes:minutes});setBusy(false);if(error)setNote(error.message);else setUntil(data||null)}
 const open=!until||new Date(until)<new Date();
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>Deactivate site</h2><p>The home page shows only “site down” until the time runs out. Nothing is deleted.</p></div><strong>{open?'ONLINE':'DOWN'}</strong></div>
  {!open&&<p>Down until {new Date(until).toLocaleString('en-GB')}.</p>}
  <form className="tool-form" onSubmit={e=>{e.preventDefault();set(Math.round(amount*unit))}}><input type="number" min="1" required aria-label="How long" value={amount} onChange={e=>setAmount(e.target.value)}/><select aria-label="Unit" value={unit} onChange={e=>setUnit(Number(e.target.value))}><option value={1}>Minutes</option><option value={60}>Hours</option><option value={1440}>Days</option></select><button className="danger" disabled={busy}>Deactivate site</button>{!open&&<button type="button" disabled={busy} onClick={()=>set(0)}>Bring it back now</button>}</form>
  {note&&<p className="admin-error">{note}</p>}
 </section>;
}
