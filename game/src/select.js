// select.js — the character / stage / mode select screen and the VS
// splash before a match. The screen itself is DOM (cards in index.html);
// this module owns the selection state, click + keyboard wiring, the 3D
// preview swap (via main.js callbacks) and the VS overlay. Modes: 1P vs
// CPU, 2P versus, Arcade ladder, Training.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  var FIGHTERS = ['ember', 'frost', 'gale'];
  var STAGES = ['dusk', 'storm'];
  var MODES = ['1p', '2p', 'arcade', 'training'];
  var DIFFS = ['rookie', 'fighter', 'master'];

  function el(id) { return document.getElementById(id); }
  function els(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  // createSelect(callbacks) -> { selection, show(), hide(), showVs(), hideVs() }
  // callbacks: onFighters(p1Id, p2Id) — swap the 3D preview fighters;
  //   onStage(stageId) — rebuild the stage; onStart(selection) — begin.
  function createSelect(cb) {
    var selection = {
      mode: '1p', difficulty: 'fighter',
      p1: 'ember', p2: 'frost', stage: 'dusk'
    };

    function mark(sel, attr, value) {
      els(sel).forEach(function (n) {
        n.classList.toggle('selected', n.getAttribute(attr) === value);
      });
    }

    function refresh() {
      mark('.mode-btn', 'data-mode', selection.mode);
      mark('.diff-btn', 'data-diff', selection.difficulty);
      mark('.fighter-card[data-slot="p1"]', 'data-fighter', selection.p1);
      mark('.fighter-card[data-slot="p2"]', 'data-fighter', selection.p2);
      mark('.stage-card', 'data-stage', selection.stage);
      var diffRow = el('difficulty-row');
      if (diffRow) diffRow.style.display = (selection.mode === '1p' || selection.mode === 'arcade') ? 'flex' : 'none';
      var p2Row = el('p2-row');
      if (p2Row) p2Row.style.display = selection.mode === 'arcade' ? 'none' : 'flex';
      var p2Label = el('p2-label');
      if (p2Label) p2Label.textContent = selection.mode === '1p' ? 'CPU — CHOOSE OPPONENT' : 'PLAYER 2 — CHOOSE FIGHTER';
      var fightBtn = el('start-btn');
      if (fightBtn) {
        fightBtn.textContent = selection.mode === 'arcade' ? '▶  START ARCADE LADDER'
          : selection.mode === 'training' ? '▶  START TRAINING'
          : '▶  START FIGHT';
      }
    }

    function setMode(m) {
      if (MODES.indexOf(m) < 0) return;
      selection.mode = m;
      if (m === 'arcade') selection.p2 = 'frost'; // ladder picks its own foes
      refresh();
    }
    function setDiff(d) { if (DIFFS.indexOf(d) >= 0) { selection.difficulty = d; refresh(); } }
    function setFighter(slot, id) {
      if (FIGHTERS.indexOf(id) < 0) return;
      selection[slot] = id;
      refresh();
      if (cb.onFighters) cb.onFighters(selection.p1, selection.p2);
    }
    function setStage(id) {
      if (STAGES.indexOf(id) < 0) return;
      selection.stage = id;
      refresh();
      if (cb.onStage) cb.onStage(id);
    }

    function wire() {
      els('.mode-btn').forEach(function (b) {
        b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
      });
      els('.diff-btn').forEach(function (b) {
        b.addEventListener('click', function () { setDiff(b.getAttribute('data-diff')); });
      });
      els('.fighter-card').forEach(function (c) {
        c.addEventListener('click', function () {
          setFighter(c.getAttribute('data-slot'), c.getAttribute('data-fighter'));
        });
      });
      els('.stage-card').forEach(function (c) {
        c.addEventListener('click', function () { setStage(c.getAttribute('data-stage')); });
      });
      var fightBtn = el('start-btn');
      if (fightBtn) fightBtn.addEventListener('click', function () { if (cb.onStart) cb.onStart(selection); });
    }

    // Keyboard: 1/2/3 pick the P1 fighter, Q/W/E the P2 fighter (or the
    // CPU foe in 1P), Z/X the stage, M cycles mode, D cycles difficulty,
    // Enter starts. Only live while the select screen is showing.
    function onKey(code, visible) {
      if (!visible()) return false;
      var i;
      if (code === 'Digit1') { setFighter('p1', 'ember'); return true; }
      if (code === 'Digit2') { setFighter('p1', 'frost'); return true; }
      if (code === 'Digit3') { setFighter('p1', 'gale'); return true; }
      if (code === 'KeyQ') { setFighter('p2', 'ember'); return true; }
      if (code === 'KeyW') { setFighter('p2', 'frost'); return true; }
      if (code === 'KeyE') { setFighter('p2', 'gale'); return true; }
      if (code === 'KeyZ') { setStage('dusk'); return true; }
      if (code === 'KeyX') { setStage('storm'); return true; }
      if (code === 'KeyM') {
        i = MODES.indexOf(selection.mode);
        setMode(MODES[(i + 1) % MODES.length]);
        return true;
      }
      if (code === 'KeyD') {
        i = DIFFS.indexOf(selection.difficulty);
        setDiff(DIFFS[(i + 1) % DIFFS.length]);
        return true;
      }
      return false;
    }

    function showVs(p1def, p2def, stageName) {
      var vs = el('vs-screen');
      if (!vs) return;
      el('vs-p1').textContent = p1def.name;
      el('vs-p1').style.color = '#' + p1def.primary.toString(16).padStart(6, '0');
      el('vs-p2').textContent = p2def.name;
      el('vs-p2').style.color = '#' + p2def.primary.toString(16).padStart(6, '0');
      el('vs-stage').textContent = '— ' + stageName + ' —';
      el('vs-sub').textContent = p1def.intro + '  ·  ' + p2def.intro;
      vs.style.display = 'flex';
    }
    function hideVs() { var vs = el('vs-screen'); if (vs) vs.style.display = 'none'; }

    wire();
    refresh();
    return {
      selection: selection,
      setMode: setMode, setDiff: setDiff, setFighter: setFighter, setStage: setStage,
      refresh: refresh, onKey: onKey, showVs: showVs, hideVs: hideVs
    };
  }

  window.EF.select = { createSelect: createSelect, FIGHTERS: FIGHTERS, STAGES: STAGES, MODES: MODES, DIFFS: DIFFS };
})();
