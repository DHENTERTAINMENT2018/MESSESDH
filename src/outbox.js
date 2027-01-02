import{useEffect,useState}from'react';
import{supabase}from'./supabase';
import{toast}from'./ui';
import{plainError}from'./text';

// Messages on their way out. They show in the chat straight away, are sent in order, and stay there
// with "Not sent" if something goes wrong, even if you switch chats in the meantime.
let boxes=new Map();const queues=new Map(),listeners=new Set();
const change=(chat,f)=>{boxes.set(chat,f(boxes.get(chat)||[]));listeners.forEach(l=>l())};
const patch=(chat,id,p)=>change(chat,list=>list.map(x=>x.id===id?{...x,...p}:x));

export function post(chat,item){
 change(chat,list=>[...list.filter(x=>x.id!==item.id),{...item,status:'sending',error:''}]);
 const job=(queues.get(chat)||Promise.resolve()).then(async()=>{
  try{await item.send();patch(chat,item.id,{status:'sent'})}
  catch(e){patch(chat,item.id,{status:'failed',error:plainError(e),offline:!navigator.onLine||/fetch|network|load failed|abort|time/i.test(e?.name+' '+e?.message)});if(!watching.has(chat))toast('A message could not be sent. Open the chat to try again.','bad')}
 });
 queues.set(chat,job);return job;
}
const watching=new Set();
export const retry=(chat,item)=>post(chat,item);
export const discard=(chat,id)=>change(chat,list=>list.filter(x=>x.id!==id));
// Once the real message has loaded, the waiting copy is not needed.
export const settle=(chat,ids)=>{const list=boxes.get(chat);if(list?.some(x=>x.status!=='failed'&&ids.has(x.id)))change(chat,l=>l.filter(x=>!ids.has(x.id)))};
export function useOutbox(chat){
 const[,tick]=useState(0);
 useEffect(()=>{const l=()=>tick(n=>n+1);listeners.add(l);return()=>listeners.delete(l)},[]);
 useEffect(()=>{if(!chat)return;watching.add(chat);return()=>watching.delete(chat)},[chat]);
 return boxes.get(chat)||EMPTY;
}
const EMPTY=[];
// Back online: send anything that only failed because the connection dropped.
if(typeof window!=='undefined')window.addEventListener('online',()=>{for(const[chat,list]of boxes)for(const x of list)if(x.status==='failed'&&x.offline)post(chat,x)});
supabase?.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){boxes=new Map();queues.clear();listeners.forEach(l=>l())}});
