// Lays a chat out like a conversation: a day line when the date changes, and one
// name above messages the same person sends close together.
const GAP=10*60000;
export const whoHue=n=>{let h=0;for(const ch of String(n||''))h=(h*31+ch.charCodeAt(0))%360;return h};
export const whoColour=n=>`hsl(${whoHue(n)} 62% 50%)`;
export const clock=v=>new Date(v).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
function dayName(v){
 const d=new Date(v),y=new Date();
 if(d.toDateString()===y.toDateString())return'Today';
 y.setDate(y.getDate()-1);
 if(d.toDateString()===y.toDateString())return'Yesterday';
 return d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
}
export function thread(list){
 let prev=null;
 return list.map(m=>{
  const newDay=!prev||new Date(prev.created_at).toDateString()!==new Date(m.created_at).toDateString();
  const first=newDay||prev.sender_id!==m.sender_id||!!prev.as_admin!==!!m.as_admin||new Date(m.created_at)-new Date(prev.created_at)>GAP;
  prev=m;
  return{m,first,day:newDay?dayName(m.created_at):null};
 });
}
