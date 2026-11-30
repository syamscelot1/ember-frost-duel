// shots.js — deterministic screenshot staging for ?shot=cover|dusk|special|ko.
// Each scene sets the real match state (positions, health, poses, effects)
// and then freezes the simulation, so the frame a screenshot captures is
// exactly what a real game looks like at that moment — and reproducible.
// No ?shot= (or an unknown name) means: play the game normally.
// v2.1 scenes are ALL fights (no menu shot): every shot shows two
// fighters, health bars, timer, meters and round pips at once. Cover +
// dusk stage a live combo counter; special shows the meter just spent.
(function () {
  'use strict';
  window.EF = window.EF || {};

  function stageShot(name, game) {
    var f1 = game.fighter1, f2 = game.fighter2;
    var H = window.EF.hud;
    game.freeze = true;
    H.showMenu(game.hud, false);
    H.showMatchEnd(game.hud, false);
    if (name === 'dusk') {
      // DUSK ARENA (the 2nd stage): Frost's jumping light attack (v2.1
      // stretch) landing on Gale mid-exchange, "2 HITS!" live on the HUD,
      // round pips 1–0. Frost floats at y=0.9 mid-jump-in.
      game.select.setStage('dusk');
      game.weather.forceRain(0);
      game.select.setFighter('p1', 'frost');
      game.select.setFighter('p2', 'gale');
      f1 = game.fighter1; f2 = game.fighter2;
      game.phase = 'fight';
      f1.x = -1.0; f2.x = 1.0;
      f1.state = 'attack'; f1.move = 'airLight'; f1.stateFrame = 7; f1.stateTotal = 17;
      f1.y = 0.9; f1.airAttack = true;
      f1.health = 71; f1.meter = 68; f1.roundsWon = 1;
      f2.state = 'hit'; f2.hitstun = 12; f2.stateFrame = 4;
      f2.health = 63; f2.meter = 57; f2.roundsWon = 0;
      game.timer = 47;
      window.EF.combo.registerHit(f1, f2);
      window.EF.combo.registerHit(f1, f2);
      game.sparks.spawn(1.0, 1.5, 0.4, 0x66e0ff, true);
      game.sparks.spawn(1.0, 1.5, 0.4, 0xff8a2a, false);
      H.hideBanner(game.hud);
      game.shaker.add(0.25);
      return;
    }
    // Every other fight scene plays on STORM RIDGE with the rain already in.
    game.select.setStage('storm');
    game.weather.forceRain(0.9);
    f1 = game.fighter1; f2 = game.fighter2; // select swaps rebuilt them
    if (name === 'special') {
      // Gale's Cyclone Burst mid-flight, Ember braced in block, rain
      // hammering the wet floor, sparks flying. Gale's meter sits at 50 —
      // just spent from 100 on the special (cooldown running, READY tag off).
      game.select.setFighter('p1', 'ember');
      game.select.setFighter('p2', 'gale');
      f1 = game.fighter1; f2 = game.fighter2;
      game.phase = 'fight';
      f1.x = -2.2; f2.x = 0.6;
      f1.state = 'block'; f1.health = 74; f1.meter = 62; f1.roundsWon = 1;
      f2.state = 'attack'; f2.move = 'special'; f2.stateFrame = 16; f2.stateTotal = 42;
      f2.health = 88; f2.meter = 50; f2.cooldown = 60; f2.roundsWon = 0;
      game.timer = 33;
      // Park the cyclone visibly mid-flight between the two fighters.
      var bolt = game.spawnProjectile(f2, true);
      bolt.x = -0.8;
      game.sparks.spawn(0.1, 1.5, 0.4, 0x4dff88, true);
      game.sparks.spawn(-1.4, 1.6, 0.4, 0xff8a2a, false);
      H.showBanner(game.hud, 'CYCLONE BURST!', 'Gale Talon unleashes her special', '#a8ffcb');
      game.shaker.add(0.35);
      return;
    }
    if (name === 'ko') {
      // Round over: Gale down in the ragdoll-fake fall, shards and a
      // crack decal on the wet floor, Ember in victory pose, K.O. banner.
      game.select.setFighter('p1', 'ember');
      game.select.setFighter('p2', 'gale');
      f1 = game.fighter1; f2 = game.fighter2;
      game.phase = 'roundEnd';
      f1.x = -0.9; f2.x = 1.4;
      f1.state = 'win'; f1.health = 55; f1.meter = 80; f1.roundsWon = 1;
      f2.state = 'ko'; f2.health = 0; f2.meter = 30; f2.roundsWon = 0;
      f2.koFallen = true; f2.stateFrame = 20;
      game.timer = 24;
      game.destruction.burst(1.4, 0.9, 0);
      game.destruction.crack(1.4, 0);
      game.sparks.spawn(1.4, 0.6, 0.4, 0xffcc44, true);
      H.showBanner(game.hud, 'K.O.!', 'Ember Fist takes Round 1', '#ffb347');
      return;
    }
    // cover (default): a fierce mid-fight exchange on Storm Ridge — Gale's
    // heavy Talon Dive landing on Ember with a burst of sparks, rain and
    // god rays behind them. "3 HITS!" live on the HUD. No centre banner:
    // the fight must fill the frame.
    game.select.setFighter('p1', 'gale');
    game.select.setFighter('p2', 'ember');
    f1 = game.fighter1; f2 = game.fighter2;
    game.phase = 'fight';
    f1.x = -1.0; f2.x = 1.0;
    f1.state = 'attack'; f1.move = 'heavy'; f1.stateFrame = 24; f1.stateTotal = 36;
    f1.health = 62; f1.meter = 71; f1.roundsWon = 1;
    f2.state = 'hit'; f2.hitstun = 12; f2.stateFrame = 4;
    f2.health = 48; f2.meter = 44; f2.roundsWon = 1;
    game.timer = 41;
    window.EF.combo.registerHit(f1, f2);
    window.EF.combo.registerHit(f1, f2);
    window.EF.combo.registerHit(f1, f2);
    game.sparks.spawn(1.0, 1.5, 0.4, 0x4dff88, true);
    game.sparks.spawn(1.0, 1.5, 0.4, 0xff8a2a, false);
    H.hideBanner(game.hud);
    game.shaker.add(0.25);
  }

  window.EF.shots = { stageShot: stageShot };
})();
