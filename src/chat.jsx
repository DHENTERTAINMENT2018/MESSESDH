import React,{memo,useEffect,useLayoutEffect,useRef,useState}from'react';
import{Send,Smile,ArrowDown,X}from'lucide-react';
import{VoiceButton,VoiceNote,parseVoice}from'./Voice';
import{ADMIN_NAME}from'./SendAs';
import{canChange}from'./editMessage';
import{clock}from'./thread';
import{when}from'./when';
import{MAX_LENGTH,onlyEmoji,pieces}from'./text';
import{drafts}from'./chatCache';
import{discard,retry}from'./outbox';
import{Sheet,toast}from'./ui';

// The parts direct chats and group chats share: the scrolling log, a message, its menu and the typing box.
export const REACTIONS=['❤️','😂','👍','😮','😢','🔥'];
const EMOJIS=['😀','😂','🥹','😍','🥰','😎','😭','😮','🤔','🙌','👏','👍','👎','❤️','💙','🔥','🎉','💯','🙏','✨','🤝','🫶','💀','🤣'];

function Text({text}){
 if(onlyEmoji(text))return <span className="nsx-big">{text}</span>;
 return <>{pieces(text).map((p,i)=>p.href?<a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow">{p.text}</a>:p.text)}</>;
}

// Stays at the newest message while you're there. If you've scrolled up to read, it leaves you be and offers a button.
export function ChatLog({className,lastId,lastMine,children}){
 const box=useRef(null),inner=useRef(null),near=useRef(true),first=useRef(true),[away,setAway]=useState(false),[fresh,setFresh]=useState(0);
 const end=()=>{const b=box.current;if(b)b.scrollTop=b.scrollHeight};
 useLayoutEffect(()=>{
  if(!lastId)return;
  if(first.current){first.current=false;end();
   const mark=box.current.querySelector('.nsx-new');
   if(mark&&mark.getBoundingClientRect().top<box.current.getBoundingClientRect().top){mark.scrollIntoView({block:'start'});near.current=false}
   return}
  if(lastMine||near.current)end();else setFresh(n=>n+1);
 },[lastId]);
 // The keyboard opening, a longer typing box or a "typing" line must not hide the newest message.
 useEffect(()=>{if(!window.ResizeObserver)return;const o=new ResizeObserver(()=>{if(near.current)end()});o.observe(box.current);o.observe(inner.current);return()=>o.disconnect()},[]);
 const scroll=()=>{const b=box.current,gap=b.scrollHeight-b.scrollTop-b.clientHeight;near.current=gap<80;setAway(gap>300);if(gap<80)setFresh(0)};
 return <>
  <div ref={box} className={className} onScroll={scroll} role="log" aria-label="Messages"><div ref={inner} className="nsx-log">{children}</div></div>
  <div className="nsx-jump-slot">{(away||fresh>0)&&<button type="button" className="nsx-jump" onClick={()=>{near.current=true;box.current.scrollTo({top:box.current.scrollHeight,behavior:'smooth'});setFresh(0)}}>{fresh>0&&<b>{fresh===1?'New message':fresh+' new messages'}</b>}<ArrowDown size={18} aria-hidden="true"/><span className="nsx-sr">Go to newest message</span></button>}</div>
 </>;
}

export const Message=memo(function Message({m,first,day,group,mine,name,colour,reactions,isNew,chat,on}){
 const swipe=useRef(null),row=useRef(null),voice=parseVoice(m.text),gone=!!m.deleted_at,failed=m.status==='failed',waiting=m.status==='sending';
 const openMenu=e=>{if(e.target.closest('button,a,audio')||waiting||failed||gone)return;if(window.getSelection?.().toString())return;on.current.menu(m)};
 // Swipe right to reply, the way most chat apps do it.
 const start=e=>{const t=e.touches[0];swipe.current=e.touches.length===1&&!gone&&!m.status?{x:t.clientX,y:t.clientY,d:0}:null};
 const move=e=>{const s=swipe.current;if(!s)return;const t=e.touches[0],dx=t.clientX-s.x,dy=Math.abs(t.clientY-s.y);if(!s.on){if(dy>12||dx<-8){swipe.current=null;return}if(dx<14)return;s.on=true}s.d=Math.min(70,Math.max(0,dx));row.current.style.transform='translateX('+s.d*.7+'px)'};
 const stop=()=>{const s=swipe.current;swipe.current=null;if(!s?.on)return;row.current.style.transform='';if(s.d>=55){try{navigator.vibrate?.(10)}catch{}on.current.reply(m)}};
 return <>{day&&<div className="chat-day">{day}</div>}{isNew&&<div className="nsx-new"><span>New messages</span></div>}
  <div ref={row} id={'m-'+m.id} role="button" tabIndex={0} aria-haspopup="dialog" className={(group?'groups-bubble':'bubble')+(mine?' mine':'')+(first?' first':'')+(m.saved_at?' saved':'')+(waiting?' nsx-waiting':'')+(failed?' nsx-failed':'')}
   style={mine?undefined:{'--who':colour}} onClick={openMenu} onContextMenu={e=>{if(!e.target.closest('a')&&!m.status&&!gone){e.preventDefault();on.current.menu(m)}}} onKeyDown={e=>{if((e.key==='Enter'||e.key===' ')&&e.target===e.currentTarget){e.preventDefault();openMenu(e)}}}
   onTouchStart={start} onTouchMove={move} onTouchEnd={stop} onTouchCancel={stop}>
   {first&&<div className="who"><b>{m.as_admin?'🛡 '+ADMIN_NAME:mine?'Me':name}</b><span>{clock(m.created_at)}</span></div>}
   {m.replyTo&&!gone&&<button type="button" className="nsx-quote" onClick={()=>on.current.quote(m.replyTo)}><b>@{m.replyTo.username||'member'}</b><span>{m.replyTo.text}</span></button>}
   {voice?<VoiceNote group={group} v={voice} m={m} mine={mine}/>:<div className={'bubble-text'+(gone?' nsx-gone':'')}><Text text={m.text}/></div>}
   {reactions?.length>0&&!gone&&<div className="nsx-reactions">{reactions.map(r=><button type="button" key={r.emoji} className={r.reacted?'on':''} aria-pressed={r.reacted} aria-label={r.emoji+' '+r.count+(r.reacted?', tap to take back':'')} onClick={()=>on.current.react(m,r.emoji)}>{r.emoji}{r.count>1&&<b>{r.count}</b>}</button>)}</div>}
   {(m.saved_at||(m.edited_at&&!gone))&&<div className="nsx-tags">{m.saved_at&&<span>📌 Saved</span>}{m.edited_at&&!gone&&<span>Edited</span>}</div>}
   {failed&&<div className="nsx-retry" role="alert"><span>Not sent. {m.error}</span><button type="button" onClick={()=>retry(chat,m)}>Try again</button><button type="button" onClick={()=>discard(chat,m.id)}>Delete</button></div>}
  </div></>;
});

// Scrolls to the message a reply is about, and lights it up for a moment.
export function showMessage(id){
 const el=id&&document.getElementById('m-'+id);if(!el){toast('That message has gone.');return}
 el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.remove('nsx-flash');void el.offsetWidth;el.classList.add('nsx-flash');
}

export function MessageMenu({m,me,mine,mineReactions,canReact=true,onClose,on,onReport}){
 const voice=parseVoice(m.text),act=f=>()=>{onClose();f()};
 const copy=async()=>{try{await navigator.clipboard.writeText(m.text);toast('Copied')}catch{toast('Your browser would not copy that.','bad')}};
 return <Sheet label="Message options" onClose={onClose} className="nsx-menu">
  {canReact&&<div className="nsx-pick" role="group" aria-label="React">{REACTIONS.map(e=><button type="button" key={e} className={mineReactions.includes(e)?'on':''} aria-pressed={mineReactions.includes(e)} aria-label={'React '+e} onClick={act(()=>on.react(m,e))}>{e}</button>)}</div>}
  {!voice&&<p className="nsx-preview">{m.text}</p>}
  <button type="button" onClick={act(()=>on.reply(m))}>↩️ <span>Reply</span></button>
  {!voice&&<button type="button" onClick={act(copy)}>📋 <span>Copy</span></button>}
  {!voice&&<button type="button" onClick={act(()=>on.save(m))}>📌 <span>{m.saved_at?'Unsave':'Save in chat'}</span></button>}
  {canChange(m,me)&&!voice&&<button type="button" onClick={act(()=>on.edit(m))}>✏️ <span>Edit</span></button>}
  {canChange(m,me)&&<button type="button" className="nsx-red" onClick={act(()=>on.remove(m))}>🗑️ <span>Delete for everyone</span></button>}
  {!mine&&onReport&&<button type="button" className="nsx-red" onClick={act(()=>onReport(m))}>🚩 <span>Report</span></button>}
  <small>{mine?'Sent ':'Received '}{when(m.created_at)}</small>
 </Sheet>;
}

// The box you type in. It keeps its own text, so typing doesn't redraw the whole app, and remembers half-written messages per chat.
export function Composer({chat,group,disabled,pausedText,reply,onCancelReply,onSend,onTyping,getChatId,onVoice,onError,clearKey,label}){
 const[text,setText]=useState(()=>drafts.get(chat)||''),[emoji,setEmoji]=useState(false),box=useRef(null),cleared=useRef(clearKey);
 const change=v=>{setText(v);if(v)drafts.set(chat,v);else drafts.delete(chat)};
 useEffect(()=>{if(cleared.current!==clearKey){cleared.current=clearKey;change('')}},[clearKey]);
 useLayoutEffect(()=>{const b=box.current;if(!b)return;b.style.height='auto';b.style.height=Math.min(140,b.scrollHeight+2)+'px'},[text]);
 useEffect(()=>{if(reply)box.current?.focus()},[reply?.id]);
 useEffect(()=>{if(window.matchMedia('(hover:hover) and (min-width:761px)').matches)box.current?.focus({preventScroll:true})},[]);
 const send=e=>{e?.preventDefault();const t=text.trim();if(!t||disabled)return;if(onSend(t)===false)return;change('');setEmoji(false);box.current?.focus()};
 const add=e=>{const b=box.current,at=b?.selectionStart??text.length,to=b?.selectionEnd??at,next=(text.slice(0,at)+e+text.slice(to)).slice(0,MAX_LENGTH);change(next);onTyping(next);requestAnimationFrame(()=>{b?.setSelectionRange(at+e.length,at+e.length)})};
 const left=MAX_LENGTH-text.length;
 return <>
  {reply&&<div className="nsx-replying"><span><b>Replying to @{reply.username}</b><small>{reply.text}</small></span><button type="button" onClick={onCancelReply} aria-label="Cancel reply"><X size={18}/></button></div>}
  {emoji&&<div className={group?'groups-emoji-picker':'dm-emoji-picker'}>{EMOJIS.map(e=><button type="button" key={e} onClick={()=>add(e)}>{e}</button>)}</div>}
  <form className={group?'groups-composer':'composer'} onSubmit={send}>
   <button type="button" className={group?'groups-emoji-toggle':'dm-emoji-toggle'} title="Add emoji" aria-label="Add emoji" aria-expanded={emoji} onClick={()=>setEmoji(v=>!v)}><Smile size={21}/></button>
   <textarea ref={box} className="nsx-input" rows={1} value={text} maxLength={MAX_LENGTH} disabled={disabled} enterKeyHint="send" autoCapitalize="sentences" placeholder={disabled?pausedText:'Send a chat'} aria-label={label}
    onChange={e=>{change(e.target.value);onTyping(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();send()}if(e.key==='Escape'&&reply){e.stopPropagation();onCancelReply()}}}/>
   {left<200&&<small className="nsx-left">{left}</small>}
   <VoiceButton group={group} chatRef={chat} getChatId={getChatId} disabled={disabled} onError={onError} onSend={onVoice}/>
   <button className="send-round" aria-label="Send" disabled={!text.trim()||disabled}><Send size={19}/></button>
  </form></>;
}
