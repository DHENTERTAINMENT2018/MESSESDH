import React,{useEffect,useRef,useState}from'react';
import'./newyear.css';

// New Year's Day celebration: fireworks + a friendly notice.
// Shows only on 1 January (UK time). Add ?newyear=1 to the URL to preview it any day.
function isNewYearsDay(){
 try{if(new URLSearchParams(location.search).get('newyear')==='1')return true}catch{}
 const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',day:'numeric',month:'numeric'}).formatToParts(new Date());
 return p.find(x=>x.type==='day')?.value==='1'&&p.find(x=>x.type==='month')?.value==='1';
}

function Fireworks(){
 const ref=useRef(null);
 useEffect(()=>{
  const c=ref.current,ctx=c.getContext('2d');let raf,parts=[],rockets=[],last=0;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const size=()=>{c.width=innerWidth*devicePixelRatio;c.height=innerHeight*devicePixelRatio;ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)};
  size();addEventListener('resize',size);
  const colours=['#ff4d6d','#ffd166','#06d6a0','#4cc9f0','#b388ff','#ffffff','#ff9f1c'];
  const burst=(x,y)=>{const col=colours[Math.random()*colours.length|0],n=60+Math.random()*40;for(let i=0;i<n;i++){const a=Math.PI*2*i/n,s=1.5+Math.random()*3.5;parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1,col})}};
  const tick=t=>{
   ctx.clearRect(0,0,innerWidth,innerHeight);
   if(t-last>(reduce?2500:900)){last=t;rockets.push({x:innerWidth*(.15+Math.random()*.7),y:innerHeight,vy:-(7+Math.random()*4),top:innerHeight*(.15+Math.random()*.3)})}
   rockets=rockets.filter(r=>{r.y+=r.vy;r.vy+=.08;ctx.fillStyle='#ffe8a3';ctx.fillRect(r.x,r.y,2,6);if(r.y<=r.top||r.vy>=0){burst(r.x,r.y);return false}return true});
   parts=parts.filter(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.04;p.vx*=.985;p.life-=.012;ctx.globalAlpha=Math.max(p.life,0);ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(p.x,p.y,2,0,7);ctx.fill();return p.life>0});
   ctx.globalAlpha=1;raf=requestAnimationFrame(tick)};
  raf=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(raf);removeEventListener('resize',size)}
 },[]);
 return <canvas ref={ref} className="ny-fireworks" aria-hidden="true"/>;
}

export default function NewYear(){
 const[on]=useState(isNewYearsDay);
 const key='ns-newyear-2027-dismissed';
 const[closed,setClosed]=useState(()=>{try{return localStorage.getItem(key)==='yes'}catch{return false}});
 const[fx,setFx]=useState(true);
 if(!on)return null;
 return <>
  {fx&&<Fireworks/>}
  <button type="button" className="ny-fx-toggle" onClick={()=>setFx(v=>!v)}>{fx?'🎆 Fireworks off':'🎆 Fireworks on'}</button>
  {!closed&&<div className="ny-backdrop"><section className="ny-card" role="dialog" aria-modal="true" aria-labelledby="ny-title">
   <div className="ny-emoji">🎉🥂🎆</div>
   <h2 id="ny-title">Happy New Year!</h2>
   <p className="ny-warn">⚠️ Please don’t message loads today — put the phone down and go have some fun!</p>
   <p>Have a brilliant 2027. Happy New Year from NS Messenger and everyone who builds it. 💙</p>
   <button type="button" onClick={()=>{try{localStorage.setItem(key,'yes')}catch{}setClosed(true)}}>Will do — Happy New Year! 🎊</button>
  </section></div>}
 </>;
}
