// scan-reactions — reads WHO gave each reaction, for the messages already saved by the scan.
//
// A saved message says how many of each reaction it has, not who gave them. This asks Discord for
// the givers, one reaction at a time, and writes data/reactions.jsonl.
//
// READ-ONLY: GET requests only. It reads only channels the scan already read in Hangout.
// It is slow on purpose (one request at a time): about one request for each reacted message.
//
// Run:  node scripts/scan-reactions.js
// Exit code: 0 = done.  1 = refused or failed (the reason is printed and logged).

const fs = require('fs');
const path = require('path');

const log = require('../lib/log');
const env = require('../lib/env');
const { client } = require('../lib/discord');
const CFG = require('../lib/year').load();

const DATA = CFG.paths.data;

(async () => {
  const scanFile = path.join(DATA, 'scan.json');
  if (!fs.existsSync(scanFile)) { console.error('REFUSED: no scan found. Run the scan first.'); process.exit(1); }
  const scan = JSON.parse(fs.readFileSync(scanFile, 'utf8'));
  const secrets = env.load(CFG.envFile);
  const api = client(CFG, secrets.BOT_TOKEN);
  log.setQuiet(true);

  const todo = [];
  for (const c of scan.channels) {
    const file = path.join(DATA, 'messages', c.id + '.jsonl');
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line) continue;
      const m = JSON.parse(line);
      for (const r of m.rx || []) todo.push({ id: m.id, ch: m.ch, by: m.a.id, n: r.n, eid: r.id, count: r.c });
    }
  }
  console.log('reactions to read: ' + todo.length + ' (about ' + Math.ceil(todo.length * (CFG.requestGapMs + 150) / 60000) + ' minutes)');

  const tmp = path.join(DATA, 'reactions.jsonl.tmp');
  const out = fs.createWriteStream(tmp);
  let done = 0, failed = 0, givers = 0;
  for (const r of todo) {
    const emoji = encodeURIComponent(r.eid ? r.n + ':' + r.eid : r.n);
    try {
      const users = [];
      let after = '';
      for (let page = 0; page < 20; page++) {
        const batch = await api.get('/channels/' + r.ch + '/messages/' + r.id + '/reactions/' + emoji + '?limit=100' + after);
        for (const u of batch) users.push(u.id);
        if (batch.length < 100) break;
        after = '&after=' + batch[batch.length - 1].id;
      }
      givers += users.length;
      out.write(JSON.stringify({ id: r.id, by: r.by, e: r.eid ? ':' + r.n + ':' : r.n, users }) + '\n');
    } catch (err) {
      failed++;
      log.warn('reaction_unreadable', { status: err.status || null });
    }
    if (++done % 200 === 0) console.log('  ' + done + ' of ' + todo.length);
  }
  await new Promise(res => out.end(res));
  fs.renameSync(tmp, path.join(DATA, 'reactions.jsonl'));
  console.log('REACTIONS DONE  read: ' + (done - failed) + '  could not read: ' + failed + '  givers found: ' + givers);
  log.info('reactions_done', { read: done - failed, failed, givers });
})().catch(err => {
  console.error('FAILED: ' + err.message);
  log.error('reactions_failed', { error: err.message });
  process.exit(1);
});
