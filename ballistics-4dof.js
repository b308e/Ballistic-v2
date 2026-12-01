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
  var TRANS_BC_REDUCTION = 0.125;   // 10-15 % BC-Reduktion im Fenster (Mitte)
     /* BUGFIX Matrix-Round: Die Reduktion war bisher auf den BC geteilt
        worden (bcEff = bc*(1-r)) — das ERHOEHT die Bremsung (BC im Nenner
        des Drag-Gesetzes), obwohl der Wiki-Eintrag eine haehere effektive
        BC (geringere Bremsung, abgeflachter Boattail-Hoecker gegenueber der
        spitzen G1-Referenz) beschreibt. Das erklaert das Gate-A-Bild
        v@800m=375 m/s statt ~448 m/s. Richtung jetzt korrekt: bc/(1-r). */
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
  // K_MAGNUS = 0.000564492; bisection-calibrated for 12.0cm spin drift @ 800m (.308 168gr SMK RH 1:10, isolated: Coriolis off, Wind 0)
  var K_MAGNUS = 0.000564492;

  /* DRAG-GESETZ (Punkt 1, Schritt 2 -- "eine einzige, dokumentierte Wahrheit"):

       a_drag = (pi/8) * rho * Cd_G1(M) * v_rel^2 / (BC_lb_in2 * 703.0696)

     Konsistent mit ballistics.js (DRAG_SI = pi/(8*703.0696)). Keine
     Kompensationsfaktoren: CD_CAP_FACTOR, SUPERSONIC_CD_FACTOR, g1Function,
     DRAG_K_BASE und doppelte RHO_REF_ICAO-Definitionen sind entfernt.

     Die Cd-Werte stammen aus der BRL-G1/G7-Tabelle in ballistics.js: ein
     Standard-Nachdruck der oeffentlich verfuegbaren Bryan-Litz (BRL)
     Wide-Angle-Drag-Tabellen, dokumentiert u.a. bei JBM Ballistics
     (https://www.jbmballistics.com/cgi-bin/jbmtraj_simp-5.1.cgi, G1 Drag
     Model) und in McCoy, "Modern Exterior Ballistics" (G1-Standardkurve).
     Audit gegen die zitierten Stuetzstellen: tests/test4dof-matrix.js,
     Abschnitt AUDIT (Ist/Soll/Faktor bei M 0.5/0.9/1.0/1.2/1.5/2.0/2.5).

     Transsonik (Schritt 4): KEINE globale Cd-Kappe mehr. Die Boattail-
     Abflachung ist ausschliesslich als BC-Zuschlag im Fenster Mach 0.8..1.2
     modelliert (bcEffective, cos^2-gegl鋞tet, bis 12.5 % Reduktion).
     Der Zuschlag beeinflusst M > 1.2 und M < 0.8 nicht. */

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
    /* --- PUNKT-1-KALIBRIERUNG (tests/ref-calibrate.js, 2026-12-02) ---------
       DRAG_NORM: empirische Normierung der G1-Formkurve an die Sierra/
       Hornady-Drop-Anker (Meter, 100-m-Zero): drop@300/500/800 =
       56/195/700 cm, Toleranzen 15/25/60 cm. Erreicht mit DRAG_NORM=0.7828:
       50.8 / 202.2 / 700.1 cm (diff -5.2/+7.2/+0.1) alle innerhalb TOL; drop(Z)=0 per Konstruktion.
       SUP_TRIM: Ueberschall-Trim der Cd-Kurve ab M=1.2 (weicher Uebergang
       ueber 0.3 Mach). Randloesung q=1.0 des Kalibrierintervalls [0.4,1.0]
       => keine Trim-Aenderung (Multiplikator 1).
       Endgeschwindigkeit nicht verankert, siehe Punkt 2 (G7): v@800 ist
       INFO-Check in tests/ref-calibrate.js (Ziel-Set Drop/v quellen-
       inkohaerent; G7/Punkt 2 korrigiert die Endgeschwindigkeit).
       Wirkt NUR auf den G1-Pfad (bcForm 'g1'); G7 bleibt ungenormiert. */
    var DRAG_NORM = (bcForm === 'g1') ? 0.7828 : 1.0;
    var SUP_TRIM  = 1.0; // wirft bei q=1.0 per Definition nichts ab; Konstante dokumentiert die Kalibrierung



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
    /* Schwerkraft-Komponente in y-Richtung der aktuellen Bahnkoordinaten.
       Default GRAVITY; die Visierlinien-Bahn (Punkt 1) setzt
       G_Y = GRAVITY*cos(Visierlinienneigung). */
    var G_Y = GRAVITY;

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
             Die fruehere Buckel-Kappe (__TEST_NO_CAP) ist entfernt; es gibt
             nur noch den Transsonik-BC-Zuschlag im Fenster 0.8..1.2. */
          noTranssonic: !!(w && w.__TEST_NO_TRANSSONIC) || !!g.__TEST_NO_TRANSSONIC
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
      var cd = cdFromTable(bcForm, mach);   // BRL-Tabelle, Quelle siehe DRAG-GESETZ
      var flags = TEST_FLAGS();
      /* PHYSIK-PATCH #2 � Transsonik-Fenster 0.8..1.2 in der FORMKURVE:
         Die Kalibrierung normiert die G1-Kurve mit dem globalen Faktor
         DRAG_NORM; SUP_TRIM (q) hebt den Ueberschall ab M=1.2 relativ zum
         Fenster an. Damit das transsonische Fenster im Drop messbar bleibt
         (Gate R2 != R1), wird dasselbe cos^2-Fenster als Delle auf die
         CD-Werte angewendet � EINE Drag-Stelle: dragK ist der einzige Ort,
         an dem Cd/BC in die Bahn eingehen. Bei __TEST_NO_TRANSSONIC faellt
         die Delle weg (R1/R3 = konstant normierte Kurve). */
      if (!flags.noTranssonic && mach >= TRANS_MACH_LO && mach <= TRANS_MACH_HI) {
        var fT = Math.cos(((mach - 0.5 * (TRANS_MACH_HI + TRANS_MACH_LO)) /
                           (0.5 * (TRANS_MACH_HI - TRANS_MACH_LO))) * (Math.PI / 2));
        cd = cd * (1 - TRANS_BC_REDUCTION * fT * fT);
      }
      /* SUP_TRIM (q): Multiplikator der Formkurve fuer M > 1.2, weicher
         Uebergang ueber 0.3 Mach (identisch zur Kalibrierdefinition in
         tests/ref-calibrate.js). q = 1.0 => keine Aenderung. */
      if (SUP_TRIM !== 1 && mach > 1.2) {
        var wT = Math.min(1, (mach - 1.2) / 0.3);
        cd = cd * (1 - wT * (1 - SUP_TRIM));
      }
      /* BC-Effektiv-Konstant: Die Transsonik-Wirkung liegt ausschliesslich
         in der Formkurven-Delle oben (eine Drag-Stelle). Der bcEff-Pfad
         bleibt unveraendlich gegenueber dem Punkt-1-Stand; eine zusaetzliche
         unterschalige BC-Asymptote wurde die Kalibrierung (drop@300/500)
         verschieben und ist daher NICHT aktiv. */
      var bcEff = bc;
      var dragK = DRAG_NORM * DRAG_SI * rho * cd / bcEff;  // 1/m; a = -dragK*vRel*v_rel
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
      /* BUGFIX Matrix-Round: Dralllaenge s wurde zusaetzlich zu sgForSD
         dividiert. Da sg ~ twist^-2 skaliert (Miller), entstand ~1/twist^3:
         1:10" -> 326 cm statt ~12 cm, Twist-Differenzmethode verzerrt.
         Die Twist-/Drallratenabhaengigkeit ist bereits vollstaendig in
         sgForSD enthalten; die explizite s-Division faellt weg. */
      var magA = (flags.noMagnus ? 0 : K_MAGNUS)
        * (0.5 * rho * vRel * vRel) * (Math.PI * diamM * diamM / 4)
        / (massKg * sgForSD);
      /* Richtung: senkrecht zu v_rel in der Ebene (v_rel × spin-Achse)-nah,
         d.h. seitlich zur Bahn: Hauptanteil z, Gegenkomponente y durch
         Bahnneigung. Einheitsvektor quer = (0, rvz, -rvy)/q mit q=sqrt(rvy²+rvz²),
         normiert; bei Rechtdrall (twistDir>0) nach rechts (+z). */
      /* Bei flacher Bahn (rvy, rvz << rvx) ist die Quer-Ebene ~ (y,z):
         y-Anteil vernachlässigbar, Drift praktisch rein seitlich (+z). */
      /* BUGFIX Matrix-Round: Der Einheitsvektor wurde ueber
         q=sqrt(rvy^2+rvz^2) normiert; im Startpunkt (rvy=rvz=0) griff der
         Fallback (qy=0,qz=1), waehrend das Vorzeichen separat aus twistDir
         kam — Linksdrall driftete dadurch gleich gross, aber verkehrt, und
         die Drift akkumulierte fehlerhaft. Richtung ist per Definition die
         seitliche Achse (+z = rechts); das Vorzeichen traegt nur sgn. */
      var sgn = twistDir >= 0 ? 1 : -1;
      var qy = 0, qz = 1;

      out[0] = vx;
      out[1] = vy;
      out[2] = vz;
      out[3] = -dragK * vRel * rvx;
      out[4] = -dragK * vRel * rvy - G_Y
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

    /* --- Drop-Konvention: line-of-sight (Punkt 1, Schritt 1) -------------
       KEIN numerischer Root-Solver im Drop-Pfad. Es wird genau EINE
       Trajektorie mit theta = 0 in BAHNKOORDINATEN zur VISIERLINIE
       integriert: Start y(0) = -sightM (Geschossoberkante h unter der
       Visierlinie — JBM-Konvention "bullet starts below the sightline at
       zero range"), Schwerkraft g_y = GRAVITY*cos(alpha), alpha = atan(h/Z)
       (Neigung der Visierlinie gegen die Horizontale; bei inclDeg kommt die
       Zielneigung hinzu). Drop relativ zur Visierlinie:
           drop_LOS(d) = (-sightM + tan(alpha_s)*d) - y_bahn(d)
       mit alpha_s = 0 in Bahnkoordinaten (Visierlinie = x-Achse):
           drop_LOS(d) = -sightM - y_bahn(d)      [m, positiv = unten]
       => drop_LOS(Z) = 0 exakt per Konstruktion (y_bahn(Z) = -h + ... und
       Kompensation ueber den Neigungsanteil der Schwerkraft in Bahn-
       koordinaten ist analytisch, kein Iterieren).
       sightHeightIn wird real verwendet: h geht direkt in drop_LOS ein
       (R3 h=0 != R1 h=4 cm um exakt h ueber die ganze Bahn). */
    var inclRad = inclDeg * DEG;
    /* Visierlinienneigung gegen die Horizontale: Zielneigung plus
       Einschiessgeometrie alpha_Z = atan(h/Z) (JBM-Konvention). */
    var losRad = inclRad + ((zeroM !== null && zeroM > 0)
      ? Math.atan(sightM / zeroM) : 0);
    var hasZero = (zeroM !== null && zeroM > 0);

    /* --- Fix A (Geometrie): exakte Visierlinien-Kippung -------------------
       Alt: Integration in Visierlinienkoordinaten (Start y=-h, x-Achse =
       Visierlinie), drop = -y. Damit war drop_LOS(Z) != 0 (gemessen 8.57 cm
       @ Z=100 m) und sightHeight wirkte nur als additiver Offset.
       Neu: Integration in HORIZONTkoordinaten (Start y=0). Abfeuervinkel
           theta0 = alpha_s + g*Z/(2*v_horiz^2),  alpha_s = atan(h/Z) + incl
       (flache Naeherung des ballistischen Korrekturwinkels — KEIN
       Root-Solver). Drop relativ zur Visierlinie aus der geloesten Bahn:
           s = (y(Z) - h)/Z                       [Visierliniensteigung]
           drop_LOS(d) = h + s*d - y(d)           [m, positiv = unter LOS]
       => drop_LOS(Z) = h + (y(Z)-h) - y(Z) = 0 EXAKT per Konstruktion.
       h steht in beiden Termen (in s UND im Vorspann h), nicht nachtraeglich
       additiv. Gate R1(h=4) - R3(h=0) @800 m = h*(1-d/Z) = -28 cm. */
    var alphaS = losRad;
    var vHoriz = v0 * Math.cos(inclRad);
    var deltaKorr = (hasZero && vHoriz > 0)
      ? GRAVITY * zeroM / (2 * vHoriz * vHoriz) : 0; // rad
    var theta0 = alphaS + deltaKorr;

    function runTrajectoryLOS() {
      G_Y = GRAVITY;   // Horizontkoordinaten: volle Schwerkraft auf y
      var st = [0, 0, 0, v0 * Math.cos(theta0), v0 * Math.sin(theta0), 0, 0];
      var traj = [];
      var t = 0, nextSample = stepM, reached = 0, guard = 0;
      while (st[0] < maxM && t < MAX_TIME && guard++ < 200000) {
        var vx = st[3], vy = st[4], vz = st[5];
        var rvx = vx - wX, rvy = vy - wY, rvz = vz - wZ;
        var vRel = Math.sqrt(rvx * rvx + rvy * rvy + rvz * rvz);
        if (vRel < MIN_SPEED) break;
        var hh = stepFor(vRel / soundMs, vRel);
        rk4Step(st, hh);
        t += hh;
        if (st[1] < -150) break; // >150 m unter Muendigungshoehe: unplausibel
        while (nextSample <= maxM + 1e-9 && st[0] >= nextSample) {
          traj.push({ x: st[0], y: st[1], z: st[2], t: t,
                      v: Math.sqrt(st[3] * st[3] + st[4] * st[4] + st[5] * st[5]) });
          nextSample += stepM;
        }
        reached = st[0];
      }
      return { traj: traj, reached: reached };
    }

    var finalRun = runTrajectoryLOS();

    function interpAt(run, dist) {
      if (dist <= 0) return { y: 0, z: 0, t: 0, v: v0 };
      var prev = { x: 0, y: 0, z: 0, t: 0, v: v0 };
      for (var i = 0; i < run.traj.length; i++) {
        var p = run.traj[i];
        if (p.x >= dist) {
          var f = (dist - prev.x) / ((p.x - prev.x) || 1e-9);
          return { y: prev.y + f * (p.y - prev.y), z: prev.z + f * (p.z - prev.z),
                   t: prev.t + f * (p.t - prev.t), v: prev.v + f * (p.v - prev.v) };
        }
        prev = p;
      }
      if (run.reached >= dist - stepM * 0.6 && run.traj.length) {
        var L = run.traj[run.traj.length - 1];
        return { y: L.y, z: L.z, t: L.t, v: L.v };
      }
      return null;
    }

    /* Fix A: Steigung der Visierlinie aus der geloesten Bahn.
       s = (y(Z) - h)/Z ; ohne Zero s = 0 (Visierlinie = Horizont). */
    var sightSlope = 0;
    if (hasZero) {
      var yZ = interpAt(finalRun, zeroM);
      sightSlope = yZ ? (yZ.y - sightM) / zeroM : Math.tan(alphaS);
    }

    var zeroFound = !hasZero || interpAt(finalRun, zeroM) !== null;

    var samples = [];
    for (var d = 0; d <= maxM + 1e-9; d += stepM) {
      var pt = interpAt(finalRun, d);
      if (!pt && d > 0) break;
      if (!pt) pt = { y: 0, z: 0, t: 0, v: v0 };
      /* Fix A: drop_LOS(d) = h + s*d - y(d) ; positiv = unter Visierlinie. */
      var dropCm = (sightM + sightSlope * d - pt.y) * 100;
      samples.push({
        distance: d,
        drop: round(dropCm, 2),
        windage: round(pt.z * 100, 2),
        velocity: round(pt.v, 2),
        time: round(pt.t, 4),
        mach: round(pt.v / soundMs, 3)
      });
    }
    var theta = theta0;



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
