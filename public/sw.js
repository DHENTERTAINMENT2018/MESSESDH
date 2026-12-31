self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 const d=e.data?e.data.json():{};
 e.waitUntil((async()=>{
  const open=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  // Apple requires every push to show a notification.
  if(!/iPhone|iPad|Macintosh/.test(self.navigator.userAgent)&&open.some(c=>c.focused))return;
  await self.registration.showNotification(d.title||'NS Messenger',{body:d.body||'New activity',tag:d.tag,renotify:!!d.tag,icon:'/icon-192.png',badge:'/icon-192.png'});
 })());
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 e.waitUntil((async()=>{const open=await self.clients.matchAll({type:'window',includeUncontrolled:true});if(open.length)return open[0].focus();return self.clients.openWindow('/')})());
});
