// stage.js — the floating stone arena: platform, braziers, floating
// rocks, gradient sky dome, ember and frost-mist particles, warm-key /
// cold-rim lighting. Built once per stage id ('dusk', 'storm').
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  function buildStage(scene, stageId) {
    var S = (CFG.stages && CFG.stages[stageId]) || CFG.stage;
    var id = (CFG.stages && CFG.stages[stageId]) ? stageId : 'dusk';
    var group = new THREE.Group();
    scene.add(group);

    // Sky dome: a big sphere with a vertical gradient shader (dusk orange
    // at the horizon fading to deep violet above). BackSide so we see inside.
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(S.skyTop) },
        bottom: { value: new THREE.Color(S.skyBottom) }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 bottom; void main(){ float h = normalize(vP).y * 0.5 + 0.5; gl_FragColor = vec4(mix(bottom, top, pow(h, 0.8)), 1.0); }'
    });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), skyMat);
    group.add(sky);

    // The arena: a thick stone disc with a raised rim and tile seams.
    // Storm Ridge stone is darker and glossier (wet floor, weather.js
    // lowers the roughness further while it rains).
    var stone = new THREE.MeshStandardMaterial({ color: S.platformColor || 0x3a2c38, roughness: id === 'storm' ? 0.55 : 0.95 });
    var stoneDark = new THREE.MeshStandardMaterial({ color: 0x3a2f3a, roughness: 1 });
    var platform = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 5.4, 1.1, 28), stone);
    platform.position.y = -0.55;
    platform.receiveShadow = true;
    platform.castShadow = false;
    group.add(platform);
    var rim = new THREE.Mesh(new THREE.TorusGeometry(6.35, 0.16, 10, 40), new THREE.MeshStandardMaterial({ color: 0x6a4a32, roughness: 0.8 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    rim.castShadow = true;
    group.add(rim);
    // Tile seams: thin dark rings and spokes on the platform top.
    for (var r = 0; r < 3; r++) {
      var ring = new THREE.Mesh(new THREE.TorusGeometry(2 + r * 1.4, 0.03, 6, 40), stoneDark);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.011;
      group.add(ring);
    }
    // Cracked underside: an inverted cone so the island floats visibly.
    var under = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3.4, 12), stoneDark);
    under.rotation.x = Math.PI;
    under.position.y = -2.7;
    group.add(under);

    // Braziers: four stone bowls with a fire glow at the arena corners.
    var braziers = [];
    var bowlMat = new THREE.MeshStandardMaterial({ color: 0x2e2626, roughness: 0.9, metalness: 0.3 });
    var fireMat = new THREE.MeshBasicMaterial({ color: 0xffa63d });
    [[-5.2, -1.6], [5.2, -1.6], [-5.6, 1.4], [5.6, 1.4]].forEach(function (pos) {
      var b = new THREE.Group();
      var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.1, 8), bowlMat);
      stem.position.y = 0.55; stem.castShadow = true;
      var bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.3, 10), bowlMat);
      bowl.position.y = 1.2; bowl.castShadow = true;
      var flame = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.7, 8), fireMat);
      flame.position.y = 1.6;
      var light = new THREE.PointLight(S.brazierColor, S.brazierIntensity, 9, 2);
      light.position.y = 1.7;
      b.add(stem, bowl, flame, light);
      b.position.set(pos[0], 0, pos[1]);
      group.add(b);
      braziers.push({ group: b, flame: flame, light: light, seed: Math.random() * 10 });
    });

    // Floating rocks drifting slowly around the island.
    var rocks = [];
    var rockMat = new THREE.MeshStandardMaterial({ color: 0x4a3a4e, roughness: 1 });
    for (var i = 0; i < 9; i++) {
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + Math.random() * 0.5, 0), rockMat);
      var ang = (i / 9) * Math.PI * 2;
      var rad = 9 + Math.random() * 6;
      rock.position.set(Math.cos(ang) * rad, -2 + Math.random() * 5, Math.sin(ang) * rad - 2);
      rock.castShadow = true;
      group.add(rock);
      rocks.push({ mesh: rock, speed: 0.1 + Math.random() * 0.25, y0: rock.position.y, phase: Math.random() * 10 });
    }

    // Distant pillars silhouetted against the sunset.
    for (var p = 0; p < 5; p++) {
      var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 7 + p * 1.3, 8), new THREE.MeshStandardMaterial({ color: 0x241a30, roughness: 1 }));
      pillar.position.set(-16 + p * 8, 1 + p * 0.4, -14 - (p % 2) * 3);
      group.add(pillar);
    }

    // Ambient particles: rising embers (warm, from the braziers) and cold
    // frost mist drifting across the floor. One Points cloud each.
    function makePoints(count, color, size) {
      var geo = new THREE.BufferGeometry();
      var pos = new Float32Array(count * 3);
      for (var i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 14;
        pos[i * 3 + 1] = Math.random() * 6;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      var material = new THREE.PointsMaterial({ color: color, size: size, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
      var points = new THREE.Points(geo, material);
      group.add(points);
      return points;
    }
    var embers = makePoints(120, 0xff8a2a, 0.09);
    var mist = makePoints(90, 0x9adfff, 0.16);
    mist.material.opacity = 0.35;

    // Lights: warm key (the low sun), cold rim from behind, soft ambient.
    // Added to the group (not the scene) so rebuilding the stage for a
    // different arena never leaves duplicate lights behind.
    var sun = new THREE.DirectionalLight(S.sunColor, S.sunIntensity);
    sun.position.set(6, 9, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -9; sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9; sun.shadow.camera.bottom = -9;
    sun.shadow.camera.far = 30;
    sun.shadow.bias = -0.002;
    group.add(sun);
    var rimLight = new THREE.DirectionalLight(S.rimColor, S.rimIntensity);
    rimLight.position.set(-7, 5, -8);
    group.add(rimLight);
    group.add(new THREE.AmbientLight(S.ambientColor, S.ambientIntensity));
    scene.fog = new THREE.Fog(S.fogColor, 18, 55);

    var stage = {
      id: id, group: group, braziers: braziers, rocks: rocks, embers: embers, mist: mist,
      platform: platform, platformMat: stone, sun: sun,
      // Per-frame life: brazier flames flicker, rocks drift, particles rise.
      update: function (time, dt) {
        braziers.forEach(function (b) {
          var f = 0.85 + Math.sin(time * 11 + b.seed) * 0.15 + Math.sin(time * 23 + b.seed * 2) * 0.08;
          b.flame.scale.set(f, 1 + (f - 0.85) * 1.4, f);
          b.light.intensity = S.brazierIntensity * f;
        });
        rocks.forEach(function (r) {
          r.mesh.rotation.y += r.speed * dt;
          r.mesh.rotation.x += r.speed * 0.4 * dt;
          r.mesh.position.y = r.y0 + Math.sin(time * 0.5 + r.phase) * 0.35;
        });
        var ep = embers.geometry.attributes.position;
        for (var i = 0; i < ep.count; i++) {
          var y = ep.getY(i) + dt * 0.55;
          if (y > 6) y = 0;
          ep.setY(i, y);
          ep.setX(i, ep.getX(i) + Math.sin(time * 2 + i) * dt * 0.12);
        }
        ep.needsUpdate = true;
        var mp = mist.geometry.attributes.position;
        for (var j = 0; j < mp.count; j++) {
          var x = mp.getX(j) + dt * 0.25;
          if (x > 7) x = -7;
          mp.setX(j, x);
        }
        mp.needsUpdate = true;
      }
    };
    return stage;
  }

  window.EF.stage = { buildStage: buildStage };
})();
