import React from'react';
import{supabase}from'./supabase';
import{chatKey,encrypt}from'./crypto';
import{isPro}from'./DayOne';

export const canChange=(m,me)=>m.sender_id===me&&!m.deleted_at&&Date.now()-new Date(m.created_at)<(isPro(me)?600000:120000);
export function MessageTools({m,me,onEdit,onDelete}){
 if(!canChange(m,me))return null;
 return <span className="change-tools">{!String(m.text||'').startsWith('ns-voice:')&&<button type="button" onClick={()=>onEdit(m)}>Edit</button>}<button type="button" onClick={()=>onDelete(m)}>Delete</button></span>;
}
const ask=m=>{const t=window.prompt('Edit your message. Admins can still see the original.',m.text);return t===null||!t.trim()||t.trim()===m.text?null:t.trim()};
const sure=()=>window.confirm('Delete this message for everyone? Admins can still see it for safeguarding.');
async function change(id,group,text,rows){const{error}=await supabase.rpc('change_message',{p_id:id,p_group:group,p_text:text,p_rows:rows});if(error)throw error}

export async function editDirect(m,{priv,theirKey}){
 const text=ask(m);if(!text)return false;
 const cipher=await encrypt(await chatKey(priv,theirKey),text,`${m.conversation_id}|${m.sender_id}`);
 await change(m.id,false,text,[cipher]);return true;
}
export async function editGroup(m,{priv,groupId}){
 const text=ask(m);if(!text)return false;
 const[{data:copies,error},{data:members,error:me}]=await Promise.all([supabase.rpc('my_group_message_copies',{p_id:m.id}),supabase.rpc('get_group_members',{p_group_id:groupId})]);
 if(error||me)throw error||me;
 const rows=[],payload=JSON.stringify({v:2,text,replyTo:m.replyTo||null});
 for(const c of copies||[]){const member=(members||[]).find(x=>x.id===c.recipient_id);if(!member?.public_key)continue;
  rows.push({id:c.id,...await encrypt(await chatKey(priv,member.public_key),payload,groupId+'|'+c.id+'|'+m.sender_id+'|'+c.recipient_id)})}
 await change(m.id,true,text,rows);return true;
}
export async function removeMessage(m,group){if(!sure())return false;await change(m.id,group,null,null);return true}
