// input.js — keyboard (and mouse clicks on menu buttons) for two players.
// P1: A/D move, W jump, S block, F light, G heavy, H special.
// P2: arrows move/jump/block, J light, K heavy, L special.
// The module only reports which actions are held or were just pressed;
// combat.js decides what a press means in the current state.
(function () {
  'use strict';
  window.EF = window.EF || {};

  var held = {};       // code -> true while the key is down
  var pressed = {};    // code -> true until the next frame consumes it
  var anyKeyListeners = [];

  var P1 = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH', throw: 'KeyB' };
  var P2 = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'KeyJ', heavy: 'KeyK', special: 'KeyL', throw: 'KeyU' };

  function onKeyDown(e) {
    if (e.repeat) return;
    held[e.code] = true;
    pressed[e.code] = true;
    for (var i = 0; i < anyKeyListeners.length; i++) anyKeyListeners[i](e.code);
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space') e.preventDefault();
  }

  function onKeyUp(e) { held[e.code] = false; }

  function readPlayer(map) {
    return {
      left: !!held[map.left],
      right: !!held[map.right],
      jump: !!pressed[map.jump],
      block: !!held[map.block],
      light: !!pressed[map.light],
      heavy: !!pressed[map.heavy],
      special: !!pressed[map.special],
      throw: !!pressed[map.throw]
    };
  }

  var input = {
    P1: P1,
    P2: P2,
    attach: function () {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', function () { held = {}; pressed = {}; });
    },
    // Snapshot both players' inputs for this frame, then clear edge presses.
    poll: function () {
      var frame = { p1: readPlayer(P1), p2: readPlayer(P2) };
      pressed = {};
      return frame;
    },
    isHeld: function (code) { return !!held[code]; },
    wasPressed: function (code) { return !!pressed[code]; },
    onAnyKey: function (fn) { anyKeyListeners.push(fn); },
    // For automated play-tests: pretend a key was pressed this frame.
    injectPress: function (code) { held[code] = true; pressed[code] = true; },
    injectRelease: function (code) { held[code] = false; }
  };

  window.EF.input = input;
})();
