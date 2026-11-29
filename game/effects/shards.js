// shards.js — pecahan (tiruan), modul mandiri bisa dipakai ulang.
// Dependensi: hanya window.THREE (UMD). Bidang-bidang kecil yang
// terlempar dengan kecepatan acak + gravitasi, berputar, lalu hilang
// setelah 2 detik. Bukan simulasi pecahnya kaca — hanya serpihan yang
// bergerak parabola. Menempelkan glassShards ke window.NeonViceEffects.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.NeonViceEffects = root.NeonViceEffects || {};
    for (var k in api) { if (Object.prototype.hasOwnProperty.call(api, k)) root.NeonViceEffects[k] = api[k]; }
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function getTHREE() {
    if (typeof window !== 'undefined' && window.THREE) return window.THREE;
    if (typeof self !== 'undefined' && self.THREE) return self.THREE;
    if (typeof globalThis !== 'undefined' && globalThis.THREE) return globalThis.THREE;
    return null;
  }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // glassShards(scene, x, y, z) -> { group, update(dt) }
  function glassShards(scene, x, y, z) {
    var THREE = getTHREE();
    if (!THREE) throw new Error('glassShards: window.THREE belum dimuat');
    var group = new THREE.Group();
    var shards = [];
    var i;
    for (i = 0; i < 12; i++) {
      var s = rand(0.1, 0.3);
      var mat = new THREE.MeshBasicMaterial({
        color: 0xcfe8ff, transparent: true, opacity: 0.85,
        side: THREE.DoubleSide, depthWrite: false
      });
      var m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * rand(0.6, 1)), mat);
      m.position.set(x, y + rand(0, 0.3), z);
      var a = rand(0, Math.PI * 2);
      shards.push({
        mesh: m, life: 2,
        vx: Math.cos(a) * rand(1, 4), vy: rand(2, 5), vz: Math.sin(a) * rand(1, 4),
        rx: rand(-6, 6), rz: rand(-6, 6)
      });
      group.add(m);
    }
    scene.add(group);
    var removed = false;
    return {
      group: group,
      update: function (dt) {
        if (removed) return;
        var alive = 0;
        for (var k = 0; k < shards.length; k++) {
          var sh = shards[k];
          if (sh.life <= 0) continue;
          sh.life -= dt;
          if (sh.life <= 0) { sh.mesh.visible = false; continue; }
          alive++;
          sh.vy -= 12 * dt;
          sh.mesh.position.x += sh.vx * dt;
          sh.mesh.position.y += sh.vy * dt;
          sh.mesh.position.z += sh.vz * dt;
          if (sh.mesh.position.y < 0.05) { sh.mesh.position.y = 0.05; sh.vy = 0; sh.vx *= 0.7; sh.vz *= 0.7; }
          sh.mesh.rotation.x += sh.rx * dt;
          sh.mesh.rotation.z += sh.rz * dt;
          sh.mesh.material.opacity = 0.85 * (sh.life / 2);
        }
        if (alive === 0) {
          removed = true;
          scene.remove(group);
        }
      }
    };
  }

  return { glassShards: glassShards };
});
