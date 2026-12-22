// Awards and one-liners. Rules in, winners and lines out. Pure: the same statistics give the same result.
// No model writes a line here (DECISIONS 8). A line whose number is missing is dropped, never guessed.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOWS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const FMT = {
  int: v => Number(v).toLocaleString('en-CA'),
  pct: v => { const p = v * 100; return p > 0 && p < 1 ? 'under 1%' : Math.round(p) + '%'; },
  hour: v => (v === 0 ? 'midnight' : v === 12 ? 'noon' : v < 12 ? v + ' a.m.' : (v - 12) + ' p.m.'),
  dow: v => DOWS[v],
  date: v => { const [, m, d] = String(v).split('-').map(Number); return d + ' ' + MONTHS[m - 1]; },
  days: v => (v === 1 ? '1 day' : v + ' days'),
};

function get(obj, path) {
  return path.split('.').reduce((o, k) => (o === null || o === undefined ? undefined : o[k]), obj);
}

// Puts numbers in a template. Returns null when a number is missing: show nothing, not a gap.
function fill(text, ctx) {
  let missing = false;
  const out = text.replace(/\{([\w.]+)(?:\|(\w+))?\}/g, (_, path, fmt) => {
    const v = get(ctx, path);
    if (v === null || v === undefined || v === '') { missing = true; return ''; }
    return fmt ? FMT[fmt](v) : String(v);
  });
  return missing ? null : out.replace(/([ap]\.m\.)\./g, '$1');
}

function test(cond, ctx) {
  const v = get(ctx, cond.stat);
  if (typeof v !== 'number') return false;
  let against = cond.value;
  if (cond.timesStat) {
    const other = get(ctx, cond.timesStat);
    if (typeof other !== 'number') return false;
    against = other * cond.factor;
  }
  switch (cond.op) {
    case '>=': return v >= against;
    case '<=': return v <= against;
    case '>': return v > against;
    case '<': return v < against;
    case '==': return v === against;
    default: throw new Error('unknown op in awards.json: ' + cond.op);
  }
}

function assign(stats, rules) {
  const th = stats.meta.thresholds;
  const ctxOf = m => Object.assign({}, m, { server: stats.server });
  const byMember = {};
  for (const m of stats.members) byMember[m.id] = { awards: [], lines: [] };
  const winners = [];

  for (const a of rules.awards) {
    const floor = a.minMessages === undefined ? th.minMessagesForAward : a.minMessages;
    let best = null;
    for (const m of stats.members) {
      const ctx = ctxOf(m);
      const v = get(ctx, a.stat);
      if (m.messages < floor || typeof v !== 'number') continue;
      if (a.min !== undefined && v < a.min) continue;
      if ((a.require || []).some(c => !test(c, ctx))) continue;
      const better = !best || (a.pick === 'min' ? v < best.v : v > best.v);
      if (better) best = { m, v, ctx };
    }
    if (!best) continue;
    const text = fill(a.text, best.ctx);
    if (!text) continue;
    const won = { id: a.id, icon: a.icon, title: a.title, text, winner: best.m.name, winnerId: best.m.id };
    winners.push(won);
    byMember[best.m.id].awards.push(won);
  }

  for (const m of stats.members) {
    const ctx = ctxOf(m);
    for (const l of rules.lines) {
      if (byMember[m.id].lines.length >= rules.maxLinesOnCard) break;
      if (!l.when.every(c => test(c, ctx))) continue;
      const text = fill(l.text, ctx);
      if (text) byMember[m.id].lines.push({ id: l.id, text });
    }
  }
  return { winners, byMember };
}

module.exports = { assign, fill, test, get, FMT, MONTHS, DOWS };
