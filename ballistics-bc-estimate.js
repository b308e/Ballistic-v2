/* ============================================================================
   ballistics-bc-estimate.js — Individueller BC aus eigenen Messwerten
   Version 1.0.0 · Browser + Node.js · Vanilla JS · reine Logik (keine UI)

   ABHÄNGIGKEIT
   Benötigt ballistics-4dof.js mit solve4DOF(inputs) (das seinerseits
   ballistics.js mit cd(form,mach) braucht). In Node wird die Engine per
   require('./ballistics-4dof.js') geladen, im Browser über
   window.Ballistics4DOF (Lade-Reihenfolge in index.html beachten).
   Fehlt die Engine, wirft die Datei beim Laden einen Klartext-Fehler —
   wie ballistics-4dof.js selbst. Kein stiller Fallback.

   API
     estimateBcFromMeasurements(input)
       -> { ok, bcG1, bcG7,
            ci95: { g1: [lo, hi], g7: [lo, hi] },
            rmseMs, rmseG1Ms, rmseG7Ms, nMeasurements, errors: [] }
     input = { v0Ms,
               measurements: [{ distanceM, vMs }, ...],
               weather: { tempC, pressureHpa, humidity (0..1), altitudeM },
               bullet:  { weightGr, diameterIn, bulletLengthIn, twistIn } }
     weather/bullet sind optional (Defaults siehe unten).

   ALGORITHMUS
   Für jede Form (g1: Suchbereich [0.05, 1.2]; g7: [0.03, 0.65]) wird der
   BC per Golden-Section-Suche (40 Iterationen, Intervallschrumpfung um
   den Faktor 0.618 je Schritt) minimiert. Zielfunktion ist der RMSE (m/s)
   zwischen gemessenem vMs und dem solve4DOF-simulierten v an den
   Messdistanzen (Interpolation zwischen den 10-m-Samples, falls eine
   Messdistanz nicht auf einem Sample liegt). Simulationsrahmen: Wind 0,
   stepM 10, maxDistanceM = größte Messdistanz, zeroDistanceM = 100 m
   falls <= maxDistanceM sonst kleinste Messdistanz, sightHeightIn 2,
   Neigung 0, Breite/Azimut 0, Coriolis/Eötvös/Magnus aus (sie ändern die
   Längsgeschwindigkeit nicht nennenswert und sind für eine reine
   Drag-Anpassung nicht Teil der Messung); Transsonik-Korrektur der
   Engine bleibt an (Engine-Default). Fehlt ein Simulations-Sample
   (v === null, z.B. jenseits reachedM) oder meldet die Engine ok:false,
   geht der Punkt mit einer Penalty von 1000 m/s Fehler ein (hoher
   Penalty, damit die Suche solche BC-Werte meidet).

   KONFIDENZINTERVALL (ci95) — METHODE
   ci95 ist KEIN statistisches Wald-/Profil-Likelihood-Intervall, sondern
   die vorgegebene pragmatische Heuristik derselben Schnittstelle:
   der zusammenhängende BC-Bereich um das Optimum, in dem
   RMSE <= minRMSE + 1.0 m/s gilt. Gesucht wird vom Optimum aus in
   Schritten von 0.002 nach unten und oben, bis die Schwelle erstmals
   überschritten wird (Grenze = letzter Wert innerhalb der Schwelle)
   oder der Suchbereichsrand erreicht ist. Die Bezeichnung "ci95"
   folgt der API-Vorgabe; inhaltlich ist es ein "RMSE+1-m/s-Bereich".

   DEFAULTS
   weather: 15 °C / 1013.25 hPa / 0.5 / 0 m.
   bullet:  weightGr 168, diameterIn 0.308, twistIn 10.
   bulletLengthIn wird nur übergeben, wenn angegeben. Prüfung der
   Engine (ballistics-4dof.js, requireNumber-Block und SG-Abschnitt):
   bulletLengthIn ist dort KEIN Pflichtfeld — fehlt es, liefert die
   Engine ok:true mit sg=null + Warnung (Spin Drift aus), kein Fehler.
   Die Längsgeschwindigkeit (Drag) hängt nicht an der Geschosslänge,
   daher ist das Weglassen für diese Schätzung unschädlich und ehrlich
   (es wird keine Länge erfunden). Ein explizit ungültiger Wert
   (nicht endlich oder <= 0) ist dagegen ein Eingabefehler.

   FEHLERVERHALTEN
   Ungültige Eingaben (v0Ms fehlt/nicht > 0, weniger als 2 Messungen,
   vMs <= 0, distanceM <= 0, humidity außerhalb [0,1], ungültige
   optionalen Felder) -> { ok:false, bcG1:null, bcG7:null,
   ci95:{g1:[null,null],g7:[null,null]}, rmseMs:null, ...,
   nMeasurements, errors:[...] }. Es wird nie geworfen.
   rmseMs ist der RMSE am G1-Optimum (Primärform); rmseG1Ms/rmseG7Ms
   geben beide Formen getrennt an.

   Browser: window.BallisticsBcEstimate · Node: module.exports
   ==========================================================================*/
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory(require('./ballistics-4dof.js'));
  } else {
    var dep = root.Ballistics4DOF || null;
    if (!dep || typeof dep.solve4DOF !== 'function') {
      throw new Error('ballistics-bc-estimate.js: Abhaengigkeit fehlt — ' +
        'ballistics-4dof.js muss vorher geladen sein und ' +
        'window.Ballistics4DOF.solve4DOF bereitstellen.');
    }
    root.BallisticsBcEstimate = factory(dep);
  }
}(typeof self !== 'undefined' ? self : this, function (Engine) {
  'use strict';

  if (!Engine || typeof Engine.solve4DOF !== 'function') {
    throw new Error('ballistics-bc-estimate.js: Engine ohne solve4DOF — ' +
      'ballistics-4dof.js muss solve4DOF bereitstellen.');
  }

  var VERSION = '1.0.0';

  var GOLDEN_ITERATIONS = 40;
  var SEARCH_RANGES = { g1: [0.05, 1.2], g7: [0.03, 0.65] };
  var CI_STEP = 0.002;
  var CI_RMSE_MARGIN_MS = 1.0;
  var PENALTY_MS = 1000;
  var STEP_M = 10;
  var SIGHT_HEIGHT_IN = 2;

  var DEFAULT_WEATHER = { tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0 };
  var DEFAULT_BULLET = { weightGr: 168, diameterIn: 0.308, twistIn: 10 };

  function isFiniteNumber(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function failure(errors, nMeasurements) {
    return {
      ok: false,
      bcG1: null,
      bcG7: null,
      ci95: { g1: [null, null], g7: [null, null] },
      rmseMs: null,
      rmseG1Ms: null,
      rmseG7Ms: null,
      nMeasurements: nMeasurements || 0,
      errors: errors
    };
  }

  /* Optionalen Zahlenwert mit Default auflösen. Vorhanden aber ungültig
     (nicht endlich) -> Fehlertext in errors aufnehmen und null liefern. */
  function pickNumber(container, key, def, label, errors) {
    var v = container ? container[key] : undefined;
    if (v === undefined || v === null) return def;
    if (!isFiniteNumber(v)) {
      errors.push(label + '.' + key + ' muss eine endliche Zahl sein (oder fehlen)');
      return null;
    }
    return v;
  }

  /* Simuliertes v an einer Messdistanz aus den Engine-Samples.
     Exakt getroffene Distanz direkt, sonst lineare Interpolation
     zwischen den beiden Nachbar-Samples (Samples sind aufsteigend
     sortiert; letztes Sample liegt immer bei maxDistanceM).
     Null/fehlende Samples -> null (Penalty im Aufrufer). */
  function simulatedVAt(samples, distanceM) {
    if (!samples || samples.length === 0) return null;
    for (var i = 0; i < samples.length; i++) {
      var s = samples[i];
      if (!s || !isFiniteNumber(s.distance)) return null;
      if (Math.abs(s.distance - distanceM) <= 1e-9) {
        return isFiniteNumber(s.v) ? s.v : null;
      }
      if (s.distance > distanceM) {
        if (i === 0) return null;
        var p0 = samples[i - 1], p1 = s;
        if (!isFiniteNumber(p0.v) || !isFiniteNumber(p1.v)) return null;
        if (p1.distance === p0.distance) return null;
        var f = (distanceM - p0.distance) / (p1.distance - p0.distance);
        return p0.v + (p1.v - p0.v) * f;
      }
    }
    return null; /* hinter dem letzten Sample */
  }

  function estimateBcFromMeasurements(input) {
    var errors = [];
    var nMeasurements = 0;

    if (!input || typeof input !== 'object') {
      return failure(['estimateBcFromMeasurements: input-Objekt erforderlich'], 0);
    }

    /* ---------------- Validierung: v0Ms + Messungen ---------------- */
    var v0Ms = input.v0Ms;
    if (!isFiniteNumber(v0Ms) || v0Ms <= 0) {
      errors.push('estimateBcFromMeasurements: v0Ms > 0 erforderlich');
    }

    var measurements = input.measurements;
    if (!Array.isArray(measurements)) {
      errors.push('estimateBcFromMeasurements: measurements-Array erforderlich');
      measurements = [];
    }
    nMeasurements = measurements.length;
    if (measurements.length < 2) {
      errors.push('estimateBcFromMeasurements: mindestens 2 Messungen erforderlich');
    }

    var maxDistM = 0, minDistM = Infinity;
    for (var i = 0; i < measurements.length; i++) {
      var m = measurements[i];
      if (!m || typeof m !== 'object') {
        errors.push('estimateBcFromMeasurements: measurements[' + i + '] ist kein Objekt');
        continue;
      }
      if (!isFiniteNumber(m.distanceM) || m.distanceM <= 0) {
        errors.push('estimateBcFromMeasurements: measurements[' + i +
          '].distanceM > 0 erforderlich');
      } else {
        if (m.distanceM > maxDistM) maxDistM = m.distanceM;
        if (m.distanceM < minDistM) minDistM = m.distanceM;
      }
      if (!isFiniteNumber(m.vMs) || m.vMs <= 0) {
        errors.push('estimateBcFromMeasurements: measurements[' + i +
          '].vMs > 0 erforderlich');
      }
    }

    /* ---------------- Defaults: weather / bullet ------------------- */
    var weatherIn = (input.weather && typeof input.weather === 'object') ? input.weather : {};
    if (input.weather !== undefined && input.weather !== null &&
        typeof input.weather !== 'object') {
      errors.push('estimateBcFromMeasurements: weather muss ein Objekt sein (oder fehlen)');
    }
    var bulletIn = (input.bullet && typeof input.bullet === 'object') ? input.bullet : {};
    if (input.bullet !== undefined && input.bullet !== null &&
        typeof input.bullet !== 'object') {
      errors.push('estimateBcFromMeasurements: bullet muss ein Objekt sein (oder fehlen)');
    }

    var tempC = pickNumber(weatherIn, 'tempC', DEFAULT_WEATHER.tempC,
      'weather', errors);
    var pressureHpa = pickNumber(weatherIn, 'pressureHpa', DEFAULT_WEATHER.pressureHpa,
      'weather', errors);
    var humidity = pickNumber(weatherIn, 'humidity', DEFAULT_WEATHER.humidity,
      'weather', errors);
    var altitudeM = pickNumber(weatherIn, 'altitudeM', DEFAULT_WEATHER.altitudeM,
      'weather', errors);
    if (humidity !== null && (humidity < 0 || humidity > 1)) {
      errors.push('estimateBcFromMeasurements: weather.humidity muss in [0,1] liegen');
    }

    var weightGr = pickNumber(bulletIn, 'weightGr', DEFAULT_BULLET.weightGr,
      'bullet', errors);
    var diameterIn = pickNumber(bulletIn, 'diameterIn', DEFAULT_BULLET.diameterIn,
      'bullet', errors);
    var twistIn = pickNumber(bulletIn, 'twistIn', DEFAULT_BULLET.twistIn,
      'bullet', errors);
    if (weightGr !== null && weightGr <= 0) {
      errors.push('estimateBcFromMeasurements: bullet.weightGr > 0 erforderlich');
    }
    if (diameterIn !== null && diameterIn <= 0) {
      errors.push('estimateBcFromMeasurements: bullet.diameterIn > 0 erforderlich');
    }

    /* bulletLengthIn: optional (Engine toleriert Fehlen, sg=null).
       Nur bei gültigem, explizit gegebenem Wert übergeben. */
    var bulletLengthIn = null; /* null = weglassen */
    if (bulletIn.bulletLengthIn !== undefined && bulletIn.bulletLengthIn !== null) {
      if (!isFiniteNumber(bulletIn.bulletLengthIn) || bulletIn.bulletLengthIn <= 0) {
        errors.push('estimateBcFromMeasurements: bullet.bulletLengthIn muss ' +
          'eine endliche Zahl > 0 sein (oder fehlen)');
      } else {
        bulletLengthIn = bulletIn.bulletLengthIn;
      }
    }

    if (errors.length > 0) return failure(errors, nMeasurements);

    /* ---------------- Simulationsrahmen pro Vorgabe ---------------- */
    var zeroDistanceM = (maxDistM >= 100) ? 100 : minDistM;

    function rmseForBc(bc, bcForm) {
      var cfg = {
        v0Ms: v0Ms,
        bc: bc,
        bcForm: bcForm,
        weightGr: weightGr,
        diameterIn: diameterIn,
        twistIn: twistIn,
        latitudeDeg: 0,
        azimuthDeg: 0,
        inclDeg: 0,
        tempC: tempC,
        pressureHpa: pressureHpa,
        humidity: humidity,
        altitudeM: altitudeM,
        windSpeedMs: 0,
        windDirDeg: 0,
        zeroDistanceM: zeroDistanceM,
        sightHeightIn: SIGHT_HEIGHT_IN,
        stepM: STEP_M,
        maxDistanceM: maxDistM,
        transsonic: true,
        coriolis: false,
        eotvos: false,
        magnus: false
      };
      if (bulletLengthIn !== null) cfg.bulletLengthIn = bulletLengthIn;

      var res = null;
      try {
        res = Engine.solve4DOF(cfg);
      } catch (e) {
        return PENALTY_MS;
      }
      if (!res || res.ok !== true || !Array.isArray(res.samples)) {
        return PENALTY_MS;
      }

      var sumSq = 0;
      for (var j = 0; j < measurements.length; j++) {
        var simV = simulatedVAt(res.samples, measurements[j].distanceM);
        var err = (simV === null) ? PENALTY_MS : (simV - measurements[j].vMs);
        sumSq += err * err;
      }
      var rmse = Math.sqrt(sumSq / measurements.length);
      return isFinite(rmse) ? rmse : PENALTY_MS;
    }

    /* ---------------- Golden-Section + CI-Expansion ---------------- */
    function fitForm(bcForm) {
      var range = SEARCH_RANGES[bcForm];
      var a = range[0], b = range[1];
      var gr = (Math.sqrt(5) - 1) / 2; /* 0.618... */

      var c = b - gr * (b - a);
      var d = a + gr * (b - a);
      var fc = rmseForBc(c, bcForm);
      var fd = rmseForBc(d, bcForm);

      for (var it = 0; it < GOLDEN_ITERATIONS; it++) {
        if (fc < fd) {
          b = d; d = c; fd = fc;
          c = b - gr * (b - a);
          fc = rmseForBc(c, bcForm);
        } else {
          a = c; c = d; fc = fd;
          d = a + gr * (b - a);
          fd = rmseForBc(d, bcForm);
        }
      }

      var optimum = (a + b) / 2;
      var minRmse = rmseForBc(optimum, bcForm);
      var threshold = minRmse + CI_RMSE_MARGIN_MS;

      /* Nach unten expandieren (Schritt 0.002); Grenze = letzter
         Wert mit RMSE <= Schwelle, sonst der Suchbereichsrand. */
      var lo = optimum;
      while (lo - CI_STEP >= range[0]) {
        var candLo = lo - CI_STEP;
        if (rmseForBc(candLo, bcForm) <= threshold) {
          lo = candLo;
        } else {
          break;
        }
      }
      if (optimum - CI_STEP < range[0]) lo = range[0];

      var hi = optimum;
      while (hi + CI_STEP <= range[1]) {
        var candHi = hi + CI_STEP;
        if (rmseForBc(candHi, bcForm) <= threshold) {
          hi = candHi;
        } else {
          break;
        }
      }
      if (optimum + CI_STEP > range[1]) hi = range[1];

      return { bc: optimum, rmse: minRmse, ci: [lo, hi] };
    }

    var fitG1 = fitForm('g1');
    var fitG7 = fitForm('g7');

    return {
      ok: true,
      bcG1: fitG1.bc,
      bcG7: fitG7.bc,
      ci95: { g1: fitG1.ci, g7: fitG7.ci },
      rmseMs: fitG1.rmse,
      rmseG1Ms: fitG1.rmse,
      rmseG7Ms: fitG7.rmse,
      nMeasurements: nMeasurements,
      errors: []
    };
  }

  return {
    estimateBcFromMeasurements: estimateBcFromMeasurements,
    version: VERSION
  };
}));
