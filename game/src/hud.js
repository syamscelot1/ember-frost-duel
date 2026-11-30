// hud.js — the DOM overlay: names, health bars, timer, round pips, meters,
// centre banners, the menu and the match-end screen. The 3D canvas shows
// the fight; this file makes it readable at a glance, even shrunk.
(function () {
  'use strict';
  window.EF = window.EF || {};

  function el(id) { return document.getElementById(id); }

  function buildHud() {
    return {
      p1Name: el('p1-name'), p2Name: el('p2-name'),
      p1Health: el('p1-health'), p2Health: el('p2-health'),
      p1Meter: el('p1-meter'), p2Meter: el('p2-meter'),
      p1Pips: el('p1-pips'), p2Pips: el('p2-pips'),
      timer: el('timer'), banner: el('banner'), bannerSub: el('banner-sub'),
      menu: el('menu'), matchEnd: el('match-end'), matchWinner: el('match-winner'),
      matchScore: el('match-score'), hint: el('hint'), flash: el('flash'),
      p1SpecialReady: el('p1-special'), p2SpecialReady: el('p2-special'),
      comboP1: el('combo-p1'), comboP2: el('combo-p2'),
      frameData: el('frame-data'), recordsLine: el('records-line')
    };
  }

  function setHealth(bar, hp) {
    bar.style.width = Math.max(0, Math.min(100, hp)) + '%';
    bar.classList.toggle('low', hp <= 25);
  }

  function renderPips(container, won, total) {
    var html = '';
    for (var i = 0; i < total; i++) html += '<span class="pip' + (i < won ? ' won' : '') + '"></span>';
    container.innerHTML = html;
  }

  // One call per frame from main.js: reflect the whole match state.
  function updateHud(h, f1, f2, timerSeconds, phase) {
    setHealth(h.p1Health, f1.health);
    setHealth(h.p2Health, f2.health);
    h.p1Meter.style.width = f1.meter + '%';
    h.p2Meter.style.width = f2.meter + '%';
    h.p1Meter.classList.toggle('ready', f1.meter >= 50);
    h.p2Meter.classList.toggle('ready', f2.meter >= 50);
    h.p1SpecialReady.classList.toggle('on', f1.meter >= 50 && f1.cooldown <= 0);
    h.p2SpecialReady.classList.toggle('on', f2.meter >= 50 && f2.cooldown <= 0);
    renderPips(h.p1Pips, f1.roundsWon, 2);
    renderPips(h.p2Pips, f2.roundsWon, 2);
    h.timer.textContent = Math.max(0, Math.ceil(timerSeconds));
    h.timer.classList.toggle('low', timerSeconds <= 10);
    h.hint.style.display = phase === 'fight' ? 'block' : 'none';
    // Combo counter: shows once a chain reaches 2 hits.
    if (window.EF.combo) {
      var c1 = window.EF.combo.count(f1), c2 = window.EF.combo.count(f2);
      if (h.comboP1) {
        h.comboP1.textContent = c1 >= 2 ? c1 + ' HITS!' : '';
        h.comboP1.classList.toggle('show', c1 >= 2);
      }
      if (h.comboP2) {
        h.comboP2.textContent = c2 >= 2 ? c2 + ' HITS!' : '';
        h.comboP2.classList.toggle('show', c2 >= 2);
      }
    }
  }

  // Training mode: live frame data for the last move + input history.
  function showFrameData(h, text) {
    if (h.frameData) { h.frameData.textContent = text || ''; h.frameData.style.display = text ? 'block' : 'none'; }
  }

  // Records line on the select screen (records.js summary).
  function showRecords(h, text) {
    if (h.recordsLine) h.recordsLine.textContent = text || '';
  }

  function showBanner(h, text, sub, color) {
    h.banner.textContent = text;
    h.bannerSub.textContent = sub || '';
    h.banner.style.color = color || '#fff';
    h.banner.parentElement.classList.add('show');
  }

  function hideBanner(h) { h.banner.parentElement.classList.remove('show'); }

  function showMenu(h, show) {
    h.menu.style.display = show ? 'flex' : 'none';
    // v2.1: the fight HUD (names / health / timer / meters) sits behind
    // the semi-transparent menu overlay — hide it while the menu is up,
    // or the title collides with the health bars at 720p.
    var topbar = document.getElementById('topbar');
    if (topbar) topbar.style.display = show ? 'none' : 'flex';
  }

  function showMatchEnd(h, show, winnerName, scoreText) {
    h.matchEnd.style.display = show ? 'flex' : 'none';
    if (show) {
      h.matchWinner.textContent = winnerName + ' WINS!';
      h.matchScore.textContent = scoreText;
    }
  }

  // A full-screen flash (white for KO, warm for a special) that fades fast.
  function flashScreen(h, color, opacity) {
    h.flash.style.background = color;
    h.flash.style.opacity = opacity;
    requestAnimationFrame(function () {
      h.flash.style.transition = 'opacity 450ms ease-out';
      h.flash.style.opacity = '0';
      setTimeout(function () { h.flash.style.transition = 'none'; }, 500);
    });
  }

  window.EF.hud = {
    buildHud: buildHud, updateHud: updateHud,
    showBanner: showBanner, hideBanner: hideBanner,
    showMenu: showMenu, showMatchEnd: showMatchEnd, flashScreen: flashScreen,
    showFrameData: showFrameData, showRecords: showRecords
  };
})();
