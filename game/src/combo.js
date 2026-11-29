// combo.js — the combo counter: consecutive hits, damage scaling and
// the heavy-counter launch (one juggle hit while the foe is airborne).
// Pure bookkeeping; combat.js asks it for the damage multiplier before
// a hit lands, main.js reads the count for the HUD. No rendering here.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  // Per-attacker combo state, keyed by the fighter object itself.
  var state = new WeakMap();

  function get(att) {
    var s = state.get(att);
    if (!s) { s = { hits: 0, framesSinceHit: 9999, best: 0, launched: false }; state.set(att, s); }
    return s;
  }

  // A hit just landed on `def` from `att`: extend the combo if the last
  // hit was recent, otherwise start a fresh one. Returns the combo count
  // after this hit (1 for the first hit of a chain).
  function registerHit(att, def) {
    var s = get(att);
    var C = CFG.combo;
    if (s.framesSinceHit <= C.windowFrames) s.hits += 1;
    else s.hits = 1;
    s.framesSinceHit = 0;
    if (s.hits > s.best) s.best = s.hits;
    return s.hits;
  }

  // Damage multiplier for the attacker's next hit: each consecutive hit
  // deals 8% less, down to a 50% floor (config.combo).
  function damageScale(att) {
    var s = get(att);
    var C = CFG.combo;
    return Math.max(C.minScale, 1 - C.scalePerHit * (s.hits - 1));
  }

  // One frame passes: age every tracked combo. Called from main.js.
  function tick(att, def) {
    var s;
    if (att) { s = get(att); s.framesSinceHit += 1; if (s.framesSinceHit > CFG.combo.windowFrames) s.hits = 0; }
    if (def) { s = get(def); s.framesSinceHit += 1; if (s.framesSinceHit > CFG.combo.windowFrames) s.hits = 0; }
  }

  // Current combo count for the HUD (0 when no chain is live).
  function count(att) {
    var s = get(att);
    return s.framesSinceHit <= CFG.combo.windowFrames ? s.hits : 0;
  }

  function best(att) { return get(att).best; }

  // A heavy that counters the foe's attack launches them: they leave the
  // ground and can be juggled once while airborne. `wasAttacking` must be
  // read BEFORE resolveHit overwrites the defender's state with 'hit'.
  // Returns true when the launch happened (combat.js applies the upward
  // speed).
  function tryLaunch(att, def, move, wasAttacking) {
    if (move !== 'heavy') return false;
    if (!wasAttacking) return false; // only a counter launches
    get(att).launched = true;
    return true;
  }

  // Reset both fighters' combos (round start, match start).
  function reset(att, def) {
    state.set(att, { hits: 0, framesSinceHit: 9999, best: 0, launched: false });
    state.set(def, { hits: 0, framesSinceHit: 9999, best: 0, launched: false });
  }

  window.EF.combo = {
    registerHit: registerHit, damageScale: damageScale,
    tick: tick, count: count, best: best,
    tryLaunch: tryLaunch, reset: reset
  };
})();
