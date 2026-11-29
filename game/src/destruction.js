// destruction.js — destruction and the fake-ragdoll K.O.: arena shards
// that burst out of a heavy hit or a K.O. (effects/shards.js: small
// planes on parabolic arcs, gone in 2 s — FAKE fracture), a crack decal
// on the floor under the fallen fighter, and a ragdoll-fake fall
// (effects/ragdoll.js: an eased-over pose — FAKE ragdoll, no joints).
// All visual; the fight rules never wait for them.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var NVE = window.NeonViceEffects || {};

  // createDestruction(scene) -> { burst(x,y,z), crack(x,z), ragdollFall(f,t), update(dt) }
  function createDestruction(scene) {
    var shards = []; // live shard groups from effects/shards.js
    var cracks = []; // crack decals on the floor
    var crackTex = null;

    function makeCrackTexture() {
      var c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      g.clearRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(20,12,20,0.9)';
      g.lineWidth = 5;
      // A star of jagged cracks from the centre.
      for (var a = 0; a < 7; a++) {
        var ang = (a / 7) * Math.PI * 2 + Math.random() * 0.5;
        var x = 128, y = 128;
        g.beginPath();
        g.moveTo(x, y);
        for (var s = 0; s < 4; s++) {
          x += Math.cos(ang) * (18 + Math.random() * 22);
          y += Math.sin(ang) * (18 + Math.random() * 22);
          ang += (Math.random() - 0.5) * 0.9;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      var tex = new THREE.CanvasTexture(c);
      return tex;
    }

    return {
      // Shards burst at a hit point (heavy / special / K.O.).
      burst: function (x, y, z) {
        if (!NVE.glassShards) return;
        shards.push(NVE.glassShards(scene, x, y, z));
        if (shards.length > 4) shards.shift();
      },
      // A crack decal on the floor where the loser fell.
      crack: function (x, z) {
        if (!crackTex) crackTex = makeCrackTexture();
        var mat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0.9, depthWrite: false });
        var m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), mat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.02, z);
        m.renderOrder = 3;
        scene.add(m);
        cracks.push(m);
        if (cracks.length > 2) { var old = cracks.shift(); scene.remove(old); }
      },
      clearCracks: function () {
        cracks.forEach(function (m) { scene.remove(m); });
        cracks.length = 0;
      },
      // Ragdoll-fake: ease the loser's mesh over (t 0..1). The real KO
      // pose in fighters.js stays as the end state; this is the fall.
      ragdollFall: function (fighterMesh, t) {
        if (NVE.ragdollFall) NVE.ragdollFall(fighterMesh, t);
      },
      update: function (dt) {
        shards.forEach(function (s) { if (s.update) s.update(dt); });
      }
    };
  }

  window.EF.destruction = { createDestruction: createDestruction };
})();
