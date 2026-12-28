import{useEffect}from'react';
import{supabase}from'./supabase';

// Admin > Site > Status page: setting chats to Offline sends people to /status.
export function useMessagingGate(chatId,key){
 useEffect(()=>{if(!chatId)return;let live=true;
  const check=async()=>{const{data}=await supabase.rpc('get_service_statuses');if(live&&(data||[]).some(s=>s.key===key&&s.state==='offline'))window.location.assign('/status')};
  check();const t=setInterval(check,15000);return()=>{live=false;clearInterval(t)}},[chatId,key]);
}
