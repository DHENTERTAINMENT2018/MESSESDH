import{useCallback,useEffect,useRef,useState}from'react';
import{supabase}from'./supabase';

// Before the chat_upgrade migration the database doesn't count unread messages, only when the last one came.
const waiting=(r,me)=>r.last_at&&r.last_sender!==me&&Date.now()-new Date(r.last_at)<864e5&&(!r.my_read||new Date(r.last_at)>new Date(r.my_read))?1:0;

// The chat list: who wrote last, what's unread and what's been opened. New messages arrive live;
// a slow check every so often covers phones that dropped the connection.
export function useInbox(me,onNew){
 const[rows,setRows]=useState([]),timer=useRef(null),live=useRef(false),heard=useRef(onNew);heard.current=onNew;
 const refresh=useCallback(async()=>{const{data}=await supabase.rpc('chat_list');if(live.current&&Array.isArray(data))setRows(data.map(r=>r.unread===undefined?{...r,unread:waiting(r,me)}:r))},[]);
 const soon=useCallback(()=>{clearTimeout(timer.current);timer.current=setTimeout(refresh,250)},[refresh]);
 useEffect(()=>{
  setRows([]);if(!me)return;live.current=true;let joined=false,last=0;
  refresh();
  const got=row=>{soon();if(row?.sender_id!==me)heard.current?.(row)};
  const channel=supabase.channel('inbox:'+me)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},e=>got(e.new))
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'group_messages',filter:'recipient_id=eq.'+me},e=>got(e.new))
   .subscribe(s=>{joined=s==='SUBSCRIBED';if(joined)soon()});
  const check=()=>{if(document.hidden)return;if(Date.now()-last<(joined?20000:6000))return;last=Date.now();refresh()};
  const t=setInterval(check,3000),back=()=>{if(!document.hidden)soon()};
  document.addEventListener('visibilitychange',back);window.addEventListener('online',back);
  return()=>{live.current=false;clearInterval(t);clearTimeout(timer.current);document.removeEventListener('visibilitychange',back);window.removeEventListener('online',back);supabase.removeChannel(channel)};
 },[me]);
 // Unread total on the browser tab and the home-screen icon. Muted chats don't count.
 const total=rows.reduce((n,r)=>n+(r.muted?0:Number(r.unread)||0),0);
 useEffect(()=>{document.title=(total?'('+(total>99?'99+':total)+') ':'')+'NS Messenger';try{(total?navigator.setAppBadge?.(total):navigator.clearAppBadge?.())?.catch?.(()=>{})}catch{}},[total]);
 const markRead=useCallback(async chat=>{
  if(!chat||document.hidden)return;
  setRows(v=>v.map(r=>r.chat_id===chat?{...r,unread:0,my_read:new Date().toISOString()}:r));
  await supabase.rpc('mark_chat_read',{p_chat:chat});soon();
 },[soon]);
 return{rows,refresh:soon,markRead};
}
