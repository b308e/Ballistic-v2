

===== app.js (2515 Zeilen, 142807 Bytes) =====

```javascript
/* ============================================================================
 * app.js — Anwendungslogik der Ballistik-PWA
 * ----------------------------------------------------------------------------
 * Vanilla JS, kein Framework. Kommentare Deutsch, Variablen Englisch.
 * Diese Datei enthält KEINE Munitionsdaten. Sie nutzt ausschließlich die
 * extern geladenen Dateien ammo-db-long.js und ammo-db-short.js.
 * Die Basis-DB wird nie verändert; Nutzer-Overrides liegen in LocalStorage.
 * Fehlende Werte sind null und werden als Strich angezeigt, niemals als 0.
 * ==========================================================================*/
(function () {
  'use strict';

  var B = window.Ballistics;
  var STORAGE_VERSION = 2;
  var APP_ID = 'sniper-ballistik';

  /* --------------------------------------------------------------------------
   * i18n — Wörterbuch Deutsch/Englisch. Format: key: [de, en]
   * ------------------------------------------------------------------------*/
  var I18N = {
    appTitle: ['Sniper Ballistik', 'Sniper Ballistics'],
    tagline: ['Offline-Flugbahnrechner', 'Offline trajectory calculator'],
    navCalc: ['Rechner', 'Calculator'],
    navFast: ['Schnell', 'Fast'],
    navLocations: ['Standorte', 'Locations'],
    navProfiles: ['Profile', 'Profiles'],
    navLog: ['Logbuch', 'Logbook'],
    navSettings: ['Einstellungen', 'Settings'],
    lexicon: ['Lexikon', 'Lexicon'],
    theme: ['Design', 'Theme'],
    dark: ['Dunkel', 'Dark'],
    light: ['Hell', 'Light'],
    language: ['Sprache', 'Language'],
    units: ['Einheiten', 'Units'],
    metric: ['Metrisch', 'Metric'],
    imperial: ['Imperial', 'Imperial'],
    view: ['Ansicht', 'View'],
    viewFull: ['PC / Tablet', 'PC / Tablet'],
    viewCompact: ['Smartphone kompakt', 'Phone compact'],
    viewportMode: ['Geräteansicht simulieren', 'Simulate device width'],
    vpAuto: ['Auto (volle Breite)', 'Auto (full width)'],
    vpDesktop: ['Desktop (1920px)', 'Desktop (1920px)'],
    vpTablet: ['Tablet (768px)', 'Tablet (768px)'],
    vpMobile: ['Mobile (375px)', 'Mobile (375px)'],
    tabLong: ['Langwaffen', 'Long guns'],
    tabShort: ['Kurzwaffen', 'Handguns'],
    caliber: ['Kaliber', 'Caliber'],
    loading: ['Laborierung', 'Load'],
    genericBadge: ['Generisch, historisch, Hirtenberger 2002', 'Generic, historical, Hirtenberger 2002'],
    compare: ['Vergleichsmodus', 'Compare mode'],
    compareWith: ['Vergleich mit', 'Compare with'],
    weaponType: ['Waffentyp', 'Weapon type'],
    env: ['Umgebung & Wetter', 'Environment & weather'],
    temperature: ['Temperatur (°C)', 'Temperature (°C)'],
    pressure: ['Luftdruck (hPa)', 'Pressure (hPa)'],
    humidity: ['Luftfeuchte (%)', 'Humidity (%)'],
    altitude: ['Höhe ü. NN (m)', 'Altitude ASL (m)'],
    windSpeed: ['Windgeschwindigkeit', 'Wind speed'],
    windUnit: ['Windeinheit', 'Wind unit'],
    windDir: ['Windrichtung (° relativ)', 'Wind direction (° relative)'],
    windDirHint: ['0 = Gegenwind, 90 = von rechts, 180 = Rückenwind, 270 = von links', '0 = headwind, 90 = from right, 180 = tailwind, 270 = from left'],
    latitude: ['Breitengrad (°)', 'Latitude (°)'],
    azimuth: ['Schussrichtung / Azimut (°)', 'Shot direction / azimuth (°)'],
    shotAngle: ['Schusswinkel bergauf/-ab (°)', 'Shot angle up/down (°)'],
    coriolis: ['Coriolis & Eötvös', 'Coriolis & Eötvös'],
    spinDrift: ['Spin Drift', 'Spin drift'],
    shotSetup: ['Schuss-Setup', 'Shot setup'],
    zero: ['Zero-Entfernung', 'Zero distance'],
    sightHeight: ['Visierhöhe über Lauf (cm)', 'Sight height over bore (cm)'],
    clickUnit: ['Klickwert', 'Click value'],
    dragModel: ['Drag-Modell', 'Drag model'],
    extendedRange: ['Berechnung bis 1000 m', 'Compute up to 1000 m'],
    show25: ['25-m-Zeile aus refExtra', '25 m row from refExtra'],
    results: ['Ergebnisse', 'Results'],
    computedTable: ['Berechnet (Physik-Engine)', 'Computed (physics engine)'],
    refTable: ['Hersteller-Referenz (DB)', 'Manufacturer reference (DB)'],
    distance: ['Distanz', 'Distance'],
    velocity: ['Geschwindigkeit', 'Velocity'],
    energy: ['Energie', 'Energy'],
    drop: ['Treffpunkt', 'Drop'],
    time: ['Flugzeit', 'Time'],
    drift: ['Abdrift', 'Drift'],
    correction: ['Korrektur', 'Correction'],
    clicks: ['Klicks', 'Clicks'],
    muzzle: ['Mündung (V0 / E0)', 'Muzzle (V0 / E0)'],
    mrd: ['MRD', 'MRD'],
    gee: ['GEE', 'GEE'],
    diff: ['Differenz', 'Difference'],
    refOnlyNotice: ['Für diese Laborierung ist kein BC angegeben, daher keine Berechnung, nur Referenzwerte.', 'No BC is given for this load, therefore no computation, reference values only.'],
    noV0Notice: ['Kein Mündungswert, keine Berechnung möglich.', 'No muzzle velocity, computation not possible.'],
    unverified: ['Unverifiziert', 'Unverified'],
    verified: ['Verifiziert', 'Verified'],
    overrideActive: ['Override aktiv', 'Override active'],
    editLoading: ['Laborierung editieren', 'Edit load'],
    resetOverride: ['Override löschen', 'Reset override'],
    saveOverride: ['Override speichern', 'Save override'],
    overrideSaved: ['Override gespeichert. Basis-DB bleibt unverändert.', 'Override saved. Base DB remains untouched.'],
    overrideReset: ['Override gelöscht.', 'Override deleted.'],
    loadingEditor: ['Laborierungs-Editor', 'Load editor'],
    editorHint: ['Leere Felder werden als null gespeichert und als Strich angezeigt. Die Basis-DB bleibt unverändert.', 'Empty fields are stored as null and shown as a dash. The base DB stays untouched.'],
    weight: ['Geschossgewicht (gr)', 'Bullet weight (gr)'],
    prefillWeight: ['Vorbelegung: Standardgewicht des Kalibers', 'Prefilled with caliber standard weight'],
    bcG1: ['BC G1', 'BC G1'],
    bcG7: ['BC G7', 'BC G7'],
    v0: ['V0 (m/s)', 'V0 (m/s)'],
    barrel: ['Lauflänge', 'Barrel length'],
    barrelDb: ['DB-Lauflänge (mm)', 'DB barrel (mm)'],
    refValues: ['Referenzwerte (50er-Raster)', 'Reference values (50 m grid)'],
    dropValues: ['Treffpunkt aus DB (cm)', 'Point of impact from DB (cm)'],
    zeroOfRef: ['Zero der Treffpunkt-Tabelle', 'Zero of the drop table'],
    sourceNote: ['Quelle', 'Source'],
    profiles: ['Waffenprofile', 'Weapon profiles'],
    newProfile: ['Neues Profil', 'New profile'],
    profileName: ['Profilname', 'Profile name'],
    barrelIn: ['Lauflänge (Zoll)', 'Barrel length (inch)'],
    barrelMmHint: ['Intern in mm: ', 'Internally in mm: '],
    twist: ['Drall (Zoll/Umdrehung, negativ = links)', 'Twist (inch/turn, negative = left)'],
    applyProfile: ['Anwenden', 'Apply'],
    saveProfile: ['Profil speichern', 'Save profile'],
    deleteProfile: ['Profil löschen', 'Delete profile'],
    profileSaved: ['Profil gespeichert.', 'Profile saved.'],
    profileDeleted: ['Profil gelöscht.', 'Profile deleted.'],
    profileApplied: ['Profil angewendet.', 'Profile applied.'],
    activeProfile: ['Aktives Profil', 'Active profile'],
    noProfiles: ['Noch keine Waffenprofile. Lege eines an.', 'No weapon profiles yet. Create one.'],
    undo: ['Rückgängig', 'Undo'],
    restored: ['Wiederhergestellt.', 'Restored.'],
    logbook: ['Schusslogbuch', 'Shot logbook'],
    newEntry: ['Neuer Eintrag', 'New entry'],
    date: ['Datum', 'Date'],
    weapon: ['Waffe', 'Weapon'],
    ammo: ['Munition', 'Ammunition'],
    groupSize: ['Streukreis', 'Group size'],
    weather: ['Wetter', 'Weather'],
    note: ['Notiz', 'Note'],
    saveEntry: ['Eintrag speichern', 'Save entry'],
    entrySaved: ['Eintrag gespeichert.', 'Entry saved.'],
    entryDeleted: ['Eintrag gelöscht.', 'Entry deleted.'],
    noEntries: ['Noch keine Einträge.', 'No entries yet.'],
    useWeather: ['Wetter übernehmen', 'Use current weather'],
    fetchWeather: ['Wetter holen', 'Fetch weather'],
    weatherLoaded: ['Wetter geladen und übernommen.', 'Weather loaded and applied.'],
    weatherError: ['Wetter nicht verfügbar. Manuelle Eingabe nutzen.', 'Weather unavailable. Use manual input.'],
    weatherAt: ['Wetter von', 'Weather from'],
    gps: ['GPS', 'GPS'],
    gpsOk: ['Position übernommen.', 'Position applied.'],
    gpsError: ['GPS nicht verfügbar. Stadt aus der Liste wählen.', 'GPS unavailable. Pick a city from the list.'],
    cityFallback: ['Geo-Fallback: Stadt wählen', 'Geo fallback: pick a city'],
    chooseCity: ['— Stadt wählen —', '— Pick a city —'],
    sensorSnapshot: ['Kompass-Snapshot', 'Compass snapshot'],
    sensorRunning: ['Messe… 5 Werte in 2 s', 'Measuring… 5 samples in 2 s'],
    sensorNone: ['Kein Kompass-Sensor verfügbar.', 'No compass sensor available.'],
    sensorPermission: ['Sensor-Zugriff verweigert.', 'Sensor permission denied.'],
    sensorSpread: ['Streuung', 'Spread'],
    sensorHeading: ['Mittelwert', 'Circular mean'],
    applyAzimuth: ['Als Azimut übernehmen', 'Apply as azimuth'],
    settings: ['Einstellungen', 'Settings'],
    dbVersions: ['Datenbank-Versionen', 'Database versions'],
    dbLong: ['DB Lang', 'DB long'],
    dbShort: ['DB Kurz', 'DB short'],
    stubWarning: ['Stub-DB aktiv — echte DB-Dateien einspielen und Cache-Version in sw.js erhöhen.', 'Stub DB active — deploy real DB files and bump cache version in sw.js.'],
    selfTest: ['Physik-Selbsttest', 'Physics self-test'],
    testPassed: ['Bestanden', 'Passed'],
    testFailed: ['Fehlgeschlagen', 'Failed'],
    dataManagement: ['Daten: Export / Import', 'Data: export / import'],
    exportProfiles: ['Profile exportieren', 'Export profiles'],
    exportOverrides: ['Overrides exportieren', 'Export overrides'],
    exportLogbook: ['Logbuch exportieren', 'Export logbook'],
    exportAll: ['Alles exportieren', 'Export everything'],
    importData: ['JSON importieren', 'Import JSON'],
    importOk: ['Import erfolgreich.', 'Import successful.'],
    importError: ['Import fehlgeschlagen: ungültiges Format.', 'Import failed: invalid format.'],
    resetAll: ['Alle lokalen Daten löschen', 'Delete all local data'],
    resetConfirm: ['Wirklich alle Profile, Overrides, Logbuch und Einstellungen löschen?', 'Really delete all profiles, overrides, logbook and settings?'],
    resetDone: ['Lokale Daten gelöscht.', 'Local data deleted.'],
    disclaimer: ['DB-Werte sind Herstellerangaben und Richtwerte. Sie variieren je nach Waffe, Lauflänge, Temperatur, Los und Ladung. Alle berechneten Werte sind Näherungen. Verifiziere mit echten Schussdaten.', 'DB values are manufacturer data and approximations. They vary with weapon, barrel length, temperature, lot and charge. All computed values are approximations. Verify with real shot data.'],
    dbError: ['ammo-db-long.js oder ammo-db-short.js nicht gefunden oder falsches Format. Bitte echte DB-Datei einspielen.', 'ammo-db-long.js or ammo-db-short.js not found or wrong format. Please deploy the real DB file.'],
    miller: ['Miller-Sg', 'Miller Sg'],
    stabil: ['stabil', 'stable'],
    grenzwertig: ['grenzwertig', 'marginal'],
    instabil: ['instabil', 'unstable'],
    densityAlt: ['Dichtehöhe', 'Density altitude'],
    airDensity: ['Luftdichte', 'Air density'],
    soundSpeed: ['Schallgeschwindigkeit', 'Speed of sound'],
    transsonic: ['Transsonisch ab', 'Transsonic from'],
    subsonic: ['Unterschall ab', 'Subsonic from'],
    rifleman: ["Rifleman's Rule", "Rifleman's rule"],
    riflemanHint: ['Bergauf/Bergab: Halte dich an die horizontale Äquivalenzdistanz in der Tabelle.', 'Uphill/downhill: hold for the horizontal equivalent distance in the table.'],
    slant: ['Schräg', 'Slant'],
    horizontal: ['Horizontal', 'Horizontal'],
    close: ['Schließen', 'Close'],
    cancel: ['Abbrechen', 'Cancel'],
    /* Accordion (Rechner-Tab) + Effekt-Anzeige */
    ammoPanel: ['Munition & Vergleich', 'Ammo & compare'],
    accordionCollapse: ['Abschnitt zuklappen', 'Collapse section'],
    accordionExpand: ['Abschnitt aufklappen', 'Expand section'],
    deltaEffect: ['Δ Effekt', 'Δ Effect'],
    effectCoriolis: ['Coriolis', 'Coriolis'],
    effectEotvos: ['Eötvös', 'Eötvös'],
    effectSpinDrift: ['Spin Drift', 'Spin drift'],
    effectTooltip: ['Dieser Wert beinhaltet ', 'This value includes '],
    effectSeriesLabel: ['nur ', 'with '],
    save: ['Speichern', 'Save'],
    delete: ['Löschen', 'Delete'],
    edit: ['Editieren', 'Edit'],
    actions: ['Aktionen', 'Actions'],
    noDb: ['Keine gültige DB geladen.', 'No valid DB loaded.'],
    g7Fallback: ['G7 gewählt, aber kein bcG7 vorhanden — Rechne mit G1.', 'G7 selected but no bcG7 present — computing with G1.'],
    refZeroUnknown: ['Zero unbekannt', 'Zero unknown'],
    windFrom: ['Wind von', 'Wind from'],
    exportDone: ['Export erstellt.', 'Export created.'],
    seedNote: ['Erstinitialisierung: Beispiel-Einträge angelegt.', 'First run: example entries created.'],
    /* --- Fast-Start-Dashboard --- */
    dashAmmo: ['Patrone', 'Cartridge'],
    dashWeather: ['Wetter', 'Weather'],
    dashDistance: ['Schussentfernung', 'Shot distance'],
    resDrop: ['Bullet Drop', 'Bullet drop'],
    resElev: ['Höhe', 'Elevation'],
    resWind: ['Seite', 'Windage'],
    noCalc: ['Keine Berechnung (BC/V0 fehlt)', 'No computation (missing BC/V0)'],
    refOnlyShort: ['Nur Referenzwerte, kein BC', 'Reference only, no BC'],
    fastHint: ['Tipp: Für Windkorrektur Windgeschwindigkeit und -richtung in ', 'Tip: for wind correction set speed and direction in '] + '',
    openDetails: ['Details öffnen', 'Open details'],
    quickRange: ['Schnellwahl', 'Quick range'],
    /* --- Wetterdienste --- */
    weatherProvider: ['Wetterdienst', 'Weather provider'],
    weatherApiKey: ['API-Key', 'API key'],
    weatherApiKeyHint: ['Key wird nur lokal im Browser gespeichert.', 'The key is stored locally in your browser only.'],
    weatherProviderSaved: ['Wetterdienst gespeichert.', 'Weather provider saved.'],
    weatherFallback: ['%1 fehlgeschlagen – Fallback auf Open-Meteo.', '%1 failed — falling back to Open-Meteo.'],
    weatherNeedsKey: ['%1 benötigt einen API-Key (Einstellungen).', '%1 requires an API key (settings).'],
    /* --- Standort-Manager --- */
    locationsTitle: ['Eigene Standorte', 'Custom locations'],
    locationsHint: ['Revier oder Schießstand mit exakten GPS-Koordinaten anlegen. Favoriten (★) erscheinen zuerst im Dashboard-Dropdown.', 'Create a range or hunting ground with exact GPS coordinates. Favorites (★) appear first in the dashboard dropdown.'],
    newLocation: ['Neuer Standort', 'New location'],
    useLocation: ['Übernehmen', 'Use'],
    locName: ['Name (z. B. Revier Nord)', 'Name (e.g. North Range)'],
    locLat: ['Breitengrad (°)', 'Latitude (°)'],
    locLon: ['Längengrad (°)', 'Longitude (°)'],
    locAlt: ['Höhe ü. NN (m)', 'Altitude ASL (m)'],
    locFav: ['Als Favorit markieren', 'Mark as favorite'],
    saveLocation: ['Standort speichern', 'Save location'],
    locationSaved: ['Standort gespeichert.', 'Location saved.'],
    locationDeleted: ['Standort gelöscht.', 'Location deleted.'],
    noLocations: ['Noch keine eigenen Standorte. Lege einen an.', 'No custom locations yet. Create one.'],
    chooseLocation: ['— Standort wählen —', '— Pick location —'],
    favBadge: ['★ Favorit', '★ Favorite'],
    myLocationsGroup: ['★ Meine Standorte', '★ My locations'],
    citiesGroup: ['Städte', 'Cities'],
    locInvalid: ['Name und gültige Koordinaten erforderlich.', 'Name and valid coordinates required.'],
    exportLocations: ['Standorte exportieren', 'Export locations'],
    importLocOk: ['Standorte importiert.', 'Locations imported.']
  };

  function t(key) {
    var row = I18N[key];
    if (!row) return key;
    return row[state.lang === 'en' ? 1 : 0];
  }

  /* --------------------------------------------------------------------------
   * Lexikon-Einträge mit Wikipedia-Link (Pflichtthemen)
   * ------------------------------------------------------------------------*/
  var LEXICON = {
    bc: {
      title: ['Ballistischer Koeffizient (BC)', 'Ballistic coefficient (BC)'],
      body: [
        'Der BC beschreibt, wie gut ein Geschoss den Luftwiderstand überwindet. Höherer BC = weniger Geschwindigkeitsverlust. G1 bezieht sich auf ein flachbodiges Standardgeschoss, G7 auf ein Boat-Tail-Standardgeschoss. G7 passt für moderne Langgeschosse meist besser; ein G1-BC ist streng genommen geschwindigkeitsabhängig.',
        'The BC describes how well a bullet overcomes air drag. Higher BC = less velocity loss. G1 references a flat-base standard projectile, G7 a boat-tail standard. G7 usually fits modern long bullets better; a G1 BC is strictly velocity-dependent.'
      ],
      wiki: ['https://de.wikipedia.org/wiki/Ballistischer_Koeffizient', 'https://en.wikipedia.org/wiki/Ballistic_coefficient']
    },
    coriolis: {
      title: ['Coriolis-Effekt', 'Coriolis effect'],
      body: [
        'Durch die Erdrotation erfährt ein Geschoss eine scheinbare Ablenkung: auf der Nordhalbkugel nach rechts, auf der Südhalbkugel nach links. Die horizontale Ablenkung wächst mit Flugzeit und Breitengrad (sin φ) und wird erst ab ca. 600–800 m relevant.',
        'Earth rotation causes an apparent deflection: right in the northern hemisphere, left in the southern. Horizontal drift grows with time of flight and latitude (sin φ) and matters beyond roughly 600–800 m.'
      ],
      wiki: ['https://de.wikipedia.org/wiki/Corioliskraft', 'https://en.wikipedia.org/wiki/Coriolis_force']
    },
    eotvos: {
      title: ['Eötvös-Effekt', 'Eötvös effect'],
      body: [
        'Ostschüsse treffen tendenziell hoch, Westschüsse tief: Die Bewegung relativ zur Erdrotation verändert die effektive Fallbeschleunigung. Der Effekt hängt vom Kosinus des Breitengrads und dem Sinus des Azimuts ab und ist eine vertikale Komponente der Coriolis-Beschleunigung.',
        'Shots to the east tend to hit high, shots to the west low: motion relative to Earth rotation changes effective gravity. The effect depends on cos(latitude) and sin(azimuth) and is the vertical component of the Coriolis acceleration.'
      ],
      wiki: ['https://de.wikipedia.org/wiki/E%C3%B6tv%C3%B6s-Effekt', 'https://en.wikipedia.org/wiki/E%C3%B6tv%C3%B6s_effect']
    },
    spindrift: {
      title: ['Spin Drift', 'Spin drift'],
      body: [
        'Ein drallstabilisiertes Geschoss driftet durch die Kreiselwirkung in Drallrichtung (Rechtsdrall → rechts). Empirische Näherung nach Litz: Drift in Zoll ≈ 1.25 · (Sg + 1.2) · Flugzeit^1.83. Ohne bekannte Geschosslänge kann Sg nicht berechnet werden und der Wert bleibt null.',
        'A spin-stabilized bullet drifts toward the twist direction (right twist → right). Litz approximation: drift in inches ≈ 1.25 · (Sg + 1.2) · time^1.83. Without a known bullet length Sg cannot be computed and the value stays null.'
      ],
      wiki: ['https://en.wikipedia.org/wiki/Spin_drift', 'https://en.wikipedia.org/wiki/Spin_drift']
    },
    densityalt: {
      title: ['Dichtehöhe', 'Density altitude'],
      body: [
        'Die Dichtehöhe ist die ISA-Höhe, bei der die aktuelle Luftdichte herrschen würde. Warme, feuchte Luft und geringer Druck erhöhen die Dichtehöhe: Das Geschoss verliert langsamer Geschwindigkeit, der Treffpunkt wandert. Die Engine nutzt die tatsächliche Luftdichte aus Temperatur, Druck und Feuchte.',
        'Density altitude is the ISA altitude matching current air density. Warm, humid air and low pressure raise it: the bullet loses velocity more slowly and impact shifts. The engine uses actual air density from temperature, pressure and humidity.'
      ],
      wiki: ['https://de.wikipedia.org/wiki/Dichteh%C3%B6he', 'https://en.wikipedia.org/wiki/Density_altitude']
    },
    zero: {
      title: ['Zero-Bedingungen', 'Zero conditions'],
      body: [
        'Der Zero-Solver bestimmt den Abschusswinkel so, dass die Flugbahn die Visierlinie auf der Zero-Entfernung schneidet — unter Null-Bedingungen: kein Wind, kein Coriolis, kein Spin Drift, Visierhöhe berücksichtigt. Standard: 100 m (Langwaffen), 25 m (Kurzwaffen). MRD und GEE sind DB-Richtwerte, keine berechneten Zusagen.',
        'The zero solver finds the launch angle where the trajectory crosses the line of sight at the zero distance — under null conditions: no wind, no Coriolis, no spin drift, sight height included. Defaults: 100 m (long guns), 25 m (handguns). MRD and GEE are DB reference values, not computed promises.'
      ],
      wiki: ['https://de.wikipedia.org/wiki/Einschie%C3%9Fen', 'https://en.wikipedia.org/wiki/Sighting_in']
    }
  };

  /* --------------------------------------------------------------------------
   * Geo-Fallback-Liste (~25 Städte in DE, AT, CH, USA) mit Breitengrad
   * ------------------------------------------------------------------------*/
  var CITIES = [
    // Deutschland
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
    // Österreich
    { n: 'Wien', c: 'AT', lat: 48.21, lon: 16.37, alt: 171 },
    { n: 'Graz', c: 'AT', lat: 47.07, lon: 15.44, alt: 353 },
    { n: 'Salzburg', c: 'AT', lat: 47.80, lon: 13.04, alt: 424 },
    { n: 'Innsbruck', c: 'AT', lat: 47.27, lon: 11.40, alt: 574 },
    { n: 'Klagenfurt', c: 'AT', lat: 46.62, lon: 14.31, alt: 446 },
    // Schweiz
    { n: 'Zürich', c: 'CH', lat: 47.38, lon: 8.54, alt: 408 },
    { n: 'Bern', c: 'CH', lat: 46.95, lon: 7.45, alt: 540 },
    { n: 'Basel', c: 'CH', lat: 47.56, lon: 7.59, alt: 260 },
    { n: 'Genf', c: 'CH', lat: 46.20, lon: 6.14, alt: 375 },
    { n: 'Chur', c: 'CH', lat: 46.85, lon: 9.53, alt: 593 },
    // Polen (Neu)
    { n: 'Warschau', c: 'PL', lat: 52.23, lon: 21.01, alt: 100 },
    { n: 'Krakau', c: 'PL', lat: 50.06, lon: 19.94, alt: 220 },
    { n: 'Breslau', c: 'PL', lat: 51.11, lon: 17.04, alt: 110 },
    { n: 'Posen', c: 'PL', lat: 52.41, lon: 16.92, alt: 70 },
    { n: 'Danzig', c: 'PL', lat: 54.35, lon: 18.65, alt: 15 },
    { n: 'Lodz', c: 'PL', lat: 51.76, lon: 19.46, alt: 180 },
    { n: 'Rzeszów', c: 'PL', lat: 50.04, lon: 21.99, alt: 200 },
    // Ukraine (Neu)
    { n: 'Kiew', c: 'UA', lat: 50.45, lon: 30.52, alt: 170 },
    { n: 'Charkiw', c: 'UA', lat: 49.99, lon: 36.23, alt: 150 },
    { n: 'Odessa', c: 'UA', lat: 46.48, lon: 30.73, alt: 40 },
    { n: 'Dnipro', c: 'UA', lat: 48.46, lon: 35.04, alt: 80 },
    { n: 'Donezk', c: 'UA', lat: 48.02, lon: 37.80, alt: 200 },
    { n: 'Lwiw', c: 'UA', lat: 49.84, lon: 24.02, alt: 290 },
    { n: 'Saporischschja', c: 'UA', lat: 47.84, lon: 35.12, alt: 110 },
    // Russland (Neu - Europäische Teile & Ural)
    { n: 'Moskau', c: 'RU', lat: 55.75, lon: 37.62, alt: 150 },
    { n: 'St. Petersburg', c: 'RU', lat: 59.93, lon: 30.33, alt: 10 },
    { n: 'Nowosibirsk', c: 'RU', lat: 55.00, lon: 82.93, alt: 160 },
    { n: 'Jekaterinburg', c: 'RU', lat: 56.84, lon: 60.61, alt: 250 },
    { n: 'Kasan', c: 'RU', lat: 55.79, lon: 49.10, alt: 60 },
    { n: 'Nischni Nowgorod', c: 'RU', lat: 56.30, lon: 44.00, alt: 140 },
    { n: 'Tscheljabinsk', c: 'RU', lat: 55.15, lon: 61.43, alt: 220 },
    { n: 'Samara', c: 'RU', lat: 53.20, lon: 50.15, alt: 120 },
    { n: 'Omsk', c: 'RU', lat: 54.98, lon: 73.37, alt: 100 },
    { n: 'Rostow am Don', c: 'RU', lat: 47.23, lon: 39.72, alt: 70 },
    { n: 'Ufa', c: 'RU', lat: 54.73, lon: 55.97, alt: 140 },
    { n: 'Krasnojarsk', c: 'RU', lat: 56.02, lon: 92.87, alt: 140 },
    { n: 'Perm', c: 'RU', lat: 58.01, lon: 56.25, alt: 170 },
    { n: 'Woronesch', c: 'RU', lat: 51.67, lon: 39.20, alt: 150 },
    { n: 'Wolgograd', c: 'RU', lat: 48.71, lon: 44.50, alt: 80 },
    // USA (Bestehend)
    { n: 'New York', c: 'US', lat: 40.71, lon: -74.01, alt: 10 },
    { n: 'Los Angeles', c: 'US', lat: 34.05, lon: -118.24, alt: 93 },
    { n: 'Chicago', c: 'US', lat: 41.88, lon: -87.63, alt: 181 },
    { n: 'Houston', c: 'US', lat: 29.76, lon: -95.37, alt: 15 },
    { n: 'Denver', c: 'US', lat: 39.74, lon: -104.99, alt: 1609 },
    { n: 'Phoenix', c: 'US', lat: 33.45, lon: -112.07, alt: 331 },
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
      // Legacy ohne Version: als Version 1 behandeln und migrieren.
      return migrateEnvelope(key, { version: 1, data: parsed });
    } catch (e) { return null; }
  }

  function migrateEnvelope(key, env) {
    var v = env.version || 1;
    var data = env.data;
    if (v < 2 && key === APP_ID + '.profiles' && Array.isArray(data)) {
      // Migration v1 -> v2: v1 speicherte barrelMm, v2 speichert barrelIn (Zoll).
      data = data.map(function (p) {
        var q = Object.assign({}, p);
        if (q.barrelIn == null && q.barrelMm != null) q.barrelIn = q.barrelMm / 25.4;
        if (q.twistIn == null) q.twistIn = null;
        if (q.sightHeightCm == null) q.sightHeightCm = null;
        return q;
      });
    }
    return { version: STORAGE_VERSION, data: data };
  }

  function saveEnvelope(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify({ version: STORAGE_VERSION, data: data }));
    } catch (e) { /* Speicher voll oder gesperrt: App läuft weiter, nur ohne Persistenz. */ }
  }

  /* --------------------------------------------------------------------------
   * Zustand
   * ------------------------------------------------------------------------*/
  var state = {
    lang: 'de', units: 'metric', theme: 'dark', view: 'auto',
    viewportMode: 'auto', /* Task 2.2: auto|desktop|tablet|mobile (Key sniperViewportMode) */
    section: 'fast',
    weaponType: 'long',
    sel: { long: { caliber: null, name: null }, short: { caliber: null, name: null } },
    compareOn: false,
    cmp: { type: 'long', caliber: null, name: null },
    env: {
      tempC: 15, pressureHpa: 1013.25, humidityPct: 50, altitudeM: null,
      windSpeedMs: 0, windUnit: 'ms', windAngleDeg: 0,
      latitudeDeg: null, azimuthDeg: 0, shotAngleDeg: 0,
      enableCoriolis: false, enableSpinDrift: false,
      locationName: null
    },
    shot: { zeroM: null, sightHeightCm: null, clickUnit: 'mil01', dragModel: 'G1', extended: false, show25: false },
    /* Fast-Start-Dashboard: Zielentfernung (m) in Eigen-Persistenz (sniperUx.v1),
       damit der Key sniperUx.v1 erhalten bleibt und keine bestehenden Keys
       geloescht werden. */
    fast: { rangeM: 300 },
    profiles: [], activeProfileId: null,
    overrides: {},
    logbook: [],
    locations: [],           /* eigene Standorte (Key: sniperLocations) */
    weatherProvider: 'open-meteo', /* aktiver Wetterdienst */
    weatherKeys: {},         /* API-Keys je Dienst (localStorage) */
    lastWeather: null,
    sensor: null, sensorRunning: false,
    selfTest: null,
    dbOk: false, dbIssues: []
  };

  /* --------------------------------------------------------------------------
   * Wetter-Provder-Konfiguration (abstrahiert in fetchWeather)
   * ------------------------------------------------------------------------*/
  var WEATHER_PROVIDERS = [
    { id: 'open-meteo', label: 'Open-Meteo (CH/DE)', needsKey: false },
    { id: 'metno', label: 'MET Norway / Yr (NO)', needsKey: false },
    { id: 'nws', label: 'NWS · api.weather.gov (nur USA)', needsKey: false },
    { id: 'brightsky', label: 'Bright Sky · DWD (nur DE)', needsKey: false },
    { id: 'wttr', label: 'wttr.in (Notnagel)', needsKey: false },
    { id: 'qweather', label: 'QWeather / HeFeng (CN)', needsKey: true },
    { id: 'visualcrossing', label: 'Visual Crossing', needsKey: true },
    { id: 'openweathermap', label: 'OpenWeatherMap', needsKey: true },
    { id: 'weatherapi', label: 'WeatherAPI', needsKey: true },
    { id: 'meteoblue', label: 'Meteoblue', needsKey: true }
  ];
  function providerLabel(id) {
    for (var i = 0; i < WEATHER_PROVIDERS.length; i++) if (WEATHER_PROVIDERS[i].id === id) return WEATHER_PROVIDERS[i].label;
    return id;
  }
  function providerNeedsKey(id) {
    for (var i = 0; i < WEATHER_PROVIDERS.length; i++) if (WEATHER_PROVIDERS[i].id === id) return WEATHER_PROVIDERS[i].needsKey;
    return false;
  }

  /* Persistente Neben-Keys: sniperLocations (Standorte),
     sniperWeatherProvider (Dienst + API-Keys). Bestehende Keys werden nie
     geloescht; beide sind eigenstaendig neben dem APP_ID-Envelope gespeichert. */
  var LOC_KEY = 'sniperLocations';
  var WPROV_KEY = 'sniperWeatherProvider';

  function loadLocations() {
    try {
      var raw = localStorage.getItem(LOC_KEY);
      if (!raw) return [];
      var d = JSON.parse(raw);
      var arr = Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []);
      return arr.filter(function (l) { return l && l.id && typeof l.name === 'string' && isFinite(+l.lat) && isFinite(+l.lon); })
        .map(function (l) { return { id: l.id, name: l.name, lat: +l.lat, lon: +l.lon, alt: l.alt != null ? +l.alt : null, fav: !!l.fav }; });
    } catch (e) { return []; }
  }
  function saveLocations() {
    try { localStorage.setItem(LOC_KEY, JSON.stringify(state.locations)); } catch (e) {}
  }
  /* Robuste Normalisierung (Import/Load): unbekannte Eintraege fallen raus. */
  function sanitizeLocations(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(function (l) { return l && typeof l.name === 'string' && l.name && isFinite(+l.lat) && isFinite(+l.lon); })
      .map(function (l) {
        return { id: l.id || ('loc-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
                 name: String(l.name).slice(0, 60), lat: +l.lat, lon: +l.lon,
                 alt: l.alt != null && isFinite(+l.alt) ? +l.alt : null, fav: !!l.fav };
      });
  }
  function loadWeatherPrefs() {
    try {
      var raw = localStorage.getItem(WPROV_KEY);
      if (!raw) return;
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (typeof p.provider === 'string') state.weatherProvider = p.provider;
        if (p.keys && typeof p.keys === 'object') state.weatherKeys = p.keys;
      }
    } catch (e) {}
  }
  function saveWeatherPrefs() {
    try { localStorage.setItem(WPROV_KEY, JSON.stringify({ provider: state.weatherProvider, keys: state.weatherKeys })); } catch (e) {}
  }

  /* Task 2.2: Viewport-Steuerung (eigener Key sniperViewportMode, instant per CSS-Klasse). */
  var VIEWPORT_KEY = 'sniperViewportMode';
  var VIEWPORT_WIDTHS = { desktop: '1920px', tablet: '768px', mobile: '375px' };
  function loadViewportMode() {
    try {
      var v = localStorage.getItem(VIEWPORT_KEY);
      if (v === 'auto' || v === 'desktop' || v === 'tablet' || v === 'mobile') state.viewportMode = v;
    } catch (e) {}
  }
  function saveViewportMode() {
    try { localStorage.setItem(VIEWPORT_KEY, state.viewportMode); } catch (e) {}
  }
  function applyViewport() {
    if (!root) return;
    var mode = state.viewportMode || 'auto';
    root.classList.toggle('vp-fixed', mode !== 'auto');
    root.style.maxWidth = (mode !== 'auto' && VIEWPORT_WIDTHS[mode]) ? VIEWPORT_WIDTHS[mode] : '';
  }

  /* Fast-Range liegt im bestehenden UX-Key sniperUx.v1 (wird nie geloescht,
     nur um den Unterkey fastRangeM ergaenzt). */
  var UX_KEY = 'sniperUx.v1';
  function loadFastRange() {
    try {
      var p = JSON.parse(localStorage.getItem(UX_KEY) || '{}');
      var r = p && +p.fastRangeM;
      if (isFinite(r) && r > 0) state.fast.rangeM = Math.max(5, Math.min(2000, Math.round(r)));
    } catch (e) {}
  }
  function saveFastRange() {
    try {
      var cur = {};
      try { cur = JSON.parse(localStorage.getItem(UX_KEY) || '{}'); } catch (e) {}
      cur.fastRangeM = state.fast.rangeM;
      localStorage.setItem(UX_KEY, JSON.stringify(cur));
    } catch (e) {}
  }

  var saveTimer = null;
  function persistSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveEnvelope(APP_ID + '.settings', {
        lang: state.lang, units: state.units, theme: state.theme, view: state.view,
        weaponType: state.weaponType, sel: state.sel, compareOn: state.compareOn, cmp: state.cmp,
        env: state.env, shot: state.shot, activeProfileId: state.activeProfileId
      });
    }, 250);
  }

  function restoreState() {
    var s = loadEnvelope(APP_ID + '.settings');
    if (s && s.data) {
      var d = s.data;
      ['lang', 'units', 'theme', 'view', 'weaponType', 'compareOn', 'activeProfileId'].forEach(function (k) {
        if (d[k] != null) state[k] = d[k];
      });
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
    state.locations = loadLocations();
    loadWeatherPrefs();
    loadViewportMode();
    loadFastRange();
    if (state.section !== 'fast' && state.section !== 'calc' && state.section !== 'locations' &&
        state.section !== 'profiles' && state.section !== 'log' && state.section !== 'settings') {
      state.section = 'fast';
    }
    if (state.view === 'auto') {
      state.view = window.matchMedia && window.matchMedia('(max-width: 760px)').matches ? 'compact' : 'full';
    }
  }

  /* Beispiel-Einträge beim allerersten Start (editierbar/löschbar). */
  function seedLogbook() {
    state.logbook = [
      { id: uid(), date: '2026-11-21', weapon: '.308 Win, 24" Lauf', ammo: '168gr Match', distanceM: 100, groupCm: 2.4, weather: '8 °C, 1016 hPa, Wind 2 m/s von links', note: 'Zero kontrolliert, 5 Schuss liegend aufgelegt.' },
      { id: uid(), date: '2026-11-14', weapon: '.308 Win, 24" Lauf', ammo: '168gr Match', distanceM: 200, groupCm: 3.8, weather: '11 °C, 1012 hPa, windstill', note: 'Gruppe sitzt 1 cm tief, Optik 2 Klicks hoch.' },
      { id: uid(), date: '2026-11-02', weapon: '9 mm Luger, 4" Lauf', ammo: '124gr FMJ', distanceM: 25, groupCm: 4.5, weather: 'Halle, 18 °C', note: 'Neue Griffschalen, Funktionstest.' }
    ];
    saveEnvelope(APP_ID + '.logbook', state.logbook);
  }

  function uid() {
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  /* --------------------------------------------------------------------------
   * DB-Validierung und Zugriff (Basis-DB bleibt unverändert)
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
      // Stichprobenartige Schema-Prüfung: Kaliber -> Array von Einträgen mit n und ref.
      [['long', window.AMMO_DB_LONG], ['short', window.AMMO_DB_SHORT]].forEach(function (pair) {
        var db = pair[1];
        Object.keys(db).forEach(function (cal) {
          var arr = db[cal];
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

  function calibersOf(type) {
    if (!state.dbOk) return [];
    return Object.keys(dbOf(type) || {});
  }

  function overrideKey(type, caliber, name) { return type + '::' + caliber + '::' + name; }

  /* Laborierungen mit Overrides, Generisch immer zuerst, Basis bleibt unberührt. */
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
        ['bcG1', 'bcG7', 'v0', 'barrelMm', 'g'].forEach(function (k) {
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
      var ga = a.entry.generic === true ? 0 : 1;
      var gb = b.entry.generic === true ? 0 : 1;
      return ga - gb || a.baseIndex - b.baseIndex;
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
   * Formatierung: null/NaN => Strich, niemals 0 oder NaN.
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
   * Berechnung
   * ------------------------------------------------------------------------*/
  function defaultZero(type) { return type === 'short' ? 25 : 100; }
  function defaultSight(type) { return type === 'short' ? 2.5 : 4; }

  function calcFor(sel) {
    var e = sel.entry;
    var meta = (metaOf(sel.type) || {})[sel.caliber] || {};
    var profile = activeProfile();
    var refOnly = e.generic === true || e.bcG1 == null;
    var out = { sel: sel, refOnly: refOnly, noV0: e.v0 == null, result: null, g7Fallback: false };
    if (refOnly || e.v0 == null) return out;
    var model = state.shot.dragModel;
    var bc = e.bcG1;
    if (model === 'G7') {
      if (e.bcG7 != null) bc = e.bcG7;
      else { model = 'G1'; out.g7Fallback = true; }
    }
    var maxRange = sel.type === 'short' ? 100 : (state.shot.extended ? 1000 : 300);
    out.result = B.computeTrajectory({
      v0Ms: e.v0, bc: bc, dragModel: model, weightGr: e.g,
      diameterIn: meta.diameterInch != null ? meta.diameterInch : null,
      twistIn: profile && profile.twistIn != null ? profile.twistIn : null,
      zeroM: state.shot.zeroM != null ? state.shot.zeroM : defaultZero(sel.type),
      sightHeightM: (state.shot.sightHeightCm != null ? state.shot.sightHeightCm : defaultSight(sel.type)) / 100,
      maxRangeM: maxRange, stepM: 50,
      tempC: num(state.env.tempC), pressureHpa: num(state.env.pressureHpa),
      humidity: num(state.env.humidityPct) != null ? num(state.env.humidityPct) / 100 : null,
      altitudeM: num(state.env.altitudeM),
      windSpeedMs: num(state.env.windSpeedMs) || 0, windAngleDeg: num(state.env.windAngleDeg) || 0,
      latitudeDeg: num(state.env.latitudeDeg), azimuthDeg: num(state.env.azimuthDeg) || 0,
      enableCoriolis: state.env.enableCoriolis, enableSpinDrift: state.env.enableSpinDrift,
      clickUnit: state.shot.clickUnit
    });
    return out;
  }

  /* --------------------------------------------------------------------------
   * Fast-Start-Berechnung: nur ein einzelner Sample an der Zielentfernung.
   * Bewusst leichtgewichtig (kleines Raster bis range), damit der erste
   * Render instant bleibt und keine schweren 1000-m-Berechnungen laufen.
   * Fehlt BC oder V0 (in der DB oft null), liefert dies null-Werte -> die UI
   * zeigt Platzhalter "--" statt abzustuerzen. Engine/DB bleiben unveraendert.
   * ------------------------------------------------------------------------*/
  function fastCalcAt(sel, rangeM) {
    if (!sel) return null;
    var e = sel.entry;
    if (e.generic === true || e.bcG1 == null || e.v0 == null) return null;
    var meta = (metaOf(sel.type) || {})[sel.caliber] || {};
    var profile = activeProfile();
    var model = state.shot.dragModel;
    var bc = e.bcG1;
    if (model === 'G7') { if (e.bcG7 != null) bc = e.bcG7; else model = 'G1'; }
    var r = Math.max(5, Math.min(2000, Math.round(num(rangeM) || 0)));
    var res = B.computeTrajectory({
      v0Ms: e.v0, bc: bc, dragModel: model, weightGr: e.g,
      diameterIn: meta.diameterInch != null ? meta.diameterInch : null,
      twistIn: profile && profile.twistIn != null ? profile.twistIn : null,
      zeroM: state.shot.zeroM != null ? state.shot.zeroM : defaultZero(sel.type),
      sightHeightM: (state.shot.sightHeightCm != null ? state.shot.sightHeightCm : defaultSight(sel.type)) / 100,
      maxRangeM: r, stepM: r <= 300 ? 25 : 50,
      tempC: num(state.env.tempC), pressureHpa: num(state.env.pressureHpa),
      humidity: num(state.env.humidityPct) != null ? num(state.env.humidityPct) / 100 : null,
      altitudeM: num(state.env.altitudeM),
      windSpeedMs: num(state.env.windSpeedMs) || 0, windAngleDeg: num(state.env.windAngleDeg) || 0,
      latitudeDeg: num(state.env.latitudeDeg), azimuthDeg: num(state.env.azimuthDeg) || 0,
      enableCoriolis: state.env.enableCoriolis, enableSpinDrift: state.env.enableSpinDrift,
      clickUnit: state.shot.clickUnit
    });
    if (!res || !res.samples || res.samples.length === 0) return null;
    var best = null;
    for (var i = 0; i < res.samples.length; i++) {
      if (res.samples[i].dM <= r + 1) best = res.samples[i];
    }
    return best;
  }

  /* Referenzwerte als Map: Distanz -> {v, e}. Fehlende Werte bleiben null. */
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

  /* Eine Ergebniskarte (berechnet + Referenz nebeneinander, gleiches Raster). */
  function resultCard(calcOut, label) {
    if (!calcOut) return '';
    var sel = calcOut.sel, e = sel.entry, res = calcOut.result;
    var meta = (metaOf(sel.type) || {})[sel.caliber] || {};
    var maxRange = sel.type === 'short' ? 100 : (state.shot.extended ? 1000 : 300);
    var includeExtra = sel.type === 'short' && state.shot.show25;
    var refs = refMap(e, includeExtra);
    var drops = dropMap(e);
    var samples = {};
    if (res && res.samples) res.samples.forEach(function (s) { samples[s.dM] = s; });

    // Gemeinsames Raster: 50er-Schritte plus optional 25 m (nur Referenz).
    var grid = [];
    for (var d = 50; d <= maxRange; d += 50) grid.push(d);
    Object.keys(refs).map(Number).forEach(function (d) {
      if (d > 0 && d <= maxRange && grid.indexOf(d) < 0) grid.push(d);
    });
    Object.keys(drops).map(Number).forEach(function (d) {
      if (d > 0 && d <= maxRange && grid.indexOf(d) < 0) grid.push(d);
    });
    grid.sort(function (a, b) { return a - b; });

    var badges = '';
    if (e.generic === true) badges += '<span class="badge badge-generic">' + esc(t('genericBadge')) + '</span>';
    if (e.verified !== true) badges += '<span class="badge badge-warn">' + esc(t('unverified')) + '</span>';
    else badges += '<span class="badge badge-ok">' + esc(t('verified')) + '</span>';
    if (calcOut.overridden || sel.overridden) badges += '<span class="badge badge-accent">' + esc(t('overrideActive')) + '</span>';

    var notices = '';
    if (calcOut.noV0) notices += '<div class="notice notice-warn">' + esc(t('noV0Notice')) + '</div>';
    if (calcOut.refOnly) notices += '<div class="notice notice-info">' + esc(t('refOnlyNotice')) + '</div>';
    if (calcOut.g7Fallback) notices += '<div class="notice notice-warn">' + esc(t('g7Fallback')) + '</div>';

    // Mündungszeile: V0/E0 aus Eingabe bzw. Rechnung, Referenz aus DB (null => –).
    var ref0 = refs[0] || { v: null, e: null };
    var muzzleCalcV = e.v0, muzzleCalcE = res ? res.muzzleEnergyJ : null;

    var calcRows = '', refRows = '';
    grid.forEach(function (d) {
      var s = samples[d] || null;
      var r = refs[d] || { v: null, e: null };
      var dropRef = drops[d] != null ? drops[d] : null;
      if (res && !calcOut.refOnly && !calcOut.noV0) {
        calcRows += '<tr><td class="num">' + dispDist(d) + '</td>' +
          '<td class="num">' + dispVel(s ? s.vMs : null) + diffBadge(s ? s.vMs : null, r.v) + '</td>' +
          '<td class="num">' + dispEn(s ? s.energyJ : null) + diffBadge(s ? s.energyJ : null, r.e) + '</td>' +
          '<td class="num strong">' + dispLen(s ? s.dropCm : null) + '</td>' +
          '<td class="num">' + fmt(s ? s.tofS : null, 3) + '</td>' +
          '<td class="num">' + dispLen(s ? s.totalDriftCm : null) + '</td>' +
          '<td class="num">' + (s && s.clicks != null ? s.clicks : '–') +
            '<span class="sub">' + (s ? fmt(state.shot.clickUnit === 'moa25' ? s.elevMoa : s.elevMil, 2) : '–') +
            (state.shot.clickUnit === 'moa25' ? ' MOA' : ' MIL') + '</span></td></tr>';
      }
      refRows += '<tr><td class="num">' + dispDist(d) + '</td>' +
        '<td class="num">' + dispVel(r.v) + '</td>' +
        '<td class="num">' + dispEn(r.e) + '</td>' +
        '<td class="num">' + dispLen(dropRef) + '</td></tr>';
    });

    var clickLabel = state.shot.clickUnit === 'moa25' ? '¼ MOA' : '0.1 MIL';
    var computedHtml;
    if (res && !calcOut.refOnly && !calcOut.noV0) {
      computedHtml =
        '<div class="table-block"><h4>' + esc(t('computedTable')) + '</h4>' +
        '<div class="table-scroll"><table class="data-table"><thead><tr>' +
        '<th>' + esc(t('distance')) + ' (' + distUnit() + ')</th><th>' + esc(t('velocity')) + ' (' + velUnit() + ')</th>' +
        '<th>' + esc(t('energy')) + ' (' + enUnit() + ')</th><th>' + esc(t('drop')) + ' (' + lenUnit() + ')</th>' +
        '<th>' + esc(t('time')) + ' (s)</th><th>' + esc(t('drift')) + ' (' + lenUnit() + ')</th>' +
        '<th>' + esc(t('clicks')) + ' (' + clickLabel + ')</th></tr></thead><tbody>' +
        '<tr class="muzzle-row"><td class="num">0</td><td class="num">' + dispVel(muzzleCalcV) + '</td>' +
        '<td class="num">' + dispEn(muzzleCalcE) + '</td><td class="num">' + dispLen(-(state.shot.sightHeightCm != null ? state.shot.sightHeightCm : defaultSight(sel.type))) + '</td>' +
        '<td class="num">0.000</td><td class="num">' + dispLen(0) + '</td><td class="num">–</td></tr>' +
        calcRows + '</tbody></table></div></div>';
    } else {
      computedHtml = '<div class="table-block"><h4>' + esc(t('computedTable')) + '</h4>' +
        '<div class="notice notice-muted">' + esc(calcOut.noV0 ? t('noV0Notice') : t('refOnlyNotice')) + '</div></div>';
    }

    var refZero = e.dropCm && e.dropCm.zero != null ? dispDist(e.dropCm.zero) + ' ' + distUnit() : t('refZeroUnknown');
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

    // Meta-Chips: BC, Gewicht, MRD, GEE (Kurzwaffe immer null), Miller, Atmosphäre.
    var gee = sel.type === 'short' ? null : (e.gee != null ? e.gee : null);
    var chips =
      chip('BC ' + (res ? res.dragModel : 'G1'), res ? fmt(res.bcUsed, 3) : fmt(e.bcG1, 3)) +
      chip(t('weight'), fmt(e.g, 0) + ' gr') +
      chip('V0', dispVel(e.v0) + ' ' + velUnit()) +
      chip(t('barrelDb'), e.barrelMm != null ? fmt(e.barrelMm, 0) + ' mm' : '–') +
      chip(t('mrd'), e.mrd != null ? dispDist(e.mrd) + ' ' + distUnit() : '–') +
      chip(t('gee'), gee != null ? dispDist(gee) + ' ' + distUnit() : '–') +
      chip(t('miller'), res && res.miller ? fmt(res.miller.sg, 2) + ' · ' + t(res.miller.stabilityClass) : '–');

    var atmoHtml = '';
    if (res && res.atmo) {
      atmoHtml = '<div class="atmo-strip">' +
        chip(t('airDensity'), fmt(res.atmo.rho, 3) + ' kg/m³') +
        chip(t('densityAlt'), dispDist(res.atmo.densityAltitudeM) + ' ' + distUnit()) +
        chip(t('soundSpeed'), dispVel(res.atmo.speedOfSoundMs) + ' ' + velUnit()) +
        (res.transsonicM != null ? chip(t('transsonic'), dispDist(res.transsonicM) + ' ' + distUnit()) : '') +
        (res.subsonicM != null ? chip(t('subsonic'), dispDist(res.subsonicM) + ' ' + distUnit()) : '') +
        '</div>';
    }

    var riflemanHtml = '';
    var angle = num(state.env.shotAngleDeg);
    if (angle != null && Math.abs(angle) > 0.5) {
      var rows = '';
      grid.forEach(function (d) {
        if (d % 50 !== 0) return;
        var eq = B.riflemanEquivalentRangeM(d, angle);
        rows += '<tr><td class="num">' + dispDist(d) + '</td><td class="num">' + dispDist(eq, 0) + '</td></tr>';
      });
      riflemanHtml = '<div class="table-block"><h4>' + esc(t('rifleman')) + ' · ' + fmt(angle, 0) + '°</h4>' +
        '<p class="hint">' + esc(t('riflemanHint')) + '</p>' +
        '<div class="table-scroll"><table class="data-table"><thead><tr><th>' + esc(t('slant')) + ' (' + distUnit() + ')</th>' +
        '<th>' + esc(t('horizontal')) + ' (' + distUnit() + ')</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
    }

    var sourceHtml = '';
    if (e.sourceNote || e.sourceUrl) {
      sourceHtml = '<p class="hint">' + esc(t('sourceNote')) + ': ' + esc(e.sourceNote || '') +
        (e.sourceUrl ? ' · <a href="' + esc(e.sourceUrl) + '" target="_blank" rel="noopener noreferrer">Link</a>' : '') + '</p>';
    }

    return '<article class="card result-card">' +
      '<header class="result-head"><div><span class="result-label">' + esc(label) + '</span>' +
      '<h3>' + esc(sel.caliber) + ' · ' + esc(e.n) + '</h3><div class="badges">' + badges + '</div></div>' +
      '<button class="btn btn-ghost" data-action="edit-loading" data-type="' + sel.type + '" data-caliber="' + esc(sel.caliber) + '" data-name="' + esc(e.n) + '">' + esc(t('editLoading')) + '</button></header>' +
      notices + '<div class="chips">' + chips + '</div>' + atmoHtml +
      '<div class="tables-duo">' + computedHtml + referenceHtml + '</div>' +
      riflemanHtml + sourceHtml + '</article>';
  }

  function chip(label, value) {
    return '<span class="chip"><span class="chip-label">' + esc(label) + '</span><span class="chip-value">' + esc(value) + '</span></span>';
  }

  /* --------------------------------------------------------------------------
   * Shell und Rendering
   * ------------------------------------------------------------------------*/
  var root = null;

  function buildShell() {
   root.innerHTML =
    '<header class="topbar">' +
      '<div class="brand"><span class="brand-mark">◎</span><div><h1>' + esc(t('appTitle')) + '</h1><span class="tagline">' + esc(t('tagline')) + '</span></div></div>' +
      // Quick-Toggles wurden entfernt und in die Einstellungen integriert
    '</header>' +
    (state.dbOk ? '' : '<div class="db-error" role="alert">' + esc(t('dbError')) + '</div>') +
    '<main class="main">' +
      '<section class="section" id="sec-fast"></section>' +
      '<section class="section" id="sec-calc"></section>' +
      '<section class="section" id="sec-locations"></section>' +
      '<section class="section" id="sec-profiles"></section>' +
      '<section class="section" id="sec-log"></section>' +
      '<section class="section" id="sec-settings"></section>' +
    '</main>' +
    '<div class="disclaimer-bar"><span>' + esc(t('disclaimer')) + '</span></div>' +
    '<nav class="bottomnav">' +
      navBtn('fast', '⌖', t('navFast')) + navBtn('calc', '☰', t('navCalc')) +
      navBtn('locations', '📍', t('navLocations')) +
      navBtn('profiles', '🗂', t('navProfiles')) + navBtn('log', '✎', t('navLog')) +
      navBtn('settings', '⚙', t('navSettings')) +
    '</nav>' +
    '<div id="modal-root"></div><div id="toast-root" aria-live="polite"></div>' +
    '<input type="file" id="import-file" accept="application/json,.json" hidden>';
  renderFastSection();
  renderCalcSection();
  renderLocations();
  renderProfiles();
  renderLogbook();
  renderSettings();
  showSection(state.section);
  applyViewport(); /* Task 2.2: CSS-Klassen-Toggle, kein Re-Render der Berechnungen */
}

  /* Standort-Auswahl: eigene Favoriten zuerst, dann weitere eigene Standorte,
     danach die Städteliste. Wert-Präfix unterscheidet die Quellen. */
  function locationOptions() {
    var locs = state.locations.slice().sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0); });
    var opts = [{ value: '', label: t('chooseLocation') }];
    if (locs.length) {
      opts.push({ value: '-1', label: t('myLocationsGroup'), disabled: true });
      locs.forEach(function (l, i) {
        opts.push({ value: 'L' + i, label: (l.fav ? '★ ' : '') + l.name + ' · ' + fmt(l.lat, 3) + ', ' + fmt(l.lon, 3) });
      });
    }
    opts.push({ value: '-2', label: t('citiesGroup'), disabled: true });
    CITIES.forEach(function (c, i) { opts.push({ value: 'C' + i, label: c.n + ' (' + c.c + ')' }); });
    return opts;
  }

  function applyLocationValue(v) {
    if (!v) return;
    if (v.charAt(0) === 'L') {
      var l = state.locations[+v.slice(1)];
      if (!l) return;
      state.env.latitudeDeg = l.lat;
      state.env.altitudeM = l.alt != null ? l.alt : state.env.altitudeM;
      state.env.locationName = l.name;
      state.gpsLon = l.lon;
    } else if (v.charAt(0) === 'C') {
      applyCity(+v.slice(1));
      return;
    } else return;
    persistSettings(); refreshShotInputs(); renderResults(); renderFastSection();
  }

  /* Passend zum gespeicherten Ort den Wert im Dashboard-Dropdown vorwaehlen. */
  function locateSelectedValue(name) {
    if (!name) return '';
    for (var i = 0; i < state.locations.length; i++) {
      if (state.locations[i].name === name) return 'L' + i;
    }
    for (var c = 0; c < CITIES.length; c++) {
      if (CITIES[c].n + ' (' + CITIES[c].c + ')' === name) return 'C' + c;
    }
    return '';
  }

  /* --------------------------------------------------------------------------
   * Standort-Manager: eigene Standorte (Revier, Schiessstand) mit exakten
   * Koordinaten + Hoehe, Favoriten-Priorisierung, Loeschen via Undo-Toast.
   * Persistenz: localStorage-Key sniperLocations (wird nie geloescht).
   * ------------------------------------------------------------------------*/
  function renderLocations() {
    var sec = document.getElementById('sec-locations');
    if (!sec) return;
    var locs = state.locations.slice().sort(function (a, b) { return (b.fav ? 1 : 0) - (a.fav ? 1 : 0); });
    var rows = locs.map(function (l) {
      var idx = state.locations.indexOf(l);
      return '<div class="loc-item card">' +
        '<div class="loc-main">' +
          '<span class="loc-name">' + (l.fav ? '★ ' : '') + esc(l.name) + '</span>' +
          '<span class="hint">' + fmt(l.lat, 5) + ', ' + fmt(l.lon, 5) +
          (l.alt != null && isFinite(l.alt) ? ' · ' + fmt(l.alt, 0) + ' m' : '') + '</span>' +
        '</div>' +
        '<div class="loc-actions">' +
          '<label class="loc-fav"><input type="checkbox" data-field="loc.fav" data-id="' + l.id + '"' + (l.fav ? ' checked' : '') + '> ' + esc(t('locFav')) + '</label>' +
          '<button class="btn btn-small" data-action="use-location" data-id="' + l.id + '">' + esc(t('useLocation')) + '</button>' +
          '<button class="btn btn-danger btn-small" data-action="del-location" data-id="' + l.id + '">' + esc(t('delete')) + '</button>' +
        '</div></div>';
    }).join('');

    sec.innerHTML =
      '<div class="card"><h3>' + esc(t('locationsTitle')) + '</h3>' +
      '<p class="hint">' + esc(t('locationsHint')) + '</p>' +
      '<div class="field-grid">' +
        '<label class="field"><span class="field-label">' + esc(t('locName')) + '</span><input id="loc-name" class="input" type="text" maxlength="60"></label>' +
        '<label class="field"><span class="field-label">' + esc(t('locLat')) + '</span><input id="loc-lat" class="input" type="number" inputmode="decimal" step="0.00001" min="-90" max="90"></label>' +
        '<label class="field"><span class="field-label">' + esc(t('locLon')) + '</span><input id="loc-lon" class="input" type="number" inputmode="decimal" step="0.00001" min="-180" max="180"></label>' +
        '<label class="field"><span class="field-label">' + esc(t('locAlt')) + '</span><input id="loc-alt" class="input" type="number" inputmode="numeric" step="1"></label>' +
      '</div>' +
      '<label class="field checkbox-row"><input id="loc-fav" type="checkbox"> <span>' + esc(t('locFav')) + '</span></label>' +
      '<div class="btn-row wrap">' +
        '<button class="btn btn-primary" data-action="add-location">＋ ' + esc(t('saveLocation')) + '</button>' +
        '<button class="btn" data-action="gps-fill-loc">📍 ' + esc(t('gps')) + '</button>' +
      '</div></div>' +
      (locs.length ? rows : '<div class="card"><p class="hint">' + esc(t('noLocations')) + '</p></div>');
  }

  function addLocationFromForm() {
    var nameEl = document.getElementById('loc-name');
    var latEl = document.getElementById('loc-lat');
    var lonEl = document.getElementById('loc-lon');
    var altEl = document.getElementById('loc-alt');
    var favEl = document.getElementById('loc-fav');
    var name = nameEl ? String(nameEl.value || '').trim() : '';
    var lat = latEl ? num(latEl.value) : null;
    var lon = lonEl ? num(lonEl.value) : null;
    var alt = altEl ? num(altEl.value) : null;
    if (!name || lat === null || lon === null || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      toast(t('locInvalid')); return;
    }
    state.locations.push({
      id: 'loc-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name, lat: lat, lon: lon, alt: alt, fav: !!(favEl && favEl.checked)
    });
    saveLocations();
    renderLocations(); renderFastSection();
    toast(t('locationSaved'));
  }

  function useLocationById(id) {
    var l = null;
    for (var i = 0; i < state.locations.length; i++) if (state.locations[i].id === id) { l = state.locations[i]; break; }
    if (!l) return;
    state.env.latitudeDeg = l.lat;
    if (l.alt != null && isFinite(l.alt)) state.env.altitudeM = l.alt;
    state.env.locationName = l.name;
    state.gpsLon = l.lon;
    persistSettings(); refreshShotInputs(); renderResults(); renderFastSection();
    showSection('fast');
  }

  function deleteLocationById(id) {
    var idx = -1;
    for (var i = 0; i < state.locations.length; i++) if (state.locations[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    var removed = state.locations.splice(idx, 1)[0];
    saveLocations(); renderLocations(); renderFastSection();
    toast(t('locationDeleted'), t('undo'), function () {
      state.locations.splice(Math.min(idx, state.locations.length), 0, removed);
      saveLocations(); renderLocations(); renderFastSection();
      toast(t('restored'));
    });
  }

  function toggleLocationFav(id, on) {
    for (var i = 0; i < state.locations.length; i++) {
      if (state.locations[i].id === id) { state.locations[i].fav = !!on; break; }
    }
    saveLocations(); renderLocations(); renderFastSection();
  }

  function fillLocFormFromGps() {
    if (!navigator.geolocation) { toast(t('gpsError')); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      var latEl = document.getElementById('loc-lat');
      var lonEl = document.getElementById('loc-lon');
      if (latEl) latEl.value = pos.coords.latitude.toFixed(5);
      if (lonEl) lonEl.value = pos.coords.longitude.toFixed(5);
      toast(t('gpsOk'));
    }, function () { toast(t('gpsError')); }, { timeout: 8000, maximumAge: 60000 });
  }

  /* --------------------------------------------------------------------------
   * Fast-Start-Dashboard: Patrone + Wetter kompakt + Distanz groß, direkt
   * darunter die drei großen Korrekturwerte. Kein Scrollen nötig.
   * ------------------------------------------------------------------------*/
  function renderFastSection() {
    var sec = document.getElementById('sec-fast');
    if (!sec) return;
    if (!state.dbOk) {
      sec.innerHTML = '<div class="card"><div class="notice notice-warn">' + esc(t('dbError')) + '</div>' +
        '<p class="hint">' + esc(t('noDb')) + '</p></div>';
      return;
    }
    var selA = resolveSelection(state.weaponType, state.sel[state.weaponType]);
    var cals = calibersOf(state.weaponType);
    var loadings = selA ? selA.list : [];
    var locSelVal = state.env.locationName ? locateSelectedValue(state.env.locationName) : '';
    var rangeDisp = isImp() ? Math.round(B.convert.mToYd(state.fast.rangeM)) : state.fast.rangeM;
    var quicks = isImp() ? [100, 200, 300, 500] : [100, 200, 300, 500, 800];

    var html =
      '<div class="fast-card card">' +
        /* Patrone */
        '<div class="fast-ammo-row">' +
          '<label class="field fast-cal"><span class="field-label">' + esc(t('caliber')) + '</span>' +
            selectHtml('ammo.caliber', cals.map(function (c) { return { value: c, label: c }; }), selA ? selA.caliber : '') + '</label>' +
          '<label class="field fast-load"><span class="field-label">' + esc(t('loading')) + '</span>' +
            selectHtml('ammo.loading', loadings.map(function (l, i) {
              return { value: i, label: l.entry.n + (l.overridden ? ' · ' + t('overrideActive') : '') };
            }), selA ? selA.index : 0) + '</label>' +
        '</div>' +
        /* Wetter kompakt in einer Zeile + Standort/Bezug */
        '<div class="fast-weather">' +
          '<span class="field-label">' + esc(t('dashWeather')) + '</span>' +
          '<div class="fast-weather-grid">' +
            '<label class="field"><span class="mini-lbl">°C</span><input class="input" type="number" inputmode="decimal" step="0.5" data-field="env.tempC" value="' + inputValue(state.env.tempC) + '"></label>' +
            '<label class="field"><span class="mini-lbl">hPa</span><input class="input" type="number" inputmode="decimal" step="0.5" data-field="env.pressureHpa" value="' + inputValue(state.env.pressureHpa) + '"></label>' +
            '<label class="field"><span class="mini-lbl">%</span><input class="input" type="number" inputmode="numeric" step="1" min="0" max="100" data-field="env.humidityPct" value="' + inputValue(state.env.humidityPct) + '"></label>' +
            '<label class="field"><span class="mini-lbl">' + esc(t('windSpeed')) + '</span><input class="input" type="number" inputmode="decimal" step="0.5" min="0" data-field="env.windSpeed" value="' + inputValue(windDisplay()) + '"></label>' +
            '<label class="field"><span class="mini-lbl">' + esc(t('windDir')) + '</span><input class="input" type="number" inputmode="numeric" step="5" min="0" max="360" data-field="env.windAngleDeg" value="' + (num(state.env.windAngleDeg) || 0) + '"></label>' +
          '</div>' +
          '<div class="fast-geo-row">' +
            selectHtml('location-pick', locationOptions(), locSelVal, ' id="location-select"') +
            '<button class="btn btn-small" data-action="gps">📍 GPS</button>' +
            '<button class="btn btn-small" data-action="weather">☁ ' + esc(t('fetchWeather')) + '</button>' +
          '</div>' +
          '<div id="fast-weather-info"></div>' +
        '</div>' +
        /* Schussentfernung groß */
        '<div class="fast-range">' +
          '<label class="field-label" for="fast-range-input">' + esc(t('dashDistance')) + ' (' + distUnit() + ')</label>' +
          '<div class="fast-range-row">' +
            '<input id="fast-range-input" class="input fast-range-input" type="number" inputmode="numeric" step="' + (isImp() ? '10' : '5') + '" min="5" data-field="fast.range" value="' + rangeDisp + '">' +
            '<div class="fast-quicks">' +
              quicks.map(function (q) {
                var dq = isImp() ? Math.round(B.convert.mToYd(q)) : q;
                return '<button class="btn btn-small fast-quick" data-action="fast-quick" data-m="' + q + '">' + dq + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      /* Ergebnis-Panel: immer sichtbar direkt unter den Eingaben */
      '<div class="fast-results card" id="fast-results"></div>' +
      '<div class="fast-foot"><button class="btn btn-ghost" data-action="nav" data-section="calc">' + esc(t('openDetails')) + ' ▸</button></div>';
    sec.innerHTML = html;
    renderFastResults();
  }

  function windArrow(deg) {
    var d = num(deg);
    if (d === null) return '';
    return '<span class="wind-arrow" style="display:inline-block;transform:rotate(' + d + 'deg)">↑</span>';
  }

  function renderFastResults() {
    var box = document.getElementById('fast-results');
    if (!box) return;
    var selA = resolveSelection(state.weaponType, state.sel[state.weaponType]);
    var s = fastCalcAt(selA, state.fast.rangeM);
    var e = selA ? selA.entry : null;
    var clickLabel = state.shot.clickUnit === 'moa25' ? '¼ MOA' : '0.1 MIL';
    var noBc = !e || e.generic === true || e.bcG1 == null || e.v0 == null;

    var dropMain, dropSub, elevMain, elevSub, windMain, windSub;
    if (s) {
      dropMain = dispLen(s.dropCm, 1) + ' <small>' + lenUnit() + '</small>';
      dropSub = fmt(isImp() ? B.convert.cmToIn(s.dropCm) * 10 : s.dropCm / 10, 1) + ' mil';
      elevMain = s.clicks != null ? String(Math.abs(s.clicks)) + ' <small>' + esc(clickLabel) + '</small>' : '--';
      elevSub = (s.clicks != null && s.clicks >= 0 ? '▲ ' : '▼ ') + fmt(Math.abs(state.shot.clickUnit === 'moa25' ? s.elevMoa : s.elevMil), 2) +
        (state.shot.clickUnit === 'moa25' ? ' MOA' : ' MIL');
      var wd = s.totalDriftCm != null ? s.totalDriftCm : s.windDriftCm;
      var driftMil = wd != null ? wd / 10 : null;
      var wclicks = driftMil != null ? Math.round(driftMil / (state.shot.clickUnit === 'moa25' ? 0.25 * 0.290888 : 0.1)) : null;
      windMain = wclicks != null ? String(Math.abs(wclicks)) + ' <small>' + esc(clickLabel) + '</small>' : '--';
      windSub = (wd != null ? (wd >= 0 ? '→ L/R ' : '← R/L ') : '') +
        fmt(Math.abs(driftMil != null ? driftMil : NaN), 1) + ' mil · ' + esc(t('windFrom')) + ' ' + fmt(num(state.env.windAngleDeg) || 0, 0) + '° ' + windArrow(num(state.env.windAngleDeg) || 0);
    } else {
      dropMain = dropSub = elevMain = elevSub = windMain = windSub = '--';
    }

    box.innerHTML =
      '<div class="fast-res-head"><h3>' + esc(t('results')) + ' · ' + esc(isImp() ? fmt(B.convert.mToYd(state.fast.rangeM), 0) : String(state.fast.rangeM)) + ' ' + distUnit() + '</h3>' +
      (selA ? '<span class="fast-ammo-tag">' + esc(selA.caliber) + ' · ' + esc(e ? e.n : '') + '</span>' : '') + '</div>' +
      (noBc ? '<div class="notice notice-info fast-note">' + esc(t('refOnlyNotice')) + '</div>' : '') +
      '<div class="big-grid">' +
        '<div class="big-cell big-drop"><span class="big-label">' + esc(t('resDrop')) + '</span><span class="big-value">' + dropMain + '</span><span class="big-sub">' + dropSub + '</span></div>' +
        '<div class="big-cell big-elev"><span class="big-label">' + esc(t('resElev')) + ' · ' + esc(t('clicks')) + '</span><span class="big-value">' + elevMain + '</span><span class="big-sub">' + elevSub + '</span></div>' +
        '<div class="big-cell big-wind"><span class="big-label">' + esc(t('resWind')) + ' · ' + esc(t('clicks')) + '</span><span class="big-value">' + windMain + '</span><span class="big-sub">' + windSub + '</span></div>' +
      '</div>';

    var info = document.getElementById('fast-weather-info');
    if (info) {
      var w = state.lastWeather;
      info.innerHTML = w
        ? '<p class="hint">☁ ' + esc(t('weatherAt')) + ' ' + esc(w.location || '') + ' · ' + esc(w.time || '') + ' (' + esc(providerLabel(w.provider || 'open-meteo')) + ')</p>'
        : (state.env.locationName ? '<p class="hint">📍 ' + esc(state.env.locationName) + '</p>' : '');
    }
  }

  /* Nach Wetter-/Windänderungen im Dashboard: Ergebnisse + Details synchron
     halten, ohne das Dashboard komplett neu zu bauen (Fokus bleibt erhalten). */
  function refreshShotInputs() {
    renderFastResults();
    var lbl = document.getElementById('wind-angle-val');
    if (lbl) lbl.textContent = fmt(num(state.env.windAngleDeg) || 0, 0) + '°';
  }

  function navBtn(sec, icon, label) {
    return '<button class="nav-btn' + (state.section === sec ? ' active' : '') + '" data-action="nav" data-section="' + sec + '">' +
      '<span class="nav-icon">' + icon + '</span><span>' + esc(label) + '</span></button>';
  }

  function showSection(sec) {
    state.section = sec;
    ['fast', 'calc', 'locations', 'profiles', 'log', 'settings'].forEach(function (s) {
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

  /* --------------------------------------------------------------------------
   * Accordion (Rechner-Tab): einklappbare Sektionen mit persistiertem Zustand.
   * Key: sniperAccordionState — JSON {ammo, env, setup, results}, Wert = true
   * wenn zugeklappt (collapsed). Bestehende Keys werden nie geloescht.
   * Mobile (<600px): nur "Umgebung & Wetter" standardmäßig offen.
   * ------------------------------------------------------------------------*/
  var ACC_KEY = 'sniperAccordionState';
  function accDefaults() {
    var mobile = window.matchMedia && window.matchMedia('(max-width: 600px)').matches;
    /* true = zugeklappt. Desktop: env+setup offen, results zu.
       Mobile (<600px): nur "Umgebung & Wetter" offen. */
    return { ammo: true, env: false, setup: mobile, results: true };
  }
  function loadAccordionState() {
    var stt = accDefaults();
    try {
      var raw = localStorage.getItem(ACC_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          ['ammo', 'env', 'setup', 'results'].forEach(function (k) {
            if (typeof p[k] === 'boolean') stt[k] = p[k];
          });
        }
      }
    } catch (e) {}
    return stt;
  }
  function saveAccordionState(stt) {
    try { localStorage.setItem(ACC_KEY, JSON.stringify(stt)); } catch (e) {}
  }
  function accordionHtml(key, title, inner) {
    var collapsed = !!loadAccordionState()[key];
    return '<section class="accordion card' + (collapsed ? ' collapsed' : '') + '" data-acc="' + key + '">' +
      '<button type="button" class="accordion-header" data-action="accordion-toggle" data-acc="' + key + '"' +
      ' aria-expanded="' + (collapsed ? 'false' : 'true') + '">' +
      '<span class="accordion-title">' + esc(title) + '</span>' +
      '<span class="accordion-chevron" aria-hidden="true">▼</span></button>' +
      '<div class="accordion-body"><div class="accordion-inner">' + inner + '</div></div></section>';
  }
  function toggleAccordion(el) {
    var key = el.getAttribute('data-acc');
    var card = el.closest ? el.closest('.accordion') : null;
    if (!card || !key) return;
    var collapsed = !card.classList.contains('collapsed');
    card.classList.toggle('collapsed', collapsed);
    var hdr = card.querySelector('.accordion-header');
    if (hdr) hdr.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    var stt = loadAccordionState();
    stt[key] = collapsed;
    saveAccordionState(stt);
  }

  /* Rechner-Sektion: Munitionswahl, Umgebung, Setup, Ergebnisse. */
  function renderCalcSection() {
    var sec = document.getElementById('sec-calc');
    if (!sec) return;
    if (!state.dbOk) {
      sec.innerHTML = '<div class="card"><div class="notice notice-warn">' + esc(t('dbError')) + '</div>' +
        '<p class="hint">' + esc(t('noDb')) + '</p></div>';
      return;
    }
    sec.innerHTML =
      accordionHtml('ammo', t('ammoPanel'),
        '<div class="segmented" role="tablist">' +
          '<button class="seg-btn' + (state.weaponType === 'long' ? ' active' : '') + '" data-action="weapon-type" data-type="long">' + esc(t('tabLong')) + '</button>' +
          '<button class="seg-btn' + (state.weaponType === 'short' ? ' active' : '') + '" data-action="weapon-type" data-type="short">' + esc(t('tabShort')) + '</button>' +
        '</div>' +
        '<div class="ammo-selects" id="ammo-selects"></div>' +
        '<div class="compare-row">' + toggleHtml(t('compare'), 'compareOn', state.compareOn) + '</div>' +
        '<div id="compare-selects"></div>'
      ) +
      accordionHtml('env', t('env'),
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
         '<span class="grid-note">' + esc(t('windDirHint')) + '</span>' +
         '<div class="geo-row">' +
          '<button class="btn" data-action="gps">📍 ' + esc(t('gps')) + '</button>' +
          selectHtml('city', [{ value: '', label: t('chooseCity') }].concat(CITIES.map(function (c, i) {
            return { value: i, label: c.n + ' (' + c.c + ')' };
          })), '', ' id="city-select"') +
          '<button class="btn" data-action="weather">☁ ' + esc(t('fetchWeather')) + '</button>' +
          '<button class="btn" data-action="sensor"' + (state.sensorRunning ? ' disabled' : '') + '>🧭 ' + esc(state.sensorRunning ? t('sensorRunning') : t('sensorSnapshot')) + '</button>' +
        '</div>' +
        '<div id="weather-card"></div><div id="sensor-card"></div>'
      ) +
      accordionHtml('setup', t('shotSetup'),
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
          toggleHtml(t('spinDrift'), 'env.enableSpinDrift', state.env.enableSpinDrift, 'spindrift') +
          (state.weaponType === 'long' ? toggleHtml(t('extendedRange'), 'shot.extended', state.shot.extended) : '') +
          (state.weaponType === 'short' ? toggleHtml(t('show25'), 'shot.show25', state.shot.show25) : '') +
        '</div>'
      ) +
      accordionHtml('results', t('results'), '<div id="results" class="results"></div>');
    renderAmmoSelects();
    renderCompareSelects();
    renderWeatherCard();
    renderSensorCard();
    renderResults();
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
    var type = state.weaponType;
    var sel = resolveSelection(type, state.sel[type]);
    var cals = calibersOf(type);
    var loadings = sel ? sel.list : [];
    box.innerHTML =
      '<label class="field"><span class="field-label">' + esc(t('caliber')) + '</span>' +
      selectHtml('ammo.caliber', cals.map(function (c) { return { value: c, label: c }; }), sel ? sel.caliber : '') + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('loading')) + '</span>' +
      selectHtml('ammo.loading', loadings.map(function (l, i) {
        var label = l.entry.n + (l.entry.generic === true ? ' · ' + t('genericBadge') : '') + (l.overridden ? ' · ' + t('overrideActive') : '');
        return { value: i, label: label };
      }), sel ? sel.index : 0) + '</label>';
  }

  function renderCompareSelects() {
    var box = document.getElementById('compare-selects');
    if (!box || !state.dbOk) return;
    if (!state.compareOn) { box.innerHTML = ''; return; }
    var sel = resolveSelection(state.cmp.type, state.cmp);
    var cals = calibersOf(state.cmp.type);
    box.innerHTML = '<div class="compare-box"><span class="field-label">' + esc(t('compareWith')) + '</span>' +
      selectHtml('cmp.type', [{ value: 'long', label: t('tabLong') }, { value: 'short', label: t('tabShort') }], state.cmp.type) +
      selectHtml('cmp.caliber', cals.map(function (c) { return { value: c, label: c }; }), sel ? sel.caliber : '') +
      selectHtml('cmp.loading', (sel ? sel.list : []).map(function (l, i) {
        return { value: i, label: l.entry.n + (l.entry.generic === true ? ' · ' + t('genericBadge') : '') };
      }), sel ? sel.index : 0) + '</div>';
  }

  function renderResults() {
    var box = document.getElementById('results');
    if (!box) return;
    if (!state.dbOk) { box.innerHTML = ''; return; }
    var selA = resolveSelection(state.weaponType, state.sel[state.weaponType]);
    var html = resultCard(calcFor(selA), 'A');
    if (state.compareOn) {
      var selB = resolveSelection(state.cmp.type, state.cmp);
      html += resultCard(calcFor(selB), 'B');
    }
    box.innerHTML = '<div class="results-grid' + (state.compareOn ? ' two compare' : '') + '">' + html + '</div>';
  }

  function renderWeatherCard() {
    var box = document.getElementById('weather-card');
    if (!box) return;
    var w = state.lastWeather;
    if (!w) { box.innerHTML = state.env.locationName ? '<p class="hint">📍 ' + esc(state.env.locationName) + '</p>' : ''; return; }
    box.innerHTML = '<div class="mini-card"><strong>' + esc(t('weatherAt')) + ' ' + esc(w.location || '') + ' · ' + esc(w.time || '') + '</strong>' +
      '<div class="chips">' + chip('°C', fmt(w.tempC, 1)) + chip('hPa', fmt(w.pressureHpa, 1)) +
      chip('%', fmt(w.humidityPct, 0)) + chip(t('windFrom'), fmt(w.windDirDeg, 0) + '° · ' + fmt(w.windSpeedMs, 1) + ' m/s') + '</div></div>';
  }

  function renderSensorCard() {
    var box = document.getElementById('sensor-card');
    if (!box) return;
    var s = state.sensor;
    if (!s) { box.innerHTML = ''; return; }
    var cls = s.spreadDeg < 3 ? 'green' : (s.spreadDeg < 8 ? 'yellow' : 'red');
    box.innerHTML = '<div class="mini-card sensor-card"><span class="sensor-dot ' + cls + '"></span>' +
      '<span>' + esc(t('sensorHeading')) + ': <b>' + fmt(s.headingDeg, 1) + '°</b> · ' + esc(t('sensorSpread')) + ': <b>' + fmt(s.spreadDeg, 1) + '°</b></span>' +
      '<button class="btn btn-small" data-action="apply-azimuth">' + esc(t('applyAzimuth')) + '</button></div>';
  }

  /* Profile */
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
        chip(t('zero'), p.zeroM != null ? dispDist(p.zeroM) + ' ' + distUnit() : '–') + '</div>' +
        '<div class="btn-row">' +
        '<button class="btn" data-action="apply-profile" data-id="' + p.id + '">' + esc(t('applyProfile')) + '</button>' +
        '<button class="btn btn-ghost" data-action="edit-profile" data-id="' + p.id + '">' + esc(t('edit')) + '</button>' +
        '<button class="btn btn-danger" data-action="delete-profile" data-id="' + p.id + '">' + esc(t('delete')) + '</button>' +
        '</div></article>';
    }).join('');
    sec.innerHTML = '<div class="section-head"><h2>' + esc(t('profiles')) + '</h2>' +
      '<button class="btn btn-primary" data-action="new-profile">＋ ' + esc(t('newProfile')) + '</button></div>' +
      (cards || '<div class="card"><p class="hint">' + esc(t('noProfiles')) + '</p></div>');
  }

  /* Logbuch */
  function renderLogbook() {
    var sec = document.getElementById('sec-log');
    if (!sec) return;
    var rows = state.logbook.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })
      .map(function (e) {
        return '<article class="card log-card"><header><h3>' + esc(e.date || '–') + ' · ' + esc(e.weapon || '–') + '</h3>' +
          '<div class="btn-row">' +
          '<button class="btn btn-ghost btn-small" data-action="edit-log" data-id="' + e.id + '">' + esc(t('edit')) + '</button>' +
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

  /* Einstellungen */
  function renderSettings() {
    var sec = document.getElementById('sec-settings');
    if (!sec) return;
    var vl = typeof window.AMMO_DB_VERSION_LONG === 'string' ? window.AMMO_DB_VERSION_LONG : '–';
    var vs = typeof window.AMMO_DB_VERSION_SHORT === 'string' ? window.AMMO_DB_VERSION_SHORT : '–';
    var stub = vl.indexOf('stub') === 0 || vs.indexOf('stub') === 0;
    var testHtml = '';
    if (state.selfTest) {
      testHtml = state.selfTest.results.map(function (r) {
        var checks = r.checks.map(function (c) {
          return '<li class="' + (c.ok ? 'ok' : 'fail') + '">' + esc(c.label) + ': <b>' + fmt(c.value, 3) + ' ' + esc(c.unit) + '</b>' +
            ' <span class="hint">[' + fmt(c.expectedMin, 2) + ' … ' + fmt(c.expectedMax, 2) + ']</span></li>';
        }).join('');
        return '<div class="test-case"><span class="badge ' + (r.passed ? 'badge-ok' : 'badge-warn') + '">' +
          esc(r.passed ? t('testPassed') : t('testFailed')) + '</span> <b>' + esc(r.name) + '</b><ul>' + checks + '</ul></div>';
      }).join('');
    }
    sec.innerHTML =
        '<div class="card"><h3>' + esc(t('language')) + ' · ' + esc(t('units')) + ' · ' + esc(t('theme')) + ' · ' + esc(t('view')) + '</h3>' +
        '<div class="field-grid">' +
        '<label class="field"><span class="field-label">' + esc(t('language')) + '</span>' +
          selectHtml('set.lang', [{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }], state.lang) + '</label>' +
        '<label class="field"><span class="field-label">' + esc(t('units')) + '</span>' +
          selectHtml('set.units', [{ value: 'metric', label: t('metric') }, { value: 'imperial', label: t('imperial') }], state.units) + '</label>' +
        '<label class="field"><span class="field-label">' + esc(t('theme')) + '</span>' +
          selectHtml('set.theme', [{ value: 'dark', label: t('dark') }, { value: 'light', label: t('light') }], state.theme) + '</label>' +
        '<label class="field"><span class="field-label">' + esc(t('view')) + '</span>' +
          selectHtml('set.view', [{ value: 'full', label: t('viewFull') }, { value: 'compact', label: t('viewCompact') }], state.view) + '</label>' +
        '<label class="field"><span class="field-label">' + esc(t('viewportMode')) + '</span>' +
          selectHtml('set.viewport', [
            { value: 'auto', label: t('vpAuto') },
            { value: 'desktop', label: t('vpDesktop') },
            { value: 'tablet', label: t('vpTablet') },
            { value: 'mobile', label: t('vpMobile') }
          ], state.viewportMode || 'auto') + '</label>' +
        '</div></div>' +
      '<div class="card"><h3>' + esc(t('weatherProvider')) + '</h3>' +
        '<div class="field-grid">' +
        '<label class="field"><span class="field-label">' + esc(t('weatherProvider')) + '</span>' +
          selectHtml('set.provider', WEATHER_PROVIDERS.map(function (p) {
            return { value: p.id, label: p.label + (p.needsKey ? ' · Key' : '') };
          }), state.weatherProvider) + '</label>' +
        (providerNeedsKey(state.weatherProvider)
          ? '<label class="field"><span class="field-label">' + esc(t('weatherApiKey')) + ' · ' + esc(providerLabel(state.weatherProvider)) + '</span>' +
            '<input class="input" type="password" autocomplete="off" data-field="set.wkey" data-provider="' + esc(state.weatherProvider) + '" value="' + esc(state.weatherKeys[state.weatherProvider] || '') + '"></label>'
          : '') +
        '</div>' +
        '<p class="hint">' + esc(t('weatherApiKeyHint')) + '</p>' +
        '<p class="hint">☁ ' + esc(t('weatherFallback').replace('%1', providerLabel(state.weatherProvider))) + '</p></div>' +
      '<div class="card"><h3>' + esc(t('dbVersions')) + '</h3>' +
        '<div class="chips">' + chip(t('dbLong'), vl) + chip(t('dbShort'), vs) + '</div>' +
        (stub ? '<div class="notice notice-warn">' + esc(t('stubWarning')) + '</div>' : '') +
        (!state.dbOk ? '<div class="notice notice-warn">' + esc(t('dbError')) + '</div>' : '') + '</div>' +
      '<div class="card"><h3>' + esc(t('selfTest')) + '</h3>' + (testHtml || '<p class="hint">…</p>') + '</div>' +
      '<div class="card"><h3>' + esc(t('dataManagement')) + '</h3><div class="btn-row wrap">' +
        '<button class="btn" data-action="export" data-what="profiles">⬇ ' + esc(t('exportProfiles')) + '</button>' +
        '<button class="btn" data-action="export" data-what="overrides">⬇ ' + esc(t('exportOverrides')) + '</button>' +
        '<button class="btn" data-action="export" data-what="logbook">⬇ ' + esc(t('exportLogbook')) + '</button>' +
        '<button class="btn" data-action="export" data-what="locations">⬇ ' + esc(t('exportLocations')) + '</button>' +
        '<button class="btn" data-action="export" data-what="all">⬇ ' + esc(t('exportAll')) + '</button>' +
        '<button class="btn btn-primary" data-action="import">⬆ ' + esc(t('importData')) + '</button>' +
        '<button class="btn btn-danger" data-action="reset-all">🗑 ' + esc(t('resetAll')) + '</button>' +
      '</div></div>' +
      '<div class="card"><p class="hint">' + esc(t('disclaimer')) + '</p></div>';
  }

  /* --------------------------------------------------------------------------
   * Modals: Lexikon, Laborierungs-Editor, Profil, Logbuch
   * ------------------------------------------------------------------------*/
  function openModal(html) {
    var mr = document.getElementById('modal-root');
    mr.innerHTML = '<div class="modal-overlay" data-action="modal-close"><div class="modal" role="dialog" aria-modal="true">' +
      '<button class="modal-x" data-action="modal-close" aria-label="' + esc(t('close')) + '">✕</button>' + html + '</div></div>';
  }
  function closeModal() {
    var mr = document.getElementById('modal-root');
    if (mr) mr.innerHTML = '';
  }

  function openLexicon(topic) {
    var keys = Object.keys(LEXICON);
    var tabs = keys.map(function (k) {
      return '<button class="seg-btn' + (k === topic ? ' active' : '') + '" data-action="lexicon" data-topic="' + k + '">' + esc(LEXICON[k].title[state.lang === 'en' ? 1 : 0]) + '</button>';
    }).join('');
    var e = LEXICON[topic] || LEXICON.bc;
    var li = state.lang === 'en' ? 1 : 0;
    openModal('<h2>' + esc(t('lexicon')) + '</h2><div class="segmented lex-tabs">' + tabs + '</div>' +
      '<h3>' + esc(e.title[li]) + '</h3><p>' + esc(e.body[li]) + '</p>' +
      '<p><a class="wiki-link" href="' + esc(e.wiki[li]) + '" target="_blank" rel="noopener noreferrer">Wikipedia ↗</a></p>');
  }

  /* Laborierungs-Editor: Overrides über der Basis-DB, Standardgewicht als Vorbelegung. */
  function openLoadingEditor(type, caliber, name) {
    var list = loadingsOf(type, caliber);
    var item = null;
    for (var i = 0; i < list.length; i++) if (list[i].entry.n === name) item = list[i];
    if (!item) return;
    var e = item.entry;
    var base = dbOf(type)[caliber][item.baseIndex];
    var meta = (metaOf(type) || {})[caliber] || {};
    var weightPrefill = e.g != null ? e.g : (meta.standardWeight != null ? meta.standardWeight : null);
    var refRows = '';
    if (base.ref && Array.isArray(base.ref.distances)) {
      base.ref.distances.forEach(function (d, idx) {
        refRows += '<tr><td class="num">' + d + ' m</td>' +
          '<td><input class="input" type="number" step="any" data-field="ov.refV.' + idx + '" value="' + inputValue(e.ref.v ? e.ref.v[idx] : null) + '"></td>' +
          '<td><input class="input" type="number" step="any" data-field="ov.refE.' + idx + '" value="' + inputValue(e.ref.e ? e.ref.e[idx] : null) + '"></td></tr>';
      });
    }
    var dropRows = '';
    if (base.dropCm && Array.isArray(base.dropCm.distances)) {
      base.dropCm.distances.forEach(function (d, idx) {
        dropRows += '<tr><td class="num">' + d + ' m</td>' +
          '<td><input class="input" type="number" step="any" data-field="ov.drop.' + idx + '" value="' + inputValue(e.dropCm.values ? e.dropCm.values[idx] : null) + '"></td></tr>';
      });
    }
    openModal('<h2>' + esc(t('loadingEditor')) + '</h2>' +
      '<h3>' + esc(caliber) + ' · ' + esc(name) + '</h3>' +
      '<p class="hint">' + esc(t('editorHint')) + '</p>' +
      '<div class="field-grid">' +
        fieldHtml(t('bcG1'), 'ov.bcG1', e.bcG1, { step: '0.001', topic: 'bc' }) +
        fieldHtml(t('bcG7'), 'ov.bcG7', e.bcG7, { step: '0.001' }) +
        fieldHtml(t('v0'), 'ov.v0', e.v0, { step: '1' }) +
        fieldHtml(t('barrelDb'), 'ov.barrelMm', e.barrelMm, { step: '1' }) +
        fieldHtml(t('weight') + (e.g == null && meta.standardWeight != null ? ' · ' + t('prefillWeight') : ''), 'ov.g', weightPrefill, { step: '1' }) +
      '</div>' +
      (refRows ? '<h4>' + esc(t('refValues')) + '</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>m</th><th>' + esc(t('velocity')) + ' (m/s)</th><th>' + esc(t('energy')) + ' (J)</th></tr></thead><tbody>' + refRows + '</tbody></table></div>' : '') +
      (dropRows ? '<h4>' + esc(t('dropValues')) + '</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>m</th><th>cm</th></tr></thead><tbody>' + dropRows + '</tbody></table></div>' : '') +
      '<div class="btn-row"><button class="btn btn-primary" data-action="save-override" data-type="' + type + '" data-caliber="' + esc(caliber) + '" data-name="' + esc(name) + '">' + esc(t('saveOverride')) + '</button>' +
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
    var fields = { bcG1: num(raw.bcG1), bcG7: num(raw.bcG7), v0: num(raw.v0), barrelMm: num(raw.barrelMm), g: num(raw.g) };
    var refV = [], refE = [], drop = [];
    Object.keys(raw).forEach(function (k) {
      var m = k.match(/^refV\.(\d+)$/); if (m) refV[+m[1]] = num(raw[k]);
      m = k.match(/^refE\.(\d+)$/); if (m) refE[+m[1]] = num(raw[k]);
      m = k.match(/^drop\.(\d+)$/); if (m) drop[+m[1]] = num(raw[k]);
    });
    state.overrides[overrideKey(type, caliber, name)] = { fields: fields, refV: refV, refE: refE, drop: drop };
    saveEnvelope(APP_ID + '.overrides', state.overrides);
    closeModal();
    renderAmmoSelects(); renderCompareSelects(); renderResults();
    toast(t('overrideSaved'));
  }

  /* Profil-Modal */
  function openProfileModal(id) {
    var p = null;
    if (id) for (var i = 0; i < state.profiles.length; i++) if (state.profiles[i].id === id) p = state.profiles[i];
    var isNew = !p;
    if (isNew) p = { id: uid(), name: '', type: state.weaponType, caliber: state.sel[state.weaponType].caliber, barrelIn: null, twistIn: null, zeroM: null, sightHeightCm: null };
    var cals = calibersOf(p.type);
    openModal('<h2>' + esc(isNew ? t('newProfile') : t('edit')) + '</h2>' +
      '<div class="field-grid">' +
      '<label class="field"><span class="field-label">' + esc(t('profileName')) + '</span><input class="input" type="text" data-field="pf.name" value="' + esc(p.name) + '"></label>' +
      '<label class="field"><span class="field-label">' + esc(t('weaponType')) + '</span>' +
        selectHtml('pf.type', [{ value: 'long', label: t('tabLong') }, { value: 'short', label: t('tabShort') }], p.type) + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('caliber')) + '</span>' +
        selectHtml('pf.caliber', cals.map(function (c) { return { value: c, label: c }; }), p.caliber) + '</label>' +
      fieldHtml(t('barrelIn'), 'pf.barrelIn', p.barrelIn, { step: '0.5', min: 0 }) +
      fieldHtml(t('twist'), 'pf.twistIn', p.twistIn, { step: '0.5' }) +
      fieldHtml(t('zero') + ' (m)', 'pf.zeroM', p.zeroM, { step: '5', min: 5, placeholder: String(defaultZero(p.type)) }) +
      fieldHtml(t('sightHeight'), 'pf.sightHeightCm', p.sightHeightCm, { step: '0.5', min: 0 }) +
      '</div><p class="hint">' + esc(t('barrelMmHint')) + (p.barrelIn != null ? fmt(p.barrelIn * 25.4, 0) + ' mm' : '–') + '</p>' +
      '<div class="btn-row"><button class="btn btn-primary" data-action="save-profile" data-id="' + p.id + '" data-new="' + (isNew ? '1' : '0') + '">' + esc(t('saveProfile')) + '</button>' +
      '<button class="btn btn-ghost" data-action="modal-close">' + esc(t('cancel')) + '</button></div>');
  }

  function saveProfile(id, isNew) {
    var raw = collectModalFields('pf.');
    var p = {
      id: id, name: (raw.name || '').trim() || t('newProfile'),
      type: raw.type === 'short' ? 'short' : 'long',
      caliber: raw.caliber || null,
      barrelIn: num(raw.barrelIn), twistIn: num(raw.twistIn),
      zeroM: num(raw.zeroM), sightHeightCm: num(raw.sightHeightCm)
    };
    if (isNew === '1') state.profiles.push(p);
    else state.profiles = state.profiles.map(function (q) { return q.id === id ? p : q; });
    saveEnvelope(APP_ID + '.profiles', state.profiles);
    closeModal(); renderProfiles(); renderResults();
    toast(t('profileSaved'));
  }

  /* Logbuch-Modal */
  function openLogModal(id) {
    var e = null;
    if (id) for (var i = 0; i < state.logbook.length; i++) if (state.logbook[i].id === id) e = state.logbook[i];
    var isNew = !e;
    var profile = activeProfile();
    var selA = state.dbOk ? resolveSelection(state.weaponType, state.sel[state.weaponType]) : null;
    if (isNew) e = {
      id: uid(), date: new Date().toISOString().slice(0, 10),
      weapon: profile ? profile.name : '', ammo: selA ? selA.caliber + ' · ' + selA.entry.n : '',
      distanceM: null, groupCm: null, weather: '', note: ''
    };
    openModal('<h2>' + esc(isNew ? t('newEntry') : t('edit')) + '</h2>' +
      '<div class="field-grid">' +
      '<label class="field"><span class="field-label">' + esc(t('date')) + '</span><input class="input" type="date" data-field="lb.date" value="' + esc(e.date) + '"></label>' +
      '<label class="field"><span class="field-label">' + esc(t('weapon')) + '</span><input class="input" type="text" data-field="lb.weapon" value="' + esc(e.weapon) + '"></label>' +
      '<label class="field"><span class="field-label">' + esc(t('ammo')) + '</span><input class="input" type="text" data-field="lb.ammo" value="' + esc(e.ammo) + '"></label>' +
      fieldHtml(t('distance') + ' (m)', 'lb.distanceM', e.distanceM, { step: '5', min: 0 }) +
      fieldHtml(t('groupSize') + ' (cm)', 'lb.groupCm', e.groupCm, { step: '0.1', min: 0 }) +
      '<label class="field wide"><span class="field-label">' + esc(t('weather')) + '</span><input class="input" type="text" data-field="lb.weather" value="' + esc(e.weather) + '">' +
      '<button class="btn btn-small" data-action="log-use-weather">☁ ' + esc(t('useWeather')) + '</button></label>' +
      '<label class="field wide"><span class="field-label">' + esc(t('note')) + '</span><textarea class="input" rows="3" data-field="lb.note">' + esc(e.note) + '</textarea></label>' +
      '</div>' +
      '<div class="btn-row"><button class="btn btn-primary" data-action="save-log" data-id="' + e.id + '" data-new="' + (isNew ? '1' : '0') + '">' + esc(t('saveEntry')) + '</button>' +
      '<button class="btn btn-ghost" data-action="modal-close">' + esc(t('cancel')) + '</button></div>');
  }

  function saveLog(id, isNew) {
    var raw = collectModalFields('lb.');
    var e = {
      id: id, date: raw.date || null, weapon: raw.weapon || '', ammo: raw.ammo || '',
      distanceM: num(raw.distanceM), groupCm: num(raw.groupCm),
      weather: raw.weather || '', note: raw.note || ''
    };
    if (isNew === '1') state.logbook.unshift(e);
    else state.logbook = state.logbook.map(function (q) { return q.id === id ? e : q; });
    saveEnvelope(APP_ID + '.logbook', state.logbook);
    closeModal(); renderLogbook();
    toast(t('entrySaved'));
  }

  /* --------------------------------------------------------------------------
   * Toasts mit Undo-Aktion
   * ------------------------------------------------------------------------*/
  var toastActions = {};
  function toast(msg, actionLabel, onAction) {
    var id = uid();
    var tr = document.getElementById('toast-root');
    if (!tr) return;
    var div = document.createElement('div');
    div.className = 'toast';
    div.setAttribute('data-toast', id);
    div.innerHTML = '<span>' + esc(msg) + '</span>' +
      (actionLabel ? '<button class="btn btn-small" data-action="toast-action" data-id="' + id + '">' + esc(actionLabel) + '</button>' : '');
    tr.appendChild(div);
    if (onAction) toastActions[id] = onAction;
    setTimeout(function () {
      div.classList.add('out');
      setTimeout(function () { div.remove(); delete toastActions[id]; }, 350);
    }, actionLabel ? 8000 : 3500);
  }

  /* --------------------------------------------------------------------------
   * GPS, Wetter (Open-Meteo, nie gecacht), Kompass-Snapshot
   * ------------------------------------------------------------------------*/
  function requestGps() {
    if (!navigator.geolocation) { toast(t('gpsError')); return; }
    try {
      navigator.geolocation.getCurrentPosition(function (pos) {
        state.env.latitudeDeg = Math.round(pos.coords.latitude * 1000) / 1000;
        state.env.altitudeM = pos.coords.altitude != null ? Math.round(pos.coords.altitude) : state.env.altitudeM;
        state.env.locationName = 'GPS ' + pos.coords.latitude.toFixed(3) + ', ' + pos.coords.longitude.toFixed(3);
        var gpsLocationEl = document.getElementById('gps-location');
        if (gpsLocationEl) {
       gpsLocationEl.textContent = state.env.locationName;
       }
      
        
        state.lastWeather = state.lastWeather || null;
        state.gpsLon = pos.coords.longitude;
        persistSettings(); renderCalcSection();
        toast(t('gpsOk'));
      }, function () { toast(t('gpsError')); }, { timeout: 8000, maximumAge: 60000 });
    } catch (e) { toast(t('gpsError')); }
  }

  function applyCity(idx) {
    var c = CITIES[idx];
    if (!c) return;
    state.env.latitudeDeg = c.lat;
    state.env.altitudeM = c.alt;
    state.env.locationName = c.n + ' (' + c.c + ')';
    state.gpsLon = c.lon;
    persistSettings(); renderCalcSection();
  }

  /* --------------------------------------------------------------------------
   * Multi-Provider-Wetterabruf: fetchWeatherProvider baut je Dienst die URL,
   * normalisiert Temp / Druck / Feuchte / Wind und faellt bei Fehlern auto-
   * matisch auf Open-Meteo zurueck. API-Keys (OWM, WeatherAPI, Meteoblue)
   * liegen nur im localStorage (Key sniperWeatherProvider), nie im Export.
   * Wetter-APIs werden nie gecacht (cache: no-store; sw.js umgeht sie).
   * ------------------------------------------------------------------------*/
  function weatherUrlFor(provider, lat, lon, key) {
    if (provider === 'openweathermap') {
      return 'https://api.openweathermap.org/data/2.5/weather?lat=' + encodeURIComponent(lat) +
        '&lon=' + encodeURIComponent(lon) + '&units=metric&appid=' + encodeURIComponent(key || '');
    }
    if (provider === 'weatherapi') {
      return 'https://api.weatherapi.com/v1/current.json?key=' + encodeURIComponent(key || '') +
        '&q=' + lat + ',' + lon;
    }
    if (provider === 'meteoblue') {
      return 'https://a.meteoblue.com/v1/current?lat=' + lat + '&lon=' + lon +
        '&mbl_key=' + encodeURIComponent(key || '');
    }
    /* MET Norway / Yr: kein Key, CORS ok, global. */
    if (provider === 'metno') {
      return 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' + lat + '&lon=' + lon;
    }
    /* NWS (USA only): Punkt-Serie aus Grid-XY ermitteln, dann current. */
    if (provider === 'nws') {
      return 'https://api.weather.gov/points/' + (+lat).toFixed(4) + ',' + (+lon).toFixed(4);
    }
    /* Bright Sky (DWD, Deutschland only): JSON-API, kein Key. */
    if (provider === 'brightsky') {
      return 'https://api.brightsky.dev/weather?lat=' + lat + '&lon=' + lon;
    }
    /* wttr.in: Community-Notnagel, liefert JSON (format=j1). */
    if (provider === 'wttr') {
      return 'https://wttr.in/' + (+lat).toFixed(3) + ',' + (+lon).toFixed(3) + '?format=j1';
    }
    /* QWeather / HeFeng (China-Fokus): Key noetig, now-Daten. */
    if (provider === 'qweather') {
      return 'https://devapi.qweather.com/v7/weather/now?location=' +
        (+lon).toFixed(2) + ',' + (+lat).toFixed(2) + '&key=' + encodeURIComponent(key || '');
    }
    /* Visual Crossing: Timeline-API, Key noetig. */
    if (provider === 'visualcrossing') {
      var d = new Date().toISOString().slice(0, 10);
      return 'https://www.visualcrossing.com/wservice/rest/timedata/json' +
        '?key=' + encodeURIComponent(key || '') +
        '&date=' + d + '&location=' + lat + ',' + lon + '&units=metric&format=json';
    }
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
      '&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms';
  }

  function normalizeWeather(provider, j) {
    var w = null;
    if (provider === 'openweathermap') {
      var main = j && j.main, wind = j && j.wind;
      if (!main) return null;
      w = { tempC: num(main.temp), pressureHpa: num(main.pressure), humidityPct: num(main.humidity),
            windSpeedMs: wind ? num(wind.speed) : 0, windDirDeg: wind ? num(wind.deg) : null };
    } else if (provider === 'weatherapi') {
      var cur = j && j.current;
      if (!cur) return null;
      w = { tempC: num(cur.temp_c), pressureHpa: num(cur.pressure_mb), humidityPct: num(cur.humidity),
            windSpeedMs: cur.wind_kph != null ? num(cur.wind_kph) / 3.6 : 0, windDirDeg: num(cur.wind_degree) };
    } else if (provider === 'meteoblue') {
      if (!j || j.temperature == null) return null;
      w = { tempC: num(j.temperature), pressureHpa: num(j.pressure), humidityPct: num(j.humidity),
            windSpeedMs: num(j.wind_speed), windDirDeg: num(j.wind_direction) };
    } else if (provider === 'metno') {
      /* locationforecast 2.0: naechster Zeitblock mit all data. */
      var ts = j && j.properties && j.properties.timeseries;
      if (!ts || !ts.length) return null;
      var d0 = ts[0].data, inst = d0 && d0.instant && d0.instant.details;
      if (!inst) return null;
      var air = d0.next_1_hours || d0.next_6_hours;
      w = { tempC: num(inst.air_temperature), humidityPct: num(inst.relative_humidity),
            pressureHpa: num(inst.air_pressure_at_sea_level),
            windSpeedMs: num(inst.wind_speed), windDirDeg: num(inst.wind_from_direction) };
      if (w.pressureHpa === null && d0.instant && d0.instant.details) w.pressureHpa = null;
      void air;
    } else if (provider === 'brightsky') {
      /* Bright Sky (DWD): weather[]. */
      var rows = j && j.weather;
      if (!rows || !rows.length) return null;
      var now = new Date(), best = rows[0];
      for (var bi = 0; bi < rows.length; bi++) {
        var bt = Date.parse(rows[bi].timestamp);
        if (!isNaN(bt) && bt <= +now) best = rows[bi];
      }
      w = { tempC: num(best.temperature), humidityPct: num(best.relative_humidity),
            pressureHpa: num(best.pressure_mbar), windSpeedMs: num(best.wind_speed),
            windDirDeg: num(best.wind_direction) };
    } else if (provider === 'wttr') {
      var cur = j && j.current_condition && j.current_condition[0];
      if (!cur) return null;
      w = { tempC: num(cur.temp_C), humidityPct: num(cur.humidity),
            pressureHpa: num(cur.pressure_mb != null ? cur.pressure_mb : cur.pressure),
            windSpeedMs: cur.windspeedKmph != null ? num(cur.windspeedKmph) / 3.6 : null,
            windDirDeg: num(cur.winddir16Point != null ? degFromCompass(cur.winddir16Point) : cur.winddegree) };
      if (w.windSpeedMs === null) w.windSpeedMs = 0;
    } else if (provider === 'qweather') {
      var qn = j && j.now;
      if (!qn) return null;
      w = { tempC: num(qn.temp), humidityPct: num(qn.humidity), pressureHpa: num(qn.pressure),
            windSpeedMs: num(qn.windSpeed) / 3.6, /* km/h -> m/s */
            windDirDeg: degFromCompass(qn.wind360 != null ? qn.wind360 : qn.windDir) };
      if (w.windSpeedMs === null || !isFinite(w.windSpeedMs)) w.windSpeedMs = 0;
    } else if (provider === 'visualcrossing') {
      var days = j && j.days, vals = j && j.values;
      var row = null;
      if (Array.isArray(vals) && vals.length) row = vals[0];
      else if (Array.isArray(days) && days.length) row = days[0];
      if (!row) return null;
      w = { tempC: num(row.temp), humidityPct: num(row.humidity), pressureHpa: num(row.pressure),
            windSpeedMs: num(row.windspeed != null ? row.windspeed : row.windSpeed) / 3.6,
            windDirDeg: num(row.winddir != null ? row.winddir : row.windDirection) };
      if (w.windSpeedMs === null || !isFinite(w.windSpeedMs)) w.windSpeedMs = 0;
    } else if (provider === 'nws') {
      /* points-Antwort enthaelt nur Grid-Metadaten; eigentliche Werte ueber
         fetchNwsCurrent() geholt werden -> hier als Platzhalter ungenutzt. */
      return null;
    } else {
      var c = j && j.current;
      if (!c) return null;
      w = { tempC: num(c.temperature_2m), humidityPca: undefined, pressureHpa: num(c.surface_pressure),
            humidityPct: num(c.relative_humidity_2m), windSpeedMs: num(c.wind_speed_10m),
            windDirDeg: num(c.wind_direction_10m) };
      delete w.humidityPca;
    }
    if (!w || w.tempC === null || !isFinite(w.tempC)) return null;
    if (w.windSpeedMs === null || !isFinite(w.windSpeedMs)) w.windSpeedMs = 0;
    return w;
  }

  /* Himmelsrichtung ("NNW") -> Grad; Zahlen werden durchgereicht. */
  var COMPASS_16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                    'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  function degFromCompass(v) {
    if (v == null) return null;
    var n = +v;
    if (isFinite(n)) return ((n % 360) + 360) % 360;
    var s = String(v).trim().toUpperCase();
    for (var i = 0; i < 16; i++) if (COMPASS_16[i] === s) return i * 22.5;
    return null;
  }

  function fetchWeatherJson(url, ctrl) {
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined,
      headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); });
  }

  /* NWS (nur USA): points -> grid-xy + iso8601-Offset, dann aktuelle Werte. */
  function fetchNws(lat, lon, ctrl) {
    return fetchWeatherJson(weatherUrlFor('nws', lat, lon, ''), ctrl)
      .then(function (pj) {
        var p = pj && pj.properties;
        if (!p || !p.gridId || p.gridX == null || p.gridY == null) throw new Error('data');
        return fetchWeatherJson('https://api.weather.gov/gridpoints/' + p.gridId + '/' +
          p.gridX + ',' + p.gridY, ctrl).then(function (gj) {
            var g = gj && gj.properties;
            if (!g || !g.forecastStart || !Array.isArray(g.forecastHours60StartTime) ||
                !Array.isArray(g.temperature) || !Array.isArray(g.relativeHumidity) ||
                !Array.isArray(g.windSpeed) || !Array.isArray(g.windDirection)) throw new Error('data');
            var start = Date.parse(g.forecastStart);
            var off = Math.max(0, Math.floor((Date.now() - start) / 3600000));
            var pick = function (arr) {
              var v = arr[Math.min(off, arr.length - 1)];
              return v == null ? null : parseFloat(String(v).replace(/[^\d.\-]/g, ''));
            };
            return { tempC: pick(g.temperature), pressureHpa: null,
                     humidityPct: pick(g.relativeHumidity), windSpeedMs: (pick(g.windSpeed) || 0) / 3.6,
                     windDirDeg: degFromCompass(pick(g.windDirection)) };
          });
      });
  }

  function fetchWeatherFrom(provider, lat, lon) {
    var key = state.weatherKeys[provider] || '';
    if (providerNeedsKey(provider) && !key) {
      return Promise.reject(new Error('needs-key'));
    }
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 10000) : null;
    var done = function (fn) {
      return function (v) { if (timer) clearTimeout(timer); return fn ? fn(v) : v; };
    };
    var fail = function (e) { if (timer) clearTimeout(timer); throw e; };
    if (provider === 'nws') {
      /* Zweistufiger Abruf (points -> gridpoints), nur innerhalb der USA gueltig. */
      if (lat > 49.5 || lat < 24 || lon > -66.5 || lon < -125) return Promise.reject(new Error('region'));
      return fetchNws(lat, lon, ctrl).then(done(), fail);
    }
    return fetchWeatherJson(weatherUrlFor(provider, lat, lon, key), ctrl)
      .then(function (j) {
        var w = normalizeWeather(provider, j);
        if (!w) throw new Error('data');
        w.provider = provider;
        return w;
      }, fail);
  }

  function applyWeather(w, lat, lon) {
    state.env.tempC = w.tempC;
    if (w.humidityPct !== null && w.humidityPct !== undefined) state.env.humidityPct = w.humidityPct;
    if (w.pressureHpa !== null && w.pressureHpa !== undefined) state.env.pressureHpa = w.pressureHpa;
    state.env.windSpeedMs = w.windSpeedMs || 0;
    if (w.windDirDeg !== null && w.windDirDeg !== undefined) {
      state.env.windAngleDeg = Math.round((w.windDirDeg - (num(state.env.azimuthDeg) || 0) + 360) % 360);
    }
    state.lastWeather = {
      tempC: w.tempC, humidityPct: w.humidityPct, pressureHpa: w.pressureHpa,
      windSpeedMs: w.windSpeedMs, windDirDeg: w.windDirDeg, provider: w.provider,
      location: state.env.locationName || (lat + ',' + lon),
      time: new Date().toLocaleTimeString(state.lang === 'de' ? 'de-DE' : 'en-US', { hour: '2-digit', minute: '2-digit' })
    };
    persistSettings(); renderCalcSection(); renderFastSection();
  }

  function fetchWeather() {
    var lat = num(state.env.latitudeDeg);
    var lon = num(state.gpsLon);
    if (lat === null || lon === null) { toast(t('gpsError')); return; }
    var provider = state.weatherProvider || 'open-meteo';
    /* Key-basierter Dienst ohne Key: direkt transparent auf Open-Meteo. */
    if (providerNeedsKey(provider) && !(state.weatherKeys[provider] || '')) provider = 'open-meteo';
    fetchWeatherFrom(provider, lat, lon)
      .then(function (w) { applyWeather(w, lat, lon); toast(t('weatherLoaded')); })
      .catch(function (e) {
        var msg = e && e.message === 'needs-key'
          ? t('weatherNeedsKey').replace('%1', providerLabel(state.weatherProvider))
          : null;
        if (provider !== 'open-meteo') {
          /* Fallback: gewaehlter Provider fehlgeschlagen -> automatisch Open-Meteo. */
          fetchWeatherFrom('open-meteo', lat, lon)
            .then(function (w) {
              applyWeather(w, lat, lon);
              toast(msg || t('weatherFallback').replace('%1', providerLabel(provider)));
            })
            .catch(function () { toast(msg || t('weatherError')); });
        } else {
          toast(msg || t('weatherError'));
        }
      });
  }

  /* Kompass: 5 Messungen in 2 Sekunden, Kreismittelwert, Ampel 3°/8°. */
  var sensorHandler = null, sensorTimer = null;
  function sensorSnapshot() {
    if (state.sensorRunning) return;
    if (typeof DeviceOrientationEvent === 'undefined') { toast(t('sensorNone')); return; }
    function start() {
      state.sensorRunning = true;
      renderCalcSection();
      var latest = null;
      var samples = [];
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
          sensorHandler = null;
          state.sensorRunning = false;
          if (samples.length < 3) { toast(t('sensorNone')); renderCalcSection(); return; }
          var sinSum = 0, cosSum = 0;
          samples.forEach(function (h) { sinSum += Math.sin(h * Math.PI / 180); cosSum += Math.cos(h * Math.PI / 180); });
          var mean = (Math.atan2(sinSum, cosSum) * 180 / Math.PI + 360) % 360;
          var r = Math.sqrt(sinSum * sinSum + cosSum * cosSum) / samples.length;
          var spread = r > 0.999999 ? 0 : Math.sqrt(Math.max(0, -2 * Math.log(Math.max(r, 1e-9)))) * 180 / Math.PI;
          state.sensor = { headingDeg: mean, spreadDeg: spread, at: Date.now() };
          renderCalcSection();
        }
      }, 400);
    }
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (res) {
        if (res === 'granted') start(); else toast(t('sensorPermission'));
      }).catch(function () { toast(t('sensorPermission')); });
    } else start();
  }

  /* --------------------------------------------------------------------------
   * Export / Import (Profile, Overrides, Logbuch)
   * ------------------------------------------------------------------------*/
  function exportData(what) {
    var payload = { app: APP_ID, version: STORAGE_VERSION, type: what, exportedAt: new Date().toISOString(), data: null };
    if (what === 'profiles') payload.data = state.profiles;
    else if (what === 'overrides') payload.data = state.overrides;
    else if (what === 'logbook') payload.data = state.logbook;
    else if (what === 'locations') payload.data = state.locations;
    else payload.data = { profiles: state.profiles, overrides: state.overrides, logbook: state.logbook, locations: state.locations };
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
          state.overrides = j.data;
          saveEnvelope(APP_ID + '.overrides', state.overrides);
        } else if (j.type === 'logbook' && Array.isArray(j.data)) {
          state.logbook = j.data.filter(function (e) { return e && e.id; });
          saveEnvelope(APP_ID + '.logbook', state.logbook);
        } else if (j.type === 'locations' && Array.isArray(j.data)) {
          state.locations = sanitizeLocations(j.data);
          saveLocations();
        } else if (j.type === 'all' && j.data) {
          if (Array.isArray(j.data.profiles)) { state.profiles = j.data.profiles; saveEnvelope(APP_ID + '.profiles', state.profiles); }
          if (j.data.overrides && typeof j.data.overrides === 'object') { state.overrides = j.data.overrides; saveEnvelope(APP_ID + '.overrides', state.overrides); }
          if (Array.isArray(j.data.logbook)) { state.logbook = j.data.logbook; saveEnvelope(APP_ID + '.logbook', state.logbook); }
          if (Array.isArray(j.data.locations)) { state.locations = sanitizeLocations(j.data.locations); saveLocations(); }
        } else throw new Error('format');
        renderProfiles(); renderLogbook(); renderAmmoSelects(); renderResults();
        renderLocations(); renderFastSection();
        toast(t('importOk'));
      } catch (e) { toast(t('importError')); }
    };
    reader.onerror = function () { toast(t('importError')); };
    reader.readAsText(file);
  }

  /* --------------------------------------------------------------------------
   * Ereignisse (Delegation, keine Listener-Leaks bei Re-Renders)
   * ------------------------------------------------------------------------*/
  function onClick(ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    if (action === 'modal-close' && el.classList.contains('modal-overlay') && ev.target !== el) return;
    switch (action) {
      case 'nav': showSection(el.getAttribute('data-section')); break;
      case 'toggle-theme': state.theme = state.theme === 'dark' ? 'light' : 'dark'; persistSettings(); buildShell(); break;
      case 'toggle-lang': state.lang = state.lang === 'de' ? 'en' : 'de'; persistSettings(); buildShell(); break;
      case 'toggle-units': state.units = isImp() ? 'metric' : 'imperial'; persistSettings(); buildShell(); break;
      case 'toggle-view': state.view = state.view === 'compact' ? 'full' : 'compact'; persistSettings(); buildShell(); break;
      case 'weapon-type': {
        var type = el.getAttribute('data-type');
        if (type !== state.weaponType) {
          state.weaponType = type;
          state.shot.zeroM = null; // Zero-Standard je Typ: 100 m lang, 25 m kurz.
          state.shot.sightHeightCm = null;
          persistSettings(); renderCalcSection();
        }
        break;
      }
      case 'lexicon': openLexicon(el.getAttribute('data-topic') || 'bc'); break;
      case 'accordion-toggle': toggleAccordion(el); break;
      case 'modal-close': closeModal(); break;
      case 'edit-loading': openLoadingEditor(el.getAttribute('data-type'), el.getAttribute('data-caliber'), el.getAttribute('data-name')); break;
      case 'save-override': saveOverride(el.getAttribute('data-type'), el.getAttribute('data-caliber'), el.getAttribute('data-name')); break;
      case 'reset-override': {
        delete state.overrides[overrideKey(el.getAttribute('data-type'), el.getAttribute('data-caliber'), el.getAttribute('data-name'))];
        saveEnvelope(APP_ID + '.overrides', state.overrides);
        closeModal(); renderAmmoSelects(); renderCompareSelects(); renderResults();
        toast(t('overrideReset'));
        break;
      }
      case 'new-profile': openProfileModal(null); break;
      case 'edit-profile': openProfileModal(el.getAttribute('data-id')); break;
      case 'save-profile': saveProfile(el.getAttribute('data-id'), el.getAttribute('data-new')); break;
      case 'apply-profile': {
        var p = null;
        state.profiles.forEach(function (q) { if (q.id === el.getAttribute('data-id')) p = q; });
        if (p) {
          state.activeProfileId = p.id;
          state.weaponType = p.type || 'long';
          if (p.caliber) state.sel[state.weaponType].caliber = p.caliber;
          state.shot.zeroM = p.zeroM != null ? p.zeroM : null;
          state.shot.sightHeightCm = p.sightHeightCm != null ? p.sightHeightCm : null;
          persistSettings(); renderCalcSection(); renderProfiles();
          toast(t('profileApplied'));
        }
        break;
      }
      case 'delete-profile': {
        var id = el.getAttribute('data-id');
        var removed = null;
        state.profiles = state.profiles.filter(function (q) { if (q.id === id) { removed = q; return false; } return true; });
        if (state.activeProfileId === id) state.activeProfileId = null;
        saveEnvelope(APP_ID + '.profiles', state.profiles);
        renderProfiles(); renderResults();
        toast(t('profileDeleted'), t('undo'), function () {
          if (removed) { state.profiles.push(removed); saveEnvelope(APP_ID + '.profiles', state.profiles); renderProfiles(); toast(t('restored')); }
        });
        break;
      }
      case 'new-log': openLogModal(null); break;
      case 'edit-log': openLogModal(el.getAttribute('data-id')); break;
      case 'save-log': saveLog(el.getAttribute('data-id'), el.getAttribute('data-new')); break;
      case 'log-use-weather': {
        var w = state.lastWeather;
        var input = document.querySelector('#modal-root [data-field="lb.weather"]');
        if (input && w) input.value = fmt(w.tempC, 1) + ' °C, ' + fmt(w.pressureHpa, 0) + ' hPa, ' + fmt(w.humidityPct, 0) + ' %, ' + t('windFrom') + ' ' + fmt(w.windDirDeg, 0) + '° ' + fmt(w.windSpeedMs, 1) + ' m/s';
        else if (!w) toast(t('weatherError'));
        break;
      }
      case 'delete-log': {
        var lid = el.getAttribute('data-id');
        var gone = null;
        state.logbook = state.logbook.filter(function (q) { if (q.id === lid) { gone = q; return false; } return true; });
        saveEnvelope(APP_ID + '.logbook', state.logbook);
        renderLogbook();
        toast(t('entryDeleted'), t('undo'), function () {
          if (gone) { state.logbook.unshift(gone); saveEnvelope(APP_ID + '.logbook', state.logbook); renderLogbook(); toast(t('restored')); }
        });
        break;
      }
      case 'gps': requestGps(); break;
      case 'weather': fetchWeather(); break;
      case 'fast-quick': {
        var qm = num(el.getAttribute('data-m'));
        if (qm !== null && qm > 0) {
          state.fast.rangeM = Math.max(5, Math.min(2000, Math.round(qm)));
          saveFastRange(); renderFastSection();
        }
        break;
      }
      case 'add-location': addLocationFromForm(); break;
      case 'use-location': useLocationById(el.getAttribute('data-id')); break;
      case 'del-location': deleteLocationById(el.getAttribute('data-id')); break;
      case 'gps-fill-loc': fillLocFormFromGps(); break;
      case 'sensor': sensorSnapshot(); break;
      case 'apply-azimuth': {
        if (state.sensor) {
          state.env.azimuthDeg = Math.round(state.sensor.headingDeg);
          persistSettings(); renderCalcSection();
        }
        break;
      }
      case 'export': exportData(el.getAttribute('data-what')); break;
      case 'import': document.getElementById('import-file').click(); break;
      case 'reset-all': {
        if (window.confirm(t('resetConfirm'))) {
          ['settings', 'profiles', 'overrides', 'logbook'].forEach(function (k) {
            try { localStorage.removeItem(APP_ID + '.' + k); } catch (e) {}
          });
          toast(t('resetDone'));
          setTimeout(function () { location.reload(); }, 600);
        }
        break;
      }
      case 'toast-action': {
        var fn = toastActions[el.getAttribute('data-id')];
        if (fn) { fn(); delete toastActions[el.getAttribute('data-id')]; }
        var toastEl = el.closest('.toast');
        if (toastEl) toastEl.remove();
        break;
      }
    }
  }

  function onChange(ev) {
    var el = ev.target.closest('[data-field]');
    if (!el) return;
    var field = el.getAttribute('data-field');
    var value = el.type === 'checkbox' ? el.checked : el.value;
    if (field === 'import-file') return;
    if (el.id === 'import-file') return;
    switch (field) {
      case 'ammo.caliber':
        state.sel[state.weaponType].caliber = value;
        state.sel[state.weaponType].name = null;
        persistSettings(); renderAmmoSelects(); renderResults(); break;
      case 'ammo.loading': {
        var sel = resolveSelection(state.weaponType, state.sel[state.weaponType]);
        if (sel && sel.list[+value]) state.sel[state.weaponType].name = sel.list[+value].entry.n;
        persistSettings(); renderResults(); break;
      }
      case 'compareOn':
        state.compareOn = !!value; persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp.type':
        state.cmp.type = value; state.cmp.caliber = null; state.cmp.name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp.caliber':
        state.cmp.caliber = value; state.cmp.name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp.loading': {
        var cs = resolveSelection(state.cmp.type, state.cmp);
        if (cs && cs.list[+value]) state.cmp.name = cs.list[+value].entry.n;
        persistSettings(); renderResults(); break;
      }
      case 'city': if (value !== '') applyCity(+value); break;
      case 'location-pick': if (value !== '') applyLocationValue(value); break;
      case 'fast.range': {
        var fr = num(value);
        if (fr !== null && fr > 0) {
          state.fast.rangeM = Math.max(5, Math.min(2000, Math.round(isImp() ? B.convert.ydToM(fr) : fr)));
          saveFastRange(); renderFastResults();
        }
        break;
      }
      case 'loc.fav': toggleLocationFav(el.getAttribute('data-id'), !!value); break;
      case 'set.provider':
        state.weatherProvider = value; saveWeatherPrefs(); persistSettings(); renderSettings();
        toast(t('weatherProviderSaved')); break;
      case 'set.wkey': {
        var pk = el.getAttribute('data-provider') || state.weatherProvider;
        state.weatherKeys[pk] = String(value || '').trim();
        saveWeatherPrefs(); toast(t('weatherProviderSaved')); break;
      }
      case 'env.windUnit': state.env.windUnit = value; persistSettings(); renderCalcSection(); break;
      case 'env.windSpeed': {
        var v = num(value);
        state.env.windSpeedMs = v === null ? 0 : (state.env.windUnit === 'kmh' ? v / 3.6 : v);
        persistSettings(); renderResults(); renderFastResults(); break;
      }
      case 'env.tempC': state.env.tempC = num(value); persistSettings(); renderResults(); renderFastResults(); break;
      case 'env.pressureHpa': state.env.pressureHpa = num(value); persistSettings(); renderResults(); renderFastResults(); break;
      case 'env.humidityPct': state.env.humidityPct = num(value); persistSettings(); renderResults(); renderFastResults(); break;
      case 'env.altitudeM': state.env.altitudeM = num(value); persistSettings(); renderResults(); renderFastResults(); break;
      case 'env.latitudeDeg': state.env.latitudeDeg = num(value); persistSettings(); renderResults(); renderFastResults(); break;
      case 'env.azimuthDeg': state.env.azimuthDeg = num(value); persistSettings(); renderResults(); break;
      case 'env.shotAngleDeg': state.env.shotAngleDeg = num(value); persistSettings(); renderResults(); break;
      case 'env.enableCoriolis': state.env.enableCoriolis = !!value; persistSettings(); renderResults(); break;
      case 'env.enableSpinDrift': state.env.enableSpinDrift = !!value; persistSettings(); renderResults(); break;
      case 'shot.zeroDisplay': {
        var z = num(value);
        state.shot.zeroM = z === null ? null : (isImp() ? B.convert.ydToM(z) : z);
        persistSettings(); renderResults(); break;
      }
      case 'shot.sightHeightCm': state.shot.sightHeightCm = num(value); persistSettings(); renderResults(); break;
      case 'shot.clickUnit': state.shot.clickUnit = value; persistSettings(); renderResults(); break;
      case 'shot.dragModel': state.shot.dragModel = value; persistSettings(); renderResults(); break;
      case 'shot.extended': state.shot.extended = !!value; persistSettings(); renderResults(); break;
      case 'shot.show25': state.shot.show25 = !!value; persistSettings(); renderResults(); break;
      case 'set.lang': state.lang = value; persistSettings(); buildShell(); break;
      case 'set.units': state.units = value; persistSettings(); buildShell(); break;
      case 'set.theme': state.theme = value; persistSettings(); buildShell(); break;
      case 'set.view': state.view = value; persistSettings(); buildShell(); break;
      case 'set.viewport':
        /* Task 2.2: nur CSS-Klasse/Max-Width umschalten – instant, kein Re-Render. */
        state.viewportMode = value; saveViewportMode(); applyViewport(); break;
      case 'pf.type': {
        // Kaliberliste im Profil-Modal passend zum Typ neu aufbauen.
        var calSel = document.querySelector('#modal-root [data-field="pf.caliber"]');
        if (calSel) {
          calSel.innerHTML = calibersOf(value).map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
        }
        break;
      }
      default: break; // Modal-Felder (ov.*, pf.*, lb.*) werden erst beim Speichern gelesen.
    }
  }

  function onInput(ev) {
    var el = ev.target.closest('[data-field]');
    if (!el) return;
    var field = el.getAttribute('data-field');
    if (field === 'env.windAngleDeg') {
      state.env.windAngleDeg = num(el.value) || 0;
      var lbl = document.getElementById('wind-angle-val');
      if (lbl) lbl.textContent = fmt(state.env.windAngleDeg, 0) + '°';
      persistSettings(); renderResults();
    } else if (field === 'pf.barrelIn') {
      // Live-Hinweis Zoll -> mm im Profil-Modal.
      var hint = document.querySelector('#modal-root .hint');
      var mm = num(el.value);
      if (hint) hint.textContent = t('barrelMmHint') + (mm != null ? fmt(mm * 25.4, 0) + ' mm' : '–');
    }
  }

  /* --------------------------------------------------------------------------
   * Boot
   * ------------------------------------------------------------------------*/
  function boot() {
    root = document.getElementById('app');
    if (!root || !B) {
      // Ohne Engine kein Betrieb: sichtbare Fehlermeldung statt Absturz.
      if (root) root.innerHTML = '<div class="db-error" role="alert">ballistics.js nicht geladen.</div>';
      return;
    }
    restoreState();
    validateDatabases();
    buildShell();
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeModal(); });
    /* Eigene Standorte aus localStorage laden und Standort-Tab fuellen,
       damit renderLocations() auch ohne boolesche env-Werte im change-Handler
       nie als "undefined" fehlschlaegt. */
    state.locations = loadLocations();
    renderLocations();
    document.getElementById('import-file').addEventListener('change', function (ev) {
      if (ev.target.files && ev.target.files[0]) importFile(ev.target.files[0]);
      ev.target.value = '';
    });
    // Physik-Selbsttest asynchron nach dem ersten Rendern.
    setTimeout(function () {
      try { state.selfTest = B.selfTest(); } catch (e) { state.selfTest = null; }
      renderSettings();
    }, 60);
    // Service Worker registrieren (offline-Fähigkeit), nie auf file://.
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () { /* offline-Cache optional */ });
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
```


===== style.css (1796 Zeilen, 57103 Bytes) =====

```css
/* ============================================================================
   style.css — Sniper Ballistik
   ----------------------------------------------------------------------------
   Art Direction: Präzisions-Instrument / Langstrecken-Optik.
   Gunmetal-Nacht als dominante Fläche, Reticle-Amber als Leuchtfarbe,
   Tracer-Grün für Treffer/Erfolg, echtes Rot für Gefahr, Elektro-Blau für Info.
   Zahlen tabellarisch-monospace. Mobile-First, Einhand-Bedienung, Dark Mode
   als Standard. Kein Framework, keine externen Fonts (offline-fähig).
   ========================================================================== */

/* ----------------------------------------------------------------------------
   1. Design-Tokens (Dark = Standard)
   -------------------------------------------------------------------------- */
:root {
  --bg: #0a0e13;
  --bg-deep: #06090d;
  --surface: #111823;
  --surface-2: #16202e;
  --surface-3: #1c2938;
  --overlay: rgba(6, 9, 13, 0.72);
  --line: #24344a;
  --line-soft: #1a2636;

  --text: #e9f0f7;
  --text-dim: #9db0c3;
  --text-faint: #64788e;

  --amber: #f5a524;
  --amber-hot: #ff7a1a;
  --amber-soft: rgba(245, 165, 36, 0.14);
  --green: #38d39f;
  --green-soft: rgba(56, 211, 159, 0.13);
  --red: #ff5d6c;
  --red-soft: rgba(255, 93, 108, 0.13);
  --blue: #58a6ff;
  --blue-soft: rgba(88, 166, 255, 0.13);
  --magenta: #e879f9;

  --ok: var(--green);
  --warn: var(--amber);
  --danger: var(--red);
  --info: var(--blue);

  --font-ui: "Avenir Next", "Segoe UI Variable", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
  --font-num: ui-monospace, "SF Mono", "Cascadia Mono", "Roboto Mono", Menlo, Consolas, monospace;

  --nav-h: 64px;
  --radius: 14px;
  --radius-s: 9px;
  --touch: 46px;
  --gap: 12px;
  --max-w: 1280px;
  --shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  --glow-amber: 0 0 0 1px rgba(245, 165, 36, 0.35), 0 0 18px rgba(245, 165, 36, 0.18);

  color-scheme: dark;
}

/* Light Mode */
.app[data-theme="light"] {
  --bg: #efece4;
  --bg-deep: #e4e0d5;
  --surface: #fbfaf6;
  --surface-2: #f3f0e8;
  --surface-3: #eae6db;
  --overlay: rgba(38, 42, 48, 0.45);
  --line: #d4cdbd;
  --line-soft: #e0dacb;

  --text: #1b2430;
  --text-dim: #4d5c6d;
  --text-faint: #83919f;

  --amber: #a35c00;
  --amber-hot: #c2410c;
  --amber-soft: rgba(163, 92, 0, 0.12);
  --green: #0c7a54;
  --green-soft: rgba(12, 122, 84, 0.12);
  --red: #c22334;
  --red-soft: rgba(194, 35, 52, 0.10);
  --blue: #1d5fc2;
  --blue-soft: rgba(29, 95, 194, 0.10);
  --magenta: #a21caf;

  --shadow: 0 10px 26px rgba(60, 55, 40, 0.16);
  --glow-amber: 0 0 0 1px rgba(163, 92, 0, 0.35), 0 0 14px rgba(163, 92, 0, 0.12);

  color-scheme: light;
}

/* ----------------------------------------------------------------------------
   2. Grundlayout + Hintergrundschichten
   -------------------------------------------------------------------------- */
* { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  background: var(--bg-deep);
  font-family: var(--font-ui);
  color: var(--text);
  overscroll-behavior-y: none;
}

.app {
  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  background:
    radial-gradient(1100px 520px at 12% -6%, rgba(245, 165, 36, 0.07), transparent 60%),
    radial-gradient(900px 600px at 108% 112%, rgba(56, 211, 159, 0.06), transparent 60%),
    linear-gradient(180deg, var(--bg) 0%, var(--bg-deep) 100%);
  color: var(--text);
  isolation: isolate;
}

.app[data-theme="light"] {
  background:
    radial-gradient(1100px 520px at 12% -6%, rgba(163, 92, 0, 0.08), transparent 60%),
    radial-gradient(900px 600px at 108% 112%, rgba(12, 122, 84, 0.07), transparent 60%),
    linear-gradient(180deg, var(--bg) 0%, var(--bg-deep) 100%);
}

/* Mil-Dot-Raster als Instrumenten-Anmutung */
.app::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: -2;
  pointer-events: none;
  background-image:
    repeating-linear-gradient(0deg, rgba(157, 176, 195, 0.045) 0 1px, transparent 1px 56px),
    repeating-linear-gradient(90deg, rgba(157, 176, 195, 0.045) 0 1px, transparent 1px 56px);
}

/* Filmkorn aus Inline-SVG (offline) */
.app::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  opacity: 0.05;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.6'/%3E%3C/svg%3E");
}

.app[data-theme="light"]::after { opacity: 0.035; }

/* ----------------------------------------------------------------------------
   3. Scrollbars
   -------------------------------------------------------------------------- */
* {
  scrollbar-width: thin;
  scrollbar-color: var(--surface-3) transparent;
}
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, var(--surface-3), var(--line));
  border-radius: 8px;
  border: 2px solid var(--bg);
}
::-webkit-scrollbar-thumb:hover { background: var(--amber); }
::-webkit-scrollbar-corner { background: transparent; }

/* ----------------------------------------------------------------------------
   4. Typografie
   -------------------------------------------------------------------------- */
h1, h2, h3, h4 { margin: 0; font-weight: 700; letter-spacing: 0.01em; }
h2 { font-size: 1.25rem; }
h3 { font-size: 1.02rem; }
h4 {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: var(--text-dim);
  margin: 0 0 8px;
}
p { margin: 8px 0; line-height: 1.5; }
a { color: var(--amber); }

.num, .data-table td, .chip-value, input[type="number"], .range {
  font-family: var(--font-num);
  font-variant-numeric: tabular-nums;
}

.hint {
  font-size: 0.74rem;
  color: var(--text-faint);
  line-height: 1.45;
  margin: 6px 0 0;
}

::selection { background: var(--amber); color: #14100a; }

:focus-visible {
  outline: 2px solid var(--amber);
  outline-offset: 2px;
  border-radius: 6px;
}

/* ----------------------------------------------------------------------------
   5. Topbar (Quick-Toggles entfernt -> siehe Abschnitt 18)
   -------------------------------------------------------------------------- */
.topbar {
  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: calc(8px + env(safe-area-inset-top)) 14px 8px;
  background: color-mix(in srgb, var(--bg) 82%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--line-soft);
}

.brand { display: flex; align-items: center; gap: 10px; min-width: 0; }

.brand-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 11px;
  font-size: 20px;
  color: var(--amber);
  background: radial-gradient(circle at 30% 25%, var(--surface-3), var(--surface));
  border: 1px solid var(--line);
  box-shadow: var(--glow-amber);
  text-shadow: 0 0 12px rgba(245, 165, 36, 0.6);
}

.brand h1 {
  font-size: 1.02rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}

.tagline {
  display: block;
  font-size: 0.66rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text-faint);
}

/* ----------------------------------------------------------------------------
   6. Buttons
   -------------------------------------------------------------------------- */
.btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
  padding: 10px 16px;
  border-radius: var(--radius-s);
  border: 1px solid var(--line);
  background: linear-gradient(180deg, var(--surface-2), var(--surface));
  color: var(--text);
  font: 600 0.86rem var(--font-ui);
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.15s ease, box-shadow 0.2s ease, background 0.2s ease;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
.btn:active { transform: scale(0.96); }
.btn:disabled { opacity: 0.55; cursor: default; }

.btn-primary {
  background: linear-gradient(135deg, var(--amber) 0%, var(--amber-hot) 100%);
  border-color: transparent;
  color: #171006;
  box-shadow: 0 4px 18px rgba(245, 140, 26, 0.35);
}
.app[data-theme="light"] .btn-primary { color: #fff7ec; }

.btn-danger {
  background: var(--red-soft);
  border-color: color-mix(in srgb, var(--red) 45%, transparent);
  color: var(--red);
}

.btn-ghost { background: transparent; border-color: var(--line-soft); color: var(--text-dim); }
.btn-small { min-height: 34px; padding: 6px 12px; font-size: 0.76rem; }

.btn-icon {
  width: 44px;
  min-height: 44px;
  padding: 0;
  font-size: 0.92rem;
  font-family: var(--font-num);
  color: var(--amber);
}

@media (hover: hover) {
  .btn:hover { border-color: var(--amber); box-shadow: var(--glow-amber); }
  .btn-primary:hover { box-shadow: 0 6px 24px rgba(245, 140, 26, 0.5); }
  .btn-danger:hover { border-color: var(--red); box-shadow: 0 0 0 1px var(--red-soft), 0 0 16px var(--red-soft); }
  .btn-ghost:hover { color: var(--text); }
}

.btn-row { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
.btn-row.wrap { flex-wrap: wrap; }

/* ----------------------------------------------------------------------------
   7. Hauptbereich, Karten, Sektions-Einblendung
   -------------------------------------------------------------------------- */
.main {
  max-width: var(--max-w);
  margin: 0 auto;
  padding: 14px 14px calc(var(--nav-h) + 118px + env(safe-area-inset-bottom));
}

.section { display: none; }
.section.visible { display: block; }

.section.visible > * {
  animation: rise 0.45s cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
.section.visible > *:nth-child(2) { animation-delay: 0.06s; }
.section.visible > *:nth-child(3) { animation-delay: 0.12s; }
.section.visible > *:nth-child(4) { animation-delay: 0.18s; }
.section.visible > *:nth-child(5) { animation-delay: 0.24s; }

@keyframes rise {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}

.card {
  background: linear-gradient(180deg, var(--surface) 0%, color-mix(in srgb, var(--surface) 88%, var(--bg)) 100%);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius);
  padding: 16px;
  margin-bottom: var(--gap);
  box-shadow: var(--shadow);
  position: relative;
}

.card::before {
  content: "";
  position: absolute;
  top: 0; left: 18px; right: 18px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(245, 165, 36, 0.4), rgba(56, 211, 159, 0.3), transparent);
  pointer-events: none;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 4px 2px 14px;
}
.section-head h2 { letter-spacing: 0.04em; }

/* ----------------------------------------------------------------------------
   8. Munitionswahl
   -------------------------------------------------------------------------- */
.segmented {
  display: flex;
  gap: 4px;
  padding: 4px;
  background: var(--bg-deep);
  border: 1px solid var(--line-soft);
  border-radius: 12px;
  margin-bottom: 14px;
}

.seg-btn {
  flex: 1;
  min-height: 44px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--text-dim);
  font: 700 0.88rem var(--font-ui);
  letter-spacing: 0.03em;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}
.seg-btn.active {
  background: linear-gradient(135deg, var(--amber-soft), var(--green-soft));
  color: var(--amber);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--amber) 45%, transparent);
}

.ammo-selects { display: grid; gap: 10px; }

.compare-row { margin-top: 12px; border-top: 1px dashed var(--line-soft); padding-top: 10px; }

.compare-box {
  display: grid;
  gap: 8px;
  margin-top: 10px;
  padding: 12px;
  border: 1px dashed color-mix(in srgb, var(--blue) 40%, transparent);
  border-radius: var(--radius-s);
  background: var(--blue-soft);
}

/* ----------------------------------------------------------------------------
   9. Felder, Inputs, Schalter, Slider
   -------------------------------------------------------------------------- */
.field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  align-items: start;
}
.field.wide { grid-column: 1 / -1; }

.field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }

.field-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--text-dim);
}
.field-label b { color: var(--amber); font-family: var(--font-num); }

.info-btn {
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 50%;
  border: 1px solid var(--line);
  background: var(--surface-2);
  color: var(--blue);
  font-size: 0.72rem;
  line-height: 1;
  cursor: pointer;
  transition: box-shadow 0.2s ease, transform 0.12s ease;
}
.info-btn:active { transform: scale(0.9); }
@media (hover: hover) { .info-btn:hover { box-shadow: 0 0 0 1px var(--blue), 0 0 12px var(--blue-soft); } }

.input {
  width: 100%;
  min-height: var(--touch);
  padding: 10px 12px;
  border-radius: var(--radius-s);
  border: 1px solid var(--line);
  background: var(--bg-deep);
  color: var(--text);
  font: 500 16px var(--font-ui);
  transition: border-color 0.15s ease, box-shadow 0.2s ease;
}
.input:focus {
  outline: none;
  border-color: var(--amber);
  box-shadow: var(--glow-amber);
}
.input::placeholder { color: var(--text-faint); }

input[type="number"].input { font-family: var(--font-num); }
input::-webkit-outer-spin-button,
input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
input[type="number"] { -moz-appearance: textfield; appearance: textfield; }

textarea.input { resize: vertical; min-height: 84px; line-height: 1.5; }

select.input {
  appearance: none;
  -webkit-appearance: none;
  padding-right: 36px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%2393a4b3' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 14px center;
  cursor: pointer;
}

input[type="date"].input { font-family: var(--font-num); }

.input-pair { display: grid; grid-template-columns: 1fr 96px; gap: 8px; }

.range {
  appearance: none;
  -webkit-appearance: none;
  width: 100%;
  height: 44px;
  background: transparent;
  cursor: pointer;
}
.range::-webkit-slider-runnable-track {
  height: 6px;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--blue), var(--amber), var(--red));
  opacity: 0.85;
}
.range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 26px;
  height: 26px;
  margin-top: -10px;
  border-radius: 50%;
  background: var(--surface);
  border: 3px solid var(--amber);
  box-shadow: 0 0 0 4px var(--amber-soft), 0 0 14px rgba(245, 165, 36, 0.5);
}
.range::-moz-range-track {
  height: 6px;
  border-radius: 4px;
  background: linear-gradient(90deg, var(--blue), var(--amber), var(--red));
}
.range::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--surface);
  border: 3px solid var(--amber);
  box-shadow: 0 0 0 4px var(--amber-soft), 0 0 14px rgba(245, 165, 36, 0.5);
}

.toggle-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px 18px;
  margin-top: 14px;
}
.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  cursor: pointer;
}
.switch { position: relative; width: 52px; height: 30px; flex: none; }
.switch input {
  position: absolute;
  inset: 0;
  opacity: 0;
  margin: 0;
  cursor: pointer;
  z-index: 2;
}
.switch .slider {
  position: absolute;
  inset: 0;
  border-radius: 20px;
  background: var(--bg-deep);
  border: 1px solid var(--line);
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.switch .slider::after {
  content: "";
  position: absolute;
  top: 3px; left: 3px;
  width: 22px; height: 22px;
  border-radius: 50%;
  background: var(--text-faint);
  transition: transform 0.22s cubic-bezier(0.3, 1.4, 0.4, 1), background 0.2s ease;
}
.switch input:checked + .slider {
  background: var(--green-soft);
  border-color: var(--green);
  box-shadow: 0 0 12px var(--green-soft);
}
.switch input:checked + .slider::after {
  transform: translateX(22px);
  background: var(--green);
}
.switch input:focus-visible + .slider { outline: 2px solid var(--amber); outline-offset: 2px; }

.geo-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  align-items: center;
}
.geo-row select { flex: 1 1 180px; }

.mini-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: var(--radius-s);
  border: 1px solid var(--line-soft);
  background: var(--surface-2);
  font-size: 0.82rem;
}
.mini-card strong { font-size: 0.74rem; letter-spacing: 0.06em; color: var(--text-dim); }

.sensor-dot {
  width: 14px; height: 14px;
  border-radius: 50%;
  flex: none;
  animation: pulse 1.8s ease-in-out infinite;
}
.sensor-dot.green { background: var(--green); box-shadow: 0 0 10px var(--green); }
.sensor-dot.yellow { background: var(--amber); box-shadow: 0 0 10px var(--amber); }
.sensor-dot.red { background: var(--red); box-shadow: 0 0 10px var(--red); }
@keyframes pulse { 50% { transform: scale(0.8); opacity: 0.7; } }

/* ----------------------------------------------------------------------------
   10. Chips, Badges, Hinweise
   -------------------------------------------------------------------------- */
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 4px; }

.chip {
  display: inline-flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--line-soft);
  background: var(--bg-deep);
  min-width: 0;
}
.chip-label {
  font-size: 0.6rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--text-faint);
  white-space: nowrap;
}
.chip-value { font-size: 0.82rem; font-weight: 600; color: var(--text); white-space: nowrap; }

.badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 20px;
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  border: 1px solid var(--line);
  color: var(--text-dim);
}
.badge-ok { color: var(--green); border-color: color-mix(in srgb, var(--green) 45%, transparent); background: var(--green-soft); }
.badge-warn { color: var(--amber); border-color: color-mix(in srgb, var(--amber) 45%, transparent); background: var(--amber-soft); }
.badge-accent { color: var(--blue); border-color: color-mix(in srgb, var(--blue) 45%, transparent); background: var(--blue-soft); }
.badge-generic { color: var(--magenta); border-color: color-mix(in srgb, var(--magenta) 45%, transparent); background: color-mix(in srgb, var(--magenta) 12%, transparent); }

.notice {
  padding: 10px 12px;
  border-radius: var(--radius-s);
  border: 1px solid var(--line-soft);
  border-left-width: 3px;
  font-size: 0.84rem;
  line-height: 1.45;
  margin: 10px 0;
}
.notice-warn { border-left-color: var(--amber); background: var(--amber-soft); }
.notice-info { border-left-color: var(--blue); background: var(--blue-soft); }
.notice-muted { border-left-color: var(--text-faint); background: var(--surface-2); color: var(--text-dim); }

.db-error {
  position: relative;
  z-index: 40;
  margin: 10px auto;
  max-width: var(--max-w);
  padding: 12px 16px;
  border-radius: var(--radius-s);
  border: 1px solid var(--red);
  background: var(--red-soft);
  color: var(--red);
  font-weight: 700;
  font-size: 0.88rem;
  line-height: 1.45;
}

/* ----------------------------------------------------------------------------
   11. Ergebnistabellen
   -------------------------------------------------------------------------- */
.results { margin-top: 4px; }
.results-grid { display: grid; grid-template-columns: 1fr; gap: var(--gap); }
.results-grid.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }

.result-card { animation: rise 0.4s cubic-bezier(0.2, 0.7, 0.2, 1) both; }

.result-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}
.result-head h3 { font-size: 1.05rem; margin-top: 2px; }
.result-label {
  display: inline-grid;
  place-items: center;
  width: 24px; height: 24px;
  border-radius: 7px;
  background: linear-gradient(135deg, var(--amber), var(--amber-hot));
  color: #171006;
  font: 800 0.78rem var(--font-num);
}
.app[data-theme="light"] .result-label { color: #fff7ec; }

.atmo-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 0;
  border-top: 1px dashed var(--line-soft);
  border-bottom: 1px dashed var(--line-soft);
  margin: 8px 0 12px;
}
.atmo-strip .chip { background: transparent; }

.tables-duo {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  gap: 14px;
  align-items: start;
}
.table-block { min-width: 0; }

.table-scroll {
  overflow-x: auto;
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-s);
  background: var(--bg-deep);
}

.data-table {
  width: 100%;
  min-width: 420px;
  border-collapse: collapse;
  font-size: 0.82rem;
}
.data-table th {
  position: sticky;
  top: 0;
  padding: 9px 10px;
  text-align: right;
  font-size: 0.62rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-dim);
  background: var(--surface-2);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}
.data-table th:first-child { text-align: left; }
.data-table td {
  padding: 8px 10px;
  text-align: right;
  border-bottom: 1px solid var(--line-soft);
  white-space: nowrap;
  color: var(--text);
}
.data-table tbody tr:last-child td { border-bottom: 0; }
.data-table tbody tr:nth-child(even) { background: rgba(157, 176, 195, 0.03); }
@media (hover: hover) {
  .data-table tbody tr:hover { background: var(--amber-soft); }
}

.data-table th:first-child,
.data-table td:first-child {
  position: sticky;
  left: 0;
  text-align: left;
  background: var(--surface-2);
  border-right: 1px solid var(--line-soft);
  color: var(--amber);
  font-weight: 700;
  z-index: 1;
}

.data-table .strong { color: var(--green); font-weight: 700; }
.data-table .sub {
  display: block;
  font-size: 0.64rem;
  color: var(--text-faint);
  margin-top: 1px;
}

.muzzle-row td {
  background: var(--amber-soft) !important;
  border-bottom: 1px solid color-mix(in srgb, var(--amber) 35%, transparent);
  font-weight: 600;
}
.muzzle-row td:first-child { color: var(--amber); }

.diff {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 0.62rem;
  font-weight: 700;
  vertical-align: middle;
}
.diff-ok { color: var(--green); background: var(--green-soft); }
.diff-warn { color: var(--amber); background: var(--amber-soft); }
.diff-bad { color: var(--red); background: var(--red-soft); }

/* ----------------------------------------------------------------------------
   12. Profile & Logbuch
   -------------------------------------------------------------------------- */
.profile-card.active-profile {
  border-color: color-mix(in srgb, var(--amber) 55%, transparent);
  box-shadow: var(--glow-amber), var(--shadow);
}
.profile-card header, .log-card header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.log-note {
  font-size: 0.86rem;
  color: var(--text-dim);
  border-left: 2px solid var(--green);
  padding-left: 10px;
  margin-top: 10px;
}

.test-case { margin: 10px 0; font-size: 0.84rem; }
.test-case ul { list-style: none; margin: 6px 0 0; padding: 0; }
.test-case li {
  padding: 4px 0 4px 24px;
  position: relative;
  font-family: var(--font-num);
  font-size: 0.78rem;
  color: var(--text-dim);
}
.test-case li::before { position: absolute; left: 2px; font-weight: 800; }
.test-case li.ok::before { content: "✓"; color: var(--green); }
.test-case li.fail::before { content: "✕"; color: var(--red); }
.test-case li b { color: var(--text); }

/* ----------------------------------------------------------------------------
   13. Disclaimer-Leiste + Bottom-Navigation
   -------------------------------------------------------------------------- */
.disclaimer-bar {
  position: fixed;
  left: 0; right: 0;
  bottom: calc(var(--nav-h) + env(safe-area-inset-bottom));
  z-index: 60;
  padding: 6px 14px;
  background: color-mix(in srgb, var(--bg-deep) 90%, transparent);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  border-top: 1px solid var(--line-soft);
  font-size: 0.64rem;
  line-height: 1.4;
  color: var(--text-faint);
  text-align: center;
}
.disclaimer-bar span { max-width: var(--max-w); display: inline-block; }

.bottomnav {
  position: fixed;
  left: 0; right: 0; bottom: 0;
  z-index: 60;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  height: calc(var(--nav-h) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  background: color-mix(in srgb, var(--surface) 92%, transparent);
  -webkit-backdrop-filter: blur(16px);
  backdrop-filter: blur(16px);
  border-top: 1px solid var(--line);
}

.nav-btn {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border: 0;
  background: transparent;
  color: var(--text-faint);
  font: 600 0.66rem var(--font-ui);
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: color 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}
.nav-icon { font-size: 1.15rem; line-height: 1; transition: transform 0.12s ease; }
.nav-btn.active { color: var(--amber); }
.nav-btn.active::before {
  content: "";
  position: absolute;
  top: 0; left: 22%; right: 22%;
  height: 2px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--amber), var(--green));
  box-shadow: 0 0 10px rgba(245, 165, 36, 0.6);
}
.nav-btn:active .nav-icon { transform: scale(0.88); }

/* ----------------------------------------------------------------------------
   14. Modals & Toasts
   -------------------------------------------------------------------------- */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--overlay);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  animation: fade 0.2s ease both;
}
@keyframes fade { from { opacity: 0; } }

.modal {
  position: relative;
  width: 100%;
  max-width: 680px;
  max-height: 88dvh;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px 18px 0 0;
  padding: 22px 18px calc(20px + env(safe-area-inset-bottom));
  box-shadow: 0 -12px 50px rgba(0, 0, 0, 0.5);
  animation: sheet 0.3s cubic-bezier(0.2, 0.9, 0.25, 1) both;
}
@keyframes sheet { from { transform: translateY(40px); opacity: 0; } }

.modal-x {
  position: absolute;
  top: 12px; right: 12px;
  width: 38px; height: 38px;
  border-radius: 50%;
  border: 1px solid var(--line);
  background: var(--surface-2);
  color: var(--text-dim);
  font-size: 0.9rem;
  cursor: pointer;
}
.modal h2 { margin-bottom: 10px; padding-right: 44px; }
.modal h3 { margin: 12px 0 6px; }
.modal h4 { margin-top: 16px; }
.modal .table-scroll { margin-top: 6px; }
.modal .data-table { min-width: 320px; }
.modal .data-table .input { min-height: 38px; padding: 6px 8px; font-size: 14px; }

.lex-tabs { flex-wrap: wrap; }
.lex-tabs .seg-btn { flex: 1 1 40%; font-size: 0.74rem; min-height: 38px; }

.wiki-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 700;
  text-decoration: none;
  border-bottom: 1px dashed var(--amber);
  padding-bottom: 2px;
}

#toast-root {
  position: fixed;
  left: 50%;
  transform: translateX(-50%);
  bottom: calc(var(--nav-h) + 74px + env(safe-area-inset-bottom));
  z-index: 130;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(92vw, 460px);
  pointer-events: none;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--green) 40%, transparent);
  background: color-mix(in srgb, var(--surface-2) 94%, transparent);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  box-shadow: var(--shadow), 0 0 16px var(--green-soft);
  font-size: 0.84rem;
  animation: toast-in 0.3s cubic-bezier(0.2, 1.2, 0.3, 1) both;
}
.toast.out { animation: toast-out 0.3s ease both; }
@keyframes toast-in { from { opacity: 0; transform: translateY(16px) scale(0.96); } }
@keyframes toast-out { to { opacity: 0; transform: translateY(10px) scale(0.96); } }

/* ----------------------------------------------------------------------------
   15. Boot-Splash & Noscript
   -------------------------------------------------------------------------- */
.boot-splash {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.boot-mark { position: relative; width: 74px; height: 74px; margin-bottom: 10px; }
.boot-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 3px solid var(--line);
  border-top-color: var(--amber);
  border-right-color: var(--green);
  animation: spin 1.4s linear infinite;
}
.boot-dot {
  position: absolute;
  top: 50%; left: 50%;
  width: 12px; height: 12px;
  margin: -6px 0 0 -6px;
  border-radius: 50%;
  background: var(--amber);
  box-shadow: 0 0 18px var(--amber);
  animation: pulse 1.4s ease-in-out infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.boot-title { font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; }
.boot-sub { font-size: 0.78rem; color: var(--text-faint); }

.noscript-box {
  max-width: 520px;
  margin: 15vh auto;
  padding: 24px;
  border: 1px solid var(--red);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text);
  font-family: var(--font-ui);
  text-align: center;
}

/* ----------------------------------------------------------------------------
   16. Ansichten: Vollansicht vs. kompakt
   -------------------------------------------------------------------------- */
@media (min-width: 900px) {
  .modal-overlay { align-items: center; padding: 24px; }
  .modal { border-radius: 18px; padding: 26px 24px; }
  .ammo-selects { grid-template-columns: 1fr 1.6fr; }
}

.app[data-view="compact"] .main { padding-left: 10px; padding-right: 10px; }
.app[data-view="compact"] .tagline { display: none; }
.app[data-view="compact"] .brand h1 { font-size: 0.9rem; }
.app[data-view="compact"] .card { padding: 13px; }
.app[data-view="compact"] .tables-duo { grid-template-columns: 1fr; }
.app[data-view="compact"] .results-grid.two { grid-template-columns: 1fr; }
.app[data-view="compact"] .toggle-grid { grid-template-columns: 1fr; }
.app[data-view="compact"] .data-table { font-size: 0.78rem; }
.app[data-view="compact"] .diff { display: block; margin: 2px 0 0 auto; width: fit-content; }

@media (max-width: 860px) {
  .tables-duo { grid-template-columns: 1fr; }
  .results-grid.two { grid-template-columns: 1fr; }
}

@media (max-height: 480px) and (orientation: landscape) {
  :root { --nav-h: 52px; }
  .disclaimer-bar { font-size: 0.58rem; padding: 4px 10px; }
  .nav-btn { flex-direction: row; gap: 6px; }
}

/* ----------------------------------------------------------------------------
   17. Zugänglichkeit
   -------------------------------------------------------------------------- */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}

/* ============================================================================
   18. FIXES — stehen am Dateiende und gewinnen jede frühere Regel
   ----------------------------------------------------------------------------
   a) Quick-Toggles aus der Topbar entfernt (jetzt in Einstellungen)
   b) Einheitliche Feldhöhen gegen den Versatz in "Umgebung & Wetter"
   c) Langer Hinweistext raus aus dem Raster, ersetzt durch .grid-note
   ========================================================================== */

/* a) Alte Symbol-Leiste oben rechts ausblenden */
.quick-toggles { display: none !important; }

/* b) Raster: alle Zellen gleiche Struktur, Labels zwei Zeilen hoch */
.field-grid {
  display: grid !important;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)) !important;
  gap: 12px !important;
  align-items: start !important;
}

.field-grid > .field {
  display: flex !important;
  flex-direction: column !important;
  justify-content: flex-start !important;
  gap: 6px !important;
  position: relative;
}

.field-grid > .field > .field-label {
  min-height: 2.4em !important;
  line-height: 1.2 !important;
  align-items: flex-start !important;
  margin: 0 !important;
}

.field-grid .input,
.field-grid select.input,
.field-grid input[type="number"].input,
.field-grid input[type="date"].input {
  height: 46px !important;
  min-height: 46px !important;
  margin: 0 !important;
  box-sizing: border-box !important;
}

.field-grid .input-pair {
  display: grid !important;
  grid-template-columns: 1fr 92px !important;
  gap: 8px !important;
  align-items: stretch !important;
}
.field-grid .input-pair .input { height: 46px !important; }

.field-grid .range {
  height: 46px !important;
  margin: 0 !important;
  padding: 0 !important;
}

/* c) Hinweistext im Raster unsichtbar, dafür .grid-note unter dem Raster */
.field-grid > .field > .hint {
  position: absolute !important;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.grid-note {
  display: block;
  margin-top: 10px;
  font-size: 0.72rem;
  color: var(--text-faint);
  line-height: 1.45;
}

/* Geo-Zeile: GPS-Anzeige bekommt eine eigene Zeile */
.geo-row { align-items: center !important; }
.geo-row #gps-location {
  flex: 1 1 100%;
  margin-top: 4px;
  font-family: var(--font-num);
  color: var(--green);
}

/* Schmale Geräte: einspaltig, weiterhin bündig */
@media (max-width: 420px) {
  .field-grid { grid-template-columns: 1fr !important; }
}

/* ============================================================================
   19. NEU: Windrichtung als interaktiver Kompass-Ring (ersetzt den Slider)
   ----------------------------------------------------------------------------
   Markup (kommt per app.js-Patch):
   <label class="field wind-cell">
     <span class="field-label">Windrichtung (° relativ) <b id="wind-angle-val">0°</b></span>
     <div class="wind-layout">
       <div class="wind-dial" id="wind-dial" role="slider" tabindex="0"
            aria-valuemin="0" aria-valuemax="360" aria-valuenow="0">…SVG…</div>
       <div class="wind-side">
         <input class="input" type="number" data-field="env.windAngleDeg" …>
         <div class="dial-quick">…0/90/180/270-Buttons…</div>
       </div>
     </div>
   </label>
   ========================================================================== */

.field.wind-cell { grid-column: span 2; }

.wind-layout {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.wind-dial {
  position: relative;
  width: 150px;
  height: 150px;
  flex: none;
  touch-action: none;           /* no-op: mobile Browser scrollen nicht waehrend des Drags */
  -ms-touch-action: none;       /* Edge Legacy */
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;  /* iOS: Long-Press-Menue unterdruecken */
  border-radius: 50%;
}
.wind-dial.dragging { cursor: grabbing; }
.wind-dial:focus-visible { outline: 2px solid var(--amber); outline-offset: 4px; }
.wind-dial svg { display: block; width: 100%; height: 100%; overflow: visible; pointer-events: none; }

.dial-face { fill: var(--bg-deep); stroke: var(--line); stroke-width: 1.5; }
.dial-ring-inner { fill: none; stroke: var(--line-soft); stroke-width: 1; }
.dial-tick { stroke: var(--text-faint); stroke-width: 1; opacity: 0.5; }
.dial-tick.major { stroke: var(--text-dim); stroke-width: 1.6; opacity: 0.9; }
.dial-cardinal {
  fill: var(--text-faint);
  font: 700 8px var(--font-ui);
  letter-spacing: 0.06em;
  text-anchor: middle;
  dominant-baseline: middle;
}
.dial-cardinal.head { fill: var(--red); }

.dial-arrow {
  stroke: var(--amber);
  stroke-width: 3;
  stroke-linecap: round;
  filter: drop-shadow(0 0 6px rgba(245, 165, 36, 0.55));
}
.dial-arrow-head { fill: var(--amber); filter: drop-shadow(0 0 6px rgba(245, 165, 36, 0.55)); }
.dial-tail { stroke: var(--text-faint); stroke-width: 2; stroke-linecap: round; opacity: 0.7; }
.dial-hub { fill: var(--surface-3); stroke: var(--line); stroke-width: 1.5; }
.dial-handle {
  fill: var(--surface);
  stroke: var(--amber);
  stroke-width: 3;
  filter: drop-shadow(0 0 8px rgba(245, 165, 36, 0.6));
  transition: stroke 0.15s ease;
}
.wind-dial.dragging .dial-handle { stroke: var(--green); filter: drop-shadow(0 0 10px rgba(56, 211, 159, 0.7)); }

.wind-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.dial-quick { display: flex; flex-wrap: wrap; gap: 6px; }
.dial-quick .btn-small { font-family: var(--font-num); min-width: 52px; }
.dial-quick .btn-small.active {
  border-color: var(--amber);
  color: var(--amber);
  box-shadow: var(--glow-amber);
}

@media (max-width: 420px) {
  .field.wind-cell { grid-column: 1 / -1 !important; }
  .wind-layout { flex-wrap: wrap; }
  .wind-dial { width: 132px; height: 132px; }
}

/* ============================================================================
   20. NEU: Drop-Kurve (Canvas-Chart, bis zu 3 Laborierungen im Vergleich)
   ----------------------------------------------------------------------------
   Markup: <div class="card chart-card">
     <div class="chart-head"><h3>…</h3><div class="chart-legend">…</div></div>
     <div class="chart-controls">…Selects + Toggle + Export…</div>
     <div class="chart-wrap"><canvas class="drop-canvas"></canvas>
       <div class="chart-tip"></div></div>
   </div>
   Kurvenfarben: A = Amber, B = Tracer-Grün, C = Elektro-Blau.
   B/C zusätzlich gestrichelt (Luminanz + Muster statt nur Farbe).
   ========================================================================== */

.chart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.chart-legend { display: flex; flex-wrap: wrap; gap: 6px; }

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 20px;
  border: 1px solid var(--line);
  background: var(--bg-deep);
  color: var(--text-dim);
  font: 600 0.72rem var(--font-ui);
  cursor: pointer;
  transition: opacity 0.15s ease, border-color 0.15s ease, box-shadow 0.2s ease;
  -webkit-tap-highlight-color: transparent;
}
.legend-item:hover { border-color: var(--amber); }
.legend-item.off { opacity: 0.35; }
.legend-dot { width: 11px; height: 11px; border-radius: 3px; flex: none; }
.legend-item.off .legend-dot { background: var(--text-faint) !important; box-shadow: none !important; }

.chart-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.chart-controls .input {
  width: auto;
  min-height: 38px;
  height: 38px;
  padding: 6px 30px 6px 10px;
  font-size: 13px;
}
.chart-controls .control-label {
  font-size: 0.62rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-faint);
}
.chart-controls .btn-small { min-height: 38px; }

.chart-wrap {
  position: relative;
  height: 300px;
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-s);
  background: var(--bg-deep);
  overflow: hidden;
}
.app[data-view="compact"] .chart-wrap { height: 230px; }

.drop-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}

.chart-tip {
  position: absolute;
  z-index: 5;
  pointer-events: none;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: color-mix(in srgb, var(--surface-2) 94%, transparent);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  box-shadow: var(--shadow);
  font: 0.72rem var(--font-num);
  color: var(--text);
  white-space: nowrap;
  opacity: 0;
  transform: translate(-50%, -115%);
  transition: opacity 0.12s ease;
}
.chart-tip.show { opacity: 1; }
.chart-tip .tip-title {
  font-weight: 700;
  color: var(--amber);
  margin-bottom: 4px;
  font-family: var(--font-ui);
  font-size: 0.68rem;
  letter-spacing: 0.06em;
}
.chart-tip .tip-row { display: flex; justify-content: space-between; gap: 14px; }
.chart-tip .tip-row i {
  display: inline-block;
  width: 8px; height: 8px;
  border-radius: 2px;
  margin-right: 5px;
  font-style: normal;
}

.chart-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--text-faint);
  font-size: 0.8rem;
  text-align: center;
  padding: 20px;
}

/* ============================================================================
   21. NEU: Sensor-Overlay — Live-Kompass & Neigungsmesser mit Messdauer
   ----------------------------------------------------------------------------
   Markup: <div class="sensor-overlay"><div class="sensor-panel">
     <h2>…</h2><div class="segmented sensor-modes">…</div>
     <div class="sensor-stage">…Rose + Heading…</div>
     <div class="sensor-progress">…Countdown-Ring + Status + Qualität…</div>
     <div class="sensor-calib notice notice-warn">…</div>
     <div class="sensor-actions">…Übernehmen / Abbrechen…</div>
   </div></div>
   ========================================================================== */

.sensor-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: var(--overlay);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  animation: fade 0.2s ease both;
}

.sensor-panel {
  width: min(94vw, 420px);
  max-height: 92dvh;
  overflow-y: auto;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 20px 18px calc(18px + env(safe-area-inset-bottom));
  box-shadow: var(--shadow);
  animation: sheet 0.3s cubic-bezier(0.2, 0.9, 0.25, 1) both;
}
.sensor-panel h2 { margin-bottom: 12px; }
.sensor-modes { margin-bottom: 14px; }
.sensor-modes .seg-btn { min-height: 40px; font-size: 0.8rem; }

.sensor-stage {
  position: relative;
  display: grid;
  place-items: center;
  padding: 6px 0 2px;
}
.sensor-rose { width: 212px; height: 212px; }
.sensor-rose svg { display: block; width: 100%; height: 100%; overflow: visible; }

.rose-ring { fill: var(--bg-deep); stroke: var(--line); stroke-width: 1.5; }
.rose-ring-inner { fill: none; stroke: var(--line-soft); stroke-width: 1; }
.rose-tick { stroke: var(--text-faint); stroke-width: 1; opacity: 0.5; }
.rose-tick.major { stroke: var(--text-dim); stroke-width: 1.6; opacity: 0.9; }
.rose-card {
  fill: var(--text-dim);
  font: 700 10px var(--font-ui);
  text-anchor: middle;
  dominant-baseline: middle;
}
.rose-card.n { fill: var(--red); }
.rose-needle { fill: var(--red); filter: drop-shadow(0 0 6px rgba(255, 93, 108, 0.5)); }
.rose-needle-tail { fill: var(--text-faint); opacity: 0.8; }
.rose-hub { fill: var(--surface-3); stroke: var(--line); stroke-width: 1.5; }

.sensor-heading {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  text-align: center;
  pointer-events: none;
}
.sensor-heading b {
  display: block;
  font: 800 2.1rem var(--font-num);
  font-variant-numeric: tabular-nums;
  color: var(--amber);
  text-shadow: 0 0 18px rgba(245, 165, 36, 0.45);
  line-height: 1.1;
}
.sensor-heading span {
  font-size: 0.6rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--text-faint);
}

.sensor-progress {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
}
.count-ring { position: relative; width: 54px; height: 54px; flex: none; }
.count-ring svg { display: block; width: 100%; height: 100%; }
.count-track { fill: none; stroke: var(--line-soft); stroke-width: 4; }
.count-prog {
  fill: none;
  stroke: var(--green);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-dasharray: 150.8;
  stroke-dashoffset: 150.8;
  transform: rotate(-90deg);
  transform-origin: center;
  transition: stroke-dashoffset 1s linear;
  filter: drop-shadow(0 0 5px rgba(56, 211, 159, 0.5));
}
.count-num {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font: 700 0.95rem var(--font-num);
  color: var(--text);
}
.sensor-status { flex: 1; min-width: 0; font-size: 0.78rem; color: var(--text-dim); line-height: 1.4; }
.sensor-status b { color: var(--text); font-family: var(--font-num); }

.sensor-quality { display: flex; gap: 4px; margin-top: 6px; }
.qbar { width: 22px; height: 6px; border-radius: 3px; background: var(--line-soft); transition: background 0.2s ease, box-shadow 0.2s ease; }
.qbar.on.g { background: var(--green); box-shadow: 0 0 8px var(--green-soft); }
.qbar.on.y { background: var(--amber); box-shadow: 0 0 8px var(--amber-soft); }
.qbar.on.r { background: var(--red); box-shadow: 0 0 8px var(--red-soft); }

.sensor-calib {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}
.calib-icon { flex: none; font-size: 1.2rem; animation: calib 2s ease-in-out infinite; }
@keyframes calib {
  0%, 100% { transform: rotate(-20deg); }
  50% { transform: rotate(20deg); }
}

/* Neigungsmesser (Libelle) */
.tilt-stage { padding: 8px 0 2px; }
.tilt-track {
  position: relative;
  height: 56px;
  border-radius: 12px;
  border: 1px solid var(--line);
  background:
    repeating-linear-gradient(90deg, rgba(157, 176, 195, 0.08) 0 1px, transparent 1px 10%),
    var(--bg-deep);
  overflow: hidden;
}
.tilt-zero {
  position: absolute;
  left: 50%; top: 6px; bottom: 6px;
  width: 2px;
  margin-left: -1px;
  background: var(--line);
}
.tilt-bubble {
  position: absolute;
  top: 50%; left: 50%;
  width: 26px; height: 26px;
  margin: -13px 0 0 -13px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, var(--green), color-mix(in srgb, var(--green) 55%, #000));
  box-shadow: 0 0 14px var(--green-soft);
  transition: transform 0.08s linear;
}
.tilt-readout {
  text-align: center;
  margin-top: 10px;
  font: 800 2rem var(--font-num);
  font-variant-numeric: tabular-nums;
  color: var(--text);
}
.tilt-readout small {
  display: block;
  font: 600 0.62rem var(--font-ui);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-faint);
}

.sensor-actions { display: flex; gap: 8px; margin-top: 14px; }
.sensor-actions .btn { flex: 1; }

/* ============================================================================
   22. NEU: App-Version in den Einstellungen
   ----------------------------------------------------------------------------
   Markup: <div class="card"><h3>App-Version</h3>
     <div class="version-hero"><div class="version-badge">v1.1.0</div>
       <div class="version-meta">…</div></div>
     <div class="version-rows">…Cache / Engine / DB-Stände…</div>
   </div>
   ========================================================================== */

.version-hero { display: flex; align-items: center; gap: 14px; margin-bottom: 10px; }

.version-badge {
  display: grid;
  place-items: center;
  min-width: 78px;
  height: 74px;
  padding: 0 12px;
  border-radius: 16px;
  background: radial-gradient(circle at 30% 25%, var(--surface-3), var(--bg-deep));
  border: 1px solid var(--line);
  box-shadow: var(--glow-amber);
  font: 800 1.1rem var(--font-num);
  color: var(--amber);
  white-space: nowrap;
}

.version-meta { display: grid; gap: 3px; font-size: 0.78rem; color: var(--text-dim); min-width: 0; }
.version-meta b { color: var(--text); font-family: var(--font-num); font-weight: 600; }

.version-rows { display: grid; gap: 6px; margin-top: 8px; }
.version-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 10px;
  font-size: 0.76rem;
  color: var(--text-dim);
  border-bottom: 1px dashed var(--line-soft);
  padding-bottom: 6px;
}
.version-row:last-child { border-bottom: 0; padding-bottom: 0; }
.version-row b { font-family: var(--font-num); color: var(--text); font-weight: 600; text-align: right; }
/* --------------------------------------------------------------------------
   Accordion (Rechner-Tab): einklappbare Sektionen. Content wird ueber
   max-height animiert (kein display:none -> fluessige Transition).
   Touch-Target des Headers: min. 44px.
   ------------------------------------------------------------------------*/
.accordion { padding: 0; overflow: hidden; }
.accordion-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 44px;
  padding: 12px 16px;
  background: transparent;
  border: 0;
  border-bottom: 1px solid transparent;
  color: var(--text);
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.accordion-header:focus-visible { outline: 2px solid var(--blue); outline-offset: -2px; }
.accordion-title { font-size: 0.95rem; letter-spacing: 0.02em; }
.accordion-chevron {
  flex: none;
  font-size: 0.75rem;
  line-height: 1;
  color: var(--text-dim);
  transition: transform 0.3s ease;
}
.accordion.collapsed .accordion-chevron { transform: rotate(180deg); }
.accordion-body {
  max-height: 4000px;
  overflow: hidden;
  transition: max-height 0.3s ease;
}
.accordion.collapsed .accordion-body { max-height: 0; }
.accordion-inner { padding: 4px 16px 16px; }
.accordion-inner > h3:first-child { display: none; }
@media (prefers-reduced-motion: reduce) {
  .accordion-body, .accordion-chevron { transition: none; }
}

/* ============================================================================
   19. FAST-START DASHBOARD + STANDORTE + WETTERDIENSTE (Redesign v0.135)
   ----------------------------------------------------------------------------
   Mobile-First: Dashboard ohne Scrollen bedienbar, Touch-Ziele >= 44px.
   ========================================================================== */

.bottomnav { grid-template-columns: repeat(6, 1fr) !important; }
@media (max-width: 420px) {
  .bottomnav .nav-btn span:last-child { font-size: 0.56rem; }
}

/* --- Schnell-Dashboard ---------------------------------------------------- */
#sec-fast .fast-card { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
.fast-ammo-row { display: grid; grid-template-columns: minmax(120px, 1fr) minmax(0, 1.8fr); gap: 10px; }
.fast-weather { display: flex; flex-direction: column; gap: 8px; border-top: 1px dashed var(--line-soft); padding-top: 8px; }
.fast-weather-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
.fast-weather-grid .field { gap: 3px; }
.mini-lbl {
  font-size: 0.6rem; font-weight: 700; letter-spacing: 0.08em;
  text-transform: uppercase; color: var(--text-faint); white-space: nowrap;
}
.fast-geo-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.fast-geo-row select { flex: 1 1 180px; min-height: 44px; }
.fast-range { display: flex; flex-direction: column; gap: 6px; border-top: 1px dashed var(--line-soft); padding-top: 8px; }
.fast-range-row { display: flex; gap: 10px; align-items: stretch; }
.fast-range-input {
  flex: 0 0 132px; font-size: 1.7rem !important; font-family: var(--font-num);
  min-height: 56px; text-align: center; font-weight: 700; color: var(--amber);
}
.fast-quicks { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.fast-quick { min-width: 48px; min-height: 44px; }
.fast-foot { display: flex; justify-content: flex-end; margin-top: 2px; }

/* Ergebnis-Panel: immer sichtbar direkt unter den Eingaben */
.fast-results { border-color: color-mix(in srgb, var(--amber) 30%, var(--line)); }
.fast-res-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.fast-res-head h3 { font-size: 0.86rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--text-dim); }
.fast-ammo-tag { font-size: 0.8rem; font-weight: 700; color: var(--amber); font-family: var(--font-num); }
.fast-note { margin: 0 0 8px; font-size: 0.76rem; }
.big-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.big-cell {
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 10px 6px; border-radius: var(--radius-s);
  background: var(--surface-2); border: 1px solid var(--line-soft); text-align: center;
}
.big-drop   { border-left: 3px solid var(--blue); }
.big-elev   { border-left: 3px solid var(--amber); }
.big-wind   { border-left: 3px solid var(--magenta); }
.big-label {
  font-size: 0.6rem; font-weight: 700; letter-spacing: 0.1em;
  text-transform: uppercase; color: var(--text-faint); white-space: nowrap;
}
.big-value { font-family: var(--font-num); font-variant-numeric: tabular-nums; font-size: 1.55rem; font-weight: 800; line-height: 1.15; color: var(--text); }
.big-value small { font-size: 0.62rem; font-weight: 600; color: var(--text-dim); letter-spacing: 0.04em; }
.big-sub { font-family: var(--font-num); font-size: 0.68rem; color: var(--text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.wind-arrow { color: var(--magenta); font-size: 0.8rem; }

@media (max-width: 420px) {
  .big-value { font-size: 1.3rem; }
  .fast-range-input { flex-basis: 110px; font-size: 1.45rem !important; min-height: 50px; }
  .fast-weather-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (min-width: 900px) {
  .fast-card { max-width: 860px; }
  .big-value { font-size: 1.9rem; }
}

/* --- Standort-Manager ------------------------------------------------------ */
.loc-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; align-items: start; }
.loc-form .loc-name-cell { grid-column: 1 / -1; }
.loc-list { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
.loc-item {
  display: flex; align-items: center; gap: 10px; padding: 10px 12px;
  border: 1px solid var(--line-soft); border-radius: var(--radius-s); background: var(--surface-2);
}
.loc-item.fav { border-color: color-mix(in srgb, var(--amber) 45%, transparent); }
.loc-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.loc-name { font-weight: 700; font-size: 0.9rem; }
.loc-coords { font-family: var(--font-num); font-size: 0.7rem; color: var(--text-faint); }
.loc-star { min-width: 44px; min-height: 44px; display: inline-grid; place-items: center; font-size: 1.1rem; background: transparent; border: none; cursor: pointer; color: var(--text-faint); }
.loc-star.on { color: var(--amber); }

/* --- Wetterdienst-Einstellungen ------------------------------------------- */
.wkey-row { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 10px; align-items: end; }
@media (max-width: 560px) { .wkey-row { grid-template-columns: 1fr; } }

/* --- Batch 3, Task 2: Viewport-Steuerung (sniperViewportMode) -------------- */
.app.vp-fixed {
  margin: 0 auto;
  width: 100%;
  box-shadow: 0 0 0 1px var(--line-soft), 0 12px 40px rgba(0, 0, 0, 0.35);
  border-left: 1px solid var(--line-soft);
  border-right: 1px solid var(--line-soft);
}
.app.vp-fixed .bottomnav { max-width: inherit; }
html:has(.app.vp-fixed) { background: color-mix(in srgb, var(--bg) 60%, #000); }

/* --- Batch 3, Task 3: Patronen-Vergleich ohne Horizontal-Scroll ------------ */
.results-grid.compare { grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); }
.results-grid.compare > * { min-width: 0; overflow-wrap: anywhere; }
.compare-box { grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr)); align-items: end; }
.compare-box .field-label { grid-column: 1 / -1; }
@media (max-width: 600px) {
  .results-grid.compare { grid-template-columns: 1fr; }
}

/* Vergleichs-Karten: Tabellen bleiben innerhalb der Karte scrollbar,
   der Kartencontainer selbst erzwingt nie seitliches Scrollen. */
.results-grid.compare .card { min-width: 0; }
.results-grid.compare .table-scroll { max-width: 100%; }
```


===== sw.js (153 Zeilen, 5690 Bytes) =====

```javascript
/* ============================================================================
   sw.js — Service Worker der Sniper-Ballistik-PWA
   ----------------------------------------------------------------------------
   Cache-Version: sniper-v0.135  (Stand: 2026-11-28, App v1.1.0)
   Strategie:
     - Navigation (HTML):  Network-first, Offline-Fallback auf gecachtes index.html
     - sw.js selbst:       Network-first, damit die Versions-Karte frisch liest
     - App-Assets:         Cache-first (Version-Bump bei JEDEM Release Pflicht!)
     - Wetter-APIs:        werden NIE gecacht (immer live, Offline = Fehlermeldung)
   Install ist fehlertolerant: einzelne fehlende Assets (z. B. Icons) verhindern
   nicht die Offline-Fähigkeit der Kern-App.
   WORKFLOW BEI UPDATES: CACHE_VERSION hochzählen -> pushen -> Seite neu laden.
   ========================================================================== */
'use strict';

var CACHE_VERSION = 'sniper-v0.136';
var CACHE_NAME = 'sniper-' + CACHE_VERSION;

/* Alle App-Assets relativ zum SW-Scope (funktioniert auf GitHub Pages
   unter /Ballistic-v2/ ebenso wie auf localhost oder eigener Domain). */
var PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './ballistics.js',
  './ammo-db-long.js',
  './ammo-db-short.js',
  './app.js',
  './manifest.json',
  './sw.js',
  './icon-192.png',
  './icon-512.png'
];

/* Hosts, deren Antworten niemals in den Cache wandern dürfen. */
var NEVER_CACHE_HOSTS = /open-meteo\.com|openweathermap\.org|weatherapi\.com|meteoblue\.com/i;

/* ----------------------------------------------------------------------------
   INSTALL: Precache (fehlertolerant pro Datei), sofort aktiv werden
   -------------------------------------------------------------------------- */
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(PRECACHE_ASSETS.map(function (url) {
        return cache.add(url).catch(function (err) {
          console.warn('[SW] Precache übersprungen:', url, err);
        });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

/* ----------------------------------------------------------------------------
   ACTIVATE: alte Cache-Versionen löschen, offene Tabs übernehmen
   -------------------------------------------------------------------------- */
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME && key.indexOf('sniper-') === 0) {
          return caches.delete(key);
        }
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

/* ----------------------------------------------------------------------------
   MESSAGE: explizites Skip-Waiting von der Seite aus (optional nutzbar)
   -------------------------------------------------------------------------- */
self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* ----------------------------------------------------------------------------
   FETCH-STRATEGIEN
   -------------------------------------------------------------------------- */
function networkFirst(request, fallbackUrls) {
  return fetch(request).then(function (response) {
    if (response && response.status === 200 && response.type === 'basic') {
      var clone = response.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        cache.put(request, clone);
      });
    }
    return response;
  }).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      var chain = Promise.resolve(null);
      (fallbackUrls || []).forEach(function (url) {
        chain = chain.then(function (found) {
          return found || caches.match(url, { ignoreSearch: true });
        });
      });
      return chain.then(function (found) {
        return found || new Response('Offline', { status: 503, statusText: 'Offline' });
      });
    });
  });
}

function cacheFirst(request) {
  return caches.match(request, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(request).then(function (response) {
      if (response && response.status === 200 && response.type === 'basic') {
        var clone = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(request, clone);
        });
      }
      return response;
    }).catch(function () {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    });
  });
}

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }

  /* Wetter & alles Fremde: niemals cachen, direkt ans Netz durchreichen.
     Offline schlägt der Request fehl -> die App zeigt ihre Fehlermeldung. */
  if (url.origin !== self.location.origin || NEVER_CACHE_HOSTS.test(url.hostname)) {
    return;
  }

  /* sw.js selbst: immer frisch vom Netz (Versions-Karte), Offline aus Cache. */
  if (/\/sw\.js$/.test(url.pathname)) {
    event.respondWith(networkFirst(request, ['./sw.js']));
    return;
  }

  /* Navigation: Network-first, Offline-Fallback auf die App-Hülle. */
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, ['./index.html', './']));
    return;
  }

  /* Alles andere (JS/CSS/Manifest/Icons): Cache-first. */
  event.respondWith(cacheFirst(request));
});
```


===== ux-reticle.js (494 Zeilen, 29599 Bytes) =====

```javascript
/* ============================================================================
   ux-reticle.js — Zielfernrohr-Simulation / Holdover v1.1.0
   ----------------------------------------------------------------------------
   - Blick durchs ZF: Szene + Ziel-Silhouette + Absehen + Haltepunkt-Marker.
   - Absehen: Mil-Dot, MOA, Horus, Tremor3, G2C (4er-Absehen).
   - FFP/SFP: FFP skaliert das Absehen mit der Vergrößerung, SFP hält es konstant
     (Kalibrierung bei 10x) – der Lerneffekt wird sofort sichtbar.
   - Modus Hold: amber Haltepunkt + grüner Treffpunkt-Offset; Modus Dial: Lösung
     ist eingedialt, Treffpunkt liegt im Zentrum.
   - Controls dauerhaft sichtbar: Absehen, Zoom, FFP/SFP, Distanz, Ziel, Höhe,
     Modus, Wind, Beleuchtung, Sway, Export, Reset.
   Kopplung nur über DOM (Tabelle lesen + Events), keine App-Interna.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__sniperReticleMounted) return;
  window.__sniperReticleMounted = true;

  var KEY = 'sniperReticle.v1';
  var DEF = { ret: 'mildot', mag: 10, ffp: true, dist: 0, target: 'ipsc', hCm: 45, mode: 'hold', wind: true, illum: true, sway: false, sceneOffsetMil: 0 };
  var S = JSON.parse(JSON.stringify(DEF));
  try { var p = JSON.parse(localStorage.getItem(KEY) || '{}'); for (var k in DEF) if (p[k] !== undefined) S[k] = p[k]; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function DE() { return (document.documentElement.lang || 'de').toLowerCase().indexOf('de') === 0; }
  function L(a, b) { return DE() ? a : b; }
  function cssVar(n, f) { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || f; }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function cellNum(td) {
    if (!td) return null;
    var node = td.childNodes[0];
    var txt = (node && node.nodeType === 3 ? node.textContent : td.textContent) || '';
    return num(txt.replace(/[^0-9.+\-]/g, ''));
  }
  function rows() {
    var card = document.querySelector('.result-card');
    if (!card) return [];
    var t = card.querySelector('.table-block .data-table');
    if (!t) return [];
    var out = [], trs = t.querySelectorAll('tbody tr');
    for (var i = 0; i < trs.length; i++) {
      var td = trs[i].children, d = cellNum(td[0]), dr = cellNum(td[3]), wi = cellNum(td[5]);
      /* Drop-Konvention: Die Tabelle notiert den Fall oft als Betrag (positiv).
         Physikalisch zeigt dropCm nach unten. Wir normalisieren hier auf den
         Betrag und stellen die korrekte Richtung erst im Renderer her
         (impactY = cy + |drop|*ppm, holdY = cy - |drop|*ppm; Canvas-Y zeigt
         nach unten). So liegt der grüne Treffpunkt bei jeder Distanz > 0
         unterhalb des amber Haltepunkts – nie darüber. */
      if (d !== null && dr !== null) out.push({ d: d, drop: Math.abs(dr), drift: wi || 0 });
    }
    return out;
  }
  function clickMil() {
    var sels = document.querySelectorAll('select[data-field]');
    for (var i = 0; i < sels.length; i++) {
      var lab = sels[i].closest('.field');
      if (lab && /klickwert|click/i.test(lab.textContent)) {
        var txt = sels[i].options[sels[i].selectedIndex] ? sels[i].options[sels[i].selectedIndex].textContent : '';
        var m = txt.match(/(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)\s*(MIL|MOA)/i);
        if (m) {
          var v = m[1].indexOf('/') >= 0 ? (function (f) { var a = f.split('/'); return parseFloat(a[0]) / parseFloat(a[1]); })(m[1].replace(/\s/g, '')) : parseFloat(m[1].replace(',', '.'));
          if (isFinite(v) && v > 0) return /MOA/i.test(m[2]) ? v * 0.2908882086657216 : v;
        }
      }
    }
    return 0.1;
  }
  function solution() {
    var rs = rows();
    if (!rs.length) return null;
    if (!S.dist || !rs.some(function (r) { return r.d === S.dist; })) S.dist = rs[Math.min(3, rs.length - 1)].d;
    var r = null;
    for (var i = 0; i < rs.length; i++) if (rs[i].d === S.dist) r = rs[i];
    if (!r || r.d <= 0) return null;
    var dropMil = (r.drop * 10) / r.d;
    var windMil = S.wind ? (r.drift * 10) / r.d : 0;
    return { d: r.d, dropMil: dropMil, windMil: windMil, cm: clickMil() };
  }

  var canvas = null, wrap = null, ro = null, raf = null;

  function mount() {
    if (document.getElementById('ux-reticle')) return;
    var host = document.querySelector('.results-grid');
    host = host ? host.parentElement : document.querySelector('.results');
    if (!host || !document.querySelector('.result-card')) return;
    var anchor = document.getElementById('ux-windage') || document.getElementById('ux-drop-chart') || host.querySelector('.results-grid') || host.lastElementChild;
    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'ux-reticle';
    card.innerHTML =
      '<div class="chart-head"><h3>' + L('Zielfernrohr · Haltepunkt', 'Scope · Hold Point') + '</h3>' +
      '<div class="chips" id="rt-chips" style="margin:0"></div></div>' +
      '<div id="rt-wrap" style="position:relative;height:min(62vw,440px);border:1px solid var(--line-soft);border-radius:14px;overflow:hidden;background:#04060a">' +
      '<canvas id="rt-canvas" style="position:absolute;inset:0;width:100%;height:100%;display:block"></canvas></div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:.7rem;color:var(--text-faint)">' +
      '<span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + cssVar('--amber', '#f5a524') + ';margin-right:5px"></i>' + L('Haltepunkt (hier zielen)', 'Hold point (aim here)') + '</span>' +
      '<span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + cssVar('--green', '#38d39f') + ';margin-right:5px"></i>' + L('Treffpunkt bei Zentrum-Halt', 'Impact if holding center') + '</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:12px">' +
        '<label class="field"><span class="field-label">' + L('Absehen', 'Reticle') + '</span>' +
        '<select class="input" id="rt-ret"><option value="mildot">Mil-Dot</option><option value="moa">MOA</option><option value="horus">Horus</option><option value="tremor">Tremor3</option><option value="g2c">G2C (4er)</option></select></label>' +
        '<label class="field"><span class="field-label">' + L('Vergrößerung', 'Magnification') + ' <b id="rt-magv">10×</b></span>' +
        '<input class="range" type="range" id="rt-mag" min="1" max="25" step="1" value="10"></label>' +
        '<div class="field"><span class="field-label">' + L('Absehen-Ebene', 'Reticle plane') + '</span>' +
        '<div class="segmented" style="margin:0"><button type="button" class="seg-btn" id="rt-ffp">FFP</button><button type="button" class="seg-btn" id="rt-sfp">SFP</button></div></div>' +
        '<label class="field"><span class="field-label">' + L('Distanz', 'Distance') + '</span><select class="input" id="rt-dist"></select></label>' +
        '<label class="field"><span class="field-label">' + L('Ziel', 'Target') + '</span>' +
        '<select class="input" id="rt-target"><option value="ipsc">IPSC (45 cm)</option><option value="mann">' + L('Mann (175 cm)', 'Man (175 cm)') + '</option><option value="brust">' + L('Brust (50 cm)', 'Chest (50 cm)') + '</option><option value="hase">' + L('Hase (35 cm)', 'Hare (35 cm)') + '</option><option value="custom">' + L('Eigene Höhe', 'Custom height') + '</option></select></label>' +
        '<label class="field"><span class="field-label">' + L('Zielhöhe (cm)', 'Target height (cm)') + '</span>' +
        '<input class="input" type="number" id="rt-h" min="5" max="300" step="1" value="45"></label>' +
        '<div class="field"><span class="field-label">' + L('Korrektur', 'Correction') + '</span>' +
        '<div class="segmented" style="margin:0"><button type="button" class="seg-btn" id="rt-hold">Hold</button><button type="button" class="seg-btn" id="rt-dial">Dial</button></div></div>' +
        '<div class="field"><span class="field-label">' + L('Wind einrechnen', 'Include wind') + '</span>' +
        '<span class="toggle-row" style="min-height:38px"><span class="hint" style="margin:0">' + L('Seitenabweichung', 'Lateral drift') + '</span><span class="switch"><input type="checkbox" id="rt-wind"><span class="slider"></span></span></span></div>' +
        '<div class="field"><span class="field-label">' + L('Beleuchtung', 'Illumination') + '</span>' +
        '<span class="toggle-row" style="min-height:38px"><span class="hint" style="margin:0">' + L('Rotpunkt', 'Red dot') + '</span><span class="switch"><input type="checkbox" id="rt-illum"><span class="slider"></span></span></span></div>' +
        '<div class="field"><span class="field-label">' + L('Atem-Sway', 'Breathing sway') + '</span>' +
        '<span class="toggle-row" style="min-height:38px"><span class="hint" style="margin:0">' + L('Simulation', 'Simulation') + '</span><span class="switch"><input type="checkbox" id="rt-sway"><span class="slider"></span></span></span></div>' +
        '<label class="field"><span class="field-label">' + L('Szenenversatz (Mil)', 'Scene offset (Mil)') + ' <b id="rt-offv">0.0</b></span>' +
        '<input class="range" type="range" id="rt-offset" min="-10" max="10" step="0.5" value="0"></label>' +
        '<div class="field"><span class="field-label">' + L('Aktionen', 'Actions') + '</span>' +
        '<div class="btn-row" style="margin:0"><button type="button" class="btn btn-small btn-primary" id="rt-export">PNG</button>' +
        '<button type="button" class="btn btn-small btn-ghost" id="rt-reset">Reset</button></div></div>' +
      '</div>';
    if (anchor && anchor.parentElement === host) anchor.insertAdjacentElement('afterend', card);
    else host.appendChild(card);

    wrap = card.querySelector('#rt-wrap');
    canvas = card.querySelector('#rt-canvas');
    syncControls();
    card.addEventListener('input', onCtl);
    card.addEventListener('change', onCtl);
    card.addEventListener('click', function (ev) {
      var id = ev.target.id;
      if (id === 'rt-ffp') { S.ffp = true; save(); syncControls(); draw(); }
      if (id === 'rt-sfp') { S.ffp = false; save(); syncControls(); draw(); }
      if (id === 'rt-hold') { S.mode = 'hold'; save(); syncControls(); draw(); }
      if (id === 'rt-dial') { S.mode = 'dial'; save(); syncControls(); draw(); }
      if (id === 'rt-export' && canvas) {
        var a = document.createElement('a');
        a.download = 'zielfernrohr-haltepunkt.png';
        a.href = canvas.toDataURL('image/png');
        a.click();
      }
      if (id === 'rt-reset') { S = JSON.parse(JSON.stringify(DEF)); save(); syncControls(); draw(); }
    });
    if (ro) ro.disconnect();
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { draw(); }); ro.observe(wrap); }
    draw();
  }

  function onCtl(ev) {
    var id = ev.target.id, v = ev.target.value;
    if (id === 'rt-ret') S.ret = v;
    else if (id === 'rt-mag') { S.mag = parseInt(v, 10) || 10; var b = document.getElementById('rt-magv'); if (b) b.textContent = S.mag + '×'; }
    else if (id === 'rt-dist') S.dist = parseInt(v, 10) || 0;
    else if (id === 'rt-target') {
      S.target = v;
      var h = { mann: 175, brust: 50, hase: 35, ipsc: 45 }[v];
      if (h) { S.hCm = h; var hi = document.getElementById('rt-h'); if (hi) hi.value = h; }
    }
    else if (id === 'rt-h') { S.hCm = Math.max(5, Math.min(300, num(v) || 45)); S.target = 'custom'; var ts = document.getElementById('rt-target'); if (ts) ts.value = 'custom'; }
    else if (id === 'rt-wind') S.wind = ev.target.checked;
    else if (id === 'rt-illum') S.illum = ev.target.checked;
    else if (id === 'rt-sway') { S.sway = ev.target.checked; loop(); }
    else if (id === 'rt-offset') {
      S.sceneOffsetMil = Math.max(-10, Math.min(10, num(v) || 0));
      var ob = document.getElementById('rt-offv'); if (ob) ob.textContent = S.sceneOffsetMil.toFixed(1);
    }
    else return;
    save(); draw();
  }

  function syncControls() {
    var card = document.getElementById('ux-reticle');
    if (!card) return;
    var set = function (id, val) { var el = card.querySelector('#' + id); if (el) el.value = val; };
    var chk = function (id, val) { var el = card.querySelector('#' + id); if (el) el.checked = !!val; };
    set('rt-ret', S.ret); set('rt-mag', S.mag); set('rt-h', S.hCm); set('rt-target', S.target);
    set('rt-offset', S.sceneOffsetMil || 0);
    chk('rt-wind', S.wind); chk('rt-illum', S.illum); chk('rt-sway', S.sway);
    var mv = card.querySelector('#rt-magv'); if (mv) mv.textContent = S.mag + '×';
    var ov2 = card.querySelector('#rt-offv'); if (ov2) ov2.textContent = (S.sceneOffsetMil || 0).toFixed(1);
    card.querySelector('#rt-ffp').classList.toggle('active', S.ffp);
    card.querySelector('#rt-sfp').classList.toggle('active', !S.ffp);
    card.querySelector('#rt-hold').classList.toggle('active', S.mode === 'hold');
    card.querySelector('#rt-dial').classList.toggle('active', S.mode === 'dial');
    var ds = card.querySelector('#rt-dist'), rs = rows();
    var opts = rs.map(function (r) { return '<option value="' + r.d + '">' + r.d + ' m</option>'; }).join('');
    if (ds.innerHTML !== opts) ds.innerHTML = opts;
    ds.value = String(S.dist);
  }

  function loop() {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    if (!S.sway) { draw(0); return; }
    var tick = function (t) { draw(t); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = null; } }
    else if (S.sway) loop();
  });

  /* --- Rendering ---------------------------------------------------------- */
  function draw(t) {
    if (!canvas || !canvas.isConnected || !wrap) return;
    var W = wrap.clientWidth, H = wrap.clientHeight;
    if (!W || !H) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var sol = solution();
    var cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 4;
    var fovMil = 370 / S.mag;
    var ppm = (R * 2) / fovMil;
    var retPPM = S.ffp ? ppm : (R * 2) / (370 / 10);
    var swayX = 0, swayY = 0;
    if (S.sway && t) {
      swayX = Math.sin(t / 900) * ppm * 0.22 + Math.sin(t / 311) * ppm * 0.06;
      swayY = Math.cos(t / 1150) * ppm * 0.18 + Math.sin(t / 477) * ppm * 0.05;
    }

    /* Szenenversatz: >0 schiebt Boden/Horizont/Silhouette nach unten. Die
       Marker (Hold/Impact) werden konsistent mit demselben Versatz gezeichnet,
       damit der Abstand Hold->Impact exakt dropMil * ppm betraegt und der
       grüne Punkt nie über dem amber Punkt liegt. */
    var offPx = (S.sceneOffsetMil || 0) * ppm;
    var groundY = cy + R * 0.35;

    /* Szene */
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, cssVar('--bg-deep', '#06090d'));
    sky.addColorStop(0.55, cssVar('--surface-2', '#16202e'));
    sky.addColorStop(0.72, cssVar('--surface-3', '#1c2938'));
    sky.addColorStop(1, cssVar('--bg-deep', '#06090d'));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(cx, groundY + offPx, 4, cx, groundY + offPx, R * 1.2);
    glow.addColorStop(0, 'rgba(245,165,36,0.16)'); glow.addColorStop(1, 'rgba(245,165,36,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(6,9,13,0.55)';
    ctx.fillRect(0, groundY + offPx, W, H);
    ctx.strokeStyle = 'rgba(157,176,195,0.10)'; ctx.lineWidth = 1;
    for (var g = 1; g <= 4; g++) {
      ctx.beginPath(); ctx.moveTo(0, groundY + offPx + g * R * 0.14); ctx.lineTo(W, groundY + offPx + g * R * 0.14); ctx.stroke();
    }

    ctx.translate(swayX, swayY);

    /* Ziel-Silhouette, angular korrekt skaliert.
       Aim-Punkt (IPSC: Mitte A-Zone) bleibt am Fadenkreuz-Zentrum (cx, cy);
       der Szenenversatz (Szenenboden / Horizont) wird ueber sceneOffsetMil
       vertikal verschoben, sodass die A-Zone auch bei grossen Distanzen und
       hohem Drop im sichtbaren Bereich bleibt. */
    var hMil = sol ? (S.hCm * 10) / sol.d : (S.hCm * 10) / 300;
    var hPx = Math.max(3, hMil * ppm);
    /* Silhouette folgt dem Szenenversatz: erhoehht man sceneOffsetMil, wandern
       Boden/Horizont UND Ziel gemeinsam nach unten. Da der amber Haltepunkt
       physikalisch OBEN (cy - dropMil*ppm) liegt, laesst sich die Szene so
       stufenlos vertikal verschieben, ohne dass die Ballistik selbst
       veraendert wird – der Haltepunkt bleibt bei hohen Distanzen im
       sichtbaren Bereich der Silhouette. */
    var aimY = cy + offPx;              // Aim-Punkt = Kreuz + Szenenversatz (konsistent zu Hold/Impact)
    var topY = aimY - hPx * 0.55;       // Oberkante des Ziels
    var baseY = topY + hPx;             // Unterkante des Ziels
    ctx.fillStyle = cssVar('--text-dim', '#9db0c3');
    ctx.strokeStyle = 'rgba(245,165,36,0.5)'; ctx.lineWidth = 1;
    if (S.target === 'hase') {
      /* Hase: Aim-Punkt am Körperzentrum, proportional zur Höhe */
      ctx.beginPath(); ctx.ellipse(cx, aimY, hPx * 0.55, hPx * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - hPx * 0.2, topY + hPx * 0.2, hPx * 0.09, hPx * 0.28, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + hPx * 0.12, topY + hPx * 0.2, hPx * 0.09, hPx * 0.28, 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (S.target === 'ipsc' || S.target === 'brust' || S.target === 'custom') {
      /* IPSC-Scheibe: Breite ~0.62 * Höhe, angeschrägte Schultern,
         A-Zone-Mitte exakt auf aimY (= Kreuz), C-Zone, Kopf-Box. */
      var bw = hPx * 0.62, hw = bw / 2;
      var sh = hPx * 0.14;                      // Schulter-Schräge
      var headW = hPx * 0.2, headH = hPx * 0.17; // Kopf-Box oben
      ctx.beginPath();
      ctx.moveTo(cx - hw, topY + sh);
      ctx.lineTo(cx - headW, topY + headH);
      ctx.lineTo(cx - headW, topY);
      ctx.lineTo(cx + headW, topY);
      ctx.lineTo(cx + headW, topY + headH);
      ctx.lineTo(cx + hw, topY + sh);
      ctx.lineTo(cx + hw, baseY);
      ctx.lineTo(cx - hw, baseY);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      /* C-Zone (unterer Bereich der Scheibe) */
      ctx.strokeRect(cx - hw * 0.66, aimY + hPx * 0.1, hw * 1.32, hPx * 0.3);
      /* A-Zone: Rechteck um den Aim-Punkt, Mitte auf aimY */
      var aw = hPx * 0.26, ah = hPx * 0.22;
      ctx.strokeRect(cx - aw, aimY - ah, aw * 2, ah * 2);
      ctx.fillStyle = 'rgba(245,165,36,0.35)';
      ctx.beginPath(); ctx.arc(cx, aimY, Math.max(1.5, hPx * 0.06), 0, Math.PI * 2); ctx.fill();
    } else {
      /* Mann: schlank, Breite ~0.28 * Höhe, Kopf ~13% der Höhe (gesamte Figur inkl. Kopf).
         Aim-Punkt (Brust) fest auf (cx, cy). */
      var mw = hPx * 0.28, mhw = mw / 2;        // volle/halbe Schulterbreite
      var headH = hPx * 0.13;                   // Kopfdurchmesser = 13% der Gesamthöhe
      var kr = headH / 2;                       // Kopfradius
      var headTop = topY;                       // Oberkante Kopf = Ziel-Oberkante
      var shoulderY = headTop + headH;          // Schultern direkt unter dem Kopf
      ctx.beginPath(); ctx.arc(cx, headTop + kr, kr, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - mhw, shoulderY);
      ctx.lineTo(cx + mhw, shoulderY);
      ctx.lineTo(cx + mhw * 0.85, headTop + hPx * 0.56);
      ctx.lineTo(cx + mhw * 0.6, baseY);
      ctx.lineTo(cx + mhw * 0.15, baseY);
      ctx.lineTo(cx, headTop + hPx * 0.6);
      ctx.lineTo(cx - mhw * 0.15, baseY);
      ctx.lineTo(cx - mhw * 0.6, baseY);
      ctx.lineTo(cx - mhw * 0.85, headTop + hPx * 0.56);
      ctx.closePath(); ctx.fill();
    }

    /* Marker */
    if (sol) {
      /* Vorzeichen-Konvention: dropCm in der Tabelle ist negativ (Treffpunkt
         unter der Visierlinie); rows() normalisiert auf den Betrag. Canvas-Y
         zeigt nach unten (Y+ = tiefer), daher wird der Drop-BETAG ADDIERT:
           impactY = cy + |dropMil| * ppm   -> gruen liegt UNTEN (Schwerkraft)
           holdY   = cy - |dropMil| * ppm   -> amber Haltepunkt liegt OBEN
         (oberhalb des Zielpunkts, weil man tiefer ansetzt, um hoeher zu
         treffen). Akzeptanzkriterium: bei jeder Distanz > 0 liegt der grüne
         Punkt unterhalb (oder auf Höhe) des amber Punkts – nie darüber. */
      var dropMag = Math.abs(sol.dropMil);
      var ix = cx + sol.windMil * ppm, iy = cy + dropMag * ppm + offPx;
      if (S.mode === 'dial') { ix = cx; iy = cy + offPx; }

      /* Semantische Canvas-Labels: farbig unterlegte Text-Badges direkt
         neben den Markern, damit Amber (Halten) und Gruen (Treff) auch ohne
         Farbunterscheidung (z.B. Farbfehlsicht / Display) zuordenbar sind. */
      ctx.font = '700 9px ' + cssVar('--font-ui', 'sans-serif');
      function markerLabel(text, color, x, y) {
        var padX = 4, hgt = 13;
        var w = ctx.measureText(text).width + padX * 2;
        var flip = (x + 12 + w) > (cx + R - 6);   // am rechten Rand nach links spiegeln
        var bx = flip ? x - 12 - w : x + 12;
        var by = Math.max(cy - R + 6, Math.min(cy + R - hgt - 6, y - hgt / 2));
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(4,6,10,0.78)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, w, hgt, 3); ctx.fill(); }
        else ctx.fillRect(bx, by, w, hgt);
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, w, hgt, 3); ctx.stroke(); }
        else ctx.strokeRect(bx, by, w, hgt);
        ctx.fillStyle = color;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(text, bx + padX, by + hgt / 2 + 0.5);
        ctx.restore();
      }

      ctx.fillStyle = cssVar('--green', '#38d39f');
      ctx.shadowColor = cssVar('--green', '#38d39f'); ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(ix, iy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = cssVar('--green', '#38d39f'); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ix, iy, 8, 0, Math.PI * 2); ctx.stroke();
      markerLabel(L('TREFFPUNKT', 'IMPACT'), cssVar('--green', '#38d39f'), ix, iy);
      if (S.mode === 'hold') {
        var hx = cx - sol.windMil * ppm, hy = cy - dropMag * ppm + offPx;
        ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(245,165,36,0.6)';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(hx, hy); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = cssVar('--amber', '#f5a524');
        ctx.shadowColor = cssVar('--amber', '#f5a524'); ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = cssVar('--amber', '#f5a524'); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2); ctx.stroke();
        markerLabel(L('HALTEPUNKT', 'HOLD'), cssVar('--amber', '#f5a524'), hx, hy);
      }
    }

    /* Absehen */
    drawReticle(ctx, cx, cy, R, retPPM);
    ctx.restore();

    /* Tubus + Glas */
    ctx.fillStyle = '#04060a';
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(cx, cy, R, 0, Math.PI * 2, true); ctx.fill('evenodd');
    ctx.strokeStyle = cssVar('--line', '#24344a'); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    var glass = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.1, cx, cy, R);
    glass.addColorStop(0, 'rgba(88,166,255,0.07)'); glass.addColorStop(0.6, 'rgba(88,166,255,0.015)'); glass.addColorStop(1, 'rgba(4,6,10,0.35)');
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = glass; ctx.fillRect(0, 0, W, H); ctx.restore();

    updateChips(sol, fovMil, hMil);
  }

  function drawReticle(ctx, cx, cy, R, ppm) {
    var etch = cssVar('--text', '#e9f0f7');
    var lw = Math.max(1, ppm * 0.045);
    ctx.strokeStyle = etch; ctx.fillStyle = etch; ctx.lineWidth = lw;
    ctx.font = '600 8px ' + cssVar('--font-num', 'monospace');
    ctx.textAlign = 'center';
    function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(cx + x1 * ppm, cy + y1 * ppm); ctx.lineTo(cx + x2 * ppm, cy + y2 * ppm); ctx.stroke(); }
    function dot(x, y, r) { ctx.beginPath(); ctx.arc(cx + x * ppm, cy + y * ppm, Math.max(1.1, r * ppm), 0, Math.PI * 2); ctx.fill(); }
    var ext = R / ppm + 1;
    if (S.ret === 'mildot') {
      line(-ext, 0, -10, 0); line(10, 0, ext, 0); line(0, -ext, 0, -10); line(0, 10, 0, ext);
      ctx.lineWidth = lw * 0.6;
      line(-10, 0, 10, 0); line(0, -10, 0, 10);
      for (var i = 1; i <= 10; i++) { dot(i, 0, 0.11); dot(-i, 0, 0.11); dot(0, i, 0.11); dot(0, -i, 0.11); }
    } else if (S.ret === 'moa') {
      var moa = 0.2908882;
      line(-ext, 0, -20 * moa, 0); line(20 * moa, 0, ext, 0); line(0, -ext, 0, -20 * moa); line(0, 20 * moa, 0, ext);
      ctx.lineWidth = lw * 0.6;
      line(-20 * moa, 0, 20 * moa, 0); line(0, -20 * moa, 0, 20 * moa);
      for (var m = 1; m <= 20; m++) {
        var len = m % 5 === 0 ? 0.5 : 0.25;
        line(m * moa, -len, m * moa, len); line(-m * moa, -len, -m * moa, len);
        line(-len, m * moa, len, m * moa); line(-len, -m * moa, len, -m * moa);
        if (m % 5 === 0) { ctx.fillText(m + '', cx + m * moa * ppm, cy - 0.7 * ppm); ctx.fillText(m + '', cx - 0.9 * ppm, cy + m * moa * ppm); }
      }
    } else if (S.ret === 'horus') {
      ctx.lineWidth = lw * 0.55;
      line(-ext, 0, ext, 0); line(0, -ext, 0, ext);
      for (var y = 1; y <= 10; y++) {
        line(-5, y, 5, y);
        for (var x = -5; x <= 5; x += 0.5) { var hl = (x % 1 === 0) ? 0.22 : 0.1; line(x, y - hl, x, y + hl); }
        ctx.fillText(y + '', cx + 5.6 * ppm, cy + y * ppm + 2);
      }
      for (var xx = -5; xx <= 5; xx++) { if (xx !== 0) line(xx, 0, xx, 10); }
    } else if (S.ret === 'tremor') {
      ctx.lineWidth = lw * 0.55;
      line(-ext, 0, ext, 0); line(0, -ext, 0, ext);
      for (var ty2 = 1; ty2 <= 10; ty2++) {
        for (var tx = -6; tx <= 6; tx++) {
          if (tx === 0 && ty2 === 0) continue;
          dot(tx, ty2, (tx % 1 === 0 && ty2 % 1 === 0) ? 0.09 : 0.055);
        }
        if (ty2 % 2 === 0) ctx.fillText(ty2 + '', cx + 6.7 * ppm, cy + ty2 * ppm + 2);
      }
      for (var ux = -6; ux <= 6; ux++) dot(ux, 0, 0.07);
    } else { /* g2c */
      ctx.lineWidth = lw * 3.2;
      line(-ext, 0, -6, 0); line(6, 0, ext, 0); line(0, -ext, 0, -6); line(0, 6, 0, ext);
      ctx.lineWidth = lw * 0.6;
      line(-6, 0, 6, 0); line(0, -6, 0, 6);
      [4, 6, 8].forEach(function (b) { ctx.lineWidth = lw * 1.4; line(-1.2, b, 1.2, b); });
    }
    if (S.illum) {
      ctx.fillStyle = cssVar('--red', '#ff5d6c');
      ctx.shadowColor = cssVar('--red', '#ff5d6c'); ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.6, ppm * 0.09), 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = etch;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, ppm * 0.06), 0, Math.PI * 2); ctx.fill();
    }
  }

  function updateChips(sol, fovMil, hMil) {
    var el = document.getElementById('rt-chips');
    if (!el) return;
    if (!sol) { el.innerHTML = '<span class="chip"><span class="chip-label">' + L('Status', 'Status') + '</span><span class="chip-value">' + L('Keine Berechnung', 'No solution') + '</span></span>'; return; }
    var cm = sol.cm;
    var eC = Math.abs(sol.dropMil) / cm, wC = Math.abs(sol.windMil) / cm;
    el.innerHTML =
      '<span class="chip"><span class="chip-label">Drop</span><span class="chip-value">−' + sol.dropMil.toFixed(2) + ' mil</span></span>' +
      '<span class="chip"><span class="chip-label">' + L('Wind', 'Wind') + '</span><span class="chip-value">' + sol.windMil.toFixed(2) + ' mil</span></span>' +
      '<span class="chip"><span class="chip-label">' + L('Höhe Klicks', 'Elev clicks') + '</span><span class="chip-value">' + eC.toFixed(1) + '</span></span>' +
      '<span class="chip"><span class="chip-label">' + L('Seite Klicks', 'Wind clicks') + '</span><span class="chip-value">' + wC.toFixed(1) + (sol.windMil > 0.005 ? ' L' : sol.windMil < -0.005 ? ' R' : '') + '</span></span>' +
      '<span class="chip"><span class="chip-label">FOV</span><span class="chip-value">' + fovMil.toFixed(1) + ' mil</span></span>' +
      '<span class="chip"><span class="chip-label">' + L('Ziel', 'Target') + '</span><span class="chip-value">' + hMil.toFixed(2) + ' mil</span></span>';
  }

  /* --- Lifecycle ---------------------------------------------------------- */
  var pending = false;
  function flush() {
    pending = false;
    mount();
    if (canvas && !canvas.isConnected) canvas = null;
    if (canvas) { syncControls(); draw(); }
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(flush);
  }
  window.SniperReticle = { redraw: function () { flush(); }, state: S };

  new MutationObserver(schedule).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  window.addEventListener('resize', function () { draw(); });
  schedule();
})();
```
