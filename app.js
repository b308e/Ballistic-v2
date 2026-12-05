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
    navCalc: ['Rechner', 'Calculator'], navProfiles: ['Profile', 'Profiles'],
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
    seedNote: ['Erstinitialisierung: Beispiel-Einträge angelegt.', 'First run: example entries created.']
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
    lang: 'de', units: 'metric', theme: 'dark', view: 'auto', section: 'calc',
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
    shot: { zeroM: null, sightHeightCm: null, clickUnit: 'mil01', dragModel: 'G1', extended: false, show25: false },
    showEffects: false,
    profiles: [], activeProfileId: null, overrides: {}, logbook: [],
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
    }
    var p = loadEnvelope(APP_ID + '.profiles');
    state.profiles = p && Array.isArray(p.data) ? p.data : [];
    var o = loadEnvelope(APP_ID + '.overrides');
    state.overrides = o && o.data && typeof o.data === 'object' ? o.data : {};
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

  function loadingsOf(type, caliber) {
    if (!state.dbOk) return [];
    var base = (dbOf(type) || {})[caliber];
    if (!Array.isArray(base)) return [];
    var list = base.map(function (e, i) {
      var merged = JSON.parse(JSON.stringify(e));
      var ov = state.overrides[overrideKey(type, caliber, e.n)];
      var overridden = false;
      if (ov && ov.fields) {
        overridden = true;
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
      return { entry: merged, overridden: overridden, baseIndex: i };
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
      bcUsed: null, dragModel: 'G1', muzzleEnergyJ: null, zeroM: null, sightHeightCm: null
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
    var weightGr = num(e.g);
    var diamIn = num(meta.diameterInch);
    var twistIn = profile && profile.twistIn != null ? num(profile.twistIn) : null;

    var lengthMm = num(e.bulletLengthMm);
    if (lengthMm === null && profile && profile.bulletLengthMm != null) lengthMm = num(profile.bulletLengthMm);

    var canSg = weightGr !== null && diamIn !== null && twistIn !== null && twistIn !== 0 && lengthMm !== null;
    out.noLength = !canSg;

    var inputs = {
      v0Ms: num(e.v0), bc: bc, bcForm: form,
      weightGr: weightGr !== null ? weightGr : 1,
      diameterIn: diamIn !== null ? diamIn : 0.308,
      twistIn: twistIn !== null && twistIn !== 0 ? twistIn : 10,
      latitudeDeg: num(state.env.latitudeDeg) != null ? num(state.env.latitudeDeg) : 0,
      azimuthDeg: num(state.env.azimuthDeg) || 0,
      inclDeg: num(state.env.shotAngleDeg) || 0,
      tempC: num(state.env.tempC) != null ? num(state.env.tempC) : 15,
      pressureHpa: num(state.env.pressureHpa) != null ? num(state.env.pressureHpa) : 1013.25,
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
    if (canSg) inputs.bulletLengthIn = lengthMm / 25.4;

    out.zeroM = zeroM;
    out.sightHeightCm = sightCm;
    out.bcUsed = bc;
    out.dragModel = model;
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
    if (calcOut.warnings.length) notices += '<div class="notice notice-muted">' + esc(calcOut.warnings.join(' · ')) + '</div>';

    var showFx = state.showEffects;
    var clickLabel = state.shot.clickUnit === 'moa25' ? '¼ MOA' : '0.1 MIL';
    var calcRows = '', refRows = '';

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
        '<th>' + esc(t('time')) + ' (s)</th>' +
        '<th>' + esc(t('drift')) + ' (' + lenUnit() + ')</th>' + fxHead +
        '<th>' + esc(t('clicks')) + ' (' + clickLabel + ')</th></tr></thead><tbody>' +
        '<tr class="muzzle-row"><td class="num">0</td>' +
        '<td class="num">' + dispVel(e.v0) + '</td>' +
        '<td class="num">' + dispEn(calcOut.muzzleEnergyJ) + '</td>' +
        '<td class="num">' + dispLen(calcOut.sightHeightCm) + '</td>' +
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
      chip('V0', dispVel(e.v0) + ' ' + velUnit()) +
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
      '<section class="section" id="sec-calc"></section>' +
      '<section class="section" id="sec-profiles"></section>' +
      '<section class="section" id="sec-log"></section>' +
      '<section class="section" id="sec-settings"></section>' +
      '</main>' +
      '<div class="disclaimer-bar"><span>' + esc(t('disclaimer')) + '</span></div>' +
      '<nav class="bottomnav">' +
      navBtn('calc', '⌖', t('navCalc')) + navBtn('profiles', '🗂', t('navProfiles')) +
      navBtn('log', '✎', t('navLog')) + navBtn('settings', '⚙', t('navSettings')) +
      '</nav>' +
      '<div id="modal-root"></div><div id="toast-root" aria-live="polite"></div>' +
      '<input type="file" id="import-file" accept="application/json,.json" hidden>';
    renderCalcSection(); renderProfiles(); renderLogbook(); renderSettings();
    showSection(state.section);
  }

  function navBtn(sec, icon, label) {
    return '<button class="nav-btn' + (state.section === sec ? ' active' : '') + '" data-action="nav" data-section="' + sec + '">' +
      '<span class="nav-icon">' + icon + '</span><span>' + esc(label) + '</span></button>';
  }

  function showSection(sec) {
    state.section = sec;
    ['calc', 'profiles', 'log', 'settings'].forEach(function (s) {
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

  function renderAmmoSelects() {
    var box = document.getElementById('ammo-selects');
    if (!box || !state.dbOk) return;
    var sel = resolveSelection(state.weaponType, state.sel[state.weaponType]);
    var loadings = sel ? sel.list : [];
    box.innerHTML =      '<label class="field"><span class="field-label">' + esc(t('caliber')) + '</span>' +
      selectHtml('ammo.caliber', calibersOf(state.weaponType).map(function (c) { return { value: c, label: c }; }), sel ? sel.caliber : '') + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('loading')) + '</span>' +
      selectHtml('ammo.loading', loadings.map(function (l, i) {
        return { value: i, label: l.entry.n + (l.entry.generic === true ? ' · ' + t('genericBadge') : '') + (l.overridden ? ' · ' + t('overrideActive') : '') };
      }), sel ? sel.index : 0) + '</label>';
  }
      '<label class="field"><span
