// The statistics. One pure function: saved messages in, numbers out. No network, no file, no clock.
//
// The rule that shapes every field: show nothing rather than something false. A statistic with too
// little data behind it is null, and the page leaves it out. Absent is not zero.

const T = require('./text');
const { clock, dayNumber } = require('./clock');

const HUMAN_TYPES = [0, 19]; // 0 = a normal message, 19 = a reply

const inc = (map, key, by) => { map[key] = (map[key] || 0) + (by === undefined ? 1 : by); };
const round = (x, d) => { const f = Math.pow(10, d === undefined ? 4 : d); return Math.round(x * f) / f; };
const byId = (a, b) => (a.id.length - b.id.length) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// The entries of a count map, largest first. A tie goes to the key that sorts first, so a run repeats.
function top(map, n, min) {
  return Object.entries(map)
    .filter(([, c]) => c >= (min || 1))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, n === undefined ? Infinity : n)
    .map(([key, c]) => ({ key, n: c }));
}

function argmax(arr) {
  let best = -1, at = null;
  arr.forEach((v, i) => { if (v > best) { best = v; at = i; } });
  return best > 0 ? at : null;
}

function newPerson(id) {
  return {
    id, messages: 0, textMessages: 0, words: 0, chars: 0, oneWord: 0, longest: null,
    hours: new Array(24).fill(0), dows: new Array(7).fill(0), months: {}, days: {}, channels: {},
    questions: 0, shouts: 0, laughs: 0, swears: 0, swearCounts: {}, wordCounts: {},
    links: 0, hosts: {}, gifs: 0, files: 0, images: 0, videos: 0, attachMessages: 0,
    emojiCounts: {}, mentionsGiven: 0, mentionsReceived: 0,
    repliesGiven: 0, repliesReceived: 0, selfReplies: 0, replyTo: {}, replyFrom: {}, after: {},
    reactionsReceived: 0, reactedMessages: 0, reactionCounts: {}, mostReacted: null,
    reactionsGiven: 0, givenCounts: {}, givenTo: {}, givenFrom: {}, selfReactions: 0,
    edits: 0, polls: 0, johnnyAsks: 0, commands: 0, commandNames: {},
    starts: 0, lastWords: 0, longestRun: null, first: null, last: null,
  };
}

// Longest run of days in a row, and the longest run of silent days between two active days.
function streaks(dates) {
  const days = dates.slice().sort();
  let best = { days: 1, from: days[0], to: days[0] }, runStart = days[0], gap = null;
  for (let i = 1; i < days.length; i++) {
    const step = dayNumber(days[i]) - dayNumber(days[i - 1]);
    if (step !== 1) runStart = days[i];
    const len = dayNumber(days[i]) - dayNumber(runStart) + 1;
    if (len > best.days) best = { days: len, from: runStart, to: days[i] };
    if (step > 1 && (!gap || step - 1 > gap.days)) gap = { days: step - 1, from: days[i - 1], to: days[i] };
  }
  return { streak: best, gap };
}

function compute(input) {
  const cfg = input.cfg, th = cfg.thresholds;
  const local = clock(cfg.timezone);
  const stop = new Set(input.stopwords || []);
  // Word lists are shown only when a person reviewed the words (DECISIONS 10). No review, no list.
  const reviewed = !!input.hiddenWords;
  const hidden = new Set(((input.hiddenWords || {}).words || []).map(w => w.toLowerCase()));
  const hiddenPrefixes = ((input.hiddenWords || {}).prefixes || []).map(w => w.toLowerCase());
  const isHidden = w => hidden.has(w) || hiddenPrefixes.some(pre => w.startsWith(pre));
  const ignoreHosts = new Set(cfg.ignoreLinkHosts || []);
  const alias = cfg.hostAliases || {};
  const swears = new Set(cfg.swears);
  const johnnyNames = (cfg.johnnyNames || []).map(s => s.toLowerCase());
  const scan = input.scan || {};
  const chName = {};
  for (const c of scan.channels || []) chName[c.id] = c.name;
  const msgs = input.messages.slice().sort(byId);
  const isHuman = m => !m.a.bot && !m.web && HUMAN_TYPES.includes(m.type);

  // Who is who. The member list gives the server nickname; a message gives the account name.
  const names = {}, usernames = {}, joined = {}, botIds = new Set(), johnnyIds = new Set();
  for (const m of msgs) {
    names[m.a.id] = m.a.g || m.a.u;
    usernames[m.a.id] = m.a.u;
    if (m.a.bot || m.web) {
      botIds.add(m.a.id);
      if (johnnyNames.includes(m.a.u.toLowerCase())) johnnyIds.add(m.a.id);
    }
  }
  const people = {};
  for (const mem of input.members || []) {
    names[mem.id] = mem.nick || mem.g || mem.u;
    usernames[mem.id] = mem.u;
    joined[mem.id] = mem.joined;
    if (mem.bot) { botIds.add(mem.id); if (johnnyNames.includes(mem.u.toLowerCase())) johnnyIds.add(mem.id); }
    else people[mem.id] = newPerson(mem.id);
  }
  const person = id => people[id] || (people[id] = newPerson(id));
  const ref = m => ({ id: m.id, date: local(m.t).date, channel: chName[m.ch] || null });

  const S = {
    messages: 0, botMessages: 0, words: 0, hours: new Array(24).fill(0), dows: new Array(7).fill(0),
    grid: Array.from({ length: 7 }, () => new Array(24).fill(0)), months: {}, days: {}, channels: {},
    channelPosters: {}, emojiCounts: {}, reactionCounts: {}, reactionsTotal: 0, wordCounts: {}, hosts: {},
    links: 0, files: 0, gifs: 0, questions: 0, shouts: 0, laughs: 0, swears: 0, edits: 0, polls: 0,
    pairs: {}, replyPairs: {}, mostReacted: null, longestMessage: null, commandNames: {}, johnnyAsks: 0,
    bots: {}, night: 0, reactPairs: {},
  };

  for (const m of msgs) {
    if (!isHuman(m)) {
      if (m.a.bot || m.web) {
        S.botMessages++;
        inc(S.bots, m.a.u);
        if (m.ix && m.ix.uid && !botIds.has(m.ix.uid)) {
          const p = person(m.ix.uid);
          p.commands++;
          if (m.ix.name) { inc(p.commandNames, m.ix.name); inc(S.commandNames, m.ix.name); }
        }
      }
      continue;
    }
    const p = person(m.a.id);
    const lt = local(m.t);
    const channel = chName[m.ch] || 'unknown';
    p.messages++; S.messages++;
    p.hours[lt.hour]++; S.hours[lt.hour]++;
    p.dows[lt.dow]++; S.dows[lt.dow]++;
    S.grid[lt.dow][lt.hour]++;
    inc(p.months, lt.month); inc(S.months, lt.month);
    inc(p.days, lt.date); inc(S.days, lt.date);
    inc(p.channels, channel); inc(S.channels, channel);
    (S.channelPosters[channel] = S.channelPosters[channel] || {})[m.a.id] = ((S.channelPosters[channel][m.a.id]) || 0) + 1;
    if (cfg.hours.nightOwl.includes(lt.hour)) S.night++;
    if (!p.first) p.first = ref(m);
    p.last = ref(m);

    const pr = T.prose(m.c);
    const ws = T.words(pr);
    if (ws.length) {
      p.textMessages++; p.words += ws.length; S.words += ws.length;
      p.chars += pr.trim().length;
      if (ws.length === 1) p.oneWord++;
      if (!p.longest || ws.length > p.longest.words) p.longest = Object.assign({ words: ws.length, chars: pr.trim().length }, ref(m));
      if (!S.longestMessage || ws.length > S.longestMessage.words) S.longestMessage = Object.assign({ words: ws.length, by: m.a.id }, ref(m));
    }
    for (const w of ws) {
      if (T.isLaugh(w, cfg.laughs)) { p.laughs++; S.laughs++; continue; }
      if (swears.has(w)) { p.swears++; S.swears++; inc(p.swearCounts, w); continue; }
      if (w.length < th.minWordLength || stop.has(w) || isHidden(w) || /^\d+$/.test(w)) continue;
      inc(p.wordCounts, w); inc(S.wordCounts, w);
    }
    if (pr.includes('?')) { p.questions++; S.questions++; }
    if (T.isShout(pr, th.minLettersForCaps)) { p.shouts++; S.shouts++; }

    for (const url of T.links(m.c)) {
      let h = T.host(url);
      if (h && alias[h]) h = alias[h];
      if ((h && cfg.gifHosts.includes(h)) || /[.]gif(?:$|[?])/i.test(url)) { p.gifs++; S.gifs++; continue; }
      if (h && ignoreHosts.has(h)) continue; // a link to Discord itself is not counted as a link
      p.links++; S.links++;
      if (h) { inc(p.hosts, h); inc(S.hosts, h); }
    }
    if (m.att) {
      p.attachMessages++;
      for (const a of m.att) {
        p.files++; S.files++;
        if (a.ct === 'image/gif' || a.ext === '.gif') { p.gifs++; S.gifs++; }
        else if ((a.ct || '').startsWith('image/')) p.images++;
        else if ((a.ct || '').startsWith('video/')) p.videos++;
      }
    }
    for (const e of T.unicodeEmoji(m.c).concat(T.customEmoji(m.c))) { inc(p.emojiCounts, e); inc(S.emojiCounts, e); }

    let askedJohnny = false;
    for (const id of new Set(T.userMentions(m.c))) {
      if (johnnyIds.has(id)) { askedJohnny = true; continue; }
      if (id === m.a.id || botIds.has(id) || !people[id]) continue;
      p.mentionsGiven++; people[id].mentionsReceived++;
    }
    if (m.type === 19 && m.refA) {
      if (m.refA === m.a.id) p.selfReplies++;
      else if (johnnyIds.has(m.refA)) askedJohnny = true;
      else if (!botIds.has(m.refA)) {
        const target = person(m.refA);
        p.repliesGiven++; inc(p.replyTo, m.refA);
        target.repliesReceived++; inc(target.replyFrom, m.a.id);
        inc(S.replyPairs, m.a.id + '>' + m.refA);
      }
    }
    if (askedJohnny) { p.johnnyAsks++; S.johnnyAsks++; }

    if (m.rx) {
      let total = 0;
      for (const r of m.rx) {
        const key = r.id ? ':' + r.n + ':' : r.n;
        total += r.c; inc(p.reactionCounts, key, r.c); inc(S.reactionCounts, key, r.c);
      }
      p.reactionsReceived += total; S.reactionsTotal += total; p.reactedMessages++;
      if (!p.mostReacted || total > p.mostReacted.count) p.mostReacted = Object.assign({ count: total }, ref(m));
      if (!S.mostReacted || total > S.mostReacted.count) S.mostReacted = Object.assign({ count: total, by: m.a.id }, ref(m));
    }
    if (m.e) { p.edits++; S.edits++; }
    if (m.poll) { p.polls++; S.polls++; }
  }

  // One pass per channel, in time order: who talks right after whom, who starts a conversation, who
  // has the last word, and the longest run of messages in a row from one person.
  const perChannel = {};
  for (const m of msgs) (perChannel[m.ch] = perChannel[m.ch] || []).push(m);
  const gapMs = th.sessionGapHours * 3600000, nearMs = th.adjacencyMinutes * 60000;
  for (const list of Object.values(perChannel)) {
    let prev = null, runBy = null, run = 0;
    for (const m of list) {
      if (!isHuman(m)) { runBy = null; run = 0; continue; }
      const p = people[m.a.id], t = Date.parse(m.t);
      if (runBy === m.a.id) run++; else { runBy = m.a.id; run = 1; }
      if (run >= th.monologueMinRun && (!p.longestRun || run > p.longestRun.n)) p.longestRun = Object.assign({ n: run }, ref(m));
      if (!prev || t - prev.t >= gapMs) {
        p.starts++;
        if (prev) people[prev.by].lastWords++;
      } else if (prev.by !== m.a.id && t - prev.t <= nearMs) {
        inc(p.after, prev.by);
        inc(S.pairs, [prev.by, m.a.id].sort().join('|'));
      }
      prev = { by: m.a.id, t };
    }
  }

  // The longest silence in the whole server, between two messages from people.
  let silence = null, lastHuman = null;
  for (const m of msgs) {
    if (!isHuman(m)) continue;
    if (lastHuman) {
      const hours = (Date.parse(m.t) - Date.parse(lastHuman.t)) / 3600000;
      if (!silence || hours > silence.hours) silence = { hours: round(hours, 1), from: local(lastHuman.t).date, to: local(m.t).date };
    }
    lastHuman = m;
  }

  // Who gave the reactions. This comes from the second scan; without it these fields are null.
  const haveGivers = !!input.reactions;
  for (const r of input.reactions || []) {
    for (const uid of r.users) {
      if (botIds.has(uid) || !people[uid]) continue;
      const g = people[uid];
      if (uid === r.by) { g.selfReactions++; continue; }
      g.reactionsGiven++; inc(g.givenCounts, r.e);
      if (people[r.by]) { inc(g.givenTo, r.by); inc(people[r.by].givenFrom, uid); inc(S.reactPairs, uid + '>' + r.by); }
    }
  }

  const name = id => names[id] || 'someone';
  const ranked = Object.values(people).sort((a, b) => b.messages - a.messages || (a.id < b.id ? -1 : 1));
  const members = ranked.map((p, i) => {
    const habits = p.messages >= th.minMessagesForHabits;
    const share = (n, of) => (habits && of ? round(n / of) : null);
    const dates = Object.keys(p.days);
    const st = dates.length >= th.minActiveDaysForStreak ? streaks(dates) : null;
    const busiestDay = top(p.days, 1)[0];
    const replyTo = top(p.replyTo, 1, th.minRepliesForPartner)[0];
    const replyFrom = top(p.replyFrom, 1, th.minRepliesForPartner)[0];
    const after = top(p.after, 1, th.minAdjacencyForPartner)[0];
    const topReaction = top(p.reactionCounts, 1, th.minReactionsForTopEmoji)[0];
    const topCh = top(p.channels, 1)[0];
    const givenTo = top(p.givenTo, 1, th.minReactionsForTopEmoji)[0];
    const fan = top(p.givenFrom, 1, th.minReactionsForTopEmoji)[0];
    const givenEmoji = top(p.givenCounts, 1, th.minReactionsForTopEmoji)[0];
    const wordsOk = p.messages >= th.minMessagesForWords;
    const otherWords = S.words - p.words;
    const signature = !wordsOk || !otherWords || !reviewed ? [] : Object.entries(p.wordCounts)
      .filter(([, c]) => c >= th.minWordUses)
      .map(([w, c]) => {
        const lift = (c / p.words + 1 / S.words) / (((S.wordCounts[w] || 0) - c) / otherWords + 1 / S.words);
        return { key: w, n: c, lift: round(lift, 2), score: c * Math.log(lift) };
      })
      .filter(x => x.lift >= th.minSignatureLift)
      .sort((a, b) => b.score - a.score || (a.key < b.key ? -1 : 1))
      .slice(0, th.topWords)
      .map(x => ({ key: x.key, n: x.n, lift: x.lift }));
    const night = cfg.hours.nightOwl.reduce((s, h) => s + p.hours[h], 0);
    const early = cfg.hours.earlyBird.reduce((s, h) => s + p.hours[h], 0);
    return {
      id: p.id, name: name(p.id), username: usernames[p.id] || null, joined: joined[p.id] ? local(joined[p.id]).date : null,
      messages: p.messages, rank: p.messages ? i + 1 : null, share: S.messages && p.messages ? round(p.messages / S.messages) : null,
      words: p.words || null, textMessages: p.textMessages,
      avgWords: habits && p.textMessages ? round(p.words / p.textMessages, 1) : null,
      longest: p.longest,
      oneWordShare: share(p.oneWord, p.textMessages),
      hours: p.hours, dows: p.dows, months: p.months,
      busiestHour: habits ? argmax(p.hours) : null,
      busiestDow: habits ? argmax(p.dows) : null,
      nightOwlShare: share(night, p.messages),
      earlyBirdShare: share(early, p.messages),
      weekendShare: share(p.dows[5] + p.dows[6], p.messages),
      topChannel: topCh ? { name: topCh.key, n: topCh.n, share: round(topCh.n / p.messages) } : null,
      channels: top(p.channels, 5).map(c => ({ name: c.key, n: c.n })),
      activeDays: dates.length || null,
      busiestDay: habits && busiestDay ? { date: busiestDay.key, n: busiestDay.n } : null,
      avgPerActiveDay: habits && dates.length ? round(p.messages / dates.length, 1) : null,
      longestStreak: st ? st.streak : null,
      quietestStretch: st ? st.gap : null,
      repliesGiven: p.repliesGiven, repliesReceived: p.repliesReceived, selfReplies: p.selfReplies,
      topReplyTo: replyTo ? { name: name(replyTo.key), n: replyTo.n } : null,
      topReplyFrom: replyFrom ? { name: name(replyFrom.key), n: replyFrom.n } : null,
      talksAfter: after ? { name: name(after.key), n: after.n } : null,
      mentionsGiven: p.mentionsGiven, mentionsReceived: p.mentionsReceived,
      reactionsReceived: p.reactionsReceived,
      reactionsPer100: habits ? round(p.reactionsReceived / p.messages * 100, 1) : null,
      topReaction: topReaction ? { emoji: topReaction.key, n: topReaction.n } : null,
      mostReacted: p.mostReacted && p.mostReacted.count >= th.minReactionsForTopEmoji ? p.mostReacted : null,
      reactionsGiven: haveGivers ? p.reactionsGiven : null,
      selfReactions: haveGivers ? p.selfReactions : null,
      topReactionGiven: givenEmoji ? { emoji: givenEmoji.key, n: givenEmoji.n } : null,
      reactsMostTo: givenTo ? { name: name(givenTo.key), n: givenTo.n } : null,
      biggestFan: fan ? { name: name(fan.key), n: fan.n } : null,
      emojiUsed: Object.values(p.emojiCounts).reduce((s, c) => s + c, 0),
      topEmoji: top(p.emojiCounts, th.topEmoji, 2).map(e => ({ emoji: e.key, n: e.n })),
      links: p.links, topDomain: (top(p.hosts, 1, 3)[0] || null) && { host: top(p.hosts, 1, 3)[0].key, n: top(p.hosts, 1, 3)[0].n },
      gifs: p.gifs, files: p.files, images: p.images, videos: p.videos, attachMessages: p.attachMessages,
      questions: p.questions, questionRate: share(p.questions, p.messages),
      shouts: p.shouts, shoutRate: share(p.shouts, p.messages),
      laughs: p.laughs, laughsPer100: habits ? round(p.laughs / p.messages * 100, 1) : null,
      swears: p.swears, swearsPer100: habits ? round(p.swears / p.messages * 100, 1) : null,
      topSwear: (top(p.swearCounts, 1, th.minWordUses)[0] || null) && { word: top(p.swearCounts, 1, th.minWordUses)[0].key, n: top(p.swearCounts, 1, th.minWordUses)[0].n },
      edits: p.edits, editRate: share(p.edits, p.messages),
      polls: p.polls,
      johnny: {
        asks: p.johnnyAsks, commands: p.commands, total: p.johnnyAsks + p.commands,
        topCommand: (top(p.commandNames, 1)[0] || null) && { name: top(p.commandNames, 1)[0].key, n: top(p.commandNames, 1)[0].n },
      },
      starts: p.starts, lastWords: p.lastWords,
      longestRun: p.longestRun,
      favouriteWords: wordsOk && reviewed ? top(p.wordCounts, th.topWords, th.minWordUses).map(w => ({ word: w.key, n: w.n })) : [],
      signatureWords: signature.map(w => ({ word: w.key, n: w.n, lift: w.lift })),
      first: p.first, last: p.last,
    };
  });

  const enough = S.messages >= th.minServerMessagesForRecap;
  const dayKeys = Object.keys(S.days).sort();
  const serverStreak = dayKeys.length ? streaks(dayKeys) : null;
  const busiest = top(S.days, 1)[0];
  const topAsker = members.slice().sort((a, b) => b.johnny.total - a.johnny.total)[0];
  const server = {
    enough,
    messages: S.messages, botMessages: S.botMessages, words: S.words,
    peopleWhoWrote: members.filter(m => m.messages > 0).length,
    firstDate: dayKeys[0] || null, lastDate: dayKeys[dayKeys.length - 1] || null,
    activeDays: dayKeys.length,
    daysSpan: dayKeys.length ? dayNumber(dayKeys[dayKeys.length - 1]) - dayNumber(dayKeys[0]) + 1 : 0,
    busiestDay: enough && busiest ? { date: busiest.key, n: busiest.n } : null,
    longestStreak: enough && serverStreak ? serverStreak.streak : null,
    longestSilence: enough ? silence : null,
    months: Object.keys(S.months).sort().map(k => ({ month: k, n: S.months[k] })),
    hours: S.hours, dows: S.dows, grid: S.grid,
    busiestHour: enough ? argmax(S.hours) : null, busiestDow: enough ? argmax(S.dows) : null,
    nightShare: enough ? round(S.night / S.messages) : null,
    channels: top(S.channels).map(c => {
      const lead = top(S.channelPosters[c.key], 1)[0];
      return { name: c.key, n: c.n, share: round(c.n / S.messages), top: lead ? name(lead.key) : null };
    }),
    topEmoji: enough ? top(S.emojiCounts, 8, 2).map(e => ({ emoji: e.key, n: e.n })) : [],
    topReactions: enough ? top(S.reactionCounts, 8, 2).map(e => ({ emoji: e.key, n: e.n })) : [],
    reactionsTotal: S.reactionsTotal,
    topWords: enough && reviewed ? top(S.wordCounts, 12, th.minWordUses).map(w => ({ word: w.key, n: w.n })) : [],
    topDomains: enough ? top(S.hosts, 6, 3).map(h => ({ host: h.key, n: h.n })) : [],
    links: S.links, files: S.files, gifs: S.gifs, questions: S.questions, shouts: S.shouts,
    laughs: S.laughs, swears: S.swears, edits: S.edits, polls: S.polls,
    pairs: enough ? top(S.pairs, 5, th.minAdjacencyForPartner).map(x => {
      const [a, b] = x.key.split('|'); return { a: name(a), b: name(b), n: x.n };
    }) : [],
    replyPairs: enough ? top(S.replyPairs, 5, th.minRepliesForPartner).map(x => {
      const [a, b] = x.key.split('>'); return { from: name(a), to: name(b), n: x.n };
    }) : [],
    reactPairs: enough ? top(S.reactPairs, 5, th.minReactionsForTopEmoji).map(x => {
      const [a, b] = x.key.split('>'); return { from: name(a), to: name(b), n: x.n };
    }) : [],
    mostReacted: S.mostReacted && S.mostReacted.count >= th.minReactionsForTopEmoji
      ? Object.assign({}, S.mostReacted, { by: name(S.mostReacted.by) }) : null,
    longestMessage: enough && S.longestMessage ? Object.assign({}, S.longestMessage, { by: name(S.longestMessage.by) }) : null,
    johnny: {
      messages: Object.entries(S.bots).filter(([u]) => johnnyNames.includes(u.toLowerCase())).reduce((s, [, c]) => s + c, 0),
      commands: top(S.commandNames).map(c => ({ name: c.key, n: c.n })),
      commandsTotal: Object.values(S.commandNames).reduce((s, c) => s + c, 0),
      asks: S.johnnyAsks,
      topAsker: topAsker && topAsker.johnny.total >= 3 ? { name: topAsker.name, n: topAsker.johnny.total } : null,
    },
  };

  return {
    meta: {
      guild: scan.guild || null, scannedAt: scan.scannedAt || null,
      window: cfg.window, timezone: cfg.timezone, timezoneLabel: cfg.timezoneLabel,
      channelsRead: (scan.channels || []).map(c => ({ name: c.name, thread: !!c.parent, saved: c.saved })),
      unreadable: (scan.unreadable || []).map(c => ({ name: c.name, thread: !!c.parent })),
      memberListAvailable: !!input.members,
      wordsReviewed: reviewed,
      reactionGiversRead: haveGivers,
      thresholds: th,
    },
    server,
    members,
    bots: top(S.bots).map(b => ({ name: b.key, messages: b.n })),
  };
}

module.exports = { compute, streaks, top };
