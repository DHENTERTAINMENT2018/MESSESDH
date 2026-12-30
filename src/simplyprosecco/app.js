// Simply Prosecco preview — sign-in gated by has_app_access('simplyprosecco').
// Uses the site's existing Supabase client. Dummy data only; nothing is saved.
import { supabase } from '../supabase';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import './style.css';

const APP = 'simplyprosecco';
const AUTH_ALIAS = 'users.dhmessenger.invalid';
const toEmail = v => { const s = v.trim().toLowerCase(); return s.includes('@') ? s : `${s}@${AUTH_ALIAS}`; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = (n, dp = 0) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const initials = n => n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
const root = document.getElementById('app');

// ---------- icons (24px line set) ----------
const P = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.3.2 4 1.8 4.5 4.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  van: '<path d="M2 16V7a1 1 0 011-1h11v10"/><path d="M14 9h4l3 4v3h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  right: '<path d="M9 6l6 6-6 6"/>', left: '<path d="M15 6l-6 6 6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>',
  bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.2-6.5 8-6.5s7 2.3 8 6.5"/>',
};
const I = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

// ---------- dummy data ----------
const STAFF = {
  amy: { name: 'Amy Fletcher', role: 'Bar lead', rate: 14 },
  jordan: { name: 'Jordan Price', role: 'Bar', rate: 12.5 },
  priya: { name: 'Priya Shah', role: 'Bar', rate: 12.5 },
  tom: { name: 'Tom Hughes', role: 'Driver and bar', rate: 13 },
  ella: { name: 'Ella Moss', role: 'Bar', rate: 12.5 },
};
const EVENTS = [
  { id: 'hgt', name: 'Harrogate Winter Food Festival', venue: 'Valley Gardens, Harrogate', dow: 'Sat', day: 9, mon: 'Jan', span: 'Sat 9 and Sun 10 January', hours: '10:00 to 18:00 both days', status: 'confirmed', van: 'Van 1, the Piaggio',
    shifts: [['amy', 'accepted', 'Sat and Sun, 09:00 to 19:00'], ['jordan', 'accepted', 'Sat, 10:00 to 18:30'], ['tom', 'invited', 'Sat and Sun, driving and bar'], ['ella', 'declined', 'Sun, 10:00 to 18:30'], [null, 'open', 'Sun, 10:00 to 18:30']],
    money: { proj: { rev: 6200, stock: 1240, staff: 690, mileage: 90, pitch: 350, comm: 0, other: 110 } } },
  { id: 'lds', name: 'Leeds Wedding Fair', venue: 'Royal Armouries, Leeds', dow: 'Sun', day: 17, mon: 'Jan', span: 'Sunday 17 January', hours: '11:00 to 16:00', status: 'confirmed', van: 'Van 2, the horsebox',
    shifts: [['priya', 'accepted', '10:00 to 16:30'], ['jordan', 'accepted', '10:00 to 16:30']],
    money: { proj: { rev: 1800, stock: 310, staff: 160, mileage: 30, pitch: 180, comm: 0, other: 80 } } },
  { id: 'ilk', name: 'Bowes 40th, private party', venue: 'Client’s home, Ilkley', dow: 'Sat', day: 6, mon: 'Feb', span: 'Saturday 6 February', hours: '19:00 to 23:30', status: 'prospect', van: 'Not chosen yet',
    shifts: [[null, 'open', '18:00 to 00:00'], [null, 'open', '18:00 to 00:00']],
    money: { proj: { rev: 1200, stock: 260, staff: 150, mileage: 25, pitch: 0, comm: 0, other: 40 } } },
  { id: 'yrk', name: 'York Christmas Market', venue: 'Parliament Street, York', dow: 'Fri', day: 18, mon: 'Dec', span: 'Fri 18 to Sun 20 December', hours: '10:00 to 20:00', status: 'done', van: 'Van 1, the Piaggio',
    shifts: [['amy', 'accepted', 'All three days'], ['jordan', 'accepted', 'All three days'], ['priya', 'accepted', 'Sat and Sun']],
    money: { proj: { rev: 9400, stock: 1980, staff: 1120, mileage: 140, pitch: 480, comm: 940, other: 160 },
             act: { rev: 10120, stock: 2210, staff: 1186, mileage: 152, pitch: 480, comm: 1012, other: 140 } } },
];
const TIMESHEETS = [
  { who: 'amy', day: 'Sat 19 Dec', sched: '10:00 to 20:00, 30 min break', sub: '09:45 to 20:30, 30 min break', diff: 45, note: 'Pack-down ran late, the council lorry blocked the van in.', state: 'waiting' },
  { who: 'priya', day: 'Sun 20 Dec', sched: '12:00 to 20:00, 30 min break', sub: '11:30 to 21:00, 15 min break', diff: 75, note: '', state: 'waiting' },
  { who: 'jordan', day: 'Sun 20 Dec', sched: '12:00 to 20:00, 30 min break', sub: '12:00 to 20:00, 30 min break', diff: 0, note: '', state: 'waiting' },
];
const STOCK = [
  { name: 'Prosecco DOC, 20 litre keg', group: 'Drinks', have: 14, held: 9, min: 8, cost: 96, unit: 'kegs' },
  { name: 'Prosecco DOC, 75cl bottle', group: 'Drinks', have: 120, held: 40, min: 60, cost: 6.2, unit: 'bottles' },
  { name: 'Aperol, 1 litre', group: 'Mixers', have: 6, held: 4, min: 6, cost: 14, unit: 'bottles' },
  { name: 'Soda water, 24 pack', group: 'Mixers', have: 9, held: 3, min: 4, cost: 7.5, unit: 'packs' },
  { name: 'CO₂, 6kg cylinder', group: 'Gas', have: 5, held: 3, min: 3, cost: 28, unit: 'cylinders' },
  { name: 'Flutes, box of 50', group: 'Cups', have: 8, held: 6, min: 5, cost: 22, unit: 'boxes' },
  { name: 'Strawberries', group: 'Garnish', have: 2, held: 3, min: 3, cost: 6, unit: 'kg' },
  { name: 'Line cleaner, 5 litre', group: 'Cleaning', have: 3, held: 1, min: 1, cost: 18, unit: 'tubs' },
];
const LOAD = [
  ['Prosecco DOC, 20 litre keg', 6, 'kegs'], ['CO₂, 6kg cylinder', 2, 'cylinders'], ['Prosecco DOC, 75cl bottle', 24, 'bottles'],
  ['Aperol, 1 litre', 3, 'bottles'], ['Flutes, box of 50', 4, 'boxes'], ['Cooler and regulator set', 2, 'sets'],
  ['Gazebo, 3 by 3 metres, with weights', 1, 'set'], ['Cleaning kit', 1, 'kit'], ['Card reader and float', 1, 'set'],
].map(([name, need, unit]) => ({ name, need, unit, got: 0 }));

const BANK = {
  synced: '5 minutes ago', balance: 18432.17, pending: 1240,
  txns: [
    ['Today', 'SumUp payout', 'Card takings, York Sun 20 Dec', 3186.40],
    ['Today', 'Valley Gardens Events Ltd', 'Pitch fee, Harrogate', -350],
    ['29 Dec', 'Bibendum Wine', 'Prosecco kegs, invoice 44871', -1152],
    ['29 Dec', 'BOC Gases', 'CO₂ refills', -84],
    ['28 Dec', 'Amy Fletcher', 'Invoice SP-0112, December shifts', -412.50],
    ['24 Dec', 'SumUp payout', 'Card takings, York Sat 19 Dec', 4021.85],
    ['23 Dec', 'Shell, A64', 'Diesel, Van 1', -68.20],
  ],
};
const costTotal = m => m.stock + m.staff + m.mileage + m.pitch + m.comm + m.other;
const avail = s => s.have - s.held;

// ---------- state ----------
const S = { user: null, mode: 'admin', view: 'today', event: null, etab: 'staff', approved: false, loadedAt: null, stockFilter: 'all', leeds: 'invited', toast: null, bank: false };
const NAV = {
  admin: [['today', 'home', 'Today'], ['events', 'cal', 'Events'], ['hours', 'clock', 'Hours'], ['stock', 'box', 'Stock']],
  staff: [['myshifts', 'cal', 'My shifts'], ['load', 'van', 'Load van'], ['myhours', 'clock', 'My hours']],
};

// ---------- pieces ----------
const tag = (cls, text) => `<span class="tag ${cls}">${text}</span>`;
const statusTag = s => ({ confirmed: tag('ok', 'Confirmed'), prospect: tag('warn', 'Prospect'), done: tag('dim', 'Finished'), cancelled: tag('dim', 'Cancelled') }[s]);
const staffFilled = e => e.shifts.filter(s => s[1] === 'accepted').length;

function stub(e, big = false) {
  const tagName = big ? 'div' : 'button';
  return `<${tagName} class="stub${big ? ' big' : ''}${e.status === 'done' ? ' past' : ''}" ${big ? '' : `data-act="event" data-id="${e.id}"`}>
    <div class="date"><span class="dow">${e.dow}</span><span class="day">${e.day}</span><span class="mon">${e.mon}</span></div>
    <div class="body"><div class="t">${esc(e.name)}</div><div class="m">${esc(e.venue)}</div>
      <div class="foot"><span>${I('people')}${staffFilled(e)} of ${e.shifts.length} staffed</span><span>${I('van')}${esc(e.van)}</span>${statusTag(e.status)}</div></div>
  </${tagName}>`;
}

function loadState() {
  const need = LOAD.reduce((a, l) => a + l.need, 0), got = LOAD.reduce((a, l) => a + Math.min(l.got, l.need), 0);
  return { need, got, pct: Math.round(got / need * 100), short: LOAD.filter(l => l.got < l.need) };
}

function loadView() {
  const st = loadState();
  if (S.loadedAt) return `<div class="short" style="background:var(--ok-bg);color:var(--ok)">${I('check')}<span>Van 1 marked as loaded at ${S.loadedAt}${st.short.length ? `, ${st.short.length} short items approved` : ''}.</span></div>`;
  return `<div class="progress"><div class="big-n">${st.pct}%</div><div class="m">${st.got} of ${st.need} items on the van</div></div>
  <div class="track"><i style="width:${st.pct}%"></i></div>
  <div>${LOAD.map((l, i) => {
    const full = l.got >= l.need, part = l.got > 0 && !full;
    return `<div class="line"><button class="box${full ? ' on' : part ? ' part' : ''}" data-act="fill" data-i="${i}" aria-label="${full ? 'Unload' : 'Load all of'} ${esc(l.name)}">${full ? I('check') : part ? `<b>${l.got}</b>` : ''}</button>
      <div class="grow"><div class="t">${esc(l.name)}</div><div class="m">${l.need} ${l.unit}</div></div>
      <div class="qty"><button data-act="dec" data-i="${i}" aria-label="One fewer">−</button><b>${l.got}</b><button data-act="inc" data-i="${i}" aria-label="One more">+</button></div></div>`;
  }).join('')}</div>
  ${st.short.length && st.got ? `<div class="short">${I('alert')}<span>${st.short.length} ${st.short.length === 1 ? 'item is' : 'items are'} short. ${S.mode === 'admin'
      ? (S.approved ? 'You approved going without them. <button class="link" data-act="approve">Undo</button>' : '<button class="link" data-act="approve">Approve going without them</button>')
      : 'Ask the office to approve the shortfall before you leave.'}</span></div>` : ''}
  <button class="btn wide" data-act="loaded" ${(st.short.length && !S.approved) || !st.got ? 'disabled' : ''}>${I('van')}Mark van as loaded</button>`;
}

// ---------- views ----------
const V = {
  today() {
    const ev = EVENTS.filter(e => e.status !== 'done');
    const open = ev.reduce((a, e) => a + e.shifts.filter(s => s[1] !== 'accepted').length, 0);
    const ts = TIMESHEETS.filter(t => t.state === 'waiting' && t.diff > 15).length;
    const low = STOCK.filter(s => avail(s) < s.min).length;
    const ld = loadState();
    const needs = [
      [open, 'Shifts to fill', 'Harrogate and the Ilkley party', 'events'],
      [ts, 'Timesheets to check', 'York Christmas Market', 'hours'],
      [low, 'Items to reorder', 'Strawberries are already short for Harrogate', 'stock'],
      [S.loadedAt ? 0 : 1, 'Van 1 to load', `Harrogate, ${ld.pct}% on board`, 'event:hgt:load'],
    ].filter(n => n[0] > 0);
    const york = EVENTS.find(e => e.id === 'yrk'), a = york.money.act, p = a.rev - costTotal(a);
    return `<h1>Wednesday 30 December</h1><p class="sub">Ten days until Harrogate.</p>
    <h2>Needs you</h2>
    <div class="list">${needs.length ? needs.map(([n, t, m, go]) => `<button class="item need" data-act="go" data-go="${go}"><span class="count">${n}</span><span class="grow"><div class="t">${t}</div><div class="m">${m}</div></span><span class="chev">${I('right')}</span></button>`).join('') : '<p class="m" style="padding:14px 0">Nothing waiting. Have a glass.</p>'}</div>
    <h2>Coming up</h2>${ev.map(e => stub(e)).join('')}
    <h2>Last weekend in York</h2>
    <div class="big-n">${gbp(p)}<small>profit, ${Math.round(p / a.rev * 100)}% margin</small></div>
    <p class="m">${gbp(a.rev - york.money.proj.rev)} more takings than planned, but stock came in ${gbp(a.stock - york.money.proj.stock)} over. <button class="link" data-act="go" data-go="event:yrk:money">See the breakdown</button></p>`;
  },
  events: () => `<h1>Events</h1><p class="sub">${EVENTS.filter(e => e.status !== 'done').length} coming up</p><h2>Coming up</h2>${EVENTS.filter(e => e.status !== 'done').map(e => stub(e)).join('')}<h2>Finished</h2>${EVENTS.filter(e => e.status === 'done').map(e => stub(e)).join('')}`,
  event() {
    const e = EVENTS.find(x => x.id === S.event);
    const tabs = [['staff', 'Staff'], ['load', 'Load'], ['money', 'Money']];
    let body = '';
    if (S.etab === 'staff') {
      body = `<div class="list">${e.shifts.map(([who, st, when]) => {
        const p = who && STAFF[who];
        return `<div class="item"><span class="av${p ? '' : ' empty'}">${p ? initials(p.name) : '?'}</span><span class="grow"><div class="t">${p ? p.name : 'Nobody yet'}</div><div class="m">${when}</div></span>
          ${st === 'accepted' ? tag('ok', 'Coming') : st === 'invited' ? tag('warn', 'No reply yet') : st === 'declined' ? tag('dim', 'Can’t make it') : '<button class="btn sm ghost" data-act="invite">Invite</button>'}</div>`;
      }).join('')}</div>`;
    } else if (S.etab === 'load') {
      body = e.id === 'hgt' ? loadView() : `<p class="m" style="padding:16px 0">${e.status === 'done' ? 'Van unloaded and stock counted back in on 21 December.' : 'The load list is made a week before the event, from attendance and the drinks menu.'}</p>`;
    } else {
      const m = e.money, rows = [['Takings', 'rev'], ['Stock', 'stock'], ['Staff', 'staff'], ['Mileage', 'mileage'], ['Pitch fee', 'pitch'], ['Commission', 'comm'], ['Other', 'other']];
      const has = !!m.act, pp = m.proj.rev - costTotal(m.proj), ap = has ? m.act.rev - costTotal(m.act) : 0;
      body = `<div class="money" style="margin-top:14px"><div class="h"></div><div class="h n">Planned</div><div class="h n">${has ? 'Actual' : ''}</div>
        ${rows.map(([l, k]) => `<div>${l}</div><div class="n">${gbp(m.proj[k])}</div><div class="n">${has ? gbp(m.act[k]) : ''}</div>`).join('')}
        <div class="tot">Profit</div><div class="n tot">${gbp(pp)}</div><div class="n tot ${has ? (ap >= pp ? 'up' : 'down') : ''}">${has ? gbp(ap) : ''}</div></div>
        <p class="m">${has ? `Margin ${Math.round(ap / m.act.rev * 100)}% against ${Math.round(pp / m.proj.rev * 100)}% planned. Stock costs are fixed at what we paid, so later price rises won’t change this.` : `Breaks even at ${gbp(Math.round((costTotal(m.proj) - m.proj.stock - m.proj.comm) / (1 - (m.proj.stock + m.proj.comm) / m.proj.rev)))} of takings.`}</p>`;
    }
    return `<button class="back" data-act="go" data-go="events">${I('left')}Events</button>${stub(e, true)}
      <p class="m">${esc(e.span)}, ${esc(e.hours)}</p>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${S.etab === k}" data-act="etab" data-t="${k}">${l}</button>`).join('')}</div>${body}`;
  },
  hours() {
    const w = TIMESHEETS.filter(t => t.state === 'waiting');
    return `<h1>Hours to check</h1><p class="sub">York Christmas Market, 18 to 20 December</p>
    <div class="list">${TIMESHEETS.map((t, i) => {
      const p = STAFF[t.who], cost = t.diff / 60 * p.rate;
      return `<div class="item" style="align-items:flex-start"><span class="av">${initials(p.name)}</span><div class="grow">
        <div class="t">${p.name}, ${t.day}</div>
        <div class="m">Planned ${t.sched}</div><div class="m">Claimed ${t.sub}</div>
        ${t.diff ? `<div style="margin-top:6px">${tag('warn', `${t.diff} min over, ${gbp(cost, 2)}`)}</div>` : ''}
        ${t.note ? `<div class="m" style="margin-top:6px;color:var(--ink)">“${esc(t.note)}”</div>` : t.diff ? '<div class="m" style="margin-top:6px">No reason given.</div>' : ''}
        ${t.state === 'waiting' ? `<div class="acts"><button class="btn sm" data-act="ts" data-i="${i}" data-s="approved">Approve</button>${t.diff ? `<button class="btn sm ghost" data-act="ts" data-i="${i}" data-s="asked">Ask why</button>` : ''}</div>`
          : `<div style="margin-top:8px">${t.state === 'approved' ? tag('ok', 'Approved') : tag('dim', 'Asked for a reason')}</div>`}
      </div></div>`;
    }).join('')}</div>${!w.length ? '<p class="m" style="padding-top:14px">All checked. They’ll go on this month’s invoices.</p>' : ''}`;
  },
  stock() {
    const rows = STOCK.filter(s => S.stockFilter === 'all' || avail(s) < s.min);
    const value = STOCK.reduce((a, s) => a + s.have * s.cost, 0);
    return `<h1>Stock</h1><p class="sub">${gbp(value)} on the shelves. Free means not already held for a booked event.</p>
    <div class="filter"><button aria-pressed="${S.stockFilter === 'all'}" data-act="sf" data-f="all">Everything</button><button aria-pressed="${S.stockFilter === 'low'}" data-act="sf" data-f="low">To reorder</button></div>
    <div class="list">${rows.map(s => { const a = avail(s), low = a < s.min, w = Math.max(0, Math.min(100, a / (s.min * 2) * 100));
      return `<div class="item"><div class="grow"><div class="t">${esc(s.name)}</div><div class="m">${s.have} in, ${s.held} held for events${low ? `, keep at least ${s.min}` : ''}</div></div>
        <div class="level"><div class="nums ${a < 0 ? 'down' : ''}">${a} free</div><div class="track"><i class="${low ? 'low' : ''}" style="width:${w}%"></i></div></div></div>`; }).join('')}</div>
    ${S.stockFilter === 'low' ? '<button class="btn wide ghost" data-act="toast" data-m="Reorder list copied">Copy reorder list</button>' : ''}`;
  },
  bank() {
    if (!S.bank) return '<h1>Bank</h1><p class="sub">This account can’t see bank details.</p>';
    const ins = BANK.txns.filter(t => t[3] > 0).reduce((a, t) => a + t[3], 0), outs = BANK.txns.filter(t => t[3] < 0).reduce((a, t) => a + t[3], 0);
    return `<h1>Bank</h1><p class="sub">Mettle business account, via QuickBooks. Updated ${BANK.synced}.</p>
    <div class="big-n">${gbp(BANK.balance, 2)}</div><p class="m">In the account now. ${gbp(BANK.pending)} of card takings from SumUp still on the way.</p>
    <h2>Last 7 days</h2><div class="list"><div class="item"><div class="grow">Money in</div><div class="nums up">${gbp(ins, 2)}</div></div><div class="item"><div class="grow">Money out</div><div class="nums down">${gbp(-outs, 2)}</div></div></div>
    <h2>Recent</h2><div class="list">${BANK.txns.map(([d, who, what, amt]) => `<div class="item"><div class="grow"><div class="t">${esc(who)}</div><div class="m">${esc(what)}, ${d}</div></div><div class="nums ${amt > 0 ? 'up' : ''}">${amt > 0 ? '+' : '−'}${gbp(Math.abs(amt), 2)}</div></div>`).join('')}</div>
    <p class="m" style="margin-top:14px">Only people with bank access see this page.</p>`;
  },
  myshifts: () => `<h1>Hi Amy</h1><p class="sub">Your next shift is in ten days.</p><h2>Confirmed</h2>${stub(EVENTS[0])}<p class="m">Sat and Sun, 09:00 to 19:00. Meet at the unit at 08:15 to load Van 1.</p>
    <h2>Asked to work</h2><div class="list"><div class="item"><span class="grow"><div class="t">Leeds Wedding Fair</div><div class="m">Sunday 17 January, 10:00 to 16:30</div></span>
    ${S.leeds === 'invited' ? '<button class="btn sm" data-act="leeds" data-s="accepted">I can do it</button><button class="btn sm ghost" data-act="leeds" data-s="declined">Can’t</button>' : S.leeds === 'accepted' ? tag('ok', 'You’re on') : tag('dim', 'Declined')}</div></div>`,
  load: () => `<h1>Load Van 1</h1><p class="sub">Harrogate Winter Food Festival, leaving Saturday 08:30</p>${loadView()}`,
  myhours: () => `<h1>My hours</h1><p class="sub">York Christmas Market, Saturday 19 December. Planned 10:00 to 20:00 with a 30 minute break.</p>
    <form id="hrs"><div class="two"><div><label for="s">Started</label><input id="s" type="time" value="09:45"></div><div><label for="f">Finished</label><input id="f" type="time" value="20:30"></div></div>
    <label for="b">Unpaid break, minutes</label><input id="b" type="number" inputmode="numeric" value="30">
    <label for="r">Why it was different</label><input id="r" placeholder="For example, pack-down ran late">
    <button class="btn wide" type="submit">Send hours</button></form>`,
};

const navItems = () => S.mode === 'admin' && S.bank ? [...NAV.admin, ['bank', 'bank', 'Bank']] : NAV[S.mode];
// ---------- shell ----------
function render() {
  const me = S.user?.user_metadata?.display_name || S.user?.email?.split('@')[0] || '';
  const active = S.view === 'event' ? 'events' : S.view;
  root.innerHTML = `<header class="top"><div class="mark">Simply Prosecco <span>office</span></div><div class="sp"></div>
    <div class="switch" role="group" aria-label="View as"><button aria-pressed="${S.mode === 'admin'}" data-act="mode" data-m="admin">Office</button><button aria-pressed="${S.mode === 'staff'}" data-act="mode" data-m="staff">Bar staff</button></div>
    <button class="me" data-act="signout" title="Sign out ${esc(me)}">${esc(me.slice(0, 1).toUpperCase() || '?')}</button></header>
    <div class="demo">Preview with made-up data. Nothing you do here is saved.</div>
    <div class="shell"><nav class="tabbar">${navItems().map(([k, ic, l]) => `<button data-act="go" data-go="${k}" ${active === k ? 'aria-current="page"' : ''}>${I(ic)}${l}</button>`).join('')}</nav>
    <main class="wrap">${V[S.view]()}</main></div>
    ${S.toast ? `<div class="toast" role="status">${I('check')}${esc(S.toast)}</div>` : ''}`;
}
let toastTimer;
function toast(m) { S.toast = m; render(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = null; render(); }, 2600); }

root.addEventListener('submit', e => { if (e.target.id === 'hrs') { e.preventDefault(); toast('Hours sent to the office'); } });
root.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const d = el.dataset, a = d.act, l = LOAD[+d.i];
  if (a === 'signout') { if (confirm('Sign out of the preview?')) { await supabase.auth.signOut(); S.user = null; signIn(); } return; }
  if (a === 'mode') { S.mode = d.m; S.view = NAV[S.mode][0][0]; }
  else if (a === 'go') { const [v, id, t] = d.go.split(':'); if (v === 'event') { S.view = 'event'; S.event = id; S.etab = t || 'staff'; } else S.view = v; scrollTo(0, 0); }
  else if (a === 'event') { S.view = 'event'; S.event = d.id; S.etab = 'staff'; scrollTo(0, 0); }
  else if (a === 'etab') S.etab = d.t;
  else if (a === 'fill') { l.got = l.got >= l.need ? 0 : l.need; S.approved = false; }
  else if (a === 'inc') { l.got = Math.min(l.need + 5, l.got + 1); S.approved = false; }
  else if (a === 'dec') { l.got = Math.max(0, l.got - 1); S.approved = false; }
  else if (a === 'approve') S.approved = !S.approved;
  else if (a === 'loaded') { S.loadedAt = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); return toast('Van 1 marked as loaded'); }
  else if (a === 'ts') { TIMESHEETS[+d.i].state = d.s; return toast(d.s === 'approved' ? 'Hours approved' : 'Asked for a reason'); }
  else if (a === 'sf') S.stockFilter = d.f;
  else if (a === 'leeds') { S.leeds = d.s; return toast(d.s === 'accepted' ? 'You’re on for Leeds' : 'Declined Leeds'); }
  else if (a === 'invite') return toast('Invite sent');
  else if (a === 'toast') return toast(d.m);
  else return;
  render();
});

// ---------- sign-in + access ----------
function signIn(msg = '') {
  root.innerHTML = `<div class="signin"><div class="hero"><div class="mark">Simply Prosecco</div><p>Events, staff, stock and the vans, all in one place.</p></div>
  <form id="login"><label for="u">Username</label><input id="u" name="u" autocomplete="username" autocapitalize="none" required>
  <label for="p">Password</label><input id="p" name="p" type="password" autocomplete="current-password" required>
  <button class="btn wide" type="submit">Sign in</button>${msg ? `<p class="err" role="alert">${esc(msg)}</p>` : ''}</form></div>`;
  document.getElementById('login').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, b = f.querySelector('button'); b.disabled = true; b.textContent = 'Signing in…';
    const { error } = await supabase.auth.signInWithPassword({ email: toEmail(f.u.value), password: f.p.value });
    if (error) return signIn('That username and password don’t match. Check them and try again.');
    await gate();
  });
}
async function gate() {
  if (!supabase) { root.innerHTML = '<p style="padding:20px">This preview isn’t configured.</p>'; return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return signIn();
  const { data: allowed, error } = await supabase.rpc('has_app_access', { p_app: APP });
  if (!error && allowed) { const { data: b } = await supabase.rpc('has_app_access', { p_app: 'simplyprosecco_bank' }); S.bank = !!b; }
  if (error || !allowed) {
    root.innerHTML = `<div class="signin"><div class="hero"><div class="mark">Simply Prosecco</div><p>This account can’t open the preview yet. Ask an admin to give it access.</p></div><div style="padding:24px"><button class="btn" data-act="signout">Sign in with a different account</button></div></div>`;
    return;
  }
  S.user = session.user; render();
}
gate();
