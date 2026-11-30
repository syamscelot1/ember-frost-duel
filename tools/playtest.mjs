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
  // Frame-data text is written by the render loop (animate), which lags
  // badly under SwiftShader — a single read after a fixed sleep can
  // still show the previous move. Poll until the text matches.
  async function waitFd(re, timeoutMs = 4000) {
    const t0 = Date.now();
    let txt = '';
    while (Date.now() - t0 < timeoutMs) {
      txt = await page.eval(`document.getElementById('frame-data').textContent`);
      if (re.test(txt)) return txt;
      await sleep(100);
    }
    return txt;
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
    // Read the HUD text in-page, polling until it appears: the text is
    // written by the render loop (animate), which lags under SwiftShader,
    // and a single read after a fixed sleep can catch it before the
    // first render since the last hit. Poll every 40 ms for up to 800 ms
    // (the 1.25 s combo window still holds: the chain ended ~0.3 s
    // after the last hit).
    const comboText = await page.eval(`(async () => {
      const t0 = Date.now();
      while (Date.now() - t0 < 800) {
        const t = document.getElementById('combo-p1').textContent;
        if (/HITS/.test(t)) return t;
        await new Promise(r => setTimeout(r, 40));
      }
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
  await check('v2.1 input buffer: light pressed during heavy recovery fires after recovery', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const waitFor = (fn, ms) => new Promise(res => {
        const t0 = Date.now();
        const iv = setInterval(() => { if (fn() || Date.now() - t0 > ms) { clearInterval(iv); res(fn()); } }, 20);
      });
      g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
      g.fighter1.health = 100; g.fighter2.health = 100;
      // Gale heavy: 36 frames total. Start it, wait until deep in
      // recovery, then press light — the press must buffer and fire after.
      inp.injectPress('KeyG');
      await sleep(120);
      inp.injectRelease('KeyG');
      await waitFor(() => g.fighter1.state === 'attack' && g.fighter1.stateFrame >= 28, 3000);
      const frameAtPress = g.fighter1.stateFrame;
      inp.injectPress('KeyF');
      await sleep(120);
      inp.injectRelease('KeyF');
      let fired = false;
      const t0 = Date.now();
      while (Date.now() - t0 < 2500) {
        if (g.fighter1.state === 'attack' && g.fighter1.move === 'light') { fired = true; break; }
        await sleep(40);
      }
      return { fired, frameAtPress };
    })()`);
    if (!r.fired) throw new Error('buffered light never fired: ' + JSON.stringify(r));
    return `light fired after heavy recovery (pressed at stateFrame ${r.frameAtPress})`;
  });
  await check('v2.1 input buffer: special pressed during blockstun fires after blockstun, not while blocking', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const waitFor = (fn, ms) => new Promise(res => {
        const t0 = Date.now();
        const iv = setInterval(() => { if (fn() || Date.now() - t0 > ms) { clearInterval(iv); res(fn()); } }, 10);
      });
      g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
      g.fighter1.health = 100; g.fighter2.health = 100;
      g.fighter2.meter = 100; g.fighter2.cooldown = 0;
      // P2 holds block; P1 light lands on the block (chip + blockstun).
      inp.injectPress('ArrowDown');
      await sleep(150);
      inp.injectPress('KeyF');
      await sleep(120);
      inp.injectRelease('KeyF');
      const blocked = await waitFor(() => g.fighter2.blockstun > 0, 3000);
      if (!blocked) throw new Error('no blockstun seen');
      // Press special DURING blockstun, then release block at once.
      inp.injectPress('KeyL');
      await sleep(120);
      inp.injectRelease('KeyL');
      inp.injectRelease('ArrowDown');
      let attackedWhileStunned = false;
      while (g.fighter2.blockstun > 0) {
        if (g.fighter2.state === 'attack') { attackedWhileStunned = true; break; }
        await sleep(10);
      }
      let fired = false;
      const t0 = Date.now();
      while (Date.now() - t0 < 2500) {
        if (g.fighter2.state === 'attack' && g.fighter2.move === 'special') { fired = true; break; }
        if (g.projectiles.some(p => p.logic.alive && p.owner === g.fighter2)) { fired = true; break; }
        await sleep(40);
      }
      return { attackedWhileStunned, fired, meter: Math.round(g.fighter2.meter) };
    })()`);
    if (r.attackedWhileStunned) throw new Error('special fired during blockstun');
    if (!r.fired) throw new Error('buffered special never fired after blockstun: ' + JSON.stringify(r));
    return `special fired after blockstun, meter=${r.meter}`;
  });
  await check('v2.1 input buffer: getting hit clears the buffer', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const waitFor = (fn, ms) => new Promise(res => {
        const t0 = Date.now();
        const iv = setInterval(() => { if (fn() || Date.now() - t0 > ms) { clearInterval(iv); res(fn()); } }, 20);
      });
      g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
      g.fighter1.health = 100; g.fighter2.health = 100;
      // P1 (Gale) heavy, then buffer a light late in recovery...
      inp.injectPress('KeyG');
      await sleep(120);
      inp.injectRelease('KeyG');
      await waitFor(() => g.fighter1.state === 'attack' && g.fighter1.stateFrame >= 20, 3000);
      // Buffer the light, then hit P1 at once: the 10-frame buffer is
      // stored on the next sim tick, and the P2 light (startup 5f) lands
      // ~5 frames later — still inside the buffer window. Poll tightly
      // for the buffer (a fixed wall-time read is racy: under SwiftShader
      // catch-up the sim can run >10 frames in 50 ms of wall time).
      inp.injectPress('KeyF');
      inp.injectPress('KeyK');
      let buffered = null;
      const tB = Date.now();
      while (Date.now() - tB < 500) {
        if (g.fighter1.bufferMove) { buffered = g.fighter1.bufferMove; break; }
        await sleep(5);
      }
      await sleep(120);
      inp.injectRelease('KeyF');
      inp.injectRelease('KeyK');
      await waitFor(() => g.fighter1.hitstun > 0, 3000);
      const clearedAtHit = g.fighter1.bufferMove;
      // After hitstun ends, P1 must NEVER start an attack (buffer is gone).
      await waitFor(() => g.fighter1.hitstun <= 0 && g.fighter1.state === 'idle', 3000);
      let attacked = false;
      const t0 = Date.now();
      while (Date.now() - t0 < 800) {
        if (g.fighter1.state === 'attack') { attacked = true; break; }
        await sleep(30);
      }
      return { buffered, clearedAtHit, attacked };
    })()`);
    if (r.buffered !== 'light') throw new Error('light was never buffered: ' + JSON.stringify(r));
    if (r.clearedAtHit !== null) throw new Error('buffer survived the hit: ' + JSON.stringify(r));
    if (r.attacked) throw new Error('P1 attacked after the hit — buffer was not cleared');
    return 'buffer stored, cleared by the hit, no attack after recovery';
  });
  await check('v2.1 throw: unblockable at close range, real damage (not chip)', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      g.fighter1.x = -0.5; g.fighter2.x = 0.5; g.fighter1.y = 0; g.fighter2.y = 0;
      g.fighter1.health = 100; g.fighter2.health = 100;
      // P2 holds block at point-blank range; P1 throws (KeyB).
      inp.injectPress('ArrowDown');
      await sleep(150);
      const hp0 = g.fighter2.health;
      inp.injectPress('KeyB');
      await sleep(120);
      inp.injectRelease('KeyB');
      let hit = false, popped = false;
      const t0 = Date.now();
      while (Date.now() - t0 < 2000) {
        if (g.fighter2.state === 'hit') { hit = true; if (g.fighter2.y > 0) popped = true; }
        if (hit && g.fighter2.health < hp0) break;
        await sleep(40);
      }
      const hpAfter = g.fighter2.health;
      inp.injectRelease('ArrowDown');
      return { hp0, hpAfter, hit, popped };
    })()`);
    if (!r.hit) throw new Error('throw did not hit the blocking foe: ' + JSON.stringify(r));
    if (r.hp0 - r.hpAfter < 5) throw new Error('throw dealt only chip damage: ' + JSON.stringify(r));
    return `throw through block: hp ${r.hp0}->${r.hpAfter}${r.popped ? ', knockdown pop seen' : ''}`;
  });
  await check('v2.1 throw: whiffs out of range, no damage', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      g.fighter1.x = -1.5; g.fighter2.x = 1.5; g.fighter1.y = 0; g.fighter2.y = 0;
      g.fighter1.health = 100; g.fighter2.health = 100;
      const hp0 = g.fighter2.health;
      inp.injectPress('KeyB');
      await sleep(120);
      inp.injectRelease('KeyB');
      let sawThrow = false;
      const t0 = Date.now();
      while (Date.now() - t0 < 1500) {
        if (g.fighter1.state === 'attack' && g.fighter1.move === 'throw') { sawThrow = true; break; }
        await sleep(30);
      }
      await sleep(800);
      return { sawThrow, hp0, hpAfter: g.fighter2.health };
    })()`);
    if (!r.sawThrow) throw new Error('throw animation never played');
    if (r.hpAfter !== r.hp0) throw new Error('whiffed throw dealt damage: ' + JSON.stringify(r));
    return 'throw whiffed at 3.0 range, no damage';
  });
  await check('v2.1 air attack: light in the air starts the jumping light, lands safely', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      const waitFor = (fn, ms) => new Promise(res => {
        const t0 = Date.now();
        const iv = setInterval(() => { if (fn() || Date.now() - t0 > ms) { clearInterval(iv); res(fn()); } }, 20);
      });
      g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
      g.fighter1.health = 100; g.fighter2.health = 100;
      const hp0 = g.fighter2.health;
      inp.injectPress('KeyW');
      await sleep(120);
      inp.injectRelease('KeyW');
      await waitFor(() => g.fighter1.y > 0.5, 3000);
      inp.injectPress('KeyF');
      await sleep(120);
      inp.injectRelease('KeyF');
      let airStarted = false;
      const t0 = Date.now();
      while (Date.now() - t0 < 1500) {
        if (g.fighter1.state === 'attack' && g.fighter1.move === 'airLight') { airStarted = true; break; }
        await sleep(30);
      }
      await waitFor(() => g.fighter1.y <= 0 && g.fighter1.state === 'idle', 3000);
      return { airStarted, hp0, hpAfter: g.fighter2.health, landed: g.fighter1.y === 0 && g.fighter1.state === 'idle' };
    })()`);
    if (!r.airStarted) throw new Error('air light never started');
    if (r.hpAfter >= r.hp0) throw new Error('air light dealt no damage: ' + JSON.stringify(r));
    if (!r.landed) throw new Error('fighter did not land cleanly: ' + JSON.stringify(r));
    return `air light hit for ${r.hp0 - r.hpAfter} dmg, landed clean`;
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

  // --- v2.1 stretch: the master CPU must throw a turtling foe ---------
  // The page is still in the 1P master match (CPU = Frost, P2).
  await check('v2.1 AI: master CPU throws a turtling foe at close range', async () => {
    const r = await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      g.fighter1.health = 100; g.fighter2.health = 100;
      // P1 holds block at point-blank range; re-close if pushed away.
      inp.injectPress('KeyS');
      let sawThrow = false;
      const t0 = Date.now();
      while (Date.now() - t0 < 20000) {
        if (Math.abs(g.fighter1.x - g.fighter2.x) > 1.05) {
          g.fighter1.x = -0.5; g.fighter2.x = 0.5; g.fighter1.y = 0; g.fighter2.y = 0;
        }
        if (g.phase !== 'fight') break;
        if (g.fighter2.state === 'attack' && g.fighter2.move === 'throw') { sawThrow = true; break; }
        await sleep(100);
      }
      inp.injectRelease('KeyS');
      return { sawThrow, phase: g.phase };
    })()`);
    if (!r.sawThrow) throw new Error('master CPU never threw in 20s: ' + JSON.stringify(r));
    return 'master CPU threw the blocking P1 at close range';
  });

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
        // The rookie CPU at 5 HP is in its low-health branch (backs off
        // and blocks more) and can also interrupt the heavy during its
        // 13f startup — a single heavy is not a reliable KO. Retry it:
        // re-drop the CPU's health and press heavy again until the
        // round ends (the ladder advance is what this check verifies).
        let ko = false;
        for (let attempt = 0; attempt < 4 && !ko; attempt++) {
          g.fighter2.health = 5; g.fighter1.x = -0.6; g.fighter2.x = 0.6;
          g.fighter1.y = 0; g.fighter2.y = 0;
          g.fighter1.health = 100;
          inp.injectPress('KeyG');
          await new Promise(rr => setTimeout(rr, 150));
          inp.injectRelease('KeyG');
          const ph = await waitPh(() => g.phase === 'roundEnd', 2500);
          ko = (ph === 'roundEnd');
        }
        if (!ko) return { phase: g.phase, f2: g.fighter2.def.id, round: g.round, koRound: r, note: 'heavy never KOed after 4 attempts' };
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
    const fd = await waitFd(/startup/);
    if (!/startup/.test(fd)) throw new Error('no frame data: ' + fd);
    await page.eval(`window.EF.game.fighter2.health = 1`);
    await closeUp(); await press('KeyG'); await sleep(1500);
    const s = await page.eval(snap());
    if (s.phase !== 'fight') throw new Error('training ended the round: ' + s.phase);
    if (s.f2hp <= 0) throw new Error('dummy stayed dead: f2hp=' + s.f2hp);
    // v2.1 stretch: frame data for the throw and the jumping light.
    await closeUp(); await press('KeyB'); await sleep(500);
    const fdThrow = await waitFd(/Grab/);
    if (!/Grab/.test(fdThrow)) throw new Error('no throw frame data: ' + fdThrow);
    await page.eval(`(async () => {
      const g = window.EF.game, inp = window.EF.input;
      const sleep = (ms) => new Promise(r => setTimeout(r, ms));
      g.fighter1.x = -0.6; g.fighter2.x = 0.6; g.fighter1.y = 0; g.fighter2.y = 0;
      inp.injectPress('KeyW');
      await sleep(120);
      inp.injectRelease('KeyW');
      const t0 = Date.now();
      while (g.fighter1.y <= 0.5 && Date.now() - t0 < 3000) await sleep(20);
      inp.injectPress('KeyF');
      await sleep(120);
      inp.injectRelease('KeyF');
    })()`);
    const fdAir = await waitFd(/Air Jab/);
    if (!/Air Jab/.test(fdAir)) throw new Error('no air-light frame data: ' + fdAir);
    return `timer=${t1.timer} frame-data="${fd.slice(0, 60)}" dummy refilled to ${s.f2hp} throw="${fdThrow.slice(0, 40)}" air="${fdAir.slice(0, 40)}"`;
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
  for (const shot of ['cover', 'dusk', 'special', 'ko']) {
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
