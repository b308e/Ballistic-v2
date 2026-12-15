/* ============================================================================
   ux-training.js — Effekt-Training (Isolation der Einzel-Effekte) v1.0.0
   Browser + Node.js · Vanilla JS

   TEIL A — REINER KERN (UMD wie ballistics-bc-estimate.js)
   window.UXTraining (Browser) bzw. module.exports (Node), Node-testbar
   per vm.Engine: window.Ballistics4DOF.solve4DOF(inputs) bzw. im Node-
   Zweig require('./ballistics-4dof.js'). Ein fehlender Engine-Bezug ist
   KEIN Ladefehler: computeDeltas liefert dann { ok:false, errors:[...] }.

   API (Teil A)
     EFFECTS        ['coriolis','eotvos','spin','transsonic','wind',
                     'density','slope']  (genau diese Reihenfolge)
     EFFECT_DEFS    Objekte in gleicher Reihenfolge ({key,...META[key]})
     EFFECT_META    je Effekt { key, labelDe, labelEn, color,
                    explainDe, explainEn, unitNote }
                    (Texte generisch; Zahlen kommen live aus der UI)
     computeDeltas(inputs)
       -> { ok:true, signature, baseline:{samples},
            effects:{ <key>:{ deltas:[{d,dDropCm,dWindCm,mach,v}],
                             meta:{...} }, ... },
            anyEffectActive:{ <key>:bool, ... }, errors:[] }
       -> { ok:false, errors:[...], signature, baseline:null,
            effects:{}, anyEffectActive:{...} }   (wirft nie)
     effectiveAt(effect, distM)
       effect = Effects-Objekt ({deltas,meta}), Deltas-Array oder
       Effekt-Schluessel (string, dann window.UXTraining.lastResult).
       Optional auch effectiveAt(result, key, distM).
       -> naechste Delta-Zeile mit d <= distM oder null.
     signatureFor(inputs) / canonicalSignature(inputs)
       Stabile JSON-Signatur der relevanten Felder (Keys sortiert).
     lastResult     wird von der UI (Teil B) gesetzt, sonst null.
     version        '1.0.0'

   ISOLATION (genau ein Effekt pro Paar; inputs wird NIE veraendert —
   jeder Lauf bekommt einen JSON-Deep-Klon):
     Baseline      Klon mit coriolis=false, eotvos=false, magnus=false,
                   transsonic=false (Wind/Wetter/Neigung wie inputs).
                   Diese Baseline ist zugleich Ziel-Lauf fuer
                   wind/density/slope.
     coriolis      Ziel: coriolis=true, alle anderen Effekt-Flags false.
     eotvos        Ziel: eotvos=true, alle anderen Effekt-Flags false.
     spin          Ziel: magnus=true, alle anderen Effekt-Flags false.
     transsonic    Ziel: transsonic=true, alle anderen Effekt-Flags false.
     wind          Ziel = Baseline (Wind wie inputs, Flags false);
                   Baseline: windSpeedMs=0 (sonst wie Ziel).
     density       Ziel = Baseline (Wetter wie inputs, Flags false);
                   Baseline: tempC=15, pressureHpa=1013.25,
                   humidity=0.5, altitudeM=0 (sonst wie Ziel).
     slope         Ziel = Baseline (inclDeg wie inputs, Flags false);
                   Baseline: inclDeg=0 (sonst wie Ziel).
   Delta je Sample: dDropCm = Ziel.dropCm - Base.dropCm,
   dWindCm = Ziel.windageCm - Base.windageCm; mach/v vom Ziel-Lauf.
   Nulls (unerreichte Samples) werden uebernommen: ist ein Wert in
   Ziel oder Baseline null, ist das Delta null.
   Scheitert ein Engine-Lauf (ok:false oder Ausnahme), liefert
   computeDeltas ok:false mit der ersten Engine-Fehlermeldung.

   TEIL B — BROWSER-UI (IIFE, Mount-Guard window.__sniperTrainingMounted)
   MutationObserver auf #app: baut in #training-root (sofern leer) eine
   .training-panel mit .tr-controls (#tr-dist 300/500/800/1000,
   #tr-exagg 1/5/10/20, #tr-recompute), .tr-grid mit je einer
   .effect-card.effect-<key> (h3, span.tr-badge, canvas.tr-chart
   [data-tr-chart=key], div.tr-values, details.tr-explain) und
   .tr-impact-wrap (canvas#tr-impact-canvas + div#tr-impact-legend;
   die Zeichenflaeche gehoert dem Impact-Modul, die Legende fuellt
   dieses Modul). Datenquelle: window.SniperData.A.inputs (kein
   DOM-Parsing). Events auf window: 'sniper:training-data'
   (Detail {signature}), 'sniper:training-dist' (Detail
   {distM,distanceM,dist}), 'sniper:training-exagg'
   (Detail {exaggeration,exagg,factor}). Recompute nur bei
   Signatur-Aenderung (Observer) oder per Button; Budget ~6/3 s.
   ========================================================================== */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && typeof module.exports === 'object') {
    var dep = null;
    try { dep = require('./ballistics-4dof.js'); } catch (e) { dep = null; }
    module.exports = factory(dep, root);
  } else {
    root.UXTraining = factory(root.Ballistics4DOF || null, root);
  }
}(typeof self !== 'undefined' ? self : this, function (Engine, root) {
  'use strict';

  var VERSION = '1.0.0';

  var EFFECTS = ['coriolis', 'eotvos', 'spin', 'transsonic', 'wind', 'density', 'slope'];

  var STANDARD_WEATHER = { tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0 };

  /* Relevante Felder fuer die kanonische Signatur (Auswahl unsortiert,
     serialisiert wird mit sortierten Keys). */
  var SIGNATURE_FIELDS = [
    'v0Ms', 'bc', 'bcForm', 'weightGr', 'diameterIn', 'bulletLengthIn', 'twistIn',
    'latitudeDeg', 'azimuthDeg', 'inclDeg', 'tempC', 'pressureHpa', 'humidity',
    'altitudeM', 'windSpeedMs', 'windDirDeg', 'zeroDistanceM', 'sightHeightIn',
    'stepM', 'maxDistanceM', 'transsonic', 'coriolis', 'eotvos', 'magnus'
  ];
  var FLAG_FIELDS = ['transsonic', 'coriolis', 'eotvos', 'magnus'];

  var EFFECT_META = {
    coriolis: {
      key: 'coriolis', labelDe: 'Coriolis', labelEn: 'Coriolis', color: '#4287f5',
      explainDe: 'Die Erdrotation lenkt das Geschoss aus dem idealen Flug: Auf der Nordhalbkugel wird ein Schuss nach Norden seitlich abgelenkt (DeltaWind positiv nach rechts), nach Süden entgegengesetzt, und der Vertikalanteil verändert den Fall abhängig von Breite und Flugzeit. Die Ablenkung ist klein, wächst aber mit der Distanz. Ohne Breiten-/Azimut-Angabe bleibt der Effekt wirkungslos.',
      explainEn: 'The rotation of the Earth deflects the bullet from its ideal path: in the northern hemisphere a shot to the north is deflected sideways (positive wind delta to the right), a shot to the south the opposite way, and the vertical part changes the drop depending on latitude and time of flight. The deflection is small but grows with distance. Without latitude and azimuth data the effect stays inactive.',
      unitNote: 'cm · ΔDrop / ΔWind'
    },
    eotvos: {
      key: 'eotvos', labelDe: 'Eötvös', labelEn: 'Eötvös', color: '#38d39f',
      explainDe: 'Der Eötvös-Effekt ist der Vertikalanteil der Erdrotation: Ein Schuss nach Osten (Azimut 90°) bewegt sich mit der Rotation der Erde und fühlt sich so leichter – er fällt weniger, das DeltaDrop ist negativ. Nach Westen ist es umgekehrt, das Geschoss fällt stärker. Nord- und Süd-Schüsse bleiben davon unberührt, weil ihre Ost-Komponente null ist.',
      explainEn: 'The Eötvös effect is the vertical part of the Earth rotation: a shot to the east (azimuth 90°) moves with the rotation of the Earth and effectively feels lighter – it drops less, so the drop delta is negative. To the west it is the other way round and the bullet drops more. North and south shots are unaffected because their eastward component is zero.',
      unitNote: 'cm · ΔDrop / ΔWind'
    },
    spin: {
      key: 'spin', labelDe: 'Spin Drift (Magnus)', labelEn: 'Spin drift (Magnus)', color: '#f5a524',
      explainDe: 'Ein drallstabilisiertes Geschoss erfährt über die Magnus-Wechselwirkung mit der Luft eine seitliche Ablage in die Drallrichtung: Rechtsdrall (twistIn positiv) schiebt nach rechts, das DeltaWind ist positiv, Linksdrall umgekehrt. Die Ablage folgt näherungsweise der Litz-Formel 1.25·(SG+1.2)·t^1.83 und wächst überproportional mit der Flugzeit. Ohne bekannte Geschosslänge ist SG nicht berechenbar – die Engine schaltet Spin Drift dann ab, das Delta bleibt null.',
      explainEn: 'A spin-stabilised bullet experiences a lateral drift from the Magnus interaction with the air, in the direction of the spin: a right-hand twist (positive twistIn) drifts to the right, so the wind delta is positive, and a left-hand twist does the opposite. The drift roughly follows the Litz formula 1.25·(SG+1.2)·t^1.83 and grows faster than linearly with time of flight. Without a known bullet length SG cannot be computed – the engine then switches spin drift off and the delta stays zero.',
      unitNote: 'cm · ΔDrop / ΔWind'
    },
    transsonic: {
      key: 'transsonic', labelDe: 'Transsonik', labelEn: 'Transonic', color: '#9b59b6',
      explainDe: 'Nahe Mach 1 steigt der Luftwiderstand stark an; die Engine bildet das als kurzzeitige BC-Reduktion ab (bis zu 12,5 % bei Mach 1, wirksam im Fenster Mach 0,8 bis 1,2). Das Geschoss verliert dort überproportional an Geschwindigkeit und fällt stärker, das DeltaDrop wird positiv. Solange alle Samples deutlich über Mach 1,2 liegen, ist der Effekt exakt null.',
      explainEn: 'Near Mach 1 air drag rises sharply; the engine models this as a temporary BC reduction (up to 12.5 % at Mach 1, active in the Mach 0.8 to 1.2 window). The bullet loses velocity disproportionately there and drops more, so the drop delta becomes positive. As long as all samples stay well above Mach 1.2, the effect is exactly zero.',
      unitNote: 'cm · ΔDrop / ΔWind'
    },
    wind: {
      key: 'wind', labelDe: 'Wind', labelEn: 'Wind', color: '#22c3d8',
      explainDe: 'Seitenwind schiebt die Bahn über den Luftwiderstand seitlich ab (DeltaWind), Gegen- und Rückenwind verändern Relativgeschwindigkeit, Flugzeit und damit auch den Fall. Richtung und Größe folgen Windgeschwindigkeit und Windrichtung relativ zur Schusslinie und wachsen mit der Flugzeit. Ein höherer BC federt den Wind entsprechend ab.',
      explainEn: 'A crosswind pushes the trajectory sideways through air drag (wind delta), while head- and tailwind change the relative velocity, the time of flight and therefore also the drop. Direction and size follow wind speed and wind direction relative to the firing line and grow with time of flight. A higher BC correspondingly reduces the wind drift.',
      unitNote: 'cm · ΔDrop / ΔWind'
    },
    density: {
      key: 'density', labelDe: 'Luftdichte (Wetter)', labelEn: 'Air density (weather)', color: '#9db0c3',
      explainDe: 'Temperatur, Druck, Feuchte und Höhe verändern die Luftdichte und damit den Widerstand: Dichte (kalte, schwere Luft) bremst stärker, das Geschoss fällt gegenüber dem Standard mehr, das DeltaDrop ist positiv; dünne Luft lässt es flacher fliegen. Als Standard gilt 15 °C, 1013,25 hPa, 50 % Feuchte und 0 m Höhe. Feuchte Luft ist bei gleichem Druck geringfügig leichter als trockene.',
      explainEn: 'Temperature, pressure, humidity and altitude change the air density and thus the drag: denser air (cold, heavy air) slows the bullet more, it drops more than under standard conditions and the drop delta is positive; thinner air lets it fly flatter. The standard here is 15 °C, 1013.25 hPa, 50 % humidity and 0 m altitude. Humid air is slightly lighter than dry air at the same pressure.',
      unitNote: 'cm · ΔDrop / ΔWind'
    },
    slope: {
      key: 'slope', labelDe: 'Neigung', labelEn: 'Incline (slope)', color: '#e06c5a',
      explainDe: 'Bei geneigter Schussbahn wirkt nur die Vertikalkomponente der Schwerkraft quer zur Visierlinie – der Fall unter die Visierlinie skaliert näherungsweise mit cos(Neigung) und ist daher bei bergauf wie bergab kleiner als bei horizontalem Schuss (DeltaDrop negativ gegen die horizontale Baseline). Die Komponente entlang der Bahn bremst bergauf zusätzlich und beschleunigt bergab. Maßgeblich ist die Schrägdistanz entlang der Schussachse.',
      explainEn: 'On an inclined shot only the vertical component of gravity acts across the line of sight – the drop below the line of sight scales roughly with cos(incline) and is therefore smaller than on a flat shot, uphill and downhill alike (negative drop delta against the flat baseline). The component along the trajectory additionally decelerates uphill and accelerates downhill. The slant distance along the firing axis is what counts.',
      unitNote: 'cm · ΔDrop / ΔWind'
    }
  };

  var EFFECT_DEFS = EFFECTS.map(function (key) {
    var m = EFFECT_META[key], copy = {}, k;
    for (k in m) if (Object.prototype.hasOwnProperty.call(m, k)) copy[k] = m[k];
    return copy;
  });

  function isFiniteNumber(v) { return typeof v === 'number' && isFinite(v); }

  function resolveEngine() {
    if (Engine && typeof Engine.solve4DOF === 'function') return Engine;
    var candidates = [];
    if (root) candidates.push(root);
    if (typeof globalThis !== 'undefined') candidates.push(globalThis);
    if (typeof window !== 'undefined') candidates.push(window);
    if (typeof self !== 'undefined') candidates.push(self);
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c && c.Ballistics4DOF && typeof c.Ballistics4DOF.solve4DOF === 'function') {
        return c.Ballistics4DOF;
      }
      if (c && c.window && c.window.Ballistics4DOF &&
          typeof c.window.Ballistics4DOF.solve4DOF === 'function') {
        return c.window.Ballistics4DOF;
      }
    }
    return null;
  }

  /* JSON-Deep-Klon — inputs wird ausschliesslich als Klon angefasst. */
  function cloneInputs(inputs) {
    return JSON.parse(JSON.stringify(inputs));
  }

  /* Engine-Flag-Semantik: fehlend/null = true (wie solve4DOF selbst). */
  function engineFlag(inputs, name) {
    var v = inputs ? inputs[name] : undefined;
    return (v === undefined || v === null) ? true : !!v;
  }

  function flagValue(inputs, name) {
    var v = inputs ? inputs[name] : undefined;
    return (v === undefined || v === null) ? null : v;
  }

  function signatureFor(inputs) {
    if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) return null;
    var fields = SIGNATURE_FIELDS.slice().sort();
    var out = {};
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (FLAG_FIELDS.indexOf(f) >= 0) {
        out[f] = engineFlag(inputs, f);
      } else {
        var v = inputs[f];
        out[f] = (v === undefined ? null : v);
      }
    }
    return JSON.stringify(out);
  }

  /* ISA-Ersatzwerte, nur fuer die density-Aktiv-Erkennung (null = ISA). */
  function isaTempC(alt) {
    var a = Math.max(-1000, Math.min(11000, isFiniteNumber(alt) ? alt : 0));
    return 15 - 0.0065 * a;
  }
  function isaPressureHpa(alt) {
    var a = Math.max(-1000, Math.min(11000, isFiniteNumber(alt) ? alt : 0));
    var tStd = 288.15 - 0.0065 * a;
    return 1013.25 * Math.pow(tStd / 288.15, 5.25588);
  }

  function computeAnyActive(inputs) {
    var tempEff = isFiniteNumber(inputs.tempC) ? inputs.tempC : isaTempC(inputs.altitudeM);
    var pressEff = isFiniteNumber(inputs.pressureHpa) ? inputs.pressureHpa
      : isaPressureHpa(inputs.altitudeM);
    var humEff = isFiniteNumber(inputs.humidity) ? inputs.humidity : null;
    return {
      coriolis: engineFlag(inputs, 'coriolis'),
      eotvos: engineFlag(inputs, 'eotvos'),
      spin: engineFlag(inputs, 'magnus'),
      transsonic: engineFlag(inputs, 'transsonic'),
      wind: isFiniteNumber(inputs.windSpeedMs) ? inputs.windSpeedMs !== 0 : false,
      density: !(Math.abs(tempEff - STANDARD_WEATHER.tempC) < 1e-9 &&
                 Math.abs(pressEff - STANDARD_WEATHER.pressureHpa) < 1e-9 &&
                 (humEff === null || Math.abs(humEff - STANDARD_WEATHER.humidity) < 1e-9) &&
                 Math.abs((isFiniteNumber(inputs.altitudeM) ? inputs.altitudeM : 0) -
                          STANDARD_WEATHER.altitudeM) < 1e-9),
      slope: isFiniteNumber(inputs.inclDeg) ? inputs.inclDeg !== 0 : false
    };
  }

  function failure(errors, signature, anyActive) {
    return {
      ok: false,
      errors: errors,
      signature: signature,
      baseline: null,
      effects: {},
      anyEffectActive: anyActive || {}
    };
  }

  function runEngine(engine, cfg) {
    var res = null;
    try {
      res = engine.solve4DOF(cloneInputs(cfg));
    } catch (e) {
      return { ok: false, errors: [(e && e.message) ? String(e.message) : String(e)] };
    }
    if (!res || res.ok !== true) {
      var errs = (res && Array.isArray(res.errors) && res.errors.length > 0)
        ? res.errors.map(function (x) { return String(x); })
        : ['solve4DOF: unbekannter Engine-Fehler'];
      return { ok: false, errors: errs };
    }
    if (!Array.isArray(res.samples)) {
      return { ok: false, errors: ['solve4DOF: keine samples in der Engine-Antwort'] };
    }
    return { ok: true, samples: res.samples, res: res };
  }

  function numOrNull(v) { return isFiniteNumber(v) ? v : null; }

  function deltaOf(targetVal, baseVal) {
    return (isFiniteNumber(targetVal) && isFiniteNumber(baseVal))
      ? targetVal - baseVal : null;
  }

  function buildDeltas(targetSamples, baseSamples) {
    var byDist = {};
    var i, b;
    for (i = 0; i < baseSamples.length; i++) {
      b = baseSamples[i];
      if (b && isFiniteNumber(b.distance)) byDist[String(b.distance)] = b;
    }
    var out = [];
    for (i = 0; i < targetSamples.length; i++) {
      var t = targetSamples[i];
      if (!t || !isFiniteNumber(t.distance)) continue;
      var base = byDist[String(t.distance)] || null;
      if (!base) {
        /* Fallback: gleiche Distanz innerhalb der Toleranz suchen. */
        for (var j = 0; j < baseSamples.length; j++) {
          var cand = baseSamples[j];
          if (cand && isFiniteNumber(cand.distance) &&
              Math.abs(cand.distance - t.distance) <= 1e-9) { base = cand; break; }
        }
      }
      out.push({
        d: t.distance,
        dDropCm: base ? deltaOf(t.dropCm, base.dropCm) : null,
        dWindCm: base ? deltaOf(t.windageCm, base.windageCm) : null,
        mach: numOrNull(t.mach),
        v: numOrNull(t.v)
      });
    }
    return out;
  }

  function allFlagsFalse(cfg) {
    cfg.coriolis = false;
    cfg.eotvos = false;
    cfg.magnus = false;
    cfg.transsonic = false;
    return cfg;
  }

  function metaFor(key, active) {
    var m = EFFECT_META[key];
    var meta = {
      key: key,
      labelDe: m.labelDe,
      labelEn: m.labelEn,
      color: m.color,
      active: !!active
    };
    if (key === 'coriolis' || key === 'eotvos' || key === 'spin' || key === 'transsonic') {
      var flag = (key === 'spin') ? 'magnus' : key;
      meta.flag = flag;
      meta.baseline = 'coriolis=false, eotvos=false, magnus=false, transsonic=false ' +
        '(wind, weather and incline as inputs)';
      meta.target = flag + '=true, all other effect flags false';
    } else if (key === 'wind') {
      meta.flag = null;
      meta.baseline = 'windSpeedMs=0, all effect flags false';
      meta.target = 'wind as inputs (windSpeedMs/windDirDeg), all effect flags false';
    } else if (key === 'density') {
      meta.flag = null;
      meta.baseline = 'tempC=15, pressureHpa=1013.25, humidity=0.5, altitudeM=0, ' +
        'all effect flags false';
      meta.target = 'weather as inputs (tempC/pressureHpa/humidity/altitudeM), ' +
        'all effect flags false';
    } else if (key === 'slope') {
      meta.flag = null;
      meta.baseline = 'inclDeg=0, all effect flags false';
      meta.target = 'inclDeg as inputs, all effect flags false';
    }
    return meta;
  }

  function computeDeltas(inputs) {
    if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) {
      return failure(['UXTraining.computeDeltas: inputs-Objekt erforderlich'], null, {});
    }
    var signature = signatureFor(inputs);
    var anyActive = computeAnyActive(inputs);

    var engine = resolveEngine();
    if (!engine) {
      return failure(['UXTraining.computeDeltas: Ballistics4DOF.solve4DOF fehlt ' +
        '(ballistics-4dof.js muss geladen sein)'], signature, anyActive);
    }

    var src = null;
    try {
      src = cloneInputs(inputs);
      /* Schulung simuliert immer bis 1000 m — App-Inputs koennen auf die
         Hero-Distanz begrenzt sein (Integrations-Fix 2026-12-15). */
      src.maxDistanceM = Math.max(src.maxDistanceM || 0, 1000);
      if (!(src.stepM > 0)) src.stepM = 50;
    } catch (e) {
      return failure(['UXTraining.computeDeltas: inputs nicht klonbar (JSON)'],
        signature, anyActive);
    }

    /* Baseline (= Ziel fuer wind/density/slope + Basis fuer die Flag-Effekte) */
    var baselineCfg = allFlagsFalse(cloneInputs(src));
    var baseRun = runEngine(engine, baselineCfg);
    if (!baseRun.ok) return failure(baseRun.errors.slice(0, 1), signature, anyActive);
    var baselineSamples = baseRun.samples;

    /* Isolierte Flag-Laeufe */
    var isolatedRuns = {};
    var flagFor = { coriolis: 'coriolis', eotvos: 'eotvos', spin: 'magnus', transsonic: 'transsonic' };
    var flagKeys = ['coriolis', 'eotvos', 'spin', 'transsonic'];
    for (var i = 0; i < flagKeys.length; i++) {
      var fk = flagKeys[i];
      var cfg = allFlagsFalse(cloneInputs(src));
      cfg[flagFor[fk]] = true;
      var run = runEngine(engine, cfg);
      if (!run.ok) return failure(run.errors.slice(0, 1), signature, anyActive);
      isolatedRuns[fk] = run.samples;
    }

    /* Alternativ-Baselines fuer wind/density/slope (Ziel = Baseline-Lauf) */
    var windBaseCfg = cloneInputs(baselineCfg);
    windBaseCfg.windSpeedMs = 0;
    var windBaseRun = runEngine(engine, windBaseCfg);
    if (!windBaseRun.ok) return failure(windBaseRun.errors.slice(0, 1), signature, anyActive);

    var densityBaseCfg = cloneInputs(baselineCfg);
    densityBaseCfg.tempC = STANDARD_WEATHER.tempC;
    densityBaseCfg.pressureHpa = STANDARD_WEATHER.pressureHpa;
    densityBaseCfg.humidity = STANDARD_WEATHER.humidity;
    densityBaseCfg.altitudeM = STANDARD_WEATHER.altitudeM;
    var densityBaseRun = runEngine(engine, densityBaseCfg);
    if (!densityBaseRun.ok) return failure(densityBaseRun.errors.slice(0, 1), signature, anyActive);

    var slopeBaseCfg = cloneInputs(baselineCfg);
    slopeBaseCfg.inclDeg = 0;
    var slopeBaseRun = runEngine(engine, slopeBaseCfg);
    if (!slopeBaseRun.ok) return failure(slopeBaseRun.errors.slice(0, 1), signature, anyActive);

    var pairs = {
      coriolis: { target: isolatedRuns.coriolis, base: baselineSamples },
      eotvos: { target: isolatedRuns.eotvos, base: baselineSamples },
      spin: { target: isolatedRuns.spin, base: baselineSamples },
      transsonic: { target: isolatedRuns.transsonic, base: baselineSamples },
      wind: { target: baselineSamples, base: windBaseRun.samples },
      density: { target: baselineSamples, base: densityBaseRun.samples },
      slope: { target: baselineSamples, base: slopeBaseRun.samples }
    };

    var effects = {};
    for (var j = 0; j < EFFECTS.length; j++) {
      var key = EFFECTS[j];
      effects[key] = {
        deltas: buildDeltas(pairs[key].target, pairs[key].base),
        meta: metaFor(key, anyActive[key])
      };
    }

    return {
      ok: true,
      signature: signature,
      baseline: { samples: baselineSamples },
      effects: effects,
      anyEffectActive: anyActive,
      errors: []
    };
  }

  function deltasFromEffect(effect) {
    if (!effect) return null;
    if (Array.isArray(effect)) return effect;
    if (Array.isArray(effect.deltas)) return effect.deltas;
    return null;
  }

  function effectiveAt(effect, distM, distM2) {
    var deltas = null;
    var dist = distM;
    if (distM2 !== undefined && typeof distM === 'string' &&
        typeof effect === 'object' && effect !== null) {
      /* Ueberladung effectiveAt(result, key, distM) */
      var resFx = effect;
      var keyFx = distM;
      dist = distM2;
      if (resFx.effects && resFx.effects[keyFx]) deltas = deltasFromEffect(resFx.effects[keyFx]);
    } else if (typeof effect === 'string') {
      var lr = (typeof module === 'object' && module.exports &&
                module.exports.UXTraining) || null;
      var api = null;
      try { api = (root && root.UXTraining) || lr || null; } catch (e) { api = null; }
      /* Im Browser/Node haengt lastResult am exportierten API-Objekt; hier
         wird zusaetzlich der uebergebene Engine-Root konsultiert. Der
         eigentliche Zugriff erfolgt ueber die API-Referenz unten. */
      if (api && api.lastResult && api.lastResult.effects && api.lastResult.effects[effect]) {
        deltas = deltasFromEffect(api.lastResult.effects[effect]);
      }
    } else {
      deltas = deltasFromEffect(effect);
    }
    if (!deltas || !isFiniteNumber(dist) || dist < 0) return null;
    var best = null;
    for (var i = 0; i < deltas.length; i++) {
      var row = deltas[i];
      if (!row || !isFiniteNumber(row.d)) continue;
      if (row.d <= dist + 1e-9 && (!best || row.d > best.d)) best = row;
    }
    return best;
  }

  var api = {
    computeDeltas: computeDeltas,
    effectiveAt: effectiveAt,
    signatureFor: signatureFor,
    canonicalSignature: signatureFor,
    cloneInputs: cloneInputs,
    EFFECTS: EFFECTS,
    EFFECT_KEYS: EFFECTS,
    EFFECT_ORDER: EFFECTS,
    EFFECT_DEFS: EFFECT_DEFS,
    EFFECT_META: EFFECT_META,
    STANDARD_WEATHER: STANDARD_WEATHER,
    lastResult: null,
    version: VERSION
  };

  /* effectiveAt(<key>, dist) ueber lastResult: Das API-Objekt schliesst
     sich selbst ein, damit der String-Pfad ohne globale Suche arbeitet. */
  var origEffectiveAt = effectiveAt;
  api.effectiveAt = function (effect, distM, distM2) {
    if (typeof effect === 'string' && distM2 === undefined) {
      var lr = api.lastResult;
      if (lr && lr.effects && lr.effects[effect]) {
        return origEffectiveAt(lr.effects[effect], distM);
      }
      return null;
    }
    return origEffectiveAt(effect, distM, distM2);
  };

  return api;
}));

/* ============================================================================
   TEIL B — Browser-UI (IIFE wie die anderen ux-Module)
   ========================================================================== */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__sniperTrainingMounted) return;
  window.__sniperTrainingMounted = true;

  var CORE = window.UXTraining || null;

  function DE() {
    return (document.documentElement.lang || 'de').toLowerCase().indexOf('de') === 0;
  }
  function L(a, b) { return DE() ? a : b; }
  function setHTML(el, h) { if (el && el.innerHTML !== h) el.innerHTML = h; }
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function isFiniteNumber(v) { return typeof v === 'number' && isFinite(v); }
  function fmtSigned(v) {
    if (!isFiniteNumber(v)) return '–';
    var r = Math.round(v * 10) / 10;
    return (r >= 0 ? '+' : '') + r.toFixed(1);
  }

  var order = (CORE && Array.isArray(CORE.EFFECTS)) ? CORE.EFFECTS.slice()
    : ['coriolis', 'eotvos', 'spin', 'transsonic', 'wind', 'density', 'slope'];
  var metaAll = (CORE && CORE.EFFECT_META) || {};

  var lastComputedSignature = null;
  var lastAttemptSignature = '__none__';
  var builtLang = null;
  var computeTimes = [];
  var retryTimer = null;
  var busy = false;
  var hintShownForMissing = false;

  function panelEl() {
    var rootEl = document.getElementById('training-root');
    if (!rootEl) return null;
    return rootEl.querySelector ? rootEl.querySelector('.training-panel') : null;
  }

  function cardFor(panel, key) {
    if (!panel || !panel.querySelector) return null;
    return panel.querySelector('.effect-card.effect-' + key) ||
      panel.querySelector('[data-effect="' + key + '"]');
  }

  function labelFor(key) {
    var m = metaAll[key];
    if (!m) return key;
    return DE() ? (m.labelDe || key) : (m.labelEn || key);
  }

  function explainFor(key) {
    var m = metaAll[key];
    if (!m) return '';
    return DE() ? (m.explainDe || '') : (m.explainEn || '');
  }

  function getInputs() {
    var d = window.SniperData;
    if (d && d.A && d.A.inputs && typeof d.A.inputs === 'object') return d.A.inputs;
    return null;
  }

  function getDistM(panel) {
    var sel = panel ? panel.querySelector('#tr-dist') : null;
    var v = sel ? parseInt(sel.value, 10) : NaN;
    return isFinite(v) && v > 0 ? v : 800;
  }

  function getExagg(panel) {
    var sel = panel ? panel.querySelector('#tr-exagg') : null;
    var v = sel ? parseFloat(sel.value) : NaN;
    return isFinite(v) && v > 0 ? v : 10;
  }

  function mount() {
    var rootEl = document.getElementById('training-root');
    if (!rootEl) return null;
    if (rootEl.querySelector && rootEl.querySelector('.training-panel')) {
      return rootEl.querySelector('.training-panel');
    }
    if (rootEl.childElementCount > 0) return null; /* nur in leeres Root bauen */

    var panel = document.createElement('div');
    panel.className = 'training-panel';
    builtLang = DE() ? 'de' : 'en';

    var controls = document.createElement('div');
    controls.className = 'tr-controls';
    controls.innerHTML =
      '<span class="control-label">' + L('Distanz', 'Range') + '</span>' +
      '<select class="input" id="tr-dist" aria-label="' + L('Distanz', 'Range') + '">' +
      '<option value="300">300</option><option value="500">500</option>' +
      '<option value="800" selected>800</option><option value="1000">1000</option></select>' +
      '<span class="control-label">' + L('Überhöhung', 'Exaggeration') + '</span>' +
      '<select class="input" id="tr-exagg" aria-label="' + L('Überhöhung', 'Exaggeration') + '">' +
      '<option value="1">1</option><option value="5">5</option>' +
      '<option value="10" selected>10</option><option value="20">20</option></select>' +
      '<button type="button" class="btn btn-small btn-primary" id="tr-recompute">' +
      L('Neu berechnen', 'Recompute') + '</button>';
    panel.appendChild(controls);

    var grid = document.createElement('div');
    grid.className = 'tr-grid';
    for (var i = 0; i < order.length; i++) {
      (function (key) {
        var card = document.createElement('div');
        card.className = 'effect-card effect-' + key;
        card.setAttribute('data-effect', key);
        card.innerHTML =
          '<h3>' + labelFor(key) + '</h3>' +
          '<span class="tr-badge"></span>' +
          '<canvas class="tr-chart" data-tr-chart="' + key + '" width="300" height="120"></canvas>' +
          '<div class="tr-values"></div>' +
          '<details class="tr-explain"><summary>' + L('Erklärung', 'Explanation') +
          '</summary>' + explainFor(key) + '</details>';
        grid.appendChild(card);
      })(order[i]);
    }
    panel.appendChild(grid);

    var wrap = document.createElement('div');
    wrap.className = 'tr-impact-wrap';
    wrap.innerHTML =
      '<canvas id="tr-impact-canvas" width="600" height="300"></canvas>' +
      '<div id="tr-impact-legend"></div>';
    panel.appendChild(wrap);

    panel.addEventListener('click', function (ev) {
      if (ev.target && ev.target.id === 'tr-recompute') {
        computeTraining(true);
      }
    });
    panel.addEventListener('change', function (ev) {
      if (!ev.target) return;
      if (ev.target.id === 'tr-dist') {
        var d = getDistM(panel);
        updateValuesAndLegend();
        dispatch('sniper:training-dist', { distM: d, distanceM: d, dist: d });
      } else if (ev.target.id === 'tr-exagg') {
        var x = getExagg(panel);
        dispatch('sniper:training-exagg', { exaggeration: x, exagg: x, factor: x });
      }
    });

    rootEl.appendChild(panel);
    return panel;
  }

  function dispatch(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail }));
    } catch (e) { /* alter Browser ohne CustomEvent: Training bleibt nutzbar */ }
  }

  function refreshTexts(panel) {
    var langNow = DE() ? 'de' : 'en';
    if (builtLang === langNow) return;
    builtLang = langNow;
    for (var i = 0; i < order.length; i++) {
      var card = cardFor(panel, order[i]);
      if (!card) continue;
      var h3 = card.querySelector('h3');
      setText(h3, labelFor(order[i]));
      var det = card.querySelector('details.tr-explain');
      if (det) {
        var sum = det.querySelector('summary');
        setText(sum, L('Erklärung', 'Explanation'));
        var tail = det.childNodes && det.childNodes.length > 1 ? det.childNodes[1] : null;
        if (tail && tail.nodeType === 3) tail.textContent = explainFor(order[i]);
        else det.innerHTML = '<summary>' + L('Erklärung', 'Explanation') + '</summary>' +
          explainFor(order[i]);
      }
    }
    var ctrlLabel = panel.querySelectorAll ? panel.querySelectorAll('.tr-controls .control-label') : [];
    if (ctrlLabel && ctrlLabel.length >= 2) {
      setText(ctrlLabel[0], L('Distanz', 'Range'));
      setText(ctrlLabel[1], L('Überhöhung', 'Exaggeration'));
    }
    var btn = panel.querySelector('#tr-recompute');
    setText(btn, L('Neu berechnen', 'Recompute'));
    /* Badge-Texte und Legenden-Labels sind sprachabhaengig: bei
       Sprachwechsel ohne neue Berechnung mit aktualisieren. */
    if (CORE && CORE.lastResult && CORE.lastResult.ok === true) updateValuesAndLegend();
  }

  function metaColor(key) {
    var m = metaAll[key];
    return (m && m.color) ? m.color : '#8a94a6';
  }

  function rowFor(result, key, distM) {
    if (!result || result.ok !== true || !result.effects || !result.effects[key]) return null;
    if (CORE && typeof CORE.effectiveAt === 'function') {
      return CORE.effectiveAt(result.effects[key], distM);
    }
    return null;
  }

  function updateValuesAndLegend() {
    var panel = panelEl();
    if (!panel) return;
    if (builtLang !== (DE() ? 'de' : 'en')) refreshTexts(panel);
    var result = CORE ? CORE.lastResult : null;
    var distM = getDistM(panel);

    if (!result || result.ok !== true) {
      var legend0 = panel.querySelector('#tr-impact-legend');
      setHTML(legend0, '');
      return;
    }

    var legendHtml = '';
    for (var i = 0; i < order.length; i++) {
      var key = order[i];
      var card = cardFor(panel, key);
      if (!card) continue;
      var row = rowFor(result, key, distM);
      var badge = card.querySelector('.tr-badge');
      var active = !!(result.anyEffectActive && result.anyEffectActive[key]);
      setText(badge, active ? L('aktiv', 'active') : L('isoliert simuliert', 'simulated in isolation'));

      var values = card.querySelector('.tr-values');
      var text;
      if (!row) {
        text = 'ΔDrop @' + distM + ': – · ΔWind: –';
      } else {
        text = 'ΔDrop @' + distM + ': ' + fmtSigned(row.dDropCm) + ' cm · ΔWind: ' +
          fmtSigned(row.dWindCm) + ' cm';
      }
      setText(values, text);

      var item = '<span class="tr-legend-item"><i style="background:' + metaColor(key) +
        '"></i>' + labelFor(key) + ': ΔDrop ' +
        (row ? fmtSigned(row.dDropCm) : '–') + ' · ΔWind ' +
        (row ? fmtSigned(row.dWindCm) : '–') + ' cm</span>';
      legendHtml += item;
    }
    setHTML(panel.querySelector('#tr-impact-legend'), legendHtml);
  }

  function drawOneChart(canvas, key, result) {
    if (!canvas || typeof canvas.getContext !== 'function') return;
    var fx = result.effects && result.effects[key];
    if (!fx || !Array.isArray(fx.deltas)) return;
    var color = metaColor(key);
    var W = 300, H = 120;
    try {
      var rect = (typeof canvas.getBoundingClientRect === 'function')
        ? canvas.getBoundingClientRect() : null;
      if (rect && rect.width > 40 && rect.height > 30) { W = rect.width; H = rect.height; }
    } catch (e) {}
    var dpr = 1;
    try { dpr = Math.min(window.devicePixelRatio || 1, 2); } catch (e) {}
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;

    var ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) return;

    var deltas = fx.deltas;
    var maxD = 0, maxAbs = 0;
    var j, r;
    for (j = 0; j < deltas.length; j++) {
      r = deltas[j];
      if (!r || !isFiniteNumber(r.d)) continue;
      if (r.d > maxD) maxD = r.d;
      if (isFiniteNumber(r.dDropCm)) maxAbs = Math.max(maxAbs, Math.abs(r.dDropCm));
      if (isFiniteNumber(r.dWindCm)) maxAbs = Math.max(maxAbs, Math.abs(r.dWindCm));
    }
    if (!maxD) maxD = 1000;
    if (!maxAbs) maxAbs = 1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var PL = 8, PR = 8, PT = 16, PB = 18;
    var iw = Math.max(10, W - PL - PR), ih = Math.max(10, H - PT - PB);
    function X(d) { return PL + (d / maxD) * iw; }
    function Y(v) { return PT + (1 - (v + maxAbs) / (2 * maxAbs)) * ih; }

    ctx.strokeStyle = '#8a94a6';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(PL, Y(0)); ctx.lineTo(PL + iw, Y(0)); ctx.stroke();
    ctx.setLineDash([]);

    var series = [
      { field: 'dDropCm', dash: [], label: 'Drop' },
      { field: 'dWindCm', dash: [5, 3], label: 'Wind' }
    ];
    for (var s = 0; s < series.length; s++) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.setLineDash(series[s].dash);
      ctx.beginPath();
      var started = false;
      for (j = 0; j < deltas.length; j++) {
        r = deltas[j];
        if (!r || !isFiniteNumber(r.d) || !isFiniteNumber(r[series[s].field])) {
          started = false;
          continue;
        }
        var x = X(r.d), y = Y(r[series[s].field]);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = color;
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Drop', PL + 2, 11);
    ctx.fillText('Wind', PL + 38, 11);
    ctx.fillStyle = '#8a94a6';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(maxD) + ' m', PL + iw, H - 5);
  }

  function drawCharts() {
    /* Fallback-Zeichnung nur ohne Chart-Modul (Coder 2, ux-training-chart.js
       zeichnet dieselben canvases mit Ueberhoehung auf die Events hin —
       sonst wuerden sich beide Zeichner gegenseitig ueberschreiben). */
    try { if (window.__sniperTrainingChartMounted) return; } catch (e) {}
    var panel = panelEl();
    if (!panel || !CORE || !CORE.lastResult || CORE.lastResult.ok !== true) return;
    var result = CORE.lastResult;
    for (var i = 0; i < order.length; i++) {
      var card = cardFor(panel, order[i]);
      var canvas = card ? card.querySelector('canvas.tr-chart') : null;
      try { drawOneChart(canvas, order[i], result); } catch (e) {}
    }
  }

  function chartsNeedDraw() {
    var panel = panelEl();
    if (!panel) return false;
    for (var i = 0; i < order.length; i++) {
      var card = cardFor(panel, order[i]);
      var canvas = card ? card.querySelector('canvas.tr-chart') : null;
      if (!canvas || typeof canvas.getBoundingClientRect !== 'function') continue;
      try {
        var rect = canvas.getBoundingClientRect();
        if (rect && rect.width > 40 &&
            canvas.width !== Math.round(rect.width * Math.min(window.devicePixelRatio || 1, 2))) {
          return true;
        }
      } catch (e) {}
    }
    return false;
  }

  function budgetAllow() {
    var now = Date.now();
    computeTimes = computeTimes.filter(function (t) { return now - t < 3000; });
    return computeTimes.length < 6;
  }

  function scheduleRetry() {
    if (retryTimer !== null) return;
    retryTimer = setTimeout(function () {
      retryTimer = null;
      maybeCompute(false);
    }, 450);
  }

  function signatureOf(inputs) {
    if (CORE && typeof CORE.signatureFor === 'function') {
      try { return CORE.signatureFor(inputs); } catch (e) { return null; }
    }
    try { return JSON.stringify(inputs); } catch (e) { return null; }
  }

  function showMissingHint() {
    var panel = panelEl();
    if (!panel) return;
    var legend = panel.querySelector('#tr-impact-legend');
    setHTML(legend, '');
    var hint = L('Keine Eingaben — Waffe/Patrone im Rechner-Tab wählen',
      'No inputs — select weapon/ammunition in the calculator tab');
    for (var i = 0; i < order.length; i++) {
      var card = cardFor(panel, order[i]);
      if (!card) continue;
      setText(card.querySelector('.tr-badge'), '');
      setText(card.querySelector('.tr-values'), i === 0 ? hint : '–');
    }
    hintShownForMissing = true;
  }

  function showFailure(errText) {
    var panel = panelEl();
    if (!panel) { hintShownForMissing = false; return; }
    setHTML(panel.querySelector('#tr-impact-legend'), '');
    var text = (L('Fehler: ', 'Error: ') + (errText || '–'));
    for (var i = 0; i < order.length; i++) {
      var card = cardFor(panel, order[i]);
      if (!card) continue;
      setText(card.querySelector('.tr-badge'), '');
      setText(card.querySelector('.tr-values'), i === 0 ? text : '–');
    }
    hintShownForMissing = false;
  }

  function computeTraining(force) {
    if (busy) return null;
    var panel = panelEl();
    if (!panel) return null;
    busy = true;
    try {
      if (refreshTexts) refreshTexts(panel);
      var inputs = getInputs();
      if (!inputs) {
        lastComputedSignature = null;
        lastAttemptSignature = '__none__';
        showMissingHint();
        return null;
      }
      if (!CORE || typeof CORE.computeDeltas !== 'function') {
        showFailure('UXTraining.computeDeltas fehlt');
        return null;
      }
      if (!budgetAllow()) {
        scheduleRetry();
        return null;
      }
      computeTimes.push(Date.now());
      var sigBefore = signatureOf(inputs);
      var result = null;
      try {
        /* computeDeltas klont intern; inputs wird nie veraendert. */
        result = CORE.computeDeltas(inputs);
      } catch (e) {
        result = { ok: false, errors: [(e && e.message) ? String(e.message) : String(e)] };
      }
      if (!result || result.ok !== true) {
        CORE.lastResult = result || { ok: false, errors: ['UXTraining: kein Ergebnis'] };
        lastAttemptSignature = sigBefore;
        lastComputedSignature = null;
        var firstErr = (result && Array.isArray(result.errors) && result.errors.length)
          ? String(result.errors[0]) : '–';
        showFailure(firstErr);
        return result;
      }

      CORE.lastResult = result;
      lastComputedSignature = result.signature || sigBefore;
      lastAttemptSignature = lastComputedSignature;
      hintShownForMissing = false;
      updateValuesAndLegend();
      drawCharts();
      dispatch('sniper:training-data', { signature: result.signature });
      return result;
    } finally {
      busy = false;
    }
  }

  function maybeCompute(force) {
    var panel = panelEl();
    if (!panel) return;
    if (refreshTexts) refreshTexts(panel);
    var inputs = getInputs();
    if (!inputs) {
      if (lastComputedSignature !== null || !hintShownForMissing) {
        lastComputedSignature = null;
        lastAttemptSignature = '__none__';
        showMissingHint();
      }
      return;
    }
    hintShownForMissing = false;
    var sig = signatureOf(inputs);
    if (!force && sig !== null && sig === lastAttemptSignature &&
        CORE && CORE.lastResult && CORE.lastResult.ok === true) {
      if (chartsNeedDraw()) drawCharts();
      return;
    }
    if (!force && sig !== null && sig === lastAttemptSignature &&
        lastComputedSignature === null) {
      /* gleicher (fehlgeschlagener) Stand: nicht bei jedem Tick erneut rechnen */
      return;
    }
    computeTraining(force);
  }

  var pend = false;
  function sched() {
    if (pend) return;
    pend = true;
    var run = function () { pend = false; tick(); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 0);
  }

  function tick() {
    var rootEl = document.getElementById('training-root');
    if (rootEl && !panelEl() && rootEl.childElementCount === 0) mount();
    var panel = panelEl();
    if (!panel) return;
    maybeCompute(false);
    if (!hintShownForMissing && getInputs() && CORE && CORE.lastResult &&
        CORE.lastResult.ok === true && chartsNeedDraw()) {
      drawCharts();
    }
  }

  function start() {
    var root = document.getElementById('app');
    if (root && typeof MutationObserver === 'function') {
      new MutationObserver(function () { sched(); })
        .observe(root, { childList: true, subtree: true, attributes: true });
    }
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', function () {
        if (CORE && CORE.lastResult && CORE.lastResult.ok === true) drawCharts();
      });
    }
    sched();
  }

  if (document.readyState === 'loading' &&
      typeof document.addEventListener === 'function') {
    document.addEventListener('DOMContentLoaded', function once() {
      document.removeEventListener('DOMContentLoaded', once);
      start();
    });
  } else {
    start();
  }
})();
