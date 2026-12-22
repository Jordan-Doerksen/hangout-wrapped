// build — reads out/stats.json, writes the page and the draft posts. No network. It sends nothing.
//
// Run:  node scripts/build.js            writes out/ and copies the page and the drafts to Downloads
//       node scripts/build.js --no-copy  writes out/ only
// Exit code: 0 = written.  1 = a failure, or a draft is over the Discord length limit.

const fs = require('fs');
const path = require('path');

const log = require('../lib/log');
const { assign } = require('../lib/awards');
const { page } = require('../lib/render');
const posts = require('../lib/posts');
const CFG = require('../lib/year').load();
const RULES = require('../config/awards.json');
const SKIN = require('../config/skin.json');

const OUT = CFG.paths.out;

try {
  const file = path.join(OUT, 'stats.json');
  if (!fs.existsSync(file)) throw new Error('no statistics found for ' + CFG.year + '. Run the stats step first.');
  const stats = JSON.parse(fs.readFileSync(file, 'utf8'));
  const assigned = assign(stats, RULES);

  const html = page(stats, assigned, SKIN);
  for (const bad of ['<script', 'file:///', '<link', '@import', 'http://', 'https://']) {
    if (html.includes(bad)) throw new Error('the page holds "' + bad + '". It must be self-contained with no outside address.');
  }
  fs.writeFileSync(path.join(OUT, CFG.output.pageName), html);

  const drafts = posts.all(stats, assigned, RULES, CFG.output.siteUrl);
  const postDir = path.join(OUT, 'posts');
  fs.rmSync(postDir, { recursive: true, force: true });
  fs.mkdirSync(postDir, { recursive: true });
  for (const d of drafts) {
    if (d.text.length > CFG.postMaxChars) throw new Error('draft ' + d.file + ' is ' + d.text.length + ' characters; the limit is ' + CFG.postMaxChars + '.');
    if (/<@|@everyone|@here/.test(d.text)) throw new Error('draft ' + d.file + ' holds a ping. A draft pings nobody.');
    fs.writeFileSync(path.join(postDir, d.file), d.text + '\n');
  }

  let copied = 'not copied';
  if (!process.argv.includes('--no-copy')) {
    const dl = CFG.output.downloads;
    fs.copyFileSync(path.join(OUT, CFG.output.pageName), path.join(dl, CFG.output.pageName));
    const dlPosts = path.join(dl, CFG.output.postsFolder);
    fs.rmSync(dlPosts, { recursive: true, force: true });
    fs.mkdirSync(dlPosts, { recursive: true });
    for (const d of drafts) fs.copyFileSync(path.join(postDir, d.file), path.join(dlPosts, d.file));
    copied = dl;
  }

  console.log('BUILD DONE  page: ' + CFG.output.pageName + ' (' + Math.round(html.length / 1024) + ' KB)'
    + '  member cards: ' + stats.members.length + '  awards: ' + assigned.winners.length
    + '  drafts: ' + drafts.length + ' (longest ' + Math.max.apply(null, drafts.map(d => d.text.length).concat([0])) + ' characters)'
    + '  copied to: ' + copied);
  log.setQuiet(true);
  log.info('build_done', { cards: stats.members.length, awards: assigned.winners.length, drafts: drafts.length });
} catch (err) {
  console.error('FAILED: ' + err.message);
  log.error('build_failed', { error: err.message });
  process.exit(1);
}
