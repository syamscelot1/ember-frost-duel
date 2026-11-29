// main.js — boot and the game loop for EMBER FIST vs FROST VEIL.
// Owns the renderer, the camera, the phase machine (menu → intro → fight
// → round end → match end) and the wiring between combat, effects, HUD and
// audio. The rules live in combat.js; this file only runs them and paints.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  var FRAME = 1 / 60;
  var params = new URLSearchParams(window.location.search);
  var shotName = params.get('shot');

  function buildRenderer() {
    var canvas = document.getElementById('game');
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    return renderer;
  }

  function buildGame() {
    var renderer = buildRenderer();
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);
    camera.position.set(0, 2.4, 7.4);
    camera.lookAt(0, 1.45, 0);

    var stage = window.EF.stage.buildStage(scene);
    var sparks = window.EF.effects.createSparkPool(scene, 6);
    var shaker = window.EF.effects.createShaker();
    var hitstop = window.EF.effects.createHitstop();
    var hud = window.EF.hud.buildHud();
    var audio = window.EF.audio;
    var input = window.EF.input;
    input.attach();

    var F = window.EF.fighters;
    var fighter1 = F.createFighter(CFG.fighters.ember, 1, -1.8);
    var fighter2 = F.createFighter(CFG.fighters.frost, -1, 1.8);
    scene.add(fighter1.mesh);
    scene.add(fighter2.mesh);

    var projectiles = []; // { logic, visual }

    var game = {
      phase: 'menu', round: 1, timer: CFG.roundSeconds,
      fighter1: fighter1, fighter2: fighter2,
      hud: hud, sparks: sparks, shaker: shaker, hitstop: hitstop,
      freeze: false, timeScale: 1, slowmoUntil: 0,
      roundEndAt: 0, koWinner: null, matchWinner: null,
      projectiles: projectiles
    };

    // ---- effects hooks: combat.js calls these, main.js makes them visible ----
    var hooks = {
      onHit: function (att, def, move, dmg) {
        var hx = def.x - (def.x < att.x ? -0.4 : 0.4);
        sparks.spawn(hx, 1.5, 0.4, move === 'special' ? att.def.glow : 0xffcc44, move !== 'light');
        shaker.add(move === 'light' ? 0.18 : move === 'heavy' ? 0.45 : 0.6);
        hitstop.trigger(move === 'light' ? CFG.hitstopLightMs : move === 'heavy' ? CFG.hitstopHeavyMs : CFG.hitstopSpecialMs);
        if (move === 'light') audio.punchLight();
        else if (move === 'heavy') audio.punchHeavy();
        else audio.specialHit();
        if (move !== 'light') window.EF.hud.flashScreen(hud, 'rgba(255,200,90,0.25)', 0.25);
      },
      onBlock: function (att, def, move) {
        sparks.spawn(def.x - (def.x < att.x ? -0.5 : 0.5), 1.5, 0.4, 0x9adfff, false);
        shaker.add(0.08);
        audio.blockClink();
      },
      onSwing: function (f, move) {
        if (move === 'special') audio.specialWhoosh();
      },
      onJump: function () { audio.jump(); },
      onSpecialCast: function (owner) {
        spawnProjectile(owner, false);
        audio.specialWhoosh();
        shaker.add(0.25);
      }
    };

    function spawnProjectile(owner, staged) {
      var logic = window.EF.combat.createProjectile(owner, owner === fighter1 ? fighter2 : fighter1);
      var visual = window.EF.effects.createProjectileVisual(scene, owner.def.glow);
      visual.show(logic.x, logic.y);
      projectiles.push({ logic: logic, visual: visual, owner: owner });
      return logic;
    }
    game.spawnProjectile = spawnProjectile;

    // ---- phase machine ----
    function resetPositions() {
      fighter1.x = -1.8; fighter1.y = 0; fighter1.vy = 0;
      fighter2.x = 1.8; fighter2.y = 0; fighter2.vy = 0;
      fighter1.state = 'idle'; fighter2.state = 'idle';
      fighter1.stateFrame = 0; fighter2.stateFrame = 0;
      fighter1.hitstun = 0; fighter2.hitstun = 0;
      fighter1.blockstun = 0; fighter2.blockstun = 0;
      fighter1.move = null; fighter2.move = null;
      fighter1.health = CFG.maxHealth; fighter2.health = CFG.maxHealth;
      fighter1.meter = Math.max(fighter1.meter, 25);
      fighter2.meter = Math.max(fighter2.meter, 25);
      projectiles.forEach(function (p) { p.visual.hide(); p.logic.alive = false; });
      projectiles.length = 0;
    }

    function startRound(n) {
      game.round = n;
      game.timer = CFG.roundSeconds;
      resetPositions();
      game.phase = 'intro';
      game.introAt = performance.now();
      window.EF.hud.showBanner(hud, 'ROUND ' + n, 'First to 2 rounds takes the match', '#ffffff');
      audio.roundBell();
      setTimeout(function () {
        if (game.phase !== 'intro') return;
        game.phase = 'fight';
        window.EF.hud.showBanner(hud, 'FIGHT!', '', '#ffdd55');
        setTimeout(function () { if (game.phase === 'fight') window.EF.hud.hideBanner(hud); }, 650);
      }, 1100);
    }

    function endRound(winner, reason) {
      if (game.phase !== 'fight') return;
      game.phase = 'roundEnd';
      game.koWinner = winner;
      game.roundEndAt = performance.now();
      game.timeScale = CFG.koSlowmoScale;
      game.slowmoUntil = performance.now() + CFG.koSlowmoMs;
      if (winner) {
        var loser = winner === fighter1 ? fighter2 : fighter1;
        loser.state = 'ko'; loser.koFallen = true; loser.stateFrame = 0;
        winner.state = 'win'; winner.stateFrame = 0;
        window.EF.hud.showBanner(hud, reason === 'timeout' ? 'TIME UP!' : 'K.O.!',
          winner.def.name + ' takes Round ' + game.round, '#ffb347');
        audio.koBoom();
        window.EF.hud.flashScreen(hud, 'rgba(255,255,255,0.5)', 0.5);
        shaker.add(0.8);
        sparks.spawn(loser.x, 0.8, 0.4, 0xffcc44, true);
      } else {
        window.EF.hud.showBanner(hud, 'DRAW!', 'No one takes Round ' + game.round, '#ffffff');
      }
    }

    function finishRound() {
      game.timeScale = 1;
      if (game.koWinner) game.koWinner.roundsWon += 1;
      window.EF.hud.hideBanner(hud);
      if (game.koWinner && game.koWinner.roundsWon >= CFG.roundsToWin) {
        game.phase = 'matchEnd';
        game.matchWinner = game.koWinner;
        var score = fighter1.roundsWon + ' – ' + fighter2.roundsWon;
        window.EF.hud.showMatchEnd(hud, true, game.koWinner.def.name, 'Rounds ' + score + '  ·  ' + game.koWinner.def.title);
        audio.winFanfare();
      } else {
        startRound(game.round + 1);
      }
    }

    function startMatch() {
      fighter1.roundsWon = 0; fighter2.roundsWon = 0;
      fighter1.meter = 25; fighter2.meter = 25;
      window.EF.hud.showMatchEnd(hud, false);
      window.EF.hud.showMenu(hud, false);
      audio.unlock();
      startRound(1);
    }
    game.startMatch = startMatch;

    function rematch() {
      startMatch();
    }
    game.rematch = rematch;

    // ---- menu wiring ----
    document.getElementById('start-btn').addEventListener('click', function () {
      audio.unlock(); audio.uiClick(); startMatch();
    });
    document.getElementById('rematch-btn').addEventListener('click', function () {
      audio.unlock(); audio.uiClick(); rematch();
    });
    document.getElementById('menu-btn').addEventListener('click', function () {
      audio.uiClick();
      game.phase = 'menu';
      window.EF.hud.showMatchEnd(hud, false);
      window.EF.hud.showMenu(hud, true);
      resetPositions();
      fighter1.roundsWon = 0; fighter2.roundsWon = 0;
    });
    document.getElementById('mute-btn').addEventListener('click', function () {
      var m = audio.toggleMute();
      document.getElementById('mute-btn').textContent = m ? '🔇 Sound: Off' : '🔊 Sound: On';
    });
    input.onAnyKey(function (code) {
      audio.unlock();
      if (code === 'Enter' && game.phase === 'menu') startMatch();
      if (code === 'KeyR' && game.phase === 'matchEnd') rematch();
      if (code === 'Enter' && game.phase === 'matchEnd') rematch();
    });

    // ---- the loops ----
    // Simulation and rendering are separate: the fight steps on a wall-clock
    // timer (fixed 1/60 s steps), so it runs at full speed even when the
    // renderer is slow (SwiftShader headless, weak GPUs). Rendering only
    // paints the current state. Frozen ?shot= frames skip both.
    var clock = new THREE.Clock();
    var elapsed = 0;
    var lastNow = performance.now();
    var lastSim = performance.now();
    var simAcc = 0;

    function stepSimulation() {
      if (game.freeze) return;
      var now = performance.now();
      var wallDt = Math.min(0.1, (now - lastSim) / 1000);
      lastSim = now;
      if (game.slowmoUntil && now < game.slowmoUntil) game.timeScale = CFG.koSlowmoScale;
      else if (game.phase !== 'roundEnd') game.timeScale = 1;
      if (hitstop.active()) return; // hitstop freezes the fight briefly
      simAcc += wallDt * game.timeScale;
      var guard = 0;
      while (simAcc >= FRAME && guard < 8) {
        simAcc -= FRAME;
        guard += 1;
        if (game.phase === 'fight') {
          var frame = guard === 1 ? input.poll() : { p1: lastFrameP1, p2: lastFrameP2 };
          if (guard === 1) { lastFrameP1 = frame.p1; lastFrameP2 = frame.p2; }
          window.EF.combat.stepFighter(fighter1, fighter2, frame.p1, hooks, game.timeScale);
          window.EF.combat.stepFighter(fighter2, fighter1, frame.p2, hooks, game.timeScale);
          projectiles.forEach(function (p) {
            window.EF.combat.stepProjectile(p.logic, p.owner === fighter1 ? fighter2 : fighter1, hooks, FRAME);
          });
          game.timer -= FRAME;
          if (fighter1.health <= 0 || fighter2.health <= 0) {
            endRound(fighter1.health <= 0 ? fighter2 : fighter1, 'ko');
          } else if (game.timer <= 0) {
            endRound(window.EF.combat.timeoutWinner(fighter1, fighter2), 'timeout');
          }
        } else if (game.phase === 'roundEnd') {
          fighter1.stateFrame += 1;
          fighter2.stateFrame += 1;
          if (now - game.roundEndAt > CFG.roundEndPauseMs) finishRound();
        } else if (game.phase === 'intro') {
          fighter1.stateFrame += 1;
          fighter2.stateFrame += 1;
        } else if (game.phase === 'menu') {
          fighter1.state = 'idle'; fighter2.state = 'idle';
          fighter1.stateFrame += 1; fighter2.stateFrame += 1;
          if (fighter1.x < -1.6) fighter1.x += FRAME * 0.5;
          if (fighter2.x > 1.6) fighter2.x -= FRAME * 0.5;
        }
        if (game.phase !== 'fight' && guard > 1) break;
      }
      if (guard >= 8) simAcc = 0; // never spiral after a long stall
    }
    var lastFrameP1 = null, lastFrameP2 = null;
    setInterval(stepSimulation, 16);

    function animate() {
      requestAnimationFrame(animate);
      var now = performance.now();
      var rawDt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      if (game.freeze) {
        // Staged screenshot: hold the pose, paint the frame.
        F.animateFighter(fighter1, 0, 3.2);
        F.animateFighter(fighter2, 0, 3.2);
        sparks.update(0);
        stage.update(3.2, 0);
        projectiles.forEach(function (p) { if (p.logic.alive) p.visual.update(p.logic.x, p.logic.y, 3.2); });
        applyCamera(0);
        window.EF.hud.updateHud(hud, fighter1, fighter2, game.timer, game.phase);
        renderer.render(scene, camera);
        return;
      }

      var dt = rawDt;
      if (game.slowmoUntil && now < game.slowmoUntil) game.timeScale = CFG.koSlowmoScale;
      else if (game.phase !== 'roundEnd') game.timeScale = 1;
      dt *= game.timeScale;
      elapsed += dt;

      projectiles.forEach(function (p) {
        if (p.logic.alive) p.visual.update(p.logic.x, p.logic.y, elapsed);
        else p.visual.hide();
      });
      F.animateFighter(fighter1, dt, elapsed);
      F.animateFighter(fighter2, dt, elapsed);
      sparks.update(dt);
      stage.update(elapsed, dt);
      applyCamera(dt);
      window.EF.hud.updateHud(hud, fighter1, fighter2, game.timer, game.phase);
      renderer.render(scene, camera);
    }

    function applyCamera(dt) {
      var mid = (fighter1.x + fighter2.x) / 2;
      var spread = Math.abs(fighter1.x - fighter2.x);
      var dist = 7.4 + Math.max(0, spread - 3) * 0.5;
      var targetX = mid * 0.35;
      camera.position.x += (targetX - camera.position.x) * Math.min(1, dt * 3 + 0.02);
      camera.position.z += (dist - camera.position.z) * Math.min(1, dt * 3 + 0.02);
      camera.position.y = 2.4;
      var shake = shaker.update(dt);
      camera.position.x += shake.x;
      camera.position.y += shake.y;
      camera.lookAt(mid * 0.3, 1.45, 0);
    }

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // ---- screenshot staging or normal play ----
    if (shotName) {
      window.EF.shots.stageShot(shotName, game);
    } else {
      window.EF.hud.showMenu(hud, true);
      window.EF.hud.updateHud(hud, fighter1, fighter2, game.timer, 'menu');
    }

    animate();
    window.EF.game = game;
    window.__EF_READY__ = true;
    return game;
  }

  window.addEventListener('DOMContentLoaded', function () {
    try {
      buildGame();
    } catch (err) {
      document.getElementById('load-error').style.display = 'block';
      document.getElementById('load-error').textContent = 'Failed to start: ' + err.message;
      window.__EF_ERROR__ = String(err && err.stack || err);
    }
  });
})();
