// config.js — every tunable number for EMBER FIST vs FROST VEIL in one place.
// Nothing here knows about Three.js or the DOM: combat.js, fighters.js and
// stage.js read these values, so a balance change is a one-line edit here.
(function () {
  'use strict';
  window.EF = window.EF || {};

  var CFG = {
    // Arena: fighters move on the X axis, z stays 0, ground at y = 0.
    arenaHalfWidth: 4.6,
    groundY: 0,
    gravity: -30,
    jumpSpeed: 11,
    walkSpeed: 3.4,

    // A round lasts 60 seconds; first to 2 round wins takes the match.
    roundSeconds: 60,
    roundsToWin: 2,

    // Health and meter.
    maxHealth: 100,
    maxMeter: 100,
    meterOnHit: 14,
    meterOnBlock: 6,
    meterOnBeingHit: 8,
    specialMeterCost: 50,

    // Move table: reach in world units, damage in HP, frames at 60 fps.
    // Light is fast and short; heavy is slow, long and hard; special is a
    // projectile with a big dramatic payoff and a long cooldown.
    moves: {
      light:   { name: 'Ember Jab',   damage: 6,  reach: 1.15, startup: 5,  active: 4,  recovery: 9,  hitstun: 14, blockstun: 8,  pushback: 0.25, chip: 1 },
      heavy:   { name: 'Cinder Slam', damage: 13, reach: 1.8,  startup: 13, active: 5,  recovery: 24, hitstun: 22, blockstun: 14, pushback: 0.6,  chip: 2 },
      special: { name: 'Inferno Bolt', damage: 15, reach: 99, startup: 16, active: 2,  recovery: 30, hitstun: 26, blockstun: 16, pushback: 0.7, chip: 3, cooldownFrames: 150 }
    },

    // Feel: hitstop freezes both fighters briefly on a clean hit.
    hitstopLightMs: 70,
    hitstopHeavyMs: 120,
    hitstopSpecialMs: 160,
    koSlowmoScale: 0.22,
    koSlowmoMs: 1400,
    roundEndPauseMs: 2100,
    matchEndDelayMs: 1600,

    // Fighter silhouettes: Ember is a wide, heavy brawler; Frost is tall
    // and slim. Different heights, widths and colours on purpose.
    fighters: {
      ember: {
        id: 'ember', name: 'EMBER FIST', shortName: 'EMBER',
        title: 'The Brawler of the Burning Gate',
        primary: 0xff5a1f, secondary: 0xffc233, skin: 0xc98a5a,
        cloth: 0x7a1e0e, glow: 0xff7a00, height: 2.05, width: 1.05,
        walkSpeedMul: 0.95, damageMul: 1.1, intro: 'Fire answers fire.'
      },
      frost: {
        id: 'frost', name: 'FROST VEIL', shortName: 'FROST',
        title: 'The Duelist of the Frozen Veil',
        primary: 0x35d3ff, secondary: 0xe8fbff, skin: 0xe8d8c8,
        cloth: 0x0e3a5a, glow: 0x66e0ff, height: 2.3, width: 0.8,
        walkSpeedMul: 1.1, damageMul: 0.95, intro: 'Cold cuts deeper.'
      }
    },

    // Stage dressing: a floating stone arena at dusk.
    stage: {
      skyTop: 0x12082a, skyBottom: 0xe05e1a, fogColor: 0x1e1030,
      sunColor: 0xffb36b, sunIntensity: 1.25,
      rimColor: 0x66ccff, rimIntensity: 1.1,
      ambientColor: 0x604a7a, ambientIntensity: 0.45,
      brazierColor: 0xff8a2a, brazierIntensity: 1.4
    }
  };

  window.EF.config = CFG;
})();
