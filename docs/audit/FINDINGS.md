# FINDINGS — Ballistic-v2 (Phase 3, Audit only)

Stand: 2026-12-13 · Klassifikation: S1 = Crash/Data Loss/Security · S2 = Broken Core Flow · S3 = Cosmetic/Minor UX · S4 = Nitpick/Out-of-scope.
**Status-Legende:** `behoben (vor Prozessvorlage)` = auf explizite Nutzeranweisung „repariere die app.js" hin bereits vor Eintreffen der Zwei-Stufen-Vorlage umgesetzt und verifiziert. `gelistet` = Fix nur nach „FIX-PASS FREIGEGEBEN".

| ID | Severity | Befund | Status | Evidence | Fix-Vorschlag (minimal) |
|----|----------|--------|--------|----------|-------------------------|
| F-00 | S2 | IIFE zu früh geschlossen (`})();` Zeile 1463 alt); 7 Render-Funktionen außerhalb der Closure → `ReferenceError: state is not defined` beim Boot → App bleibt im Splash („die app läuft nicht") | **behoben (vor Prozessvorlage)** — git diff app.js: `})();` ans Dateiende (neu :1594), 1 Formatierungszeile (:984–986). Verifiziert: node --check OK, verify-physics 36/36, jsdom-Smoke 18/18 | app.js:1463 (alt) / 1594 (neu); git diff | bereits umgesetzt; Revert auf Anfrage möglich |
| F-01 | S1 | XSS/Attribut-Injection über importierte Profil-/Logbuch-IDs: unescaped Interpolation in `data-id`-Attribute. **Empirisch bestätigt** (Probe B: onclick-Payload ausgeführt) | gelistet — Freigabe erforderlich | app.js:1524–1526, 1538–1539, 1066, 1094; Import-Filter app.js:1227, 1232 | `esc(p.id)` / `esc(e.id)` an allen 7 Interpolationsstellen + ID-Formatvalidierung im Import (`/^[A-Za-z0-9_-]+$/`); Unit-Test für Escaping |
| F-02 | S1 | Crash durch manipulierten Override: `ov.refV.forEach` ohne Array-Check, `k in ov.fields` ohne Objekt-Check → uncaught TypeError, Ergebnisse rendern nicht. **Empirisch bestätigt** (Probe A) | gelistet — Freigabe erforderlich | app.js:434, 436–443; Einschleusung über Import app.js:1229–1230, 1236 | Array-/Objekt-Guards in loadingsOf + Shape-Validierung der Overrides im Import; Unit-Test mit malformed Override |
| F-03 | S2 | Fix-Auslieferung blockiert: app.js Cache-first im SW, CACHE_VERSION=`sniper-v0.138` nicht gebumpt. Bestandsnutzer mit gecachtem defekten app.js sehen den Fix F-00 nie. Projekt-Workflow verlangt Bump bei jedem Asset-Update. | **behoben (2026-12-13, im Paket mit F-04)** — `CACHE_VERSION='sniper-v0.139'` (sw.js:30); Auslieferung im echten Browser nicht gemessen | sw.js:8, 12, 30, 45, 171–172; index.html:23 | erledigt: Bump auf v0.139 |
| F-04 | S3 | UX-Module werden nicht geladen, obwohl sw.js-Kommentar + Precache ihr Laden annehmen; app.js liefert SniperData dafür. Kern-App funktioniert ohne. Betroffen: ux-advanced.js, ux-windage.js, ux-reticle.js (precacht, sw.js:39–41) sowie ux-bluetooth.js (NICHT precacht; zudem fehlen die erwarteten Hooks `UXBluetooth.runOnBoot()` in boot() und `#bt-settings`-Platzhalter in app.js — ux-bluetooth.js:18–21). test-fixes.js:54–55,62 setzt reticle/advanced voraus. | **behoben (2026-12-13, Freigabe „alle Laden")** — 4 Script-Tags in index.html:99–105; app.js: #bt-settings-Platzhalter + refresh() in renderSettings(), runOnBoot() in boot(); ux-bluetooth.js im Precache. jsdom-Smoke: 25/25 PASS inkl. aller 4 Module | index.html:99–105; app.js (renderSettings/boot); sw.js:49 | erledigt; Bluetooth-Laufzeit nur auf echtem Gerät testbar (Chrome/Edge/Opera + HTTPS) |
| F-05 | S3 | Import `type:'all'` überspringt die Filter des Einzelpfads (profiles/logbook ungefiltert, overrides ungeprüft) | gelistet — wird mit F-01/F-02 zusammen behoben | app.js:1234–1237 vs. 1227, 1232 | Gleiche Filter/Validierung im all-Pfad |
| F-06 | S4 | sw.js Header-Kommentar nennt v0.136, Code v0.138 (stale) | **behoben (trivial, im Paket mit F-03/F-04)** — Header jetzt v0.139 + Changelog-Eintrag | sw.js:4, 14–19 | erledigt |
| F-07 | S4 | Repo-Müll: `0.tmp` (2 Bytes) im Root; diverse Build-Logs/APKs stammen nicht aus diesem Repo-Stand (nur im Dateimanager-Kontext relevant — hier: 0.tmp) | nur gelistet | 0.tmp | Löschen nach Freigabe (nicht Teil dieses Passes) |
| F-08 | S4 | Eötvös-Zero-Korrektur: Zero außerhalb des 50-m-Rasters (z. B. 25 m) → eotAtZero-Fallback 0 statt Interpolation; minimale Anzeigeungenauigkeit | nur gelistet | app.js:593–596 | Interpolation oder Sample bei zeroM (Physik-Änderung → separates Ticket) |
| F-09 | S3 | **Neu (2026-12-13):** `test-fixes.js` (Root + tests/) ist veraltet: Fixture-HTML enthält kein `#sec-calc`, aber ux-reticle.js:68–69 verlangt es → `FAIL: reticle mounted`, danach TypeError in test-fixes.js:64. **Vorbestehend**, unabhängig von den Änderungen (Test lädt nur ux-reticle.js + ux-advanced.js, beide unmodifiziert; git status bestätigt). In der echten App mountet das Reticle korrekt (Smoke-Test). | nur gelistet — Test-Fix erfordert eigene Freigabe | test-fixes.js:7–17, 62–64; ux-reticle.js:68–69 | Fixture um `#sec-calc` + SniperData ergänzen oder Test an aktuelle DOM-Struktur anpassen |

## Geplante Fix-Paket-Struktur (nach Freigabe)

1. **F-01 + F-02 + F-05** (app.js): Escaping + Guards + Import-Validierung, dazu neue Unit-Tests (Node, ohne neue Dependencies — Test-Datei im Stil von tests/verify-physics.js).
2. **F-03 + F-06** (sw.js): CACHE_VERSION-Bump auf v0.139, Kommentar angleichen.
3. `generate_fixtures.sh`: erzeugt JSON-Import-Fixtures (manipulierte IDs, malformed Overrides, leere/korrupte Dateien, übergroße Logbücher) + Anleitung zum Einspielen über Einstellungen → Import.
4. Manueller Testplan pro S1/S2-Befund (Input/Aktion/Erwartung/Risiko).
5. Gate: `node tests/verify-physics.js` + jsdom-Smoke + neue Unit-Tests; echter Browser-Test durch Menschen.

## Bestehende TODOs

Repo-weit: **0** (Grep TODO|FIXME|XXX über alle Dateien, 2026-12-13).