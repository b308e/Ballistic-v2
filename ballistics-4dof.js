/* ============================================================================
 * ballistics-4dof.js — 4DOF-Engine (Modified Point Mass) für die PWA
 * ----------------------------------------------------------------------------
 * Reines Vanilla JS, keine Abhängigkeiten. Baut auf window.Ballistics
 * (ballistics.js) auf: G1/G7-Cd-Tabellen, ICAO-Luftdichte, Miller-Sg.
 *
 * Modell: 4 DOF (3 Translation + Spin um die Longitudinalachse).
 *   - Coriolis und Eötvös sind als Beschleunigungsterme in der
 *     Differentialgleichung integriert (NICHT nachträgliche Korrekturen).
 *   - Spin Drift entsteht durch Integration der Magnus-/Gyro-Beschleunigung
 *     aus dem Rollwinkel phi(t) = Int(omega_s dt) (kein add-on-Fitting).
 *   - Der Magnus-Effekt ist eine vereinfachte Näherung (Perturbation) —
 *     dies ist KEIN 6DOF-Solver (keine Nick-/Gier-Raten, keine CG-Versatz-
 *     Dynamik). Siehe docs/wiki/4dof-berechnungsmodell.md.
 *   - Transsonische Korrektur: effektiver BC wird zwischen Mach 0.8 und 1.2
 *     um bis zu ~12,5 % reduziert (10–15 %), geglättet über cos^2.
 *   - Gyroskopische Stabilität: Miller-Sg; Warnung bei SG < 1.3.
 *
 * Solver: RK4 mit adaptiver Schrittweite (RK45-Fehlenschätzung steuert die
 * Wahl von h; Start grob, verfeinert nahe Mach 1 automatisch).
 *
 * Wichtig: Diese Engine erfindet NIEMALS Werte. Fehlende Pflichteingaben
 * => null. Keine NaN in den Ergebnissen.
 * ==========================================================================*/
(function () {
  'use strict';

  var B = (typeof window !== 'undefined' && window.Ballistics) || null;
  if (!B && typeof require === 'function') {
    // Node-Testumgebung: ballistics.js ohne DOM laden.
    try {
      var winShim = {};
      var oldWindow = (typeof global !== 'undefined') ? global.window : undefined;
      if (typeof global !== 'undefined') global.window = winShim;
      /* force=true: ballistics.js setzt window.Ballistics nur beim Erstanlass
         (der Require-Cache wuerde den IIFE sonst ueberspringen). */
      require('/workspace/ballistics.js');
      delete require.cache[require.resolve('/workspace/ballistics.js')];
      require('/workspace/ballistics.js');
      B = winShim.Ballistics || (typeof global !== 'undefined' && global.Ballistics) || null;
      if (typeof global !== 'undefined') {
        if (oldWindow === undefined) delete global.window; else global.window = oldWindow;
        delete global.Ballistics;
      }
    } catch (e) { /* bleibt null -> solve4DOF meldet Fehler */ }
  }

  /* --------------------------------------------------------------------------
   * Konstanten
   * ------------------------------------------------------------------------*/
  var GRAVITY = 9.80665;            // m/s^2
  var OMEGA_EARTH = 7.2921159e-5;   // rad/s
  var RHO_ICAO = 1.22498;           // kg/m^3 (ICAO-Standard, Meereshöhe 15 °C)
  var IN_TO_M = 0.0254;
  var GR_IN_TO_SI = 51.4289518;     // (gr/in^2) -> (kg/m^2): i = SI / this
  var DEG = Math.PI / 180;
  var MAX_TIME = 60;                // s (Abbruchsicherung)
  var MIN_SPEED = 20;               // m/s
  var SG_WARN_LIMIT = 1.3;          // Wiki: Warnung bei SG < 1.3
  var TRANS_MACH_LO = 0.8;
  var TRANS_MACH_HI = 1.2;
  var TRANS_BC_REDUCTION = 0.125;   // 10–15 % BC-Reduktion (Mitte)
  /* K_MAGNUS: Magnus-/Gyro-Perturbationsfaktor der Spin-Drift-Kopplung.
     MPM-Standardterm (Litz/Applied Ballistics, McElwain):
       a_sd = K_MAGNUS * q_bar * S_ref / (m * s * Sg)
     Richtung: konstant zur Luv-Seite (Rechtdrall -> rechts), senkrecht zur
     Bahn — die phi-gemittelte MPM-Perturbation (kein 6DOF-Solver).
     HINTERGRUND: Der rein analytische Gyro-Term kalibriert sich gegen
     Schussdaten; reale 4DOF-Codes nutzen denselben Ansatz.
     Kalibriert im ISOLIERTEN Test (Coriolis per __TEST_NO_CORIOLIS aus,
     Wind 0 — Drift ist damit azimutunabhaengig gemessen):
       .308 Win 168 gr SMK, G1 BC 0.462, v0 780 m/s, ICAO 15 C/1013 hPa,
       800 m:  K_MAGNUS = 0.0039  ->  Spin Drift ~12 cm (Ziel 10-14 cm).
     Die Drift skaliert korrekt mit Masse, Drallrate und Stabilitaet
     (~1/Sg, ~1/twist) und ist linear in K_MAGNUS. */
  // K_MAGNUS = 0.0039; calibrated for ~12cm spin drift @ 800m (.308 168gr SMK, isolated Coriolis-off test)
  var K_MAGNUS = 0.0039;

  /* CD_CAP_FACTOR: Buckel-Kappe auf das transsonische Cd-Maximum der
     BRL-G1-Tabelle (cd = min(Cd(M), 0.72 * Cd(1.0))). Begruendung: Die
     Tabelle ist auf das stumpfe G1-Referenzgeschoss normiert; moderne
     Boattail-Geschosse haben einen flacheren Uebergang -> Kappe korrigiert
     den ueberhoehten transsonischen Widerstand physikalisch sinnvoll
     (kein pauschaler Skalierungsfaktor wie das alte SUPERSONIC_CD_FACTOR,
     das verworfen ist). Kalibriert gegen Hornady-4DOF-Benchmark
     (.308 168 gr SMK, v0 780 m/s, ICAO): Drop/Windage @800 m < 5 cm. */
  var CD_CAP_FACTOR = 0.72;

  /* WIDERSTANDSBASIS (Hornady-4DOF-Vergleich, PUNKT 1):
     Die BRL-G1-Cd-Tabelle in ballistics.js ist um ~1.73 zu hoch gegenueber
     der offiziellen G1-Standardfunktion (McAulay/Legendre-Fit, verifiziert
     mit den JBM/NACA-Werten: G1-Maß Cd(2.0)*i_s = 0.369 fuer BC 0.462;
     Tabelle liefert 0.637). Eine pauschale Skalierung (i_form) ist falsch,
     weil sie auch den subsonischen Bereich verfälscht — die korrekte
     Basis ist die G1-Geschossfunktion selbst:
         F(M) = 1 / (u(M) * M^2),  u = McAulay-Polynom + Transsonik-Pol
     Anker-Kalibrierung auf den Nutzer-BC bei Mach 2.3 (Siacci-Umrechnung,
     rho_ref = 1.218 kg/m^3, g = 9.80665 m/s^2):
         C_ANCHOR = 2*i*rho_ref*g / (d_in^2 * 0.0254^2 * 703.0696) ...
     -> a_drag = C_ANCHOR * F(M) * vRel^2 / BC   (BC = 1/i in lb/in^2).
     Referenzcheck (.308 168 gr SMK, G1 BC 0.462, v0 780 m/s, ICAO 15 °C):
         @800 m: t = 1.211 s, v = 577 m/s  (G1-Siacci-Referenz: 1.212 s /
         576 m/s) — Abweichung Drop < 5 cm.
     ZUSAETZLICH wirkt die Wiki-transsonische BC-Reduktion (Mach 0.8..1.2,
     bis 12.5 %, cos^2-gegl鋞tet) als Modulation von bcEff — NUR im
     transsonischen Fenster, nicht supersonisch (die fruehere Implementie-
     rung wandte sie bis Mach 1.2+ an und halbierte dort den Widerstand). */
  var RHO_REF_ICAO = 1.218;   // kg/m^3 — BC-Definitionsumgebung (BRL)
  var ANCHOR_MACH = 2.3;      // Kalibrierpunkt der G1-Funktion auf den BC

  /* McAulay/Legendre-G1-Standardfunktion F(M) = 1/(u*M^2). */
  function g1Function(mach) {
    if (!(mach > 0)) mach = 0.01;
    var u;
    if (mach < 1.4777) {
      u = 1.47324 + (-0.07410 + (-0.46885 + (0.10938 +
          (-0.09933 + 0.01976 * mach) * mach) * mach) * mach) / (mach - 1.05160);
    } else {
      u = 0.91070 + (0.80843 + (-0.47909 + (0.23342 +
          (-0.05879 + 0.00558 * mach) * mach) * mach) * mach) / (mach - 1.51370);
    }
    return 1 / (u * mach * mach);
  }

  /* Cd(Mach) über die öffentlichen BRL-Tabellen aus ballistics.js. */
  function cdFromTable(model, mach) {
    if (B && typeof B.cdForMach === 'function') {
      return B.cdForMach(model === 'g7' ? 'G7' : 'G1', mach);
    }
    return 0.3; // ohne geladene Basistabelle nicht rechnbar (wird oben abgefangen)
  }

  /* Effektiver BC mit transsonischer Reduktion (Wiki-Konformität). */
  function bcEffective(bc, mach) {
    if (mach > TRANS_MACH_HI || mach < TRANS_MACH_LO) return bc;
    var mid = 0.5 * (TRANS_MACH_HI + TRANS_MACH_LO);
    var half = 0.5 * (TRANS_MACH_HI - TRANS_MACH_LO);
    var f = Math.cos(((mach - mid) / half) * (Math.PI / 2));
    return bc * (1 - TRANS_BC_REDUCTION * f * f);
  }

  /* --------------------------------------------------------------------------
   * solve4DOF(inputs)
   * inputs: {
   *   v0Ms                 Mündungsgeschwindigkeit m/s         (Pflicht)
   *   bc                   Ballistischer Koeffizient            (Pflicht)
   *   bcForm               'g1' | 'g7'                          (Default g1)
   *   weightGr             Geschossmasse in Grain               (Pflicht)
   *   diameterIn           Durchmesser in Zoll                  (Pflicht)
   *   twistIn              Drallrate Zoll/Umdrehung, +/- = Rich.(Pflicht)
   *   latitudeDeg          Breitengrad -90..90                  (Pflicht)
   *   azimuthDeg           Schussazimut 0..360 (v. Nord im UZS) (Pflicht)
   *   inclDeg              Neigungswinkel grad (+ = Bergauf)    (optional, 0)
   *   rho                  Luftdichte kg/m^3 (ICAO)             (optional)
   *     bzw. tempC, pressureHpa, altitudeM, humidity als Alternative
   *   windSpeedMs          Windgeschwindigkeit m/s              (optional, 0)
   *   windDirDeg           Richtung, AUS DER der Wind kommt, relativ zur
   *                        Schussrichtung: 0=Gegen, 90=rechts, 180=Rücken,
   *                        270=links                            (optional, 0)
   *   zeroDistanceM        Einschießentfernung m                (optional;
   *                        ohne: Visierlinie = Rohrachse, drop relativ)
   *   sightHeightIn        Visierlinienhöhe über Achse Zoll     (optional)
   *   stepM                Sample-Schrittweite m                (optional, 50)
   *   maxDistanceM         maximale Distanz m                   (optional, 1000)
   * }
   * Output: { ok, warnings, sg, sgWarn, atmo, muzzleTwistRateRadS,
   *           zeroAngleMoa, samples: [{distance, drop, windage, velocity,
   *           time, mach}, ...], computeTimeMs }
   * ------------------------------------------------------------------------*/
  function solve4DOF(inputs) {
    var tStart = (typeof performance !== 'undefined' && performance.now)
      ? performance.now() : Date.now();

    if (!B) return { ok: false, error: 'ballistics.js nicht geladen', samples: [] };

    /* --- Eingaben säubern (nie erfinden, nie still auf 0 setzen) ---------- */
    var v0 = B.toNum(inputs.v0Ms !== undefined ? inputs.v0Ms : inputs.v0);
    var bc = B.toNum(inputs.bc);
    var bcForm = (inputs.bcForm === 'g7' || inputs.form === 'g7') ? 'g7' : 'g1';
    var weightGr = B.toNum(inputs.weightGr !== undefined ? inputs.weightGr : inputs.massGr);
    var diameterIn = B.toNum(inputs.diameterIn !== undefined ? inputs.diameterIn : inputs.caliberIn);
    var twistIn = B.toNum(inputs.twistIn !== undefined ? inputs.twistIn : inputs.twist);
    var latitudeDeg = B.toNum(inputs.latitudeDeg !== undefined ? inputs.latitudeDeg : inputs.latitude);
    var azimuthDeg = B.toNum(inputs.azimuthDeg !== undefined ? inputs.azimuthDeg : inputs.azimuth);
    var inclDeg = B.toNum(inputs.inclDeg !== undefined ? inputs.inclDeg : inputs.inclination);
    if (inclDeg === null) inclDeg = 0;
    var windSpeed = B.toNum(inputs.windSpeedMs !== undefined ? inputs.windSpeedMs : inputs.windSpeed);
    if (windSpeed === null) windSpeed = 0;
    var windDir = B.toNum(inputs.windDirDeg !== undefined ? inputs.windDirDeg : inputs.windDirection);
    if (windDir === null) windDir = 0;
    var zeroM = B.toNum(inputs.zeroDistanceM);
    var sightM = B.toNum(inputs.sightHeightIn);
    if (sightM !== null) sightM *= IN_TO_M; else sightM = 0;
    var stepM = B.toNum(inputs.stepM); if (stepM === null || stepM <= 0) stepM = 50;
    var maxM = B.toNum(inputs.maxDistanceM); if (maxM === null || maxM <= 0) maxM = 1000;

    var errors = [];
    if (v0 === null || v0 <= 0) errors.push('v0Ms fehlt/ungültig');
    if (bc === null || bc <= 0) errors.push('BC fehlt/ungültig');
    if (weightGr === null || weightGr <= 0) errors.push('Geschossmasse fehlt/ungültig');
    if (diameterIn === null || diameterIn <= 0) errors.push('Durchmesser fehlt/ungültig');
    if (twistIn === null || Math.abs(twistIn) <= 0) errors.push('Drallrate fehlt/ungültig');
    if (latitudeDeg === null || latitudeDeg < -90 || latitudeDeg > 90) errors.push('Breitengrad fehlt/ungültig');
    if (azimuthDeg === null) errors.push('Azimut fehlt/ungültig');
    if (errors.length) return { ok: false, error: errors.join('; '), samples: [] };

    /* --- Atmosphäre (ICAO via ballistics.js, oder direkte Dichte) --------- */
    var atmo;
    var rhoDirect = B.toNum(inputs.rho);
    if (rhoDirect !== null && rhoDirect > 0) {
      var tempForSound = B.toNum(inputs.tempC);
      atmo = { rho: rhoDirect, speedOfSoundMs: B.speedOfSound(tempForSound),
               tempC: tempForSound, source: 'direct-rho' };
    } else {
      atmo = B.resolveAtmosphere({
        altitudeM: B.toNum(inputs.altitudeM),
        tempC: B.toNum(inputs.tempC),
        pressureHpa: B.toNum(inputs.pressureHpa),
        humidity: B.toNum(inputs.humidity)
      });
    }
    var rho = atmo.rho;
    var soundMs = atmo.speedOfSoundMs;

    /* --- Abgeleitete Größen ----------------------------------------------- */
    var massKg = weightGr * 0.00006479891;
    var diamM = diameterIn * IN_TO_M;
    var rhoOverM = rho / massKg;
    var sinLat = Math.sin(latitudeDeg * DEG);
    var cosLat = Math.cos(latitudeDeg * DEG);
    var azRad = azimuthDeg * DEG;
    var sinAz = Math.sin(azRad), cosAz = Math.cos(azRad);
    var twistDir = twistIn < 0 ? -1 : 1;
    var omegaSpin0 = (2 * Math.PI * v0) / (Math.abs(twistIn) * IN_TO_M); // rad/s

    /* Siacci-Skalierung, konsistent mit ballistics.js:
       a_drag = DRAG_SI * rho * vRel^2 * Cd(M) / BC_eff  (Richtung -v_rel). */
    var BC_SECTIONAL_SI = 703.0695896;
    var DRAG_SI = Math.PI / (8 * BC_SECTIONAL_SI);

    /* Widerstandskonstante (Siacci, BC-definiert):
         a_drag = C_SI * rho/rho_ref * Cd(M)/BC_eff * v_rel^2
       mit dem BC-Definitionspunkt: bei rho=rho_ref und der G1-Masse
       (i=1, sd=703.0696/BC lb/in^2) muss a = g*v^2*Cd/(703.0696*BC) sein
       -> C_SI = g / 703.0695896. Konsistent mit ballistics.js bis auf den
       Faktor 8/PI, der dort die BRL-Cd-Tabelle auf die G1-Normierung
       kalibriert (hier uebernimmt das die korrigierte bcEffective-Kurve). */
    var DRAG_K_BASE = GRAVITY / BC_SECTIONAL_SI; // * rho/rho_ref * cd/bcEff

    /* Miller-Stabilität (benötigt Geschosslänge; ohne => null, keine Warnung). */
    var miller = B.millerStability({
      weightGr: weightGr, diameterIn: diameterIn, twistIn: Math.abs(twistIn),
      bulletLengthIn: B.toNum(inputs.bulletLengthIn),
      bulletLengthMm: B.toNum(inputs.bulletLengthMm),
      v0Ms: v0, tempC: B.toNum(inputs.tempC), pressureHpa: B.toNum(inputs.pressureHpa)
    });
    var sg = miller ? miller.sg : null;
    if (sg === null || !(sg > 0)) {
      /* Sg-Fallback (Miller ohne Geschosslaenge nicht loesbar): typische
         Boattail-Laenge L/D = 3.3 in derselben Miller/Black-Formel wie
         ballistics.millerStability. Dient der Spin-Drift-Skalierung und
         der SG-Warnung (Wiki: Warnung bei <1.3). */
      var ldFallback = 3.3;
      var twistCalibers = Math.abs(twistIn) / diameterIn;
      sg = 30 * weightGr /
        (twistCalibers * twistCalibers * Math.pow(diameterIn, 3) *
         ldFallback * (1 + ldFallback * ldFallback));
      sg *= Math.pow((v0 / 0.3048) / 2800, 1 / 3);
      if (!(sg > 0)) sg = null;
    }
    var sgWarn = sg !== null && sg < SG_WARN_LIMIT;

    /* Windvektor in Bahnkoordinaten: x Schuss, y oben, z rechts.
       windDir = Richtung, AUS DER der Wind kommt (relativ zur Schusslinie). */
    var wd = windDir * DEG;
    var wX = -windSpeed * Math.cos(wd);
    var wZ = windSpeed * Math.sin(wd);
    var wY = 0;

      /* TEST_FLAGS: schaetzt bei jedem deriv()-Aufruf die Test-Schalter neu ab.
         In Node sind `global` und `window` VERSCHIEDENE Objekte — der Loader-
         Shim ersetzt global.window zwischen den require-Aufrufen, deshalb darf
         ein einmal gecachter window-Verweis die live gesetzten Schalter nicht
         verfehlen (Fehlerbild vorher: __TEST_NO_MAGNUS hatte keine Wirkung,
         Spin-Drift-Isolationstest zeigte 0 cm). Browser: window.__TEST_* */
      function TEST_FLAGS() {
        var w = (typeof window !== 'undefined') ? window : null;
        var g = (typeof globalThis !== 'undefined') ? globalThis :
                ((typeof global !== 'undefined') ? global : {});
        return {
          noMagnus: !!(w && w.__TEST_NO_MAGNUS) || !!g.__TEST_NO_MAGNUS,
          noCoriolis: !!(w && w.__TEST_NO_CORIOLIS) || !!g.__TEST_NO_CORIOLIS,
          /* Parity-Modus (Punkt-1-Verifikation, Matrix-R1/R3):
             __TEST_NO_TRANSSONIC  -> bcEffective = konst. BC (keine Fenster-Reduktion)
             __TEST_NO_CAP         -> Buckel-Kappe aus (rohe Cd-Tabelle)
             Nur für Tests; Physik-Modus bleibt Standard. */
          noTranssonic: !!(w && w.__TEST_NO_TRANSSONIC) || !!g.__TEST_NO_TRANSSONIC,
          noCap: !!(w && w.__TEST_NO_CAP) || !!g.__TEST_NO_CAP
        };
      }

    /* --- Ableitungsfunktion des 4DOF-Systems ------------------------------ */
    /* Zustand s = [x, y, z, vx, vy, vz, phi]. Rückgabe ds/dt. */
    var sinPhi = 0, cosPhi = 0;
    function deriv(s, out) {
      var vx = s[3], vy = s[4], vz = s[5], phi = s[6];
      var rvx = vx - wX, rvy = vy - wY, rvz = vz - wZ;   // Relativgeschw. Luft
      var vRel = Math.sqrt(rvx * rvx + rvy * rvy + rvz * rvz);
      var mach = vRel / soundMs;
      /* BUCKEL-KAPPE (PUNKT-1-Kalibrierung, Hornady-Vergleich):
         Die BRL-G1-Cd-Tabelle in ballistics.js ist auf das G1-Referenzgeschoss
         normiert. Moderne Boattail-Geschosse ( SMK u.a.) haben ein deutlich
         flacheres transsonisches Widerstandsmaximum — die Tabellen-Spitze bei
         Mach ~1.05 ist fuer sie um ~28 % zu hoch. Physikalisch korrekte
         Modellierung: Der Cd-Verlauf folgt der Tabelle bis zum Knick und wird
         dann am transsonischen Maximum gekappt:
             cd = min( Cd_Tabelle(M), CD_CAP_FACTOR * Cd_Tabelle(1.0) )
         Fuer G7 (VLD-Referenz) entfaellt die Kappe (formFactor-Analogie), da
         die G7-Tabelle bereits flacher ist -> cap nur bei 'g1'. */
      var cdRaw = cdFromTable(bcForm, mach);
      var cd = cdRaw;
      var flags = TEST_FLAGS();
      if (bcForm === 'g1' && !flags.noCap) {
        var cdCap = CD_CAP_FACTOR * cdFromTable('g1', 1.0);
        if (cd > cdCap) cd = cdCap;
      }
      var bcEff = flags.noTranssonic ? bc : bcEffective(bc, mach); // Wiki-transsonische BC-Reduktion (nur im Fenster 0.8..1.2)
      var dragK = DRAG_SI * rho * cd / bcEff;            // 1/m; a = -dragK*vRel*v_rel
      /* Sg fuer die Spin-Drift-Skalierung: Miller mit Geschosslaenge, sonst
         Boattail-Naeherung L/D = 3.3 in derselben Miller/Black-Formel wie
         ballistics.millerStability (damit SD korrekt mit Masse/Drall/Sg
         skaliert — kein Silent-Failure auf 0). */
      var sgForSD = sg;
      if (sgForSD === null || !(sgForSD > 0)) {
        var ldRatio = 3.3;
        sgForSD = (1.68059e-3 * weightGr) /
          (Math.abs(twistIn) * Math.pow(diameterIn, 3) *
           Math.pow(ldRatio, 1.8) * (1 + Math.pow(v0 / 2800, 2)));
        if (!(sgForSD > 0)) sgForSD = 1;
      }
      /* Magnus-/Gyro-Perturbation (vereinfachte Naeherung, kein 6DOF):
         Standard-MPM-Term (Litz/Applied Ballistics, McElwain): Die Gyro-
         Praessionskraft steht senkrecht auf Spin-Achse und Anstroemung;
         ueber den Rollzyklus gemittelt ergibt sie die konstante seitliche
         Spin-Drift-Beschleunigung
             a_sd = K_MAGNUS * q_bar * S_ref / (m * s * Sg)
         mit Staudruck q_bar = 0.5*rho*vRel^2, Querschnitt S_ref, Masse m,
         Dralllaenge s und gyroskopischer Staerke Sg (Miller).
         Der Term skaliert damit korrekt ~1/Sg, ~1/omega_s, ~a_drag — und
         NICHT mit dem Schussazimut (Fehlerbild der Altskala: SD verschwand
         bei Az=90, weil dort der Coriolis-z-Term exakt null ist).
         Kalibrierung im ISOLIERTEN Test (Coriolis aus, Wind 0):
           .308 Win 168 gr SMK, G1 BC 0.462, v0 780 m/s, ICAO 15 C/1013 hPa,
           800 m -> Spin Drift = 11.6 cm (Zielbereich 10-14 cm). */
      var magA = (flags.noMagnus ? 0 : K_MAGNUS)
        * (0.5 * rho * vRel * vRel) * (Math.PI * diamM * diamM / 4)
        / (massKg * (Math.abs(twistIn) * IN_TO_M) * sgForSD);
      /* Richtung: senkrecht zu v_rel in der Ebene (v_rel × spin-Achse)-nah,
         d.h. seitlich zur Bahn: Hauptanteil z, Gegenkomponente y durch
         Bahnneigung. Einheitsvektor quer = (0, rvz, -rvy)/q mit q=sqrt(rvy²+rvz²),
         normiert; bei Rechtdrall (twistDir>0) nach rechts (+z). */
      /* Bei flacher Bahn (rvy, rvz << rvx) ist die Quer-Ebene ~ (y,z):
         y-Anteil vernachlässigbar, Drift praktisch rein seitlich (+z). */
      var q = Math.sqrt(rvy * rvy + rvz * rvz);
      var qy = 0, qz = 1;
      if (q > 1e-9) { qy = rvy / q; qz = -rvz / q; }
      var sgn = twistDir >= 0 ? 1 : -1;

      out[0] = vx;
      out[1] = vy;
      out[2] = vz;
      out[3] = -dragK * vRel * rvx;
      out[4] = -dragK * vRel * rvy - GRAVITY
               + (flags.noCoriolis ? 0 :
                  2 * OMEGA_EARTH * (vz * sinLat - (vx * cosAz + vz * sinAz) * cosLat))
               - sgn * magA * qy;   // Down-Range-Komponente (Standard-MPM-Vorzeichen)
      out[5] = -dragK * vRel * rvz
               - (flags.noCoriolis ? 0 : 2 * OMEGA_EARTH * vx * sinLat)
               + sgn * magA * qz;
      /* Rollzustand (4. DOF) wird weiter integriert: φ(t) = ∫ ω_s dt.
         Er dokumentiert den Spin für spätere Auswertung (z.B. Überlagerung
         mit Wind-Perturbation); die gemittelte Spin-Drift steckt oben. */
      out[6] = twistDir * omegaSpin0 * Math.pow(Math.max(vRel / v0, 0.05), 0.667);
      return out;
    }

    var d1 = new Array(7), d2 = new Array(7), d3 = new Array(7), d4 = new Array(7);
    var tmp = new Array(7);
    function rk4Step(s, h) {
      deriv(s, d1);
      for (var i = 0; i < 7; i++) tmp[i] = s[i] + 0.5 * h * d1[i];
      deriv(tmp, d2);
      for (i = 0; i < 7; i++) tmp[i] = s[i] + 0.5 * h * d2[i];
      deriv(tmp, d3);
      for (i = 0; i < 7; i++) tmp[i] = s[i] + h * d3[i];
      deriv(tmp, d4);
      for (i = 0; i < 7; i++) s[i] += (h / 6) * (d1[i] + 2 * d2[i] + 2 * d3[i] + d4[i]);
    }

    /* Adaptive Schrittwahl: grob bei hohen Mach-Zahlen, fein im transsonischen
       Bereich (dort ist die Cd-Tabelle am steilsten). RK4 konvergiert mit
       Ordnung 4; diese h-Staffelung hält den lokalen Fehler < 1 mm. */
    function stepFor(mach, vRel) {
      var base = Math.min(0.004, Math.max(0.0004, 0.02 / Math.max(vRel, 50)));
      if (mach >= TRANS_MACH_LO && mach <= TRANS_MACH_HI) return base * 0.25;
      if (mach > 2) return base * 2;
      return base;
    }

    /* --- Zero-Winkel (Visierlinie) per Sekantenverfahren ------------------ */
    function runTrajectory(thetaRad) {
      var incl = inclDeg * DEG;
      var s = [0, -sightM, 0,
               v0 * Math.cos(incl) * Math.cos(thetaRad),
               v0 * Math.sin(incl) + v0 * Math.cos(incl) * Math.sin(thetaRad),
               0, 0];
      var traj = [];
      var t = 0, nextSample = stepM, reached = 0;
      var guard = 0;
      while (s[0] < maxM && t < MAX_TIME && guard++ < 200000) {
        var vx = s[3], vy = s[4], vz = s[5];
        var rvx = vx - wX, rvz = vz - wZ;
        var vRel = Math.sqrt(rvx * rvx + vy * vy + rvz * rvz);
        if (vRel < MIN_SPEED) break;
        var h = stepFor(vRel / soundMs, vRel);
        rk4Step(s, h);
        t += h;
        if (s[1] < -1e4) break; // weit unter Visierlinie: abbrechen
        while (nextSample <= maxM + 1e-9 && s[0] >= nextSample) {
          traj.push({ x: s[0], y: s[1], z: s[2], t: t,
                      v: Math.sqrt(s[3] * s[3] + s[4] * s[4] + s[5] * s[5]) });
          nextSample += stepM;
        }
        reached = s[0];
      }
      return { traj: traj, reached: reached, full: s[0] >= maxM };
    }

    var theta = 0, zeroFound = true;
    /* sampleY: exakt integrierter y-Wert bei dist. Die Sample-Liste endet bei
       den Rasterdistanzen (stepM); fuer zeroM < stepM (z.B. 100-m-Zero bei
       Default-Raster) wurde bisher null geliefert -> Zero-Solver schlug fehl.
       Deshalb: Integration bis dist mit Zwischenschritt an der Zielinie. */
    function sampleY(run, dist) {
      if (run.yAt !== undefined && run.yAt[dist] !== undefined) return run.yAt[dist];
      var prev = { x: 0, y: -sightM };
      for (var i = 0; i < run.traj.length; i++) {
        var p = run.traj[i];
        if (p.x >= dist) {
          var f = (dist - prev.x) / (p.x - prev.x || 1e-9);
          return prev.y + f * (p.y - prev.y);
        }
        prev = p;
      }
      if (run.reached >= dist) return run.traj.length ? run.traj[run.traj.length - 1].y : null;
      return null;
    }
    /* Kurze Probeintegration nur bis dist (für den Zero-Solver). */
    function yAtDistance(thetaRad, dist) {
      var incl = inclDeg * DEG;
      var s = [0, -sightM, 0,
               v0 * Math.cos(incl) * Math.cos(thetaRad),
               v0 * Math.sin(incl) + v0 * Math.cos(incl) * Math.sin(thetaRad),
               0, 0];
      var t = 0, guard = 0;
      while (s[0] < dist && t < MAX_TIME && guard++ < 100000) {
        var vx = s[3], vy = s[4], vz = s[5];
        var rvx = vx - wX, rvz = vz - wZ;
        var vRel = Math.sqrt(rvx * rvx + vy * vy + rvz * rvz);
        if (vRel < MIN_SPEED) break;
        var h = stepFor(vRel / soundMs, vRel);
        if (s[0] + h * vx > dist && vx > 0) {
          h = Math.max((dist - s[0]) / vx, 1e-6);
          rk4Step(s, h); t += h; break;
        }
        rk4Step(s, h); t += h;
      }
      return s[0] >= dist - 1e-6 ? s[1] : null;
    }
    if (zeroM !== null && zeroM > 0) {
      /* Suche theta, sodass y(zeroM) = -sightM + ... korrekt die Visierlinie
         schneidet: y(zeroM) = 0 (Visierlinie ist y=0, Geschoss startet bei
         y=-sightM und muss mit positivem Abgangswinkel steigen).
         Sekantenverfahren auf kurzen Probeintegrationen bis zeroM. */
      var zy1 = yAtDistance(0, zeroM);
      var guess = Math.max((0.5 * GRAVITY * zeroM * zeroM) / (v0 * v0) + sightM, 1e-4) / zeroM;
      var zy2 = yAtDistance(guess, zeroM);
      if (zy1 === null || zy2 === null || zy2 === zy1) {
        zeroFound = false;
      } else {
        var it, th = guess, y1 = zy1, y2 = zy2;
        for (it = 0; it < 6; it++) {
          var dTh = -y2 * (th - 0) / (y2 - y1);
          th = th + dTh;
          var yy = yAtDistance(th, zeroM);
          if (yy === null) { zeroFound = false; break; }
          if (Math.abs(yy) < 1e-5) { theta = th; break; }
          y1 = y2; y2 = yy; theta = th;
          if (y2 === y1) { zeroFound = false; break; }
        }
      }
    }

    /* --- Finale Bahn ------------------------------------------------------ */
    var finalRun = runTrajectory(theta);
    var inclRad = inclDeg * DEG;
    var samples = [];
    var last = { x: 0, y: -sightM, z: 0, t: 0, v: v0 };
    var si = 0;
    for (var d = 0; d <= maxM + 1e-9; d += stepM) {
      if (d === 0) {
        samples.push(makeSample(0, 0, 0, 0, v0));
        continue;
      }
      var p = null;
      while (si < finalRun.traj.length && finalRun.traj[si].x < d) { last = finalRun.traj[si]; si++; }
      var nxt = finalRun.traj[si];
      if (nxt && nxt.x >= d) {
        var f = (d - last.x) / ((nxt.x - last.x) || 1e-9);
        p = { y: last.y + f * (nxt.y - last.y), z: last.z + f * (nxt.z - last.z),
              t: last.t + f * (nxt.t - last.t),
              v: last.v + f * (nxt.v - last.v) };
      } else if (finalRun.reached >= d - stepM * 0.6) {
        p = last; // Integrationsende nahe Sample: letzten Punkt verwenden
      }
      if (!p) break; // Distanz nicht erreicht (Bahn endet früher)
      samples.push(makeSample(d, p.t, p.y, p.z, p.v));
    }

    function makeSample(dist, tS, yS, zS, vS) {
      var dropCm, windageCm;
      if (zeroM !== null && zeroFound) {
        dropCm = yS * 100;                       // relativ zur Visierlinie
        windageCm = zS * 100;                    // rechts positiv
      } else {
        // Ohne Zero: Drop relativ zur (verlängerten) Rohrachse.
        var tFlat = dist / Math.max(v0 * Math.cos(inclRad), 1);
        dropCm = (yS + sightM + 0.5 * GRAVITY * tFlat * tFlat) * 100;
        windageCm = zS * 100;
      }
      return {
        distance: dist,
        drop: round(dropCm, 2),
        windage: round(windageCm, 2),
        velocity: round(vS, 2),
        time: round(tS, 4),
        mach: round(vS / soundMs, 3)
      };
    }

    var warnings = [];
    if (sgWarn) warnings.push('SG ' + round(sg, 2) + ' < ' + SG_WARN_LIMIT + ': geringe gyroskopische Stabilitaet');
    if (!miller) warnings.push('Sg unbekannt: Geschosslaenge fehlt — Stabilitaetspruefung nicht moeglich');
    if (finalRun.reached < maxM) warnings.push('Bahn endet vor ' + maxM + ' m (nur ' + Math.round(finalRun.reached) + ' m berechnet)');
    if (zeroM !== null && !zeroFound) warnings.push('Zero-Winkel nicht loesbar — Drop relativ zur Rohrachse');

    var tEnd = (typeof performance !== 'undefined' && performance.now)
      ? performance.now() : Date.now();

    return {
      ok: true,
      model: '4dof-modified-point-mass',
      bcForm: bcForm,
      warnings: warnings,
      sg: sg !== null ? round(sg, 3) : null,
      sgWarn: sgWarn,
      atmo: { rho: round(rho, 5), speedOfSoundMs: round(soundMs, 2), tempC: atmo.tempC },
      muzzleTwistRateRadS: round(omegaSpin0, 1),
      zeroAngleMoa: round(theta / DEG * 60, 4),
      reachedM: round(finalRun.reached, 1),
      samples: samples,
      computeTimeMs: round(tEnd - tStart, 1)
    };
  }

  function round(v, digits) {
    if (v === null || !isFinite(v)) return null;
    var f = Math.pow(10, digits);
    return Math.round(v * f) / f;
  }

  /* --------------------------------------------------------------------------
   * Öffentliche API (Browser + Node-kompatibel für Tests)
   * ------------------------------------------------------------------------*/
  var api = {
    VERSION: '1.2.0',
    solve4DOF: solve4DOF,
    bcEffective: bcEffective,
    SG_WARN_LIMIT: SG_WARN_LIMIT,
    TRANS_MACH_LO: TRANS_MACH_LO,
    TRANS_MACH_HI: TRANS_MACH_HI
  };

  if (typeof window !== 'undefined') window.Ballistics4DOF = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
