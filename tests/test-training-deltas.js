/* ============================================================================
   tests/test-training-deltas.js — Vertragstest fuer ux-training.js
   (window.UXTraining.computeDeltas, Coder 3)

   Aufruf:  node tests/test-training-deltas.js
   Exit:    0 = alle Checks PASS (oder SKIP, s.u.), 1 = mindestens ein FAIL

   Lade-Muster wie in tests/test-bc-estimate.js: ballistics.js +
   ballistics-4dof.js + ux-training.js werden per vm/fs in einen
   Browser-Kontext geladen (ctx.self = ctx.window = ctx) und ueber
   ctx.window.* benutzt.

   VERTRAG (Coder 3):
     window.UXTraining.computeDeltas(inputs) ->
       { ok, signature, baseline,
         effects: { coriolis|eotvos|spin|transsonic|wind|density|slope:
                      { deltas: [{ d, dDropCm, dWindCm, mach, v }] } } }
     Isolation: Baseline = alle Effekt-Flags aus (Wind/Wetter wie inputs);
     je Effekt nur sein Flag an (wind: Baseline windSpeedMs=0;
     density: Baseline 15C/1013.25/0.5/0m; slope: Baseline inclDeg=0).
     Delta = Effektlauf - Baseline, dDropCm+ = tiefer, dWindCm+ = rechts.

   FEHLT ux-training.js (wird parallel gebaut), meldet dieser Test SKIP
   mit Hinweis und Exit 0 — nach der Integration erneut ausfuehren.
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
  return n === null ? 'null' : n.toFixed(digits === undefined ? 2 : digits);
}

/* ------------------------------------------------------------ SKIP-Fall */
/* ux-training.js wird parallel von Coder 3 gebaut. Fehlt die Datei beim
   Start, ist das kein FAIL, sondern SKIP (Architekt fuehrt den Test nach
   der Integration erneut aus). */
if (!fs.existsSync(path.join(ROOT, 'ux-training.js'))) {
  console.log('[SKIP] ux-training.js nicht vorhanden = nicht gefunden');
  console.log('       (wird parallel von Coder 3 gebaut; Test strikt gegen den');
  console.log('        UXTraining-Vertrag implementiert — nach Integration erneut');
  console.log('        ausfuehren: node tests/test-training-deltas.js)');
  console.log('ERGEBNIS: SKIP (ux-training.js fehlt), 0 Checks ausgefuehrt');
  process.exit(0);
}

/* ------------------------------------------------------------ Module laden */
var Engine = null, Training = null, loadError = null;
try {
  var ctx = { console: console, Math: Math };
  ctx.self = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics.js'), 'utf8'), ctx,
    { filename: 'ballistics.js (browser-UMD)' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics-4dof.js'), 'utf8'), ctx,
    { filename: 'ballistics-4dof.js (browser-UMD)' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'ux-training.js'), 'utf8'), ctx,
    { filename: 'ux-training.js (browser-UMD)' });
  Engine = ctx.window.Ballistics4DOF;
  Training = ctx.window.UXTraining;
} catch (e) {
  loadError = e;
}

if (loadError || !Engine || typeof Engine.solve4DOF !== 'function' ||
    !Training || typeof Training.computeDeltas !== 'function') {
  console.log('[FAIL] Module laden = ' +
    (loadError ? loadError.message : 'UXTraining.computeDeltas nicht verfuegbar'));
  console.log('ERGEBNIS: 0/1 Checks PASS, 1 FAIL');
  process.exit(1);
}

console.log('================================================================');
console.log('ux-training.js' + (Training.version ? ' v' + Training.version : '') +
  ' — UXTraining.computeDeltas (Trainings-Deltas)');
console.log('Node ' + process.version + ', ' + process.platform);
console.log('================================================================');
console.log('');

check('Laden (Browser-UMD via vm wie test-bc-estimate.js)',
  'UXTraining geladen' + (Training.version ? ', version=' + Training.version : ''),
  true,
  'window.UXTraining.computeDeltas vorhanden');

/* ------------------------------------------------------------ Basis-Inputs */
/* .308 Win, wie in der Aufgabe vorgegeben. Alle Effekt-Flags werden je
   nach Fall explizit gesetzt (Engine-Default fuer fehlende Flags ist
   true — deshalb hier immer explizit false/true). */
function baseInputs(over) {
  var inp = {
    v0Ms: 780, bc: 0.462, bcForm: 'g1',
    weightGr: 168, diameterIn: 0.308, bulletLengthIn: 1.24, twistIn: 10,
    latitudeDeg: 48, azimuthDeg: 0, inclDeg: 0,
    tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0,
    windSpeedMs: 0, windDirDeg: 0,
    zeroDistanceM: 100, sightHeightIn: 1.5748,
    stepM: 50, maxDistanceM: 1000,
    coriolis: false, eotvos: false, magnus: false, transsonic: false
  };
  if (over) {
    for (var k in over) {
      if (Object.prototype.hasOwnProperty.call(over, k)) inp[k] = over[k];
    }
  }
  return inp;
}

var EFFECTS = ['coriolis', 'eotvos', 'spin', 'transsonic', 'wind', 'density', 'slope'];
var CORE_EFFECTS = ['coriolis', 'eotvos', 'spin', 'transsonic'];

/* Baseline-Samples: Vertragsfeld baseline ist entweder das Sample-Array
   selbst oder ein solve4DOF-Ergebnis mit .samples. */
function baselineSamples(res) {
  if (!res || res.baseline === null || res.baseline === undefined) return null;
  if (Array.isArray(res.baseline)) return res.baseline;
  if (Array.isArray(res.baseline.samples)) return res.baseline.samples;
  return null;
}

/* Distanz eines Eintrags: Deltas nutzen lt. Vertrag .d, Engine-Samples .distance. */
function distOf(entry) {
  if (!entry) return null;
  if (typeof entry.d === 'number' && isFinite(entry.d)) return entry.d;
  if (typeof entry.distance === 'number' && isFinite(entry.distance)) return entry.distance;
  return null;
}

function findEntry(list, d) {
  if (!Array.isArray(list)) return null;
  for (var i = 0; i < list.length; i++) {
    if (distOf(list[i]) === d) return list[i];
  }
  return null;
}

function deltaEntry(res, effekt, d) {
  if (!res || !res.effects || !res.effects[effekt] ||
      !Array.isArray(res.effects[effekt].deltas)) return null;
  return findEntry(res.effects[effekt].deltas, d);
}

function deltaVal(res, effekt, d, feld) {
  var e = deltaEntry(res, effekt, d);
  return e ? num(e[feld]) : null;
}

/* Baseline-Wert: Engine-Samples heissen dropCm/windageCm (alt: dDropCm). */
function baselineVal(res, d, feld, altFeld) {
  var e = findEntry(baselineSamples(res), d);
  if (!e) return null;
  var v = num(e[feld]);
  if (v === null && altFeld) v = num(e[altFeld]);
  return v;
}

/* computeDeltas sicher aufrufen: wirft nie nach aussen, Fehler als Text. */
function safeCall(inputs) {
  try {
    return { res: Training.computeDeltas(inputs), err: null };
  } catch (e) {
    return { res: null, err: e };
  }
}

function istVon(call) {
  if (call.err) return 'THROW: ' + call.err.message;
  return 'ok=' + (call.res && call.res.ok);
}

/* Engine-Direktwert (fuer die Summen-Plausibilitaet in Check 8). */
function engineAt(inputs, d, feld) {
  var res = null;
  try {
    res = Engine.solve4DOF(inputs);
  } catch (e) {
    return null;
  }
  if (!res || res.ok !== true || !Array.isArray(res.samples)) return null;
  var e = findEntry(res.samples, d);
  return e ? num(e[feld]) : null;
}

/* ==================================================================== */
/* 1) Struktur                                                           */
/* ==================================================================== */
console.log('--- 1) Struktur ---');
var structCall = safeCall(baseInputs({
  coriolis: true, eotvos: true, magnus: true, transsonic: true
}));
var structRes = structCall.res;

check('1a ok:true', istVon(structCall),
  structRes !== null && structRes.ok === true,
  'ok=true');

var presentEffects = [];
var missingEffects = [];
for (var iE = 0; iE < EFFECTS.length; iE++) {
  var effName = EFFECTS[iE];
  if (structRes && structRes.effects && structRes.effects[effName] &&
      Array.isArray(structRes.effects[effName].deltas)) {
    presentEffects.push(effName);
  } else {
    missingEffects.push(effName);
  }
}
check('1b alle 7 Effekte vorhanden',
  'vorhanden: ' + presentEffects.join(', ') +
    (missingEffects.length ? ' | fehlt: ' + missingEffects.join(', ') : ''),
  missingEffects.length === 0 && presentEffects.length === 7,
  'coriolis, eotvos, spin, transsonic, wind, density, slope mit deltas-Array');

var baseLen = baselineSamples(structRes) ? baselineSamples(structRes).length : null;
var lenParts = [];
var lenOk = baseLen !== null;
for (var iL = 0; iL < EFFECTS.length; iL++) {
  var eL = EFFECTS[iL];
  var deltasL = (structRes && structRes.effects && structRes.effects[eL])
    ? structRes.effects[eL].deltas : null;
  var lenL = Array.isArray(deltasL) ? deltasL.length : null;
  lenParts.push(eL + '=' + lenL);
  if (lenL === null || lenL !== baseLen) lenOk = false;
}
check('1c deltas-Laenge == Baseline-Samples-Laenge',
  'baseline=' + baseLen + ', ' + lenParts.join(', '),
  lenOk,
  'alle deltas-Laengen == Baseline-Samples-Laenge');

var expectedGrid = [];
for (var dG = 0; dG <= 1000; dG += 50) expectedGrid.push(dG);

function gridOk(list) {
  if (!Array.isArray(list) || list.length !== expectedGrid.length) return false;
  for (var i = 0; i < expectedGrid.length; i++) {
    if (distOf(list[i]) !== expectedGrid[i]) return false;
  }
  return true;
}
var gridParts = ['baseline=' + (gridOk(baselineSamples(structRes)) ? 'OK' : 'FALSCH')];
var gridAllOk = gridOk(baselineSamples(structRes));
for (var iG = 0; iG < EFFECTS.length; iG++) {
  var eG = EFFECTS[iG];
  var deltasG = (structRes && structRes.effects && structRes.effects[eG])
    ? structRes.effects[eG].deltas : null;
  var gOk = gridOk(deltasG);
  gridParts.push(eG + '=' + (gOk ? 'OK' : 'FALSCH'));
  if (!gOk) gridAllOk = false;
}
check('1d Distanz-Gitter identisch [0..1000 step 50]',
  gridParts.join(', '),
  gridAllOk,
  '0,50,...,1000 (21 Punkte) in Baseline und jedem Effekt');

var at0Parts = [];
var coreTightOk = true;
var deepOk = true;
for (var i0 = 0; i0 < EFFECTS.length; i0++) {
  var e0 = EFFECTS[i0];
  var drop0 = deltaVal(structRes, e0, 0, 'dDropCm');
  var wind0 = deltaVal(structRes, e0, 0, 'dWindCm');
  at0Parts.push(e0 + ' drop@0=' + fmt(drop0, 3) + ' wind@0=' + fmt(wind0, 3));
  if (CORE_EFFECTS.indexOf(e0) !== -1) {
    if (drop0 === null || Math.abs(drop0) > 0.01) coreTightOk = false;
  }
  if (drop0 === null || wind0 === null ||
      Math.abs(drop0) >= 0.6 || Math.abs(wind0) >= 0.6) deepOk = false;
}
check('1e dDrop@d=0 == 0 (Kern-Effekte, eng)',
  at0Parts.join('; '),
  coreTightOk,
  'coriolis/eotvos/spin/transsonic |dDrop@0| <= 0.01 cm');
check('1f d@d=0 ~ 0 (alle Effekte, tiefste Pruefung)',
  at0Parts.join('; '),
  deepOk,
  'alle 7 Effekte |dDrop@0| < 0.6 cm und |dWind@0| < 0.6 cm');

/* ==================================================================== */
/* 2) Vorzeichen Coriolis                                                */
/* ==================================================================== */
console.log('');
console.log('--- 2) Vorzeichen Coriolis (nur coriolis) ---');
var corNordCall = safeCall(baseInputs({ coriolis: true, latitudeDeg: 48 }));
var corSuedCall = safeCall(baseInputs({ coriolis: true, latitudeDeg: -48 }));
var corNord = deltaVal(corNordCall.res, 'coriolis', 800, 'dWindCm');
var corSued = deltaVal(corSuedCall.res, 'coriolis', 800, 'dWindCm');

check('2a Coriolis lat=+48 az=0: dWindCm@800 > 3 (Nordhalbkugel rechts)',
  fmt(corNord) + ' cm' + (corNordCall.err ? ' [THROW: ' + corNordCall.err.message + ']' : ''),
  corNord !== null && corNord > 3,
  '> 3 cm');
check('2b Coriolis lat=-48 az=0: dWindCm@800 < -3 (umgekehrt)',
  fmt(corSued) + ' cm' + (corSuedCall.err ? ' [THROW: ' + corSuedCall.err.message + ']' : ''),
  corSued !== null && corSued < -3,
  '< -3 cm');

/* ==================================================================== */
/* 3) Vorzeichen Eoetvoes                                                */
/* ==================================================================== */
console.log('');
console.log('--- 3) Vorzeichen Eoetvoes (nur eotvos) ---');
var eotOstCall = safeCall(baseInputs({ eotvos: true, azimuthDeg: 90 }));
var eotWestCall = safeCall(baseInputs({ eotvos: true, azimuthDeg: 270 }));
var eotOstDrop = deltaVal(eotOstCall.res, 'eotvos', 800, 'dDropCm');
var eotOstWind = deltaVal(eotOstCall.res, 'eotvos', 800, 'dWindCm');
var eotWestDrop = deltaVal(eotWestCall.res, 'eotvos', 800, 'dDropCm');
var eotWestWind = deltaVal(eotWestCall.res, 'eotvos', 800, 'dWindCm');

check('3a Eoetvoes az=90 (Ost): dDropCm@800 < -2 (trifft hoeher/flacher)',
  fmt(eotOstDrop) + ' cm',
  eotOstDrop !== null && eotOstDrop < -2,
  '< -2 cm');
check('3b Eoetvoes az=90: dWindCm@800 ~ 0 (ohne Wind tolerieren)',
  fmt(eotOstWind) + ' cm',
  eotOstWind !== null && Math.abs(eotOstWind) < 2,
  '|dWind@800| < 2 cm');
check('3c Eoetvoes az=270 (West): dDropCm@800 > +2',
  fmt(eotWestDrop) + ' cm',
  eotWestDrop !== null && eotWestDrop > 2,
  '> +2 cm');
check('3d Eoetvoes az=270: dWindCm@800 ~ 0 (ohne Wind tolerieren)',
  fmt(eotWestWind) + ' cm',
  eotWestWind !== null && Math.abs(eotWestWind) < 2,
  '|dWind@800| < 2 cm');

/* ==================================================================== */
/* 4) Spin Drift                                                         */
/* ==================================================================== */
console.log('');
console.log('--- 4) Spin Drift (nur magnus) ---');
var spinRhCall = safeCall(baseInputs({ magnus: true, twistIn: 10 }));
var spinLhCall = safeCall(baseInputs({ magnus: true, twistIn: -10 }));
var spinRh = deltaVal(spinRhCall.res, 'spin', 800, 'dWindCm');
var spinLh = deltaVal(spinLhCall.res, 'spin', 800, 'dWindCm');

check('4a Spin RH (twistIn=10): dWindCm@800 > 10',
  fmt(spinRh) + ' cm',
  spinRh !== null && spinRh > 10,
  '> 10 cm (rechts)');
check('4b Spin LH (twistIn=-10): dWindCm@800 < -10',
  fmt(spinLh) + ' cm',
  spinLh !== null && spinLh < -10,
  '< -10 cm (links)');
var spinSymOk = spinRh !== null && spinLh !== null &&
  Math.abs(Math.abs(spinLh) - Math.abs(spinRh)) <= 0.05 * Math.abs(spinRh);
check('4c Spin Betrag LH ~= RH (±5%)',
  '|LH|=' + fmt(spinLh === null ? null : Math.abs(spinLh)) +
    ', |RH|=' + fmt(spinRh === null ? null : Math.abs(spinRh)) + ' cm',
  spinSymOk,
  'Abweichung <= 5% von |RH|');

/* ==================================================================== */
/* 5) Transsonik                                                         */
/* ==================================================================== */
console.log('');
console.log('--- 5) Transsonik (nur transsonic) ---');
var transCall = safeCall(baseInputs({ transsonic: true }));
var transDrop300 = deltaVal(transCall.res, 'transsonic', 300, 'dDropCm');
var transMach300 = deltaVal(transCall.res, 'transsonic', 300, 'mach');
var transDrop1000 = deltaVal(transCall.res, 'transsonic', 1000, 'dDropCm');
var transV1000 = deltaVal(transCall.res, 'transsonic', 1000, 'v');
var baseV1000 = baselineVal(transCall.res, 1000, 'v');

check('5a Transsonik dDropCm@300 == 0 (±0.01, Mach>1.2)',
  'dDrop@300=' + fmt(transDrop300) + ' cm, mach@300=' + fmt(transMach300),
  transDrop300 !== null && Math.abs(transDrop300) <= 0.01 &&
    transMach300 !== null && transMach300 > 1.2,
  '|dDrop@300| <= 0.01 cm bei Mach>1.2');
check('5b Transsonik dDropCm@1000 > 1 (Delle wirkt)',
  fmt(transDrop1000) + ' cm',
  transDrop1000 !== null && transDrop1000 > 1,
  '> 1 cm (tiefer)');
check('5c Transsonik v@1000 mit Effekt < Baseline-v',
  'vEffekt@1000=' + fmt(transV1000) + ' m/s, vBaseline@1000=' + fmt(baseV1000) + ' m/s',
  transV1000 !== null && baseV1000 !== null && transV1000 < baseV1000,
  'vEffekt < vBaseline');

/* ==================================================================== */
/* 6) Wind                                                               */
/* ==================================================================== */
console.log('');
console.log('--- 6) Wind (Baseline der wind-Isolation ist windstill) ---');
var windCall = safeCall(baseInputs({ windSpeedMs: 5, windDirDeg: 90 }));
var windDelta = deltaVal(windCall.res, 'wind', 800, 'dWindCm');

check('6 Wind 5 m/s aus Rechts (windDirDeg=90): dWindCm@800 < -50',
  fmt(windDelta) + ' cm (gegen windstille Baseline)',
  windDelta !== null && windDelta < -50,
  '< -50 cm (Abdrift nach links)');

/* ==================================================================== */
/* 7) Dichte                                                             */
/* ==================================================================== */
console.log('');
console.log('--- 7) Dichte (Baseline = Meeresh standard) ---');
var densCall = safeCall(baseInputs({
  altitudeM: 3000, pressureHpa: null, tempC: 15
}));
var densDelta = deltaVal(densCall.res, 'density', 800, 'dDropCm');

check('7 Dichte Hoehe 3000 m: dDropCm@800 < -20',
  fmt(densDelta) + ' cm (Ziel = Hoehe, Base = Meeresh standard)',
  densDelta !== null && densDelta < -20,
  '< -20 cm (flacher)');

/* ==================================================================== */
/* 8) Summen-Plausibilitaet                                              */
/* ==================================================================== */
console.log('');
console.log('--- 8) Summen-Plausibilitaet @800 (Volllauf vs. Summe einzeln) ---');
/* Gesamt-Delta per Engine direkt: Volllauf (alle Flags an) minus Baseline
   (alle aus). Einzel-Deltas aus computeDeltas (Isolation). Kopplung ist
   erlaubt, daher 20% Toleranz; bei Gesamt ~0 (<1 cm) absolut 1 cm. */
var fullCall = safeCall(baseInputs({
  coriolis: true, eotvos: true, magnus: true, transsonic: true
}));
var fullRes = fullCall.res;

var engBaseDrop = engineAt(baseInputs({}), 800, 'dropCm');
var engFullDrop = engineAt(baseInputs({
  coriolis: true, eotvos: true, magnus: true, transsonic: true
}), 800, 'dropCm');
var engBaseWind = engineAt(baseInputs({}), 800, 'windageCm');
var engFullWind = engineAt(baseInputs({
  coriolis: true, eotvos: true, magnus: true, transsonic: true
}), 800, 'windageCm');

function sumSingle(res, feld) {
  var sum = 0;
  for (var i = 0; i < CORE_EFFECTS.length; i++) {
    var v = deltaVal(res, CORE_EFFECTS[i], 800, feld);
    if (v === null) return null;
    sum += v;
  }
  return sum;
}

function sumCheck(name, summe, gesamt) {
  var diff = (summe === null || gesamt === null) ? null : Math.abs(summe - gesamt);
  var tol = (gesamt === null) ? null
    : (Math.abs(gesamt) < 1 ? 1 : 0.20 * Math.abs(gesamt));
  var ok = diff !== null && tol !== null && diff < tol;
  check(name,
    'Summe einzeln=' + fmt(summe) + ' cm, Gesamt=' + fmt(gesamt) +
      ' cm, |Diff|=' + fmt(diff) + ' cm',
    ok,
    'Abweichung < ' + fmt(tol) +
      ' cm (20% von |Gesamt|, bei ~0 absolut 1 cm)');
  return ok;
}

var totalDrop = (engBaseDrop === null || engFullDrop === null)
  ? null : engFullDrop - engBaseDrop;
var totalWind = (engBaseWind === null || engFullWind === null)
  ? null : engFullWind - engBaseWind;

sumCheck('8a Summe Drop vs. Gesamt-Drop',
  sumSingle(fullRes, 'dDropCm'), totalDrop);
sumCheck('8b Summe Wind vs. Gesamt-Wind',
  sumSingle(fullRes, 'dWindCm'), totalWind);

/* ==================================================================== */
/* 9) Fehlerfaelle                                                       */
/* ==================================================================== */
console.log('');
console.log('--- 9) Fehlerfaelle (ok:false, kein Throw) ---');
var errNull = safeCall(null);
check('9a computeDeltas(null) -> ok:false (kein Throw)',
  istVon(errNull),
  !errNull.err && errNull.res !== null && errNull.res.ok === false,
  'ok=false');

var errLeer = safeCall({});
check('9b computeDeltas({}) -> ok:false (kein Throw)',
  istVon(errLeer),
  !errLeer.err && errLeer.res !== null && errLeer.res.ok === false,
  'ok=false');

var errBcForm = safeCall(baseInputs({ bcForm: 'xx' }));
check("9c bcForm 'xx' -> ok:false (kein Throw)",
  istVon(errBcForm),
  !errBcForm.err && errBcForm.res !== null && errBcForm.res.ok === false,
  'ok=false');

/* ==================================================================== */
/* 10) Signatur                                                          */
/* ==================================================================== */
console.log('');
console.log('--- 10) Signatur ---');
function sigOf(call) {
  if (!call || call.err || !call.res ||
      call.res.signature === undefined || call.res.signature === null) return null;
  return String(call.res.signature);
}
var sigInputs = baseInputs({
  coriolis: true, eotvos: true, magnus: true, transsonic: true
});
var sig1 = sigOf(safeCall(sigInputs));
var sig2 = sigOf(safeCall(sigInputs));
var sigWind = sigOf(safeCall(baseInputs({
  coriolis: true, eotvos: true, magnus: true, transsonic: true,
  windSpeedMs: 5, windDirDeg: 90
})));

check('10a gleiche Inputs -> gleiche signature',
  'sig1=' + sig1 + ', sig2=' + sig2,
  sig1 !== null && sig1.length > 0 && sig1 === sig2,
  'identische Signatur');
check('10b Windaenderung -> andere signature',
  'ohne Wind=' + sig1 + ', mit Wind=' + sigWind,
  sig1 !== null && sigWind !== null && sigWind !== sig1,
  'Signatur aendert sich bei windSpeedMs/windDirDeg-Aenderung');

/* ==================================================================== */
/* Summe                                                                 */
/* ==================================================================== */
console.log('================================================================');
console.log('ERGEBNIS: ' + (total - failures) + '/' + total +
  ' Checks PASS, ' + failures + ' FAIL');
console.log('================================================================');
process.exit(failures === 0 ? 0 : 1);
