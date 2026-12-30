import React,{useEffect,useRef,useState}from'react';
import{supabase}from'./supabase';
import'./voice.css';

// Voice notes: up to 10 seconds (5 a day in direct chats, 15 a day per group), encrypted on this device with a one-off key before upload.
// The key travels inside the (already encrypted) message, so the stored file can't be played by anyone else.
// The file is deleted once everyone in the chat has listened, or after 24 hours if nobody did.
export const VOICE_TAG='ns-voice:';
export const MAX_SECONDS=10;
export const VOICE_LIVE=true;
export const parseVoice=t=>{if(typeof t!=='string'||!t.startsWith(VOICE_TAG))return null;try{const v=JSON.parse(t.slice(VOICE_TAG.length));return v&&v.p&&v.k&&v.i?v:null}catch{return null}};
export const voiceLabel=t=>{const v=parseVoice(t);return v?'🎤 Voice note ('+Math.round(v.d||0)+'s)':t};

const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const pickMime=()=>{for(const m of['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'])try{if(window.MediaRecorder?.isTypeSupported?.(m))return m}catch{}return''};
export const voiceSupported=()=>!!(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder);

async function upload(chatId,blob,mime,seconds,group){
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,await blob.arrayBuffer());
 const path=chatId+'/'+crypto.randomUUID();
 const{error}=await supabase.storage.from('voice').upload(path,new Blob([data],{type:'application/octet-stream'}),{contentType:'application/octet-stream',upsert:false});
 if(error)throw new Error('Voice note could not be uploaded.');
 const{error:re}=await supabase.rpc('voice_register',{p_path:path,p_group:!!group});
 if(re){await supabase.storage.from('voice').remove([path]);throw new Error(/today|turned off/.test(re.message||'')?re.message:'Voice note could not be sent.')}
 const raw=await crypto.subtle.exportKey('raw',key);
 return VOICE_TAG+JSON.stringify({p:path,k:b64(raw),i:b64(iv),m:mime,d:Math.round(seconds*10)/10});
}

// Deletes files of your own voice notes that nobody listened to within 24 hours. Runs quietly on app start.
export async function voiceCleanup(){if(!VOICE_LIVE)return;try{const{data}=await supabase.rpc('voice_cleanup');const paths=(data||[]).map(x=>typeof x==='string'?x:x.voice_cleanup).filter(Boolean);if(paths.length)await supabase.storage.from('voice').remove(paths)}catch{}}

// Mic button + recording bar. getChatId() resolves the chat (conversation or group) id; onSend(text,label) sends the message.
export function VoiceButton({getChatId,chatRef,group=false,onSend,disabled,onError}){
 const getId=useRef(getChatId);getId.current=getChatId;
 const[rec,setRec]=useState(null),[secs,setSecs]=useState(0),[busy,setBusy]=useState(false),[status,setStatus]=useState(null);
 const refresh=async()=>{try{const id=await getId.current();const{data}=await supabase.rpc('voice_status',{p_chat:id,p_group:!!group});if(data)setStatus(data)}catch{}};
 useEffect(()=>{if(!VOICE_LIVE)return;refresh();const t=setInterval(refresh,60000);return()=>clearInterval(t)},[chatRef,group]);
 const chunks=useRef([]),started=useRef(0),timer=useRef(null),cancelled=useRef(false),stream=useRef(null);
 useEffect(()=>()=>{clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop())},[]);
 if(!VOICE_LIVE||!voiceSupported()||!status||!status.enabled)return null;
 const stopAll=()=>{clearInterval(timer.current);stream.current?.getTracks().forEach(t=>t.stop());stream.current=null};
 async function start(){
  onError?.('');
  if(!status.unlimited&&status.left<=0){onError?.(group?'This group has used all 15 voice notes for today. Try again tomorrow.':'You\'ve sent your 5 voice notes for today. Try again tomorrow.');return}
  try{stream.current=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}
  catch{onError?.('Allow microphone access to send voice notes. Check your browser or phone settings for this site.');return}
  const mime=pickMime(),r=new MediaRecorder(stream.current,mime?{mimeType:mime,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});
  chunks.current=[];cancelled.current=false;started.current=Date.now();setSecs(0);
  r.ondataavailable=e=>{if(e.data?.size)chunks.current.push(e.data)};
  r.onstop=async()=>{stopAll();const seconds=Math.min(MAX_SECONDS,(Date.now()-started.current)/1000);setRec(null);
   if(cancelled.current||seconds<0.8||!chunks.current.length)return;
   setBusy(true);
   try{const type=r.mimeType||mime||'audio/webm',blob=new Blob(chunks.current,{type});const id=await getChatId();if(!id)throw new Error('Open the chat again, then try.');
    const text=await upload(id,blob,type,seconds,group);await onSend(text,'🎤 Voice note ('+Math.round(seconds)+'s)')}
   catch(e){onError?.(e?.message||'Voice note could not be sent.')}
   setBusy(false);refresh()};
  r.start(250);setRec(r);
  timer.current=setInterval(()=>{const s=(Date.now()-started.current)/1000;setSecs(s);if(s>=MAX_SECONDS&&r.state==='recording')r.stop()},200);
 }
 const finish=()=>{if(rec?.state==='recording')rec.stop()};
 const cancel=()=>{cancelled.current=true;if(rec?.state==='recording')rec.stop();else stopAll()};
 if(busy)return <span className="voice-sending">Sending…</span>;
 if(rec)return <div className="voice-recording" role="status"><button type="button" className="voice-cancel" onClick={cancel} aria-label="Cancel voice note">✕</button><i className="voice-dot"/><span className="voice-time">0:{String(Math.floor(secs)).padStart(2,'0')}</span><span className="voice-track"><b style={{width:Math.min(100,secs/MAX_SECONDS*100)+'%'}}/></span><span className="voice-max">0:10</span><button type="button" className="voice-send" onClick={finish}>Send</button></div>;
 return <button type="button" className={'voice-mic'+(!status.unlimited&&status.left<=0?' used-up':'')} title={status.unlimited?'Record a voice note (up to 10 seconds) · unlimited':'Record a voice note (up to 10 seconds) · '+status.left+' of '+status.limit+' left today'} aria-label={status.unlimited?'Record a voice note':'Record a voice note, '+status.left+' left today'} disabled={disabled} onClick={start}>🎤<em className="voice-left">{status.unlimited?'∞':status.left}</em></button>;
}

// A voice note in a message bubble. Listeners can play it once; then it's gone.
export function VoiceNote({v,m,mine,group}){
 const expired=!m.played_at&&Date.now()-new Date(m.created_at).getTime()>864e5;
 const[state,setState]=useState(m.played_at?'gone':expired?'expired':'ready'),[url,setUrl]=useState(null),[err,setErr]=useState('');
 const audio=useRef(null);
 useEffect(()=>{setState(m.played_at?'gone':expired?'expired':'ready')},[m.played_at,expired]);
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url]);
 async function play(){
  if(url){audio.current?.play();return}
  setState('loading');setErr('');
  try{const{data,error}=await supabase.storage.from('voice').download(v.p);if(error||!data)throw 0;
   const key=await crypto.subtle.importKey('raw',unb64(v.k),{name:'AES-GCM'},false,['decrypt']);
   const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(v.i)},key,await data.arrayBuffer());
   const u=URL.createObjectURL(new Blob([plain],{type:v.m||'audio/webm'}));setUrl(u);setState('playing');
   requestAnimationFrame(()=>audio.current?.play().catch(()=>setState('paused')));
  }catch{setState(expired?'expired':mine?'ready':'gone');setErr(mine&&!expired?'Could not load it. It may have been listened to already.':'')}
 }
 async function ended(){
  setState(mine?'ready':'done');
  if(mine)return;
  try{const{data}=await supabase.rpc('voice_played',{p_message:m.id,p_group:!!group,p_path:v.p});if(data)await supabase.storage.from('voice').remove([data])}catch{}
 }
 const len='0:'+String(Math.round(v.d||0)).padStart(2,'0');
 if(state==='expired')return <div className="voice-note gone">🎤 Voice note · expired after 24 hours</div>;
 if(state==='gone'||state==='done')return <div className="voice-note gone">🎤 Voice note · {mine?'listened ✓':'listened'}</div>;
 return <div className={'voice-note '+state}>
  <button type="button" className="voice-play" onClick={state==='playing'?()=>audio.current?.pause():play} aria-label={state==='playing'?'Pause':'Play voice note'}>{state==='loading'?'…':state==='playing'?'❚❚':'▶'}</button>
  <span className="voice-wave" aria-hidden="true">{Array.from({length:18},(_,i)=><i key={i} style={{height:6+((i*7+3)%11)*1.6+'px'}}/>)}</span>
  <span className="voice-len">{len}</span>
  {!mine&&state==='ready'&&<small className="voice-once">Plays once · within 24h</small>}
  {url&&<audio ref={audio} src={url} onPlay={()=>setState('playing')} onPause={e=>{if(!e.target.ended)setState('paused')}} onEnded={ended} preload="auto"/>}
  {err&&<small className="voice-err">{err}</small>}
 </div>;
}
