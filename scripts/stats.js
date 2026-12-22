// stats — reads the saved scan in data/ and writes out/stats.json. No network.
//
// Run:  node scripts/stats.js
// Exit code: 0 = written.  1 = no scan to read, or a failure (printed and logged).

const fs = require('fs');
const path = require('path');

const log = require('../lib/log');
const { compute } = require('../lib/stats');
const CFG = require('../lib/year').load();
const STOP = require('../config/stopwords.json').words;

const DATA = CFG.paths.data;
const OUT = CFG.paths.out;

function readJson(file, fallback) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback;
}

function readLines(file) {
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
}

try {
  const scan = readJson(path.join(DATA, 'scan.json'), null);
  if (!scan) throw new Error('no scan found for ' + CFG.year + '. Run the scan first.');
  const messages = [];
  const dir = path.join(DATA, 'messages');
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.jsonl')) continue;
    for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) if (line) messages.push(JSON.parse(line));
  }
  const stats = compute({
    messages, scan, cfg: CFG, stopwords: STOP,
    members: readJson(path.join(DATA, 'members.json'), null),
    hiddenWords: readJson(CFG.paths.hiddenWords, null),
    reactions: readLines(path.join(DATA, 'reactions.jsonl')),
  });
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'stats.json'), JSON.stringify(stats, null, 1));
  console.log('STATS DONE  messages from people: ' + stats.server.messages + '  from bots: ' + stats.server.botMessages
    + '  members: ' + stats.members.length + '  with a message: ' + stats.server.peopleWhoWrote);
  log.setQuiet(true);
  log.info('stats_done', { messages: stats.server.messages, members: stats.members.length });
} catch (err) {
  console.error('FAILED: ' + err.message);
  log.error('stats_failed', { error: err.message });
  process.exit(1);
}
