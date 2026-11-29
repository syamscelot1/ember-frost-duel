// arcade.js — the arcade ladder (lite): three CPU opponents in a row,
// difficulty climbing Rookie -> Fighter -> Master, one match each, best
// of 3 rounds per match like a normal fight. The ladder keeps its own
// round number and total time; main.js drives the matches and asks here
// what comes next. Losing a match ends the run at that round.
(function () {
  'use strict';
  window.EF = window.EF || {};

  var LADDER = [
    { fighterId: 'frost', difficulty: 'rookie',  label: 'ROUND 1 — FROST VEIL (ROOKIE)' },
    { fighterId: 'gale',  difficulty: 'fighter', label: 'ROUND 2 — GALE TALON (FIGHTER)' },
    { fighterId: 'ember', difficulty: 'master',  label: 'ROUND 3 — EMBER FIST (MASTER)' }
  ];

  function createLadder() {
    return {
      round: 0, // 0-based index into LADDER; 3 means the ladder is cleared
      startedAt: 0,
      totalMs: 0,
      start: function () { this.round = 0; this.startedAt = performance.now(); this.totalMs = 0; },
      current: function () { return LADDER[this.round] || null; },
      isCleared: function () { return this.round >= LADDER.length; },
      // The player won the current match: advance. Returns the next rung
      // or null when the ladder is cleared.
      advance: function () {
        this.round += 1;
        this.totalMs = performance.now() - this.startedAt;
        return this.current();
      },
      totalSeconds: function () { return (this.totalMs / 1000).toFixed(1); },
      rungCount: LADDER.length
    };
  }

  window.EF.arcade = { createLadder: createLadder, LADDER: LADDER };
})();
