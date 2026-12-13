// Core domain logic: telemetry ingestion, alert engine, audit, views.
const EventEmitter = require('events');
const crypto = require('crypto');
const geo = require('./geo');
const { laneById } = require('./lanes');
const { profileInterval, PROFILES } = require('./profiles');

const DEFAULT_RULES = {
  lowBattery: 20,
  noReportHours: 12,
  inactivityHours: 48,
  arrivalRadiusKm: 30,
  email: {
    activation: false, movement_start: false, low_battery: true, no_report: true,
    reporting_restored: false, reconnected: false, inactivity: true, arrival: true, completed: false,
  },
};

const ALERT_TYPES = {
  activation: 'Label activated',
  movement_start: 'Movement started',
  low_battery: 'Low battery',
  no_report: 'No report received',
  reporting_restored: 'Reporting restored',
  reconnected: 'Buffered positions delivered',
  inactivity: 'Prolonged inactivity',
  arrival: 'Arrived near destination',
  completed: 'Shipment completed',
};

const uid = (p) => `${p}_${crypto.randomBytes(5).toString('hex')}`;

function createCore(db) {
  const bus = new EventEmitter();
  bus.setMaxListeners(500);
  let dirtyCb = () => {};
  const markDirty = () => dirtyCb();

  const org = (id) => db.orgs.find((o) => o.id === id);
  const device = (id) => db.devices.find((d) => d.id === id);
  const shipment = (id) => db.shipments.find((s) => s.id === id);
  const scale = () => (db.settings.sim.enabled ? db.settings.sim.speed : 1);

  function rules(orgId) {
    const r = db.rules[orgId] || {};
    return { ...DEFAULT_RULES, ...r, email: { ...DEFAULT_RULES.email, ...(r.email || {}) } };
  }

  const emit = (ev) => bus.emit('event', ev);

  function audit(actor, orgId, action, detail) {
    db.audit.unshift({
      id: uid('aud'), ts: Date.now(), orgId: orgId || null,
      actor: actor ? { id: actor.id, name: actor.name, email: actor.email, role: actor.role } : { name: 'System' },
      action, detail: detail || '',
    });
    if (db.audit.length > 5000) db.audit.length = 5000;
    markDirty();
  }

  function createAlert(orgId, a) {
    const al = {
      id: uid('alt'), orgId, ts: a.ts || Date.now(), type: a.type, severity: a.severity || 'info',
      title: a.title || ALERT_TYPES[a.type] || a.type, message: a.message || '',
      shipmentId: a.shipmentId || null, deviceId: a.deviceId || null, ack: false,
    };
    db.alerts.unshift(al);
    if (db.alerts.length > 3000) db.alerts.length = 3000;
    const r = rules(orgId);
    if (r.email[a.type]) {
      const to = db.users.filter((u) => u.orgId === orgId && u.active && ['org_admin', 'operator'].includes(u.role)).map((u) => u.email);
      if (to.length) {
        db.outbox.unshift({ id: uid('eml'), ts: al.ts, orgId, to, subject: `[CARGEX] ${al.title}: ${a.ref || ''}`.trim(), body: al.message, alertId: al.id, kind: 'alert', delivery: 'simulated' });
        if (db.outbox.length > 1000) db.outbox.length = 1000;
      }
    }
    emit({ type: 'alert', orgId, alert: al });
    markDirty();
    return al;
  }

  function alertFor(d, type, severity, message, ts) {
    const sh = d.shipmentId ? shipment(d.shipmentId) : null;
    const ref = sh ? sh.reference : d.id;
    return createAlert(d.orgId, { type, severity, message: `${ref} · ${message}`, shipmentId: sh && sh.id, deviceId: d.id, ts, ref });
  }

  // ---- Telemetry ingestion (used by HTTP device API, simulator and seed) ----
  function ingest(d, fixes, rx = Date.now()) {
    if (!Array.isArray(fixes) || !fixes.length) return { accepted: 0 };
    const sh = d.shipmentId ? shipment(d.shipmentId) : null;
    const r = rules(d.orgId);
    const list = db.positions[d.id] || (db.positions[d.id] = []);
    const added = [];
    let buffered = 0;
    d.flags = d.flags || {};

    const clean = fixes
      .map((f) => ({ ...f, ts: Number(f.ts) || rx, lat: Number(f.lat), lng: Number(f.lng) }))
      .filter((f) => Number.isFinite(f.lat) && Number.isFinite(f.lng) && Math.abs(f.lat) <= 90 && Math.abs(f.lng) <= 180 && f.ts <= rx + 60e3)
      .sort((a, b) => a.ts - b.ts);

    for (const f of clean) {
      const p = {
        ts: f.ts, rx, lat: +f.lat.toFixed(5), lng: +f.lng.toFixed(5),
        acc: Math.max(1, Math.round(Number(f.acc) || 25)), src: f.src === 'cell' ? 'cell' : 'gps',
        bat: f.bat != null ? +Number(f.bat).toFixed(2) : null, temp: f.temp != null ? +Number(f.temp).toFixed(1) : null,
        mv: !!f.mv, buf: !!f.buffered || rx - f.ts > 15 * 60e3,
      };
      if (p.buf) buffered++;
      list.push(p);
      added.push(p);

      // movement detection (anchor + accuracy-aware threshold)
      const here = [p.lat, p.lng];
      const thr = Math.max(2, (p.acc / 1000) * 1.5);
      if (!d.anchor) { d.anchor = here; d.lastMovedAt = p.ts; }
      else if (geo.hav(d.anchor, here) > thr) {
        d.anchor = here; d.lastMovedAt = p.ts;
        if (d.flags.inactive) d.flags.inactive = false;
        if (!d.flags.moved) { d.flags.moved = true; alertFor(d, 'movement_start', 'info', 'Movement detected after activation', p.ts); }
      }
      // arrival detection
      if (sh && sh.destLat != null && !sh.arrivedAt && geo.hav(here, [sh.destLat, sh.destLng]) <= r.arrivalRadiusKm) {
        sh.arrivedAt = p.ts;
        alertFor(d, 'arrival', 'success', `Label reported within ${r.arrivalRadiusKm} km of ${sh.destination}`, p.ts);
      }
    }
    if (list.length > 1 && added.length && added[0].ts < list[list.length - added.length - 1]?.ts) list.sort((a, b) => a.ts - b.ts);
    if (list.length > 20000) list.splice(0, list.length - 20000);

    const last = list[list.length - 1];
    if (last) {
      d.last = { lat: last.lat, lng: last.lng, acc: last.acc, src: last.src, ts: last.ts, mv: last.mv, temp: last.temp };
      d.lastFixAt = last.ts;
      if (last.bat != null) d.battery = last.bat;
    }
    d.lastRxAt = rx;

    if (d.flags.noReport) {
      d.flags.noReport = false;
      alertFor(d, 'reporting_restored', 'info', buffered ? `Device back online; ${buffered} buffered position(s) uploaded` : 'Device back online', rx);
    } else if (buffered > 1) {
      alertFor(d, 'reconnected', 'info', `${buffered} buffered position(s) uploaded after coverage gap`, rx);
    }
    if (d.battery != null && d.battery <= r.lowBattery && !d.flags.lowBattery) {
      d.flags.lowBattery = true;
      alertFor(d, 'low_battery', 'warning', `Battery at ${Math.round(d.battery)}% (threshold ${r.lowBattery}%)`, rx);
    }

    emit({ type: 'position', orgId: d.orgId, deviceId: d.id, shipmentId: d.shipmentId, points: added, device: deviceView(d) });
    markDirty();
    return { accepted: added.length, buffered };
  }

  // ---- Periodic alert checks ----
  function checkAlerts(now = Date.now()) {
    const k = scale();
    for (const d of db.devices) {
      if (d.status !== 'active' || !d.orgId) continue;
      d.flags = d.flags || {};
      const r = rules(d.orgId);
      const sh = d.shipmentId ? shipment(d.shipmentId) : null;
      const ref = d.lastRxAt || d.activatedAt;
      if (ref && now - ref > (r.noReportHours * 3600e3) / k && !d.flags.noReport) {
        d.flags.noReport = true;
        const mode = sh ? sh.mode : null;
        const hint = mode === 'air' ? 'Likely in flight mode (transmitter disabled while airborne).'
          : mode === 'sea' ? 'Likely outside cellular coverage at sea; positions are buffered on the label and uploaded on reconnection.'
          : 'Check for coverage loss, obstruction or depleted battery.';
        alertFor(d, 'no_report', 'critical', `No report for over ${r.noReportHours} h. ${hint}`, now);
      }
      if (sh && !sh.arrivedAt && d.lastMovedAt && d.lastFixAt && d.lastFixAt - d.lastMovedAt > (r.inactivityHours * 3600e3) / k && !d.flags.inactive) {
        d.flags.inactive = true;
        alertFor(d, 'inactivity', 'warning', `No movement for over ${r.inactivityHours} h`, now);
      }
    }
  }

  // ---- Views ----
  function freshness(d, now = Date.now()) {
    if (d.status !== 'active') return d.status;
    if (!d.lastFixAt) return 'awaiting';
    const moving = d.last ? d.last.mv : true;
    const expected = (profileInterval(d.profile, moving) * 60e3) / scale();
    const age = now - d.lastFixAt;
    if (d.flags && d.flags.noReport) return 'no_signal';
    return age <= expected * 2.5 + 5000 ? 'live' : 'last_known';
  }

  function deviceView(d, opts = {}) {
    const v = {
      id: d.id, orgId: d.orgId, status: d.status, battery: d.battery != null ? Math.round(d.battery * 10) / 10 : null,
      profile: d.profile, profileLabel: (PROFILES[d.profile] || {}).label, hw: d.hw, fw: d.fw, batch: d.batch,
      iccid: d.iccid, imei: d.imei, createdAt: d.createdAt, activatedAt: d.activatedAt || null,
      shipmentId: d.shipmentId || null, last: d.last || null, lastFixAt: d.lastFixAt || null, lastRxAt: d.lastRxAt || null,
      freshness: freshness(d), simulated: !!db.sim[d.id],
    };
    if (opts.withClaim) v.code = `${d.id}-${d.claim}`;
    if (opts.withSecret) v.secret = d.secret;
    return v;
  }

  function progressOf(s) {
    if (s.arrivedAt || s.status === 'completed') return 1;
    const st = db.sim[s.deviceId];
    const lane = s.laneId && laneById(s.laneId);
    if (st && lane) return Math.min(1, st.km / lane.km);
    return null;
  }

  function shipmentView(s) {
    const d = device(s.deviceId);
    return { ...s, device: d ? deviceView(d) : null, progress: progressOf(s) };
  }

  return {
    db, bus, emit, uid, org, device, shipment, rules, scale, audit, createAlert, alertFor, ingest, checkAlerts,
    freshness, deviceView, shipmentView, onDirty: (cb) => { dirtyCb = cb; }, markDirty,
  };
}

module.exports = { createCore, DEFAULT_RULES, ALERT_TYPES };
