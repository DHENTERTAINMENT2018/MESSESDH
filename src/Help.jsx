import React from'react';
import{VERSION}from'./version';

const GUIDES=[
 ['🍎 iPhone or iPad: add to Home Screen',['Open messages.dhentertainment.co.uk in Safari.','Tap the Share button (square with an arrow). You may need to tap ••• first.','Scroll down and tap “Add to Home Screen”, then “Add”.','Open NS Messenger from the new icon and sign in.']],
 ['🍎 iPhone or iPad: turn on notifications',['Add it to your Home Screen first (above). This needs iOS 16.4 or newer.','Open it from the icon, not from Safari.','Tap “Allow” on the notification banner, or the bell in the ☰ menu.','No pop-up? Go to Settings > Notifications > NS Messenger and turn on Allow Notifications.']],
 ['🤖 Android: add to Home Screen',['Open messages.dhentertainment.co.uk in Chrome.','Tap the ⋮ menu at the top right.','Tap “Add to Home screen” or “Install app”, then confirm.']],
 ['🤖 Android: turn on notifications',['Sign in and tap “Allow” on the notification banner, or the bell in the ☰ menu.','Blocked it before? In Chrome tap ⋮ > Settings > Site settings > Notifications and allow messages.dhentertainment.co.uk.','Also check Android Settings > Apps > Chrome (or NS Messenger) > Notifications is on.']],
 ['💻 PC or Mac: add it as an app',['Open messages.dhentertainment.co.uk in Chrome or Edge.','Chrome: click the install icon in the address bar, or ⋮ > Cast, save and share > Install page as app.','Edge: click ••• > Apps > Install this site as an app.','On a Mac with Safari: File > Add to Dock.']],
 ['💻 PC or Mac: turn on notifications',['Sign in and click “Allow” on the notification banner, or the bell in the ☰ menu.','Blocked it before? Click the icon left of the address, then allow Notifications and refresh.','Windows: Settings > System > Notifications must be on for your browser.','Mac: System Settings > Notifications must allow your browser or NS Messenger.']],
];

export default function HelpPage(){
 return <main className="status-page"><section>
  <h1>Help</h1>
  {GUIDES.map(([title,steps])=><details className="help-guide" key={title}><summary>{title}</summary><ol>{steps.map(s=><li key={s}>{s}</li>)}</ol></details>)}
  <p>Still stuck? <a href="/support">Contact Admin</a></p>
  <a href="/">← Back to NS Messenger</a>
  <footer className="site-slogan">Made by friends, for friends.<small className="site-free-note">We keep NS Messenger free for you. Please be kind and use it respectfully, so we never have to shut it down. 💙</small><small className="site-version">NS Messenger v{VERSION}</small></footer>
 </section></main>;
}
