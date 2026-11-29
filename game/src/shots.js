// shots.js — deterministic screenshot staging for ?shot=menu|cover|special|ko.
// Each scene sets the real match state (positions, health, poses, effects)
// and then freezes the simulation, so the frame a screenshot captures is
// exactly what a real game looks like at that moment — and reproducible.
// No ?shot= (or an unknown name) means: play the game normally.
// v2 scenes play on STORM RIDGE (rain + lightning + wet floor) except the
// menu, and show the new fighter GALE TALON and the select screen.
(function () {
  'use strict';
  window.EF = window.EF || {};

  function stageShot(name, game) {
    var f1 = game.fighter1, f2 = game.fighter2;
    var H = window.EF.hud;
    game.freeze = true;
    if (name === 'menu') {
      // The select screen: 3 fighters, 2 stages, 4 modes, CPU difficulty.
      game.phase = 'menu';
      game.select.setFighter('p1', 'gale');
      game.select.setFighter('p2', 'frost');
      game.select.setStage('storm');
      game.weather.forceRain(0.7);
      H.showMenu(game.hud, true);
      H.showMatchEnd(game.hud, false);
      H.hideBanner(game.hud);
      // Stand wide so the fighters peek out beside the select cards.
      game.fighter1.x = -2.9; game.fighter2.x = 2.9;
      game.fighter1.state = 'idle'; game.fighter2.state = 'idle';
      game.fighter1.health = 100; game.fighter2.health = 100;
      return;
    }
    H.showMenu(game.hud, false);
    H.showMatchEnd(game.hud, false);
    // Every fight scene plays on STORM RIDGE with the rain already in.
    game.select.setStage('storm');
    game.weather.forceRain(0.9);
    f1 = game.fighter1; f2 = game.fighter2; // select swaps rebuilt them
    if (name === 'special') {
      // Gale's Cyclone Burst mid-flight, Ember braced in block, rain
      // hammering the wet floor, sparks flying.
      game.select.setFighter('p1', 'ember');
      game.select.setFighter('p2', 'gale');
      f1 = game.fighter1; f2 = game.fighter2;
      game.phase = 'fight';
      f1.x = -2.2; f2.x = 0.6;
      f1.state = 'block'; f1.health = 74; f1.meter = 62; f1.roundsWon = 1;
      f2.state = 'attack'; f2.move = 'special'; f2.stateFrame = 16; f2.stateTotal = 42;
      f2.health = 88; f2.meter = 12; f2.roundsWon = 0;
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
    // god rays behind them. No centre banner: the fight must fill the frame.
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
    game.sparks.spawn(1.0, 1.5, 0.4, 0x4dff88, true);
    game.sparks.spawn(1.0, 1.5, 0.4, 0xff8a2a, false);
    H.hideBanner(game.hud);
    game.shaker.add(0.25);
  }

  window.EF.shots = { stageShot: stageShot };
})();
