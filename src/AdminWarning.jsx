import React from 'react';
import {AlertTriangle} from 'lucide-react';

export default function AdminWarning(){
 return <aside role="alert" aria-label="Authorised access and monitoring warning" style={{display:'flex',alignItems:'flex-start',gap:16,margin:'16px 0',padding:'22px 24px',border:'2px solid #ff2d20',borderRadius:12,background:'repeating-linear-gradient(45deg,#ff2d20 0 14px,#000 14px 28px) top/100% 10px no-repeat,#0b0000',color:'#ffd9d6',boxShadow:'0 0 28px rgba(255,45,32,.55)',fontFamily:'ui-monospace,Consolas,monospace',textAlign:'left'}}>
  <AlertTriangle size={40} color="#ff2d20" style={{flexShrink:0,marginTop:8}}/>
  <div style={{minWidth:0}}>
   <div style={{fontSize:22,fontWeight:900,letterSpacing:2,color:'#ff4438',margin:'6px 0 10px'}}>⛔ STOP. RESTRICTED SYSTEM ⛔</div>
   <div style={{fontSize:14,lineHeight:1.7,fontWeight:700}}>If you are not an authorised administrator, LEAVE NOW. This area is monitored. Access attempts, administrator actions and security events may be logged, kept and reviewed. Unauthorised access, interference or misuse may get your account PERMANENTLY BANNED, your device or network blocked where technically possible, and may be reported where appropriate. Never share this page, your password or anything you see here.</div>
   <div style={{marginTop:10,color:'#ff4438',fontWeight:900,letterSpacing:1}}>YOU HAVE BEEN WARNED.</div>
  </div>
 </aside>;
}
