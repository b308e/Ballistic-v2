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
    /* Batch 3, Task 2: Viewport-Simulation (Key: sniperViewportMode) */
    viewportSim: ['Gerätebreite simulieren', 'Simulate device width'],
    vpAuto: ['Auto (volle Breite)', 'Auto (full width)'],
    vpDesktop: ['Desktop (1920px)', 'Desktop (1920px)'],
    vpTablet: ['Tablet (768px)', 'Tablet (768px)'],
    vpMobile: ['Mobile (375px)', 'Mobile (375px)'],
    vpFixedHint: ['Begrenzte Ansicht aktiv: Der Inhalt ist auf die gewählte Gerätebreite begrenzt und zentriert (Rahmen + Schatten als Hinweis). „Auto“ nutzt wieder die volle Fensterbreite.', 'Limited view active: content is constrained to the selected device width and centered (frame + shadow as indicator). “Auto” uses the full window width again.'],
    /* Batch 3, Task 3: Vergleichskarten */
    cmpName: ['Patrone', 'Cartridge'],
    cmpV0: ['V0', 'V0'],
    cmpDrop100: ['Drop @ 100 m', 'Drop @ 100 m'],
    cmpWind100: ['Wind @ 100 m', 'Wind @ 100 m'],
    cmpNoCalc: ['Keine Berechnung möglich (BC/V0 fehlen in der DB). Referenzwerte siehe Rechner-Tab.', 'No computation possible (BC/V0 missing in DB). See reference values in the calculator tab.'],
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
    /* Task 1: DB-Robustheit. Fallback-BC-Schaetzung bei bcG1 === null. */
    dbCorrupt: ['Munitionsdaten beschädigt, nutze Platzhalter', 'Ammo data corrupted, using placeholders'],
    bcEstimatedHint: ['BC wird intern aus dem Geschwindigkeitsverlauf geschaetzt (G1-Fit); Anzeige bleibt "–".', 'BC is estimated internally from the velocity curve (G1 fit); the display stays "–".'],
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
    /* --- Wetterdienste (Task 7: Multi-Provider + Fallback-Kette) --- */
    weatherProvider: ['Wetterdienst', 'Weather provider'],
    weatherApiKey: ['API-Key', 'API key'],
    weatherApiKeyHint: ['Key wird nur lokal im Browser gespeichert.', 'The key is stored locally in your browser only.'],
    weatherProviderSaved: ['Wetterdienst gespeichert.', 'Weather provider saved.'],
    weatherFallback: ['%1 fehlgeschlagen – Fallback erfolgreich über %2.', '%1 failed — fell back successfully via %2.'],
    /* Batch 3: DB-Robustheit, Viewport-Simulation, Wetterkette, Vergleich */
    dbRepairedToast: ['Munitionsdaten beschädigt, nutze Platzhalter – DB repariert geladen.', 'Ammo data damaged, using placeholders — DB loaded in repaired form.'],
    dbPlaceholderToast: ['Munitionsdaten beschädigt, nutze Platzhalter', 'Ammo data damaged, using placeholders'],
    dbLoadErrorToast: ['Datenbank-Fehler: %1', 'Database error: %1'],
    useFactoryBc: ['Fabrikdaten nutzen', 'Use factory BC'],
    useFactoryBcHint: ['Aktiv: Hersteller-BC, falls vorhanden. Deaktiviert: aus dem V-Verlauf geschätzter BC.', 'On: manufacturer BC when available. Off: BC estimated from the velocity curve.'],
    bcEstimatedBadge: ['BC geschätzt', 'BC estimated'],
    bcDeviationWarn: ['Abweichung Fabrik ↔ Schätzung > 5 %', 'Deviation factory ↔ estimate > 5%'],
    coriolisDelta: ['Δ Coriolis', 'Coriolis Δ'],
    weatherCacheHit: ['Wetter aus Cache (%1 Min.) übernommen.', 'Weather served from cache (%1 min ago).'],
    cmpAddCartridge: ['Weitere Patrone vergleichen', 'Compare another cartridge'],
    cmpRemove: ['Entfernen', 'Remove'],
    btBadgeTitle: ['Verbundenes Bluetooth-Sensorik-Gerät', 'Connected Bluetooth sensor device'],
    weatherNeedsKey: ['%1 benötigt einen API-Key (Einstellungen).', '%1 requires an API key (settings).'],
    /* --- Bluetooth (Tasks 5/6: Polar H10 + Kestrel, Schluessel sniperBtPolarMac) --- */
    btSection: ['Bluetooth-Geräte', 'Bluetooth devices'],
    btConnect: ['Bluetooth verbinden', 'Connect Bluetooth'],
    btPolar: ['Polar H10 verbinden', 'Connect Polar H10'],
    btKestrel: ['Kestrel verbinden', 'Connect Kestrel'],
    btKestrelSync: ['Kestrel Sync', 'Kestrel Sync'],
    btUnsupported: ['Web Bluetooth wird von diesem Browser nicht unterstützt (nur Chrome/Edge/Opera, HTTPS erforderlich).', 'Web Bluetooth is not supported by this browser (Chrome/Edge/Opera only, HTTPS required).'],
    btDisconnected: ['Getrennt', 'Disconnected'],
    btConnecting: ['Verbinde…', 'Connecting…'],
    btConnected: ['Verbunden', 'Connected'],
    btError: ['Fehler', 'Error'],
    btNoUuid: ['Bitte UUID prüfen', 'Please check the UUID'],
    btScanHint: ['Kein offizielles Kestrel-Profil gefunden: Die App listet alle Services des Geraets. Sie koennen eine Service-/Characteristic-UUID manuell eingeben.', 'No official Kestrel profile found: the app lists all services of the device. You can enter a service/characteristic UUID manually.'],
    heartRate: ['Herzfrequenz', 'Heart rate'],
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
    section: 'fast',
    weaponType: 'long',
    sel: { long: { caliber: null, name: null }, short: { caliber: null, name: null } },
    compareOn: false,
    /* Vergleich: bis zu 3 Zusatzpatronen (cmp[0] ist der klassische Slot B,
       cmp[1..2] die erweiterten Slots — abwaertskompatibel persistiert). */
    cmp: [{ type: 'long', caliber: null, name: null }, null, null],
    /* Viewport-Simulation (Task 3). Eigener Persistenz-Key
       sniperViewportMode (kein Envelope), damit die Auswahl instant und ohne
       App-Re-Render per CSS-Klassen-Toggle wirksam wird. */
    viewportMode: 'auto',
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
    dbOk: false, dbIssues: [],
    dbRepaired: false,       /* true, wenn die DB beim Laden repariert wurde */
    dbSyntaxError: false,    /* true nach SyntaxError -> Toast "Platzhalter" */
    factoryBc: {}            /* Task 5: "Fabrikdaten nutzen" pro Patrone (Key sniperAmmoOverrides) */
  };

  /* --------------------------------------------------------------------------
   * Task 5: "Fabrikdaten nutzen" pro Patrone. Persistenz im dedizierten
   * localStorage-Key sniperAmmoOverrides (Huelle { v: 1, data: {...} }),
   * damit bestehende Envelope-Keys unveraendert bleiben.
   * ------------------------------------------------------------------------*/
  var AMMO_OVERRIDES_KEY = 'sniperAmmoOverrides';
  function loadFactoryBc() {
    try {
      var raw = localStorage.getItem(AMMO_OVERRIDES_KEY);
      if (!raw) return;
      var j = JSON.parse(raw);
      var d = j && typeof j === 'object' ? (j.data && typeof j.data === 'object' ? j.data : j) : null;
      if (d) Object.keys(d).forEach(function (k) { state.factoryBc[k] = !!d[k]; });
    } catch (e) { /* beschadigter Eintrag: Defaults (Fabrikdaten an) */ }
  }
  function saveFactoryBc() {
    try {
      localStorage.setItem(AMMO_OVERRIDES_KEY, JSON.stringify({ v: 1, savedAt: new Date().toISOString(), data: state.factoryBc }));
    } catch (e) { /* Speicher voll / privat: Schaltzustand nur fluechtig */ }
  }
  /* Default gemaess Ticket: "nutze geschaetzten BC" = false. Der Key ist ein
     Schalter pro Kaliber (sniperAmmoOverrides[caliber]); nicht gesetzte
     Kaliber fallen auf DEFAULT_FACTORY_BC zurueck. Ein einmal per Toggle
     gespeicherter Wert wird immer respektiert (auch "true"). */
  var DEFAULT_FACTORY_BC = false;
  function ammoOverrideKey(type, caliber) { return type + '::' + caliber; }
  function factoryBcOn(type, caliber, name) {
    /* Legacy-Schluessel ({type}::{caliber}::{name}) werden weiter gelesen und
       beim naechsten Toggle auf die kaliberbezogene Form migriert. */
    var kCal = ammoOverrideKey(type, caliber);
    if (Object.prototype.hasOwnProperty.call(state.factoryBc, kCal)) return !!state.factoryBc[kCal];
    var legacyKeys = Object.keys(state.factoryBc).filter(function (k) {
      return k.indexOf(kCal + '::') === 0;
    });
    for (var i = 0; i < legacyKeys.length; i++) {
      if (legacyKeys[i].split('::')[2] === name) return !!state.factoryBc[legacyKeys[i]];
    }
    if (legacyKeys.length) return !!state.factoryBc[legacyKeys[0]];
    return DEFAULT_FACTORY_BC;
  }
  function setFactoryBc(type, caliber, name, on) {
    state.factoryBc[ammoOverrideKey(type, caliber)] = !!on;
    /* Alte Namens-Keys desselben Kalibers bereinigen (migrieren). */
    Object.keys(state.factoryBc).forEach(function (k) {
      if (k !== ammoOverrideKey(type, caliber) && k.indexOf(ammoOverrideKey(type, caliber) + '::') === 0) {
        delete state.factoryBc[k];
      }
    });
    saveFactoryBc();
  }
  /* Abweichung Hersteller-BC <-> geschaetzter BC in Prozent (null, wenn
     einer von beiden fehlt oder der Referenzwert 0 ist). */
  function bcDeviationPct(e) {
    if (!e || e.bcG1 == null || e.bcEstimated == null) return null;
    var f = num(e.bcG1), est = num(e.bcEstimated);
    if (f === null || est === null || f === 0) return null;
    return (est - f) / f * 100;
  }
  /* Kleines Warn-Badge neben dem Munitionsnamen bei >5 % Abweichung.
     selectHtml() escaped Labels nicht — hier bewusst rohes HTML erlaubt. */
  function bcDeviationBadgeHtml(e) {
    var pct = bcDeviationPct(e);
    if (pct === null || Math.abs(pct) <= 5) return '';
    var sign = pct >= 0 ? '+' : '−';
    var tip = 'Geschätzt: ' + fmt(num(e.bcEstimated), 3) + ' / Fabrik: ' + fmt(num(e.bcG1), 3);
    return ' <span class="badge-bc-dev" title="' + esc(tip) + '">⚠ BC ' + sign + Math.abs(pct).toFixed(0) + '%</span>';
  }

  /* --------------------------------------------------------------------------
   * Wetter-Provider-Konfiguration (Task 7: Multi-Provider mit Fallback-Kette)
   * Schluessel-API-Key liegt in localStorage sniperWeatherKeys.visualcrossing.
   * ------------------------------------------------------------------------*/
  var WEATHER_PROVIDERS = [
    { id: 'open-meteo', label: 'Open-Meteo', needsKey: false, global: true },
    { id: 'met-no', label: 'MET Norway', needsKey: false, global: true },
    { id: 'nws', label: 'NWS (nur USA)', needsKey: false, usOnly: true },
    { id: 'brightsky', label: 'Bright Sky (nur DE)', needsKey: false, deOnly: true },
    { id: 'visualcrossing', label: 'Visual Crossing', needsKey: true, global: true }
  ];
  function providerLabel(id) {
    for (var i = 0; i < WEATHER_PROVIDERS.length; i++) if (WEATHER_PROVIDERS[i].id === id) return WEATHER_PROVIDERS[i].label;
    return id;
  }
  function providerNeedsKey(id) {
    for (var i = 0; i < WEATHER_PROVIDERS.length; i++) if (WEATHER_PROVIDERS[i].id === id) return WEATHER_PROVIDERS[i].needsKey;
    return false;
  }
  /* Regionale Anbieter sind nur fuer passende Koordinaten sinnvoll. */
  function providerApplicable(id, lat, lon) {
    for (var i = 0; i < WEATHER_PROVIDERS.length; i++) {
      if (WEATHER_PROVIDERS[i].id !== id) continue;
      if (WEATHER_PROVIDERS[i].usOnly && !(lat >= 24 && lat <= 49.5 && lon >= -125 && lon <= -66)) return false;
      if (WEATHER_PROVIDERS[i].deOnly && !(lat >= 47 && lat <= 55.2 && lon >= 5.8 && lon <= 15.1)) return false;
      return true;
    }
    return false;
  }
  /* Persistente Neben-Keys: sniperLocations (Standorte),
     sniperWeatherKeys (API-Keys, Task 7) und sniperWeatherProvider (aktiver
     Dienst). Bestehende Keys werden nie geloescht; alle liegen eigenstaendig
     neben dem APP_ID-Envelope. */
  var LOC_KEY = 'sniperLocations';
  var WKEYS_KEY = 'sniperWeatherKeys';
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
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === 'object' && typeof p.provider === 'string') state.weatherProvider = p.provider;
      }
      /* Task 7: API-Keys liegen zusaetzlich im expliziten Key
         sniperWeatherKeys (Unterkey visualcrossing). Altbestand aus
         WPROV_KEY.keys bleibt kompatibel und wird nie geloescht. */
      var rk = localStorage.getItem(WKEYS_KEY);
      if (rk) {
        var k = JSON.parse(rk);
        if (k && typeof k === 'object') {
          for (var kk in k) if (typeof k[kk] === 'string' && k[kk].trim()) state.weatherKeys[kk] = k[kk].trim();
        }
      }
    } catch (e) {}
  }
  function saveWeatherPrefs() {
    try { localStorage.setItem(WPROV_KEY, JSON.stringify({ provider: state.weatherProvider })); } catch (e) {}
    try { localStorage.setItem(WKEYS_KEY, JSON.stringify(state.weatherKeys || {})); } catch (e) {}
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

  /* --------------------------------------------------------------------------
   * Batch 3, Task 2: Viewport-Simulation. Persistenz unter dem expliziten Key
   * sniperViewportMode (kein Envelope). Der Wechsel ist instant: Es wird nur
   * eine CSS-Klasse am Root-Container gesetzt — kein Re-Render der App.
   * ------------------------------------------------------------------------*/
  var VIEWPORT_KEY = 'sniperViewportMode';
  var VIEWPORT_WIDTHS = { auto: null, desktop: 1920, tablet: 768, mobile: 375 };
  function loadViewportMode() {
    try {
      var v = localStorage.getItem(VIEWPORT_KEY);
      if (v && Object.prototype.hasOwnProperty.call(VIEWPORT_WIDTHS, v)) state.viewportMode = v;
      else state.viewportMode = 'auto';
    } catch (e) { state.viewportMode = 'auto'; }
  }
  function applyViewportMode() {
    if (!root) return;
    var w = VIEWPORT_WIDTHS[state.viewportMode];
    root.classList.toggle('vp-fixed', !!w);
    if (w) root.style.setProperty('--vp-width', w + 'px');
    else root.style.removeProperty('--vp-width');
  }
  function saveViewportMode() {
    try { localStorage.setItem(VIEWPORT_KEY, state.viewportMode); } catch (e) {}
    applyViewportMode(); /* instant: nur Klassen-Toggle, kein Re-Render */
  }

  /* --------------------------------------------------------------------------
   * Task 1: DB-Robustheit. Die ausgelagerte ammo-db-long.js kann Syntaxfehler
   * enthalten (z. B. "distance s" statt "distances", Keys/Werte mit
   * Trailling-Spaces, unescapte Quotes). Ein SyntaxError im <script>-Tag
   * koennte die App komplett ausbremsen — deshalb:
   *   1. textuellen Repair (Keys normalisieren),
   *   2. Sandbox-Ausfuehrung in try/catch (kein Absturz, kein Console-Error),
   *   3. Trimmen aller Keys und String-Werte,
   *   4. BC-Fallback-Engine beim Laden (schatzt bcG1 aus ref.v, nur intern).
   * Die Basis-DB-Dateien selbst werden NIE veraendert.
   * ------------------------------------------------------------------------*/
  function dbRepairSource(srcText) {
    var out = String(srcText);
    /* 1. Schluessel mit Trailling-/Lead-Spaces trimmen ('name  ': -> 'name':).
       Das Lookahead verhindert, dass Strings mit ": im Inhalt getroffen werden. */
    out = out.replace(/(['"])((?:\\.|(?!\1)[^\\])*)[ \t]+\1(\s*:)/g, '$1$2$1$3');
    out = out.replace(/(['"])[ \t]+((?:\\.|(?!\1)[^\\])*)\1(\s*:)/g, '$1$2$1$3');
    /* 2. Ungueltige Keys wie "distance s" / "dstance s" -> "distances". */
    out = out.replace(/(['"])\s*distance\s+s\s*\1\s*:/gi, "'distances':");
    out = out.replace(/(['"])\s*d(?:i)?stance\s+s\s*\1\s*:/gi, "'distances':");
    /* 3. sourceUrl-Werte: Leerzeichen in der URL URL-codieren (%20). */
    out = out.replace(/(sourceUrl\s*:\s*")([^"\r\n]*)(")/g, function (m0, a, url, b) {
      return a + url.replace(/[ \t]+/g, '%20') + b;
    });
    return out;
  }

  /* Fallback-Engine: G1-Drag-Fit aus dem Geschwindigkeitsverlauf ref.v.
     Validiert wie im Python-Skript (Qwen_python_20261125_*.py): numerische
     Integration der Punktmasse-Bewegungsgleichung mit der G1-Cd(Mach)-Tabelle
     von ballistics.js, Skala-Klemmung auf [0.05, 1.2], Mittelwert ueber alle
     Referenzpunkte mit >= 50 m Flugstrecke. */
  var BC_SECTIONAL_SI = 703.0695896;               /* lb/in^2 -> kg/m^2 */
  var DRAG_K_G1 = Math.PI / (8 * BC_SECTIONAL_SI); /* a = K * rho * v^2 * Cd / BC */
  var G1_CD_TABLE = [[0.30, 0.2214], [0.50, 0.2032], [0.70, 0.2016], [0.80, 0.2122],
                     [0.90, 0.2417], [1.00, 0.3136], [1.10, 0.4448], [1.20, 0.5677],
                     [1.40, 0.6546], [1.60, 0.6640], [1.80, 0.6537], [2.00, 0.6372],
                     [2.50, 0.5887], [3.00, 0.5436], [4.00, 0.4707], [5.00, 0.4168]];
  function g1Cd(mach) {
    if (!isFinite(mach) || mach <= 0.3) return 0.2214;
    if (mach >= 5) return 0.4168;
    for (var i = 1; i < G1_CD_TABLE.length; i++) {
      if (mach <= G1_CD_TABLE[i][0]) {
        var a = G1_CD_TABLE[i - 1], b = G1_CD_TABLE[i];
        return a[1] + (b[1] - a[1]) * (mach - a[0]) / (b[0] - a[0]);
      }
    }
    return 0.4168;
  }
  /* Simuliert den rein axialen Geschwindigkeitsabbau bis distM (dt = 0.01 s). */
  function g1SpeedAt(bc, v0, massKg, rho, soundMs, distM) {
    var dt = 0.01, x = 0, v = v0, guard = 0, maxSteps = Math.ceil((distM / Math.max(v0, 1)) / dt) + 50;
    while (x < distM && v > 30 && guard++ < maxSteps) {
      var cd = g1Cd(v / soundMs);
      var a = DRAG_K_G1 * rho * v * v * cd / bc;
      v -= a * dt;
      x += v * dt;
    }
    return v;
  }
  /* Schaetzt den G1-BC aus {(d_i, v_i)}; null wenn zu wenig Daten. */
  function estimateBcFromRef(v0, massGr, dists, vs) {
    if (v0 == null || massGr == null || !isFinite(v0) || !isFinite(massGr) || v0 < 30) return null;
    var pts = [];
    for (var i = 0; i < dists.length; i++) {
      var d = +dists[i], v = vs ? num(vs[i]) : null;
      if (isFinite(d) && d >= 50 && isFinite(v) && v > 30 && v < v0) pts.push({ d: d, v: v });
    }
    if (pts.length < 1) return null;
    var massKg = massGr * 0.00006479891;
    var rho = 1.225, soundMs = 340.294; /* ISA-Standards: geschaetzte Groessenordnung */
    var lo = 0.05, hi = 1.2, mid, k, j;
    var err = function (bc) {
      var e = 0;
      for (var p = 0; p < pts.length; p++) {
        var sim = g1SpeedAt(bc, v0, massKg, rho, soundMs, pts[p].d);
        e += Math.pow(sim - pts[p].v, 2);
      }
      return e;
    };
    /* Goldener-Schnitt-artige Bisektion auf der Fehlerkurve (monoton in BC). */
    for (k = 0; k < 28; k++) {
      mid = (lo + hi) / 2;
      var f1 = err(mid), f2 = err(mid + 1e-4);
      if (f2 > f1) hi = mid; else lo = mid;
    }
    var bc = (lo + hi) / 2;
    /* Plausibilitaetsfenster: unter 0.08 oder ueber 1.0 verwerfen. */
    if (!isFinite(bc) || bc < 0.08 || bc > 1.0) return null;
    return Math.round(bc * 1000) / 1000;
  }

  /* Oeffentliche Engine-API (Task 5): schaetzt den G1-BC direkt aus dem
     V0–V300-Geschwindigkeitsverlauf. Signature gemaess Arbeitsanweisung:
     estimateBcFromVelocity(v0, velocities, distances [, weightGr]).
     Fehlendes Gewicht: Standardgewicht des Kalibers (CALIBER_META_*), sonst
     150 gr als neutraler Mittelwert. Rueckgabe: Zahl oder null. */
  function estimateBcFromVelocity(v0, velocities, distances, weightGr) {
    var w = num(weightGr);
    if (w == null) {
      var mLong = (window.CALIBER_META_LONG || {})[state.sel && state.sel.long && state.sel.long.caliber];
      var mShort = (window.CALIBER_META_SHORT || {})[state.sel && state.sel.short && state.sel.short.caliber];
      var m = mLong || mShort;
      w = m && m.standardWeight != null ? +m.standardWeight : 150;
    }
    return estimateBcFromRef(num(v0), w, distances || [], velocities || []);
  }
  window.estimateBcFromVelocity = estimateBcFromVelocity;
  /* Wendet die Fallback-Engine auf die geladene DB an (einmalig beim Boot). */
  function applyBcFallbackToDatabases() {
    ['long', 'short'].forEach(function (type) {
      var db = type === 'long' ? window.AMMO_DB_LONG : window.AMMO_DB_SHORT;
      if (!db || typeof db !== 'object') return;
      var meta = type === 'long' ? window.AMMO_META_LONG : window.AMMO_META_SHORT;
      Object.keys(db).forEach(function (caliber) {
        var list = db[caliber];
        if (!Array.isArray(list)) return;
        var m = (meta || {})[caliber] || {};
        var weight = m.weight != null ? m.weight : (m.standardWeight != null ? m.standardWeight : null);
        list.forEach(function (e) {
          if (!e || typeof e !== 'object') return;
          /* Task 5: zusaetzlich zur DB-Variablen "bcG1" (Referenzwert der
             Fabrikdaten) den intern aus ref.v geschaetzten BC ablegen.
             Die UI zeigt weiterhin "--" fuer bcG1 === null; der Schaetzung-
             wert wird nur in calcFor()/fastCalcAt() intern benutzt. */
          var hasV = Array.isArray(e.ref && e.ref.distances) && e.ref.v && e.ref.v.length;
          if (e.bcEstimated == null && hasV) {
            var w0 = e.g != null ? e.g : weight;
            var est0 = estimateBcFromRef(num(e.v0), num(w0), e.ref.distances, e.ref.v);
            if (est0 !== null) e.bcEstimated = est0;
          }
          if (e.bcG1 == null && e.generic !== true && hasV) {
            var w = e.g != null ? e.g : weight;
            var est = e.bcEstimated != null ? e.bcEstimated
              : estimateBcFromRef(num(e.v0), num(w), e.ref.distances, e.ref.v);
            if (est !== null) { state.dbIssues.push(type + '/' + caliber + '/' + (e.n || '?') + ': BC geschaetzt ' + est); }
          }
        });
      });
    });
  }

  /* Rekursives Trimmen aller Keys und String-Werte (neutralisiert
     Trailling-Space-Probleme wie 'name  ' oder 'distances '). */
  function deepTrimDb(obj, depth) {
    if (depth > 8 || obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length; i++) obj[i] = deepTrimDb(obj[i], depth + 1);
      return obj;
    }
    var keys = Object.keys(obj);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      var cleanKey = String(key).trim();
      /* "distance s"-Artefakt auch nach dem Parsen sicher ersetzen. */
      if (/^d(?:i)?stance\s+s$/i.test(cleanKey)) cleanKey = 'distances';
      var val = obj[key];
      if (key !== cleanKey) { delete obj[key]; }
      obj[cleanKey] = (typeof val === 'string') ? val.trim() : deepTrimDb(val, depth + 1);
    }
    return obj;
  }

  /* Laedt den Quelltext einer DB-Datei robust: Repair -> Sandbox -> Trim.
     Rueckgabe: true wenn Fenster-Variablen gesetzt wurden (auch teilweise). */
  function loadDatabaseRobust(url, varNames) {
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
      .then(function (text) {
        var repaired = dbRepairSource(text);
        try {
          new Function(repaired)();
        } catch (err) {
          /* Kritischer Blocker-Fall (Task 1): kaputter DB-Quelltext darf die
             App nie zum Absturz bringen. Bei SyntaxError bleibt die aus dem
             <script>-Tag evtl. vorhandene (oder gar keine) Fenster-Version
             stehen; der Boot zeigt den Toast "Munitionsdaten beschadigt,
             nutze Platzhalter" und die Fallback-Engine uebernimmt die BCs.
             Console-Warn statt uncaught error — kein Error-Spam. */
          if (err instanceof SyntaxError) {
            state.dbSyntaxError = true;
            console.warn('[DB] SyntaxError in ' + url + ': ' + err.message +
              ' — Platzhalter-/Fallback-Pfad aktiv (App laeuft weiter).');
          } else {
            /* Laufzeitfehler im DB-Skript ebenfalls abfangen: als Schaden
               werten, aber nicht als harten Fehler durchreichen. */
            state.dbSyntaxError = true;
            console.warn('[DB] Ausführungsfehler in ' + url + ': ' + (err && err.message || err));
          }
        }
        varNames.forEach(function (vn) {
          if (window[vn] && typeof window[vn] === 'object') deepTrimDb(window[vn], 0);
        });
        return true;
      });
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
      /* Vergleich: alte Envelope-Form (ein Objekt) -> Slot 0, neue Form Array. */
      if (Array.isArray(d.cmp)) {
        state.cmp = [d.cmp[0] || null, d.cmp[1] || null, d.cmp[2] || null];
        if (!state.cmp[0]) state.cmp[0] = { type: 'long', caliber: null, name: null };
      } else if (d.cmp && typeof d.cmp === 'object') {
        state.cmp[0] = Object.assign({ type: 'long', caliber: null, name: null }, d.cmp);
      }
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
    loadFastRange();
    /* Task 5/Batch 4: persistierte "Fabrikdaten nutzen"-Schalter laden, damit
       factoryBcOn() schon beim ersten Render den gespeicherten Wert sieht. */
    loadFactoryBc();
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
    /* Task 1/5: bcG1 === null -> intern aus dem V-Verlauf geschaetzter BC
       (bcEstimated). Die UI zeigt weiterhin "--"; nur die Rechnung nutzt den
       Schaetzwert, damit die App mit der kaputten DB berechenbar bleibt. */
    var effBc = e.bcG1 != null ? e.bcG1 : (e.bcEstimated != null ? e.bcEstimated : null);
    /* Task 5: "Fabrikdaten nutzen" — aus ist immer der geschaetzte BC gefragt,
       falls einer existiert; an ist der Herstellerwert (Default). */
    if (!factoryBcOn(sel.type, sel.caliber, e.n) && e.bcEstimated != null) effBc = e.bcEstimated;
    var refOnly = e.generic === true || effBc == null;
    var out = { sel: sel, refOnly: refOnly, noV0: e.v0 == null, result: null, baseline: null, g7Fallback: false };
    if (refOnly || e.v0 == null) return out;
    var model = state.shot.dragModel;
    var bc = effBc;
    if (model === 'G7') {
      if (e.bcG7 != null) bc = e.bcG7;
      else { model = 'G1'; out.g7Fallback = true; }
    }
    var maxRange = sel.type === 'short' ? 100 : (state.shot.extended ? 1000 : 300);
    var baseArgs = {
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
    };
    out.result = B.computeTrajectory(baseArgs);
    /* Task 6: Basislauf OHNE Coriolis als Referenz fuer Delta-Spalte und
       Chart-Overlay. Nur bei aktivem Effekt noetig — sonst kein Doppellauf. */
    if (state.env.enableCoriolis && num(state.env.latitudeDeg) !== null) {
      var noCor = Object.assign({}, baseArgs, { enableCoriolis: false });
      try { out.baseline = B.computeTrajectory(noCor); } catch (err) { out.baseline = null; }
    }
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
    /* Task 1/5: interne BC-Fallback-Kette wie in calcFor (UI zeigt "--"). */
    var effBc = e.bcG1 != null ? e.bcG1 : (e.bcEstimated != null ? e.bcEstimated : null);
    if (!factoryBcOn(sel.type, sel.caliber, e.n) && e.bcEstimated != null) effBc = e.bcEstimated;
    if (e.generic === true || effBc == null || e.v0 == null) return null;
    var meta = (metaOf(sel.type) || {})[sel.caliber] || {};
    var profile = activeProfile();
    var model = state.shot.dragModel;
    var bc = effBc;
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
    /* Task 6: Coriolis-Basislauf (ohne Effekt) als Delta-Referenz. */
    var corOn = state.env.enableCoriolis && calcOut.baseline && calcOut.baseline.samples;
    var baseSamples = {};
    if (corOn) calcOut.baseline.samples.forEach(function (s) { baseSamples[s.dM] = s; });
    grid.forEach(function (d) {
      var s = samples[d] || null;
      var r = refs[d] || { v: null, e: null };
      var dropRef = drops[d] != null ? drops[d] : null;
      if (res && !calcOut.refOnly && !calcOut.noV0) {
        var b = corOn ? (baseSamples[d] || null) : null;
        var dDrop = s && b && s.dropCm != null && b.dropCm != null ? s.dropCm - b.dropCm : null;
        var dDrift = s && b && s.totalDriftCm != null && b.totalDriftCm != null ? s.totalDriftCm - b.totalDriftCm : null;
        var cellCls = 'num' + (corOn ? ' cor-cell' : '');
        var tipDrop = corOn && dDrop !== null ? ' title="' + esc(t('drop')) + ': +' + fmt(dDrop, 1) + ' cm Coriolis-Abweichung"' : '';
        var tipDrift = corOn && dDrift !== null ? ' title="' + esc(t('drift')) + ': ' + (dDrift >= 0 ? '+' : '') + fmt(dDrift, 1) + ' cm Coriolis-Abweichung"' : '';
        calcRows += '<tr><td class="num">' + dispDist(d) + '</td>' +
          '<td class="num">' + dispVel(s ? s.vMs : null) + diffBadge(s ? s.vMs : null, r.v) + '</td>' +
          '<td class="num">' + dispEn(s ? s.energyJ : null) + diffBadge(s ? s.energyJ : null, r.e) + '</td>' +
          '<td class="' + cellCls + '" data-cor-delta="' + (dDrop === null ? '' : (dDrop >= 0 ? '+' : '−') + fmt(Math.abs(dDrop), 1)) + '"' + tipDrop + '>' + dispLen(s ? s.dropCm : null) + '</td>' +
          '<td class="num">' + fmt(s ? s.tofS : null, 3) + '</td>' +
          '<td class="' + cellCls + '" data-cor-delta="' + (dDrift === null ? '' : (dDrift >= 0 ? '+' : '−') + fmt(Math.abs(dDrift), 1)) + '"' + tipDrift + '>' + dispLen(s ? s.totalDriftCm : null) + '</td>' +
          (corOn ? '<td class="num delta-col cor-delta">' +
            (dDrop === null && dDrift === null ? '–'
              : '<span class="sub">Δ↓</span>' + (dDrop === null ? '–' : (dDrop >= 0 ? '+' : '') + dispLen(dDrop, 1)) +
                '<span class="sub">Δ→</span>' + (dDrift === null ? '–' : (dDrift >= 0 ? '+' : '') + dispLen(dDrift, 1))) +
            '</td>' : '') +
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
        (corOn ? '<th class="delta-col cor-delta">' + esc(t('coriolisDelta')) + '</th>' : '') +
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
    var on = sel ? factoryBcOn(type, sel.caliber, sel.entry ? sel.entry.n : null) : DEFAULT_FACTORY_BC;
    box.innerHTML =
      '<label class="field"><span class="field-label">' + esc(t('caliber')) + '</span>' +
      selectHtml('ammo.caliber', cals.map(function (c) { return { value: c, label: c }; }), sel ? sel.caliber : '') + '</label>' +
      '<label class="field"><span class="field-label">' + esc(t('loading')) + '</span>' +
      selectHtml('ammo.loading', loadings.map(function (l, i) {
        var label = l.entry.n + (l.entry.generic === true ? ' · ' + t('genericBadge') : '') + (l.overridden ? ' · ' + t('overrideActive') : '') +
          bcDeviationBadgeHtml(l.entry);
        return { value: i, label: label };
      }), sel ? sel.index : 0) + '</label>' +
      /* Task 3 (Batch 4): "Hersteller-BC nutzen"-Schalter unterhalb der
         Dropdowns. State pro Kaliber in sniperAmmoOverrides persistiert;
         Aenderung loest sofortige Neuberechnung aus (onChange ammo.factoryBc). */
      '<div class="ammo-toggle-row">' +
        '<span class="ammo-toggle-hint">' + esc(t('useFactoryBcHint')) + '</span>' +
        '<span class="field-label">' + esc(t('useFactoryBc')) + '</span>' +
        '<span class="switch"><input type="checkbox" data-field="ammo.factoryBc"' + (on ? ' checked' : '') + ' aria-label="' + esc(t('useFactoryBc')) + '"><span class="slider"></span></span>' +
      '</div>';
  }

  function renderCompareSelects() {
    var box = document.getElementById('compare-selects');
    if (!box || !state.dbOk) return;
    if (!state.compareOn) { box.innerHTML = ''; return; }
    var html = '';
    /* Bis zu 3 Vergleichsslots: Slot 0 = klassische Patrone B, Slots 1-2 leer
       startbar ueber "Weitere Patrone vergleichen". */
    for (var slot = 0; slot < 3; slot++) {
      var c = state.cmp[slot];
      if (!c && slot > 0) {
        html += '<div class="compare-box compare-add"><span class="field-label">' + esc(t('compareWith')) + ' ' + String.fromCharCode(66 + slot) + '</span>' +
          '<button class="btn btn-small" data-action="cmp-add" data-slot="' + slot + '">＋ ' + esc(t('cmpAddCartridge')) + '</button></div>';
        continue;
      }
      if (!c) c = state.cmp[slot] = { type: state.weaponType, caliber: null, name: null };
      var sel = resolveSelection(c.type, c);
      var cals = calibersOf(c.type);
      html += '<div class="compare-box"><span class="field-label">' + esc(t('compareWith')) + ' ' + String.fromCharCode(66 + slot) +
        (slot > 0 ? ' <button class="btn btn-ghost btn-small" data-action="cmp-remove" data-slot="' + slot + '">' + esc(t('cmpRemove')) + '</button>' : '') + '</span>' +
        selectHtml('cmp' + slot + '.type', [{ value: 'long', label: t('tabLong') }, { value: 'short', label: t('tabShort') }], c.type) +
        selectHtml('cmp' + slot + '.caliber', cals.map(function (cc) { return { value: cc, label: cc }; }), sel ? sel.caliber : '') +
        selectHtml('cmp' + slot + '.loading', (sel ? sel.list : []).map(function (l, i) {
          return { value: i, label: l.entry.n + (l.entry.generic === true ? ' · ' + t('genericBadge') : '') };
        }), sel ? sel.index : 0) + '</div>';
    }
    box.innerHTML = html;
  }

  /* Kompakte Vergleichskarte: nur Kennwerte statt voller Tabellen —
     gemacht fuer das .results-grid.compare mit bis zu 4 Karten nebeneinander. */
  function compactCard(calcOut, label) {
    if (!calcOut) return '';
    var sel = calcOut.sel, e = sel.entry, res = calcOut.result;
    var badges = '';
    if (e.generic === true) badges += '<span class="badge badge-generic">' + esc(t('genericBadge')) + '</span>';
    if (res && res.samples && res.samples.length) {
      var last = res.samples[res.samples.length - 1];
      badges += '<span class="badge badge-accent">' + dispDist(last.dM) + ' ' + distUnit() + '</span>';
    }
    var rows = '';
    function crow(lab, val) {
      rows += '<div class="cmp-row"><span class="cmp-k">' + esc(lab) + '</span><span class="cmp-v">' + val + '</span></div>';
    }
    crow(t('cmpV0'), dispVel(e.v0) + ' ' + velUnit());
    crow('BC G1', fmt(e.bcG1 != null ? e.bcG1 : (res ? res.bcUsed : null), 3));
    crow(t('weight'), fmt(e.g, 0) + ' gr');
    if (res && res.samples && res.samples.length) {
      var byD = {};
      res.samples.forEach(function (s) { byD[s.dM] = s; });
      [100, 200, 300].forEach(function (d) {
        var s = byD[d];
        if (!s) return;
        crow(d + ' m · ' + t('drop'), dispLen(s.dropCm, 1) + ' ' + lenUnit());
        crow(d + ' m · ' + t('windSpeed'), dispLen(s.totalDriftCm, 1) + ' ' + lenUnit());
      });
      crow(t('energy') + ' @ ' + (isImp() ? '500 yd' : '500 m'),
        dispEn((byD[isImp() ? 457 : 500] || {}).energyJ != null ? byD[isImp() ? 457 : 500].energyJ : (res.samples[res.samples.length - 1] || {}).energyJ, 0) + ' ' + enUnit());
    } else {
      crow(t('computedTable'), '–');
    }
    return '<article class="card result-card cmp-card">' +
      '<header class="result-head"><div><span class="result-label">' + esc(label) + '</span>' +
      '<h3>' + esc(sel.caliber) + ' · ' + esc(e.n) + '</h3><div class="badges">' + badges + '</div></div></header>' +
      (calcOut.refOnly || calcOut.noV0 ? '<div class="notice notice-info">' + esc(t('cmpNoCalc')) + '</div>' : '') +
      '<div class="cmp-rows">' + rows + '</div></article>';
  }

  function renderResults() {
    var box = document.getElementById('results');
    if (!box) return;
    if (!state.dbOk) { box.innerHTML = ''; return; }
    var selA = resolveSelection(state.weaponType, state.sel[state.weaponType]);
    if (!state.compareOn) {
      box.innerHTML = '<div class="results-grid">' + resultCard(calcFor(selA), 'A') + '</div>';
      return;
    }
    /* Vergleich: Hauptpatrone A + bis zu 3 Zusatzpatronen als Kompaktkarten
       in einem auto-fit-Grid (.compare statt .two). */
    var html = resultCard(calcFor(selA), 'A');
    for (var slot = 0; slot < 3; slot++) {
      var c = state.cmp[slot];
      if (!c) continue;
      var selX = resolveSelection(c.type, c);
      if (!selX) continue;
      html += compactCard(calcFor(selX), String.fromCharCode(66 + slot));
    }
    box.innerHTML = '<div class="results-grid compare">' + html + '</div>';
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
        '<label class="field"><span class="field-label">' + esc(t('viewportSim')) + '</span>' +
          selectHtml('set.viewport', [
            { value: 'auto', label: t('vpAuto') },
            { value: 'desktop', label: t('vpDesktop') },
            { value: 'tablet', label: t('vpTablet') },
            { value: 'mobile', label: t('vpMobile') }
          ], state.viewportMode) + '</label>' +
        '</div>' +
        (state.viewportMode !== 'auto' ? '<p class="hint">' + esc(t('vpFixedHint')) + '</p>' : '') +
        '</div>' +
      /* Bluetooth-Sensorik (ux-bluetooth.js): Karte nur, wenn Web Bluetooth
         verfuegbar ist; das Modul fuellt #bt-settings per Event bestueckt. */
      (typeof navigator !== 'undefined' && navigator.bluetooth
        ? '<div class="card" id="bt-settings"><h3>\u{1F4E1} ' + esc(t('btSection')) + '</h3><p class="hint">…</p></div>'
        : '') +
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
    if (provider === 'met-no') {
      /* MET Norway: kein API-Key noetig, nur User-Agent empfohlen. */
      return 'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=' +
        encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon);
    }
    if (provider === 'nws') {
      /* US National Weather Service (kostenlos, Punktauflösung). */
      return 'https://api.weather.gov/points/' + lat + ',' + lon;
    }
    if (provider === 'brightsky') {
      /* Bright Sky (DWD, nur Deutschland). */
      return 'https://brightsky.dev/v1/measurements/nowcast-temperature?lat=' +
        encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon);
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
    } else if (provider === 'met-no') {
      /* Met-No compact: naechster Zeitstrahl mit instant details. */
      var ts = j && j.properties && Array.isArray(j.properties.timeseries) ? j.properties.timeseries[0] : null;
      var d = ts && ts.data && ts.data.instant ? ts.data.instant.details : null;
      if (!d) return null;
      w = { tempC: num(d.air_temperature),
            pressureHpa: num(d.air_pressure_at_sea_level != null ? d.air_pressure_at_sea_level : d.surface_air_pressure),
            humidityPct: num(d.relative_humidity), windSpeedMs: num(d.wind_speed), windDirDeg: num(d.wind_from_direction) };
    } else if (provider === 'nws') {
      /* NWS points-Antwort enthaelt nur die Forecast-URL — kein direkter Wert. */
      return null;
    } else if (provider === 'brightsky') {
      /* Bright Sky nowcast-temperature: value in Kelvin. */
      if (!j || !Array.isArray(j.measurements) || !j.measurements.length) return null;
      var kelvin = num(j.measurements[0].value);
      w = { tempC: kelvin !== null ? kelvin - 273.15 : null, pressureHpa: null, humidityPct: null,
            windSpeedMs: null, windDirDeg: null };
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

  function fetchWeatherFrom(provider, lat, lon) {
    var key = state.weatherKeys[provider] || '';
    if (provider !== 'open-meteo' && providerNeedsKey(provider) && !key) {
      return Promise.reject(new Error('needs-key'));
    }
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 5000) : null;
    return fetch(weatherUrlFor(provider, lat, lon, key), { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) { var he = new Error('http'); he.status = r.status; throw he; }
        return r.json();
      })
      .then(function (j) {
        if (timer) clearTimeout(timer);
        var w = normalizeWeather(provider, j);
        if (!w) throw new Error('data');
        w.provider = provider;
        return w;
      }, function (e) { if (timer) clearTimeout(timer); throw e; });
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

  /* 10-Minuten-Wettercache (window._weatherCache): Schuetzt vor redundanten
     API-Aufrufen und macht den Abruf auch bei langsamem Netz spurbar schnell.
     Key ist auf 2 Nachkommastellen gerundete Koordinate + Provider. */
  var WEATHER_CACHE_MS = 10 * 60 * 1000;
  function weatherCacheGet(lat, lon) {
    try {
      var c = window._weatherCache;
      if (!c || typeof c !== 'object') return null;
      var key = Math.round(lat * 100) / 100 + ',' + Math.round(lon * 100) / 100;
      var hit = c[key];
      if (hit && hit.w && (Date.now() - hit.ts) < WEATHER_CACHE_MS) return hit;
      if (hit) delete c[key];
      return null;
    } catch (e) { return null; }
  }
  function weatherCacheSet(lat, lon, w) {
    try {
      if (!window._weatherCache || typeof window._weatherCache !== 'object') window._weatherCache = {};
      var key = Math.round(lat * 100) / 100 + ',' + Math.round(lon * 100) / 100;
      window._weatherCache[key] = { ts: Date.now(), w: w };
    } catch (e) { /* Speicher voll / kein Fenster: Cache ist optional */ }
  }

  /* Fallback-Kette: gewaehlter Provider -> Open-Meteo -> Met-No -> NWS -> Brightsky.
     Jeder Sprung mit 5s-Timeout (in fetchWeatherFrom); regionale Dienste werden
     nur fuer passende Koordinaten probiert. */
  function weatherChainFor(provider, lat, lon) {
    var chain = [];
    function push(id) {
      if (!id || chain.indexOf(id) !== -1) return;
      if (providerNeedsKey(id) && !(state.weatherKeys[id] || '')) return;
      if ((id === 'nws' || id === 'brightsky') && !providerApplicable(id, lat, lon)) return;
      chain.push(id);
    }
    push(provider);
    push('open-meteo');
    push('met-no');
    push('nws');
    push('brightsky');
    return chain;
  }

  function fetchWeather() {
    var lat = num(state.env.latitudeDeg);
    var lon = num(state.gpsLon);
    if (lat === null || lon === null) { toast(t('gpsError')); return; }
    /* Cache zuerst: frische Daten (< 10 min) ohne Netzschlag uebernehmen. */
    var cached = weatherCacheGet(lat, lon);
    if (cached) {
      applyWeather(cached.w, lat, lon);
      toast(t('weatherCacheHit').replace('%1', String(Math.max(1, Math.round((Date.now() - cached.ts) / 60000)))));
      return;
    }
    var provider = state.weatherProvider || 'open-meteo';
    var chain = weatherChainFor(provider, lat, lon);
    if (!chain.length) { toast(t('weatherError')); return; }
    var idx = 0;
    function attempt(startedTs) {
      if (idx >= chain.length) { toast(t('weatherError')); return; }
      var p = chain[idx++];
      fetchWeatherFrom(p, lat, lon).then(function (w) {
        weatherCacheSet(lat, lon, w);
        applyWeather(w, lat, lon);
        if (p !== provider && startedTs !== undefined) {
          toast(t('weatherFallback').replace('%1', providerLabel(provider)).replace('%2', providerLabel(p)));
        } else {
          toast(t('weatherLoaded'));
        }
      }, function (err) {
        /* Batch 4 Task 5: kein toter Fehler — jede Stufe der Fallback-Kette
           wird mit Provider, Ursache und HTTP-Status (falls vorhanden)
           sichtbar protokolliert. */
        var msg = err && err.message ? err.message : String(err);
        console.warn('[Weather] ' + p + ' failed:', msg,
          err && err.status ? err.status : (msg === 'http' || msg === 'data' ? 'response-invalid' : 'no-response'));
        attempt(startedTs === undefined ? Date.now() : startedTs);
      });
    }
    attempt(undefined);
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
      case 'cmp-add': {
        var addSlot = +el.getAttribute('data-slot');
        if (addSlot >= 1 && addSlot <= 2 && !state.cmp[addSlot]) {
          state.cmp[addSlot] = { type: state.weaponType, caliber: null, name: null };
          persistSettings(); renderCompareSelects(); renderResults();
        }
        break;
      }
      case 'cmp-remove': {
        var rmSlot = +el.getAttribute('data-slot');
        if (rmSlot >= 1 && rmSlot <= 2) {
          state.cmp[rmSlot] = null;
          persistSettings(); renderCompareSelects(); renderResults();
        }
        break;
      }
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
      /* Batch 4 Task 3: "Hersteller-BC nutzen" pro Kaliber — speichern,
         Dropdown-Badge und Ergebnisse sofort neu berechnen. */
      case 'ammo.factoryBc': {
        var fsel = resolveSelection(state.weaponType, state.sel[state.weaponType]);
        if (fsel) setFactoryBc(state.weaponType, fsel.caliber, fsel.entry ? fsel.entry.n : null, !!value);
        else setFactoryBc(state.weaponType, state.sel[state.weaponType].caliber || '', null, !!value);
        persistSettings(); renderAmmoSelects(); renderResults(); renderFastResults(); break;
      }
      case 'compareOn':
        state.compareOn = !!value; persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp0.type':
        state.cmp[0].type = value; state.cmp[0].caliber = null; state.cmp[0].name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp0.caliber':
        state.cmp[0].caliber = value; state.cmp[0].name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp0.loading': {
        var cs = resolveSelection(state.cmp[0].type, state.cmp[0]);
        if (cs && cs.list[+value]) state.cmp[0].name = cs.list[+value].entry.n;
        persistSettings(); renderResults(); break;
      }
      case 'cmp1.type':
        state.cmp[1].type = value; state.cmp[1].caliber = null; state.cmp[1].name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp1.caliber':
        state.cmp[1].caliber = value; state.cmp[1].name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp1.loading': {
        var cs1 = resolveSelection(state.cmp[1].type, state.cmp[1]);
        if (cs1 && cs1.list[+value]) state.cmp[1].name = cs1.list[+value].entry.n;
        persistSettings(); renderResults(); break;
      }
      case 'cmp2.type':
        state.cmp[2].type = value; state.cmp[2].caliber = null; state.cmp[2].name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp2.caliber':
        state.cmp[2].caliber = value; state.cmp[2].name = null;
        persistSettings(); renderCompareSelects(); renderResults(); break;
      case 'cmp2.loading': {
        var cs2 = resolveSelection(state.cmp[2].type, state.cmp[2]);
        if (cs2 && cs2.list[+value]) state.cmp[2].name = cs2.list[+value].entry.n;
        persistSettings(); renderResults(); break;
      }
      case 'set.viewport':
        state.viewportMode = value; saveViewportMode(); /* instant, kein Re-Render */ break;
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
  /* Bootet die App, nachdem die Munitions-DBs robust (neu) geladen wurden.
     Wird sowohl im Erfolgs- als auch im Fehlerpfad von loadDatabaseRobust
     aufgerufen — bei Fehlern zeigt validateDatabases()/buildShell() die
     DB-Fehlerkarte und ein Toast dokumentiert das Problem. */
  function bootAfterDbLoad() {
    validateDatabases();
    applyBcFallbackToDatabases(); /* BC-Fallback: fehlende BC aus Referenzkurve schaetzen */
    loadViewportMode();            /* Viewport-Simulation: Persistenz laden ... */
    buildShell();
    applyViewportMode();           /* ... und direkt nach dem Shell-Bau anwenden */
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

  /* Eigentlicher Boot: Engine-Prüfung, State-Recovery, danach robuste DB-
     Nachlaeufe über fetch (loadDatabaseRobust) VOR validateDatabases(). Die
     <script>-Tags in index.html bleiben als Offline-/Sicherheitsnetz erhalten
     (mit onerror-Hinweis); der Robust-Lader ueberschreibt die Fenster-Variablen
     mit reparierten, getrimmten Daten. Bei Ladefehlern bricht nichts ab: Es gibt
     einen Toast und — falls die Tags ebenfalls fehlschlugen — die DB-Fehlerkarte. */
  function boot() {
    root = document.getElementById('app');
    if (!root || !B) {
      // Ohne Engine kein Betrieb: sichtbare Fehlermeldung statt Absturz.
      if (root) root.innerHTML = '<div class="db-error" role="alert">ballistics.js nicht geladen.</div>';
      return;
    }
    restoreState();
    /* Bluetooth-Modul (ux-bluetooth.js) fuehrt einen Nachlauf aus: Es fuellt
       #bt-settings und haengt das Dashboard-Badge ein, sobald die Shell steht. */
    try { if (typeof window.UXBluetooth !== 'undefined' && window.UXBluetooth.runOnBoot) window.UXBluetooth.runOnBoot(); } catch (e) {}
    var dbJobs = [
      loadDatabaseRobust('ammo-db-long.js', ['AMMO_DB_LONG', 'CALIBER_META_LONG', 'AMMO_DB_VERSION_LONG']),
      loadDatabaseRobust('ammo-db-short.js', ['AMMO_DB_SHORT', 'CALIBER_META_SHORT', 'AMMO_DB_VERSION_SHORT'])
    ];
    Promise.all(dbJobs.map(function (p) { return p.catch(function (err) { return err; }); }))
      .then(function (results) {
        var errors = results.filter(function (r) { return r instanceof Error; });
        if (errors.length) {
          toast(t('dbLoadErrorToast').replace('%1', errors.map(function (e) { return e.message || String(e); }).join(', ')));
        } else if (state.dbSyntaxError) {
          toast(t('dbRepairedToast'));
        }
        bootAfterDbLoad();
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();