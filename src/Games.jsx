import React,{useEffect,useState}from'react';
import{ask}from'./ui';
import{supabase}from'./supabase';
import{notify}from'./push';
import'./games.css';

const NAMES={ttt:'Tic-tac-toe',c4:'Connect Four'};

export default function GamesPage(){
 const[me,setMe]=useState(undefined),[games,setGames]=useState([]),[friends,setFriends]=useState([]),[groups,setGroups]=useState([]),
  [openId,setOpenId]=useState(null),[kind,setKind]=useState('ttt'),[who,setWho]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){const{data,error}=await supabase.rpc('game_list');if(error)setError(error.message);else setGames(data||[])}
 useEffect(()=>{supabase.auth.getSession().then(({data})=>setMe(data.session?.user?.id||null))},[]);
 useEffect(()=>{if(!me)return;load();supabase.rpc('get_my_friends').then(({data})=>setFriends(data||[]));supabase.from('group_conversations').select('id,name').then(({data})=>setGroups(data||[]));
  const t=setInterval(()=>{if(!document.hidden)load()},2500);return()=>clearInterval(t)},[me]);
 async function call(name,args){setBusy(true);setError('');const{data,error}=await supabase.rpc(name,args);if(error)setError(error.message);await load();setBusy(false);return error?null:data}
 async function start(e){e.preventDefault();const[type,id]=who.split(':');const made=await call('game_create',{p_kind:kind,p_opponent:type==='f'?id:null,p_group:type==='g'?id:null});if(made){notify('game',{conversation_id:made});setOpenId(made)}}

 async function playAgain(){const g=games.find(x=>x.id===openId);if(!g)return;const other=g.player_x===me?g.player_o:g.player_x;const made=await call('game_create',{p_kind:g.kind,p_opponent:g.group_id?null:other,p_group:g.group_id||null});if(made){notify('game',{conversation_id:made});setOpenId(made)}}
 const sideOf=g=>g.player_x===me?'x':g.player_o===me?'o':!g.player_o&&g.group_id?'o':null;
 const title=g=>'@'+g.x_name+' v '+(g.o_name?'@'+g.o_name:'anyone')+(g.group_name?' · '+g.group_name:'');
 const status=g=>g.winner==='draw'?'Draw':g.winner?'@'+(g.winner==='x'?g.x_name:g.o_name)+' won':sideOf(g)===g.turn?'Your turn':'Waiting for '+(g.turn==='x'?'@'+g.x_name:g.o_name?'@'+g.o_name:'someone to join');
 const game=games.find(g=>g.id===openId);

 if(me===null)return <main className="status-page"><section><h1>Games</h1><p>Sign in to play.</p><a href="/">← Sign in</a></section></main>;
 return <main className="status-page"><section>
  <h1>{game?NAMES[game.kind]:'Games'}</h1>
  {error&&<p role="alert" className="game-error">{error}</p>}
  {game?<>
   <p>{title(game)}</p>
   <div className="status-head game-status" role="status">{status(game)}</div>
   <div className={'board '+game.kind}>{[...game.board].map((v,i)=>{const col=i%7;const can=!busy&&!game.winner&&sideOf(game)===game.turn&&(game.kind==='c4'?game.board[col]==='-':v==='-');
    return <button type="button" key={i} className={'cell '+v} disabled={!can} aria-label={'Square '+(i+1)+(v==='-'?'':' '+v)} onClick={async()=>{if(await call('game_move',{p_id:game.id,p_cell:game.kind==='c4'?col:i}))notify('game',{conversation_id:game.id})}}>{game.kind==='ttt'&&v!=='-'?v.toUpperCase():''}</button>})}</div>
   {game.kind==='c4'&&<p>Tap a column to drop your counter. @{game.x_name} is red.</p>}
   {game.winner&&(game.player_x===me||game.player_o===me)&&<button type="button" className="game-btn" disabled={busy} onClick={playAgain}>🔁 Play again</button>}<button type="button" className="game-btn" onClick={()=>setOpenId(null)}>← All games</button>
   {(game.player_x===me||game.player_o===me)&&<button type="button" className="game-btn plain" onClick={async()=>{if(await ask({title:'Remove this game?',confirm:'Remove',danger:true})){call('game_remove',{p_id:game.id});setOpenId(null)}}}>Remove game</button>}
  </>:<>
   <form className="game-new" onSubmit={start}>
    <select aria-label="Game" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(NAMES).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
    <select aria-label="Play with" required value={who} onChange={e=>setWho(e.target.value)}><option value="">Play with…</option>
     {friends.length>0&&<optgroup label="Friends">{friends.map(f=><option key={f.id} value={'f:'+f.id}>@{f.username}</option>)}</optgroup>}
     {groups.length>0&&<optgroup label="Groups">{groups.map(g=><option key={g.id} value={'g:'+g.id}>{g.name}</option>)}</optgroup>}</select>
    <button className="game-btn" disabled={busy||!who}>Start game</button>
   </form>
   {games.map(g=><button type="button" className="status-row game-row" key={g.id} onClick={()=>{setError('');setOpenId(g.id)}}><span><b>{NAMES[g.kind]}</b><small>{title(g)}</small></span><em>{status(g)}</em></button>)}
   {!games.length&&<p>No games yet. Start one above.</p>}
   <a href="/">← Back to NS Messenger</a>
  </>}
 </section></main>;
}
