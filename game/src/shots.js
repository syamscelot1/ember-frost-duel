// shots.js — deterministic screenshot staging for ?shot=menu|cover|special|ko.
// Each scene sets the real match state (positions, health, poses, effects)
// and then freezes the simulation, so the frame a screenshot captures is
// exactly what a real game looks like at that moment — and reproducible.
// No ?shot= (or an unknown name) means: play the game normally.
(function () {
  'use strict';
  window.EF = window.EF || {};

  function stageShot(name, game) {
    var f1 = game.fighter1, f2 = game.fighter2;
    var H = window.EF.hud;
    game.freeze = true;
    if (name === 'menu') {
      game.phase = 'menu';
      H.showMenu(game.hud, true);
      H.showMatchEnd(game.hud, false);
      H.hideBanner(game.hud);
      // Stand wide so the fighters peek out beside the control panels.
      f1.x = -2.9; f2.x = 2.9;
      f1.state = 'idle'; f2.state = 'idle';
      f1.health = 100; f2.health = 100;
      return;
    }
    H.showMenu(game.hud, false);
    H.showMatchEnd(game.hud, false);
    if (name === 'special') {
      // Frost's special mid-flight, Ember braced in block, sparks flying.
      game.phase = 'fight';
      f1.x = -2.2; f2.x = 0.6;
      f1.state = 'block'; f1.health = 74; f1.meter = 62; f1.roundsWon = 1;
      f2.state = 'attack'; f2.move = 'special'; f2.stateFrame = 18; f2.stateTotal = 48;
      f2.health = 88; f2.meter = 12; f2.roundsWon = 0;
      game.timer = 33;
      // Park the bolt visibly mid-flight between the two fighters.
      var bolt = game.spawnProjectile(f2, true);
      bolt.x = -0.8;
      game.sparks.spawn(0.1, 1.5, 0.4, 0x66e0ff, true);
      game.sparks.spawn(-1.4, 1.6, 0.4, 0xff8a2a, false);
      H.showBanner(game.hud, 'FROST BOLT!', 'Frost Veil unleashes her special', '#8fe8ff');
      game.shaker.add(0.35);
      return;
    }
    if (name === 'ko') {
      // Round over: Frost down, Ember in victory pose, K.O. banner up.
      game.phase = 'roundEnd';
      f1.x = -0.9; f2.x = 1.4;
      f1.state = 'win'; f1.health = 55; f1.meter = 80; f1.roundsWon = 1;
      f2.state = 'ko'; f2.health = 0; f2.meter = 30; f2.roundsWon = 0;
      f2.koFallen = true;
      game.timer = 24;
      game.sparks.spawn(1.4, 0.6, 0.4, 0xffcc44, true);
      H.showBanner(game.hud, 'K.O.!', 'Ember Fist takes Round 1', '#ffb347');
      return;
    }
    // cover (default): a fierce mid-fight exchange — both close, Ember's
    // heavy slam landing with a burst of sparks, health already chipped.
    // No centre banner here: the fight itself must fill the frame.
    game.phase = 'fight';
    f1.x = -1.0; f2.x = 1.0;
    f1.state = 'attack'; f1.move = 'heavy'; f1.stateFrame = 19; f1.stateTotal = 42;
    f1.health = 62; f1.meter = 71; f1.roundsWon = 1;
    f2.state = 'hit'; f2.hitstun = 12; f2.stateFrame = 4;
    f2.health = 48; f2.meter = 44; f2.roundsWon = 1;
    game.timer = 41;
    game.sparks.spawn(1.0, 1.5, 0.4, 0xffcc44, true);
    game.sparks.spawn(1.0, 1.5, 0.4, 0xff8a2a, false);
    H.hideBanner(game.hud);
    game.shaker.add(0.25);
  }

  window.EF.shots = { stageShot: stageShot };
})();
