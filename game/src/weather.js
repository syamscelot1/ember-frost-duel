// weather.js — weather and atmosphere on top of the stage: rain streaks,
// god-ray cones under the braziers, wet-floor reflections and lightning.
// Rain and god rays are FAKE (Points streaks, additive cones); the wet
// floor is a REAL material change (platform roughness drops while it
// rains). Bound to the stage: Dusk Arena stays dry, Storm Ridge rains.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  // createWeather(scene, stage) -> { update(dt, time), setStage(stage),
  //   flashLightning(), rainLevel, lightning() }
  function createWeather(scene, stage) {
    var NVE = window.NeonViceEffects || {};
    var rain = null, rays = null, wet = null;
    var level = 0;          // 0..1 rain intensity, eased toward target
    var target = 0;
    var flash = 0;          // lightning flash 0..1, decays fast
    var nextBoltAt = 4 + Math.random() * 4;
    var boltTimer = 0;
    var boltLight = null;

    if (NVE.createRain) rain = NVE.createRain(scene, 900);
    if (NVE.createGodRays) {
      // Short cones under the braziers only: tall cones washed the whole
      // arena pale in the first screenshots. No centre sun cone.
      rays = NVE.createGodRays(scene, [
        { x: -5.2, y: 4.2, z: -1.6 }, { x: 5.2, y: 4.2, z: -1.6 },
        { x: -5.6, y: 4.2, z: 1.4 }, { x: 5.6, y: 4.2, z: 1.4 }
      ]);
    }
    if (NVE.createWetStreaks) {
      wet = NVE.createWetStreaks(scene);
      // Streaks under the braziers and the fighters' glow, on the floor.
      wet.addStreak(-5.2, -1.6, 1.6, 3.2, 0xff8a2a);
      wet.addStreak(5.2, -1.6, 1.6, 3.2, 0xff8a2a);
      wet.addStreak(-5.6, 1.4, 1.6, 3.2, 0xff8a2a);
      wet.addStreak(5.6, 1.4, 1.6, 3.2, 0xff8a2a);
      wet.addStreak(0, 0, 3.5, 1.2, 0x9ab8ff);
      wet.setWet(0);
    }
    boltLight = new THREE.DirectionalLight(0xd8e8ff, 0);
    boltLight.position.set(-6, 12, 4);
    scene.add(boltLight);

    var current = null; // stage object the weather is bound to
    var dryRoughness = 0.95;

    function applyStage(st) {
      current = st || null;
      var S = st && CFG.stages ? CFG.stages[st.id] : null;
      target = S ? S.rain : 0;
      if (st && st.platformMat) {
        dryRoughness = st.id === 'storm' ? 0.55 : 0.95;
        st.platformMat.roughness = dryRoughness;
      }
      if (wet) wet.setWet(S ? S.wet : 0);
      if (rays) rays.setIntensity(st && st.id === 'storm' ? 0.9 : 0.6);
      nextBoltAt = 2 + Math.random() * 5;
    }

    function flashLightning() {
      flash = 1;
      boltLight.intensity = 3.2;
    }

    return {
      get rainLevel() { return level; },
      setStage: applyStage,
      flashLightning: flashLightning,
      // Jump the rain to a level at once (staged screenshots freeze the
      // simulation, so the usual easing never runs there).
      forceRain: function (v) { level = Math.max(0, Math.min(1, v)); target = level; },
      update: function (dt, time) {
        // Ease rain toward the stage target.
        level += (target - level) * Math.min(1, dt * 1.5);
        if (rain) rain.update(dt, level);
        if (rays) rays.update(dt);
        // Wet floor: roughness drops as rain soaks in (real material
        // change), streaks already set by applyStage.
        if (current && current.platformMat && current.id === 'storm') {
          current.platformMat.roughness = dryRoughness - level * 0.35;
        }
        // Lightning: random bolts on Storm Ridge only; the flash decays
        // in a few frames, with a double-strike flicker. Returns the
        // current flash level (0..1) so main.js can flash the DOM too.
        boltTimer += dt;
        if (current && current.id === 'storm' && boltTimer > nextBoltAt) {
          boltTimer = 0;
          nextBoltAt = 3 + Math.random() * 7;
          flashLightning();
        }
        if (flash > 0) {
          flash = Math.max(0, flash - dt * 6);
          boltLight.intensity = 3.2 * flash * (0.6 + 0.4 * Math.sin(time * 40));
          if (flash === 0) boltLight.intensity = 0;
        }
        return flash;
      }
    };
  }

  window.EF.weather = { createWeather: createWeather };
})();
