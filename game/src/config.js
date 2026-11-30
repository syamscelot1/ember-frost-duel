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
    // These are Ember's defaults; each fighter def may override any move
    // in its own `moves` table (see fighters.ember/frost/gale below).
    moves: {
      light:   { name: 'Ember Jab',   damage: 6,  reach: 1.15, startup: 5,  active: 4,  recovery: 9,  hitstun: 14, blockstun: 8,  pushback: 0.25, chip: 1 },
      heavy:   { name: 'Cinder Slam', damage: 13, reach: 1.8,  startup: 13, active: 5,  recovery: 24, hitstun: 22, blockstun: 14, pushback: 0.6,  chip: 2 },
      special: { name: 'Inferno Bolt', damage: 15, reach: 99, startup: 16, active: 2,  recovery: 30, hitstun: 26, blockstun: 16, pushback: 0.7, chip: 3, cooldownFrames: 150 },
      // v2.1 stretch — throw: point-blank, unblockable, small knockdown pop.
      throw:   { name: 'Ember Grab',  damage: 9,  reach: 0.85, startup: 10, active: 2,  recovery: 22, hitstun: 26, blockstun: 0,  pushback: 0.9, chip: 0 },
      // v2.1 stretch — jumping light: light pressed while airborne.
      airLight:{ name: 'Ember Air Jab', damage: 5, reach: 1.2,  startup: 5,  active: 4,  recovery: 8,  hitstun: 12, blockstun: 6,  pushback: 0.2, chip: 1 }
    },

    // Graphics default (Syams: VERY HIGH, glow ON), with an automatic
    // step-down when the measured frame rate stays low (postfx.js).
    quality: 'veryhigh',
    fpsFallback: true,

    // Feel: hitstop freezes both fighters briefly on a clean hit.
    hitstopLightMs: 70,
    hitstopHeavyMs: 120,
    hitstopSpecialMs: 160,
    // Input buffering (v2.1): an attack pressed this many frames before
    // the fighter can act is held and fires on the first actionable
    // frame, so inputs land when the player means them.
    inputBufferFrames: 10,
    koSlowmoScale: 0.22,
    koSlowmoMs: 1400,
    roundEndPauseMs: 2100,
    matchEndDelayMs: 1600,

    // Fighter silhouettes: Ember is a wide, heavy brawler; Frost is tall
    // and slim; Gale is light and fast. Different heights, widths, speeds
    // and colours on purpose — readable at a glance, even shrunk.
    fighters: {
      ember: {
        id: 'ember', name: 'EMBER FIST', shortName: 'EMBER',
        title: 'The Brawler of the Burning Gate',
        primary: 0xff5a1f, secondary: 0xffc233, skin: 0xc98a5a,
        cloth: 0x7a1e0e, glow: 0xff7a00, height: 2.05, width: 1.05,
        walkSpeedMul: 0.95, damageMul: 1.1, intro: 'Fire answers fire.',
        specialName: 'Inferno Bolt'
      },
      frost: {
        id: 'frost', name: 'FROST VEIL', shortName: 'FROST',
        title: 'The Duelist of the Frozen Veil',
        primary: 0x35d3ff, secondary: 0xe8fbff, skin: 0xe8d8c8,
        cloth: 0x0e3a5a, glow: 0x66e0ff, height: 2.3, width: 0.8,
        walkSpeedMul: 1.1, damageMul: 0.95, intro: 'Cold cuts deeper.',
        specialName: 'Frost Bolt',
        moves: {
          light:   { name: 'Frost Jab',   damage: 5,  reach: 1.3,  startup: 6,  active: 4,  recovery: 10, hitstun: 13, blockstun: 8,  pushback: 0.22, chip: 1 },
          heavy:   { name: 'Glacier Cut', damage: 12, reach: 1.95, startup: 15, active: 5,  recovery: 26, hitstun: 22, blockstun: 14, pushback: 0.6,  chip: 2 },
          special: { name: 'Frost Bolt',  damage: 14, reach: 99,   startup: 18, active: 2,  recovery: 32, hitstun: 26, blockstun: 16, pushback: 0.7,  chip: 3, cooldownFrames: 160 },
          throw:   { name: 'Frost Grab',  damage: 8,  reach: 0.85, startup: 8,  active: 2,  recovery: 20, hitstun: 24, blockstun: 0,  pushback: 0.8, chip: 0 },
          airLight:{ name: 'Frost Air Jab', damage: 5, reach: 1.25, startup: 5, active: 4, recovery: 8, hitstun: 12, blockstun: 6, pushback: 0.2, chip: 1 }
        }
      },
      gale: {
        id: 'gale', name: 'GALE TALON', shortName: 'GALE',
        title: 'The Storm-Rider of the High Ridge',
        primary: 0x2fd673, secondary: 0xd8ffd8, skin: 0xd8b08a,
        cloth: 0x0e4a2a, glow: 0x4dff88, height: 2.15, width: 0.85,
        walkSpeedMul: 1.28, damageMul: 0.9, intro: 'The wind answers no one.',
        specialName: 'Cyclone Burst',
        moves: {
          light:   { name: 'Gale Jab',      damage: 5,  reach: 1.0,  startup: 4,  active: 3,  recovery: 7,  hitstun: 12, blockstun: 7,  pushback: 0.2,  chip: 1 },
          heavy:   { name: 'Talon Dive',    damage: 11, reach: 2.05, startup: 11, active: 5,  recovery: 20, hitstun: 20, blockstun: 12, pushback: 0.55, chip: 2 },
          special: { name: 'Cyclone Burst', damage: 13, reach: 99,   startup: 14, active: 2,  recovery: 26, hitstun: 24, blockstun: 14, pushback: 0.6,  chip: 3, cooldownFrames: 130 },
          throw:   { name: 'Gale Grab',     damage: 7,  reach: 0.8,  startup: 6,  active: 2,  recovery: 16, hitstun: 22, blockstun: 0,  pushback: 0.7, chip: 0 },
          airLight:{ name: 'Gale Air Jab',  damage: 4,  reach: 1.1,  startup: 4,  active: 4,  recovery: 7,  hitstun: 12, blockstun: 6,  pushback: 0.2, chip: 1 }
        }
      }
    },

    // CPU AI difficulty: reaction frames, aggression, block and special
    // tendencies, and a speed multiplier (ai.js reads these).
    ai: {
      rookie:  { label: 'ROOKIE',  reaction: 24, aggression: 0.35, blockChance: 0.25, specialChance: 0.2,  speedMul: 0.8,  throwChance: 0.15, jumpInChance: 0.03 },
      fighter: { label: 'FIGHTER', reaction: 14, aggression: 0.55, blockChance: 0.45, specialChance: 0.45, speedMul: 1.0,  throwChance: 0.3,  jumpInChance: 0.06 },
      master:  { label: 'MASTER',  reaction: 8,  aggression: 0.75, blockChance: 0.65, specialChance: 0.7,  speedMul: 1.15, throwChance: 0.5,  jumpInChance: 0.12 }
    },

    // Combo rules (combo.js): scaling per consecutive hit, launch on a
    // heavy counter, one juggle hit while the foe is airborne.
    combo: {
      windowFrames: 75,      // a hit still counts as combo if it lands within this long after the last
      scalePerHit: 0.08,     // each consecutive hit deals 8% less (floor at minScale)
      minScale: 0.5,
      launchVy: 8.5          // upward speed of a launched foe
    },

    // Stage dressing: a floating stone arena at dusk (CFG.stage kept as
    // the dusk alias). Storm Ridge is the same island in a storm: heavy
    // rain, fake lightning, a wet glossy floor (stage.js + weather.js).
    stage: {
      skyTop: 0x12082a, skyBottom: 0xe05e1a, fogColor: 0x1e1030,
      sunColor: 0xffb36b, sunIntensity: 1.25,
      rimColor: 0x66ccff, rimIntensity: 1.1,
      ambientColor: 0x604a7a, ambientIntensity: 0.45,
      brazierColor: 0xff8a2a, brazierIntensity: 1.4
    },
    stages: {
      dusk: {
        id: 'dusk', name: 'DUSK ARENA', title: 'The floating stone arena at dusk',
        skyTop: 0x12082a, skyBottom: 0xe05e1a, fogColor: 0x1e1030,
        sunColor: 0xffb36b, sunIntensity: 1.25,
        rimColor: 0x66ccff, rimIntensity: 1.1,
        ambientColor: 0x604a7a, ambientIntensity: 0.45,
        brazierColor: 0xff8a2a, brazierIntensity: 1.4,
        rain: 0, lightning: false, wet: 0, platformColor: 0x3a2c38
      },
      storm: {
        id: 'storm', name: 'STORM RIDGE', title: 'The ridge arena in a thunderstorm',
        skyTop: 0x04050c, skyBottom: 0x2a3550, fogColor: 0x0a101d,
        sunColor: 0x9ab8ff, sunIntensity: 0.55,
        rimColor: 0xbfe8ff, rimIntensity: 1.5,
        ambientColor: 0x2c3852, ambientIntensity: 0.5,
        brazierColor: 0xff8a2a, brazierIntensity: 1.8,
        rain: 0.9, lightning: true, wet: 1, platformColor: 0x232830
      }
    }
  };

  window.EF.config = CFG;
})();
