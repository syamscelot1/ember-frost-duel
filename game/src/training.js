// training.js — training mode: a dummy opponent that stands, blocks or
// jumps on command, while the screen shows live frame data for the
// player's last move (startup / active / recovery, damage, reach) and a
// short input history. No timer, no rounds, no K.O. — the dummy's health
// refills. The frame data comes from combat.getMove, so it can never
// disagree with the real moves.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  var DUMMY_MODES = ['stand', 'block', 'jump'];

  function createTraining(me, dummy) {
    var modeIndex = 0; // stand
    var lastMove = null; // { name, move, startup, active, recovery, damage, reach, frames }
    var history = []; // last 8 inputs, newest first
    var jumpAt = 0;

    return {
      dummyModes: DUMMY_MODES,
      get mode() { return DUMMY_MODES[modeIndex]; },
      cycleMode: function () { modeIndex = (modeIndex + 1) % DUMMY_MODES.length; return DUMMY_MODES[modeIndex]; },
      // The dummy's input for this frame (same shape as input.poll()).
      dummyInput: function (frame) {
        var mode = DUMMY_MODES[modeIndex];
        var inp = { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false, throw: false };
        if (mode === 'block') inp.block = true;
        else if (mode === 'jump') {
          if (frame - jumpAt > 90) { jumpAt = frame; inp.jump = true; }
        }
        return inp;
      },
      // Record a move the player started, for the frame-data readout.
      noteMove: function (fighter, move) {
        var m = window.EF.combat.getMove(fighter, move);
        lastMove = {
          name: m.name, move: move, startup: m.startup, active: m.active,
          recovery: m.recovery, damage: m.damage, reach: m.reach,
          total: m.startup + m.active + m.recovery
        };
      },
      noteInput: function (label) {
        history.unshift(label);
        if (history.length > 8) history.pop();
      },
      frameDataLine: function () {
        if (!lastMove) return 'Throw a move to see its frame data.';
        var m = lastMove;
        return m.name + ' — startup ' + m.startup + 'f · active ' + m.active + 'f · recovery ' + m.recovery +
          'f · total ' + m.total + 'f · dmg ' + m.damage + ' · reach ' + m.reach;
      },
      historyLine: function () { return history.join(' '); },
      // The dummy never dies: refill its health when a hit would end it.
      keepDummyAlive: function () {
        if (dummy.health <= 0) { dummy.health = CFG.maxHealth; dummy.state = 'idle'; dummy.stateFrame = 0; }
      }
    };
  }

  window.EF.training = { createTraining: createTraining };
})();
