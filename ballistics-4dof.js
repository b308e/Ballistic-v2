/* ============================================================================
   ballistics-4dof.js — 4DOF Modified Point Mass Engine
   Version 2.1.0 · Browser + Node.js · Vanilla JS

   ABHÄNGIGKEITSVERTRAG
   Benötigt ballistics.js mit cd(form, mach)  [form = 'g1' | 'g7'].
   Alternativ wird der Alt-Pfad getCd(mach, form) akzeptiert (Tabellen-Modul).
   Fehlt beides, wirft die Datei beim Laden einen Klartext-Fehler.
   KEIN stiller Fallback, keine erfundenen Cd-Werte.

   PHYSIK-REFERENZEN (Werte unverändert übernommen, nicht als Kalibrierbasis)
   - G1/G7 Cd-Tabellen: BRL-Standardgeschosse, Robert L. McCoy, "Modern
     Exterior Ballistics"; verteilt über JBM Ballistics,
     https://www.jbmballistics.com — Public Domain (US Gov Work).
     Referenzpunkte: G1 Cd(1.0)=0.4805, Cd(2.0)=0.5934; G7 Cd(1.0)=0.3803.
   - Modified Point Mass / Spin-Drift-Näherung: Bryan Litz, "Applied Ballistics
     for Long Range Shooting". Drift = 1.25*(SG+1.2)*t^1.83 [inch].
     Koeffizient 1.25 und Exponent 1.83 unverändert, keine Kalibrierung.
   - Miller Twist Rule: Donald G. Miller, "How to Calculate Bullet Stability".
     SG braucht die ECHTE Geschosslänge (bulletLengthIn). Fehlt sie -> sg=null
     mit Warnung. Es wird nichts geschätzt.
   - Coriolis/Eötvös: a = -2*Omega x v, voller Vektor; Omega = 7.292115e-5 rad/s.
   - Atmosphäre: ICAO Doc 7488 + Magnussche Formel (WMO) für Dampfdruck.

   KOORDINATEN (Schützen-Frame)
   x = Schussrichtung, y = vertikal oben, z = lateral rechts.
   inclDeg > 0 = bergauf: Gravitation wird um incl um die z-Achse gekippt.
   distance ist bei Neigung die Schrägdistanz entlang der Schussachse.

   VISIERLINIEN-KONVENTION (geschlossen, kein Zero-Root-Solver)
   Eine Trajektorie mit theta = 0 (horizontaler Lauf):
     s           = (y(Z) - h) / Z
     drop_LOS(d) = (h + s*d - y(d)) * 100     [cm, positiv = unter dem Ziel]
   h steht in BEIDEN Termen. Daraus folgt exakt:
     drop(Z) = 0   und   drop_h4(d) - drop_h0(d) = h*(1 - d/Z)

   WIDERSTAND — EINE STELLE, EINE WAHRHEIT
     a = (pi/8) * rho * Cd(M) * |v_rel| * v_rel / (BC * 703.0696)
   DRAG_NORM = 1.0 — unskaliert. Keine Kalibrierung, keine Kompensation.

   TRANSONIK
   BC_eff = BC * (1 - 0.125*cos²(pi*(M-1)/0.4)) im Fenster [0.8, 1.2].
   An den Grenzen exakt 1.0, bei M=1.0 exakt 0.875. Exportiert und testbar.

   SPIN DRIFT / MAGNUS (M1/M2)
   Die Litz-Näherung ist eine EMPIRISCHE GESAMTABLAGE aus Messungen, keine
   Kraft. Sie wird deshalb NICHT als Beschleunigung in die DGL integriert,
   sondern nach derselben Integration auf die Bahn angewendet (JBM-Stil):
     windageCm(d)   = z_DGL(d)*100 + Drift(t(d))    wenn magnus an
     spinDriftCm(d) = magnusCm(d) = Drift(t(d))
   Begründung (gemessen, .308 168gr SMK @800 m, Wind 0): ein Kraft-Hybrid
   lieferte Kanal 23.28 cm vs. Bahn 18.17 cm — 22 % Widerspruch, weil der
   Drag die aufgebaute Quergeschwindigkeit abbremst (e^(-∫k dt) ≈ 0.78).
   Die geschlossene Ablage erfüllt Litz exakt und Kanal = Bahn.
   spinDriftCm und magnusCm sind DIESELBE Größe (ein Phänomen, eine Linie);
   beide Felder bleiben aus API-Kompatibilität erhalten.

   EFFEKT-KANÄLE (Coriolis, Eötvös)
   Drag-gekoppelte Perturbation um die Gesamtbahn:
     delta'' = a_effekt(t) - k(t)*delta'
   mit denselben RK4-Stufen und k-Werten wie die Gesamtbahn. Ohne den
   Kopplungsterm überschätzt der Kanal die Bahn.

   FEHLERVERHALTEN
   Pflichtfeld fehlt/ungültig -> { ok:false, errors:[...], warnings:[] }.
   bulletLengthIn fehlt       -> ok:true, sg:null + Warnung, Spin Drift aus.
   zeroDistanceM unerreichbar -> ok:false mit reachedM.
   Distanz jenseits reachedM  -> alle Sample-Felder außer distance = null.

   Browser: window.Ballistics4DOF · Node: module.exports
==========================================================================*/
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory(require('./ballistics.js'));
  } else {
    var dep = root.Ballistics || root.BallisticsDrag || null;
    if (!dep || (typeof dep.cd !== 'function' && typeof dep.getCd !== 'function')) {
      throw new Error('ballistics-4dof.js: Abhaengigkeit fehlt oder ungueltig — ' +
        'ballistics.js muss vorher geladen sein und cd(form, mach) bzw. ' +
        'getCd(mach, form) bereitstellen (window.Ballistics / window.BallisticsDrag).');
    }
    root.Ballistics4DOF = factory(dep);
  }
}(typeof self !== 'undefined' ? self : this, function (Ballistics) {
  'use strict';

  /* Cd-Lookup: cd(form, mach) bevorzugt, Alt-Pfad getCd(mach, form) akzeptiert.
     Kein Fallback auf Konstanten — ohne gültige Abhängigkeit wird geworfen. */
  var cdLookup;
  if (Ballistics && typeof Ballistics.cd === 'function') {
    cdLookup = function (form, mach) { return Ballistics.cd(form, mach); };
  } else if (Ballistics && typeof Ballistics.getCd === 'function') {
    cdLookup = function (form, mach) { return Ballistics.getCd(mach, form); };
  } else {
    throw new Error('ballistics-4dof.js: Abhaengigkeit fehlt oder ungueltig — ' +
      'ballistics.js muss cd(form, mach) oder getCd(mach, form) bereitstellen.');
  }

  /* ---------------------------------------------------------------- Konstanten */
  var G0 = 9.80665;                  // Normfallbeschleunigung m/s²
  var OMEGA_EARTH = 7.292115e-5;     // Erdrotationsrate rad/s
  var LBIN2_TO_KG_M2 = 703.0696;     // 1 lb/in² = 0.45359237 kg / (0.0254 m)²
  var IN_TO_M = 0.0254;
  var FPS_TO_MS = 0.3048;
  var R_DRY_AIR = 287.058;           // J/(kg·K) trockene Luft
  var R_WATER_VAPOR = 461.495;       // J/(kg·K) Wasserdampf
  var GAMMA_AIR = 1.4;

  var DRAG_NORM = 1.0;               // unskaliert — keine Kalibrierung
  var K_MAGNUS = 1.25;               // Original-Litz-Koeffizient
  var LITZ_EXP = 1.83;               // Litz-Exponent

  var MAX_TIME_S = 30;               // Abbruch-Limits (Konvention ballistics.js)
  var MAX_STEPS = 200000;
  var MIN_VX = 1;                    // Stillstand-Schutz m/s

  var TRANSONIC_MACH_LO = 0.8;
  var TRANSONIC_MACH_HI = 1.2;
  var TRANSONIC_BC_DEPTH = 0.125;

  var DT = 0.001;                    // Integrationsschrittweite s

  /* ------------------------------------------------------------- Atmosphäre
     ICAO Doc 7488 + Feuchte (Magnus/WMO):
       rho = p_dry/(R_d*T) + e/(R_v*T),  e = humidity * e_sat(T)
     Ohne pressureHpa gilt der ICAO-Standarddruck der Höhe altitudeM. */
  function computeAtmosphere(tempC, pressureHpa, humidity, altitudeM) {
    if (typeof tempC !== 'number' || !isFinite(tempC)) tempC = 15;
    if (typeof humidity !== 'number' || !isFinite(humidity)) humidity = 0;
    if (typeof altitudeM !== 'number' || !isFinite(altitudeM)) altitudeM = 0;
    var T = tempC + 273.15;
    var pressure;
    if (pressureHpa !== null && pressureHpa !== undefined && isFinite(pressureHpa)) {
      pressure = pressureHpa * 100;                          // Stationsdruck Pa
    } else {
      var alt = Math.max(-1000, Math.min(11000, altitudeM || 0));
      var tStd = 288.15 - 0.0065 * alt;
      pressure = 101325 * Math.pow(tStd / 288.15, 5.25588);
    }
    var eSat = 611.2 * Math.exp(17.62 * tempC / (243.12 + tempC));   // Pa
    var e = Math.max(0, Math.min(1, humidity)) * eSat;
    var pDry = pressure - e;
    var rho = pDry / (R_DRY_AIR * T) + e / (R_WATER_VAPOR * T);
    var soundSpeed = Math.sqrt(GAMMA_AIR * R_DRY_AIR * T);
    return { rho: rho, soundSpeed: soundSpeed, pressure: pressure / 100 };
  }

  /* --------------------------------------------------- Transsonik-BC-Faktor
     1 - 0.125*cos²(pi*(M-1)/0.4) im Fenster [0.8, 1.2], sonst exakt 1.
     Bei M=1.0: 0.875 (12.5 % BC-Reduktion), an den Grenzen exakt 1. */
  function transonicBcFactor(mach) {
    if (mach >= TRANSONIC_MACH_LO && mach <= TRANSONIC_MACH_HI) {
      var phase = Math.PI * (mach - 1) / (TRANSONIC_MACH_HI - TRANSONIC_MACH_LO);
      var c = Math.cos(phase);
      return 1 - TRANSONIC_BC_DEPTH * c * c;
    }
    return 1.0;
  }

  /* ------------------------------------------------------- Miller Twist Rule
     SG = 30*m / (d³ * l * (1+l²) * t²) * (v/2800 fps)^(1/3) * exp(2*3.158e-5*h_ft)
     l = bulletLengthIn/diameterIn (ECHTE Länge, Pflichtfeld für SG). */
  function millerStability(weightGr, diameterIn, bulletLengthIn, twistIn, v0Ms, altitudeM, tempC, pressureHpa) {
    if (!isFinite(weightGr) || !isFinite(diameterIn) || !isFinite(bulletLengthIn) ||
        !isFinite(twistIn) || !isFinite(v0Ms) ||
        weightGr <= 0 || diameterIn <= 0 || bulletLengthIn <= 0 || twistIn === 0 || v0Ms <= 0) {
      return null;
    }
    var l = bulletLengthIn / diameterIn;
    var t = Math.abs(twistIn) / diameterIn;
    var sBase = 30 * weightGr /
      (diameterIn * diameterIn * diameterIn * l * (1 + l * l) * t * t);
    var vFps = v0Ms / FPS_TO_MS;
    var fVel = Math.pow(Math.max(vFps, 1) / 2800, 1 / 3);
    /* Standard-Miller-Wetterkorrektur: SG ~ T/P (duennere Luft = stabiler).
       Fehlende Wetterwerte -> ISA-Standard der Hoehe. Ersetzt die fruehere
       reine Hoehen-Exponentialformel, die SG in der Hoehe um bis ~38 %
       ueberschaetzte (Tiefenpruefung 2026-12-15). */
    var altClamped = Math.max(-1000, Math.min(11000, isFinite(altitudeM) ? altitudeM : 0));
    var tIsaC = 15 - 0.0065 * altClamped;
    var pIsaHpa = 1013.25 * Math.pow((288.15 - 0.0065 * altClamped) / 288.15, 5.25588);
    var tUse = isFinite(tempC) ? tempC : tIsaC;
    var pUse = (isFinite(pressureHpa) && pressureHpa > 0) ? pressureHpa : pIsaHpa;
    var fAtmo = ((tUse * 9 / 5 + 491.67) / 518.67) * (29.9213 / (pUse * 0.0295299830714));
    return sBase * fVel * fAtmo;
  }

  /* ------------------------------------------------------------- Entry-Point */
  function solve4DOF(inputs) {
    if (!inputs || typeof inputs !== 'object') {
      return { ok: false, errors: ['solve4DOF: inputs-Objekt erforderlich'], warnings: [] };
    }

    var errors = [];
    function requireNumber(key) {
      var v = inputs[key];
      if (typeof v !== 'number' || !isFinite(v)) {
        errors.push('solve4DOF: Pflichtfeld inputs.' + key +
          ' fehlt oder ist keine endliche Zahl');
        return null;
      }
      return v;
    }

    var v0Ms           = requireNumber('v0Ms');
    var bc             = requireNumber('bc');
    var weightGr       = requireNumber('weightGr');
    var diameterIn     = requireNumber('diameterIn');
    var twistIn        = requireNumber('twistIn');
    var latitudeDeg    = requireNumber('latitudeDeg');
    var azimuthDeg     = requireNumber('azimuthDeg');
    var inclDeg        = requireNumber('inclDeg');
    var tempC          = inputs.tempC;
    if (tempC !== undefined && tempC !== null &&
        (typeof tempC !== 'number' || !isFinite(tempC))) {
      errors.push('solve4DOF: inputs.tempC muss eine endliche Zahl sein (oder null = ISA-Temperatur der Hoehe)');
      tempC = null;
    }
    var pressureHpa    = inputs.pressureHpa;
    if (pressureHpa !== undefined && pressureHpa !== null &&
        (typeof pressureHpa !== 'number' || !isFinite(pressureHpa))) {
      errors.push('solve4DOF: inputs.pressureHpa muss eine endliche Zahl sein (oder null = ISA-Druck der Hoehe)');
      pressureHpa = null;
    }
    var humidity       = requireNumber('humidity');
    var altitudeM      = requireNumber('altitudeM');
    if (tempC === null || tempC === undefined) {
      var altForTemp = Math.max(-1000, Math.min(11000, altitudeM || 0));
      tempC = 15 - 0.0065 * altForTemp;
    }
    var windSpeedMs    = requireNumber('windSpeedMs');
    var windDirDeg     = requireNumber('windDirDeg');
    var zeroDistanceM  = requireNumber('zeroDistanceM');
    var sightHeightIn  = requireNumber('sightHeightIn');

    var bcForm = inputs.bcForm;
    if (bcForm !== 'g1' && bcForm !== 'g7') {
      errors.push("solve4DOF: Pflichtfeld inputs.bcForm muss 'g1' oder 'g7' sein");
    }

    /* bulletLengthIn: Pflichtfeld für SG. Fehlt es -> sg=null + Warnung.
       Keine Schätzung, kein stiller Fallback. */
    var bulletLengthIn = inputs.bulletLengthIn;
    var bulletLengthProvided = typeof bulletLengthIn === 'number' &&
      isFinite(bulletLengthIn) && bulletLengthIn > 0;
    if (!bulletLengthProvided && bulletLengthIn !== undefined && bulletLengthIn !== null) {
      errors.push('solve4DOF: inputs.bulletLengthIn muss eine endliche Zahl > 0 sein');
    }

    if (v0Ms !== null && v0Ms <= 0) errors.push('solve4DOF: v0Ms > 0 erforderlich');
    if (bc !== null && bc <= 0) errors.push('solve4DOF: bc > 0 erforderlich');
    if (weightGr !== null && weightGr <= 0) errors.push('solve4DOF: weightGr > 0 erforderlich');
    if (diameterIn !== null && diameterIn <= 0) errors.push('solve4DOF: diameterIn > 0 erforderlich');
    if (humidity !== null && (humidity < 0 || humidity > 1)) {
      errors.push('solve4DOF: humidity muss in [0,1] liegen');
    }
    if (zeroDistanceM !== null && zeroDistanceM <= 0) {
      errors.push('solve4DOF: zeroDistanceM > 0 erforderlich');
    }
    if (latitudeDeg !== null && Math.abs(latitudeDeg) > 90) {
      errors.push('solve4DOF: latitudeDeg muss in [-90,90] liegen');
    }
    if (inclDeg !== null && Math.abs(inclDeg) > 90) {
      errors.push('solve4DOF: inclDeg muss in [-90,90] liegen');
    }
    if (sightHeightIn !== null && sightHeightIn < 0) {
      errors.push('solve4DOF: sightHeightIn muss >= 0 sein');
    }
    if (windSpeedMs !== null && windSpeedMs < 0) {
      errors.push('solve4DOF: windSpeedMs muss >= 0 sein');
    }
    if (pressureHpa !== null && pressureHpa <= 0) {
      errors.push('solve4DOF: pressureHpa > 0 erforderlich');
    }

    var stepM = (inputs.stepM !== undefined && inputs.stepM !== null) ? inputs.stepM : 50;
    var maxDistanceM = (inputs.maxDistanceM !== undefined && inputs.maxDistanceM !== null)
      ? inputs.maxDistanceM : 1000;
    if (typeof stepM !== 'number' || !isFinite(stepM) || stepM <= 0) {
      errors.push('solve4DOF: stepM > 0 erforderlich');
    }
    if (typeof maxDistanceM !== 'number' || !isFinite(maxDistanceM) || maxDistanceM <= 0) {
      errors.push('solve4DOF: maxDistanceM > 0 erforderlich');
    }

    if (errors.length > 0) return { ok: false, errors: errors, warnings: [] };

    /* Feature-Schalter explizit pro Lauf, keine globalen Flags. */
    function flag(name) {
      return (inputs[name] !== undefined && inputs[name] !== null) ? !!inputs[name] : true;
    }
    var flags = {
      transsonic: flag('transsonic'),
      coriolis:   flag('coriolis'),
      eotvos:     flag('eotvos'),
      magnus:     flag('magnus')
    };

    var warnings = [];
    if (stepM > maxDistanceM) {
      warnings.push('stepM > maxDistanceM: Samples nur an 0 und maxDistanceM');
    }
    if (maxDistanceM < zeroDistanceM) {
      warnings.push('maxDistanceM < zeroDistanceM: Zero liegt jenseits der berechneten Distanz');
    }
    var atmo = computeAtmosphere(tempC, pressureHpa, humidity, altitudeM);

    /* SG nur aus echter Geschosslänge. */
    var sg = null;
    if (bulletLengthProvided) {
      if (twistIn === 0) {
        warnings.push('SG nicht berechenbar: twistIn = 0 (Miller Twist Rule)');
      } else {
        sg = millerStability(weightGr, diameterIn, bulletLengthIn, twistIn, v0Ms, altitudeM, tempC, atmo.pressure);
        if (!isFinite(sg) || sg <= 0) sg = null;
      }
    } else {
      warnings.push('Pflichtfeld bulletLengthIn fehlt: SG nicht berechenbar ' +
        '(Miller Twist Rule), sg = null');
    }
    if (sg !== null && sg < 1.3) {
      warnings.push('Gyroskopische Stabilitaet kritisch: SG = ' + sg.toFixed(2) +
        ' < 1.3 (Miller Twist Rule)');
    }

    var magnusActive = flags.magnus && sg !== null;
    if (flags.magnus && sg === null) {
      warnings.push('Spin Drift deaktiviert: SG nicht verfuegbar ' +
        '(' + (bulletLengthProvided ? 'twistIn = 0' : 'bulletLengthIn fehlt') + ') — Deltas bleiben 0');
    }

    /* Geometrie */
    var h = sightHeightIn * IN_TO_M;
    var Z = zeroDistanceM;
    var incl = inclDeg * Math.PI / 180;
    var gx = -G0 * Math.sin(incl);        // Gravitation im gekippten Frame
    var gy = -G0 * Math.cos(incl);

    /* Wind: AUS windDirDeg wehend, RELATIV zur Schusslinie.
       0 = Gegenwind, 90 = aus Rechts, 180 = Rückenwind, 270 = aus Links. */
    var wd = windDirDeg * Math.PI / 180;
    var windX = -windSpeedMs * Math.cos(wd);
    var windZ = -windSpeedMs * Math.sin(wd);

    /* Coriolis: voller Vektor -2*Omega x v im Schützen-Frame.
       Omega_y = Omega*sin(phi)          (vertikal)
       Omega_x = Omega*cos(phi)*cos(az)  (horizontal, Nord-Anteil längs)
       Omega_z = -Omega*cos(phi)*sin(az)
       Der Vertikalanteil -2(Omega x v)_y = 2*Omega*cos(phi)*v_east ist der
       Eötvös-Term: eigener Schalter, eigenes Feld, keine Doppelzählung. */
    var latRad = latitudeDeg * Math.PI / 180;
    var azRad = azimuthDeg * Math.PI / 180;
    var sinAz = Math.sin(azRad), cosAz = Math.cos(azRad);
    var cosLat = Math.cos(latRad);
    var omX = OMEGA_EARTH * cosLat * cosAz;
    var omY = OMEGA_EARTH * Math.sin(latRad);
    var omZ = -OMEGA_EARTH * cosLat * sinAz;
    var eotCoef = 2 * OMEGA_EARTH * cosLat;
    var twistSign = twistIn > 0 ? 1 : -1;

    var rho = atmo.rho;
    var aSound = atmo.soundSpeed;

    /* ------------------------------ Widerstand: EINE Stelle, eine Wahrheit
       a_drag = -k * v_rel  mit  k = (pi/8)*rho*Cd(M)*|v_rel| / (BC_eff*703.0696) */
    function dragFactor(vrSpeed, mach) {
      var cd = cdLookup(bcForm, mach);
      var bcEff = bc;
      if (flags.transsonic) bcEff *= transonicBcFactor(mach);
      return (Math.PI / 8) * rho * cd * vrSpeed * DRAG_NORM / (bcEff * LBIN2_TO_KG_M2);
    }

    /* Beschleunigungen + Effekt-Anteile. Alle Anteile werden an jeder der
       vier RK4-Stufen neu ausgewertet (echtes RK4, kein eingefrorenes k). */
    function accelerations(vx, vy, vz) {
      var vrx = vx - windX, vry = vy, vrz = vz - windZ;
      var vrSpeed = Math.sqrt(vrx * vrx + vry * vry + vrz * vrz);
      var mach = vrSpeed / aSound;
      var k = dragFactor(vrSpeed, mach);

      var ax = -k * vrx + gx;
      var ay = -k * vry + gy;
      var az = -k * vrz;

      var corZ = 0, eotY = 0;

      if (flags.coriolis) {
        var corX = -2 * omY * vz + 2 * omZ * vy;
        corZ = 2 * omY * vx - 2 * omX * vy;
        ax += corX;
        az += corZ;
      }
      if (flags.eotvos) {
        var vEast = vx * sinAz + vz * cosAz;
        eotY = eotCoef * vEast;
        ay += eotY;
      }

      return { ax: ax, ay: ay, az: az, k: k, corZ: corZ, eotY: eotY };
    }

    /* --------------------------------------------------- RK4-Integration */
    var x = 0, y = 0, z = 0, vx = v0Ms, vy = 0, vz = 0, t = 0;
    var steps = 0;

    /* Effekt-Kanäle: drag-gekoppelte Perturbation, Start aus Ruhe. */
    var corVZ = 0, corDZ = 0;
    var eotVY = 0, eotDY = 0;

    var track = [{ t: 0, x: 0, y: 0, z: 0, vx: v0Ms, vy: 0, vz: 0, corDZ: 0, eotDY: 0 }];
    var endX = Math.max(maxDistanceM, Z);

    while (x < endX && t < MAX_TIME_S && steps < MAX_STEPS) {
      var s1 = accelerations(vx, vy, vz);
      var s2 = accelerations(vx + s1.ax * DT / 2, vy + s1.ay * DT / 2, vz + s1.az * DT / 2);
      var s3 = accelerations(vx + s2.ax * DT / 2, vy + s2.ay * DT / 2, vz + s2.az * DT / 2);
      var s4 = accelerations(vx + s3.ax * DT, vy + s3.ay * DT, vz + s3.az * DT);

      var nvx = vx + DT / 6 * (s1.ax + 2 * s2.ax + 2 * s3.ax + s4.ax);
      var nvy = vy + DT / 6 * (s1.ay + 2 * s2.ay + 2 * s3.ay + s4.ay);
      var nvz = vz + DT / 6 * (s1.az + 2 * s2.az + 2 * s3.az + s4.az);
      var nx = x + vx * DT + DT * DT / 6 * (s1.ax + s2.ax + s3.ax);
      var ny = y + vy * DT + DT * DT / 6 * (s1.ay + s2.ay + s3.ay);
      var nz = z + vz * DT + DT * DT / 6 * (s1.az + s2.az + s3.az);
      var nt = t + DT;

      /* Kanal-ODE delta'' = a_effekt - k*delta' mit denselben Stufen/k-Werten. */
      if (flags.coriolis) {
        var cg1 = s1.corZ - s1.k * corVZ;
        var cv2 = corVZ + DT / 2 * cg1;
        var cg2 = s2.corZ - s2.k * cv2;
        var cv3 = corVZ + DT / 2 * cg2;
        var cg3 = s3.corZ - s3.k * cv3;
        var cv4 = corVZ + DT * cg3;
        var cg4 = s4.corZ - s4.k * cv4;
        corDZ += DT * corVZ + DT * DT / 6 * (cg1 + cg2 + cg3);
        corVZ += DT / 6 * (cg1 + 2 * cg2 + 2 * cg3 + cg4);
      }
      if (flags.eotvos) {
        var eg1 = s1.eotY - s1.k * eotVY;
        var ev2 = eotVY + DT / 2 * eg1;
        var eg2 = s2.eotY - s2.k * ev2;
        var ev3 = eotVY + DT / 2 * eg2;
        var eg3 = s3.eotY - s3.k * ev3;
        var ev4 = eotVY + DT * eg3;
        var eg4 = s4.eotY - s4.k * ev4;
        eotDY += DT * eotVY + DT * DT / 6 * (eg1 + eg2 + eg3);
        eotVY += DT / 6 * (eg1 + 2 * eg2 + 2 * eg3 + eg4);
      }

      track.push({ t: nt, x: nx, y: ny, z: nz, vx: nvx, vy: nvy, vz: nvz,
                   corDZ: corDZ, eotDY: eotDY });

      x = nx; y = ny; z = nz; vx = nvx; vy = nvy; vz = nvz; t = nt;
      steps++;
      if (vx <= MIN_VX) break;
    }

    var reachedM = track[track.length - 1].x;

    /* Abbruch vor maxDistanceM -> Warnung mit Grund und reachedM. */
    if (reachedM < endX - 1e-9) {
      var reason;
      if (t >= MAX_TIME_S) reason = 'Zeitlimit ' + MAX_TIME_S + ' s erreicht';
      else if (steps >= MAX_STEPS) reason = 'Schrittlimit ' + MAX_STEPS + ' erreicht';
      else reason = 'vx <= ' + MIN_VX + ' m/s';
      warnings.push('Trajektorie vor maxDistanceM abgebrochen: reachedM=' +
        reachedM.toFixed(1) + ' m (' + reason +
        '); Samples jenseits von reachedM sind null');
    }

    /* Einschießen jenseits der erreichbaren Bahn ist unmöglich. */
    if (reachedM < Z - 1e-9) {
      return {
        ok: false,
        errors: ['zeroDistanceM=' + Z + ' m nicht erreichbar: Bahn endet bei ' +
          'reachedM=' + reachedM.toFixed(1) + ' m'],
        warnings: warnings,
        reachedM: reachedM
      };
    }

    /* Binäre Interpolation; jenseits der Bahn null (nichts erfinden). */
    function stateAt(d) {
      var n = track.length;
      if (d <= 0) return track[0];
      if (d > track[n - 1].x) return null;
      var lo = 0, hi = n - 1;
      while (hi - lo > 1) {
        var mid = (lo + hi) >> 1;
        if (track[mid].x <= d) lo = mid; else hi = mid;
      }
      var p0 = track[lo], p1 = track[hi];
      var f = (d - p0.x) / (p1.x - p0.x);
      function l(a, b) { return a + (b - a) * f; }
      return {
        t: l(p0.t, p1.t), x: d,
        y: l(p0.y, p1.y), z: l(p0.z, p1.z),
        vx: l(p0.vx, p1.vx), vy: l(p0.vy, p1.vy), vz: l(p0.vz, p1.vz),
        corDZ: l(p0.corDZ, p1.corDZ), eotDY: l(p0.eotDY, p1.eotDY)
      };
    }

    /* Spin Drift: Litz-geschlossene Ablage auf derselben Bahn (M1, Weg A).
       Guard gegen sg=null — der Koeffizient wird nur bei aktivem Magnus
       gebildet, damit kein sinnloser Zwischenwert entsteht. */
    var litzCm = magnusActive ? 100 * IN_TO_M * K_MAGNUS * (sg + 1.2) : 0;
    function driftCmAt(td) {
      if (!magnusActive) return 0;
      return twistSign * litzCm * Math.pow(td, LITZ_EXP);
    }

    var yZero = stateAt(Z).y;
    var sightSlope = (yZero - h) / Z;

    /* Stützstellen: letzte liegt IMMER bei maxDistanceM (auch bei nicht-teilendem stepM). */
    var distances = [];
    var nSteps = Math.floor(maxDistanceM / stepM + 1e-9);
    for (var iD = 0; iD <= nSteps; iD++) distances.push(iD * stepM);
    if (distances[distances.length - 1] < maxDistanceM - 1e-9) distances.push(maxDistanceM);

    var samples = [];
    for (var iS = 0; iS < distances.length; iS++) {
      var d = distances[iS];
      var s = stateAt(d);
      if (s === null) {
        samples.push({
          distance: d, v: null, time: null, dropCm: null, windageCm: null,
          mach: null, coriolisCm: null, eotvosCm: null,
          spinDriftCm: null, magnusCm: null
        });
        continue;
      }
      var speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz);
      var driftCm = driftCmAt(s.t);
      samples.push({
        distance: d,
        v: speed,
        time: s.t,
        dropCm: (h + sightSlope * d - s.y) * 100,
        windageCm: s.z * 100 + driftCm,
        mach: speed / aSound,
        coriolisCm: s.corDZ * 100,
        eotvosCm: s.eotDY * 100,
        spinDriftCm: driftCm,
        magnusCm: driftCm
      });
    }

    return {
      ok: true,
      samples: samples,
      zeroAngleMoa: 0,          // per Konstruktion der LOS-Konvention
      sg: sg,
      atmo: { rho: atmo.rho, soundSpeed: atmo.soundSpeed, pressure: atmo.pressure },
      reachedM: reachedM,
      warnings: warnings
    };
  }

  return {
    solve4DOF: solve4DOF,
    computeAtmosphere: computeAtmosphere,
    transonicBcFactor: transonicBcFactor,
    millerStability: millerStability,
    constants: {
      DRAG_NORM: DRAG_NORM,
      K_MAGNUS: K_MAGNUS,
      LITZ_EXP: LITZ_EXP,
      OMEGA_EARTH: OMEGA_EARTH,
      G0: G0,
      LBIN2_TO_KG_M2: LBIN2_TO_KG_M2,
      MAX_TIME_S: MAX_TIME_S,
      MAX_STEPS: MAX_STEPS,
      DT: DT,
      TRANSONIC_MACH_LO: TRANSONIC_MACH_LO,
      TRANSONIC_MACH_HI: TRANSONIC_MACH_HI,
      TRANSONIC_BC_DEPTH: TRANSONIC_BC_DEPTH
    },
    version: '2.1.0'
  };
}));