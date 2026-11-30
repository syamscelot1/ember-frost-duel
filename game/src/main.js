// main.js — boot and the game loop for EMBER FIST vs FROST VEIL v2.
// Owns the renderer, the camera, the phase machine (menu → intro → fight
// → round end → match end) and the wiring between combat, effects, HUD and
// audio. The rules live in combat.js; this file only runs them and paints.
// v2 adds: mode select (1P vs CPU / 2P / Arcade / Training), character +
// stage select with a VS splash, the post pipeline, weather, combo,
// records, destruction and music.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  var FRAME = 1 / 60;
  var params = new URLSearchParams(window.location.search);
  var shotName = params.get('shot');
  var FIGHTER_EMOJI = { ember: '🔥', frost: '❄️', gale: '🌪️' };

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

    var stage = window.EF.stage.buildStage(scene, 'dusk');
    var weather = window.EF.weather.createWeather(scene, stage);
    weather.setStage(stage);
    var destruction = window.EF.destruction.createDestruction(scene);
    var postfx = window.EF.postfx.createPostFx(renderer);
    var sparks = window.EF.effects.createSparkPool(scene, 6);
    var shaker = window.EF.effects.createShaker();
    var hitstop = window.EF.effects.createHitstop();
    var hud = window.EF.hud.buildHud();
    var audio = window.EF.audio;
    var input = window.EF.input;
    input.attach();
    var records = window.EF.records.load();

    var F = window.EF.fighters;
    var fighter1, fighter2;

    // Build (or rebuild) both fighters from defs, keeping them in the
    // scene. Used at boot, by the select-screen preview and at match start.
    function buildFighters(p1Id, p2Id) {
      if (fighter1) scene.remove(fighter1.mesh);
      if (fighter2) scene.remove(fighter2.mesh);
      fighter1 = F.createFighter(CFG.fighters[p1Id], 1, -1.8);
      fighter2 = F.createFighter(CFG.fighters[p2Id], -1, 1.8);
      scene.add(fighter1.mesh);
      scene.add(fighter2.mesh);
      game.fighter1 = fighter1;
      game.fighter2 = fighter2;
      document.getElementById('p1-name').textContent = FIGHTER_EMOJI[p1Id] + ' ' + CFG.fighters[p1Id].name;
      document.getElementById('p2-name').textContent = FIGHTER_EMOJI[p2Id] + ' ' + CFG.fighters[p2Id].name;
    }

    // Rebuild the arena for a stage id (select screen or match start).
    function rebuildStage(stageId) {
      if (stage && stage.id === stageId) return;
      scene.remove(stage.group);
      stage = window.EF.stage.buildStage(scene, stageId);
      weather.setStage(stage);
      game.stage = stage;
    }

    var projectiles = []; // { logic, visual }

    var game = {
      phase: 'menu', round: 1, timer: CFG.roundSeconds,
      fighter1: null, fighter2: null, stage: stage,
      weather: weather, postfx: postfx, destruction: destruction,
      hud: hud, sparks: sparks, shaker: shaker, hitstop: hitstop,
      freeze: false, timeScale: 1, slowmoUntil: 0,
      roundEndAt: 0, koWinner: null, matchWinner: null,
      projectiles: projectiles,
      mode: '1p', difficulty: 'fighter', selection: null,
      cpu: null, training: null, ladder: null, frame: 0,
      bestCombo: 0, koMs: 0, fightStartAt: 0, records: records
    };

    buildFighters('ember', 'frost');

    // ---- effects hooks: combat.js calls these, main.js makes them visible ----
    var hooks = {
      onHit: function (att, def, move, dmg) {
        var hx = def.x - (def.x < att.x ? -0.4 : 0.4);
        sparks.spawn(hx, 1.5, 0.4, move === 'special' ? att.def.glow : 0xffcc44, move !== 'light');
        shaker.add(move === 'light' ? 0.18 : move === 'heavy' ? 0.45 : 0.6);
        hitstop.trigger(move === 'light' ? CFG.hitstopLightMs : move === 'heavy' ? CFG.hitstopHeavyMs : CFG.hitstopSpecialMs);
        if (move === 'light') audio.punchLight();
        else if (move === 'heavy') { audio.punchHeavy(); destruction.burst(hx, 1.2, 0); }
        else audio.specialHit();
        if (move !== 'light') window.EF.hud.flashScreen(hud, 'rgba(255,200,90,0.25)', 0.25);
      },
      onLaunch: function (att, def) {
        // Heavy counter launch: shards + a bigger shake + a whoosh.
        destruction.burst(def.x, 1.0, 0);
        shaker.add(0.5);
        audio.specialWhoosh();
      },
      onBlock: function (att, def, move) {
        sparks.spawn(def.x - (def.x < att.x ? -0.5 : 0.5), 1.5, 0.4, 0x9adfff, false);
        shaker.add(0.08);
        audio.blockClink();
      },
      onSwing: function (f, move) {
        if (move === 'special') audio.specialWhoosh();
        if (game.training && f === fighter1) {
          game.training.noteMove(f, move);
          game.training.noteInput({ light: 'LP', heavy: 'HP', special: 'SP', throw: 'TH', airLight: 'JL' }[move] || move);
        }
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

    // ---- select screen ----
    var select = window.EF.select.createSelect({
      onFighters: function (p1Id, p2Id) { buildFighters(p1Id, p2Id); resetPositions(); },
      onStage: function (stageId) { rebuildStage(stageId); },
      onStart: function (sel) { startMatch(sel); }
    });
    game.select = select;
    window.EF.hud.showRecords(hud, window.EF.records.summaryLine(records));

    // ---- phase machine ----
    function resetPositions() {
      fighter1.x = -1.8; fighter1.y = 0; fighter1.vy = 0;
      fighter2.x = 1.8; fighter2.y = 0; fighter2.vy = 0;
      fighter1.state = 'idle'; fighter2.state = 'idle';
      fighter1.stateFrame = 0; fighter2.stateFrame = 0;
      fighter1.hitstun = 0; fighter2.hitstun = 0;
      fighter1.blockstun = 0; fighter2.blockstun = 0;
      fighter1.move = null; fighter2.move = null;
      fighter1.airAttack = false; fighter2.airAttack = false; // v2.1 stretch
      fighter1.bufferMove = null; fighter1.bufferFrames = 0; // v2.1
      fighter2.bufferMove = null; fighter2.bufferFrames = 0; // v2.1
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
      if (window.EF.combo) window.EF.combo.reset(fighter1, fighter2);
      destruction.clearCracks();
      game.phase = 'intro';
      game.introAt = performance.now();
      select.showVs(fighter1.def, fighter2.def, CFG.stages[stage.id].name);
      if (game.mode === 'training') {
        window.EF.hud.showBanner(hud, 'TRAINING', 'Dummy: ' + game.training.mode.toUpperCase() + ' — T cycles · no timer, no K.O.', '#8fe8ff');
      } else if (game.mode === 'arcade' && game.ladder) {
        window.EF.hud.showBanner(hud, game.ladder.current().label, 'Win this match to climb the ladder', '#8fe8ff');
      } else {
        window.EF.hud.showBanner(hud, 'ROUND ' + n, 'First to 2 rounds takes the match', '#ffffff');
      }
      audio.roundBell();
      setTimeout(function () {
        if (game.phase !== 'intro') return;
        game.phase = 'fight';
        game.fightStartAt = performance.now();
        select.hideVs();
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
        if (reason === 'ko') {
          game.koMs = performance.now() - game.fightStartAt;
          destruction.burst(loser.x, 1.0, 0);
          destruction.crack(loser.x, 0);
        }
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

    function showMatchEndScreen(winnerName, scoreText) {
      game.phase = 'matchEnd';
      game.matchWinner = game.koWinner;
      window.EF.hud.showMatchEnd(hud, true, winnerName, scoreText);
      audio.winFanfare();
      window.EF.hud.showRecords(hud, window.EF.records.summaryLine(game.records));
    }

    function finishRound() {
      game.timeScale = 1;
      if (game.koWinner) game.koWinner.roundsWon += 1;
      window.EF.hud.hideBanner(hud);
      select.hideVs();
      var best = window.EF.combo ? Math.max(window.EF.combo.best(fighter1), window.EF.combo.best(fighter2)) : 0;
      game.bestCombo = Math.max(game.bestCombo, best);
      if (game.koWinner && game.koWinner.roundsWon >= CFG.roundsToWin) {
        var score = fighter1.roundsWon + ' – ' + fighter2.roundsWon;
        // Arcade: winning a match climbs the ladder instead of ending.
        if (game.mode === 'arcade' && game.ladder) {
          if (game.koWinner === fighter1) {
            var next = game.ladder.advance();
            game.records = window.EF.records.recordMatch(game.records, 'arcade', true, game.bestCombo, game.koMs, game.ladder.round);
            if (next) {
              buildFighters(game.selection.p1, next.fighterId);
              game.cpu = window.EF.ai.createAi(fighter2, fighter1, next.difficulty);
              fighter1.roundsWon = 0; fighter2.roundsWon = 0;
              fighter1.meter = 25; fighter2.meter = 25;
              startRound(1);
              return;
            }
            showMatchEndScreen('ARCADE CLEARED!', 'All 3 rounds beaten in ' + game.ladder.totalSeconds() + 's  ·  Best combo ' + game.bestCombo);
            return;
          }
          game.records = window.EF.records.recordMatch(game.records, 'arcade', false, game.bestCombo, 0, game.ladder.round);
          showMatchEndScreen('LADDER OVER', 'Stopped at round ' + (game.ladder.round + 1) + ' of ' + game.ladder.rungCount + '  ·  ' + game.koWinner.def.name + ' wins');
          return;
        }
        var playerWon = game.mode === '1p' ? game.koWinner === fighter1 : game.koWinner === fighter1;
        game.records = window.EF.records.recordMatch(game.records, game.mode, playerWon, game.bestCombo, game.koMs, 0);
        showMatchEndScreen(game.koWinner.def.name, 'Rounds ' + score + '  ·  ' + game.koWinner.def.title + '  ·  Best combo ' + game.bestCombo);
      } else {
        startRound(game.round + 1);
      }
    }

    function startMatch(sel) {
      game.selection = sel;
      game.mode = sel.mode;
      game.difficulty = sel.difficulty;
      game.cpu = null; game.training = null; game.ladder = null;
      game.bestCombo = 0; game.koMs = 0; game.frame = 0;
      rebuildStage(sel.stage);
      buildFighters(sel.p1, sel.p2);
      fighter1.roundsWon = 0; fighter2.roundsWon = 0;
      fighter1.meter = 25; fighter2.meter = 25;
      window.EF.hud.showMatchEnd(hud, false);
      window.EF.hud.showMenu(hud, false);
      window.EF.hud.showFrameData(hud, '');
      audio.unlock();
      audio.startMusic('fight');
      if (sel.mode === '1p') {
        game.cpu = window.EF.ai.createAi(fighter2, fighter1, sel.difficulty);
      } else if (sel.mode === 'arcade') {
        game.ladder = window.EF.arcade.createLadder();
        game.ladder.start();
        var rung = game.ladder.current();
        buildFighters(sel.p1, rung.fighterId);
        game.cpu = window.EF.ai.createAi(fighter2, fighter1, rung.difficulty);
        fighter1.roundsWon = 0; fighter2.roundsWon = 0;
      } else if (sel.mode === 'training') {
        game.training = window.EF.training.createTraining(fighter1, fighter2);
      }
      startRound(1);
    }
    game.startMatch = startMatch;

    function rematch() {
      startMatch(game.selection || select.selection);
    }
    game.rematch = rematch;

    // ---- menu wiring ----
    document.getElementById('rematch-btn').addEventListener('click', function () {
      audio.unlock(); audio.uiClick(); rematch();
    });
    document.getElementById('menu-btn').addEventListener('click', function () {
      audio.uiClick();
      audio.startMusic('menu');
      game.phase = 'menu';
      select.hideVs();
      window.EF.hud.showMatchEnd(hud, false);
      window.EF.hud.showMenu(hud, true);
      window.EF.hud.showFrameData(hud, '');
      window.EF.hud.showRecords(hud, window.EF.records.summaryLine(game.records));
      resetPositions();
      fighter1.roundsWon = 0; fighter2.roundsWon = 0;
    });
    document.getElementById('mute-btn').addEventListener('click', function () {
      var m = audio.toggleMute();
      document.getElementById('mute-btn').textContent = m ? '🔇 Sound: Off' : '🔊 Sound: On';
    });
    input.onAnyKey(function (code) {
      audio.unlock();
      if (code === 'Enter' && game.phase === 'menu') { audio.startMusic('fight'); startMatch(select.selection); return; }
      if (game.phase === 'menu' && select.onKey(code, function () { return game.phase === 'menu'; })) return;
      if (code === 'KeyR' && game.phase === 'matchEnd') rematch();
      if (code === 'Enter' && game.phase === 'matchEnd') rematch();
      if (code === 'KeyT' && game.phase === 'fight' && game.mode === 'training' && game.training) {
        var m = game.training.cycleMode();
        window.EF.hud.showBanner(hud, 'DUMMY: ' + m.toUpperCase(), 'T cycles stand / block / jump', '#8fe8ff');
        setTimeout(function () { if (game.phase === 'fight') window.EF.hud.hideBanner(hud); }, 900);
      }
      if (code === 'KeyM' && game.phase === 'menu') audio.startMusic('menu');
    });

    // ---- the loops ----
    // Sim and render are separate: the fight steps on wall-clock 1/60 s
    // steps, so it runs at full speed even on a slow renderer; rendering
    // only paints the current state. Frozen ?shot= frames skip both.
    var clock = new THREE.Clock();
    var elapsed = 0;
    var lastNow = performance.now();
    var lastSim = performance.now();
    var simAcc = 0;

    // A press is an edge: it must be seen by exactly ONE simulation
    // frame. The input poll runs once per tick but a tick can step up to
    // 8 frames reusing the same frame object — without this, one press
    // would re-arm the input buffer on every frame of the tick and could
    // fire a second, uncommanded attack after the first one ends.
    // Held keys (move / block) are levels and pass through unchanged.
    function noEdges(inp) {
      if (!inp) return inp;
      return { left: inp.left, right: inp.right, block: inp.block, jump: false, light: false, heavy: false, special: false, throw: false };
    }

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
          var frame, p2inp;
          if (guard === 1) {
            game.frame += 1;
            frame = input.poll();
            lastFrameP1 = frame.p1;
            if (game.mode === '2p') p2inp = frame.p2;
            else if (game.mode === 'training' && game.training) p2inp = game.training.dummyInput(game.frame);
            else if (game.cpu) p2inp = game.cpu.step(game.frame);
            else p2inp = frame.p2;
            lastFrameP2 = p2inp;
          } else {
            frame = { p1: noEdges(lastFrameP1), p2: noEdges(lastFrameP2) };
            p2inp = noEdges(lastFrameP2);
          }
          if (window.EF.combo) window.EF.combo.tick(fighter1, fighter2);
          window.EF.combat.stepFighter(fighter1, fighter2, frame.p1, hooks, game.timeScale);
          window.EF.combat.stepFighter(fighter2, fighter1, p2inp, hooks, game.timeScale);
          projectiles.forEach(function (p) {
            window.EF.combat.stepProjectile(p.logic, p.owner === fighter1 ? fighter2 : fighter1, hooks, FRAME);
          });
          if (game.mode === 'training') {
            // No timer, no K.O.: the dummy refills and the session runs on.
            if (game.training) game.training.keepDummyAlive();
          } else {
            game.timer -= FRAME;
            if (fighter1.health <= 0 || fighter2.health <= 0) {
              endRound(fighter1.health <= 0 ? fighter2 : fighter1, 'ko');
            } else if (game.timer <= 0) {
              endRound(window.EF.combat.timeoutWinner(fighter1, fighter2), 'timeout');
            }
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

    var focusPoint = new THREE.Vector3(0, 1.4, 0);
    function animate() {
      requestAnimationFrame(animate);
      var now = performance.now();
      var rawDt = Math.min(0.05, (now - lastNow) / 1000);
      // Wall-clock dt (unclamped): weather/ambience ease on real time,
      // so rain arrives in ~1 s even at SwiftShader's ~3 fps.
      var wallDt = Math.min(0.5, (now - lastNow) / 1000);
      lastNow = now;
      postfx.noteFrame(rawDt, now);

      if (game.freeze) {
        // Staged screenshot: hold the pose, paint the frame.
        F.animateFighter(fighter1, 0, 3.2);
        F.animateFighter(fighter2, 0, 3.2);
        sparks.update(0);
        stage.update(3.2, 0);
        weather.update(0, 3.2);
        destruction.update(0);
        projectiles.forEach(function (p) { if (p.logic.alive) p.visual.update(p.logic.x, p.logic.y, 3.2); });
        applyCamera(0);
        window.EF.hud.updateHud(hud, fighter1, fighter2, game.timer, game.phase);
        focusPoint.set((fighter1.x + fighter2.x) / 2, 1.4, 0);
        postfx.render(scene, camera, focusPoint);
        if (!window.__shotReady__) window.__shotReady__ = true;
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
      stage.update(elapsed, wallDt);
      var lightning = weather.update(wallDt, elapsed);
      if (lightning > 0.02) {
        hud.flash.style.transition = 'none';
        hud.flash.style.background = 'rgba(220,235,255,1)';
        hud.flash.style.opacity = String(lightning * 0.3);
      } else if (hud.flash.style.opacity !== '0' && hud.flash.style.transition === 'none') {
        hud.flash.style.opacity = '0';
      }
      destruction.update(dt);
      applyCamera(dt);
      window.EF.hud.updateHud(hud, fighter1, fighter2, game.timer, game.phase);
      if (game.mode === 'training' && game.training && game.phase === 'fight') {
        window.EF.hud.showFrameData(hud, game.training.frameDataLine() + '  ·  Dummy: ' + game.training.mode + ' (T cycles)  ·  Inputs: ' + game.training.historyLine());
      }
      // Music intensity rises when either fighter is low on health.
      if (game.phase === 'fight') {
        audio.setMusicIntensity(Math.max(0, 1 - Math.min(fighter1.health, fighter2.health) / 40));
      }
      focusPoint.set((fighter1.x + fighter2.x) / 2, 1.4, 0);
      postfx.render(scene, camera, focusPoint);
    }

    function applyCamera(dt) {
      var mid = (fighter1.x + fighter2.x) / 2;
      var spread = Math.abs(fighter1.x - fighter2.x);
      var dist = 6.8 + Math.max(0, spread - 3) * 0.5;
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
      postfx.resize();
    });

    // A small snapshot for the automated playtest (tools/playtest.mjs).
    game.snapshot = function () {
      return {
        phase: game.phase, mode: game.mode, round: game.round,
        timer: Math.round(game.timer * 10) / 10,
        f1hp: fighter1.health, f2hp: fighter2.health,
        f1state: fighter1.state, f2state: fighter2.state,
        f1x: Math.round(fighter1.x * 100) / 100, f2x: Math.round(fighter2.x * 100) / 100,
        f1meter: Math.round(fighter1.meter), f2meter: Math.round(fighter2.meter),
        f1fighter: fighter1.def.id, f2fighter: fighter2.def.id,
        stage: stage.id, rain: Math.round(weather.rainLevel * 100) / 100,
        quality: postfx.getQuality(), postEnabled: postfx.enabled,
        combo1: window.EF.combo ? window.EF.combo.count(fighter1) : 0,
        combo2: window.EF.combo ? window.EF.combo.count(fighter2) : 0,
        bestCombo: game.bestCombo, frame: game.frame
      };
    };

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
