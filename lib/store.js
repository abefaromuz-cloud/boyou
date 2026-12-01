// Simple JSON-file backed data store. No external DB needed.
// Good enough for a single-shop catalog with modest traffic.
// If you outgrow this, swap these functions for real DB calls —
// the rest of the app only talks to this module.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

function filePath(name) {
  return path.join(DATA_DIR, name + '.json');
}

function readJSON(name, fallback) {
  const p = filePath(name);
  if (!fs.existsSync(p)) {
    writeJSON(name, fallback);
    return fallback;
  }
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    console.error(`Failed to parse ${p}, using fallback`, e);
    return fallback;
  }
}

function writeJSON(name, data) {
  const p = filePath(name);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // atomic-ish write: write to temp then rename
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}

module.exports = { readJSON, writeJSON, DATA_DIR };
