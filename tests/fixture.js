// A small made-up server for the tests. No real message is in this file.

const CFG = require('../lib/year').apply(require('../config/wrapped.json'), 2026);

let next = 1000;
const A = { id: '11', u: 'alice', g: 'Alice' };
const B = { id: '22', u: 'bob', g: 'Bob' };
const C = { id: '33', u: 'cara', g: null };
const JOHNNY = { id: '99', u: 'Ask-Johnny', g: null, bot: true };

function msg(author, t, c, extra) {
  return Object.assign({
    id: String(next++), ch: 'c1', t, type: 0,
    a: { id: author.id, u: author.u, g: author.g || null, bot: !!author.bot }, c: c || '',
  }, extra || {});
}

function config(thresholds) {
  const cfg = JSON.parse(JSON.stringify(CFG));
  Object.assign(cfg.thresholds, thresholds || {});
  return cfg;
}

const scan = { guild: 'Testville', scannedAt: '2026-12-22T12:00:00.000Z', channels: [{ id: 'c1', name: 'general' }, { id: 'c2', name: 'dumps' }], unreadable: [{ name: 'lounge' }] };
const members = [
  { id: '11', u: 'alice', g: 'Alice', nick: 'Big Al', bot: false, joined: '2026-09-18T12:00:00.000Z' },
  { id: '22', u: 'bob', g: 'Bob', nick: null, bot: false, joined: '2026-09-18T12:00:00.000Z' },
  { id: '33', u: 'cara', g: null, nick: null, bot: false, joined: '2026-09-18T12:00:00.000Z' },
  { id: '44', u: 'silent', g: 'Silent Sam', nick: null, bot: false, joined: '2026-09-18T12:00:00.000Z' },
  { id: '99', u: 'Ask-Johnny', g: null, nick: null, bot: true, joined: '2026-09-18T12:00:00.000Z' },
];
const stop = ['the', 'a', 'is', 'and', 'to', 'it'];

module.exports = { A, B, C, JOHNNY, msg, config, scan, members, stop };
