// playtest.mjs — headless-Chrome playtest for EMBER FIST vs FROST VEIL v2.
// Drives the real game in /opt/meta-chromium/chrome via tools/cdp.mjs
// (file://, SwiftShader). Exit 0 iff every check PASS.
// Usage: node tools/playtest.mjs [cdp-port]
import { launchChrome, newPage, pageErrors, sleep, waitFor } from './cdp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const CDP_PORT = Number(process.argv[2] || 9222);
const base = `file://${ROOT}/game`;

const results = [];
async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, pass: true });
    console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`);
  } catch (e) {
    results.push({ name, pass: false });
    console.log(`FAIL  ${name} — ${String(e.message || e).slice(0, 300)}`);
  }
}
const snap = () => `window.EF.game.snapshot()`;
const evalJs = (page, expr) => page.eval(expr);

const chrome = await launchChrome(CDP_PORT, 1280, 720, `${base}/index.html`);

try {
  // --- load: menu, select screen, 0 console errors -----------------------
  let page = await newPage(CDP_PORT, `${base}/index.html`);
  await waitFor(page, `!!window.__EF_READY__`, 30000, '__EF_READY__');
  await sleep(2000);
  await check('load: ready, 0 console errors, menu phase', async () => {
    const errs = pageErrors(page);
    if (errs.length) throw new Error(errs.join(' | '));
    const s = await page.eval(snap());
    if (s.phase !== 'menu') throw new Error('phase=' + s.phase);
    if (s.postEnabled !== true) throw new Error('post not enabled');
    if (s.quality !== 'veryhigh') throw new Error('quality=' + s.quality);
    return `quality=${s.quality} post=${s.postEnabled}`;
  });
  await check('select screen: 3 fighters x2, 2 stages, 4 modes, records line', async () => {
    const n = await page.eval(`({
      p1: document.querySelectorAll('.fighter-card[data-slot="p1"]').length,
      p2: document.querySelectorAll('.fighter-card[data-slot="p2"]').length,
      stages: document.querySelectorAll('.stage-card').length,
      modes: document.querySelectorAll('.mode-btn').length,
      diffs: document.querySelectorAll('.diff-btn').length,
      rec: (document.getElementById('records-line').textContent || '').length
    })`);
    if (n.p1 !== 3 || n.p2 !== 3 || n.stages !== 2 || n.modes !== 4 || n.diffs !== 3) throw new Error(JSON.stringify(n));
    if (!n.rec) throw new Error('records line empty');
    return JSON.stringify(n);
  });

  // --- 2P match: start, light hits, combo counter, heavy, special -------
  async function startMatchViaUI(mode, p1, p2, stage, diff) {
    await page.eval(`(() => {
      const click = (sel) => { const n = document.querySelector(sel); if (!n) throw new Error('missing ' + sel); n.click(); };
      click('.mode-btn[data-mode="${mode}"]');
      if ('${diff}') click('.diff-btn[data-diff="${diff}"]');
      click('.fighter-card[data-slot="p1"][data-fighter="${p1}"]');
      if ('${p2}') click('.fighter-card[data-slot="p2"][data-fighter="${p2}"]');
      click('.stage-card[data-stage="${stage}"]');
      document.getElementById('start-btn').click();
    })()`);
    await waitPhase(`window.EF.game.phase === 'fight'`, 30000, 'fight phase');
  }
  async function press(code) {
    // A short hold is enough: the sim polls input every 16 ms in-page.
    // (CDP round-trips are slow under SwiftShader, so multi-step
    // sequences below run inside one page eval instead of many.)
    await page.eval(`window.EF.input.injectPress('${code}')`);
    await sleep(120);
    await page.eval(`window.EF.input.injectRelease('${code}')`);
  }
  // In-page phase wait: polls inside the page every 100 ms, immune to
  // slow CDP round-trips under SwiftShader load.
  async function waitPhase(expr, timeoutMs, label) {
    const r = await page.eval(`new Promise((res) => {
      const t0 = Date.now();
      const iv = setInterval(() => {
        let ok = false;
        try { ok = (${expr}); } catch (e) { /* keep waiting */ }
        if (ok || Date.now() - t0 > ${timeoutMs}) { clearInterval(iv); res(ok ? 'ok' : 'timeout:' + window.EF.game.phase); }
      }, 100);
    })`);
    if (r !== 'ok') throw new Error(`timeout waiting for ${label} (phase=${r})`);
  }
  async function closeUp() {
    await page.eval(`(() => { const g = window.EF.game; g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0; })()`);
    await sleep(300);
  }

  await startMatchViaUI('2p', 'gale', 'ember', 'storm', '');
  await check('2P storm: fight starts, Gale vs Ember, rain rising', async () => {
    await sleep(2500);
    const s = await page.eval(snap());
    if (s.phase !== 'fight') throw new Error('phase=' + s.phase);
    if (s.f1fighter !== 'gale' || s.f2fighter !== 'ember') throw new Error(JSON.stringify(s));
    if (s.stage !== 'storm') throw new Error('stage=' + s.stage);
    if (s.rain < 0.3) throw new Error('rain=' + s.rain);
    return `rain=${s.rain} f1=${s.f1fighter} f2=${s.f2fighter}`;
  });
  await check('2P: light hits land, combo counter climbs, damage scales', async () => {
    // The whole 3-hit chain runs inside one page eval: CDP round-trips
    // under SwiftShader are slow enough to let the 1.25 s combo window
    // expire between separate evals.
    const out = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const hp0 = g.fighter2.health, res = [];
      for (let i = 0; i < 3; i++) {
        g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
        inp.injectPress('KeyF');
        await new Promise(r => setTimeout(r, 120));
        inp.injectRelease('KeyF');
        await new Promise(r => setTimeout(r, 380));
        res.push({ combo: window.EF.combo.count(g.fighter1), hp: g.fighter2.health });
      }
      return { hp0, res };
    })()`);
    const last = out.res[out.res.length - 1];
    if (last.hp >= out.hp0) throw new Error(`no damage: ${out.hp0} -> ${last.hp}`);
    if (last.combo < 2) throw new Error('combo=' + last.combo + ' (expected >=2): ' + JSON.stringify(out.res));
    // Read the HUD text in-page right after the chain: a CDP round-trip
    // is slow enough for the 1.25 s combo window to expire first.
    const comboText = await page.eval(`(async () => {
      await new Promise(r => setTimeout(r, 400));
      return document.getElementById('combo-p1').textContent;
    })()`);
    if (!/HITS/.test(comboText)) throw new Error('combo HUD empty: ' + comboText);
    return `f2hp ${out.hp0}->${last.hp} combo=${last.combo} hud="${comboText}"`;
  });
  await check('2P: heavy lands + special fires a projectile', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const hp0 = g.fighter2.health;
      g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
      inp.injectPress('KeyG');
      await new Promise(r2 => setTimeout(r2, 120));
      inp.injectRelease('KeyG');
      await new Promise(r2 => setTimeout(r2, 900));
      const hpAfterHeavy = g.fighter2.health;
      g.fighter1.meter = 100;
      g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
      inp.injectPress('KeyH');
      await new Promise(r2 => setTimeout(r2, 350));
      const alive = g.projectiles.filter(p => p.logic.alive).length;
      const hpMid = g.fighter2.health, meterMid = g.fighter1.meter;
      inp.injectRelease('KeyH');
      await new Promise(r2 => setTimeout(r2, 700));
      return { hp0, hpAfterHeavy, alive, hpMid, hpAfter: g.fighter2.health, meterMid };
    })()`);
    if (r.hpAfterHeavy >= r.hp0) throw new Error('heavy did no damage');
    // The bolt crosses the 0.3-unit gap in ~35 ms, so it is usually
    // already gone by the check: a live bolt OR lost HP OR spent meter
    // all prove the special fired.
    if (r.alive < 1 && r.hpMid >= r.hpAfterHeavy && r.hpAfter >= r.hpAfterHeavy) throw new Error('special did nothing: ' + JSON.stringify(r));
    if (r.meterMid >= 100) throw new Error('special cost no meter: ' + JSON.stringify(r));
    return `heavy ${r.hp0}->${r.hpAfterHeavy}, special alive=${r.alive} hp=${r.hpAfterHeavy}->${r.hpAfter} meter=${r.meterMid}`;
  });
  await check('2P: block takes chip only, jump works', async () => {
    await closeUp();
    const before = await page.eval(snap());
    await page.eval(`window.EF.input.injectPress('ArrowDown')`);
    await press('KeyF'); await sleep(500);
    const s = await page.eval(snap());
    await page.eval(`window.EF.input.injectRelease('ArrowDown')`);
    if (before.f2hp - s.f2hp > 3) throw new Error(`blocked light dealt real damage: f2hp ${before.f2hp} -> ${s.f2hp}`);
    await press('KeyW'); await sleep(250);
    const air = await page.eval(`window.EF.game.fighter1.y > 0.5 || window.EF.game.fighter1.state === 'jump'`);
    if (!air) throw new Error('jump did not leave the ground');
    return `blocked f2hp ${before.f2hp}->${s.f2hp}, jump ok`;
  });
  await check('2P: K.O. ends the round, match-end screen + rematch', async () => {
    // The whole K.O. sequence runs in one page eval: CDP evals under
    // SwiftShader take seconds each, longer than the 2.1 s roundEnd
    // window a cross-eval wait would have to catch.
    const ko = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const waitPh = (fn, ms) => new Promise(res => {
        const t0 = Date.now();
        const iv = setInterval(() => {
          if (fn() || Date.now() - t0 > ms) { clearInterval(iv); res(g.phase); }
        }, 100);
      });
      const koRound = async () => {
        g.fighter2.health = 5; g.fighter1.x = -0.6; g.fighter2.x = 0.6;
        g.fighter1.y = 0; g.fighter2.y = 0;
        inp.injectPress('KeyG');
        await new Promise(r => setTimeout(r, 150));
        inp.injectRelease('KeyG');
        await waitPh(() => g.phase === 'roundEnd', 10000);
        await waitPh(() => g.phase === 'fight' || g.phase === 'matchEnd', 15000);
      };
      await koRound();
      if (g.phase === 'fight') await koRound();
      await waitPh(() => g.phase === 'matchEnd', 20000);
      return {
        phase: g.phase,
        endDisplay: document.getElementById('match-end').style.display,
        matches: window.EF.records.load().matches
      };
    })()`);
    if (ko.phase !== 'matchEnd') throw new Error('phase=' + ko.phase);
    if (ko.endDisplay !== 'flex') throw new Error('match-end not shown: ' + ko.endDisplay);
    const errs = pageErrors(page);
    if (errs.length) throw new Error('page errors during match: ' + errs.join(' | '));
    if (ko.matches < 1) throw new Error('records.matches=' + ko.matches);
    return `match-end shown, records.matches=${ko.matches}`;
  });
  await check('rematch (R) restarts the match', async () => {
    const rm = await page.eval(`(async () => {
      const g = window.EF.game;
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));
      const t0 = Date.now();
      await new Promise(res => {
        const iv = setInterval(() => {
          if (g.phase === 'fight' || Date.now() - t0 > 15000) { clearInterval(iv); res(); }
        }, 100);
      });
      return { phase: g.phase, round: g.round, f1hp: g.fighter1.health };
    })()`);
    if (rm.phase !== 'fight' || rm.f1hp !== 100 || rm.round !== 1) throw new Error(JSON.stringify(rm));
    return 'round 1, full health';
  });

  // --- 1P vs CPU: all three difficulties act -----------------------------
  for (const diff of ['rookie', 'fighter', 'master']) {
    await page.eval(`(() => { const g = window.EF.game; g.phase = 'menu'; window.EF.hud.showMatchEnd(g.hud, false); window.EF.hud.showMenu(g.hud, true); })()`);
    await sleep(400);
    await startMatchViaUI('1p', 'ember', 'frost', 'dusk', diff);
    await check(`1P CPU ${diff}: CPU acts (moves/attacks/blocks) within 20s`, async () => {
      const start = await page.eval(snap());
      let acted = false;
      for (let i = 0; i < 10; i++) {
        await sleep(2000);
        const s = await page.eval(snap());
        if (s.f2state !== 'idle' || Math.abs(s.f2x - start.f2x) > 0.3 || s.f1hp < 100) { acted = true; break; }
        if (s.phase !== 'fight') break;
      }
      const s = await page.eval(snap());
      if (!acted) throw new Error('CPU idle: ' + JSON.stringify(s));
      return `cpu state=${s.f2state} x=${s.f2x} f1hp=${s.f1hp}`;
    });
  }

  // --- Arcade ladder: win round 1 match, advance to Gale -----------------
  await page.eval(`(() => { const g = window.EF.game; g.phase = 'menu'; window.EF.hud.showMatchEnd(g.hud, false); window.EF.hud.showMenu(g.hud, true); })()`);
  await sleep(400);
  await startMatchViaUI('arcade', 'ember', '', 'dusk', 'fighter');
  await check('Arcade: ladder round 1 vs Frost (rookie), win advances', async () => {
    // Win two rounds fast, all in-page (see the K.O. test note on CDP
    // latency under SwiftShader): drop the CPU's health, land a heavy.
    const adv = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const waitPh = (fn, ms) => new Promise(res => {
        const t0 = Date.now();
        const iv = setInterval(() => {
          if (fn() || Date.now() - t0 > ms) { clearInterval(iv); res(g.phase); }
        }, 100);
      });
      for (let r = 0; r < 2; r++) {
        g.fighter2.health = 5; g.fighter1.x = -0.6; g.fighter2.x = 0.6;
        g.fighter1.y = 0; g.fighter2.y = 0;
        inp.injectPress('KeyG');
        await new Promise(rr => setTimeout(rr, 150));
        inp.injectRelease('KeyG');
        await waitPh(() => g.phase === 'roundEnd', 10000);
        await waitPh(() => g.phase === 'fight' || g.phase === 'matchEnd', 15000);
        if (g.phase === 'matchEnd') break;
      }
      await new Promise(rr => setTimeout(rr, 1500));
      return { phase: g.phase, f2: g.fighter2.def.id, round: g.round };
    })()`);
    // After winning the match, ladder advances: next foe is Gale.
    if (adv.phase === 'fight' && adv.f2 === 'gale') return 'advanced to round 2 vs Gale';
    if (adv.phase === 'matchEnd') throw new Error('match ended instead of advancing: ' + JSON.stringify(adv));
    throw new Error('no advance: ' + JSON.stringify(adv));
  });

  // --- Training: dummy, frame data, no timer ------------------------------
  await page.eval(`(() => { const g = window.EF.game; g.phase = 'menu'; window.EF.hud.showMatchEnd(g.hud, false); window.EF.hud.showMenu(g.hud, true); })()`);
  await sleep(400);
  await startMatchViaUI('training', 'frost', 'gale', 'dusk', '');
  await check('Training: no timer countdown, dummy refills, frame data shows', async () => {
    const t0 = await page.eval(snap());
    await sleep(3000);
    const t1 = await page.eval(snap());
    if (t1.timer !== t0.timer) throw new Error(`timer moved ${t0.timer} -> ${t1.timer}`);
    await closeUp(); await press('KeyF'); await sleep(800);
    const fd = await page.eval(`document.getElementById('frame-data').textContent`);
    if (!/startup/.test(fd)) throw new Error('no frame data: ' + fd);
    await page.eval(`window.EF.game.fighter2.health = 1`);
    await closeUp(); await press('KeyG'); await sleep(1500);
    const s = await page.eval(snap());
    if (s.phase !== 'fight') throw new Error('training ended the round: ' + s.phase);
    if (s.f2hp <= 0) throw new Error('dummy stayed dead: f2hp=' + s.f2hp);
    return `timer=${t1.timer} frame-data="${fd.slice(0, 60)}" dummy refilled to ${s.f2hp}`;
  });

  // --- ?nopost=1: pipeline off, game still renders ------------------------
  page.close();
  page = await newPage(CDP_PORT, `${base}/index.html?nopost=1`);
  await waitFor(page, `!!window.__EF_READY__`, 30000, '__EF_READY__ nopost');
  await sleep(1500);
  await check('?nopost=1: post disabled, game still loads, 0 errors', async () => {
    const errs = pageErrors(page);
    if (errs.length) throw new Error(errs.join(' | '));
    const s = await page.eval(snap());
    if (s.postEnabled !== false) throw new Error('post still enabled');
    return 'postEnabled=false';
  });

  // --- ?shot= pages: all four stage without errors -------------------------
  for (const shot of ['cover', 'menu', 'special', 'ko']) {
    page.close();
    page = await newPage(CDP_PORT, `${base}/index.html?shot=${shot}&seed=1`);
    await waitFor(page, `!!window.__EF_READY__`, 30000, '__EF_READY__ ' + shot);
    await waitFor(page, `!!window.__shotReady__`, 30000, '__shotReady__ ' + shot);
    await sleep(1200);
    await check(`?shot=${shot}: staged, 0 console errors`, async () => {
      const errs = pageErrors(page);
      if (errs.length) throw new Error(errs.join(' | '));
      const s = await page.eval(snap());
      return `phase=${s.phase} stage=${s.stage} rain=${s.rain}`;
    });
  }

  const errs = pageErrors(page);
  if (errs.length) console.log('NOTE trailing page errors: ' + errs.join(' | '));
} finally {
  try { chrome.kill(); } catch { /* ignore */ }
}
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
