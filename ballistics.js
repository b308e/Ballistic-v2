/* ============================================================================
   ballistics.js — Cd-Tabellen (einzige Quelle) + App-Physik-Engine
   Reines Vanilla JS, keine Abhängigkeiten. Kommentare Deutsch, Variablen Englisch.

   ZWEI KONSUMENTEN, EINE Cd-QUELLE:
     1. app.js         → Ballistics.computeTrajectory(), convert, resolveAtmosphere …
     2. ballistics-4dof.js → Ballistics.cd(form, mach)   [form = 'g1' | 'g7']
   Zusätzlich Alt-Pfad: BallisticsDrag.getCd(mach, form) / lerpCd(table, mach).

   Cd-Tabellen: US Army Ballistic Research Laboratory (BRL) / Robert L. McCoy,
   "Modern Exterior Ballistics"; verteilt über JBM Ballistics,
   https://www.jbmballistics.com — Public Domain (US Gov Work).
   Referenzpunkte: G1 Cd(1.0)=0.4805, Cd(2.0)=0.5934; G7 Cd(1.0)=0.3803.

   App-Modell: 2D/3D-Punktmasse, semi-implizites Euler dt = 0.0002 s,
   Luftdichte feuchter Luft, Dichtehöhe, Coriolis + Eötvös im Integrator,
   Spin Drift nach Litz (geschlossen), Rifleman's Rule, Miller-Sg,
   Zero-Solver (Newton). Fehlende Eingaben => null. Keine NaN.

   Lade-Reihenfolge in index.html:
     ballistics.js → ballistics-4dof.js → app.js
==========================================================================*/
(function (root) {
  'use strict';

  /* --------------------------------------------------------------------------
     Physikalische Konstanten
  --------------------------------------------------------------------------*/
  var DT = 0.0002;                 // Integrationsschrittweite Sekunden
  var GRAVITY = 9.80665;           // Erdbeschleunigung m/s^2
  var OMEGA_EARTH = 7.2921159e-5;  // Erdrotationsrate rad/s
  var R_DRY = 287.05287;           // Gaskonstante trockene Luft J/(kg*K)
  var R_VAPOR = 461.495;           // Gaskonstante Wasserdampf J/(kg*K)
  var ISA_T0 = 288.15;             // ISA-Temperatur Meereshöhe K
  var ISA_P0 = 101325;             // ISA-Druck Meereshöhe Pa
  var ISA_LAPSE = 0.0065;          // ISA-Temperaturgradient K/m
  var ISA_RHO0 = ISA_P0 / (R_DRY * ISA_T0);

  var GRAIN_TO_KG = 0.00006479891;
  var INCH_TO_M = 0.0254;
  var BC_SECTIONAL_SI = 703.0695896;      // lb/in^2 -> kg/m^2
  var DRAG_SI = Math.PI / (8 * BC_SECTIONAL_SI);

  var RAD_TO_MOA = (180 * 60) / Math.PI;
  var MIL_CLICK_RAD = 0.0001;             // 0.1 MIL pro Klick
  var MOA_CLICK_RAD = Math.PI / (180 * 240); // 1/4 MOA pro Klick

  var MAX_STEPS = 200000;
  var MAX_TIME = 30;
  var MIN_SPEED = 30;

  /* --------------------------------------------------------------------------
     G1-Widerstandstabelle (Cd über Mach) — echte BRL/JBM-Werte.
     Interpolation linear, außerhalb geklemmt.
  --------------------------------------------------------------------------*/
  var G1_TABLE = [
    [0.00, 0.2629], [0.05, 0.2558], [0.10, 0.2487], [0.15, 0.2413],
    [0.20, 0.2344], [0.25, 0.2278], [0.30, 0.2214], [0.35, 0.2155],
    [0.40, 0.2104], [0.45, 0.2061], [0.50, 0.2032], [0.55, 0.2020],
    [0.60, 0.2034], [0.70, 0.2165], [0.725, 0.2230], [0.75, 0.2313],
    [0.775, 0.2417], [0.80, 0.2546], [0.825, 0.2706], [0.85, 0.2901],
    [0.875, 0.3136], [0.90, 0.3415], [0.925, 0.3734], [0.95, 0.4084],
    [0.975, 0.4448], [1.00, 0.4805], [1.025, 0.5136], [1.05, 0.5427],
    [1.075, 0.5677], [1.10, 0.5883], [1.125, 0.6053], [1.15, 0.6191],
    [1.20, 0.6393], [1.25, 0.6518], [1.30, 0.6589], [1.35, 0.6621],
    [1.40, 0.6625], [1.45, 0.6607], [1.50, 0.6573], [1.55, 0.6528],
    [1.60, 0.6474], [1.65, 0.6413], [1.70, 0.6347], [1.75, 0.6280],
    [1.80, 0.6210], [1.85, 0.6141], [1.90, 0.6072], [1.95, 0.6003],
    [2.00, 0.5934], [2.05, 0.5867], [2.10, 0.5804], [2.15, 0.5743],
    [2.20, 0.5685], [2.25, 0.5630], [2.30, 0.5577], [2.35, 0.5527],
    [2.40, 0.5481], [2.45, 0.5438], [2.50, 0.5397], [2.60, 0.5325],
    [2.70, 0.5264], [2.80, 0.5211], [2.90, 0.5168], [3.00, 0.5133],
    [3.10, 0.5105], [3.20, 0.5084], [3.30, 0.5067], [3.40, 0.5054],
    [3.50, 0.5040], [3.60, 0.5030], [3.70, 0.5022], [3.80, 0.5016],
    [3.90, 0.5010], [4.00, 0.5006], [4.20, 0.4998], [4.40, 0.4995],
    [4.60, 0.4992], [4.80, 0.4990], [5.00, 0.4988]
  ];

  /* --------------------------------------------------------------------------
     G7-Widerstandstabelle (Cd über Mach) — echte BRL/JBM-Werte.
     G7 passt besser zu modernen Boat-Tail-Geschossen.
  --------------------------------------------------------------------------*/
  var G7_TABLE = [
    [0.00, 0.1198], [0.05, 0.1197], [0.10, 0.1196], [0.15, 0.1194],
    [0.20, 0.1193], [0.25, 0.1194], [0.30, 0.1194], [0.35, 0.1194],
    [0.40, 0.1193], [0.45, 0.1193], [0.50, 0.1194], [0.55, 0.1193],
    [0.60, 0.1194], [0.65, 0.1197], [0.70, 0.1202], [0.725, 0.1207],
    [0.75, 0.1215], [0.775, 0.1226], [0.80, 0.1242], [0.825, 0.1266],
    [0.85, 0.1306], [0.875, 0.1368], [0.90, 0.1464], [0.925, 0.1660],
    [0.95, 0.2054], [0.975, 0.2993], [1.00, 0.3803], [1.025, 0.4015],
    [1.05, 0.4043], [1.075, 0.4034], [1.10, 0.4014], [1.125, 0.3987],
    [1.15, 0.3955], [1.20, 0.3884], [1.25, 0.3810], [1.30, 0.3732],
    [1.35, 0.3657], [1.40, 0.3580], [1.50, 0.3440], [1.55, 0.3376],
    [1.60, 0.3315], [1.65, 0.3260], [1.70, 0.3209], [1.75, 0.3160],
    [1.80, 0.3117], [1.85, 0.3078], [1.90, 0.3042], [1.95, 0.3010],
    [2.00, 0.2980], [2.05, 0.2951], [2.10, 0.2922], [2.15, 0.2892],
    [2.20, 0.2864], [2.25, 0.2835], [2.30, 0.2807], [2.35, 0.2779],
    [2.40, 0.2752], [2.45, 0.2725], [2.50, 0.2697], [2.55, 0.2670],
    [2.60, 0.2643], [2.65, 0.2615], [2.70, 0.2588], [2.75, 0.2561],
    [2.80, 0.2533], [2.85, 0.2506], [2.90, 0.2479], [2.95, 0.2451],
    [3.00, 0.2424], [3.10, 0.2368], [3.20, 0.2313], [3.30, 0.2258],
    [3.40, 0.2205], [3.50, 0.2154], [3.60, 0.2106], [3.70, 0.2060],
    [3.80, 0.2017], [3.90, 0.1975], [4.00, 0.1935], [4.20, 0.1861],
    [4.40, 0.1793], [4.60, 0.1730], [4.80, 0.1672], [5.00, 0.1618]
  ];

  var TABLES = { g1: G1_TABLE, g7: G7_TABLE };
  var DRAG_SOURCE = 'McCoy, Modern Exterior Ballistics (BRL standard projectiles G1/G7), via JBM Ballistics';

  /* --------------------------------------------------------------------------
     Kleine Helfer. Leere Felder werden zu null, NIEMALS zu 0.
  --------------------------------------------------------------------------*/
  function toNum(value) {
    if (value === null || value === undefined || value === '') return null;
    var n = typeof value === 'number' ? value : parseFloat(String(value).replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function clamp(value, lo, hi) { return Math.min(hi, Math.max(lo, value)); }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function degToRad(deg) { return deg * Math.PI / 180; }

  /* Binäre Suche + lineare Interpolation, außerhalb geklemmt. */
  function interpolate(table, mach) {
    if (!isFinite(mach) || mach < 0) mach = 0;
    var n = table.length;
    if (mach <= table[0][0]) return table[0][1];
    if (mach >= table[n - 1][0]) return table[n - 1][1];
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      var mid = (lo + hi) >> 1;
      if (table[mid][0] <= mach) lo = mid; else hi = mid;
    }
    var m0 = table[lo][0], c0 = table[lo][1];
    var m1 = table[hi][0], c1 = table[hi][1];
    return c0 + (c1 - c0) * (mach - m0) / (m1 - m0);
  }

  /* --------------------------------------------------------------------------
     Cd-API. cd(form, mach) ist die Schnittstelle für ballistics-4dof.js.
     Unbekanntes Modell wirft — kein stiller Fallback, keine erfundenen Werte.
  --------------------------------------------------------------------------*/
  function cd(form, mach) {
    var key = (form === 'g1' || form === 'G1') ? 'g1'
            : (form === 'g7' || form === 'G7') ? 'g7' : null;
    if (!key) {
      throw new Error("ballistics.js: unbekanntes Drag-Modell '" + form +
                      "' (erlaubt: 'g1', 'g7')");
    }
    return interpolate(TABLES[key], mach);
  }

  /* App-interner Lookup (Default G1, wie bisher). */
  function cdForMach(model, mach) {
    return cd((model === 'G7' || model === 'g7') ? 'g7' : 'g1', mach);
  }

  /* Alt-Pfad für ältere 4DOF-Versionen: getCd(mach, form). */
  function getCd(mach, form) {
    return cd((form === 'g7' || form === 'G7') ? 'g7' : 'g1', mach);
  }

  /* Generische Tabellen-Interpolation (Alt-Pfad). */
  function lerpCd(table, mach) { return interpolate(table, mach); }

  /* --------------------------------------------------------------------------
     Atmosphäre
  --------------------------------------------------------------------------*/
  function speedOfSound(tempC) {
    var t = toNum(tempC); if (t === null) t = 15;
    return 331.3 * Math.sqrt(1 + t / 273.15);
  }

  /* Sättigungsdampfdruck (Tetens), Pa. */
  function saturationVaporPressure(tempC) {
    return 6.1078 * Math.pow(10, (7.5 * tempC) / (237.3 + tempC)) * 100;
  }

  /* Luftdichte feuchter Luft: Partialdrücke trocken + Dampf. */
  function airDensity(tempC, pressureHpa, humidity) {
    var t = toNum(tempC); if (t === null) t = 15;
    var p = toNum(pressureHpa); if (p === null) p = 1013.25;
    var rh = toNum(humidity); if (rh === null) rh = 0;
    rh = clamp(rh, 0, 1);
    var tempK = t + 273.15;
    var pPa = p * 100;
    var vaporPa = clamp(rh * saturationVaporPressure(t), 0, pPa * 0.5);
    var dryPa = pPa - vaporPa;
    return dryPa / (R_DRY * tempK) + vaporPa / (R_VAPOR * tempK);
  }

  function isaPressureHpa(altitudeM) {
    var h = toNum(altitudeM); if (h === null) h = 0;
    return 1013.25 * Math.pow(1 - 2.25577e-5 * h, 5.25588);
  }

  function isaTempC(altitudeM) {
    var h = toNum(altitudeM); if (h === null) h = 0;
    return 15 - ISA_LAPSE * h;
  }

  function densityAltitudeM(rho) {
    if (!isFinite(rho) || rho <= 0) return null;
    return (1 - Math.pow(rho / ISA_RHO0, 0.234969)) / 2.25577e-5;
  }

  /* Gemessene Werte haben Vorrang vor ISA-Fallback. */
  function resolveAtmosphere(opts) {
    opts = opts || {};
    var altitudeM = toNum(opts.altitudeM);
    var tempC = toNum(opts.tempC);
    var pressureHpa = toNum(opts.pressureHpa);
    var humidity = toNum(opts.humidity);
    if (tempC === null) tempC = isaTempC(altitudeM === null ? 0 : altitudeM);
    if (pressureHpa === null) pressureHpa = isaPressureHpa(altitudeM === null ? 0 : altitudeM);
    if (humidity === null) humidity = 0;
    var rho = airDensity(tempC, pressureHpa, humidity);
    return {
      tempC: tempC, pressureHpa: pressureHpa,
      humidity: clamp(humidity, 0, 1), altitudeM: altitudeM,
      rho: rho, speedOfSoundMs: speedOfSound(tempC),
      densityAltitudeM: densityAltitudeM(rho)
    };
  }

  /* --------------------------------------------------------------------------
     Miller-Stabilität. Braucht echte Geschosslänge — fehlt sie => null.
  --------------------------------------------------------------------------*/
  function millerStability(opts) {
    opts = opts || {};
    var weightGr = toNum(opts.weightGr);
    var diameterIn = toNum(opts.diameterIn);
    var twistIn = toNum(opts.twistIn);
    var lengthIn = toNum(opts.bulletLengthIn);
    if (lengthIn === null) {
      var lengthMm = toNum(opts.bulletLengthMm);
      if (lengthMm !== null) lengthIn = lengthMm / 25.4;
    }
    var v0Ms = toNum(opts.v0Ms);
    if (weightGr === null || diameterIn === null || twistIn === null ||
        lengthIn === null || v0Ms === null ||
        weightGr <= 0 || diameterIn <= 0 || Math.abs(twistIn) <= 0 ||
        lengthIn <= 0 || v0Ms <= 0) {
      return null;
    }
    var twistCalibers = Math.abs(twistIn) / diameterIn;
    var lengthCalibers = lengthIn / diameterIn;
    var sg = 30 * weightGr /
      (twistCalibers * twistCalibers * Math.pow(diameterIn, 3) *
       lengthCalibers * (1 + lengthCalibers * lengthCalibers));
    sg *= Math.pow((v0Ms / 0.3048) / 2800, 1 / 3);
    var tempC = toNum(opts.tempC);
    var pressureHpa = toNum(opts.pressureHpa);
    if (tempC !== null) sg *= ((tempC * 9 / 5 + 32) + 460) / 519;
    if (pressureHpa !== null) sg *= (pressureHpa * 0.0295299830714) / 29.92;
    if (!isFinite(sg) || sg <= 0) return null;
    return {
      sg: sg,
      stabilityClass: sg >= 1.5 ? 'stabil' : (sg >= 1.0 ? 'grenzwertig' : 'instabil')
    };
  }

  /* --------------------------------------------------------------------------
     Empirische Korrekturen
  --------------------------------------------------------------------------*/

  /* Litz: drift_in = 1.25*(Sg+1.2)*tof^1.83. Ergebnis Meter, null ohne Sg. */
  function spinDriftM(sg, tofS, twistDir) {
    var s = toNum(sg), t = toNum(tofS);
    if (s === null || t === null || t < 0) return null;
    var dir = twistDir < 0 ? -1 : 1;
    return dir * 0.0254 * 1.25 * (s + 1.2) * Math.pow(t, 1.83);
  }

  function coriolisDriftM(latitudeDeg, rangeM, tofS) {
    var lat = toNum(latitudeDeg), r = toNum(rangeM), t = toNum(tofS);
    if (lat === null || r === null || t === null) return null;
    return OMEGA_EARTH * Math.sin(degToRad(lat)) * r * t;
  }

  /* Ostschuss (az 90) => positiv => Hochschuss. */
  function eotvosShiftM(latitudeDeg, azimuthDeg, rangeM, tofS) {
    var lat = toNum(latitudeDeg), az = toNum(azimuthDeg), r = toNum(rangeM), t = toNum(tofS);
    if (lat === null || az === null || r === null || t === null) return null;
    return OMEGA_EARTH * Math.cos(degToRad(lat)) * Math.sin(degToRad(az)) * r * t;
  }

  function riflemanEquivalentRangeM(slantRangeM, angleDeg) {
    var r = toNum(slantRangeM), a = toNum(angleDeg);
    if (r === null || a === null) return null;
    return r * Math.cos(degToRad(a));
  }

  /* --------------------------------------------------------------------------
     Kern-Integration (semi-implizites Euler, dt = 0.0002 s).
     x = Schussrichtung, y = oben (Visierlinie y=0), z = rechts.
     Start bei y = -Visierhöhe. Wind als Luftbewegung auf v_rel → Lag-Time
     entsteht von selbst. Coriolis/Eötvös integriert, Spin Drift geschlossen.
  --------------------------------------------------------------------------*/
  function simulate(cfg, thetaRad, sampleDistances, effects) {
    var rho = cfg.atmo.rho;
    var soundMs = cfg.atmo.speedOfSoundMs;
    var massKg = cfg.weightGr !== null ? cfg.weightGr * GRAIN_TO_KG : null;
    var sinLat = cfg.latitudeDeg !== null ? Math.sin(degToRad(cfg.latitudeDeg)) : 0;
    var cosLat = cfg.latitudeDeg !== null ? Math.cos(degToRad(cfg.latitudeDeg)) : 0;
    var sinAz = Math.sin(degToRad(cfg.azimuthDeg));
    var cosAz = Math.cos(degToRad(cfg.azimuthDeg));
    var useCoriolis = effects && cfg.enableCoriolis && cfg.latitudeDeg !== null;
    var useSpin = effects && cfg.enableSpinDrift && cfg.sg !== null;
    var twistDir = cfg.twistIn !== null && cfg.twistIn < 0 ? -1 : 1;

    // windAngleDeg: Richtung AUS DER der Wind kommt, relativ zur Schusslinie.
    // 0 = Gegenwind, 90 = von rechts, 180 = Rückenwind, 270 = von links.
    var windX = 0, windZ = 0;
    if (effects && cfg.windSpeedMs > 0) {
      var wa = degToRad(cfg.windAngleDeg);
      windX = -cfg.windSpeedMs * Math.cos(wa);
      windZ = -cfg.windSpeedMs * Math.sin(wa);
    }

    var x = 0, y = -cfg.sightHeightM, z = 0;
    var vx = cfg.v0Ms * Math.cos(thetaRad);
    var vy = cfg.v0Ms * Math.sin(thetaRad);
    var vz = 0, t = 0;
    var prevX = x, prevY = y, prevZ = z, prevT = 0;
    var prevSpeed = cfg.v0Ms;
    var prevMach = cfg.v0Ms / soundMs;
    var transsonicM = null, subsonicM = null;
    var samples = [], nextIdx = 0;

    function makeSample(d, tS, yS, zS, vS) {
      var mach = vS / soundMs;
      var energyJ = massKg !== null ? 0.5 * massKg * vS * vS : null;
      var coriolisCm = useCoriolis ? OMEGA_EARTH * sinLat * d * tS * 100 : 0;
      var spinCm = null;
      if (useSpin) {
        var sd = spinDriftM(cfg.sg, tS, twistDir);
        spinCm = sd !== null ? sd * 100 : null;
      }
      var elevMil = d > 0 ? (-yS / d) * 1000 : null;
      var elevMoa = d > 0 ? (-yS / d) * RAD_TO_MOA : null;
      var clicks = null;
      if (d > 0) {
        clicks = cfg.clickUnit === 'moa25'
          ? Math.round(elevMoa / 0.25)
          : Math.round(elevMil / 0.1);
      }
      return {
        dM: d, tofS: tS, vMs: vS, mach: mach, energyJ: energyJ,
        dropCm: yS * 100,
        windDriftCm: zS * 100 - coriolisCm,
        coriolisCm: coriolisCm,
        spinDriftCm: spinCm,
        totalDriftCm: zS * 100 + (spinCm !== null ? spinCm : 0),
        elevMil: elevMil, elevMoa: elevMoa, clicks: clicks
      };
    }

    if (sampleDistances.length > 0 && sampleDistances[0] === 0) {
      samples.push(makeSample(0, 0, y, 0, cfg.v0Ms));
      nextIdx = 1;
    }

    var reachedM = 0;
    for (var step = 0; step < MAX_STEPS; step++) {
      var vrx = vx - windX, vry = vy, vrz = vz - windZ;
      var vr = Math.sqrt(vrx * vrx + vry * vry + vrz * vrz);
      var ax = 0, ay = -GRAVITY, az = 0;

      if (vr > 1e-9) {
        var cdVal = cdForMach(cfg.dragModel, vr / soundMs);
        var aDrag = DRAG_SI * rho * vr * vr * cdVal / cfg.bc;
        ax -= aDrag * vrx / vr;
        ay -= aDrag * vry / vr;
        az -= aDrag * vrz / vr;
      }

      if (useCoriolis) {
        az += 2 * OMEGA_EARTH * (sinLat * vx - cosLat * vy * cosAz);
        ay += 2 * OMEGA_EARTH * cosLat * sinAz * vx;
      }

      vx += ax * DT; vy += ay * DT; vz += az * DT;
      x += vx * DT; y += vy * DT; z += vz * DT;
      t += DT;

      var speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
      var machNow = speed / soundMs;

      if (transsonicM === null && prevMach >= 1.2 && machNow < 1.2) {
        transsonicM = lerp(prevX, x, (prevMach - 1.2) / (prevMach - machNow));
      }
      if (subsonicM === null && prevMach >= 1.0 && machNow < 1.0) {
        subsonicM = lerp(prevX, x, (prevMach - 1.0) / (prevMach - machNow));
      }

      while (nextIdx < sampleDistances.length && sampleDistances[nextIdx] <= x) {
        var d = sampleDistances[nextIdx];
        var f = (x - prevX) > 1e-12 ? (d - prevX) / (x - prevX) : 1;
        f = clamp(f, 0, 1);
        samples.push(makeSample(d, lerp(prevT, t, f), lerp(prevY, y, f),
                                lerp(prevZ, z, f), lerp(prevSpeed, speed, f)));
        nextIdx++;
      }

      prevX = x; prevY = y; prevZ = z; prevT = t;
      prevSpeed = speed; prevMach = machNow;
      reachedM = x;

      if (nextIdx >= sampleDistances.length) break;
      if (speed < MIN_SPEED || t > MAX_TIME) break;
    }

    return { samples: samples, transsonicM: transsonicM,
             subsonicM: subsonicM, reachedM: reachedM };
  }

  /* Zero unter Null-Bedingungen (kein Wind/Coriolis/Spin) — wie beim Einschießen. */
  function solveZeroAngle(cfg, zeroM) {
    var tGuess = zeroM / cfg.v0Ms;
    var theta = Math.atan((cfg.sightHeightM + 0.5 * GRAVITY * tGuess * tGuess) / zeroM);
    var distances = [zeroM];
    for (var i = 0; i < 14; i++) {
      var res = simulate(cfg, theta, distances, false);
      if (res.samples.length === 0) break;
      var yAtZero = res.samples[0].dropCm / 100;
      if (Math.abs(yAtZero) < 0.0002) break;
      theta -= yAtZero / zeroM;
    }
    return theta;
  }

  /* --------------------------------------------------------------------------
     Öffentliche Hauptfunktion der App-Engine.
  --------------------------------------------------------------------------*/
  function computeTrajectory(params) {
    params = params || {};
    var v0Ms = toNum(params.v0Ms);
    var bc = toNum(params.bc);
    if (v0Ms === null || v0Ms <= 0) return { error: 'noV0', samples: null };
    if (bc === null || bc <= 0) return { error: 'noBc', samples: null };

    var zeroM = toNum(params.zeroM);
    if (zeroM === null || zeroM <= 0) zeroM = 100;
    var maxRangeM = toNum(params.maxRangeM);
    if (maxRangeM === null || maxRangeM <= 0) maxRangeM = 1000;
    if (maxRangeM < zeroM) maxRangeM = zeroM;
    var stepM = toNum(params.stepM);
    if (stepM === null || stepM <= 0) stepM = 50;
    var sightHeightM = toNum(params.sightHeightM);
    if (sightHeightM === null) sightHeightM = 0.04;

    var weightGr = toNum(params.weightGr);
    var twistIn = toNum(params.twistIn);
    var latitudeDeg = toNum(params.latitudeDeg);
    var azimuthDeg = toNum(params.azimuthDeg);
    if (azimuthDeg === null) azimuthDeg = 0;
    var windSpeedMs = toNum(params.windSpeedMs);
    if (windSpeedMs === null || windSpeedMs < 0) windSpeedMs = 0;
    var windAngleDeg = toNum(params.windAngleDeg);
    if (windAngleDeg === null) windAngleDeg = 0;

    var atmo = resolveAtmosphere(params);
    var miller = millerStability({
      weightGr: weightGr, diameterIn: params.diameterIn, twistIn: twistIn,
      bulletLengthIn: params.bulletLengthIn, bulletLengthMm: params.bulletLengthMm,
      v0Ms: v0Ms, tempC: atmo.tempC, pressureHpa: atmo.pressureHpa
    });

    var cfg = {
      v0Ms: v0Ms, bc: bc,
      dragModel: (params.dragModel === 'G7' || params.dragModel === 'g7') ? 'G7' : 'G1',
      weightGr: weightGr, sightHeightM: sightHeightM, atmo: atmo,
      windSpeedMs: windSpeedMs, windAngleDeg: windAngleDeg,
      latitudeDeg: latitudeDeg, azimuthDeg: azimuthDeg,
      enableCoriolis: !!params.enableCoriolis,
      enableSpinDrift: !!params.enableSpinDrift,
      twistIn: twistIn, sg: miller !== null ? miller.sg : null,
      clickUnit: params.clickUnit === 'moa25' ? 'moa25' : 'mil01'
    };

    var zeroAngle = solveZeroAngle(cfg, zeroM);
    var distances = [0];
    for (var d = stepM; d <= maxRangeM + 1e-9; d += stepM) distances.push(Math.round(d));
    if (distances[distances.length - 1] < maxRangeM - 1e-9) distances.push(maxRangeM);
    var full = simulate(cfg, zeroAngle, distances, true);

    return {
      error: null, samples: full.samples, zeroM: zeroM,
      zeroAngleRad: zeroAngle, zeroAngleMoa: zeroAngle * RAD_TO_MOA,
      maxRangeM: maxRangeM, reachedM: full.reachedM,
      transsonicM: full.transsonicM, subsonicM: full.subsonicM,
      dragModel: cfg.dragModel, bcUsed: bc, atmo: atmo, miller: miller,
      clickUnit: cfg.clickUnit,
      clickRad: cfg.clickUnit === 'moa25' ? MOA_CLICK_RAD : MIL_CLICK_RAD,
      muzzleEnergyJ: weightGr !== null ? 0.5 * weightGr * GRAIN_TO_KG * v0Ms * v0Ms : null
    };
  }

  /* --------------------------------------------------------------------------
     Einheiten-Helfer (ohne Rundung; gerundet wird in der UI).
  --------------------------------------------------------------------------*/
  var convert = {
    mToYd: function (m) { var n = toNum(m); return n === null ? null : n / 0.9144; },
    ydToM: function (yd) { var n = toNum(yd); return n === null ? null : n * 0.9144; },
    msToFps: function (ms) { var n = toNum(ms); return n === null ? null : n / 0.3048; },
    fpsToMs: function (fps) { var n = toNum(fps); return n === null ? null : n * 0.3048; },
    jToFtLb: function (j) { var n = toNum(j); return n === null ? null : n / 1.3558179483; },
    ftLbToJ: function (ftlb) { var n = toNum(ftlb); return n === null ? null : n * 1.3558179483; },
    cmToIn: function (cm) { var n = toNum(cm); return n === null ? null : n / 2.54; },
    inToCm: function (inch) { var n = toNum(inch); return n === null ? null : n * 2.54; },
    mmToIn: function (mm) { var n = toNum(mm); return n === null ? null : n / 25.4; },
    inToMm: function (inch) { var n = toNum(inch); return n === null ? null : n * 25.4; },
    grToGram: function (gr) { var n = toNum(gr); return n === null ? null : n * 0.06479891; },
    gramToGr: function (g) { var n = toNum(g); return n === null ? null : n / 0.06479891; },
    msToKmh: function (ms) { var n = toNum(ms); return n === null ? null : n * 3.6; },
    kmhToMs: function (kmh) { var n = toNum(kmh); return n === null ? null : n / 3.6; },
    hpaToInHg: function (hpa) { var n = toNum(hpa); return n === null ? null : n * 0.0295299830714; },
    inHgToHpa: function (inHg) { var n = toNum(inHg); return n === null ? null : n / 0.0295299830714; },
    cToF: function (c) { var n = toNum(c); return n === null ? null : n * 9 / 5 + 32; },
    fToC: function (f) { var n = toNum(f); return n === null ? null : (f - 32) * 5 / 9; }
  };

  /* --------------------------------------------------------------------------
     SELBSTTESTS — Fenster auf die korrekte Physik mit echten BRL-Tabellen
     kalibriert. Nachgerechnet (dt=0.0002, ICAO trocken):
       .308 168gr G1 0.462 V0 800 Zero 100 h 4cm → Drop@500 ≈ −204 cm, tof ≈ 0.784 s
       6.5CM 140gr G1 0.61 V0 820 Zero 100      → Drop@1000 ≈ −1084 cm, Mach@1100 ≈ 1.20
       .22LR 40gr  G1 0.13 V0 330 Zero 50       → Drop@100 ≈ −23.6 cm, E ≈ 98 J
     Ein G1-Einzel-BC gilt nur nahe v0; auf lange Distanz weicht die Bahn von
     G7-/4DOF-Daten ab. Das ist Modellgrenze, kein Rechenfehler.
  --------------------------------------------------------------------------*/
  function sampleAt(result, distanceM) {
    if (!result || !result.samples) return null;
    for (var i = 0; i < result.samples.length; i++) {
      if (Math.abs(result.samples[i].dM - distanceM) < 1e-6) return result.samples[i];
    }
    return null;
  }

  function checkRange(value, lo, hi) {
    return value !== null && isFinite(value) && value >= lo && value <= hi;
  }

  function selfTest() {
    var results = [];
    function addCase(id, name, checks) {
      var allOk = true;
      for (var i = 0; i < checks.length; i++) if (!checks[i].ok) allOk = false;
      results.push({ id: id, name: name, passed: allOk, checks: checks });
    }
    function check(label, value, lo, hi, unit) {
      return { label: label, value: value, expectedMin: lo, expectedMax: hi,
               unit: unit, ok: checkRange(value, lo, hi) };
    }

    var t1 = computeTrajectory({
      v0Ms: 800, bc: 0.462, dragModel: 'G1', weightGr: 168,
      zeroM: 100, sightHeightM: 0.04, maxRangeM: 600, stepM: 50,
      tempC: 15, pressureHpa: 1013.25, humidity: 0
    });
    var s1 = sampleAt(t1, 500);
    addCase('t1', '.308 Win 168gr, G1 0.462, V0 800 m/s, Zero 100 m', [
      check('Drop bei 500 m', s1 ? s1.dropCm : null, -240, -185, 'cm'),
      check('Flugzeit bei 500 m', s1 ? s1.tofS : null, 0.75, 0.85, 's')
    ]);

    var t2 = computeTrajectory({
      v0Ms: 820, bc: 0.61, dragModel: 'G1', weightGr: 140,
      zeroM: 100, sightHeightM: 0.04, maxRangeM: 1200, stepM: 50,
      tempC: 15, pressureHpa: 1013.25, humidity: 0
    });
    var s2 = sampleAt(t2, 1000), s2b = sampleAt(t2, 1100);
    addCase('t2', '6.5 CM 140gr, G1 0.61, V0 820 m/s, Zero 100 m', [
      check('Drop bei 1000 m', s2 ? s2.dropCm : null, -1250, -980, 'cm'),
      check('Mach bei 1100 m (überschall)', s2b ? s2b.mach : null, 1.0, 1.4, 'Mach')
    ]);

    var t3 = computeTrajectory({
      v0Ms: 330, bc: 0.13, dragModel: 'G1', weightGr: 40,
      zeroM: 50, sightHeightM: 0.04, maxRangeM: 150, stepM: 50,
      tempC: 15, pressureHpa: 1013.25, humidity: 0
    });
    var s3 = sampleAt(t3, 100);
    addCase('t3', '.22 LR 40gr, G1 0.13, V0 330 m/s, Zero 50 m', [
      check('Drop bei 100 m', s3 ? s3.dropCm : null, -28, -16, 'cm'),
      check('Energie bei 100 m', s3 ? s3.energyJ : null, 0, 150, 'J')
    ]);

    var sane = true;
    var cases = [t1, t2, t3];
    for (var c = 0; c < cases.length; c++) {
      var res = cases[c];
      if (!res || res.error || !res.samples) { sane = false; continue; }
      var prevE = Infinity, prevDrop = Infinity, pastZero = false;
      for (var i = 0; i < res.samples.length; i++) {
        var s = res.samples[i];
        if (!isFinite(s.dropCm) || !isFinite(s.tofS) || !isFinite(s.vMs)) sane = false;
        if (s.energyJ !== null) {
          if (!isFinite(s.energyJ) || s.energyJ > prevE + 1e-6) sane = false;
          prevE = s.energyJ;
        }
        if (s.dM >= res.zeroM) {
          if (pastZero && s.dropCm > prevDrop + 1e-6) sane = false;
          pastZero = true; prevDrop = s.dropCm;
        }
      }
    }
    results.push({
      id: 'sanity', name: 'Sanität: keine NaN, Energie/Drop monoton', passed: sane,
      checks: [{ label: 'Alle Samples endlich und monoton', value: sane ? 1 : 0,
                 expectedMin: 1, expectedMax: 1, unit: '', ok: sane }]
    });

    var allPassed = true;
    for (var r = 0; r < results.length; r++) if (!results[r].passed) allPassed = false;
    return { passed: allPassed, results: results };
  }

  /* --------------------------------------------------------------------------
     Export — eine Cd-Quelle, beide Konsumenten
  --------------------------------------------------------------------------*/
  var API = {
    VERSION: '1.2.0',
    DT: DT, GRAVITY: GRAVITY, ISA_RHO0: ISA_RHO0,
    MIL_CLICK_RAD: MIL_CLICK_RAD, MOA_CLICK_RAD: MOA_CLICK_RAD,
    // Cd-Schnittstelle (neu, für ballistics-4dof.js)
    cd: cd,
    tables: TABLES,
    source: DRAG_SOURCE,
    G1_TABLE: G1_TABLE,
    G7_TABLE: G7_TABLE,
    getCd: getCd,
    lerpCd: lerpCd,
    // App-API (unverändert)
    computeTrajectory: computeTrajectory,
    solveZeroAngle: solveZeroAngle,
    cdForMach: cdForMach,
    speedOfSound: speedOfSound,
    airDensity: airDensity,
    densityAltitudeM: densityAltitudeM,
    isaPressureHpa: isaPressureHpa,
    isaTempC: isaTempC,
    resolveAtmosphere: resolveAtmosphere,
    millerStability: millerStability,
    spinDriftM: spinDriftM,
    coriolisDriftM: coriolisDriftM,
    eotvosShiftM: eotvosShiftM,
    riflemanEquivalentRangeM: riflemanEquivalentRangeM,
    convert: convert,
    toNum: toNum,
    selfTest: selfTest
  };

  var DRAG_API = { G1_TABLE: G1_TABLE, G7_TABLE: G7_TABLE, getCd: getCd, lerpCd: lerpCd };

  if (typeof window !== 'undefined') {
    window.Ballistics = API;        // app.js + ballistics-4dof.js (cd)
    window.BallisticsDrag = DRAG_API; // Alt-Pfad
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  }
})(typeof self !== 'undefined' ? self : this);