// fighters.js — builds the fighters from Three.js primitives and drives
// their procedural animation (idle, walk, attacks, block, hit, KO, win).
// No model files: every body part is a box, sphere or cylinder, posed
// each frame from the fighter's combat state.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  function mat(color, opts) {
    var o = opts || {};
    return new THREE.MeshStandardMaterial({
      color: color, roughness: o.roughness == null ? 0.7 : o.roughness,
      metalness: o.metalness || 0, emissive: o.emissive || 0x000000,
      emissiveIntensity: o.emissiveIntensity || 1, transparent: !!o.transparent,
      opacity: o.opacity == null ? 1 : o.opacity
    });
  }

  function part(geo, material, x, y, z) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    return m;
  }

  // Ember Fist: wide torso, heavy shoulders, burning fists, a flame crest.
  function buildEmber(def) {
    var g = new THREE.Group();
    var skin = mat(def.skin, { roughness: 0.6 });
    var cloth = mat(def.cloth, { roughness: 0.9 });
    var glow = mat(def.primary, { emissive: def.glow, emissiveIntensity: 1.6, roughness: 0.4 });
    var trim = mat(def.secondary, { emissive: def.secondary, emissiveIntensity: 0.7, roughness: 0.4 });

    var torso = part(new THREE.BoxGeometry(0.95, 0.85, 0.55), cloth, 0, 1.28, 0);
    var chest = part(new THREE.BoxGeometry(0.8, 0.4, 0.6), mat(0x8a2a12, { roughness: 0.8 }), 0, 1.45, 0);
    var belt = part(new THREE.BoxGeometry(0.9, 0.14, 0.58), trim, 0, 0.88, 0);
    var head = part(new THREE.SphereGeometry(0.3, 20, 16), skin, 0, 1.98, 0);
    head.scale.set(1, 1.08, 0.95);
    var brow = part(new THREE.BoxGeometry(0.42, 0.08, 0.1), mat(0x2a0e06, { roughness: 0.9 }), 0, 2.06, 0.26);
    var eyeL = part(new THREE.SphereGeometry(0.045, 8, 8), mat(0xffffff, { emissive: 0xffcc66, emissiveIntensity: 1.2 }), -0.11, 2.0, 0.27);
    var eyeR = part(new THREE.SphereGeometry(0.045, 8, 8), mat(0xffffff, { emissive: 0xffcc66, emissiveIntensity: 1.2 }), 0.11, 2.0, 0.27);
    // Flame crest: three stacked cones on the head.
    var crest = new THREE.Group();
    for (var i = 0; i < 3; i++) {
      var flame = part(new THREE.ConeGeometry(0.13 - i * 0.03, 0.34, 8), i === 1 ? trim : glow, -0.16 + i * 0.16, 2.32, 0);
      crest.add(flame);
    }
    // Arms: shoulder pads, upper arm, forearm, burning fist.
    function arm(side) {
      var a = new THREE.Group();
      a.position.set(0.58 * side, 1.62, 0);
      var pad = part(new THREE.SphereGeometry(0.24, 12, 10), glow, 0, 0, 0);
      pad.scale.set(1, 0.8, 1);
      var upper = part(new THREE.CylinderGeometry(0.13, 0.11, 0.5, 10), skin, 0, -0.32, 0);
      var elbow = new THREE.Group();
      elbow.position.set(0, -0.58, 0);
      var fore = part(new THREE.CylinderGeometry(0.11, 0.12, 0.46, 10), skin, 0, -0.22, 0);
      var fist = part(new THREE.SphereGeometry(0.2, 12, 10), glow, 0, -0.5, 0);
      fist.scale.set(1, 1.15, 1);
      elbow.add(fore); elbow.add(fist);
      a.add(pad); a.add(upper); a.add(elbow);
      a.userData.elbow = elbow; a.userData.fist = fist;
      return a;
    }
    // Legs: thick thighs and shins, wrapped boots.
    function leg(side) {
      var l = new THREE.Group();
      l.position.set(0.26 * side, 0.85, 0);
      var thigh = part(new THREE.CylinderGeometry(0.17, 0.14, 0.5, 10), cloth, 0, -0.24, 0);
      var knee = new THREE.Group();
      knee.position.set(0, -0.5, 0);
      var shin = part(new THREE.CylinderGeometry(0.13, 0.11, 0.45, 10), skin, 0, -0.2, 0);
      var boot = part(new THREE.BoxGeometry(0.24, 0.14, 0.42), mat(0x2a0e06, { roughness: 0.85 }), 0, -0.42, 0.06);
      knee.add(shin); knee.add(boot);
      l.add(thigh); l.add(knee);
      l.userData.knee = knee;
      return l;
    }
    var armL = arm(-1), armR = arm(1);
    var legL = leg(-1), legR = leg(1);
    g.add(torso, chest, belt, head, brow, eyeL, eyeR, crest, armL, armR, legL, legR);
    g.userData = { torso: torso, head: head, crest: crest, armL: armL, armR: armR, legL: legL, legR: legR, fistR: armR.userData.fist, fistL: armL.userData.fist };
    return g;
  }

  // Frost Veil: tall and slim, pale cloth, a flowing ice veil and a shard crown.
  function buildFrost(def) {
    var g = new THREE.Group();
    var skin = mat(def.skin, { roughness: 0.55 });
    var cloth = mat(def.cloth, { roughness: 0.75 });
    var glow = mat(def.primary, { emissive: def.glow, emissiveIntensity: 1.5, roughness: 0.3 });
    var ice = mat(0xbfefff, { emissive: 0x66ccff, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 });

    var torso = part(new THREE.CylinderGeometry(0.26, 0.38, 0.95, 12), cloth, 0, 1.35, 0);
    var sash = part(new THREE.TorusGeometry(0.36, 0.05, 8, 16), glow, 0, 1.05, 0);
    sash.rotation.x = Math.PI / 2;
    var head = part(new THREE.SphereGeometry(0.27, 20, 16), skin, 0, 2.12, 0);
    head.scale.set(0.95, 1.1, 0.95);
    // Shard crown: five ice spikes fanning from the forehead.
    var crown = new THREE.Group();
    for (var i = 0; i < 5; i++) {
      var shard = part(new THREE.ConeGeometry(0.05, 0.3 + (i === 2 ? 0.12 : 0), 6), ice, -0.16 + i * 0.08, 2.38, 0);
      shard.rotation.z = (-2 + i) * 0.18;
      crown.add(shard);
    }
    var eyeL = part(new THREE.SphereGeometry(0.04, 8, 8), mat(0xffffff, { emissive: 0x66e0ff, emissiveIntensity: 1.6 }), -0.1, 2.14, 0.24);
    var eyeR = part(new THREE.SphereGeometry(0.04, 8, 8), mat(0xffffff, { emissive: 0x66e0ff, emissiveIntensity: 1.6 }), 0.1, 2.14, 0.24);
    // The veil: a translucent plane hanging from the head down the back.
    var veil = part(new THREE.PlaneGeometry(0.7, 1.5, 1, 6), mat(0xd8f4ff, { transparent: true, opacity: 0.45, roughness: 0.3, emissive: 0x3399cc, emissiveIntensity: 0.4 }), 0, 1.5, -0.22);
    veil.castShadow = false;
    function arm(side) {
      var a = new THREE.Group();
      a.position.set(0.34 * side, 1.72, 0);
      var sleeve = part(new THREE.CylinderGeometry(0.1, 0.13, 0.55, 10), cloth, 0, -0.24, 0);
      var elbow = new THREE.Group();
      elbow.position.set(0, -0.5, 0);
      var fore = part(new THREE.CylinderGeometry(0.07, 0.08, 0.5, 10), skin, 0, -0.22, 0);
      var hand = part(new THREE.SphereGeometry(0.11, 10, 8), ice, 0, -0.5, 0);
      elbow.add(fore); elbow.add(hand);
      a.add(sleeve); a.add(elbow);
      a.userData.elbow = elbow; a.userData.fist = hand;
      return a;
    }
    function leg(side) {
      var l = new THREE.Group();
      l.position.set(0.17 * side, 0.92, 0);
      var thigh = part(new THREE.CylinderGeometry(0.11, 0.09, 0.55, 10), cloth, 0, -0.26, 0);
      var knee = new THREE.Group();
      knee.position.set(0, -0.54, 0);
      var shin = part(new THREE.CylinderGeometry(0.08, 0.07, 0.5, 10), mat(0xd8e8f0, { roughness: 0.6 }), 0, -0.22, 0);
      var boot = part(new THREE.BoxGeometry(0.16, 0.1, 0.3), ice, 0, -0.46, 0.05);
      knee.add(shin); knee.add(boot);
      l.add(thigh); l.add(knee);
      l.userData.knee = knee;
      return l;
    }
    var armL = arm(-1), armR = arm(1);
    var legL = leg(-1), legR = leg(1);
    g.add(torso, sash, head, crown, eyeL, eyeR, veil, armL, armR, legL, legR);
    g.userData = { torso: torso, head: head, crest: crown, armL: armL, armR: armR, legL: legL, legR: legR, fistR: armR.userData.fist, fistL: armL.userData.fist, veil: veil };
    return g;
  }

  // Gale Talon: light and fast, green storm-rider with a swept wind
  // crest, talon gloves and a fluttering scarf. Same limb layout as the
  // other fighters so the shared animation poses fit unchanged.
  function buildGale(def) {
    var g = new THREE.Group();
    var skin = mat(def.skin, { roughness: 0.55 });
    var cloth = mat(def.cloth, { roughness: 0.8 });
    var glow = mat(def.primary, { emissive: def.glow, emissiveIntensity: 1.6, roughness: 0.35 });
    var pale = mat(0xd8ffd8, { emissive: 0x4dff88, emissiveIntensity: 0.7, roughness: 0.3, transparent: true, opacity: 0.9 });

    var torso = part(new THREE.CylinderGeometry(0.3, 0.4, 0.9, 12), cloth, 0, 1.35, 0);
    var sash = part(new THREE.TorusGeometry(0.38, 0.05, 8, 16), glow, 0, 1.02, 0);
    sash.rotation.x = Math.PI / 2;
    var head = part(new THREE.SphereGeometry(0.28, 20, 16), skin, 0, 2.08, 0);
    head.scale.set(0.95, 1.08, 0.95);
    // Wind crest: three swept-back blades fanning from the crown.
    var crest = new THREE.Group();
    for (var i = 0; i < 3; i++) {
      var blade = part(new THREE.ConeGeometry(0.07, 0.42 - i * 0.06, 6), i === 1 ? pale : glow, -0.14 + i * 0.14, 2.36, -0.05);
      blade.rotation.z = (-1 + i) * 0.35;
      blade.rotation.x = -0.35;
      crest.add(blade);
    }
    var eyeL = part(new THREE.SphereGeometry(0.04, 8, 8), mat(0xffffff, { emissive: 0x4dff88, emissiveIntensity: 1.6 }), -0.1, 2.1, 0.25);
    var eyeR = part(new THREE.SphereGeometry(0.04, 8, 8), mat(0xffffff, { emissive: 0x4dff88, emissiveIntensity: 1.6 }), 0.1, 2.1, 0.25);
    // Scarf: a translucent strip down the back that flutters like Frost's veil.
    var scarf = part(new THREE.PlaneGeometry(0.55, 1.4, 1, 6), mat(0x9dffb8, { transparent: true, opacity: 0.55, roughness: 0.3, emissive: 0x1a8a44, emissiveIntensity: 0.5 }), 0, 1.5, -0.24);
    scarf.castShadow = false;
    function arm(side) {
      var a = new THREE.Group();
      a.position.set(0.38 * side, 1.7, 0);
      var sleeve = part(new THREE.CylinderGeometry(0.1, 0.12, 0.5, 10), cloth, 0, -0.24, 0);
      var elbow = new THREE.Group();
      elbow.position.set(0, -0.5, 0);
      var fore = part(new THREE.CylinderGeometry(0.07, 0.08, 0.46, 10), skin, 0, -0.2, 0);
      // Talon glove: a glowing fist with three small claw cones.
      var glove = new THREE.Group();
      glove.position.set(0, -0.48, 0);
      var fist = part(new THREE.SphereGeometry(0.12, 10, 8), glow, 0, 0, 0);
      glove.add(fist);
      for (var c = 0; c < 3; c++) {
        var claw = part(new THREE.ConeGeometry(0.03, 0.16, 5), pale, -0.08 + c * 0.08, 0.12, 0.04);
        claw.rotation.x = -0.5;
        glove.add(claw);
      }
      elbow.add(fore); elbow.add(glove);
      a.add(sleeve); a.add(elbow);
      a.userData.elbow = elbow; a.userData.fist = fist;
      return a;
    }
    function leg(side) {
      var l = new THREE.Group();
      l.position.set(0.19 * side, 0.92, 0);
      var thigh = part(new THREE.CylinderGeometry(0.11, 0.09, 0.55, 10), cloth, 0, -0.26, 0);
      var knee = new THREE.Group();
      knee.position.set(0, -0.54, 0);
      var shin = part(new THREE.CylinderGeometry(0.08, 0.07, 0.5, 10), mat(0xcfe8d8, { roughness: 0.6 }), 0, -0.22, 0);
      var boot = part(new THREE.BoxGeometry(0.16, 0.1, 0.32), glow, 0, -0.46, 0.05);
      knee.add(shin); knee.add(boot);
      l.add(thigh); l.add(knee);
      l.userData.knee = knee;
      return l;
    }
    var armL = arm(-1), armR = arm(1);
    var legL = leg(-1), legR = leg(1);
    g.add(torso, sash, head, crest, eyeL, eyeR, scarf, armL, armR, legL, legR);
    g.userData = { torso: torso, head: head, crest: crest, armL: armL, armR: armR, legL: legL, legR: legR, fistR: armR.userData.fist, fistL: armL.userData.fist, veil: scarf };
    return g;
  }

  // Create one fighter's full state: mesh, combat fields and animation clock.
  function createFighter(def, facing, startX) {
    var mesh = def.id === 'ember' ? buildEmber(def) : def.id === 'gale' ? buildGale(def) : buildFrost(def);
    // YXZ order: Y turns the fighter to face the foe (profile view from
    // the camera), X tips the body for the KO fall, Z stays for lean.
    mesh.rotation.order = 'YXZ';
    return {
      def: def, mesh: mesh, x: startX, y: 0, vx: 0, vy: 0,
      facing: facing, // 1 = faces right, -1 = faces left
      health: CFG.maxHealth, meter: 25,
      state: 'idle', stateFrame: 0, stateTotal: 0,
      move: null, hasHit: false, airAttack: false, // v2.1 stretch
      bufferMove: null, bufferFrames: 0, // v2.1 input buffer (combat.js)
      hitstun: 0, blockstun: 0, cooldown: 0,
      roundsWon: 0, wins: 0,
      animTime: Math.random() * 10, walkPhase: 0,
      attackingLimb: 'armR', koFallen: false
    };
  }

  // Pose the mesh from the fighter's state. Called every rendered frame.
  function animateFighter(f, dt, time) {
    var u = f.mesh.userData;
    var bob = Math.sin(time * 2.2 + f.animTime) * 0.03;
    var t = f.stateFrame;
    f.mesh.position.set(f.x, f.y + bob * (f.state === 'idle' ? 1 : 0.3), 0);
    // Face the foe in profile: the model's front is +Z, so +90° faces +X.
    f.mesh.rotation.y = f.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
    f.mesh.rotation.z = 0;
    f.mesh.rotation.x = 0;
    // Reset limbs to a neutral guard.
    u.armL.rotation.set(0, 0, 0.5);
    u.armR.rotation.set(0, 0, -0.5);
    u.armL.userData.elbow.rotation.x = -0.9;
    u.armR.userData.elbow.rotation.x = -0.9;
    u.legL.rotation.x = 0; u.legR.rotation.x = 0;
    u.legL.userData.knee.rotation.x = 0; u.legR.userData.knee.rotation.x = 0;
    u.torso.rotation.x = 0;
    u.head.rotation.x = 0;

    if (f.state === 'walk') {
      var ph = f.walkPhase;
      u.legL.rotation.x = Math.sin(ph) * 0.55;
      u.legR.rotation.x = -Math.sin(ph) * 0.55;
      u.legL.userData.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.7;
      u.legR.userData.knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.7;
      u.armL.rotation.x = -Math.sin(ph) * 0.35;
      u.armR.rotation.x = Math.sin(ph) * 0.35;
      u.torso.rotation.x = 0.06;
    } else if (f.state === 'jump') {
      u.legL.rotation.x = 0.5; u.legR.rotation.x = -0.3;
      u.legL.userData.knee.rotation.x = 0.9; u.legR.userData.knee.rotation.x = 0.6;
      u.armL.rotation.z = 1.1; u.armR.rotation.z = -1.1;
    } else if (f.state === 'block') {
      u.armL.rotation.set(-1.35, 0, 0.35);
      u.armR.rotation.set(-1.35, 0, -0.35);
      u.armL.userData.elbow.rotation.x = -0.3;
      u.armR.userData.elbow.rotation.x = -0.3;
      u.torso.rotation.x = 0.12;
    } else if (f.state === 'hit') {
      var recoil = Math.max(0, 1 - t / 10);
      u.torso.rotation.x = -0.25 * recoil;
      u.head.rotation.x = -0.3 * recoil;
      u.armL.rotation.z = 0.9; u.armR.rotation.z = -0.9;
    } else if (f.state === 'attack' && f.move) {
      var total = f.stateTotal || 1;
      var prog = Math.min(1, t / total);
      var strike = f.move === 'heavy' ? 1 : 0.6;
      if (f.move === 'light') {
        // Quick straight punch: front arm snaps out, body twists.
        var ext = prog < 0.35 ? prog / 0.35 : 1 - Math.max(0, (prog - 0.35) / 0.65) * 0.8;
        u.armR.rotation.set(-Math.PI / 2 * ext, 0, -0.15);
        u.armR.userData.elbow.rotation.x = -0.1 * ext;
        u.torso.rotation.y = 0.35 * ext;
      } else if (f.move === 'heavy') {
        // Big overhead slam: both arms rise, then crash down.
        var wind = prog < 0.45 ? prog / 0.45 : 1;
        var slam = prog < 0.45 ? 0 : (prog - 0.45) / 0.2;
        u.armL.rotation.set(-2.4 * wind + 0.9 * Math.min(1, slam), 0, 0.6);
        u.armR.rotation.set(-2.4 * wind + 0.9 * Math.min(1, slam), 0, -0.6);
        u.torso.rotation.x = -0.15 * wind + 0.3 * Math.min(1, slam);
        if (f.def.id === 'ember') u.crest.rotation.x = -0.2 * wind;
      } else if (f.move === 'special') {
        // Both palms forward, channelling the projectile.
        var cast = prog < 0.5 ? prog / 0.5 : 1 - Math.max(0, (prog - 0.5) / 0.5);
        u.armL.rotation.set(-Math.PI / 2 * cast, 0, 0.25);
        u.armR.rotation.set(-Math.PI / 2 * cast, 0, -0.25);
        u.armL.userData.elbow.rotation.x = -0.05;
        u.armR.userData.elbow.rotation.x = -0.05;
        u.torso.rotation.x = -0.12 * cast;
        var pulse = 1 + Math.sin(time * 18) * 0.15 * cast;
        u.fistR.scale.set(pulse, pulse, pulse);
        u.fistL.scale.set(pulse, pulse, pulse);
      } else if (f.move === 'throw') {
        // Two-handed grab: both arms reach forward, torso leans in.
        var grab = prog < 0.4 ? prog / 0.4 : 1 - Math.max(0, (prog - 0.4) / 0.6) * 0.7;
        u.armL.rotation.set(-Math.PI / 2 * grab, 0, 0.3);
        u.armR.rotation.set(-Math.PI / 2 * grab, 0, -0.3);
        u.torso.rotation.x = 0.18 * grab;
      } else if (f.move === 'airLight') {
        // Jumping strike: front arm snaps out, knees tucked.
        var airExt = prog < 0.35 ? prog / 0.35 : 1 - Math.max(0, (prog - 0.35) / 0.65) * 0.8;
        u.armR.rotation.set(-Math.PI / 2 * airExt, 0, -0.15);
        u.torso.rotation.y = 0.3 * airExt;
        u.legL.rotation.x = 0.5; u.legR.rotation.x = -0.3;
        u.legL.userData.knee.rotation.x = 0.9; u.legR.userData.knee.rotation.x = 0.6;
      }
    } else if (f.state === 'ko') {
      // K.O. fall: a ragdoll-FAKE ease-over (effects/ragdoll.js pose
      // fall — no joint physics, just the visual). The fighter rig's
      // origin is at the feet, so the mesh is lifted to 0.88 first: the
      // helper's -0.6 drop then ends flat at 0.28.
      var fallT = Math.min(1, t / 25);
      f.mesh.position.y = 0.88;
      if (window.NeonViceEffects && window.NeonViceEffects.ragdollFall) window.NeonViceEffects.ragdollFall(f.mesh, fallT);
      else { f.mesh.rotation.x = Math.PI / 2 * 0.96; f.mesh.position.y = 0.28; }
      u.armL.rotation.z = 1.2; u.armR.rotation.z = -1.2;
      u.legL.rotation.x = 0.15; u.legR.rotation.x = -0.1;
    } else if (f.state === 'win') {
      // Victory pose: front fist raised high, chest out.
      u.armR.rotation.set(-2.8, 0, -0.2);
      u.armR.userData.elbow.rotation.x = -0.15;
      u.armL.rotation.set(0, 0, 0.9);
      u.torso.rotation.x = -0.12;
      u.head.rotation.x = -0.15;
      f.mesh.position.y = f.y + Math.abs(Math.sin(time * 3)) * 0.08;
    }
    // Frost's veil ripples gently; Ember's crest flickers with the fire.
    if (u.veil) u.veil.rotation.x = Math.sin(time * 1.4 + f.animTime) * 0.12;
    if (u.crest && f.def.id === 'ember' && f.state !== 'attack') {
      u.crest.rotation.z = Math.sin(time * 5 + f.animTime) * 0.06;
    }
  }

  window.EF.fighters = { createFighter: createFighter, animateFighter: animateFighter };
})();
