// What's inside a message: plain text, or (when replying) a small JSON wrapper with the quoted message.
// Groups have always used the wrapper; direct chats only use it for replies, so plain messages stay plain.
export const MAX_LENGTH=4000;
export const wrap=(text,replyTo)=>JSON.stringify({v:2,text,replyTo:replyTo?{id:replyTo.id,username:replyTo.username,text:String(replyTo.text||'').slice(0,240)}:null});
export function unwrap(plain){
 if(typeof plain==='string'&&plain.startsWith('{"v":2')){try{const p=JSON.parse(plain);if(p&&p.v===2&&typeof p.text==='string')return{text:p.text,replyTo:p.replyTo&&typeof p.replyTo.text==='string'?{id:String(p.replyTo.id||''),username:String(p.replyTo.username||''),text:p.replyTo.text}:null}}catch{}}
 return{text:plain,replyTo:null};
}

// Splits text into plain pieces and web links. Only http(s) links are ever made clickable.
const LINK=/\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
export function pieces(text){
 const out=[];let at=0;
 for(const m of String(text||'').matchAll(LINK)){
  let url=m[0];
  // Leave off punctuation that ends the sentence, and a closing bracket that was opened before the link.
  while(/[.,!?;:…]$/.test(url)||(url.endsWith(')')&&!url.includes('(')))url=url.slice(0,-1);
  let href;try{href=new URL(/^www\./i.test(url)?'https://'+url:url)}catch{continue}
  if(!/^https?:$/.test(href.protocol)||!href.hostname.includes('.'))continue;
  if(m.index>at)out.push({text:text.slice(at,m.index)});
  out.push({text:url,href:href.href});at=m.index+url.length;
 }
 if(at<String(text||'').length)out.push({text:text.slice(at)});
 return out;
}

// One to three emoji on their own are shown large.
const EMOJI=/^(?:\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)+$/u;
export function onlyEmoji(text){
 const t=String(text||'').replace(/\s/g,'');if(!t||t.length>40||!EMOJI.test(t))return false;
 const n=typeof Intl!=='undefined'&&Intl.Segmenter?[...new Intl.Segmenter('en',{granularity:'grapheme'}).segment(t)].length:[...t].length;
 return n<=3;
}

// Newest state of each message, oldest first. Used when a live update arrives for a chat that is already open.
export function merge(list,row){
 const i=list.findIndex(x=>x.id===row.id);
 if(i>=0){const next=list.slice();next[i]={...list[i],...row};return next}
 const next=[...list,row],last=list.at(-1);
 return last&&new Date(last.created_at)>new Date(row.created_at)?next.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)):next;
}

// Why a message didn't go, in plain words.
export function plainError(e){
 const t=String(e?.message||e||'');
 if(!navigator.onLine||/failed to fetch|networkerror|load failed|timeout|timed out|aborted/i.test(t+' '+e?.name))return"Check your connection.";
 if(/row-level security/i.test(t))return'Messaging may be paused, or this person is not available.';
 return t||'Something went wrong.';
}
