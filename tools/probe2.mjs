// probe2.mjs — verify the heavy-counter launch (juggle) and the VS splash.
import { launchChrome, newPage, pageErrors, sleep, waitFor } from './cdp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const CDP_PORT = Number(process.argv[2] || 9225);
const base = `file://${ROOT}/game`;
const chrome = await launchChrome(CDP_PORT, 1280, 720, `${base}/index.html`);
try {
  const page = await newPage(CDP_PORT, `${base}/index.html`);
  await waitFor(page, `!!window.__EF_READY__`, 30000, 'ready');
  await sleep(1000);
  await page.eval(`(() => {
    document.querySelector('.mode-btn[data-mode="2p"]').click();
    document.querySelector('.fighter-card[data-slot="p1"][data-fighter="ember"]').click();
    document.querySelector('.fighter-card[data-slot="p2"][data-fighter="frost"]').click();
    document.querySelector('.stage-card[data-stage="dusk"]').click();
    document.getElementById('start-btn').click();
  })()`);
  await sleep(400);
  // VS splash visible during the intro?
  const vs = await page.eval(`(() => {
    const g = window.EF.game;
    return { phase: g.phase, vs: document.getElementById('vs-screen').style.display,
      p1: document.getElementById('vs-p1').textContent, p2: document.getElementById('vs-p2').textContent,
      stage: document.getElementById('vs-stage').textContent };
  })()`);
  console.log('VS splash during intro:', JSON.stringify(vs));
  await new Promise((res) => {
    const t0 = Date.now();
    const iv = setInterval(async () => {
      try {
        const ph = await page.eval(`window.EF.game.phase`);
        if (ph === 'fight' || Date.now() - t0 > 10000) { clearInterval(iv); res(); }
      } catch { /* keep waiting */ }
    }, 300);
  });
  // Launch test: both heavies start on the same tick — Ember's startup
  // (13f) beats Frost's (15f), so Ember's heavy lands while Frost is
  // still in 'attack' state: that is the counter that must launch her.
  const launch = await page.eval(`(async () => {
    const g = window.EF.game, inp = window.EF.input, C = window.EF.combat;
    g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
    C.startAttack(g.fighter2, 'heavy');
    inp.injectPress('KeyG');
    await new Promise(r => setTimeout(r, 150));
    inp.injectRelease('KeyG');
    const before = { f2state: g.fighter2.state, y: g.fighter2.y };
    await new Promise(r => setTimeout(r, 400));
    const after = { state: g.fighter2.state, y: g.fighter2.y, vy: g.fighter2.vy, hp: g.fighter2.health };
    await new Promise(r => setTimeout(r, 300));
    const later = { state: g.fighter2.state, y: g.fighter2.y, hp: g.fighter2.health };
    return { before, after, later };
  })()`);
  console.log('launch test:', JSON.stringify(launch));
  const launched = launch.after.y > 0.3 || launch.after.vy > 0;
  console.log(launched ? 'LAUNCH OK — foe left the ground on a heavy counter' : 'LAUNCH FAIL — foe stayed grounded');
  // Music: fight music running after start?
  const music = await page.eval(`window.EF.audio.isReady()`);
  console.log('audio ctx ready (music can play):', music);
  console.log('errors:', pageErrors(page));
} finally {
  try { chrome.kill(); } catch { /* ignore */ }
}
