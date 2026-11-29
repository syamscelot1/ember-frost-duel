// shots.mjs — render the 4 v2 screenshots (1280x720, landscape JPEG).
// Each ?shot= waits for window.__shotReady__ + 1.5 s settle, then captures.
// Usage: node tools/shots.mjs [cdp-port] [name ...]
import { writeFileSync, mkdirSync } from 'node:fs';
import { launchChrome, newPage, pageErrors, sleep, waitFor } from './cdp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT_DIR = `${ROOT}/screenshots`;
const CDP_PORT = Number(process.argv[2] || 9223);
const onlyNames = new Set(process.argv.slice(3));
const base = `file://${ROOT}/game`;

mkdirSync(OUT_DIR, { recursive: true });
const chrome = await launchChrome(CDP_PORT, 1280, 720, `${base}/index.html`);

const shots = [
  { name: '1-cover.jpg', url: `${base}/index.html?shot=cover&seed=1` },
  { name: '2-menu.jpg', url: `${base}/index.html?shot=menu&seed=1` },
  { name: '3-special.jpg', url: `${base}/index.html?shot=special&seed=1` },
  { name: '4-ko.jpg', url: `${base}/index.html?shot=ko&seed=1` },
].filter((s) => onlyNames.size === 0 || onlyNames.has(s.name));

try {
  for (const s of shots) {
    const page = await newPage(CDP_PORT, s.url);
    await waitFor(page, `!!window.__EF_READY__`, 30000, '__EF_READY__');
    try { await waitFor(page, `!!window.__shotReady__`, 60000, '__shotReady__'); }
    catch { console.log(`${s.name}: __shotReady__ timeout, jepret apa adanya`); }
    await sleep(1500);
    const errs = pageErrors(page);
    const buf = await page.shot();
    writeFileSync(`${OUT_DIR}/${s.name}`, buf);
    const snap = await page.eval(`window.EF.game.snapshot()`).catch(() => null);
    console.log(`${s.name}: ${buf.length} bytes${errs.length ? ' ERRORS: ' + errs.join(' | ') : ''}${snap ? ` phase=${snap.phase} stage=${snap.stage} rain=${snap.rain} f1=${snap.f1fighter} f2=${snap.f2fighter}` : ''}`);
    page.close();
    await sleep(500);
  }
} finally {
  try { chrome.kill(); } catch { /* ignore */ }
}
console.log('done');
