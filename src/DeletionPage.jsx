import React,{useEffect,useState}from'react';
import{supabase,onUserChange}from'./supabase';
import{LockKeyhole,ShieldCheck,ArrowLeft,LogOut,AlertTriangle}from'lucide-react';
import'./admin.css';

export default function DeletionPage(){
 const[session,setSession]=useState(null),[perms,setPerms]=useState(null),[loading,setLoading]=useState(true);
 const[configured,setConfigured]=useState(false),[unlocked,setUnlocked]=useState(false),[password,setPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState('');
 const[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const hasOwner=!!perms&&(perms.includes('owner'));
 useEffect(()=>{let live=true;
  supabase.auth.getSession().then(({data})=>{if(!live)return;setSession(data.session);setLoading(false)});
  const{data:l}=onUserChange(s=>{setSession(s);setUnlocked(false);setPerms(null)});
  return()=>{live=false;l.subscription.unsubscribe()};
 },[]);
 useEffect(()=>{let live=true;setPerms(null);setConfigured(false);setUnlocked(false);
  if(!session)return;
  supabase.rpc('admin_panel_my_permissions').then(({data,error})=>{if(!live)return;if(error){setError(error.message);return}const p=data||[];setPerms(p);if(p.includes('owner'))supabase.rpc('admin_panel_password_status').then(({data:status,error:e})=>{if(!live)return;if(e)setError(e.message);else setConfigured(!!status)})});
  return()=>{live=false};
 },[session?.user?.id]);
 async function setup(e){e.preventDefault();setError('');if(password.length<24){setError('Use at least 24 characters for the separate admin password.');return}if(password!==confirmPassword){setError('The passwords do not match.');return}setBusy(true);const{error}=await supabase.rpc('admin_panel_set_password',{p_password:password});if(error)setError(error.message);else{setConfigured(true);setNotice('Separate admin password created. Keep it somewhere safe.');setPassword('');setConfirmPassword('')}setBusy(false)}
 async function unlock(e){e.preventDefault();setError('');setBusy(true);const{data,error}=await supabase.rpc('admin_panel_unlock',{p_password:password});setPassword('');if(error||data!==true){setError(error?.message||'Incorrect admin password.');setBusy(false);return}setUnlocked(true);setBusy(false)}
 async function deleteEverything(){
  if(!window.confirm('This permanently deletes EVERY account, message, group, support request and finance record, including yours. It cannot be undone. Continue?'))return;
  const typed=window.prompt('Type DELETE EVERYTHING to confirm');
  if(typed===null)return;
  const pass=window.prompt('Enter your admin password');
  if(!pass)return;
  setBusy(true);setError('');setNotice('Deletion request running…');
  const{error}=await supabase.rpc('admin_panel_delete_everything',{p_password:pass,p_confirm:typed});
  if(error){setError(error.message);setNotice('');setBusy(false);return}
  try{await supabase.auth.signOut({scope:'local'})}catch{}
  window.location.href='/';
 }
 if(loading)return <div className="admin-lock"><p>Loading deletion controls…</p></div>;
 if(!session)return <div className="admin-lock"><section><LockKeyhole/><h1>D.H deletion controls</h1><p>Sign in to your D.H Messenger account first.</p><a href="/">Return to Messenger</a></section></div>;
 if(!perms)return <div className="admin-lock"><p>Checking owner access…</p></div>;
 if(!hasOwner)return <div className="admin-lock"><section><ShieldCheck/><h1>Restricted area</h1><p>Only the account owner can access the deletion controls.</p><a href="/admin">Return to Admin</a></section></div>;
 if(!configured)return <div className="admin-lock"><section><div className="admin-mark"><ShieldCheck/></div><small>D.H ENTERTAINMENT · SEPARATE DELETION AREA</small><h1>Set your admin password</h1><p>Create a separate password of at least 24 characters. This is shared with the main admin panel.</p><form onSubmit={setup}><label>New admin password<input type="password" minLength="24" maxLength="256" autoComplete="new-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Confirm admin password<input type="password" minLength="24" maxLength="256" autoComplete="new-password" required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label><button disabled={busy}>{busy?'Saving securely…':'Create separate admin password'}</button></form>{error&&<p className="admin-error">{error}</p>}<a href="/admin">← Back to Admin</a></section></div>;
 if(!unlocked)return <div className="admin-lock"><section><div className="admin-mark"><LockKeyhole/></div><small>D.H ENTERTAINMENT · SEPARATE DELETION AREA</small><h1>Deletion controls</h1><p>Enter your separate admin password. This unlock is separate from the main admin page and lasts only for this page view.</p><form onSubmit={unlock}><label>Separate admin password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy}>{busy?'Checking…':'Unlock deletion controls'}</button></form>{error&&<p className="admin-error">{error}</p>}<a href="/admin">← Back to Admin</a></section></div>;
 return <div className="admin-app"><header className="admin-header"><div className="admin-brand"><span><AlertTriangle/></span><div><b>D.H DELETION CONTROLS</b><small>SEPARATE OWNER-ONLY AREA</small></div></div><div className="admin-actions"><a href="/admin"><ArrowLeft size={15}/> Admin panel</a><a href="/">Messenger</a><button onClick={()=>{setUnlocked(false);setPassword('')}}><LockKeyhole size={15}/> Lock page</button><button onClick={()=>supabase.auth.signOut()}><LogOut size={15}/> Sign out</button></div></header><main className="admin-content"><div className="admin-title"><div><small>OWNER-ONLY WORKSPACE</small><h1>Permanent deletion</h1><p>This is a separate page. The deletion routine is copied here and the original admin-panel routine has been left untouched.</p></div></div><section className="admin-panel" style={{borderColor:'#c0392b'}}><div className="admin-panel-head"><div><h2>Delete everything</h2><p>Permanently erases all accounts, messages, groups, support requests and finance records, then shows the site's deleted-state screen. This cannot be undone.</p></div></div><div style={{padding:18}}><p><b>Before continuing:</b> this does not delete your GitHub repository or Cloudflare project. Review backups and external copies separately.</p><button type="button" disabled={busy} onClick={deleteEverything} style={{border:0,borderRadius:8,padding:'12px 16px',fontWeight:700,cursor:'pointer',background:'#c0392b',color:'#fff'}}>{busy?'Working…':'Permanently delete all Messenger data'}</button>{error&&<p className="admin-error">{error}</p>}{notice&&<p className="admin-notice">{notice}</p>}</div></section><footer>D.H ENTERTAINMENT · SEPARATE DELETION PAGE</footer></main></div>;
}
