# INVENTORY — Ballistic-v2 (Phase 0, Audit only)

Stand: 2026-12-13 · Repo: `C:\Users\Boris\OneDrive\Documents\Software\Ballistic\Ballistic-v2`
HEAD: `1bf06bf Update CACHE_VERSION to sniper-v0.138` · Working Tree: `app.js` modifiziert (Fix F-00, siehe FINDINGS.md)

Stack: Vanilla JS PWA, kein Build-Tool, kein Framework. Kein Compiler/Lint im Repo konfiguriert.
Test-Befehl (einziger im Repo vorhandener Gate): `node tests/verify-physics.js`

## Funktionsflächen

| # | Bereich | Einstiegspunkt | Evidence (Datei:Zeile) | Notes |
|---|---------|----------------|------------------------|-------|
| 1 | Skript-Ladekette | `index.html` Script-Tags | index.html:94–98 | ballistics.js → ballistics-4dof.js → ammo-db-long.js → ammo-db-short.js → app.js; kein async/defer |
| 2 | App-Boot / IIFE | `boot()` | app.js:32 (IIFE), app.js:1436–1461, app.js:1463–1464 (Aufruf) | Guard gegen fehlende Engines: app.js:1439 |
| 3 | State-Persistenz | `restoreState()` / `saveEnvelope()` | app.js:280–318, 356–377 | LocalStorage, Version=3, Migration; JSON.parse in try/catch (app.js:281–289) |
| 4 | DB-Validierung | `validateDatabases()` | app.js:392–416 | Prüft 6 Globals + Struktur; Fehlerbanner app.js:837 |
| 5 | Munitions-Auswahl | `loadingsOf()` / `resolveSelection()` | app.js:423–465 | Override-Merge app.js:431–445 (siehe F-02) |
| 6 | Berechnung (Dispatch) | `calcFor()` → `B4.solve4DOF` | app.js:503–620, Aufruf app.js:572–573 | Einzige Physik-Quelle; try/catch um Engine-Aufruf |
| 7 | Physik-Engine | `window.Ballistics` | ballistics.js:658 (Export), selfTest ballistics.js:545 | Cd-Tabellen G1/G7, Konvertierung, Dichtehöhe |
| 8 | 4DOF-Engine | `window.Ballistics4DOF.solve4DOF` | ballistics-4dof.js:174, Export :512–530 | Input-Validierung :176–239; Limits MAX_TIME_S=30, MAX_STEPS=200000 |
| 9 | Ergebnis-Rendering | `renderResults()` / `resultCard()` | app.js:1479–1489, 676–826 | `window.SniperData` für UX-Module: app.js:1485 |
| 10 | Vergleichsmodus | `renderCompareSelects()` | app.js:1466–1477 | Zweite Ergebniskarte B |
| 11 | Waffenprofile | `renderProfiles()` / `saveProfile()` | app.js:1512–1531, 1070–1078 | IDs ungeprüft im HTML (siehe F-01) |
| 12 | Schusslogbuch | `renderLogbook()` / `saveLog()` | app.js:1533–1549, 1098–1105 | Seed-Einträge app.js:379–385 |
| 13 | Laborierungs-Editor | `openLoadingEditor()` / `saveOverride()` | app.js:1001–1050 | Overrides in LocalStorage |
| 14 | Export / Import | `exportData()` / `importFile()` | app.js:1203–1244 | Import-Validierung nur Typ/Existenz (siehe F-01/F-02/F-05) |
| 15 | Wetter-API | `fetchWeather()` | app.js:1139–1161 | open-meteo.com, AbortController-Timeout 10 s, catch → Toast |
| 16 | GPS | `requestGps()` | app.js:1119–1130 | try/catch + Error-Callback |
| 17 | Kompass-Sensor | `sensorSnapshot()` | app.js:1164–1201 | DeviceOrientation, Permission-Flow iOS, Intervall-Cleanup |
| 18 | Einstellungen / i18n | `renderSettings()` / `t()` | app.js:1551–1593, 46–190 | DE/EN inline (I18N-Tabelle); Selbsttest-Anzeige |
| 19 | Navigation / Modals | `showSection()` / `onClick()` | app.js:860–870, 1273–1357 | Event-Delegation auf #app; Escape schließt Modal (app.js:1448) |
| 20 | Service Worker | `sw.js` | sw.js:23 (CACHE_VERSION), :30–46 (Precache), :164–165 (Cache-first) | app.js Cache-first; Registrierung nur bei http: app.js:1458–1460 |
| 21 | UX-Module (aktiviert 2026-12-13, Freigabe „alle Laden") | ux-advanced.js / ux-windage.js / ux-reticle.js / ux-bluetooth.js | index.html:99–105 (Script-Tags), sw.js:46–49 (Precache inkl. bluetooth), app.js renderSettings/boot (#bt-settings + runOnBoot/refresh) | F-04 behoben; Smoke 25/25 inkl. Mounts; Bluetooth-Laufzeit nur auf echtem Gerät (Chrome/Edge/Opera + HTTPS) |
| 22 | Tests / Fixtures | tests/verify-physics.js, tests/test4dof-matrix.js, tests/reference-g1.js, tests/ref-calibrate.js, test-fixes.js (root), tests/test-fixes.js | tests/-Verzeichnis | Gate: verify-physics.js (36 Checks); package.json ohne test-Script |
| 23 | Munitions-DBs | window.AMMO_DB_LONG / SHORT | ammo-db-long.js:28,30,90; ammo-db-short.js | Version-Strings + CALIBER_META |
| 24 | PWA-Manifest | manifest.json | manifest.json | Icons 192/512 vorhanden |

## Bestehende TODOs/FIXMEs

Repo-weiter Grep (`TODO|FIXME|XXX`, alle Dateien): **0 Treffer.**