// probe.mjs — reproduce the 2P jump-then-heavy sequence with state logging.
import { launchChrome, newPage, pageErrors, sleep, waitFor } from './cdp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const CDP_PORT = Number(process.argv[2] || 9224);
const base = `file://${ROOT}/game`;
const chrome = await launchChrome(CDP_PORT, 1280, 720, `${base}/index.html`);
try {
  const page = await newPage(CDP_PORT, `${base}/index.html`);
  await waitFor(page, `!!window.__EF_READY__`, 30000, 'ready');
  await sleep(1000);
  // Start a 2P match via UI.
  await page.eval(`(() => {
    document.querySelector('.mode-btn[data-mode="2p"]').click();
    document.querySelector('.fighter-card[data-slot="p1"][data-fighter="gale"]').click();
    document.querySelector('.fighter-card[data-slot="p2"][data-fighter="ember"]').click();
    document.querySelector('.stage-card[data-stage="storm"]').click();
    document.getElementById('start-btn').click();
  })()`);
  await waitFor(page, `window.EF.game.phase === 'fight'`, 15000, 'fight');
  const log = async (tag) => {
    const s = await page.eval(`(() => { const g = window.EF.game; return { ph: g.phase, f1: g.fighter1.state + '/' + (g.fighter1.move || '-') + ' y=' + g.fighter1.y.toFixed(2) + ' sf=' + g.fighter1.stateFrame, f2hp: g.fighter2.health, f2: g.fighter2.state }; })()`);
    console.log(tag, JSON.stringify(s));
  };
  // Jump (like the block test does), then immediately try a heavy.
  await page.eval(`window.EF.input.injectPress('KeyW')`);
  await sleep(450);
  await page.eval(`window.EF.input.injectRelease('KeyW')`);
  await sleep(250);
  await log('after jump+250ms');
  await page.eval(`(() => { const g = window.EF.game; g.fighter2.health = 5; g.fighter1.x = -0.6; g.fighter2.x = 0.6; })()`);
  await page.eval(`window.EF.input.injectPress('KeyG')`);
  await sleep(450);
  await page.eval(`window.EF.input.injectRelease('KeyG')`);
  for (let i = 0; i < 10; i++) { await sleep(200); await log('t+' + ((i + 1) * 200) + 'ms'); }
  console.log('errors:', pageErrors(page));
} finally {
  try { chrome.kill(); } catch { /* ignore */ }
}
