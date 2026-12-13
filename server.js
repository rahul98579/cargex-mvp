// CARGEX MVP server: zero dependencies. Run: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const store = require('./lib/store');
const { buildSeed, newDevice } = require('./lib/seed');
const { createCore, ALERT_TYPES } = require('./lib/core');
const { createSim } = require('./lib/sim');
const { LANES, laneById } = require('./lib/lanes');
const { PROFILES, BATTERY } = require('./lib/profiles');
const { PLANS, LABEL_TIERS, labelPrice } = require('./lib/plans');
const { hashPassword, verifyPassword, token, safeEqual } = require('./lib/auth');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const IS_VERCEL = process.env.VERCEL === '1';

// ---------- bootstrap ----------
let db = IS_VERCEL ? buildSeed() : store.load();
if (!db || process.argv.includes('--reset')) {
  console.log('Generating demo data…');
  db = buildSeed();
  store.save(db);
}
const core = createCore(db);
if (!IS_VERCEL) core.onDirty(() => store.scheduleSave(db));
const sim = createSim(core);
if (!IS_VERCEL) sim.start();

// ---------- helpers ----------
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (msg) => { throw new HttpError(400, msg); };
const forbid = (msg = 'Not permitted') => { throw new HttpError(403, msg); };
const notFound = (msg = 'Not found') => { throw new HttpError(404, msg); };

const ROLE_RANK = { viewer: 1, operator: 2, org_admin: 3, platform_admin: 9 };
const isPlatform = (u) => u.role === 'platform_admin';
function need(u, role) { if ((ROLE_RANK[u.role] || 0) < ROLE_RANK[role]) forbid(`Requires ${role.replace('_', ' ')} role`); }
function needOrg(u) { if (!u.orgId) forbid('This action belongs to a customer organisation account'); return u.orgId; }

const publicUser = (u) => ({ id: u.id, orgId: u.orgId, name: u.name, email: u.email, role: u.role, active: u.active, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt });

function orgDevice(u, id) {
  const d = core.device(id);
  if (!d || (!isPlatform(u) && d.orgId !== u.orgId)) notFound('Label not found');
  return d;
}
function orgShipment(u, id) {
  const s = core.shipment(id);
  if (!s || (!isPlatform(u) && s.orgId !== u.orgId)) notFound('Shipment not found');
  return s;
}
function usage(orgId) {
  const devs = db.devices.filter((d) => d.orgId === orgId);
  return {
    activeLabels: devs.filter((d) => d.status === 'active' || d.status === 'paused').length,
    available: devs.filter((d) => d.status === 'allocated').length,
    completed: devs.filter((d) => d.status === 'completed').length,
    users: db.users.filter((u) => u.orgId === orgId && u.active).length,
  };
}
function parseCode(code) {
  const m = String(code || '').toUpperCase().match(/CGX-([A-Z0-9]{6})-([A-Z0-9]{4})/);
  if (!m) bad('Unrecognised label code. Expected format CGX-XXXXXX-XXXX');
  return { id: `CGX-${m[1]}`, claim: m[2] };
}
const csvCell = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\n');
const iso = (t) => (t ? new Date(t).toISOString() : '');

// ---------- router ----------
const routes = [];
function route(method, pattern, handler, opts = { auth: true }) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler, opts });
}
const pub = { auth: false };

// ---------- auth ----------
route('POST', '/api/auth/login', ({ body }) => {
  const credentials = body && typeof body === 'object' ? body : {};
  const email = typeof credentials.email === 'string' ? credentials.email.trim().toLowerCase() : '';
  const password = typeof credentials.password === 'string' ? credentials.password : '';
  if (!email || !password) throw new HttpError(400, 'Email and password are required');
  const u = db.users.find((x) => x.email.toLowerCase() === email);
  if (!u || !u.active || !verifyPassword(password, u.pass)) throw new HttpError(401, 'Invalid email or password');
  const t = token();
  db.sessions[t] = { userId: u.id, exp: Date.now() + 7 * 86400e3 };
  u.lastLoginAt = Date.now();
  core.audit(u, u.orgId, 'auth.login', u.email);
  return { token: t, ...me(u) };
}, pub);
route('POST', '/api/auth/logout', ({ tok }) => { delete db.sessions[tok]; core.markDirty(); return { ok: true }; });
route('GET', '/api/me', ({ user }) => me(user));
function me(u) {
  const o = u.orgId ? core.org(u.orgId) : null;
  return { user: publicUser(u), org: o ? { ...o, planInfo: PLANS[o.plan] } : null, sim: db.settings.sim };
}

// ---------- reference data ----------
route('GET', '/api/meta', () => ({
  lanes: LANES.map((l) => ({ id: l.id, name: l.name, mode: l.mode, origin: l.origin, dest: l.dest, km: Math.round(l.km), speedKmh: l.speedKmh })),
  profiles: PROFILES, battery: BATTERY, plans: PLANS, labelTiers: LABEL_TIERS, alertTypes: ALERT_TYPES, sim: db.settings.sim,
}));

// ---------- dashboard ----------
route('GET', '/api/dashboard', ({ user }) => {
  const orgId = needOrg(user);
  const ships = db.shipments.filter((s) => s.orgId === orgId);
  const active = ships.filter((s) => s.status !== 'completed').map(core.shipmentView);
  const u = usage(orgId);
  const bats = active.map((s) => s.device && s.device.battery).filter((b) => b != null);
  return {
    kpis: {
      active: active.length,
      live: active.filter((s) => s.device && s.device.freshness === 'live').length,
      openAlerts: db.alerts.filter((a) => a.orgId === orgId && !a.ack).length,
      available: u.available,
      avgBattery: bats.length ? Math.round(bats.reduce((a, b) => a + b, 0) / bats.length) : null,
      completed: ships.filter((s) => s.status === 'completed').length,
    },
    shipments: active,
    alerts: db.alerts.filter((a) => a.orgId === orgId).slice(0, 8),
  };
});

// ---------- shipments ----------
function filterShipments(user, q) {
  const orgId = needOrg(user);
  const text = (q.get('q') || '').toLowerCase();
  const status = q.get('status') || '';
  const mode = q.get('mode') || '';
  const from = q.get('from') ? Date.parse(q.get('from')) : null;
  const to = q.get('to') ? Date.parse(q.get('to')) + 86400e3 : null;
  return db.shipments
    .filter((s) => s.orgId === orgId)
    .filter((s) => !status || s.status === status)
    .filter((s) => !mode || s.mode === mode)
    .filter((s) => !from || s.activatedAt >= from)
    .filter((s) => !to || s.activatedAt < to)
    .filter((s) => !text || [s.reference, s.description, s.deviceId, s.origin, s.destination].join(' ').toLowerCase().includes(text))
    .sort((a, b) => b.activatedAt - a.activatedAt)
    .map(core.shipmentView);
}
route('GET', '/api/shipments', ({ user, query }) => filterShipments(user, query));
route('GET', '/api/shipments.csv', ({ user, query }) => {
  const rows = filterShipments(user, query).map((s) => [s.reference, s.description, s.deviceId, s.mode, s.origin, s.destination, s.status, iso(s.activatedAt), iso(s.arrivedAt), iso(s.completedAt), s.device?.last?.lat, s.device?.last?.lng, iso(s.device?.lastFixAt), s.device?.battery]);
  core.audit(user, user.orgId, 'export.shipments_csv', `${rows.length} rows`);
  return { __csv: toCsv([['reference', 'description', 'label_id', 'mode', 'origin', 'destination', 'status', 'activated_at', 'arrived_at', 'completed_at', 'last_lat', 'last_lng', 'last_fix_at', 'battery_pct'], ...rows]), filename: 'cargex-shipments.csv' };
});
route('GET', '/api/shipments/:id', ({ user, params }) => {
  const s = orgShipment(user, params.id);
  const positions = db.positions[s.deviceId] || [];
  const from = s.activatedAt - 60e3;
  const to = s.completedAt || Infinity;
  return {
    shipment: core.shipmentView(s),
    positions: positions.filter((p) => p.ts >= from && p.ts <= to),
    alerts: db.alerts.filter((a) => a.shipmentId === s.id).slice(0, 100),
    lane: s.laneId ? { id: s.laneId, points: laneById(s.laneId).points.map((p) => [p[0], p[1]]) } : null,
  };
});
route('GET', '/api/shipments/:id/positions.csv', ({ user, params }) => {
  const s = orgShipment(user, params.id);
  const ps = (db.positions[s.deviceId] || []).filter((p) => p.ts >= s.activatedAt - 60e3 && p.ts <= (s.completedAt || Infinity));
  core.audit(user, user.orgId, 'export.positions_csv', `${s.reference} (${ps.length} positions)`);
  return { __csv: toCsv([['fix_time_utc', 'received_time_utc', 'latitude', 'longitude', 'accuracy_m', 'source', 'battery_pct', 'temperature_c', 'moving', 'buffered'], ...ps.map((p) => [iso(p.ts), iso(p.rx), p.lat, p.lng, p.acc, p.src, p.bat, p.temp, p.mv, p.buf])]), filename: `${s.reference}-positions.csv` };
});
route('POST', '/api/shipments/:id/:action', ({ user, params, body }) => {
  need(user, 'operator');
  const s = orgShipment(user, params.id);
  const d = core.device(s.deviceId);
  const act = params.action;
  if (s.status === 'completed') bad('Shipment is already completed');
  if (act === 'complete') {
    Object.assign(s, { status: 'completed', completedAt: Date.now() });
    d.status = 'completed';
    delete db.sim[d.id];
    core.createAlert(s.orgId, { type: 'completed', severity: 'info', message: `${s.reference} · Completed by ${user.name}; label ${d.id} retired for end-of-life collection`, shipmentId: s.id, deviceId: d.id, ref: s.reference });
  } else if (act === 'pause') {
    if (d.status !== 'active') bad('Label is not active');
    d.status = 'paused'; s.status = 'paused';
  } else if (act === 'resume') {
    if (d.status !== 'paused') bad('Label is not paused');
    d.status = 'active'; s.status = 'active'; d.flags.noReport = false; d.lastRxAt = Date.now();
    if (db.sim[d.id]) db.sim[d.id].forcePing = true;
  } else if (act === 'profile') {
    if (!PROFILES[body.profile]) bad('Unknown profile');
    d.profile = body.profile;
  } else if (act === 'update') {
    for (const k of ['description', 'destination']) if (typeof body[k] === 'string') s[k] = body[k].slice(0, 200);
  } else notFound();
  core.audit(user, s.orgId, `shipment.${act}`, `${s.reference}${act === 'profile' ? ` → ${body.profile}` : ''}`);
  core.emit({ type: 'shipment', orgId: s.orgId, shipmentId: s.id });
  core.markDirty();
  return core.shipmentView(s);
});

// ---------- activation ----------
route('POST', '/api/activation/lookup', ({ user, body }) => {
  need(user, 'operator');
  const orgId = needOrg(user);
  const { id, claim } = parseCode(body.code);
  const d = core.device(id);
  if (!d || !safeEqual(d.claim, claim)) notFound('No label matches this code');
  if (d.orgId !== orgId) forbid('This label is not registered to your organisation');
  const sh = d.shipmentId ? core.shipment(d.shipmentId) : null;
  return { device: core.deviceView(d), ready: d.status === 'allocated', shipment: sh && { id: sh.id, reference: sh.reference } };
});
route('POST', '/api/activation/activate', ({ user, body }) => {
  need(user, 'operator');
  const orgId = needOrg(user);
  const { id, claim } = parseCode(body.code);
  const d = core.device(id);
  if (!d || !safeEqual(d.claim, claim) || d.orgId !== orgId) notFound('No label matches this code');
  if (d.status !== 'allocated') bad(`Label is ${d.status}. Disposable labels can only be activated once.`);
  const o = core.org(orgId);
  const plan = PLANS[o.plan];
  if (o.status !== 'active') forbid('Subscription is not active');
  if (plan.activeLabels && usage(orgId).activeLabels >= plan.activeLabels) forbid(`Plan limit reached (${plan.activeLabels} active labels on ${plan.name})`);
  const reference = String(body.reference || '').trim().slice(0, 60);
  if (!reference) bad('Shipment reference is required');
  if (db.shipments.some((s) => s.orgId === orgId && s.reference.toLowerCase() === reference.toLowerCase() && s.status !== 'completed')) bad('An active shipment already uses this reference');
  const lane = body.laneId ? laneById(body.laneId) : null;
  const profile = PROFILES[body.profile] ? body.profile : 'adaptive';
  const last = lane && lane.points[lane.points.length - 1];
  const now = Date.now();
  const s = {
    id: core.uid('shp'), orgId, reference, description: String(body.description || '').slice(0, 200),
    origin: String(body.origin || lane?.origin || '').slice(0, 120), destination: String(body.destination || lane?.dest || '').slice(0, 120),
    destLat: last ? last[0] : null, destLng: last ? last[1] : null, mode: lane ? lane.mode : (['sea', 'air', 'road'].includes(body.mode) ? body.mode : 'road'),
    laneId: lane ? lane.id : null, deviceId: d.id, status: 'active', createdAt: now, activatedAt: now, activatedBy: user.name, arrivedAt: null, completedAt: null,
  };
  db.shipments.push(s);
  Object.assign(d, { status: 'active', shipmentId: s.id, profile, activatedAt: now, flags: {}, anchor: null, lastRxAt: null, lastFixAt: null, last: null });
  if (lane) db.sim[d.id] = { laneId: lane.id, km: 0, buffer: [], lastFixAt: 0, forcedOffline: false, state: 'online' };
  core.createAlert(orgId, { type: 'activation', severity: 'info', message: `${s.reference} · Label ${d.id} activated by ${user.name}`, shipmentId: s.id, deviceId: d.id, ref: s.reference });
  core.audit(user, orgId, 'label.activated', `${d.id} → ${s.reference}`);
  core.emit({ type: 'shipment', orgId, shipmentId: s.id });
  return core.shipmentView(s);
});

// ---------- labels (org inventory) ----------
route('GET', '/api/devices', ({ user }) => {
  const orgId = needOrg(user);
  const canSee = ROLE_RANK[user.role] >= ROLE_RANK.operator;
  return db.devices.filter((d) => d.orgId === orgId).map((d) => {
    const v = core.deviceView(d, { withClaim: canSee && d.status === 'allocated' });
    const s = d.shipmentId && core.shipment(d.shipmentId);
    return { ...v, shipmentRef: s ? s.reference : null };
  });
});

// ---------- alerts & rules ----------
route('GET', '/api/alerts', ({ user, query }) => {
  const orgId = needOrg(user);
  const only = query.get('open') === '1';
  const type = query.get('type');
  return db.alerts.filter((a) => a.orgId === orgId && (!only || !a.ack) && (!type || a.type === type)).slice(0, 300);
});
route('POST', '/api/alerts/:id/ack', ({ user, params }) => {
  need(user, 'operator');
  const a = db.alerts.find((x) => x.id === params.id && x.orgId === user.orgId);
  if (!a) notFound();
  a.ack = true; a.ackBy = user.name; a.ackAt = Date.now();
  core.markDirty();
  return a;
});
route('POST', '/api/alerts/ack-all', ({ user }) => {
  need(user, 'operator');
  let n = 0;
  for (const a of db.alerts) if (a.orgId === user.orgId && !a.ack) { a.ack = true; a.ackBy = user.name; a.ackAt = Date.now(); n++; }
  core.audit(user, user.orgId, 'alerts.ack_all', `${n} alerts`);
  return { acknowledged: n };
});
route('GET', '/api/rules', ({ user }) => core.rules(needOrg(user)));
route('PUT', '/api/rules', ({ user, body }) => {
  need(user, 'org_admin');
  const orgId = needOrg(user);
  const num = (v, lo, hi) => { const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) bad(`Value must be between ${lo} and ${hi}`); return n; };
  const r = {
    lowBattery: num(body.lowBattery, 1, 90), noReportHours: num(body.noReportHours, 1, 720),
    inactivityHours: num(body.inactivityHours, 1, 2160), arrivalRadiusKm: num(body.arrivalRadiusKm, 1, 500),
    email: Object.fromEntries(Object.keys(ALERT_TYPES).map((k) => [k, !!(body.email || {})[k]])),
  };
  db.rules[orgId] = r;
  core.audit(user, orgId, 'rules.updated', JSON.stringify({ ...r, email: undefined }));
  return core.rules(orgId);
});
route('POST', '/api/rules/test-email', ({ user }) => {
  need(user, 'org_admin');
  const orgId = needOrg(user);
  const to = db.users
    .filter((u) => u.orgId === orgId && u.active && ['org_admin', 'operator'].includes(u.role))
    .map((u) => u.email);
  if (!to.length) bad('No active admin or operator email recipients are available');
  const ts = Date.now();
  const message = {
    id: core.uid('eml'), ts, orgId, to, subject: '[CARGEX] Test notification',
    body: `Test notification requested by ${user.name}. Demo mode records this message only; no email was sent.`,
    kind: 'test', delivery: 'simulated',
  };
  db.outbox.unshift(message);
  if (db.outbox.length > 1000) db.outbox.length = 1000;
  core.audit(user, orgId, 'notification.tested', `Simulated test notification to ${to.length} recipient(s)`);
  return { queued: true, delivery: message.delivery, recipients: to };
});

// ---------- team ----------
route('GET', '/api/users', ({ user }) => db.users.filter((u) => u.orgId === needOrg(user)).map(publicUser));
route('POST', '/api/users', ({ user, body }) => {
  need(user, 'org_admin');
  const orgId = needOrg(user);
  const plan = PLANS[core.org(orgId).plan];
  if (plan.users && usage(orgId).users >= plan.users) forbid(`User limit reached (${plan.users} on ${plan.name})`);
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('Valid email required');
  if (db.users.some((u) => u.email.toLowerCase() === email)) bad('A user with this email already exists');
  if (!['viewer', 'operator', 'org_admin'].includes(body.role)) bad('Invalid role');
  if (String(body.password || '').length < 8) bad('Temporary password must be at least 8 characters');
  const u = { id: core.uid('usr'), orgId, name: String(body.name || email).slice(0, 80), email, role: body.role, pass: hashPassword(body.password), active: true, createdAt: Date.now(), lastLoginAt: null };
  db.users.push(u);
  core.audit(user, orgId, 'user.created', `${email} (${u.role})`);
  return publicUser(u);
});
route('PATCH', '/api/users/:id', ({ user, params, body }) => {
  need(user, 'org_admin');
  const u = db.users.find((x) => x.id === params.id && x.orgId === user.orgId);
  if (!u) notFound();
  if (u.id === user.id) bad('You cannot change your own role or status');
  if (body.role) { if (!['viewer', 'operator', 'org_admin'].includes(body.role)) bad('Invalid role'); u.role = body.role; }
  if (typeof body.active === 'boolean') {
    u.active = body.active;
    if (!u.active) for (const [t, s] of Object.entries(db.sessions)) if (s.userId === u.id) delete db.sessions[t];
  }
  core.audit(user, user.orgId, 'user.updated', `${u.email}: role=${u.role}, active=${u.active}`);
  return publicUser(u);
});

// ---------- subscription & orders ----------
route('GET', '/api/subscription', ({ user }) => {
  const orgId = needOrg(user);
  const o = core.org(orgId);
  return { org: o, plan: PLANS[o.plan], plans: PLANS, usage: usage(orgId), tiers: LABEL_TIERS, orders: db.orders.filter((x) => x.orgId === orgId) };
});
route('POST', '/api/orders', ({ user, body }) => {
  need(user, 'org_admin');
  const orgId = needOrg(user);
  const qty = Math.floor(Number(body.qty));
  if (!(qty >= 10 && qty <= 1000000)) bad('Quantity must be between 10 and 1,000,000');
  const unitPrice = labelPrice(qty);
  const o = { id: core.uid('ord'), orgId, qty, unitPrice, total: +(qty * unitPrice).toFixed(2), status: 'requested', requestedBy: user.name, ts: Date.now(), note: String(body.note || '').slice(0, 200) };
  db.orders.unshift(o);
  core.audit(user, orgId, 'order.requested', `${qty} labels @ ${unitPrice}`);
  return o;
});
route('POST', '/api/subscription/plan', ({ user, body }) => {
  need(user, 'org_admin');
  if (!PLANS[body.plan]) bad('Unknown plan');
  core.audit(user, user.orgId, 'plan.change_requested', body.plan);
  return { ok: true, message: 'Plan change request sent to BEACON account management.' };
});

// ---------- audit & export ----------
route('GET', '/api/audit', ({ user }) => {
  need(user, 'org_admin');
  return isPlatform(user) ? db.audit.slice(0, 500) : db.audit.filter((a) => a.orgId === user.orgId).slice(0, 500);
});
route('GET', '/api/export/org.json', ({ user }) => {
  need(user, 'org_admin');
  const orgId = needOrg(user);
  const ships = db.shipments.filter((s) => s.orgId === orgId);
  core.audit(user, orgId, 'export.full', 'Full organisation data export');
  return {
    __json: {
      exportedAt: new Date().toISOString(), organisation: core.org(orgId),
      users: db.users.filter((u) => u.orgId === orgId).map(publicUser),
      labels: db.devices.filter((d) => d.orgId === orgId).map((d) => core.deviceView(d)),
      shipments: ships.map((s) => ({ ...s, positions: (db.positions[s.deviceId] || []).filter((p) => p.ts >= s.activatedAt - 60e3) })),
      alerts: db.alerts.filter((a) => a.orgId === orgId), audit: db.audit.filter((a) => a.orgId === orgId),
    },
    filename: 'cargex-export.json',
  };
});

// ---------- demo: device simulator console ----------
function simList(user) {
  return db.devices
    .filter((d) => (d.status === 'active' || d.status === 'paused') && (isPlatform(user) || d.orgId === user.orgId))
    .map((d) => {
      const st = db.sim[d.id];
      const s = d.shipmentId && core.shipment(d.shipmentId);
      const lane = st && laneById(st.laneId);
      return {
        device: core.deviceView(d, { withSecret: !isPlatform(user) && ROLE_RANK[user.role] >= ROLE_RANK.operator }),
        orgName: core.org(d.orgId)?.name, shipmentRef: s ? s.reference : null, shipmentId: s ? s.id : null,
        sim: st ? { lane: lane.name, mode: lane.mode, progress: st.km / lane.km, km: Math.round(st.km), totalKm: Math.round(lane.km), state: st.state, buffered: st.buffer.length, forcedOffline: !!st.forcedOffline } : null,
      };
    });
}
route('GET', '/api/demo/devices', ({ user }) => ({ devices: simList(user), sim: db.settings.sim }));
route('POST', '/api/demo/devices/:id/:action', ({ user, params, body }) => {
  need(user, 'operator');
  const d = orgDevice(user, params.id);
  const st = db.sim[d.id];
  if (params.action === 'coverage') {
    if (!st) bad('Label is not on a simulated journey');
    st.forcedOffline = !!body.offline; st.forcePing = true;
  } else if (params.action === 'ping') {
    if (!st) bad('Label is not on a simulated journey');
    st.forcePing = true;
  } else if (params.action === 'fix') {
    if (d.status !== 'active') bad('Label is not active');
    const r = core.ingest(d, [{ ts: Date.now(), lat: body.lat, lng: body.lng, acc: body.acc || 12, src: 'gps', bat: d.battery, mv: true }]);
    return r;
  } else notFound();
  core.markDirty();
  return { ok: true };
});

// ---------- device-facing API (what a physical label calls) ----------
route('POST', '/api/v1/telemetry', ({ req, body }) => {
  const m = String(req.headers.authorization || '').match(/^Device\s+(CGX-[A-Z0-9]{6}):([a-f0-9]{32})$/i);
  if (!m) throw new HttpError(401, 'Device credentials required: Authorization: Device <labelId>:<secret>');
  const d = core.device(m[1].toUpperCase());
  if (!d || !safeEqual(d.secret, m[2].toLowerCase())) throw new HttpError(401, 'Unknown device or bad secret');
  if (d.status !== 'active') return { accepted: 0, config: { state: d.status, sleep: true } };
  const fixes = Array.isArray(body.fixes) ? body.fixes.slice(0, 500) : [body];
  const r = core.ingest(d, fixes);
  const p = PROFILES[d.profile];
  return { ...r, config: { state: 'active', profile: d.profile, movingIntervalMin: p.moving, stationaryIntervalMin: p.stationary } };
}, pub);

// ---------- platform admin (BEACON) ----------
const adminOnly = (user) => { if (!isPlatform(user)) forbid('BEACON platform administrators only'); };
route('GET', '/api/admin/overview', ({ user }) => {
  adminOnly(user);
  const orgs = db.orgs.map((o) => ({ ...o, planInfo: PLANS[o.plan], usage: usage(o.id), openAlerts: db.alerts.filter((a) => a.orgId === o.id && !a.ack).length }));
  const count = (st) => db.devices.filter((d) => d.status === st).length;
  return {
    orgs,
    stock: { in_stock: count('in_stock'), allocated: count('allocated'), active: count('active'), paused: count('paused'), completed: count('completed'), retired: count('retired'), total: db.devices.length },
    // Neutrality: platform view shows label telemetry only, not customer shipment references or cargo descriptions.
    fleet: db.devices.filter((d) => d.status === 'active' && d.last).map((d) => ({ id: d.id, org: core.org(d.orgId)?.name, last: d.last, freshness: core.freshness(d), battery: d.battery })),
    openOrders: db.orders.filter((o) => o.status === 'requested').length,
    sim: db.settings.sim,
    emails: db.outbox.length,
  };
});
route('POST', '/api/admin/orgs', ({ user, body }) => {
  adminOnly(user);
  const name = String(body.name || '').trim();
  if (!name) bad('Organisation name required');
  if (!PLANS[body.plan]) bad('Unknown plan');
  const email = String(body.adminEmail || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad('Valid admin email required');
  if (db.users.some((u) => u.email.toLowerCase() === email)) bad('Email already in use');
  if (String(body.password || '').length < 8) bad('Password must be at least 8 characters');
  const o = { id: core.uid('org'), name, plan: body.plan, status: 'active', country: String(body.country || '').slice(0, 2).toUpperCase(), createdAt: Date.now(), renewsAt: Date.now() + 30 * 86400e3 };
  db.orgs.push(o);
  db.users.push({ id: core.uid('usr'), orgId: o.id, name: String(body.adminName || email), email, role: 'org_admin', pass: hashPassword(body.password), active: true, createdAt: Date.now(), lastLoginAt: null });
  core.audit(user, o.id, 'org.created', `${name} (${body.plan})`);
  return o;
});
route('PATCH', '/api/admin/orgs/:id', ({ user, params, body }) => {
  adminOnly(user);
  const o = core.org(params.id);
  if (!o) notFound();
  if (body.plan) { if (!PLANS[body.plan]) bad('Unknown plan'); o.plan = body.plan; }
  if (body.status) { if (!['active', 'suspended'].includes(body.status)) bad('Invalid status'); o.status = body.status; }
  core.audit(user, o.id, 'org.updated', `plan=${o.plan}, status=${o.status}`);
  return o;
});
route('GET', '/api/admin/devices', ({ user, query }) => {
  adminOnly(user);
  const st = query.get('status'), org = query.get('org');
  return db.devices
    .filter((d) => (!st || d.status === st) && (!org || (org === 'none' ? !d.orgId : d.orgId === org)))
    .map((d) => ({ ...core.deviceView(d, { withClaim: ['in_stock', 'allocated'].includes(d.status) }), orgName: core.org(d.orgId)?.name || null }));
});
route('POST', '/api/admin/devices/batch', ({ user, body }) => {
  adminOnly(user);
  const n = Math.floor(Number(body.count));
  if (!(n >= 1 && n <= 500)) bad('Batch size must be 1–500');
  const dt = new Date();
  const batch = `B-${String(dt.getFullYear()).slice(2)}${String(dt.getMonth() + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 90) + 10)}`;
  const made = Array.from({ length: n }, () => newDevice(db, { batch, createdAt: Date.now() }));
  core.audit(user, null, 'inventory.batch_created', `${batch}: ${n} labels`);
  return { batch, created: made.length };
});
route('POST', '/api/admin/devices/allocate', ({ user, body }) => {
  adminOnly(user);
  const o = core.org(body.orgId);
  if (!o) bad('Choose an organisation');
  let ids = Array.isArray(body.ids) ? body.ids : [];
  if (!ids.length) {
    const n = Math.floor(Number(body.count));
    if (!(n >= 1)) bad('Specify labels or a count');
    ids = db.devices.filter((d) => d.status === 'in_stock').slice(0, n).map((d) => d.id);
    if (ids.length < n) bad(`Only ${ids.length} labels in stock`);
  }
  let k = 0;
  for (const id of ids) { const d = core.device(id); if (d && d.status === 'in_stock') { d.orgId = o.id; d.status = 'allocated'; k++; } }
  core.audit(user, o.id, 'inventory.allocated', `${k} labels → ${o.name}`);
  return { allocated: k };
});
route('POST', '/api/admin/devices/:id/:action', ({ user, params }) => {
  adminOnly(user);
  const d = core.device(params.id);
  if (!d) notFound();
  if (params.action === 'retire') {
    if (d.status === 'active' || d.status === 'paused') bad('Complete the shipment before retiring an active label');
    d.status = 'retired';
  } else if (params.action === 'unallocate') {
    if (d.status !== 'allocated') bad('Only unactivated allocated labels can be returned to stock');
    d.status = 'in_stock'; d.orgId = null;
  } else notFound();
  core.audit(user, d.orgId, `inventory.${params.action}`, d.id);
  return core.deviceView(d);
});
route('GET', '/api/admin/orders', ({ user }) => { adminOnly(user); return db.orders.map((o) => ({ ...o, orgName: core.org(o.orgId)?.name })); });
route('POST', '/api/admin/orders/:id/fulfil', ({ user, params }) => {
  adminOnly(user);
  const o = db.orders.find((x) => x.id === params.id);
  if (!o || o.status !== 'requested') bad('Order not open');
  const stock = db.devices.filter((d) => d.status === 'in_stock');
  const n = Math.min(o.qty, 200); // demo cap: allocate up to 200 physical labels per order
  const dt = new Date();
  const batch = `B-${String(dt.getFullYear()).slice(2)}${String(dt.getMonth() + 1).padStart(2, '0')}-F${Math.floor(Math.random() * 90) + 10}`;
  while (stock.length < n) stock.push(newDevice(db, { batch }));
  stock.slice(0, n).forEach((d) => { d.orgId = o.orgId; d.status = 'allocated'; });
  Object.assign(o, { status: 'fulfilled', fulfilledAt: Date.now(), allocated: n });
  core.audit(user, o.orgId, 'order.fulfilled', `${o.qty} labels (${n} allocated in demo)`);
  return o;
});
route('GET', '/api/admin/outbox', ({ user }) => { adminOnly(user); return db.outbox.slice(0, 300).map((m) => ({ ...m, orgName: core.org(m.orgId)?.name })); });
route('PUT', '/api/admin/sim', ({ user, body }) => {
  adminOnly(user);
  if (typeof body.enabled === 'boolean') db.settings.sim.enabled = body.enabled;
  if (body.speed != null) { const s = Number(body.speed); if (!(s >= 1 && s <= 3600)) bad('Speed 1–3600'); db.settings.sim.speed = s; }
  core.audit(user, null, 'sim.updated', JSON.stringify(db.settings.sim));
  core.emit({ type: 'sim', orgId: null, sim: db.settings.sim });
  return db.settings.sim;
});
route('POST', '/api/admin/reset-demo', ({ user }) => {
  adminOnly(user);
  const keepSessions = db.sessions;
  const fresh = buildSeed();
  for (const k of Object.keys(db)) delete db[k];
  Object.assign(db, fresh);
  // keep the current admin logged in
  const admin = db.users.find((u) => u.role === 'platform_admin');
  for (const [t, s] of Object.entries(keepSessions)) if (s.userId === user.id) db.sessions[t] = { ...s, userId: admin.id };
  if (!IS_VERCEL) store.save(db);
  core.emit({ type: 'reset', orgId: null });
  return { ok: true };
});

// ---------- SSE stream ----------
const clients = new Set();
core.bus.on('event', (ev) => {
  for (const c of clients) {
    if (ev.orgId && !isPlatform(c.user) && c.user.orgId !== ev.orgId) continue;
    if (!ev.orgId && ev.type !== 'sim' && ev.type !== 'reset') continue;
    let payload = ev;
    if (isPlatform(c.user) && ev.type === 'alert') continue; // platform view does not receive customer alert content
    if (isPlatform(c.user) && ev.type === 'position') payload = { type: 'position', orgId: ev.orgId, deviceId: ev.deviceId, device: ev.device };
    c.res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
});
if (!IS_VERCEL) setInterval(() => { for (const c of clients) c.res.write(': ping\n\n'); }, 20000);

// ---------- HTTP plumbing ----------
function authUser(req, url) {
  const h = req.headers.authorization || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : url.searchParams.get('token');
  const s = tok && db.sessions[tok];
  if (!s || s.exp < Date.now()) return {};
  const user = db.users.find((u) => u.id === s.userId && u.active);
  return user ? { user, tok } : {};
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
function serveStatic(req, res, pathname) {
  let file = path.join(PUBLIC, path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(file).pipe(res);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body !== undefined) {
      if (req.body == null || req.body === '') return resolve({});
      if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return resolve(req.body);
      try { return resolve(JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body))); }
      catch { return reject(new HttpError(400, 'Invalid JSON')); }
    }
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 2e6) { reject(new HttpError(413, 'Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new HttpError(400, 'Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const send = (status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  try {
    if (!url.pathname.startsWith('/api/')) return serveStatic(req, res, url.pathname);

    if (url.pathname === '/api/stream') {
      if (IS_VERCEL) return send(501, { error: 'Live stream is unavailable on this serverless deployment; use polling' });
      const { user } = authUser(req, url);
      if (!user) return send(401, { error: 'Unauthorised' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify({ type: 'hello' })}\n\n`);
      const c = { res, user };
      clients.add(c);
      req.on('close', () => clients.delete(c));
      return;
    }

    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.re);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      let auth = {};
      if (r.opts.auth !== false) {
        auth = authUser(req, url);
        if (!auth.user) return send(401, { error: 'Please sign in' });
      }
      const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : {};
      const out = await r.handler({ req, params, query: url.searchParams, body, user: auth.user, tok: auth.tok });
      core.markDirty();
      if (out && out.__csv != null) {
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${out.filename}"` });
        return res.end(out.__csv);
      }
      if (out && out.__json) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${out.filename}"` });
        return res.end(JSON.stringify(out.__json, null, 2));
      }
      return send(200, out ?? { ok: true });
    }
    send(404, { error: 'Not found' });
  } catch (e) {
    if (e instanceof HttpError) return send(e.status, { error: e.message });
    console.error(e);
    send(500, { error: 'Internal error' });
  }
}

function replaceDatabase(next) {
  for (const key of Object.keys(db)) delete db[key];
  Object.assign(db, next);
}

function getDatabase() { return db; }
function tickSimulator(now) { sim.tick(now); }

if (require.main === module) {
  const server = http.createServer(handleRequest);
  server.listen(PORT, () => {
    console.log(`\n  CARGEX MVP running →  http://localhost:${PORT}\n`);
    console.log('  Demo logins (password: demo1234)');
    console.log('   • ops@northwind.demo     customer operator');
    console.log('   • priya@northwind.demo   customer admin');
    console.log('   • dana@atlas.demo        second customer (isolation demo)');
    console.log('   • admin@beacon.demo      BEACON platform admin\n');
  });
  process.on('SIGINT', () => { store.save(db); process.exit(0); });
}

module.exports = { handleRequest, replaceDatabase, getDatabase, tickSimulator, IS_VERCEL };
