import React,{useState}from'react';
import{supabase}from'./supabase';
import{rewrapIdentity}from'./crypto';

export default function AdminPasswordControls({has,users=[]}){
 const[accountCurrent,setAccountCurrent]=useState(''),[accountNew,setAccountNew]=useState(''),[accountConfirm,setAccountConfirm]=useState('');
 const[adminCurrent,setAdminCurrent]=useState(''),[adminNew,setAdminNew]=useState(''),[adminConfirm,setAdminConfirm]=useState('');
 const[target,setTarget]=useState(''),[resetPassword,setResetPassword]=useState(''),[resetConfirm,setResetConfirm]=useState(''),[resetReason,setResetReason]=useState('');
 const[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const members=users.filter(u=>u.role!=='admin');
 async function changeMessengerPassword(e){
  e.preventDefault();setError('');setNotice('');
  if(accountCurrent.length<12||accountNew.length<12||accountNew.length>128){setError('Use a current password and a new password between 12 and 128 characters.');return}
  if(accountNew!==accountConfirm){setError('The new passwords do not match.');return}
  if(accountCurrent===accountNew){setError('Choose a different new password.');return}
  setBusy(true);
  try{
   const{data:{user},error:userError}=await supabase.auth.getUser();
   if(userError||!user?.email)throw userError||new Error('Your signed-in account could not be verified.');
   const{error:reauthError}=await supabase.auth.signInWithPassword({email:user.email,password:accountCurrent});
   if(reauthError)throw new Error('Your current Messenger password was not accepted.');
   const{data:keyRow,error:keyError}=await supabase.from('private_keys').select('*').eq('user_id',user.id).maybeSingle();
   if(keyError)throw keyError;
   if(!keyRow)throw new Error('Your encrypted message-key backup is missing. Contact support before changing your password.');
   const wrapped=await rewrapIdentity(accountCurrent,accountNew,keyRow);
   const{data:saved,error:saveError}=await supabase.from('private_keys').update(wrapped).eq('user_id',user.id).select('user_id').maybeSingle();
   if(saveError||!saved)throw saveError||new Error('The encrypted message-key backup could not be updated.');
   const{error:authError}=await supabase.auth.updateUser({password:accountNew});
   if(authError){
    const{error:rollbackError}=await supabase.from('private_keys').update({private_key_blob:keyRow.private_key_blob,private_key_salt:keyRow.private_key_salt,private_key_iv:keyRow.private_key_iv}).eq('user_id',user.id);
    if(rollbackError)throw new Error('Password update failed and the encrypted-key backup could not be restored. Contact support immediately.');
    throw authError;
   }
   setAccountCurrent('');setAccountNew('');setAccountConfirm('');
   setNotice('Your Messenger password has been changed. Your encrypted message key was re-wrapped with the new password.');
  }catch(err){setError(err?.message||'Your Messenger password could not be changed.')}
  finally{setBusy(false)}
 }
 async function changeAdminPassword(e){
  e.preventDefault();setError('');setNotice('');
  if(adminCurrent.length<24||adminNew.length<24||adminNew.length>72){setError('Use an admin-console password between 24 and 72 characters.');return}
  if(adminNew!==adminConfirm){setError('The new admin-console passwords do not match.');return}
  if(adminCurrent===adminNew){setError('Choose a different admin-console password.');return}
  setBusy(true);
  const{data,error}=await supabase.rpc('admin_change_password',{p_current:adminCurrent,p_new:adminNew});
  setAdminCurrent('');setAdminNew('');setAdminConfirm('');
  if(error)setError(error.message);
  else if(data!==true)setError('The current admin-console password was not accepted. Please check it and try again.');
  else{setNotice('Admin-console password changed. The panel has been locked; sign in again with the new admin password.');window.location.assign('/admin')}
  setBusy(false);
 }
 async function resetMemberPassword(e){
  e.preventDefault();setError('');setNotice('');
  if(!target){setError('Choose a member account first.');return}
  if(resetPassword.length<12||resetPassword.length>128){setError('The new member password must be between 12 and 128 characters.');return}
  if(resetPassword!==resetConfirm){setError('The new member passwords do not match.');return}
  if(resetReason.trim().length<3){setError('Enter a reason of at least 3 characters for the audit log.');return}
  const person=members.find(u=>u.user_id===target);
  if(!person){setError('That member account is no longer available. Refresh the admin panel and try again.');return}
  if(!window.confirm('Set a new sign-in password for @'+person.username+'? They will need the password you provide to sign in. Their existing encrypted message key remains protected by their previous password.'))return;
  setBusy(true);
  const{data,error}=await supabase.functions.invoke('admin-set-user-password',{body:{user_id:target,password:resetPassword,reason:resetReason.trim()}});
  setResetPassword('');setResetConfirm('');
  if(error||data?.error)setError(data?.error||error?.message||'The member password could not be changed.');
  else{setNotice('Sign-in password updated for @'+(data?.username||person.username)+'. Give the new password to the member privately. They must use their previous password at the message-key unlock screen.');setTarget('');setResetReason('')}
  setBusy(false);
 }
 return <section className="admin-panel admin-password-controls">
  <div className="admin-panel-head"><div><h2>Password management</h2><p>Manage your own account and reset member sign-in passwords. Passwords are never displayed or retrieved.</p></div></div>
  <div className="admin-password-grid">
   <form className="tool-form" onSubmit={changeMessengerPassword}>
    <h3>Your Messenger account password</h3>
    <p className="admin-muted">Change the password you use to sign in to NS Messenger. Your encrypted private-key backup is re-wrapped before the password is updated.</p>
    <label>Current Messenger password<input type="password" autoComplete="current-password" minLength="12" required value={accountCurrent} onChange={e=>setAccountCurrent(e.target.value)}/></label>
    <label>New Messenger password<input type="password" autoComplete="new-password" minLength="12" maxLength="128" required value={accountNew} onChange={e=>setAccountNew(e.target.value)}/></label>
    <label>Confirm new Messenger password<input type="password" autoComplete="new-password" minLength="12" maxLength="128" required value={accountConfirm} onChange={e=>setAccountConfirm(e.target.value)}/></label>
    <button disabled={busy}>Change Messenger password</button>
   </form>
   <form className="tool-form" onSubmit={changeAdminPassword}>
    <h3>Separate Admin Console password</h3>
    <p className="admin-muted">This is the extra password used to unlock the private Admin Console. It is separate from your Messenger sign-in password.</p>
    <label>Current admin-console password<input type="password" autoComplete="current-password" minLength="24" required value={adminCurrent} onChange={e=>setAdminCurrent(e.target.value)}/></label>
    <label>New admin-console password<input type="password" autoComplete="new-password" minLength="24" maxLength="72" required value={adminNew} onChange={e=>setAdminNew(e.target.value)}/></label>
    <label>Confirm new admin-console password<input type="password" autoComplete="new-password" minLength="24" maxLength="72" required value={adminConfirm} onChange={e=>setAdminConfirm(e.target.value)}/></label>
    <button disabled={busy}>Change Admin Console password</button>
   </form>
  </div>
  {has('view_users')&&<form className="tool-form admin-user-password-reset" onSubmit={resetMemberPassword}>
   <h3>Set a member's password</h3>
   <p className="admin-muted">This changes the member's sign-in password only. Their encrypted message-key backup remains protected by their previous password, which they will need at the key-unlock screen. If they have forgotten that password, their existing encrypted messages cannot be recovered.</p>
   <label>Member account<select required value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choose a member…</option>{members.map(u=><option key={u.user_id} value={u.user_id}>@{u.username||'unknown'}</option>)}</select></label>
   <label>New sign-in password<input type="password" autoComplete="new-password" minLength="12" maxLength="128" required value={resetPassword} onChange={e=>setResetPassword(e.target.value)}/></label>
   <label>Confirm new sign-in password<input type="password" autoComplete="new-password" minLength="12" maxLength="128" required value={resetConfirm} onChange={e=>setResetConfirm(e.target.value)}/></label>
   <label>Reason for password reset<input required minLength="3" maxLength="300" value={resetReason} onChange={e=>setResetReason(e.target.value)} placeholder="Reason recorded in the admin activity log"/></label>
   <button disabled={busy||!members.length}>{busy?'Updating password…':'Set member password'}</button>
  </form>}
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {notice&&<p className="admin-notice" role="status">{notice}</p>}
 </section>;
}
