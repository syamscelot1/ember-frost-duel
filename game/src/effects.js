// effects.js — hit sparks, screen shake, KO slow-motion, hitstop, and the
// glowing projectiles. All visual juice lives here so combat.js stays pure
// rules and the renderer stays a dumb painter of these effects.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  // A burst of glowing shards that flies out of a hit and fades fast.
  function createSparkPool(scene, maxBursts) {
    var bursts = [];
    for (var i = 0; i < maxBursts; i++) {
      var count = 26;
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      var mat = new THREE.PointsMaterial({ color: 0xffcc44, size: 0.22, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      var points = new THREE.Points(geo, mat);
      points.visible = false;
      scene.add(points);
      bursts.push({ points: points, vel: [], life: 0, maxLife: 0.4, color: 0xffcc44 });
    }
    var next = 0;
    return {
      spawn: function (x, y, z, color, big) {
        var b = bursts[next];
        next = (next + 1) % bursts.length;
        var pos = b.points.geometry.attributes.position;
        for (var i = 0; i < pos.count; i++) {
          // Pre-spread the burst so a frozen frame (screenshot staging)
          // already shows shards flying, not one dot at the impact point.
          var a = Math.random() * Math.PI * 2;
          var up = (Math.random() - 0.3) * 3;
          var sp = (big ? 5 : 3.2) * (0.5 + Math.random());
          var r0 = 0.12 + Math.random() * 0.4;
          pos.setXYZ(i, x + Math.cos(a) * r0, y + up * r0 * 0.4, z + Math.sin(a) * r0 * 0.6);
          b.vel[i] = [Math.cos(a) * sp, up, Math.sin(a) * sp * 0.6];
        }
        pos.needsUpdate = true;
        b.points.material.color.setHex(color);
        b.points.material.size = big ? 0.34 : 0.22;
        b.life = b.maxLife = big ? 0.55 : 0.38;
        b.points.visible = true;
      },
      update: function (dt) {
        bursts.forEach(function (b) {
          if (b.life <= 0) { b.points.visible = false; return; }
          b.life -= dt;
          var pos = b.points.geometry.attributes.position;
          for (var i = 0; i < pos.count; i++) {
            pos.setXYZ(i, pos.getX(i) + b.vel[i][0] * dt, pos.getY(i) + b.vel[i][1] * dt, pos.getZ(i) + b.vel[i][2] * dt);
            b.vel[i][1] -= 6 * dt;
          }
          pos.needsUpdate = true;
          b.points.material.opacity = Math.max(0, b.life / b.maxLife);
          if (b.life <= 0) b.points.visible = false;
        });
      }
    };
  }

  // A glowing orb + trail for a special projectile.
  function createProjectileVisual(scene, color) {
    var group = new THREE.Group();
    var core = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 14, 10),
      new THREE.MeshBasicMaterial({ color: color })
    );
    var halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 14, 10),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    var light = new THREE.PointLight(color, 2.2, 6, 2);
    group.add(core, halo, light);
    group.visible = false;
    scene.add(group);
    return {
      group: group, core: core, halo: halo,
      show: function (x, y) { group.position.set(x, y, 0); group.visible = true; },
      hide: function () { group.visible = false; },
      update: function (x, y, time) {
        group.position.set(x, y, 0);
        var s = 1 + Math.sin(time * 22) * 0.12;
        core.scale.set(s, s, s);
        halo.scale.set(2 - s + 0.9, 2 - s + 0.9, 2 - s + 0.9);
      }
    };
  }

  // Camera shake: a decaying random offset added to the camera each frame.
  function createShaker() {
    var trauma = 0;
    return {
      add: function (amount) { trauma = Math.min(1, trauma + amount); },
      update: function (dt) {
        trauma = Math.max(0, trauma - dt * 1.6);
        var s = trauma * trauma * 0.35;
        return { x: (Math.random() * 2 - 1) * s, y: (Math.random() * 2 - 1) * s };
      },
      get trauma() { return trauma; }
    };
  }

  // Hitstop: freeze the simulation for a few milliseconds on a clean hit.
  function createHitstop() {
    var until = 0;
    return {
      trigger: function (ms) { until = performance.now() + ms; },
      active: function () { return performance.now() < until; }
    };
  }

  window.EF.effects = {
    createSparkPool: createSparkPool,
    createProjectileVisual: createProjectileVisual,
    createShaker: createShaker,
    createHitstop: createHitstop
  };
})();
