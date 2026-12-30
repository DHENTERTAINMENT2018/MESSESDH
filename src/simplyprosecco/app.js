// Simply Prosecco preview — sign-in gated by public.app_access ('simplyprosecco').
// Uses the site's existing Supabase client. Dummy data only; nothing is saved.
import { supabase } from '../supabase';
import './style.css';

const APP = 'simplyprosecco';
const AUTH_ALIAS = 'users.dhmessenger.invalid';
const toEmail = v => { const s = v.trim().toLowerCase(); return s.includes('@') ? s : `${s}@${AUTH_ALIAS}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = n => '£' + n.toLocaleString('en-GB', { maximumFractionDigits: 0 });
const root = document.getElementById('app');

// ---------- dummy data ----------
const D = {
  events: [
    { name: 'Harrogate Food Festival', venue: 'Valley Gardens', dates: 'Sat 10 – Sun 11 Jan', status: 'confirmed', vehicle: 'Van 1 (Piaggio)', staffNeed: 4, staffHave: 3, projRev: 6200, projCost: 2480 },
    { name: 'Leeds Wedding Fair', venue: 'Royal Armouries', dates: 'Sun 18 Jan', status: 'confirmed', vehicle: 'Van 2 (Horsebox)', staffNeed: 2, staffHave: 2, projRev: 1800, projCost: 760 },
    { name: 'York Christmas Market', venue: 'Parliament St', dates: 'Fri 19 – Sun 21 Dec', status: 'completed', vehicle: 'Van 1 (Piaggio)', staffNeed: 5, staffHave: 5, projRev: 9400, projCost: 3900, actRev: 10120, actCost: 4180 },
    { name: 'Private party – Ilkley', venue: 'Client home', dates: 'Sat 7 Feb', status: 'prospect', vehicle: 'TBC', staffNeed: 2, staffHave: 0, projRev: 1200, projCost: 520 },
  ],
  staff: [
    { name: 'Amy Fletcher', role: 'Bar lead', rate: 14, status: 'accepted' },
    { name: 'Jordan Price', role: 'Bar staff', rate: 12.5, status: 'accepted' },
    { name: 'Priya Shah', role: 'Bar staff', rate: 12.5, status: 'accepted' },
    { name: 'Tom Hughes', role: 'Driver / bar', rate: 13, status: 'invited' },
    { name: 'Ella Moss', role: 'Bar staff', rate: 12.5, status: 'declined' },
  ],
  timesheets: [
    { name: 'Amy Fletcher', sched: '10:00–20:00 (30m)', sub: '09:45–20:30 (30m)', diff: 45, rate: 14 },
    { name: 'Jordan Price', sched: '12:00–20:00 (30m)', sub: '12:00–20:00 (30m)', diff: 0, rate: 12.5 },
    { name: 'Priya Shah', sched: '12:00–20:00 (30m)', sub: '11:30–21:00 (15m)', diff: 75, rate: 12.5 },
  ],
  stock: [
    { name: 'Prosecco keg 20L', cat: 'Kegs', phys: 14, res: 9, min: 8, cost: 96 },
    { name: 'Prosecco 75cl bottle', cat: 'Bottles', phys: 120, res: 40, min: 60, cost: 6.2 },
    { name: 'Aperol 1L', cat: 'Mixers', phys: 6, res: 4, min: 6, cost: 14 },
    { name: 'CO₂ cylinder 6kg', cat: 'Gas', phys: 5, res: 3, min: 3, cost: 28 },
    { name: 'Reusable flute (box 50)', cat: 'Cups', phys: 8, res: 6, min: 5, cost: 22 },
    { name: 'Strawberries (kg)', cat: 'Garnish', phys: 2, res: 3, min: 3, cost: 6 },
  ],
  load: [
    { name: 'Prosecco keg 20L', req: 6, unit: 'kegs' }, { name: 'CO₂ cylinder 6kg', req: 2, unit: 'cyl' },
    { name: 'Prosecco 75cl bottle', req: 24, unit: 'btl' }, { name: 'Aperol 1L', req: 3, unit: 'btl' },
    { name: 'Reusable flutes', req: 4, unit: 'boxes' }, { name: 'Cooler + regulator set', req: 2, unit: 'sets' },
    { name: 'Gazebo 3×3 + weights', req: 1, unit: 'set' }, { name: 'Cleaning kit', req: 1, unit: 'kit' },
  ].map(l => ({ ...l, got: 0 })),
};

const TABS = {
  admin: [['dash', '📊', 'Dashboard'], ['events', '📅', 'Events'], ['staff', '👥', 'Staff'], ['hours', '⏱️', 'Hours'], ['stock', '🍾', 'Stock'], ['load', '🚚', 'Loading']],
  staff: [['shifts', '📅', 'My shifts'], ['myhours', '⏱️', 'My hours'], ['load', '🚚', 'Loading']],
};
const PILL = { confirmed: 'p-ok', completed: 'p-grey', prospect: 'p-warn', cancelled: 'p-bad', accepted: 'p-ok', invited: 'p-warn', declined: 'p-bad' };
const pill = s => `<span class="pill ${PILL[s] || 'p-grey'}">${s}</span>`;

let S = { user: null, role: 'admin', tab: 'dash', approved: false, leedsAccepted: false };

function profit(e) {
  const pr = e.projRev - e.projCost;
  let rows = `<tr><td>Projected</td><td class="num">${gbp(e.projRev)}</td><td class="num">${gbp(e.projCost)}</td><td class="num">${gbp(pr)}</td><td class="num">${Math.round(pr / e.projRev * 100)}%</td></tr>`;
  if (e.actRev) { const p = e.actRev - e.actCost; rows += `<tr><td><b>Actual</b></td><td class="num">${gbp(e.actRev)}</td><td class="num">${gbp(e.actCost)}</td><td class="num"><b>${gbp(p)}</b></td><td class="num">${Math.round(p / e.actRev * 100)}%</td></tr>`; }
  return `<table><tr><th></th><th class="num">Revenue</th><th class="num">Costs</th><th class="num">Profit</th><th class="num">Margin</th></tr>${rows}</table>`;
}

const V = {
  dash() {
    const up = D.events.filter(e => e.status !== 'completed');
    const low = D.stock.filter(s => s.phys - s.res < s.min);
    const last = D.events.find(e => e.status === 'completed');
    const kpis = [['Upcoming events', up.length], ['Unfilled shifts', up.reduce((a, e) => a + e.staffNeed - e.staffHave, 0)], ['Timesheet queries', D.timesheets.filter(t => t.diff > 15).length], ['Stock value', gbp(D.stock.reduce((a, s) => a + s.phys * s.cost, 0))], ['Low stock lines', low.length], ['Unpaid invoices', gbp(1840)]];
    return `<h2>Dashboard</h2><div class="grid">${kpis.map(([l, v]) => `<div class="card kpi"><small>${l}</small><b>${v}</b></div>`).join('')}</div>
    <div class="grid2" style="margin-top:14px">
      <div class="card"><h3>Next events</h3>${up.map(e => `<div class="row"><span>${e.name}<small>${e.dates} · ${e.staffHave}/${e.staffNeed} staff</small></span>${pill(e.status)}</div>`).join('')}</div>
      <div class="card"><h3>Low stock / shortages</h3>${low.map(s => { const a = s.phys - s.res; return `<div class="row"><span>${s.name}<small>Available ${a} · min ${s.min}</small></span><span class="pill ${a < 0 ? 'p-bad' : 'p-warn'}">${a < 0 ? 'short' : 'reorder'}</span></div>`; }).join('')}</div>
      <div class="card"><h3>Last event: ${last.name}</h3>${profit(last)}</div>
    </div>`;
  },
  events: () => `<h2>Events</h2>${D.events.map(e => `<div class="card" style="margin-bottom:12px"><div class="row" style="padding-top:0"><span><b>${e.name}</b><small>${e.venue} · ${e.dates} · ${e.vehicle}</small></span>${pill(e.status)}</div>${profit(e)}</div>`).join('')}`,
  staff: () => `<h2>Staff · Harrogate Food Festival</h2><div class="card">${D.staff.map(s => `<div class="row"><span>${s.name}<small>${s.role} · £${s.rate.toFixed(2)}/hr</small></span>${pill(s.status)}</div>`).join('')}<div class="warnbox">1 shift still unfilled for Sat 10 Jan. Bank details are hidden in this view.</div></div>`,
  hours: () => `<h2>Timesheet review · York Christmas Market</h2><div class="card" style="overflow-x:auto"><table><tr><th>Staff</th><th>Scheduled</th><th>Submitted</th><th class="num">Diff</th><th class="num">£ impact</th><th></th></tr>${D.timesheets.map(t => `<tr><td>${t.name}</td><td>${t.sched}</td><td>${t.sub}</td><td class="num">${t.diff ? '+' + t.diff + 'm' : '–'}</td><td class="num">${t.diff ? '£' + (t.diff / 60 * t.rate).toFixed(2) : '–'}</td><td><span class="pill ${t.diff > 15 ? 'p-warn' : 'p-ok'}">${t.diff > 15 ? 'query' : 'ok'}</span></td></tr>`).join('')}</table></div>`,
  stock: () => `<h2>Stock</h2><div class="card" style="overflow-x:auto"><table><tr><th>Product</th><th class="num">Physical</th><th class="num">Reserved</th><th class="num">Available</th><th class="num">Value</th></tr>${D.stock.map(s => { const a = s.phys - s.res; return `<tr><td>${s.name}<div class="muted">${s.cat}</div></td><td class="num">${s.phys}</td><td class="num">${s.res}</td><td class="num"><span class="pill ${a < 0 ? 'p-bad' : a < s.min ? 'p-warn' : 'p-ok'}">${a}</span></td><td class="num">${gbp(s.phys * s.cost)}</td></tr>`; }).join('')}</table></div>`,
  load() {
    const t = D.load.reduce((a, l) => a + l.req, 0), g = D.load.reduce((a, l) => a + Math.min(l.got, l.req), 0), pct = Math.round(g / t * 100);
    const short = D.load.filter(l => l.got < l.req), ok = (!short.length || S.approved) && pct > 0;
    return `<h2>Loading · Van 1 · Harrogate</h2><div class="card">
      <div class="row" style="padding-top:0"><span>Progress<small>${g} of ${t} items loaded</small></span><b>${pct}%</b></div><div class="bar"><i style="width:${pct}%"></i></div>
      ${D.load.map((l, i) => `<div class="check"><button class="tick ${l.got >= l.req ? 'done' : ''}" data-act="full" data-i="${i}">${l.got >= l.req ? '✓' : ''}</button><span>${l.name}<div class="muted">need ${l.req} ${l.unit}</div></span><div class="step"><button data-act="dec" data-i="${i}">−</button><b>${l.got}/${l.req}</b><button data-act="inc" data-i="${i}">+</button></div></div>`).join('')}
      ${short.length && pct > 0 ? `<div class="warnbox">${short.length} line(s) short. ${S.role === 'admin' ? `<button class="out" data-act="approve">${S.approved ? 'Undo approval' : 'Approve shortfall'}</button>` : 'An admin must approve before this van can be marked loaded.'}</div>` : ''}
      <button class="btn" data-act="loaded" ${ok ? '' : 'disabled'}>Mark van as loaded</button></div>`;
  },
  shifts: () => `<h2>My shifts</h2><div class="card">
    <div class="row"><span><b>Harrogate Food Festival</b><small>Sat 10 Jan · 10:00–19:00 · 30m break · Van 1</small></span>${pill('accepted')}</div>
    <div class="row"><span><b>Leeds Wedding Fair</b><small>Sun 18 Jan · 11:00–17:00</small></span>${S.leedsAccepted ? pill('accepted') : '<button class="out" data-act="accept">Accept</button>'}</div></div>`,
  myhours: () => `<h2>Submit hours · York Christmas Market</h2><div class="card"><p class="muted">Scheduled 10:00–20:00 with a 30 minute unpaid break.</p>
    <label>Actual start</label><input type="time" value="09:45"><label>Actual finish</label><input type="time" value="20:30">
    <label>Unpaid break (minutes)</label><input type="number" value="30"><label>Explanation for difference</label><input placeholder="e.g. late pack-down">
    <button class="btn" data-act="submit">Submit hours</button></div>`,
};

function shell() {
  const name = esc(S.user?.user_metadata?.display_name || S.user?.email?.split('@')[0] || '');
  return `<div class="banner">Preview build · dummy data only · nothing is saved</div>
  <header><div class="brand"><div class="logo">SP</div><div><b>Simply Prosecco</b><small>Events &amp; Operations</small></div></div>
    <div style="display:flex;align-items:center"><span class="who">${name}</span>
    <div class="role"><button data-act="role" data-r="admin" class="${S.role === 'admin' ? 'on' : ''}">Admin</button><button data-act="role" data-r="staff" class="${S.role === 'staff' ? 'on' : ''}">Staff</button></div>
    <button class="out" data-act="signout" style="margin-left:8px">Sign out</button></div></header>
  <nav>${TABS[S.role].map(([k, i, l]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}"><span class="ic">${i}</span>${l}</button>`).join('')}</nav>
  <main>${V[S.tab]()}</main>`;
}

function loginView(msg = '') {
  root.innerHTML = `<div class="login"><div class="brand" style="margin-bottom:18px"><div class="logo">SP</div><div><b>Simply Prosecco</b><small>Preview access</small></div></div>
  <form class="card" id="login"><h2>Sign in</h2><p class="muted">Use your existing username and password.</p>
  <label>Username</label><input name="u" autocomplete="username" required>
  <label>Password</label><input name="p" type="password" autocomplete="current-password" required>
  <button class="btn" type="submit">Sign in</button>${msg ? `<p class="err">${esc(msg)}</p>` : ''}</form></div>`;
  document.getElementById('login').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector('button'); b.disabled = true; b.textContent = 'Signing in…';
    const { error } = await supabase.auth.signInWithPassword({ email: toEmail(f.u.value), password: f.p.value });
    if (error) return loginView('Username or password not recognised.');
    await gate();
  });
}

async function gate() {
  if (!supabase) { root.innerHTML = '<p style="padding:20px">Not configured.</p>'; return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return loginView();
  const { data: allowed, error } = await supabase.rpc('has_app_access', { p_app: APP });
  if (error || !allowed) {
    root.innerHTML = `<div class="login"><div class="card"><h2>No access</h2><p class="muted">This account isn't set up for the Simply Prosecco preview.</p><button class="btn" data-act="signout">Sign out</button></div></div>`;
    return;
  }
  S.user = session.user; render();
}

function render() { root.innerHTML = shell(); }

root.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, i = +el.dataset.i, l = D.load[i];
  if (a === 'signout') { await supabase.auth.signOut(); S.user = null; return loginView(); }
  if (a === 'role') { S.role = el.dataset.r; S.tab = TABS[S.role][0][0]; }
  else if (a === 'tab') { S.tab = el.dataset.t; scrollTo(0, 0); }
  else if (a === 'full') { l.got = l.got >= l.req ? 0 : l.req; S.approved = false; }
  else if (a === 'inc') { l.got = Math.min(l.req + 5, l.got + 1); S.approved = false; }
  else if (a === 'dec') { l.got = Math.max(0, l.got - 1); S.approved = false; }
  else if (a === 'approve') S.approved = !S.approved;
  else if (a === 'accept') S.leedsAccepted = true;
  else if (a === 'loaded') { alert(`Marked as loaded at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} (preview only)`); return; }
  else if (a === 'submit') { alert('Submitted for approval (preview only)'); return; }
  else return;
  render();
});

gate();
