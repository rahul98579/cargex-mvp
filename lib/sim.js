// Journey simulator: stands in for physical labels during the demo.
// Each simulated label moves along a lane, takes fixes on its reporting profile,
// buffers fixes while out of coverage, stays silent in flight, and uploads
// through the same ingest() path as a real device.
const geo = require('./geo');
const { laneById } = require('./lanes');
const { profileInterval, BATTERY } = require('./profiles');

const rand = (a, b) => a + Math.random() * (b - a);

function makeFix(lane, km, moving, d, ts, isCovered) {
  const p = geo.pointAt(lane, km);
  let src = 'gps';
  let acc = rand(5, 25);
  const r = Math.random();
  // GNSS often blocked inside container stacks -> network (cell) location when coverage exists
  if (isCovered && lane.mode === 'sea' && r < 0.4) { src = 'cell'; acc = rand(500, 2500); }
  else if (isCovered && lane.mode === 'road' && r < 0.08) { src = 'cell'; acc = rand(300, 1500); }
  const off = acc * rand(0.1, 0.7);
  const brg = rand(0, Math.PI * 2);
  const lat = p.lat + (off * Math.cos(brg)) / 111320;
  const lng = p.lng + (off * Math.sin(brg)) / (111320 * Math.cos((p.lat * Math.PI) / 180));
  const drain = ((BATTERY.mahPerReport * (src === 'cell' ? 0.7 : 1)) / BATTERY.capacityMah) * 100;
  d.battery = Math.max(0, (d.battery ?? 100) - drain);
  const temp = (lane.mode === 'air' ? 18 : 31 - 0.42 * Math.abs(p.lat)) + rand(-2, 2);
  return { ts, lat, lng, acc: Math.round(acc), src, bat: +d.battery.toFixed(2), temp: +temp.toFixed(1), mv: moving };
}

function createSim(core) {
  const { db } = core;
  let last = Date.now();
  let timer = null;

  function report(d, st, lane, moving, now) {
    st.lastFixAt = now;
    if (d.battery != null && d.battery <= 0) { st.state = 'depleted'; return; }
    if (geo.inFlight(lane, st.km)) { st.state = 'flight'; return; }
    const cov = !st.forcedOffline && geo.covered(lane, st.km);
    const fix = makeFix(lane, st.km, moving, d, now, cov);
    if (cov) {
      core.ingest(d, [...st.buffer.map((b) => ({ ...b, buffered: true })), fix], now);
      st.buffer = [];
      st.state = st.km >= lane.km ? 'arrived' : 'online';
    } else {
      st.buffer.push(fix);
      if (st.buffer.length > 2000) st.buffer.shift();
      st.state = 'buffering';
      core.markDirty();
    }
  }

  function tick(now = Date.now()) {
    const savedTick = Number(db.settings.sim.lastTickAt);
    const dt = Math.max(0, now - (Number.isFinite(savedTick) && savedTick > 0 ? savedTick : last));
    last = now;
    db.settings.sim.lastTickAt = now;
    const { enabled, speed } = db.settings.sim;
    if (!enabled) return;
    for (const [id, st] of Object.entries(db.sim)) {
      const d = core.device(id);
      if (!d || d.status !== 'active') continue;
      const lane = laneById(st.laneId);
      if (!lane) continue;
      const before = st.km;
      if (st.km < lane.km) st.km = Math.min(lane.km, st.km + (lane.speedKmh * dt * speed) / 3600e3);
      const moving = st.km > before;
      const interval = (profileInterval(d.profile, moving) * 60e3) / speed;
      if (st.forcePing || now - (st.lastFixAt || 0) >= interval) {
        st.forcePing = false;
        report(d, st, lane, moving, now);
      }
    }
    core.checkAlerts(now);
  }

  return {
    start() { if (!timer) { last = Date.now(); db.settings.sim.lastTickAt = last; timer = setInterval(tick, 2000); } },
    stop() { clearInterval(timer); timer = null; },
    tick,
  };
}

module.exports = { createSim, makeFix };
