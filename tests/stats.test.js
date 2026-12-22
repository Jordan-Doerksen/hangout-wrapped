const test = require('node:test');
const assert = require('node:assert/strict');

const { compute, streaks } = require('../lib/stats');
const F = require('./fixture');

const LOW = { minMessagesForHabits: 1, minMessagesForWords: 1, minWordUses: 1, minActiveDaysForStreak: 1, minRepliesForPartner: 1, minReactionsForTopEmoji: 1, minAdjacencyForPartner: 1, minServerMessagesForRecap: 1, monologueMinRun: 2 };
const run = (messages, extra) => compute(Object.assign({ messages, members: F.members, scan: F.scan, cfg: F.config(LOW), stopwords: F.stop, hiddenWords: { words: [], prefixes: [] } }, extra || {}));
const who = (stats, name) => stats.members.find(m => m.name === name);

test('counts messages, words and the longest message; a bot is counted apart', () => {
  const s = run([
    F.msg(F.A, '2026-10-05T15:00:00.000Z', 'hello there friend'),
    F.msg(F.A, '2026-10-05T15:01:00.000Z', 'one two three four five six'),
    F.msg(F.B, '2026-10-05T15:02:00.000Z', 'ok'),
    F.msg(F.JOHNNY, '2026-10-05T15:03:00.000Z', 'I am a bot with many words in this line'),
  ]);
  const al = who(s, 'Big Al');
  assert.equal(al.messages, 2);
  assert.equal(al.words, 9);
  assert.equal(al.avgWords, 4.5);
  assert.equal(al.longest.words, 6);
  assert.equal(al.rank, 1);
  assert.equal(s.server.messages, 3);
  assert.equal(s.server.botMessages, 1);
  assert.equal(s.server.words, 10);
  assert.deepEqual(s.bots, [{ name: 'Ask-Johnny', messages: 1 }]);
});

test('the server nickname wins over the account name; a member with no message has a card with nothing on it', () => {
  const s = run([F.msg(F.A, '2026-10-05T15:00:00.000Z', 'hi')]);
  assert.ok(who(s, 'Big Al'));
  const sam = who(s, 'Silent Sam');
  assert.equal(sam.messages, 0);
  assert.equal(sam.rank, null);
  assert.equal(sam.share, null);
  assert.equal(sam.busiestHour, null);
  assert.equal(sam.words, null);
});

test('hour, weekday and date are read in the configured time zone', () => {
  // 03:30 UTC on Tuesday 15 December is 23:30 on Monday 14 December in Atlantic time (UTC-4).
  const s = run([F.msg(F.A, '2026-12-15T03:30:00.000Z', 'late')]);
  const al = who(s, 'Big Al');
  assert.equal(al.busiestHour, 23);
  assert.equal(al.busiestDow, 0);
  assert.equal(al.first.date, '2026-12-14');
  // 03:30 UTC on 15 July is 00:30 in Atlantic daylight time (UTC-3): a night-owl hour.
  const j = run([F.msg(F.A, '2026-07-15T03:30:00.000Z', 'summer')]);
  assert.equal(who(j, 'Big Al').busiestHour, 0);
  assert.equal(who(j, 'Big Al').nightOwlShare, 1);
});

test('streaks: the longest run of days and the longest break', () => {
  const r = streaks(['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-10', '2026-10-11']);
  assert.deepEqual(r.streak, { days: 3, from: '2026-10-01', to: '2026-10-03' });
  assert.deepEqual(r.gap, { days: 6, from: '2026-10-03', to: '2026-10-10' });
  assert.equal(streaks(['2026-10-01']).gap, null);
});

test('replies: given, received, to self, and the partner', () => {
  const s = run([
    F.msg(F.A, '2026-10-05T15:00:00.000Z', 'first'),
    F.msg(F.B, '2026-10-05T15:01:00.000Z', 'reply one', { type: 19, ref: '1', refA: F.A.id }),
    F.msg(F.B, '2026-10-05T15:02:00.000Z', 'reply two', { type: 19, ref: '1', refA: F.A.id }),
    F.msg(F.B, '2026-10-05T15:03:00.000Z', 'to myself', { type: 19, ref: '2', refA: F.B.id }),
  ]);
  const bob = who(s, 'Bob'), al = who(s, 'Big Al');
  assert.equal(bob.repliesGiven, 2);
  assert.equal(bob.selfReplies, 1);
  assert.equal(al.repliesReceived, 2);
  assert.deepEqual(bob.topReplyTo, { name: 'Big Al', n: 2 });
  assert.deepEqual(al.topReplyFrom, { name: 'Bob', n: 2 });
});

test('reactions received; the givers come only from the second scan', () => {
  const m = F.msg(F.A, '2026-10-05T15:00:00.000Z', 'funny', { rx: [{ n: '😂', id: null, c: 2 }, { n: 'party', id: '5', c: 1 }] });
  const without = run([m]);
  const al = who(without, 'Big Al');
  assert.equal(al.reactionsReceived, 3);
  assert.deepEqual(al.topReaction, { emoji: '😂', n: 2 });
  assert.equal(al.reactionsGiven, null, 'absent is not zero');
  assert.equal(al.biggestFan, null);

  const withGivers = run([m], { reactions: [{ id: m.id, by: F.A.id, e: '😂', users: [F.B.id, F.A.id] }, { id: m.id, by: F.A.id, e: ':party:', users: [F.B.id] }] });
  assert.equal(who(withGivers, 'Bob').reactionsGiven, 2);
  assert.equal(who(withGivers, 'Big Al').selfReactions, 1);
  assert.deepEqual(who(withGivers, 'Big Al').biggestFan, { name: 'Bob', n: 2 });
  assert.deepEqual(who(withGivers, 'Bob').reactsMostTo, { name: 'Big Al', n: 2 });
});

test('thin data shows nothing', () => {
  const msgs = [1, 2, 3].map(i => F.msg(F.C, '2026-10-0' + i + 'T15:00:00.000Z', 'WORD word word?'));
  const s = compute({ messages: msgs, members: F.members, scan: F.scan, cfg: F.config(), stopwords: F.stop, hiddenWords: { words: [], prefixes: [] } });
  const cara = who(s, 'cara');
  assert.equal(cara.messages, 3);
  for (const key of ['busiestHour', 'busiestDow', 'nightOwlShare', 'earlyBirdShare', 'avgWords', 'questionRate', 'shoutRate', 'laughsPer100', 'longestStreak', 'quietestStretch', 'topReplyTo', 'busiestDay']) {
    assert.equal(cara[key], null, key + ' must be null below its threshold');
  }
  assert.deepEqual(cara.favouriteWords, []);
  assert.deepEqual(cara.signatureWords, []);
  assert.equal(s.server.enough, false);
  assert.equal(s.server.busiestDay, null);
});

test('laughs, swears, questions and shouts', () => {
  const s = run([
    F.msg(F.A, '2026-10-05T15:00:00.000Z', 'lol hahaha lmaooo that is fucking great'),
    F.msg(F.A, '2026-10-05T15:01:00.000Z', 'WHY IS THIS HAPPENING?'),
    F.msg(F.A, '2026-10-05T15:02:00.000Z', 'LMAO'),
    F.msg(F.A, '2026-10-05T15:03:00.000Z', 'see https://example.com/page?x=1 now'),
  ]);
  const al = who(s, 'Big Al');
  assert.equal(al.laughs, 4);
  assert.equal(al.swears, 1);
  assert.equal(al.questions, 1, 'a question mark inside a link is not a question');
  assert.equal(al.shouts, 1, 'LMAO alone is too short to be a shout');
});

test('links: a GIF host is a GIF, two addresses of one site are one site, a Discord link is not a link', () => {
  const s = run([
    F.msg(F.A, '2026-10-05T15:00:00.000Z', 'https://tenor.com/view/x https://youtu.be/abc https://www.youtube.com/watch?v=1 https://cdn.discordapp.com/attachments/1/2/a.png'),
  ], { cfg: (() => { const c = F.config(LOW); return c; })() });
  const al = who(s, 'Big Al');
  assert.equal(al.gifs, 1);
  assert.equal(al.links, 2);
  assert.equal(s.server.links, 2);
});

test('word lists: none without a reviewed list; a hidden word or prefix never shows', () => {
  const msgs = [F.msg(F.A, '2026-10-05T15:00:00.000Z', 'banana banana badword badwords secret')];
  const none = run(msgs, { hiddenWords: null });
  assert.deepEqual(who(none, 'Big Al').favouriteWords, []);
  assert.deepEqual(none.server.topWords, []);
  assert.equal(none.meta.wordsReviewed, false);
  const some = run(msgs, { hiddenWords: { words: ['secret'], prefixes: ['badw'] } });
  assert.deepEqual(who(some, 'Big Al').favouriteWords, [{ word: 'banana', n: 2 }]);
});

test('Johnny: a slash command and a reply to the bot both count; another bot does not', () => {
  const s = run([
    F.msg(F.JOHNNY, '2026-10-05T15:00:00.000Z', 'answer', { type: 20, ix: { uid: F.A.id, name: 'ask' } }),
    F.msg(F.JOHNNY, '2026-10-05T15:01:00.000Z', 'answer', { type: 20, ix: { uid: F.A.id, name: 'ask' } }),
    F.msg(F.B, '2026-10-05T15:02:00.000Z', 'what do you mean', { type: 19, ref: '1', refA: F.JOHNNY.id }),
    F.msg(F.B, '2026-10-05T15:03:00.000Z', 'hey <@99> answer me'),
  ]);
  assert.deepEqual(who(s, 'Big Al').johnny, { asks: 0, commands: 2, total: 2, topCommand: { name: 'ask', n: 2 } });
  assert.equal(who(s, 'Bob').johnny.asks, 2);
  assert.equal(who(s, 'Bob').repliesGiven, 0, 'a reply to the bot is not a reply to a person');
  assert.equal(s.server.johnny.commandsTotal, 2);
});

test('conversations: who breaks a silence, who has the last word, and the longest run', () => {
  const s = run([
    F.msg(F.A, '2026-10-05T10:00:00.000Z', 'morning'),
    F.msg(F.A, '2026-10-05T10:01:00.000Z', 'anyone'),
    F.msg(F.A, '2026-10-05T10:02:00.000Z', 'hello'),
    F.msg(F.B, '2026-10-05T10:03:00.000Z', 'here'),
    F.msg(F.A, '2026-10-05T20:09:00.000Z', 'evening'),
  ]);
  const al = who(s, 'Big Al'), bob = who(s, 'Bob');
  assert.equal(al.starts, 2);
  assert.equal(bob.lastWords, 1);
  assert.equal(al.longestRun.n, 3);
  assert.deepEqual(bob.talksAfter, { name: 'Big Al', n: 1 });
  assert.deepEqual(s.server.pairs, [{ a: 'Big Al', b: 'Bob', n: 1 }]);
  assert.equal(s.server.longestSilence.hours, 10.1, '10:03 to 20:09 is 10 h 6 min');
});

test('the same input gives the same output', () => {
  const msgs = [F.msg(F.A, '2026-10-05T10:00:00.000Z', 'apple pear'), F.msg(F.B, '2026-10-05T10:01:00.000Z', 'pear apple')];
  assert.deepEqual(run(msgs), run(msgs.slice().reverse()));
});
