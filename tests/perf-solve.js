/* ============================================================================
   tests/perf-solve.js — Performance-Beleg Punkt 10 (Teil): solve4DOF-Laufzeit

   Aufruf:  node tests/perf-solve.js
   Exit:    0 = Median <= 50 ms und Plausibilitaets-Lauf ok,
            1 = Laden/Lauf fehlgeschlagen ODER Median > 50 ms (Warnschwelle)

   LADE-MUSTER: exakt das Browser-UMD-vm/fs-Muster aus tests/verify-physics.js
   (Gate 0.3, Z.171-180): vm-Kontext mit self/window, erst ballistics.js,
   dann ballistics-4dof.js, Engine = ctx.window.Ballistics4DOF. Damit wird
   dieselbe Engine gemessen, die die PWA im Browser ausfuehrt (statt Node-require).

   SETUP: .308 Win 168gr, alle Effekte an (transsonic/coriolis/eotvos/magnus).
   bulletLengthIn (1.24) ist Pflicht fuer SG/Magnus: fehlt das Feld, liefert
   solve4DOF sg=null + Warnung und Spin/Magnus-Deltas = 0 (vgl. verify-physics
   Gate G0.6) — deshalb hier gesetzt statt weggelassen.

   SCHWELLE: Median > 50 ms -> process.exitCode = 1 mit Hinweis. Die 50 ms
   sind eine Desktop-Referenz (Node auf dieser Maschine). Das Spec-Ziel
   "Mobile < 50 ms" (Punkt 10) wird hier nur dokumentiert, NICHT behauptet:
   Mobile-Geraete werden von diesem Node-Test nicht gemessen.
   Erwartung (Architekt-Vormessung, kein Gate): ~8 ms/Lauf auf Desktop.
   Timing wie verify-physics Gate D: process.hrtime.bigint(), 3 Warmup-Laeufe
   (nicht gezaehlt), 20 Messlaeufe, Median = Mittel der zwei mittleren Werte.
   ==========================================================================*/
'use strict';

var path = require('path');
var fs = require('fs');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var RUNS = 20;
var WARN_MEDIAN_MS = 50;

/* ------------------------------------------------------------ Engine laden */
var Engine = null, loadError = null;
try {
  var ctx = { console: console, Math: Math };
  ctx.self = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics.js'), 'utf8'), ctx,
    { filename: 'ballistics.js (browser-UMD)' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics-4dof.js'), 'utf8'), ctx,
    { filename: 'ballistics-4dof.js (browser-UMD)' });
  Engine = ctx.window.Ballistics4DOF;
  if (!Engine || typeof Engine.solve4DOF !== 'function') {
    throw new Error('Ballistics4DOF.solve4DOF nicht gefunden (ctx.window.Ballistics4DOF)');
  }
} catch (e) {
  loadError = e;
}

if (loadError) {
  console.log('[FAIL] Engine laden (vm/fs, wie verify-physics G0.3) = ' + loadError.message);
  console.log('       ballistics.js und ballistics-4dof.js muessen im Projektwurzel liegen.');
  process.exitCode = 1;
} else {

/* ------------------------------------------------------------------ Setup */
  var cfg = {
    v0Ms: 800, bc: 0.462, bcForm: 'g1',
    weightGr: 168, diameterIn: 0.308, bulletLengthIn: 1.24, twistIn: 10,
    tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0,
    windSpeedMs: 0, windDirDeg: 0,
    zeroDistanceM: 100, sightHeightIn: 2, stepM: 50, maxDistanceM: 1000,
    latitudeDeg: 48, azimuthDeg: 0, inclDeg: 0,
    transsonic: true, coriolis: true, eotvos: true, magnus: true
  };

  function num(v) { return (typeof v === 'number' && isFinite(v)) ? v : null; }
  function fmt(v, digits) {
    var n = num(v);
    return n === null ? 'null' : n.toFixed(digits);
  }
  function sampleAt(res, d) {
    if (!res || !Array.isArray(res.samples)) return null;
    for (var i = 0; i < res.samples.length; i++) {
      if (res.samples[i].distance === d) return res.samples[i];
    }
    return null;
  }
  function sget(res, d, field) {
    var s = sampleAt(res, d);
    return s ? num(s[field]) : null;
  }

  console.log('================================================================');
  console.log('perf-solve.js — solve4DOF Performance (Punkt 10, Teilbeleg)');
  console.log('Engine (Browser-UMD via vm/fs): Ballistics4DOF v' + Engine.version +
    ', Node ' + process.version + ', ' + process.platform);
  console.log('Setup: .308 Win 168gr, v0=800 m/s, G1 BC 0.462, 0-1000 m step 50,');
  console.log('       alle Effekte an, Wind 0, Zero 100 m, Visier 2 in, lat 48, az 0');
  console.log('================================================================');
  console.log('');

  /* ------------------------------------------------ Plausibilitaets-Lauf */
  var cardRes = null, cardErr = null;
  try { cardRes = Engine.solve4DOF(cfg); } catch (e) { cardErr = e; }
  var drop800 = cardRes ? sget(cardRes, 800, 'dropCm') : null;
  console.log('--- Plausibilitaet: 1 Lauf, alle Effekte an (Karten-Stichprobe) ---');
  if (cardErr || !cardRes || cardRes.ok !== true) {
    console.log('  [FAIL] solve4DOF ok=' + (cardRes ? cardRes.ok : 'null') +
      ', errors=' + JSON.stringify(cardRes && cardRes.errors ? cardRes.errors : (cardErr && cardErr.message)));
    process.exitCode = 1;
  } else {
    console.log('  ok = true, Samples = ' + cardRes.samples.length +
      ', sg = ' + fmt(cardRes.sg, 4) +
      ', Warnungen = ' + ((cardRes.warnings || []).length ? JSON.stringify(cardRes.warnings) : 'keine'));
    console.log('  @800 m: dropCm = ' + fmt(drop800, 2) + ' cm, v = ' + fmt(sget(cardRes, 800, 'v'), 2) +
      ' m/s, tof = ' + fmt(sget(cardRes, 800, 'time'), 4) + ' s, windageCm = ' +
      fmt(sget(cardRes, 800, 'windageCm'), 2) + ' cm');
    if (drop800 === null) {
      console.log('  [FAIL] Stichprobe @800 m fehlt/nicht endlich (dropCm = null)');
      process.exitCode = 1;
    } else {
      console.log('  [OK] Stichprobe @800 m vorhanden (kein Drop-Sollwert-Gate, nur Plausibilitaet)');
    }
  }
  console.log('');

  /* ----------------------------------------------------- Messreihe (20x) */
  console.log('--- Messreihe: ' + RUNS + ' Laeufe solve4DOF (3 Warmup, nicht gezaehlt) ---');
  for (var w = 0; w < 3; w++) {
    try { Engine.solve4DOF(cfg); } catch (e) { /* Warmup-Fehler zaehlt die Messreihe unten */ }
  }
  var times = [], messErr = null, lastRes = null;
  for (var r = 0; r < RUNS; r++) {
    var t0 = process.hrtime.bigint();
    try { lastRes = Engine.solve4DOF(cfg); } catch (e) { messErr = e; }
    var t1 = process.hrtime.bigint();
    if (messErr) break;
    times.push(Number(t1 - t0) / 1e6);
  }

  if (messErr || !lastRes || lastRes.ok !== true) {
    console.log('  [FAIL] Messlauf fehlgeschlagen: ' +
      (messErr ? messErr.message : 'ok=' + (lastRes && lastRes.ok)));
    process.exitCode = 1;
  } else {
    var sorted = times.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    var median = sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
    var sum = 0;
    for (var i = 0; i < times.length; i++) sum += times[i];
    var mean = sum / times.length;
    var max = sorted[sorted.length - 1];
    var min = sorted[0];

    console.log('  Laeufe = ' + times.length + '   (Einzelfall in ms, sortiert aufsteigend)');
    console.log('  ' + sorted.map(function (v) { return v.toFixed(3); }).join(', '));
    console.log('  Median = ' + median.toFixed(3) + ' ms');
    console.log('  Mittel = ' + mean.toFixed(3) + ' ms');
    console.log('  Max    = ' + max.toFixed(3) + ' ms   (Min = ' + min.toFixed(3) + ' ms)');

    if (median > WARN_MEDIAN_MS) {
      console.log('  [WARN] Median ' + median.toFixed(3) + ' ms > ' + WARN_MEDIAN_MS +
        ' ms (Desktop-Referenz) -> exitCode 1');
      console.log('         Hinweis: Schwelle ist Desktop/Node-Beleg; Mobile-Ziel < 50 ms');
      console.log('         (Spec Punkt 10) wird hier nicht gemessen/behauptet.');
      process.exitCode = 1;
    } else {
      console.log('  [OK] Median ' + median.toFixed(3) + ' ms <= ' + WARN_MEDIAN_MS +
        ' ms (Desktop-Referenz; Architekt-Erwartung ~8 ms/Lauf)');
      console.log('       Mobile-Ziel < 50 ms lt. Spec nur dokumentiert, hier nicht behauptet.');
    }
  }
  console.log('');
  console.log('================================================================');
  console.log('ERGEBNIS: ' + (process.exitCode ? 'FAIL (exitCode 1)' : 'PASS (exitCode 0)') +
    ' — Median/Mittel/Max siehe oben (Desktop-Referenz)');
  console.log('================================================================');
}
