import React,{useEffect,useRef,useState}from'react';

// Small pop-ups that match the app, in place of the browser's own grey boxes.
let show=null,push=null;
// ask({title,body,confirm,danger,input}) gives back true/false, or the typed text (null if cancelled).
export const ask=o=>new Promise(done=>show?show({...o,done}):done(o.input?null:false));
export const toast=(text,kind='info',onClick=null)=>{if(text)push?.({id:Math.random(),text:String(text),kind,onClick})};

export function Sheet({label,onClose,children,className=''}){
 const box=useRef(null);
 useEffect(()=>{
  const before=document.activeElement;box.current?.focus({preventScroll:true});
  const key=e=>{
   if(e.key==='Escape'){e.stopPropagation();onClose();return}
   if(e.key!=='Tab'||!box.current)return;
   const all=[...box.current.querySelectorAll('button:not(:disabled),a[href],input,textarea,select')].filter(x=>x.offsetParent);if(!all.length)return;
   const first=all[0],last=all.at(-1);
   if(e.shiftKey&&(document.activeElement===first||document.activeElement===box.current)){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  };
  document.addEventListener('keydown',key,true);
  return()=>{document.removeEventListener('keydown',key,true);if(before?.isConnected)before.focus?.({preventScroll:true})};
 },[]);
 return <div className="nsx-back" onClick={e=>{if(e.target===e.currentTarget)onClose()}}><section ref={box} tabIndex={-1} className={'nsx-sheet '+className} role="dialog" aria-modal="true" aria-label={label}>{children}</section></div>;
}

function Dialog({d,close}){
 const[text,setText]=useState(d.value||'');
 const done=v=>{close();d.done(v)},no=()=>done(d.input?null:false);
 const ok=!d.input||text.trim().length>=(d.min||1);
 return <Sheet label={d.title} onClose={no} className="nsx-dialog"><form onSubmit={e=>{e.preventDefault();if(ok)done(d.input?text.trim():true)}}>
  <h2>{d.title}</h2>{d.body&&<p>{d.body}</p>}
  {d.input&&<textarea autoFocus rows={3} maxLength={d.max||1000} aria-label={d.title} placeholder={d.input} value={text} onChange={e=>setText(e.target.value)}/>}
  <div className="nsx-actions"><button type="button" className="nsx-quiet" onClick={no}>{d.cancel||'Cancel'}</button><button className={d.danger?'nsx-danger':''} disabled={!ok}>{d.confirm||'OK'}</button></div>
 </form></Sheet>;
}

export function DialogHost(){
 const[list,setList]=useState([]),[toasts,setToasts]=useState([]);
 useEffect(()=>{
  show=d=>setList(v=>[...v,d]);
  push=t=>{setToasts(v=>[...v.filter(x=>x.text!==t.text).slice(-2),t]);if(t.kind!=='keep')setTimeout(()=>setToasts(v=>v.filter(x=>x.id!==t.id)),t.kind==='bad'?7000:4500)};
  return()=>{show=null;push=null};
 },[]);
 const hide=t=>setToasts(v=>v.filter(x=>x.id!==t.id));
 return <>{list[0]&&<Dialog key={list.length} d={list[0]} close={()=>setList(v=>v.slice(1))}/>}
  <div className="nsx-toasts" aria-live="polite">{toasts.map(t=><button type="button" key={t.id} className={'nsx-toast '+t.kind} onClick={()=>{hide(t);t.onClick?.()}}>{t.text}</button>)}</div></>;
}
