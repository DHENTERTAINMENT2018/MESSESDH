import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';

export default function AnnouncementPopup(){
 const[items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  let live=true;
  const load=()=>supabase.rpc('get_my_announcements').then(({data,error})=>{if(live){if(error)setError(error.message);else{setError('');setItems(data||[])}}});
  load();
  // Coming back to an app that was left open must also show new warnings.
  const back=()=>{if(document.visibilityState==='visible')load()};
  document.addEventListener('visibilitychange',back);
  return()=>{live=false;document.removeEventListener('visibilitychange',back)};
 },[]);
 if(!items.length)return error?<div className="announcement-load-error">{error}</div>:null;
 const item=items[0],warning=item.title==='Official warning';
 async function acknowledge(){setBusy(true);setError('');const{error}=await supabase.rpc('acknowledge_my_announcement',{p_announcement_id:item.id});if(error)setError(error.message);else setItems(v=>v.slice(1));setBusy(false)}
 return <div className="announcement-popup-backdrop"><section className={'announcement-popup'+(warning?' is-warning':'')} role="dialog" aria-modal="true" aria-labelledby="announcement-title">
  <div className="announcement-popup-label">{warning?'FROM THE NS MESSENGER TEAM':'NS MESSENGER ANNOUNCEMENT'}</div>
  <h2 id="announcement-title">{item.title}</h2><p style={{whiteSpace:'pre-line'}}>{item.body}</p><small>{new Date(item.created_at).toLocaleString('en-GB')}</small>
  <p className="announcement-ack-copy">{warning?'Select the button below to confirm you have read this warning. If you think it is wrong, contact Support.':'Please read this announcement. Select the button below to confirm that you have read and agree to it.'}</p>
  {error&&<p className="announcement-ack-error">{error}</p>}
  <div className="announcement-popup-actions"><button type="button" disabled={busy} onClick={acknowledge}>{busy?'Saving…':warning?'I have read this warning':'I have read and agree — continue'}</button></div>
  {items.length>1&&<small>{items.length} messages to read</small>}
 </section></div>;
}
