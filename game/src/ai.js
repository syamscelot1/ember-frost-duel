// ai.js — the CPU opponent for 1P mode: three difficulties (ROOKIE /
// FIGHTER / MASTER), a small state machine over the same input shape
// input.poll() returns, so combat.js cannot tell a CPU from a human:
// approach, poke, block, punish a whiffed heavy, special when the meter
// is full, retreat at low health. Reaction/aggression from config.ai.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  // createAi(fighter, foe, difficultyId) -> { step(frame) -> input }
  // `frame` is the 60 fps frame number; the AI only re-decides every
  // `reaction` frames, which is what makes Rookie feel slow and Master
  // feel sharp. Between decisions it holds its current plan.
  function createAi(me, foe, difficultyId) {
    var D = CFG.ai[difficultyId] || CFG.ai.fighter;
    me.aiSpeedMul = D.speedMul; // combat.js multiplies walk speed by this
    var plan = { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false, throw: false };
    var decideAt = 0;
    var held = { left: false, right: false, block: false };
    var edge = { light: false, heavy: false, special: false, jump: false, throw: false };

    function decide(frame) {
      var dist = Math.abs(me.x - foe.x);
      var toward = foe.x > me.x ? 'right' : 'left';
      var away = foe.x > me.x ? 'left' : 'right';
      var myMove = (me.def.moves && me.def.moves.light) || CFG.moves.light;
      var myHeavy = (me.def.moves && me.def.moves.heavy) || CFG.moves.heavy;
      var reach = myMove.reach + 0.55;
      var heavyReach = myHeavy.reach + 0.55;
      var r = Math.random;
      held = { left: false, right: false, block: false };
      edge = { light: false, heavy: false, special: false, jump: false, throw: false };

      // Foe is mid-attack and close: block (better difficulties block
      // more), or punish a whiffed heavy once it is recovering.
      if (foe.state === 'attack' && dist < 2.6) {
        if (foe.move === 'heavy' && foe.stateFrame > (foe.stateTotal || 40) * 0.6) {
          held[toward] = true; // walk in and punish
          if (dist < heavyReach) edge.heavy = true;
          else edge.light = true;
        } else if (r() < D.blockChance) {
          held.block = true;
          return;
        }
      }
      // Foe's projectile is coming and I am on the ground: block it.
      if (foe.state === 'attack' && foe.move === 'special' && dist > 2) {
        if (r() < D.blockChance + 0.2) { held.block = true; return; }
      }
      // Low health: back off and block more, look for a special.
      if (me.health <= 25 && r() < 0.45) {
        held[away] = true;
        if (r() < D.blockChance) held.block = true;
        if (me.meter >= CFG.specialMeterCost && r() < D.specialChance) edge.special = true;
        return;
      }
      // In range: poke. Light is the safe poke; heavy when the foe just
      // whiffed or is blocking a lot (heavy breaks guards slowly).
      if (dist <= reach) {
        // Throw (v2.1 stretch): the foe is turtling at point-blank range
        // and throws cannot be blocked — grab them out of the guard.
        if (foe.state === 'block' && dist < 1.1 && r() < (D.throwChance || 0)) { edge.throw = true; return; }
        var roll = r();
        if (roll < D.aggression * 0.7) edge.light = true;
        else if (roll < D.aggression * 0.85 && dist <= heavyReach) edge.heavy = true;
        else if (r() < 0.3) held.block = true;
        if (me.meter >= CFG.specialMeterCost && r() < D.specialChance * 0.6) edge.special = true;
        return;
      }
      if (dist <= heavyReach && r() < D.aggression * 0.5) { edge.heavy = true; return; }
      // Too far: walk in (sometimes jump in — low priority, all levels),
      // or throw a special from mid-range when the meter is full.
      if (me.meter >= CFG.specialMeterCost && dist > 3 && dist < 7 && r() < D.specialChance) {
        edge.special = true;
        return;
      }
      held[toward] = true;
      if (dist > 3.5 && r() < (D.jumpInChance || 0)) edge.jump = true;
    }

    return {
      difficulty: difficultyId,
      setDifficulty: function (id) { D = CFG.ai[id] || CFG.ai.fighter; difficultyId = id; me.aiSpeedMul = D.speedMul; },
      step: function (frame) {
        // Edge presses live for exactly one step call; held keys persist
        // until the next decision.
        var out = {
          left: held.left, right: held.right, block: held.block,
          jump: edge.jump, light: edge.light, heavy: edge.heavy, special: edge.special, throw: edge.throw
        };
        edge = { light: false, heavy: false, special: false, jump: false, throw: false };
        if (frame >= decideAt) {
          decide(frame);
          decideAt = frame + D.reaction;
          // Re-read the fresh decision for this frame's edges.
          out.jump = edge.jump; out.light = edge.light;
          out.heavy = edge.heavy; out.special = edge.special; out.throw = edge.throw;
          out.left = held.left; out.right = held.right; out.block = held.block;
          edge = { light: false, heavy: false, special: false, jump: false, throw: false };
        }
        // Air attack (v2.1 stretch): while jumping in, press light in the
        // air so the jump-in lands with the jumping light attack.
        if (me.y > 0.3 && me.state === 'jump' && Math.random() < 0.6) out.light = true;
        return out;
      }
    };
  }

  window.EF.ai = { createAi: createAi };
})();
