import React from'react';
export const ADMIN_NAME='Admin Team';
export default function SendAs({name,asAdmin,onChange}){
 return <div className="send-as" role="group" aria-label="Send as">
  <span>Send as</span>
  <button type="button" className={asAdmin?'':'on'} aria-pressed={!asAdmin} onClick={()=>onChange(false)}>{name||'Me'}</button>
  <button type="button" className={asAdmin?'on':''} aria-pressed={asAdmin} onClick={()=>onChange(true)}>🛡 {ADMIN_NAME}</button>
 </div>;
}
