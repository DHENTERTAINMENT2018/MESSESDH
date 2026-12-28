// A different free Unsplash photo on each load. The admin pages rotate through mountain photos.
const SKI='1524992622325-a5b57c403ad3';
const PHOTOS=[SKI,'1742105682489-94149abb1009','1771223832331-77c4c1faa029','1591081658714-f576fb7ea3ed','1583470790878-4f4f3811a01f','1556648011-e01aca870a81','1593069567131-53a0614dde1d','1592288801240-7b18bb06e94f','1646872223685-ca4c51fc315d','1760927564492-25529278793c'];
const url=id=>'url("https://images.unsplash.com/photo-'+id+'?auto=format&fit=crop&w=1920&q=70")';
// Mountain photos for the admin console (free Unsplash licence).
const MOUNTAINS=[SKI,'1742105682489-94149abb1009','1764022363311-b09420ddf0ae','1774331510646-a1781c4a9713','1768054110013-a6104347cf79','1765338023018-e0c7b897f8a4','1717467290639-267e9919a6c3'];
let id=SKI;
if(window.location.pathname.startsWith('/admin')){
 let last='';try{last=localStorage.getItem('dhm-admin-scene')||''}catch{}
 const rest=MOUNTAINS.filter(p=>p!==last);id=rest[Math.floor(Math.random()*rest.length)];
 try{localStorage.setItem('dhm-admin-scene',id)}catch{}
}else{
 let last='';try{last=localStorage.getItem('dhm-scene')||''}catch{}
 const rest=PHOTOS.filter(p=>p!==last);id=rest[Math.floor(Math.random()*rest.length)];
 try{localStorage.setItem('dhm-scene',id)}catch{}
}
document.documentElement.style.setProperty('--scene',url(id));
