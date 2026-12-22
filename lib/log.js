// The logger. JSON lines to logs/wrapped.log, one rollover, and a short console mirror.
// Borrowed from ask-johnny lib/log.js. It never receives the token or message text.

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'logs');
const FILE = path.join(DIR, 'wrapped.log');
const PREV = path.join(DIR, 'wrapped.log.1');
const MAX_BYTES = 2_000_000;

let quiet = false;
let warned = false;

function roll() {
  try {
    if (fs.statSync(FILE).size < MAX_BYTES) return;
    fs.rmSync(PREV, { force: true });
    fs.renameSync(FILE, PREV);
  } catch (_) { /* no file yet */ }
}

function write(level, event, fields) {
  const line = Object.assign({ t: new Date().toISOString(), level, event }, fields || {});
  if (!quiet || level === 'error') {
    const summary = Object.entries(fields || {})
      .map(([k, v]) => k + '=' + (typeof v === 'string' ? v : JSON.stringify(v))).join(' ');
    const out = level.toUpperCase() + ' ' + event + (summary ? ' ' + summary : '');
    if (level === 'error') console.error(out); else console.log(out);
  }
  try {
    fs.mkdirSync(DIR, { recursive: true });
    roll();
    fs.appendFileSync(FILE, JSON.stringify(line) + '\n');
  } catch (err) {
    if (!warned) { warned = true; console.error('[log] file logging is off: ' + err.message); }
  }
}

module.exports = {
  info: (e, f) => write('info', e, f),
  warn: (e, f) => write('warn', e, f),
  error: (e, f) => write('error', e, f),
  setQuiet: v => { quiet = !!v; },
  FILE,
};
