// Builds a fresh demo database with two customer organisations, label stock,
// historical journeys (generated with the same model the live simulator uses) and users.
const crypto = require('crypto');
const { createCore } = require('./core');
const { laneById } = require('./lanes');
const { makeFix } = require('./sim');
const { profileInterval } = require('./profiles');
const geo = require('./geo');
const { hashPassword } = require('./auth');

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rnd = (n) => Array.from({ length: n }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join('');
const digits = (n) => Array.from({ length: n }, () => crypto.randomInt(10)).join('');

function newDevice(db, over = {}) {
  let id;
  do { id = `CGX-${rnd(6)}`; } while (db.devices.some((d) => d.id === id));
  const d = {
    id, claim: rnd(4), secret: crypto.randomBytes(16).toString('hex'),
    orgId: null, status: 'in_stock', battery: 100, profile: 'adaptive',
    hw: 'CGX-L1 · LTE-M/NB-IoT + GNSS · 650 mAh', fw: '1.4.2',
    iccid: `8988228${digits(12)}`, imei: `35${digits(13)}`,
    createdAt: Date.now(), batch: over.batch || 'B-2611-01', shipmentId: null, flags: {},
    ...over,
  };
  db.devices.push(d);
  return d;
}

function emptyDb() {
  return {
    version: 1,
    settings: { sim: { enabled: true, speed: 120 } },
    orgs: [], users: [], devices: [], shipments: [], positions: {}, alerts: [], outbox: [],
    audit: [], orders: [], sessions: {}, sim: {}, rules: {},
  };
}

function seedJourney(core, o) {
  const { db } = core;
  const now = o.now;
  const lane = laneById(o.laneId);
  const start = now - o.startedH * 3600e3;
  const end = o.completedH ? now - o.completedH * 3600e3 : now;
  const d = o.device;
  const last = lane.points[lane.points.length - 1];
  const sh = {
    id: core.uid('shp'), orgId: d.orgId, reference: o.ref, description: o.desc,
    origin: lane.origin, destination: lane.dest, destLat: last[0], destLng: last[1],
    mode: lane.mode, laneId: lane.id, deviceId: d.id, status: 'active',
    createdAt: start, activatedAt: start, activatedBy: o.by, arrivedAt: null, completedAt: null,
  };
  db.shipments.push(sh);
  Object.assign(d, { status: 'active', shipmentId: sh.id, profile: o.profile, activatedAt: start, battery: o.battery0 ?? 100, flags: {}, anchor: null });
  core.createAlert(d.orgId, { type: 'activation', severity: 'info', message: `${sh.reference} · Label ${d.id} activated by ${o.by}`, shipmentId: sh.id, deviceId: d.id, ts: start, ref: sh.reference });
  core.audit({ name: o.by, email: o.byEmail, role: 'operator' }, d.orgId, 'label.activated', `${d.id} → ${sh.reference}`);
  db.audit[0].ts = start;

  const kmAt = (time) => Math.min(lane.km, Math.max(0, (time - start) / 3600e3 - (o.dwellH || 0)) * lane.speedKmh);
  const moveStart = start + (o.dwellH || 0) * 3600e3;
  let t = start;
  let buffer = [];
  let lastT = start;
  while (t <= end) {
    const km = kmAt(t);
    const moving = t > moveStart && km < lane.km;
    if (!geo.inFlight(lane, km)) {
      const cov = geo.covered(lane, km);
      const fix = makeFix(lane, km, moving, d, t, cov);
      if (cov) { core.ingest(d, [...buffer.map((b) => ({ ...b, buffered: true })), fix], t); buffer = []; }
      else buffer.push(fix);
    }
    lastT = t;
    let next = t + profileInterval(o.profile, moving) * 60e3 * (0.92 + Math.random() * 0.16);
    // event-triggered report on motion start (accelerometer wake)
    if (t < moveStart && next > moveStart + 60e3) next = moveStart + 60e3;
    t = next;
  }
  const km = kmAt(end);

  if (o.completedH) {
    Object.assign(sh, { status: 'completed', completedAt: end });
    d.status = 'completed';
    core.createAlert(d.orgId, { type: 'completed', severity: 'info', message: `${sh.reference} · Shipment completed; label ${d.id} retired`, shipmentId: sh.id, deviceId: d.id, ts: end, ref: sh.reference });
  } else {
    db.sim[d.id] = { laneId: lane.id, km, buffer, lastFixAt: lastT, forcedOffline: false, state: buffer.length ? 'buffering' : 'online' };
  }
  return sh;
}

function buildSeed() {
  const db = emptyDb();
  const core = createCore(db);
  const now = Date.now();
  const day = 86400e3;
  const pw = hashPassword('demo1234');

  db.orgs.push(
    { id: 'org_northwind', name: 'Northwind Freight Forwarders', plan: 'growth', status: 'active', country: 'IN', createdAt: now - 120 * day, renewsAt: now + 18 * day },
    { id: 'org_atlas', name: 'Atlas Logistics Ltd', plan: 'starter', status: 'active', country: 'US', createdAt: now - 45 * day, renewsAt: now + 9 * day },
  );
  const user = (orgId, name, email, role) => db.users.push({ id: core.uid('usr'), orgId, name, email, role, pass: pw, active: true, createdAt: now - 60 * day, lastLoginAt: null });
  user(null, 'BEACON Operations', 'admin@beacon.demo', 'platform_admin');
  user('org_northwind', 'Priya Sharma', 'priya@northwind.demo', 'org_admin');
  user('org_northwind', 'Arjun Mehta', 'ops@northwind.demo', 'operator');
  user('org_northwind', 'Client Viewer', 'viewer@northwind.demo', 'viewer');
  user('org_atlas', 'Dana Brooks', 'dana@atlas.demo', 'org_admin');
  user('org_atlas', 'Sam Ortiz', 'ops@atlas.demo', 'operator');

  // label stock
  const alloc = (orgId, n, batch) => Array.from({ length: n }, () => newDevice(db, { orgId, status: orgId ? 'allocated' : 'in_stock', batch, createdAt: now - 30 * day }));
  const nw = alloc('org_northwind', 18, 'B-2611-01');
  const at = alloc('org_atlas', 9, 'B-2611-02');
  alloc(null, 30, 'B-2612-01');
  alloc(null, 2, 'B-2610-07').forEach((d) => { d.status = 'retired'; });

  const N = { by: 'Arjun Mehta', byEmail: 'ops@northwind.demo', now };
  const A = { by: 'Sam Ortiz', byEmail: 'ops@atlas.demo', now };
  seedJourney(core, { ...N, device: nw[0], ref: 'NWF-24001', desc: "40' HC · consumer electronics (PO 88412)", laneId: 'SHA-RTM', profile: 'adaptive', startedH: 302 });
  seedJourney(core, { ...N, device: nw[1], ref: 'NWF-24002', desc: "2 × 20' · basmati rice", laneId: 'NSA-JEA', profile: 'adaptive', startedH: 62 });
  seedJourney(core, { ...N, device: nw[2], ref: 'NWF-24003', desc: 'FTL · temperature-sensitive pharma cartons', laneId: 'DEL-BOM', profile: 'high', startedH: 14 });
  seedJourney(core, { ...N, device: nw[3], ref: 'NWF-24004', desc: 'AOG aircraft spare parts · 3 pallets', laneId: 'FRA-JFK', profile: 'adaptive', startedH: 5, dwellH: 1.5 });
  seedJourney(core, { ...N, device: nw[4], ref: 'NWF-23950', desc: 'Industrial machinery · released from customs hold', laneId: 'BOM-BLR', profile: 'fixed_1h', startedH: 68 * 24 + 8, dwellH: 68 * 24, battery0: 86 });
  seedJourney(core, { ...N, device: nw[5], ref: 'NWF-23990', desc: "20' · auto components", laneId: 'MAA-SIN', profile: 'adaptive', startedH: 10 * 24, completedH: 4 * 24 });
  seedJourney(core, { ...A, device: at[0], ref: 'ATL-5501', desc: '53\' trailer · retail replenishment', laneId: 'LAX-CHI', profile: 'adaptive', startedH: 20 });
  seedJourney(core, { ...A, device: at[1], ref: 'ATL-5502', desc: 'Short-sea · machine parts', laneId: 'HAM-FXT', profile: 'adaptive', startedH: 9 });
  seedJourney(core, { ...A, device: at[2], ref: 'ATL-5490', desc: 'Air freight · luxury goods', laneId: 'DXB-LHR', profile: 'adaptive', startedH: 72, completedH: 60 });

  // historical alerts older than a day are acknowledged
  for (const a of db.alerts) if (now - a.ts > day) a.ack = true;
  db.alerts.sort((a, b) => b.ts - a.ts);
  db.outbox.sort((a, b) => b.ts - a.ts);

  db.orders.push(
    { id: core.uid('ord'), orgId: 'org_northwind', qty: 20, unitPrice: 14.9, total: 298, status: 'fulfilled', requestedBy: 'Priya Sharma', ts: now - 32 * day, fulfilledAt: now - 30 * day, note: 'Pilot batch' },
    { id: core.uid('ord'), orgId: 'org_atlas', qty: 1000, unitPrice: 11.5, total: 11500, status: 'requested', requestedBy: 'Dana Brooks', ts: now - 2 * day, note: 'Q1 peak season' },
  );
  core.audit({ name: 'BEACON Operations', role: 'platform_admin' }, null, 'demo.seeded', 'Demo data generated');
  db.audit.sort((a, b) => b.ts - a.ts);
  return db;
}

module.exports = { buildSeed, newDevice };
