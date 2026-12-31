import React,{useEffect,useState}from'react';
import{supabase}from'./supabase';
import'./seasons.css';

// Seasonal site themes, switched on for everyone from the admin panel (Site tab).
export const SEASONS=[
 {id:'none',label:'Off',icon:'⚪',float:[]},
 {id:'newyear',label:'New Year',icon:'🎉',float:['🎉','🎊','✨','🥂']},
 {id:'christmas',label:'Christmas',icon:'🎄',float:['❄️','❄️','🎄','🎁']},
 {id:'halloween',label:'Halloween',icon:'🎃',float:['🎃','👻','🦇','🕸️']},
 {id:'valentines',label:'Valentine’s',icon:'💘',float:['💖','💕','💘','🌹']},
 {id:'easter',label:'Easter',icon:'🐣',float:['🐣','🥚','🐰','🌷']},
 {id:'bonfire',label:'Bonfire Night',icon:'🎆',float:['🎆','🔥','✨','🎇']},
 {id:'summer',label:'Summer',icon:'☀️',float:['☀️','🌴','🍦','🏖️']}
];
const ADMIN_PATH=/^\/(admin|secretlogin)(\/|$)/;

// Applies the chosen season to the whole public site: background tint + a few drifting emoji.
export function SeasonTheme(){
 const[season,setSeason]=useState('none');
 useEffect(()=>{if(ADMIN_PATH.test(location.pathname))return;let live=true;const check=()=>supabase.rpc('get_site_season').then(({data,error})=>{if(live&&!error)setSeason(data||'none')});check();const t=setInterval(check,60000);return()=>{live=false;clearInterval(t)}},[]);
 useEffect(()=>{const el=document.documentElement;if(season==='none')delete el.dataset.season;else el.dataset.season=season},[season]);
 const s=SEASONS.find(x=>x.id===season);
 if(!s||!s.float.length)return null;
 return <div className="season-float" aria-hidden="true">{Array.from({length:14},(_,i)=><span key={i} style={{left:(i*7.3+3)%100+'%',animationDelay:(i*1.7)%12+'s',animationDuration:12+(i%5)*3+'s',fontSize:14+(i%4)*5+'px'}}>{s.float[i%s.float.length]}</span>)}</div>;
}

// Admin buttons, one per season.
export function AdminSeasons(){
 const[season,setSeason]=useState(null),[busy,setBusy]=useState(false),[err,setErr]=useState('');
 useEffect(()=>{supabase.rpc('get_site_season').then(({data})=>setSeason(data||'none'))},[]);
 async function pick(id){setBusy(true);setErr('');const{data,error}=await supabase.rpc('admin_panel_set_site_season',{p_season:id});setBusy(false);if(error)setErr(error.message);else setSeason(data)}
 return <section className="admin-panel"><div className="admin-panel-head"><div><h2>🎨 Seasonal theme</h2><p>Theme the whole site for a holiday. Everyone sees it within about a minute. Admin pages stay normal.</p></div><strong>{SEASONS.find(s=>s.id===season)?.label?.toUpperCase()||'…'}</strong></div>
  <div className="season-buttons">{SEASONS.map(s=><button type="button" key={s.id} disabled={busy} className={season===s.id?'':'secondary'} onClick={()=>pick(s.id)}>{s.icon} {s.label}</button>)}</div>
  {err&&<p className="admin-error">{err}</p>}
 </section>;
}

// "It's their birthday!" cards at the top of the chat list (friends who set a birthday in their profile).
export function BirthdayBanner({people,onOpen}){
 const[ids,setIds]=useState([]),[hidden,setHidden]=useState(()=>{try{return JSON.parse(localStorage.getItem('ns-bday-hidden')||'{}')}catch{return{}}});
 useEffect(()=>{supabase.rpc('get_friend_birthdays_today').then(({data})=>setIds((data||[]).map(r=>r.id)))},[]);
 const today=new Date().toISOString().slice(0,10);
 const list=people.filter(p=>ids.includes(p.id)&&hidden[p.id]!==today);
 if(!list.length)return null;
 const hide=id=>{const n={...hidden,[id]:today};setHidden(n);try{localStorage.setItem('ns-bday-hidden',JSON.stringify(n))}catch{}};
 return <div className="bday-list">{list.map(p=><div className="bday-card" key={p.id}>
  <span className="bday-cake">🎂</span><div><b>{p.display_name||'@'+p.username}</b><small>🎈 It’s their birthday!</small></div>
  <button type="button" onClick={()=>onOpen(p)}>Say happy birthday</button><button type="button" className="bday-x" aria-label="Hide" onClick={()=>hide(p.id)}>✕</button>
 </div>)}</div>;
}
