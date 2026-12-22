const test = require('node:test');
const assert = require('node:assert/strict');

const { assign, fill, test: cond, FMT } = require('../lib/awards');
const { compute } = require('../lib/stats');
const { page } = require('../lib/render');
const posts = require('../lib/posts');
const RULES = require('../config/awards.json');
const SKIN = require('../config/skin.json');
const CFG = require('../config/wrapped.json');
const F = require('./fixture');

function sample(names) {
  const msgs = [];
  const people = [F.A, F.B, F.C];
  for (let d = 1; d <= 28; d++) {
    const day = '2026-10-' + String(d).padStart(2, '0');
    for (let i = 0; i < 6; i++) msgs.push(F.msg(F.A, day + 'T1' + i + ':00:00.000Z', 'banana SPLIT time lol why not?'));
    for (let i = 0; i < 2; i++) msgs.push(F.msg(F.B, day + 'T05:0' + i + ':00.000Z', 'ok', { rx: [{ n: '🔥', id: null, c: 3 }] }));
    if (d < 3) msgs.push(F.msg(F.C, day + 'T12:30:00.000Z', 'hello'));
  }
  const members = JSON.parse(JSON.stringify(F.members));
  if (names) members.forEach((m, i) => { if (names[i]) { m.nick = names[i]; } });
  return compute({ messages: msgs, members, scan: F.scan, cfg: F.config(), stopwords: F.stop, hiddenWords: { words: [], prefixes: [] } });
}

test('fill: numbers go in; a missing number drops the whole line', () => {
  assert.equal(fill('{a|int} and {b.c|pct}', { a: 1234, b: { c: 0.256 } }), '1,234 and 26%');
  assert.equal(fill('{a} then {missing}', { a: 1 }), null);
  assert.equal(fill('{a}', { a: null }), null);
  assert.equal(FMT.hour(0), 'midnight');
  assert.equal(FMT.hour(13), '1 p.m.');
  assert.equal(FMT.pct(0.004), 'under 1%');
  assert.equal(FMT.date('2026-09-18'), '18 Sep');
});

test('a condition on a missing number is false, never true', () => {
  assert.equal(cond({ stat: 'x', op: '<=', value: 5 }, { x: null }), false);
  assert.equal(cond({ stat: 'x', op: '==', value: 0 }, {}), false);
  assert.equal(cond({ stat: 'x', op: '>=', timesStat: 'y', factor: 2 }, { x: 10, y: 4 }), true);
  assert.equal(cond({ stat: 'x', op: '>=', timesStat: 'y', factor: 2 }, { x: 10 }), false);
});

test('an award has one winner, and a member under the message floor wins nothing', () => {
  const stats = sample();
  const out = assign(stats, RULES);
  const ids = out.winners.map(w => w.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(out.winners.find(w => w.id === 'chatterbox').winner, 'Big Al');
  const cara = stats.members.find(m => m.name === 'cara');
  assert.deepEqual(out.byMember[cara.id].awards.filter(a => a.id !== 'lurker'), []);
  for (const w of out.winners) assert.ok(!/[{}]/.test(w.text), 'unfilled template in ' + w.id);
  for (const m of stats.members) assert.ok(out.byMember[m.id].lines.length <= RULES.maxLinesOnCard);
});

test('tone: no award or line is about a barred subject', () => {
  const barred = /\b(fat|ugly|thin|weight|bald|looks?|sick|ill|health|mental|therapy|drunk|sober|broke|poor|rich|money|debt|salary|job|unemployed|wife|husband|girlfriend|boyfriend|divorce|mother|father|mom|dad|kids?|family|lonely|loser|stupid|idiot|dumb|pathetic|sad|depress\w*|virgin|single|dating|religion|politic\w*)\b/i;
  for (const item of RULES.awards.concat(RULES.lines)) {
    const text = (item.title || '') + ' ' + item.text;
    assert.ok(!barred.test(text), 'barred subject in "' + item.id + '": ' + text);
  }
});

test('every template in awards.json uses a known formatter', () => {
  for (const item of RULES.awards.concat(RULES.lines)) {
    for (const m of item.text.matchAll(/\{[\w.]+(?:\|(\w+))?\}/g)) if (m[1]) assert.ok(FMT[m[1]], 'unknown formatter ' + m[1] + ' in ' + item.id);
    assert.ok(item.id && item.text);
  }
});

test('the page is self-contained, escapes names, and keeps every effect behind the motion query', () => {
  const stats = sample(['<img src=x onerror=1>', 'Bob & "Co"']);
  const html = page(stats, assign(stats, RULES), SKIN);
  for (const bad of ['<script', 'file:///', '<link', '@import', 'http://', 'https://', '<img']) assert.ok(!html.includes(bad), 'page holds ' + bad);
  assert.ok(html.includes('&lt;img src=x onerror=1&gt;'));
  assert.ok(html.includes('Bob &amp; &quot;Co&quot;'));
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  const guard = css.indexOf('@media (prefers-reduced-motion:no-preference)');
  assert.ok(guard > 0, 'the motion query is missing');
  const before = css.slice(0, guard);
  assert.ok(!/animation\s*:|transition\s*:|scroll-behavior/.test(before), 'an effect sits outside the motion query');
  assert.ok(!/opacity\s*:\s*0|visibility\s*:\s*hidden|display\s*:\s*none/.test(css), 'a rest state hides content');
  assert.ok(!/overflow(-x)?\s*:\s*(auto|scroll)/.test(css), 'a sideways scroll box');
  assert.ok(!/border-radius\s*:\s*(999|50px|100px)/.test(css), 'a pill shape');
  assert.ok(html.includes('Silent Sam'), 'a member with no message still has a card');
});

test('drafts: within the Discord limit, and a name cannot ping', () => {
  const stats = sample(['@everyone', '<@123> **bold**']);
  const assigned = assign(stats, RULES);
  const drafts = posts.all(stats, assigned, RULES);
  assert.ok(drafts.length >= 3);
  for (const d of drafts) {
    assert.ok(d.text.length <= CFG.postMaxChars, d.file + ' is too long');
    assert.ok(!/@everyone|@here|<@/.test(d.text), d.file + ' holds a ping');
    assert.ok(!/[*][*]bold[*][*]/.test(d.text), d.file + ' lets a name set its own bold');
    assert.ok(!d.text.includes('://'), d.file + ' holds a link nobody configured');
  }
  const linked = posts.all(stats, assigned, RULES, 'https://example.invalid/wrapped');
  assert.ok(linked[0].text.endsWith('https://example.invalid/wrapped/2026/'), 'the recap ends with the link to the year page');
  assert.ok(linked.slice(1).every(d => !d.text.includes('://')), 'only the recap carries the link');
});
