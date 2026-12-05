/* ============================================================================
   tests/verify-physics.js — Gate-Prüfung für ballistics-4dof.js (v2.1.0)

   Aufruf:  node tests/verify-physics.js
   Exit:    0 = alle Gates erfüllt, 1 = mindestens ein FAIL

   ROBUSTHEIT (gegenüber der GLM-Fassung ergänzt)
   - Kein Absturz statt FAIL: alle Zugriffe auf Samples sind null-sicher.
   - Kein NaN/Infinity bei Division durch einen Kanalbetrag von 0. Ein
     wirkungsloser Schalter (Kanal = 0) wird als FAIL mit Klartext gemeldet,
     nicht als stiller Rechenfehler.
   - solve4DOF-Aufrufe sind gekapselt; eine Exception wird als FAIL gemeldet.
   - Monotonie-Prüfung benennt die Distanz, an der sie scheitert.

   GATES
   0  Abhängigkeitsvertrag (Node + Browser-UMD, Cd-Anker, Fehlerverhalten)
   A  Physik-Selbstkonsistenz (LOS-Identität, Geometrie, Transsonik)
   B  .308 168gr SMK — reine Messwerte, KEINE Drop-Anker
   C  Spin Drift + Kanal/Bahn-Konsistenz (M2)
   E  Wirksamkeit der Effekt-Schalter (M3) + Kanal-Konsistenz
   F  Wind, Neigung, G7 (M4)
   G  Abbruch-Limits, reachedM, null-Samples (M6/M7)
   H  Enddistanz bei nicht-teilendem stepM (M8)
   D  Performance, gemessen mit process.hrtime.bigint()

   Jede Zahl im Output stammt aus diesem Lauf. PASS/FAIL immer mit Rohzahl.
==========================================================================*/
'use strict';

var path = require('path');
var fs = require('fs');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var failures = 0;
var total = 0;

/* ------------------------------------------------------------------ Helfer */

function check(name, value, ok, detail) {
  total++;
  if (!ok) failures++;
  var line = '[' + (ok ? 'PASS' : 'FAIL') + '] ' + name + ' = ' + value;
  if (detail) line += '  (' + detail + ')';
  console.log(line);
}

/* Endliche Zahl oder null — nie undefined, nie NaN. */
function num(v) {
  return (typeof v === 'number' && isFinite(v)) ? v : null;
}

/* Null-sichere Formatierung: fehlende Werte erscheinen als "null". */
function fmt(v, digits) {
  var n = num(v);
  return n === null ? 'null' : n.toFixed(digits);
}

function near(actual, target, tol) {
  var a = num(actual);
  return a !== null && Math.abs(a - target) <= tol;
}

/* Gekapselter Solver-Aufruf: Exception wird zu ok:false statt Absturz. */
function solve(Engine, cfg, label) {
  try {
    var r = Engine.solve4DOF(cfg);
    if (!r || typeof r !== 'object') {
      return { ok: false, errors: ['solve4DOF lieferte kein Objekt (' + label + ')'], samples: [] };
    }
    if (!Array.isArray(r.samples)) r.samples = [];
    return r;
  } catch (e) {
    return { ok: false, errors: ['Exception in ' + label + ': ' + e.message], samples: [] };
  }
}

/* Sample-Suche ohne Throw. */
function sampleAt(res, d) {
  if (!res || !Array.isArray(res.samples)) return null;
  for (var i = 0; i < res.samples.length; i++) {
    if (res.samples[i].distance === d) return res.samples[i];
  }
  return null;
}

/* Feldzugriff null-sicher. */
function sget(res, d, field) {
  var s = sampleAt(res, d);
  if (!s) return null;
  return num(s[field]);
}

/* Relative Abweichung in Prozent — null, wenn der Bezugswert 0 ist.
   Genau hier erzeugte die GLM-Fassung NaN/Infinity bei einem No-Op-Schalter. */
function relPct(diff, reference) {
  var dd = num(diff), rr = num(reference);
  if (dd === null || rr === null || Math.abs(rr) < 1e-12) return null;
  return dd / Math.abs(rr) * 100;
}

function pctStr(p) { return p === null ? 'rel. n/a (Kanal = 0)' : p.toFixed(4) + ' %'; }

/* ------------------------------------------------------- Basiskonfiguration */
function baseConfig(overrides) {
  var c = {
    v0Ms: 780, bc: 0.462, bcForm: 'g1',
    weightGr: 168, diameterIn: 0.308, twistIn: 10,
    bulletLengthIn: 1.240,
    latitudeDeg: 47.0, azimuthDeg: 90, inclDeg: 0,
    tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0,
    windSpeedMs: 0, windDirDeg: 0,
    zeroDistanceM: 100, sightHeightIn: 1.5,
    stepM: 50, maxDistanceM: 1000,
    transsonic: true, coriolis: false, eotvos: false, magnus: false
  };
  if (overrides) for (var k in overrides) c[k] = overrides[k];
  return c;
}

/* =============================================================== Ladefehler */
var Ballistics = null, Engine = null, loadError = null;
try {
  Ballistics = require(path.join(ROOT, 'ballistics.js'));
  Engine = require(path.join(ROOT, 'ballistics-4dof.js'));
} catch (e) {
  loadError = e;
}

if (loadError) {
  console.log('[FAIL] Module laden = ' + loadError.message);
  console.log('       ballistics.js und ballistics-4dof.js muessen im Projektwurzel liegen.');
  console.log('ERGEBNIS: 0/1 Checks PASS, 1 FAIL');
  process.exit(1);
}

/* Cd-Lookup: beide ballistics.js-Varianten werden akzeptiert. */
function cdOf(form, mach) {
  if (typeof Ballistics.cd === 'function') return Ballistics.cd(form, mach);
  if (typeof Ballistics.getCd === 'function') return Ballistics.getCd(mach, form);
  throw new Error('ballistics.js stellt weder cd(form,mach) noch getCd(mach,form) bereit');
}

console.log('================================================================');
console.log('ballistics-4dof.js v' + Engine.version + ' — Gate-Verifikation');
console.log('Node ' + process.version + ', ' + process.platform);
console.log('================================================================');
console.log('');

/* ============================================================ GATE 0 */
console.log('--- GATE 0: Abhaengigkeitsvertrag (Node + Browser) ---');
console.log('');

check('G0.1 Node require ballistics-4dof.js',
  'geladen, version=' + Engine.version,
  typeof Engine.solve4DOF === 'function' && typeof Engine.transonicBcFactor === 'function',
  'solve4DOF + transonicBcFactor exportiert');

var cd1 = null, cd2 = null, cd7 = null, cdErr = null;
try { cd1 = cdOf('g1', 1.0); cd2 = cdOf('g1', 2.0); cd7 = cdOf('g7', 1.0); }
catch (e) { cdErr = e.message; }
console.log('  ballistics.js G1 Cd(1.0) = ' + fmt(cd1, 4) + '  [Soll 0.4805]');
console.log('  ballistics.js G1 Cd(2.0) = ' + fmt(cd2, 4) + '  [Soll 0.5934]');
console.log('  ballistics.js G7 Cd(1.0) = ' + fmt(cd7, 4) + '  [Referenz 0.3803]');
check('G0.2a G1 Cd(M=1.0) = 0.4805', fmt(cd1, 4), cd1 === 0.4805, cdErr || 'BRL-Referenz');
check('G0.2b G1 Cd(M=2.0) = 0.5934', fmt(cd2, 4), cd2 === 0.5934, cdErr || 'BRL-Referenz');

/* Browser-UMD via vm: muss bitidentisch zu Node rechnen. */
var dropNode = sget(solve(Engine, baseConfig(), 'node'), 800, 'dropCm');
var dropBrowser = null, umdErr = null;
try {
  var ctx = { console: console, Math: Math };
  ctx.self = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics.js'), 'utf8'), ctx,
    { filename: 'ballistics.js (browser-UMD)' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics-4dof.js'), 'utf8'), ctx,
    { filename: 'ballistics-4dof.js (browser-UMD)' });
  var EngineBrowser = ctx.window.Ballistics4DOF;
  dropBrowser = sget(solve(EngineBrowser, baseConfig(), 'browser'), 800, 'dropCm');
} catch (e) { umdErr = e.message; }

var diffNB = (dropNode !== null && dropBrowser !== null)
  ? Math.abs(dropNode - dropBrowser) : null;
console.log('  drop@800 Node    = ' + fmt(dropNode, 10) + ' cm');
console.log('  drop@800 Browser = ' + fmt(dropBrowser, 10) + ' cm' +
  (diffNB !== null ? '  (Diff ' + diffNB.toExponential(2) + ')' : ''));
check('G0.3 Browser-UMD identisch zu Node (tol 1e-9)',
  diffNB === null ? 'null' : diffNB.toExponential(2),
  diffNB !== null && diffNB <= 1e-9, umdErr || 'Bitidentitaet');

/* Laden ohne Abhaengigkeit muss werfen. */
var threw = null;
try {
  var ctxBare = { console: console, Math: Math };
  ctxBare.self = ctxBare; ctxBare.window = ctxBare;
  vm.createContext(ctxBare);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics-4dof.js'), 'utf8'), ctxBare,
    { filename: 'ballistics-4dof.js (ohne ballistics.js)' });
} catch (e) { threw = e; }
check('G0.4 Engine ohne ballistics.js wirft beim Laden',
  threw ? ('Error: ' + String(threw.message).slice(0, 70) + '...') : 'KEIN Wurf',
  threw !== null && String(threw.message).indexOf('ballistics.js') !== -1,
  'Message enthaelt "ballistics.js"');

/* Pflichtfeld fehlt -> ok:false mit Feldname. */
var cfgNoV0 = baseConfig(); delete cfgNoV0.v0Ms;
var resNoV0 = solve(Engine, cfgNoV0, 'ohne v0Ms');
var errList = Array.isArray(resNoV0.errors) ? resNoV0.errors : [];
console.log('  ohne v0Ms -> ok = ' + resNoV0.ok + ', errors = ' + JSON.stringify(errList));
check('G0.5a fehlendes Pflichtfeld v0Ms -> ok:false', String(resNoV0.ok),
  resNoV0.ok === false && errList.length > 0);
check('G0.5b Fehlertext nennt das Feld', String(errList[0]),
  errList.length > 0 && String(errList[0]).indexOf('v0Ms') !== -1);

/* bulletLengthIn fehlt -> sg:null + Warnung + Deltas 0. */
var cfgNoLen = baseConfig({ magnus: true }); delete cfgNoLen.bulletLengthIn;
var resNoLen = solve(Engine, cfgNoLen, 'ohne bulletLengthIn');
var sdNoLen = sget(resNoLen, 800, 'spinDriftCm');
var mgNoLen = sget(resNoLen, 800, 'magnusCm');
console.log('  ohne bulletLengthIn -> sg = ' + resNoLen.sg +
  ', warnings = ' + JSON.stringify(resNoLen.warnings || []));
console.log('  spinDriftCm@800 = ' + fmt(sdNoLen, 4) + ', magnusCm@800 = ' + fmt(mgNoLen, 4));
check('G0.6 fehlendes bulletLengthIn -> sg:null + Warnung + Deltas 0',
  'sg=' + resNoLen.sg + ', spinDrift=' + fmt(sdNoLen, 2) + ', magnus=' + fmt(mgNoLen, 2),
  resNoLen.ok === true && resNoLen.sg === null &&
  (resNoLen.warnings || []).length > 0 && sdNoLen === 0 && mgNoLen === 0);
console.log('');

/* ============================================================ GATE A */
console.log('--- GATE A: Physik-Selbstkonsistenz ---');
console.log('');

var resA1 = solve(Engine, baseConfig(), 'A1');
var dropZ = sget(resA1, 100, 'dropCm');
console.log('  A1: drop(100 m, alle Effekte aus) = ' + fmt(dropZ, 6) + ' cm  [Soll 0.00 ±0.01]');
check('A1 drop(Z) = 0.00 ±0.01', fmt(dropZ, 4), near(dropZ, 0, 0.01));

var resA2h4 = solve(Engine, baseConfig({ sightHeightIn: 4 / 2.54 }), 'A2 h4');
var resA2h0 = solve(Engine, baseConfig({ sightHeightIn: 0 }), 'A2 h0');
var d4 = sget(resA2h4, 800, 'dropCm'), d0 = sget(resA2h0, 800, 'dropCm');
var dA2 = (d4 !== null && d0 !== null) ? d4 - d0 : null;
console.log('  A2: drop(h=4cm)@800 = ' + fmt(d4, 4) + ' cm, drop(h=0)@800 = ' + fmt(d0, 4) + ' cm');
console.log('  A2: Differenz = ' + fmt(dA2, 4) + ' cm  [Soll -28.00 ±0.5 = h*(1-800/Z)]');
check('A2 drop(h4)-drop(h0)@800 = -28.00 ±0.5', fmt(dA2, 4), near(dA2, -28.0, 0.5));

/* Transsonik bei v0 = 420 m/s: Fenster wird FRUEH durchflogen, nicht bei 800 m. */
var resA3on = solve(Engine, baseConfig({ v0Ms: 420, transsonic: true }), 'A3 an');
var resA3off = solve(Engine, baseConfig({ v0Ms: 420, transsonic: false }), 'A3 aus');
var dOn = sget(resA3on, 800, 'dropCm'), dOff = sget(resA3off, 800, 'dropCm');
var dA3 = (dOn !== null && dOff !== null) ? dOn - dOff : null;
var mach800 = sget(resA3on, 800, 'mach');

var resScan = solve(Engine, baseConfig({ v0Ms: 420, stepM: 10, maxDistanceM: 800 }), 'A3 Scan');
var winEntry = null, winExit = null;
for (var iW = 0; iW < resScan.samples.length; iW++) {
  var sm = resScan.samples[iW], m = num(sm.mach);
  if (m === null) continue;
  if (winEntry === null && m < 1.2) winEntry = sm.distance;
  if (winExit === null && m < 0.8) winExit = sm.distance;
}
console.log('  A3a: v0 = 420 m/s; Fenster Mach 0.8-1.2 durchflogen zwischen ca. ' +
  winEntry + ' m und ca. ' + winExit + ' m (Sample-Raster 10 m, gemessen)');
console.log('  A3a: mach@800 = ' + fmt(mach800, 3) +
  ' (unterhalb des Fensters — die Delle wirkt frueher im Flug)');
console.log('  A3a: drop@800 an = ' + fmt(dOn, 2) + ' cm, aus = ' + fmt(dOff, 2) + ' cm');
console.log('  A3a: dDrop@800 = ' + fmt(dA3, 2) + ' cm  [Soll > 5 cm]');
check('A3a dDrop@800 (transsonic an vs aus, v0=420) > 5 cm', fmt(dA3, 2),
  dA3 !== null && dA3 > 5);

var f10 = Engine.transonicBcFactor(1.0), f08 = Engine.transonicBcFactor(0.8);
var f12 = Engine.transonicBcFactor(1.2), f07 = Engine.transonicBcFactor(0.7);
var f13 = Engine.transonicBcFactor(1.3);
var redAt1 = 1 - f10;
console.log('  A3b: factor(1.0) = ' + f10.toFixed(15) + ' -> Reduktion ' + (redAt1 * 100).toFixed(12) + ' %');
console.log('  A3b: factor(0.8) = ' + f08.toFixed(15) + ', factor(1.2) = ' + f12.toFixed(15));
console.log('  A3b: factor(0.7) = ' + f07 + ', factor(1.3) = ' + f13 + ' (ausserhalb Fenster)');
check('A3b 1 - factor(1.0) = 0.125 exakt', redAt1.toFixed(15), redAt1 === 0.125);
check('A3b factor(0.8) = 1.0 exakt', f08.toFixed(15), f08 === 1.0);
check('A3b factor(1.2) = 1.0 exakt', f12.toFixed(15), f12 === 1.0);
check('A3b ausserhalb Fenster = 1.0 exakt', 'f(0.7)=' + f07 + ' f(1.3)=' + f13,
  f07 === 1.0 && f13 === 1.0);
console.log('');

/* ============================================================ GATE B */
console.log('--- GATE B: .308 Win 168gr SMK, G1 0.462, v0 780 m/s, Zero 100 m,');
console.log('    Visierhoehe 1.5 in, 15 C, 1013.25 hPa, 50% RH, 0 m — reine Messwerte.');
console.log('    KEINE Drop-Anker definiert (alte Anker als falsch zurueckgezogen).');
console.log('');

var resB = solve(Engine, baseConfig(), 'B');
if (!resB.ok) console.log('  FEHLER: ' + JSON.stringify(resB.errors));
console.log('  atmo: rho = ' + fmt(resB.atmo && resB.atmo.rho, 6) +
  ' kg/m^3, Schallgeschwindigkeit = ' + fmt(resB.atmo && resB.atmo.soundSpeed, 3) +
  ' m/s, Druck = ' + fmt(resB.atmo && resB.atmo.pressure, 2) + ' hPa');
console.log('  SG (bulletLengthIn = 1.240, 1:10") = ' + fmt(resB.sg, 4) + '  [Referenz ≈ 2.29]');
console.log('  Warnungen: ' + ((resB.warnings || []).length ? JSON.stringify(resB.warnings) : 'keine'));
console.log('');
console.log('  Distanz |   v [m/s] |  time [s] |  Mach |  drop [cm] | windage [cm]');
for (var iB = 0; iB < resB.samples.length; iB++) {
  var row = resB.samples[iB];
  if (row.distance % 100 !== 0) continue;
  console.log('  ' + String(row.distance).padStart(6) + ' m | ' +
    fmt(row.v, 2).padStart(9) + ' | ' + fmt(row.time, 4).padStart(9) + ' | ' +
    fmt(row.mach, 3).padStart(5) + ' | ' + fmt(row.dropCm, 2).padStart(10) + ' | ' +
    fmt(row.windageCm, 2).padStart(12));
}
console.log('');
console.log('  Messwerte (informativ, kein Gate):');
console.log('    drop@300 = ' + fmt(sget(resB, 300, 'dropCm'), 2) + ' cm');
console.log('    drop@500 = ' + fmt(sget(resB, 500, 'dropCm'), 2) + ' cm');
console.log('    drop@800 = ' + fmt(sget(resB, 800, 'dropCm'), 2) + ' cm');
console.log('    v@800    = ' + fmt(sget(resB, 800, 'v'), 2) + ' m/s');
console.log('    tof@800  = ' + fmt(sget(resB, 800, 'time'), 4) + ' s');
check('B.sg SG ≈ 2.29 ± 0.05 (echte Laenge 1.240 in)', fmt(resB.sg, 4),
  near(resB.sg, 2.29, 0.05), 'Miller Twist Rule');
console.log('');

/* ============================================================ GATE C */
console.log('--- GATE C: Spin Drift (Litz geschlossen auf derselben Bahn) ---');
console.log('');

var resC10 = solve(Engine, baseConfig({ magnus: true }), 'C 1:10');
var sd10 = sget(resC10, 800, 'spinDriftCm');
var wd10 = sget(resC10, 800, 'windageCm');
var tC = sget(resC10, 800, 'time');
var sgC = num(resC10.sg);
var litzClosed = (sgC !== null && tC !== null)
  ? 1.25 * (sgC + 1.2) * Math.pow(tC, 1.83) * 2.54 : null;
var relDiffC = relPct(sd10 !== null && litzClosed !== null ? Math.abs(sd10 - litzClosed) : null, litzClosed);
console.log('  SG = ' + fmt(sgC, 4) + ', tof@800 = ' + fmt(tC, 4) + ' s');
console.log('  spinDriftCm@800 = ' + fmt(sd10, 3) + ' cm  [Band 18-28]');
console.log('  Litz geschlossen 1.25*(SG+1.2)*tof^1.83 = ' + fmt(litzClosed, 3) + ' cm');
console.log('  Abweichung Feld vs geschlossen = ' + pctStr(relDiffC));

var sd12 = sget(solve(Engine, baseConfig({ magnus: true, twistIn: 12 }), 'C 1:12'), 800, 'spinDriftCm');
var sdL = sget(solve(Engine, baseConfig({ magnus: true, twistIn: -10 }), 'C LH'), 800, 'spinDriftCm');
console.log('  1:12" Rechtsdrall: ' + fmt(sd12, 3) + ' cm');
console.log('  1:10" Linksdrall:  ' + fmt(sdL, 3) + ' cm');

var m2diff = (wd10 !== null && sd10 !== null) ? Math.abs(wd10 - sd10) : null;
console.log('  M2: windageCm@800 = ' + fmt(wd10, 4) + ', spinDriftCm@800 = ' + fmt(sd10, 4) +
  ', |Differenz| = ' + fmt(m2diff, 6) + ' cm  [Grenze 0.1]');

check('C.1 Spin Drift @800 im Band 18-28 cm', fmt(sd10, 3),
  sd10 !== null && sd10 >= 18 && sd10 <= 28);
check('C.2 Feld = Litz geschlossen (±1 %)', pctStr(relDiffC),
  relDiffC !== null && relDiffC <= 1.0);
check('C.3 Linksdrall negativ', fmt(sdL, 3), sdL !== null && sdL < 0);
check('C.4 |1:10| > |1:12|', fmt(sd10, 3) + ' > ' + fmt(sd12, 3),
  sd10 !== null && sd12 !== null && Math.abs(sd10) > Math.abs(sd12));
check('C.5 (M2) |windageCm - spinDriftCm| <= 0.1 cm @800, Wind 0', fmt(m2diff, 6),
  m2diff !== null && m2diff <= 0.1,
  'windage=' + fmt(wd10, 4) + ' spinDrift=' + fmt(sd10, 4));
console.log('');

/* ============================================================ GATE E */
console.log('--- GATE E: Schalter-Wirksamkeit (je an/aus, Rohzahlen) ---');
console.log('');

/* --- Coriolis: sichtbar im windageCm, kein Zero-Bezug --- */
var resCorOn = solve(Engine, baseConfig({ coriolis: true }), 'E cor an');
var resCorOff = solve(Engine, baseConfig({ coriolis: false }), 'E cor aus');
var wOn = sget(resCorOn, 800, 'windageCm'), wOff = sget(resCorOff, 800, 'windageCm');
var dWcor = (wOn !== null && wOff !== null) ? wOn - wOff : null;
var chCor = sget(resCorOn, 800, 'coriolisCm');
var errCor = (dWcor !== null && chCor !== null) ? Math.abs(dWcor - chCor) : null;
var corNonZero = chCor !== null && Math.abs(chCor) > 1e-9;
var relCor = relPct(errCor, chCor);
console.log('  Coriolis (lat +47, azimuth 90, Wind 0):');
console.log('    windageCm@800 an = ' + fmt(wOn, 4) + ', aus = ' + fmt(wOff, 4));
console.log('    Δwindage@800 (an-aus) = ' + fmt(dWcor, 4) + ' cm');
console.log('    Kanal coriolisCm@800  = ' + fmt(chCor, 4) + ' cm');
console.log('    |Δwindage - Kanal|    = ' + fmt(errCor, 6) + ' cm (' + pctStr(relCor) + ')');
var chCorS = sget(solve(Engine, baseConfig({ coriolis: true, latitudeDeg: -47 }), 'E cor Sued'), 800, 'coriolisCm');
console.log('    Kanal bei lat -47     = ' + fmt(chCorS, 4) + ' cm (Suedhalbkugel)');

check('E.1 Coriolis-Schalter wirkt (|Δwindage| @800 > 1 cm)', fmt(dWcor, 4),
  dWcor !== null && Math.abs(dWcor) > 1);
check('E.2 Kanal = Bahn-Differenz (±1 %)', fmt(errCor, 6) + ' cm / ' + pctStr(relCor),
  corNonZero && errCor !== null && errCor <= 0.01 * Math.abs(chCor),
  corNonZero ? 'Grenze 1 % des Kanals' : 'Kanal = 0 -> Schalter wirkungslos (No-Op)');
check('E.3 Coriolis-Vorzeichen: Nord > 0, Sued < 0',
  'N=' + fmt(chCor, 4) + ' S=' + fmt(chCorS, 4),
  chCor !== null && chCorS !== null && chCor > 0 && chCorS < 0);

/* --- Eötvös: dropCm ist auf die Visierlinie der EIGENEN Bahn bezogen.
       Δdrop(d) = -(δy(d) - δy(Z)*d/Z). Der Kanal berichtet das rohe δy(d). --- */
var resEotOn = solve(Engine, baseConfig({ eotvos: true }), 'E eot an');
var resEotOff = solve(Engine, baseConfig({ eotvos: false }), 'E eot aus');
var dEon = sget(resEotOn, 800, 'dropCm'), dEoff = sget(resEotOff, 800, 'dropCm');
var dDrop = (dEon !== null && dEoff !== null) ? dEon - dEoff : null;
var chE800 = sget(resEotOn, 800, 'eotvosCm');
var chE100 = sget(resEotOn, 100, 'eotvosCm');
var geomTerm = chE100 !== null ? chE100 * (800 / 100) : null;
var errEot = (dDrop !== null && chE800 !== null && geomTerm !== null)
  ? Math.abs(dDrop + (chE800 - geomTerm)) : null;
var eotNonZero = chE800 !== null && Math.abs(chE800) > 1e-9;
var relEot = relPct(errEot, chE800);
console.log('  Eoetvoes (lat +47, Wind 0):');
console.log('    dropCm@800 an = ' + fmt(dEon, 4) + ', aus = ' + fmt(dEoff, 4));
console.log('    Δdrop@800 (an-aus) = ' + fmt(dDrop, 4) + ' cm');
console.log('    Kanal eotvosCm@800 = ' + fmt(chE800, 4) + ' cm (positiv = Auftrieb)');
console.log('    Kanal @100 (Zero)  = ' + fmt(chE100, 6) + ' cm -> Zero-Versatz @800 = ' + fmt(geomTerm, 4) + ' cm');
console.log('    |Δdrop + (Kanal - Versatz)| = ' + fmt(errEot, 6) + ' cm (' + pctStr(relEot) + ')');

var eot90 = chE800;
var eot270 = sget(solve(Engine, baseConfig({ eotvos: true, azimuthDeg: 270 }), 'E az270'), 800, 'eotvosCm');
var eot0 = sget(solve(Engine, baseConfig({ eotvos: true, azimuthDeg: 0 }), 'E az0'), 800, 'eotvosCm');
var eot180 = sget(solve(Engine, baseConfig({ eotvos: true, azimuthDeg: 180 }), 'E az180'), 800, 'eotvosCm');
console.log('    nach Azimut: 0=' + (eot0 === null ? 'null' : eot0.toExponential(3)) +
  ' 90=' + fmt(eot90, 4) + ' 180=' + (eot180 === null ? 'null' : eot180.toExponential(3)) +
  ' 270=' + fmt(eot270, 4) + ' cm');
console.log('    (az 0/180: Fließkomma-Rauschen von sin(pi) ~1e-16 cm, Grenze 1e-9)');

check('E.4 Eoetvoes-Schalter wirkt (|Δdrop| @800 > 1 cm)', fmt(dDrop, 4),
  dDrop !== null && Math.abs(dDrop) > 1);
check('E.5 Kanal = Bahn-Differenz inkl. Zero-Versatz (±1 %)',
  fmt(errEot, 6) + ' cm / ' + pctStr(relEot),
  eotNonZero && errEot !== null && errEot <= 0.01 * Math.abs(chE800),
  eotNonZero ? 'Grenze 1 % des Kanals' : 'Kanal = 0 -> Schalter wirkungslos (No-Op)');
check('E.6 Vorzeichen: Ost(90)>0, West(270)<0, Nord/Sued ≈0 (<=1e-9)',
  '90=' + fmt(eot90, 4) + ' 270=' + fmt(eot270, 4),
  eot90 !== null && eot270 !== null && eot0 !== null && eot180 !== null &&
  eot90 > 0 && eot270 < 0 && Math.abs(eot0) <= 1e-9 && Math.abs(eot180) <= 1e-9);
console.log('');

/* ============================================================ GATE F */
console.log('--- GATE F: Wind / Neigung / G7 (Rohzahlen, keine Anker) ---');
console.log('');

var resWind = solve(Engine, baseConfig({ windSpeedMs: 5, windDirDeg: 90 }), 'F Wind');
var wW = sget(resWind, 800, 'windageCm');
var vW = sget(resWind, 800, 'v');
var tofW = sget(resWind, 800, 'time');
var lagCm = tofW !== null ? 5 * (tofW - 800 / 780) * 100 : null;
console.log('  Wind 5 m/s aus 90° (aus Rechts), magnus/cor/eot aus:');
console.log('    windageCm@800 = ' + fmt(wW, 3) + ' cm (negativ = nach links)');
console.log('    v@800 = ' + fmt(vW, 2) + ' m/s (ohne Wind: ' + fmt(sget(resB, 800, 'v'), 2) + ')');
console.log('    tof@800 = ' + fmt(tofW, 4) + ' s; Lag-Time-Naeherung w*(tof-d/v0) = ' +
  fmt(lagCm, 1) + ' cm (informativ)');
check('F.1 Querschnittswind aus Rechts driftet links', fmt(wW, 3), wW !== null && wW < 0);

var resUp = solve(Engine, baseConfig({ inclDeg: 15 }), 'F bergauf');
var resDn = solve(Engine, baseConfig({ inclDeg: -15 }), 'F bergab');
var vFlat = sget(resB, 800, 'v'), tFlat = sget(resB, 800, 'time');
var vUp = sget(resUp, 800, 'v'), tUp = sget(resUp, 800, 'time');
console.log('  Neigung +15° / -15°, sonst wie Gate B:');
console.log('    drop@100 bergauf = ' + fmt(sget(resUp, 100, 'dropCm'), 4) + ' cm  [Soll 0 ±0.01]');
console.log('    drop@800 bergauf = ' + fmt(sget(resUp, 800, 'dropCm'), 2) +
  ' cm, bergab = ' + fmt(sget(resDn, 800, 'dropCm'), 2) +
  ' cm (flach: ' + fmt(sget(resB, 800, 'dropCm'), 2) + ')');
console.log('    v@800 bergauf = ' + fmt(vUp, 2) + ' m/s (flach: ' + fmt(vFlat, 2) + ')');
console.log('    tof@800 bergauf = ' + fmt(tUp, 4) + ' s (flach: ' + fmt(tFlat, 4) + ')');
check('F.2 LOS-Zero gilt geneigt (drop@100 = 0 ±0.01, incl 15°)',
  fmt(sget(resUp, 100, 'dropCm'), 4), near(sget(resUp, 100, 'dropCm'), 0, 0.01));
check('F.3 Bergauf: tof > flach UND v < flach',
  'tof ' + fmt(tUp, 4) + ' > ' + fmt(tFlat, 4) + ', v ' + fmt(vUp, 2) + ' < ' + fmt(vFlat, 2),
  tUp !== null && tFlat !== null && vUp !== null && vFlat !== null &&
  tUp > tFlat && vUp < vFlat);

var resG7 = solve(Engine, baseConfig({ bcForm: 'g7', bc: 0.231 }), 'F G7');
var monoOk = true, monoWhy = 'alle Samples streng fallend';
for (var iG = 1; iG < resG7.samples.length; iG++) {
  var a = num(resG7.samples[iG].v), b = num(resG7.samples[iG - 1].v);
  if (a === null || b === null) {
    monoOk = false;
    monoWhy = 'null-Geschwindigkeit bei ' + resG7.samples[iG].distance + ' m';
    break;
  }
  if (!(a < b)) {
    monoOk = false;
    monoWhy = 'nicht fallend bei ' + resG7.samples[iG].distance + ' m (' + b.toFixed(2) + ' -> ' + a.toFixed(2) + ')';
    break;
  }
}
console.log('  G7-Bahn, BC 0.231 (Sierra-Konversion 168gr SMK):');
console.log('    v@800 = ' + fmt(sget(resG7, 800, 'v'), 2) + ' m/s, mach = ' +
  fmt(sget(resG7, 800, 'mach'), 3) + ', tof = ' + fmt(sget(resG7, 800, 'time'), 4) + ' s');
var dG7 = sget(resG7, 800, 'dropCm'), dG1 = sget(resB, 800, 'dropCm');
console.log('    drop@800 = ' + fmt(dG7, 2) + ' cm (G1 0.462: ' + fmt(dG1, 2) +
  ', Differenz ' + fmt(dG7 !== null && dG1 !== null ? dG7 - dG1 : null, 2) + ' cm)');
console.log('    v monoton fallend: ' + monoOk + ' (' + monoWhy + ')');
check('F.4 G7-Bahn laeuft ok und v monoton fallend', String(monoOk),
  resG7.ok === true && monoOk, monoWhy);
console.log('');

/* ============================================================ GATE G */
console.log('--- GATE G: Abbruch-Limits + null-Samples (M6/M7) ---');
console.log('');

var K = Engine.constants || {};
console.log('  Konstanten: MAX_TIME_S = ' + K.MAX_TIME_S + ', MAX_STEPS = ' + K.MAX_STEPS);
check('G.1 Limits exportiert (30 s / 200000)', K.MAX_TIME_S + ' / ' + K.MAX_STEPS,
  K.MAX_TIME_S === 30 && K.MAX_STEPS === 200000);

var resG = solve(Engine, baseConfig({ inclDeg: 90, maxDistanceM: 20000, stepM: 500 }), 'G Extrem');
var gWarn = (resG.warnings || []).join(' ');
console.log('  Extremlauf: inclDeg = 90°, maxDistanceM = 20000 m, stepM = 500 m');
console.log('    ok = ' + resG.ok + ', warnings = ' + JSON.stringify(resG.warnings || []));
console.log('    Sample @1000 m:   v = ' + fmt(sget(resG, 1000, 'v'), 2) +
  ', dropCm = ' + fmt(sget(resG, 1000, 'dropCm'), 2));
console.log('    Sample @20000 m:  v = ' + fmt(sget(resG, 20000, 'v'), 2) +
  ', dropCm = ' + fmt(sget(resG, 20000, 'dropCm'), 2) +
  ', time = ' + fmt(sget(resG, 20000, 'time'), 4) + '  (jenseits der Bahn -> null)');
var reachedMatch = /reachedM=([0-9.]+)/.exec(gWarn);
check('G.2 Abbruch vor maxDistanceM -> Warning mit reachedM',
  reachedMatch ? ('reachedM=' + reachedMatch[1] + ' m') : 'KEINE Warning',
  resG.ok === true && reachedMatch !== null);
check('G.3 Samples jenseits der Bahn sind null (nichts erfunden)',
  'v@20000=' + fmt(sget(resG, 20000, 'v'), 2) + ' dropCm@20000=' + fmt(sget(resG, 20000, 'dropCm'), 2),
  sampleAt(resG, 20000) !== null &&
  sget(resG, 20000, 'v') === null && sget(resG, 20000, 'dropCm') === null &&
  sget(resG, 20000, 'time') === null && sget(resG, 1000, 'v') !== null);
console.log('');

/* ============================================================ GATE H */
console.log('--- GATE H: Enddistanz bei stepM = 30 m, maxDistanceM = 1000 m (M8) ---');
console.log('');
var resH = solve(Engine, baseConfig({ stepM: 30 }), 'H');
var lastH = resH.samples.length ? resH.samples[resH.samples.length - 1] : null;
var prevH = resH.samples.length > 1 ? resH.samples[resH.samples.length - 2] : null;
console.log('  Sample-Anzahl = ' + resH.samples.length + ', letzte Distanzen: ... ' +
  (prevH ? prevH.distance : 'n/a') + ' m, ' + (lastH ? lastH.distance : 'n/a') + ' m');
console.log('  drop@1000 = ' + fmt(lastH && lastH.dropCm, 2) + ' cm, v@1000 = ' +
  fmt(lastH && lastH.v, 2) + ' m/s');
check('H.1 Letztes Sample liegt bei maxDistanceM (1000 m)',
  lastH ? String(lastH.distance) : 'null', lastH !== null && lastH.distance === 1000);
console.log('');

/* ============================================================ GATE D */
console.log('--- GATE D: Performance (gemessen, process.hrtime.bigint()) ---');
console.log('');
var cfgD = baseConfig({ magnus: true, coriolis: true, eotvos: true });
for (var w = 0; w < 3; w++) solve(Engine, cfgD, 'D warmup');
var timesD = [], resD = null;
for (var r = 0; r < 20; r++) {
  var t0 = process.hrtime.bigint();
  resD = solve(Engine, cfgD, 'D mess');
  var t1 = process.hrtime.bigint();
  timesD.push(Number(t1 - t0) / 1e6);
}
timesD.sort(function (a, b) { return a - b; });
var medianD = timesD[Math.floor(timesD.length / 2)];
console.log('  Konfiguration: Gate-B-Basis, alle Effekte an, 0-1000 m, dt = ' + (K.DT || 0.001) + ' s');
console.log('  20 Laeufe, Median = ' + medianD.toFixed(3) + ' ms, Maximum = ' +
  timesD[timesD.length - 1].toFixed(3) + ' ms, Minimum = ' + timesD[0].toFixed(3) + ' ms');
console.log('  Samples = ' + (resD ? resD.samples.length : 0) + '; Sampling per Binaersuche O(m*log n)');
check('D Berechnung 1000 m < 50 ms (Median, hrtime.bigint)', medianD.toFixed(3) + ' ms',
  medianD < 50);
console.log('');

/* ============================================================ Ergebnis */
console.log('================================================================');
console.log('ERGEBNIS: ' + (total - failures) + '/' + total + ' Checks PASS, ' + failures + ' FAIL');
console.log('================================================================');
process.exit(failures > 0 ? 1 : 0);