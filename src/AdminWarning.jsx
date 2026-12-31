import React from 'react';
import {ShieldAlert} from 'lucide-react';

export default function AdminWarning(){
 return <aside role="note" aria-label="Authorised access and monitoring warning" style={{display:'flex',alignItems:'flex-start',gap:14,margin:'16px 0',padding:'16px 18px',border:'1px solid #f0d9a8',borderRadius:12,background:'#fffaf0f5',color:'#4a3b1c',boxShadow:'0 6px 20px rgba(0,0,0,.15)',textAlign:'left'}}>
  <ShieldAlert size={26} color="#b7791f" style={{flexShrink:0}}/>
  <div style={{minWidth:0}}>
   <div style={{fontSize:16,fontWeight:700,marginBottom:6}}>Restricted area: admins only</div>
   <div style={{fontSize:13,lineHeight:1.6}}>If you’re not an authorised admin, please leave. Access attempts and admin actions may be logged and reviewed. Misuse can lead to a permanent ban, blocked access and, where appropriate, a report. Never share this page, your password or anything you see here.</div>
  </div>
 </aside>;
}
