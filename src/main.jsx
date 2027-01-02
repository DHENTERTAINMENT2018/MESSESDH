import React,{useEffect,useMemo,useState,useRef} from 'react';
import{VERSION}from'./version';
import{createRoot}from'react-dom/client';
import{LockKeyhole,LogOut,Users,ShieldCheck,MessageCircle,Sun,Moon,Search,UserPlus,Maximize2,Minimize2,Bell,BellOff}from'lucide-react';
import{supabase,functionError}from'./supabase';
// Admin accounts never remember the device, except these (asked for by the site owner): @luke_r and @daniel (5 days).
const REMEMBER_ADMINS=['504c9e69-5afd-4153-8a42-f5be61840c66','39495659-4431-4246-b582-1a4e6678e667'];
import{getRememberedIdentity,saveRememberedIdentity,clearRememberedIdentity,isInstalledApp,getPasskeyIdentity,savePasskeyIdentity}from'./deviceVault';
import{PASSKEYS_LIVE,PasskeySignIn,PasskeyManager,PasskeyPrompt,signedInWithPasskey,forgetPasskeySignIn}from'./Passkeys';
import MoneyPage from './Money';
import AdminPage from './Admin';
import AdminWarning from './AdminWarning';
import DeletionPage from './DeletionPage';
import SupportPage from './Support';
import GroupsPage from './Groups';
import{createIdentity,unlockIdentity,encrypt}from'./crypto';
import{keyFor,read}from'./chatCache';
import{unwrap,wrap,merge}from'./text';
import{ask,toast,DialogHost}from'./ui';
import{post,settle,useOutbox}from'./outbox';
import{useInbox}from'./useInbox';
import{chatUpgrade}from'./features';
import{ChatLog,Composer,Message,MessageMenu,showMessage}from'./chat';
import{Clock,Greeting,Offline,useBackCloses,useNewVersion,useWantedChat}from'./shell';
import'./style.css';
import'./clean.css';
import'./scenery.css';
import'./bigscreen.css'
import'./phone.css'
import'./voice.css';
import'./scenery';
import ThemePicker from './ThemePicker';
import Stories,{STORY_COLOURS} from './Stories';
import{enablePush,disablePush,notify}from'./push';
import NotifyPrompt from'./NotifyPrompt';
import StatusPage,{StatusLink} from'./Status';
import{DayOne,DayOnePanel,useDayOnes}from'./DayOne';
import{useLock,LockNotice}from'./useLock';
import{useMessagingGate}from'./gate';
import ChatList from'./ChatList';
import QuickAdmin from'./QuickAdmin';
import{ProBar,matches,useProPrefs}from'./ProTools';
import HelpPage from'./Help';
import{SiteDownGate}from'./SiteDown';
import{MagicWordScreen}from'./MagicWord';
import SendAs,{ADMIN_NAME}from'./SendAs';
import{thread,whoColour}from'./thread';
import{editDirect,removeMessage}from'./editMessage';
import UpdatesPage from'./Updates';
import GamesPage from'./Games';
import LoginIntro,{DramaticToggle}from'./LoginIntro';
import BannedScreen from'./Banned';
import MovedScreen,{MovedWelcome,onOldHost}from'./Moved';
import AboutPage,{AboutLink}from'./About';
import NewYear from'./NewYear';
import{SeasonTheme,BirthdayBanner}from'./Seasons';
import SuggestionsPage from'./Suggestions';
import{voiceCleanup,voiceLabel}from'./Voice';
import InviteFriends,{ProOfferBanner}from'./Invite';
import'./login.css';
import'./snap.css';
import{ProfileEditor,ProfileView}from'./Profile';
import AnnouncementPopup from'./AnnouncementPopup';
import'./chat.css';
function useMedia(q){const[m,setM]=useState(()=>{try{return window.matchMedia(q).matches}catch{return false}});useEffect(()=>{const mq=window.matchMedia(q),f=()=>setM(mq.matches);mq.addEventListener('change',f);return()=>mq.removeEventListener('change',f)},[q]);return m}


try{document.documentElement.dataset.dhmTheme=localStorage.getItem('dhm-theme')||'blue'}catch{}
const AUTH_ALIAS='users.dhmessenger.invalid';
const aliasFor=username=>`${username.toLowerCase()}@${AUTH_ALIAS}`;
const cleanUsername=value=>value.trim().toLowerCase();


function SafeguardingNotice({userId='visitor'}){const storageKey='dhm-safeguarding-notice-dismissed-v2:'+userId;const[dismissed,setDismissed]=useState(()=>{try{return localStorage.getItem(storageKey)==='yes'}catch{return false}});if(dismissed)return null;return <aside className="safeguarding-notice" role="note"><div><b>Safeguarding &amp; message review</b><span>Messages and stories (including private ones) may be reviewed by authorised NS Messenger administrators for safeguarding, security and abuse prevention. Admin message-history searches are logged. Messages are not end-to-end private.</span></div><button type="button" onClick={()=>{try{localStorage.setItem(storageKey,'yes')}catch{}setDismissed(true)}}>OK</button></aside>;}

function ServiceAnnouncement({data}){if(!data?.enabled)return null;return <aside className="service-update-notice" role="status"><b>Service update</b><span>{data.message} <a href="/support">Contact us through Support</a>.</span></aside>}

function SiteFooter(){return <footer className="site-slogan">Made by friends, for friends.<small className="site-free-note">We keep NS Messenger free for you. Please be kind and use it respectfully, so we never have to shut it down. 💙</small><small className="site-version">NS Messenger v{VERSION}</small></footer>}
function MaintenanceLockout({message,showAdminLink=false}){const style=message?.startsWith('SITE CLOSED NOTICE:')?'closed':message?.startsWith('FINAL CLOSURE NOTICE:')?'nuclear':message?.startsWith('EMERGENCY ACCESS RESTRICTION.')?'emergency':message?.startsWith('RESTRICTED SYSTEM.')?'stern':message?.startsWith('SYSTEM ACCESS RESTRICTED.')?'serious':'main';const permanentlyClosed=style==='nuclear';const titles={main:'PLEASE RETURN LATER',serious:'SYSTEM ACCESS RESTRICTED',stern:'UNAUTHORISED ACCESS PROHIBITED',emergency:'EMERGENCY LOCKDOWN',nuclear:'SERVICE PERMANENTLY CLOSED',closed:'SITE CLOSED'};const banners={main:'SERVICE UPDATE',serious:'SECURITY NOTICE • ACCESS RESTRICTED',stern:'RESTRICTED AREA • AUTHORISED USERS ONLY',emergency:'EMERGENCY • SYSTEM LOCKDOWN',nuclear:'FINAL NOTICE • PERMANENT CLOSURE',closed:'SERVICE NOTICE • ACCESS SUSPENDED'};return <main className={`login maintenance-lockout-page lockdown-style-${style} ${permanentlyClosed?'permanent-closure-page':''}`}><section className={`maintenance-lockout-card lockdown-card-${style} ${permanentlyClosed?'permanent-closure-card':''}`}><div className="maintenance-lockout-banner">{banners[style]}</div><div className="maintenance-lockout-brand">NS MESSENGER</div><h1>{titles[style]}</h1><p>{message||'We are carrying out important improvements. Please try again later.'}</p><small>{permanentlyClosed?'This service has been closed by its administrators. Access is no longer available.':style==='closed'?'The site is currently closed. Please wait for further changes or an official service update.':style==='emergency'?'All standard sign-in routes are temporarily disabled. Please wait for an official update.':style==='stern'?'Access attempts may be reviewed. Do not attempt to bypass this restriction.':style==='serious'?'Normal sign-in is currently disabled by an administrator. Please wait for further notice.':'We’re making improvements to the service. Thank you for your patience.'}</small><StatusLink/>{showAdminLink&&<a href="/secretlogin">Authorised administrator sign-in</a>}</section>{style!=='nuclear'&&style!=='closed'&&<SiteFooter/>}</main>}
function SecretLogin(){
 const[session,setSession]=useState(null),[checking,setChecking]=useState(true),[authorised,setAuthorised]=useState(false),[identifier,setIdentifier]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;supabase.auth.getSession().then(async({data})=>{if(!live)return;const s=data.session;setSession(s);if(s){const{data:perms,error}=await supabase.rpc('admin_panel_my_permissions');if(!live)return;if(error)setError(error.message);else if(perms?.length)setAuthorised(true);else setError('This account is not authorised to access the administrator console.');}setChecking(false)});const{data:l}=supabase.auth.onAuthStateChange((_,s)=>{if(!s){setSession(null);setAuthorised(false);setChecking(false)}});return()=>{live=false;l.subscription.unsubscribe()}},[]);
 const signinLock=useLock('signin');
async function submit(e){e.preventDefault();if(signinLock.left)return;setError('');if(password.length<12){setError('Enter your Messenger account password.');return}setBusy(true);const value=identifier.trim();const email=value.includes('@')?value:aliasFor(cleanUsername(value));const{data,error}=await supabase.auth.signInWithPassword({email,password});if(error){signinLock.fail();setError('Sign-in failed. Check your username and password.');setBusy(false);return}signinLock.clear();const{data:perms,error:permissionError}=await supabase.rpc('admin_panel_my_permissions');if(permissionError||!perms?.length){await supabase.auth.signOut();setSession(null);setAuthorised(false);setError(permissionError?.message||'This account is not authorised to access the administrator console.');setBusy(false);return}setSession(data.session);setAuthorised(true);setPassword('');setBusy(false)}
 if(checking)return <main className="login"><section className="login-card"><h1>Checking administrator access…</h1></section></main>;
 if(authorised&&session)return <AdminPage initialSession={session}/>;
 if(session&&!authorised)return <main className="login"><section className="login-card"><h1>Access not authorised</h1><p className="muted">This account does not have administrator permissions.</p>{error&&<p className="error">{error}</p>}<button type="button" onClick={()=>supabase.auth.signOut()}>Sign out and use another account</button></section></main>;
 return <main className="login"><section className="login-card secret-login-card"><div className="brand"><span className="logo"><LockKeyhole/></span><div><h1>NS Messenger</h1><small>AUTHORised ADMINISTRATOR ACCESS</small></div></div><AdminWarning/><h2>Administrator sign-in</h2><p className="muted">Sign in with an authorised administrator account. You will then be asked for the separate admin password.</p><form onSubmit={submit}><label>Username<input required autoComplete="username" value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="Your administrator username"/></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your Messenger password"/></label><LockNotice left={signinLock.left}/><button disabled={busy||signinLock.left>0}>{busy?'Checking access…':'Sign in to Admin Console'}</button></form>{error&&<p className="error">{error}</p>}<a href="/">Return to service notice</a></section><SiteFooter/></main>;
}
function MaintenanceGuard({children}){const[state,setState]=useState(null);useEffect(()=>{let live=true;const check=async()=>{const{data,error}=await supabase.rpc('get_maintenance_status');if(live){const next=error?{login_disabled:true,login_message:'We cannot currently verify service availability. Please try again later.'}:data||{login_disabled:false};setState(next);if(next.login_disabled)supabase.auth.signOut()}};check();const timer=setInterval(check,12000);return()=>{live=false;clearInterval(timer)}},[]);if(!state)return <main className="login"><section className="login-card">Checking service status…</section></main>;return state.login_disabled?<MaintenanceLockout message={state.login_message} showAdminLink/>:children}

function App(){
 const[session,setSession]=useState(null),[profile,setProfile]=useState(null),[priv,setPriv]=useState(null),[people,setPeople]=useState([]),[groups,setGroups]=useState([]),[active,setActive]=useState(null),[activeGroup,setActiveGroup]=useState(null),[activeType,setActiveType]=useState('direct'),[msgs,setMsgs]=useState([]),[streak,setStreak]=useState(null);
 const[workspaceFullscreen,setWorkspaceFullscreen]=useState(false);
 useEffect(()=>{if(!workspaceFullscreen)return;const onKeyDown=e=>{if(e.key==='Escape')setWorkspaceFullscreen(false)};window.addEventListener('keydown',onKeyDown);return()=>window.removeEventListener('keydown',onKeyDown)},[workspaceFullscreen]);
 const[identifier,setIdentifier]=useState(''),[pw,setPw]=useState(''),[username,setUsername]=useState(''),[firstName,setFirstName]=useState(''),[signupPw,setSignupPw]=useState(''),[signupConfirm,setSignupConfirm]=useState('');
 const[convId,setConvId]=useState(null),[marks,setMarks]=useState({}),[ready,setReady]=useState(false),[upgraded,setUpgraded]=useState(false),[reply,setReply]=useState(null),[menu,setMenu]=useState(null),[newId,setNewId]=useState(null),[clearKey,setClearKey]=useState(0),[finance,setFinance]=useState(false),[avatars,setAvatars]=useState({}),[teamChats,setTeamChats]=useState([]),[keptChat,setKeptChat]=useState(false),[showProfileEditor,setShowProfileEditor]=useState(false),[viewProfile,setViewProfile]=useState(null);
 const[dob,setDob]=useState('');
 const[rememberDevice,setRememberDevice]=useState(false),[notificationsEnabled,setNotificationsEnabled]=useState(false);
 const[mode,setMode]=useState('login'),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[dark,setDark]=useState(()=>{try{return localStorage.getItem('dhm-mode')!=='light'}catch{return true}});
 const[showInvite,setShowInvite]=useState(false),[showPasskeys,setShowPasskeys]=useState(false),[signStage,setSignStage]=useState('');
 const[search,setSearch]=useState(''),[maintenance,setMaintenance]=useState({enabled:false,message:'',login_disabled:false,login_message:''}),[maintenanceLoaded,setMaintenanceLoaded]=useState(false),[serviceAnnouncement,setServiceAnnouncement]=useState({enabled:false,message:''}),[noticeAccepted,setNoticeAccepted]=useState(false),[showReviewTerms,setShowReviewTerms]=useState(false),[staff,setStaff]=useState(false),[owner,setOwner]=useState(false);
 const[friendTab,setFriendTab]=useState('friends'),[friends,setFriends]=useState([]),[memberDirectory,setMemberDirectory]=useState([]),[friendRequests,setFriendRequests]=useState([]),[quickAdd,setQuickAdd]=useState([]),[blockedUsers,setBlockedUsers]=useState([]);
 const[stories,setStories]=useState([]),[storyDraft,setStoryDraft]=useState(''),[storyVisibility,setStoryVisibility]=useState('friends'),[storyRecipients,setStoryRecipients]=useState([]),[showStoryComposer,setShowStoryComposer]=useState(false),[activeStory,setActiveStory]=useState(null),[callNotice,setCallNotice]=useState(false),[storyBg,setStoryBg]=useState(0),[peerTyping,setPeerTyping]=useState(false),[privateFirstName,setPrivateFirstName]=useState(''),[firstNameInput,setFirstNameInput]=useState(''),[showFirstNamePrompt,setShowFirstNamePrompt]=useState(false),[firstNameBusy,setFirstNameBusy]=useState(false);
 const[sentIds,setSentIds]=useState([]);useEffect(()=>{setSentIds([])},[session?.user?.id]);
 const[find,setFind]=useState(''),proPrefs=useProPrefs();
 const bigScreen=useMedia('(min-width:761px)');
 const[ban,setBan]=useState(null);
 useEffect(()=>{if(!session?.user?.id){setBan(null);return}let live=true;const check=()=>supabase.rpc('get_my_ban').then(({data})=>{if(live)setBan(data?.[0]||null)});check();const t=setInterval(check,60000);return()=>{live=false;clearInterval(t)}},[session?.user?.id]);
 const[asAdmin,setAsAdmin]=useState(false);useEffect(()=>{setAsAdmin(false)},[active?.id]);
 useEffect(()=>{setStaff(false);setOwner(false);setFinance(false);if(session)supabase.rpc('my_finance_access').then(({data})=>setFinance(data===true));if(session)supabase.rpc('admin_panel_my_permissions').then(({data})=>{setStaff(!!data?.length);setOwner(!!data?.includes('owner'))})},[session?.user?.id]);
 const dayOnes=useDayOnes(),isDayOne=!!dayOnes[session?.user?.id],[longStory,setLongStory]=useState(false);
 const signinLock=useLock('signin');
 const me=session?.user?.id;
 const channel=useRef(null),openSeq=useRef(0),leaving=useRef(null),reload=useRef(null),current=useRef(null),chatId=useRef(null),typingSent=useRef(0),typingOff=useRef(null),on=useRef({}),heard=useRef(null);
 const inbox=useInbox(priv?me:null,row=>heard.current?.(row)),outbox=useOutbox(convId),[wanted,wantedDone]=useWantedChat();
 const openChatId=activeGroup?activeGroup.id:active?convId:null;
 useNewVersion();
 useEffect(()=>{if(me)chatUpgrade().then(setUpgraded)},[me]);
 // Errors pop up where they can be seen on any screen. The sign-in pages show theirs next to the form.
 useEffect(()=>{if(err&&session&&priv){toast(err,'bad');setErr('')}},[err,!!session,!!priv]);
 useEffect(()=>{const close=e=>{if(e.type==='keydown'&&e.key!=='Escape')return;document.querySelectorAll('details.app-menu[open]').forEach(d=>{if(e.type==='keydown'||!d.contains(e.target))d.removeAttribute('open')})};document.addEventListener('click',close);document.addEventListener('keydown',close);return()=>{document.removeEventListener('click',close);document.removeEventListener('keydown',close)}},[]);
 useEffect(()=>{document.documentElement.dataset.nsx=dark?'dark':'light'},[dark]);
 useEffect(()=>{try{localStorage.setItem('dhm-mode',dark?'dark':'light')}catch{}},[dark]);
 // chatId is cleared too, so typing in a chat that is still opening can't notify the previous person.
 const leave=()=>{openSeq.current++;current.current=null;chatId.current=null;reload.current=null;typingSent.current=0;clearTimeout(typingOff.current);setPeerTyping(false);setConvId(null);setReply(null);setMenu(null);setNewId(null);setMarks({});if(channel.current){leaving.current=supabase.removeChannel(channel.current);channel.current=null}};
 // Phones drop the live connection in the background, so catch up when the app is opened again.
 useEffect(()=>{const catchUp=()=>{if(!document.hidden)reload.current?.()};document.addEventListener('visibilitychange',catchUp);window.addEventListener('online',catchUp);const t=setInterval(catchUp,60000);return()=>{document.removeEventListener('visibilitychange',catchUp);window.removeEventListener('online',catchUp);clearInterval(t)}},[]);
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>setSession(data.session));const{data:l}=supabase.auth.onAuthStateChange((_,s)=>setSession(s));return()=>l.subscription.unsubscribe()},[]);
 useEffect(()=>{let live=true;const loadMaintenance=async()=>{const{data,error}=await supabase.rpc('get_maintenance_status');if(live){if(data)setMaintenance(data);else if(error)setMaintenance(v=>({...v,login_disabled:true,login_message:'We cannot currently verify service availability. Please try again later.'}));setMaintenanceLoaded(true)}};loadMaintenance();const timer=setInterval(loadMaintenance,12000);return()=>{live=false;clearInterval(timer)}},[]);
 useEffect(()=>{if(maintenance.login_disabled&&session)supabase.auth.signOut()},[maintenance.login_disabled,session?.user?.id]);
 useEffect(()=>{let live=true;const load=async()=>{const{data}=await supabase.rpc('get_service_announcement');if(live&&data)setServiceAnnouncement(data)};load();const timer=setInterval(load,60000);return()=>{live=false;clearInterval(timer)}},[]);
 useMessagingGate(active?.id||activeGroup?.id||activeGroup?.__create,activeGroup?'groups':'messages');
 useEffect(()=>{if(session)load();else{leave();setProfile(null);setPriv(null);setActive(null);setActiveGroup(null);setMsgs([]);setTeamChats([]);setAvatars({});setPeople([]);setMemberDirectory([]);setGroups([])}},[session?.user?.id]);
 useEffect(()=>{let cancelled=false;if(!session){setPeople([]);return}const term=search.replace(/[@\s]/g,'');if(term.length<2){setPeople([]);return}const timer=setTimeout(async()=>{const{data,error}=await supabase.rpc('search_users_with_mutuals',{p_search:term});if(cancelled)return;if(error){setErr(error.message);setPeople([])}else setPeople(data||[])},250);return()=>{cancelled=true;clearTimeout(timer)}},[search,session]);

 async function refreshSocial(quiet){
  const isOwner=session?.user?.id==='39495659-4431-4246-b582-1a4e6678e667';
  const [f,r,q,b,d,t]=await Promise.all([supabase.rpc('get_my_friends'),supabase.rpc('get_my_friend_requests'),supabase.rpc('get_quick_add_suggestions'),supabase.rpc('get_my_blocked_users'),isOwner?supabase.rpc('owner_member_directory'):Promise.resolve({data:[],error:null}),chatUpgrade().then(ok=>ok?supabase.rpc('get_team_chats'):{data:[]})]);
  if(f.error||r.error||q.error||b.error||d.error){if(!quiet)setErr(f.error?.message||r.error?.message||q.error?.message||b.error?.message||d.error?.message);return}
  const accepted=f.data||[];setFriends(accepted);setMemberDirectory((d.data||[]).map(p=>({...p,is_friend:accepted.some(friend=>friend.id===p.id)})));setFriendRequests(r.data||[]);setQuickAdd(q.data||[]);setBlockedUsers(b.data||[]);setTeamChats(t.data||[]);
 }
 async function refreshStories(){
  const{data,error}=await supabase.from('stories').select('id,author_id,body,tagged_user_ids,visibility,selected_user_ids,bg,created_at,expires_at,story_views(viewer_id,viewed_at)').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(100);
  if(error){setErr(error.message);return}setStories(data||[]);
 }
 async function deleteStory(story){if(!story||story.author_id!==session?.user?.id)return;if(!await ask({title:'Delete this story?',confirm:'Delete',danger:true}))return;const{error}=await supabase.from('stories').delete().eq('id',story.id).eq('author_id',session.user.id);if(error){setErr(error.message);return}setActiveStory(null);await refreshStories()}
 async function saveExistingFirstName(e){e.preventDefault();const value=firstNameInput.trim();if(!value||value.length>40||/[\s\p{Cc}]/u.test(value)){setErr('Enter just your first name (1–40 characters, no spaces).');return}setFirstNameBusy(true);setErr('');const{error}=await supabase.rpc('save_my_first_name',{p_first_name:value});if(error)setErr(error.message);else{setPrivateFirstName(value);setShowFirstNamePrompt(false);toast('Your first name has been saved privately. Only authorised admins can see it.')}setFirstNameBusy(false)}
 useEffect(()=>{if(session?.user?.id)voiceCleanup()},[session?.user?.id]);
 useEffect(()=>{if(!session?.user?.id)return;const timer=setInterval(()=>{refreshStories();if(!document.hidden){refreshSocial(true);refreshGroups(true)}},60000);return()=>clearInterval(timer)},[session?.user?.id]);
 async function sendFriendRequest(person){const{error}=await supabase.rpc('send_friend_request',{p_target:person.id});if(error)setErr(error.message);else{notify('friend_request',{conversation_id:person.id});setSentIds(ids=>[...ids,person.id]);await refreshSocial()}}
 async function respondToFriendRequest(request,accept){const{error}=await supabase.rpc('respond_friend_request',{p_request_id:request.id,p_accept:accept});if(error)setErr(error.message);else{if(accept)notify('friend_accept',{conversation_id:request.requester_id});toast(accept?'You are now friends with @'+request.username+'.':'Friend request declined.');await refreshSocial()}}
 async function removeFriend(person){if(!await ask({title:'Remove @'+person.username+'?',body:'You will stop being friends. You can add them again later.',confirm:'Remove',danger:true}))return;const{error}=await supabase.rpc('remove_friend',{p_target:person.id});if(error)setErr(error.message);else{setActive(null);leave();await refreshSocial()}}
 async function blockPerson(person){if(!person)return;if(!await ask({title:'Block @'+person.username+'?',body:'They will disappear from your Messenger and cannot message or call you.',confirm:'Block',danger:true}))return;const{error}=await supabase.rpc('block_user',{p_target:person.id});if(error)setErr(error.message);else{toast('@'+person.username+' has been blocked.');setPeople(v=>v.filter(x=>x.id!==person.id));if(active?.id===person.id){setActive(null);setMsgs([]);leave()}await refreshSocial();await refreshStories()}}
 async function blockActive(){if(active)await blockPerson(active)}
 async function unblockPerson(person){const{error}=await supabase.rpc('unblock_user',{p_target:person.id});if(error)setErr(error.message);else{toast('@'+person.username+' has been unblocked.');await refreshSocial()}}
 async function publishStory(e){e.preventDefault();const body=storyDraft.trim();if(!body||body.length>(isDayOne?1000:500))return;const recipients=storyVisibility==='selected'?[...new Set(storyRecipients)]:[];if(storyVisibility==='selected'&&!recipients.length){setErr('Choose at least one friend, or select another audience.');return}const tagged=[...body.matchAll(/@([a-z0-9_]+(?:[.-][a-z0-9_]+)*)/gi)].map(x=>x[1].toLowerCase());const taggedIds=friends.filter(f=>tagged.includes(String(f.username||'').toLowerCase())).map(f=>f.id);const{error}=await supabase.from('stories').insert({author_id:session.user.id,body,bg:storyBg,tagged_user_ids:[...new Set(taggedIds)],visibility:storyVisibility,selected_user_ids:recipients,expires_at:new Date(Date.now()+(isDayOne&&longStory?48:24)*60*60*1000).toISOString()});if(error)setErr(error.message);else{setStoryDraft('');setStoryRecipients([]);setStoryVisibility('friends');setShowStoryComposer(false);await refreshStories();toast('Your story is up for '+(isDayOne&&longStory?48:24)+' hours.')}}
 async function viewStory(story){if(story.author_id!==session.user.id){const{error}=await supabase.from('story_views').upsert({story_id:story.id,viewer_id:session.user.id},{onConflict:'story_id,viewer_id',ignoreDuplicates:true});if(error&&error.code!=='23505')setErr(error.message);else await refreshStories()}}

 async function load(){
  const{data:p,error}=await supabase.from('profiles').select('id,username,display_name,role,public_key,created_at').eq('id',session.user.id).maybeSingle();
  if(error||!p){setErr('Your profile could not be found. Please sign out and sign in again, or contact the administrator.');return}
  setProfile(p)
  const{data:accountPermissions,error:permissionsError}=await supabase.rpc('admin_panel_my_permissions');
  if(!permissionsError&&(!accountPermissions?.length||REMEMBER_ADMINS.includes(session.user.id))){try{const remembered=await getRememberedIdentity(session.user.id)||(signedInWithPasskey()?await getPasskeyIdentity(session.user.id):null);if(remembered)setPriv(remembered)}catch{}}
  const{data:savedFirstName,error:firstNameError}=await supabase.rpc('get_my_private_first_name');
  if(!firstNameError){setPrivateFirstName(savedFirstName||'');setFirstNameInput(savedFirstName||'');setShowFirstNamePrompt(!savedFirstName)}
  await Promise.all([refreshSocial(),refreshStories(),refreshGroups()]);
 }
 async function refreshGroups(quiet){
  const{data,error}=await supabase.from('group_conversations').select('id,name,created_at').order('created_at',{ascending:false});
  if(error){if(!quiet)setErr(error.message)}else setGroups(data||[]);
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
  setPriv(key);return key;
 }
 async function rememberCurrentDevice(key){
  const{data:permissions,error}=await supabase.rpc('admin_panel_my_permissions');
  const{data:{user}}=await supabase.auth.getUser();if(!user)return false;
  if(error||(permissions?.length&&!REMEMBER_ADMINS.includes(user.id))){await clearRememberedIdentity(user.id);return false;}
  await saveRememberedIdentity(user.id,key);return true;
 }
 async function unlockMessages(e){
  e.preventDefault();setErr('');if(pw.length<12){setErr('Enter your Messenger password to unlock your messages.');return}setBusy(true);
  try{const key=await establishIdentity(pw);if(rememberDevice||isInstalledApp())await rememberCurrentDevice(key);else await clearRememberedIdentity(session.user.id);if(signedInWithPasskey()&&(!staff||REMEMBER_ADMINS.includes(session.user.id)))await savePasskeyIdentity(session.user.id,key).catch(()=>{});setPw('')}
  catch(error){setErr(error?.name==='OperationError'?'That password did not unlock your encryption key.':error?.message||'Could not unlock your messages. Check your password.')}finally{setBusy(false)}
 }
 async function signOutUser(){forgetPasskeySignIn();await disablePush();try{await clearRememberedIdentity(session?.user?.id)}catch{}await supabase.auth.signOut()}
 async function enableNotifications(){
  try{await enablePush();try{localStorage.setItem('dhm-notifications:'+session.user.id,'yes')}catch{}setNotificationsEnabled(true);toast('Notifications are on.')}
  catch(e){setNotificationsEnabled(false);setErr(e?.message||'Notifications were not enabled.')}
 }
 async function toggleNotifications(){if(notificationsEnabled){try{localStorage.removeItem('dhm-notifications:'+session.user.id)}catch{}setNotificationsEnabled(false);await disablePush()}else await enableNotifications()}
 useEffect(()=>{if(!session?.user?.id)return;try{const wanted=localStorage.getItem('dhm-notifications:'+session.user.id)==='yes'&&window.Notification?.permission==='granted';setNotificationsEnabled(wanted);if(wanted)enablePush().catch(()=>setNotificationsEnabled(false))}catch{}},[session?.user?.id]);
 async function login(e){
  if(signinLock.left){e.preventDefault();return}
  e.preventDefault();setErr('');if(maintenance.login_disabled){setErr('Sign-in is temporarily disabled. Please return later.');return}if(pw.length<12){setErr('Password must be at least 12 characters.');return}
  const value=identifier.trim();if(!value){setErr('Enter your username.');return}
  setBusy(true);setSignStage('Checking your details…');forgetPasskeySignIn();
  const email=value.includes('@')?value:aliasFor(cleanUsername(value));
  const{error}=await supabase.auth.signInWithPassword({email,password:pw});
  if(error){signinLock.fail();setErr('Sign-in failed. Check your username and password.');setBusy(false);setSignStage('');return}
  signinLock.clear();setSignStage('Unlocking your messages…');
  try{const key=await establishIdentity(pw);if(rememberDevice||isInstalledApp())await rememberCurrentDevice(key);else await clearRememberedIdentity((await supabase.auth.getUser()).data.user.id)}catch(e){setErr(e?.message||'Could not unlock your encryption key.')}
  setPw('');setBusy(false);setSignStage('');
 }
 async function signup(e){
  if(maintenance.signup_disabled){e.preventDefault();setErr('New sign-ups are currently turned off.');return}
  e.preventDefault();setErr('');if(maintenance.login_disabled){setErr('Account creation is temporarily disabled. Please return later.');return}
  if(!noticeAccepted){setErr('Please confirm that you understand the safeguarding and message-review notice.');return}
  const name=cleanUsername(username);
  const privateFirstName=firstName.trim();
  if(!privateFirstName||privateFirstName.length>40||/[\s\p{Cc}]/u.test(privateFirstName)){setErr('Enter just your first name (1–40 characters, no spaces).');return}
  if(name.length<3||name.length>24||!/^[a-z0-9_]+([.-][a-z0-9_]+)*$/.test(name)){setErr("Username must be 3–24 letters, numbers, underscores, dots or hyphens. Dots and hyphens can't start, end or repeat.");return}
  if(['admin','administrator','support','security','system','dhentertainment'].includes(name)){setErr('That username is reserved. Choose another.');return}
  {const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);if(!m){setErr('Enter your date of birth.');return}const n=new Date();let age=n.getFullYear()-+m[1];if(n.getMonth()+1<+m[2]||(n.getMonth()+1===+m[2]&&n.getDate()<+m[3]))age--;if(age<0||age>120){setErr('Enter a real date of birth.');return}if(age<13){setErr('Sorry, you need to be 13 or older to use NS Messenger.');return}}
  if(signupPw.length<12){setErr('Password must be at least 12 characters.');return}
  if(signupPw!==signupConfirm){setErr('Your passwords do not match.');return}
  setBusy(true);
  const{data:created,error:createError}=await supabase.functions.invoke('username-signup',{body:{username:name,password:signupPw,first_name:privateFirstName,date_of_birth:dob}});
  if(createError||created?.error){setErr(created?.error||await functionError(createError,'Account creation failed.'));setBusy(false);return}
  const{error:loginError}=await supabase.auth.signInWithPassword({email:aliasFor(name),password:signupPw});
  if(loginError){setErr('Your account was created. Sign in using your username and password.');setMode('login');setIdentifier(name);setBusy(false);return}
  try{const key=await establishIdentity(signupPw);if(rememberDevice||isInstalledApp())await rememberCurrentDevice(key)}catch(e){setErr(e?.message||'Account created, but encryption setup failed.');await supabase.auth.signOut()}
  setBusy(false);
 }
 async function open(person){
  setActiveGroup(null);leave();setErr('');current.current=person.id;const seq=openSeq.current,gone=()=>openSeq.current!==seq;setActive(person);setMsgs([]);setReady(false);setStreak(null);setKeptChat(false);
  if(!priv||!person.public_key){setErr('@'+person.username+' has not finished setting up their account yet.');return}
  const ids=[me,person.id].sort(),known=inbox.rows.find(r=>r.partner_id===person.id);
  let id=known?.chat_id;
  if(!id){
   const find=()=>supabase.from('conversations').select('id').eq('user_a',ids[0]).eq('user_b',ids[1]).maybeSingle();
   let{data:c,error}=await find();if(gone())return;
   if(!c&&!error){({data:c,error}=await supabase.from('conversations').insert({user_a:ids[0],user_b:ids[1]}).select('id').maybeSingle());if(error?.code==='23505')({data:c,error}=await find());if(gone())return}
   if(!c){setErr(/row-level security/i.test(error?.message||'')?'You need to be friends with @'+person.username+' to start a chat.':error?.message||'The chat could not be opened. Please try again.');return}
   id=c.id;
  }
  supabase.rpc('get_direct_message_streaks').then(({data})=>{if(!gone())setStreak((data||[]).find(x=>x.conversation_id===id)||null)});
  supabase.rpc('is_admin_only_chat',{p_conversation:id}).then(({data})=>{if(!gone())setKeptChat(!!data)});
  const full=await chatUpgrade();if(gone())return;
  const show=async m=>{if(m.deleted_at)return{...m,text:'🚫 Message deleted',replyTo:null};try{return{...m,...unwrap(await read(priv,person.public_key,m,`${id}|${m.sender_id}`))}}catch{return{...m,text:'[This message could not be unlocked]',replyTo:null}}};
  let latest=0,loaded=false,busy=0,missed=false;
  const loadMessages=async()=>{const turn=++latest;busy++;
   const[{data,error},{data:re}]=await Promise.all([supabase.from('messages').select('*').eq('conversation_id',id).order('created_at',{ascending:false}).limit(500),full?supabase.from('message_reactions').select('message_id,user_id,emoji').eq('conversation_id',id).not('emoji','is',null):{data:null}]);
   const out=error?null:await Promise.all((data||[]).reverse().map(show));busy--;
   if(gone()||turn!==latest)return;
   setReady(true);
   if(!out){if(!loaded)setErr(error.message);return}
   if(!loaded&&Number(known?.unread)>0)setNewId(out.find(m=>m.sender_id!==me&&(!known.my_read||new Date(m.created_at)>new Date(known.my_read)))?.id||null);
   loaded=true;setMsgs(out);settle(id,new Set(out.map(m=>m.id)));
   if(re){const all={};for(const x of re)(all[x.message_id]||(all[x.message_id]={}))[x.user_id]=x.emoji;setMarks(all)}
   if(missed){missed=false;loadMessages()}
  };
  // A live message comes with everything needed, so it goes straight into the chat without loading the rest again.
  const arrived=async({new:row})=>{if(!row?.id||!row.ciphertext){loadMessages();return}if(busy){missed=true;return}const m=await show(row);if(gone())return;if(m.sender_id===person.id){clearTimeout(typingOff.current);setPeerTyping(false)}setMsgs(list=>merge(list,m));settle(id,new Set([m.id]))};
  const marked=({new:row})=>{if(row?.message_id)setMarks(v=>{const one={...v[row.message_id]};if(row.emoji)one[row.user_id]=row.emoji;else delete one[row.user_id];return{...v,[row.message_id]:one}})};
  chatId.current=id;setConvId(id);reload.current=loadMessages;
  await loadMessages();await leaving.current;if(gone())return;
  const ch=channel.current=(full?supabase.channel('dm:'+id,{config:{private:true}}).on('postgres_changes',{event:'*',schema:'public',table:'message_reactions',filter:`conversation_id=eq.${id}`},marked):supabase.channel('chat-'+id)).on('broadcast',{event:'typing'},({payload})=>{if(payload?.user_id!==person.id)return;clearTimeout(typingOff.current);if(payload.typing===false){setPeerTyping(false);return}setPeerTyping(payload.as_admin?'admin':true);typingOff.current=setTimeout(()=>setPeerTyping(false),4000)}).on('broadcast',{event:'read'},()=>inbox.refresh()).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:`conversation_id=eq.${id}`},arrived).on('postgres_changes',{event:'UPDATE',schema:'public',table:'messages',filter:`conversation_id=eq.${id}`},arrived).subscribe(status=>{if(status==='SUBSCRIBED'&&!gone()){loadMessages();if(!document.hidden)ch.send({type:'broadcast',event:'read',payload:{user_id:me}})}});
 }
 const openGroup=g=>{setActive(null);leave();setActiveGroup(g)};
 const contacts=useMemo(()=>{const list=me==='39495659-4431-4246-b582-1a4e6678e667'?memberDirectory:friends;return[...list,...teamChats.filter(t=>!list.some(f=>f.id===t.id))]},[me,memberDirectory,friends,teamChats]);
 const activeRow=active&&inbox.rows.find(r=>r.partner_id===active.id),dayStreak=Number(activeRow?.streak??streak?.current_streak)||0;
 // Opens a chat from its id: used by notifications and the "new message" pop-up.
 const openChat=chat=>{const row=inbox.rows.find(r=>r.chat_id===chat),g=groups.find(x=>x.id===chat),p=row?.partner_id&&contacts.find(x=>x.id===row.partner_id);if(!g&&!p)return false;if(openChatId===chat)return true;g?openGroup(g):open(p);return true};
 heard.current=row=>{const chat=row?.conversation_id||row?.group_id;if(!chat||document.hidden||chat===openChatId)return;const known=inbox.rows.find(r=>r.chat_id===chat);if(known?.muted)return;const from=contacts.find(p=>p.id===row.sender_id),g=row.group_id&&groups.find(x=>x.id===row.group_id);if(!from&&!g){refreshSocial(true);refreshGroups(true);return}toast('💬 New message '+(g?'in '+g.name:'from '+(row.as_admin?ADMIN_NAME:proPrefs.nicks?.[from.id]||'@'+from.username)),'info',()=>on.current.openChat(chat))};
 useEffect(()=>{if(wanted&&priv&&openChat(wanted))wantedDone()},[wanted,!!priv,inbox.rows,contacts,groups]);
 const closeChat=()=>{leave();setActive(null);setActiveGroup(null)};
 useBackCloses(!bigScreen&&!!(active||activeGroup),closeChat);
 // Profile emoji for the chat list.
 const contactIds=contacts.map(p=>p.id).join();
 useEffect(()=>{if(!contactIds)return;let live=true;supabase.from('profile_details').select('user_id,avatar_emoji').in('user_id',contactIds.split(',').slice(0,300)).then(({data})=>{if(live&&data)setAvatars(Object.fromEntries(data.filter(x=>x.avatar_emoji).map(x=>[x.user_id,x.avatar_emoji])))});return()=>{live=false}},[contactIds]);
 // Mark as read, and tell the other person, whenever their newest message is on screen.
 const lastIn=msgs.reduce((id,m)=>m.sender_id!==me?m.id:id,null);
 useEffect(()=>{if(!convId)return;const seen=()=>{if(!document.hidden)inbox.markRead(convId).then(()=>{if(chatId.current===convId&&channel.current?.state==='joined')channel.current.send({type:'broadcast',event:'read',payload:{user_id:me}})})};seen();document.addEventListener('visibilitychange',seen);return()=>document.removeEventListener('visibilitychange',seen)},[convId,lastIn]);
 function typingDirect(value){
  if(!chatId.current)return;
  const say=typing=>{if(channel.current?.state==='joined')channel.current.send({type:'broadcast',event:'typing',payload:{user_id:me,as_admin:asAdmin,typing}})};
  if(!value.trim()){if(typingSent.current){typingSent.current=0;say(false)}return}
  if(Date.now()-typingSent.current>2000){typingSent.current=Date.now();say(true)}
  notify('typing',{conversation_id:chatId.current,as_admin:asAdmin});
 }
 // Shows the message at once and sends it in the background (see outbox.js).
 function sendDirect(text,label){
  const c=convId,to=active,quote=label?null:reply,admin=asAdmin;
  if(!c||!to||!priv){toast('This chat is still opening. Try again in a moment.');return false}
  if(maintenance.enabled){setErr(maintenance.message||'Messaging is temporarily paused.');return false}
  const id=crypto.randomUUID();setReply(null);setNewId(null);typingSent.current=0;
  post(c,{id,conversation_id:c,sender_id:me,created_at:new Date().toISOString(),text,replyTo:quote,as_admin:admin,send:async()=>{
   const cipher=await encrypt(await keyFor(priv,to.public_key),quote?wrap(text,quote):text,`${c}|${me}`);
   const{error}=await supabase.from('messages').insert({id,conversation_id:c,sender_id:me,...cipher,moderation_content:label||text,as_admin:admin}).abortSignal(AbortSignal.timeout?.(20000));
   // 23505: an earlier try did arrive, we just never heard back.
   if(error&&error.code!=='23505')throw error;
   notify('message',{conversation_id:c,as_admin:admin});if(chatId.current===c)reload.current?.();inbox.refresh();
  }});
 }
 async function changeDirect(action){try{if(await action())reload.current?.()}catch(e){setErr(e?.message||'Could not change that message.')}}
 async function reactDirect(m,emoji){
  const was=marks[m.id]?.[me],next=was===emoji?null:emoji,set=e=>setMarks(v=>{const one={...v[m.id]};if(e)one[me]=e;else delete one[me];return{...v,[m.id]:one}});
  set(next);const{error}=await supabase.rpc('react_to_message',{p_message:m.id,p_emoji:next});if(error){set(was);setErr(error.message)}
 }
 on.current={openChat,menu:setMenu,react:reactDirect,quote:q=>showMessage(q.id),reply:m=>setReply({id:m.id,username:m.as_admin?ADMIN_NAME:m.sender_id===me?profile?.username:active?.username,text:voiceLabel(m.text)}),
  save:async m=>{const{data,error}=await supabase.rpc('set_message_saved',{p_kind:'direct',p_id:m.id,p_saved:!m.saved_at});if(error)setErr(error.message);else setMsgs(list=>list.map(x=>x.id===m.id?{...x,saved_at:data}:x))},
  edit:m=>changeDirect(()=>editDirect(m,{priv,theirKey:active.public_key})),remove:m=>changeDirect(()=>removeMessage(m,false))};
 async function muteChat(chat,muted){const{error}=await supabase.rpc('set_chat_muted',{p_chat:chat,p_muted:muted});if(error)setErr(error.message);else{toast(muted?'Muted. You will not get notifications from this chat.':'Unmuted.');inbox.refresh()}}
 async function reportMessage(m){
  const reason=await ask({title:'Report this message',body:'It goes to the NS Messenger team to look at. The other person is not told.',input:'What is wrong with it?',min:3,max:1000,confirm:'Send report'});if(!reason)return;
  const{error}=await supabase.from('message_reports').insert({reporter_id:me,conversation_id:m.conversation_id,reported_message_id:m.id,reported_user_id:m.sender_id,message_excerpt:String(m.text||'').slice(0,2000),reason});if(error)setErr(error.message);else toast('Report sent. Thank you for telling us.');
 }
 const reactionList=useMemo(()=>{const out={};for(const[id,who]of Object.entries(marks)){const list=[];for(const[user,emoji]of Object.entries(who)){let x=list.find(y=>y.emoji===emoji);if(!x)list.push(x={emoji,count:0,reacted:false});x.count++;if(user===me)x.reacted=true}out[id]=list}return out},[marks,me]);
 const lines=useMemo(()=>{const ids=new Set(msgs.map(m=>m.id));return thread([...msgs,...outbox.filter(m=>!ids.has(m.id))].filter(m=>matches(m.text,find)))},[msgs,outbox,find]);
 const lastLine=lines.at(-1)?.m,receipt=lastLine&&lastLine.sender_id===me&&!lastLine.deleted_at&&lastLine.status!=='failed'?lastLine.status==='sending'?'Sending…':activeRow?.their_read&&new Date(activeRow.their_read)>=new Date(lastLine.created_at)?'Opened':'Delivered':null;
 if(!supabase)return <div className="center"><h2>Supabase not configured</h2><p>Add the environment variables described in README.md.</p></div>;
 if(!maintenanceLoaded)return <main className="login"><section className="login-card">Checking service availability…</section></main>;
 if(maintenance.login_disabled)return <MaintenanceLockout message={maintenance.login_message}/>;
 if(session&&ban)return <BannedScreen ban={ban} onSignOut={async()=>{await supabase.auth.signOut();window.location.reload()}}/>;
 if(session&&!priv)return <main className="login"><section className="login-card">{maintenance.enabled&&<div role="status" className="maintenance-banner"><b>Essential maintenance</b><span>{maintenance.message||'Messaging is temporarily unavailable.'}</span></div>}<ServiceAnnouncement data={serviceAnnouncement}/><div className="brand"><span className="logo"><LockKeyhole/></span><div><h1>NS Messenger</h1><small>NS MESSENGER · SAFEGUARDING REVIEW ENABLED</small></div></div><h2>Unlock your encryption key</h2><p className="muted">You're signed in. Enter the password used to protect your encrypted message key. If your sign-in password and message-key password are different, enter the password used when your message key was created.</p><form onSubmit={unlockMessages}><label>Encryption-key password<input type="password" required minLength="12" autoComplete="current-password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="Password used to protect your message key"/></label><button disabled={busy}>{busy?'Unlocking…':'Continue to NS Messenger'}</button></form><button className="secondary mode-switch" type="button" onClick={signOutUser}>Sign out and use another account</button><StatusLink/>{err&&<p className="error">{err}</p>}<p className="muted foot"><ShieldCheck size={15}/> Your encryption key is unlocked in this browser only. Message content may be reviewed by authorised admins.</p>{showStoryComposer&&<div className="social-modal-backdrop"><section className="social-modal"><h2>Post a story</h2><p>Write a short update. Mention friends using @username. Stories expire after 24 hours.</p><form onSubmit={publishStory}><textarea value={storyDraft} onChange={e=>setStoryDraft(e.target.value)} maxLength={isDayOne?1000:500} rows={5} placeholder="What's happening? Tag a friend with @username…"/><small>{storyDraft.length}/{isDayOne?1000:500} characters · Tags are matched against your friends.</small>{isDayOne&&<label className="long-story"><input type="checkbox" checked={longStory} onChange={e=>setLongStory(e.target.checked)}/> ⭐ Keep for 48 hours</label>}<div className="story-swatches">{STORY_COLOURS.slice(0,isDayOne?10:6).map((c,n)=><button type="button" key={n} aria-label={'Colour '+(n+1)} className={storyBg===n?'on':''} style={{background:c}} onClick={()=>setStoryBg(n)}/>)}</div><label>Who can see this story?<select value={storyVisibility} onChange={e=>setStoryVisibility(e.target.value)}><option value="friends">My friends</option><option value="selected">Selected people</option><option value="only_me">Only me</option></select></label>{storyVisibility==="selected"&&<div className="story-recipient-list"><small>Choose which friends can view it:</small>{friends.map(person=><label key={person.id}><input type="checkbox" checked={storyRecipients.includes(person.id)} onChange={e=>setStoryRecipients(current=>e.target.checked?[...current,person.id]:current.filter(id=>id!==person.id))}/>@{person.username}</label>)}{!friends.length&&<small>You need to add friends before choosing selected viewers.</small>}</div>}<div className="social-modal-actions"><button type="button" className="secondary" onClick={()=>setShowStoryComposer(false)}>Cancel</button><button type="submit" disabled={!storyDraft.trim()||(storyVisibility==="selected"&&!storyRecipients.length)}>Post story</button></div></form></section></div>}
{callNotice&&<div className="social-modal-backdrop" onClick={()=>setCallNotice(false)}><section className="social-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><h2>Voice calling</h2><p>Sorry, we haven't fully developed this feature yet, but we will soon.</p><div className="social-modal-actions"><button type="button" onClick={()=>setCallNotice(false)}>Close</button></div></section></div>}
<SafeguardingNotice userId={session?.user?.id||'visitor'}/></section><SiteFooter/></main>;
 if(!session)return <main className="login login-v2"><aside className="login-hero"><img className="login-hero-logo" src="/ns-logo-96.png" alt="" width="72" height="72"/><p className="login-kicker">NS Messenger</p><h2 className="login-hero-title">Your friends are waiting for you.</h2><p className="login-hero-lead">Free chat, made by friends, for friends.</p><ul className="login-perks"><li><span>💬</span>Chats &amp; groups</li><li><span>🎤</span>Voice notes</li><li><span>📖</span>Stories</li><li><span>🔔</span>Instant notifications</li></ul><AboutLink/></aside><section className="login-card">
  {maintenance.enabled&&<div role="status" className="maintenance-banner"><b>Essential maintenance</b><span>{maintenance.message||'Messaging is temporarily unavailable.'}</span></div>}
  <div className="brand"><img className="logo login-card-logo" src="/ns-logo-96.png" alt="" width="40" height="40"/><div><h1>NS Messenger</h1><small>MADE BY FRIENDS, FOR FRIENDS</small></div></div>
  <h2>{mode==='login'?'Welcome back 👋':'Join NS Messenger'}</h2><p className="muted">{mode==='login'?'Sign in with your username and password.':'It takes about a minute. Pick a username your friends will recognise.'}</p>{mode!=='login'&&<ProOfferBanner/>}
  {mode==='login'&&<PasskeySignIn disabled={maintenance.login_disabled} onError={setErr}/>}{mode==='login'?<form onSubmit={login}>
   <label>Username or email<input required autoComplete="username" value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="your_username"/></label>
   <label>Password<input type="password" required minLength="12" autoComplete="current-password" value={pw} onChange={e=>setPw(e.target.value)} placeholder="At least 12 characters"/></label>
   {isInstalledApp()&&<p className="device-remember-option muted">📱 You'll stay signed in on this device for 30 days (admin accounts excluded).</p>}
   <LockNotice left={signinLock.left}/><button disabled={busy||signinLock.left>0}>{busy?(signStage||'Signing in…'):'Sign in securely'}</button>{busy&&<div className="signin-progress" aria-hidden="true"><i/></div>}
  </form>:<form onSubmit={signup}>
   <label>First name <small>(Only authorised admins can see this. It is not shown to other members.)</small><input required maxLength="40" autoComplete="given-name" value={firstName} onChange={e=>setFirstName(e.target.value)} placeholder="Your first name"/></label>
   <label>Username<input required minLength="3" maxLength="24" pattern="[A-Za-z0-9_]+([.\-][A-Za-z0-9_]+)*" autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="e.g. john_doe"/></label>
   <label>Date of birth <small>(You must be 13 or older. We only use this to check your age and don't keep it.)</small><input type="date" required autoComplete="bday" max={new Date().toISOString().slice(0,10)} value={dob} onChange={e=>setDob(e.target.value)}/></label>
   <label>Password<input type="password" required minLength="12" autoComplete="new-password" value={signupPw} onChange={e=>setSignupPw(e.target.value)} placeholder="At least 12 characters"/></label>
   <label>Confirm password<input type="password" required minLength="12" autoComplete="new-password" value={signupConfirm} onChange={e=>setSignupConfirm(e.target.value)} placeholder="Enter it again"/></label><div className="review-acknowledgement"><span>{noticeAccepted?'You have accepted the messaging notice.':'Please review and agree to the messaging notice before creating your account.'}</span><button type="button" className="secondary review-open" onClick={()=>setShowReviewTerms(true)}>{noticeAccepted?'View agreement':'Review & agree'}</button></div>
   {maintenance.signup_disabled&&<p className="error">New sign-ups are currently turned off.</p>}<button disabled={busy||maintenance.signup_disabled}>{busy?'Creating account…':'Create account'}</button>
  </form>}
  {maintenance.signup_disabled&&mode==='login'?<p className="muted">New sign-ups are currently turned off.</p>:<button className="secondary mode-switch" type="button" onClick={()=>{setMode(mode==='login'?'signup':'login');setErr('')}}>{mode==='login'?<><UserPlus size={16}/> Create an account</>:'Already have an account? Sign in'}</button>}<div className="login-links"><StatusLink/><a className="updates-link" href="/updates">✨ What’s new</a></div>
  {err&&<p className="error">{err}</p>}<p className="muted foot"><ShieldCheck size={15}/> Messages can be reviewed by admins to keep everyone safe. Passwords are never stored in this app.</p><SafeguardingNotice userId={session?.user?.id||'visitor'}/>{showReviewTerms&&<div className="review-modal-backdrop" role="presentation"><section className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-modal-title"><h2 id="review-modal-title">NS Messenger — messaging notice</h2><p>Before creating an account, please understand how messages are handled:</p><ul><li>Authorised NS Messenger administrators may review message content for safeguarding, security and abuse prevention.</li><li>Message-history searches by administrators are logged.</li><li>Messages are not end-to-end private. Do not send passwords, sensitive personal information or anything you would not want reviewed for a genuine safeguarding or security reason.</li><li>Use the service respectfully. Report concerning messages to an administrator.</li></ul><p>By selecting “I agree”, you confirm that you have read and understood this notice.</p><div className="review-modal-actions"><button type="button" className="secondary" onClick={()=>setShowReviewTerms(false)}>Cancel</button><button type="button" onClick={()=>{setNoticeAccepted(true);setShowReviewTerms(false)}}>I agree</button></div></section></div>}
 </section></main>;
 return <div className={dark?'app dark':'app'}>
  <header><div className="brand"><img className="logo ns-logo" src="/ns-logo-96.png" alt="" width="36" height="36"/><div><h1>NS Messenger</h1><small>NS MESSENGER</small></div></div><div className="actions"><Greeting name={profile?.display_name||profile?.username||'there'}/><a className="secondary header-help" href="/help">❓ Help</a><details className="app-menu"><summary aria-label="Menu">☰</summary><div className="app-menu-panel"><span>@{profile?.username||session.user.email}</span><button type="button" className="secondary" onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');setShowProfileEditor(true)}}>👤 Edit profile</button><button type="button" className="secondary invite-menu-btn" onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');setShowInvite(true)}}>💌 Invite friends</button>{PASSKEYS_LIVE&&<button type="button" className="secondary" onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');setShowPasskeys(true)}}>🔑 Passkeys</button>}<a className="secondary" href="/suggestions" style={{textDecoration:'none',padding:'9px 12px'}}>💡 Suggestions</a><Clock/><a className="secondary" href="/support" style={{textDecoration:"none",padding:"9px 12px"}}>Contact Admin</a><a className="secondary" href="/games" style={{textDecoration:'none',padding:'9px 12px'}}>🎮 Games</a><a className="secondary" href="/updates" style={{textDecoration:'none',padding:'9px 12px'}}>Updates</a>{staff&&<a className="secondary" href="/admin" style={{textDecoration:'none',padding:'9px 12px'}}>Admin</a>}{finance&&<><a className="secondary" href="/money" style={{textDecoration:'none',padding:'9px 12px'}}>NS Finance</a></>}<ThemePicker admin={staff} userId={session.user.id}/><DramaticToggle id={session.user.id}/><button type="button" className="secondary" onClick={()=>setDark(!dark)}>{dark?<><Sun size={16}/> Light mode</>:<><Moon size={16}/> Dark mode</>}</button>{<button className="secondary" onClick={toggleNotifications} title={notificationsEnabled?'Turn notifications off':'Enable notifications'}>{notificationsEnabled?<Bell size={16}/>:<BellOff size={16}/>} {notificationsEnabled?'Notifications on':'Enable notifications'}</button>}<button className="secondary" onClick={signOutUser}><LogOut size={16}/> Sign out</button></div></details></div></header>
  {maintenance.enabled&&<div role="status" className="maintenance-banner"><b>Essential maintenance</b><span>{maintenance.message||'Messaging is temporarily unavailable.'}</span></div>}
  <Offline/>
  <NotifyPrompt on={notificationsEnabled} onAllow={enableNotifications}/>
  <ServiceAnnouncement data={serviceAnnouncement}/>
  <DayOnePanel id={profile?.id}/>
  <QuickAdmin id={profile?.id}/>
  {!bigScreen&&<Stories stories={stories} me={profile?.id} nameOf={id=>(id===profile?.id?profile:friends.find(f=>f.id===id)||memberDirectory.find(f=>f.id===id))?.username||'member'} onAdd={()=>setShowStoryComposer(true)} onView={viewStory} onDelete={deleteStory} onReply={id=>{const person=friends.find(f=>f.id===id)||memberDirectory.find(f=>f.id===id);if(person)open(person)}}/>}
  {showFirstNamePrompt&&<div className="social-modal-backdrop"><section className="social-modal" role="dialog" aria-modal="true" aria-labelledby="first-name-title"><h2 id="first-name-title">Add your first name?</h2><p>This is optional. Your first name is stored privately and is only visible to authorised NS Messenger administrators. Other members will not see it.</p><form onSubmit={saveExistingFirstName}><label>First name<input autoComplete="given-name" maxLength={40} value={firstNameInput} onChange={e=>setFirstNameInput(e.target.value)} placeholder="Your first name" required/></label><div className="social-modal-actions"><button type="button" className="secondary" onClick={()=>setShowFirstNamePrompt(false)}>Not now</button><button type="submit" disabled={firstNameBusy||!firstNameInput.trim()}>{firstNameBusy?'Saving…':'Save privately'}</button></div></form></section></div>}
  {showStoryComposer&&<div className="social-modal-backdrop"><section className="social-modal" role="dialog" aria-modal="true" aria-labelledby="story-compose-title"><h2 id="story-compose-title">Post a story</h2><p>Write a short update. Mention friends using @username. Stories expire after 24 hours.</p><form onSubmit={publishStory}><textarea value={storyDraft} onChange={e=>setStoryDraft(e.target.value)} maxLength={isDayOne?1000:500} rows={5} placeholder="What's happening? Tag a friend with @username…"/><small>{storyDraft.length}/{isDayOne?1000:500} characters · Tags are matched against your friends.</small>{isDayOne&&<label className="long-story"><input type="checkbox" checked={longStory} onChange={e=>setLongStory(e.target.checked)}/> ⭐ Keep for 48 hours</label>}<div className="story-swatches">{STORY_COLOURS.slice(0,isDayOne?10:6).map((c,n)=><button type="button" key={n} aria-label={'Colour '+(n+1)} className={storyBg===n?'on':''} style={{background:c}} onClick={()=>setStoryBg(n)}/>)}</div><label>Who can see this story?<select value={storyVisibility} onChange={e=>setStoryVisibility(e.target.value)}><option value="friends">My friends</option><option value="selected">Selected people</option><option value="only_me">Only me</option></select></label>{storyVisibility==="selected"&&<div className="story-recipient-list"><small>Choose which friends can view it:</small>{friends.map(person=><label key={person.id}><input type="checkbox" checked={storyRecipients.includes(person.id)} onChange={e=>setStoryRecipients(current=>e.target.checked?[...current,person.id]:current.filter(id=>id!==person.id))}/>@{person.username}</label>)}{!friends.length&&<small>You need to add friends before choosing selected viewers.</small>}</div>}<div className="social-modal-actions"><button type="button" className="secondary" onClick={()=>setShowStoryComposer(false)}>Cancel</button><button type="submit" disabled={!storyDraft.trim()||(storyVisibility==="selected"&&!storyRecipients.length)}>Post story</button></div></form></section></div>}
  <div className={(workspaceFullscreen?"layout workspace-fullscreen":"layout")+(active||activeGroup?" chat-open":"")}><aside>{bigScreen&&<div className="side-stories"><Stories stories={stories} me={profile?.id} nameOf={id=>(id===profile?.id?profile:friends.find(f=>f.id===id)||memberDirectory.find(f=>f.id===id))?.username||'member'} onAdd={()=>setShowStoryComposer(true)} onView={viewStory} onDelete={deleteStory} onReply={id=>{const person=friends.find(f=>f.id===id)||memberDirectory.find(f=>f.id===id);if(person)open(person)}}/></div>}<h3><Users size={17}/> {profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?'Members':'Friends'}</h3><div className="search"><Search size={15}/><input type="search" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="search" aria-label="Search by username" placeholder="Start of a username (2+ letters)" value={search} onChange={e=>setSearch(e.target.value)}/></div>
   {search.replace(/[@\s]/g,'').length>=2?<><div className="directory-count">{profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?'All members':'Search results'}</div><div className="people">{people.map(p=><div className="person social-person" key={p.id}><b>{(p.display_name||p.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{p.username}<DayOne id={p.id}/></strong><small>{p.mutual_count||0} mutual friends</small></span>{profile?.id==='39495659-4431-4246-b582-1a4e6678e667'?<button type="button" onClick={()=>open(p)}>Message</button>:<button type="button" className={sentIds.includes(p.id)?'added':undefined} disabled={sentIds.includes(p.id)} onClick={()=>sendFriendRequest(p)}>{sentIds.includes(p.id)?'User added ✓':'Add'}</button>}<button type="button" className="danger-button" onClick={()=>blockPerson(p)}>Block</button></div>)}{friends.filter(f=>profile?.id!=='39495659-4431-4246-b582-1a4e6678e667'&&f.username?.toLowerCase().startsWith(search.replace(/[@\s]/g,'').toLowerCase())).map(p=><button className="person" key={'friend-'+p.id} onClick={()=>{setSearch('');open(p)}}><b>{(p.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{p.username}<DayOne id={p.id}/></strong><small>Friend · tap to message</small></span></button>)}{!people.length&&!friends.filter(f=>profile?.id!=='39495659-4431-4246-b582-1a4e6678e667'&&f.username?.toLowerCase().startsWith(search.replace(/[@\s]/g,'').toLowerCase())).length&&<small>No username starts with that.</small>}</div></>:<>
   <div className="friend-tabs"><button className={friendTab==='friends'?'selected':''} onClick={()=>setFriendTab('friends')}>Chats</button><button className={friendTab==='quick'?'selected':''} onClick={()=>setFriendTab('quick')}>Quick Add</button><button className={friendTab==='requests'?'selected':''} onClick={()=>setFriendTab('requests')}>Requests ({friendRequests.filter(r=>r.direction==='incoming').length})</button><button className={friendTab==='blocked'?'selected':''} onClick={()=>setFriendTab('blocked')}>Blocked</button></div>
   {friendTab==='friends'&&<BirthdayBanner people={friends} onOpen={open}/>}{friendTab==='friends'&&<ChatList me={session.user.id} rows={inbox.rows} avatars={avatars} people={contacts} groups={groups} activeId={active?.id||activeGroup?.id} onPerson={open} onGroup={openGroup} emptyText="Add a friend to start chatting."/>}
   {friendTab==='quick'&&<div className="people">{quickAdd.map(p=><div className="person social-person" key={p.id}><b>{(p.display_name||p.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{p.username}<DayOne id={p.id}/></strong><small>{p.mutual_count} mutual friends</small></span><button type="button" className={sentIds.includes(p.id)?'added':undefined} disabled={sentIds.includes(p.id)} onClick={()=>sendFriendRequest(p)}>{sentIds.includes(p.id)?'User added ✓':'Add'}</button><button type="button" className="danger-button" onClick={()=>blockPerson(p)}>Block</button></div>)}{!quickAdd.length&&<small>Quick Add suggestions will appear when you have mutual friends.</small>}</div>}
   {friendTab==='requests'&&<div className="people">{friendRequests.map(r=><div className="person social-person" key={r.id}><b>{(r.username||'?').slice(0,1).toUpperCase()}</b><span><strong>@{r.username}<DayOne id={r.id}/></strong><small>{r.direction==='incoming'?'Wants to add you':'Request sent'}</small></span>{r.direction==='incoming'?<><button type="button" onClick={()=>respondToFriendRequest(r,true)}>Accept</button><button className="secondary" type="button" onClick={()=>respondToFriendRequest(r,false)}>Decline</button></>:<small>Pending</small>}</div>)}{!friendRequests.length&&<small>No pending friend requests.</small>}</div>}
   {friendTab==='blocked'&&<div className="people">{blockedUsers.map(p=><div className="person social-person" key={p.id}><span><strong>@{p.username}<DayOne id={p.id}/></strong><small>Blocked</small></span><button type="button" onClick={()=>unblockPerson(p)}>Unblock</button></div>)}{!blockedUsers.length&&<small>You haven't blocked anyone.</small>}</div>}
   </>}
    <button type="button" className="new-group" onClick={()=>{setActive(null);leave();setActiveGroup({__create:true})}}>+ New group</button>
  </aside><main>{activeGroup?<GroupsPage embedded upgraded={upgraded} inbox={inbox} providedProfile={profile} providedFriends={friends} onLeft={id=>{setActiveGroup(null);setGroups(v=>v.filter(g=>g.id!==id));inbox.refresh()}} onRenamed={g=>{setGroups(v=>v.map(x=>x.id===g.id?{...x,name:g.name}:x))}} providedSession={session} providedPriv={priv} selectedGroup={activeGroup} onClose={()=>setActiveGroup(null)} onCreated={g=>{setActive(null);leave();setGroups(v=>[g,...v]);setActiveGroup(g)}} workspaceFullscreen={workspaceFullscreen} onToggleFullscreen={()=>setWorkspaceFullscreen(v=>!v)}/>:active?<><div className="chathead"><button type="button" className="secondary chat-back-mobile" onClick={()=>{leave();setActive(null)}}>← Back</button><b><button type="button" className="chat-name-button" title="View profile" onClick={()=>setViewProfile(active)}>{avatars[active.id]&&<span className="chat-avatar">{avatars[active.id]}</span>}{proPrefs.nicks?.[active.id]||'@'+(active.username||active.display_name)}</button><DayOne id={active.id}/></b><div className="chathead-actions"><button type="button" className="secondary workspace-fullscreen-toggle" onClick={()=>setWorkspaceFullscreen(v=>!v)} title={workspaceFullscreen?"Exit full screen (Esc)":"Full screen"} aria-label={workspaceFullscreen?"Exit full screen":"Full screen"}>{workspaceFullscreen?<Minimize2 size={16}/>:<Maximize2 size={16}/>}<span>{workspaceFullscreen?"Exit full screen":"Full screen"}</span></button><span>{dayStreak>0?<>🔥 {dayStreak} day streak · </>:streak?.longest_streak>0?<>Best: {streak.longest_streak} days · </>:null}<ShieldCheck size={14}/> Safeguarding review enabled</span><button type="button" className="secondary" onClick={()=>setCallNotice(true)}>Call</button></div></div><ProBar me={session.user.id} chatId={active.id} friend={active} priv={priv} onSent={()=>setClearKey(k=>k+1)} find={find} onFind={setFind}/>{!ready&&!lines.length?<div className="messages nsx-loading" aria-busy="true"><i/><i/><i/></div>:<ChatLog key={'log-'+convId} className="messages" lastId={lastLine?.id} lastMine={lastLine?.sender_id===me}><div className="vanish-note">{keptChat?'🛡 Admin chat: messages here are kept and don\'t disappear.':'⏳ Messages disappear 24 hours after they\'re sent. Tap a message to save it.'}</div>{lines.map(({m,first,day})=><Message key={m.id} m={m} first={first} day={day} isNew={m.id===newId} mine={m.sender_id===me} name={proPrefs.nicks?.[active.id]||active.username||active.display_name} colour={whoColour(active.display_name||active.username)} reactions={reactionList[m.id]} chat={convId} on={on}/>)}{!lines.length&&<p className="nsx-hello">{find?'Nothing found.':'Say hi to @'+active.username+' 👋'}</p>}{receipt&&!find&&<div className={'nsx-receipt'+(receipt==='Opened'?' seen':'')}>{receipt}</div>}</ChatLog>}{peerTyping&&<div className="typing-line" aria-live="polite">{peerTyping==='admin'?ADMIN_NAME:'@'+active.username} is typing<i className="nsx-dots"><b/><b/><b/></i></div>}{staff&&<SendAs name={profile?.display_name||profile?.username} asAdmin={asAdmin} onChange={setAsAdmin}/>}<Composer key={'box-'+active.id} chat={active.id} disabled={maintenance.enabled} pausedText="Messaging paused for maintenance" reply={reply} onCancelReply={()=>setReply(null)} onSend={t=>sendDirect(t)} onTyping={typingDirect} getChatId={async()=>chatId.current} onVoice={sendDirect} onError={setErr} clearKey={clearKey} label={'Message @'+active.username}/></>:<div className="empty"><MessageCircle size={42}/><h2>Pick someone to chat with</h2><p>Messages and stories (including private ones) may be reviewed by authorised administrators for safeguarding and security.</p></div>}</main></div><SafeguardingNotice userId={session?.user?.id||'visitor'}/>{menu&&<MessageMenu m={menu} me={me} mine={menu.sender_id===me} mineReactions={marks[menu.id]?.[me]?[marks[menu.id][me]]:[]} canReact={upgraded} onClose={()=>setMenu(null)} on={on.current} onReport={reportMessage}/>}{showInvite&&<InviteFriends username={profile?.username} onClose={()=>setShowInvite(false)}/>}{showPasskeys&&<PasskeyManager userId={session.user.id} priv={priv} canKeepKey={!staff||REMEMBER_ADMINS.includes(session.user.id)} onClose={()=>setShowPasskeys(false)}/>}<PasskeyPrompt userId={session.user.id} onSetUp={()=>setShowPasskeys(true)}/><AnnouncementPopup/><LoginIntro id={session.user.id} name={profile?.username||'boss'}/>{showProfileEditor&&<ProfileEditor me={session.user.id} username={profile?.username} onClose={()=>setShowProfileEditor(false)}/>}{viewProfile&&<ProfileView id={viewProfile.id} username={viewProfile.username} onClose={()=>setViewProfile(null)} onBlock={active?.id===viewProfile.id?blockActive:null} onRemoveFriend={friends.some(f=>f.id===viewProfile.id)?()=>removeFriend(viewProfile):null} muted={!!activeRow?.muted} onMute={upgraded&&active?.id===viewProfile.id&&convId?m=>muteChat(convId,m):null}/>}<SiteFooter/><nav className="tab-bar" aria-label="Sections"><a href="/" className="on"><MessageCircle size={20}/>Chats</a><a href="/games"><span>🎮</span>Games</a><a href="/updates"><span>✨</span>What’s new</a><a href="/help"><ShieldCheck size={20}/>Help</a></nav>{callNotice&&<div className="social-modal-backdrop" onClick={()=>setCallNotice(false)}><section className="social-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><h2>Voice calling</h2><p>Sorry, we haven't fully developed this feature yet, but we will soon.</p><div className="social-modal-actions"><button type="button" onClick={()=>setCallNotice(false)}>Close</button></div></section></div>}
 </div>;
}
function Site(){const[gone,setGone]=useState(false);useEffect(()=>{if(!supabase)return;let live=true;const check=()=>supabase.rpc('get_maintenance_status').then(({data})=>{if(!live)return;if(data?.deleted)setGone(true);document.documentElement.dataset.dhmGlitch=String(Math.min(4,Math.max(0,Number(data?.glitch_level)||0)))});check();const timer=setInterval(check,12000);return()=>{live=false;clearInterval(timer);delete document.documentElement.dataset.dhmGlitch}},[]);if(gone)return <main className="login"><section className="login-card" style={{textAlign:'center'}}><h1>Site deleted, sorry</h1></section></main>;const path=window.location.pathname;if(path==='/help'||path==='/help/')return <HelpPage/>;if(path==='/status'||path==='/status/')return <StatusPage/>;if(path==='/updates'||path==='/updates/')return <UpdatesPage/>;if(path==='/about'||path==='/about/')return <AboutPage/>;if(path==='/suggestions'||path==='/suggestions/')return <SuggestionsPage/>;if(path==='/games'||path==='/games/')return <MaintenanceGuard><GamesPage/></MaintenanceGuard>;if(path==='/secretlogin'||path==='/secretlogin/')return <SecretLogin/>;if(path==='/support'||path==='/support/')return <SupportPage/>;if(path==='/admin'||path==='/admin/')return <MaintenanceGuard><AdminPage/></MaintenanceGuard>;if(path==='/admin/deletion'||path==='/admin/deletion/')return <MaintenanceGuard><DeletionPage/></MaintenanceGuard>;if(path==='/money'||path==='/money/')return <MaintenanceGuard><MoneyPage/></MaintenanceGuard>;if(path==='/groups'||path==='/groups/')return <MaintenanceGuard><GroupsPage/></MaintenanceGuard>;return <div className="user-facing-site"><App/></div>;}
createRoot(document.getElementById('root')).render(onOldHost()?<MovedScreen/>:<><DialogHost/><MagicWordScreen/>{window.location.pathname==='/'?<SiteDownGate><Site/></SiteDownGate>:<Site/>}<MovedWelcome/><NewYear/><SeasonTheme/></>);
