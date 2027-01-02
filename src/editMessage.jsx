import{supabase}from'./supabase';
import{chatKey,encrypt}from'./crypto';
import{isPro}from'./DayOne';
import{ask}from'./ui';
import{MAX_LENGTH,wrap}from'./text';

export const canChange=(m,me)=>m.sender_id===me&&!m.deleted_at&&Date.now()-new Date(m.created_at)<(isPro(me)?600000:120000);
const newText=async m=>{const t=await ask({title:'Edit your message',body:'Admins can still see the original.',input:'Your message',value:m.text,max:MAX_LENGTH,confirm:'Save'});return!t||t===m.text?null:t};
async function change(id,group,text,rows){const{error}=await supabase.rpc('change_message',{p_id:id,p_group:group,p_text:text,p_rows:rows});if(error)throw error}

export async function editDirect(m,{priv,theirKey}){
 const text=await newText(m);if(!text)return false;
 const cipher=await encrypt(await chatKey(priv,theirKey),m.replyTo?wrap(text,m.replyTo):text,`${m.conversation_id}|${m.sender_id}`);
 await change(m.id,false,text,[cipher]);return true;
}
export async function editGroup(m,{priv,groupId}){
 const text=await newText(m);if(!text)return false;
 const[{data:copies,error},{data:members,error:me}]=await Promise.all([supabase.rpc('my_group_message_copies',{p_id:m.id}),supabase.rpc('get_group_members',{p_group_id:groupId})]);
 if(error||me)throw error||me;
 const rows=[],payload=wrap(text,m.replyTo);
 for(const c of copies||[]){const member=(members||[]).find(x=>x.id===c.recipient_id);if(!member?.public_key)continue;
  rows.push({id:c.id,...await encrypt(await chatKey(priv,member.public_key),payload,groupId+'|'+c.id+'|'+m.sender_id+'|'+c.recipient_id)})}
 await change(m.id,true,text,rows);return true;
}
export async function removeMessage(m,group){if(!await ask({title:'Delete this message for everyone?',body:'Admins can still see it for safeguarding.',confirm:'Delete',danger:true}))return false;await change(m.id,group,null,null);return true}
