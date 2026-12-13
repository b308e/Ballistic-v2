# Sniper Ballistik — Offline-Flugbahnrechner (PWA)

Ballistik-Rechner als Progressive Web App für Long-Range-Schützen.
Berechnet Drop und Windage bis 1000 m mit einer 4DOF-Modified-Point-Mass-Engine,
visualisiert Coriolis, Eötvös und Spin Drift als separate Größen, unterstützt
G1- und G7-BC. Reines Vanilla JS, keine Build-Tools, keine externen Bibliotheken —
Browser + Node.js (nur für Tests).

## Features

- **Physik:** 4DOF-Engine (einzige Bahnquelle) mit echten BRL/JBM-Cd-Tabellen,
  Dichtehöhe aus Temperatur/Druck/Feuchte (ICAO), Transsonik-Delle,
  Schusswinkel bergauf/-ab direkt in der Bahn integriert
- **Effekte:** Coriolis, Eötvös (zero-korrigiert), Spin Drift / Magnus (Litz, Miller-Sg)
- **Munition:** Lang- und Kurzwaffen-DB mit Hersteller-Referenzen, Generisch-Einträgen,
  Laborierungs-Editor mit lokalen Overrides (Basis-DB bleibt unverändert)
- **Vergleichsmodus:** zwei Laborierungen nebeneinander (A/B)
- **Profile & Logbuch:** Waffenprofile (Drall, Lauflänge, Visierhöhe), Schusslogbuch,
  Export/Import als JSON
- **UX-Module:** Drop-Kurve & Wind-Ring (`ux-advanced`), Seitenwind-Korrektur
  (`ux-windage`), Zielfernrohr-Simulation mit Holdover (`ux-reticle`),
  Bluetooth-Sensorik für Polar H10 / Kestrel (`ux-bluetooth`, Chrome/Edge/Opera + HTTPS)
- **Umgebung:** GPS, Stadt-Fallback, Live-Wetter (open-meteo.com), Kompass-Snapshot
- **PWA:** offlinefähig nach erstem Laden, installierbar (Android Chrome, iOS Safari)
- **Sprachen/Einheiten:** Deutsch/Englisch, metrisch/imperial, Dark/Light, PC/Phone-Layout

## Schnellstart

Kein Build-Schritt. Einen lokalen Server im Repo-Ordner starten:

```sh
npx serve .
# oder: python -m http.server 8080
```

Dann die angezeigte URL öffnen. Doppelklick auf `index.html` funktioniert ebenfalls
(Service-Worker-Offline-Cache ist dort deaktiviert, die App läuft trotzdem).

**Update-Workflow:** Bei Asset-Änderungen `CACHE_VERSION` in `sw.js` erhöhen,
sonst liefert der Cache-first-Service-Worker alte Dateien an Bestandsnutzer aus.

## Tests

```sh
node tests/verify-physics.js   # Physik-Gate: 36 Checks (Gates 0/A/B/C/E/F/G/H/D)
```

Zusätzlich: `test.html` (Ladeketten-Smoke) und `test2.html` (Engine-Smoke) im Browser.
Die Physik-Selbsttests laufen auch in der App unter *Einstellungen*.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Einstiegspunkt; Lade-Reihenfolge der Skripte ist Pflicht (siehe Kommentar dort) |
| `ballistics.js` | Cd-Tabellen G1/G7 (einzige Quelle) + Einheiten/Helfer/Dichtehöhe/Selbsttest |
| `ballistics-4dof.js` | 4DOF Modified Point Mass, Entry-Point `solve4DOF(inputs)` |
| `app.js` | Anwendungslogik (UI, State, Persistenz, Import/Export); einzige Physik-Anbindung |
| `ammo-db-long.js` / `ammo-db-short.js` | Munitions-DBs (Basis, unveränderlich; Overrides in LocalStorage) |
| `ux-advanced.js` / `ux-windage.js` / `ux-reticle.js` / `ux-bluetooth.js` | UX-Module, laden nach `app.js`, Datenquelle `window.SniperData` |
| `sw.js` | Service Worker (Cache-first Assets, Network-first HTML, Wetter nie gecacht) |
| `style.css` / `manifest.json` / Icons | PWA-Shell |
| `tests/verify-physics.js` | Node-Testskript mit Rohzahlen |
| `docs/` | Audit-Reports, Wiki (4DOF-Berechnungsmodell), DB-Schema (`muss.csv`), Projekt-Prompt |

Lade-Reihenfolge in `index.html`:

```html
<script src="ballistics.js"></script>
<script src="ballistics-4dof.js"></script>
<script src="ammo-db-long.js"></script>
<script src="ammo-db-short.js"></script>
<script src="app.js"></script>
<script src="ux-advanced.js"></script>
<script src="ux-windage.js"></script>
<script src="ux-reticle.js"></script>
<script src="ux-bluetooth.js"></script>
```

## Physik-Engine & Verifikation

`ballistics-4dof.js` (v2.1.0) ist die einzige Bahnquelle: `DRAG_NORM = 1.0`
(keine Kalibrierung), `K_MAGNUS = 1.25` (Original-Litz), Spin Drift als geschlossene
Ablage auf derselben Bahn. Magnus und Spin Drift sind dasselbe Phänomen — eine
Spalte, eine Chart-Linie. Die Visierlinie wird geschlossen durch den Zero-Punkt
gelegt (kein Root-Solver). Details: `docs/wiki/4dof-berechnungsmodell.md`.

Vorzeichen-Konvention (durchgängig): `dropCm` positiv = tief, `windageCm`/
`coriolisCm`/`spinDriftCm` positiv = rechts, Klicks positiv = Turm hoch.

## Dokumentation

- `docs/wiki/4dof-berechnungsmodell.md` — Berechnungsmodell
- `docs/audit/` — Inventar, statischer Audit, Befunde (F-00…F-09), Nicht-Getestet-Abgrenzung
- `docs/muss.csv` — Pflichtfeld-Schema der Munitions-DB
- `docs/projekt-prompt.md` — ursprüngliche Projektanforderung (historisch)

## Hinweis

DB-Werte sind Herstellerangaben und Richtwerte. Alle berechneten Werte sind
Näherungen. Verifiziere mit echten Schussdaten.

## Lizenz

Apache License 2.0 — siehe `LICENSE`.