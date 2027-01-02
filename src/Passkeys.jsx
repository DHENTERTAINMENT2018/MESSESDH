import React,{useEffect,useState}from'react';
import{ask}from'./ui';
import{supabase}from'./supabase';
import{savePasskeyIdentity,clearPasskeyIdentity}from'./deviceVault';
import'./passkeys.css';

// Passkeys: sign in with Face ID, Touch ID, a fingerprint or your device PIN.
// Passkeys are switched off in Supabase (every request returns 404). Turn them on under Authentication, then set this to true.
export const PASSKEYS_LIVE=false;
export const passkeysSupported=()=>{try{return PASSKEYS_LIVE&&!!window.PublicKeyCredential&&!!navigator.credentials}catch{return false}};
const FLAG='ns-passkey-signin';
export const signedInWithPasskey=()=>{try{return sessionStorage.getItem(FLAG)==='1'}catch{return false}};
export const forgetPasskeySignIn=()=>{try{sessionStorage.removeItem(FLAG)}catch{}};
const device=()=>{const ua=navigator.userAgent||'';if(/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))return'Face ID';if(/Mac/.test(ua))return'Touch ID';if(/Android/.test(ua))return'fingerprint';return'passkey'};
const friendly=e=>{const c=e?.code||'',m=String(e?.message||'');
 if(c==='passkey_disabled'||/passkey.*disabled|not enabled/i.test(m))return'Passkeys aren\u2019t switched on yet. Use your password for now.';
 if(c==='webauthn_credential_not_found')return'This passkey isn\u2019t linked to an account any more. Sign in with your password, then add a new one from ☰ › Passkeys.';
 if(c==='webauthn_credential_exists')return'This device already has a passkey for your account.';
 if(c==='too_many_passkeys')return'You\u2019ve reached the passkey limit. Remove an old one first.';
 if(c==='user_banned')return'This account can\u2019t sign in right now.';
 if(/NotAllowed|cancel|abort|timed out/i.test(m+e?.name))return'';
 return'Passkey sign-in didn\u2019t work. Try again, or use your password.'};

export function PasskeySignIn({disabled,onError}){
 const[busy,setBusy]=useState(false);
 if(!passkeysSupported())return null;
 const go=async()=>{onError('');setBusy(true);try{sessionStorage.setItem(FLAG,'1')}catch{}
  const{error}=await supabase.auth.signInWithPasskey();
  if(error){forgetPasskeySignIn();onError(friendly(error))}
  setBusy(false)};
 const what=device();
 return <div className="passkey-signin"><button type="button" className="passkey-btn" disabled={disabled||busy} onClick={go}>{busy?'Waiting for '+what+'…':<>🔑 Sign in with {what==='passkey'?'a passkey':what}</>}</button><div className="passkey-or"><span>or use your password</span></div></div>;
}

export function PasskeyManager({userId,priv,canKeepKey,onClose}){
 const[list,setList]=useState(null),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const load=async()=>{const{data,error}=await supabase.auth.passkey.list();if(error){setList([]);setMsg(friendly(error))}else setList(data||[])};
 useEffect(()=>{load()},[]);
 const add=async()=>{setBusy(true);setMsg('');const{error}=await supabase.auth.registerPasskey();
  if(error){const f=friendly(error);setMsg(f||'')}else{try{localStorage.setItem('ns-passkey-device:'+userId,'1')}catch{}if(canKeepKey&&priv)await savePasskeyIdentity(userId,priv).catch(()=>{});setMsg('Done! Next time, just tap “Sign in with '+device()+'”.');await load()}
  setBusy(false)};
 const remove=async p=>{if(!await ask({title:'Remove this passkey?',body:'You can always add it again.',confirm:'Remove',danger:true}))return;setBusy(true);const{error}=await supabase.auth.passkey.delete({passkeyId:p.id});if(error)setMsg(friendly(error)||'Could not remove it.');else{await load();if((list||[]).length<=1){try{localStorage.removeItem('ns-passkey-device:'+userId)}catch{}await clearPasskeyIdentity(userId).catch(()=>{})}}setBusy(false)};
 const when=v=>v?new Date(v).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'never';
 return <div className="passkey-back" onClick={onClose}><section className="passkey-card" role="dialog" aria-modal="true" aria-labelledby="pk-title" onClick={e=>e.stopPropagation()}>
  <h2 id="pk-title">🔑 Passkeys</h2>
  <p className="passkey-sub">Sign in with {device()==='passkey'?'your fingerprint, face or device PIN':device()} instead of typing your password. Your password still works too.</p>
  {passkeysSupported()?<button type="button" className="passkey-btn" disabled={busy} onClick={add}>{busy?'Follow the steps on your device…':'+ Add a passkey for this device'}</button>:<p className="passkey-sub">This browser doesn’t support passkeys. Try Safari, Chrome or Edge.</p>}
  {msg&&<p className="passkey-msg">{msg}</p>}
  <h3>Your passkeys</h3>
  {list===null?<p className="passkey-sub">Loading…</p>:list.length?<ul className="passkey-list">{list.map(p=><li key={p.id}><span><b>{p.friendly_name||'Passkey'}</b><small>Added {when(p.created_at)} · last used {when(p.last_used_at)}</small></span><button type="button" disabled={busy} onClick={()=>remove(p)}>Remove</button></li>)}</ul>:<p className="passkey-sub">None yet.</p>}
  <button type="button" className="passkey-close" onClick={onClose}>Close</button>
 </section></div>;
}

// A one-time suggestion after signing in, if this device has no passkey yet.
export function PasskeyPrompt({userId,onSetUp}){
 const[show,setShow]=useState(false);
 useEffect(()=>{if(!passkeysSupported()||!userId)return;let n=0;
  try{if(localStorage.getItem('ns-passkey-device:'+userId)||localStorage.getItem('ns-passkey-prompt:'+userId))return}catch{return}
  const t=setInterval(()=>{n++;if(n>40){clearInterval(t);return}if(document.querySelector('.intro-film,.welcome-pop,.invite-back,.passkey-back'))return;clearInterval(t);setShow(true)},3000);
  return()=>clearInterval(t)},[userId]);
 if(!show)return null;
 const close=()=>{try{localStorage.setItem('ns-passkey-prompt:'+userId,'1')}catch{}setShow(false)};
 return <div className="passkey-prompt" role="dialog" aria-label="Sign in faster"><span className="passkey-prompt-icon">🔑</span><span><b>Sign in faster next time</b><small>Use {device()==='passkey'?'your fingerprint or device PIN':device()} instead of typing your password.</small></span><div><button type="button" className="passkey-btn small" onClick={()=>{close();onSetUp()}}>Set up</button><button type="button" className="passkey-later" onClick={close}>Not now</button></div></div>;
}
