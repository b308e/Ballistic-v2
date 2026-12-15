/* ============================================================================
 * tests/test4dof-matrix.js — Punkt 1, Schritte 1–5 (Matrix R1–R4)
 * ----------------------------------------------------------------------------
 * Laeuft in Node. Laedt ballistics.js + ballistics-4dof.js per vm/UMD
 * (Muster wie tests/verify-physics.js Gate 0.3).
 * Referenz: tests/reference-g1.js (unabhaengiger Integrator, zitierte Tabelle).
 *
 * ANPASSUNG an Engine-API v2.1.0 (2026-12-15): Die Originalfassung des
 * Alt-Coders war fuer einen nie fertiggestellten Engine-Entwurf geschrieben
 * (humidity in %, Global-Flags __TEST_NO_*, Feldnamen drop/velocity,
 * atmo.speedOfSoundMs, Four.VERSION) und ist gegen v2.1.0 noch nie
 * durchgelaufen. Umstellung auf die reale API:
 *   - humidity 0..1 (50 % RH = 0.5)
 *   - Feature-Schalter als inputs.* (transsonic/coriolis/eotvos/magnus)
 *   - Sample-Felder v/dropCm/windageCm/spinDriftCm
 *   - atmo.soundSpeed, Four.version
 *   - bulletLengthIn: 1.24 (168gr SMK) -> Sg/Magnus berechenbar
 *   - res.ok wird nach jedem Lauf geprueft (kein stiller Weiterlauf)
 *
 * Runs:
 *   R1  parity: alle Effekte aus, Transsonik aus, h=4cm, Z=100m
 *   R2  R1 + Transsonik AN (muss ab ~Mach 1.2 abweichen -> Schritt 4)
 *   R3  R1 mit Sichtlinienhoehe h=0 (muss != R1 sein -> Schritt 1 Test)
 *   R4  isolierter Drag-Pfad = reference-g1.js (nur Drag+g) vs. Solver-R1 v/t.
 *       Cd-Kurve wird per opts.cdFn aus der Engine (Ballistics.cd) injiziert;
 *       mit der zitierten Alt-Tabelle (G1_CITED, Cd(1.0)=0.3136) waere der
 *       Vergleich wegen der korrigierten BRL/JBM-Tabelle (Cd(1.0)=0.4805)
 *       systematisch verfaelscht. Die Tabellen-Gegenueberstellung bleibt im
 *       Cd-Audit unten erhalten.
 *
 * Ausgabe: Rohzahlen-Tabelle stdout + JSON. Exit-Code 1 bei Gate-Verfehlung.
 * ==========================================================================*/
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var ROOT = path.resolve(__dirname, '..');

// --- Module laden (vm/UMD-Muster wie verify-physics.js Gate 0.3) ------------
var ctx = { console: console };
ctx.window = ctx;
ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'ballistics-4dof.js'), 'utf8'), ctx);
var B = ctx.window.Ballistics;
var Four = ctx.window.Ballistics4DOF;
if (!B || !Four) { console.error('FATAL: ballistics.js / ballistics-4dof.js nicht geladen'); process.exit(1); }
var Ref = require(path.join(__dirname, 'reference-g1.js'));

// --- Basis-Eingaben (JBM-Konvention, Engine-API v2.1.0) ----------------------
var BASE = {
  v0Ms: 780, bc: 0.462, bcForm: 'g1',
  weightGr: 168, diameterIn: 0.308, bulletLengthIn: 1.24, twistIn: 10,
  latitudeDeg: 0, azimuthDeg: 90, inclDeg: 0,
  tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0,
  windSpeedMs: 0, windDirDeg: 0,
  zeroDistanceM: 100, sightHeightIn: 4 / 2.54, // 4 cm exakt
  stepM: 50, maxDistanceM: 1000,
  transsonic: false, coriolis: false, eotvos: false, magnus: false
};
var CHECKS = [300, 500, 800];

function sampleAt(res, d) {
  if (!res || !res.samples) return null;
  for (var i = 0; i < res.samples.length; i++)
    if (res.samples[i].distance === d) return res.samples[i];
  return null;
}

function run(label, overrides, flags) {
  var inp = Object.assign({}, BASE, overrides || {}, flags || {});
  var t0 = process.hrtime.bigint();
  var res = Four.solve4DOF(inp);
  var ms = Number(process.hrtime.bigint() - t0) / 1e6;
  if (!res || res.ok !== true) {
    console.error('FATAL: Lauf ' + label + ' nicht ok: ' + JSON.stringify(res && res.errors));
    process.exit(1);
  }
  return { label: label, res: res, ms: ms };
}

var out = [];
var gateFails = 0;
function line(s) { out.push(s); console.log(s); }
function gate(name, ok, detail) {
  line('[' + (ok ? 'PASS' : 'FAIL') + '] ' + name + (detail ? ' = ' + detail : ''));
  if (!ok) gateFails++;
}

// R1: parity — alle Effekte aus, Transsonik aus
var r1 = run('R1', {});
// R2: R1 + Transsonik an
var r2 = run('R2', {}, { transsonic: true });
// R3: R1 mit Sichtlinie h=0
var r3 = run('R3', { sightHeightIn: 0 });
// R4: Referenz-Integrator mit Engine-Cd (Mechanik-Paritaet Drag+Gravitation)
var rho = r1.res.atmo.rho, sound = r1.res.atmo.soundSpeed;
var refRows = Ref.integrate({ v0: BASE.v0Ms, bc: BASE.bc, rho: rho, sound: sound,
  targets: [100].concat(CHECKS), dt: 0.0002,
  cdFn: function (m) { return B.cd('g1', m); } });
function refAt(d) { for (var i = 0; i < refRows.length; i++) if (refRows[i].distance === d) return refRows[i]; return null; }

line('=== PUNKT 1 MATRIX (Engine-API v2.1.0) ===');
line('Datum: ' + new Date().toISOString().slice(0, 10) + ' | Solver-Version: ' + Four.version);
line('Solver-Pfad: ballistics-4dof.js solve4DOF (KEINE parallele Reimplementation)');
line('Referenz: tests/reference-g1.js (unabhaengiger Drag+g-Integrator, Cd per opts.cdFn = Engine-Kurve)');
line('');
line('--- JBM-/Eingabeliste (identisch fuer Solver + Referenz) ---');
line('BC-Modell: G1, BC = 0.462 (Sierra 168gr SMK SingleBase-Naeherung)');
line('v0 = 780 m/s | Masse 168 gr | Kaliber .308 | Drall 1:10" RH | Geschosslaenge 1.24 in');
line('Zero = 100 m | Sichtlinienhoehe = 4 cm (= 1.5748 in)');
line('Atmosphaere: 15 C, 1013.25 hPa, 50 % RH (humidity=0.5), 0 m (ICAO via ballistics-4dof)');
line('Wind 0 | Neigung 0 | Breite 0, alle Effekt-Schalter aus (inputs.*)');
line('');

line('--- Drop-Konsistenz (Schritt 1): drop_LOS(Z=100m) muss ~0 sein ---');
var s100 = sampleAt(r1.res, 100);
line('R1 drop@100m = ' + (s100 ? s100.dropCm.toFixed(3) : 'n/a') + ' cm  (Ziel |drop| < 0.5 cm)');
gate('G1 Drop@Zero ~0', !!s100 && Math.abs(s100.dropCm) < 0.5, s100 && s100.dropCm.toFixed(3) + ' cm');
line('');

line('--- MATRIX R1..R4 (v m/s | t s | drop cm) ---');
line('Distanz | R1 v      R1 t     R1 drop  | R2 v      R2 t     R2 drop  | R3 v      R3 t     R3 drop  | REF(R4) v   REF t    REF dropY');
CHECKS.forEach(function (d) {
  var a = sampleAt(r1.res, d), b = sampleAt(r2.res, d), c = sampleAt(r3.res, d), e = refAt(d);
  function f(x, k, w) { return x ? String(Math.round(x[k] * 1000) / 1000).padStart(w) : '   n/a'; }
  line(String(d).padStart(6) + ' m | ' +
    f(a, 'v', 6) + ' ' + f(a, 'time', 7) + ' ' + f(a, 'dropCm', 9) + ' | ' +
    f(b, 'v', 6) + ' ' + f(b, 'time', 7) + ' ' + f(b, 'dropCm', 9) + ' | ' +
    f(c, 'v', 6) + ' ' + f(c, 'time', 7) + ' ' + f(c, 'dropCm', 9) + ' | ' +
    (e ? String(Math.round(e.velocity)).padStart(6) + ' ' + e.time.toFixed(4).padStart(7) + ' ' + (e.dropY * 100).toFixed(1).padStart(9) : 'n/a'));
});
line('');

line('--- Abweichungen Solver gegen Referenz-Integrator (R1 vs R4) ---');
var alphaGeo = BASE.sightHeightIn * 0.0254 / BASE.zeroDistanceM;
var maxDvPct = 0;
CHECKS.forEach(function (d) {
  var a = sampleAt(r1.res, d), e = refAt(d);
  if (!a || !e) { line(d + ' m: n/a'); return; }
  var dv = a.v - e.velocity, dt = a.time - e.time;
  if (isFinite(dv) && e.velocity) maxDvPct = Math.max(maxDvPct, Math.abs(100 * dv / e.velocity));
  // R1: Bahn mit alpha=h/Z+ballistischer Anteil, drop relativ LOS.
  // REF: theta=0-Bahn, dropY=-y relativ Startachse. v/t achsunabhaengig
  // vergleichbar; Drop-Diff nur geometrischer Anteil (alphaGeo*d).
  var dd = a.dropCm - (e.dropY * 100 - alphaGeo * d * 100);
  line(d + ' m: dv=' + dv.toFixed(2) + ' m/s (' + (100 * dv / e.velocity).toFixed(2) + '%)' +
       ' | dt=' + dt.toFixed(4) + ' s | dropR1=' + a.dropCm.toFixed(2) +
       ' cm | refDropY-alphaGeo*d=' + (e.dropY * 100 - alphaGeo * d * 100).toFixed(2) +
       ' cm | Diff=' + dd.toFixed(2) + ' cm');
});
line('Hinweis: REF-Integration theta=0 (rein flach); der Ballistikanteil von alpha');
line('(~0.79 mrad) ist im Drop-Diff bei 800 m als ~' + (0.5 * 9.80665 * BASE.zeroDistanceM / BASE.v0Ms / BASE.v0Ms * 800 * 100).toFixed(1) + ' cm enthalten.');
gate('G2 R4-Paritaet |dv| < 1.5 % an 300/500/800 m', maxDvPct < 1.5, 'max |dv| = ' + maxDvPct.toFixed(3) + ' %');
line('');

line('--- Konsistenz-Checks ---');
var TRANS_CHECKS = [800, 1000];
var diff12 = TRANS_CHECKS.map(function (d) {
  var a = sampleAt(r1.res, d), b = sampleAt(r2.res, d);
  return a && b ? Math.abs(b.dropCm - a.dropCm) : null;
});
var diff13 = CHECKS.map(function (d) {
  var a = sampleAt(r1.res, d), c = sampleAt(r3.res, d);
  return a && c ? Math.abs(a.dropCm - c.dropCm) : null;
});
line('R2-R1 Drop-Diff (Transsonik an, @800/1000m): ' + diff12.map(function (x) { return x === null ? 'n/a' : x.toFixed(2) + ' cm'; }).join(', ') +
     '  => ' + (diff12.some(function (x) { return x > 0.01; }) ? 'TRANSSONIK WIRKT (R2 != R1)' : 'NO-OP!'));
gate('G3 Transsonik-Schalter wirkt (R2 != R1)', diff12.some(function (x) { return x > 0.01; }), diff12.map(function (x) { return x === null ? 'n/a' : x.toFixed(2); }).join(', ') + ' cm');
line('R3-R1 Drop-Diff (Sichtlinie h=0 vs 4cm): ' + diff13.map(function (x) { return x === null ? 'n/a' : x.toFixed(2) + ' cm'; }).join(', ') +
     '  => ' + (diff13.some(function (x) { return x > 0.05; }) ? 'SIGHT HEIGHT WIRKT (R3 != R1)' : 'IGNORIERT!'));
gate('G4 Sichtlinie wirkt (R3 != R1)', diff13.some(function (x) { return x > 0.05; }), diff13.map(function (x) { return x === null ? 'n/a' : x.toFixed(2); }).join(', ') + ' cm');
var nanFree = r1.res.samples.every(function (p) { return p.v === null || (isFinite(p.dropCm) && isFinite(p.v)); });
line('NaN-frei bis 1000 m: ' + (nanFree ? 'OK' : 'FEHLER'));
gate('G5 NaN-frei (R1)', nanFree, '');
line('ComputeTime R1: ' + r1.ms.toFixed(1) + ' ms (Grenze 50 ms Mid-tier-Mobile: Separat, s. tests/perf-solve.js)');
line('');

line('--- AUDIT Cd-Tabelle ballistics.js (Ist) vs. zitierte Kurve (Soll) ---');
line('Mach | Ist(BRL/Repo) | Soll(JBM/McCoy) | Faktor');
[0.5, 0.9, 1.0, 1.2, 1.5, 2.0, 2.5].forEach(function (m) {
  var ist = B.cd('g1', m), soll = Ref.cd(Ref.G1_CITED, m);
  line(m.toFixed(2) + ' | ' + ist.toFixed(4).padStart(10) + ' | ' + soll.toFixed(4).padStart(12) + ' | ' + (ist / soll).toFixed(3));
});
line('(Faktor != 1 erwartet: Repo nutzt korrigierte BRL/JBM-Werte, Soll-Spalte = zitierte Alt-Normalisierung.)');
line('');

line('--- Stabilitaet Extremfaelle (alle Effekte an) ---');
var ext = Four.solve4DOF(Object.assign({}, BASE, {
  twistIn: 8, bulletLengthIn: 1.24, windSpeedMs: 12, windDirDeg: 90,
  latitudeDeg: 60, azimuthDeg: 45,
  transsonic: true, coriolis: true, eotvos: true, magnus: true
}));
var okExt = !!(ext && ext.ok && ext.samples.every(function (p) { return p.v === null || (isFinite(p.dropCm) && isFinite(p.windageCm)); }));
line('Hoher Drall + 12 m/s Seitenwind + Breite 60: ' + (okExt ? 'OK keine NaN' : 'FEHLER') +
     ' | samples=' + (ext && ext.samples ? ext.samples.length : 'n/a') + ' | Windage@800m=' +
     (sampleAt(ext, 800) ? sampleAt(ext, 800).windageCm.toFixed(2) : 'n/a') + ' cm');
gate('G6 Extremfall endlich', okExt, '');

// Spin Drift isoliert: nur magnus an, Coriolis/Eoetvoes/Transsonik aus.
// Windage == Spin Drift (spinDriftCm-Feld direkt, kein windage-Umweg).
var isoFlags = { transsonic: false, coriolis: false, eotvos: false, magnus: true };
var isoRH = run('ISO-RH10', { twistIn: 10 }, isoFlags).res;
var isoLH = run('ISO-LH10', { twistIn: -10 }, isoFlags).res;
var iso12 = run('ISO-RH12', { twistIn: 12 }, isoFlags).res;
function spinAt(res) { var s = sampleAt(res, 800); return s ? s.spinDriftCm : null; }
var sdRH = spinAt(isoRH), sdLH = spinAt(isoLH), sd12 = spinAt(iso12);
line('Spin Drift isoliert (Coriolis/Eoetvoes/Transsonik aus, Wind 0) @800m, spinDriftCm:');
line('  RH 1:10" = ' + (sdRH === null ? 'n/a' : sdRH.toFixed(2)) + ' cm (Ziel positiv, Litz-Groessenordnung)');
line('  LH 1:10" = ' + (sdLH === null ? 'n/a' : sdLH.toFixed(2)) + ' cm (Ziel negativ)');
line('  RH 1:12" = ' + (sd12 === null ? 'n/a' : sd12.toFixed(2)) + ' cm (Ziel < 1:10", kleineres Sg)');
gate('G7 Spin Drift Vorzeichen/Ordnung', sdRH > 0 && sdLH < 0 && Math.abs(sd12) < Math.abs(sdRH),
     'RH10=' + (sdRH && sdRH.toFixed(2)) + ', LH10=' + (sdLH && sdLH.toFixed(2)) + ', RH12=' + (sd12 && sd12.toFixed(2)));
line('');

line('================================================================');
line('ERGEBNIS: ' + gateFails + ' Gate(s) fehlgeschlagen' + (gateFails ? ' — siehe [FAIL] oben' : ' — alle Gates PASS'));
line('================================================================');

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

if (gateFails > 0) process.exitCode = 1;
