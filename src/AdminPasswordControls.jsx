import React,{useState}from'react';
import{supabase}from'./supabase';
import{rewrapIdentity}from'./crypto';

export default function AdminPasswordControls(){
 const[accountCurrent,setAccountCurrent]=useState(''),[accountNew,setAccountNew]=useState(''),[accountConfirm,setAccountConfirm]=useState('');
 const[adminCurrent,setAdminCurrent]=useState(''),[adminNew,setAdminNew]=useState(''),[adminConfirm,setAdminConfirm]=useState('');
 const[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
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
   setNotice('Your Messenger password has been changed. Your encrypted message key was re-wrapped with the new password. Sign in to the Admin Console again.');await supabase.rpc('admin_panel_lock');window.location.assign('/admin');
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
 return <section className="admin-panel admin-password-controls">
  <div className="admin-panel-head"><div><h2>Password management</h2><p>Change your own passwords securely. Passwords are never displayed or retrieved.</p></div></div>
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
  <p className="admin-muted">For another member's password, the existing secure process is under “Password-change requests”: the member requests a change, an administrator approves it, and the member enters their own new password. Administrators cannot see or choose a member's password through that process.</p>
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {notice&&<p className="admin-notice" role="status">{notice}</p>}
 </section>;
}
