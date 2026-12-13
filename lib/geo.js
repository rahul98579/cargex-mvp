// Geo helpers: distance, interpolation along a lane, coverage model.
const R = 6371;
const toR = Math.PI / 180;

function hav(a, b) {
  const dLat = (b[0] - a[0]) * toR;
  const dLng = (b[1] - a[1]) * toR;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * toR) * Math.cos(b[0] * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

function prepare(lane) {
  const cum = [0];
  for (let i = 1; i < lane.points.length; i++) cum.push(cum[i - 1] + hav(lane.points[i - 1], lane.points[i]));
  lane.cum = cum;
  lane.km = cum[cum.length - 1];
  return lane;
}

function pointAt(lane, km) {
  km = Math.max(0, Math.min(lane.km, km));
  const { cum, points } = lane;
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < km) i++;
  const segLen = cum[i + 1] - cum[i] || 1;
  const f = (km - cum[i]) / segLen;
  const a = points[i], b = points[i + 1];
  return { lat: a[0] + (b[0] - a[0]) * f, lng: a[1] + (b[1] - a[1]) * f, seg: i };
}

function inFlight(lane, km) {
  return lane.mode === 'air' && km >= 25 && km <= lane.km - 25;
}

// Cellular coverage model used by the simulator.
// road: covered except defined dead zones; air: only on the ground;
// sea: coastal coverage near flagged waypoints, none in open ocean.
function covered(lane, km) {
  if (lane.mode === 'road') return !(lane.deadZones || []).some(([a, b]) => km >= a && km <= b);
  if (lane.mode === 'air') return !inFlight(lane, km);
  const p = pointAt(lane, km);
  const a = lane.points[p.seg], b = lane.points[p.seg + 1];
  if (a[2] && b[2]) return true;
  const here = [p.lat, p.lng];
  return (a[2] && hav(here, a) < 60) || (b[2] && hav(here, b) < 60);
}

module.exports = { hav, prepare, pointAt, covered, inFlight };
