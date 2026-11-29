// ragdoll.js — pose jatuh (visual saja), modul mandiri.
// Dependensi: tidak memakai THREE sama sekali, hanya memutar/menurunkan
// mesh yang diberikan. ragdollFall(mesh, t): t = 0..1 progres jatuh.
// Ini pose tiruan, bukan simulasi fisik. Menempelkan ragdollFall ke
// window.NeonViceEffects.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.NeonViceEffects = root.NeonViceEffects || {};
    for (var k in api) { if (Object.prototype.hasOwnProperty.call(api, k)) root.NeonViceEffects[k] = api[k]; }
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  // ragdollFall(mesh, t) — t: 0..1, tanpa nilai balik.
  function ragdollFall(mesh, t) {
    if (!mesh) return;
    t = clamp(t || 0, 0, 1);
    var e = 1 - (1 - t) * (1 - t); // ease-out
    if (mesh.userData._fallBaseY === undefined) mesh.userData._fallBaseY = mesh.position.y;
    mesh.rotation.x = -(Math.PI / 2) * e;
    mesh.position.y = mesh.userData._fallBaseY - 0.6 * e;
    var u = mesh.userData;
    if (u.armL) u.armL.rotation.z = 0.9 * e;
    if (u.armR) u.armR.rotation.z = -0.9 * e;
    if (u.legL) u.legL.rotation.x = 0.5 * e;
    if (u.legR) u.legR.rotation.x = -0.4 * e;
  }

  return { ragdollFall: ragdollFall };
});
