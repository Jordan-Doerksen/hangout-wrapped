// The page. Statistics and awards in, one self-contained HTML string out.
//
// The contract (DECISIONS, "The page"): inline CSS, no script, no external file, no link to a local
// path. All content is in the document. Motion is CSS only and sits inside
// @media (prefers-reduced-motion: no-preference); the rest state of every element is visible.
// A value that is null is left out: the page shows nothing rather than something false.

const { FMT, DOWS, MONTHS } = require('./awards');

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const int = FMT.int, pct = FMT.pct, hour = FMT.hour, date = FMT.date;
const has = v => v !== null && v !== undefined;
const slug = s => 'm-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const monthName = k => MONTHS[Number(k.split('-')[1]) - 1];
const plural = (n, one, many) => int(n) + ' ' + (n === 1 ? one : many);

function css(skin) {
  const t = skin.tokens;
  const vars = Object.keys(t).map(k => '--' + k + ':' + t[k]).join(';');
  return `
:root{${vars};--body:${skin.fonts.body};--display:${skin.fonts.display}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.55 var(--body);overflow-wrap:anywhere}
a{color:var(--gold)}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px}
.top{position:sticky;top:0;z-index:5;background:rgba(17,14,20,.94);border-bottom:1px solid var(--line)}
.top .wrap{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;padding-top:10px;padding-bottom:10px}
.top strong{font-family:var(--display);letter-spacing:.02em;margin-right:auto}
.top a{color:var(--ink);text-decoration:none;padding:4px 8px;border-radius:var(--radius);border:1px solid transparent}
.top a:hover,.top a:focus-visible{border-color:var(--gold);color:var(--gold);outline:none}
.cover{position:relative;overflow:hidden;padding:64px 0 40px;background:linear-gradient(180deg,var(--stage),var(--ground))}
.cover::before,.cover::after{content:"";position:absolute;width:70vmax;height:70vmax;border-radius:50%;pointer-events:none;filter:blur(8px)}
.cover::before{left:-28vmax;top:-44vmax;background:radial-gradient(closest-side,rgb(var(--gold-rgb) / .28),transparent)}
.cover::after{right:-30vmax;top:-36vmax;background:radial-gradient(closest-side,rgba(111,214,203,.18),transparent)}
.cover .wrap{position:relative;z-index:1}
.eyebrow{color:var(--gold);text-transform:uppercase;letter-spacing:.16em;font-size:.82rem;font-weight:700;margin:0 0 14px}
h1{font-family:var(--display);font-weight:700;font-size:clamp(2.6rem,10vw,6rem);line-height:.98;margin:0 0 18px}
h1 em{color:var(--gold)}
.lede{font-size:clamp(1.05rem,2.6vw,1.3rem);color:var(--dim);max-width:44em;margin:0 0 28px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
.tile{background:linear-gradient(180deg,var(--panel-2),var(--panel));border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;box-shadow:0 12px 26px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.06);min-width:0}
.tile b{display:block;font-size:clamp(1.5rem,5vw,2.3rem);font-weight:800;font-variant-numeric:tabular-nums;color:var(--gold);line-height:1.15}
.tile span{display:block;color:var(--dim);font-size:.78rem;text-transform:uppercase;letter-spacing:.08em}
.tile small{display:block;color:var(--dim);font-size:.82rem;margin-top:2px}
.tiles.small .tile b{font-size:clamp(1.15rem,3.6vw,1.5rem);color:var(--ink)}
.window{margin:22px 0 0;color:var(--dim);font-size:.92rem;border-left:3px solid var(--gold-deep);padding-left:12px;max-width:52em}
main{padding:8px 0 40px}
.panel{background:linear-gradient(180deg,var(--panel),var(--stage));border:1px solid var(--line);border-radius:var(--radius);padding:22px;margin:20px 0;box-shadow:0 16px 34px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.05)}
h2{font-family:var(--display);font-size:clamp(1.4rem,4.4vw,2rem);line-height:1.15;margin:0 0 4px}
h3{font-size:1rem;text-transform:uppercase;letter-spacing:.1em;color:var(--dim);margin:22px 0 10px}
.cap{color:var(--dim);margin:0 0 16px}
.sect{font-family:var(--display);font-size:clamp(1.8rem,6vw,3rem);margin:48px 0 6px}
.sect em{color:var(--gold)}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px}
.two .panel{margin:0}
.bars{display:grid;gap:9px;margin:0;padding:0;list-style:none}
.bars li{display:grid;grid-template-columns:minmax(64px,32%) minmax(0,1fr) auto;gap:10px;align-items:center}
.bars .lab{overflow-wrap:break-word;min-width:0}
.bars .lab small{display:block;color:var(--dim);font-size:.8rem}
.bars .val{font-variant-numeric:tabular-nums;font-weight:700;text-align:right}
.track{height:14px;background:var(--well);border-radius:3px;overflow:hidden;box-shadow:inset 0 1px 2px rgba(0,0,0,.5)}
.fill{display:block;height:100%;width:var(--w);min-width:2px;background:linear-gradient(90deg,var(--cool-2),var(--cool));border-radius:3px;transform-origin:left center}
.bars.gold .fill{background:linear-gradient(90deg,var(--gold-deep),var(--gold))}
.heat{display:grid;grid-template-columns:2.6em repeat(24,minmax(0,1fr));gap:2px;font-size:.72rem;color:var(--dim);align-items:center}
.heat i{display:block;aspect-ratio:1;border-radius:2px;background-color:var(--well);background-image:linear-gradient(rgb(var(--gold-rgb) / var(--v)),rgb(var(--gold-rgb) / var(--v)))}
.heat .hl{grid-column:span 6;padding-top:2px}
.chips{margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:6px}
.chips li{border:1px solid var(--line);border-radius:var(--radius);padding:4px 10px;background:var(--well);max-width:100%}
.chips li small{color:var(--dim);margin-left:6px;font-variant-numeric:tabular-nums}
.chips.big li{font-size:1.25rem;padding:6px 12px}
.awards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin:0;padding:0;list-style:none}
.award{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:start;padding:12px 14px;border-radius:var(--radius);border:1px solid var(--gold-deep);background:linear-gradient(135deg,rgb(var(--gold-rgb) / .16),rgb(var(--gold-rgb) / .03) 60%);position:relative;overflow:hidden}
.award .ico{font-size:1.7rem;line-height:1.1}
.award b{display:block;color:var(--gold);font-family:var(--display);font-size:1.1rem}
.award .who{display:block;font-weight:700}
.award p{margin:2px 0 0;color:var(--ink)}
.pairs{margin:0;padding:0;list-style:none;display:grid;gap:8px}
.pairs li{display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:8px}
.pairs li:last-child{border-bottom:0;padding-bottom:0}
.pairs b{font-variant-numeric:tabular-nums;color:var(--cool)}
.jump{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0;padding:0;list-style:none}
.jump a{display:block;text-decoration:none;color:var(--ink);border:1px solid var(--line);background:var(--panel);border-radius:var(--radius);padding:8px 12px}
.jump a small{color:var(--dim);margin-left:6px}
.jump a:hover,.jump a:focus-visible{border-color:var(--gold);color:var(--gold);outline:none}
.member{background:linear-gradient(180deg,var(--panel),var(--stage));border:1px solid var(--line);border-radius:var(--radius);margin:26px 0;box-shadow:0 18px 38px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.05);overflow:hidden;scroll-margin-top:64px}
.member>header{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;align-items:center;padding:20px 22px;background:linear-gradient(120deg,rgb(var(--gold-rgb) / .18),transparent 55%);border-bottom:1px solid var(--line)}
.rank{font-family:var(--display);font-size:clamp(2rem,8vw,3.2rem);color:var(--gold);line-height:1;font-weight:700}
.member h2{font-size:clamp(1.5rem,5.4vw,2.3rem)}
.member header p{margin:2px 0 0;color:var(--dim)}
.body{padding:20px 22px 22px}
.lines{margin:16px 0 0;padding:0;list-style:none;display:grid;gap:8px}
.lines li{border-left:3px solid var(--cool);padding:2px 0 2px 12px;font-size:1.05rem}
.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:18px}
.cols{display:grid;gap:2px;align-items:end;height:64px;border-bottom:1px solid var(--line)}
.cols.h{grid-template-columns:repeat(24,minmax(0,1fr))}
.cols.d{grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.cols i{display:block;height:calc(var(--h) * 100%);min-height:2px;background:linear-gradient(180deg,var(--cool),var(--cool-2));border-radius:2px 2px 0 0;transform-origin:center bottom}
.cols i.pk{background:linear-gradient(180deg,var(--gold),var(--gold-deep))}
.axis{display:grid;font-size:.72rem;color:var(--dim);margin-top:3px}
.axis.h{grid-template-columns:repeat(4,1fr)}
.axis.d{grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;text-align:center}
.fig{margin:0}
.fig figcaption{color:var(--dim);font-size:.9rem;margin-bottom:8px}
details{margin-top:18px;border:1px solid var(--line);border-radius:var(--radius);background:var(--well)}
summary{cursor:pointer;padding:10px 14px;font-weight:700;border-radius:var(--radius)}
summary:hover,summary:focus-visible{color:var(--gold);outline:1px solid var(--gold);outline-offset:-1px}
.fine{margin:0;padding:4px 14px 12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:0 24px}
.fine div{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:7px 0}
.fine dt{color:var(--dim)}
.fine dd{margin:0;text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.notes{color:var(--dim);font-size:.92rem}
.notes li{margin:4px 0}
footer{border-top:1px solid var(--line);padding:22px 0 40px;color:var(--dim);font-size:.88rem}
@media (max-width:520px){.bars li{grid-template-columns:minmax(0,1fr) auto;gap:3px 10px}.bars .lab{grid-column:1 / -1}.bars .lab small{display:inline;margin-left:8px}.wrap{padding:0 14px}.panel{padding:16px}.member>header,.body{padding-left:16px;padding-right:16px}.heat{grid-template-columns:2.2em repeat(24,minmax(0,1fr));gap:1px}}
@media (prefers-reduced-motion:no-preference){
html{scroll-behavior:smooth}
.cover::before{animation:drift 16s ease-in-out infinite alternate}
.cover::after{animation:drift 21s ease-in-out infinite alternate-reverse}
.cover .tile{animation:rise .7s cubic-bezier(.2,.7,.2,1) backwards}
.cover .tile:nth-child(2){animation-delay:.08s}.cover .tile:nth-child(3){animation-delay:.16s}.cover .tile:nth-child(4){animation-delay:.24s}
.tile,.jump a,.member{transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
.tile:hover{transform:translateY(-3px)}
.member:hover,.member:focus-within{border-color:var(--gold-deep)}
.award::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.12) 50%,transparent 60%);transform:translateX(-100%);animation:sheen 6s ease-in-out infinite}
@supports (animation-timeline:view()){
.panel,.member{animation:lift linear both;animation-timeline:view();animation-range:entry 0% entry 45%}
.fill{animation:grow linear both;animation-timeline:view();animation-range:entry 10% entry 90%}
.cols i{animation:growy linear both;animation-timeline:view();animation-range:entry 10% entry 100%}
}
}
@keyframes drift{from{transform:translate(0,0)}to{transform:translate(9vmax,5vmax)}}
@keyframes rise{from{transform:translateY(18px)}to{transform:none}}
@keyframes lift{from{transform:translateY(26px) scale(.985)}to{transform:none}}
@keyframes grow{from{transform:scaleX(.08)}to{transform:none}}
@keyframes growy{from{transform:scaleY(.1)}to{transform:none}}
@keyframes sheen{0%,70%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
`;
}

function bars(rows, cls) {
  const max = Math.max.apply(null, rows.map(r => r.n).concat([1]));
  return '<ul class="bars' + (cls ? ' ' + cls : '') + '">' + rows.map(r =>
    '<li><span class="lab">' + esc(r.label) + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</span>'
    + '<span class="track"><span class="fill" style="--w:' + (r.n / max * 100).toFixed(1) + '%"></span></span>'
    + '<span class="val">' + int(r.n) + '</span></li>').join('') + '</ul>';
}

function chips(items, cls) {
  return '<ul class="chips' + (cls ? ' ' + cls : '') + '">' + items.map(i =>
    '<li>' + esc(i.label) + (has(i.n) ? '<small>' + int(i.n) + '</small>' : '') + '</li>').join('') + '</ul>';
}

function awardItem(a, withWinner) {
  return '<li class="award"><span class="ico" aria-hidden="true">' + esc(a.icon) + '</span><div><b>' + esc(a.title) + '</b>'
    + (withWinner ? '<span class="who">' + esc(a.winner) + '</span>' : '') + '<p>' + esc(a.text) + '</p></div></li>';
}

function tile(value, label, sub) {
  return '<div class="tile"><b>' + esc(value) + '</b><span>' + esc(label) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
}

function heat(grid) {
  const max = Math.max.apply(null, grid.map(r => Math.max.apply(null, r)).concat([1]));
  let out = '<div class="heat" role="img" aria-label="Messages by weekday and hour. Brighter means more messages.">';
  grid.forEach((row, d) => {
    out += '<span>' + DOWS[d].slice(0, 3) + '</span>';
    row.forEach((n, h) => {
      out += '<i style="--v:' + (n ? Math.max(0.06, Math.sqrt(n / max)).toFixed(2) : 0) + '" title="' + DOWS[d] + ', ' + hour(h) + ': ' + int(n) + '"></i>';
    });
  });
  out += '<span></span><span class="hl">midnight</span><span class="hl">6 a.m.</span><span class="hl">noon</span><span class="hl">6 p.m.</span></div>';
  return out;
}

function cols(values, kind, peak) {
  const max = Math.max.apply(null, values.concat([1]));
  return '<div class="cols ' + kind + '" aria-hidden="true">' + values.map((v, i) =>
    '<i' + (i === peak ? ' class="pk"' : '') + ' style="--h:' + (v / max).toFixed(3) + '" title="' + int(v) + '"></i>').join('') + '</div>';
}

function memberCard(m, mine, server) {
  const fine = [];
  const add = (label, value) => { if (has(value) && value !== '') fine.push('<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>'); };
  const tiles = [];
  if (has(m.words)) tiles.push(tile(int(m.words), 'words typed'));
  if (has(m.avgWords)) tiles.push(tile(m.avgWords, 'words a message'));
  if (has(m.activeDays)) tiles.push(tile(m.activeDays, 'days active', 'of ' + server.activeDays));
  if (m.longestStreak) tiles.push(tile(m.longestStreak.days, m.longestStreak.days === 1 ? 'day streak' : 'days in a row', date(m.longestStreak.from) + ' to ' + date(m.longestStreak.to)));
  if (has(m.busiestHour)) tiles.push(tile(hour(m.busiestHour), 'peak hour'));
  if (m.topChannel) tiles.push(tile('#' + m.topChannel.name, 'home channel', pct(m.topChannel.share) + ' of messages'));

  if (has(m.busiestDow)) add('Peak weekday', DOWS[m.busiestDow]);
  if (m.busiestDay) add('Busiest single day', date(m.busiestDay.date) + ' (' + int(m.busiestDay.n) + ' messages)');
  if (has(m.avgPerActiveDay)) add('Messages on an active day', m.avgPerActiveDay);
  if (has(m.nightOwlShare)) add('Sent midnight to 5 a.m.', pct(m.nightOwlShare));
  if (has(m.earlyBirdShare)) add('Sent 5 to 9 a.m.', pct(m.earlyBirdShare));
  if (has(m.weekendShare)) add('Sent on a weekend', pct(m.weekendShare));
  if (m.quietestStretch) add('Longest break', FMT.days(m.quietestStretch.days) + ' (' + date(m.quietestStretch.from) + ' to ' + date(m.quietestStretch.to) + ')');
  if (m.longest) add('Longest message', int(m.longest.words) + ' words, ' + date(m.longest.date) + ', #' + m.longest.channel);
  if (has(m.oneWordShare)) add('One-word messages', pct(m.oneWordShare));
  if (m.longestRun) add('Most messages in a row', m.longestRun.n + ' on ' + date(m.longestRun.date));
  if (m.messages) add('Replies sent / received', int(m.repliesGiven) + ' / ' + int(m.repliesReceived));
  if (m.selfReplies) add('Replies to own message', int(m.selfReplies));
  if (m.messages) add('Pings sent / received', int(m.mentionsGiven) + ' / ' + int(m.mentionsReceived));
  if (m.messages) add('Reactions received', int(m.reactionsReceived) + (m.topReaction ? ' (mostly ' + m.topReaction.emoji + ')' : ''));
  if (has(m.reactionsGiven)) add('Reactions given', int(m.reactionsGiven) + (m.topReactionGiven ? ' (mostly ' + m.topReactionGiven.emoji + ')' : ''));
  if (m.mostReacted) add('Most-reacted message', m.mostReacted.count + ' reactions, ' + date(m.mostReacted.date) + ', #' + m.mostReacted.channel);
  if (m.messages) add('Links / pictures / GIFs', int(m.links) + ' / ' + int(m.images) + ' / ' + int(m.gifs));
  if (m.topDomain) add('Favourite site to link', m.topDomain.host + ' (' + int(m.topDomain.n) + ')');
  if (has(m.questionRate)) add('Questions asked', int(m.questions) + ' (' + pct(m.questionRate) + ')');
  if (has(m.shoutRate)) add('Messages in FULL CAPITALS', int(m.shouts));
  if (has(m.laughsPer100)) add('Typed laughs', int(m.laughs) + ' (' + m.laughsPer100 + ' per 100)');
  if (has(m.swearsPer100)) add('Swears', int(m.swears) + ' (' + m.swearsPer100 + ' per 100)');
  if (m.topSwear) add('Favourite swear', m.topSwear.word + ' (' + int(m.topSwear.n) + ')');
  if (has(m.editRate)) add('Messages edited', int(m.edits));
  if (m.topEmoji.length) add('Emoji typed', int(m.emojiUsed) + ' (' + m.topEmoji.map(e => e.emoji).join(' ') + ')');
  if (m.polls) add('Polls started', int(m.polls));
  if (m.messages) add('Silences broken / last words', int(m.starts) + ' / ' + int(m.lastWords));
  if (m.johnny.total) add('Requests to Johnny', int(m.johnny.total) + (m.johnny.topCommand ? ' (mostly /' + m.johnny.topCommand.name + ')' : ''));
  if (m.first) add('First message', date(m.first.date) + ', #' + m.first.channel);
  if (m.last) add('Latest message', date(m.last.date) + ', #' + m.last.channel);

  const people = [];
  if (m.talksAfter) people.push({ label: 'Talks most with ' + m.talksAfter.name });
  if (m.topReplyTo) people.push({ label: 'Replies most to ' + m.topReplyTo.name, n: m.topReplyTo.n });
  if (m.topReplyFrom) people.push({ label: 'Most replies from ' + m.topReplyFrom.name, n: m.topReplyFrom.n });
  if (m.reactsMostTo) people.push({ label: 'Reacts most to ' + m.reactsMostTo.name, n: m.reactsMostTo.n });
  if (m.biggestFan) people.push({ label: 'Biggest fan: ' + m.biggestFan.name, n: m.biggestFan.n });

  let out = '<article class="member" id="' + slug(m.name) + '"><header><div class="rank" aria-label="Rank ' + (m.rank || '') + '">' + (m.rank ? '#' + m.rank : '') + '</div><div>'
    + '<h2>' + esc(m.name) + '</h2><p>'
    + (m.messages ? plural(m.messages, 'message', 'messages') + (has(m.share) ? ' · ' + pct(m.share) + ' of the chat' : '') : 'No message in the window')
    + (m.joined ? ' · joined ' + date(m.joined) : '') + '</p></div></header><div class="body">';
  if (mine.awards.length) out += '<ul class="awards">' + mine.awards.map(a => awardItem(a, false)).join('') + '</ul>';
  if (mine.lines.length) out += '<ul class="lines">' + mine.lines.map(l => '<li>' + esc(l.text) + '</li>').join('') + '</ul>';
  if (tiles.length) out += '<h3>The numbers</h3><div class="tiles small">' + tiles.join('') + '</div>';
  if (has(m.busiestHour)) {
    out += '<h3>The schedule</h3><div class="charts">'
      + '<figure class="fig"><figcaption>By hour. Peak: ' + hour(m.busiestHour) + '.</figcaption>' + cols(m.hours, 'h', m.busiestHour)
      + '<div class="axis h"><span>midnight</span><span>6 a.m.</span><span>noon</span><span>6 p.m.</span></div></figure>'
      + '<figure class="fig"><figcaption>By weekday. Peak: ' + DOWS[m.busiestDow] + '.</figcaption>' + cols(m.dows, 'd', m.busiestDow)
      + '<div class="axis d">' + DOWS.map(d => '<span>' + d.slice(0, 2) + '</span>').join('') + '</div></figure></div>';
  }
  if (people.length) out += '<h3>The company</h3>' + chips(people);
  if (m.signatureWords.length) out += '<h3>Says it more than anyone else</h3>' + chips(m.signatureWords.map(w => ({ label: w.word, n: w.n })));
  if (m.favouriteWords.length) out += '<h3>Says it a lot</h3>' + chips(m.favouriteWords.map(w => ({ label: w.word, n: w.n })));
  if (fine.length) out += '<details><summary>The fine print (' + fine.length + ' more numbers)</summary><dl class="fine">' + fine.join('') + '</dl></details>';
  if (!m.messages) out += '<p class="cap">Nothing to count. No statistic is shown for this member.</p>';
  return out + '</div></article>';
}

function page(stats, assigned, skin) {
  const s = stats.server, meta = stats.meta;
  const scanDate = meta.scannedAt ? date(meta.scannedAt.slice(0, 10)) : null;
  const title = (meta.guild || 'Server') + ' Wrapped ' + meta.window.label;
  const span = s.firstDate ? date(s.firstDate) + ' to ' + date(s.lastDate) + ' ' + meta.window.label : meta.window.label;
  const withMsgs = stats.members.filter(m => m.messages > 0);

  let h = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex"><title>' + esc(title) + '</title><style>' + css(skin) + '</style></head><body>';
  h += '<nav class="top" aria-label="Sections"><div class="wrap"><strong>' + esc(title) + '</strong>'
    + '<a href="#recap">Recap</a><a href="#awards">Awards</a><a href="#members">Members</a></div></nav>';

  h += '<header class="cover"><div class="wrap"><p class="eyebrow">' + esc(meta.guild || '') + ' · ' + esc(span) + '</p>'
    + '<h1>' + esc(meta.guild || 'Server') + ', <em>Wrapped</em></h1>';
  if (s.enough) {
    h += '<p class="lede">' + plural(s.daysSpan, 'day', 'days') + '. ' + plural(s.messages, 'message', 'messages') + '. Nobody asked for an audit. Here it is anyway.</p>'
      + '<div class="tiles">' + tile(int(s.messages), 'messages') + tile(int(s.words), 'words typed')
      + tile(s.peopleWhoWrote, 'people talking') + tile(s.activeDays + ' of ' + s.daysSpan, 'days with a message') + '</div>';
  } else {
    h += '<p class="lede">There are too few messages in the window for a recap. Nothing is shown rather than a guess.</p>';
  }
  h += '<p class="window">Window: calendar year ' + esc(meta.window.label) + '.'
    + (s.firstDate ? ' The first message in the window is from ' + date(s.firstDate) + ', so the numbers start there.' : '')
    + (scanDate ? ' Scanned on ' + scanDate + '.' : '') + ' Hours and weekdays are in ' + esc(meta.timezoneLabel) + ' for everyone.</p>'
    + '</div></header><main class="wrap">';

  if (s.enough) {
    h += '<h2 class="sect" id="recap">The <em>recap</em></h2><p class="cap">The whole server, counted.</p>';

    h += '<div class="two"><section class="panel"><h2>Month by month</h2><p class="cap">'
      + (s.busiestDay ? 'Busiest day: ' + date(s.busiestDay.date) + ', with ' + int(s.busiestDay.n) + ' messages.' : '') + '</p>'
      + bars(s.months.map(m => ({ label: monthName(m.month), n: m.n }))) + '</section>';
    h += '<section class="panel"><h2>The leaderboard</h2><p class="cap">Messages sent. Volume is not the same as wisdom.</p>'
      + bars(withMsgs.map(m => ({ label: m.name, n: m.messages, sub: pct(m.share) })), 'gold') + '</section></div>';

    h += '<section class="panel"><h2>When the chat is awake</h2><p class="cap">'
      + (has(s.busiestHour) ? 'Peak hour: ' + hour(s.busiestHour) + '. Peak day: ' + DOWS[s.busiestDow] + '. ' : '')
      + (has(s.nightShare) ? pct(s.nightShare) + ' of messages were sent between midnight and 5 a.m.' : '') + '</p>' + heat(s.grid) + '</section>';

    const facts = [];
    if (s.longestStreak) facts.push(tile(s.longestStreak.days, 'days in a row', 'the server streak, ' + date(s.longestStreak.from) + ' to ' + date(s.longestStreak.to)));
    if (s.longestSilence) facts.push(tile(Math.round(s.longestSilence.hours) + ' h', 'longest silence', date(s.longestSilence.from) + ' to ' + date(s.longestSilence.to)));
    facts.push(tile(int(s.laughs), 'typed laughs'));
    facts.push(tile(int(s.swears), 'swears'));
    facts.push(tile(int(s.questions), 'questions'));
    facts.push(tile(int(s.shouts), 'messages in FULL CAPS'));
    facts.push(tile(int(s.reactionsTotal), 'reactions'));
    facts.push(tile(int(s.links), 'links'));
    facts.push(tile(int(s.files), 'files and pictures'));
    facts.push(tile(int(s.edits), 'edited messages'));
    if (s.polls) facts.push(tile(int(s.polls), 'polls'));
    if (s.longestMessage) facts.push(tile(int(s.longestMessage.words) + ' words', 'longest message', s.longestMessage.by + ', ' + date(s.longestMessage.date)));
    h += '<section class="panel"><h2>Odd numbers</h2><p class="cap">Counted because they could be.</p><div class="tiles small">' + facts.join('') + '</div></section>';

    h += '<div class="two"><section class="panel"><h2>Where it happens</h2><p class="cap">Messages by channel, with the loudest voice in each.</p>'
      + bars(s.channels.map(c => ({ label: '#' + c.name, n: c.n, sub: c.top ? 'most: ' + c.top : '' }))) + '</section>';
    h += '<section class="panel"><h2>Who talks to whom</h2><p class="cap">Messages sent within ' + meta.thresholds.adjacencyMinutes + ' minutes of each other, in one channel.</p>'
      + (s.pairs.length ? '<ul class="pairs">' + s.pairs.map(p => '<li><span>' + esc(p.a) + ' and ' + esc(p.b) + '</span><b>' + int(p.n) + '</b></li>').join('') + '</ul>' : '')
      + (s.replyPairs.length ? '<h3>Reply button</h3><ul class="pairs">' + s.replyPairs.slice(0, 3).map(p => '<li><span>' + esc(p.from) + ' replies to ' + esc(p.to) + '</span><b>' + int(p.n) + '</b></li>').join('') + '</ul>' : '')
      + (s.reactPairs.length ? '<h3>Reaction button</h3><ul class="pairs">' + s.reactPairs.slice(0, 3).map(p => '<li><span>' + esc(p.from) + ' reacts to ' + esc(p.to) + '</span><b>' + int(p.n) + '</b></li>').join('') + '</ul>' : '')
      + '</section></div>';

    h += '<div class="two">';
    if (s.topReactions.length || s.topEmoji.length) {
      h += '<section class="panel"><h2>The reactions</h2><p class="cap">' + int(s.reactionsTotal) + ' reactions handed out.</p>'
        + (s.topReactions.length ? chips(s.topReactions.map(e => ({ label: e.emoji, n: e.n })), 'big') : '')
        + (s.topEmoji.length ? '<h3>Emoji typed in messages</h3>' + chips(s.topEmoji.map(e => ({ label: e.emoji, n: e.n })), 'big') : '') + '</section>';
    }
    if (s.topWords.length) {
      h += '<section class="panel"><h2>The house vocabulary</h2><p class="cap">The most-used words, after the boring ones are removed.</p>'
        + chips(s.topWords.map(w => ({ label: w.word, n: w.n }))) + '</section>';
    }
    h += '</div><div class="two">';
    if (s.topDomains.length) {
      h += '<section class="panel"><h2>The link pile</h2><p class="cap">Where the ' + int(s.links) + ' links point.</p>'
        + bars(s.topDomains.map(d => ({ label: d.host, n: d.n }))) + '</section>';
    }
    if (s.johnny.commandsTotal || s.johnny.asks) {
      h += '<section class="panel"><h2>Johnny&#39;s shift</h2><p class="cap">The bot answered ' + plural(s.johnny.commandsTotal, 'command', 'commands')
        + (s.johnny.asks ? ' and ' + plural(s.johnny.asks, 'direct question', 'direct questions') : '') + '. He did not complain. Much.'
        + (s.johnny.topAsker ? ' Best customer: ' + esc(s.johnny.topAsker.name) + '.' : '') + '</p>'
        + chips(s.johnny.commands.slice(0, 10).map(c => ({ label: '/' + c.name, n: c.n }))) + '</section>';
    }
    h += '</div>';

    if (assigned.winners.length) {
      h += '<h2 class="sect" id="awards">The <em>awards</em></h2><p class="cap">' + assigned.winners.length
        + ' awards. One winner each. No appeals.</p><ul class="awards">' + assigned.winners.map(a => awardItem(a, true)).join('') + '</ul>';
    }
  }

  h += '<h2 class="sect" id="members">The <em>members</em></h2><p class="cap">One card each. Ranked by messages, which is not a ranking of anything else.</p>'
    + '<ul class="jump">' + stats.members.map(m => '<li><a href="#' + slug(m.name) + '">' + esc(m.name) + '<small>' + int(m.messages) + '</small></a></li>').join('') + '</ul>';
  for (const m of stats.members) h += memberCard(m, assigned.byMember[m.id], s);

  const notes = [];
  notes.push('Read: ' + meta.channelsRead.filter(c => !c.thread).map(c => '#' + c.name).join(', ') + '.');
  if (meta.unreadable.length) notes.push('Not read, because the bot has no access: ' + meta.unreadable.map(c => (c.thread ? 'thread ' : '#') + c.name).join(', ') + '. Anything said there is not counted.');
  notes.push('Direct messages and voice calls are not read and not counted.');
  if (!meta.memberListAvailable) notes.push('The member list was not available, so a member who wrote nothing in the window has no card.');
  notes.push('No message text is quoted on this page. ' + (meta.wordsReviewed ? 'Word lists were reviewed by hand, and some words were left out.' : 'Word lists are not shown, because no reviewed list of words to leave out was found.'));
  if (!meta.reactionGiversRead) notes.push('Who gave each reaction was not read, so only reactions received are shown.');
  notes.push('A number with too little data behind it is left out. Habits need ' + meta.thresholds.minMessagesForHabits + ' messages, an award needs ' + meta.thresholds.minMessagesForAward + ', word lists need ' + meta.thresholds.minMessagesForWords + '.');
  notes.push('A bot has no card. Bot messages in the window: ' + stats.bots.map(b => b.name + ' ' + int(b.messages)).join(', ') + '.');
  h += '<section class="panel" id="notes"><h2>How this was counted</h2><ul class="notes">' + notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul></section>';

  h += '</main><footer><div class="wrap">' + esc(title) + '. Counted from the server&#39;s own messages by a read-only script. It sent nothing.</div></footer></body></html>';
  // "1 p.m." already ends in a full stop. A sentence that ends on an hour must not get two.
  return h.replace(/([ap]\.m\.)\./g, '$1');
}

module.exports = { page, esc, slug };
