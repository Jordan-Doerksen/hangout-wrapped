// scan — reads the Hangout server's message history and saves it to data/ on this PC.
//
// READ-ONLY. It sends GET requests and nothing else (lib/discord.js refuses any other method).
// It reads one server: the one GUILD_ID names, and only when that server's name matches
// config "expectGuildName". It never lists Johnny's other servers and never reads a direct message.
//
// Run:
//   node scripts/scan.js --proof     one small fetch; proves message text comes back; saves nothing
//   node scripts/scan.js             the proof, then the full scan
//
// Exit code: 0 = done.  1 = refused or failed (the reason is printed and logged).
//            3 = message text does not come back; the bot's Message Content setting is off.

const fs = require('fs');
const path = require('path');

const log = require('../lib/log');
const env = require('../lib/env');
const { client, snowflakeAt } = require('../lib/discord');
const CFG = require('../lib/year').load();

const DATA = CFG.paths.data;
const MSG_DIR = path.join(DATA, 'messages');
const HUMAN_TYPES = [0, 19]; // 0 = a normal message, 19 = a reply

function fail(reason, code) {
  console.error('REFUSED: ' + reason);
  log.error('scan_refused', { reason });
  process.exit(code || 1);
}

// Keep only the fields the statistics use. Avatars, embeds' bodies and file URLs are dropped.
function slim(m) {
  const out = {
    id: m.id,
    ch: m.channel_id,
    t: m.timestamp,
    type: m.type,
    a: { id: m.author.id, u: m.author.username, g: m.author.global_name || null, bot: !!m.author.bot },
    c: m.content || '',
  };
  if (m.edited_timestamp) out.e = m.edited_timestamp;
  if (m.attachments && m.attachments.length) {
    out.att = m.attachments.map(a => ({ ct: a.content_type || null, ext: path.extname(a.filename || '').toLowerCase() }));
  }
  if (m.embeds && m.embeds.length) out.emb = m.embeds.map(e => e.type || 'rich');
  if (m.sticker_items && m.sticker_items.length) out.st = m.sticker_items.length;
  if (m.reactions && m.reactions.length) {
    out.rx = m.reactions.map(r => ({ n: r.emoji.name, id: r.emoji.id || null, c: r.count }));
  }
  if (m.mentions && m.mentions.length) out.men = m.mentions.map(u => u.id);
  if (m.message_reference && m.message_reference.message_id) out.ref = m.message_reference.message_id;
  if (m.referenced_message && m.referenced_message.author) out.refA = m.referenced_message.author.id;
  const ixUser = (m.interaction_metadata && m.interaction_metadata.user) || (m.interaction && m.interaction.user);
  if (ixUser) out.ix = { uid: ixUser.id, name: (m.interaction && m.interaction.name) || null };
  if (m.webhook_id) out.web = 1;
  if (m.poll) out.poll = 1;
  if (m.pinned) out.pin = 1;
  return out;
}

function hasBody(m) {
  return !!(m.content || (m.attachments && m.attachments.length) || (m.embeds && m.embeds.length)
    || (m.sticker_items && m.sticker_items.length) || m.poll || m.message_snapshots);
}

async function proof(api, channels) {
  const wanted = channels.find(c => c.name === CFG.proof.channel) || channels[0];
  let msgs;
  try {
    msgs = await api.get('/channels/' + wanted.id + '/messages?limit=' + CFG.proof.limit);
  } catch (err) {
    fail('the proof fetch on #' + wanted.name + ' failed: ' + err.message);
  }
  const humans = msgs.filter(m => !m.author.bot && HUMAN_TYPES.includes(m.type));
  const withBody = humans.filter(hasBody).length;
  const withText = humans.filter(m => m.content).length;
  console.log('PROOF  #' + wanted.name + ': ' + msgs.length + ' newest messages, ' + humans.length
    + ' from people, ' + withText + ' with text, ' + withBody + ' not empty.');
  log.info('proof', { channel: wanted.name, fetched: msgs.length, humans: humans.length, withText, withBody });
  if (humans.length && withBody / humans.length < CFG.proof.minBodyShare) {
    console.error('STOP: message text does not come back. In the Discord Developer Portal, open the bot, '
      + 'then Bot, then switch on "Message Content Intent".');
    log.error('proof_no_text', { humans: humans.length, withBody });
    process.exit(3);
  }
  return { channel: wanted.name, fetched: msgs.length, humans: humans.length, withText, withBody };
}

async function findThreads(api, guildId, parents, notes) {
  const threads = [];
  const parentIds = new Set(parents.map(c => c.id));
  try {
    const active = await api.get('/guilds/' + guildId + '/threads/active');
    for (const t of active.threads || []) if (parentIds.has(t.parent_id)) threads.push(t);
  } catch (err) {
    notes.push('active threads: ' + err.message);
  }
  for (const c of parents) {
    if (c.type === 2) continue; // a voice channel has no threads
    let before = '';
    for (let page = 0; page < 50; page++) {
      let res;
      try {
        res = await api.get('/channels/' + c.id + '/threads/archived/public?limit=100' + before);
      } catch (err) {
        if (err.status !== 403) notes.push('archived threads of #' + c.name + ': ' + err.message);
        break;
      }
      for (const t of res.threads || []) threads.push(t);
      if (!res.has_more || !res.threads.length) break;
      before = '&before=' + encodeURIComponent(res.threads[res.threads.length - 1].thread_metadata.archive_timestamp);
    }
  }
  const seen = new Set();
  return threads.filter(t => (seen.has(t.id) ? false : seen.add(t.id)));
}

async function readChannel(api, channel, startMs, endMs) {
  const file = path.join(MSG_DIR, channel.id + '.jsonl');
  const tmp = file + '.tmp';
  const out = fs.createWriteStream(tmp);
  let before = endMs < Date.now() ? snowflakeAt(endMs) : null;
  let saved = 0, pages = 0, oldest = null, newest = null;
  try {
    for (; pages < CFG.maxPagesPerChannel; pages++) {
      const batch = await api.get('/channels/' + channel.id + '/messages?limit=' + CFG.pageSize
        + (before ? '&before=' + before : ''));
      if (!batch.length) break;
      let pastStart = false;
      for (const m of batch) {
        const ms = Date.parse(m.timestamp);
        if (ms < startMs) { pastStart = true; continue; }
        if (ms >= endMs) continue;
        out.write(JSON.stringify(slim(m)) + '\n');
        saved++;
        if (!newest) newest = m.timestamp;
        oldest = m.timestamp;
      }
      before = batch[batch.length - 1].id;
      if (pastStart || batch.length < CFG.pageSize) break;
    }
  } finally {
    await new Promise(r => out.end(r));
  }
  fs.renameSync(tmp, file);
  return { saved, pages: pages + 1, oldest, newest };
}

async function readMembers(api, guildId) {
  const all = [];
  let after = '0';
  for (let page = 0; page < 100; page++) {
    const batch = await api.get('/guilds/' + guildId + '/members?limit=1000&after=' + after);
    for (const m of batch) {
      all.push({
        id: m.user.id, u: m.user.username, g: m.user.global_name || null, nick: m.nick || null,
        bot: !!m.user.bot, joined: m.joined_at || null,
      });
    }
    if (batch.length < 1000) break;
    after = batch[batch.length - 1].user.id;
  }
  return all;
}

(async () => {
  const proofOnly = process.argv.includes('--proof');
  let secrets;
  try { secrets = env.load(CFG.envFile); } catch (err) { fail(err.message); }
  if (!secrets.BOT_TOKEN) fail('BOT_TOKEN is not set in the bot .env file.');
  if (!secrets.GUILD_ID) fail('GUILD_ID is not set in the bot .env file. This tool scans that one server only.');
  const api = client(CFG, secrets.BOT_TOKEN);

  const guild = await api.get('/guilds/' + secrets.GUILD_ID + '?with_counts=true');
  if (!guild.name.toLowerCase().includes(CFG.expectGuildName.toLowerCase())) {
    fail('GUILD_ID does not point at a server named "' + CFG.expectGuildName + '". Nothing was read.');
  }
  console.log('SERVER ' + guild.name + ' (about ' + (guild.approximate_member_count || '?') + ' members)');

  const allChannels = await api.get('/guilds/' + guild.id + '/channels');
  const channels = allChannels
    .filter(c => CFG.channelTypes.includes(c.type) && !CFG.skipChannels.includes(c.name))
    .sort((a, b) => a.position - b.position);
  if (!channels.length) fail('no text channel is visible to the bot.');

  const proofResult = await proof(api, channels);
  if (proofOnly) { console.log('PROOF ONLY: nothing saved.'); return; }

  fs.mkdirSync(MSG_DIR, { recursive: true });
  for (const f of fs.readdirSync(MSG_DIR)) fs.rmSync(path.join(MSG_DIR, f)); // a scan replaces the last scan

  const notes = [];
  const threads = CFG.readThreads ? await findThreads(api, guild.id, channels, notes) : [];
  const startMs = Date.parse(CFG.window.start);
  const endMs = Date.parse(CFG.window.end);
  if (startMs > Date.now()) fail('the year ' + CFG.year + ' has not started. Nothing to read.');

  const targets = channels.map(c => ({ id: c.id, name: c.name, type: c.type, parent: null }))
    .concat(threads.map(t => ({ id: t.id, name: t.name, type: t.type, parent: t.parent_id })));
  const read = [], unread = [];
  let total = 0;
  for (const c of targets) {
    const label = (c.parent ? 'thread ' : '#') + c.name;
    try {
      const r = await readChannel(api, c, startMs, endMs);
      total += r.saved;
      read.push(Object.assign({}, c, r));
      console.log('READ   ' + label + ': ' + r.saved + ' messages');
      log.info('channel_read', { channel: c.name, thread: !!c.parent, saved: r.saved, pages: r.pages });
    } catch (err) {
      unread.push(Object.assign({}, c, { why: err.message.replace(/^Discord answered /, '') }));
      fs.rmSync(path.join(MSG_DIR, c.id + '.jsonl.tmp'), { force: true });
      console.log('COULD NOT READ ' + label + ': ' + err.message);
      log.warn('channel_unreadable', { channel: c.name, thread: !!c.parent, status: err.status || null });
    }
  }

  let members = null, membersWhy = null;
  try {
    members = await readMembers(api, guild.id);
  } catch (err) {
    membersWhy = err.message;
    log.warn('member_list_unavailable', { status: err.status || null });
  }

  const summary = {
    guild: guild.name,
    scannedAt: new Date().toISOString(),
    window: CFG.window,
    proof: proofResult,
    channels: read,
    unreadable: unread,
    notes,
    messagesSaved: total,
    memberList: members ? members.length : null,
    memberListWhy: membersWhy,
  };
  fs.writeFileSync(path.join(DATA, 'scan.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(DATA, 'members.json'), JSON.stringify(members, null, 2));

  console.log('-----');
  console.log('SCAN DONE  server: ' + guild.name + '  window: ' + CFG.window.label);
  console.log('channels read:      ' + read.filter(c => !c.parent).length + ' (plus ' + read.filter(c => c.parent).length + ' threads)');
  console.log('messages saved:     ' + total);
  console.log('member list:        ' + (members
    ? members.length + ' (' + members.filter(m => !m.bot).length + ' people, ' + members.filter(m => m.bot).length + ' bots)'
    : 'not available (' + membersWhy + ')'));
  console.log('could not read:     ' + (unread.length
    ? unread.map(c => (c.parent ? 'thread ' : '#') + c.name).join(', ') : 'none'));
  if (notes.length) console.log('notes:              ' + notes.join(' | '));
  log.info('scan_done', { channels: read.length, unreadable: unread.length, messages: total, members: members ? members.length : null });
})().catch(err => {
  console.error('FAILED: ' + err.message);
  log.error('scan_failed', { error: err.message });
  process.exit(1);
});
