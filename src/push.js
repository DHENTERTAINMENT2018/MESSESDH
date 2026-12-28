import{supabase}from'./supabase';
const supported=()=>'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));

export async function enablePush(){
 const ios=/iPhone|iPad/.test(navigator.userAgent),installed=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 if(ios&&!installed)throw new Error('First tap Share, then Add to Home Screen. Open NS Messenger from that icon and turn notifications on.');
 if(!supported())throw new Error('This browser does not support notifications.');
 // must be the first await, or iPhone ignores the request
 if(await Notification.requestPermission()!=='granted')throw new Error('Notifications are blocked or were not allowed.');
 await navigator.serviceWorker.register('/sw.js');
 const reg=await navigator.serviceWorker.ready;
 const{data,error}=await supabase.functions.invoke('notify',{body:{action:'key'}});
 if(error||!data?.key)throw new Error('Notifications are not available right now.');
 const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(data.key)});
 const json=sub.toJSON();
 const{error:save}=await supabase.rpc('save_push_subscription',{p_endpoint:json.endpoint,p_p256dh:json.keys.p256dh,p_auth:json.keys.auth});
 if(save)throw save;
}
export async function disablePush(){
 try{const reg=await navigator.serviceWorker?.getRegistration(),sub=await reg?.pushManager?.getSubscription();if(!sub)return;await supabase?.rpc('remove_push_subscription',{p_endpoint:sub.endpoint});await sub.unsubscribe()}catch{}
}
const last={};
export function notify(kind,ids){
 const key=kind+(ids.conversation_id||ids.group_id);
 if(kind==='typing'){if(Date.now()-(last[key]||0)<30000)return;last[key]=Date.now()}
 supabase.functions.invoke('notify',{body:{kind,...ids}}).catch(()=>{});
}
// signing out on a shared phone must stop that account's notifications
supabase?.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')setTimeout(disablePush,0)});
