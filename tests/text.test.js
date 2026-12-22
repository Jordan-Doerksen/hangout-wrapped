const test = require('node:test');
const assert = require('node:assert/strict');

const T = require('../lib/text');
const { snowflakeAt } = require('../lib/discord');
const { client } = require('../lib/discord');

test('words: lowercase, apostrophes dropped, links and tags removed', () => {
  assert.deepEqual(T.words(T.prose("Don't LOOK at https://a.b/c <@123> <:pog:456> `code` ok")), ['dont', 'look', 'at', 'ok']);
  assert.deepEqual(T.words(T.prose('')), []);
});

test('laughs', () => {
  for (const w of ['lol', 'lolol', 'looool', 'lmao', 'lmfaooo', 'haha', 'hahaha', 'ahaha', 'hehe']) assert.ok(T.isLaugh(w, []), w);
  for (const w of ['ha', 'he', 'hall', 'lolly', 'hat', 'local']) assert.ok(!T.isLaugh(w, []), w);
});

test('shout: enough letters, all capitals', () => {
  assert.equal(T.isShout('THIS IS LOUD', 6), true);
  assert.equal(T.isShout('This Is Not', 6), false);
  assert.equal(T.isShout('LMAO', 6), false);
  assert.equal(T.isShout('123456 !!!', 6), false);
});

test('emoji: unicode, joined sequences and custom', () => {
  assert.deepEqual(T.unicodeEmoji('ok 😂😂 and 👍🏽 and 👨‍👩‍👧 <:pog:1>'), ['😂', '😂', '👍🏽', '👨‍👩‍👧']);
  assert.deepEqual(T.customEmoji('<:pog:1> <a:dance:2>'), [':pog:', ':dance:']);
  assert.deepEqual(T.unicodeEmoji('plain text 123'), []);
});

test('links and hosts', () => {
  assert.deepEqual(T.links('see https://www.youtube.com/watch?v=1, and (https://a.b/c).'), ['https://www.youtube.com/watch?v=1', 'https://a.b/c']);
  assert.equal(T.host('https://www.YouTube.com/x'), 'youtube.com');
  assert.equal(T.host('not a url'), null);
});

test('snowflake: the id for a time', () => {
  // Discord's own example: 175928847299117063 was made at 2016-04-30 11:18:25.796 UTC.
  const id = BigInt(snowflakeAt(Date.parse('2016-04-30T11:18:25.796Z')));
  assert.equal(id >> 22n, 175928847299117063n >> 22n);
});

test('year: one number moves the window, the file names and the folders', () => {
  const year = require('../lib/year');
  const raw = require('../config/wrapped.json');
  const c = year.apply(raw, 2027);
  assert.equal(c.window.label, '2027');
  // 1 January 00:00 Atlantic standard time is 04:00 UTC.
  assert.equal(new Date(c.window.start).toISOString(), '2027-01-01T04:00:00.000Z');
  assert.equal(new Date(c.window.end).toISOString(), '2028-01-01T04:00:00.000Z');
  assert.equal(c.output.pageName, 'hangout-wrapped-2027.html');
  assert.ok(c.paths.data.endsWith('2027') && c.paths.out.endsWith('2027'));
  assert.ok(!c.paths.hiddenWords.includes('2027'), 'the hidden-word list is shared by every year');
  assert.equal(raw.window, undefined, 'apply must not change the settings it was given');
  assert.throws(() => year.apply(raw, NaN), /whole number/);
  assert.throws(() => year.apply(raw, 27), /whole number/);
  assert.equal(year.wanted(['node', 'x', '--year', '2028'], 2026), 2028);
  assert.equal(year.wanted(['node', 'x'], 2026), 2026);
});

test('the reader has one method, GET', () => {
  const api = client({ apiBase: 'https://example.invalid', requestGapMs: 0, timeoutMs: 10 }, 'x');
  assert.deepEqual(Object.keys(api), ['get']);
  assert.throws(() => client({}, ''), /BOT_TOKEN/);
});
