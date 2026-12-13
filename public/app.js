/* CARGEX MVP: single-page app (vanilla JS, no build step) */
'use strict';

// ================= utilities =================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const fmtN = (n, d = 0) => (n == null || !Number.isFinite(+n) ? '—' : (+n).toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d }));
const money = (n) => (n == null ? 'Custom' : '$' + (+n).toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }));
function ago(t) {
  if (!t) return '—';
  const s = (Date.now() - t) / 1000;
  if (s < 10) return 'just now';
  if (s < 60) return `${Math.round(s)}s ago`;
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${(s / 3600).toFixed(s < 36000 ? 1 : 0)} h ago`;
  return `${(s / 86400).toFixed(1)} d ago`;
}
function dur(ms) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  const h = m / 60;
  return h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`;
}
const fmt = (t) => (t ? new Date(t).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const fmtDate = (t) => (t ? new Date(t).toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* ignore */ } },
};

// ================= icons =================
const IC = {
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v.01M14 21h.01M17 21h4v-4"/>',
  tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  battery: '<rect x="1" y="6" width="18" height="12" rx="2"/><line x1="23" y1="13" x2="23" y2="11"/><line x1="5" y1="10" x2="5" y2="14"/><line x1="9" y1="10" x2="9" y2="14"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  card: '<rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  truck: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  plane: '<path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  ship: '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4"/><path d="M12 2v3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  clip: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
  wifiOff: '<line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M10.71 5.05A16 16 0 0 1 22.58 9"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
  printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[n] || ''}</svg>`;
const modeIc = (m) => ic(m === 'sea' ? 'ship' : m === 'air' ? 'plane' : 'truck');

const FRESH = { live: 'Live', last_known: 'Last known', no_signal: 'No signal', awaiting: 'Awaiting first fix', paused: 'Paused', completed: 'Completed', allocated: 'Ready to activate', in_stock: 'In stock', retired: 'Retired', active: 'Active' };
const badge = (k, txt) => `<span class="badge b-${esc(k)}">${esc(txt || FRESH[k] || k)}</span>`;
const ROLE_LABEL = { platform_admin: 'BEACON admin', org_admin: 'Admin', operator: 'Operator', viewer: 'Viewer' };
const SEV_IC = { info: 'info', success: 'check', warning: 'alert', critical: 'alert' };
function batt(b) {
  if (b == null) return '<span class="faint">—</span>';
  const v = Math.max(0, Math.min(100, b));
  return `<span class="bat ${v <= 20 ? 'low' : ''}" title="Battery ${v.toFixed(1)}%"><span class="cell"><i style="width:${v}%"></i></span>${Math.round(v)}%</span>`;
}
const isAdmin = () => ME && ME.user.role === 'platform_admin';
const rank = { viewer: 1, operator: 2, org_admin: 3, platform_admin: 9 };
const can = (role) => ME && rank[ME.user.role] >= rank[role];

// ================= api =================
let TOKEN = store.get('cgx_token');
let ME = null;
let META = null;
let VIEW = null;
let ES = null;
let POLL_TIMER = null;
let POLL_SEEN = new Set();
let POLL_INITIALIZED = false;
let UNREAD = 0;

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401 && path !== '/api/auth/login') { logout(true); throw new Error('Session expired'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
async function download(path) {
  const res = await fetch(path, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) return toast({ title: 'Export failed', severity: 'error' });
  const cd = res.headers.get('Content-Disposition') || '';
  const name = (cd.match(/filename="([^"]+)"/) || [])[1] || 'export';
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ================= toasts / modal / tooltip =================
function toast(a) {
  const el = document.createElement('div');
  el.className = `toast ${a.severity || ''}`;
  el.innerHTML = `<b>${esc(a.title)}</b>${a.message ? `<span>${esc(a.message)}</span>` : ''}`;
  el.onclick = () => { if (a.shipmentId) location.hash = `#/shipment/${a.shipmentId}`; el.remove(); };
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), a.severity === 'critical' ? 9000 : 5500);
  while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
}
const ok = (title, message) => toast({ title, message, severity: 'success' });
const fail = (e) => toast({ title: 'Something went wrong', message: e.message || String(e), severity: 'error' });

function modal(title, html, { wide } = {}) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-bg"><div class="modal" style="${wide ? 'max-width:760px' : ''}" role="dialog" aria-modal="true"><div class="card-h"><h2>${esc(title)}</h2><button class="modal-x" aria-label="Close">×</button></div><div class="card-b">${html}</div></div></div>`;
  const close = () => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  $('.modal-x', root).onclick = close;
  $('.modal-bg', root).onclick = (e) => { if (e.target.classList.contains('modal-bg')) close(); };
  return { el: $('.modal', root), close };
}
function confirmBox(title, text, okLabel = 'Confirm', danger) {
  return new Promise((resolve) => {
    const m = modal(title, `<p class="muted" style="margin-top:0">${text}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-no>Cancel</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${esc(okLabel)}</button></div>`);
    $('[data-no]', m.el).onclick = () => { m.close(); resolve(false); };
    $('[data-yes]', m.el).onclick = () => { m.close(); resolve(true); };
  });
}
function bindTips(root) {
  const tip = $('#tip');
  $$('[data-tip]', root).forEach((el) => {
    el.addEventListener('mousemove', (e) => {
      tip.innerHTML = el.dataset.tip; tip.hidden = false;
      const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8);
      tip.style.left = `${x}px`; tip.style.top = `${e.clientY + 14}px`;
    });
    el.addEventListener('mouseleave', () => { tip.hidden = true; });
  });
}

// ================= maps =================
function mkMap(el, opts = {}) {
  const m = L.map(el, { worldCopyJump: true, minZoom: 2, ...opts }).setView([22, 40], 2);
  const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
  L.tileLayer(`${esri}World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, { attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors', maxZoom: 16 }).addTo(m);
  L.tileLayer(`${esri}World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 16 }).addTo(m);
  setTimeout(() => m.invalidateSize(), 60);
  return m;
}
const pinIcon = (state) => L.divIcon({ className: '', html: `<div class="pin pin-${state}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
const destIcon = () => L.divIcon({ className: '', html: '<div class="pin pin-dest"></div>', iconSize: [14, 14], iconAnchor: [7, 7] });

// ================= QR =================
const activationUrl = (code) => `${location.origin}/#/activate?code=${encodeURIComponent(code)}`;
function qrSvg(text, cell = 4) {
  if (typeof qrcode === 'undefined') return '<div class="empty">QR library unavailable offline</div>';
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}
function showQr(code, id) {
  modal(`Label ${id}`, `<div class="qr-box">${qrSvg(activationUrl(code))}<div style="margin:10px 0 4px"><span class="code-chip">${esc(code)}</span></div>
    <p class="muted small">Scan with the CARGEX app (or any phone camera) to open activation for this label.</p>
    <button class="btn ghost" id="printOne">${ic('printer')} Print label</button></div>`);
  $('#printOne').onclick = () => printLabels([{ id, code }]);
}
function printLabels(list) {
  const w = window.open('', '_blank');
  if (!w) return toast({ title: 'Allow pop-ups to print labels', severity: 'warning' });
  const cards = list.map((d) => `<div class="lbl"><div class="hd"><img src="${location.origin}/logo.svg"><b>CARGEX</b><span>Smart tracking label</span></div>${qrSvg(activationUrl(d.code), 3)}<div class="cd">${esc(d.code)}</div><div class="ft">Scan to activate · ${esc(d.id)}<br>Contains a lithium cell. Return for recycling.</div></div>`).join('');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>CARGEX labels</title><style>
    body{font-family:Inter,Segoe UI,Arial,sans-serif;margin:16px;color:#13233a}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
    .lbl{border:1.5px dashed #9aa9bd;border-radius:12px;padding:12px;text-align:center;break-inside:avoid}
    .hd{display:flex;align-items:center;gap:6px;justify-content:center}.hd img{width:22px}.hd b{letter-spacing:.08em}.hd span{font-size:10px;color:#667}
    svg{width:150px;height:150px}.cd{font-family:Consolas,monospace;font-weight:700;letter-spacing:.06em;font-size:14px}.ft{font-size:9.5px;color:#667;margin-top:4px}
    @media print{.no{display:none}}</style></head><body><p class="no"><button onclick="print()">Print</button> ${list.length} label(s)</p><div class="grid">${cards}</div></body></html>`);
  w.document.close();
}

// ================= auth =================
function logout(expired) {
  if (TOKEN && !expired) fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` } }).catch(() => {});
  TOKEN = null; ME = null; store.set('cgx_token', null);
  if (ES) { ES.close(); ES = null; }
  if (POLL_TIMER) { clearInterval(POLL_TIMER); POLL_TIMER = null; }
  POLL_SEEN = new Set(); POLL_INITIALIZED = false;
  if (VIEW && VIEW.destroy) VIEW.destroy();
  VIEW = null;
  renderLogin();
}

function renderLogin() {
  const accts = [
    ['ops@northwind.demo', 'Arjun Mehta', 'Customer operator · Northwind Freight'],
    ['priya@northwind.demo', 'Priya Sharma', 'Customer admin · Northwind Freight'],
    ['dana@atlas.demo', 'Dana Brooks', 'Customer admin · Atlas Logistics (2nd tenant)'],
    ['viewer@northwind.demo', 'Client Viewer', 'Read-only access · Northwind Freight'],
    ['admin@beacon.demo', 'BEACON Operations', 'Platform admin · inventory & customers'],
  ];
  $('#root').innerHTML = `
  <div class="login">
    <div class="login-art">
      <div class="brand" style="padding:0"><img src="/logo.svg" alt=""><div><b>CARGEX</b><small>by BEACON Technology &amp; Innovation</small></div></div>
      <div class="login-kicker"><span></span> INTELLIGENT CARGO VISIBILITY</div>
      <h1>Disposable intelligent labels that track your cargo automatically.</h1>
      <p>Peel, stick, scan once to activate. Then each label reports its position over GPS and cellular IoT for its whole journey, with no further scans.</p>
      <ul>
        <li>${ic('qr')}<span><b>QR activation</b>: link a label to a shipment in seconds</span></li>
        <li>${ic('pin')}<span><b>Automatic location</b>: GNSS with network fallback, buffered when offline</span></li>
        <li>${ic('battery')}<span><b>~90-day target life</b> using adaptive reporting profiles</span></li>
        <li>${ic('shield')}<span><b>Multi-customer isolation</b>, role-based access and audit trail</span></li>
      </ul>
      <div class="foot">MVP demonstration build · Confidential · Simulated label telemetry</div>
    </div>
    <div class="login-form"><div class="box">
      <div class="login-lock">${ic('shield')}<span>SECURE PORTAL</span></div>
      <h1>Welcome back</h1><p class="muted login-intro">Sign in to continue to your CARGEX workspace.</p>
      <form id="loginForm">
        <label class="f login-field"><span>Email address</span><input name="email" type="email" placeholder="you@company.com" autocomplete="username" required></label>
        <label class="f login-field"><span>Password</span><span class="password-wrap"><input name="password" type="password" placeholder="Enter your password" autocomplete="current-password" required><button class="password-toggle" type="button" aria-label="Show password" aria-pressed="false">Show</button></span></label>
        <button class="btn lg login-submit" type="submit">Sign in <span aria-hidden="true">→</span></button>
        <p id="loginErr" class="login-error" role="alert" aria-live="polite"></p>
      </form>
      <div class="demo-heading"><span>Demo accounts</span><small>Use password <b>demo1234</b></small></div>
      <div class="demo-accts">${accts.map(([e, n, d]) => `<button class="demo-acct" data-e="${e}"><span class="avatar">${n[0]}</span><span class="who"><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>
      <p class="login-note">Selecting an account fills the email only. Enter the password to sign in.</p>
    </div></div>
  </div>`;
  const form = $('#loginForm');
  const submit = $('button[type="submit"]', form);
  const doLogin = async (email, password) => {
    $('#loginErr').textContent = '';
    submit.disabled = true;
    submit.innerHTML = 'Signing in…';
    try {
      const r = await api('/api/auth/login', { body: { email, password } });
      TOKEN = r.token; store.set('cgx_token', TOKEN);
      await boot();
    } catch (e) {
      $('#loginErr').textContent = e.message;
      submit.disabled = false;
      submit.innerHTML = 'Sign in <span aria-hidden="true">→</span>';
    }
  };
  form.onsubmit = (e) => { e.preventDefault(); doLogin(form.email.value, form.password.value); };
  $$('.demo-acct').forEach((b) => { b.onclick = () => { form.email.value = b.dataset.e; form.password.value = ''; $('#loginErr').textContent = ''; }; });
  $('.password-toggle', form).onclick = (e) => {
    const input = form.password;
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    e.currentTarget.textContent = showing ? 'Show' : 'Hide';
    e.currentTarget.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    e.currentTarget.setAttribute('aria-pressed', String(!showing));
  };
}

// ================= shell =================
function navItems() {
  if (isAdmin()) {
    return [
      ['BEACON platform'],
      ['admin', 'Overview', 'shield'],
      ['admin/inventory', 'Label inventory', 'layers'],
      ['admin/orders', 'Label orders', 'clip'],
      ['admin/outbox', 'Notification log', 'mail'],
      ['Tools'],
      ['simulator', 'Device simulator', 'cpu'],
      ['planner', 'Battery planner', 'battery'],
      ['audit', 'Audit log', 'list'],
    ];
  }
  const items = [['Tracking'], ['dashboard', 'Dashboard', 'grid'], ['shipments', 'Shipments', 'box']];
  if (can('operator')) items.push(['activate', 'Activate label', 'qr']);
  items.push(['labels', 'Labels', 'tag'], ['alerts', 'Alerts', 'bell'], ['Tools'], ['planner', 'Battery planner', 'battery']);
  if (can('operator')) items.push(['simulator', 'Device simulator', 'cpu']);
  if (can('org_admin')) items.push(['Account'], ['team', 'Team', 'users'], ['billing', 'Subscription', 'card'], ['settings', 'Alert rules', 'sliders'], ['audit', 'Audit log', 'list']);
  return items;
}

function renderShell() {
  const u = ME.user;
  const avatarInitials = u.name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0] || '').join('').toUpperCase() || 'U';
  const profileOrg = ME.org ? ME.org.name : 'BEACON Technology & Innovation';
  $('#root').innerHTML = `
  <div class="app" id="app">
    <aside class="sidebar" id="sidebarNav">
      <div class="brand"><img src="/logo.svg" alt=""><div><b>CARGEX</b><small>${isAdmin() ? 'BEACON Console' : 'Cargo tracking'}</small></div></div>
      <nav class="nav">${navItems().map((n) => n.length === 1 ? `<div class="nav-group">${n[0]}</div>` : `<a href="#/${n[0]}" data-r="${n[0]}">${ic(n[2])}<span>${n[1]}</span>${n[0] === 'alerts' ? '<span class="count hidden" id="navCount"></span>' : ''}</a>`).join('')}</nav>
      <div class="side-foot">MVP demo build v0.9<br>Telemetry: simulated labels + device API</div>
    </aside>
    <button class="nav-backdrop" id="navBackdrop" type="button" aria-label="Close navigation"></button>
    <div class="main">
      <header class="topbar">
        <button class="menu-btn" id="menuBtn" aria-label="Menu" aria-controls="sidebarNav" aria-expanded="false">${ic('menu')}</button>
        <div class="org-name"><div class="org">${esc(ME.org ? ME.org.name : 'BEACON Technology & Innovation')}</div></div>
        ${ME.org ? `<span class="role">${esc(ME.org.planInfo.name)} plan</span>` : ''}
        <div class="spacer"></div>
        <span class="sim-badge" id="simBadge" title="Demo clock acceleration for simulated labels"></span>
        <span class="live" id="live"><i></i>Live</span>
        ${!isAdmin() ? `<a class="bell" href="#/alerts" title="Alerts">${ic('bell')}<span class="dot hidden" id="bellDot"></span></a>` : ''}
        <div class="user-menu">
          <button class="user-chip" id="profileButton" type="button" aria-label="Open profile for ${esc(u.name)}" aria-haspopup="dialog" aria-controls="profilePopover" aria-expanded="false">
            <span class="avatar" aria-hidden="true">${esc(avatarInitials)}</span>
            <span class="who"><b>${esc(u.name)}</b><br><small>${ROLE_LABEL[u.role]}</small></span>
          </button>
          <section class="profile-popover" id="profilePopover" role="dialog" aria-labelledby="profileName" hidden>
            <div class="profile-popover-head">
              <span class="avatar" aria-hidden="true">${esc(avatarInitials)}</span>
              <div><h2 id="profileName">${esc(u.name)}</h2><span class="role">${esc(ROLE_LABEL[u.role])}</span></div>
            </div>
            <dl class="profile-details">
              <div><dt>Email</dt><dd>${esc(u.email)}</dd></div>
              <div><dt>Role</dt><dd>${esc(ROLE_LABEL[u.role])}</dd></div>
              <div><dt>Organisation</dt><dd>${esc(profileOrg)}</dd></div>
              ${ME.org ? `<div><dt>Plan</dt><dd>${esc(ME.org.planInfo.name)}</dd></div>` : ''}
            </dl>
          </section>
        </div>
        <button class="btn ghost sm" id="logoutBtn" title="Sign out">${ic('logout')}</button>
      </header>
      <main id="view"></main>
    </div>
  </div>`;
  $('#logoutBtn').onclick = () => logout();
  const app = $('#app');
  const menuButton = $('#menuBtn');
  const profileButton = $('#profileButton');
  const profilePopover = $('#profilePopover');
  const setProfileOpen = (open) => {
    profilePopover.hidden = !open;
    profileButton.setAttribute('aria-expanded', String(open));
  };
  profileButton.onclick = () => setProfileOpen(profilePopover.hidden);
  app.addEventListener('click', (event) => {
    if (!profileButton.contains(event.target) && !profilePopover.contains(event.target)) setProfileOpen(false);
  });
  const setNavOpen = (open) => {
    app.classList.toggle('nav-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    if (open) $('.nav a')?.focus();
    else if (menuButton.offsetParent) menuButton.focus();
  };
  menuButton.onclick = () => setNavOpen(!app.classList.contains('nav-open'));
  $('#navBackdrop').onclick = () => setNavOpen(false);
  app.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !profilePopover.hidden) {
      event.preventDefault();
      setProfileOpen(false);
      profileButton.focus();
      return;
    }
    if (event.key === 'Escape' && app.classList.contains('nav-open')) {
      event.preventDefault();
      setNavOpen(false);
    }
  });
  $$('.nav a').forEach((a) => a.addEventListener('click', () => setNavOpen(false)));
  updateSimBadge();
}
function updateSimBadge() {
  const b = $('#simBadge');
  if (!b) return;
  const s = ME.sim;
  b.textContent = s && s.enabled ? `Demo clock ${s.speed}×` : 'Simulation paused';
}
function setUnread(n) {
  UNREAD = Math.max(0, n);
  const t = UNREAD > 99 ? '99+' : String(UNREAD);
  for (const el of [$('#bellDot'), $('#navCount')]) if (el) { el.textContent = t; el.classList.toggle('hidden', !UNREAD); }
}

function connectStream() {
  if (ES) ES.close();
  ES = new EventSource(`/api/stream?token=${encodeURIComponent(TOKEN)}`);
  ES.onopen = () => $('#live') && $('#live').classList.add('on');
  ES.onerror = () => {
    if ($('#live')) $('#live').classList.remove('on');
    if (ES) { ES.close(); ES = null; }
    startPolling();
  };
  ES.onmessage = (e) => {
    const ev = JSON.parse(e.data);
    if (ev.type === 'alert') { setUnread(UNREAD + 1); POLL_SEEN.add(ev.alert.id); toast(ev.alert); }
    if (ev.type === 'sim') { ME.sim = ev.sim; updateSimBadge(); }
    if (ev.type === 'reset') { location.hash = isAdmin() ? '#/admin' : '#/dashboard'; location.reload(); return; }
    if (VIEW && VIEW.onEvent) VIEW.onEvent(ev);
  };
}
async function pollUpdates() {
  try {
    if (isAdmin()) {
      await api('/api/admin/overview');
    } else {
      const alerts = await api('/api/alerts?open=1');
      setUnread(alerts.length);
      if (POLL_INITIALIZED) {
        for (const a of alerts) if (!POLL_SEEN.has(a.id)) toast(a);
      }
      POLL_SEEN = new Set(alerts.map((a) => a.id));
      POLL_INITIALIZED = true;
    }
    if ($('#live')) $('#live').classList.add('on');
    if (VIEW && VIEW.onEvent) VIEW.onEvent({ type: 'refresh' });
  } catch {
    if ($('#live')) $('#live').classList.remove('on');
  }
}
function startPolling() {
  if (POLL_TIMER) return;
  pollUpdates();
  POLL_TIMER = setInterval(pollUpdates, 10000);
}

async function boot() {
  try {
    ME = await api('/api/me');
    META = await api('/api/meta');
  } catch { return renderLogin(); }
  renderShell();
  connectStream();
  if (!isAdmin()) api('/api/alerts?open=1').then((a) => setUnread(a.length)).catch(() => {});
  if (!location.hash || location.hash === '#/' || location.hash === '#') location.hash = isAdmin() ? '#/admin' : '#/dashboard';
  route();
}

// ================= router =================
const ROUTES = [
  [/^dashboard$/, () => viewDashboard()],
  [/^shipments$/, () => viewShipments()],
  [/^shipment\/(.+)$/, (m) => viewShipment(m[1])],
  [/^activate$/, (m, q) => viewActivate(q)],
  [/^labels$/, () => viewLabels()],
  [/^alerts$/, () => viewAlerts()],
  [/^planner$/, () => viewPlanner()],
  [/^simulator$/, () => viewSimulator()],
  [/^team$/, () => viewTeam()],
  [/^billing$/, () => viewBilling()],
  [/^settings$/, () => viewSettings()],
  [/^audit$/, () => viewAudit()],
  [/^admin$/, () => viewAdmin()],
  [/^admin\/inventory$/, () => viewInventory()],
  [/^admin\/orders$/, () => viewOrders()],
  [/^admin\/outbox$/, () => viewOutbox()],
];
async function route() {
  if (!ME) return;
  const raw = location.hash.replace(/^#\/?/, '');
  const [p, qs] = raw.split('?');
  const q = new URLSearchParams(qs || '');
  if (VIEW && VIEW.destroy) VIEW.destroy();
  VIEW = null;
  $('#tip').hidden = true;
  $$('.nav a').forEach((a) => a.classList.toggle('active', p === a.dataset.r || (p.startsWith('shipment/') && a.dataset.r === 'shipments')));
  const v = $('#view');
  v.innerHTML = '<div class="empty">Loading…</div>';
  window.scrollTo(0, 0);
  for (const [re, fn] of ROUTES) {
    const m = p.match(re);
    if (m) {
      try { VIEW = (await fn(m, q)) || null; } catch (e) { v.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`; }
      return;
    }
  }
  location.hash = isAdmin() ? '#/admin' : '#/dashboard';
}
window.addEventListener('hashchange', route);

// ================= shared bits =================
function shipCard(s) {
  const d = s.device || {};
  const pct = s.progress != null ? Math.round(s.progress * 100) : null;
  return `<a class="ship" href="#/shipment/${s.id}">
    <div class="ship-top"><span class="mode-ic">${modeIc(s.mode)}</span><b>${esc(s.reference)}</b>${badge(d.freshness)}</div>
    <div class="route">${esc(s.origin)} → ${esc(s.destination)}</div>
    ${pct != null ? `<div class="progress" title="${pct}% of route"><i style="width:${pct}%"></i></div>` : ''}
    <div class="ship-meta"><span>${d.lastFixAt ? `Fix ${ago(d.lastFixAt)}` : 'No position yet'}</span>${batt(d.battery)}</div></a>`;
}
function alertRow(a, { actions = true } = {}) {
  return `<div class="alert-row ${a.ack ? 'acked' : ''}" data-id="${a.id}">
    <div class="sev sev-${a.severity}">${ic(SEV_IC[a.severity] || 'info')}</div>
    <div class="body"><div class="t">${esc(a.title)} <span class="faint small" style="font-weight:400">· ${a.severity}</span></div><div class="m">${esc(a.message)}</div>
    <div class="small faint">${fmt(a.ts)} · ${ago(a.ts)}${a.ack && a.ackBy ? ` · acknowledged by ${esc(a.ackBy)}` : ''}</div></div>
    <div class="row" style="gap:6px">${a.shipmentId ? `<a class="btn ghost sm" href="#/shipment/${a.shipmentId}">View</a>` : ''}${actions && !a.ack && can('operator') ? `<button class="btn ghost sm" data-ack="${a.id}">Acknowledge</button>` : ''}</div></div>`;
}
function bindAck(root, after) {
  $$('[data-ack]', root).forEach((b) => {
    b.onclick = async () => {
      try { await api(`/api/alerts/${b.dataset.ack}/ack`, { method: 'POST' }); setUnread(UNREAD - 1); after && after(); } catch (e) { fail(e); }
    };
  });
}

// ================= views: dashboard =================
async function viewDashboard() {
  const v = $('#view');
  v.innerHTML = `
    <div class="page-h"><div><h1>Dashboard</h1><p>Live position of every active CARGEX label in your organisation</p></div><div class="spacer"></div>
      ${can('operator') ? `<a class="btn" href="#/activate">${ic('qr')} Activate label</a>` : ''}</div>
    <div class="kpis" id="kpis"></div>
    <div class="grid g-main">
      <div class="card"><div class="card-h"><h2>Fleet map</h2><span class="spacer"></span><span class="small faint">Green: live · Amber: last known · Red: no signal</span></div><div id="map" class="map tall"></div></div>
      <div class="card"><div class="card-h"><h2>Active shipments</h2><span class="spacer"></span><a class="small" href="#/shipments">All shipments</a></div><div id="shipList" class="ship-list"></div></div>
    </div>
    <div class="card" style="margin-top:16px"><div class="card-h"><h2>Recent alerts</h2><span class="spacer"></span><a class="small" href="#/alerts">View all</a></div><div id="alertList"></div></div>`;
  const map = mkMap($('#map'));
  const markers = {};
  let fitted = false;
  let alive = true;
  async function load() {
    if (!alive) return;
    const d = await api('/api/dashboard');
    const k = d.kpis;
    $('#kpis').innerHTML = [
      ['Active shipments', k.active, `${k.completed} completed`],
      ['Reporting live', k.live, `of ${k.active} active labels`],
      ['Open alerts', k.openAlerts, 'need attention'],
      ['Labels ready', k.available, 'unactivated in stock'],
      ['Avg. battery', k.avgBattery != null ? `${k.avgBattery}%` : '—', 'across active labels'],
    ].map(([l, val, s]) => `<div class="card kpi"><div class="label">${l}</div><div class="value">${val}</div><div class="sub">${s}</div></div>`).join('');
    $('#shipList').innerHTML = d.shipments.length ? d.shipments.map(shipCard).join('') : '<div class="empty">No active shipments. Activate a label to start tracking.</div>';
    $('#alertList').innerHTML = d.alerts.length ? d.alerts.map((a) => alertRow(a)).join('') : '<div class="empty">No alerts yet</div>';
    bindAck($('#alertList'), load);
    const seen = new Set();
    const pts = [];
    for (const s of d.shipments) {
      const dv = s.device;
      if (!dv || !dv.last) continue;
      seen.add(s.id);
      const ll = [dv.last.lat, dv.last.lng];
      pts.push(ll);
      const tipHtml = `<b>${esc(s.reference)}</b><br>${esc(FRESH[dv.freshness])} · ${ago(dv.lastFixAt)}<br>±${fmtN(dv.last.acc)} m (${dv.last.src.toUpperCase()}) · ${Math.round(dv.battery)}%`;
      if (!markers[s.id]) {
        markers[s.id] = L.marker(ll, { icon: pinIcon(dv.freshness) }).addTo(map)
          .bindTooltip(esc(s.reference), { permanent: true, direction: 'right', offset: [10, 0], className: 'map-label' })
          .bindPopup(tipHtml).on('dblclick', () => { location.hash = `#/shipment/${s.id}`; });
        markers[s.id].on('click', () => markers[s.id].openPopup());
      } else {
        markers[s.id].setLatLng(ll).setIcon(pinIcon(dv.freshness)).setPopupContent(tipHtml);
      }
      markers[s.id].getPopup().setContent(`${tipHtml}<br><a href="#/shipment/${s.id}">Open shipment →</a>`);
    }
    for (const id of Object.keys(markers)) if (!seen.has(id)) { map.removeLayer(markers[id]); delete markers[id]; }
    if (!fitted && pts.length) { map.fitBounds(pts, { padding: [40, 40], maxZoom: 6 }); fitted = true; }
  }
  await load();
  const refresh = debounce(() => load().catch(() => {}), 700);
  const t = setInterval(refresh, 15000);
  return { destroy() { alive = false; clearInterval(t); map.remove(); }, onEvent(ev) { if (['position', 'alert', 'shipment', 'refresh'].includes(ev.type)) refresh(); } };
}

// ================= views: shipments =================
async function viewShipments() {
  const v = $('#view');
  v.innerHTML = `
    <div class="page-h"><div><h1>Shipments</h1><p>Search and filter every shipment tracked by your labels</p></div><div class="spacer"></div>
      <button class="btn ghost" id="csv">${ic('download')} Export CSV</button>${can('operator') ? `<a class="btn" href="#/activate">${ic('qr')} Activate label</a>` : ''}</div>
    <div class="filters">
      <input id="fq" placeholder="Search reference, label ID, origin…" style="min-width:260px">
      <select id="fs"><option value="">All statuses</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select>
      <select id="fm"><option value="">All modes</option><option value="sea">Sea</option><option value="road">Road</option><option value="air">Air</option></select>
      <label class="small muted row" style="gap:6px">From <input type="date" id="ff" class="inline"></label>
      <label class="small muted row" style="gap:6px">To <input type="date" id="ft" class="inline"></label>
    </div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>Reference</th><th>Label</th><th>Route</th><th>Status</th><th>Location</th><th>Last fix</th><th>Battery</th><th>Activated</th></tr></thead><tbody id="rows"></tbody></table></div></div>`;
  const qs = () => new URLSearchParams({ q: $('#fq').value, status: $('#fs').value, mode: $('#fm').value, from: $('#ff').value, to: $('#ft').value }).toString();
  async function load() {
    const list = await api(`/api/shipments?${qs()}`);
    $('#rows').innerHTML = list.length ? list.map((s) => {
      const d = s.device || {};
      return `<tr class="click" data-id="${s.id}"><td><div class="row" style="gap:8px"><span class="mode-ic">${modeIc(s.mode)}</span><div><b>${esc(s.reference)}</b><div class="small faint">${esc(s.description)}</div></div></div></td>
        <td class="mono">${esc(s.deviceId)}</td><td class="small">${esc(s.origin)}<br><span class="faint">→ ${esc(s.destination)}</span></td>
        <td>${badge(s.status, s.status[0].toUpperCase() + s.status.slice(1))}${s.arrivedAt && s.status !== 'completed' ? ' ' + badge('success', 'Arrived') : ''}</td>
        <td>${s.status === 'completed' ? '<span class="faint">—</span>' : badge(d.freshness)}</td>
        <td class="small num">${d.lastFixAt ? `${ago(d.lastFixAt)}<div class="faint">${fmt(d.lastFixAt)}</div>` : '—'}</td><td>${batt(d.battery)}</td><td class="small">${fmtDate(s.activatedAt)}</td></tr>`;
    }).join('') : '<tr><td colspan="8" class="empty">No shipments match these filters</td></tr>';
    $$('#rows tr[data-id]').forEach((tr) => { tr.onclick = () => { location.hash = `#/shipment/${tr.dataset.id}`; }; });
  }
  const re = debounce(() => load().catch(fail), 250);
  ['#fq', '#fs', '#fm', '#ff', '#ft'].forEach((s) => $(s).addEventListener('input', re));
  $('#csv').onclick = () => download(`/api/shipments.csv?${qs()}`);
  await load();
  const t = setInterval(re, 20000);
  return { destroy() { clearInterval(t); }, onEvent(ev) { if (ev.type === 'shipment' || ev.type === 'refresh') re(); } };
}

// ================= views: shipment detail =================
async function viewShipment(id) {
  const v = $('#view');
  let data = await api(`/api/shipments/${id}`);
  const s0 = data.shipment;
  v.innerHTML = `
    <div class="page-h"><div><div class="small"><a href="#/shipments">← Shipments</a></div>
      <h1 class="row" style="gap:10px"><span class="mode-ic">${modeIc(s0.mode)}</span>${esc(s0.reference)} <span id="hBadges"></span></h1>
      <p>${esc(s0.description || 'No description')}</p></div><div class="spacer"></div><div class="row" id="actions"></div></div>
    <div class="grid g-3" id="cards" style="margin-bottom:16px"></div>
    <div class="card"><div class="card-h"><h2>Route &amp; location history</h2><span class="spacer"></span><span class="small faint" id="ptCount"></span></div><div id="map" class="map tall"></div></div>
    <div class="grid g-2" style="margin-top:16px">
      <div class="card"><div class="card-h"><h2>Position timeline</h2><span class="spacer"></span><button class="btn ghost sm" id="csv">${ic('download')} CSV</button></div>
        <div class="table-wrap" style="max-height:460px;overflow-y:auto"><table><thead><tr><th>Fix time</th><th>Position</th><th>Accuracy</th><th>Delivery</th><th>Batt.</th></tr></thead><tbody id="tl"></tbody></table></div></div>
      <div class="card"><div class="card-h"><h2>Shipment alerts</h2></div><div id="salerts" style="max-height:500px;overflow-y:auto"></div></div>
    </div>`;
  const map = mkMap($('#map'));
  const layer = L.layerGroup().addTo(map);
  const legend = L.control({ position: 'bottomleft' });
  legend.onAdd = () => Object.assign(L.DomUtil.create('div', 'map-legend'), { innerHTML: '<div><i style="background:#0a9fd8"></i>GPS fix</div><div><i style="background:#e08a00"></i>Network (cell) fix</div><div><i style="background:#fff;border:2px solid #0a9fd8;width:9px;height:9px"></i>Buffered, uploaded later</div><div><i class="ln"></i>Planned lane</div>' });
  legend.addTo(map);
  let fitted = false;

  function draw() {
    const s = data.shipment;
    const d = s.device;
    const ps = data.positions;
    const last = ps[ps.length - 1];
    $('#hBadges').innerHTML = `${badge(s.status, s.status[0].toUpperCase() + s.status.slice(1))} ${s.status !== 'completed' ? badge(d.freshness) : ''} ${s.arrivedAt ? badge('success', 'Arrived') : ''}`;
    $('#actions').innerHTML = s.status === 'completed' || !can('operator') ? `<button class="btn ghost" id="csv2">${ic('download')} Export</button>` : `
      <select id="prof" class="inline" title="Reporting profile (sent to label at next check-in)">${Object.entries(META.profiles).map(([k, p]) => `<option value="${k}" ${k === d.profile ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select>
      ${s.status === 'paused' ? '<button class="btn ghost" data-act="resume">Resume</button>' : '<button class="btn ghost" data-act="pause">Pause</button>'}
      <button class="btn" data-act="complete">${ic('check')} Complete shipment</button>`;
    const freshTxt = d.freshness === 'live' ? 'Fresh position' : 'Last known position';
    $('#cards').innerHTML = `
      <div class="card"><div class="card-h"><h3>Journey</h3></div><div class="card-b">
        <dl class="dl"><dt>Origin</dt><dd>${esc(s.origin || '—')}</dd><dt>Destination</dt><dd>${esc(s.destination || '—')}</dd>
        <dt>Activated</dt><dd>${fmt(s.activatedAt)}<div class="small faint">by ${esc(s.activatedBy)}</div></dd>
        <dt>${s.completedAt ? 'Completed' : 'Arrived'}</dt><dd>${s.completedAt ? fmt(s.completedAt) : s.arrivedAt ? fmt(s.arrivedAt) : '<span class="faint">In transit</span>'}</dd></dl>
        ${s.progress != null ? `<div class="meter" style="margin-top:14px"><i style="width:${Math.round(s.progress * 100)}%"></i></div><div class="small faint">${Math.round(s.progress * 100)}% of planned route</div>` : ''}
      </div></div>
      <div class="card"><div class="card-h"><h3>${freshTxt}</h3>${s.status !== 'completed' ? `<span class="spacer"></span>${badge(d.freshness)}` : ''}</div><div class="card-b">
        ${last ? `<dl class="dl"><dt>Coordinates</dt><dd class="mono">${last.lat.toFixed(5)}, ${last.lng.toFixed(5)}</dd>
        <dt>Fix time</dt><dd>${fmt(last.ts)} <div class="small faint">${ago(last.ts)}</div></dd>
        <dt>Accuracy</dt><dd>±${fmtN(last.acc)} m · ${last.src === 'gps' ? 'GNSS' : 'Cell network'}</dd>
        <dt>Received</dt><dd>${fmt(last.rx)}${last.buf ? ' <span class="badge b-warning nodot">buffered</span>' : ''}</dd>
        <dt>Temperature</dt><dd>${last.temp != null ? `${last.temp} °C` : '—'}</dd></dl>` : '<div class="empty">Awaiting first position from label</div>'}
      </div></div>
      <div class="card"><div class="card-h"><h3>Label</h3><span class="spacer"></span><span class="mono">${esc(d.id)}</span></div><div class="card-b">
        <dl class="dl"><dt>Battery</dt><dd>${batt(d.battery)}</dd><dt>Reporting profile</dt><dd>${esc(d.profileLabel)}</dd>
        <dt>Hardware</dt><dd class="small">${esc(d.hw)}</dd><dt>Firmware</dt><dd>${esc(d.fw)}</dd><dt>ICCID</dt><dd class="mono small">${esc(d.iccid)}</dd>
        <dt>Last uplink</dt><dd>${d.lastRxAt ? ago(d.lastRxAt) : '—'}</dd></dl>
      </div></div>`;
    $('#ptCount').textContent = `${ps.length} positions · ${ps.filter((p) => p.buf).length} buffered`;

    // timeline
    const rows = ps.slice(-250).reverse();
    $('#tl').innerHTML = rows.length ? rows.map((p) => `<tr><td class="small num">${fmt(p.ts)}</td><td class="mono small">${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}</td>
      <td class="small">±${fmtN(p.acc)} m <span class="faint">${p.src === 'gps' ? 'GNSS' : 'Cell'}</span></td>
      <td class="small">${p.buf ? `<span class="badge b-warning nodot">Buffered +${dur(p.rx - p.ts)}</span>` : '<span class="faint">Real-time</span>'}</td><td class="small num">${p.bat != null ? Math.round(p.bat) + '%' : '—'}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">No positions yet</td></tr>';

    $('#salerts').innerHTML = data.alerts.length ? data.alerts.map((a) => alertRow(a)).join('') : '<div class="empty">No alerts</div>';
    bindAck($('#salerts'), reload);

    // map
    layer.clearLayers();
    if (data.lane) L.polyline(data.lane.points, { color: '#8392a7', weight: 2, dashArray: '6 6', opacity: 0.8 }).addTo(layer);
    if (s.destLat != null) L.marker([s.destLat, s.destLng], { icon: destIcon() }).bindTooltip(`Destination: ${esc(s.destination)}`).addTo(layer);
    const thin = ps.length > 1500 ? ps.filter((_, i) => i % Math.ceil(ps.length / 1500) === 0 || i === ps.length - 1) : ps;
    if (thin.length > 1) L.polyline(thin.map((p) => [p.lat, p.lng]), { color: '#0a9fd8', weight: 2.5, opacity: 0.85 }).addTo(layer);
    for (const p of thin) {
      const col = p.src === 'gps' ? '#0a9fd8' : '#e08a00';
      L.circleMarker([p.lat, p.lng], { radius: 4, color: p.buf ? col : '#fff', weight: p.buf ? 2 : 1.5, fillColor: p.buf ? '#fff' : col, fillOpacity: 1 })
        .bindTooltip(`${fmt(p.ts)}<br>±${fmtN(p.acc)} m · ${p.src === 'gps' ? 'GNSS' : 'Cell'}${p.buf ? `<br>Buffered, delivered ${fmt(p.rx)}` : ''}`).addTo(layer);
    }
    if (last) {
      L.circle([last.lat, last.lng], { radius: last.acc, color: '#0a9fd8', weight: 1, fillOpacity: 0.08 }).addTo(layer);
      L.marker([last.lat, last.lng], { icon: pinIcon(s.status === 'completed' ? 'awaiting' : d.freshness), zIndexOffset: 1000 })
        .bindTooltip(`${freshTxt} · ${ago(last.ts)}`, { permanent: true, direction: 'right', offset: [10, 0], className: 'map-label' }).addTo(layer);
    }
    if (!fitted) {
      const b = [...(data.lane ? data.lane.points : []), ...ps.map((p) => [p.lat, p.lng])];
      if (b.length) map.fitBounds(b, { padding: [30, 30], maxZoom: 9 });
      fitted = true;
    }

    // actions
    const csv = () => download(`/api/shipments/${s.id}/positions.csv`);
    $('#csv').onclick = csv;
    if ($('#csv2')) $('#csv2').onclick = csv;
    if ($('#prof')) $('#prof').onchange = async (e) => {
      try { data.shipment = await api(`/api/shipments/${s.id}/profile`, { body: { profile: e.target.value } }); ok('Reporting profile updated', 'Queued for the label’s next check-in'); reload(); } catch (er) { fail(er); }
    };
    $$('[data-act]').forEach((b) => {
      b.onclick = async () => {
        const act = b.dataset.act;
        if (act === 'complete' && !(await confirmBox('Complete shipment?', `This ends tracking for <b>${esc(s.reference)}</b> and retires label <b>${esc(d.id)}</b> for end-of-life collection. Disposable labels cannot be re-activated.`, 'Complete & retire label', true))) return;
        try { await api(`/api/shipments/${s.id}/${act}`, { method: 'POST' }); ok(act === 'complete' ? 'Shipment completed' : act === 'pause' ? 'Tracking paused' : 'Tracking resumed'); reload(); } catch (er) { fail(er); }
      };
    });
  }
  async function reload() { data = await api(`/api/shipments/${id}`); draw(); }
  draw();
  const re = debounce(() => reload().catch(() => {}), 600);
  const t = setInterval(re, 20000);
  return {
    destroy() { clearInterval(t); map.remove(); },
    onEvent(ev) { if (ev.type === 'refresh' || (ev.type === 'position' && ev.shipmentId === id) || (ev.type === 'alert' && ev.alert.shipmentId === id) || (ev.type === 'shipment' && ev.shipmentId === id)) re(); },
  };
}

// ================= views: activation =================
function estLifeDays(profileKey, movingShare = 0.4) {
  const b = META.battery;
  const p = META.profiles[profileKey];
  const perDay = movingShare * (1440 / p.moving) + (1 - movingShare) * (1440 / p.stationary) + (p.moving !== p.stationary ? 2 : 0);
  return (b.capacityMah * 0.8) / (perDay * b.mahPerReport + b.sleepMahPerDay);
}
async function viewActivate(q) {
  if (!can('operator')) throw new Error('Activating labels requires the operator role.');
  const v = $('#view');
  let scanner = null;
  v.innerHTML = `
    <div class="page-h"><div><h1>Activate a label</h1><p>Scan the QR code on a CARGEX label to link it to a shipment. Location reporting then starts automatically.</p></div></div>
    <div class="steps"><div class="step on" id="st1"><b>1</b>Scan label</div><div class="step" id="st2"><b>2</b>Shipment details</div><div class="step" id="st3"><b>3</b>Tracking live</div></div>
    <div class="grid g-2">
      <div class="card"><div class="card-h"><h2>Scan or enter label code</h2></div><div class="card-b">
        <div class="scan-hero" id="scanHero">
          <div style="color:var(--accent)">${ic('qr').replace('class="i ', 'class="i " style="width:46px;height:46px" ')}</div>
          <p class="muted" style="margin:8px 0 14px">Use your camera, upload a photo of the label, or type the code printed under the QR.</p>
          <div class="row" style="justify-content:center"><button class="btn" id="cam">${ic('camera')} Scan with camera</button>
          <label class="btn ghost" style="margin:0">${ic('upload')} Upload photo<input type="file" accept="image/*" id="file" hidden></label></div>
        </div>
        <div id="reader" style="margin:12px auto 0"></div>
        <form id="manual" class="row" style="margin-top:16px;flex-wrap:nowrap"><input id="code" placeholder="CGX-XXXXXX-XXXX" class="mono" style="text-transform:uppercase"><button class="btn ghost">Look up</button></form>
        <p class="small faint" style="margin-bottom:0">Need a label to try? Open <a href="#/labels">Labels</a> and click <b>QR</b> on any “Ready to activate” label.</p>
      </div></div>
      <div class="card" id="detail"><div class="card-h"><h2>Shipment details</h2></div><div class="card-b"><div class="empty">Scan a label to continue</div></div></div>
    </div>`;
  const stopCam = async () => { if (scanner) { try { await scanner.stop(); } catch { /* */ } try { scanner.clear(); } catch { /* */ } scanner = null; } };
  async function lookup(text) {
    await stopCam();
    try {
      const r = await api('/api/activation/lookup', { body: { code: text } });
      $('#code').value = (String(text).toUpperCase().match(/CGX-[A-Z0-9]{6}-[A-Z0-9]{4}/) || [text])[0];
      showForm(r, $('#code').value);
    } catch (e) { fail(e); }
  }
  $('#manual').onsubmit = (e) => { e.preventDefault(); lookup($('#code').value.trim()); };
  $('#cam').onclick = async () => {
    if (typeof Html5Qrcode === 'undefined') return toast({ title: 'Scanner unavailable', message: 'QR scanner library failed to load (offline?). Enter the code manually.', severity: 'warning' });
    await stopCam();
    scanner = new Html5Qrcode('reader');
    try { await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, (txt) => lookup(txt)); }
    catch (e) { toast({ title: 'Camera not available', message: 'Allow camera access, or upload a photo / type the code.', severity: 'warning' }); await stopCam(); }
  };
  $('#file').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (typeof Html5Qrcode === 'undefined') return toast({ title: 'Scanner unavailable', severity: 'warning' });
    await stopCam();
    const tmp = new Html5Qrcode('reader');
    try { const txt = await tmp.scanFile(f, false); lookup(txt); } catch { toast({ title: 'No QR code found in that image', severity: 'warning' }); }
    try { tmp.clear(); } catch { /* */ }
  };

  function showForm(r, code) {
    const d = r.device;
    const box = $('#detail');
    if (!r.ready) {
      box.innerHTML = `<div class="card-h"><h2>Label ${esc(d.id)}</h2></div><div class="card-b"><div class="notice warn">${ic('alert')}<div>This label is <b>${esc(FRESH[d.status] || d.status)}</b> and cannot be activated again. Disposable labels are single-use.${r.shipment ? ` It is linked to <a href="#/shipment/${r.shipment.id}">${esc(r.shipment.reference)}</a>.` : ''}</div></div></div>`;
      return;
    }
    $('#st1').className = 'step done'; $('#st2').className = 'step on';
    box.innerHTML = `<div class="card-h"><h2>Label ${esc(d.id)}</h2><span class="spacer"></span>${badge('allocated')}</div><div class="card-b">
      <div class="row small muted" style="margin-bottom:16px;gap:18px"><span>${batt(d.battery)}</span><span>${esc(d.hw)}</span><span>FW ${esc(d.fw)}</span></div>
      <form id="actForm">
        <label class="f"><span>Shipment reference *</span><input name="reference" required placeholder="e.g. NWF-24010 or BL / AWB number" maxlength="60"></label>
        <label class="f"><span>Description <small>(optional)</small></span><input name="description" placeholder="e.g. 40' HC · machine parts" maxlength="200"></label>
        <label class="f"><span>Demo journey <small>(simulated label movement for this demo)</small></span>
          <select name="laneId"><option value="">None: wait for real device telemetry</option>${META.lanes.map((l) => `<option value="${l.id}">${esc(l.name)} · ${l.mode} · ${fmtN(l.km)} km</option>`).join('')}</select></label>
        <div class="grid g-2" style="gap:12px"><label class="f"><span>Origin</span><input name="origin"></label><label class="f"><span>Destination</span><input name="destination"></label></div>
        <div class="f" style="margin-bottom:6px;font-weight:500">Reporting profile</div>
        <div class="profile-opts">${Object.entries(META.profiles).map(([k, p]) => {
          const life = estLifeDays(k);
          return `<label class="popt ${k === 'adaptive' ? 'on' : ''}"><input type="radio" name="profile" value="${k}" ${k === 'adaptive' ? 'checked' : ''}><b>${esc(p.label)}</b><div class="life">Est. ${Math.round(life)} days ${life >= 90 ? '<span class="pass">✓ meets 90-day target</span>' : '<span class="fail">✗ below 90 days</span>'}</div></label>`;
        }).join('')}</div>
        <button class="btn lg" style="width:100%">${ic('check')} Activate &amp; start tracking</button>
      </form></div>`;
    const f = $('#actForm');
    f.laneId.onchange = () => { const l = META.lanes.find((x) => x.id === f.laneId.value); if (l) { f.origin.value = l.origin; f.destination.value = l.dest; } };
    $$('.popt', f).forEach((el) => el.querySelector('input').addEventListener('change', () => { $$('.popt', f).forEach((x) => x.classList.toggle('on', x.querySelector('input').checked)); }));
    f.onsubmit = async (e) => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(f));
      body.code = code;
      try {
        const s = await api('/api/activation/activate', { body });
        $('#st2').className = 'step done'; $('#st3').className = 'step on';
        ok('Label activated', `${s.reference} is now tracking automatically`);
        setTimeout(() => { location.hash = `#/shipment/${s.id}`; }, 600);
      } catch (er) { fail(er); }
    };
    f.reference.focus();
  }
  if (q.get('code')) lookup(q.get('code'));
  return { destroy: stopCam };
}

// ================= views: labels =================
async function viewLabels() {
  const v = $('#view');
  const list = await api('/api/devices');
  let filter = 'allocated';
  const counts = (s) => list.filter((d) => !s || d.status === s).length;
  v.innerHTML = `
    <div class="page-h"><div><h1>Labels</h1><p>Your organisation’s CARGEX label inventory and lifecycle</p></div><div class="spacer"></div>
    ${can('operator') ? `<button class="btn ghost" id="printAll">${ic('printer')} Print unactivated QR sheet</button>` : ''}${can('org_admin') ? `<a class="btn" href="#/billing">${ic('plus')} Order labels</a>` : ''}</div>
    <div class="filters"><div class="seg" id="seg">${[['allocated', 'Ready to activate'], ['active', 'Active'], ['paused', 'Paused'], ['completed', 'Completed / retired'], ['', 'All']].map(([k, l]) => `<button data-f="${k}" class="${k === filter ? 'on' : ''}">${l} (${counts(k)})</button>`).join('')}</div></div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>Label ID</th><th>Status</th><th>Shipment</th><th>Battery</th><th>Profile</th><th>Batch</th><th>Activated</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></div>`;
  function draw() {
    const rows = list.filter((d) => !filter || d.status === filter);
    $('#rows').innerHTML = rows.length ? rows.map((d) => `<tr><td class="mono"><b>${esc(d.id)}</b></td><td>${badge(d.status === 'allocated' ? 'allocated' : d.status)}</td>
      <td>${d.shipmentRef ? `<a href="#/shipment/${d.shipmentId}">${esc(d.shipmentRef)}</a>` : '<span class="faint">—</span>'}</td><td>${batt(d.battery)}</td>
      <td class="small">${esc(d.status === 'allocated' ? '—' : d.profileLabel)}</td><td class="small mono">${esc(d.batch)}</td><td class="small">${fmtDate(d.activatedAt)}</td>
      <td style="text-align:right">${d.code ? `<button class="btn ghost sm" data-qr="${esc(d.code)}" data-id="${esc(d.id)}">${ic('qr')} QR</button> <a class="btn sm" href="#/activate?code=${encodeURIComponent(d.code)}">Activate</a>` : ''}</td></tr>`).join('') : '<tr><td colspan="8" class="empty">No labels in this state</td></tr>';
    $$('[data-qr]').forEach((b) => { b.onclick = () => showQr(b.dataset.qr, b.dataset.id); });
  }
  $$('#seg button').forEach((b) => { b.onclick = () => { filter = b.dataset.f; $$('#seg button').forEach((x) => x.classList.toggle('on', x === b)); draw(); }; });
  if ($('#printAll')) $('#printAll').onclick = () => { const l = list.filter((d) => d.code); l.length ? printLabels(l.map((d) => ({ id: d.id, code: d.code }))) : toast({ title: 'No unactivated labels', severity: 'warning' }); };
  draw();
}

// ================= views: alerts =================
async function viewAlerts() {
  const v = $('#view');
  let onlyOpen = true;
  v.innerHTML = `
    <div class="page-h"><div><h1>Alerts</h1><p>Events raised by your labels: activation, movement, battery, reporting gaps and arrival</p></div><div class="spacer"></div>
      ${can('org_admin') ? `<a class="btn ghost" href="#/settings">${ic('sliders')} Alert rules</a>` : ''}${can('operator') ? '<button class="btn" id="ackAll">Acknowledge all</button>' : ''}</div>
    <div class="filters"><div class="seg" id="seg"><button class="on" data-o="1">Open</button><button data-o="0">All</button></div>
      <select id="type"><option value="">All types</option>${Object.entries(META.alertTypes).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></div>
    <div class="card" id="list"></div>`;
  async function load() {
    const list = await api(`/api/alerts?open=${onlyOpen ? 1 : 0}&type=${$('#type').value}`);
    $('#list').innerHTML = list.length ? list.map((a) => alertRow(a)).join('') : `<div class="empty">${onlyOpen ? 'No open alerts. All clear.' : 'No alerts'}</div>`;
    bindAck($('#list'), load);
  }
  $$('#seg button').forEach((b) => { b.onclick = () => { onlyOpen = b.dataset.o === '1'; $$('#seg button').forEach((x) => x.classList.toggle('on', x === b)); load(); }; });
  $('#type').onchange = load;
  if ($('#ackAll')) $('#ackAll').onclick = async () => { try { const r = await api('/api/alerts/ack-all', { method: 'POST' }); setUnread(0); ok(`${r.acknowledged} alerts acknowledged`); load(); } catch (e) { fail(e); } };
  await load();
  const re = debounce(() => load().catch(() => {}), 500);
  return { onEvent(ev) { if (ev.type === 'alert' || ev.type === 'refresh') re(); } };
}

// ================= views: planner =================
async function viewPlanner() {
  const v = $('#view');
  const D = { cap: 650, usable: 80, gnssS: 25, gnssMa: 20, txMah: 0.12, sleepUa: 8, moving: 40, adMove: 60, adStat: 360, events: 2, payload: 160, simFee: 0.18, perMb: 0.35 };
  const field = (k, label, unit, step = 1) => `<label class="f"><span>${label} <small>${unit}</small></span><input type="number" step="${step}" data-k="${k}" value="${D[k]}"></label>`;
  v.innerHTML = `
    <div class="page-h"><div><h1>Battery &amp; reporting planner</h1><p>Compare reporting strategies against the ~90-day operating-life target. Inputs are engineering assumptions to be validated in Phase 3 field tests.</p></div></div>
    <div class="grid" style="grid-template-columns:minmax(0,340px) minmax(0,1fr)" id="plGrid">
      <div class="card"><div class="card-h"><h2>Assumptions</h2></div><div class="card-b" id="inputs">
        <h3 style="margin-bottom:10px">Battery</h3>${field('cap', 'Cell capacity', 'mAh')}${field('usable', 'Usable after temperature &amp; ageing derating', '%')}
        <h3 style="margin:6px 0 10px">Energy per report</h3>${field('gnssS', 'GNSS time-to-fix', 's')}${field('gnssMa', 'GNSS current', 'mA')}${field('txMah', 'LTE-M / NB-IoT uplink energy', 'mAh', 0.01)}${field('sleepUa', 'Sleep current (PSM)', 'µA')}
        <h3 style="margin:6px 0 10px">Movement profile</h3>${field('moving', 'Share of time moving', '%')}${field('adMove', 'Adaptive: interval while moving', 'min')}${field('adStat', 'Adaptive: interval when stationary', 'min')}${field('events', 'Event reports (motion start/stop)', 'per day')}
        <h3 style="margin:6px 0 10px">Connectivity</h3>${field('payload', 'Bytes per report incl. protocol overhead', 'B')}${field('simFee', 'SIM / eSIM fee', '$ per month', 0.01)}${field('perMb', 'Data rate', '$ per MB', 0.01)}
      </div></div>
      <div class="stack">
        <div class="card"><div class="card-h"><h2>Estimated operating life by strategy</h2></div><div class="card-b"><div id="chart" class="bars"></div>
          <p class="small faint" style="margin:6px 0 0">Bars show estimated days of operation; dashed line marks the 90-day target. Hover a bar for the breakdown.</p></div></div>
        <div class="card"><div class="table-wrap"><table><thead><tr><th>Strategy</th><th>Reports / day</th><th>mAh / day</th><th>Est. life</th><th>90-day target</th><th>Data (90 d)</th><th>Connectivity (90 d)</th></tr></thead><tbody id="tbl"></tbody></table></div></div>
        <div class="notice">${ic('info')}<div><b>Recommendation for MVP:</b> adaptive reporting (hourly while moving, 6-hourly when stationary, plus motion events) gives useful visibility while keeping a healthy margin over 90 days. Fixed 1-hour reporting needs a larger cell to reach 90 days. Figures exclude self-discharge and cold-chain extremes; validate with representative movement profiles before making commercial claims.</div></div>
      </div>
    </div>`;
  if (innerWidth < 900) $('#plGrid').style.gridTemplateColumns = '1fr';
  function calc() {
    const x = { ...D };
    $$('#inputs input').forEach((i) => { x[i.dataset.k] = Math.max(0, parseFloat(i.value) || 0); });
    const perReport = (x.gnssS * x.gnssMa) / 3600 + x.txMah;
    const sleep = (x.sleepUa * 24) / 1000;
    const usable = (x.cap * x.usable) / 100;
    const m = x.moving / 100;
    const strategies = [
      ['Fixed: every 1 h', 24],
      ['Fixed: every 3 h', 8],
      ['Adaptive (recommended)', m * (1440 / Math.max(1, x.adMove)) + (1 - m) * (1440 / Math.max(1, x.adStat)) + x.events],
      ['High frequency (15 min moving)', m * 96 + (1 - m) * 12 + x.events],
    ].map(([name, rpd]) => {
      const mah = rpd * perReport + sleep;
      const life = mah > 0 ? usable / mah : 0;
      const mb = (rpd * 90 * x.payload) / 1e6;
      return { name, rpd, mah, life, mb, cost: x.simFee * 3 + mb * x.perMb };
    });
    const maxV = Math.max(120, ...strategies.map((s) => s.life)) * 1.08;
    const pct = (val) => `${Math.min(100, (val / maxV) * 100)}%`;
    $('#chart').innerHTML = `<div style="position:relative">${strategies.map((s) => `<div class="bar-row"><div class="name">${esc(s.name)}</div><div class="bar-track"><div class="bar" style="width:${pct(s.life)}" data-tip="<b>${esc(s.name)}</b><br>${s.rpd.toFixed(1)} reports/day · ${s.mah.toFixed(2)} mAh/day<br>Estimated life: <b>${Math.round(s.life)} days</b><br>${s.life >= 90 ? '✓ Meets' : '✗ Misses'} 90-day target"></div><span class="bar-val">${Math.round(s.life)} d</span></div></div>`).join('')}
      <div class="axis-base" style="left:202px"></div>
      <div class="target" style="left:calc(202px + (100% - 202px) * ${90 / maxV})"><span>90-day target</span></div></div>`;
    if (innerWidth < 900) { $$('.axis-base,.target', $('#chart')).forEach((el) => { el.style.left = el.classList.contains('target') ? `calc(132px + (100% - 132px) * ${90 / maxV})` : '132px'; }); }
    bindTips($('#chart'));
    $('#tbl').innerHTML = strategies.map((s) => `<tr><td><b>${esc(s.name)}</b></td><td class="num">${s.rpd.toFixed(1)}</td><td class="num">${s.mah.toFixed(2)}</td><td class="num"><b>${Math.round(s.life)} days</b></td>
      <td>${s.life >= 90 ? `<span class="pass">${ic('check')} Meets</span>` : `<span class="fail">${ic('x')} Misses</span>`}</td><td class="num">${s.mb.toFixed(2)} MB</td><td class="num">$${s.cost.toFixed(2)}</td></tr>`).join('');
  }
  $$('#inputs input').forEach((i) => i.addEventListener('input', calc));
  calc();
}

// ================= views: simulator =================
async function viewSimulator() {
  const v = $('#view');
  v.innerHTML = `
    <div class="page-h"><div><h1>Device simulator</h1><p>Demo console standing in for physical labels: simulated journeys, coverage loss and the device telemetry API.</p></div></div>
    <div class="notice" style="margin-bottom:16px">${ic('info')}<div>Simulated labels move along real trade lanes, take GNSS or cell fixes on their reporting profile, <b>buffer positions while out of coverage</b> (open ocean, dead zones) and <b>stay silent in flight</b>. They upload through the same ingestion pipeline a physical label uses. The demo clock is accelerated${ME.sim ? ` (<b>${ME.sim.speed}×</b>)` : ''}.</div></div>
    <div class="card"><div class="card-h"><h2>Active labels</h2></div><div class="table-wrap"><table><thead><tr><th>Label</th><th>${isAdmin() ? 'Customer' : 'Shipment'}</th><th>Simulated lane</th><th>Progress</th><th>Device state</th><th>On-device buffer</th><th>Battery</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></div>
    <div class="grid g-2" style="margin-top:16px">
      <div class="card"><div class="card-h"><h2>Send a manual position</h2></div><div class="card-b">
        <p class="small muted" style="margin-top:0">Pick an active label, then click the map to post a GNSS fix as if the label reported from there.</p>
        <select id="manDev" style="margin-bottom:10px"></select><div id="manMap" class="map full" style="height:300px"></div></div></div>
      <div class="card"><div class="card-h"><h2>Device → platform API</h2></div><div class="card-b">
        <p class="small muted" style="margin-top:0">A physical label (or OEM tracker firmware) posts batches of fixes. Buffered fixes are sent with their original timestamp; the response carries downlink configuration.</p>
        <pre class="code" id="curl"></pre></div></div>
    </div>`;
  let list = [];
  const manMap = mkMap($('#manMap'));
  manMap.on('click', async (e) => {
    const id = $('#manDev').value;
    if (!id) return toast({ title: 'Choose a label first', severity: 'warning' });
    try { await api(`/api/demo/devices/${id}/fix`, { body: { lat: e.latlng.lat, lng: e.latlng.lng, acc: 10 } }); L.circleMarker(e.latlng, { radius: 6, color: '#fff', fillColor: '#0a9fd8', fillOpacity: 1, weight: 2 }).addTo(manMap); ok('Position sent', `${id} @ ${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)}`); } catch (er) { fail(er); }
  });
  async function load() {
    const r = await api('/api/demo/devices');
    list = r.devices;
    $('#rows').innerHTML = list.length ? list.map((x) => {
      const d = x.device, s = x.sim;
      return `<tr><td class="mono"><b>${esc(d.id)}</b></td><td>${isAdmin() ? esc(x.orgName) : x.shipmentId ? `<a href="#/shipment/${x.shipmentId}">${esc(x.shipmentRef)}</a>` : '—'}</td>
        <td class="small">${s ? `${esc(s.lane)}` : '<span class="faint">Real device / manual</span>'}</td>
        <td class="small num" style="min-width:120px">${s ? `<div class="meter"><i style="width:${Math.round(s.progress * 100)}%"></i></div>${fmtN(s.km)} / ${fmtN(s.totalKm)} km` : '—'}</td>
        <td>${d.status === 'paused' ? badge('paused') : s ? badge(s.forcedOffline ? 'buffering' : s.state, s.forcedOffline ? 'Forced offline' : { online: 'Online', buffering: 'No coverage · buffering', flight: 'Flight mode', arrived: 'At destination', depleted: 'Battery depleted' }[s.state] || s.state) : badge(d.freshness)}</td>
        <td class="num">${s ? `${s.buffered} fixes` : '—'}</td><td>${batt(d.battery)}</td>
        <td style="text-align:right;white-space:nowrap">${s && !isAdmin() ? `<button class="btn ghost sm" data-cov="${d.id}" data-off="${s.forcedOffline ? 0 : 1}">${ic(s.forcedOffline ? 'wifi' : 'wifiOff')} ${s.forcedOffline ? 'Restore coverage' : 'Cut coverage'}</button> <button class="btn ghost sm" data-ping="${d.id}">Report now</button>` : ''}</td></tr>`;
    }).join('') : '<tr><td colspan="8" class="empty">No active labels</td></tr>';
    $$('[data-cov]').forEach((b) => { b.onclick = async () => { try { await api(`/api/demo/devices/${b.dataset.cov}/coverage`, { body: { offline: b.dataset.off === '1' } }); ok(b.dataset.off === '1' ? 'Coverage cut: label is buffering' : 'Coverage restored: buffered fixes will upload'); load(); } catch (e) { fail(e); } }; });
    $$('[data-ping]').forEach((b) => { b.onclick = async () => { try { await api(`/api/demo/devices/${b.dataset.ping}/ping`, { method: 'POST' }); ok('Report requested'); } catch (e) { fail(e); } }; });
    const sel = $('#manDev');
    const cur = sel.value;
    sel.innerHTML = `<option value="">Choose label…</option>${list.filter((x) => x.device.status === 'active').map((x) => `<option value="${x.device.id}">${x.device.id}${x.shipmentRef ? ` · ${esc(x.shipmentRef)}` : ''}${x.sim ? '' : ' (no simulation)'}</option>`).join('')}`;
    sel.value = cur;
    const ex = list.find((x) => x.device.id === sel.value) || list.find((x) => x.device.secret);
    $('#curl').textContent = ex && ex.device.secret ? `curl -X POST ${location.origin}/api/v1/telemetry \\
  -H "Authorization: Device ${ex.device.id}:${ex.device.secret}" \\
  -H "Content-Type: application/json" \\
  -d '{"fixes":[{"ts":${Date.now()},"lat":25.20,"lng":55.27,
        "acc":12,"src":"gps","bat":96.5,"temp":24.1,"mv":true}]}'

# → {"accepted":1,"buffered":0,"config":{"state":"active",
#     "profile":"${ex.device.profile}","movingIntervalMin":60,"stationaryIntervalMin":360}}` : 'Device credentials are visible to customer operators only.';
  }
  $('#manDev').onchange = load;
  await load();
  const re = debounce(() => load().catch(() => {}), 1200);
  const t = setInterval(re, 5000);
  return { destroy() { clearInterval(t); manMap.remove(); }, onEvent(ev) { if (ev.type === 'position' || ev.type === 'shipment' || ev.type === 'refresh') re(); } };
}

// ================= views: team =================
async function viewTeam() {
  const v = $('#view');
  async function load() {
    const [users, sub] = await Promise.all([api('/api/users'), api('/api/subscription')]);
    const lim = sub.plan.users;
    v.innerHTML = `
      <div class="page-h"><div><h1>Team</h1><p>${users.filter((u) => u.active).length}${lim ? ` of ${lim}` : ''} active users on the ${esc(sub.plan.name)} plan. Data is visible only to members of ${esc(ME.org.name)}.</p></div><div class="spacer"></div>
        <button class="btn" id="add">${ic('plus')} Add user</button></div>
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr><td><div class="row" style="gap:10px"><span class="avatar">${esc(u.name[0])}</span><b>${esc(u.name)}</b></div></td><td>${esc(u.email)}</td>
        <td>${u.id === ME.user.id ? `<span class="role">${ROLE_LABEL[u.role]}</span>` : `<select class="inline" data-role="${u.id}">${['viewer', 'operator', 'org_admin'].map((r) => `<option value="${r}" ${r === u.role ? 'selected' : ''}>${ROLE_LABEL[r]}</option>`).join('')}</select>`}</td>
        <td>${u.active ? badge('active', 'Active') : badge('paused', 'Deactivated')}</td><td class="small">${u.lastLoginAt ? ago(u.lastLoginAt) : 'Never'}</td>
        <td style="text-align:right">${u.id === ME.user.id ? '<span class="faint small">You</span>' : `<button class="btn ghost sm" data-tog="${u.id}" data-act="${u.active ? 0 : 1}">${u.active ? 'Deactivate' : 'Reactivate'}</button>`}</td></tr>`).join('')}
      </tbody></table></div></div>
      <div class="card" style="margin-top:16px"><div class="card-b small muted"><b>Roles:</b> <b>Viewer</b> sees shipments, maps and alerts (read-only). <b>Operator</b> also activates labels, completes and pauses shipments, acknowledges alerts and exports data. <b>Admin</b> also manages users, alert rules, subscription and label orders.</div></div>`;
    $$('[data-role]').forEach((s) => { s.onchange = async () => { try { await api(`/api/users/${s.dataset.role}`, { method: 'PATCH', body: { role: s.value } }); ok('Role updated'); } catch (e) { fail(e); load(); } }; });
    $$('[data-tog]').forEach((b) => { b.onclick = async () => { try { await api(`/api/users/${b.dataset.tog}`, { method: 'PATCH', body: { active: b.dataset.act === '1' } }); ok('User updated'); load(); } catch (e) { fail(e); } }; });
    $('#add').onclick = () => {
      const m = modal('Add team member', `<form id="uf"><label class="f"><span>Full name</span><input name="name" required></label><label class="f"><span>Email</span><input name="email" type="email" required></label>
        <label class="f"><span>Role</span><select name="role"><option value="viewer">Viewer</option><option value="operator" selected>Operator</option><option value="org_admin">Admin</option></select></label>
        <label class="f"><span>Temporary password <small>(min 8 characters)</small></span><input name="password" type="text" required minlength="8" value="Welcome-${Math.floor(1000 + Math.random() * 9000)}"></label>
        <div class="row" style="justify-content:flex-end"><button class="btn">Create user</button></div></form>`);
      $('#uf', m.el).onsubmit = async (e) => { e.preventDefault(); try { await api('/api/users', { body: Object.fromEntries(new FormData(e.target)) }); m.close(); ok('User created'); load(); } catch (er) { fail(er); } };
    };
  }
  await load();
}

// ================= views: billing =================
async function viewBilling() {
  const v = $('#view');
  async function load() {
    const d = await api('/api/subscription');
    const p = d.plan, u = d.usage;
    const meter = (label, val, lim) => `<div style="margin-bottom:14px"><div class="row small"><b>${label}</b><span class="spacer"></span><span class="num">${val}${lim ? ` / ${lim}` : ' · unlimited'}</span></div><div class="meter"><i style="width:${lim ? Math.min(100, (val / lim) * 100) : 4}%"></i></div></div>`;
    v.innerHTML = `
      <div class="page-h"><div><h1>Subscription &amp; labels</h1><p>Platform subscription and label purchases are billed separately</p></div></div>
      <div class="grid g-3">
        <div class="card"><div class="card-h"><h2>Current plan</h2><span class="spacer"></span>${badge(d.org.status, d.org.status === 'active' ? 'Active' : 'Suspended')}</div><div class="card-b">
          <div style="font-size:24px;font-weight:700">${esc(p.name)}</div><div class="muted">${p.monthly != null ? `${money(p.monthly)} / month` : 'Custom pricing'} · renews ${fmtDate(d.org.renewsAt)}</div>
          <dl class="dl" style="margin-top:14px"><dt>History retention</dt><dd>${esc(p.history)}</dd><dt>Customer since</dt><dd>${fmtDate(d.org.createdAt)}</dd></dl></div></div>
        <div class="card"><div class="card-h"><h2>Usage</h2></div><div class="card-b">${meter('Active labels', u.activeLabels, p.activeLabels)}${meter('Users', u.users, p.users)}
          <div class="row small"><b>Labels ready to activate</b><span class="spacer"></span><span class="num">${u.available}</span></div><div class="row small" style="margin-top:6px"><b>Labels completed</b><span class="spacer"></span><span class="num">${u.completed}</span></div></div></div>
        <div class="card"><div class="card-h"><h2>Order labels</h2></div><div class="card-b"><form id="of">
          <label class="f"><span>Quantity</span><input name="qty" type="number" min="10" step="10" value="500" required></label>
          <div class="row" style="margin-bottom:12px"><span class="muted">Unit price</span><span class="spacer"></span><b id="up"></b></div>
          <div class="row" style="margin-bottom:14px"><span class="muted">Estimated total</span><span class="spacer"></span><b id="tot" style="font-size:18px"></b></div>
          <label class="f"><span>Note <small>(optional)</small></span><input name="note" placeholder="PO number, delivery address…"></label>
          <button class="btn" style="width:100%">Request order</button></form></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="card"><div class="card-h"><h2>Plans</h2></div><div class="card-b grid g-3" style="gap:10px">${Object.values(d.plans).map((x) => `<div class="plan-card ${x.id === p.id ? 'current' : ''}"><b>${esc(x.name)}</b><div class="price">${x.monthly != null ? money(x.monthly) : 'Custom'}<span class="small muted">${x.monthly != null ? '/mo' : ''}</span></div>
          <div class="small muted">${x.activeLabels ? fmtN(x.activeLabels) : 'Unlimited'} active labels<br>${x.users ? x.users : 'Unlimited'} users<br>${esc(x.history)} history</div>
          ${x.id === p.id ? '<div class="small" style="margin-top:10px;font-weight:600;color:var(--accent-ink)">Current plan</div>' : `<button class="btn ghost sm" style="margin-top:10px" data-plan="${x.id}">Request change</button>`}</div>`).join('')}</div></div>
        <div class="card"><div class="card-h"><h2>Label volume pricing</h2><span class="spacer"></span><span class="small faint">Indicative</span></div><div class="table-wrap"><table><thead><tr><th>Quantity</th><th>Price per label</th></tr></thead><tbody>${d.tiers.map((t) => `<tr><td>${t.label}</td><td class="num"><b>${money(t.price)}</b></td></tr>`).join('')}</tbody></table></div></div>
      </div>
      <div class="card" style="margin-top:16px"><div class="card-h"><h2>Label orders</h2></div><div class="table-wrap"><table><thead><tr><th>Requested</th><th>Quantity</th><th>Unit price</th><th>Total</th><th>Status</th><th>Requested by</th><th>Note</th></tr></thead><tbody>
        ${d.orders.length ? d.orders.map((o) => `<tr><td class="small">${fmtDate(o.ts)}</td><td class="num">${fmtN(o.qty)}</td><td class="num">${money(o.unitPrice)}</td><td class="num"><b>${money(o.total)}</b></td><td>${badge(o.status, o.status === 'requested' ? 'Awaiting fulfilment' : 'Fulfilled')}</td><td class="small">${esc(o.requestedBy)}</td><td class="small muted">${esc(o.note)}</td></tr>`).join('') : '<tr><td colspan="7" class="empty">No orders yet</td></tr>'}
      </tbody></table></div></div>`;
    const f = $('#of');
    const price = (q) => { let pr = d.tiers[0].price; for (const t of d.tiers) if (q >= t.min) pr = t.price; return pr; };
    const upd = () => { const q = +f.qty.value || 0; $('#up').textContent = money(price(q)); $('#tot').textContent = money(+(q * price(q)).toFixed(2)); };
    f.qty.oninput = upd; upd();
    f.onsubmit = async (e) => { e.preventDefault(); try { await api('/api/orders', { body: { qty: +f.qty.value, note: f.note.value } }); ok('Order requested', 'BEACON will confirm and allocate labels to your account'); load(); } catch (er) { fail(er); } };
    $$('[data-plan]').forEach((b) => { b.onclick = async () => { try { const r = await api('/api/subscription/plan', { body: { plan: b.dataset.plan } }); ok('Request sent', r.message); } catch (e) { fail(e); } }; });
  }
  await load();
}

// ================= views: settings (alert rules) =================
async function viewSettings() {
  const v = $('#view');
  const r = await api('/api/rules');
  const types = META.alertTypes;
  v.innerHTML = `
    <div class="page-h"><div><h1>Alert rules</h1><p>Configure when CARGEX raises alerts and who receives email notifications</p></div></div>
    <form id="rf" class="grid g-2">
      <div class="card"><div class="card-h"><h2>Thresholds</h2></div><div class="card-b">
        <label class="f"><span>Low battery alert <small>at or below %</small></span><input type="number" name="lowBattery" value="${r.lowBattery}" min="1" max="90"></label>
        <label class="f"><span>Loss of reporting <small>no uplink for … hours</small></span><input type="number" name="noReportHours" value="${r.noReportHours}" min="1"></label>
        <label class="f"><span>Prolonged inactivity <small>no movement for … hours</small></span><input type="number" name="inactivityHours" value="${r.inactivityHours}" min="1"></label>
        <label class="f"><span>Arrival radius <small>km from destination</small></span><input type="number" name="arrivalRadiusKm" value="${r.arrivalRadiusKm}" min="1"></label>
        ${ME.sim && ME.sim.enabled ? `<div class="notice small">${ic('info')}<div>The demo clock runs at ${ME.sim.speed}×, so time-based thresholds fire ${ME.sim.speed}× sooner in this demo.</div></div>` : ''}
      </div></div>
      <div class="card"><div class="card-h"><h2>Notifications</h2><span class="spacer"></span><button class="btn ghost sm" id="testNotify" type="button">${ic('mail')} Test email</button></div><div class="table-wrap"><table><thead><tr><th>Event</th><th>In-app</th><th>Email</th></tr></thead><tbody>
        ${Object.entries(types).map(([k, l]) => `<tr><td>${esc(l)}</td><td>${ic('check')}</td><td><input type="checkbox" name="email.${k}" ${r.email[k] ? 'checked' : ''}></td></tr>`).join('')}
      </tbody></table></div><div class="card-b small muted">Alert emails go to active admins and operators. Email delivery is simulated in this demo; test messages are recorded in the BEACON notification log and are not sent.</div></div>
      <div><button class="btn">Save rules</button></div>
    </form>`;
  $('#rf').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = { lowBattery: f.lowBattery.value, noReportHours: f.noReportHours.value, inactivityHours: f.inactivityHours.value, arrivalRadiusKm: f.arrivalRadiusKm.value, email: {} };
    for (const k of Object.keys(types)) body.email[k] = f[`email.${k}`].checked;
    try { await api('/api/rules', { method: 'PUT', body }); ok('Alert rules saved'); } catch (er) { fail(er); }
  };
  $('#testNotify').onclick = async () => {
    const button = $('#testNotify');
    button.disabled = true;
    try {
      const result = await api('/api/rules/test-email', { method: 'POST' });
      ok('Test notification logged (not sent)', `${result.recipients.length} recipient(s) · view it in the BEACON notification log`);
    } catch (er) {
      fail(er);
    } finally {
      button.disabled = false;
    }
  };
}

// ================= views: audit =================
async function viewAudit() {
  const v = $('#view');
  const list = await api('/api/audit');
  v.innerHTML = `
    <div class="page-h"><div><h1>Audit log</h1><p>Key account, label and data actions${isAdmin() ? ' across the platform' : ''}</p></div><div class="spacer"></div>
      ${!isAdmin() ? `<button class="btn ghost" id="exp">${ic('download')} Export all organisation data (JSON)</button>` : ''}</div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead><tbody>
      ${list.map((a) => `<tr><td class="small num" style="white-space:nowrap">${fmt(a.ts)}</td><td class="small"><b>${esc(a.actor.name)}</b>${a.actor.role ? `<div class="faint">${esc(ROLE_LABEL[a.actor.role] || a.actor.role)}</div>` : ''}</td><td class="mono">${esc(a.action)}</td><td class="small muted">${esc(a.detail)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No entries</td></tr>'}
    </tbody></table></div></div>`;
  if ($('#exp')) $('#exp').onclick = () => download('/api/export/org.json');
}

// ================= views: platform admin =================
async function viewAdmin() {
  const v = $('#view');
  v.innerHTML = '<div class="empty">Loading…</div>';
  let map = null;
  let markers = {};
  async function load() {
    const d = await api('/api/admin/overview');
    const first = !map;
    if (first) {
      v.innerHTML = `
        <div class="page-h"><div><h1>Platform overview</h1><p>BEACON operations view: customers, label stock and fleet health</p></div><div class="spacer"></div>
          <button class="btn ghost" id="reset">${ic('refresh')} Reset demo data</button><button class="btn" id="newOrg">${ic('plus')} New customer</button></div>
        <div class="kpis" id="kpis"></div>
        <div class="grid g-main">
          <div class="card"><div class="card-h"><h2>Fleet health</h2><span class="spacer"></span><span class="small faint">${ic('lock')} Telemetry only. Customer shipment data is not shown here.</span></div><div id="map" class="map"></div></div>
          <div class="card"><div class="card-h"><h2>Demo simulation</h2></div><div class="card-b">
            <label class="row" style="margin-bottom:14px"><input type="checkbox" id="simOn"> <b>Run journey simulator</b></label>
            <label class="f"><span>Demo clock speed</span><select id="simSpeed">${[1, 60, 120, 300, 600, 1800].map((s) => `<option value="${s}">${s === 1 ? 'Real time (1×)' : `${s}×`}</option>`).join('')}</select></label>
            <p class="small muted" style="margin:0">At 120×, one real minute equals two hours of journey time. Raise it to watch ships cross oceans and buffered data arrive on reconnection.</p></div></div>
        </div>
        <div class="card" style="margin-top:16px"><div class="card-h"><h2>Customers</h2></div><div class="table-wrap"><table><thead><tr><th>Organisation</th><th>Plan</th><th>Status</th><th>Users</th><th>Active labels</th><th>Labels in hand</th><th>Open alerts</th><th>Renews</th></tr></thead><tbody id="orgs"></tbody></table></div></div>`;
      map = mkMap($('#map'));
      $('#simOn').onchange = async (e) => { try { ME.sim = await api('/api/admin/sim', { method: 'PUT', body: { enabled: e.target.checked } }); updateSimBadge(); } catch (er) { fail(er); } };
      $('#simSpeed').onchange = async (e) => { try { ME.sim = await api('/api/admin/sim', { method: 'PUT', body: { speed: +e.target.value } }); updateSimBadge(); ok(`Demo clock set to ${e.target.value}×`); } catch (er) { fail(er); } };
      $('#reset').onclick = async () => { if (await confirmBox('Reset demo data?', 'All customers, labels, shipments and alerts will be regenerated. Changes made during this demo will be lost.', 'Reset', true)) { try { await api('/api/admin/reset-demo', { method: 'POST' }); } catch (e) { fail(e); } } };
      $('#newOrg').onclick = newOrgModal;
    }
    const s = d.stock;
    $('#kpis').innerHTML = [['Customers', d.orgs.length, 'organisations'], ['Labels in stock', s.in_stock, 'unallocated'], ['Allocated', s.allocated, 'with customers, not activated'], ['Active labels', s.active + s.paused, `${d.fleet.filter((f) => f.freshness === 'live').length} reporting live`], ['Open orders', d.openOrders, 'awaiting fulfilment']]
      .map(([l, val, sub]) => `<div class="card kpi"><div class="label">${l}</div><div class="value">${val}</div><div class="sub">${sub}</div></div>`).join('');
    $('#simOn').checked = d.sim.enabled;
    $('#simSpeed').value = String(d.sim.speed);
    $('#orgs').innerHTML = d.orgs.map((o) => `<tr><td><b>${esc(o.name)}</b><div class="small faint">${esc(o.country)} · since ${fmtDate(o.createdAt)}</div></td>
      <td><select class="inline" data-plan="${o.id}">${Object.values(META.plans).map((p) => `<option value="${p.id}" ${p.id === o.plan ? 'selected' : ''}>${p.name}</option>`).join('')}</select></td>
      <td>${badge(o.status, o.status === 'active' ? 'Active' : 'Suspended')}</td><td class="num">${o.usage.users}${o.planInfo.users ? ` / ${o.planInfo.users}` : ''}</td>
      <td class="num">${o.usage.activeLabels}${o.planInfo.activeLabels ? ` / ${o.planInfo.activeLabels}` : ''}</td><td class="num">${o.usage.available}</td><td class="num">${o.openAlerts}</td><td class="small">${fmtDate(o.renewsAt)}</td></tr>`).join('');
    $$('[data-plan]').forEach((sel) => { sel.onchange = async () => { try { await api(`/api/admin/orgs/${sel.dataset.plan}`, { method: 'PATCH', body: { plan: sel.value } }); ok('Plan updated'); } catch (e) { fail(e); } }; });
    const seen = new Set();
    for (const f of d.fleet) {
      seen.add(f.id);
      const ll = [f.last.lat, f.last.lng];
      const t = `<b>${esc(f.id)}</b><br>${esc(f.org)}<br>${FRESH[f.freshness]} · ${Math.round(f.battery)}%`;
      if (markers[f.id]) markers[f.id].setLatLng(ll).setIcon(pinIcon(f.freshness)).setTooltipContent(t);
      else markers[f.id] = L.marker(ll, { icon: pinIcon(f.freshness) }).bindTooltip(t).addTo(map);
    }
    for (const id of Object.keys(markers)) if (!seen.has(id)) { map.removeLayer(markers[id]); delete markers[id]; }
    if (first && d.fleet.length) map.fitBounds(d.fleet.map((f) => [f.last.lat, f.last.lng]), { padding: [30, 30], maxZoom: 5 });
  }
  function newOrgModal() {
    const m = modal('Onboard a new customer', `<form id="nf"><label class="f"><span>Organisation name</span><input name="name" required></label>
      <div class="grid g-2" style="gap:12px"><label class="f"><span>Plan</span><select name="plan">${Object.values(META.plans).map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</select></label><label class="f"><span>Country <small>(ISO-2)</small></span><input name="country" maxlength="2" placeholder="AE"></label></div>
      <label class="f"><span>Admin name</span><input name="adminName" required></label><label class="f"><span>Admin email</span><input name="adminEmail" type="email" required></label>
      <label class="f"><span>Temporary password</span><input name="password" required minlength="8" value="Welcome-${Math.floor(1000 + Math.random() * 9000)}"></label>
      <div class="row" style="justify-content:flex-end"><button class="btn">Create customer</button></div></form>`);
    $('#nf', m.el).onsubmit = async (e) => { e.preventDefault(); try { await api('/api/admin/orgs', { body: Object.fromEntries(new FormData(e.target)) }); m.close(); ok('Customer created', 'Allocate labels from Label inventory'); load(); } catch (er) { fail(er); } };
  }
  await load();
  const re = debounce(() => load().catch(() => {}), 1500);
  const t = setInterval(re, 15000);
  return { destroy() { clearInterval(t); if (map) map.remove(); }, onEvent(ev) { if (ev.type === 'position' || ev.type === 'refresh') re(); } };
}

async function viewInventory() {
  const v = $('#view');
  const ov = await api('/api/admin/overview');
  const orgOpts = ov.orgs.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join('');
  let st = 'in_stock', org = '';
  v.innerHTML = `
    <div class="page-h"><div><h1>Label inventory</h1><p>Manufacture batches, allocate stock to customers and manage label end-of-life</p></div></div>
    <div class="grid g-2" style="margin-bottom:16px">
      <div class="card"><div class="card-h"><h2>Register production batch</h2></div><div class="card-b"><form id="bf" class="row" style="flex-wrap:nowrap"><input type="number" name="count" min="1" max="500" value="50" style="max-width:120px"><span class="muted small" style="flex:1">labels: new IDs, claim codes and device keys are generated and provisioned</span><button class="btn">Create</button></form></div></div>
      <div class="card"><div class="card-h"><h2>Allocate stock to customer</h2></div><div class="card-b"><form id="af" class="row" style="flex-wrap:nowrap"><input type="number" name="count" min="1" value="10" style="max-width:100px"><select name="orgId">${orgOpts}</select><button class="btn">Allocate</button></form></div></div>
    </div>
    <div class="filters"><select id="fs"><option value="in_stock">In stock</option><option value="allocated">Allocated</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option><option value="retired">Retired</option><option value="">All statuses</option></select>
      <select id="fo"><option value="">All customers</option><option value="none">Unallocated</option>${orgOpts}</select><span class="spacer"></span><button class="btn ghost" id="pr">${ic('printer')} Print QR for listed</button></div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>Label ID</th><th>Status</th><th>Customer</th><th>Batch</th><th>ICCID</th><th>Battery</th><th>Created</th><th></th></tr></thead><tbody id="rows"></tbody></table></div></div>`;
  let list = [];
  async function load() {
    list = await api(`/api/admin/devices?status=${st}&org=${org}`);
    $('#rows').innerHTML = list.length ? list.slice(0, 400).map((d) => `<tr><td class="mono"><b>${esc(d.id)}</b></td><td>${badge(d.status)}</td><td class="small">${esc(d.orgName || '—')}</td><td class="mono small">${esc(d.batch)}</td><td class="mono small">${esc(d.iccid)}</td><td>${batt(d.battery)}</td><td class="small">${fmtDate(d.createdAt)}</td>
      <td style="text-align:right;white-space:nowrap">${d.code ? `<button class="btn ghost sm" data-qr="${esc(d.code)}" data-id="${d.id}">QR</button> ` : ''}${d.status === 'allocated' ? `<button class="btn ghost sm" data-un="${d.id}">Return to stock</button> ` : ''}${['in_stock', 'allocated', 'completed'].includes(d.status) ? `<button class="btn danger ghost sm" data-ret="${d.id}">Retire</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="8" class="empty">No labels</td></tr>';
    $$('[data-qr]').forEach((b) => { b.onclick = () => showQr(b.dataset.qr, b.dataset.id); });
    $$('[data-ret]').forEach((b) => { b.onclick = async () => { try { await api(`/api/admin/devices/${b.dataset.ret}/retire`, { method: 'POST' }); ok('Label retired'); load(); } catch (e) { fail(e); } }; });
    $$('[data-un]').forEach((b) => { b.onclick = async () => { try { await api(`/api/admin/devices/${b.dataset.un}/unallocate`, { method: 'POST' }); ok('Returned to stock'); load(); } catch (e) { fail(e); } }; });
  }
  $('#fs').onchange = (e) => { st = e.target.value; load(); };
  $('#fo').onchange = (e) => { org = e.target.value; load(); };
  $('#pr').onclick = () => { const l = list.filter((d) => d.code); l.length ? printLabels(l.slice(0, 60).map((d) => ({ id: d.id, code: d.code }))) : toast({ title: 'No printable (unactivated) labels listed', severity: 'warning' }); };
  $('#bf').onsubmit = async (e) => { e.preventDefault(); try { const r = await api('/api/admin/devices/batch', { body: { count: +e.target.count.value } }); ok(`Batch ${r.batch} registered`, `${r.created} labels added to stock`); load(); } catch (er) { fail(er); } };
  $('#af').onsubmit = async (e) => { e.preventDefault(); try { const r = await api('/api/admin/devices/allocate', { body: { count: +e.target.count.value, orgId: e.target.orgId.value } }); ok(`${r.allocated} labels allocated`); load(); } catch (er) { fail(er); } };
  await load();
}

async function viewOrders() {
  const v = $('#view');
  async function load() {
    const list = await api('/api/admin/orders');
    v.innerHTML = `<div class="page-h"><div><h1>Label orders</h1><p>Customer purchase requests for physical labels</p></div></div>
      <div class="card"><div class="table-wrap"><table><thead><tr><th>Requested</th><th>Customer</th><th>Quantity</th><th>Unit price</th><th>Total</th><th>Status</th><th>Note</th><th></th></tr></thead><tbody>
      ${list.length ? list.map((o) => `<tr><td class="small">${fmtDate(o.ts)}<div class="faint">${esc(o.requestedBy)}</div></td><td><b>${esc(o.orgName)}</b></td><td class="num">${fmtN(o.qty)}</td><td class="num">${money(o.unitPrice)}</td><td class="num"><b>${money(o.total)}</b></td>
        <td>${badge(o.status, o.status === 'requested' ? 'Awaiting fulfilment' : `Fulfilled ${fmtDate(o.fulfilledAt)}`)}</td><td class="small muted">${esc(o.note)}</td>
        <td>${o.status === 'requested' ? `<button class="btn sm" data-f="${o.id}">Fulfil &amp; allocate</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="8" class="empty">No orders</td></tr>'}
      </tbody></table></div></div><p class="small faint">In the demo, fulfilment allocates up to 200 labels per order to keep the dataset small.</p>`;
    $$('[data-f]').forEach((b) => { b.onclick = async () => { try { const r = await api(`/api/admin/orders/${b.dataset.f}/fulfil`, { method: 'POST' }); ok('Order fulfilled', `${r.allocated} labels allocated to customer`); load(); } catch (e) { fail(e); } }; });
  }
  await load();
}

async function viewOutbox() {
  const v = $('#view');
  const list = await api('/api/admin/outbox');
  v.innerHTML = `<div class="page-h"><div><h1>Notification log</h1><p>Email notifications are recorded here for demo review; no email is sent</p></div></div>
    <div class="notice small" style="margin-bottom:14px">${ic('info')}<div><b>Simulated delivery.</b> This log shows alert and test-email previews only; configure a mail provider before enabling real delivery.</div></div>
    <div class="card"><div class="table-wrap"><table><thead><tr><th>Recorded</th><th>Customer</th><th>Type</th><th>To</th><th>Subject</th><th>Delivery</th></tr></thead><tbody>
    ${list.length ? list.map((m) => `<tr><td class="small num" style="white-space:nowrap">${fmt(m.ts)}</td><td class="small">${esc(m.orgName)}</td><td>${badge(m.kind === 'test' ? 'info' : 'allocated', m.kind === 'test' ? 'Test' : 'Alert')}</td><td class="small">${m.to.map(esc).join('<br>')}</td><td><b>${esc(m.subject)}</b><div class="small muted">${esc(m.body)}</div></td><td>${badge('warning', !m.delivery || m.delivery === 'simulated' ? 'Simulated' : 'Unknown')}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No notifications recorded yet</td></tr>'}
    </tbody></table></div></div>`;
}

// ================= start =================
if (TOKEN) boot(); else renderLogin();
