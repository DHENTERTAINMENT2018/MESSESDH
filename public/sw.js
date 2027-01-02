self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 const d=e.data?e.data.json():{};
 e.waitUntil((async()=>{
  const open=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  // Apple requires every push to show a notification.
  if(!/iPhone|iPad|Macintosh/.test(self.navigator.userAgent)&&open.some(c=>c.focused))return;
  await self.registration.showNotification(d.title||'NS Messenger',{body:d.body||'New activity',tag:d.tag,renotify:!!d.tag,icon:'/icon-192.png',badge:'/icon-192.png',data:{chat:d.chat||null}});
  // A dot on the app icon until it is next opened.
  if(d.chat)try{await self.navigator.setAppBadge?.()}catch{}
 })());
});
self.addEventListener('notificationclick',e=>{
 const chat=e.notification.data?.chat;e.notification.close();
 e.waitUntil((async()=>{
  const open=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  // Only the main app can open a chat; other pages (games, help) stay as they are and a new window is used.
  const app=open.find(c=>new URL(c.url).pathname==='/');
  if(app){if(chat)app.postMessage({openChat:chat});return app.focus()}
  if(open.length&&!chat)return open[0].focus();
  return self.clients.openWindow(chat?'/?chat='+encodeURIComponent(chat):'/');
 })());
});
