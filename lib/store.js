// Minimal JSON-file persistence (debounced, atomic-ish write).
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DIR, 'db.json');

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return null; }
}

function save(db) {
  fs.mkdirSync(DIR, { recursive: true });
  const json = JSON.stringify(db);
  const tmp = FILE + '.tmp';
  try {
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, FILE);
  } catch {
    fs.writeFileSync(FILE, json);
  }
}

let timer = null;
function scheduleSave(db) {
  if (timer) return;
  timer = setTimeout(() => { timer = null; save(db); }, 1500);
}

module.exports = { load, save, scheduleSave, FILE };
