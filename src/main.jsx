import React,{useEffect,useState,useRef} from 'react';
import{createRoot}from'react-dom/client';
import{LockKeyhole,LogOut,Send,Users,ShieldCheck,MessageCircle,Sun,Moon,Search,UserPlus}from'lucide-react';
import{supabase,functionError}from'./supabase';
import MoneyPage from './Money';
import AdminPage from './Admin';
import DeletionPage from './DeletionPage';
import SupportPage from './Support';
import GroupsPage from './Groups';
import{createIdentity,unlockIdentity,chatKey,encrypt,decrypt}from'./crypto';
import'./style.css';

try{document.documentElement.dataset.dhmTheme=localStorage.getItem('dhm-theme')||'blue'}catch{}
const AUTH_ALIAS='users.dhmessenger.invalid';
const aliasFor=username=>`${username.toLowerCase()}@${AUTH_ALIAS}`;
const cleanUsername=value=>value.trim().toLowerCase();

function SafeguardingNotice({userId='visitor'}){const storageKey='dhm-safeguarding-notice-dismissed:'+userId;const[dismissed,setDismissed]=useState(()=>{try{return localStorage.getItem(storageKey)==='yes'}catch{return false}});if(dismissed)return null;return <aside className="safeguarding-notice" role="note"><div><b>Safeguarding &amp; message review</b><span>Messages may be reviewed by authorised NS Messenger administrators for safeguarding, security and abuse prevention. Admin message-history searches are logged. Messages are not end-to-end private.</span></div><button type="button" onClick={()=>{try{localStorage.setItem(storageKey,'yes')}catch{}setDismissed(true)}}>OK</button></aside>;}

function ServiceAnnouncement({data}){if(!data?.enabled)return null;return <aside className="service-update-notice" role="status"><b>Service update</b><span>{data.message} <a href="/support">Contact us through Support</a>.</span></aside>}
function AnnouncementPopup(){const[items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');useEffect(()=>{let live=true;supabase.rpc('get_my_announcements').then(({data,error})=>{if(live){if(error)setError(error.message);else setItems(data||[])}});return()=>{live=false}},[]);if(!items.length)return error?<div className="announcement-load-error">{error}</div>:null;const item=items[0];async function acknowledge(){setBusy(true);setError('');const{error}=await supabase.rpc('acknowledge_my_announcement',{p_announcement_id:item.id});if(error)setError(error.message);else setItems(v=>v.slice(1));setBusy(false)}return <div className="announcement-popup-backdrop"><section className="announcement-popup" role="dialog" aria-modal="true" aria-labelledby="announcement-title"><div className="announcement-popup-label">NS MESSENGER ANNOUNCEMENT</div><h2 id="announcement-title">{item.title}</h2><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString('en-GB')}</small><p className="announcement-ack-copy">Please read this announcement. Select the button below to confirm that you have read and agree to it.</p>{error&&<p className="announcement-ack-error">{error}</p>}<div className="announcement-popup-actions"><button type="button" disabled={busy} onClick={acknowledge}>{busy?'Saving acknowledgement…':'I have read and agree — continue'}</button></div>{items.length>1&&<small>{items.length} announcements awaiting acknowledgement</small>}</section></div>;}
function App(){
 const[session,setSession]=useState(null),[profile,setProfile]=useState(null),[priv,setPriv]=useState(null),[people,setPeople]=useState([]),[groups,setGroups]=useState([]),[unreadByUser,setUnreadByUser]=useState({}),[active,setActive]=useState(null),[activeType,setActiveType]=useState('direct'),[msgs,setMsgs]=useState([]),[streak,setStreak]=useState(null),[modReason,setModReason]=useState(''),[modStatus,setModStatus]=useState('');
 const[identifier,setIdentifier]=useState(''),[pw,setPw]=useState(''),[username,setUsername]=useState(''),[firstName,setFirstName]=useState(''),[signupPw,setSignupPw]=useState(''),[signupConfirm,setSignupConfirm]=useState('');
 const[mode,setMode]=useState('login'),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[draft,setDraft]=useState(''),[dark,setDark]=useState(()=>{try{return localStorage.getItem('dhm-mode')!=='light'}catch{return true}}),[theme,setTheme]=useState(()=>{try{return localStorage.getItem('dhm-theme')||'blue'}catch{return 'blue'}});
 const[search,setSearch]=useState(''),[maintenance,setMaintenance]=useState({enabled:false,message:''}),[serviceAnnouncement,setServiceAnnouncement]=useState({enabled:false,message:''}),[noticeAccepted,setNoticeAccepted]=useState(false),[showReviewTerms,setShowReviewTerms]=useState(false),[staff,setStaff]=useState(false);
 const[friendTab,setFriendTab]=useState('friends'),[friends,setFriends]=useState([]),[memberDirectory,setMemberDirectory]=useState([]),[friendRequests,setFriendRequests]=useState([]),[quickAdd,setQuickAdd]=useState([]),[blockedUsers,setBlockedUsers]=useState([]);
 const[stories,setStories]=useState([]),[storyDraft,setStoryDraft]=useState(''),[showStoryComposer,setShowStoryComposer]=useState(false),[activeStory,setActiveStory]=useState(null),[callNotice,setCallNotice]=useState(false);
 useEffect(()=>{setStaff(false);if(session)supabase.rpc('admin_panel_my_permissions').then(({data})=>setStaff(!!data?.length))},[session?.user?.id]);
 const bottom=useRef(null),channel=useRef(null),inboxChannel=useRef(null),current=useRef(null),sending=useRef(false);
 useEffect(()=>{try{localStorage.setItem('dhm-mode',dark?'dark':'light')}catch{}},[dark]);
 useEffect(()=>{document.documentElement.dataset.dhmTheme=theme;try{localStorage.setItem('dhm-theme',theme)}catch{}},[theme]);
 const leave=()=>{current.current=null;if(channel.current){supabase.removeChannel(channel.current);channel.current=null}};
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const{data:l}=supabase.auth.onAuthStateChange((_,s)=>setSession(s));return()=>l.subscription.unsubscribe()},[]);
 useEffect(()=>{let live=true;const loadMaintenance=async()=>{const{data}=await supabase.rpc('get_maintenance_status');if(live&&data)setMaintenance(data)};loadMaintenance();const timer=setInterval(loadMaintenance,12000);return()=>{live=false;clearInterval(timer)}},[]);
 useEffect(()=>{let live=true;const load=async()=>{const{data}=await supabase.rpc('get_service_announcement');if(live&&data)setServiceAnnouncement(data)};load();const timer=setInterval(load,12000);return()=>{live=false;clearInterval(timer)}},[]);
 useEffect(()=>{if(session)load();else{leave();setProfile(null);setPriv(null);setActive(null);setMsgs([]);setPeople([]);setMemberDirectory([]);setGroups([]);setUnreadByUser({});if(inboxChannel.current){supabase.removeChannel(inboxChannel.current);inboxChannel.current=null}}},[session]);
 useEffect(()=>{let cancelled=false;if(!session){setPeople([]);return}const term=search.trim();if(term.length<2){setPeople([]);return}const timer=setTimeout(async()=>{const{data,error}=await supabase.rpc('search_users_with_mutuals',{p_search:term});if(cancelled)return;if(error){setErr(error.message);setPeople([])}else setPeople(data||[])},250);return()=>{cancelled=true;clearTimeout(timer)}},[search,session]);

 async function refreshSocial(){
  const isOwner=session?.user?.id==='39495659-4431-4246-b582-1a4e6678e667';
  const [f,r,q,b,d]=await Promise.all([supabase.rpc('get_my_friends'),supabase.rpc('get_my_friend_requests'),supabase.rpc('get_quick_add_suggestions'),supabase.rpc('get_my_blocked_users'),isOwner?supabase.rpc('owner_member_directory'):Promise.resolve({data:[],error:null})]);
  if(f.error||r.error||q.error||b.error||d.error){setErr(f.error?.message||r.error?.message||q.error?.message||b.error?.message||d.error?.message);return}
  const accepted=f.data||[];setFriends(accepted);setMemberDirectory((d.data||[]).map(p=>({...p,is_friend:accepted.some(friend=>friend.id===p.id)})));setFriendRequests(r.data||[]);setQuickAdd(q.data||[]);setBlockedUsers(b.data||[]);
 }
 async function refreshStories(){
  const{data,error}=await supabase.from('stories').select('id,author_id,body,tagged_user_ids,created_at,expires_at,story_views(viewer_id,viewed_at)').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(100);
  if(error){setErr(error.message);return}setStories(data||[]);
 }
 async function sendFriendRequest(person){const{error}=await supabase.rpc('send_friend_request',{p_target:person.id});if(error)setErr(error.message);else{setErr('Friend request sent to @'+person.username+'.');await refreshSocial()}}
 async function respondToFriendRequest(request,accept){const{error}=await supabase.rpc('respond_friend_request',{p_request_id:request.id,p_accept:accept});if(error)setErr(error.message);else{setErr(accept?'You are now friends with @'+request.username+'.':'Friend request declined.');await refreshSocial()}}
 async function removeFriend(person){if(!window.confirm('Remove @'+person.username+' from your friends?'))return;const{error}=await supabase.rpc('remove_friend',{p_target:person.id});if(error)setErr(error.message);else{setActive(null);leave();await refreshSocial()}}
 async function blockPerson(person){if(!person)return;if(!window.confirm('Block @'+person.username+'? They will disappear from your Messenger and cannot message or call you.'))return;const{error}=await supabase.rpc('block_user',{p_target:person.id});if(error)setErr(error.message);else{setErr('@'+person.username+' has been blocked.');setPeople(v=>v.filter(x=>x.id!==person.id));if(active?.id===person.id){setActive(null);setMsgs([]);leave()}await refreshSocial();await refreshStories()}}
 async function blockActive(){if(active)await blockPerson(active)}
 async function unblockPerson(person){const{error}=await supabase.rpc('unblock_user',{p_target:person.id});if(error)setErr(error.message);else{setErr('@'+person.username+' has been unblocked.');await refreshSocial()}}
 async function publishStory(e){e.preventDefault();const body=storyDraft.trim();if(!body||body.length>500)return;const tagged=[...body.matchAll(/@([a-z0-9_]{3,24})/gi)].map(x=>x[1].toLowerCase());const taggedIds=friends.filter(f=>tagged.includes(String(f.username||'').toLowerCase())).map(f=>f.id);const{error}=await supabase.from('stories').insert({author_id:session.user.id,body,tagged_user_ids:[...new Set(taggedIds)],expires_at:new Date(Date.now()+24*60*60*1000).toISOString()});if(error)setErr(error.message);else{setStoryDraft('');setShowStoryComposer(false);await refreshStories();setErr('Your story has been posted for 24 hours.')}}
 async function viewStory(story){setActiveStory(story);if(story.author_id!==session.user.id){const{error}=await supabase.from('story_views').insert({story_id:story.id,viewer_id:session.user.id});if(error&&error.code!=='23505')setErr(error.message);else await refreshStories()}}

 async function load(){
  const{data:p,error}=await supabase.from('profiles').select('id,username,display_name,role,public_key,created_at').eq('id',session.user.id).maybeSingle();
  if(error||!p){setErr('Your profile could not be found. Please sign out and sign in again, or contact the administrator.');return}
  setProfile(p)
  await refreshSocial();await refreshStories();;
  if(inboxChannel.current){supabase.removeChannel(inboxChannel.current);inboxChannel.current=null}
  inboxChannel.current=supabase.channel('inbox-'+session.user.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},async({new:message})=>{
   if(!message||message.sender_id===session.user.id||!message.conversation_id)return;
   const{data:conversation}=await supabase.from('conversations').select('user_a,user_b').eq('id',message.conversation_id).maybeSingle();
   if(!conversation)return;
   const otherId=conversation.user_a===session.user.id?conversation.user_b:conversation.user_b===session.user.id?conversation.user_a:null;
   if(!otherId||otherId===current.current)return;
   setUnreadByUser(v=>({...v,[otherId]:(v[otherId]||0)+1}));
  }).subscribe();
  const{data:g,error:groupError}=await supabase.from('group_conversations').select('id,name,created_at').order('created_at',{ascending:false});
  if(groupError)setErr(groupError.message);else setGroups(g||[]);
 }
 async function establishIdentity(password){
  const{data:{user},error:userError}=await supabase.auth.getUser();if(userError||!user)throw userError||new Error('Session unavailable');
  const{data:p,error:profileError}=await supabase.from('profiles').select('id,username,display_name,role,public_key,created_at').eq('id',user.id).maybeSingle();if(profileError)throw profileError;if(!p)throw new Error('Your account profile is missing. Please contact the administrator.');
  const{data:stored,error:keyError}=await supabase.from('private_keys').select('*').eq('user_id',user.id).maybeSingle();if(keyError)throw keyError;
  let key;
  if(!p.public_key||!stored){
   if(p.public_key&&!stored)throw new Error('Your encryption key backup is missing. Ask an administrator before continuing.');
   const ident=await createIdentity(password);
   const{error:saveError}=await supabase.from('private_keys').upsert({user_id:user.id,private_key_blob:ident.private_key_blob,private_key_salt:ident.private_key_salt,private_key_iv:ident.private_key_iv});if(saveError)throw saveError;
   const{error:pubError}=await supabase.from('profiles').update({public_key:ident.public_key}).eq('id',user.id);if(pubError)throw pubError;
   key=await unlockIdentity(password,ident);setProfile({...p,public_key:ident.public_key});
  }else key=await unlockIdentity(password,stored);
  setPriv(key);
 }
 async function login(e){
  e.preventDefault();setErr('');if(pw.length<12){setErr('Password must be at least 12 characters.');return}
  const value=identifier.trim();if(!value){setErr('Enter your username.');return}
  setBusy(true);
  const email=value.includes('@')?value:aliasFor(cleanUsername(value));
  const{error}=await supabase.auth.signInWithPassword({email,password:pw});
  if(error){setErr('Sign-in failed. Check your username and password.');setBusy(false);return}
  try{await establishIdentity(pw)}catch(e){setErr(e?.message||'Could not unlock your encryption key.');await supabase.auth.signOut()}
  setBusy(false);
 }
 async function signup(e){
  e.preventDefault();setErr('');
  if(!noticeAccepted){setErr('Please confirm that you understand the safeguarding and message-review notice.');return}
  const name=cleanUsername(username);
  const privateFirstName=firstName.trim();
  if(!privateFirstName||privateFirstName.length>40||/[\\s\\p{Cc}]/u.test(privateFirstName)){setErr('Enter just your first name (1–40 characters, no spaces).');return}
  if(!/^[a-z0-9_]{3,24}$/.test(name)){setErr('Username must be 3–24 characters: letters, numbers or underscores.');return}
  if(['admin','administrator','support','security','system','dhentertainment'].includes(name)){setErr('That username is reserved. Choose another.');return}
  if(signupPw.length<12){setErr('Password must be at least 12 characters.');return}
  if(signupPw!==signupConfirm){setErr('Your passwords do not match.');return}
  setBusy(true);
  const{data:created,error:createError}=await supabase.functions.invoke('username-signup',{body:{username:name,password:signupPw,first_name:privateFirstName}});
  if(createError||created?.error){setErr(created?.error||await functionError(createError,'Account creation failed.'));setBusy(false);return}
  const{error:loginError}=await supabase.auth.signInWithPassword({email:aliasFor(name),password:signupPw});
  if(loginError){setErr('Your account was created. Sign in using your username and password.');setMode('login');setIdentifier(name);setBusy(false);return}
  try{await establishIdentity(signupPw)}catch(e){setErr(e?.message||'Account created, but encryption setup failed.');await supabase.auth.signOut()}
  setBusy(false);
 }
 async function open(person){
  leave();setErr('');setDraft('');current.current=person.id;setUnreadByUser(v=>{if(!v[person.id])return v;const next={...v};delete next[person.id];return next});setActive(person);setMsgs([]);setStreak(null);
  if(!priv||!person.public_key){setErr('This account has not finished setting up its encryption key yet.');return}
  const ids=[session.user.id,person.id].sort();
  let{data:c,error:findError}=await supabase.from('conversations').select('*').eq('user_a',ids[0]).eq('user_b',ids[1]).maybeSingle();
  if(findError){setErr(findError.message);return}
  if(!c){const{data:created,error}=await supabase.from('conversations').insert({user_a:ids[0],user_b:ids[1]}).select().maybeSingle();if(error){if(error.code==='23505'){const retry=await supabase.from('conversations').select('*').eq('user_a',ids[0]).eq('user_b',ids[1]).maybeSingle();if(retry.error||!retry.data){setErr(retry.error?.message||'Conversation could not be loaded.');return}c=retry.data}else{setErr(error.message);return}}else if(!created){setErr('Conversation was not created. Please try again.');return}else c=created}
  const key=await chatKey(priv,person.public_key);
  const{data:streakRows}=await supabase.rpc('get_direct_message_streaks');
  setStreak((streakRows||[]).find(x=>x.conversation_id===c.id)||null);
  const loadMessages=async()=>{
   const{data,error}=await supabase.from('messages').select('*').eq('conversation_id',c.id).order('created_at',{ascending:false}).limit(500);
   if(error){setErr(error.message);return}
   const out=[];for(const m of (data||[]).reverse()){try{out.push({...m,text:await decrypt(key,m.iv,m.ciphertext,`${c.id}|${m.sender_id}`)})}catch{out.push({...m,text:'[Message failed authentication]'})}}
   if(current.current!==person.id)return;setMsgs(out);requestAnimationFrame(()=>bottom.current?.scrollIntoView({behavior:'smooth'}));
  };
  await loadMessages();if(current.current!==person.id)return;
  channel.current=supabase.channel('chat-'+c.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`conversation_id=eq.${c.id}`},loadMessages).subscribe();
 }
 async function send(e){
  e.preventDefault();if(sending.current||!draft.trim()||!active||!priv)return;setErr('');if(maintenance.enabled){setErr(maintenance.message||'Messaging is temporarily paused.');return}const{data:maintenanceState}=await supabase.rpc('get_maintenance_status');if(maintenanceState?.enabled){setMaintenance(maintenanceState);setErr(maintenanceState.message||'Messaging is temporarily paused.');return}
  const ids=[session.user.id,active.id].sort();
  const{data:c,error:findError}=await supabase.from('conversations').select('id').eq('user_a',ids[0]).eq('user_b',ids[1]).maybeSingle();
  if(findError||!c){setErr(findError?.message||'Conversation not found. Open the person again to start a conversation.');return}
  sending.current=true;
  try{
   const aad=`${c.id}|${session.user.id}`,key=await chatKey(priv,active.public_key),cipher=await encrypt(key,draft.trim(),aad);
   const{error}=await supabase.from('messages').insert({conversation_id:c.id,sender_id:session.user.id,...cipher,moderation_content:draft.trim()});
   if(error)throw error;setDraft('');const{data:streakRows}=await supabase.rpc('get_direct_message_streaks');setStreak((streakRows||[]).find(x=>x.conversation_id===c.id)||null);
  }catch(e){setErr(e?.message||'Message could not be sent.')}finally{sending.current=false}
 }
 async function reportMessage(m){
  const reason=window.prompt('Why are you reporting this message?');if(!reason||reason.trim().length<3)return;const ids=[session.user.id,active.id].sort();const{data:conv,error:ce}=await supabase.from('conversations').select('id').eq('user_a',ids[0]).eq('user_b',ids[1]).maybeSingle();if(ce||!conv){setErr(ce?.message||'Could not find this conversation.');return}const{error}=await supabase.from('message_reports').insert({reporter_id:session.user.id,conversation_id:conv.id,reported_message_id:m.id,reported_user_id:m.sender_id,message_excerpt:String(m.text||'').slice(0,2000),reason:reason.trim().slice(0,1000)});if(error)setErr(error.message);else setErr('Report sent to NS Messenger Admin for review.');
 }
 async function moderateAccount(person,action,duration='24h'){
  if(action==='delete'&&!window.confirm('PERMANENTLY delete @'+person.username+'? This cannot be undone.'))return;
  const reason=(modReason.trim()||window.prompt('Reason to '+action+' @'+person.username+' (at least 3 characters):')||'').trim();if(!reason)return;if(reason.length<3){window.alert('The reason must be at least 3 characters.');return}
  setModStatus('Applying action…');
  const{data,error}=await supabase.functions.invoke('moderate-account',{body:{user_id:person.id,action,reason,duration,confirm_delete:action==='delete'}});
  if(error||data?.error){const msg=data?.error||await functionError(error,'Action failed.');setModStatus(msg);window.alert(msg)}else{window.alert(action+' completed for @'+person.username);setModStatus(action+' completed for @'+person.username);if(action==='delete')setPeople(v=>v.filter(x=>x.id!==person.id))}
 }
 if(!supabase)return <div className="center"><h2>Supabase not configured</h2><p>Add the environment variables described in README.md.</p></div>;
 if(session&&!priv)return <main className="login"><section className="login-card">{maintenance.enabled&&<div role="status" className="maintenance-banner"><b>Essential maintenance</b><span>{maintenance.message||'Messaging is temporarily unavailable.'}</span></div>}<ServiceAnnouncement data={serviceAnnouncement}/><div className="brand"><span className="logo"><LockKeyhole/></span><div><h1>NS Messenger</h1><small>NS MESSENGER · SAFEGUARDING REVIEW ENABLED</small></div></div><h2>Unlock your encryption key</h2><p className="muted">You're signed in, but this browser needs your password to unlock your private key before you can send or read messages.</p><form onSubmit={async e=>{e.preventDefault();setErr('');setBusy(true);try{await establishIdentity(pw);setPw('')}catch(error){setErr(error?.name==='OperationError'?'That password did not unlock your encryption key.':error?.message||'Could not unlock your encryption key.')}finally{setBusy(false)}}}><label>Password<input type="password" required minLength="12" autoComplete="current-password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="Your account password"/></label><button disabled={busy}>{busy?'Unlocking…':'Continue to NS Messenger'}</button></form><button className="secondary mode-switch" type="button" onClick={()=>supabase.auth.signOut()}>Sign out and use another account</button>{err&&<p className="error">{err}</p>}<p className="muted foot"><ShieldCheck size={15}/> Your encryption key is unlocked in this browser only. Message content may be reviewed by authorised admins.</p>{showStoryComposer&&<div className="social-modal-backdrop"><section className="social-modal"><h2>Post a story</h2><p>Write a short update. Mention friends using @username. Stories expire after 24 hours.</p><form onSubmit={publishStory}><textarea value={storyDraft} onChange={e=>setStoryDraft(e.target.value)} maxLength={500} rows={5} placeholder="What's happening? Tag a friend with @username…"/><small>{storyDraft.length}/500 characters · Tags are matched against your friends.</small><div className="social-modal-actions"><button type="button" className="secondary" onClick={()=>setShowStoryComposer(false)}>Cancel</button><button type="submit" disabled={!storyDraft.trim()}>Post story</button></div></form></section></div>}
{activeStory&&<div className="social-modal-backdrop" onClick={()=>setActiveStory(null)}><section className="social-modal story-viewer" onClick={e=>e.stopPropagation()}><button className="secondary story-close" onClick={()=>setActiveStory(null)}>Close</button><small>STORY · EXPIRES {new Date(activeStory.expires_at).toLocaleString('en-GB')}</small><h2>@{(activeStory.author_id===profile?.id?profile:friends.find(f=>f.id===activeStory.author_id))?.username||'friend'}</h2><p className="story-body">{activeStory.body}</p>{activeStory.tagged_user_ids?.includes(session.user.id)&&<p>You were tagged in this story.</p>}{activeStory.author_id===profile?.id&&<div className="story-viewers"><b>Views ({activeStory.story_views?.length||0})</b>{(activeStory.story_views||[]).map(v=><small key={v.viewer_id}>@{friends.find(f=>f.id===v.viewer_id)?.username||'friend'} · {new Date(v.viewed_at).toLocaleString('en-GB')}</small>)}</div>}</section></div>}
{callNotice&&<div className="social-modal-backdrop" onClick={()=>setCallNotice(false)}><section className="social-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><h2>Voice calling</h2><p>Sorry, we haven't fully developed this feature yet, but we will soon.</p><div className="social-modal-actions"><button type="button" onClick={()=>setCallNotice(false)}>Close</button></div></section></div>}
<SafeguardingNotice userId={session?.user?.id||'visitor'}/></section></main>;
 if(!session)return <main className="login"><section className="login-card">
  {maintenance.enabled&&<div role="status" className="maintenance-banner"><b>Essential maintenance</b><span>{maintenance.message||'Messaging is temporarily unavailable.'}</span></div>}
  <div className="brand"><span className="logo"><LockKeyhole/></span><div><h1>NS Messenger</h1><small>NS MESSENGER · SAFEGUARDING REVIEW ENABLED</small></div></div>
  <h2>{mode==='login'?'Welcome back':'Create your account'}</h2><p className="muted">{mode==='login'?'Sign in using your username and password.':'Choose a username that other members can find.'}</p><p className="signup-deadline-notice">Accounts must be created by <strong>6 January 2027</strong>. After that date, please <a href="/support">contact the admin team through Support</a> to request an account.</p>
  {mode==='login'?<form onSubmit={login}>
   <label>Username or email<input required autoComplete="username" value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="your_username"/></label>
   <label>Password<input type="password" required minLength="12" autoComplete="current-password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="At least 12 characters"/></label>
   <button disabled={busy}>{busy?'Signing in…':'Sign in securely'}</button>
  </form>:<form onSubmit={signup}>
   <label>First name <small>(Only authorised admins can see this. It is not shown to other members.)</small><input required maxLength="40" autoComplete="given-name" value={firstName} onChange={e=>setFirstName(e.target.value)} placeholder="Your first name"/></label>
   <label>Username<input required minLength="3" maxLength="24" pattern="[A-Za-z0-9_]+" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="e.g. John Doe"/></label>
   <label>Password<input type="password" required minLength="12" autoComplete="new-password" value={signupPw} onChange={e=>setSignupPw(e.target.value)} placeholder="At least 12 characters"/></label>
   <label>Confirm password<input type="password" required minLength="12" autoComplete="new-password" value={signupConfirm} onChange={e=>setSignupConfirm(e.target.value)} placeholder="Enter it again"/></label><div className="review-acknowledgement"><span>{noticeAccepted?'You have accepted the messaging notice.':'Please review and agree to the messaging notice before creating your account.'}</span><button type="button" className="secondary review-open" onClick={()=>setShowReviewTerms(true)}>{noticeAccepted?'View agreement':'Review & agree'}</button></div>
   <button disabled={busy}>{busy?'Creating account…':'Create account'}</button>
  </form>}
  <button className="secondary mode-switch" type="button" onClick={()=>{setMode(mode==='login'?'signup':'login');setErr('')}}>{mode==='login'?<><UserPlus size={16}/> Create an account</>:'Already have an account? Sign in'}</button>
  {err&&<p className="error">{err}</p>}<p className="muted foot"><ShieldCheck size={15}/> Username-based access · Passwords are never stored in this app</p><SafeguardingNotice userId={session?.user?.id||'visitor'}/>{showReviewTerms&&<div className="review-modal-backdrop" role="presentation"><section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-modal-title"><h2 id="review-modal-title">NS Messenger — messaging notice</h2><p>Before creating an account, please understand how messages are handled:</p><ul><li>Authorised NS Messenger administrators may review message content for safeguarding, security and abuse prevention.</li><li>Message-history searches by administrators are logged.</li><li>Messages are not end-to-end private. Do not send passwords, sensitive personal information or anything you would not want reviewed for a genuine safeguarding or security reason.</li><li>Use the service respectfully. Report concerning messages to an administrator.</li></ul><p>By selecting “I agree”, you confirm that you have read and understood this notice.</p><div className="review-modal-actions"><button type="button" className="secondary" onClick={()=>setShowReviewTerms(false)}>Cancel</button><button type="button" onClick={()=>{setNoticeAccepted(true);setShowReviewTerms(false)}}>I agree</button></div></section></div>}
 </section></main>;
 return <div className={dark?'app dark':'app'}>
  <header><div className="brand"><span className="logo"><LockKeyhole/></span><div><h1>NS Messenger</h1><small>NS MESSENGER</small></div></div><div className="actions"><a className="secondary" href="/support" style={{textDecoration:"none",padding:"9px 12px"}}>Contact Admin</a><a className="secondary" href="/groups" style={{textDecoration:'none',padding:'9px 12px'}}>Group chats</a>{staff&&<a className="secondary" href="/admin" style={{textDecoration:'none',padding:'9px 12px'}}>Admin</a>}{profile?.role==='admin'&&<><a className="secondary" href="/money" style={{textDecoration:'none',padding:'9px 12px'}}>NS Finance</a></>}<label className="theme-picker" title="Change the colour scheme"><span>Theme</span><select aria-label="Website colour scheme" value={theme} onChange={e=>setTheme(e.target.value)}><option value="blue">Ocean blue</option><option value="purple">Purple</option><option value="green">Emerald</option><option value="red">Crimson</option><option value="orange">Amber</option><option value="pink">Rose</option></select></label><button className="secondary" onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</button><span>@{profile?.username||session.user.email}</span><button className="secondary" onClick={()=>supabase.auth.signOut()}><LogOut size={16}/> Sign out</button></div></header>
  {maintenance.enabled&&<div role="status" className="maintenance-banner"><b>Essential maintenance</b><span>{maintenance.message||'Messaging is temporarily unavailable.'}</span></div>}
  <ServiceAnnouncement data={serviceAnnouncement}/>
  <section className="story-strip"><div className="story-strip-head"><b>Stories</b><button type="button" onClick={()=>setShowStoryComposer(true)}>+ Add story</button></div><div className="story-list">{stories.map(s=>{const author=s.author_id===profile?.id?profile:friends.find(f=>f.id===s.author_id);return <button type="button" className="story-chip" key={s.id} onClick={()=>viewStory(s)}><span>{(author?.username||'Friend').slice(0,1).toUpperCase()}</span><b>@{author?.username||'friend'}</b><small>{s.author_id===profile?.id?(s.story_views?.length||0)+' views':'Tap to view'}</small></button>})}{!stories.length&&<small className="story-empty">No active stories yet. Post the first one.</small>}</div></section>
  <div className="layout"><aside><h3><Users size={17}/> {profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?'Members':'Friends'}</h3><div className="search"><Search size={15}/><input placeholder="Search username (2 characters min)" value={search} onChange={e=>setSearch(e.target.value)}/></div>
   {search.trim().length>=2?<><div className="directory-count">{profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?'All members':'Search results'}</div><div className="people">{people.map(p=><div className="person social-person" key={p.id}><b>{(p.display_name||p.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{p.username}</strong><small>{p.mutual_count||0} mutual friends</small></span>{profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?<button type="button" onClick={()=>open(p)}>Message</button>:<button type="button" onClick={()=>sendFriendRequest(p)}>Add</button>}<button type="button" className="danger-button" onClick={()=>blockPerson(p)}>Block</button></div>)}{!people.length&&<small>No matching accounts found.</small>}</div></>:<>
   <div className="friend-tabs"><button className={friendTab==='friends'?'selected':''} onClick={()=>setFriendTab('friends')}>{profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?'All members':'Friends'} ({profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?memberDirectory.length:friends.length})</button><button className={friendTab==='quick'?'selected':''} onClick={()=>setFriendTab('quick')}>Quick Add</button><button className={friendTab==='requests'?'selected':''} onClick={()=>setFriendTab('requests')}>Requests ({friendRequests.filter(r=>r.direction==='incoming').length})</button><button className={friendTab==='blocked'?'selected':''} onClick={()=>setFriendTab('blocked')}>Blocked</button></div>
   {friendTab==='friends'&&<div className="people">{(profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?memberDirectory:friends).map(p=><button className={active?.id===p.id?'person selected':'person'} key={p.id} onClick={()=>open(p)}><b>{(p.display_name||p.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{p.username}</strong><small>{p.display_name||'Member'}</small></span>{unreadByUser[p.id]>0&&<i className="unread-badge">{unreadByUser[p.id]>9?'9+':unreadByUser[p.id]}</i>}</button>)}{!(profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?memberDirectory:friends).length&&<small>{profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?'No active members found.':'Your accepted friends will appear here.'}</small>}</div>}
   {friendTab==='quick'&&<div className="people">{quickAdd.map(p=><div className="person social-person" key={p.id}><b>{(p.display_name||p.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{p.username}</strong><small>{p.mutual_count} mutual friends</small></span><button type="button" onClick={()=>sendFriendRequest(p)}>Add</button><button type="button" className="danger-button" onClick={()=>blockPerson(p)}>Block</button></div>)}{!quickAdd.length&&<small>Quick Add suggestions will appear when you have mutual friends.</small>}</div>}
   {friendTab==='requests'&&<div className="people">{friendRequests.map(r=><div className="person social-person" key={r.id}><b>{(r.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{r.username}</strong><small>{r.direction==='incoming'?'Wants to add you':'Request sent'}</small></span>{r.direction==='incoming'?<><button type="button" onClick={()=>respondToFriendRequest(r,true)}>Accept</button><button className="secondary" type="button" onClick={()=>respondToFriendRequest(r,false)}>Decline</button></>:<small>Pending</small>}</div>)}{!friendRequests.length&&<small>No pending friend requests.</small>}</div>}
   {friendTab==='blocked'&&<div className="people">{blockedUsers.map(p=><div className="person social-person" key={p.id}><span><strong>@{p.username}</strong><small>Blocked</small></span><button type="button" onClick={()=>unblockPerson(p)}>Unblock</button></div>)}{!blockedUsers.length&&<small>You haven't blocked anyone.</small>}</div>}
   </>}
  </aside><main>{active?<><div className="chathead"><b>@{active.username||active.display_name}</b><div className="chathead-actions"><span>{streak?.current_streak>0?<>🔥 {streak.current_streak} day streak · </>:streak?.longest_streak>0?<>Best: {streak.longest_streak} days · </>:null}<ShieldCheck size={14}/> Safeguarding review enabled</span><button type="button" className="secondary" onClick={()=>setCallNotice(true)}>Call</button>{active.is_friend&&<button type="button" className="secondary" onClick={()=>removeFriend(active)}>Remove friend</button>}<button type="button" className="danger-button" onClick={blockActive}>Block</button></div></div><div className="messages">{msgs.map(m=><div className={m.sender_id===session.user.id?'bubble mine':'bubble'} key={m.id}><div className="bubble-text">{m.text}</div><div className="bubble-meta"><time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString('en-GB')}</time>{m.sender_id!==session.user.id&&<button type='button' className='secondary' onClick={()=>reportMessage(m)}>Report</button>}</div></div>)}<div ref={bottom}/></div><form className="composer" onSubmit={send}><input value={draft} onChange={e=>setDraft(e.target.value)} disabled={maintenance.enabled} placeholder={maintenance.enabled?'Messaging paused for maintenance':'Write a message…'}/><button disabled={!draft.trim()||maintenance.enabled}><Send size={16}/> Send</button></form></>:<div className="empty"><MessageCircle size={42}/><h2>Your Messenger workspace</h2><p>Messages may be reviewed by authorised administrators for safeguarding and security.</p></div>}{err&&<p className="error">{err}</p>}</main></div><SafeguardingNotice userId={session?.user?.id||'visitor'}/><AnnouncementPopup/>{callNotice&&<div className="social-modal-backdrop" onClick={()=>setCallNotice(false)}><section className="social-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><h2>Voice calling</h2><p>Sorry, we haven't fully developed this feature yet, but we will soon.</p><div className="social-modal-actions"><button type="button" onClick={()=>setCallNotice(false)}>Close</button></div></section></div>}
 </div>;
}
function Site(){const[gone,setGone]=useState(false);useEffect(()=>{if(!supabase)return;const check=()=>supabase.rpc('get_maintenance_status').then(({data})=>{if(data?.deleted)setGone(true)});check();const timer=setInterval(check,15000);return()=>clearInterval(timer)},[]);if(gone)return <main className="login"><section className="login-card" style={{textAlign:'center'}}><h1>Site deleted, sorry</h1></section></main>;return window.location.pathname==='/support'||window.location.pathname==='/support/'?<SupportPage/>:(window.location.pathname==='/admin/deletion'||window.location.pathname==='/admin/deletion/')?<DeletionPage/>:window.location.pathname==='/admin'||window.location.pathname==='/admin/'?<AdminPage/>:window.location.pathname==='/money'||window.location.pathname==='/money/'?<MoneyPage/>:window.location.pathname==='/groups'||window.location.pathname==='/groups/'?<GroupsPage/>:<App/>;}
createRoot(document.getElementById('root')).render(<Site/>);
