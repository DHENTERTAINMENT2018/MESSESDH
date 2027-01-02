// Simply Prosecco — live app. Data in sp_* tables, permissions enforced by RLS (sp_role()).
import { supabase } from '../supabase';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import './style.css';

const AUTH_ALIAS = 'users.dhmessenger.invalid';
const toEmail = v => { const s = v.trim().toLowerCase(); return s.includes('@') ? s : `${s}@${AUTH_ALIAS}`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => (v === null || v === undefined || v === '') ? null : Number(v);
const gbp = (n, dp = 0) => (n < 0 ? '−' : '') + '£' + Math.abs(n || 0).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const qtyf = n => Number(n || 0).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const initials = n => (n || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const root = document.getElementById('app');
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const d0 = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
const daysUntil = s => Math.round((d0(s) - today()) / 864e5);
const longDate = s => d0(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' });
const span = e => e.end_date && e.end_date !== e.start_date ? `${longDate(e.start_date)} to ${longDate(e.end_date)}` : longDate(e.start_date);
const when = ts => new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// ---------- icons ----------
const P = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.3.2 4 1.8 4.5 4.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a1 1 0 01-1 1A16 16 0 014 5a1 1 0 011-1z"/>',
  box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  van: '<path d="M2 16V7a1 1 0 011-1h11v10"/><path d="M14 9h4l3 4v3h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  right: '<path d="M9 6l6 6-6 6"/>', left: '<path d="M15 6l-6 6 6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5v.5"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  bank: '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
};
const I = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

// ---------- state ----------
const S = { user: null, role: null, bank: false, view: 'today', id: null, tab: 'staff', stockFilter: 'all', sheet: null, toast: null, busy: false, adminTab: 'members' };
const D = { staff: [], vans: [], products: [], levels: {}, events: [], eventStaff: [], eventLoad: [], moves: [], sales: [], members: null, audit: null, sync: [] };
const isAdmin = () => S.role === 'admin';

const OFFLINE = /failed to fetch|networkerror|load failed|fetch failed|timed? ?out/i;
const plain = m => OFFLINE.test(m) ? 'Couldn’t connect. Check your internet and try again.' : /row-level security|permission denied/.test(m) ? 'You don’t have permission to do that.'
  : /duplicate key/.test(m) ? 'That’s already there.' : /violates check|out of range|overflow/.test(m) ? 'One of those figures isn’t allowed. Check them and try again.' : /JWT|expired/i.test(m) ? 'You’ve been signed out. Reload the page and sign in again.' : m;
async function q(promise, okMsg) {
  const { data, error } = await promise;
  if (error) { toast(plain(error.message || ''), true); throw error; }
  if (okMsg) toast(okMsg);
  return data;
}

const got = async p => { const { data, error } = await p; if (error) throw error; return data || []; };
let loadedAt = 0;
async function loadAll() {
  const sel = t => supabase.from(t).select('*');
  if (!isAdmin()) {
    // Staff get events, load lists and stock counts with every money figure left out.
    const d = await got(supabase.rpc('sp_staff_data'));
    Object.assign(D, d, { levels: Object.fromEntries((d.levels || []).map(l => [l.product_id, l])) });
  } else {
    const [vans, products, levels, events, es, el, moves, staff, sales, sync] = await Promise.all([
      sel('sp_vehicles').order('name'), sel('sp_products').order('category').order('name'), sel('sp_stock_levels'),
      sel('sp_events').order('start_date'), sel('sp_event_staff').order('created_at'), sel('sp_event_load'),
      sel('sp_stock_moves').order('created_at', { ascending: false }).limit(300), sel('sp_staff').order('name'), sel('sp_sales').order('sold_at'), sel('sp_sync'),
    ].map(got));
    Object.assign(D, { vans, products, events, eventStaff: es, eventLoad: el, moves, staff, sales, sync, levels: Object.fromEntries(levels.map(l => [l.product_id, l])) });
    await more();
  }
  loadedAt = Date.now();
}
// The list above only holds the newest stock changes, so fetch everything for the event or item on screen.
async function more() {
  const col = { event: 'event_id', product: 'product_id' }[S.view];
  if (!col || !isAdmin()) return;
  const rows = await got(supabase.from('sp_stock_moves').select('*').eq(col, S.id).order('created_at', { ascending: false }).limit(1000));
  D.moves = [...new Map([...D.moves, ...rows].map(m => [m.id, m])).values()].sort((x, y) => y.created_at.localeCompare(x.created_at));
}
async function refresh() { try { await loadAll(); } catch (e) { toast(plain(e.message || ''), true); } render(); }

// Each screen has its own address, so the phone's back button and reloading both work.
const here = () => '#' + [S.view, ...(S.view === 'event' ? [S.id, S.tab] : S.view === 'product' ? [S.id] : S.view === 'stock' && S.stockFilter !== 'all' ? [S.stockFilter] : S.view === 'admin' ? [S.adminTab] : [])].join('/');
function place(hash) {
  const [v, x, t] = hash.replace(/^#/, '').split('/'), ok = NAV().some(n => n[0] === v) || v === 'event' || v === 'product';
  S.view = ok ? v : 'today'; S.id = null;
  if (S.view === 'event') { S.id = x; S.tab = ['staff', 'load', 'details', ...(isAdmin() ? ['money'] : [])].includes(t) ? t : 'staff'; }
  if (S.view === 'product') S.id = x;
  if (S.view === 'stock') S.stockFilter = x === 'low' ? 'low' : 'all';
  if (S.view === 'admin') S.adminTab = ['members', 'vans', 'connections', 'log'].includes(x) ? x : 'members';
}
function go(hash) {
  place(hash); if (location.hash !== here()) history.pushState(null, '', here());
  render(); scrollTo(0, 0);
  if (S.view === 'admin') loadAdmin(); else more().then(() => { if (!S.sheet) render(); }, () => {});
}
addEventListener('popstate', () => {
  if (!S.user) return;
  if (S.sheet) { S.sheet = null; history.pushState(null, '', here()); return render(); }
  place(location.hash); render(); if (S.view === 'admin') loadAdmin(); else more().then(() => { if (!S.sheet) render(); }, () => {});
});
// Catch up with other people's changes when the app is opened again.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.user && !S.sheet && Date.now() - loadedAt > 30000) loadAll().then(() => { if (!S.sheet) render(); }, () => {}); });

// In-app "are you sure?", because browser pop-ups can be blocked.
function ask(title, text, yes, danger = true) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'ask';
    d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="acts"><button class="btn ghost" value="no">Cancel</button><button class="btn${danger ? ' stop' : ''}" value="yes">${esc(yes)}</button></div></form>`;
    d.addEventListener('close', () => { res(d.returnValue === 'yes'); d.remove(); });
    document.body.append(d); d.showModal();
  });
}

const byId = (list, id) => list.find(x => x.id === id);
const onHand = p => Number(D.levels[p.id]?.on_hand || 0);
const held = p => Number(D.levels[p.id]?.held || 0);
const free = p => onHand(p) - held(p);
const isUpcoming = e => e.status !== 'done' && e.status !== 'cancelled' && daysUntil(e.end_date || e.start_date) >= 0;
const upcoming = () => D.events.filter(isUpcoming);
const past = () => D.events.filter(e => !isUpcoming(e)).reverse();
const shiftsFor = e => D.eventStaff.filter(s => s.event_id === e.id);
const loadFor = e => D.eventLoad.filter(l => l.event_id === e.id);
const salesFor = e => D.sales.filter(s => s.event_id === e.id);
const takingsFor = e => num(e.actual_revenue) ?? (salesFor(e).length ? salesFor(e).reduce((a, s) => a + Number(s.amount), 0) : null);
const toFinish = () => D.events.filter(e => e.status === 'confirmed' && daysUntil(e.end_date || e.start_date) < 0);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// ---------- pieces ----------
const tag = (cls, text) => `<span class="tag ${cls}">${text}</span>`;
const STATUS = { prospect: ['warn', 'Prospect'], confirmed: ['ok', 'Confirmed'], done: ['dim', 'Finished'], cancelled: ['dim', 'Cancelled'] };
const statusTag = s => tag(...STATUS[s]);
const empty = (text, act, label) => `<div class="empty-state"><p>${text}</p>${act && isAdmin() ? `<button class="btn" data-act="${act}">${I('plus')}${label}</button>` : ''}</div>`;
const addBtn = (act, label) => isAdmin() ? `<button class="btn sm" data-act="${act}">${I('plus')}${label}</button>` : '';
const head = (title, sub, action = '') => `<div class="head"><div><h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${action}</div>`;

function stub(e, big = false) {
  const d = d0(e.start_date), sh = shiftsFor(e), van = byId(D.vans, e.vehicle_id);
  const el = big ? 'div' : 'button';
  return `<${el} class="stub${big ? ' big' : ''}${e.status === 'done' || e.status === 'cancelled' ? ' past' : ''}" ${big ? '' : `data-act="open-event" data-id="${e.id}"`}>
    <div class="date"><span class="dow">${DOW[d.getDay()]}</span><span class="day">${d.getDate()}</span><span class="mon">${MON[d.getMonth()]}</span></div>
    <div class="body"><div class="t">${esc(e.name)}</div>${e.venue ? `<div class="m">${esc(e.venue)}</div>` : ''}
      <div class="foot">${sh.length ? `<span>${I('people')}${sh.filter(s => s.status === 'accepted').length} of ${sh.length} staffed</span>` : ''}${van ? `<span>${I('van')}${esc(van.name)}</span>` : ''}${statusTag(e.status)}</div></div>
  </${el}>`;
}

// ---------- views ----------
const V = {};

V.today = () => {
  const up = upcoming(), soon = up.filter(e => daysUntil(e.start_date) <= 30);
  const openShifts = soon.flatMap(e => shiftsFor(e).filter(s => s.status !== 'accepted').map(() => e));
  const low = D.products.filter(p => p.active && free(p) < Number(p.min_level));
  const toLoad = up.filter(e => e.status === 'confirmed' && !e.loaded_at && daysUntil(e.start_date) <= 7 && loadFor(e).length);
  const noLoad = up.filter(e => e.status === 'confirmed' && daysUntil(e.start_date) <= 14 && !loadFor(e).length);
  const needs = [
    [isAdmin() ? openShifts.length : 0, 'Shifts to fill', [...new Set(openShifts.map(e => e.name))].join(', '), openShifts[0] ? `event:${openShifts[0].id}:staff` : 'events'],
    [isAdmin() ? low.length : 0, 'Items to reorder', low.slice(0, 3).map(p => p.name).join(', '), 'stock:low'],
    [toLoad.length, toLoad.length === 1 ? 'Van to load' : 'Vans to load', toLoad.map(e => e.name).join(', '), toLoad[0] ? `event:${toLoad[0].id}:load` : ''],
    [isAdmin() ? toFinish().length : 0, 'Events to finish off', toFinish().map(e => e.name).join(', '), toFinish()[0] ? `event:${toFinish()[0].id}:money` : ''],
    [isAdmin() ? noLoad.length : 0, 'Load lists to make', noLoad.map(e => e.name).join(', '), noLoad[0] ? `event:${noLoad[0].id}:load` : ''],
  ].filter(n => n[0] > 0);
  const next = up[0];
  const greet = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const setup = isAdmin() && (!D.vans.length || !D.staff.length || !D.products.length || !D.events.length);
  const nd = next ? daysUntil(next.start_date) : null;
  return `${head(greet, next ? (nd <= 0 ? `${esc(next.name)} is on today.` : nd === 1 ? `${esc(next.name)} is tomorrow.` : `${plural(nd, 'day')} until ${esc(next.name)}.`) : 'No events booked yet.')}
  ${setup ? `<h2>Get set up</h2><p class="m">Add these once and the rest of the app fills itself in.</p>
    <div class="list">${[['new-van', 'Add your vans', D.vans.length], ['new-staff', 'Add your bar staff', D.staff.length], ['new-product', 'Add your stock', D.products.length], ['new-event', 'Add your next event', D.events.length]]
      .map(([a, t, n]) => `<button class="item" data-act="${a}"><span class="box${n ? ' on' : ''}">${n ? I('check') : ''}</span><span class="grow"><div class="t">${t}</div>${n ? `<div class="m">${n} added</div>` : ''}</span><span class="chev">${I('right')}</span></button>`).join('')}</div>` : ''}
  ${needs.length ? `<h2>Needs you</h2><div class="list">${needs.map(([n, t, m, go]) => `<button class="item need" data-act="go" data-go="${go}"><span class="count">${n}</span><span class="grow"><div class="t">${t}</div><div class="m">${esc(m)}</div></span><span class="chev">${I('right')}</span></button>`).join('')}</div>` : (setup ? '' : '<h2>Needs you</h2><p class="m">Nothing waiting. Have a glass.</p>')}
  ${up.length ? `<h2>Coming up</h2>${up.slice(0, 4).map(e => stub(e)).join('')}` : ''}`;
};

V.events = () => {
  const up = upcoming(), pa = past(), yr = String(new Date().getFullYear());
  const took = isAdmin() ? D.events.filter(e => e.start_date.startsWith(yr)).map(takingsFor).filter(t => t !== null) : [];
  return `${head('Events', [up.length ? `${up.length} coming up` : '', took.length ? `${gbp(took.reduce((a, b) => a + b, 0))} taken at ${plural(took.length, 'event')} in ${yr}` : ''].filter(Boolean).join('. '), addBtn('new-event', 'New event'))}
  ${up.length ? up.map(e => stub(e)).join('') : empty('No events coming up.', 'new-event', 'Add an event')}
  ${pa.length ? `<h2>Finished and cancelled</h2>${pa.map(e => stub(e)).join('')}` : ''}`;
};

V.event = () => {
  const e = byId(D.events, S.id); if (!e) { S.view = 'events'; return V.events(); }
  const tabs = [['staff', 'Staff'], ['load', 'Load'], ['money', 'Money'], ['details', 'Details']].filter(t => isAdmin() || t[0] !== 'money');
  const van = byId(D.vans, e.vehicle_id);
  let body = '';
  if (S.tab === 'staff') {
    const sh = shiftsFor(e);
    body = `${sh.length ? `<div class="list">${sh.map(s => { const p = byId(D.staff, s.staff_id);
      return `<div class="item"><span class="av${p ? '' : ' empty'}">${p ? initials(p.name) : '?'}</span><span class="grow"><div class="t">${p ? esc(p.name) : (isAdmin() ? 'Nobody yet' : 'Shift')}</div><div class="m">${esc(s.shift) || 'Shift time not set'}${num(s.hours) ? `, ${plural(qtyf(s.hours) * 1 || s.hours, 'hour')}` : ''}</div></span>
        ${isAdmin() ? `${p?.phone ? `<a class="icon" href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}" aria-label="Call ${esc(p.name)}">${I('phone')}</a>` : ''}<select class="pick" data-act="shift-status" data-id="${s.id}" aria-label="Status of this shift">${[['open', 'Open'], ['invited', 'No reply yet'], ['accepted', 'Coming'], ['declined', 'Can’t make it']].map(([v, l]) => `<option value="${v}" ${s.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <button class="icon" data-act="edit-shift" data-id="${s.id}" aria-label="Edit shift">${I('edit')}</button>` : tag(s.status === 'accepted' ? 'ok' : 'warn', s.status === 'accepted' ? 'Filled' : 'Not filled')}</div>`; }).join('')}</div>` : '<p class="m pad">No shifts added yet.</p>'}
      ${isAdmin() ? `<button class="btn ghost wide" data-act="new-shift">${I('plus')}Add a shift</button>${!sh.length && D.eventStaff.length ? `<button class="btn ghost wide" data-act="copy" data-k="shifts">Copy from another event</button>` : ''}` : ''}`;
  } else if (S.tab === 'load') {
    const lines = loadFor(e), need = lines.reduce((a, l) => a + Number(l.need), 0), got = lines.reduce((a, l) => a + Math.min(Number(l.loaded), Number(l.need)), 0), pct = need ? Math.round(got / need * 100) : 0;
    const short = lines.filter(l => Number(l.loaded) < Number(l.need));
    if (e.loaded_at) body = `<div class="short good">${I('check')}<span>Loaded ${when(e.loaded_at)}. That stock has come off the shelves.${isAdmin() ? ' <button class="link" data-act="return-stock">Record what came back</button>' : ''}</span></div>
      <div class="list">${lines.map(l => { const p = byId(D.products, l.product_id); return `<div class="item"><span class="grow"><div class="t">${esc(p?.name)}</div></span><span class="nums">${qtyf(l.loaded)}</span></div>`; }).join('')}</div>`;
    else body = `${lines.length ? `<div class="progress"><div class="big-n">${pct}%</div><div class="m">${qtyf(got)} of ${qtyf(need)} on ${van ? esc(van.name) : 'the van'}</div></div><div class="track"><i style="width:${pct}%"></i></div>
      <div>${lines.map(l => { const p = byId(D.products, l.product_id), full = Number(l.loaded) >= Number(l.need), part = Number(l.loaded) > 0 && !full;
        const mark = full ? I('check') : part ? `<b>${qtyf(l.loaded)}</b>` : '', cls = `box${full ? ' on' : part ? ' part' : ''}`;
        return `<div class="line">${isAdmin() ? `<button class="${cls}" data-act="load-fill" data-id="${l.id}" aria-pressed="${full}" aria-label="${full ? 'Unload' : 'Load all of'} ${esc(p?.name)}">${mark}</button>` : `<span class="${cls}">${mark}</span>`}
          <div class="grow"><div class="t">${esc(p?.name)}</div><div class="m">${qtyf(l.need)} ${esc(p?.unit)}${p && onHand(p) < Number(l.need) ? `, <span class="down">only ${qtyf(onHand(p))} in stock</span>` : ''}</div></div>
          ${isAdmin() ? `<div class="qty"><button data-act="load-step" data-id="${l.id}" data-d="-1" aria-label="One fewer">−</button><b>${qtyf(l.loaded)}</b><button data-act="load-step" data-id="${l.id}" data-d="1" aria-label="One more">+</button></div>
          <button class="icon" data-act="edit-load" data-id="${l.id}" aria-label="Change how many ${esc(p?.name)}">${I('edit')}</button>` : `<span class="nums done">${qtyf(l.loaded)} of ${qtyf(l.need)}</span>`}</div>`; }).join('')}</div>
      ${short.length && got ? `<div class="short">${I('alert')}<span>${short.length} ${short.length === 1 ? 'item is' : 'items are'} short.${isAdmin() ? ' You’ll be asked to confirm going without them.' : ' Ask an admin to mark this van as loaded.'}</span></div>` : ''}
      ${isAdmin() ? `<button class="btn wide" data-act="mark-loaded" ${got ? '' : 'disabled'}>${I('van')}Mark van as loaded</button>` : ''}` : '<p class="m pad">No load list yet.</p>'}
      ${isAdmin() ? `<button class="btn ghost wide" data-act="new-load">${I('plus')}Add to load list</button>${!lines.length && D.eventLoad.length ? `<button class="btn ghost wide" data-act="copy" data-k="load">Copy from another event</button>` : ''}` : ''}`;
  } else if (S.tab === 'money') {
    const list = salesFor(e), sales = list.reduce((a, s) => a + Number(s.amount), 0), typed = num(e.actual_revenue), takings = takingsFor(e);
    const stockCost = -D.moves.filter(m => m.event_id === e.id && (m.kind === 'load' || m.kind === 'return')).reduce((a, m) => a + Number(m.qty) * Number(m.unit_cost || 0), 0);
    const working = shiftsFor(e).filter(s => s.status === 'accepted' && s.staff_id), rate = s => Number(byId(D.staff, s.staff_id)?.hourly_rate || 0);
    const wages = working.reduce((a, s) => a + Number(s.hours || 0) * rate(s), 0), unpaid = working.filter(s => !Number(s.hours) || !rate(s)).length;
    const pitch = Number(e.pitch_fee || 0), proj = num(e.projected_revenue), profit = takings !== null ? takings - stockCost - pitch - wages : null;
    const over = e.status === 'confirmed' && daysUntil(e.end_date || e.start_date) < 0;
    body = `<div class="money" style="margin-top:14px"><div class="h"></div><div class="h n">Planned</div><div class="h n">Actual</div>
      <div>Takings</div><div class="n">${proj !== null ? gbp(proj) : '–'}</div><div class="n">${takings !== null ? gbp(takings, 2) : '–'}</div>
      <div>Stock used</div><div class="n">–</div><div class="n">${stockCost ? gbp(stockCost, 2) : '–'}</div>
      <div>Wages</div><div class="n">–</div><div class="n">${wages ? gbp(wages, 2) : '–'}</div>
      <div>Pitch fee</div><div class="n">${pitch ? gbp(pitch, 2) : '–'}</div><div class="n">${pitch ? gbp(pitch, 2) : '–'}</div>
      <div class="tot">${profit !== null && profit < 0 ? 'Loss so far' : 'Profit so far'}</div><div class="n tot"></div><div class="n tot${profit < 0 ? ' down' : ''}">${profit !== null ? gbp(profit, 2) : '–'}</div></div>
      ${unpaid ? `<div class="short">${I('alert')}<span>${plural(unpaid, 'shift')} ${unpaid === 1 ? 'isn’t' : 'aren’t'} in the wages yet. Add paid hours on the Staff tab, and an hourly rate for each person.</span></div>` : ''}
      <p class="m">Stock is costed at what it cost when it went on the van.</p>
      <div class="acts"><button class="btn sm" data-act="new-sale">${I('plus')}Record takings</button><button class="btn sm ghost" data-act="edit-event">${I('edit')}Edit figures</button>${over ? `<button class="btn sm ghost" data-act="finish">${I('check')}Mark as finished</button>` : ''}</div>
      ${list.length ? `<h2>Takings recorded</h2>${typed !== null ? `<p class="m">The figure above is the ${gbp(typed, 2)} typed in on the event, not these added up (${gbp(sales, 2)}).</p>` : ''}<div class="list">${list.map(s => `<div class="item"><span class="grow"><div class="t">${gbp(s.amount, 2)}</div><div class="m">${esc(s.note) || (s.source === 'square' ? 'Square' : 'No note')}, ${when(s.sold_at)}</div></span>${s.source === 'manual' ? `<button class="icon" data-act="edit-sale" data-id="${s.id}" aria-label="Edit takings of ${gbp(s.amount, 2)}">${I('edit')}</button>` : ''}</div>`).join('')}</div>` : ''}`;
  } else {
    const rows = [['When', `${span(e)}${e.hours ? `, ${esc(e.hours)}` : ''}`], ['Where', esc(e.venue) || '–'], ['Van', van ? esc(van.name) : 'Not chosen'], ['Expected', e.attendance ? `${Number(e.attendance).toLocaleString('en-GB')} people` : '–'], ['Notes', esc(e.notes) || '–']];
    body = `<dl class="dl">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>${isAdmin() ? `<div class="acts"><button class="btn sm" data-act="edit-event">${I('edit')}Edit event</button></div>` : ''}`;
  }
  return `<button class="back" data-act="go" data-go="events">${I('left')}Events</button>${stub(e, true)}
    <p class="m">${span(e)}${e.hours ? `, ${esc(e.hours)}` : ''}</p>
    <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${S.tab === k}" data-act="tab" data-t="${k}">${l}</button>`).join('')}</div>${body}`;
};

V.staff = () => {
  const act = D.staff.filter(s => s.active), old = D.staff.filter(s => !s.active);
  const row = s => { const next = D.eventStaff.filter(x => x.staff_id === s.id && x.status === 'accepted').map(x => byId(D.events, x.event_id)).filter(e => e && isUpcoming(e))[0];
    const meta = [s.job, Number(s.hourly_rate) > 0 ? `${gbp(s.hourly_rate, 2)} an hour` : ''].filter(Boolean);
    return `<button class="item" data-act="edit-staff" data-id="${s.id}"><span class="av">${initials(s.name)}</span><span class="grow"><div class="t">${esc(s.name)}</div><div class="m">${meta.length ? esc(meta.join(', ')) : 'No details yet'}</div>${next ? `<div class="m">Next: ${esc(next.name)}</div>` : ''}</span><span class="chev">${I('right')}</span></button>`; };
  return `${head('Staff', act.length ? `${act.length} on the books` : '', addBtn('new-staff', 'Add staff'))}
  ${act.length ? `<div class="list">${act.map(row).join('')}</div>` : empty('No staff added yet.', 'new-staff', 'Add your first bar staff')}
  ${old.length ? `<h2>No longer working</h2><div class="list">${old.map(row).join('')}</div>` : ''}`;
};

V.stock = () => {
  const list = D.products.filter(p => p.active && (S.stockFilter === 'all' || free(p) < Number(p.min_level)));
  const value = D.products.reduce((a, p) => a + Math.max(0, onHand(p)) * Number(p.unit_cost), 0);
  const groups = [...new Set(list.map(p => p.category))];
  return `${head('Stock', D.products.length ? `${isAdmin() ? `${gbp(value)} on the shelves. ` : ''}Free means not already held for a confirmed event.` : '', addBtn('new-product', 'Add item'))}
  ${D.products.length ? `<div class="filter"><button aria-pressed="${S.stockFilter === 'all'}" data-act="sf" data-f="all">Everything</button><button aria-pressed="${S.stockFilter === 'low'}" data-act="sf" data-f="low">To reorder</button></div>
  ${groups.map(g => `<h2>${esc(g)}</h2><div class="list">${list.filter(p => p.category === g).map(p => { const f = free(p), min = Number(p.min_level), low = f < min, w = Math.max(0, Math.min(100, min ? f / (min * 2) * 100 : 100));
    return `<button class="item" data-act="open-product" data-id="${p.id}"><div class="grow"><div class="t">${esc(p.name)}</div><div class="m">${qtyf(onHand(p))} ${esc(p.unit)} in${held(p) ? `, ${qtyf(held(p))} held` : ''}${low ? `, keep ${qtyf(min)}` : ''}</div></div>
      <div class="level"><div class="nums ${f < 0 ? 'down' : ''}">${qtyf(f)} free</div><div class="track"><i class="${low ? 'low' : ''}" style="width:${w}%"></i></div></div></button>`; }).join('')}</div>`).join('') || '<p class="m">Nothing needs reordering.</p>'}` : empty('No stock items yet. Add kegs, bottles, gas, cups and anything else that goes on the van.', 'new-product', 'Add your first item')}`;
};

V.product = () => {
  const p = byId(D.products, S.id); if (!p) { S.view = 'stock'; return V.stock(); }
  const moves = D.moves.filter(m => m.product_id === p.id).slice(0, 25);
  const KIND = { delivery: 'Delivery', count: 'Stock count', waste: 'Wasted or broken', load: 'Loaded on a van', return: 'Came back from an event' };
  return `<button class="back" data-act="go" data-go="stock">${I('left')}Stock</button>${head(esc(p.name), `${esc(p.category)}${p.supplier ? `, from ${esc(p.supplier)}` : ''}${isAdmin() && Number(p.unit_cost) ? `, costs ${gbp(p.unit_cost, 2)}` : ''}${isAdmin() && Number(p.sell_price) ? `, sells for ${gbp(p.sell_price, 2)}` : ''}`)}
  <div class="trio"><div><div class="big-n">${qtyf(onHand(p))}</div><div class="m">${esc(p.unit)} in</div></div><div><div class="big-n">${qtyf(held(p))}</div><div class="m">held for events</div></div><div><div class="big-n ${free(p) < Number(p.min_level) ? 'down' : ''}">${qtyf(free(p))}</div><div class="m">free</div></div></div>
  ${isAdmin() ? `<div class="acts"><button class="btn sm" data-act="move" data-k="delivery">${I('plus')}Delivery</button><button class="btn sm ghost" data-act="move" data-k="count">Count</button><button class="btn sm ghost" data-act="move" data-k="waste">Waste</button><button class="btn sm ghost" data-act="edit-product">${I('edit')}Edit</button></div>` : ''}
  <h2>History</h2>${moves.length ? `<div class="list">${moves.map(m => { const ev = byId(D.events, m.event_id); return `<div class="item"><span class="grow"><div class="t">${KIND[m.kind]}${ev ? `, ${esc(ev.name)}` : ''}</div><div class="m">${when(m.created_at)}${m.note ? `, ${esc(m.note)}` : ''}</div></span><span class="nums ${Number(m.qty) > 0 ? 'up' : ''}">${Number(m.qty) > 0 ? '+' : '−'}${qtyf(Math.abs(m.qty))}</span></div>`; }).join('')}</div>` : '<p class="m">Nothing recorded yet. Start with a delivery or a count.</p>'}`;
};

V.bank = () => {
  const qb = D.sync.find(s => s.provider === 'quickbooks');
  return `${head('Bank', 'Mettle business account, via QuickBooks')}
  <div class="short">${I('alert')}<span>QuickBooks isn’t connected yet${qb?.last_error ? `: ${esc(qb.last_error)}` : ''}. Once it is, the balance and recent transactions show here, only for people with bank access.</span></div>`;
};

V.admin = () => {
  const tabs = [['members', 'People'], ['vans', 'Vans'], ['connections', 'Connections'], ['log', 'Change log']];
  let body = '';
  if (S.adminTab === 'members') {
    body = D.members === null ? '<p class="m pad">Loading…</p>' : `<p class="m pad">Admins can change anything in Simply Prosecco. Staff can see events and stock, but not people’s details or money. None of this gives access to anything outside Simply Prosecco.</p>
      <div class="list">${D.members.map(m => `<div class="item"><span class="av">${initials(m.username)}</span><span class="grow"><div class="t">@${esc(m.username)}${m.user_id === S.user.id ? ' (you)' : ''}</div><div class="m">${m.super_admin ? 'Owner' : `Added ${when(m.created_at)}`}</div></span>
        ${m.super_admin ? tag('ok', 'Owner') : `<select class="pick" data-act="member-role" data-id="${m.user_id}" aria-label="Access for @${esc(m.username)}"><option value="admin" ${m.role === 'admin' ? 'selected' : ''}>Admin</option><option value="staff" ${m.role === 'staff' ? 'selected' : ''}>Staff</option></select>
        <button class="icon" data-act="member-remove" data-id="${m.user_id}" data-u="${esc(m.username)}" aria-label="Remove @${esc(m.username)}">${I('close')}</button>`}</div>`).join('')}</div>
      <button class="btn ghost wide" data-act="new-member">${I('plus')}Give someone access</button>`;
  } else if (S.adminTab === 'vans') {
    body = `${D.vans.length ? `<div class="list">${D.vans.map(v => `<button class="item" data-act="edit-van" data-id="${v.id}">${I('van')}<span class="grow"><div class="t">${esc(v.name)}</div><div class="m">${esc(v.reg) || 'No registration'}${v.active ? '' : ', retired'}</div></span><span class="chev">${I('right')}</span></button>`).join('')}</div>` : '<p class="m pad">No vans yet.</p>'}
      <button class="btn ghost wide" data-act="new-van">${I('plus')}Add a van</button>`;
  } else if (S.adminTab === 'connections') {
    const row = (k, name, what) => { const s = D.sync.find(x => x.provider === k); return `<div class="item"><span class="grow"><div class="t">${name}</div><div class="m">${what}</div>${s?.last_synced_at ? `<div class="m">Last synced ${when(s.last_synced_at)}</div>` : ''}</span>${s?.connected ? tag('ok', 'Connected') : tag('dim', 'Not connected')}</div>`; };
    body = `<div class="list">${row('square', 'Square', 'Card takings for each event, and the till’s product list')}${row('quickbooks', 'QuickBooks', 'Bank balance and transactions from Mettle, staff invoices and bills')}</div>
      <p class="m pad">Until these are connected, takings can be recorded by hand on each event’s Money tab.</p>`;
  } else {
    const TN = { sp_members: 'access', sp_staff: 'staff member', sp_vehicles: 'van', sp_products: 'stock item', sp_events: 'event', sp_event_staff: 'shift', sp_event_load: 'load list line', sp_stock_moves: 'stock change', sp_sales: 'takings' };
    const A = { insert: 'added', update: 'changed', delete: 'removed' };
    body = D.audit === null ? '<p class="m pad">Loading…</p>' : D.audit.length ? `<div class="list">${D.audit.map(a => `<div class="item"><span class="grow"><div class="t">@${esc(a.username)} ${A[a.action]} ${TN[a.tbl] || a.tbl}${a.data?.name ? `: ${esc(a.data.name)}` : ''}</div><div class="m">${when(a.at)}</div></span></div>`).join('')}</div>` : '<p class="m pad">No changes yet.</p>';
  }
  return `${head('Admin', 'Simply Prosecco settings')}<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${S.adminTab === k}" data-act="admin-tab" data-t="${k}">${l}</button>`).join('')}</div>${body}`;
};

// ---------- forms (bottom sheet) ----------
const F = {
  staff: [['name', 'Name', 'text', { required: true }], ['job', 'Job', 'text', { placeholder: 'Bar, bar lead, driver' }], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'],
    ['hourly_rate', 'Hourly rate, £', 'number', { step: '0.01' }], ['mileage_rate', 'Mileage, £ per mile', 'number', { step: '0.01' }], ['notes', 'Notes', 'textarea'], ['active', 'Still working for us', 'checkbox']],
  van: [['name', 'Name', 'text', { required: true, placeholder: 'Van 1, the Piaggio' }], ['reg', 'Registration', 'text'], ['notes', 'Notes', 'textarea'], ['active', 'In use', 'checkbox']],
  product: [['name', 'Name', 'text', { required: true, placeholder: 'Prosecco DOC, 20 litre keg' }], ['category', 'Type', 'select', { options: ['Drinks', 'Mixers', 'Gas', 'Cups', 'Garnish', 'Cleaning', 'Other'] }],
    ['unit', 'Counted in', 'text', { placeholder: 'kegs, bottles, boxes' }], ['supplier', 'Supplier', 'text'], ['unit_cost', 'Cost each, £', 'number', { step: '0.01' }],
    ['sell_price', 'Sells for, £', 'number', { step: '0.01' }], ['min_level', 'Reorder when free stock drops below', 'number', { step: '0.01' }], ['active', 'Still stocked', 'checkbox']],
  event: [['name', 'Event name', 'text', { required: true }], ['venue', 'Venue', 'text'], ['start_date', 'First day', 'date', { required: true }], ['end_date', 'Last day, if more than one', 'date'],
    ['hours', 'Trading hours', 'text', { placeholder: '10:00 to 18:00' }], ['status', 'Status', 'select', { options: [['prospect', 'Prospect'], ['confirmed', 'Confirmed'], ['done', 'Finished'], ['cancelled', 'Cancelled']] }],
    ['vehicle_id', 'Van', 'select', { options: () => [['', 'Not chosen'], ...D.vans.filter(v => v.active).map(v => [v.id, v.name])] }], ['attendance', 'Expected attendance', 'number'],
    ['projected_revenue', 'Expected takings, £', 'number', { step: '0.01' }], ['pitch_fee', 'Pitch fee, £', 'number', { step: '0.01' }], ['actual_revenue', 'Actual takings, £ (leave blank to add up recorded takings)', 'number', { step: '0.01' }], ['notes', 'Notes', 'textarea']],
  shift: [['staff_id', 'Who', 'select', { options: () => [['', 'Nobody yet'], ...D.staff.filter(s => s.active).map(s => [s.id, s.name])] }], ['shift', 'Shift', 'text', { placeholder: 'Sat, 10:00 to 18:30' }],
    ['hours', 'Paid hours', 'number', { step: '0.25', max: '200' }], ['status', 'Status', 'select', { options: [['open', 'Open'], ['invited', 'No reply yet'], ['accepted', 'Coming'], ['declined', 'Can’t make it']] }]],
  load: [['product_id', 'Item', 'select', { required: true, options: () => D.products.filter(p => p.active).map(p => [p.id, `${p.name} (${qtyf(free(p))} free)`]) }], ['need', 'How many', 'number', { required: true, step: '0.01', min: '0.01' }]],
  sale: [['amount', 'Takings, £', 'number', { required: true, step: '0.01' }], ['note', 'Note', 'text', { placeholder: 'Card takings, Saturday' }]],
  member: [['username', 'Their NS username', 'text', { required: true, placeholder: 'their.username' }], ['role', 'Access', 'select', { options: [['staff', 'Staff, can see events and stock'], ['admin', 'Admin, can change everything']] }]],
};
const MOVE = {
  delivery: ['Record a delivery', [['qty', 'How many arrived', 'number', { required: true, step: '0.01', min: '0.01' }], ['unit_cost', 'Cost each, £', 'number', { step: '0.01' }], ['note', 'Note', 'text', { placeholder: 'Invoice number' }]]],
  count: ['Record a stock count', [['qty', 'How many are on the shelf now', 'number', { required: true, step: '0.01', min: '0' }], ['note', 'Note', 'text']]],
  waste: ['Record waste', [['qty', 'How many', 'number', { required: true, step: '0.01', min: '0.01' }], ['note', 'What happened', 'text', { placeholder: 'Dropped crate, out of date' }]]],
};

function field([k, label, type, o = {}], v) {
  const id = 'f_' + k, req = o.required ? 'required' : '';
  label = esc(label);
  if (type === 'checkbox') return `<label class="checkrow"><input type="checkbox" name="${k}" ${v ?? true ? 'checked' : ''}> ${label}</label>`;
  if (type === 'textarea') return `<label for="${id}">${label}</label><textarea id="${id}" name="${k}" rows="3">${esc(v)}</textarea>`;
  if (type === 'select') { const opts = (typeof o.options === 'function' ? o.options() : o.options).map(x => Array.isArray(x) ? x : [x, x]);
    return `<label for="${id}">${label}</label><select id="${id}" name="${k}" ${req}>${opts.map(([val, l]) => `<option value="${esc(val)}" ${String(v ?? '') === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`; }
  return `<label for="${id}">${label}</label><input id="${id}" name="${k}" type="${type}" ${req} ${o.step ? `step="${o.step}"` : ''} ${o.min ? `min="${o.min}"` : type === 'number' ? 'min="0"' : ''} ${o.max ? `max="${o.max}"` : ''} ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''} ${type === 'number' ? 'inputmode="decimal"' : ''} value="${esc(v)}">`;
}
function openSheet(title, fields, values, onSave, onDelete) {
  S.sheet = { title, fields, values: values || {}, onSave, onDelete }; render();
  root.querySelector('.sheet input:not([type=checkbox]), .sheet select')?.focus({ preventScroll: true });
}
function sheetHtml() {
  const s = S.sheet; if (!s) return '';
  return `<div class="scrim" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
    <div class="sheet-head"><h2 id="sheet-t">${esc(s.title)}</h2><button class="icon" data-act="close-sheet" aria-label="Close">${I('close')}</button></div>
    <form id="sheet-form">${s.fields.map(f => field(f, s.values[f[0]])).join('')}
    <button class="btn wide" type="submit" ${S.busy ? 'disabled' : ''}>${S.busy ? 'Saving…' : 'Save'}</button>
    ${s.onDelete ? `<button class="btn wide danger" type="button" data-act="sheet-delete">Delete</button>` : ''}</form></div>`;
}
function readForm(form, fields) {
  const out = {};
  for (const [k, , type] of fields) { const el = form.elements[k]; if (!el) continue;
    out[k] = type === 'checkbox' ? el.checked : type === 'number' ? num(el.value) : (el.value.trim() === '' && (type === 'date' || type === 'select') ? null : el.value.trim()); }
  return out;
}
const TBL = { staff: 'sp_staff', van: 'sp_vehicles', product: 'sp_products', event: 'sp_events', shift: 'sp_event_staff', load: 'sp_event_load' };
const DEFAULTS = { staff: { active: true, mileage_rate: 0.45 }, van: { active: true }, product: { active: true, category: 'Drinks', unit: 'units' }, event: { status: 'prospect' }, shift: { status: 'invited' }, load: {} };
const GONE = { product: 'Its stock history and load list entries go too. To keep them, untick “Still stocked” instead.', staff: 'Their shifts stay but show as “Nobody yet”. To keep their name, untick “Still working for us” instead.',
  event: 'Its shifts and load list go too. Stock that went out stays off the shelves.', van: 'Events using it will show no van. To keep it on old events, untick “In use” instead.' };
function crud(kind, row, extra = {}, title) {
  openSheet(title, F[kind], row || DEFAULTS[kind],
    async v => {
      const data = { ...v, ...extra };
      // These can't be empty in the database, so a blank box means nothing (or the usual mileage rate).
      for (const [k, d] of Object.entries({ staff: { hourly_rate: 0, mileage_rate: 0.45 }, product: { unit_cost: 0, min_level: 0 } }[kind] || {})) data[k] ??= d;
      if (kind === 'event' && data.end_date && data.end_date < data.start_date) { toast('The last day can’t be before the first day.', true); return false; }
      if (kind === 'load' && !row && loadFor(byId(D.events, data.event_id)).some(l => l.product_id === data.product_id)) { toast('That item is already on the list. Edit it instead.', true); return false; }
      if (row) await q(supabase.from(TBL[kind]).update(data).eq('id', row.id), 'Saved');
      else { const [n] = await q(supabase.from(TBL[kind]).insert(data).select(), 'Added'); if (kind === 'event') { S.view = 'event'; S.id = n.id; S.tab = 'staff'; history.pushState(null, '', here()); } }
    },
    row ? async () => { if (!await ask(`Delete ${row.name || 'this'}?`, GONE[kind] || 'This can’t be undone.', 'Delete')) return false; await q(supabase.from(TBL[kind]).delete().eq('id', row.id), 'Deleted'); if (kind === 'event' || kind === 'product') { S.view = kind === 'event' ? 'events' : 'stock'; history.replaceState(null, '', here()); } } : null);
}

// ---------- shell ----------
const NAV = () => isAdmin()
  ? [['today', 'home', 'Today'], ['events', 'cal', 'Events'], ['staff', 'people', 'Staff'], ['stock', 'box', 'Stock'], ...(S.bank ? [['bank', 'bank', 'Bank']] : []), ['admin', 'shield', 'Admin']]
  : [['today', 'home', 'Today'], ['events', 'cal', 'Events'], ['stock', 'box', 'Stock']];
function render() {
  const me = (S.user?.email || '').split('@')[0];
  const active = { event: 'events', product: 'stock' }[S.view] || S.view;
  const y = scrollY, sy = root.querySelector('.sheet')?.scrollTop, f = document.activeElement, at = f && root.contains(f) ? (f.name && f.form ? `[name="${f.name}"]` : f.dataset.act ? `[data-act="${f.dataset.act}"]${['id', 'd', 't', 'go', 'k', 'f'].filter(k => f.dataset[k]).map(k => `[data-${k}="${CSS.escape(f.dataset[k])}"]`).join('')}` : '') : '';
  root.innerHTML = `<header class="top"><div class="mark">Simply Prosecco</div><div class="sp"></div>
    <span class="role-tag">${isAdmin() ? 'Admin' : 'Staff'}</span><button class="me" data-act="signout" title="Sign out @${esc(me)}" aria-label="Sign out">${esc(me.slice(0, 1).toUpperCase() || '?')}</button></header>
    <div class="shell"><nav class="tabbar">${NAV().map(([k, ic, l]) => `<button data-act="go" data-go="${k}" ${active === k ? 'aria-current="page"' : ''}>${I(ic)}${l}</button>`).join('')}</nav>
    <main class="wrap">${V[S.view]()}</main></div>${sheetHtml()}
    ${S.toast ? `<div class="toast${S.toast.bad ? ' bad' : ''}" role="status">${I(S.toast.bad ? 'alert' : 'check')}${esc(S.toast.m)}</div>` : ''}`;
  scrollTo(0, y); const sh = root.querySelector('.sheet'); if (sy && sh) sh.scrollTop = sy; if (at) root.querySelector(at)?.focus({ preventScroll: true });
}
let toastTimer;
function toast(m, bad = false) {
  S.toast = { m, bad }; const old = root.querySelector('.toast'); if (old) old.remove();
  root.insertAdjacentHTML('beforeend', `<div class="toast${bad ? ' bad' : ''}" role="status">${I(bad ? 'alert' : 'check')}${esc(m)}</div>`);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = null; root.querySelector('.toast')?.remove(); }, bad ? 4200 : 2400);
}

async function loadAdmin() {
  try {
    if (S.adminTab === 'members') { D.members = null; render(); D.members = await q(supabase.rpc('sp_member_list')); }
    if (S.adminTab === 'log') { D.audit = null; render(); D.audit = await q(supabase.rpc('sp_audit_list', { p_limit: 80 })); }
  } catch { /* toast shown */ }
  render();
}

// ---------- events ----------
root.addEventListener('submit', async e => {
  if (e.target.id !== 'sheet-form') return; e.preventDefault();
  const s = S.sheet; if (S.busy) return; const vals = readForm(e.target, s.fields); s.values = { ...s.values, ...vals }; S.busy = true; render();
  let saved = false;
  try { saved = await s.onSave(vals) !== false; } catch { /* toast shown, form stays as typed */ }
  S.busy = false; if (saved) { S.sheet = null; return refresh(); } render();
});
root.addEventListener('change', async e => {
  const el = e.target.closest('select[data-act]'); if (!el) return;
  try {
    if (el.dataset.act === 'shift-status') await q(supabase.from('sp_event_staff').update({ status: el.value }).eq('id', el.dataset.id), 'Updated');
    if (el.dataset.act === 'member-role') { await q(supabase.from('sp_members').update({ role: el.value }).eq('user_id', el.dataset.id), 'Access changed'); await loadAdmin(); }
  } catch { /* toast shown */ }
  await refresh();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sheet) { S.sheet = null; render(); } });
// Quick taps on + and − are saved one after another, so the last number always wins.
const saving = {};
function saveLoaded(l) {
  const want = l.loaded;
  return saving[l.id] = (saving[l.id] || Promise.resolve()).then(async () => {
    if (byId(D.eventLoad, l.id)?.loaded !== want) return;
    try { await q(supabase.from('sp_event_load').update({ loaded: want }).eq('id', l.id)); } catch { await refresh(); }
  });
}
root.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'SELECT') return;
  const d = el.dataset, a = d.act, ev = byId(D.events, S.id);
  try {
    if (a === 'signout') { if (!S.user || await ask('Sign out?', 'You’ll need your username and password to get back in.', 'Sign out', false)) { await supabase.auth.signOut(); S.user = null; S.view = 'today'; history.replaceState(null, '', location.pathname); signIn(); } return; }
    if (a === 'close-sheet') { S.sheet = null; }
    else if (a === 'sheet-delete') { if (await S.sheet.onDelete() !== false) { S.sheet = null; return refresh(); } return; }
    else if (a === 'go') return go('#' + (d.go || 'today').replaceAll(':', '/'));
    else if (a === 'open-event') return go(`#event/${d.id}/staff`);
    else if (a === 'open-product') return go(`#product/${d.id}`);
    else if (a === 'retry') return gate();
    else if (a === 'tab') { S.tab = d.t; history.replaceState(null, '', here()); }
    else if (a === 'admin-tab') { S.adminTab = d.t; history.replaceState(null, '', here()); return loadAdmin(); }
    else if (a === 'sf') { S.stockFilter = d.f; history.replaceState(null, '', here()); }
    else if (a === 'finish') { await q(supabase.from('sp_events').update({ status: 'done' }).eq('id', ev.id), 'Marked as finished'); return refresh(); }
    else if (a === 'edit-sale') { const x = byId(D.sales, d.id); return openSheet('Edit takings', F.sale, x, async v => { await q(supabase.from('sp_sales').update(v).eq('id', x.id), 'Saved'); },
      async () => { if (!await ask('Delete these takings?', `${gbp(x.amount, 2)}${x.note ? `, ${x.note}` : ''}. This can’t be undone.`, 'Delete')) return false; await q(supabase.from('sp_sales').delete().eq('id', x.id), 'Deleted'); }); }
    else if (a === 'copy') { const load = d.k === 'load', rows = load ? D.eventLoad : D.eventStaff, from = D.events.filter(x => x.id !== ev.id && rows.some(y => y.event_id === x.id)).reverse();
      return openSheet(load ? 'Copy a load list' : 'Copy shifts', [['from', 'From which event', 'select', { required: true, options: from.map(x => [x.id, `${x.name}, ${d0(x.start_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`]) }]], {}, async v => {
        const lines = rows.filter(y => y.event_id === v.from), stocked = y => byId(D.products, y.product_id)?.active, works = y => byId(D.staff, y.staff_id)?.active;
        const add = load ? lines.filter(stocked).map(y => ({ event_id: ev.id, product_id: y.product_id, need: y.need })) : lines.map(y => ({ event_id: ev.id, staff_id: works(y) ? y.staff_id : null, shift: y.shift, hours: y.hours, status: works(y) ? 'invited' : 'open' }));
        if (!add.length) { toast('Nothing on that list is still in use.', true); return false; }
        await q(supabase.from(load ? 'sp_event_load' : 'sp_event_staff').insert(add), load ? `${plural(add.length, 'item')} copied` : `${plural(add.length, 'shift')} copied. Check the days and times.`); }); }
    else if (a === 'new-staff') return crud('staff', null, {}, 'Add staff');
    else if (a === 'edit-staff') return crud('staff', byId(D.staff, d.id), {}, 'Edit staff');
    else if (a === 'new-van') return crud('van', null, {}, 'Add a van');
    else if (a === 'edit-van') return crud('van', byId(D.vans, d.id), {}, 'Edit van');
    else if (a === 'new-product') return crud('product', null, {}, 'Add a stock item');
    else if (a === 'edit-product') return crud('product', byId(D.products, S.id), {}, 'Edit stock item');
    else if (a === 'new-event') return crud('event', null, {}, 'New event');
    else if (a === 'edit-event') return crud('event', ev, {}, 'Edit event');
    else if (a === 'new-shift') return crud('shift', null, { event_id: ev.id }, 'Add a shift');
    else if (a === 'edit-shift') return crud('shift', byId(D.eventStaff, d.id), {}, 'Edit shift');
    else if (a === 'new-load') { if (!D.products.length) return toast('Add stock items first, on the Stock page.', true); return crud('load', null, { event_id: ev.id }, 'Add to load list'); }
    else if (a === 'edit-load') { const l = byId(D.eventLoad, d.id), p = byId(D.products, l.product_id);
      return openSheet(p?.name || 'Load line', [F.load[1]], l, async v => { await q(supabase.from('sp_event_load').update({ need: v.need }).eq('id', l.id), 'Saved'); }, async () => { await q(supabase.from('sp_event_load').delete().eq('id', l.id), 'Removed'); }); }
    else if (a === 'new-sale') return openSheet('Record takings', F.sale, {}, async v => { await q(supabase.from('sp_sales').insert({ ...v, event_id: ev.id, source: 'manual' }), 'Takings recorded'); });
    else if (a === 'new-member') return openSheet('Give someone access', F.member, { role: 'staff' }, async v => {
      const name = v.username.replace(/^@/, '').toLowerCase(); const [u] = await q(supabase.rpc('sp_find_user', { p_username: name }));
      if (!u) { toast(`There’s no NS account called @${name}.`, true); return false; }
      await q(supabase.from('sp_members').upsert({ user_id: u.user_id, role: v.role, added_by: S.user.id }), `@${u.username} can now open Simply Prosecco`); await loadAdmin(); });
    else if (a === 'member-remove') { if (!await ask(`Remove @${d.u}’s access?`, d.id === S.user.id ? 'That’s you. You’ll lose access to Simply Prosecco straight away.' : 'They won’t be able to open Simply Prosecco. Nothing else changes for them.', 'Remove')) return;
      await q(supabase.from('sp_members').delete().eq('user_id', d.id), 'Access removed'); return loadAdmin(); }
    else if (a === 'move') { const p = byId(D.products, S.id), [title, fields] = MOVE[d.k];
      return openSheet(title, fields, d.k === 'delivery' ? { unit_cost: p.unit_cost } : d.k === 'count' ? { qty: onHand(p) } : {}, async v => {
        let qty = Number(v.qty); if (d.k === 'waste') qty = -qty; if (d.k === 'count') qty = qty - onHand(p);
        if (!qty) { toast('Nothing changed, so nothing was recorded.'); return; }
        const cost = d.k === 'delivery' && v.unit_cost !== null ? v.unit_cost : p.unit_cost;
        await q(supabase.from('sp_stock_moves').insert({ product_id: p.id, qty, kind: d.k, unit_cost: cost, note: v.note || '' }), 'Recorded');
        if (d.k === 'delivery' && v.unit_cost !== null && Number(v.unit_cost) !== Number(p.unit_cost)) await q(supabase.from('sp_products').update({ unit_cost: v.unit_cost }).eq('id', p.id));
      }); }
    else if (a === 'load-fill' || a === 'load-step') { const l = byId(D.eventLoad, d.id), cur = Number(l.loaded), need = Number(l.need);
      const next = a === 'load-fill' ? (cur >= need ? 0 : need) : Math.max(0, cur + Number(d.d));
      l.loaded = next; render(); return saveLoaded(l); }
    else if (a === 'mark-loaded') { const lines = loadFor(ev), short = lines.filter(l => Number(l.loaded) < Number(l.need));
      if (short.length && !await ask('Go without them?', `${plural(short.length, 'item is', 'items are')} short. The van will be marked as loaded with what’s on it now.`, 'Mark as loaded', false)) return;
      await Promise.all(Object.values(saving));
      const done = await q(supabase.rpc('sp_mark_loaded', { p_event: ev.id }));
      toast(done ? 'Van marked as loaded' : 'This van was already marked as loaded.'); return refresh(); }
    else if (a === 'return-stock') { await more(); const lines = loadFor(ev).filter(l => Number(l.loaded) > 0);
      return openSheet('What came back unopened?', lines.map(l => [l.id, `${byId(D.products, l.product_id)?.name || 'Item'} (${qtyf(l.loaded)} went out)`, 'number', { step: '0.01' }]), {}, async v => {
        const already = pid => D.moves.filter(m => m.event_id === ev.id && m.product_id === pid && m.kind === 'return').reduce((s, m) => s + Number(m.qty), 0);
        const moves = lines.filter(l => Number(v[l.id]) > 0).map(l => ({ product_id: l.product_id, qty: Math.min(Number(v[l.id]), Number(l.loaded) - already(l.product_id)), kind: 'return',
          unit_cost: D.moves.find(m => m.event_id === ev.id && m.product_id === l.product_id && m.kind === 'load')?.unit_cost ?? byId(D.products, l.product_id).unit_cost, event_id: ev.id, note: '' })).filter(m => m.qty > 0);
        if (!moves.length) { toast('Nothing to put back.'); return; }
        await q(supabase.from('sp_stock_moves').insert(moves), 'Back on the shelves'); }); }
    else return;
    render();
  } catch { /* toast already shown */ }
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
    if (error) { const name = f.u.value; signIn(OFFLINE.test(error.message) ? 'Couldn’t connect. Check your internet and try again.' : error.status === 429 ? 'Too many tries. Wait a few minutes and try again.' : 'That username and password don’t match. Check them and try again.'); document.getElementById('u').value = name; document.getElementById('p').focus(); return; }
    await gate();
  });
}
async function gate() {
  if (!supabase) { root.innerHTML = '<p style="padding:20px">Simply Prosecco isn’t configured.</p>'; return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return signIn();
  root.innerHTML = '<div class="loading"><div class="mark">Simply Prosecco</div></div>';
  const stuck = () => { root.innerHTML = `<div class="signin"><div class="hero"><div class="mark">Simply Prosecco</div><p>Couldn’t load your events. Check your internet and try again.</p></div><div style="padding:24px"><button class="btn" data-act="retry">Try again</button></div></div>`; };
  const [{ data: role, error: failed }, { data: bank }] = await Promise.all([supabase.rpc('sp_role'), supabase.rpc('has_app_access', { p_app: 'simplyprosecco_bank' })]);
  if (failed) return stuck();
  if (!role) {
    root.innerHTML = `<div class="signin"><div class="hero"><div class="mark">Simply Prosecco</div><p>This account can’t open Simply Prosecco yet. Ask an admin to give it access.</p></div><div style="padding:24px"><button class="btn" data-act="signout">Sign in with a different account</button></div></div>`;
    return;
  }
  S.user = session.user; S.role = role; S.bank = !!bank;
  place(location.hash); history.replaceState(null, '', here());
  try { await loadAll(); } catch { return stuck(); }
  render(); if (S.view === 'admin') loadAdmin();
}
gate();
