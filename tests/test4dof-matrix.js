/* ============================================================================
 * tests/test4dof-matrix.js — Punkt 1, Schritte 1–5 (Matrix R1–R4)
 * ----------------------------------------------------------------------------
 * Laeuft in Node. Laedt ballistics.js + ballistics-4dof.js ueber window-Shim.
 * Referenz: tests/reference-g1.js (unabhaengiger Integrator, zitierte Tabelle).
 *
 * Runs:
 *   R1  parity: alle Effekte aus, Transsonik aus (konstanter BC), h=4cm, Z=100m
 *   R2  R1 + Transsonik-Anpassung AN  (Muss != R1 sein -> Schritt 4)
 *   R3  R1 mit Sichtlinienhoehe h=0   (Muss != R1 sein -> Schritt 1 Test)
 *   R4  isolierter Drag-Pfad = reference-g1.js (nur Drag+g) vs. Solver-R1 v/t
 *
 * Ausgabe: Rohzahlen-Tabelle stdout + JSON.
 * ==========================================================================*/
'use strict';
var path = require('path');
var ROOT = path.resolve(__dirname, '..');

// --- Module laden -----------------------------------------------------------
global.window = {};
require(path.join(ROOT, 'ballistics.js'));
delete require.cache[require.resolve(path.join(ROOT, 'ballistics.js'))];
global.window = {};
require(path.join(ROOT, 'ballistics.js'));
var B = global.window.Ballistics;
if (!B) { console.error('FATAL: ballistics.js nicht geladen'); process.exit(1); }
delete global.window;

var Four = require(path.join(ROOT, 'ballistics-4dof.js'));
var Ref = require(path.join(__dirname, 'reference-g1.js'));

// --- Basis-Eingaben (JBM-Konvention) ----------------------------------------
var BASE = {
  v0Ms: 780, bc: 0.462, bcForm: 'g1',
  weightGr: 168, diameterIn: 0.308, twistIn: 10,
  latitudeDeg: 0, azimuthDeg: 90, inclDeg: 0,
  tempC: 15, pressureHpa: 1013.25, humidity: 50, altitudeM: 0,
  windSpeedMs: 0, windDirDeg: 0,
  zeroDistanceM: 100, sightHeightIn: 4 / 2.54, // 4 cm exakt
  stepM: 50, maxDistanceM: 1000
};
var CHECKS = [300, 500, 800];

function setFlags(o) {
  Object.keys(o).forEach(function (k) {
    if (o[k]) global[k] = true; else delete global[k];
  });
}

function sampleAt(res, d) {
  for (var i = 0; i < res.samples.length; i++)
    if (res.samples[i].distance === d) return res.samples[i];
  return null;
}

function run(label, flags, overrides) {
  setFlags(flags);
  var inp = Object.assign({}, BASE, overrides || {});
  var t0 = process.hrtime.bigint();
  var res = Four.solve4DOF(inp);
  var ms = Number(process.hrtime.bigint() - t0) / 1e6;
  setFlags({ __TEST_NO_MAGNUS: false, __TEST_NO_CORIOLIS: false,
             __TEST_NO_TRANSSONIC: false, __TEST_NO_CAP: false });
  return { label: label, res: res, ms: ms };
}

var out = [];
function line(s) { out.push(s); console.log(s); }

line('=== PUNKT 1 MATRIX (neue Konvention + neue Referenz) ===');
line('Datum: 2026-12-02 | Solver-Version: ' + Four.VERSION);
line('Solver-Pfad: ballistics-4dof.js solve4DOF (KEINE parallele Reimplementation)');
line('Referenz: tests/reference-g1.js (zitierte G1-Tabelle, URL im Kopf der Datei)');
line('');
line('--- JBM-/Eingabeliste (identisch für Solver + Referenz) ---');
line('BC-Modell: G1, BC = 0.462 (konstant, Sierra 168gr SMK SingleBase-Naeherung)');
line('v0 = 780 m/s | Masse 168 gr | Kaliber .308 | Drall 1:10" RH');
line('Zero = 100 m | Sichtlinienhoehe = 4 cm (= 1.5748 in)');
line('Atmosphaere: 15 C, 1013.25 hPa, 50 % RH, 0 m (ICAO-Dichte via ballistics.js)');
line('Wind 0 | Neigung 0 | Breite fuer Parity-Laeufe 0 (Coriolis aus per Flag)');
line('');

// R1: parity
var r1 = run('R1', { __TEST_NO_MAGNUS: true, __TEST_NO_CORIOLIS: true,
                     __TEST_NO_TRANSSONIC: true, __TEST_NO_CAP: true }, {});
// R2: transsonic on
var r2 = run('R2', { __TEST_NO_MAGNUS: true, __TEST_NO_CORIOLIS: true,
                     __TEST_NO_TRANSSONIC: false, __TEST_NO_CAP: true }, {});
// R3: sight height 0
var r3 = run('R3', { __TEST_NO_MAGNUS: true, __TEST_NO_CORIOLIS: true,
                     __TEST_NO_TRANSSONIC: true, __TEST_NO_CAP: true },
             { sightHeightIn: 0 });
// R4: reference integrator
var rho = r1.res.atmo.rho, sound = r1.res.atmo.speedOfSoundMs;
var refRows = Ref.integrate({ v0: BASE.v0Ms, bc: BASE.bc, rho: rho,
                              sound: sound, targets: [100].concat(CHECKS), dt: 0.0002 });
function refAt(d) { for (var i = 0; i < refRows.length; i++) if (refRows[i].distance === d) return refRows[i]; return null; }

line('--- Drop-Konsistenz (Schritt 1): drop_LOS(Z=100m) muss ~0 sein ---');
var s100 = sampleAt(r1.res, 100);
line('R1 drop@100m = ' + (s100 ? s100.drop : 'n/a') + ' cm  (Ziel |drop| < 0.5 cm)');
line('');

line('--- MATRIX R1..R4 (v m/s | t s | drop cm) ---');
line('Distanz | R1 v      R1 t     R1 drop  | R2 v      R2 t     R2 drop  | R3 v      R3 t     R3 drop  | REF(R4) v   REF t    REF dropY');
CHECKS.forEach(function (d) {
  var a = sampleAt(r1.res, d), b = sampleAt(r2.res, d), c = sampleAt(r3.res, d), e = refAt(d);
  function f(x, k, w) { return x ? String(x[k]).padStart(w) : '   n/a'; }
  line(String(d).padStart(6) + ' m | ' +
    f(a,'velocity',6) + ' ' + f(a,'time',7) + ' ' + f(a,'drop',9) + ' | ' +
    f(b,'velocity',6) + ' ' + f(b,'time',7) + ' ' + f(b,'drop',9) + ' | ' +
    f(c,'velocity',6) + ' ' + f(c,'time',7) + ' ' + f(c,'drop',9) + ' | ' +
    (e ? String(Math.round(e.velocity)).padStart(6) + ' ' + e.time.toFixed(4).padStart(7) + ' ' + (e.dropY*100).toFixed(1).padStart(9) : 'n/a'));
});
line('');

line('--- Abweichungen Solver gegen Referenz-Integrator (R1 vs R4) ---');
var alphaGeo = BASE.sightHeightIn * 0.0254 / BASE.zeroDistanceM;
CHECKS.forEach(function (d) {
  var a = sampleAt(r1.res, d), e = refAt(d);
  if (!a || !e) { line(d + ' m: n/a'); return; }
  var dv = a.velocity - e.velocity, dt = a.time - e.time;
  // R1: Bahn mit alpha=h/Z+gZ/(2v0^2), drop=-y. REF: theta=0-Bahn, dropY=-y.
  // Identitaet: drop_R1(d) = dropY_ref(d) - (g Z/(2 v0) + h/Z)*d  (exakt, da
  // y_alpha(d) = y_0(d) + sin(alpha)*~d fuer kleine Winkel auf gekruemmter Bahn
  // nur naeherungsweise; wir vergleichen deshalb zusaetzlich die Rohwerte.)
  var predicted = e.dropY * 100 - (0.5 * 9.80665 * BASE.zeroDistanceM / BASE.v0Ms * d / BASE.v0Ms * 0 + alphaGeo * d) * 100 - (0.5*9.80665*e.time*e.time - e.dropY*100) * 0;
  // einfachste exakte Vergleichsgroessen: v und t (achsunabhaengig) + Drop-Diff
  var dd = a.drop - (e.dropY * 100 - alphaGeo * d * 100 - (0));
  line(d + ' m: dv=' + dv.toFixed(2) + ' m/s (' + (100 * dv / e.velocity).toFixed(2) + '%)' +
       ' | dt=' + dt.toFixed(4) + ' s | dropR1=' + a.drop.toFixed(2) +
       ' cm | refDropY-alphaGeo*d=' + (e.dropY * 100 - alphaGeo * d * 100).toFixed(2) +
       ' cm | Diff=' + dd.toFixed(2) + ' cm');
});
line('Hinweis: REF-Integration theta=0 (rein flach); der Ballistikanteil von alpha');
line('(~0.79 mrad) ist im Diff bei 800 m als ~' + (0.5 * 9.80665 * BASE.zeroDistanceM / BASE.v0Ms / BASE.v0Ms * 800 * 100).toFixed(1) + ' cm enthalten.');
line('');

line('--- Konsistenz-Checks ---');
var diff12 = CHECKS.map(function (d) {
  var a = sampleAt(r1.res, d), b = sampleAt(r2.res, d);
  return a && b ? Math.abs(a.drop - b.drop) : null;
});
var diff13 = CHECKS.map(function (d) {
  var a = sampleAt(r1.res, d), c = sampleAt(r3.res, d);
  return a && c ? Math.abs(a.drop - c.drop) : null;
});
line('R2-R1 Drop-Diff (Transsonik aktiv?): ' + diff12.map(function (x) { return x === null ? 'n/a' : x.toFixed(2) + ' cm'; }).join(', ') +
     '  => ' + (diff12.some(function (x) { return x > 0.05; }) ? 'TRANSSONIK WIRKT (R2 != R1)' : 'NO-OP!'));
line('R3-R1 Drop-Diff (Sichtlinie h=0 vs 4cm): ' + diff13.map(function (x) { return x === null ? 'n/a' : x.toFixed(2) + ' cm'; }).join(', ') +
     '  => ' + (diff13.some(function (x) { return x > 0.05; }) ? 'SIGHT HEIGHT WIRKT (R3 != R1)' : 'IGNORIERT!'));
line('NaN-frei bis 1000 m: ' + (r1.res.samples.every(function (p) { return isFinite(p.drop) && isFinite(p.velocity); }) ? 'OK' : 'FEHLER'));
line('ComputeTime R1: ' + r1.ms.toFixed(1) + ' ms (Grenze 50 ms Mid-tier-Mobile: Separat)');
line('');

line('--- AUDIT Cd-Tabelle ballistics.js (Ist) vs. zitierte Kurve (Soll) ---');
line('Mach | Ist(BRL/Repo) | Soll(JBM/McCoy) | Faktor');
[0.5, 0.9, 1.0, 1.2, 1.5, 2.0, 2.5].forEach(function (m) {
  var ist = B.cdForMach('G1', m), soll = Ref.cd(Ref.G1_CITED, m);
  line(m.toFixed(2) + ' | ' + ist.toFixed(4).padStart(10) + ' | ' + soll.toFixed(4).padStart(12) + ' | ' + (ist / soll).toFixed(3));
});
line('');

line('--- Stabilitaet Extremfaelle (Physik-Modus, alles an) ---');
setFlags({});
var ext = Four.solve4DOF(Object.assign({}, BASE, {
  twistIn: 8, windSpeedMs: 12, windDirDeg: 90, latitudeDeg: 60, azimuthDeg: 45
}));
var okExt = ext.ok && ext.samples.every(function (p) { return isFinite(p.drop) && isFinite(p.windage); });
line('Hoher Drall + 12 m/s Seitenwind + Breite 60: ' + (okExt ? 'OK keine NaN' : 'FEHLER') +
     ' | samples=' + ext.samples.length + ' | SD+Coriolis Windage@800m=' +
     (sampleAt(ext, 800) ? sampleAt(ext, 800).windage : 'n/a') + ' cm');
var link = Four.solve4DOF(Object.assign({}, BASE, { twistIn: -10 }));
setFlags({ __TEST_NO_MAGNUS: false, __TEST_NO_CORIOLIS: true, __TEST_NO_TRANSSONIC: true, __TEST_NO_CAP: true });
var isoR = Four.solve4DOF(BASE);
setFlags({ __TEST_NO_MAGNUS: false, __TEST_NO_CORIOLIS: true, __TEST_NO_TRANSSONIC: true, __TEST_NO_CAP: true, __TEST_NO_MAGNUS: false });
setFlags({ __TEST_NO_CORIOLIS: true, __TEST_NO_TRANSSONIC: true, __TEST_NO_CAP: true });
var isoRH = Four.solve4DOF(Object.assign({}, BASE, { twistIn: 10 }));
var isoLH = Four.solve4DOF(Object.assign({}, BASE, { twistIn: -10 }));
var iso12 = Four.solve4DOF(Object.assign({}, BASE, { twistIn: 12 }));
setFlags({ __TEST_NO_CORIOLIS: false, __TEST_NO_TRANSSONIC: false, __TEST_NO_CAP: false });
line('Spin Drift isoliert (Coriolis aus, Wind 0, Transsonik aus) @800m:');
line('  RH 1:10" = ' + (sampleAt(isoRH, 800) ? sampleAt(isoRH, 800).windage : 'n/a') + ' cm (Ziel 10-14)');
line('  LH 1:10" = ' + (sampleAt(isoLH, 800) ? sampleAt(isoLH, 800).windage : 'n/a') + ' cm (Ziel negativ)');
line('  RH 1:12" = ' + (sampleAt(iso12, 800) ? sampleAt(iso12, 800).windage : 'n/a') + ' cm (Ziel < 1:10")');
line('');

console.log('\n===JSON===');
console.log(JSON.stringify({
  inputs: BASE,
  runs: {
    R1: r1.res.samples.filter(function (p) { return CHECKS.indexOf(p.distance) >= 0; }),
    R2: r2.res.samples.filter(function (p) { return CHECKS.indexOf(p.distance) >= 0; }),
    R3: r3.res.samples.filter(function (p) { return CHECKS.indexOf(p.distance) >= 0; }),
    R4_REF: refRows
  },
  atmo: r1.res.atmo, computeMs: { R1: r1.ms },
  spinDriftIsolated: { rh10: sampleAt(isoRH, 800), lh10: sampleAt(isoLH, 800), rh12: sampleAt(iso12, 800) }
}, null, 1));
