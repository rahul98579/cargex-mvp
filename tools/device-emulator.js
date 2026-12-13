// Emulates a physical CARGEX label talking to the device API over HTTP.
// Usage: node tools/device-emulator.js <LABEL_ID> <SECRET> [baseUrl]
// Get the ID + secret from Device simulator -> "Device → platform API" panel
// (activate a label with "Demo journey: None" first).
const [, , id, secret, base = 'http://localhost:3000'] = process.argv;
if (!id || !secret) {
  console.log('Usage: node tools/device-emulator.js <LABEL_ID> <SECRET> [baseUrl]');
  process.exit(1);
}

// Walks a small loop around Dubai, buffering every 4th cycle to show offline upload.
let lat = 25.2048, lng = 55.2708, bat = 100, n = 0;
const buffer = [];

async function cycle() {
  n++;
  lat += (Math.random() - 0.3) * 0.01;
  lng += (Math.random() - 0.3) * 0.01;
  bat = Math.max(0, bat - 0.05);
  const fix = { ts: Date.now(), lat, lng, acc: Math.round(5 + Math.random() * 15), src: 'gps', bat: +bat.toFixed(2), temp: 28 + Math.random() * 3, mv: true };
  const offline = n % 6 === 4 || n % 6 === 5;
  if (offline) {
    buffer.push(fix);
    console.log(`[${n}] no coverage, buffered (${buffer.length} on device)`);
    return;
  }
  const fixes = [...buffer.splice(0).map((f) => ({ ...f, buffered: true })), fix];
  const res = await fetch(`${base}/api/v1/telemetry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Device ${id}:${secret}` },
    body: JSON.stringify({ fixes }),
  });
  console.log(`[${n}] uploaded ${fixes.length} fix(es) → ${res.status}`, await res.text());
}

console.log(`Emulating ${id} → ${base} (Ctrl+C to stop)`);
cycle();
setInterval(() => cycle().catch((e) => console.error(e.message)), 10000);
