import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';
import'./invite.css';

// "Invite friends" from the ☰ menu: a ready-made message to share, copy or send.
const SITE='https://nsmessages.co.uk';
export default function InviteFriends({username,onClose}){
 const[left,setLeft]=useState(null),[copied,setCopied]=useState(false);
 useEffect(()=>{supabase.rpc('ns_pro_places_left').then(({data})=>{if(typeof data==='number')setLeft(data)})},[]);
 const who=username?'@'+username:'Your friend';
 const lines=[
  `${who} has invited you to the new NS Messenger! 💬`,
  '',
  'Chat with friends one-to-one or in groups, send voice notes, share stories and have messages that disappear unless you save them. It\u2019s free, looked after by real people, and made by friends, for friends.',
 ];
 if(left>0)lines.push('',`🎁 The first 50 new members get NS Pro free, and there ${left===1?'is only 1 place':'are only '+left+' places'} left!`);
 lines.push('',`Join here: ${SITE}`);
 const text=lines.join('\n');
 const canShare=typeof navigator!=='undefined'&&!!navigator.share;
 const share=async()=>{try{await navigator.share({title:'Join me on NS Messenger',text})}catch{}};
 const copy=async()=>{try{await navigator.clipboard.writeText(text);setCopied(true);setTimeout(()=>setCopied(false),2500)}catch{}};
 const enc=encodeURIComponent(text);
 return <div className="invite-back" onClick={onClose}><section className="invite-card" role="dialog" aria-modal="true" aria-labelledby="invite-title" onClick={e=>e.stopPropagation()}>
  <h2 id="invite-title">💌 Invite your friends</h2>
  <p className="invite-sub">Send them this message. They can sign up in under a minute.</p>
  {left>0&&<p className="invite-perk">🎁 <b>{left} free NS Pro {left===1?'place':'places'} left</b> for new members</p>}
  <pre className="invite-text">{text}</pre>
  <div className="invite-actions">
   {canShare&&<button type="button" className="invite-main" onClick={share}>Share…</button>}
   <button type="button" className={canShare?'':'invite-main'} onClick={copy}>{copied?'Copied ✓':'Copy message'}</button>
   <a href={`https://wa.me/?text=${enc}`} target="_blank" rel="noopener">WhatsApp</a>
   <a href={`sms:?&body=${enc}`}>Text message</a>
  </div>
  <button type="button" className="invite-close" onClick={onClose}>Close</button>
 </section></div>;
}

// Shown on the sign-up form while the launch offer has places left.
export function ProOfferBanner(){
 const[left,setLeft]=useState(null);
 useEffect(()=>{supabase.rpc('ns_pro_places_left').then(({data})=>{if(typeof data==='number')setLeft(data)})},[]);
 if(!(left>0))return null;
 return <p className="pro-offer-banner">🎁 <span><b>Free NS Pro</b> for the first 50 new members: {left} {left===1?'place':'places'} left</span></p>;
}
