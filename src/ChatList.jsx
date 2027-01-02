import React,{useEffect,useState}from'react';
import{DayOne,useDayOnes}from'./DayOne';
import{useProPrefs}from'./ProTools';
import{drafts}from'./chatCache';

const ago=v=>{const m=Math.max(0,Math.floor((Date.now()-new Date(v))/60000));return m<1?'now':m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d'};
const hue=n=>{let h=0;for(const ch of String(n||''))h=(h*31+ch.charCodeAt(0))%360;return `linear-gradient(135deg,hsl(${h} 62% 52%),hsl(${(h+40)%360} 62% 42%))`};
const after=(a,b)=>!b||new Date(a)>new Date(b);
function state(row,me,group){
 if(!row?.last_at)return{text:'Say hi 👋',cls:'none'};
 if(row.last_sender!==me)return after(row.last_at,row.my_read)&&Number(row.unread)>0?{text:Number(row.unread)>1?row.unread+' new messages':'New message',cls:'new'}:{text:'Received',cls:'in'};
 if(group)return{text:'Sent',cls:'out'};
 return after(row.last_at,row.their_read)?{text:'Delivered',cls:'out'}:{text:'Opened',cls:'seen'};
}

export default function ChatList({me,rows,avatars,people,groups,activeId,onPerson,onGroup,emptyText}){
 const p=useProPrefs(),pro=!!useDayOnes()[me],pins=pro?p.pins||[]:[],nicks=pro?p.nicks||{}:{};
 const[,tick]=useState(0);useEffect(()=>{const t=setInterval(()=>tick(n=>n+1),30000);return()=>clearInterval(t)},[]);
 const items=[...people.map(p=>({id:p.id,name:p.display_name||p.username,person:p,row:rows.find(r=>r.partner_id===p.id)})),
  ...groups.map(g=>({id:g.id,name:g.name,group:g,row:rows.find(r=>r.chat_id===g.id)}))]
  .sort((a,b)=>pins.includes(b.id)-pins.includes(a.id)||new Date(b.row?.last_at||0)-new Date(a.row?.last_at||0)||String(a.name).localeCompare(String(b.name)));
 return <div className="chat-list">{items.map(i=>{const s=state(i.row,me,!!i.group),open=activeId===i.id,count=open?0:Number(i.row?.unread)||0,draft=!open&&drafts.has(i.id);
  return <button type="button" className={'person chat-row'+(open?' selected':'')+(count?' unread':'')} aria-current={open||undefined} key={i.id} onClick={()=>i.group?onGroup(i.group):onPerson(i.person)}>
   <b className={'chat-avatar'+(avatars[i.id]?' nsx-emoji':'')} aria-hidden="true" style={i.group?undefined:{'--av':hue(i.name)}}>{i.group?'👥':avatars[i.id]||(i.name||'?').slice(0,1).toUpperCase()}</b>
   <span><strong>{pins.includes(i.id)&&'📌 '}{i.person?nicks[i.id]||'@'+i.person.username:i.name}{i.person&&<DayOne id={i.id}/>}</strong>
    <small>{draft?<em className="nsx-draft">Draft</em>:<><i className={'chat-mark '+(open&&s.cls==='new'?'in':s.cls)}/>{open&&s.cls==='new'?'Received':s.text}</>}{i.row?.last_at&&' · '+ago(i.row.last_at)}{i.row?.streak>0&&' · '+i.row.streak+' 🔥'}</small></span>
   {i.row?.muted&&<span className="nsx-mute" title="Muted">🔕</span>}{count>0&&<span className="nsx-count" aria-label={count+' unread'}>{count>99?'99+':count}</span>}
  </button>})}{!items.length&&<small>{emptyText}</small>}</div>;
}
