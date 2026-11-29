// postfx.js — the post-processing wiring: HDR bloom (REAL, bright-pass
// threshold + Gaussian blur), fake DoF, vignette, grain and chromatic
// aberration (all REAL shader passes in effects/post.js), ACES grade.
// DoF is FAKE (one blur level blended by depth — see BUILD-NOTES.md).
// Quality defaults to 'veryhigh' (Syams: graphic/shader/shadow VERY HIGH,
// glow ON); when the measured frame rate stays low the pipeline steps
// down automatically (veryhigh -> high -> medium -> off). `?nopost=1`
// disables the pipeline entirely and renders straight to the canvas.
(function () {
  'use strict';
  window.EF = window.EF || {};
  var CFG = window.EF.config;

  var ORDER = ['veryhigh', 'high', 'medium', 'off'];

  // createPostFx(renderer) -> { render(scene, camera, focusPoint),
  //   resize(), setQuality(q), getQuality(), noteFrame(dt), enabled }
  function createPostFx(renderer) {
    var params = new URLSearchParams(window.location.search);
    var disabled = params.get('nopost') === '1';
    var post = null;
    var quality = CFG.quality || 'veryhigh';
    var enabled = !disabled;
    var fpsSamples = [];
    var lastStepAt = 0;

    if (typeof window.NeonVicePost !== 'undefined' && window.NeonVicePost.createPost) {
      try {
        post = window.NeonVicePost.createPost(renderer, { enabled: enabled });
        post.setQuality(quality);
      } catch (e) {
        post = null; // post pipeline unavailable: fall back to direct render
      }
    }

    function stepDown(now) {
      if (!CFG.fpsFallback || !post) return;
      if (now - lastStepAt < 5000) return;
      var idx = ORDER.indexOf(quality);
      if (idx < 0 || idx >= ORDER.length - 1) return;
      lastStepAt = now;
      quality = ORDER[idx + 1];
      if (quality === 'off') { post.enabled = false; enabled = false; }
      else post.setQuality(quality);
    }

    return {
      get enabled() { return enabled && !!post; },
      getQuality: function () { return quality; },
      setQuality: function (q) {
        if (ORDER.indexOf(q) < 0) return;
        quality = q;
        enabled = q !== 'off' && !disabled;
        if (post) { post.enabled = enabled; if (enabled) post.setQuality(q); }
      },
      resize: function () { if (post) post.resize(); },
      // Call once per rendered frame with the wall-clock frame time:
      // sustained low fps steps the quality down automatically.
      noteFrame: function (dt, now) {
        if (!post || !enabled || !CFG.fpsFallback) return;
        if (dt <= 0) return;
        fpsSamples.push(1 / dt);
        if (fpsSamples.length > 120) fpsSamples.shift();
        if (fpsSamples.length >= 120) {
          var avg = fpsSamples.reduce(function (a, b) { return a + b; }, 0) / fpsSamples.length;
          if (avg < 24) { stepDown(now || performance.now()); fpsSamples.length = 0; }
          else if (avg > 45) fpsSamples.length = 0; // healthy: clear the window
        }
      },
      render: function (scene, camera, focusPoint) {
        if (post && enabled) post.render(scene, camera, focusPoint);
        else renderer.render(scene, camera);
      }
    };
  }

  window.EF.postfx = { createPostFx: createPostFx };
})();
