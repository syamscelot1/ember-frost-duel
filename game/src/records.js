// records.js — local meta-progression: wins, best combo, fastest KO and
// matches played, kept in localStorage (try/catch: private mode or a
// blocked store simply means no records). Shown on the menu and on the
// match-end screen. Nothing leaves the browser.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var KEY = 'ember-frost-veil-records-v2';

  function blank() {
    return { matches: 0, wins1p: 0, wins2p: 0, bestCombo: 0, fastestKoMs: 0, arcadeBest: 0 };
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return blank();
      var r = JSON.parse(raw);
      var b = blank();
      for (var k in b) if (typeof r[k] === 'number') b[k] = r[k];
      return b;
    } catch (e) { return blank(); }
  }

  function save(rec) {
    try { window.localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) { /* no store: records just do not persist */ }
  }

  // A match finished: winnerName is the fighter def name, mode is
  // '1p' | '2p' | 'arcade' | 'training', playerWon says the human (P1)
  // won the match, bestCombo the match's best chain, koMs the
  // milliseconds from FIGHT! to the final K.O. (0 when the match ended
  // on time). Arcade also records the ladder round reached.
  function recordMatch(rec, mode, playerWon, bestCombo, koMs, arcadeRound) {
    rec.matches += 1;
    if (playerWon) {
      if (mode === '1p') rec.wins1p += 1;
      else if (mode === '2p') rec.wins2p += 1;
    }
    if (bestCombo > rec.bestCombo) rec.bestCombo = bestCombo;
    if (koMs > 0 && (rec.fastestKoMs === 0 || koMs < rec.fastestKoMs)) rec.fastestKoMs = koMs;
    if (mode === 'arcade' && arcadeRound > rec.arcadeBest) rec.arcadeBest = arcadeRound;
    save(rec);
    return rec;
  }

  function summaryLine(rec) {
    var ko = rec.fastestKoMs ? (rec.fastestKoMs / 1000).toFixed(1) + 's fastest K.O.' : 'no K.O. yet';
    return 'Matches ' + rec.matches + ' · 1P wins ' + rec.wins1p + ' · 2P wins ' + rec.wins2p +
      ' · Best combo ' + rec.bestCombo + ' hits · ' + ko +
      (rec.arcadeBest ? ' · Arcade best round ' + rec.arcadeBest : '');
  }

  window.EF.records = { load: load, save: save, recordMatch: recordMatch, summaryLine: summaryLine, blank: blank };
})();
