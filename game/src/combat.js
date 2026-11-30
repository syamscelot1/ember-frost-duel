// combat.js — the fight itself: movement, jumps, blocks, hits, projectiles,
// hitstop, rounds and the match. Pure rules over the fighter objects; it
// never touches the renderer or the DOM — it calls back through `hooks`.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;
  var FRAME = 1 / 60;

  // A fighter's own move table wins; otherwise the shared table in
  // config.moves (Ember's numbers) applies.
  function getMove(f, move) {
    return (f.def.moves && f.def.moves[move]) || CFG.moves[move];
  }

  function startAttack(f, move) {
    var m = getMove(f, move);
    f.state = 'attack';
    f.move = move;
    f.stateFrame = 0;
    f.stateTotal = m.startup + m.active + m.recovery;
    f.hasHit = false;
    f.airAttack = f.y > 0; // v2.1 stretch: an attack started in the air ends on landing
    f.attackingLimb = move === 'heavy' ? 'armL' : 'armR';
    if (move === 'special') {
      f.meter -= CFG.specialMeterCost;
      f.cooldown = m.cooldownFrames || CFG.moves.special.cooldownFrames;
    }
  }

  // One attack lands (or is blocked): damage, stun, meter, sparks, sound.
  function resolveHit(att, def, move, hooks) {
    var m = getMove(att, move);
    var dist = Math.abs(att.x - def.x);
    if (move !== 'special' && dist > m.reach + 0.55) return false;
    // v2.1 stretch: a throw cannot be blocked.
    var blocking = move !== 'throw' && def.state === 'block' && def.blockstun <= 0;
    var wasAttacking = def.state === 'attack'; // read before the state below is overwritten
    // Combo: consecutive hits scale damage down (combo.js), and a heavy
    // that counters the foe's attack launches them for a juggle.
    var scale = 1;
    if (window.EF.combo) {
      window.EF.combo.registerHit(att, def);
      scale = window.EF.combo.damageScale(att);
    }
    var dmg = Math.max(1, Math.round(m.damage * att.def.damageMul * scale));
    if (blocking) {
      def.health = Math.max(1, def.health - m.chip);
      def.blockstun = m.blockstun;
      def.x += (def.x < att.x ? -1 : 1) * m.pushback * 0.4;
      def.meter = Math.min(CFG.maxMeter, def.meter + CFG.meterOnBlock);
      att.meter = Math.min(CFG.maxMeter, att.meter + CFG.meterOnHit * 0.5);
      hooks.onBlock(att, def, move);
    } else {
      def.health = Math.max(0, def.health - dmg);
      def.state = 'hit';
      def.stateFrame = 0;
      def.hitstun = m.hitstun;
      // v2.1 stretch: a throw pops the foe up a little (small knockdown).
      if (move === 'throw') { def.vy = 3; def.y = Math.max(def.y, 0.05); }
      // v2.1: getting hit drops any buffered attack.
      def.bufferMove = null;
      def.bufferFrames = 0;
      def.x += (def.x < att.x ? -1 : 1) * m.pushback;
      def.meter = Math.min(CFG.maxMeter, def.meter + CFG.meterOnBeingHit);
      att.meter = Math.min(CFG.maxMeter, att.meter + CFG.meterOnHit);
      if (window.EF.combo && window.EF.combo.tryLaunch(att, def, move, wasAttacking)) {
        def.vy = CFG.combo.launchVy;
        def.y = Math.max(def.y, 0.05);
        if (hooks.onLaunch) hooks.onLaunch(att, def);
      }
      hooks.onHit(att, def, move, dmg);
    }
    return true;
  }

  // Step one fighter for one frame: input -> movement -> attack timers.
  function stepFighter(f, foe, inp, hooks, timeScale) {
    if (f.cooldown > 0) f.cooldown -= 1;
    if (f.state === 'ko' || f.state === 'win') { f.bufferMove = null; f.bufferFrames = 0; f.stateFrame += 1; return; }
    // ---- input buffering (v2.1): an attack pressed while the fighter
    // cannot act (mid-attack, stunned, in blockstun, airborne) is held
    // for CFG.inputBufferFrames frames and fires on the first frame the
    // fighter can act again. While actionable the fresh press below is
    // read directly, so the capture only runs while not actionable.
    var atkPress = inp.light ? 'light' : inp.heavy ? 'heavy' : inp.throw ? 'throw' : inp.special ? 'special' : null;
    var actionable = f.state !== 'attack' && f.hitstun <= 0 && f.blockstun <= 0 && f.y <= 0;
    if (!actionable) {
      if (atkPress) { f.bufferMove = atkPress; f.bufferFrames = CFG.inputBufferFrames || 10; }
      else if (f.bufferFrames > 0) { f.bufferFrames -= 1; if (f.bufferFrames <= 0) f.bufferMove = null; }
    }
    if (f.hitstun > 0) {
      f.hitstun -= 1;
      // Launched / juggled: gravity still applies while stunned in the air.
      if (f.y > 0 || f.vy !== 0) {
        f.vy += CFG.gravity * FRAME;
        f.y += f.vy * FRAME;
        if (f.y <= 0) { f.y = 0; f.vy = 0; }
      }
      if (f.hitstun <= 0 && f.state === 'hit') { f.state = 'idle'; f.stateFrame = 0; }
      f.stateFrame += 1;
      return;
    }
    if (f.blockstun > 0) {
      f.blockstun -= 1;
      f.stateFrame += 1;
      if (f.blockstun <= 0 && f.state === 'block') f.state = 'idle';
      return;
    }
    if (f.state === 'attack') {
      f.stateFrame += 1;
      var m = getMove(f, f.move);
      // v2.1 stretch: gravity still pulls an airborne attacker down;
      // landing ends the air attack.
      if (f.y > 0 || f.vy !== 0) {
        f.vy += CFG.gravity * FRAME;
        f.y += f.vy * FRAME;
        if (f.y <= 0) {
          f.y = 0; f.vy = 0;
          if (f.airAttack) { f.state = 'idle'; f.stateFrame = 0; f.move = null; f.airAttack = false; return; }
        }
      }
      var inActive = f.stateFrame > m.startup && f.stateFrame <= m.startup + m.active;
      if (inActive && !f.hasHit && f.move !== 'special') {
        if (resolveHit(f, foe, f.move, hooks)) f.hasHit = true;
      }
      if (f.move === 'special' && f.stateFrame === m.startup + 1 && !f.hasHit) {
        hooks.onSpecialCast(f, foe);
        f.hasHit = true;
      }
      if (f.stateFrame >= f.stateTotal) { f.state = 'idle'; f.stateFrame = 0; f.move = null; f.airAttack = false; }
      return;
    }
    // Idle / walk / jump / block: read fresh input.
    f.facing = foe.x >= f.x ? 1 : -1;
    var dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    // Buffered attack (v2.1): a fresh press this frame wins over an older
    // buffered one. A special that cannot fire (no meter or cooling down)
    // is dropped instead of lingering.
    var move = null;
    if (inp.light) move = 'light';
    else if (inp.heavy) move = 'heavy';
    else if (inp.throw) move = 'throw';
    else if (inp.special) move = 'special';
    else move = f.bufferMove;
    if (move === 'special' && (f.meter < CFG.specialMeterCost || f.cooldown > 0)) {
      f.bufferMove = null; f.bufferFrames = 0; move = null;
    }
    if (f.y > 0) {
      // Air attack (v2.1 stretch): light in the air starts the jumping
      // light attack. Other buffered attacks wait for the landing.
      // NOTE: startAttack sets state='attack' — the lines below must not
      // overwrite it back to 'jump', or the attack would never run.
      if (move === 'light') {
        startAttack(f, 'airLight');
        hooks.onSwing(f, 'airLight');
        f.bufferMove = null; f.bufferFrames = 0;
      }
      // Airborne: gravity, keep horizontal drift.
      f.vy += CFG.gravity * FRAME;
      f.y += f.vy * FRAME;
      f.x += dir * CFG.walkSpeed * 0.7 * f.def.walkSpeedMul * FRAME;
      if (f.y <= 0) { f.y = 0; f.vy = 0; if (f.state !== 'attack') { f.state = 'idle'; f.stateFrame = 0; } }
      else if (f.state !== 'attack') f.state = 'jump';
    } else if (inp.block) {
      f.state = 'block';
      f.stateFrame += 1;
    } else if (move === 'light') {
      startAttack(f, 'light');
      hooks.onSwing(f, 'light');
      f.bufferMove = null; f.bufferFrames = 0;
    } else if (move === 'heavy') {
      startAttack(f, 'heavy');
      hooks.onSwing(f, 'heavy');
      f.bufferMove = null; f.bufferFrames = 0;
    } else if (move === 'throw') {
      startAttack(f, 'throw');
      hooks.onSwing(f, 'throw');
      f.bufferMove = null; f.bufferFrames = 0;
    } else if (move === 'special') {
      startAttack(f, 'special');
      hooks.onSwing(f, 'special');
      f.bufferMove = null; f.bufferFrames = 0;
    } else if (inp.jump) {
      f.vy = CFG.jumpSpeed;
      f.y += 0.05;
      f.state = 'jump';
      f.stateFrame = 0;
      hooks.onJump(f);
    } else if (dir !== 0) {
      f.state = 'walk';
      f.stateFrame += 1;
      f.walkPhase += dt() * 9;
      f.x += dir * CFG.walkSpeed * f.def.walkSpeedMul * (f.aiSpeedMul || 1) * FRAME;
    } else {
      f.state = 'idle';
      f.stateFrame += 1;
    }
    // Keep fighters inside the arena and apart from each other: walking
    // into the foe pushes the foe (corner pressure), nobody walks through.
    f.x = Math.max(-CFG.arenaHalfWidth, Math.min(CFG.arenaHalfWidth, f.x));
    var gap = 0.85;
    if (Math.abs(f.x - foe.x) < gap && f.y < 0.5 && foe.y < 0.5) {
      var overlap = gap - Math.abs(f.x - foe.x);
      var fIsLeft = f.x < foe.x;
      foe.x += (fIsLeft ? 1 : -1) * overlap;
      foe.x = Math.max(-CFG.arenaHalfWidth, Math.min(CFG.arenaHalfWidth, foe.x));
      f.x = foe.x + (fIsLeft ? -gap : gap);
      f.x = Math.max(-CFG.arenaHalfWidth, Math.min(CFG.arenaHalfWidth, f.x));
    }
    function dt() { return FRAME * (timeScale || 1); }
  }

  // A projectile (fireball / frost shard): flies straight, hits once.
  function createProjectile(owner, foe) {
    var dir = owner.facing;
    return {
      owner: owner, x: owner.x + dir * 0.9, y: 1.45, z: 0,
      vx: dir * 9, alive: true, travelled: 0,
      hit: function (target, hooks) {
        if (!this.alive) return;
        this.alive = false;
        var m = getMove(this.owner, 'special');
        var blocking = target.state === 'block';
        if (blocking) {
          target.health = Math.max(1, target.health - m.chip);
          target.blockstun = m.blockstun;
          hooks.onBlock(this.owner, target, 'special');
        } else {
          var scale = 1;
          if (window.EF.combo) {
            window.EF.combo.registerHit(this.owner, target);
            scale = window.EF.combo.damageScale(this.owner);
          }
          var dmg = Math.max(1, Math.round(m.damage * this.owner.def.damageMul * scale));
          target.health = Math.max(0, target.health - dmg);
          target.state = 'hit';
          target.stateFrame = 0;
          target.hitstun = m.hitstun;
          // v2.1: getting hit drops any buffered attack.
          target.bufferMove = null;
          target.bufferFrames = 0;
          hooks.onHit(this.owner, target, 'special', dmg);
        }
      }
    };
  }

  function stepProjectile(p, foe, hooks, dt) {
    if (!p.alive) return;
    p.x += p.vx * dt;
    p.travelled += Math.abs(p.vx * dt);
    if (Math.abs(p.x - foe.x) < 0.7 && Math.abs(p.y - 1.4) < 1.2 && foe.state !== 'ko') p.hit(foe, hooks);
    if (p.travelled > 14 || Math.abs(p.x) > CFG.arenaHalfWidth + 3) p.alive = false;
  }

  // Decide a round's winner from health when the timer runs out.
  function timeoutWinner(a, b) {
    if (a.health === b.health) return null;
    return a.health > b.health ? a : b;
  }

  window.EF.combat = {
    startAttack: startAttack,
    stepFighter: stepFighter,
    createProjectile: createProjectile,
    stepProjectile: stepProjectile,
    timeoutWinner: timeoutWinner,
    resolveHit: resolveHit,
    getMove: getMove
  };
})();
