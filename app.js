/* ============================================================================
 * app.js — Anwendungslogik der Ballistik-PWA (v2.1.0)
 * ----------------------------------------------------------------------------
 * Vanilla JS, kein Framework. Kommentare Deutsch, Variablen Englisch.
 *
 * PHYSIK: einzige Quelle ist ballistics-4dof.js (solve4DOF, v2.1.0).
 * ballistics.js liefert nur Einheiten-Umrechnung, Zahlen-Saeuberung,
 * Dichtehoehe und seinen Selbsttest. Kein Adapter, keine zweite Bahnrechnung.
 *
 * VORZEICHEN-KONVENTION (durchgaengig, wie die Engine):
 *   dropCm      positiv = Treffpunkt UNTER der Visierlinie (tief)
 *   windageCm   positiv = rechts
 *   coriolisCm  positiv = rechts (Nordhalbkugel)
 *   eotvosCm    Klick-relevanter Versatz (siehe Hinweis unten)
 *   spinDriftCm positiv = rechts bei Rechtsdrall
 *   elevMil/elevMoa/clicks positiv = Turm HOCH
 *
 * EOEVOES-HINWEIS: der Engine-Kanal ist die rohe Bahnablenkung delta_y(d).
 * Der Klick-relevante Versatz ist -(delta_y(d) - delta_y(Z)*d/Z), weil die
 * Visierlinie auf die verschobene Bahn neu eingerichtet wird. Diese Datei
 * rechnet den korrigierten Wert, nicht den rohen Kanal.
 *
 * MAGNUS === SPIN DRIFT: ein Phaenomen, eine Spalte, eine Chart-Linie.
 *
 * window.SniperData: berechnete Zeilen + Setup fuer die UX-Module
 * (ux-windage.js, ux-advanced.js, ux-reticle.js). Eine Wahrheit, kein DOM-Parsing.
 *
 * Keine Munitionsdaten hier: ammo-db-long.js / ammo-db-short.js.
 * Basis-DB bleibt unveraendert; Nutzer-Overrides liegen in LocalStorage.
 * Fehlende Werte sind null und werden als Strich angezeigt, niemals als 0.
 * ==========================================================================*/
(function () {
  'use strict';

  var B = window.Ballistics;          // Einheiten, Helfer, selfTest
  var B4 = window.Ballistics4DOF;     // Physik (einzige Bahnquelle)
  var STORAGE_VERSION = 3;
  var APP_ID = 'sniper-ballistik';

  var GRAIN_TO_KG = 0.00006479891;
  var RAD_TO_MOA = (180 * 60) / Math.PI;

  /* --------------------------------------------------------------------------
   * i18n — key: [de, en]
   * ------------------------------------------------------------------------*/
  var I18N = {
    appTitle: ['Sniper Ballistik', 'Sniper Ballistics'],
    tagline: ['Offline-Flugbahnrechner · 4DOF', 'Offline trajectory calculator · 4DOF'],
    navCalc: ['Rechner', 'Calculator'], navTraining: ['Schulung', 'Training'], navProfiles: ['Profile', 'Profiles'],
    navLog: ['Logbuch', 'Logbook'], navSettings: ['Einstellungen', 'Settings'],
    lexicon: ['Lexikon', 'Lexicon'], theme: ['Design', 'Theme'],
    dark: ['Dunkel', 'Dark'], light: ['Hell', 'Light'],
    language: ['Sprache', 'Language'], units: ['Einheiten', 'Units'],
    metric: ['Metrisch', 'Metric'], imperial: ['Imperial', 'Imperial'],
    view: ['Ansicht', 'View'], viewFull: ['PC / Tablet', 'PC / Tablet'],
    viewCompact: ['Smartphone kompakt', 'Phone compact'],
    tabLong: ['Langwaffen', 'Long guns'], tabShort: ['Kurzwaffen', 'Handguns'],
    caliber: ['Kaliber', 'Caliber'], loading: ['Laborierung', 'Load'],
    genericBadge: ['Generisch / nur Referenz', 'Generic / reference only'],
    compare: ['Vergleichsmodus', 'Compare mode'], compareWith: ['Vergleich mit', 'Compare with'],
    weaponType: ['Waffentyp', 'Weapon type'],
    env: ['Umgebung & Wetter', 'Environment & weather'],
    temperature: ['Temperatur (°C)', 'Temperature (°C)'],
    pressure: ['Luftdruck (hPa)', 'Pressure (hPa)'],
    humidity: ['Luftfeuchte (%)', 'Humidity (%)'],
    altitude: ['Höhe ü. NN (m)', 'Altitude ASL (m)'],
    windSpeed: ['Windgeschwindigkeit', 'Wind speed'],
    windDir: ['Windrichtung (° relativ)', 'Wind direction (° relative)'],
    windDirHint: ['0 = Gegenwind, 90 = von rechts, 180 = Rückenwind, 270 = von links', '0 = headwind, 90 = from right, 180 = tailwind, 270 = from left'],
    latitude: ['Breitengrad (°)', 'Latitude (°)'],
    azimuth: ['Schussrichtung / Azimut (°)', 'Shot direction / azimuth (°)'],
    shotAngle: ['Schusswinkel bergauf/-ab (°)', 'Shot angle up/down (°)'],
    shotAngleHint: ['Wird direkt in der Flugbahn integriert (keine Rifleman-Näherung). Distanzen sind Schrägdistanzen.', 'Integrated directly into the trajectory (no rifleman approximation). Distances are slant ranges.'],
    coriolis: ['Coriolis', 'Coriolis'], eotvos: ['Eötvös', 'Eötvös'],
    spinDrift: ['Spin Drift / Magnus', 'Spin drift / Magnus'],
    transsonic: ['Transsonik-Delle (Mach 0.8–1.2)', 'Transonic dip (Mach 0.8–1.2)'],
    shotSetup: ['Schuss-Setup', 'Shot setup'],
    zero: ['Zero-Entfernung', 'Zero distance'],
    sightHeight: ['Visierhöhe über Lauf (cm)', 'Sight height over bore (cm)'],
    clickUnit: ['Klickwert', 'Click value'], dragModel: ['Drag-Modell', 'Drag model'],
    extendedRange: ['Berechnung bis 1000 m', 'Compute up to 1000 m'],
    show25: ['25-m-Zeile aus refExtra', '25 m row from refExtra'],
    showEffects: ['Effekt-Spalten anzeigen', 'Show effect columns'],
    results: ['Ergebnisse', 'Results'],
    computedTable: ['Berechnet (4DOF-Engine)', 'Computed (4DOF engine)'],
    refTable: ['Hersteller-Referenz (DB)', 'Manufacturer reference (DB)'],
    distance: ['Distanz', 'Distance'], velocity: ['Geschwindigkeit', 'Velocity'],
    energy: ['Energie', 'Energy'], drop: ['Treffpunkt (+ = tief)', 'Impact (+ = low)'],
    time: ['Flugzeit', 'Time'], drift: ['Abdrift (+ = rechts)', 'Drift (+ = right)'],
    clicks: ['Klicks hoch', 'Clicks up'],
    coriolisCol: ['Coriolis', 'Coriolis'], eotvosCol: ['Eötvös', 'Eötvös'],
    spinCol: ['Spin Drift', 'Spin drift'],
    refOnlyNotice: ['Kein BC angegeben — nur Referenzwerte, keine Berechnung.', 'No BC given — reference values only, no computation.'],
    noV0Notice: ['Kein Mündungswert, keine Berechnung möglich.', 'No muzzle velocity, computation not possible.'],
    noLengthNotice: ['Geschosslänge fehlt — Sg und Spin Drift sind deaktiviert. Im Profil oder im Laborierungs-Editor eintragen.', 'Bullet length missing — Sg and spin drift are disabled. Enter it in the profile or load editor.'],
    sgRangeNotice: ['Sg liegt außerhalb des validierten Bereichs der Litz-Näherung (1.3–4). Für Kurzwaffen Spin Drift abschalten — der Wert ist sonst deutlich zu groß.', 'Sg is outside the validated range of the Litz approximation (1.3–4). Disable spin drift for handguns — the value is otherwise far too large.'],
    unverified: ['Unverifiziert', 'Unverified'], verified: ['Verifiziert', 'Verified'],
    overrideActive: ['Override aktiv', 'Override active'],
    editLoading: ['Laborierung editieren', 'Edit load'],
    resetOverride: ['Override löschen', 'Reset override'],
    saveOverride: ['Override speichern', 'Save override'],
    overrideSaved: ['Override gespeichert. Basis-DB bleibt unverändert.', 'Override saved. Base DB untouched.'],
    overrideReset: ['Override gelöscht.', 'Override deleted.'],
    loadingEditor: ['Laborierungs-Editor', 'Load editor'],
    editorHint: ['Leere Felder werden als null gespeichert und als Strich angezeigt.', 'Empty fields are stored as null and shown as a dash.'],
    weight: ['Geschossgewicht (gr)', 'Bullet weight (gr)'],
    bulletLength: ['Geschosslänge (mm)', 'Bullet length (mm)'],
    bulletLengthHint: ['Pflicht für Miller-Sg und Spin Drift. Aus Herstellerdatenblatt, z. B. 168gr SMK = 31.5 mm.', 'Required for Miller Sg and spin drift. From manufacturer data, e.g. 168gr SMK = 31.5 mm.'],
    prefillWeight: ['Vorbelegung: Standardgewicht des Kalibers', 'Prefilled with caliber standard weight'],
    bcG1: ['BC G1', 'BC G1'], bcG7: ['BC G7', 'BC G7'], v0: ['V0 (m/s)', 'V0 (m/s)'],
    barrelDb: ['DB-Lauflänge (mm)', 'DB barrel (mm)'],
    refValues: ['Referenzwerte', 'Reference values'],
    dropValues: ['Treffpunkt aus DB (cm)', 'Impact from DB (cm)'],
    zeroOfRef: ['Zero der Treffpunkt-Tabelle', 'Zero of the drop table'],
    sourceNote: ['Quelle', 'Source'],
    profiles: ['Waffenprofile', 'Weapon profiles'], newProfile: ['Neues Profil', 'New profile'],
    profileName: ['Profilname', 'Profile name'],
    barrelIn: ['Lauflänge (Zoll)', 'Barrel length (inch)'],
    barrelMmHint: ['Intern in mm: ', 'Internally in mm: '],
    twist: ['Drall (Zoll/Umdrehung, negativ = links)', 'Twist (inch/turn, negative = left)'],
    applyProfile: ['Anwenden', 'Apply'], saveProfile: ['Profil speichern', 'Save profile'],
    deleteProfile: ['Profil löschen', 'Delete profile'],
    profileSaved: ['Profil gespeichert.', 'Profile saved.'],
    profileDeleted: ['Profil gelöscht.', 'Profile deleted.'],
    profileApplied: ['Profil angewendet.', 'Profile applied.'],
    activeProfile: ['Aktives Profil', 'Active profile'],
    noProfiles: ['Noch keine Waffenprofile. Lege eines an.', 'No weapon profiles yet. Create one.'],
    undo: ['Rückgängig', 'Undo'], restored: ['Wiederhergestellt.', 'Restored.'],
    logbook: ['Schusslogbuch', 'Shot logbook'], newEntry: ['Neuer Eintrag', 'New entry'],
    date: ['Datum', 'Date'], weapon: ['Waffe', 'Weapon'], ammo: ['Munition', 'Ammunition'],
    groupSize: ['Streukreis', 'Group size'], weather: ['Wetter', 'Weather'], note: ['Notiz', 'Note'],
    saveEntry: ['Eintrag speichern', 'Save entry'],
    entrySaved: ['Eintrag gespeichert.', 'Entry saved.'],
    entryDeleted: ['Eintrag gelöscht.', 'Entry deleted.'],
    noEntries: ['Noch keine Einträge.', 'No entries yet.'],
    useWeather: ['Wetter übernehmen', 'Use current weather'],
    fetchWeather: ['Wetter holen', 'Fetch weather'],
    weatherLoaded: ['Wetter geladen und übernommen.', 'Weather loaded and applied.'],
    weatherError: ['Wetter nicht verfügbar. Manuelle Eingabe nutzen.', 'Weather unavailable. Use manual input.'],
    weatherAt: ['Wetter von', 'Weather from'], gps: ['GPS', 'GPS'],
    gpsOk: ['Position übernommen.', 'Position applied.'],
    gpsError: ['GPS nicht verfügbar. Stadt aus der Liste wählen.', 'GPS unavailable. Pick a city.'],
    chooseCity: ['— Stadt wählen —', '— Pick a city —'],
    sensorSnapshot: ['Kompass-Snapshot', 'Compass snapshot'],
    sensorRunning: ['Messe…', 'Measuring…'],
    sensorNone: ['Kein Kompass-Sensor verfügbar.', 'No compass sensor available.'],
    sensorPermission: ['Sensor-Zugriff verweigert.', 'Sensor permission denied.'],
    sensorSpread: ['Streuung', 'Spread'], sensorHeading: ['Mittelwert', 'Circular mean'],
    applyAzimuth: ['Als Azimut übernehmen', 'Apply as azimuth'],
    settings: ['Einstellungen', 'Settings'],
    dbVersions: ['Datenbank-Versionen', 'Database versions'],
    dbLong: ['DB Lang', 'DB long'], dbShort: ['DB Kurz', 'DB short'],
    stubWarning: ['Stub-DB aktiv — echte DB-Dateien einspielen und Cache-Version erhöhen.', 'Stub DB active — deploy real DB files and bump cache version.'],
    selfTest: ['Physik-Selbsttest', 'Physics self-test'],
    testPassed: ['Bestanden', 'Passed'], testFailed: ['Fehlgeschlagen', 'Failed'],
    engineInfo: ['Engine', 'Engine'],
    dataManagement: ['Daten: Export / Import', 'Data: export / import'],
    exportProfiles: ['Profile exportieren', 'Export profiles'],
    exportOverrides: ['Overrides exportieren', 'Export overrides'],
    exportLogbook: ['Logbuch exportieren', 'Export logbook'],
    exportAll: ['Alles exportieren', 'Export everything'],
    importData: ['JSON importieren', 'Import JSON'],
    importOk: ['Import erfolgreich.', 'Import successful.'],
    importError: ['Import fehlgeschlagen: ungültiges Format.', 'Import failed: invalid format.'],
    resetAll: ['Alle lokalen Daten löschen', 'Delete all local data'],
    resetConfirm: ['Wirklich alle Profile, Overrides, Logbuch und Einstellungen löschen?', 'Really delete all local data?'],
    resetDone: ['Lokale Daten gelöscht.', 'Local data deleted.'],
    disclaimer: ['DB-Werte sind Herstellerangaben und Richtwerte. Alle berechneten Werte sind Näherungen. Verifiziere mit echten Schussdaten.', 'DB values are manufacturer data and approximations. All computed values are approximations. Verify with real shot data.'],
    dbError: ['ammo-db-long.js oder ammo-db-short.js nicht gefunden oder falsches Format.', 'ammo-db-long.js or ammo-db-short.js not found or wrong format.'],
    engineError: ['ballistics-4dof.js nicht geladen. Prüfe die Skript-Reihenfolge in index.html.', 'ballistics-4dof.js not loaded. Check script order in index.html.'],
    miller: ['Miller-Sg', 'Miller Sg'],
    stabil: ['stabil', 'stable'], grenzwertig: ['grenzwertig', 'marginal'], instabil: ['instabil', 'unstable'],
    densityAlt: ['Dichtehöhe', 'Density altitude'], airDensity: ['Luftdichte', 'Air density'],
    soundSpeed: ['Schallgeschwindigkeit', 'Speed of sound'],
    transsonicAt: ['Transsonisch ab', 'Transsonic from'], subsonicAt: ['Unterschall ab', 'Subsonic from'],
    reached: ['Bahn endet bei', 'Trajectory ends at'],
    close: ['Schließen', 'Close'], cancel: ['Abbrechen', 'Cancel'],
    save: ['Speichern', 'Save'], delete: ['Löschen', 'Delete'],
    edit: ['Editieren', 'Edit'], noDb: ['Keine gültige DB geladen.', 'No valid DB loaded.'],
    g7Fallback: ['Drag-Modell automatisch gewechselt, weil der gewählte BC fehlt.', 'Drag model switched automatically because the selected BC is missing.'],
    refZeroUnknown: ['Zero unbekannt', 'Zero unknown'], windFrom: ['Wind von', 'Wind from'],
    exportDone: ['Export erstellt.', 'Export created.'],
    seedNote: ['Erstinitialisierung: Beispiel-Einträge angelegt.', 'First run: example entries created.'],
    sgLowNotice: ['Geschoss möglicherweise instabil bei diesem Drall (Sg < 1.3).', 'Bullet may be unstable with this twist (Sg < 1.3).'],
    dropReference: ['Drop Referenz', 'Drop reference'],
    barrelDeltaCol: ['Δ Lauf', 'Δ barrel'],
    twistDir: ['Drallrichtung R/L', 'Twist direction R/L'],
    twistRight: ['R (rechts)', 'R (right)'], twistLeft: ['L (links)', 'L (left)'],
    copyAndEdit: ['Kopieren & Editieren', 'Copy & edit'],
    customName: ['Name der eigenen Laborierung', 'Name of the custom load'],
    customSaved: ['Eigene Laborierung gespeichert.', 'Custom load saved.'],
    ownPrefix: ['Eigene: ', 'Custom: '],
    bcEstimate: ['BC aus Messwerten schätzen', 'Estimate BC from measurements'],
    bcFromMeasurements: ['(aus Messwerten)', '(from measurements)'],
    bcEstimateFailed: ['BC-Schätzung fehlgeschlagen.', 'BC estimation failed.'],
    bcEstimateUnavailable: ['BC-Schätzung nicht verfügbar (Modul fehlt).', 'BC estimation unavailable (module missing).'],
    measVelocities: ['Messwerte (optional)', 'Measurements (optional)'],
    v100: ['v100 (m/s) Messwert', 'v100 (m/s) measured'],
    v200: ['v200 (m/s) Messwert', 'v200 (m/s) measured'],
    v300: ['v300 (m/s) Messwert', 'v300 (m/s) measured'],
    navHome: ['Start', 'Home'],
    changeWeaponAmmo: ['Waffe & Patrone ändern', 'Change rifle & ammo'],
    heroDistance: ['Distanz', 'Distance'],
    heroElevation: ['Turm Höhe', 'Elevation'],
    heroWindage: ['Turm Seite', 'Windage'],
    heroDrop: ['Bullet Drop', 'Bullet drop'],
    heroDrift: ['Drift', 'Drift'],
    heroUp: ['HOCH', 'UP'],
    heroLeft: ['LINKS', 'LEFT'],
    heroRight: ['RECHTS', 'RIGHT']
  };

  function t(key) {
    var row = I18N[key];
    if (!row) return key;
    return row[state.lang === 'en' ? 1 : 0];
  }

  /* --------------------------------------------------------------------------
   * Lexikon
   * ------------------------------------------------------------------------*/
  var LEXICON = {
    bc: {
      title: ['Ballistischer Koeffizient (BC)', 'Ballistic coefficient (BC)'],
      body: ['Der BC beschreibt, wie gut ein Geschoss den Luftwiderstand überwindet. Höherer BC = weniger Geschwindigkeitsverlust. G1 bezieht sich auf ein flachbodiges Standardgeschoss, G7 auf ein Boat-Tail. G7 passt für moderne Langgeschosse meist besser; ein G1-BC ist streng genommen geschwindigkeitsabhängig. Die Engine nutzt die echten BRL/JBM-Cd-Tabellen ohne Skalierung (DRAG_NORM = 1.0). Liegt nur ein G7-BC vor, wechselt die App automatisch auf G7.',
             'The BC describes how well a bullet overcomes drag. Higher BC = less velocity loss. G1 references a flat-base standard projectile, G7 a boat-tail. G7 usually fits modern long bullets better; a G1 BC is strictly velocity-dependent. The engine uses the true BRL/JBM Cd tables without scaling (DRAG_NORM = 1.0). If only a G7 BC is available, the app switches to G7 automatically.'],
      wiki: ['https://de.wikipedia.org/wiki/Ballistischer_Koeffizient', 'https://en.wikipedia.org/wiki/Ballistic_coefficient']
    },
    coriolis: {
      title: ['Coriolis-Effekt', 'Coriolis effect'],
      body: ['Durch die Erdrotation erfährt ein Geschoss eine scheinbare Ablenkung: auf der Nordhalbkugel nach rechts, auf der Südhalbkugel nach links. Die Engine integriert den vollen Vektor −2Ω×v inklusive der horizontalen Erdrotationskomponente. Der Effekt wächst mit Flugzeit und Breitengrad und wird ab etwa 600–800 m relevant.',
             'Earth rotation causes an apparent deflection: right in the northern hemisphere, left in the southern. The engine integrates the full vector −2Ω×v including the horizontal component. The effect grows with time of flight and latitude and matters beyond roughly 600–800 m.'],
      wiki: ['https://de.wikipedia.org/wiki/Corioliskraft', 'https://en.wikipedia.org/wiki/Coriolis_force']
    },
    eotvos: {
      title: ['Eötvös-Effekt', 'Eötvös effect'],
      body: ['Ostschüsse treffen hoch, Westschüsse tief: Die Bewegung relativ zur Erdrotation verändert die effektive Fallbeschleunigung. Der Effekt ist die vertikale Komponente der Coriolis-Beschleunigung und hat einen eigenen Schalter. Achtung: der angezeigte Wert ist bereits um den Zero-Versatz korrigiert, denn die Visierlinie wird auf die verschobene Bahn neu eingerichtet.',
             'Shots east hit high, shots west low: motion relative to Earth rotation changes effective gravity. The effect is the vertical component of Coriolis acceleration and has its own switch. Note: the displayed value is already corrected for the zero shift, because the line of sight is re-established on the shifted trajectory.'],
      wiki: ['https://de.wikipedia.org/wiki/E%C3%B6tv%C3%B6s-Effekt', 'https://en.wikipedia.org/wiki/E%C3%B6tv%C3%B6s_effect']
    },
    spindrift: {
      title: ['Spin Drift / Magnus', 'Spin drift / Magnus'],
      body: ['Ein drallstabilisiertes Geschoss driftet in Drallrichtung (Rechtsdrall → rechts). Näherung nach Litz: Drift in Zoll = 1.25 · (Sg + 1.2) · Flugzeit^1.83. Das ist eine empirische Gesamtablage aus Messungen, keine Kraft — sie wird nach der Integration auf die Bahn gelegt, nicht als Beschleunigung integriert. Ohne Geschosslänge kann Sg nicht berechnet werden und der Wert bleibt null. Die Näherung ist für Sg etwa 1.3–4 validiert; bei kurzen dicken Pistolengeschossen (Sg 8–15) liefert sie deutlich zu große Werte. Magnus und Spin Drift sind in diesem Modell dasselbe Phänomen.',
             'A spin-stabilized bullet drifts toward the twist direction. Litz approximation: drift in inches = 1.25 · (Sg + 1.2) · time^1.83. This is an empirical total deflection from measurements, not a force — applied to the trajectory after integration. Without bullet length Sg cannot be computed and the value stays null. The approximation is validated for Sg roughly 1.3–4; short fat pistol bullets (Sg 8–15) yield far too large values. Magnus and spin drift are the same phenomenon in this model.'],
      wiki: ['https://en.wikipedia.org/wiki/Spin_drift', 'https://en.wikipedia.org/wiki/Spin_drift']
    },
    densityalt: {
      title: ['Dichtehöhe', 'Density altitude'],
      body: ['Die Dichtehöhe ist die ISA-Höhe, bei der die aktuelle Luftdichte herrschen würde. Warme, feuchte Luft und geringer Druck erhöhen sie: das Geschoss verliert langsamer Geschwindigkeit, der Treffpunkt wandert. Die Engine nutzt die tatsächliche Luftdichte aus Temperatur, Druck und Feuchte (ICAO mit Partialdrücken).',
             'Density altitude is the ISA altitude matching current air density. Warm, humid air and low pressure raise it: the bullet loses velocity more slowly and impact shifts. The engine uses actual air density from temperature, pressure and humidity (ICAO with partial pressures).'],
      wiki: ['https://de.wikipedia.org/wiki/Dichteh%C3%B6he', 'https://en.wikipedia.org/wiki/Density_altitude']
    },
    zero: {
      title: ['Zero und Visierlinie', 'Zero and line of sight'],
      body: ['Die Engine integriert eine einzige Bahn mit horizontalem Lauf und legt die Visierlinie geschlossen durch den Punkt auf der Zero-Entfernung: s = (y(Z) − h)/Z, Treffpunkt(d) = h + s·d − y(d). Kein Root-Solver, keine Bisektion. Positiv bedeutet tief. Die Visierhöhe h steht in beiden Termen. Bei Neigung wird die Gravitation im gekippten Frame integriert — die Distanz ist dann die Schrägdistanz entlang der Schussachse.',
             'The engine integrates a single trajectory with a horizontal barrel and defines the line of sight in closed form through the zero distance: s = (y(Z) − h)/Z, impact(d) = h + s·d − y(d). No root solver, no bisection. Positive means low. Sight height h appears in both terms. With inclination, gravity is integrated in the tilted frame — distance is then the slant range along the shot axis.'],
      wiki: ['https://de.wikipedia.org/wiki/Einschie%C3%9Fen', 'https://en.wikipedia.org/wiki/Sighting_in']
    }
  };

  /* --------------------------------------------------------------------------
   * Geo-Fallback
   * ------------------------------------------------------------------------*/
  var CITIES = [
    { n: 'Berlin', c: 'DE', lat: 52.52, lon: 13.405, alt: 34 },
    { n: 'Hamburg', c: 'DE', lat: 53.55, lon: 9.99, alt: 6 },
    { n: 'München', c: 'DE', lat: 48.14, lon: 11.58, alt: 520 },
    { n: 'Köln', c: 'DE', lat: 50.94, lon: 6.96, alt: 53 },
    { n: 'Frankfurt', c: 'DE', lat: 50.11, lon: 8.68, alt: 112 },
    { n: 'Stuttgart', c: 'DE', lat: 48.78, lon: 9.18, alt: 245 },
    { n: 'Dresden', c: 'DE', lat: 51.05, lon: 13.74, alt: 113 },
    { n: 'Hannover', c: 'DE', lat: 52.37, lon: 9.73, alt: 55 },
    { n: 'Nürnberg', c: 'DE', lat: 49.45, lon: 11.08, alt: 302 },
    { n: 'Freiburg', c: 'DE', lat: 47.99, lon: 7.84, alt: 278 },
    { n: 'Wien', c: 'AT', lat: 48.21, lon: 16.37, alt: 171 },
    { n: 'Graz', c: 'AT', lat: 47.07, lon: 15.44, alt: 353 },
    { n: 'Salzburg', c: 'AT', lat: 47.80, lon: 13.04, alt: 424 },
    { n: 'Innsbruck', c: 'AT', lat: 47.27, lon: 11.40, alt: 574 },
    { n: 'Klagenfurt', c: 'AT', lat: 46.62, lon: 14.31, alt: 446 },
    { n: 'Zürich', c: 'CH', lat: 47.38, lon: 8.54, alt: 408 },
    { n: 'Bern', c: 'CH', lat: 46.95, lon: 7.45, alt: 540 },
    { n: 'Basel', c: 'CH', lat: 47.56, lon: 7.59, alt: 260 },
    { n: 'Genf', c: 'CH', lat: 46.20, lon: 6.14, alt: 375 },
    { n: 'Chur', c: 'CH', lat: 46.85, lon: 9.53, alt: 593 },
    { n: 'Warschau', c: 'PL', lat: 52.23, lon: 21.01, alt: 100 },
    { n: 'Krakau', c: 'PL', lat: 50.06, lon: 19.94, alt: 220 },
    { n: 'Breslau', c: 'PL', lat: 51.11, lon: 17.04, alt: 110 },
    { n: 'Posen', c: 'PL', lat: 52.41, lon: 16.92, alt: 70 },
    { n: 'Danzig', c: 'PL', lat: 54.35, lon: 18.65, alt: 15 },
    { n: 'Kiew', c: 'UA', lat: 50.45, lon: 30.52, alt: 170 },
    { n: 'Charkiw', c: 'UA', lat: 49.99, lon: 36.23, alt: 150 },
    { n: 'Odessa', c: 'UA', lat: 46.48, lon: 30.73, alt: 40 },
    { n: 'Lwiw', c: 'UA', lat: 49.84, lon: 24.02, alt: 290 },
    { n: 'Moskau', c: 'RU', lat: 55.75, lon: 37.62, alt: 150 },
    { n: 'St. Petersburg', c: 'RU', lat: 59.93, lon: 30.33, alt: 10 },
    { n: 'Jekaterinburg', c: 'RU', lat: 56.84, lon: 60.61, alt: 250 },
    { n: 'New York', c: 'US', lat: 40.71, lon: -74.01, alt: 10 },
    { n: 'Los Angeles', c: 'US', lat: 34.05, lon: -118.24, alt: 93 },
    { n: 'Chicago', c: 'US', lat: 41.88, lon: -87.63, alt: 181 },
    { n: 'Denver', c: 'US', lat: 39.74, lon: -104.99, alt: 1609 },
    { n: 'Seattle', c: 'US', lat: 47.61, lon: -122.33, alt: 40 }
  ];

  /* --------------------------------------------------------------------------
   * LocalStorage mit Version + Migration
   * ------------------------------------------------------------------------*/
  function loadEnvelope(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && 'version' in parsed && 'data' in parsed) {
        return migrateEnvelope(key, parsed);
      }
      return migrateEnvelope(key, { version: 1, data: parsed });
    } catch (e) { return null; }
  }

  function migrateEnvelope(key, env) {
    var v = env.version || 1;
    var data = env.data;
    if (key === APP_ID + '.profiles' && Array.isArray(data)) {
      data = data.map(function (p) {
        var q = Object.assign({}, p);
        if (v < 2 && q.barrelIn == null && q.barrelMm != null) q.barrelIn = q.barrelMm / 25.4;
        if (q.twistIn == null) q.twistIn = null;
        if (q.twistDir !== 'L' && q.twistDir !== 'R') q.twistDir = 'R';
        if (q.sightHeightCm == null) q.sightHeightCm = null;
        if (q.bulletLengthMm == null) q.bulletLengthMm = null;
        return q;
      });
    }
    if (key === APP_ID + '.settings' && data && data.env) {
      if (data.env.enableEotvos == null) data.env.enableEotvos = !!data.env.enableCoriolis;
      if (data.env.enableTranssonic == null) data.env.enableTranssonic = true;
      if (data.env.enableSpinDrift == null) data.env.enableSpinDrift = false;
      if (data.showEffects == null) data.showEffects = false;
    }
    return { version: STORAGE_VERSION, data: data };
  }

  function saveEnvelope(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify({ version: STORAGE_VERSION, data: data }));
    } catch (e) { /* Speicher voll/gesperrt: App laeuft weiter, nur ohne Persistenz. */ }
  }

  /* --------------------------------------------------------------------------
   * Zustand
   * ------------------------------------------------------------------------*/
  var state = {
    lang: 'de', units: 'metric', theme: 'dark', view: 'auto', section: 'home',
    weaponType: 'long',
    sel: { long: { caliber: null, name: null }, short: { caliber: null, name: null } },
    compareOn: false, cmp: { type: 'long', caliber: null, name: null },
    env: {
      tempC: 15, pressureHpa: 1013.25, humidityPct: 50, altitudeM: null,
      windSpeedMs: 0, windUnit: 'ms', windAngleDeg: 0,
      latitudeDeg: null, azimuthDeg: 0, shotAngleDeg: 0,
      enableCoriolis: false, enableEotvos: false,
      enableSpinDrift: false, enableTranssonic: true,
      locationName: null, lon: null
    },
    shot: { zeroM: null, sightHeightCm: null, clickUnit: 'mil01', dragModel: 'G1', extended: false, show25: false, homeDistM: 500 },
    showEffects: false,
    profiles: [], activeProfileId: null, overrides: {}, customAmmo: {}, logbook: [],
    lastWeather: null, sensor: null, sensorRunning: false,
    selfTest: null, test4: null, dbOk: false, dbIssues: []
  };

  var saveTimer = null;
  function persistSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveEnvelope(APP_ID + '.settings', {
        lang: state.lang, units: state.units, theme: state.theme, view: state.view,
        weaponType: state.weaponType, sel: state.sel, compareOn: state.compareOn, cmp: state.cmp,
        env: state.env, shot: state.shot, activeProfileId: state.activeProfileId,
        showEffects: state.showEffects
      });
    }, 250);
  }

  function restoreState() {
    var s = loadEnvelope(APP_ID + '.settings');
    if (s && s.data) {
      var d = s.data;
      ['lang', 'units', 'theme', 'view', 'weaponType', 'compareOn', 'activeProfileId', 'showEffects']
        .forEach(function (k) { if (d[k] != null) state[k] = d[k]; });
      if (d.sel) state.sel = Object.assign(state.sel, d.sel);
      if (d.cmp) state.cmp = Object.assign(state.cmp, d.cmp);
      if (d.env) state.env = Object.assign(state.env, d.env);
      if (d.shot) state.shot = Object.assign(state.shot, d.shot);
      /* Migration: Startbildschirm-Distanz (wird als Teil von shot mitpersistiert). */
      if (state.shot.homeDistM == null) state.shot.homeDistM = 500;
    }
    var p = loadEnvelope(APP_ID + '.profiles');
    state.profiles = p && Array.isArray(p.data) ? p.data : [];
    var o = loadEnvelope(APP_ID + '.overrides');
    state.overrides = o && o.data && typeof o.data === 'object' ? o.data : {};
    var ca = loadEnvelope(APP_ID + '.customAmmo');
    state.customAmmo = ca && ca.data && typeof ca.data === 'object' ? ca.data : {};
    (state.profiles || []).forEach(function (p) { if (p.twistDir !== 'L' && p.twistDir !== 'R') p.twistDir = 'R'; });
    var l = loadEnvelope(APP_ID + '.logbook');
    state.logbook = l && Array.isArray(l.data) ? l.data : [];
    if (!l) seedLogbook();
    if (state.view === 'auto') {
      state.view = window.matchMedia && window.matchMedia('(max-width: 760px)').matches ? 'compact' : 'full';
    }
  }

  function seedLogbook() {
    state.logbook = [
      { id: uid(), date: '2026-11-21', weapon: '.308 Win, 24" Lauf', ammo: '168gr Match', distanceM: 100, groupCm: 2.4, weather: '8 °C, 1016 hPa, Wind 2 m/s von links', note: 'Zero kontrolliert, 5 Schuss liegend aufgelegt.' },
      { id: uid(), date: '2026-11-14', weapon: '.308 Win, 24" Lauf', ammo: '168gr Match', distanceM: 200, groupCm: 3.8, weather: '11 °C, 1012 hPa, windstill', note: 'Gruppe sitzt 1 cm tief, Optik 2 Klicks hoch.' }
    ];
    saveEnvelope(APP_ID + '.logbook', state.logbook);
  }

  function uid() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }

  /* --------------------------------------------------------------------------
   * DB-Validierung und Zugriff
   * ------------------------------------------------------------------------*/
  function validateDatabases() {
    var issues = [];
    function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
    if (!isObj(window.AMMO_DB_LONG)) issues.push('AMMO_DB_LONG');
    if (!isObj(window.AMMO_DB_SHORT)) issues.push('AMMO_DB_SHORT');
    if (!isObj(window.CALIBER_META_LONG)) issues.push('CALIBER_META_LONG');
    if (!isObj(window.CALIBER_META_SHORT)) issues.push('CALIBER_META_SHORT');
    if (typeof window.AMMO_DB_VERSION_LONG !== 'string') issues.push('AMMO_DB_VERSION_LONG');
    if (typeof window.AMMO_DB_VERSION_SHORT !== 'string') issues.push('AMMO_DB_VERSION_SHORT');
    if (issues.length === 0) {
      [['long', window.AMMO_DB_LONG], ['short', window.AMMO_DB_SHORT]].forEach(function (pair) {
        Object.keys(pair[1]).forEach(function (cal) {
          var arr = pair[1][cal];
          if (!Array.isArray(arr)) { issues.push(pair[0] + ':' + cal); return; }
          arr.forEach(function (e) {
            if (!e || typeof e.n !== 'string' || !e.ref || !Array.isArray(e.ref.distances)) {
              issues.push(pair[0] + ':' + cal + ':ref');
            }
          });
        });
      });
    }
    state.dbOk = issues.length === 0;
    state.dbIssues = issues;
  }

  function dbOf(type) { return type === 'short' ? window.AMMO_DB_SHORT : window.AMMO_DB_LONG; }
  function metaOf(type) { return type === 'short' ? window.CALIBER_META_SHORT : window.CALIBER_META_LONG; }
  function calibersOf(type) { return state.dbOk ? Object.keys(dbOf(type) || {}) : []; }
  function overrideKey(type, caliber, name) { return type + '::' + caliber + '::' + name; }

  function applyOverrideFields(merged, ov) {
    if (!ov || !ov.fields) return;
    ['bcG1', 'bcG7', 'v0', 'barrelMm', 'g', 'bulletLengthMm'].forEach(function (k) {
      if (k in ov.fields) merged[k] = ov.fields[k];
    });
    if (ov.refV && merged.ref && Array.isArray(merged.ref.v)) {
      ov.refV.forEach(function (v, idx) { if (idx < merged.ref.v.length) merged.ref.v[idx] = v; });
    }
    if (ov.refE && merged.ref && Array.isArray(merged.ref.e)) {
      ov.refE.forEach(function (v, idx) { if (idx < merged.ref.e.length) merged.ref.e[idx] = v; });
    }
    if (ov.drop && merged.dropCm && Array.isArray(merged.dropCm.values)) {
      ov.drop.forEach(function (v, idx) { if (idx < merged.dropCm.values.length) merged.dropCm.values[idx] = v; });
    }
  }

  function loadingsOf(type, caliber) {
    if (!state.dbOk) return [];
    var base = (dbOf(type) || {})[caliber];
    if (!Array.isArray(base)) return [];
    var list = base.map(function (e, i) {
      var merged = JSON.parse(JSON.stringify(e));
      var ov = state.overrides[overrideKey(type, caliber, e.n)];
      var overridden = !!(ov && ov.fields);
      if (overridden) applyOverrideFields(merged, ov);
      return { entry: merged, overridden: overridden, baseIndex: i };
    });
    /* Eigene Laborierungen (customAmmo-Envelope, Key wie overrideKey) zur DB-Liste mergen. */
    Object.keys(state.customAmmo || {}).forEach(function (key) {
      var parts = key.split('::');
      if (parts.length < 3 || parts[0] !== type || parts[1] !== caliber) return;
      var cName = parts.slice(2).join('::');
      var stored = state.customAmmo[key];
      if (!stored || typeof stored !== 'object') return;
      var merged = JSON.parse(JSON.stringify(stored));
      if (!merged.n) merged.n = cName;
      merged.custom = true;
      var ov = state.overrides[overrideKey(type, caliber, merged.n)];
      var overridden = !!(ov && ov.fields);
      if (overridden) applyOverrideFields(merged, ov);
      list.push({ entry: merged, overridden: overridden, baseIndex: base.length + list.length, custom: true });
    });
    list.sort(function (a, b) {
      return (a.entry.generic === true ? 0 : 1) - (b.entry.generic === true ? 0 : 1) || a.baseIndex - b.baseIndex;
    });
    return list;
  }

  function resolveSelection(type, selObj) {
    var cals = calibersOf(type);
    if (cals.length === 0) return null;
    var caliber = cals.indexOf(selObj.caliber) >= 0 ? selObj.caliber : cals[0];
    var list = loadingsOf(type, caliber);
    if (list.length === 0) return null;
    var idx = 0;
    for (var i = 0; i < list.length; i++) if (list[i].entry.n === selObj.name) { idx = i; break; }
    selObj.caliber = caliber;
    selObj.name = list[idx].entry.n;
    return { type: type, caliber: caliber, index: idx, entry: list[idx].entry, overridden: list[idx].overridden, list: list };
  }

  function activeProfile() {
    for (var i = 0; i < state.profiles.length; i++) if (state.profiles[i].id === state.activeProfileId) return state.profiles[i];
    return null;
  }

  /* --------------------------------------------------------------------------
   * Formatierung: null/NaN => Strich, niemals 0.
   * ------------------------------------------------------------------------*/
  function fmt(n, dec) {
    if (n === null || n === undefined || typeof n !== 'number' || !isFinite(n)) return '–';
    return n.toFixed(dec == null ? 0 : dec);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isImp() { return state.units === 'imperial'; }
  function dispDist(m, dec) { return isImp() ? fmt(B.convert.mToYd(m), dec == null ? 0 : dec) : fmt(m, dec == null ? 0 : dec); }
  function distUnit() { return isImp() ? 'yd' : 'm'; }
  function dispVel(ms, dec) { return isImp() ? fmt(B.convert.msToFps(ms), dec == null ? 0 : dec) : fmt(ms, dec == null ? 0 : dec); }
  function velUnit() { return isImp() ? 'fps' : 'm/s'; }
  function dispEn(j, dec) { return isImp() ? fmt(B.convert.jToFtLb(j), dec == null ? 0 : dec) : fmt(j, dec == null ? 0 : dec); }
  function enUnit() { return isImp() ? 'ft·lb' : 'J'; }
  function dispLen(cm, dec) { return isImp() ? fmt(B.convert.cmToIn(cm), dec == null ? 1 : dec) : fmt(cm, dec == null ? 1 : dec); }
  function lenUnit() { return isImp() ? 'in' : 'cm'; }
  function num(v) { return B.toNum(v); }
  function inputValue(v) { return v === null || v === undefined ? '' : String(v); }

  /* --------------------------------------------------------------------------
   * BERECHNUNG — einzige Stelle, die die Physik aufruft.
   * solve4DOF liefert die Bahn; Energie, Winkel und Klicks sind UI-Logik.
   * ------------------------------------------------------------------------*/
  function defaultZero(type) { return type === 'short' ? 25 : 100; }
  function defaultSight(type) { return type === 'short' ? 2.5 : 4; }

  /* Lauflaengen-Korrektur der Mündungsgeschwindigkeit (Punkt 4.1):
   * schnelle Pulver/Kaliber ~0.8 m/s pro mm Lauflaengen-Differenz, sonst 0.4.
   * Geklemmt auf ±50 m/s. Ohne Profil-Lauflaenge oder ohne v0 unveraendert. */
  function barrelCorrectedV0(entryV0, barrelRefMm, profileBarrelMm, caliber) {
    if (entryV0 == null || profileBarrelMm == null) return entryV0;
    var faktor = /223|6\.5|6mm|243|224|6 CM/i.test(String(caliber || '')) ? 0.8 : 0.4;
    var delta = Math.max(-50, Math.min(50, (profileBarrelMm - barrelRefMm) * faktor));
    return entryV0 + delta;
  }

  function calcFor(sel) {
    if (!sel) return null;
    var e = sel.entry;
    var meta = (metaOf(sel.type) || {})[sel.caliber] || {};
    var profile = activeProfile();
    var out = {
      sel: sel,
      refOnly: e.generic === true || (e.bcG1 == null && e.bcG7 == null),
      noV0: e.v0 == null,
      rows: [], res: null, g7Fallback: false, noLength: false, errors: [], warnings: [],
      sg: null, atmo: null, reachedM: null, transsonicM: null, subsonicM: null,
      bcUsed: null, dragModel: 'G1', muzzleEnergyJ: null, zeroM: null, sightHeightCm: null,
      v0Used: null, v0Ref: null, barrelRefMm: null, barrelUserMm: null, barrelDeltaMs: null, refRows: null
    };
    if (out.refOnly || out.noV0) return out;

    var model = state.shot.dragModel;
    var bc = e.bcG1;
    if (model === 'G7') {
      if (e.bcG7 != null) bc = e.bcG7;
      else if (e.bcG1 != null) { model = 'G1'; out.g7Fallback = true; }
    } else if (bc == null && e.bcG7 != null) {
      model = 'G7'; bc = e.bcG7; out.g7Fallback = true;
    }
    var form = model === 'G7' ? 'g7' : 'g1';

    var zeroM = state.shot.zeroM != null ? state.shot.zeroM : defaultZero(sel.type);
    var sightCm = state.shot.sightHeightCm != null ? state.shot.sightHeightCm : defaultSight(sel.type);
    var maxRange = sel.type === 'short' ? 100 : (state.shot.extended ? 1000 : 300);
    var homeDistM = num(state.shot.homeDistM);
    if (homeDistM != null) maxRange = Math.max(maxRange, sel.type === 'short' ? Math.min(homeDistM, 100) : homeDistM);
    var weightGr = num(e.g);
    var diamIn = num(meta.diameterInch);
    var twistRaw = profile && profile.twistIn != null ? num(profile.twistIn) : null;
    var twistIn = twistRaw !== null ? (profile.twistDir === 'L' ? -Math.abs(twistRaw) : Math.abs(twistRaw)) : null;
    var profileBarrelMm = profile && profile.barrelIn != null ? profile.barrelIn * 25.4 : null;
    var barrelRefMm = num(e.barrelMm) != null ? num(e.barrelMm) : 600;
    var v0Ref = num(e.v0);
    var v0Used = barrelCorrectedV0(v0Ref, barrelRefMm, profileBarrelMm, sel.caliber);

    var lengthMm = num(e.bulletLengthMm);
    if (lengthMm === null && profile && profile.bulletLengthMm != null) lengthMm = num(profile.bulletLengthMm);

    var canSg = weightGr !== null && diamIn !== null && twistIn !== null && twistIn !== 0 && lengthMm !== null;
    out.noLength = !canSg;

    /* Druck unberuehrt auf Default (1013.25) + Hoehe gesetzt -> null an die
       Engine = ISA-Standarddruck der Hoehe statt Meereshoehendruck
       (Tiefenpruefung D1b: bei 3000 m sonst ~44 % Dichtefehler). Explizit
       gesetzte Stationsdruesse (z. B. aus Wetterabruf) werden uebernommen. */
    var pressIn = num(state.env.pressureHpa);
    var altIn = num(state.env.altitudeM);
    var inputs = {
      v0Ms: v0Used, bc: bc, bcForm: form,
      weightGr: weightGr !== null ? weightGr : 1,
      diameterIn: diamIn !== null ? diamIn : 0.308,
      twistIn: twistIn !== null && twistIn !== 0 ? twistIn : 10,
      latitudeDeg: num(state.env.latitudeDeg) != null ? num(state.env.latitudeDeg) : 0,
      azimuthDeg: num(state.env.azimuthDeg) || 0,
      inclDeg: num(state.env.shotAngleDeg) || 0,
      tempC: num(state.env.tempC) != null ? num(state.env.tempC) : 15,
      pressureHpa: (pressIn != null && !(altIn != null && pressIn === 1013.25)) ? pressIn : null,
      humidity: num(state.env.humidityPct) != null ? num(state.env.humidityPct) / 100 : 0.5,
      altitudeM: num(state.env.altitudeM) != null ? num(state.env.altitudeM) : 0,
      windSpeedMs: num(state.env.windSpeedMs) || 0,
      windDirDeg: num(state.env.windAngleDeg) || 0,
      zeroDistanceM: zeroM,
      sightHeightIn: sightCm / 2.54,
      stepM: 50, maxDistanceM: Math.max(maxRange, zeroM),
      transsonic: !!state.env.enableTranssonic,
      coriolis: !!state.env.enableCoriolis && num(state.env.latitudeDeg) !== null,
      eotvos: !!state.env.enableEotvos && num(state.env.latitudeDeg) !== null,
      magnus: !!state.env.enableSpinDrift && canSg
    };
    /* Laenge immer mitgeben wenn bekannt (Engine berechnet daraus Sg);
       magnus-Flag oben bleibt profil-abhaengig (canSg) — die Schulung
       aktiviert Magnus isoliert und braucht die Laenge fuer die SG. */
    if (lengthMm !== null) inputs.bulletLengthIn = lengthMm / 25.4;
    /* Vertrag fuer UX-Module (z. B. Schulung): Snapshot der Engine-Inputs
     * an calcOut haengen, damit SniperData.A/B.inputs verfuegbar ist.
     * Flache Kopie vor dem Solve-Aufruf, damit weder solve4DOF noch
     * Konsumenten die lokal an solve4DOF uebergebene Referenz veraendern. */
    out.inputs = Object.assign({}, inputs);

    out.zeroM = zeroM;
    out.sightHeightCm = sightCm;
    out.bcUsed = bc;
    out.dragModel = model;
    out.v0Used = v0Used;
    out.v0Ref = v0Ref;
    out.barrelRefMm = barrelRefMm;
    out.barrelUserMm = profileBarrelMm;
    out.barrelDeltaMs = (v0Used !== null && v0Ref !== null) ? v0Used - v0Ref : null;
    out.muzzleEnergyJ = weightGr !== null ? 0.5 * weightGr * GRAIN_TO_KG * inputs.v0Ms * inputs.v0Ms : null;

    var res;
    try { res = B4.solve4DOF(inputs); }
    catch (err) { out.errors = ['Engine-Ausnahme: ' + err.message]; return out; }

    if (!res || res.ok !== true) {
      out.errors = (res && res.errors) || ['Unbekannter Engine-Fehler'];
      out.warnings = (res && res.warnings) || [];
      return out;
    }
    out.res = res;
    out.sg = res.sg;
    out.atmo = res.atmo;
    out.reachedM = res.reachedM != null ? res.reachedM : null;
    out.warnings = res.warnings || [];

    var prev = null, eotAtZero = null;
    res.samples.forEach(function (s) {
      if (s.mach === null) return;
      if (prev && out.transsonicM === null && prev.mach >= 1.2 && s.mach < 1.2) out.transsonicM = s.distance;
      if (prev && out.subsonicM === null && prev.mach >= 1.0 && s.mach < 1.0) out.subsonicM = s.distance;
      prev = s;
    });
    res.samples.forEach(function (s) {
      if (Math.abs(s.distance - zeroM) < 1e-6) eotAtZero = s.eotvosCm;
    });
    if (eotAtZero === null) eotAtZero = 0;

    var massKg = weightGr !== null ? weightGr * GRAIN_TO_KG : null;
    res.samples.forEach(function (s) {
      if (s.v === null) { out.rows.push({ d: s.distance, unreachable: true }); return; }
      var energyJ = massKg !== null ? 0.5 * massKg * s.v * s.v : null;
      var elevMil = s.distance > 0 ? (s.dropCm / 100 / s.distance) * 1000 : null;
      var elevMoa = s.distance > 0 ? (s.dropCm / 100 / s.distance) * RAD_TO_MOA : null;
      var clicks = null;
      if (s.distance > 0) {
        clicks = state.shot.clickUnit === 'moa25' ? Math.round(elevMoa / 0.25) : Math.round(elevMil / 0.1);
      }
      var eotEffective = s.distance > 0 ? -(s.eotvosCm - eotAtZero * (s.distance / zeroM)) : 0;
      out.rows.push({
        d: s.distance, unreachable: false,
        v: s.v, time: s.time, mach: s.mach,
        dropCm: s.dropCm, windageCm: s.windageCm,
        coriolisCm: s.coriolisCm, eotvosCm: eotEffective,
        spinDriftCm: s.spinDriftCm,
        windOnlyCm: s.windageCm - s.coriolisCm - (s.spinDriftCm || 0),
        energyJ: energyJ, elevMil: elevMil, elevMoa: elevMoa, clicks: clicks
      });
    });

    /* Punkt 5 (Daten für Coder 2): nur bei Lauflaengen-Korrektur eine zweite
     * Bahn mit der DB-Referenz-v0 rechnen und die Drops als refRows ablegen. */
    if (v0Used !== null && v0Ref !== null && v0Used !== v0Ref) {
      try {
        var refInputs = Object.assign({}, inputs, { v0Ms: v0Ref });
        var refRes = B4.solve4DOF(refInputs);
        if (refRes && refRes.ok === true && Array.isArray(refRes.samples)) {
          out.refRows = refRes.samples.map(function (s) { return { d: s.distance, dropCm: s.dropCm }; });
        }
      } catch (err) { out.refRows = null; }
    }
    return out;
  }

  function rowAt(calcOut, d) {
    if (!calcOut) return null;
    for (var i = 0; i < calcOut.rows.length; i++) {
      if (Math.abs(calcOut.rows[i].d - d) < 1e-6) return calcOut.rows[i];
    }
    return null;
  }

  function refMap(entry, includeExtra) {
    var map = {};
    if (entry.ref && Array.isArray(entry.ref.distances)) {
      entry.ref.distances.forEach(function (d, i) {
        map[d] = { v: entry.ref.v && entry.ref.v[i] != null ? entry.ref.v[i] : null,
                   e: entry.ref.e && entry.ref.e[i] != null ? entry.ref.e[i] : null };
      });
    }
    if (includeExtra && entry.refExtra && Array.isArray(entry.refExtra.distances)) {
      entry.refExtra.distances.forEach(function (d, i) {
        map[d] = { v: entry.refExtra.v && entry.refExtra.v[i] != null ? entry.refExtra.v[i] : null,
                   e: entry.refExtra.e && entry.refExtra.e[i] != null ? entry.refExtra.e[i] : null };
      });
    }
    return map;
  }

  function dropMap(entry) {
    var map = {};
    if (entry.dropCm && Array.isArray(entry.dropCm.distances)) {
      entry.dropCm.distances.forEach(function (d, i) {
        map[d] = entry.dropCm.values && entry.dropCm.values[i] != null ? entry.dropCm.values[i] : null;
      });
    }
    return map;
  }

  function diffBadge(calc, ref) {
    if (calc == null || ref == null || !isFinite(calc) || !isFinite(ref) || ref === 0) return '';
    var pct = (calc - ref) / ref * 100;
    var cls = Math.abs(pct) < 5 ? 'diff-ok' : (Math.abs(pct) < 15 ? 'diff-warn' : 'diff-bad');
    return '<span class="diff ' + cls + '">' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%</span>';
  }

  function chip(label, value) {
    return '<span class="chip"><span class="chip-label">' + esc(label) + '</span><span class="chip-value">' + esc(value) + '</span></span>';
  }

  function sgClass(sg) {
    if (sg === null) return null;
    return sg >= 1.5 ? 'stabil' : (sg >= 1.0 ? 'grenzwertig' : 'instabil');
  }

  /* --------------------------------------------------------------------------
   * Ergebniskarte
   * ------------------------------------------------------------------------*/
  function resultCard(calcOut, label) {
    if (!calcOut) return '';
    var sel = calcOut.sel, e = sel.entry;
    var maxRange = sel.type === 'short' ? 100 : (state.shot.extended ? 1000 : 300);
    var homeDistM = num(state.shot.homeDistM);
    if (homeDistM != null) maxRange = Math.max(maxRange, sel.type === 'short' ? Math.min(homeDistM, 100) : homeDistM);
    var refs = refMap(e, sel.type === 'short' && state.shot.show25);
    var drops = dropMap(e);
    var canCalc = calcOut.rows.length > 0 && !calcOut.refOnly && !calcOut.noV0 && calcOut.errors.length === 0;

    var grid = [];
    for (var d = 50; d <= maxRange; d += 50) grid.push(d);
    Object.keys(refs).map(Number).forEach(function (d) { if (d > 0 && d <= maxRange && grid.indexOf(d) < 0) grid.push(d); });
    Object.keys(drops).map(Number).forEach(function (d) { if (d > 0 && d <= maxRange && grid.indexOf(d) < 0) grid.push(d); });
    grid.sort(function (a, b) { return a - b; });

    var badges = '';
    if (e.generic === true) badges += '<span class="badge badge-generic">' + esc(t('genericBadge')) + '</span>';
    badges += e.verified === true
      ? '<span class="badge badge-ok">' + esc(t('verified')) + '</span>'
      : '<span class="badge badge-warn">' + esc(t('unverified')) + '</span>';
    if (sel.overridden) badges += '<span class="badge badge-accent">' + esc(t('overrideActive')) + '</span>';

    var notices = '';
    if (calcOut.noV0) notices += '<div class="notice notice-warn">' + esc(t('noV0Notice')) + '</div>';
    if (calcOut.refOnly) notices += '<div class="notice notice-info">' + esc(t('refOnlyNotice')) + '</div>';
    if (calcOut.g7Fallback) notices += '<div class="notice notice-warn">' + esc(t('g7Fallback')) + '</div>';
    if (calcOut.errors.length) notices += '<div class="notice notice-warn">' + esc(calcOut.errors.join(' · ')) + '</div>';
    if (canCalc && calcOut.noLength && state.env.enableSpinDrift) notices += '<div class="notice notice-info">' + esc(t('noLengthNotice')) + '</div>';
    if (canCalc && calcOut.sg !== null && calcOut.sg > 4 && state.env.enableSpinDrift) {
      notices += '<div class="notice notice-warn">' + esc(t('sgRangeNotice')) + '</div>';
    }
    if (canCalc && calcOut.sg !== null && calcOut.sg < 1.3) {
      notices += '<div class="notice notice-warn">' + esc(t('sgLowNotice')) + '</div>';
    }
    /* Die Engine meldet Sg < 1.3 bereits roh in warnings — hier herausfiltern,
     * damit genau eine (i18n-)Warnung steht und nichts doppelt erscheint. */
    var uiWarnings = (calcOut.warnings || []).filter(function (w) {
      return !/Gyroskopische Stabilitaet kritisch/.test(w);
    });
    if (uiWarnings.length) notices += '<div class="notice notice-muted">' + esc(uiWarnings.join(' · ')) + '</div>';

    var showFx = state.showEffects;
    var clickLabel = state.shot.clickUnit === 'moa25' ? '¼ MOA' : '0.1 MIL';
    var calcRows = '', refRows = '';
    var showRefDrop = !!(calcOut.refRows && calcOut.refRows.length);
    var refDropMap = {};
    if (showRefDrop) calcOut.refRows.forEach(function (rr) { refDropMap[rr.d] = rr.dropCm; });

    grid.forEach(function (d) {
      var r = rowAt(calcOut, d);
      var ref = refs[d] || { v: null, e: null };
      var dropRef = drops[d] != null ? drops[d] : null;
      if (canCalc) {
        var ok = r && !r.unreachable;
        calcRows += '<tr><td class="num">' + dispDist(d) + '</td>' +
          '<td class="num">' + dispVel(ok ? r.v : null) + diffBadge(ok ? r.v : null, ref.v) + '</td>' +
          '<td class="num">' + dispEn(ok ? r.energyJ : null) + diffBadge(ok ? r.energyJ : null, ref.e) + '</td>' +
          '<td class="num strong">' + dispLen(ok ? r.dropCm : null) + '</td>' +
          (showRefDrop
            ? '<td class="num">' + dispLen(d in refDropMap ? refDropMap[d] : null) + '</td>' +
              '<td class="num">' + dispLen(ok && r.dropCm != null && (d in refDropMap) && refDropMap[d] != null ? r.dropCm - refDropMap[d] : null) + '</td>'
            : '') +
          '<td class="num">' + fmt(ok ? r.time : null, 3) + '</td>' +
          '<td class="num">' + dispLen(ok ? r.windageCm : null) + '</td>' +
          (showFx
            ? '<td class="num">' + dispLen(ok ? r.coriolisCm : null) + '</td>' +
              '<td class="num">' + dispLen(ok ? r.eotvosCm : null) + '</td>' +
              '<td class="num">' + dispLen(ok ? r.spinDriftCm : null) + '</td>'
            : '') +
          '<td class="num">' + (ok && r.clicks != null ? r.clicks : '–') +
            '<span class="sub">' + (ok ? fmt(state.shot.clickUnit === 'moa25' ? r.elevMoa : r.elevMil, 2) : '–') +
            (state.shot.clickUnit === 'moa25' ? ' MOA' : ' MIL') + '</span></td></tr>';
      }
      refRows += '<tr><td class="num">' + dispDist(d) + '</td><td class="num">' + dispVel(ref.v) + '</td>' +
        '<td class="num">' + dispEn(ref.e) + '</td><td class="num">' + dispLen(dropRef) + '</td></tr>';
    });

    var fxHead = showFx
      ? '<th>' + esc(t('coriolisCol')) + ' (' + lenUnit() + ')</th>' +
        '<th>' + esc(t('eotvosCol')) + ' (' + lenUnit() + ')</th>' +
        '<th>' + esc(t('spinCol')) + ' (' + lenUnit() + ')</th>'
      : '';

    var computedHtml;
    if (canCalc) {
      computedHtml =
        '<div class="table-block"><h4>' + esc(t('computedTable')) + '</h4>' +
        '<div class="table-scroll"><table class="data-table"><thead><tr>' +
        '<th>' + esc(t('distance')) + ' (' + distUnit() + ')</th>' +
        '<th>' + esc(t('velocity')) + ' (' + velUnit() + ')</th>' +
        '<th>' + esc(t('energy')) + ' (' + enUnit() + ')</th>' +
        '<th>' + esc(t('drop')) + ' (' + lenUnit() + ')</th>' +
        (showRefDrop
          ? '<th>' + esc(t('dropReference')) + ' (' + lenUnit() + ')</th>' +
            '<th>' + esc(t('barrelDeltaCol')) + ' (' + lenUnit() + ')</th>'
          : '') +
        '<th>' + esc(t('time')) + ' (s)</th>' +
        '<th>' + esc(t('drift')) + ' (' + lenUnit() + ')</th>' + fxHead +
        '<th>' + esc(t('clicks')) + ' (' + clickLabel + ')</th></tr></thead><tbody>' +
        '<tr class="muzzle-row"><td class="num">0</td>' +
        '<td class="num">' + dispVel(calcOut.v0Used != null ? calcOut.v0Used : e.v0) + '</td>' +
        '<td class="num">' + dispEn(calcOut.muzzleEnergyJ) + '</td>' +
        '<td class="num">' + dispLen(calcOut.sightHeightCm) + '</td>' +
        (showRefDrop ? '<td class="num">–</td><td class="num">–</td>' : '') +
        '<td class="num">0.000</td><td class="num">' + dispLen(0) + '</td>' +
        (showFx ? '<td class="num">–</td><td class="num">–</td><td class="num">–</td>' : '') +
        '<td class="num">–</td></tr>' +
        calcRows + '</tbody></table></div></div>';
    } else {
      computedHtml = '<div class="table-block"><h4>' + esc(t('computedTable')) + '</h4>' +
        '<div class="notice notice-muted">' + esc(calcOut.noV0 ? t('noV0Notice') : t('refOnlyNotice')) + '</div></div>';
    }

    var refZero = e.dropCm && e.dropCm.zero != null ? dispDist(e.dropCm.zero) + ' ' + distUnit() : t('refZeroUnknown');
    var ref0 = refs[0] || { v: null, e: null };
    var referenceHtml =
      '<div class="table-block"><h4>' + esc(t('refTable')) + '</h4>' +
      '<div class="table-scroll"><table class="data-table"><thead><tr>' +
      '<th>' + esc(t('distance')) + ' (' + distUnit() + ')</th><th>' + esc(t('velocity')) + ' (' + velUnit() + ')</th>' +
      '<th>' + esc(t('energy')) + ' (' + enUnit() + ')</th><th>' + esc(t('drop')) + ' (' + lenUnit() + ')</th>' +
      '</tr></thead><tbody>' +
      '<tr class="muzzle-row"><td class="num">0</td><td class="num">' + dispVel(ref0.v) + '</td>' +
      '<td class="num">' + dispEn(ref0.e) + '</td><td class="num">–</td></tr>' +
      refRows + '</tbody></table></div>' +
      '<p class="hint">' + esc(t('zeroOfRef')) + ': ' + esc(refZero) + '</p></div>';

    var cls = sgClass(calcOut.sg);
    var prof = activeProfile();
    var chips =
      chip('BC ' + calcOut.dragModel, fmt(calcOut.bcUsed, 3)) +
      chip(t('weight'), fmt(e.g, 0) + ' gr') +
      chip('V0', dispVel(calcOut.v0Used != null ? calcOut.v0Used : e.v0) + ' ' + velUnit()) +
      chip(t('bulletLength'), e.bulletLengthMm != null ? fmt(e.bulletLengthMm, 1) + ' mm' :
        (prof && prof.bulletLengthMm != null ? fmt(prof.bulletLengthMm, 1) + ' mm (Profil)' : '–')) +
      chip(t('miller'), calcOut.sg !== null ? fmt(calcOut.sg, 2) + ' · ' + t(cls) : '–') +
      chip(t('zero'), dispDist(calcOut.zeroM) + ' ' + distUnit()) +
      chip(t('barrelDb'), e.barrelMm != null ? fmt(e.barrelMm, 0) + ' mm' : '–') +
      chip('MRD', e.mrd != null ? dispDist(e.mrd) + ' ' + distUnit() : '–') +
      chip('GEE', sel.type === 'short' || e.gee == null ? '–' : dispDist(e.gee) + ' ' + distUnit());

    var atmoHtml = '';
    if (calcOut.atmo) {
      var a = calcOut.atmo;
      atmoHtml = '<div class="atmo-strip">' +
        chip(t('airDensity'), fmt(a.rho, 4) + ' kg/m³') +
        chip(t('densityAlt'), dispDist(B.densityAltitudeM(a.rho)) + ' ' + distUnit()) +
        chip(t('soundSpeed'), dispVel(a.soundSpeed) + ' ' + velUnit()) +
        (calcOut.transsonicM != null ? chip(t('transsonicAt'), dispDist(calcOut.transsonicM) + ' ' + distUnit()) : '') +
        (calcOut.subsonicM != null ? chip(t('subsonicAt'), dispDist(calcOut.subsonicM) + ' ' + distUnit()) : '') +
        (calcOut.reachedM != null && calcOut.reachedM < maxRange - 1 ? chip(t('reached'), dispDist(calcOut.reachedM) + ' ' + distUnit()) : '') +
        '</div>';
    }

    var angle = num(state.env.shotAngleDeg);
    var angleHtml = (angle != null && Math.abs(angle) > 0.5)
      ? '<p class="hint">📐 ' + esc(t('shotAngle')) + ': ' + fmt(angle, 0) + '° — ' + esc(t('shotAngleHint')) + '</p>'
      : '';

    var sourceHtml = '';
    if (e.sourceNote || e.sourceUrl) {
      sourceHtml = '<p class="hint">' + esc(t('sourceNote')) + ': ' + esc(e.sourceNote || '') +
        (e.sourceUrl ? ' · <a href="' + esc(e.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(e.sourceUrl) + '</a>' : '') + '</p>';
    }

    return '<article class="card result-card">' +
      '<header class="result-head"><div><span class="result-label">' + esc(label) + '</span>' +
      '<h3>' + esc(sel.caliber) + ' · ' + esc(e.n) + '</h3><div class="badges">' + badges + '</div></div>' +
      '<button class="btn btn-ghost" data-action="edit-loading" data-type="' + sel.type +
      '" data-caliber="' + esc(sel.caliber) + '" data-name="' + esc(e.n) + '">' + esc(t('editLoading')) + '</button></header>' +
      notices + '<div class="chips">' + chips + '</div>' + atmoHtml + angleHtml +
      '<div class="tables-duo">' + computedHtml + referenceHtml + '</div>' + sourceHtml + '</article>';
  }

  /* --------------------------------------------------------------------------
   * Shell
   * ------------------------------------------------------------------------*/
  var root = null;

  function buildShell() {
    root.innerHTML =
      '<header class="topbar"><div class="brand"><span class="brand-mark">◎</span>' +
      '<div><h1>' + esc(t('appTitle')) + '</h1><span class="tagline">' + esc(t('tagline')) + '</span></div></div></header>' +
      (state.dbOk ? '' : '<div class="db-error" role="alert">' + esc(t('dbError')) + '</div>') +
      '<main class="main">' +
      '<section class="section" id="sec-home"></section>' +
      '<section class="section" id="sec-calc"></section>' +
      '<section class="section" id="sec-training"><div id="training-root"></div></section>' +
      '<section class="section" id="sec-profiles"></section>' +
      '<section class="section" id="sec-log"></section>' +
      '<section class="section" id="sec-settings"></section>' +
      '</main>' +
      '<div class="disclaimer-bar"><span>' + esc(t('disclaimer')) + '</span></div>' +
      '<nav class="bottomnav">' +
      navBtn('home', '🎯', t('navHome')) + navBtn('calc', '⌖', t('navCalc')) + navBtn('training', '🎓', t('navTraining')) + navBtn('profiles', '🗂', t('navProfiles')) +
      navBtn('log', '✎', t('navLog')) + navBtn('settings', '⚙', t('navSettings')) +
      '</nav>' +
      '<div id="modal-root"></div><div id="toast-root" aria-live="polite"></div>' +
      '<input type="file" id="import-file" accept="application/json,.json" hidden>';
    renderCalcSection(); renderProfiles(); renderLogbook(); renderSettings();
    renderHomeSection();
    showSection(state.section);
  }

  function navBtn(sec, icon, label) {
    return '<button class="nav-btn' + (state.section === sec ? ' active' : '') + '" data-action="nav" data-section="' + sec + '">' +
      '<span class="nav-icon">' + icon + '</span><span>' + esc(label) + '</span></button>';
  }

  function showSection(sec) {
    state.section = sec;
    /* Startbildschirm bei jedem Aufruf frisch rendern (Profil/Wetter aktuell);
     * das Wind-Dial wird danach per MutationObserver von ux-advanced remountet. */
    if (sec === 'home') renderHomeSection();
    ['home', 'calc', 'training', 'profiles', 'log', 'settings'].forEach(function (s) {
      var el = document.getElementById('sec-' + s);
      if (el) el.classList.toggle('visible', s === sec);
    });
    root.querySelectorAll('.nav-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-section') === sec);
    });
    window.scrollTo(0, 0);
  }

  function selectHtml(field, options, selected, extra) {
    var h = '<select class="input" data-field="' + field + '"' + (extra || '') + '>';
    options.forEach(function (o) {
      h += '<option value="' + esc(o.value) + '"' + (String(o.value) === String(selected) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    });
    return h + '</select>';
  }

  function fieldHtml(label, field, value, opts) {
    opts = opts || {};
    var info = opts.topic ? '<button class="info-btn" data-action="lexicon" data-topic="' + opts.topic + '" title="Info">ⓘ</button>' : '';
    return '<label class="field"><span class="field-label">' + esc(label) + info + '</span>' +
      '<input class="input" type="number" inputmode="decimal" step="' + (opts.step || 'any') + '"' +
      (opts.min != null ? ' min="' + opts.min + '"' : '') + (opts.max != null ? ' max="' + opts.max + '"' : '') +
      ' data-field="' + field + '" value="' + inputValue(value) + '" placeholder="' + (opts.placeholder || '–') + '"></label>';
  }

  function toggleHtml(label, field, checked, topic) {
    var info = topic ? '<button class="info-btn" data-action="lexicon" data-topic="' + topic + '" title="Info">ⓘ</button>' : '';
    return '<label class="toggle-row"><span class="field-label">' + esc(label) + info + '</span>' +
      '<span class="switch"><input type="checkbox" data-field="' + field + '"' + (checked ? ' checked' : '') + '><span class="slider"></span></span></label>';
  }

  function renderCalcSection() {
    var sec = document.getElementById('sec-calc');
    if (!sec) return;
    if (!state.dbOk) {
      sec.innerHTML = '<div class="card"><div class="notice notice-warn">' + esc(t('dbError')) + '</div>' +
        '<p class="hint">' + esc(t('noDb')) + '</p></div>';
      return;
    }
    sec.innerHTML =
      '<div class="card ammo-panel">' +
        '<div class="segmented" role="tablist">' +
          '<button class="seg-btn' + (state.weaponType === 'long' ? ' active' : '') + '" data-action="weapon-type" data-type="long">' + esc(t('tabLong')) + '</button>' +
          '<button class="seg-btn' + (state.weaponType === 'short' ? ' active' : '') + '" data-action="weapon-type" data-type="short">' + esc(t('tabShort')) + '</button>' +
        '</div>' +
        '<div class="ammo-selects" id="ammo-selects"></div>' +
        '<div class="compare-row">' + toggleHtml(t('compare'), 'compareOn', state.compareOn) + '</div>' +
        '<div id="compare-selects"></div>' +
      '</div>' +
      '<div class="card env-panel"><h3>' + esc(t('env')) + '</h3>' +
        '<div class="field-grid">' +
          fieldHtml(t('temperature'), 'env.tempC', state.env.tempC, { step: '0.5' }) +
          fieldHtml(t('pressure'), 'env.pressureHpa', state.env.pressureHpa, { step: '0.5', topic: 'densityalt' }) +
          fieldHtml(t('humidity'), 'env.humidityPct', state.env.humidityPct, { step: '1', min: 0, max: 100 }) +
          fieldHtml(t('altitude'), 'env.altitudeM', state.env.altitudeM, { step: '10' }) +
          '<label class="field"><span class="field-label">' + esc(t('windSpeed')) + '</span>' +
            '<div class="input-pair"><input class="input" type="number" inputmode="decimal" step="0.5" min="0" data-field="env.windSpeed" value="' + inputValue(windDisplay()) + '">' +
            selectHtml('env.windUnit', [{ value: 'ms', label: 'm/s' }, { value: 'kmh', label: 'km/h' }], state.env.windUnit) + '</div></label>' +
          '<label class="field"><span class="field-label">' + esc(t('windDir')) + ' <b id="wind-angle-val">' + fmt(num(state.env.windAngleDeg) || 0, 0) + '°</b></span>' +
            '<input class="range" type="range" min="0" max="360" step="5" data-field="env.windAngleDeg" value="' + (num(state.env.windAngleDeg) || 0) + '">' +
            '<span class="hint">' + esc(t('windDirHint')) + '</span></label>' +
          fieldHtml(t('shotAngle'), 'env.shotAngleDeg', state.env.shotAngleDeg, { step: '1', min: -60, max: 60, topic: 'zero' }) +
        '</div>' +
        '<div class="geo-row">' +
          '<button class="btn" data-action="gps">📍 ' + esc(t('gps')) + '</button>' +
          selectHtml('city', [{ value: '', label: t('chooseCity') }].concat(CITIES.map(function (c, i) {
            return { value: i, label: c.n + ' (' + c.c + ')' };
          })), '', ' id="city-select"') +
          '<button class="btn" data-action="weather">☁ ' + esc(t('fetchWeather')) + '</button>' +
          '<button class="btn" data-action="sensor"' + (state.sensorRunning ? ' disabled' : '') + '>🧭 ' + esc(state.sensorRunning ? t('sensorRunning') : t('sensorSnapshot')) + '</button>' +
        '</div>' +
        '<div id="weather-card"></div><div id="sensor-card"></div>' +
      '</div>' +
      '<div class="card shot-panel"><h3>' + esc(t('shotSetup')) + '</h3>' +
        '<div class="field-grid">' +
          fieldHtml(t('zero') + ' (' + distUnit() + ')', 'shot.zeroDisplay', zeroDisplay(), { step: '5', min: 5, topic: 'zero', placeholder: String(defaultZero(state.weaponType)) }) +
          fieldHtml(t('sightHeight'), 'shot.sightHeightCm', state.shot.sightHeightCm, { step: '0.5', min: 0, placeholder: String(defaultSight(state.weaponType)) }) +
          '<label class="field"><span class="field-label">' + esc(t('clickUnit')) + '</span>' +
            selectHtml('shot.clickUnit', [{ value: 'mil01', label: '0.1 MIL' }, { value: 'moa25', label: '¼ MOA' }], state.shot.clickUnit) + '</label>' +
          '<label class="field"><span class="field-label">' + esc(t('dragModel')) + '<button class="info-btn" data-action="lexicon" data-topic="bc" title="Info">ⓘ</button></span>' +
            selectHtml('shot.dragModel', [{ value: 'G1', label: 'G1' }, { value: 'G7', label: 'G7' }], state.shot.dragModel) + '</label>' +
          fieldHtml(t('latitude'), 'env.latitudeDeg', state.env.latitudeDeg, { step: '0.1', min: -90, max: 90, topic: 'coriolis' }) +
          fieldHtml(t('azimuth'), 'env.azimuthDeg', state.env.azimuthDeg, { step: '5', min: 0, max: 360, topic: 'eotvos' }) +
        '</div>' +
        '<div class="toggle-grid">' +
          toggleHtml(t('coriolis'), 'env.enableCoriolis', state.env.enableCoriolis, 'coriolis') +
          toggleHtml(t('eotvos'), 'env.enableEotvos', state.env.enableEotvos, 'eotvos') +
          toggleHtml(t('spinDrift'), 'env.enableSpinDrift', state.env.enableSpinDrift, 'spindrift') +
          toggleHtml(t('transsonic'), 'env.enableTranssonic', state.env.enableTranssonic) +
          toggleHtml(t('showEffects'), 'showEffects', state.showEffects) +
          (state.weaponType === 'long' ? toggleHtml(t('extendedRange'), 'shot.extended', state.shot.extended) : '') +
          (state.weaponType === 'short' ? toggleHtml(t('show25'), 'shot.show25', state.shot.show25) : '') +
        '</div>' +
      '</div>' +
      '<div id="results" class="results"></div>';
    renderAmmoSelects(); renderCompareSelects(); renderWeatherCard(); renderSensorCard(); renderResults();
  }

  function windDisplay() {
    var ms = num(state.env.windSpeedMs);
    if (ms === null) return null;
    return state.env.windUnit === 'kmh' ? Math.round(ms * 3.6 * 100) / 100 : ms;
  }
  function zeroDisplay() {
    var z = state.shot.zeroM;
    if (z === null) return null;
    return isImp() ? Math.round(B.convert.mToYd(z) * 10) / 10 : z;
  }

  /* --------------------------------------------------------------------------
   * Startbildschirm (Home, Standard-Sektion): nur Turm-Korrekturen, Bullet Drop,
   * Wind und Wetter. Waffe/Patrone-Auswahl bleibt ausschliesslich im
   * Rechner-Tab (sec-calc) — hier wird nichts davon veraendert oder geloescht.
   * Die numerischen Hero-Werte stehen in #hero-values (updateHero), damit
   * renderResults sie ohne Rebuild der Sektion (Wind-Dial bleibt) aktualisiert.
   * ------------------------------------------------------------------------*/
  function heroDistBounds() {
    return state.weaponType === 'short'
      ? { min: 10, max: 100, step: 10, def: 50 }
      : { min: 100, max: 1000, step: 50, def: 500 };
  }

  /* homeDistM normalisieren: null → Default (500 lang / 50 kurz), klemmen, snappen. */
  function normalizedHomeDist() {
    var b = heroDistBounds();
    var v = num(state.shot.homeDistM);
    if (v === null) v = b.def;
    v = Math.max(b.min, Math.min(b.max, v));
    v = Math.round(v / b.step) * b.step;
    state.shot.homeDistM = v;
    return v;
  }

  /* Exakte Zeile zur Distanz, sonst naechste Zeile <= Distanz (oder null). */
  function heroRowAt(calcOut, d) {
    var exact = rowAt(calcOut, d);
    if (exact && !exact.unreachable) return exact;
    var best = null;
    if (calcOut && calcOut.rows) {
      calcOut.rows.forEach(function (r) {
        if (r && !r.unreachable && r.d <= d && (best === null || r.d > best.d)) best = r;
      });
    }
    return best;
  }

  function renderHomeSection() {
    var sec = document.getElementById('sec-home');
    if (!sec) return;
    if (!state.dbOk) {
      sec.innerHTML = '<div class="card hero-panel"><div class="notice notice-warn">' + esc(t('dbError')) + '</div>' +
        '<p class="hint">' + esc(t('noDb')) + '</p></div>';
      return;
    }
    var sel = resolveSelection(state.weaponType, state.sel[state.weaponType]);
    var calcOut = sel ? calcFor(sel) : null;
    var prof = activeProfile();
    var homeDist = normalizedHomeDist();
    var b = heroDistBounds();

    var profileChips =
      chip(t('activeProfile'), prof ? prof.name : '–') +
      chip(t('caliber'), sel ? sel.caliber : '–') +
      chip(t('ammo'), sel ? sel.entry.n : '–') +
      chip('BC ' + (calcOut ? calcOut.dragModel : state.shot.dragModel), calcOut ? fmt(calcOut.bcUsed, 3) : '–');

    /* Dichtehoehe wie im Rechner: aus calcOut.atmo, sonst aus den Wetter-Werten. */
    var densAltM = calcOut && calcOut.atmo ? B.densityAltitudeM(calcOut.atmo.rho) : null;
    if (densAltM === null && B && typeof B.resolveAtmosphere === 'function') {
      var atmo = B.resolveAtmosphere({
        tempC: num(state.env.tempC), pressureHpa: num(state.env.pressureHpa),
        humidity: num(state.env.humidityPct) != null ? num(state.env.humidityPct) / 100 : null,
        altitudeM: num(state.env.altitudeM)
      });
      densAltM = atmo && atmo.densityAltitudeM != null ? atmo.densityAltitudeM : null;
    }
    var weatherChips =
      chip(t('temperature'), fmt(num(state.env.tempC), 1) + ' °C') +
      chip(t('pressure'), fmt(num(state.env.pressureHpa), 1) + ' hPa') +
      chip(t('humidity'), fmt(num(state.env.humidityPct), 0) + ' %') +
      chip(t('altitude'), fmt(num(state.env.altitudeM), 0) + ' m') +
      chip(t('densityAlt'), densAltM !== null ? dispDist(densAltM) + ' ' + distUnit() : '–');

    /* ACHTUNG: Die id "wind-angle-val" existiert dann doppelt (Home + Rechner).
     * Bewusst in Kauf genommen: dialEls() in ux-advanced.js nutzt
     * getElementById und findet damit den ersten Treffer = hier (Home, da
     * sec-home vor sec-calc im DOM steht). Reihenfolge nicht aendern. */
    var windPanel =
      '<div class="card hero-panel hero-wind-panel"><h3>' + esc(t('windSpeed')) + ' · ' + esc(t('windDir')) + '</h3>' +
        '<div class="field-grid">' +
          '<label class="field"><span class="field-label">' + esc(t('windSpeed')) + '</span>' +
            '<div class="input-pair"><input class="input" type="number" inputmode="decimal" step="0.5" min="0" data-field="env.windSpeed" value="' + inputValue(windDisplay()) + '">' +
            selectHtml('env.windUnit', [{ value: 'ms', label: 'm/s' }, { value: 'kmh', label: 'km/h' }], state.env.windUnit) + '</div></label>' +
          '<label class="field"><span class="field-label">' + esc(t('windDir')) + ' <b id="wind-angle-val">' + fmt(num(state.env.windAngleDeg) || 0, 0) + '°</b></span>' +
            '<input class="range" type="range" min="0" max="360" step="5" data-field="env.windAngleDeg" value="' + (num(state.env.windAngleDeg) || 0) + '">' +
            '<span class="hint">' + esc(t('windDirHint')) + '</span></label>' +
        '</div>' +
        '<div id="hero-windage-slot"></div>' +
      '</div>';

    var weatherPanel =
      '<div class="card hero-panel hero-weather-panel"><h3>' + esc(t('env')) + '</h3>' +
        '<div class="weather-chips chips">' + weatherChips + '</div>' +
        '<div class="field-grid">' +
          fieldHtml(t('temperature'), 'env.tempC', state.env.tempC, { step: '0.5' }) +
          fieldHtml(t('pressure'), 'env.pressureHpa', state.env.pressureHpa, { step: '0.5', topic: 'densityalt' }) +
          fieldHtml(t('humidity'), 'env.humidityPct', state.env.humidityPct, { step: '1', min: 0, max: 100 }) +
          fieldHtml(t('altitude'), 'env.altitudeM', state.env.altitudeM, { step: '10' }) +
        '</div>' +
        '<div class="btn-row wrap">' +
          '<button class="btn" data-action="gps">📍 ' + esc(t('gps')) + '</button>' +
          '<button class="btn" data-action="weather">☁ ' + esc(t('fetchWeather')) + '</button>' +
          '<button class="btn" data-action="sensor"' + (state.sensorRunning ? ' disabled' : '') + '>🧭 ' + esc(state.sensorRunning ? t('sensorRunning') : t('sensorSnapshot')) + '</button>' +
        '</div>' +
      '</div>';

    sec.innerHTML =
      '<div class="profile-chip-bar"><div class="chips">' + profileChips + '</div>' +
        '<button class="btn" data-action="nav" data-section="calc">' + esc(t('changeWeaponAmmo')) + '</button></div>' +
      '<div class="home-grid">' +
        '<div class="card hero-panel hero-turret" id="hero-turret">' +
          '<div class="hero-dist">' +
            '<span class="field-label">' + esc(t('heroDistance')) + '</span>' +
            '<button class="btn btn-small" data-action="hero-dist" data-delta="' + (-b.step) + '">−</button>' +
            '<span class="hero-dist-val" id="hero-dist-val">' + esc(dispDist(homeDist) + ' ' + distUnit()) + '</span>' +
            '<button class="btn btn-small" data-action="hero-dist" data-delta="' + b.step + '">+</button>' +
            '<input class="range" type="range" min="' + b.min + '" max="' + b.max + '" step="' + b.step + '" data-field="shot.homeDistM" value="' + homeDist + '">' +
          '</div>' +
          '<div id="hero-values" class="turret-readouts"></div>' +
        '</div>' +
        windPanel +
        weatherPanel +
      '</div>' +
      '<div id="hero-drop-slot"></div>';
    updateHero(calcOut);
  }

  /* Befuellt #hero-values (Turm Hoehe/Seite + Bullet Drop) aus der Zeile zur
   * Home-Distanz. Wird von renderHomeSection und am Ende von renderResults
   * aufgerufen (guarded ueber das Element). Ohne berechenbare Zeile stehen
   * hier die bestehenden Hinweis-Texte. */
  function updateHero(calcOut) {
    var box = document.getElementById('hero-values');
    if (!box) return;
    var homeDist = normalizedHomeDist();
    var canCalc = !!(calcOut && calcOut.rows && calcOut.rows.length > 0 && !calcOut.refOnly && !calcOut.noV0 &&
      (!calcOut.errors || calcOut.errors.length === 0));
    var row = canCalc ? heroRowAt(calcOut, homeDist) : null;
    if (!row) {
      var notices = '';
      if (!calcOut) {
        notices += '<div class="notice notice-info">' + esc(t('refOnlyNotice')) + '</div>';
      } else {
        if (calcOut.noV0) notices += '<div class="notice notice-warn">' + esc(t('noV0Notice')) + '</div>';
        if (calcOut.refOnly) notices += '<div class="notice notice-info">' + esc(t('refOnlyNotice')) + '</div>';
        if (calcOut.g7Fallback) notices += '<div class="notice notice-warn">' + esc(t('g7Fallback')) + '</div>';
        if (calcOut.errors && calcOut.errors.length) notices += '<div class="notice notice-warn">' + esc(calcOut.errors.join(' · ')) + '</div>';
      }
      box.innerHTML = notices || '<div class="notice notice-info">' + esc(t('refOnlyNotice')) + '</div>';
      return;
    }

    var isMoa = state.shot.clickUnit === 'moa25';
    var clickLabel = isMoa ? '¼ MOA' : '0.1 MIL';
    var elevVal = isMoa ? row.elevMoa : row.elevMil;
    var elevUnit = isMoa ? 'MOA' : 'MIL';
    var elevNum = row.clicks != null ? '▲ ' + row.clicks + ' ' + t('heroUp') : '–';
    var elevSub = (elevVal != null ? fmt(elevVal, 2) + ' ' + elevUnit : '–') + ' · ' + clickLabel;

    /* Windage-Klicks aus der Bahnablenkung (windageCm, positiv = rechts):
     * Korrektur daher bei Drift nach rechts nach LINKS, umgekehrt RECHTS. */
    var distM = row.d > 0 ? row.d : homeDist;
    var windMil = row.windageCm != null && distM > 0 ? (row.windageCm / 100 / distM) * 1000 : null;
    var windMoa = windMil !== null ? windMil / 0.2908882087 : null;
    var windClicks = null, windNum = '–';
    if (windMil !== null) {
      windClicks = isMoa ? Math.round(windMoa / 0.25) : Math.round(windMil / 0.1);
      if (row.windageCm > 0) windNum = '◀ ' + Math.abs(windClicks) + ' ' + t('heroLeft');
      else if (row.windageCm < 0) windNum = '▶ ' + Math.abs(windClicks) + ' ' + t('heroRight');
      else windNum = '—';
    }
    var windSub = windMil !== null
      ? (isMoa ? fmt(Math.abs(windMoa), 2) + ' MOA' : fmt(Math.abs(windMil), 2) + ' MIL') + ' · ' + clickLabel
      : '–';

    box.innerHTML =
      '<div class="turret-box turret-elev">' +
        '<span class="turret-label">' + esc(t('heroElevation')) + '</span>' +
        '<span class="turret-num">' + esc(elevNum) + '</span>' +
        '<span class="turret-label turret-sub">' + esc(elevSub) + '</span>' +
      '</div>' +
      '<div class="turret-box turret-wind">' +
        '<span class="turret-label">' + esc(t('heroWindage')) + '</span>' +
        '<span class="turret-num">' + esc(windNum) + '</span>' +
        '<span class="turret-label turret-sub">' + esc(windSub) + '</span>' +
      '</div>' +
      '<div class="turret-box turret-drop">' +
        '<span class="turret-label">' + esc(t('heroDrop')) + '</span>' +
        '<span class="turret-num">' + esc(dispLen(row.dropCm) + ' ' + lenUnit()) + '</span>' +
        '<span class="turret-label turret-sub">' + esc(t('heroDrift') + ': ' + dispLen(row.windageCm) + ' ' + lenUnit()) + '</span>' +
      '</div>';
  }

  /* Nur Werte der Wetter-/Wind-Felder im Rechner-Tab nachziehen (kein Rebuild,
   * damit Fokus/Dial im calc-Tab erhalten bleiben). */
  function syncCalcEnvInputs() {
    var vals = {
      'env.windSpeed': windDisplay(),
      'env.tempC': state.env.tempC,
      'env.pressureHpa': state.env.pressureHpa,
      'env.humidityPct': state.env.humidityPct,
      'env.altitudeM': state.env.altitudeM
    };
    Object.keys(vals).forEach(function (f) {
      document.querySelectorAll('#sec-calc [data-field="' + f + '"]').forEach(function (el) {
        if (document.activeElement !== el) el.value = inputValue(vals[f]);
      });
    });
  }

  function renderAmmoSelects() {
    var box = document.getElementById('ammo-selects');
    if (!box || !state.dbOk) return;
    var sel = resolveSelection(state.weaponType, state.sel[state.weaponType]);
    var loadings = sel ? sel.list : [];
    box.innerHTML =      '<label class="field"><span class="field-label">' + esc(t('caliber')) + '</span>' +
      selectHtml('ammo.caliber', calibersOf(state.weaponType).map(function (c) { return { value: c, label: c }; }), sel ? sel.caliber : '') + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('loading')) + '</span>' +
      selectHtml('ammo.loading', loadings.map(function (l, i) {
        return { value: i, label: (l.entry.custom ? t('ownPrefix') : '') + l.entry.n + (l.entry.generic === true ? ' · ' + t('genericBadge') : '') + (l.overridden ? ' · ' + t('overrideActive') : '') };
      }), sel ? sel.index : 0) + '</label>';
  }

  function openModal(html) {
    document.getElementById('modal-root').innerHTML = '<div class="modal-overlay" data-action="modal-close"><div class="modal" role="dialog" aria-modal="true">' +
      '<button class="modal-x" data-action="modal-close" aria-label="' + esc(t('close')) + '">✕</button>' + html + '</div></div>';
  }
  function closeModal() { var mr = document.getElementById('modal-root'); if (mr) mr.innerHTML = ''; }

  function openLexicon(topic) {
    var tabs = Object.keys(LEXICON).map(function (k) {
      return '<button class="seg-btn' + (k === topic ? ' active' : '') + '" data-action="lexicon" data-topic="' + k + '">' + esc(LEXICON[k].title[state.lang === 'en' ? 1 : 0]) + '</button>';
    }).join('');
    var e = LEXICON[topic] || LEXICON.bc, li = state.lang === 'en' ? 1 : 0;
    openModal('<h2>' + esc(t('lexicon')) + '</h2><div class="segmented lex-tabs">' + tabs + '</div><h3>' + esc(e.title[li]) + '</h3><p>' + esc(e.body[li]) + '</p>' +
      '<p><a class="wiki-link" href="' + esc(e.wiki[li]) + '" target="_blank" rel="noopener noreferrer">Wikipedia ↗</a></p>');
  }

  function openLoadingEditor(type, caliber, name) {
    var list = loadingsOf(type, caliber), item = null;
    for (var i = 0; i < list.length; i++) if (list[i].entry.n === name) item = list[i];
    if (!item) return;
    var e = item.entry, base = item.custom ? e : ((dbOf(type) || {})[caliber] || [])[item.baseIndex] || e;
    var bcEstAvailable = !!(window.BallisticsBcEstimate && window.BallisticsBcEstimate.estimateBcFromMeasurements);
    var meta = (metaOf(type) || {})[caliber] || {};
    var wp = e.g != null ? e.g : (meta.standardWeight != null ? meta.standardWeight : null);
    var refRows = '';
    if (base.ref && Array.isArray(base.ref.distances)) base.ref.distances.forEach(function (d, idx) {
      refRows += '<tr><td class="num">' + d + ' m</td><td><input class="input" type="number" step="any" data-field="ov.refV.' + idx + '" value="' + inputValue(e.ref.v ? e.ref.v[idx] : null) + '"></td>' +
        '<td><input class="input" type="number" step="any" data-field="ov.refE.' + idx + '" value="' + inputValue(e.ref.e ? e.ref.e[idx] : null) + '"></td></tr>';
    });
    var dropRows = '';
    if (base.dropCm && Array.isArray(base.dropCm.distances)) base.dropCm.distances.forEach(function (d, idx) {
      dropRows += '<tr><td class="num">' + d + ' m</td><td><input class="input" type="number" step="any" data-field="ov.drop.' + idx + '" value="' + inputValue(e.dropCm.values ? e.dropCm.values[idx] : null) + '"></td></tr>';
    });
    openModal('<h2>' + esc(t('loadingEditor')) + '</h2><h3>' + esc(caliber) + ' · ' + esc(name) + '</h3><p class="hint">' + esc(t('editorHint')) + '</p><div class="field-grid">' +
      fieldHtml(t('bcG1'), 'ov.bcG1', e.bcG1, { step: '0.001', topic: 'bc' }) + fieldHtml(t('bcG7'), 'ov.bcG7', e.bcG7, { step: '0.001' }) +
      fieldHtml(t('v0'), 'ov.v0', e.v0, { step: '1' }) + fieldHtml(t('barrelDb'), 'ov.barrelMm', e.barrelMm, { step: '1' }) +
      fieldHtml(t('weight') + (e.g == null && meta.standardWeight != null ? ' · ' + t('prefillWeight') : ''), 'ov.g', wp, { step: '1' }) +
      fieldHtml(t('bulletLength'), 'ov.bulletLengthMm', e.bulletLengthMm, { step: '0.1', min: 1, topic: 'spindrift' }) +
      '<label class="field"><span class="field-label">' + esc(t('customName')) + '</span>' +
      '<input class="input" type="text" data-field="ov.name" value="' + esc(name + ' (eigene)') + '"></label></div>' +
      '<p class="hint">' + esc(t('bulletLengthHint')) + '</p>' +
      '<h4>' + esc(t('measVelocities')) + '</h4><div class="field-grid">' +
      fieldHtml(t('v100'), 'ov.v100', null, { step: '0.1', min: 0 }) +
      fieldHtml(t('v200'), 'ov.v200', null, { step: '0.1', min: 0 }) +
      fieldHtml(t('v300'), 'ov.v300', null, { step: '0.1', min: 0 }) + '</div>' +
      '<div class="btn-row"><button class="btn"' + (bcEstAvailable ? '' : ' disabled') + ' data-action="estimate-bc" data-type="' + type + '" data-caliber="' + esc(caliber) + '">' + esc(t('bcEstimate')) + '</button></div>' +
      '<p class="hint" id="bc-estimate-result"></p>' +
      (refRows ? '<h4>' + esc(t('refValues')) + '</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>m</th><th>' + esc(t('velocity')) + ' (m/s)</th><th>' + esc(t('energy')) + ' (J)</th></tr></thead><tbody>' + refRows + '</tbody></table></div>' : '') +
      (dropRows ? '<h4>' + esc(t('dropValues')) + '</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>m</th><th>cm</th></tr></thead><tbody>' + dropRows + '</tbody></table></div>' : '') +
      '<div class="btn-row"><button class="btn btn-primary" data-action="save-override" data-type="' + type + '" data-caliber="' + esc(caliber) + '" data-name="' + esc(name) + '">' + esc(t('saveOverride')) + '</button>' +
      '<button class="btn" data-action="copy-custom" data-type="' + type + '" data-caliber="' + esc(caliber) + '" data-name="' + esc(name) + '">' + esc(t('copyAndEdit')) + '</button>' +
      (item.overridden ? '<button class="btn btn-danger" data-action="reset-override" data-type="' + type + '" data-caliber="' + esc(caliber) + '" data-name="' + esc(name) + '">' + esc(t('resetOverride')) + '</button>' : '') +
      '<button class="btn btn-ghost" data-action="modal-close">' + esc(t('cancel')) + '</button></div>');
  }

  function collectModalFields(prefix) {
    var out = {};
    document.querySelectorAll('#modal-root [data-field^="' + prefix + '"]').forEach(function (el) {
      out[el.getAttribute('data-field').slice(prefix.length)] = el.value;
    });
    return out;
  }

  function saveOverride(type, caliber, name) {
    var raw = collectModalFields('ov.');
    var fields = { bcG1: num(raw.bcG1), bcG7: num(raw.bcG7), v0: num(raw.v0), barrelMm: num(raw.barrelMm), g: num(raw.g), bulletLengthMm: num(raw.bulletLengthMm) };
    var refV = [], refE = [], drop = [];
    Object.keys(raw).forEach(function (k) {
      var m = k.match(/^refV\.(\d+)$/); if (m) refV[+m[1]] = num(raw[k]);
      m = k.match(/^refE\.(\d+)$/); if (m) refE[+m[1]] = num(raw[k]);
      m = k.match(/^drop\.(\d+)$/); if (m) drop[+m[1]] = num(raw[k]);
    });
    state.overrides[overrideKey(type, caliber, name)] = { fields: fields, refV: refV, refE: refE, drop: drop };
    saveEnvelope(APP_ID + '.overrides', state.overrides);
    closeModal(); renderAmmoSelects(); renderCompareSelects(); renderResults(); toast(t('overrideSaved'));
  }

  /* Fabrik-Patrone kopieren (Punkt 7): Eintrag aus dem Editor-Snapshot in den
   * separaten customAmmo-Envelope schreiben (KEIN sniperCustomAmmo-Key). */
  function saveCustomCopy(type, caliber, name) {
    var list = loadingsOf(type, caliber), item = null;
    for (var i = 0; i < list.length; i++) if (list[i].entry.n === name) item = list[i];
    if (!item) return;
    var raw = collectModalFields('ov.');
    var ovName = (raw.name || '').trim() || (name + ' (eigene)');
    var entry = JSON.parse(JSON.stringify(item.entry));
    entry.n = ovName;
    entry.bcG1 = num(raw.bcG1); entry.bcG7 = num(raw.bcG7); entry.v0 = num(raw.v0);
    entry.barrelMm = num(raw.barrelMm); entry.g = num(raw.g); entry.bulletLengthMm = num(raw.bulletLengthMm);
    Object.keys(raw).forEach(function (k) {
      var m = k.match(/^refV\.(\d+)$/);
      if (m && entry.ref && Array.isArray(entry.ref.v)) entry.ref.v[+m[1]] = num(raw[k]);
      m = k.match(/^refE\.(\d+)$/);
      if (m && entry.ref && Array.isArray(entry.ref.e)) entry.ref.e[+m[1]] = num(raw[k]);
      m = k.match(/^drop\.(\d+)$/);
      if (m && entry.dropCm && Array.isArray(entry.dropCm.values)) entry.dropCm.values[+m[1]] = num(raw[k]);
    });
    entry.custom = true;
    entry.basedOn = name;
    delete entry.generic;
    delete entry.verified;
    state.customAmmo[overrideKey(type, caliber, ovName)] = entry;
    saveEnvelope(APP_ID + '.customAmmo', state.customAmmo);
    if (state.compareOn && state.cmp.type === type && state.cmp.caliber === caliber) state.cmp.name = ovName;
    else { state.sel[type].caliber = caliber; state.sel[type].name = ovName; }
    persistSettings();
    closeModal(); renderAmmoSelects(); renderCompareSelects(); renderResults(); toast(t('customSaved'));
  }

  /* BC aus Messwerten schätzen (Punkt 8, P2): nur wenn Coder-2-Modul da ist. */
  function estimateBcFromEditor(type, caliber) {
    var outEl = document.getElementById('bc-estimate-result');
    function showErr(msg) { if (outEl) outEl.textContent = msg; else toast(msg); }
    if (!(window.BallisticsBcEstimate && window.BallisticsBcEstimate.estimateBcFromMeasurements)) {
      showErr(t('bcEstimateUnavailable')); return;
    }
    var raw = collectModalFields('ov.');
    var meta = (metaOf(type) || {})[caliber] || {};
    var profile = activeProfile();
    var twistRaw = profile && profile.twistIn != null ? num(profile.twistIn) : null;
    var twistIn = twistRaw !== null ? (profile.twistDir === 'L' ? -Math.abs(twistRaw) : Math.abs(twistRaw)) : null;
    var lenMm = num(raw.bulletLengthMm);
    var measurements = [];
    [[100, raw.v100], [200, raw.v200], [300, raw.v300]].forEach(function (pair) {
      var v = num(pair[1]);
      if (v !== null) measurements.push({ distanceM: pair[0], vMs: v });
    });
    var payload = {
      v0Ms: num(raw.v0),
      measurements: measurements,
      weather: {
        tempC: num(state.env.tempC) != null ? num(state.env.tempC) : 15,
        pressureHpa: num(state.env.pressureHpa) != null ? num(state.env.pressureHpa) : 1013.25,
        humidity: num(state.env.humidityPct) != null ? num(state.env.humidityPct) / 100 : 0.5,
        altitudeM: num(state.env.altitudeM) != null ? num(state.env.altitudeM) : 0
      },
      bullet: {
        weightGr: num(raw.g),
        diameterIn: num(meta.diameterInch),
        bulletLengthIn: lenMm !== null ? lenMm / 25.4 : null,
        twistIn: twistIn
      }
    };
    var res;
    try { res = window.BallisticsBcEstimate.estimateBcFromMeasurements(payload); }
    catch (err) { showErr((err && err.message) || t('bcEstimateFailed')); return; }
    if (!res || res.ok === false) {
      var em = res && (res.error || res.message || (res.errors && res.errors.join(' · ')));
      showErr(em || t('bcEstimateFailed')); return;
    }
    function extractBc(r, key, shortKey) {
      var v = r[key];
      if (v == null && r.bc && typeof r.bc === 'object') v = r.bc[key] != null ? r.bc[key] : r.bc[shortKey];
      if (v == null) v = r[shortKey];
      var ci = null;
      if (v && typeof v === 'object') {
        ci = num(v.ci != null ? v.ci : (v.uncertainty != null ? v.uncertainty : null));
        v = num(v.value != null ? v.value : v.bc);
      } else v = num(v);
      if (ci === null && r.ci95 && Array.isArray(r.ci95[shortKey]) && num(r.ci95[shortKey][0]) !== null && num(r.ci95[shortKey][1]) !== null) {
        ci = Math.abs(num(r.ci95[shortKey][1]) - num(r.ci95[shortKey][0])) / 2;
      }
      if (ci === null && shortKey === 'g7') {
        ci = num(r.ci != null ? r.ci : (r.ciG7 != null ? r.ciG7 : (r.bcG7Ci != null ? r.bcG7Ci : (r.uncertainty != null ? r.uncertainty : null))));
      }
      return { value: v, ci: ci };
    }
    var g1 = extractBc(res, 'bcG1', 'g1'), g7 = extractBc(res, 'bcG7', 'g7');
    function setField(field, val) {
      var inp = document.querySelector('#modal-root [data-field="' + field + '"]');
      if (inp && val !== null) inp.value = val.toFixed(3);
    }
    setField('ov.bcG1', g1.value); setField('ov.bcG7', g7.value);
    var parts = [];
    if (g7.value !== null) parts.push('BC G7: ' + g7.value.toFixed(3) + (g7.ci !== null ? ' ± ' + g7.ci.toFixed(3) : ''));
    if (g1.value !== null) parts.push('BC G1: ' + g1.value.toFixed(3) + (g1.ci !== null ? ' ± ' + g1.ci.toFixed(3) : ''));
    if (!parts.length) { showErr(t('bcEstimateFailed')); return; }
    if (outEl) outEl.textContent = parts.join(' · ') + ' ' + t('bcFromMeasurements');
  }

  function openProfileModal(id) {
    var p = null;
    if (id) for (var i = 0; i < state.profiles.length; i++) if (state.profiles[i].id === id) p = state.profiles[i];
    var isNew = !p;
    if (isNew) p = { id: uid(), name: '', type: state.weaponType, caliber: state.sel[state.weaponType].caliber, barrelIn: null, twistIn: null, twistDir: 'R', zeroM: null, sightHeightCm: null, bulletLengthMm: null };
    openModal('<h2>' + esc(isNew ? t('newProfile') : t('edit')) + '</h2><div class="field-grid">' +
      '<label class="field"><span class="field-label">' + esc(t('profileName')) + '</span><input class="input" type="text" data-field="pf.name" value="' + esc(p.name) + '"></label>' +
      '<label class="field"><span class="field-label">' + esc(t('weaponType')) + '</span>' + selectHtml('pf.type', [{ value: 'long', label: t('tabLong') }, { value: 'short', label: t('tabShort') }], p.type) + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('caliber')) + '</span>' + selectHtml('pf.caliber', calibersOf(p.type).map(function (c) { return { value: c, label: c }; }), p.caliber) + '</label>' +
      fieldHtml(t('barrelIn'), 'pf.barrelIn', p.barrelIn, { step: '0.5', min: 0 }) + fieldHtml(t('twist'), 'pf.twistIn', p.twistIn, { step: '0.5' }) +
      '<label class="field"><span class="field-label">' + esc(t('twistDir')) + '</span>' + selectHtml('pf.twistDir', [{ value: 'R', label: t('twistRight') }, { value: 'L', label: t('twistLeft') }], p.twistDir === 'L' ? 'L' : 'R') + '</label>' +
      fieldHtml(t('bulletLength'), 'pf.bulletLengthMm', p.bulletLengthMm, { step: '0.1', min: 1, topic: 'spindrift' }) +
      fieldHtml(t('zero') + ' (m)', 'pf.zeroM', p.zeroM, { step: '5', min: 5, placeholder: String(defaultZero(p.type)) }) +
      fieldHtml(t('sightHeight'), 'pf.sightHeightCm', p.sightHeightCm, { step: '0.5', min: 0 }) + '</div>' +
      '<p class="hint">' + esc(t('barrelMmHint')) + (p.barrelIn != null ? fmt(p.barrelIn * 25.4, 0) + ' mm' : '–') + '</p><p class="hint">' + esc(t('bulletLengthHint')) + '</p>' +
      '<div class="btn-row"><button class="btn btn-primary" data-action="save-profile" data-id="' + p.id + '" data-new="' + (isNew ? '1' : '0') + '">' + esc(t('saveProfile')) + '</button>' +
      '<button class="btn btn-ghost" data-action="modal-close">' + esc(t('cancel')) + '</button></div>');
  }

  function saveProfile(id, isNew) {
    var raw = collectModalFields('pf.');
    var p = { id: id, name: (raw.name || '').trim() || t('newProfile'), type: raw.type === 'short' ? 'short' : 'long', caliber: raw.caliber || null,
      barrelIn: num(raw.barrelIn), twistIn: num(raw.twistIn), twistDir: raw.twistDir === 'L' ? 'L' : 'R', bulletLengthMm: num(raw.bulletLengthMm), zeroM: num(raw.zeroM), sightHeightCm: num(raw.sightHeightCm) };
    if (isNew === '1') state.profiles.push(p);
    else state.profiles = state.profiles.map(function (q) { return q.id === id ? p : q; });
    saveEnvelope(APP_ID + '.profiles', state.profiles);
    closeModal(); renderProfiles(); renderResults(); toast(t('profileSaved'));
  }

  function openLogModal(id) {
    var e = null;
    if (id) for (var i = 0; i < state.logbook.length; i++) if (state.logbook[i].id === id) e = state.logbook[i];
    var isNew = !e, profile = activeProfile();
    var selA = state.dbOk ? resolveSelection(state.weaponType, state.sel[state.weaponType]) : null;
    if (isNew) e = { id: uid(), date: new Date().toISOString().slice(0, 10), weapon: profile ? profile.name : '', ammo: selA ? selA.caliber + ' · ' + selA.entry.n : '', distanceM: null, groupCm: null, weather: '', note: '' };
    openModal('<h2>' + esc(isNew ? t('newEntry') : t('edit')) + '</h2><div class="field-grid">' +
      '<label class="field"><span class="field-label">' + esc(t('date')) + '</span><input class="input" type="date" data-field="lb.date" value="' + esc(e.date) + '"></label>' +
      '<label class="field"><span class="field-label">' + esc(t('weapon')) + '</span><input class="input" type="text" data-field="lb.weapon" value="' + esc(e.weapon) + '"></label>' +
      '<label class="field"><span class="field-label">' + esc(t('ammo')) + '</span><input class="input" type="text" data-field="lb.ammo" value="' + esc(e.ammo) + '"></label>' +
      fieldHtml(t('distance') + ' (m)', 'lb.distanceM', e.distanceM, { step: '5', min: 0 }) + fieldHtml(t('groupSize') + ' (cm)', 'lb.groupCm', e.groupCm, { step: '0.1', min: 0 }) +
      '<label class="field wide"><span class="field-label">' + esc(t('weather')) + '</span><input class="input" type="text" data-field="lb.weather" value="' + esc(e.weather) + '">' +
      '<button class="btn btn-small" data-action="log-use-weather">☁ ' + esc(t('useWeather')) + '</button></label>' +
      '<label class="field wide"><span class="field-label">' + esc(t('note')) + '</span><textarea class="input" rows="3" data-field="lb.note">' + esc(e.note) + '</textarea></label></div>' +
      '<div class="btn-row"><button class="btn btn-primary" data-action="save-log" data-id="' + e.id + '" data-new="' + (isNew ? '1' : '0') + '">' + esc(t('saveEntry')) + '</button>' +
      '<button class="btn btn-ghost" data-action="modal-close">' + esc(t('cancel')) + '</button></div>');
  }

  function saveLog(id, isNew) {
    var raw = collectModalFields('lb.');
    var e = { id: id, date: raw.date || null, weapon: raw.weapon || '', ammo: raw.ammo || '', distanceM: num(raw.distanceM), groupCm: num(raw.groupCm), weather: raw.weather || '', note: raw.note || '' };
    if (isNew === '1') state.logbook.unshift(e);
    else state.logbook = state.logbook.map(function (q) { return q.id === id ? e : q; });
    saveEnvelope(APP_ID + '.logbook', state.logbook);
    closeModal(); renderLogbook(); toast(t('entrySaved'));
  }

  var toastActions = {};
  function toast(msg, actionLabel, onAction) {
    var id = uid(), tr = document.getElementById('toast-root');
    if (!tr) return;
    var div = document.createElement('div');
    div.className = 'toast'; div.setAttribute('data-toast', id);
    div.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? '<button class="btn btn-small" data-action="toast-action" data-id="' + id + '">' + esc(actionLabel) + '</button>' : '');
    tr.appendChild(div);
    if (onAction) toastActions[id] = onAction;
    setTimeout(function () { div.classList.add('out'); setTimeout(function () { div.remove(); delete toastActions[id]; }, 350); }, actionLabel ? 8000 : 3500);
  }

  function requestGps() {
    if (!navigator.geolocation) { toast(t('gpsError')); return; }
    try {
      navigator.geolocation.getCurrentPosition(function (pos) {
        state.env.latitudeDeg = Math.round(pos.coords.latitude * 1000) / 1000;
        state.env.lon = Math.round(pos.coords.longitude * 1000) / 1000;
        if (pos.coords.altitude != null) state.env.altitudeM = Math.round(pos.coords.altitude);
        state.env.locationName = 'GPS ' + pos.coords.latitude.toFixed(3) + ', ' + pos.coords.longitude.toFixed(3);
        persistSettings(); renderCalcSection(); renderHomeSection(); toast(t('gpsOk'));
      }, function () { toast(t('gpsError')); }, { timeout: 8000, maximumAge: 60000 });
    } catch (e) { toast(t('gpsError')); }
  }

  function applyCity(idx) {
    var c = CITIES[idx]; if (!c) return;
    state.env.latitudeDeg = c.lat; state.env.lon = c.lon; state.env.altitudeM = c.alt;
    state.env.locationName = c.n + ' (' + c.c + ')';
    persistSettings(); renderCalcSection(); renderHomeSection();
  }

  function fetchWeather() {
    var lat = num(state.env.latitudeDeg), lon = num(state.env.lon);
    if (lat === null || lon === null) { toast(t('gpsError')); return; }
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
      '&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms';
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;
    fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
      .then(function (j) {
        if (timer) clearTimeout(timer);
        var c = j && j.current; if (!c) throw new Error('data');
        state.env.tempC = num(c.temperature_2m); state.env.humidityPct = num(c.relative_humidity_2m);
        state.env.pressureHpa = num(c.surface_pressure); state.env.windSpeedMs = num(c.wind_speed_10m) || 0;
        var absDir = num(c.wind_direction_10m);
        if (absDir !== null) state.env.windAngleDeg = Math.round((absDir - (num(state.env.azimuthDeg) || 0) + 360) % 360);
        state.lastWeather = { tempC: num(c.temperature_2m), humidityPct: num(c.relative_humidity_2m), pressureHpa: num(c.surface_pressure),
          windSpeedMs: num(c.wind_speed_10m), windDirDeg: absDir, location: state.env.locationName || (lat + ',' + lon),
          time: new Date().toLocaleTimeString(state.lang === 'de' ? 'de-DE' : 'en-US', { hour: '2-digit', minute: '2-digit' }) };
        persistSettings(); renderCalcSection(); renderHomeSection(); toast(t('weatherLoaded'));
      })
      .catch(function () { if (timer) clearTimeout(timer); toast(t('weatherError')); });
  }

  var sensorHandler = null, sensorTimer = null;
  function sensorSnapshot() {
    if (state.sensorRunning) return;
    if (typeof DeviceOrientationEvent === 'undefined') { toast(t('sensorNone')); return; }
    function start() {
      state.sensorRunning = true; renderCalcSection(); renderHomeSection();
      var latest = null, samples = [];
      sensorHandler = function (ev) {
        var h = null;
        if (typeof ev.webkitCompassHeading === 'number' && isFinite(ev.webkitCompassHeading)) h = ev.webkitCompassHeading;
        else if (ev.alpha != null && isFinite(ev.alpha)) h = (360 - ev.alpha) % 360;
        if (h !== null) latest = h;
      };
      window.addEventListener('deviceorientation', sensorHandler, true);
      var ticks = 0;
      sensorTimer = setInterval(function () {
        ticks++;
        if (latest !== null) samples.push(latest);
        if (ticks >= 5) {
          clearInterval(sensorTimer); sensorTimer = null;
          window.removeEventListener('deviceorientation', sensorHandler, true);
          sensorHandler = null; state.sensorRunning = false;
          if (samples.length < 3) { toast(t('sensorNone')); renderCalcSection(); renderHomeSection(); return; }
          var sinSum = 0, cosSum = 0;
          samples.forEach(function (h) { sinSum += Math.sin(h * Math.PI / 180); cosSum += Math.cos(h * Math.PI / 180); });
          var mean = (Math.atan2(sinSum, cosSum) * 180 / Math.PI + 360) % 360;
          var r = Math.sqrt(sinSum * sinSum + cosSum * cosSum) / samples.length;
          var spread = r > 0.999999 ? 0 : Math.sqrt(Math.max(0, -2 * Math.log(Math.max(r, 1e-9)))) * 180 / Math.PI;
          state.sensor = { headingDeg: mean, spreadDeg: spread, at: Date.now() };
          renderCalcSection(); renderHomeSection();
        }
      }, 400);
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (res) {
        if (res === 'granted') start(); else toast(t('sensorPermission'));
      }).catch(function () { toast(t('sensorPermission')); });
    } else start();
  }

  function exportData(what) {
    var payload = { app: APP_ID, version: STORAGE_VERSION, type: what, exportedAt: new Date().toISOString(), data: null };
    if (what === 'profiles') payload.data = state.profiles;
    else if (what === 'overrides') payload.data = state.overrides;
    else if (what === 'customAmmo') payload.data = state.customAmmo;
    else if (what === 'logbook') payload.data = state.logbook;
    else payload.data = { profiles: state.profiles, overrides: state.overrides, customAmmo: state.customAmmo, logbook: state.logbook };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = APP_ID + '-' + what + '-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toast(t('exportDone'));
    } catch (e) { toast(t('importError')); }
  }

  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var j = JSON.parse(String(reader.result));
        if (!j || j.app !== APP_ID || !j.type) throw new Error('format');
        if (j.type === 'profiles' && Array.isArray(j.data)) {
          state.profiles = j.data.filter(function (p) { return p && p.id && p.name; });
          saveEnvelope(APP_ID + '.profiles', state.profiles);
        } else if (j.type === 'overrides' && j.data && typeof j.data === 'object') {
          state.overrides = j.data; saveEnvelope(APP_ID + '.overrides', state.overrides);
        } else if (j.type === 'customAmmo' && j.data && typeof j.data === 'object') {
          state.customAmmo = j.data; saveEnvelope(APP_ID + '.customAmmo', state.customAmmo);
        } else if (j.type === 'logbook' && Array.isArray(j.data)) {
          state.logbook = j.data.filter(function (e) { return e && e.id; });
          saveEnvelope(APP_ID + '.logbook', state.logbook);
        } else if (j.type === 'all' && j.data) {
          if (Array.isArray(j.data.profiles)) { state.profiles = j.data.profiles; saveEnvelope(APP_ID + '.profiles', state.profiles); }
          if (j.data.overrides && typeof j.data.overrides === 'object') { state.overrides = j.data.overrides; saveEnvelope(APP_ID + '.overrides', state.overrides); }
          if (j.data.customAmmo && typeof j.data.customAmmo === 'object') { state.customAmmo = j.data.customAmmo; saveEnvelope(APP_ID + '.customAmmo', state.customAmmo); }
          if (Array.isArray(j.data.logbook)) { state.logbook = j.data.logbook; saveEnvelope(APP_ID + '.logbook', state.logbook); }
        } else throw new Error('format');
        renderProfiles(); renderLogbook(); renderAmmoSelects(); renderResults(); toast(t('importOk'));
      } catch (e) { toast(t('importError')); }
    };
    reader.onerror = function () { toast(t('importError')); };
    reader.readAsText(file);
  }

  function selfTest4() {
    var base = { v0Ms: 780, bc: 0.462, bcForm: 'g1', weightGr: 168, diameterIn: 0.308, twistIn: 10, bulletLengthIn: 1.240,
      latitudeDeg: 47, azimuthDeg: 90, inclDeg: 0, tempC: 15, pressureHpa: 1013.25, humidity: 0.5, altitudeM: 0,
      windSpeedMs: 0, windDirDeg: 0, zeroDistanceM: 100, sightHeightIn: 4 / 2.54, stepM: 50, maxDistanceM: 1000,
      transsonic: true, coriolis: false, eotvos: false, magnus: false };
    var checks = [];
    function at(res, d) {
      if (!res || !res.ok) return null;
      for (var i = 0; i < res.samples.length; i++) if (res.samples[i].distance === d) return res.samples[i];
      return null;
    }
    try {
      var r1 = B4.solve4DOF(base);
      var r0 = B4.solve4DOF(Object.assign({}, base, { sightHeightIn: 0 }));
      var rm = B4.solve4DOF(Object.assign({}, base, { magnus: true }));
      var s1 = at(r1, 100), s4 = at(r1, 800), s0 = at(r0, 800), sm = at(rm, 800);
      var geo = (s4 && s0) ? s4.dropCm - s0.dropCm : null;
      var m2 = sm ? Math.abs(sm.windageCm - sm.spinDriftCm) : null;
      checks.push({ label: 'drop(Z) = 0', value: s1 ? s1.dropCm : null, unit: 'cm', ok: s1 !== null && Math.abs(s1.dropCm) <= 0.01 });
      checks.push({ label: 'Geometrie h4-h0 @800 = -28', value: geo, unit: 'cm', ok: geo !== null && Math.abs(geo + 28) <= 0.5 });
      checks.push({ label: 'Sg (L = 1.240 in)', value: r1.sg, unit: '', ok: r1.sg !== null && Math.abs(r1.sg - 2.2921) <= 0.05 });
      checks.push({ label: 'Spin Drift @800 (Litz)', value: sm ? sm.spinDriftCm : null, unit: 'cm', ok: sm !== null && sm.spinDriftCm >= 18 && sm.spinDriftCm <= 28 });
      checks.push({ label: '|windage - spinDrift| = 0', value: m2, unit: 'cm', ok: m2 !== null && m2 <= 0.1 });
    } catch (e) { checks.push({ label: 'Ausnahme: ' + e.message, value: null, unit: '', ok: false }); }
    return { passed: checks.every(function (c) { return c.ok; }), checks: checks };
  }

  function onClick(ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    if (action === 'modal-close' && el.classList.contains('modal-overlay') && ev.target !== el) return;
    switch (action) {
      case 'nav': showSection(el.getAttribute('data-section')); break;
      case 'hero-dist': {
        var hb = heroDistBounds();
        var delta = parseInt(el.getAttribute('data-delta'), 10) || 0;
        var nv = Math.round((normalizedHomeDist() + delta) / hb.step) * hb.step;
        state.shot.homeDistM = Math.max(hb.min, Math.min(hb.max, nv));
        persistSettings(); renderHomeSection(); renderResults();
        break;
      }
      case 'weapon-type': {
        var type = el.getAttribute('data-type');
        if (type !== state.weaponType) { state.weaponType = type; state.shot.zeroM = null; state.shot.sightHeightCm = null; persistSettings(); renderCalcSection(); }
        break;
      }
      case 'lexicon': openLexicon(el.getAttribute('data-topic') || 'bc'); break;
      case 'modal-close': closeModal(); break;
      case 'edit-loading': openLoadingEditor(el.getAttribute('data-type'), el.getAttribute('data-caliber'), el.getAttribute('data-name')); break;
      case 'save-override': saveOverride(el.getAttribute('data-type'), el.getAttribute('data-caliber'), el.getAttribute('data-name')); break;
      case 'copy-custom': saveCustomCopy(el.getAttribute('data-type'), el.getAttribute('data-caliber'), el.getAttribute('data-name')); break;
      case 'estimate-bc': estimateBcFromEditor(el.getAttribute('data-type'), el.getAttribute('data-caliber')); break;
      case 'reset-override':
        delete state.overrides[overrideKey(el.getAttribute('data-type'), el.getAttribute('data-caliber'), el.getAttribute('data-name'))];
        saveEnvelope(APP_ID + '.overrides', state.overrides);
        closeModal(); renderAmmoSelects(); renderCompareSelects(); renderResults(); toast(t('overrideReset')); break;
      case 'new-profile': openProfileModal(null); break;
      case 'edit-profile': openProfileModal(el.getAttribute('data-id')); break;
      case 'save-profile': saveProfile(el.getAttribute('data-id'), el.getAttribute('data-new')); break;
      case 'apply-profile': {
        var p = null;
        state.profiles.forEach(function (q) { if (q.id === el.getAttribute('data-id')) p = q; });
        if (p) {
          state.activeProfileId = p.id; state.weaponType = p.type || 'long';
          if (p.caliber) state.sel[state.weaponType].caliber = p.caliber;
          state.shot.zeroM = p.zeroM != null ? p.zeroM : null;
          state.shot.sightHeightCm = p.sightHeightCm != null ? p.sightHeightCm : null;
          persistSettings(); renderCalcSection(); renderProfiles(); toast(t('profileApplied'));
        }
        break;
      }
      case 'delete-profile': {
        var id = el.getAttribute('data-id'), removed = null;
        state.profiles = state.profiles.filter(function (q) { if (q.id === id) { removed = q; return false; } return true; });
        if (state.activeProfileId === id) state.activeProfileId = null;
        saveEnvelope(APP_ID + '.profiles', state.profiles); renderProfiles(); renderResults();
        toast(t('profileDeleted'), t('undo'), function () {
          if (removed) { state.profiles.push(removed); saveEnvelope(APP_ID + '.profiles', state.profiles); renderProfiles(); renderResults(); toast(t('restored')); }
        });
        break;
      }
      case 'new-log': openLogModal(null); break;
      case 'edit-log': openLogModal(el.getAttribute('data-id')); break;
      case 'save-log': saveLog(el.getAttribute('data-id'), el.getAttribute('data-new')); break;
      case 'log-use-weather': {
        var w = state.lastWeather, input = document.querySelector('#modal-root [data-field="lb.weather"]');
        if (input && w) input.value = fmt(w.tempC, 1) + ' °C, ' + fmt(w.pressureHpa, 0) + ' hPa, ' + fmt(w.humidityPct, 0) + ' %, ' + t('windFrom') + ' ' + fmt(w.windDirDeg, 0) + '° ' + fmt(w.windSpeedMs, 1) + ' m/s';
        else if (!w) toast(t('weatherError'));
        break;
      }
      case 'delete-log': {
        var lid = el.getAttribute('data-id'), gone = null;
        state.logbook = state.logbook.filter(function (q) { if (q.id === lid) { gone = q; return false; } return true; });
        saveEnvelope(APP_ID + '.logbook', state.logbook); renderLogbook();
        toast(t('entryDeleted'), t('undo'), function () {
          if (gone) { state.logbook.unshift(gone); saveEnvelope(APP_ID + '.logbook', state.logbook); renderLogbook(); toast(t('restored')); }
        });
        break;
      }
      case 'gps': requestGps(); break;
      case 'weather': fetchWeather(); break;
      case 'sensor': sensorSnapshot(); break;
      case 'apply-azimuth':
        if (state.sensor) { state.env.azimuthDeg = Math.round(state.sensor.headingDeg); persistSettings(); renderCalcSection(); }
        break;
      case 'export': exportData(el.getAttribute('data-what')); break;
      case 'import': document.getElementById('import-file').click(); break;
      case 'reset-all':
        if (window.confirm(t('resetConfirm'))) {
          ['settings', 'profiles', 'overrides', 'customAmmo', 'logbook'].forEach(function (k) { try { localStorage.removeItem(APP_ID + '.' + k); } catch (e) {} });
          toast(t('resetDone')); setTimeout(function () { location.reload(); }, 600);
        }
        break;
      case 'toast-action': {
        var fn = toastActions[el.getAttribute('data-id')];
        if (fn) { fn(); delete toastActions[el.getAttribute('data-id')]; }
        var te = el.closest('.toast'); if (te) te.remove();
        break;
      }
    }
  }

  function onChange(ev) {
    var el = ev.target.closest('[data-field]');
    if (!el || el.id === 'import-file') return;
    var field = el.getAttribute('data-field');
    var value = el.type === 'checkbox' ? el.checked : el.value;
    switch (field) {
      case 'ammo.caliber': state.sel[state.weaponType].caliber = value; state.sel[state.weaponType].name = null; persistSettings(); renderAmmoSelects(); renderResults(); break;
      case 'ammo.loading': {
        var sel = resolveSelection(state.weaponType, state.sel[state.weaponType]);
        if (sel && sel.list[+value]) state.sel[state.weaponType].name = sel.list[+value].entry.n;
        persistSettings(); renderResults(); break;
      }
      case 'compareOn': state.compareOn = !!value; persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp.type': state.cmp.type = value; state.cmp.caliber = null; state.cmp.name = null; persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp.caliber': state.cmp.caliber = value; state.cmp.name = null; persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp.loading': {
        var cs = resolveSelection(state.cmp.type, state.cmp);
        if (cs && cs.list[+value]) state.cmp.name = cs.list[+value].entry.n;
        persistSettings(); renderResults(); break;
      }
      case 'city': if (value !== '') applyCity(+value); break;
      case 'env.windUnit': state.env.windUnit = value; persistSettings(); renderCalcSection(); renderHomeSection(); break;
      case 'env.windSpeed': {
        var v = num(value);
        state.env.windSpeedMs = v === null ? 0 : (state.env.windUnit === 'kmh' ? v / 3.6 : v);
        persistSettings(); renderResults(); syncCalcEnvInputs(); renderHomeSection(); break;
      }
      case 'env.tempC': state.env.tempC = num(value); persistSettings(); renderResults(); syncCalcEnvInputs(); renderHomeSection(); break;
      case 'env.pressureHpa': state.env.pressureHpa = num(value); persistSettings(); renderResults(); syncCalcEnvInputs(); renderHomeSection(); break;
      case 'env.humidityPct': state.env.humidityPct = num(value); persistSettings(); renderResults(); syncCalcEnvInputs(); renderHomeSection(); break;
      case 'env.altitudeM': state.env.altitudeM = num(value); persistSettings(); renderResults(); syncCalcEnvInputs(); renderHomeSection(); break;
      case 'env.latitudeDeg': state.env.latitudeDeg = num(value); persistSettings(); renderResults(); break;
      case 'env.azimuthDeg': state.env.azimuthDeg = num(value); persistSettings(); renderResults(); break;
      case 'env.shotAngleDeg': state.env.shotAngleDeg = num(value); persistSettings(); renderResults(); break;
      case 'env.enableCoriolis': state.env.enableCoriolis = !!value; persistSettings(); renderResults(); break;
      case 'env.enableEotvos': state.env.enableEotvos = !!value; persistSettings(); renderResults(); break;
      case 'env.enableSpinDrift': state.env.enableSpinDrift = !!value; persistSettings(); renderResults(); break;
      case 'env.enableTranssonic': state.env.enableTranssonic = !!value; persistSettings(); renderResults(); break;
      case 'showEffects': state.showEffects = !!value; persistSettings(); renderResults(); break;
      case 'shot.zeroDisplay': {
        var z = num(value);
        state.shot.zeroM = z === null ? null : (isImp() ? B.convert.ydToM(z) : z);
        persistSettings(); renderResults(); break;
      }
      case 'shot.sightHeightCm': state.shot.sightHeightCm = num(value); persistSettings(); renderResults(); break;
      case 'shot.homeDistM': {
        var hb2 = heroDistBounds();
        var hv = num(value);
        if (hv === null) hv = hb2.def;
        hv = Math.round(hv / hb2.step) * hb2.step;
        state.shot.homeDistM = Math.max(hb2.min, Math.min(hb2.max, hv));
        persistSettings(); renderHomeSection(); renderResults(); break;
      }
      case 'shot.clickUnit': state.shot.clickUnit = value; persistSettings(); renderResults(); break;
      case 'shot.dragModel': state.shot.dragModel = value; persistSettings(); renderResults(); break;
      case 'shot.extended': state.shot.extended = !!value; persistSettings(); renderResults(); break;
      case 'shot.show25': state.shot.show25 = !!value; persistSettings(); renderResults(); break;
      case 'set.lang': state.lang = value; persistSettings(); buildShell(); break;
      case 'set.units': state.units = value; persistSettings(); buildShell(); break;
      case 'set.theme': state.theme = value; document.getElementById('app').setAttribute('data-theme', value); persistSettings(); buildShell(); break;
      case 'set.view': state.view = value; document.getElementById('app').setAttribute('data-view', value); persistSettings(); buildShell(); break;
      case 'pf.type': {
        var calSel = document.querySelector('#modal-root [data-field="pf.caliber"]');
        if (calSel) calSel.innerHTML = calibersOf(value).map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
        break;
      }
      default: break;
    }
  }

  function onInput(ev) {
    var el = ev.target.closest('[data-field]');
    if (!el) return;
    var field = el.getAttribute('data-field');
    if (field === 'env.windAngleDeg') {
      state.env.windAngleDeg = num(el.value) || 0;
      /* id "wind-angle-val" existiert doppelt (Home zuerst, s. renderHomeSection):
       * alle Labels aktualisieren. Kein renderHomeSection hier — das wuerde das
       * Wind-Dial waehrend des Ziehens zerstoeren; die Hero-Werte zieht
       * renderResults ueber updateHero nach. */
      document.querySelectorAll('[id="wind-angle-val"]').forEach(function (lbl) {
        lbl.textContent = fmt(state.env.windAngleDeg, 0) + '°';
      });
      persistSettings(); renderResults();
    } else if (field === 'pf.barrelIn') {
      var hint = document.querySelector('#modal-root .hint'), mm = num(el.value);
      if (hint) hint.textContent = t('barrelMmHint') + (mm != null ? fmt(mm * 25.4, 0) + ' mm' : '–');
    }
  }

  function boot() {
    root = document.getElementById('app');
    if (!root) return;
    if (!B || !B4) { root.innerHTML = '<div class="db-error" role="alert">' + esc(t('engineError')) + '</div>'; return; }
    restoreState();
    validateDatabases();
    root.setAttribute('data-theme', state.theme);
    root.setAttribute('data-view', state.view);
    buildShell();
    /* ux-bluetooth.js: Boot-Nachlauf gemäß Modul-Vertrag (Noop ohne Web Bluetooth). */
    if (window.UXBluetooth && window.UXBluetooth.runOnBoot) window.UXBluetooth.runOnBoot();
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeModal(); });
    document.getElementById('import-file').addEventListener('change', function (ev) {
      if (ev.target.files && ev.target.files[0]) importFile(ev.target.files[0]);
      ev.target.value = '';
    });
    setTimeout(function () {
      try { state.selfTest = B.selfTest(); } catch (e) { state.selfTest = null; }
      try { state.test4 = selfTest4(); } catch (e) { state.test4 = null; }
      renderSettings();
    }, 60);
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  function renderCompareSelects() {
    var box = document.getElementById('compare-selects');
    if (!box || !state.dbOk) return;
    if (!state.compareOn) { box.innerHTML = ''; return; }
    var sel = resolveSelection(state.cmp.type, state.cmp);
    box.innerHTML = '<div class="compare-box"><span class="field-label">' + esc(t('compareWith')) + '</span>' +
      selectHtml('cmp.type', [{ value: 'long', label: t('tabLong') }, { value: 'short', label: t('tabShort') }], state.cmp.type) +
      selectHtml('cmp.caliber', calibersOf(state.cmp.type).map(function (c) { return { value: c, label: c }; }), sel ? sel.caliber : '') +
      selectHtml('cmp.loading', (sel ? sel.list : []).map(function (l, i) {
        return { value: i, label: (l.entry.custom ? t('ownPrefix') : '') + l.entry.n + (l.entry.generic === true ? ' · ' + t('genericBadge') : '') };
      }), sel ? sel.index : 0) + '</div>';
  }

  function renderResults() {
    var box = document.getElementById('results');
    if (!box) return;
    if (!state.dbOk) { box.innerHTML = ''; return; }
    var calcA = calcFor(resolveSelection(state.weaponType, state.sel[state.weaponType]));
    var calcB = state.compareOn ? calcFor(resolveSelection(state.cmp.type, state.cmp)) : null;
    window.SniperData = { units: state.units, clickUnit: state.shot.clickUnit, homeDistM: state.shot.homeDistM, zeroM: calcA ? calcA.zeroM : null, A: calcA, B: calcB,
      v0Used: calcA ? calcA.v0Used : null, v0Ref: calcA ? calcA.v0Ref : null,
      barrelRefMm: calcA ? calcA.barrelRefMm : null, barrelUserMm: calcA ? calcA.barrelUserMm : null,
      barrelDeltaMs: calcA ? calcA.barrelDeltaMs : null, refRows: calcA ? calcA.refRows : null };
    var html = resultCard(calcA, 'A');
    if (calcB) html += resultCard(calcB, 'B');
    box.innerHTML = '<div class="results-grid' + (state.compareOn ? ' two' : '') + '">' + html + '</div>';
    /* Startbildschirm-Werte mitziehen (guarded: #hero-values ggf. noch nicht gebaut). */
    updateHero(calcA);
  }

  function renderWeatherCard() {
    var box = document.getElementById('weather-card');
    if (!box) return;
    var w = state.lastWeather;
    if (!w) { box.innerHTML = state.env.locationName ? '<p class="hint">📍 ' + esc(state.env.locationName) + '</p>' : ''; return; }
    box.innerHTML = '<div class="mini-card"><strong>' + esc(t('weatherAt')) + ' ' + esc(w.location || '') + ' · ' + esc(w.time || '') + '</strong>' +
      '<div class="chips">' + chip('°C', fmt(w.tempC, 1)) + chip('hPa', fmt(w.pressureHpa, 1)) + chip('%', fmt(w.humidityPct, 0)) +
      chip(t('windFrom'), fmt(w.windDirDeg, 0) + '° · ' + fmt(w.windSpeedMs, 1) + ' m/s') + '</div></div>';
  }

  function renderSensorCard() {
    var box = document.getElementById('sensor-card');
    if (!box) return;
    var s = state.sensor;
    if (!s) { box.innerHTML = ''; return; }
    var cls = s.spreadDeg < 3 ? 'green' : (s.spreadDeg < 8 ? 'yellow' : 'red');
    box.innerHTML = '<div class="mini-card sensor-card"><span class="sensor-dot ' + cls + '"></span><span>' +
      esc(t('sensorHeading')) + ': <b>' + fmt(s.headingDeg, 1) + '°</b> · ' + esc(t('sensorSpread')) + ': <b>' + fmt(s.spreadDeg, 1) + '°</b></span>' +
      '<button class="btn btn-small" data-action="apply-azimuth">' + esc(t('applyAzimuth')) + '</button></div>';
  }

  function renderProfiles() {
    var sec = document.getElementById('sec-profiles');
    if (!sec) return;
    var cards = state.profiles.map(function (p) {
      var mm = p.barrelIn != null ? p.barrelIn * 25.4 : null;
      return '<article class="card profile-card' + (p.id === state.activeProfileId ? ' active-profile' : '') + '">' +
        '<header><h3>' + esc(p.name) + '</h3>' + (p.id === state.activeProfileId ? '<span class="badge badge-accent">' + esc(t('activeProfile')) + '</span>' : '') + '</header>' +
        '<div class="chips">' + chip(t('weaponType'), p.type === 'short' ? t('tabShort') : t('tabLong')) +
        chip(t('caliber'), p.caliber || '–') + chip(t('barrelIn'), fmt(p.barrelIn, 1) + ' in · ' + fmt(mm, 0) + ' mm') +
        chip(t('twist'), p.twistIn != null ? fmt(p.twistIn, 1) : '–') +
        chip(t('twistDir'), p.twistDir === 'L' ? 'L' : 'R') +
        chip(t('bulletLength'), p.bulletLengthMm != null ? fmt(p.bulletLengthMm, 1) + ' mm' : '–') +
        chip(t('zero'), p.zeroM != null ? dispDist(p.zeroM) + ' ' + distUnit() : '–') + '</div>' +
        '<div class="btn-row"><button class="btn" data-action="apply-profile" data-id="' + p.id + '">' + esc(t('applyProfile')) + '</button>' +
        '<button class="btn btn-ghost" data-action="edit-profile" data-id="' + p.id + '">' + esc(t('edit')) + '</button>' +
        '<button class="btn btn-danger" data-action="delete-profile" data-id="' + p.id + '">' + esc(t('delete')) + '</button></div></article>';
    }).join('');
    sec.innerHTML = '<div class="section-head"><h2>' + esc(t('profiles')) + '</h2>' +
      '<button class="btn btn-primary" data-action="new-profile">＋ ' + esc(t('newProfile')) + '</button></div>' +
      (cards || '<div class="card"><p class="hint">' + esc(t('noProfiles')) + '</p></div>');
  }

  function renderLogbook() {
    var sec = document.getElementById('sec-log');
    if (!sec) return;
    var rows = state.logbook.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }).map(function (e) {
      return '<article class="card log-card"><header><h3>' + esc(e.date || '–') + ' · ' + esc(e.weapon || '–') + '</h3>' +
        '<div class="btn-row"><button class="btn btn-ghost btn-small" data-action="edit-log" data-id="' + e.id + '">' + esc(t('edit')) + '</button>' +
        '<button class="btn btn-danger btn-small" data-action="delete-log" data-id="' + e.id + '">' + esc(t('delete')) + '</button></div></header>' +
        '<div class="chips">' + chip(t('ammo'), e.ammo || '–') +
        chip(t('distance'), e.distanceM != null ? dispDist(e.distanceM) + ' ' + distUnit() : '–') +
        chip(t('groupSize'), e.groupCm != null ? dispLen(e.groupCm) + ' ' + lenUnit() : '–') + '</div>' +
        (e.weather ? '<p class="hint">☁ ' + esc(e.weather) + '</p>' : '') +
        (e.note ? '<p class="log-note">' + esc(e.note) + '</p>' : '') + '</article>';
    }).join('');
    sec.innerHTML = '<div class="section-head"><h2>' + esc(t('logbook')) + '</h2>' +
      '<button class="btn btn-primary" data-action="new-log">＋ ' + esc(t('newEntry')) + '</button></div>' +
      (rows || '<div class="card"><p class="hint">' + esc(t('noEntries')) + '</p></div>');
  }

  function renderSettings() {
    var sec = document.getElementById('sec-settings');
    if (!sec) return;
    var vl = typeof window.AMMO_DB_VERSION_LONG === 'string' ? window.AMMO_DB_VERSION_LONG : '–';
    var vs = typeof window.AMMO_DB_VERSION_SHORT === 'string' ? window.AMMO_DB_VERSION_SHORT : '–';
    var stub = vl.indexOf('stub') === 0 || vs.indexOf('stub') === 0;
    var testHtml = '';
    if (state.selfTest) {
      testHtml += state.selfTest.results.map(function (r) {
        var checks = r.checks.map(function (c) {
          return '<li class="' + (c.ok ? 'ok' : 'fail') + '">' + esc(c.label) + ': <b>' + fmt(c.value, 3) + ' ' + esc(c.unit) + '</b> <span class="hint">[' + fmt(c.expectedMin, 2) + ' … ' + fmt(c.expectedMax, 2) + ']</span></li>';
        }).join('');
        return '<div class="test-case"><span class="badge ' + (r.passed ? 'badge-ok' : 'badge-warn') + '">' + esc(r.passed ? t('testPassed') : t('testFailed')) + '</span> <b>' + esc(r.name) + '</b><ul>' + checks + '</ul></div>';
      }).join('');
    }
    if (state.test4) {
      testHtml += '<div class="test-case"><span class="badge ' + (state.test4.passed ? 'badge-ok' : 'badge-warn') + '">' + esc(state.test4.passed ? t('testPassed') : t('testFailed')) + '</span> <b>4DOF</b><ul>' +
        state.test4.checks.map(function (c) { return '<li class="' + (c.ok ? 'ok' : 'fail') + '">' + esc(c.label) + ': <b>' + fmt(c.value, 4) + ' ' + esc(c.unit) + '</b></li>'; }).join('') + '</ul></div>';
    }
    var K = (B4 && B4.constants) || {};
    sec.innerHTML =
      '<div class="card"><h3>' + esc(t('language')) + ' · ' + esc(t('units')) + ' · ' + esc(t('theme')) + ' · ' + esc(t('view')) + '</h3><div class="field-grid">' +
      '<label class="field"><span class="field-label">' + esc(t('language')) + '</span>' + selectHtml('set.lang', [{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }], state.lang) + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('units')) + '</span>' + selectHtml('set.units', [{ value: 'metric', label: t('metric') }, { value: 'imperial', label: t('imperial') }], state.units) + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('theme')) + '</span>' + selectHtml('set.theme', [{ value: 'dark', label: t('dark') }, { value: 'light', label: t('light') }], state.theme) + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('view')) + '</span>' + selectHtml('set.view', [{ value: 'full', label: t('viewFull') }, { value: 'compact', label: t('viewCompact') }], state.view) + '</label>' +
      '</div></div>' +
      '<div class="card"><h3>' + esc(t('engineInfo')) + '</h3><div class="chips">' + chip('4DOF', B4 ? B4.version : '–') +
      chip('DRAG_NORM', fmt(K.DRAG_NORM, 3)) + chip('K_MAGNUS', fmt(K.K_MAGNUS, 3)) + chip('Δt', fmt(K.DT, 4) + ' s') +
      chip('Cd-Quelle', B && B.source ? 'BRL/JBM' : '–') + '</div></div>' +
      '<div class="card"><h3>' + esc(t('dbVersions')) + '</h3><div class="chips">' + chip(t('dbLong'), vl) + chip(t('dbShort'), vs) + '</div>' +
      (stub ? '<div class="notice notice-warn">' + esc(t('stubWarning')) + '</div>' : '') +
      (!state.dbOk ? '<div class="notice notice-warn">' + esc(t('dbError')) + '</div>' : '') + '</div>' +
      '<div class="card"><h3>' + esc(t('selfTest')) + '</h3>' + (testHtml || '<p class="hint">…</p>') + '</div>' +
      '<div class="card"><h3>' + esc(t('dataManagement')) + '</h3><div class="btn-row wrap">' +
      '<button class="btn" data-action="export" data-what="profiles">⬇ ' + esc(t('exportProfiles')) + '</button>' +
      '<button class="btn" data-action="export" data-what="overrides">⬇ ' + esc(t('exportOverrides')) + '</button>' +
      '<button class="btn" data-action="export" data-what="logbook">⬇ ' + esc(t('exportLogbook')) + '</button>' +
      '<button class="btn" data-action="export" data-what="all">⬇ ' + esc(t('exportAll')) + '</button>' +
      '<button class="btn btn-primary" data-action="import">⬆ ' + esc(t('importData')) + '</button>' +
      '<button class="btn btn-danger" data-action="reset-all">🗑 ' + esc(t('resetAll')) + '</button></div></div>' +
      '<div class="card" id="bt-settings"></div>' +
      '<div class="card"><p class="hint">' + esc(t('disclaimer')) + '</p></div>';
    /* Bluetooth-Modul (ux-bluetooth.js) füllt den Platzhalter nach jedem Re-Render. */
    if (window.UXBluetooth && window.UXBluetooth.refresh) window.UXBluetooth.refresh();
  }
})();
