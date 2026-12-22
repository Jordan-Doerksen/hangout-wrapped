// publish — puts the built page for one year into docs/, the folder the public site is served from.
//
//   docs/<year>/index.html   the page for that year
//   docs/index.html          the list of years, newest first
//
// The owner ruled the page public on 2026-12-22 (DECISIONS 15). This script copies files on this PC
// and nothing else: it does not commit, it does not push, and it uses no network. The page goes live
// only when a person pushes the repository.
//
// It publishes the page only. Message data, statistics and the draft posts never go into docs/.
//
// Run:  node scripts/publish.js            the configured year
//       node scripts/publish.js --year 2027
// Exit code: 0 = written.  1 = refused or failed (the reason is printed and logged).

const fs = require('fs');
const path = require('path');

const log = require('../lib/log');
const { esc } = require('../lib/render');
const CFG = require('../lib/year').load();
const SKIN = require('../config/skin.json');

const DOCS = path.join(__dirname, '..', 'docs');
const BARRED = ['<script', 'file:///', '<link', '@import', 'http://', 'https://'];

function yearList(years, name) {
  const t = SKIN.tokens;
  const vars = Object.keys(t).map(k => '--' + k + ':' + t[k]).join(';');
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex"><title>' + esc(name) + ' Wrapped</title><style>'
    + ':root{' + vars + ';--body:' + SKIN.fonts.body + ';--display:' + SKIN.fonts.display + '}'
    + '*{box-sizing:border-box}body{margin:0;min-height:100vh;background:linear-gradient(180deg,var(--stage),var(--ground) 60%);color:var(--ink);font:16px/1.55 var(--body);overflow-wrap:anywhere}'
    + 'main{max-width:720px;margin:0 auto;padding:64px 20px}'
    + 'h1{font-family:var(--display);font-size:clamp(2.2rem,9vw,4rem);line-height:1.05;margin:0 0 8px}h1 em{color:var(--gold)}'
    + 'p{color:var(--dim);margin:0 0 28px}'
    + 'ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}'
    + 'a{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:18px 20px;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);color:var(--ink);text-decoration:none}'
    + 'a b{font-family:var(--display);font-size:1.8rem;color:var(--gold)}a span{color:var(--dim)}'
    + 'a:hover,a:focus-visible{border-color:var(--gold);outline:none}'
    + '</style></head><body><main><h1>' + esc(name) + ', <em>Wrapped</em></h1>'
    + '<p>One page for each year. Nobody asked for an audit. Here it is anyway.</p><ul>'
    + years.map(y => '<li><a href="' + y + '/"><b>' + y + '</b><span>Open the year</span></a></li>').join('')
    + '</ul></main></body></html>';
}

try {
  const from = path.join(CFG.paths.out, CFG.output.pageName);
  if (!fs.existsSync(from)) throw new Error('no page found for ' + CFG.year + '. Run the build step first.');
  const html = fs.readFileSync(from, 'utf8');
  for (const bad of BARRED) if (html.includes(bad)) throw new Error('the page holds "' + bad + '". It was not published.');
  if (!html.includes('<meta name="robots" content="noindex">')) throw new Error('the page has no "do not index" tag. It was not published.');

  const statsFile = path.join(CFG.paths.out, 'stats.json');
  const name = fs.existsSync(statsFile) ? (JSON.parse(fs.readFileSync(statsFile, 'utf8')).meta.guild || 'Server') : 'Server';

  const dir = path.join(DOCS, String(CFG.year));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.writeFileSync(path.join(DOCS, '.nojekyll'), '');

  const years = fs.readdirSync(DOCS).filter(d => /^[0-9]{4}$/.test(d) && fs.existsSync(path.join(DOCS, d, 'index.html'))).sort().reverse();
  fs.writeFileSync(path.join(DOCS, 'index.html'), yearList(years, name));

  console.log('PUBLISH DONE  docs/' + CFG.year + '/index.html (' + Math.round(html.length / 1024) + ' KB)  years on the site: ' + years.join(', ')
    + '  live after: a push');
  log.setQuiet(true);
  log.info('publish_done', { year: CFG.year, years: years.length });
} catch (err) {
  console.error('REFUSED: ' + err.message);
  log.error('publish_refused', { error: err.message });
  process.exit(1);
}
