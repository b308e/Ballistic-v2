# NOT_TESTED — Ballistic-v2 (Audit only, 2026-12-13)

Ehrliche Abgrenzung: Was wurde gemessen, was nicht.

## Tatsächlich ausgeführt (gemessen)

| Prüfung | Befehl | Ergebnis (exakte Ausgabe) |
|---------|--------|---------------------------|
| Syntax app.js | `node --check app.js` | Exit 0, keine Ausgabe → SYNTAX OK |
| Physik-Gate (Repo-eigen) | `node tests/verify-physics.js` | `ERGEBNIS: 36/36 Checks PASS, 0 FAIL` |
| Headless-UI-Smoke (jsdom, externe Harness in `%TEMP%\opencode\ballistic-test\smoke.js`) | `node smoke.js` | `ALLES OK` — **25/25 Checks** (Boot, Tabellen, Vergleich, Kurzwaffen-Tab, Navigation, Selbsttest 5× „Bestanden", Lexikon-Modal, **alle 4 UX-Module geladen/montiert**, BT-Platzhalter gefüllt und übersteht Re-Render), 0 Fehler |
| Repo-eigener UX-Test | `node test-fixes.js` (mit jsdom+canvas aus Temp-Harness, NODE_PATH) | **FAIL: reticle mounted** + TypeError test-fixes.js:64 — **vorbestehend** (F-09): Fixture ohne `#sec-calc`, ux-reticle.js:68–69 verlangt es. Test lädt nur unmodifizierte ux-Dateien; unabhängig von den Änderungen am 2026-12-13. |
| Probe A: malformed Override | `node probe.js` (jsdom) | `window.onerror: ov.refV.forEach is not a function`; Ergebnistabelle gerendert: false → F-02 bestätigt |
| Probe B: ID-Injection | `node probe.js` (jsdom) | `Button hat injiziertes onclick-Attribut: true`; `Payload ausgeführt (window.__pwned === 1): true` → F-01 bestätigt |

## NICHT gemessen / nicht ausführbar

| Thema | Warum nicht | Konsequenz / Ersatz |
|-------|-------------|---------------------|
| Echtes Browser-Layout (hohe Schriftskalierung, Insets, Overlap, kleine/große Screens, Rotation) | jsdom hat keine Layout-Engine; kein echter Browser/Device in dieser Umgebung ausgeführt | Manueller Testplan erforderlich (Teil B) |
| Service-Worker-Laufzeit (Cache-first-Staleness, Update-Flow, Offline) | jsdom implementiert keine Service Worker; F-03 ist statisch belegt, nicht runtime-beobachtet | Menschlicher Test: App mit altem Cache laden → Fix darf erst nach CACHE_VERSION-Bump + Reload ankommen |
| Echter JSON-Import über Dateidialog | FileReader-Pfad nicht end-to-end ausgelöst; Probes simulieren den Zustand nach Import via LocalStorage-Seeding (identische Datenform) | Fixture-Skript + manueller Import-Test (Teil B) |
| Wetter-API live (open-meteo.com) | Kein Netzwerk-Call im Test ausgelöst (fetch nur per Klick); jsdom-fetch nicht konfiguriert | Manuell: „Wetter holen" mit GPS/Stadt |
| GPS / Kompass-Sensor | Keine Hardware, keine Emulatoren in diesem Pass gestartet | Manuell auf Mobilgerät |
| GitHub-Pages-Deployment | Nicht deployt; sw.js-Kommentar referenziert Pages-Pfade | Nach Push durch Menschen prüfen |
| Lint / Compiler-Warnungen | Kein Linter/Compiler im Repo konfiguriert (Vanilla JS, kein Build) → **nicht gemessen**; es existiert kein `w:`-Äquivalent | `node --check` als einziges verfügbares Syntax-Gate: sauber |
| UX-Module (ux-*.js) im Verbund | Aktiviert am 2026-12-13 (Freigabe „alle Laden"); Mounts in jsdom verifiziert (25/25). **Bluetooth-Laufzeit nicht gemessen**: jsdom hat kein Web Bluetooth; Polar H10/Kestrel-Verbindung erfordert echtes Gerät + Chrome/Edge/Opera + HTTPS. Canvas-Rendering (Chart/Reticle) in jsdom nur strukturell geprüft (clientWidth=0 → Draw-Guards greifen), Pixel-Output nicht gemessen. | Manueller Gerätetest: Bluetooth-Karte in Einstellungen, Polar/Kestrel verbinden, HR-Badge; Chart/Reticle visuell prüfen |
| Tests test-fixes.js / tests/test4dof-matrix.js / ref-calibrate.js | test-fixes.js ausgeführt → vorbestehender Fixture-Fehler (F-09), nicht durch diesen Pass verursacht. test4dof-matrix.js / ref-calibrate.js nicht ausgeführt (Fokus: Boot-Fix + Modul-Aktivierung); nur verify-physics.js als Gate gemessen | Können bei Freigabe zusätzlich laufen |

## Umgebungsgrenzen

- Kein Android-/Mobile-Bezug: reines Web-Projekt.
- Externe Test-Harness (jsdom) liegt außerhalb des Repos (`%TEMP%\opencode\ballistic-test`); keine neuen Dependencies im Repo (package.json unverändert).