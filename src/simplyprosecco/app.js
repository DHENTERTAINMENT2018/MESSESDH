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

async function q(promise, okMsg) {
  const { data, error } = await promise;
  if (error) { toast(/row-level security|permission denied/.test(error.message) ? 'You don’t have permission to do that.' : error.message, true); throw error; }
  if (okMsg) toast(okMsg);
  return data;
}

async function loadAll() {
  const sel = t => supabase.from(t).select('*');
  const [vans, products, levels, events, es, el, moves] = await Promise.all([
    sel('sp_vehicles').order('name'), sel('sp_products').order('category').order('name'), supabase.from('sp_stock_levels').select('*'),
    sel('sp_events').order('start_date'), sel('sp_event_staff').order('created_at'), sel('sp_event_load'),
    supabase.from('sp_stock_moves').select('*').order('created_at', { ascending: false }).limit(300),
  ]);
  D.vans = vans.data || []; D.products = products.data || []; D.events = events.data || []; D.eventStaff = es.data || []; D.eventLoad = el.data || []; D.moves = moves.data || [];
  D.levels = Object.fromEntries((levels.data || []).map(l => [l.product_id, l]));
  if (isAdmin()) {
    const [st, sales, sync] = await Promise.all([sel('sp_staff').order('name'), sel('sp_sales'), sel('sp_sync')]);
    D.staff = st.data || []; D.sales = sales.data || []; D.sync = sync.data || [];
  }
}
async function refresh() { await loadAll(); render(); }

const byId = (list, id) => list.find(x => x.id === id);
const onHand = p => Number(D.levels[p.id]?.on_hand || 0);
const held = p => Number(D.levels[p.id]?.held || 0);
const free = p => onHand(p) - held(p);
const isUpcoming = e => e.status !== 'done' && e.status !== 'cancelled' && daysUntil(e.end_date || e.start_date) >= 0;
const upcoming = () => D.events.filter(isUpcoming);
const past = () => D.events.filter(e => !isUpcoming(e)).reverse();
const shiftsFor = e => D.eventStaff.filter(s => s.event_id === e.id);
const loadFor = e => D.eventLoad.filter(l => l.event_id === e.id);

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
    [openShifts.length, 'Shifts to fill', [...new Set(openShifts.map(e => e.name))].join(', '), openShifts[0] ? `event:${openShifts[0].id}:staff` : 'events'],
    [low.length, 'Items to reorder', low.slice(0, 3).map(p => p.name).join(', '), 'stock:low'],
    [toLoad.length, toLoad.length === 1 ? 'Van to load' : 'Vans to load', toLoad.map(e => e.name).join(', '), toLoad[0] ? `event:${toLoad[0].id}:load` : ''],
    [noLoad.length, 'Load lists to make', noLoad.map(e => e.name).join(', '), noLoad[0] ? `event:${noLoad[0].id}:load` : ''],
  ].filter(n => n[0] > 0);
  const next = up[0];
  const greet = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const setup = isAdmin() && (!D.vans.length || !D.staff.length || !D.products.length || !D.events.length);
  const nd = next ? daysUntil(next.start_date) : null;
  return `${head(greet, next ? (nd <= 0 ? `${esc(next.name)} is on today.` : nd === 1 ? `${esc(next.name)} is tomorrow.` : `${nd} days until ${esc(next.name)}.`) : 'No events booked yet.')}
  ${setup ? `<h2>Get set up</h2><p class="m">Add these once and the rest of the app fills itself in.</p>
    <div class="list">${[['new-van', 'Add your vans', D.vans.length], ['new-staff', 'Add your bar staff', D.staff.length], ['new-product', 'Add your stock', D.products.length], ['new-event', 'Add your next event', D.events.length]]
      .map(([a, t, n]) => `<button class="item" data-act="${a}"><span class="box${n ? ' on' : ''}">${n ? I('check') : ''}</span><span class="grow"><div class="t">${t}</div>${n ? `<div class="m">${n} added</div>` : ''}</span><span class="chev">${I('right')}</span></button>`).join('')}</div>` : ''}
  ${needs.length ? `<h2>Needs you</h2><div class="list">${needs.map(([n, t, m, go]) => `<button class="item need" data-act="go" data-go="${go}"><span class="count">${n}</span><span class="grow"><div class="t">${t}</div><div class="m">${esc(m)}</div></span><span class="chev">${I('right')}</span></button>`).join('')}</div>` : (setup ? '' : '<h2>Needs you</h2><p class="m">Nothing waiting. Have a glass.</p>')}
  ${up.length ? `<h2>Coming up</h2>${up.slice(0, 4).map(e => stub(e)).join('')}` : ''}`;
};

V.events = () => {
  const up = upcoming(), pa = past();
  return `${head('Events', up.length ? `${up.length} coming up` : '', addBtn('new-event', 'New event'))}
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
      return `<div class="item"><span class="av${p ? '' : ' empty'}">${p ? initials(p.name) : '?'}</span><span class="grow"><div class="t">${p ? esc(p.name) : (isAdmin() ? 'Nobody yet' : 'Shift')}</div><div class="m">${esc(s.shift) || 'Shift time not set'}</div></span>
        ${isAdmin() ? `<select class="pick" data-act="shift-status" data-id="${s.id}" aria-label="Status">${[['open', 'Open'], ['invited', 'No reply yet'], ['accepted', 'Coming'], ['declined', 'Can’t make it']].map(([v, l]) => `<option value="${v}" ${s.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <button class="icon" data-act="edit-shift" data-id="${s.id}" aria-label="Edit shift">${I('edit')}</button>` : tag(s.status === 'accepted' ? 'ok' : 'warn', s.status === 'accepted' ? 'Filled' : 'Not filled')}</div>`; }).join('')}</div>` : '<p class="m pad">No shifts added yet.</p>'}
      ${isAdmin() ? `<button class="btn ghost wide" data-act="new-shift">${I('plus')}Add a shift</button>` : ''}`;
  } else if (S.tab === 'load') {
    const lines = loadFor(e), need = lines.reduce((a, l) => a + Number(l.need), 0), got = lines.reduce((a, l) => a + Math.min(Number(l.loaded), Number(l.need)), 0), pct = need ? Math.round(got / need * 100) : 0;
    const short = lines.filter(l => Number(l.loaded) < Number(l.need));
    if (e.loaded_at) body = `<div class="short good">${I('check')}<span>Loaded ${when(e.loaded_at)}. That stock has come off the shelves.${isAdmin() ? ' <button class="link" data-act="return-stock">Record what came back</button>' : ''}</span></div>
      <div class="list">${lines.map(l => { const p = byId(D.products, l.product_id); return `<div class="item"><span class="grow"><div class="t">${esc(p?.name)}</div></span><span class="nums">${qtyf(l.loaded)}</span></div>`; }).join('')}</div>`;
    else body = `${lines.length ? `<div class="progress"><div class="big-n">${pct}%</div><div class="m">${qtyf(got)} of ${qtyf(need)} on ${van ? esc(van.name) : 'the van'}</div></div><div class="track"><i style="width:${pct}%"></i></div>
      <div>${lines.map(l => { const p = byId(D.products, l.product_id), full = Number(l.loaded) >= Number(l.need), part = Number(l.loaded) > 0 && !full;
        return `<div class="line"><button class="box${full ? ' on' : part ? ' part' : ''}" data-act="load-fill" data-id="${l.id}" aria-label="Load all of ${esc(p?.name)}">${full ? I('check') : part ? `<b>${qtyf(l.loaded)}</b>` : ''}</button>
          <div class="grow"><div class="t">${esc(p?.name)}</div><div class="m">${qtyf(l.need)} ${esc(p?.unit)}${p && onHand(p) < Number(l.need) ? `, <span class="down">only ${qtyf(onHand(p))} in stock</span>` : ''}</div></div>
          <div class="qty"><button data-act="load-step" data-id="${l.id}" data-d="-1" aria-label="One fewer">−</button><b>${qtyf(l.loaded)}</b><button data-act="load-step" data-id="${l.id}" data-d="1" aria-label="One more">+</button></div>
          ${isAdmin() ? `<button class="icon" data-act="edit-load" data-id="${l.id}" aria-label="Edit">${I('edit')}</button>` : ''}</div>`; }).join('')}</div>
      ${short.length && got ? `<div class="short">${I('alert')}<span>${short.length} ${short.length === 1 ? 'item is' : 'items are'} short.${isAdmin() ? ' You’ll be asked to confirm going without them.' : ' Ask an admin to mark this van as loaded.'}</span></div>` : ''}
      ${isAdmin() ? `<button class="btn wide" data-act="mark-loaded" ${got ? '' : 'disabled'}>${I('van')}Mark van as loaded</button>` : ''}` : '<p class="m pad">No load list yet.</p>'}
      ${isAdmin() ? `<button class="btn ghost wide" data-act="new-load">${I('plus')}Add to load list</button>` : ''}`;
  } else if (S.tab === 'money') {
    const sales = D.sales.filter(s => s.event_id === e.id).reduce((a, s) => a + Number(s.amount), 0);
    const takings = num(e.actual_revenue) ?? (sales || null);
    const stockCost = -D.moves.filter(m => m.event_id === e.id && (m.kind === 'load' || m.kind === 'return')).reduce((a, m) => a + Number(m.qty) * Number(m.unit_cost || 0), 0);
    const pitch = Number(e.pitch_fee || 0), proj = num(e.projected_revenue);
    const profit = takings !== null ? takings - stockCost - pitch : null;
    body = `<div class="money" style="margin-top:14px"><div class="h"></div><div class="h n">Planned</div><div class="h n">Actual</div>
      <div>Takings</div><div class="n">${proj !== null ? gbp(proj) : '–'}</div><div class="n">${takings !== null ? gbp(takings, 2) : '–'}</div>
      <div>Stock used</div><div class="n">–</div><div class="n">${stockCost ? gbp(stockCost, 2) : '–'}</div>
      <div>Pitch fee</div><div class="n">${pitch ? gbp(pitch) : '–'}</div><div class="n">${pitch ? gbp(pitch) : '–'}</div>
      <div class="tot">Profit so far</div><div class="n tot"></div><div class="n tot">${profit !== null ? gbp(profit, 2) : '–'}</div></div>
      <p class="m">Stock is costed at what it cost when it went on the van. Staff costs join this once timesheets are added.${sales ? ` ${gbp(sales, 2)} of takings recorded so far.` : ''}</p>
      <div class="acts"><button class="btn sm ghost" data-act="new-sale">${I('plus')}Record takings</button><button class="btn sm ghost" data-act="edit-event">${I('edit')}Edit figures</button></div>`;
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
  return `${head('Stock', D.products.length ? `${gbp(value)} on the shelves. Free means not already held for a confirmed event.` : '', addBtn('new-product', 'Add item'))}
  ${D.products.length ? `<div class="filter"><button aria-pressed="${S.stockFilter === 'all'}" data-act="sf" data-f="all">Everything</button><button aria-pressed="${S.stockFilter === 'low'}" data-act="sf" data-f="low">To reorder</button></div>
  ${groups.map(g => `<h2>${g}</h2><div class="list">${list.filter(p => p.category === g).map(p => { const f = free(p), min = Number(p.min_level), low = f < min, w = Math.max(0, Math.min(100, min ? f / (min * 2) * 100 : 100));
    return `<button class="item" data-act="open-product" data-id="${p.id}"><div class="grow"><div class="t">${esc(p.name)}</div><div class="m">${qtyf(onHand(p))} ${esc(p.unit)} in${held(p) ? `, ${qtyf(held(p))} held` : ''}${low ? `, keep ${qtyf(min)}` : ''}</div></div>
      <div class="level"><div class="nums ${f < 0 ? 'down' : ''}">${qtyf(f)} free</div><div class="track"><i class="${low ? 'low' : ''}" style="width:${w}%"></i></div></div></button>`; }).join('')}</div>`).join('') || '<p class="m">Nothing needs reordering.</p>'}` : empty('No stock items yet. Add kegs, bottles, gas, cups and anything else that goes on the van.', 'new-product', 'Add your first item')}`;
};

V.product = () => {
  const p = byId(D.products, S.id); if (!p) { S.view = 'stock'; return V.stock(); }
  const moves = D.moves.filter(m => m.product_id === p.id).slice(0, 25);
  const KIND = { delivery: 'Delivery', count: 'Stock count', waste: 'Wasted or broken', load: 'Loaded on a van', return: 'Came back from an event' };
  return `<button class="back" data-act="go" data-go="stock">${I('left')}Stock</button>${head(esc(p.name), `${esc(p.category)}${p.supplier ? `, from ${esc(p.supplier)}` : ''}${Number(p.unit_cost) ? `, ${gbp(p.unit_cost, 2)} each` : ''}`)}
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
    ['status', 'Status', 'select', { options: [['open', 'Open'], ['invited', 'No reply yet'], ['accepted', 'Coming'], ['declined', 'Can’t make it']] }]],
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
  if (type === 'checkbox') return `<label class="checkrow"><input type="checkbox" name="${k}" ${v ?? true ? 'checked' : ''}> ${label}</label>`;
  if (type === 'textarea') return `<label for="${id}">${label}</label><textarea id="${id}" name="${k}" rows="3">${esc(v)}</textarea>`;
  if (type === 'select') { const opts = (typeof o.options === 'function' ? o.options() : o.options).map(x => Array.isArray(x) ? x : [x, x]);
    return `<label for="${id}">${label}</label><select id="${id}" name="${k}" ${req}>${opts.map(([val, l]) => `<option value="${esc(val)}" ${String(v ?? '') === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`; }
  return `<label for="${id}">${label}</label><input id="${id}" name="${k}" type="${type}" ${req} ${o.step ? `step="${o.step}"` : ''} ${o.min ? `min="${o.min}"` : type === 'number' ? 'min="0"' : ''} ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''} ${type === 'number' ? 'inputmode="decimal"' : ''} value="${esc(v)}">`;
}
function openSheet(title, fields, values, onSave, onDelete) {
  S.sheet = { title, fields, values: values || {}, onSave, onDelete }; render();
  setTimeout(() => root.querySelector('.sheet input:not([type=checkbox]), .sheet select')?.focus(), 30);
}
function sheetHtml() {
  const s = S.sheet; if (!s) return '';
  return `<div class="scrim" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
    <div class="sheet-head"><h2 id="sheet-t">${s.title}</h2><button class="icon" data-act="close-sheet" aria-label="Close">${I('close')}</button></div>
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
function crud(kind, row, extra = {}, title) {
  openSheet(title, F[kind], row || DEFAULTS[kind],
    async v => {
      const data = { ...v, ...extra };
      if (kind === 'event' && data.end_date && data.end_date < data.start_date) { toast('The last day can’t be before the first day.', true); return false; }
      if (kind === 'load' && !row && loadFor(byId(D.events, data.event_id)).some(l => l.product_id === data.product_id)) { toast('That item is already on the list. Edit it instead.', true); return false; }
      if (row) await q(supabase.from(TBL[kind]).update(data).eq('id', row.id), 'Saved');
      else { const [n] = await q(supabase.from(TBL[kind]).insert(data).select(), 'Added'); if (kind === 'event') { S.view = 'event'; S.id = n.id; S.tab = 'staff'; } }
    },
    row ? async () => { if (!confirm('Delete this for good?')) return false; await q(supabase.from(TBL[kind]).delete().eq('id', row.id), 'Deleted'); if (kind === 'event') S.view = 'events'; if (kind === 'product') S.view = 'stock'; } : null);
}

// ---------- shell ----------
const NAV = () => isAdmin()
  ? [['today', 'home', 'Today'], ['events', 'cal', 'Events'], ['staff', 'people', 'Staff'], ['stock', 'box', 'Stock'], ...(S.bank ? [['bank', 'bank', 'Bank']] : []), ['admin', 'shield', 'Admin']]
  : [['today', 'home', 'Today'], ['events', 'cal', 'Events'], ['stock', 'box', 'Stock']];
function render() {
  const me = S.user?.user_metadata?.username || S.user?.user_metadata?.display_name || '';
  const active = { event: 'events', product: 'stock' }[S.view] || S.view;
  const y = scrollY;
  root.innerHTML = `<header class="top"><div class="mark">Simply Prosecco</div><div class="sp"></div>
    <span class="role-tag">${isAdmin() ? 'Admin' : 'Staff'}</span><button class="me" data-act="signout" title="Sign out @${esc(me)}" aria-label="Sign out">${esc(me.slice(0, 1).toUpperCase() || '?')}</button></header>
    <div class="shell"><nav class="tabbar">${NAV().map(([k, ic, l]) => `<button data-act="go" data-go="${k}" ${active === k ? 'aria-current="page"' : ''}>${I(ic)}${l}</button>`).join('')}</nav>
    <main class="wrap">${V[S.view]()}</main></div>${sheetHtml()}
    ${S.toast ? `<div class="toast${S.toast.bad ? ' bad' : ''}" role="status">${I(S.toast.bad ? 'alert' : 'check')}${esc(S.toast.m)}</div>` : ''}`;
  scrollTo(0, y);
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
  const s = S.sheet, vals = readForm(e.target, s.fields); S.busy = true; render();
  try { if (await s.onSave(vals) !== false) S.sheet = null; await loadAll(); } catch { /* toast shown */ }
  S.busy = false; render();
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
root.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'SELECT') return;
  const d = el.dataset, a = d.act, ev = byId(D.events, S.id);
  try {
    if (a === 'signout') { if (confirm('Sign out?')) { await supabase.auth.signOut(); S.user = null; signIn(); } return; }
    if (a === 'close-sheet') { S.sheet = null; }
    else if (a === 'sheet-delete') { if (await S.sheet.onDelete() !== false) { S.sheet = null; await loadAll(); } }
    else if (a === 'go') { const [v, id, t] = (d.go || 'today').split(':'); if (v === 'event') { S.view = 'event'; S.id = id; S.tab = t || 'staff'; } else if (v === 'stock') { S.view = 'stock'; S.stockFilter = id || 'all'; } else S.view = v; render(); scrollTo(0, 0); if (v === 'admin') loadAdmin(); return; }
    else if (a === 'open-event') { S.view = 'event'; S.id = d.id; S.tab = 'staff'; render(); return scrollTo(0, 0); }
    else if (a === 'open-product') { S.view = 'product'; S.id = d.id; render(); return scrollTo(0, 0); }
    else if (a === 'tab') S.tab = d.t;
    else if (a === 'admin-tab') { S.adminTab = d.t; return loadAdmin(); }
    else if (a === 'sf') S.stockFilter = d.f;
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
      return openSheet(esc(p?.name || 'Load line'), [F.load[1]], l, async v => { await q(supabase.from('sp_event_load').update({ need: v.need }).eq('id', l.id), 'Saved'); }, async () => { await q(supabase.from('sp_event_load').delete().eq('id', l.id), 'Removed'); }); }
    else if (a === 'new-sale') return openSheet('Record takings', F.sale, {}, async v => { await q(supabase.from('sp_sales').insert({ ...v, event_id: ev.id, source: 'manual' }), 'Takings recorded'); });
    else if (a === 'new-member') return openSheet('Give someone access', F.member, { role: 'staff' }, async v => {
      const name = v.username.replace(/^@/, '').toLowerCase(); const [u] = await q(supabase.rpc('sp_find_user', { p_username: name }));
      if (!u) { toast(`There’s no NS account called @${name}.`, true); return false; }
      await q(supabase.from('sp_members').upsert({ user_id: u.user_id, role: v.role, added_by: S.user.id }), `@${u.username} can now open Simply Prosecco`); await loadAdmin(); });
    else if (a === 'member-remove') { if (!confirm(`Remove @${d.u}’s access to Simply Prosecco?`)) return; if (d.id === S.user.id && !confirm('That’s you. You’ll lose access straight away. Carry on?')) return;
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
      l.loaded = next; render(); await q(supabase.from('sp_event_load').update({ loaded: next }).eq('id', l.id)); return; }
    else if (a === 'mark-loaded') { const lines = loadFor(ev), short = lines.filter(l => Number(l.loaded) < Number(l.need));
      if (short.length && !confirm(`${short.length} ${short.length === 1 ? 'item is' : 'items are'} short. Mark the van as loaded anyway?`)) return;
      const { data: done, error } = await supabase.from('sp_events').update({ loaded_at: new Date().toISOString() }).eq('id', ev.id).is('loaded_at', null).select();
      if (error) { toast(error.message, true); return; }
      if (!done.length) { toast('This van was already marked as loaded.'); return refresh(); }
      const moves = lines.filter(l => Number(l.loaded) > 0).map(l => ({ product_id: l.product_id, qty: -Number(l.loaded), kind: 'load', unit_cost: byId(D.products, l.product_id).unit_cost, event_id: ev.id, note: '' }));
      if (moves.length) await q(supabase.from('sp_stock_moves').insert(moves)); toast('Van marked as loaded'); return refresh(); }
    else if (a === 'return-stock') { const lines = loadFor(ev).filter(l => Number(l.loaded) > 0);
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
    if (error) return signIn('That username and password don’t match. Check them and try again.');
    await gate();
  });
}
async function gate() {
  if (!supabase) { root.innerHTML = '<p style="padding:20px">Simply Prosecco isn’t configured.</p>'; return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return signIn();
  root.innerHTML = '<div class="loading"><div class="mark">Simply Prosecco</div></div>';
  const [{ data: role }, { data: bank }] = await Promise.all([supabase.rpc('sp_role'), supabase.rpc('has_app_access', { p_app: 'simplyprosecco_bank' })]);
  if (!role) {
    root.innerHTML = `<div class="signin"><div class="hero"><div class="mark">Simply Prosecco</div><p>This account can’t open Simply Prosecco yet. Ask an admin to give it access.</p></div><div style="padding:24px"><button class="btn" data-act="signout">Sign in with a different account</button></div></div>`;
    return;
  }
  S.user = session.user; S.role = role; S.bank = !!bank;
  await loadAll(); render();
}
gate();
