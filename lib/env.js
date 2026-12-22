// Reads exactly two keys from Johnny's .env: BOT_TOKEN and GUILD_ID. Nothing else leaves the file.
// The values go to the caller only. They are never printed and never logged.

const fs = require('fs');
const path = require('path');

const WANTED = ['BOT_TOKEN', 'GUILD_ID'];

function load(envFile) {
  const file = path.resolve(__dirname, '..', envFile);
  if (!fs.existsSync(file)) throw new Error('no .env file at the configured envFile path');
  const out = {};
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/.exec(raw);
    if (!m || !WANTED.includes(m[1])) continue;
    out[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

module.exports = { load };
