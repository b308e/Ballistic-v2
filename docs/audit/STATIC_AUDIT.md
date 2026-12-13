# STATIC_AUDIT — Ballistic-v2 (Phase 1 + 2, Audit only)

Stand: 2026-12-13 · Basis: Working Tree (app.js mit Fix F-00). Alle Zeilenangaben beziehen sich auf diesen Stand.
Legende Risiko: hoch = Crash/Security/Core-Flow kaputt · mittel = Fehlfunktion in Edge-Cases · niedrig = kosmetisch.

## Phase 1 — Statische Prüfmatrix

| Bereich | Dimension | Befund | Risiko | Evidence |
|---------|-----------|--------|--------|----------|
| Boot/IIFE | (a) Einstieg | **F-00 (behoben):** `})();` schloss die IIFE vor 7 Render-Funktionen; diese liefen im Global-Scope ohne Zugriff auf `state`/`t`/`esc` → `ReferenceError` beim Boot, App blieb im Splash. Fix: Closure-Ende ans Dateiende verschoben. | hoch (war: Totalausfall) | git diff app.js; alt: Zeile 1463, neu: app.js:1594 |
| Boot | (d) Fehlerfälle | Guards für fehlende Engines (`!B \|\| !B4`) und DB-Fehler vorhanden; Fehlerbanner statt Crash | ok | app.js:1439, 837, 898–901 |
| State | (d) Fehlerfälle | `loadEnvelope` fängt JSON.parse-Fehler ab → null; Migration tolerant | ok | app.js:280–312 |
| Override-Merge | (a)+(d) | **F-02:** `ov.refV.forEach` ohne Array-Check; `k in ov.fields` ohne Objekt-Check. Manipulierter Override (String statt Array) → uncaught TypeError, Ergebnistabelle rendert nicht. **Empirisch bestätigt** (Probe A: `ov.refV.forEach is not a function`). | hoch | app.js:434, 436–443 |
| Import | (e) Sicherheit | **F-01:** Importierte Profil-/Logbuch-IDs werden unescaped in HTML-Attribute interpoliert (`data-id="' + p.id + '"`). ID mit `"` schleust beliebige Attribute ein (onclick → XSS). **Empirisch bestätigt** (Probe B: injiziertes onclick ausgeführt, `window.__pwned === 1`). | hoch | app.js:1524–1526, 1538–1539, 1066, 1094; Import-Filter nur Truthiness: app.js:1227, 1232 |
| Import | (a) Validierung | **F-05:** `type:'all'`-Pfad übernimmt profiles/logbook ohne die Filter des Einzelpfads; overrides ganz ohne Shape-Validierung | mittel | app.js:1229–1230, 1234–1237 vs. 1227, 1232 |
| Berechnung | (b) Kernlogik | Divisionen durch `s.distance` nur bei `d > 0`; `zeroM=0` wird von Engine-Validierung abgefangen (`zeroDistanceM > 0`), Fehler als Notice angezeigt | ok | app.js:602–608, 575–579; ballistics-4dof.js:229 |
| Berechnung | (d) Fehlerfälle | Engine-Aufruf in try/catch; `res.ok !== true` → Fehlerliste; unreachable samples → `unreachable:true`-Zeilen | ok | app.js:571–579, 600 |
| 4DOF-Engine | (c) Ressourcen | Harte Limits MAX_TIME_S=30 / MAX_STEPS=200000; Abbruch mit Warning + reachedM; Samples jenseits = null | ok | ballistics-4dof.js (Gate G, verify-physics.js Ausgabe) |
| 4DOF-Engine | (a) Validierung | Pflichtfelder, bcForm-Enum, Wertebereiche (humidity [0,1], v0>0, bc>0 …) geprüft | ok | ballistics-4dof.js:176–239 |
| Eötvös-Korrektur | (b) Kernlogik | **F-08:** `eotAtZero` wird nur bei exakt getroffener Zero-Distanz im 50-m-Raster gefunden; sonst Fallback 0 (z. B. Zero=25 m Kurzwaffen). Anzeige leicht ungenau, kein Crash. | niedrig | app.js:593–596 |
| Wetter | (c)+(d) | AbortController mit 10-s-Timeout, catch → Toast; keine Secrets | ok | app.js:1142–1158 |
| GPS/Sensor | (d) Fehlerfälle | Error-Callbacks, Permission-Check, Intervall-Cleanup vorhanden | ok | app.js:1119–1130, 1164–1201 |
| Export | (d) | Blob-Download in try/catch; revokeObjectURL verzögert | ok | app.js:1203–1217 |
| XSS allgemein | (e) Sicherheit | `esc()` konsistent für Nutzdaten in Text/Attributen — **Ausnahme: IDs (F-01)**. DB-Strings stammen aus Repo-Dateien (trusted). | mittel (nur F-01) | app.js:479–483, 664–666 |
| Service Worker | (c) Ressourcen | **F-03:** app.js wird Cache-first ausgeliefert; CACHE_VERSION steht auf `sniper-v0.138` (HEAD-Commit). Ohne Bump erhalten Bestandsnutzer mit gecachtem (defektem) app.js den Fix F-00 nie. Projekt-Workflow verlangt Bump bei jedem Asset-Update. | hoch (Fix-Auslieferung) | sw.js:8, 12, 23, 38, 164–165; index.html:23 |
| SW Sicherheit | (e) | Fremdorigins + Wetter-Hosts nie gecacht; nur GET; URL-Parse in try/catch | ok | sw.js:49, 139–150 |
| Skriptkette | (a) | **F-04:** ux-advanced/windage/reticle fehlen in index.html, obwohl sw.js-Kommentar ihr Laden behauptet und sie precacht werden. Kern-App funktioniert ohne sie (verifiziert). | mittel (Feature-Entscheidung) | index.html:94–98; sw.js:17–18, 39–41; app.js:25–26, 1485 |
| Tests | (g) | Physik gut abgedeckt (36 Checks). **Lücken:** keine Tests für Import-Validierung, Override-Merge, HTML-Escaping, UI-Flows. | mittel | tests/verify-physics.js; package.json (kein test-Script) |

## Phase 2 — UI-/Verhaltens-Audit (statisch + jsdom, kein echter Browser)

| Bereich | Befund | Risiko | Evidence |
|---------|--------|--------|----------|
| Boot-UI | Splash wird durch vollständige Shell ersetzt (jsdom verifiziert: topbar, 4 Sektionen, Ergebnistabelle) | ok (jsdom) | app.js:833–853; smoke.js 18/18 |
| Navigation | Sektionen per `visible`-Klasse, kein History-Router → kein stuck state im Navigationsgraph; Browser-Zurück verlässt die App (PWA-üblich, kein Bug im Scope) | ok | app.js:860–870 |
| State über Reload | Settings/Profile/Logbuch/Overrides in LocalStorage persistiert (debounced 250 ms); `state.section` wird nicht persistiert (Start immer Rechner) | niedrig | app.js:344–354, 356–377 |
| Responsive | `view` auto per matchMedia ≤760px; manuell umschaltbar; CSS-Layout nicht vermessen (jsdom rendert kein Layout) | nicht gemessen | app.js:374–376; style.css |
| Hohe Schriftskalierung / Insets / Overlap | **Nicht messbar in jsdom** (kein Layout-Engine). Manueller Testplan erforderlich. | nicht gemessen | style.css (50 KB, nicht Gegenstand dieses Passes) |
| Lokalisierung | Alle UI-Strings über I18N (DE/EN), keine hardcodierten Nutzertexte im Render-Pfad gefunden; DB-Einträge bewusst Originalnamen | ok | app.js:46–190, 186–190 |
| Modals | Escape schließt; Overlay-Klick schließt nur bei Klick auf Overlay selbst (Guard) | ok | app.js:1448, 1277 |
| RTL | Nicht unterstützt (I18N nur DE/EN) — out of scope, kein Befund | – | app.js:46–184 |