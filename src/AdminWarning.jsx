import React from 'react';
import {AlertTriangle} from 'lucide-react';

export default function AdminWarning(){
 return <aside role="alert" aria-label="Authorised access and monitoring warning" style={{display:'flex',alignItems:'flex-start',gap:14,margin:'16px 0',padding:'18px 20px',border:'2px solid #b42318',borderLeft:'9px solid #b42318',borderRadius:12,background:'#fff0ee',color:'#641b16',boxShadow:'0 5px 18px rgba(100,27,22,.12)'}}>
  <AlertTriangle size={30} color="#b42318" style={{flexShrink:0,marginTop:2}}/>
  <div style={{minWidth:0}}>
   <div style={{fontSize:16,fontWeight:900,letterSpacing:'.7px',textTransform:'uppercase',marginBottom:6}}>WARNING — AUTHORISED ACCESS ONLY</div>
   <div style={{fontSize:13,lineHeight:1.6,fontWeight:600}}>This administrator area is monitored. Access attempts, administrator actions and relevant security events may be logged and retained. Unauthorised access, attempted interference or misuse may result in your account being permanently suspended or banned. Device and network access may also be restricted where technically possible. All activity may be reviewed and reported where appropriate. Do not share this page, credentials or confidential information.</div>
  </div>
 </aside>;
}
