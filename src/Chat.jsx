import React, { useEffect, useRef } from 'react';
import { ChevronLeft, LockKeyhole, SendHorizontal } from 'lucide-react';

const COLOURS = ['#0a9bf5', '#a05dcd', '#12a86b', '#e8820c', '#e0489b', '#0d9fa8'];

export const nameOf = p => p.display_name || p.email;

// Everyone keeps the same colour each time you see them.
export function colourOf(p) {
  let n = 0;
  for (const c of p.id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return COLOURS[n % COLOURS.length];
}

export function Avatar({ person }) {
  return <b className="avatar" aria-hidden="true" style={{ background: colourOf(person) }}>{nameOf(person).slice(0, 1).toUpperCase()}</b>;
}

const timeOf = d => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function dayOf(d) {
  const date = new Date(d), today = new Date(), yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  const opts = { weekday: 'short', day: 'numeric', month: 'short' };
  if (date.getFullYear() !== today.getFullYear()) opts.year = 'numeric';
  return date.toLocaleDateString([], opts);
}

// Messages sent back to back by one person sit together under one name.
function groupMessages(msgs) {
  const groups = [];
  for (const m of msgs) {
    const last = groups[groups.length - 1], day = dayOf(m.created_at);
    const prev = last?.items[last.items.length - 1];
    if (last && last.sender === m.sender_id && last.day === day && new Date(m.created_at) - new Date(prev.created_at) < 10 * 60000) last.items.push(m);
    else groups.push({ id: m.id, sender: m.sender_id, day, newDay: last?.day !== day, items: [m] });
  }
  return groups;
}

export default function Chat({ person, me, msgs, loading, locked, draft, setDraft, onSend, onBack, onSignIn, err }) {
  const bottom = useRef(null), name = nameOf(person), ready = !locked && !!person.public_key;
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs]);

  let body;
  if (locked) body = <div className="note"><p>Sign in again to see your chats.</p><button onClick={onSignIn}>Sign in</button></div>;
  else if (!person.public_key) body = <div className="note"><p>{name} hasn't signed in yet. You can message them once they have.</p></div>;
  else if (loading) body = <div className="note"><p>Loading…</p></div>;
  else if (!msgs.length) body = <div className="note"><Avatar person={person}/><p>Say hi to {name}</p></div>;
  else body = groupMessages(msgs).map(g => {
    const mine = g.sender === me;
    return <React.Fragment key={g.id}>
      {g.newDay && <div className="day">{g.day}</div>}
      <section className="group" style={{ '--who': mine ? 'var(--me)' : colourOf(person) }}>
        <div className="who"><span>{mine ? 'Me' : name}</span><time dateTime={g.items[0].created_at}>{timeOf(g.items[0].created_at)}</time></div>
        <div className="lines">{g.items.map(m => <p key={m.id} title={timeOf(m.created_at)} className={m.failed ? 'failed' : undefined}>{m.text}</p>)}</div>
      </section>
    </React.Fragment>;
  });

  return <>
    <div className="chathead">
      <button className="icon back" onClick={onBack} aria-label="Back to chats"><ChevronLeft/></button>
      <Avatar person={person}/><h2>{name}</h2>
      <span className="lock" title="Messages are encrypted"><LockKeyhole size={16} aria-label="Messages are encrypted"/></span>
    </div>
    <div className="messages">{body}<div ref={bottom}/></div>
    {err && <p className="error" role="alert">{err}</p>}
    {ready && <form className="composer" onSubmit={onSend}>
      <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Send a chat" aria-label={`Message ${name}`} autoComplete="off" enterKeyHint="send"/>
      <button className="icon send" disabled={!draft.trim() || loading} aria-label="Send"><SendHorizontal size={20}/></button>
    </form>}
  </>;
}
