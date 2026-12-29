import React from'react';
import'./about.css';
import{VERSION}from'./version';
import{playIntro}from'./IntroFilm';

// Public page at /about: what NS Messenger is, with the intro video, screenshots and a short case study.
export function AboutLink(){return <button type="button" className="about-link" onClick={playIntro}>▶ See what NS Messenger is</button>}

const features=[
 ['💬','Chats and groups','Message friends one to one, or start a group by tapping the friends you want in it.'],
 ['⏳','Messages that disappear','Messages clear after 24 hours, like Snapchat. Tap a message and press Save to keep it.'],
 ['🛡️','Safe and looked after','Reported messages are reviewed by real people, and only friends can see your profile.'],
 ['🛡️','Kept safe','Report a message in two taps. A small admin team reviews reports and can ban accounts.'],
 ['📱','Works everywhere','Phone, tablet and computer. Add it to your home screen and it works like an app, with notifications.'],
 ['🎮','More than messages','Stories, games with friends, profiles with your interests and favourite songs.'],
];

export default function AboutPage(){
 return <main className="about-page">
  <header className="about-hero">
   <img src="/showcase/logo.png" alt="" width="88" height="88"/>
   <h1>NS Messenger</h1>
   <p>A free messenger made by friends, for friends.</p>
   <div className="about-actions"><a className="about-primary" href="/">Sign in or create an account</a><a className="about-more" href="/about#story">Read our story</a></div>
  </header>

  <section className="about-video">
   <video src="/showcase/ns-intro-3.mp4" poster="/showcase/ns-intro-poster.jpg" controls playsInline preload="metadata"/>
  </section>

  <section className="about-shots" aria-label="What it looks like">
   <figure><img src="/showcase/desktop.jpg" alt="NS Messenger chat on a computer" loading="lazy"/><figcaption>On a computer</figcaption></figure>
   <figure className="phone"><img src="/showcase/phone.jpg" alt="NS Messenger chat on a phone" loading="lazy"/><figcaption>On a phone</figcaption></figure>
  </section>
  <p className="about-small">Screenshots use sample messages.</p>

  <section className="about-features">
   {features.map(([i,t,d])=><div key={t}><span>{i}</span><h3>{t}</h3><p>{d}</p></div>)}
  </section>

  <article className="about-case" id="story">
   <p className="about-kicker">Case study</p>
   <h2>Building a messenger for a group of friends</h2>
   <h3>The challenge</h3>
   <p>Big messaging apps are built for everyone. They come with adverts, data collection and features nobody in a small group asked for. The goal was a messenger that a group of friends could own: free, simple to use, and run by people they know.</p>
   <h3>What was built</h3>
   <p>NS Messenger is a web app that installs to the home screen like a normal app. It was built by two friends, Danny and Luke.</p>
   <ul>
    <li><b>Safe and looked after.</b> Reported messages are reviewed by real people, and admins can check messages to keep everyone safe. Date of birth is checked at sign-up (you must be 13 or older) and is never stored.</li>
    <li><b>Less to worry about.</b> Messages disappear after 24 hours unless someone saves them, so old conversations don't pile up.</li>
    <li><b>Safety built in.</b> Anyone can report a message. Admins have a password-protected console to review reports, ban accounts for a set time, and post service status updates.</li>
    <li><b>One app for every screen.</b> The layout changes for phones, tablets and computers, with stories in the sidebar on bigger screens.</li>
   </ul>
   <h3>How it's run</h3>
   <p>Updates go live within minutes of being made, and every release is listed on the <a href="/updates">What's new</a> page. Live service health is on the <a href="/status">status page</a>. At the end of 2026 the app moved to its own address, nsmessages.co.uk.</p>
   <h3>Where it's going</h3>
   <p>NS Messenger stays free. The focus is on keeping it fast, safe and friendly rather than adding everything at once, so features like photo sharing are being held back until they can be done without heavy storage costs.</p>
  </article>

  <section className="about-poster"><img src="/showcase/ns-directed-by.jpg" alt="Everything you just saw was dreamed up and directed by Danny and Luke. NS Messenger, made by friends, for friends." loading="lazy"/></section>

  <footer className="site-slogan">Made by friends, for friends.<small className="site-version">NS Messenger v{VERSION}</small><a className="about-back" href="/">← Back to NS Messenger</a></footer>
 </main>;
}
