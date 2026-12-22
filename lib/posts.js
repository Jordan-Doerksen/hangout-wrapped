// The draft Discord posts. Text only: this module sends nothing, and nothing in this tool can.
// A draft names a member by display name and never holds a ping (<@id>, @everyone, @here).
// A line whose number is missing is left out.

const { FMT, DOWS } = require('./awards');

const int = FMT.int, pct = FMT.pct, hour = FMT.hour, date = FMT.date;
const has = v => v !== null && v !== undefined;
// A display name is data. Stop it from pinging anyone or breaking the markdown.
const safe = s => String(s).replace(/[<@]/g, c => c + '\u200b').replace(/([*_`~|>])/g, '\\$1');

function recap(stats, assigned, siteUrl) {
  const s = stats.server, meta = stats.meta, L = [];
  L.push('**' + (meta.guild || 'SERVER').toUpperCase() + ' WRAPPED ' + meta.window.label + '**');
  L.push('_' + date(s.firstDate) + ' to ' + date(s.lastDate) + '. Nobody asked for an audit. Here it is anyway._');
  L.push('');
  L.push('**' + int(s.messages) + '** messages · **' + int(s.words) + '** words · **' + s.peopleWhoWrote + '** people · a message on **' + s.activeDays + ' of ' + s.daysSpan + '** days');
  if (s.busiestDay) L.push('• Busiest day: **' + date(s.busiestDay.date) + '**, ' + int(s.busiestDay.n) + ' messages');
  if (has(s.busiestHour)) L.push('• Peak hour: **' + hour(s.busiestHour) + '** · Peak day: **' + DOWS[s.busiestDow] + '** (' + meta.timezoneLabel + ')');
  if (s.longestStreak) L.push('• Server streak: **' + s.longestStreak.days + ' days** in a row');
  if (s.longestSilence) L.push('• Longest silence: **' + Math.round(s.longestSilence.hours) + ' hours**');
  if (s.channels.length) L.push('• Home channel: **#' + s.channels[0].name + '**, ' + pct(s.channels[0].share) + ' of everything');
  L.push('• ' + int(s.laughs) + ' typed laughs · ' + int(s.swears) + ' swears · ' + int(s.questions) + ' questions · ' + int(s.shouts) + ' messages in FULL CAPS');
  if (s.topReactions.length) L.push('• ' + int(s.reactionsTotal) + ' reactions. The favourites: ' + s.topReactions.slice(0, 5).map(e => e.emoji + ' ' + int(e.n)).join('  '));
  if (s.pairs.length) L.push('• Chattiest pair: **' + safe(s.pairs[0].a) + '** and **' + safe(s.pairs[0].b) + '**');
  if (s.johnny.commandsTotal) L.push('• Johnny answered ' + int(s.johnny.commandsTotal) + ' commands. He did not complain. Much.');
  L.push('');
  L.push('**The leaderboard**');
  stats.members.filter(m => m.messages > 0).forEach(m => L.push(m.rank + '. ' + safe(m.name) + ' · ' + int(m.messages) + ' (' + pct(m.share) + ')'));
  L.push('');
  L.push('_Member cards follow. Hours are ' + meta.timezoneLabel + '. No message was quoted._');
  // The address comes from the settings, never from Discord data.
  if (siteUrl) L.push('', 'The full page, with every chart: ' + siteUrl.replace(/\/*$/, '/') + meta.window.label + '/');
  return L.join('\n');
}

function awards(stats, assigned) {
  const L = ['**' + (stats.meta.guild || 'SERVER').toUpperCase() + ' WRAPPED ' + stats.meta.window.label + ' · THE AWARDS**', '_One winner each. No appeals._', ''];
  for (const a of assigned.winners) L.push(a.icon + ' **' + a.title + '** · ' + safe(a.winner));
  return L.join('\n');
}

function member(stats, assigned, m, maxAwards) {
  const mine = assigned.byMember[m.id], L = [];
  L.push('**' + (stats.meta.guild || 'SERVER').toUpperCase() + ' WRAPPED ' + stats.meta.window.label + ' · ' + safe(m.name) + '**');
  L.push('#' + m.rank + ' of ' + stats.server.peopleWhoWrote + ' · **' + int(m.messages) + '** messages' + (has(m.share) ? ' · ' + pct(m.share) + ' of the chat' : '')
    + (has(m.words) ? ' · ' + int(m.words) + ' words' : ''));
  L.push('');
  for (const a of mine.awards.slice(0, maxAwards)) L.push(a.icon + ' **' + a.title + '**: ' + a.text);
  if (mine.awards.length > maxAwards) L.push('…and ' + (mine.awards.length - maxAwards) + ' more: ' + mine.awards.slice(maxAwards).map(a => a.title).join(', ') + '.');
  if (mine.awards.length) L.push('');
  for (const l of mine.lines) L.push('> ' + l.text);
  if (mine.lines.length) L.push('');
  if (has(m.busiestHour)) L.push('• Peak hour: **' + hour(m.busiestHour) + '** · Peak day: **' + DOWS[m.busiestDow] + '**');
  if (m.longestStreak && m.longestStreak.days > 1) L.push('• Longest streak: **' + m.longestStreak.days + ' days** in a row');
  if (m.topChannel) L.push('• Home channel: **#' + m.topChannel.name + '** (' + pct(m.topChannel.share) + ')');
  if (m.talksAfter) L.push('• Talks most with: **' + safe(m.talksAfter.name) + '**');
  if (m.biggestFan) L.push('• Biggest fan: **' + safe(m.biggestFan.name) + '**, ' + int(m.biggestFan.n) + ' reactions');
  if (m.topReaction) L.push('• Reactions received: ' + int(m.reactionsReceived) + ', mostly ' + m.topReaction.emoji);
  if (m.signatureWords.length) L.push('• Says it more than anyone: ' + m.signatureWords.slice(0, 5).map(w => w.word).join(', '));
  if (has(m.laughsPer100) && m.laughs + m.swears + m.questions >= 10) {
    const count = (n, one, many) => int(n) + ' ' + (n === 1 ? one : many);
    L.push('• ' + count(m.laughs, 'typed laugh', 'typed laughs') + ' · ' + count(m.swears, 'swear', 'swears') + ' · ' + count(m.questions, 'question', 'questions'));
  }
  return L.join('\n').trim();
}

function all(stats, assigned, rules, siteUrl) {
  const out = [];
  if (!stats.server.enough) return out;
  out.push({ file: '01-server-recap.txt', text: recap(stats, assigned, siteUrl) });
  if (assigned.winners.length) out.push({ file: '02-awards.txt', text: awards(stats, assigned) });
  stats.members.filter(m => m.messages > 0).forEach((m, i) => {
    const n = String(i + 3).padStart(2, '0');
    out.push({ file: n + '-' + (m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'member') + '.txt', text: member(stats, assigned, m, rules.maxAwardsInPost || 5) });
  });
  return out;
}

module.exports = { all, recap, awards, member, safe };
