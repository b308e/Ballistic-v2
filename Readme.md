# Ballistic PWA — Physik-Engine

Ballistik-Rechner als Progressive Web App für Long-Range-Schützen.
Berechnet Drop und Windage bis 1000 m, visualisiert Coriolis, Eötvös und
Spin Drift als separate Größen, unterstützt G1- und G7-BC. Reines Vanilla JS,
keine Build-Tools, Browser + Node.js.

Dieses Dokument beschreibt die **Physik-Engine und ihre Verifikation**.
UI, PWA-Shell und Turm-Tracking sind separate Module.

---

## Dateien

| Datei | Inhalt |
|---|---|
| `ballistics.js` | Cd-Tabellen G1/G7 (einzige Quelle) + App-Physik-Engine |
| `ballistics-4dof.js` | 4DOF Modified Point Mass, Entry-Point `solve4DOF(inputs)` |
| `tests/verify-physics.js` | Node-Testskript, Gates 0/A/B/C/E/F/G/H/D mit Rohzahlen |
| `README.md` | diese Dokumentation |

Lade-Reihenfolge in `index.html`:

```html
<script src="ballistics.js"></script>
<script src="ballistics-4dof.js"></script>
<script src="app.js"></script>