/* ============================================================================
 * tests/reference-g1.js — unabhängiger Referenz-Integrator (Punkt 1, Schritt 3)
 * ----------------------------------------------------------------------------
 * Bewusst MINIMAL und unabhängig vom Solver (kein ballistics-4dof.js):
 * nur Drag + Schwerkraft, kleine Schritte, explizites Euler-RK2.
 *
 * Drag-Gesetz (identisch zur Spezifikation in ballistics-4dof.js):
 *   a_drag = (pi/8) * rho * Cd_G1(M) * v^2 / (BC_lb_in2 * 703.0696)
 *
 * Cd-Tabelle: G1-Wide-Angle-Drag-Koeffizienten (BRL), Nachdruck der bei
 * JBM Ballistics verwendeten G1-Kurve, dokumentiert unter:
 *   https://www.jbmballistics.com/ballistics/data_tables/g1_table.txt
 *   (G1 Standard Projectile Drag Table; auch McCoy, Modern Exterior
 *    Ballistics, Anhang: G1-Standardkurve)
 * Werte (Mach, Cd):
 * ==========================================================================*/
(function () {
  'use strict';

  // Zitierte G1-Stützstellen (JBM/McCoy). Total drag coefficient K_M*C_Dg.
  var G1_CITED = [
    [0.05, 0.2558], [0.10, 0.2487], [0.20, 0.2344], [0.30, 0.2214],
    [0.40, 0.2104], [0.50, 0.2032], [0.60, 0.2003], [0.70, 0.2016],
    [0.80, 0.2122], [0.90, 0.2417], [1.00, 0.3136], [1.10, 0.4448],
    [1.20, 0.5677], [1.30, 0.6303], [1.40, 0.6546], [1.50, 0.6632],
    [1.60, 0.6640], [1.80, 0.6537], [2.00, 0.6372], [2.20, 0.6180],
    [2.40, 0.5984], [2.50, 0.5887], [2.80, 0.5610], [3.00, 0.5436],
    [3.50, 0.4972], [4.00, 0.4707], [4.50, 0.4418], [5.00, 0.4168]
  ];

  var GRAVITY = 9.80665;
  var BC_SECTIONAL_SI = 703.0695896;      // lb/in^2 -> kg/m^2 (BC-Konvention)
  var DRAG_SI = Math.PI / (8 * BC_SECTIONAL_SI);

  function cd(table, mach) {
    if (mach <= table[0][0]) return table[0][1];
    var last = table[table.length - 1];
    if (mach >= last[0]) return last[1];
    for (var i = 1; i < table.length; i++) {
      if (table[i][0] >= mach) {
        var a = table[i - 1], b = table[i];
        return a[1] + (b[1] - a[1]) * (mach - a[0]) / (b[0] - a[0]);
      }
    }
    return last[1];
  }

  /* Integriere 2D (x,y) mit theta=0 Start, Drop relativ zur Startachse. */
  function integrate(opts) {
    var v0 = opts.v0, bc = opts.bc, rho = opts.rho, sound = opts.sound;
    var dt = opts.dt || 0.0005;
    var cdFn = opts.cdFn || null; // optional: eigene Cd(Mach)-Kurve (sonst G1_CITED)
    var x = 0, y = 0, vx = v0, vy = 0, t = 0;
    var out = [];
    var targets = opts.targets;
    var ti = 0;
    while (ti < targets.length && t < 60) {
      var v = Math.sqrt(vx * vx + vy * vy);
      var mach = v / sound;
      var k = DRAG_SI * rho * (cdFn ? cdFn(mach) : cd(G1_CITED, mach)) / bc;  // 1/m
      // RK2 (midpoint)
      var ax1 = -k * v * vx, ay1 = -k * v * vy - GRAVITY;
      var mx = vx + ax1 * dt / 2, my = vy + ay1 * dt / 2;
      var mv = Math.sqrt(mx * mx + my * my);
      var mk = DRAG_SI * rho * (cdFn ? cdFn(mv / sound) : cd(G1_CITED, mv / sound)) / bc;
      var ax = -mk * mv * mx, ay = -mk * mv * my - GRAVITY;
      vx += ax * dt; vy += ay * dt;
      x += vx * dt; y += vy * dt; t += dt;
      while (ti < targets.length && x >= targets[ti]) {
        out.push({ distance: targets[ti], velocity: mv, time: t, dropY: -y });
        ti++;
      }
    }
    return out;
  }

  var api = { G1_CITED: G1_CITED, cd: cd, integrate: integrate,
              DRAG_SI: DRAG_SI, BC_SECTIONAL_SI: BC_SECTIONAL_SI };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.ReferenceG1 = api;
})();
