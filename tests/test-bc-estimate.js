/* ============================================================================
   tests/test-bc-estimate.js — Ground-Truth-Test für ballistics-bc-estimate.js

   Aufruf:  node tests/test-bc-estimate.js
   Exit:    0 = alle Checks PASS, 1 = mindestens ein FAIL

   Lade-Muster wie in tests/verify-physics.js: ballistics.js + 
   ballistics-4dof.js (+ ballistics-bc-estimate.js) werden per vm/fs in
   einen Browser-Kontext geladen (ctx.self = ctx.window = ctx) und über
   ctx.window.* benutzt.

   HINWEIS: Das Beispiel aus der Arbeitsanweisung (v0=780, v100=739,
   v200=622) ist physikalisch inkonsistent (v200 viel zu niedrig) und wird
   NICHT als Erfolgskriterium getestet. Stattdessen dient ein mit der
   Engine selbst erzeugter Ground Truth (bcG1=0.462) als Sollwert.
   ==========================================================================*/
'use strict';

var path = require('path');
var fs = require('fs');
var vm = require('vm');

var ROOT = path.join(__dirname, '..');
var failures = 0;
var total = 0;

function check(name, ist, ok, soll) {
  total++;
  if (!ok) failures++;
  var line = '[' + (ok ? 'PASS' : 'FAIL') + '] ' + name + ' = ' + ist;
  if (soll) line += '  (Soll: ' + soll + ')';
  console.log(line);
}

function num(v) {
  return (typeof v === 'number' && isFinite(v)) ? v : null;
}

function fmt(v, digits) {
  var n = num(v);
  return n === null ? 'null' : n.toFixed(digits);
}

/* Lade-Muster exakt wie tests/verify-physics.js (Browser-UMD via vm). */
var Engine = null, Estimator = null, loadError = null;
try {
  var ctx = { console: console, Math: Math };
  ctx.self = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics.js'), 'utf8'), ctx,
    { filename: 'ballistics.js (browser-UMD)' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics-4dof.js'), 'utf8'), ctx,
    { filename: 'ballistics-4dof.js (browser-UMD)' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics-bc-estimate.js'), 'utf8'), ctx,
    { filename: 'ballistics-bc-estimate.js (browser-UMD)' });
  Engine = ctx.window.Ballistics4DOF;
  Estimator = ctx.window.BallisticsBcEstimate;
} catch (e) {
  loadError = e;
}

if (loadError || !Engine || typeof Engine.solve4DOF !== 'function' ||
    !Estimator || typeof Estimator.estimateBcFromMeasurements !== 'function') {
  console.log('[FAIL] Module laden = ' +
    (loadError ? loadError.message : 'BallisticsBcEstimate nicht verfuegbar'));
  console.log('ERGEBNIS: 0/1 Checks PASS, 1 FAIL');
  process.exit(1);
}

console.log('================================================================');
console.log('ballistics-bc-estimate.js v' + Estimator.version + ' — BC-Schaetzung');
console.log('Node ' + process.version + ', ' + process.platform);
console.log('================================================================');
console.log('');

check('Laden (Browser-UMD via vm wie verify-physics.js)',
  'BallisticsBcEstimate geladen, version=' + Estimator.version, true,
  'window.BallisticsBcEstimate.estimateBcFromMeasurements vorhanden');

/* ------------------------------------------------- Ground Truth erzeugen */
var BC_G1_TRUE = 0.462;
var groundCfg = {
  v0Ms: 780, bc: BC_G1_TRUE, bcForm: 'g1',
  weightGr: 168, diameterIn: 0.308, bulletLengthIn: 1.240, twistIn: 10,
  latitudeDeg: 0, azimuthDeg: 0, inclDeg: 0,
  tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0,
  windSpeedMs: 0, windDirDeg: 0,
  zeroDistanceM: 100, sightHeightIn: 2,
  stepM: 10, maxDistanceM: 300,
  transsonic: true, coriolis: false, eotvos: false, magnus: false
};

function sampleV(res, d) {
  if (!res || !Array.isArray(res.samples)) return null;
  for (var i = 0; i < res.samples.length; i++) {
    if (res.samples[i].distance === d) return num(res.samples[i].v);
  }
  return null;
}

var groundRes = null, groundErr = null;
try {
  groundRes = Engine.solve4DOF(groundCfg);
} catch (e) {
  groundErr = e.message;
}
var v100 = sampleV(groundRes, 100);
var v200 = sampleV(groundRes, 200);
var v300 = sampleV(groundRes, 300);
console.log('Ground Truth (Engine, bcG1=' + BC_G1_TRUE + ', v0=780): ' +
  'v100=' + fmt(v100, 2) + ', v200=' + fmt(v200, 2) + ', v300=' + fmt(v300, 2) +
  (groundErr ? '  [Fehler: ' + groundErr + ']' : ''));
check('Ground-Truth-Samples v100/v200/v300 vorhanden',
  'v100=' + fmt(v100, 2) + ', v200=' + fmt(v200, 2) + ', v300=' + fmt(v300, 2),
  groundRes !== null && groundRes.ok === true &&
    v100 !== null && v200 !== null && v300 !== null,
  'solve4DOF ok:true mit v an 100/200/300 m');

/* ------------------------------------------------------- eigentliche Schätzung */
var estimate = null, estErr = null;
try {
  estimate = Estimator.estimateBcFromMeasurements({
    v0Ms: 780,
    measurements: [
      { distanceM: 100, vMs: v100 },
      { distanceM: 200, vMs: v200 },
      { distanceM: 300, vMs: v300 }
    ],
    weather: { tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0 },
    bullet: { weightGr: 168, diameterIn: 0.308, bulletLengthIn: 1.240, twistIn: 10 }
  });
} catch (e) {
  estErr = e.message;
}

if (estErr || !estimate) {
  console.log('[FAIL] estimateBcFromMeasurements warf = ' +
    (estErr || 'kein Ergebnis'));
  console.log('ERGEBNIS: ' + (total - failures) + '/' + total +
    ' Checks PASS, ' + (failures + 1) + ' FAIL');
  process.exit(1);
}

console.log('');
console.log('Schaetzung aus Ground-Truth-Messungen:');
console.log('  bcG1   = ' + fmt(estimate.bcG1, 4) +
  '  (Soll ' + BC_G1_TRUE.toFixed(3) + ' ± 0.02)');
console.log('  bcG7   = ' + fmt(estimate.bcG7, 4));
console.log('  ci95.g1 = [' + fmt(estimate.ci95 && estimate.ci95.g1 && estimate.ci95.g1[0], 4) +
  ', ' + fmt(estimate.ci95 && estimate.ci95.g1 && estimate.ci95.g1[1], 4) + ']' +
  '  (muss ' + BC_G1_TRUE.toFixed(3) + ' enthalten)');
console.log('  ci95.g7 = [' + fmt(estimate.ci95 && estimate.ci95.g7 && estimate.ci95.g7[0], 4) +
  ', ' + fmt(estimate.ci95 && estimate.ci95.g7 && estimate.ci95.g7[1], 4) + ']');
console.log('  rmseMs (G1) = ' + fmt(estimate.rmseMs, 4) +
  ' m/s, rmseG7Ms = ' + fmt(estimate.rmseG7Ms, 4) + ' m/s' +
  ', nMeasurements = ' + estimate.nMeasurements +
  ', ok = ' + estimate.ok + ', errors = ' + JSON.stringify(estimate.errors));
console.log('');

check('Schaetzung ok:true', String(estimate.ok), estimate.ok === true,
  'ok=true, errors=[]');

var bcG1 = num(estimate.bcG1);
check('bcG1 innerhalb ±0.02 des Sollwerts 0.462',
  fmt(bcG1, 4),
  bcG1 !== null && Math.abs(bcG1 - BC_G1_TRUE) <= 0.02,
  '0.462 ± 0.02 -> [0.442, 0.482]');

var ciG1 = estimate.ci95 && estimate.ci95.g1;
check('ci95.g1 enthaelt 0.462',
  ciG1 ? '[' + fmt(ciG1[0], 4) + ', ' + fmt(ciG1[1], 4) + ']' : 'null',
  Array.isArray(ciG1) && num(ciG1[0]) !== null && num(ciG1[1]) !== null &&
    ciG1[0] <= BC_G1_TRUE && BC_G1_TRUE <= ciG1[1],
  'lo <= 0.462 <= hi');

/* ------------------------------------------------------------ Fehlerfälle */
var tooFew = null, noV0 = null;
try {
  tooFew = Estimator.estimateBcFromMeasurements({
    v0Ms: 780,
    measurements: [{ distanceM: 100, vMs: v100 }]
  });
} catch (e) {
  tooFew = { ok: 'THROW: ' + e.message, errors: [e.message] };
}
try {
  noV0 = Estimator.estimateBcFromMeasurements({
    measurements: [
      { distanceM: 100, vMs: v100 },
      { distanceM: 200, vMs: v200 }
    ]
  });
} catch (e) {
  noV0 = { ok: 'THROW: ' + e.message, errors: [e.message] };
}

console.log('');
console.log('Fehlerfaelle:');
console.log('  <2 Messungen -> ' + JSON.stringify(tooFew));
console.log('  v0Ms fehlt   -> ' + JSON.stringify(noV0));
console.log('');

check('<2 Messungen -> ok:false (kein Throw)',
  String(tooFew && tooFew.ok),
  !!tooFew && tooFew.ok === false &&
    Array.isArray(tooFew.errors) && tooFew.errors.length > 0,
  'ok=false mit errors');

check('v0Ms fehlt -> ok:false (kein Throw)',
  String(noV0 && noV0.ok),
  !!noV0 && noV0.ok === false &&
    Array.isArray(noV0.errors) && noV0.errors.length > 0,
  'ok=false mit errors');

/* ------------------------------------------------------------------ Summe */
console.log('================================================================');
console.log('ERGEBNIS: ' + (total - failures) + '/' + total +
  ' Checks PASS, ' + failures + ' FAIL');
console.log('================================================================');
process.exit(failures === 0 ? 0 : 1);
