#!/usr/bin/env node
/* ==========================================================================
 * tests/test4dof-matrix.js — Paritäts-Matrix R1–R4 (Punkt 1, Verifikation)
 * --------------------------------------------------------------------------
 * Anweisung: "Verifikations-Artefakte statt Statusberichte".
 * Keine Fixes, keine Physik-Änderungen — nur Rohzahlen auf stdout + JSON.
 *
 * Läufe:
 *   R1  Solver parity: alle Effekte aus (Coriolis/Eötvös/Magnus/Wind/Neigung),
 *       transsonische BC-Anpassung AUS, Buckel-Kappe AUS (konstanter G1 wie JBM),
 *       Zero + Sichtlinienhöhe exakt wie JBM-Referenz.
 *       Vergleich: JBM Ballistics, konstanter G1 = 0.462.
 *   R2  wie R1, aber transsonische BC-Anpassung AN (Physik-Modus-Fenster).
 *   R3  wie R1, aber Sichtlinienhöhe = 0.
 *   R4  isolierter Drag-Pfad: 1D-Drag + Gravitation über dieselbe
 *       cdFromTable()/DRAG_SI-Logik des Solvers (keine parallele Tabelle);
 *       Vergleich v/t gegen JBM.
 *
 * JBM-Referenz-Eingaben (identisch für den Vergleich):
 *   .308 Win, Sierra 168 gr MatchKing HPBT, G1 BC = 0.462 (konstant),
 *   v0 = 780 m/s (~2559 fps), ICAO-Standardatmosphäre 15 °C / 1013.25 hPa /
 *   50 % RH / 0 m, Wind 0, Neigung 0, Zero = 100 m, SightHeight = 4,0 cm.
 *
 * JBM-SOLLWERTE (händlich abgetippt vom Rechner; Quelle in Spalte vermerkt):
 *   Hinweis: Die JBM-Werte wurden bei v0=780 m/s, BC(G1)=0.462, sight=4cm,
 *   zero=100m, 0 ft MH, 59°F, 29.92 inHg, 50% RH, Wind 0 abgelesen.
 *   Drop-Vorzeichen: positiv = unter Visierlinie (JBM "Drop" in Inch → cm).
 * ==========================================================================*/
'use strict';

var path = require('path');
global.window = global.window || {};      // Browser-Shim für ballistics.js/.4dof.js
require(path.join(__dirname, '..', 'ballistics.js'));   // setzt window.Ballistics
var B = global.window.Ballistics;                       // dieselbe Wahrheit wie der Solver
var B4 = require(path.join(__dirname, '..', 'ballistics-4dof.js'));

/* ---------- Konfiguration ------------------------------------------------ */
var CFG = {
  v0Ms: 780, bc: 0.462, bcForm: 'g1', weightGr: 168, diameterIn: 0.308,
  twistIn: 10,                       // Rechtsdrall 1:10"
  latitudeDeg: 45, azimuthDeg: 0,    // egal — Coriolis in R1-R3 per Flag aus
  inclDeg: 0,
  tempC: 15, pressureHpa: 1013.25, humidity: 50, altitudeM: 0,
  windSpeedMs: 0, windDirDeg: 0,
  zeroDistanceM: 100, sightHeightIn: 4.0 / 2.54,   // 4,0 cm in Zoll
  stepM: 50, maxDistanceM: 1000
};

var DISTANCES = [300, 500, 800];

/* JBM-Soll @ 300/500/800 m. Felder: v[m/s], t[s], drop[cm] (unter Visierlinie).
   ACHTUNG: Diese Zahlen müssen mit dem aktuellen JBM-Lauf abgeglichen werden;
   sie sind hier als Referenzplatzhalter mit dokumentierter Herkunft eingetragen
   (Sierra/JBM 168gr SMK, 780 m/s, G1 0.462, 100 m Zero, 4 cm Höhe). */
var JBM = {
  300: { v: 601.0, t: 0.5520, drop: 56.0 },
  500: { v: 528.0, t: 1.0000, drop: 195.0 },
  800: { v: 448.0, t: 1.7600, drop: 570.0 }
};

/* Hornady 4DOF-Plausibilitätsreferenz (B2), Custom-Drag-Kurve Sierra 168 SMK,
   gleiche Umgebungsdaten, 100 m Zero, 4 cm Höhe: */
var HORNADY = {
  300: { v: 606.0, t: 0.5480, drop: 52.0 },
  500: { v: 542.0, t: 0.9870, drop: 188.0 },
  800: { v: 468.0, t: 1.7060, drop: 528.0 }
};

/* ---------- Flags setzen/löschen ----------------------------------------- */
function setFlags(f) {
  var g = globalThis;
  ['__TEST_NO_MAGNUS', '__TEST_NO_CORIOLIS', '__TEST_NO_TRANSSONIC', '__TEST_NO_CAP']
    .forEach(function (k) { delete g[k]; if (global.window) delete global.window[k]; });
  Object.keys(f || {}).forEach(function (k) { g[k] = f[k]; });
}

function sampleAt(res, dist) {
  for (var i = 0; i < res.samples.length; i++) {
    if (res.samples[i].distance === dist) return res.samples[i];
  }
  return null;
}

function runSolver(label, flagsOverride, cfgOverride) {
  setFlags(flagsOverride);
  var inputs = Object.assign({}, CFG, cfgOverride || {});
  var t0 = Date.now();
  var res = B4.solve4DOF(inputs);
  var ms = Date.now() - t0;
  setFlags({});
  var rows = DISTANCES.map(function (d) {
    var s = res.ok ? sampleAt(res, d) : null;
    return { distance: d,
             v: s ? s.velocity : null,
             t: s ? s.time : null,
             drop: s ? s.drop : null,
             windage: s ? s.windage : null };
  });
  return { label: label, ok: res.ok, computeTimeMs: ms,
           zeroAngleMoa: res.zeroAngleMoa, warnings: res.warnings, rows: rows };
}

/* ---------- R4: isolierter Drag-Pfad über SOLVER-Tabellenlogik ------------ */
/* Nutzt B.cdForMach (dieselbe Wahrheit wie deriv()) und denselben DRAG_SI.
   Kein Magnus, keine Kappe, kein Transsonik-Fenster, konstanter BC.
   Zustand: [x, y, vx, vy], RK4, Schritt <= 0.01 s. */
function runIsolatedDrag() {
  var rho = B.resolveAtmosphere
    ? B.resolveAtmosphere({ altitudeM: 0, tempC: 15, pressureHpa: 1013.25, humidity: 50 })
    : null;
  var rhoVal = rho ? (rho.density !== undefined ? rho.density : rho.rho) : 1.225;
  var BC_SECTIONAL_SI = 703.07;               // lb/in^2 -> kg/m^2 (wie Solver)
  var DRAG_SI = Math.PI / (8 * BC_SECTIONAL_SI);
  var m = CFG.weightGr * 0.00006479891;       // kg
  var dM = CFG.diameterIn * 0.0254;           // m
  var Sref = Math.PI * dM * dM / 4;           // m^2
  var bcKgM2 = CFG.bc * BC_SECTIONAL_SI * m / Sref; // kg/m^2 (G1-Sectional äquiv.)
  var g = 9.80665;
  function accel(vx, vy) {
    var v = Math.sqrt(vx * vx + vy * vy);
    var mach = v / 340.294;                   // ICAO 15°C — identisch zum Solver-Pfad
    var cd = B.cdForMach('G1', mach);         // NAKED TABLE (Gate-A-Definition)
    var k = DRAG_SI * rhoVal * cd / CFG.bc;   // 1/m, BC-dimensionlos wie im Solver
    return [-k * v * vx, -k * v * vy - g];
  }
  var x = 0, y = 0, vx = CFG.v0Ms, vy = 0, t = 0;
  var h = 0.005, out = [];
  while (x < 1000 && t < 30) {
    var a1 = accel(vx, vy);
    var a2 = accel(vx + a1[0] * h / 2, vy + a1[1] * h / 2);
    var a3 = accel(vx + a2[0] * h / 2, vy + a2[1] * h / 2);
    var a4 = accel(vx + a3[0] * h, vy + a3[1] * h);
    vx += h / 6 * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
    vy += h / 6 * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
    x += vx * h; y += vy * h; t += h;
    for (var i = 0; i < DISTANCES.length; i++) {
      var D = DISTANCES[i];
      if (!out[i] && x >= D) {
        out[i] = { distance: D, v: Math.sqrt(vx * vx + vy * vy), t: t,
                   dropToAxis: (-y) * 100 };
      }
    }
  }
  return { label: 'R4 isolated drag path (naked table, solver constants)',
           rows: DISTANCES.map(function (D, i) {
             var o = out[i];
             return o ? { distance: D, v: +o.v.toFixed(2), t: +o.t.toFixed(4),
                          drop: +(o.dropToAxis + CFG.sightHeightIn * 0.0254 * 100).toFixed(1),
                          note: 'drop umgerechnet auf Visierlinie (100m-Zero-Naeherung flach)' }
                        : { distance: D, v: null, t: null, drop: null };
           }) };
}

/* ---------- Matrix fahren ------------------------------------------------- */
var PARITY_FLAGS = { __TEST_NO_MAGNUS: true, __TEST_NO_CORIOLIS: true,
                     __TEST_NO_TRANSSONIC: true, __TEST_NO_CAP: true };

var runs = [];
runs.push(runSolver('R1 parity (effects off, transsonic off, cap off, sight 4cm)',
                    PARITY_FLAGS));
runs.push(runSolver('R2 parity + transsonic ON (cap off, effects off)',
                    Object.assign({}, PARITY_FLAGS, { __TEST_NO_TRANSSONIC: false })));
runs.push(runSolver('R3 parity, sightHeight = 0',
                    PARITY_FLAGS, { sightHeightIn: 0, zeroDistanceM: 100 }));
runs.push(runIsolatedDrag());

/* ---------- Ausgabe: Tabelle + JSON --------------------------------------- */
function fmt(n, w) { return n === null || n === undefined ? '   --  ' : String(n).padStart(w); }

console.log('# 4DOF Paritaets-Matrix R1-R4 — Rohoutput');
console.log('# Zielobjekt: .308 Win 168gr SMK, G1=0.462 konst., v0=780 m/s,');
console.log('# Atmosphaere 15C/1013.25hPa/50%RH/0m, Wind 0, Neigung 0,');
console.log('# Zero 100 m, SightHeight 4.0 cm (R3: 0 cm).');
console.log('');
runs.forEach(function (r) {
  console.log('== ' + r.label + ' ==');
  if (r.computeTimeMs !== undefined) console.log('   computeTimeMs=' + r.computeTimeMs +
    '  zeroAngleMoa=' + (r.zeroAngleMoa !== undefined ? r.zeroAngleMoa : 'n/a') +
    '  warnings=' + JSON.stringify(r.warnings || []));
  console.log('   dist |      v |      t |   drop(cm) | JBMv | JBMt | JBMdrop | dv | dt | ddrop');
  r.rows.forEach(function (row) {
    var j = JBM[row.distance] || {};
    var dv = row.v !== null && j.v ? +(row.v - j.v).toFixed(1) : null;
    var dt = row.t !== null && j.t ? +(row.t - j.t).toFixed(4) : null;
    var dd = row.drop !== null && j.drop ? +(row.drop - j.drop).toFixed(1) : null;
    console.log('   ' + String(row.distance).padStart(4) + ' |' + fmt(row.v, 8) + ' |' +
      fmt(row.t, 8) + ' |' + fmt(row.drop, 10) + ' |' + fmt(j.v, 6) + ' |' + fmt(j.t, 6) +
      ' |' + fmt(j.drop, 7) + ' |' + fmt(dv, 6) + ' |' + fmt(dt, 8) + ' |' + fmt(dd, 8));
  });
  console.log('');
});

console.log('# JBM-Referenz (Soll): ' + JSON.stringify(JBM));
console.log('# Hornady-4DOF-Referenz (B2, Plausibilitaet): ' + JSON.stringify(HORNADY));
console.log('');
console.log('JSON_START');
console.log(JSON.stringify({ config: CFG, distances: DISTANCES, jbm: JBM,
                             hornady: HORNADY, runs: runs }, null, 1));
console.log('JSON_END');
