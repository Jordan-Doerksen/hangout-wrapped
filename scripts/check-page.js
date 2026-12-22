// The page check. Opens the built page in a headless browser at phone and desktop width and
// measures it: no sideways scroll, nothing wider than the screen, nothing invisible, and no
// running effect when the viewer asked for reduced motion. Saves pictures to out/check/.
// It reads a local file only. It starts one browser, stops it, and deletes its throwaway profile.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const cfg = require('../lib/year').load();

const PORT = 9347;
const SIZES = [{ name: 'phone', width: 375, height: 812, mobile: true }, { name: 'desktop', width: 1280, height: 900, mobile: false }];
const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

const MEASURE = `(() => {
  const w = window.innerWidth, wide = [], hidden = [], clipped = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const label = el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : '');
    if (r.width > 0 && (r.right > w + 1 || r.left < -1)) wide.push(label + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
    if (cs.opacity === '0' || cs.visibility === 'hidden') hidden.push(label);
    if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'visible') clipped.push(label + ' ' + el.scrollWidth + '>' + el.clientWidth);
  }
  return {
    width: w, pageWidth: document.documentElement.scrollWidth, pageHeight: document.documentElement.scrollHeight,
    sideways: document.documentElement.scrollWidth > w,
    wide: wide.slice(0, 12), wideCount: wide.length, hidden: hidden.slice(0, 12), hiddenCount: hidden.length,
    clipped: clipped.slice(0, 12), clippedCount: clipped.length,
    cards: document.querySelectorAll('.member').length,
    running: document.getAnimations().filter(a => a.playState === 'running').length,
    animations: document.getAnimations().length,
    smallestText: Math.min(...[...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.textContent.trim()).map(e => parseFloat(getComputedStyle(e).fontSize))),
  };
})()`;

async function main() {
  const page = path.join(cfg.paths.out, cfg.output.pageName);
  if (!fs.existsSync(page)) throw new Error('No page at ' + page + '. Run: node scripts/build.js');
  const exe = BROWSERS.find(p => fs.existsSync(p));
  if (!exe) throw new Error('No Chrome or Edge found. The page was not checked.');
  const shots = path.join(cfg.paths.out, 'check');
  fs.mkdirSync(shots, { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wrapped-check-'));
  const url = 'file:///' + page.replace(/[\\]/g, '/');

  const child = spawn(exe, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--disable-gpu', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  let failed = 0;
  try {
    let target = null;
    for (let i = 0; i < 40 && !target; i++) {
      await sleep(250);
      try {
        const list = await (await fetch('http://127.0.0.1:' + PORT + '/json', { signal: AbortSignal.timeout(2000) })).json();
        target = list.find(t => t.type === 'page');
      } catch (e) { /* not up yet */ }
    }
    if (!target) throw new Error('The browser did not answer in 10 seconds. The page was not checked.');

    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('could not connect to the browser')); });
    let seq = 0;
    const waiting = new Map();
    ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
    const send = (method, params) => new Promise((ok, no) => {
      const id = ++seq;
      const timer = setTimeout(() => { waiting.delete(id); no(new Error(method + ' timed out')); }, 20000);
      waiting.set(id, m => { clearTimeout(timer); m.error ? no(new Error(method + ': ' + m.error.message)) : ok(m.result); });
      ws.send(JSON.stringify({ id, method, params: params || {} }));
    });
    const measure = async () => (await send('Runtime.evaluate', { expression: MEASURE, returnByValue: true })).result.value;
    const shot = async (file, clip) => {
      const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: Object.assign({ scale: 1 }, clip) });
      fs.writeFileSync(path.join(shots, file), Buffer.from(r.data, 'base64'));
    };

    await send('Page.enable');
    for (const size of SIZES) {
      for (const motion of ['no-preference', 'reduce']) {
        await send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.mobile });
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] });
        await send('Page.navigate', { url });
        await sleep(1200);
        const m = await measure();
        const problems = [];
        if (m.sideways) problems.push('the page scrolls sideways (' + m.pageWidth + ' > ' + m.width + ')');
        if (m.wideCount) problems.push(m.wideCount + ' elements leave the screen: ' + m.wide.join(', '));
        if (m.clippedCount) problems.push(m.clippedCount + ' elements cut their text: ' + m.clipped.join(', '));
        if (m.hiddenCount) problems.push(m.hiddenCount + ' elements are invisible: ' + m.hidden.join(', '));
        if (!m.cards) problems.push('no member card on the page');
        if (motion === 'reduce' && m.animations) problems.push(m.animations + ' effects still exist with reduced motion');
        failed += problems.length;
        console.log((problems.length ? 'FAIL' : 'PASS') + '  ' + size.name + ' ' + size.width + ' px, motion ' + motion + ': page ' + m.pageWidth + ' x ' + m.pageHeight
          + ', cards ' + m.cards + ', effects ' + m.animations + ', smallest text ' + m.smallestText + ' px');
        for (const p of problems) console.log('      ' + p);
        if (motion === 'reduce') {
          const slice = size.mobile ? 1500 : 1300;
          const marks = [0, Math.round(m.pageHeight * 0.18), Math.round(m.pageHeight * 0.45), Math.round(m.pageHeight * 0.7)];
          for (let i = 0; i < marks.length; i++) await shot(size.name + '-' + (i + 1) + '.png', { x: 0, y: marks[i], width: size.width, height: Math.min(slice, m.pageHeight - marks[i]) });
        }
      }
    }
    ws.close();
  } finally {
    child.kill();
    await sleep(1500);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch (e) { console.log('NOTE  the throwaway profile was not deleted: ' + profile); }
  }
  console.log(failed ? 'CHECK FAILED  ' + failed + ' problems' : 'CHECK DONE  no problem found. Pictures: out/check/');
  process.exit(failed ? 1 : 0);
}

main().catch(e => { console.error('CHECK COULD NOT RUN  ' + e.message); process.exit(2); });
