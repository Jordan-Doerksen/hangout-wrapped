// The Discord reader. GET only: this module refuses every other method, so the tool cannot
// post, react, edit or delete (DECISIONS, constraint 1).
//
// Plain fetch to the REST API. It never opens the gateway, so it does not disturb the hosted bot.

const log = require('./log');

const sleep = ms => new Promise(r => setTimeout(r, ms));

function client(cfg, token) {
  if (!token) throw new Error('BOT_TOKEN is not set.');
  let last = 0;

  async function get(route, attempt) {
    const tries = attempt || 1;
    // One request at a time, with a fixed gap. The scan is a slow reader on purpose.
    const wait = last + cfg.requestGapMs - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), cfg.timeoutMs);
    let res, text;
    try {
      res = await fetch(cfg.apiBase + route, {
        method: 'GET',
        headers: {
          Authorization: 'Bot ' + token,
          'User-Agent': 'DiscordBot (hangout-wrapped reader, 1.0)',
        },
        signal: ctl.signal,
      });
      text = await res.text();
    } finally {
      clearTimeout(timer);
    }
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (_) { /* reported below */ }

    if (res.status === 429 && tries <= cfg.rateLimitRetries) {
      const waitMs = Math.min(Math.ceil(((json && json.retry_after) || 1) * 1000) + 250, cfg.rateLimitMaxWaitMs);
      log.warn('rate_limited', { route: route.split('?')[0], waitMs, attempt: tries });
      await sleep(waitMs);
      return get(route, tries + 1);
    }
    if (!res.ok) {
      const err = new Error('Discord answered ' + res.status + ' on GET ' + route.split('?')[0]
        + ': ' + (json && json.message ? json.message : String(text).slice(0, 120)));
      err.status = res.status;
      throw err;
    }
    // Discord says how many requests are left in this bucket. At zero, wait the time it names.
    if (res.headers.get('x-ratelimit-remaining') === '0') {
      const after = Number(res.headers.get('x-ratelimit-reset-after')) || 1;
      await sleep(Math.min(after * 1000 + 100, cfg.rateLimitMaxWaitMs));
    }
    return json;
  }

  return { get };
}

// A Discord id holds its creation time. This makes the id that a given time would have.
function snowflakeAt(ms) {
  return String((BigInt(ms) - 1420070400000n) << 22n);
}

module.exports = { client, snowflakeAt };
