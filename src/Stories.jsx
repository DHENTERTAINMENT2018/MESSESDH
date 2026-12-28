import React,{useEffect,useRef,useState}from'react';
import{DayOne,useDayOnes}from'./DayOne';

export const STORY_COLOURS=['linear-gradient(160deg,#2457a6,#7044b8)','linear-gradient(160deg,#c23b4a,#c36a16)','linear-gradient(160deg,#16845c,#0f8790)','linear-gradient(160deg,#c04483,#7044b8)','linear-gradient(160deg,#c36a16,#e0a526)','linear-gradient(160deg,#111827,#52657d)','linear-gradient(160deg,#8a6100,#e6b422)','linear-gradient(160deg,#0b0c2a,#5b2a86,#d1478a)','linear-gradient(160deg,#00c9a7,#845ec2)','linear-gradient(160deg,#000,#7a0019)'];
const ago=v=>{const m=Math.max(0,Math.round((Date.now()-new Date(v))/60000));return m<60?m+'m ago':Math.floor(m/60)+'h ago'};
const DURATION=6000;
const seen=(s,me)=>s.author_id===me||(s.story_views||[]).some(v=>v.viewer_id===me);

function Viewer({groups,start,me,nameOf,onView,onDelete,onReply,onClose}){
 const[g,setG]=useState(start),[i,setI]=useState(()=>{const n=groups[start].items.findIndex(s=>!seen(s,me));return n<0?0:n}),[paused,setPaused]=useState(false),[progress,setProgress]=useState(0),[showViews,setShowViews]=useState(false),down=useRef(0);
 const group=groups[g],story=group?.items[Math.min(i,group.items.length-1)],mine=story?.author_id===me;
 function next(){setProgress(0);setShowViews(false);if(i<group.items.length-1)setI(i+1);else if(g<groups.length-1){setG(g+1);setI(0)}else onClose()}
 function back(){setProgress(0);setShowViews(false);if(i>0)setI(i-1);else if(g>0){setG(g-1);setI(0)}}
 useEffect(()=>{if(!story){onClose();return}setProgress(0);if(!seen(story,me))onView(story)},[story?.id]);
 useEffect(()=>{if(paused||showViews)return;const t=setTimeout(()=>{if(progress>=100)next();else setProgress(progress+100*100/DURATION)},100);return()=>clearTimeout(t)},[progress,paused,showViews]);
 useEffect(()=>{const key=e=>{if(e.key==='Escape')onClose();if(e.key==='ArrowRight')next();if(e.key==='ArrowLeft')back()};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)});
 if(!story)return null;
 const tap=e=>{setPaused(false);if(Date.now()-down.current>300)return;const box=e.currentTarget.getBoundingClientRect();if(e.clientX-box.left<box.width/3)back();else next()};
 return <div className="story-full" role="dialog" aria-modal="true" aria-label="Story">
  <div className="story-card" style={{background:STORY_COLOURS[story.bg]||STORY_COLOURS[0]}}>
   <div className="story-bars">{group.items.map((s,n)=><i key={s.id}><b style={{width:n<i?'100%':n===i?Math.min(100,progress)+'%':0}}/></i>)}</div>
   <header><span><b>@{nameOf(story.author_id)}<DayOne id={story.author_id}/></b><small>{ago(story.created_at)}</small></span><button type="button" onClick={onClose} aria-label="Close">✕</button></header>
   <div className="story-text" onPointerDown={()=>{down.current=Date.now();setPaused(true)}} onPointerUp={tap} onPointerCancel={()=>setPaused(false)}>
    <p style={{fontSize:story.body.length<80?30:story.body.length<200?22:17}}>{story.body}</p>
    {story.tagged_user_ids?.includes(me)&&<em>You were tagged</em>}
   </div>
   <footer>{mine?<><button type="button" onClick={()=>setShowViews(!showViews)}>👁 {story.story_views?.length||0} views</button><button type="button" onClick={()=>onDelete(story)}>Delete</button></>
    :<button type="button" onClick={()=>onReply(story.author_id)}>Reply</button>}</footer>
   {showViews&&<div className="story-view-list">{(story.story_views||[]).map(v=><small key={v.viewer_id}>@{nameOf(v.viewer_id)} · {ago(v.viewed_at)}</small>)}{!story.story_views?.length&&<small>No views yet</small>}</div>}
  </div>
 </div>;
}

export default function Stories({stories,me,nameOf,onAdd,onView,onDelete,onReply}){
 const[open,setOpen]=useState(null),dayOnes=useDayOnes();
 const map=new Map();
 [...stories].reverse().forEach(s=>{if(!map.has(s.author_id))map.set(s.author_id,[]);map.get(s.author_id).push(s)});
 const groups=[...map].map(([id,items])=>({id,items,unseen:items.some(s=>!seen(s,me))})).sort((a,b)=>(b.id===me)-(a.id===me)||b.unseen-a.unseen);
 return <section className="story-strip"><div className="story-strip-head"><b>Stories</b><button type="button" onClick={onAdd}>+ Add story</button></div>
  <div className="story-rings">{groups.map(g=><button type="button" key={g.id} className={'story-ring'+(g.unseen?' unseen':'')+(dayOnes[g.id]?' day-one':'')} onClick={()=>setOpen({groups,start:groups.indexOf(g)})}><span>{nameOf(g.id).slice(0,1).toUpperCase()}</span><small>{g.id===me?'Your story':nameOf(g.id)}<DayOne id={g.id}/></small></button>)}{!groups.length&&<small className="story-empty">No stories yet. Post the first one.</small>}</div>
  {open&&<Viewer groups={open.groups.map(o=>({...o,items:o.items.map(s=>stories.find(x=>x.id===s.id)).filter(Boolean)})).filter(o=>o.items.length)} start={open.start} me={me} nameOf={nameOf} onView={onView} onDelete={onDelete} onReply={id=>{setOpen(null);onReply(id)}} onClose={()=>setOpen(null)}/>}
 </section>;
}
