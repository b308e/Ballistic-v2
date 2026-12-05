/* ============================================================================
 * ammo-db-long.js — Langwaffen-Datenbank
 * Version: 2026-12-05-aus-CSV-v3
 * ----------------------------------------------------------------------------
 * HERKUNFT: aus der Rohdaten-CSV des Nutzers, semantisch aufgelöst und korrigiert.
 * Die CSV hatte drei Strukturfehler (BC-Dezimalpunkte verloren, GEE-Spalte ohne
 * Header, Yard/Meter gemischt). Die Zuordnung der Werte wurde anhand ihrer
 * Größenordnung und gegen die frühere CSV-Version geprüft.
 *
 * KORREKTUREN (dokumentiert, keine Werte erfunden):
 *  - BC > 2 durch 1000 geteilt (275 -> 0.275). Reale BCs liegen 0.05..1.1.
 *  - GEE-Werte, die in der Quelle-Spalte standen, korrekt zugeordnet.
 *  - Yard-Distanzen mit 0.9144 auf Meter konvertiert (50/100/200/300 yd
 *    -> 45.72/91.44/182.88/274.32 m). In sourceNote vermerkt.
 *  - Drop-Vorzeichen: Quelle "negativ=tief" -> mit -1 multipliziert, damit
 *    POSITIV = Treffpunkt unter der Visierlinie (App-Konvention).
 *  - Hersteller-/Produktnamen korrigiert (Hordy->Hornady, turalis->Naturalis,
 *    Scer-L->Scenar-L, Termil->Terminal, Juggerut->Juggernaut, TO->NATO).
 *  - Komponenten (nur Geschoss, keine Laborierung) als generic:true markiert
 *    und unter eigenen Sammel-Kalibern gefuehrt -> App rechnet damit nicht.
 *
 * KONVENTION: dropCm.values POSITIV = tief. Fehlende Werte sind null.
 * drallReferenzIn ist der Drall des HERSTELLER-Testlaufs, nur informativ.
 * Fuer Sg wird der Drall des eigenen Laufs aus dem Waffenprofil verwendet.
 * verified:true nur wenn E = 1/2*m*v^2 innerhalb 2 % und Quelle belastbar.
 * ==========================================================================*/

window.AMMO_DB_VERSION_LONG = "2026-12-05-aus-CSV-v3";

window.CALIBER_META_LONG = {
  ".17 HMR":            { diameterInch: 0.172, standardWeight: 17,  category: "lang" },
  ".204 Ruger":         { diameterInch: 0.204, standardWeight: 40,  category: "lang" },
  ".22 LR":             { diameterInch: 0.223, standardWeight: 40,  category: "lang" },
  ".222 Rem":           { diameterInch: 0.224, standardWeight: 50,  category: "lang" },
  ".22-250 Rem":        { diameterInch: 0.224, standardWeight: 55,  category: "lang" },
  ".223 Rem":           { diameterInch: 0.224, standardWeight: 55,  category: "lang" },
  "5.56x45 NATO":       { diameterInch: 0.224, standardWeight: 62,  category: "lang" },
  ".243 Win":           { diameterInch: 0.243, standardWeight: 95,  category: "lang" },
  "6mm BR":             { diameterInch: 0.243, standardWeight: 105, category: "lang" },
  "6mm Creedmoor":      { diameterInch: 0.243, standardWeight: 108, category: "lang" },
  "6mm ARC":            { diameterInch: 0.243, standardWeight: 108, category: "lang" },
  ".25-06 Rem":         { diameterInch: 0.257, standardWeight: 117, category: "lang" },
  ".257 Roberts":       { diameterInch: 0.257, standardWeight: 100, category: "lang" },
  ".260 Rem":           { diameterInch: 0.264, standardWeight: 140, category: "lang" },
  "6.5 Creedmoor":      { diameterInch: 0.264, standardWeight: 140, category: "lang" },
  "6.5 PRC":            { diameterInch: 0.264, standardWeight: 143, category: "lang" },
  "6.5 Grendel":        { diameterInch: 0.264, standardWeight: 123, category: "lang" },
  "6.5-284 Norma":      { diameterInch: 0.264, standardWeight: 130, category: "lang" },
  "6.5x55 SE":          { diameterInch: 0.264, standardWeight: 140, category: "lang" },
  ".270 Win":           { diameterInch: 0.277, standardWeight: 150, category: "lang" },
  "7mm PRC":            { diameterInch: 0.284, standardWeight: 180, category: "lang" },
  "7mm Rem Mag":        { diameterInch: 0.284, standardWeight: 160, category: "lang" },
  "7mm Backcountry":    { diameterInch: 0.284, standardWeight: 170, category: "lang" },
  "7x64 Brenneke":      { diameterInch: 0.284, standardWeight: 170, category: "lang" },
  ".280 Rem":           { diameterInch: 0.284, standardWeight: 150, category: "lang" },
  "7.62x39":            { diameterInch: 0.312, standardWeight: 123, category: "lang" },
  "7.62x54R":           { diameterInch: 0.312, standardWeight: 180, category: "lang" },
  ".30 Carbine":        { diameterInch: 0.308, standardWeight: 110, category: "lang" },
  ".30-30 Win":         { diameterInch: 0.308, standardWeight: 150, category: "lang" },
  ".308 Win":           { diameterInch: 0.308, standardWeight: 168, category: "lang" },
  "7.62x51 NATO":       { diameterInch: 0.308, standardWeight: 150, category: "lang" },
  ".30-06 Springfield": { diameterInch: 0.308, standardWeight: 180, category: "lang" },
  ".300 Win Mag":       { diameterInch: 0.308, standardWeight: 180, category: "lang" },
  ".300 WSM":           { diameterInch: 0.308, standardWeight: 180, category: "lang" },
  ".300 RUM":           { diameterInch: 0.308, standardWeight: 180, category: "lang" },
  ".300 Wby Mag":       { diameterInch: 0.308, standardWeight: 180, category: "lang" },
  ".300 Norma Mag":     { diameterInch: 0.308, standardWeight: 220, category: "lang" },
  ".300 PRC":           { diameterInch: 0.308, standardWeight: 212, category: "lang" },
  "8x57 IS":            { diameterInch: 0.323, standardWeight: 180, category: "lang" },
  "8x68 S":             { diameterInch: 0.323, standardWeight: 180, category: "lang" },
  ".338 Win Mag":       { diameterInch: 0.338, standardWeight: 250, category: "lang" },
  ".338 Lapua Mag":     { diameterInch: 0.338, standardWeight: 250, category: "lang" },
  ".338 Norma Mag":     { diameterInch: 0.338, standardWeight: 250, category: "lang" },
  ".35 Whelen":         { diameterInch: 0.358, standardWeight: 200, category: "lang" },
  ".357 Mag (Langwaffe)":{ diameterInch: 0.357, standardWeight: 158, category: "lang" },
  "9.3x62":             { diameterInch: 0.366, standardWeight: 250, category: "lang" },
  ".375 CheyTac":       { diameterInch: 0.375, standardWeight: 350, category: "lang" },
  ".408 CheyTac":       { diameterInch: 0.408, standardWeight: 419, category: "lang" },
  ".416 Barrett":       { diameterInch: 0.416, standardWeight: 500, category: "lang" },
  ".44 Mag (Langwaffe)": { diameterInch: 0.429, standardWeight: 240, category: "lang" },
  ".45-70 Gov":         { diameterInch: 0.458, standardWeight: 300, category: "lang" },
  ".450 Bushmaster":    { diameterInch: 0.452, standardWeight: 250, category: "lang" },
  ".50 BMG":            { diameterInch: 0.510, standardWeight: 750, category: "lang" },
  "10mm Auto (Langwaffe)":{ diameterInch: 0.400, standardWeight: 180, category: "lang" },
  "Komponenten 6mm":    { diameterInch: 0.243, standardWeight: 110, category: "komponente" },
  "Komponenten 6.5mm":  { diameterInch: 0.264, standardWeight: 140, category: "komponente" },
  "Komponenten .308":   { diameterInch: 0.308, standardWeight: 175, category: "komponente" }
};

window.AMMO_DB_LONG = {

  ".17 HMR": [
    { n: "Hornady V-Max 17 gr", g: 17, bcG1: 0.125, bcG7: null, v0: 777, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "frankonia-b2b.com", sourceNote: "Hornady-Daten; keine Lauflaenge angegeben",
      ref: { distances: [0], v: [777], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".204 Ruger": [
    { n: "Norma / Hornady V-Max 40 gr", g: 40, bcG1: 0.275, bcG7: null, v0: 1160, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "north40.com", sourceNote: "Norma/Hornady-Daten. E-Werte weichen 2.4-7.1 % von 1/2mv^2 ab — ungeprueft",
      ref: { distances: [0, 100, 200, 300], v: [1160, 1035, 922, 818], e: [null, 1355, 1074, 845] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".22 LR": [
    { n: "Norma Precision Match-22 40 gr LRN", g: 40, bcG1: 0.132, bcG7: null, v0: 330, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "ssusa", sourceNote: "Norma-Daten",
      ref: { distances: [0], v: [330], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".222 Rem": [
    { n: "Norma VerminXtreme 55 gr", g: 55, bcG1: 0.149, bcG7: null, v0: 940, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 163, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: "E gegen 1/2mv^2 geprueft (+1.0 %)",
      ref: { distances: [0, 100, 200, 300], v: [940, 732, 554, 410], e: [null, 964, 552, 303] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".22-250 Rem": [
    { n: "Norma Oryx 55 gr", g: 55, bcG1: 0.185, bcG7: null, v0: 1100, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: 196, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: "V/E/GEE aus frueherer CSV-Version ergaenzt",
      ref: { distances: [0, 100, 200, 300], v: [1100, 912, 747, 602], e: [null, 1497, 1004, 652] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".223 Rem": [
    { n: "Sellier & Bellot FMJ 55 gr", g: 55, bcG1: 0.259, bcG7: null, v0: 1006, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "varuste.net", sourceNote: null,
      ref: { distances: [0], v: [1006], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Gold Medal Sierra MatchKing 77 gr", g: 77, bcG1: 0.372, bcG7: 0.188, v0: 829, barrelMm: null,
      bulletLengthMm: 24.94, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "Londero Sports", sourceNote: "Federal-Daten; Geschosslaenge 24.94 mm",
      ref: { distances: [0], v: [829], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "5.56x45 NATO": [
    { n: "Norma Tactical SS109 62 gr", g: 62, bcG1: null, bcG7: null, v0: 921, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "normausa.com", sourceNote: "Kein BC angegeben — nur Referenz",
      ref: { distances: [0], v: [921], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".243 Win": [
    { n: "Lapua Naturalis 90 gr", g: 90, bcG1: 0.230, bcG7: null, v0: 910, barrelMm: null,
      bulletLengthMm: 28.47, mrd: null, gee: 167, generic: false, verified: true,
      sourceUrl: "lapua.com", sourceNote: "E exakt konsistent zu 1/2mv^2; bleifreies Kupfergeschoss",
      ref: { distances: [0, 100, 200], v: [910, 776, 655], e: [null, 1756, 1250] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "6mm BR": [
    { n: "Lapua Scenar-L 90 gr", g: 90, bcG1: 0.434, bcG7: 0.216, v0: 900, barrelMm: 670,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "lapua.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [900, 828, 759, 693], e: [null, 1988, 1671, 1393] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Lapua Scenar-L 105 gr", g: 105, bcG1: 0.472, bcG7: 0.236, v0: 815, barrelMm: 670,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "lapua.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [815, 752, 692, 634], e: [null, 1924, 1627, 1367] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "6mm Creedmoor": [
    { n: "Federal Gold Medal Sierra MatchKing 107 gr", g: 107, bcG1: 0.547, bcG7: 0.271, v0: 914, barrelMm: 610,
      bulletLengthMm: 32.00, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Hersteller-Testlauf 1:8",
      drallReferenzIn: 8,
      ref: { distances: [0], v: [914], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Hornady Match 108 gr ELD Match", g: 108, bcG1: 0.536, bcG7: 0.270, v0: 902, barrelMm: 610,
      bulletLengthMm: 31.8, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "hornady.com / hubertuspro", sourceNote: "Metrische Tabelle, Zero 100 m; Vorzeichen aus negativ=tief gedreht",
      drallReferenzIn: 8.5,
      ref: { distances: [0, 50, 100, 200, 300], v: [902, 888, 844, 788, 734], e: [null, 2758, 2493, 2172, 1883] },
      dropCm: { distances: [50, 100, 200, 300], values: [0.9, 0, 8.8, 33.4], zero: 100 } },
    { n: "Nosler Match Grade 115 gr RDF HPBT", g: 115, bcG1: 0.634, bcG7: 0.278, v0: 884, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "nosler.com", sourceNote: "Hersteller-Tabelle in Yard, konvertiert (x0.9144); Vorzeichen gedreht",
      drallReferenzIn: 7.5,
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [884, 838, 793, 749, 665], e: [null, 2614, 2342, 2091, 1648] },
      dropCm: { distances: [45.72, 91.44, 182.88, 274.32], values: [1.27, 0, 7.87, 28.96], zero: 91.44 } },
    { n: "Nosler Match Grade 105 gr RDF HPBT", g: 105, bcG1: 0.571, bcG7: 0.280, v0: 930, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "nosler.com", sourceNote: "Yard-Tabelle konvertiert; Zero aus Tabellenverlauf 100 yd",
      drallReferenzIn: 8,
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [930, 877, 826, 776, 728], e: [null, 2616, 2318, 2048, 1800] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "6mm ARC": [
    { n: "Hornady Match 108 gr ELD Match", g: 108, bcG1: 0.536, bcG7: 0.270, v0: 838, barrelMm: 368,
      bulletLengthMm: 31.8, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "hornady.com", sourceNote: "Kurzer Testlauf 368 mm",
      ref: { distances: [0, 100, 200, 300], v: [838, 661, 616, 573], e: [null, null, null, null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".25-06 Rem": [
    { n: "Hornady American Whitetail InterLock BTSP 117 gr", g: 117, bcG1: 0.391, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "hornady.com", sourceNote: "Kein V0 — nur Geschossdaten",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".257 Roberts": [
    { n: "Norma American PH SP 100 gr", g: 100, bcG1: null, bcG7: null, v0: 925, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "sportsmans.com", sourceNote: "Norma-Daten; kein BC",
      ref: { distances: [0], v: [925], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".260 Rem": [
    { n: "Federal Gold Medal Sierra MatchKing 142 gr", g: 142, bcG1: 0.545, bcG7: 0.274, v0: 838, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "Sportsman's Warehouse / Miwall Corp", sourceNote: null,
      ref: { distances: [0], v: [838], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "6.5 Grendel": [
    { n: "Hornady ELD Match 123 gr", g: 123, bcG1: 0.506, bcG7: null, v0: 786, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "caliberatlas.com", sourceNote: "Hornady-Daten",
      ref: { distances: [0], v: [786], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "6.5-284 Norma": [
    { n: "Norma Golden Target 130 gr", g: 130, bcG1: null, bcG7: null, v0: 935, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: "Kein BC",
      ref: { distances: [0, 100], v: [935, 875], e: [null, null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "6.5x55 SE": [
    { n: "Norma Jaktmatch 124 gr", g: 124, bcG1: 0.331, bcG7: null, v0: 820, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 162, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [820, 730, 646, 568], e: [null, 2132, 1669, 1290] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "6.5 Creedmoor": [
    { n: "Norma ODIN 120 gr", g: 120, bcG1: 0.35, bcG7: null, v0: 880, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: 174, generic: false, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0], v: [880], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Gold Medal Sierra MatchKing 140 gr", g: 140, bcG1: 0.535, bcG7: 0.261, v0: 907, barrelMm: null,
      bulletLengthMm: 33.02, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "Londero Sports", sourceNote: "Federal-Daten",
      ref: { distances: [0], v: [907], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Terminal Ascent 130 gr", g: 130, bcG1: 0.532, bcG7: 0.263, v0: 853, barrelMm: null,
      bulletLengthMm: 36.09, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: null,
      ref: { distances: [0], v: [853], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Nosler AccuBond LR 142 gr", g: 142, bcG1: 0.625, bcG7: 0.315, v0: null, barrelMm: null,
      bulletLengthMm: 36.83, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Kein V0",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Barnes LRX 127 gr", g: 127, bcG1: null, bcG7: 0.229, v0: 945, barrelMm: null,
      bulletLengthMm: 35.61, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Nur G7-BC — Drag-Modell G7 waehlen",
      ref: { distances: [0], v: [945], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Berger Elite Hunter 156 gr", g: 156, bcG1: null, bcG7: 0.347, v0: 884, barrelMm: null,
      bulletLengthMm: 38.40, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Nur G7-BC",
      ref: { distances: [0], v: [884], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Fusion Tipped 155 gr", g: 155, bcG1: null, bcG7: 0.307, v0: 884, barrelMm: null,
      bulletLengthMm: 37.59, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Nur G7-BC",
      ref: { distances: [0], v: [884], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Power-Shok JSP 140 gr", g: 140, bcG1: 0.439, bcG7: null, v0: 831, barrelMm: 610,
      bulletLengthMm: 32.03, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "Palmetto State Armory", sourceNote: "Federal-Daten",
      ref: { distances: [0], v: [831], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Gorilla Ammunition Sierra MatchKing 142 gr", g: 142, bcG1: 0.626, bcG7: 0.303, v0: 792, barrelMm: null,
      bulletLengthMm: 35.1, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "Gorilla Ammunition / xxlreloading", sourceNote: null,
      ref: { distances: [0], v: [792], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler Ballistic Tip Hunting 140 gr", g: 140, bcG1: 0.509, bcG7: 0.253, v0: 808, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "nosler.com", sourceNote: "Yard-Tabelle konvertiert; Vorzeichen gedreht",
      drallReferenzIn: 8,
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [808, 755, 704, 655, 596], e: [null, 2586, 2249, 1948, 1614] },
      dropCm: { distances: [45.72, 91.44, 182.88, 274.32], values: [1.27, 0, 10.67, 37.85], zero: 91.44 } }
  ],

  "6.5 PRC": [
    { n: "Federal Terminal Ascent 130 gr", g: 130, bcG1: 0.532, bcG7: 0.263, v0: 922, barrelMm: null,
      bulletLengthMm: 36.09, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: null,
      ref: { distances: [0], v: [922], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Lapua MaxRT 144 gr OTM", g: 144, bcG1: 0.670, bcG7: 0.335, v0: null, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "lapua.com", sourceNote: "Nur Geschossdaten, kein V0",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".270 Win": [
    { n: "Norma Vulkan 156 gr", g: 156, bcG1: 0.34, bcG7: null, v0: 870, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 172, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [870, 781, 697, 619], e: [null, 3080, 2456, 1934] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Norma TIPSTRIKE 140 gr", g: 140, bcG1: 0.48, bcG7: null, v0: 910, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 185, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [910, 873, 809, 748], e: [null, 3468, 2978, 2546] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".280 Rem": [
    { n: "Norma WHITETAIL 150 gr", g: 150, bcG1: 0.341, bcG7: null, v0: 850, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 168, generic: false, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100], v: [850, 764], e: [null, null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Norma TIPSTRIKE 160 gr", g: 160, bcG1: 0.51, bcG7: 0.253, v0: 850, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 174, generic: false, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0], v: [850], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "7mm PRC": [
    { n: "Hornady ELD Match 180 gr", g: 180, bcG1: 0.796, bcG7: 0.401, v0: 906, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "hornady.com", sourceNote: "E0 weicht 2.6 % von 1/2mv^2 ab",
      ref: { distances: [0], v: [906], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "7mm Rem Mag": [
    { n: "Norma Bondstrike 165 gr", g: 165, bcG1: 0.632, bcG7: 0.313, v0: 910, barrelMm: 660,
      bulletLengthMm: null, mrd: null, gee: 189, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [910, 859, 810, 762], e: [null, 3948, 3510, 3106] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "7mm Backcountry": [
    { n: "Federal Terminal Ascent 155 gr", g: 155, bcG1: 0.586, bcG7: 0.300, v0: 1006, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: null,
      ref: { distances: [0], v: [1006], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Terminal Ascent 170 gr", g: 170, bcG1: null, bcG7: 0.325, v0: 914, barrelMm: 508,
      bulletLengthMm: 41.17, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "C-A-L Ranch / NRA", sourceNote: "Federal-Daten; nur G7-BC; Testlauf 508 mm",
      ref: { distances: [0], v: [914], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "7x64 Brenneke": [
    { n: "Norma Oryx 170 gr (11 g)", g: 170, bcG1: 0.324, bcG7: null, v0: 840, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 165, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [840, 749, 663, 583], e: [null, 3086, 2418, 1869] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "7.62x39": [
    { n: "Sellier & Bellot FMJ 124 gr", g: 124, bcG1: null, bcG7: null, v0: 738, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "vdb-waffen.de", sourceNote: "Kein BC",
      ref: { distances: [0], v: [738], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "7.62x51 NATO": [
    { n: "Norma Oryx 165 gr", g: 165, bcG1: 0.333, bcG7: null, v0: 835, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "zarimex.eu", sourceNote: "Norma-Daten",
      ref: { distances: [0, 100, 200, 300], v: [835, 746, 663, 585], e: [null, 2978, 2351, 1833] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "7.62x54R": [
    { n: "Sellier & Bellot SP 180 gr", g: 180, bcG1: 0.305, bcG7: 0.153, v0: 800, barrelMm: 730,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "moskovhunt.com", sourceNote: "S&B-Daten; Testlauf 730 mm",
      ref: { distances: [0, 100, 200, 300], v: [800, 704, 615, 532], e: [null, 2899, 2212, 1657] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".30 Carbine": [
    { n: "Norma Soft Point 130 gr", g: 130, bcG1: 0.204, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "xxlreloading.com", sourceNote: "Ladedaten, kein V0",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".30-30 Win": [
    { n: "Norma Whitetail SP 150 gr", g: 150, bcG1: 0.217, bcG7: null, v0: 720, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: 140, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [720, 596, 486, 396], e: [null, 1723, 1146, 761] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".308 Win": [
    { n: "Norma Bondstrike 180 gr", g: 180, bcG1: 0.615, bcG7: 0.308, v0: 800, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 166, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: "Hersteller-BC; im Vergleich zu Sierra deutlich optimistisch",
      ref: { distances: [0, 100, 200, 300], v: [800, 752, 707, 662], e: [null, 3308, 2924, 2564] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Norma ODIN 150 gr", g: 150, bcG1: 0.419, bcG7: 0.210, v0: 870, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "ballisticsboard.com / norma-ammunition.com", sourceNote: "Yard-Tabelle konvertiert; Vorzeichen gedreht",
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [870, 845, 802, 737, 676], e: [null, 2907, 2630, 2219, 1866] },
      dropCm: { distances: [91.44, 182.88, 274.32], values: [0, 8.89, 33.02], zero: 91.44 } },
    { n: "Norma Range & Training 150 gr FMJ", g: 150, bcG1: null, bcG7: null, v0: 800, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: "Kein BC",
      ref: { distances: [0, 100, 200, 300], v: [800, 728, 660, 596], e: [null, 2570, 2113, 1723] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Norma Oryx 165 gr", g: 165, bcG1: 0.333, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "apexload.pro / norma-ammunition.com", sourceNote: "Kein V0; Hersteller-Testlauf 1:15",
      drallReferenzIn: 15,
      ref: { distances: [100, 200, 300], v: [746, 663, 585], e: [2978, 2351, 1833] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Norma Ecostrike 165 gr", g: 165, bcG1: null, bcG7: null, v0: 790, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "Waffen-Schrum", sourceNote: "Kein BC",
      ref: { distances: [0, 100, 200, 300], v: [790, 722, 657, 596], e: [null, 2789, 2309, 1900] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Norma Vulkan 180 gr", g: 180, bcG1: null, bcG7: null, v0: 796, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "VDB-Waffen", sourceNote: "Kein BC",
      ref: { distances: [0, 100, 200, 300], v: [796, 705, 620, 541], e: [null, 2908, 2260, 1716] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Norma ECX 125 gr", g: 125, bcG1: null, bcG7: null, v0: 948, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "Waffen-Schrum", sourceNote: "ECX ist Norma (CSV nannte Hornady); kein BC",
      ref: { distances: [0, 100, 200, 300], v: [948, 777, 622, 485], e: [null, 2443, 1569, 953] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Hornady Match BTHP 168 gr", g: 168, bcG1: 0.450, bcG7: 0.253, v0: null, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "apexload.pro", sourceNote: "Kein V0; Hersteller-Testlauf 1:13",
      drallReferenzIn: 13,
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Hornady Superformance CX 150 gr", g: 150, bcG1: null, bcG7: null, v0: 881, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "VDB-Waffen", sourceNote: "Kein BC; E_50 in CSV unklar zugeordnet, weggelassen",
      ref: { distances: [0, 100], v: [881, 808], e: [null, null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Sellier & Bellot eXergy XRG 180 gr", g: 180, bcG1: 0.287, bcG7: 0.144, v0: 795, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "sellier-bellot.cz", sourceNote: "Metrische Tabelle; Zero aus Drop_100=0 abgeleitet; Vorzeichen gedreht. E weicht 3.5 % von 1/2mv^2 ab",
      ref: { distances: [0, 50, 100, 200, 300], v: [795, 752, 694, 600, 513], e: [null, 3415, 2907, 2173, 1587] },
      dropCm: { distances: [50, 100, 200, 300], values: [0.3, 0, 15.6, 58.6], zero: 100 } },
    { n: "Sellier & Bellot Vollmantel 147 gr", g: 147, bcG1: null, bcG7: null, v0: 850, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "VDB-Waffen", sourceNote: "Kein BC",
      ref: { distances: [0, 100, 200, 300], v: [850, 775, 704, 636], e: [null, 2867, 2363, 1932] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Premium Fusion 165 gr", g: 165, bcG1: 0.446, bcG7: null, v0: 823, barrelMm: null,
      bulletLengthMm: 28.96, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Yard-Tabelle konvertiert. ACHTUNG: Drop_100yd = -4.1 Zoll widerspricht 100-yd-Zero — Drop-Tabelle ungeprueft",
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [823, 799, 762, 704, 649], e: [null, 3511, 3196, 2727, 2314] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Fusion 180 gr", g: 180, bcG1: null, bcG7: null, v0: 792, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "VDB-Waffen", sourceNote: "Kein BC",
      ref: { distances: [0, 100, 200, 300], v: [792, 741, 691, 643], e: [null, 3202, 2786, 2414] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Gold Medal Sierra MatchKing 175 gr", g: 175, bcG1: 0.505, bcG7: 0.250, v0: 792, barrelMm: 610,
      bulletLengthMm: 31.55, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Hersteller-Testlauf 1:10 bis 1:11.25 (progressiv)",
      drallReferenzIn: null,
      ref: { distances: [0], v: [792], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Gold Medal Sierra MatchKing 168 gr", g: 168, bcG1: 0.462, bcG7: 0.224, v0: 808, barrelMm: null,
      bulletLengthMm: 30.98, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Laenge 30.98 mm weicht von Sierra-Angabe 31.5 mm (1.240 in) ab — bitte pruefen",
      ref: { distances: [0], v: [808], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Gold Medal Berger Juggernaut 185 gr", g: 185, bcG1: 0.552, bcG7: 0.283, v0: 792, barrelMm: null,
      bulletLengthMm: 33.32, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: null,
      ref: { distances: [0], v: [792], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Berger Hybrid Hunter 168 gr", g: 168, bcG1: 0.489, bcG7: 0.251, v0: 823, barrelMm: null,
      bulletLengthMm: 31.55, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: null,
      ref: { distances: [0], v: [823], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Trophy Bonded Tip 180 gr", g: 180, bcG1: 0.500, bcG7: null, v0: 799, barrelMm: null,
      bulletLengthMm: 36.47, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "TLO Outdoors", sourceNote: "Federal-Daten",
      ref: { distances: [0], v: [799], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Fiocchi Exacta Match Sierra MatchKing 180 gr", g: 180, bcG1: null, bcG7: 0.234, v0: null, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "all4shooters", sourceNote: "Testbericht; kein V0",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler Trophy Grade AccuBond LR 168 gr", g: 168, bcG1: 0.525, bcG7: 0.265, v0: 838, barrelMm: 610,
      bulletLengthMm: 34.67, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "nosler.com", sourceNote: "Yard-Tabelle konvertiert; Vorzeichen gedreht",
      drallReferenzIn: 10,
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [838, 785, 734, 685, 636], e: [null, 3357, 2935, 2556, 2203] },
      dropCm: { distances: [45.72, 91.44, 182.88, 274.32], values: [1.27, 0, 9.40, 34.29], zero: 91.44 } },
    { n: "Nosler Match Grade Custom Competition 168 gr", g: 168, bcG1: null, bcG7: null, v0: 838, barrelMm: 610,
      bulletLengthMm: 30.61, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "nosler.com", sourceNote: "Kein BC in der Quelle",
      ref: { distances: [0, 100, 200, 300], v: [838, 779, 722, 667], e: [null, 3300, 2834, 2422] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".30-06 Springfield": [
    { n: "Norma Oryx 180 gr", g: 180, bcG1: 0.354, bcG7: null, v0: 823, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 164, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [823, 740, 662, 589], e: [null, 3203, 2564, 2029] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "RWS Evolution 185 gr", g: 185, bcG1: null, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: 32.9, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "xxl-wiederladen.de", sourceNote: "RWS-Daten; nur Geschosslaenge",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Premium Nosler Partition 180 gr", g: 180, bcG1: 0.474, bcG7: null, v0: 823, barrelMm: null,
      bulletLengthMm: 32.00, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Yard-Tabelle konvertiert. ACHTUNG: Drop bei 100 yd = -4 Zoll widerspricht 100-yd-Zero — Drop-Tabelle ungeprueft, Quelle klaeren",
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [823, 766, 711, 658, 605], e: [null, 3421, 2948, 2529, 2136] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler Trophy Grade Partition 180 gr", g: 180, bcG1: 0.474, bcG7: null, v0: 838, barrelMm: 610,
      bulletLengthMm: 32.00, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "nosler.com", sourceNote: "Yard-Tabelle konvertiert; Vorzeichen gedreht; E exakt konsistent",
      drallReferenzIn: 12,
      ref: { distances: [0, 45.72, 91.44, 182.88, 274.32], v: [838, 780, 725, 671, 620], e: [null, 3550, 3062, 2628, 2244] },
      dropCm: { distances: [45.72, 91.44, 182.88, 274.32], values: [1.27, 0, 9.65, 35.05], zero: 91.44 } }
  ],

  ".300 Norma Mag": [
    { n: "Norma Hybrid Target 230 gr HPBT", g: 230, bcG1: 0.743, bcG7: 0.367, v0: 910, barrelMm: 660,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "schaeferdefense", sourceNote: "Norma-Daten",
      ref: { distances: [0], v: [910], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".300 PRC": [
    { n: "Hornady ELD-X 212 gr", g: 212, bcG1: 0.673, bcG7: 0.336, v0: 872, barrelMm: 610,
      bulletLengthMm: 40.5, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "gaprecision", sourceNote: "Hornady-Daten",
      ref: { distances: [0], v: [872], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".300 RUM": [
    { n: "Norma Bondstrike 180 gr", g: 180, bcG1: 0.615, bcG7: null, v0: 970, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [970, 916, 864, 815], e: [null, null, null, null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".300 WSM": [
    { n: "Norma ODIN 180 gr", g: 180, bcG1: 0.462, bcG7: 0.231, v0: 890, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 180, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [890, 822, 757, 695], e: [null, 3951, 3351, 2824] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".300 Wby Mag": [
    { n: "Norma Oryx 180 gr", g: 180, bcG1: 0.354, bcG7: null, v0: 990, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "magnumvadasz", sourceNote: "Norma-Daten",
      ref: { distances: [0], v: [990], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".300 Win Mag": [
    { n: "Norma ODIN 180 gr", g: 180, bcG1: 0.462, bcG7: null, v0: 905, barrelMm: 660,
      bulletLengthMm: null, mrd: null, gee: 184, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [905, 836, 770, 708], e: [null, 4090, 3470, 2931] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "RWS Kegelspitz 165 gr", g: 165, bcG1: null, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: 28.0, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "xxl-wiederladen.de", sourceNote: "Nur Geschosslaenge",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "RWS Speed Tip Professional 165 gr", g: 165, bcG1: null, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: 33.4, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "xxl-wiederladen.de", sourceNote: "Nur Geschosslaenge",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "8x57 IS": [
    { n: "Lapua Naturalis 180 gr", g: 180, bcG1: 0.357, bcG7: null, v0: 820, barrelMm: null,
      bulletLengthMm: 31.5, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "lapua.com", sourceNote: "E exakt konsistent",
      ref: { distances: [0, 100], v: [820, 737], e: [null, 3177] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "8x68 S": [
    { n: "Norma TIPSTRIKE 180 gr", g: 180, bcG1: 0.361, bcG7: null, v0: 910, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: 181, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [910, 822, 739, 661], e: [null, 3953, 3195, 2556] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "9.3x62": [
    { n: "Norma ODIN 230 gr", g: 230, bcG1: 0.472, bcG7: 0.236, v0: 805, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: 164, generic: false, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [805, 742, 682, 625], e: [null, null, null, null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".338 Win Mag": [
    { n: "Norma GTX HPBT 250 gr", g: 250, bcG1: 0.684, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: "Nur Geschossdaten",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".338 Lapua Mag": [
    { n: "Norma Golden Target 250 gr", g: 250, bcG1: 0.684, bcG7: 0.340, v0: 830, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [830, 785, 742, 701], e: [null, 5000, 4466, 3978] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "RWS Speed Tip Professional 250 gr", g: 250, bcG1: 0.566, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: 40.49, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "xxl-wiederladen.de", sourceNote: "Kein V0",
      ref: { distances: [], v: [], e: [] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Sellier & Bellot Sierra MatchKing 300 gr", g: 300, bcG1: 0.760, bcG7: 0.382, v0: 827, barrelMm: 597,
      bulletLengthMm: 43.94, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "frankonia-b2b.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [827, 788, 750, 713], e: [null, null, null, null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "Federal Gold Medal Sierra MatchKing 300 gr", g: 300, bcG1: null, bcG7: 0.387, v0: 786, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "frankonia-b2b.com", sourceNote: "Federal-Daten; nur G7-BC",
      ref: { distances: [0], v: [786], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".338 Norma Mag": [
    { n: "Norma Sierra MatchKing 300 gr HPBT", g: 300, bcG1: 0.768, bcG7: 0.384, v0: 810, barrelMm: 660,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [810, 772, 734, 698], e: [null, null, null, null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".35 Whelen": [
    { n: "Hornady Superformance InterLock SP 200 gr", g: 200, bcG1: 0.282, bcG7: null, v0: 887, barrelMm: 610,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: true,
      sourceUrl: "hornady.com", sourceNote: null,
      ref: { distances: [0, 100, 200, 300], v: [887, 788, 696, 610], e: [null, 4037, 3146, 2420] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".357 Mag (Langwaffe)": [
    { n: "Norma FMJ Range & Training 158 gr", g: 158, bcG1: null, bcG7: null, v0: 395, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "norma-ammunition.com", sourceNote: "Kein BC; Kurzwaffenmunition im Langwaffenlauf",
      ref: { distances: [0], v: [395], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".375 CheyTac": [
    { n: "Desert Tech DTM Match 352 gr OTM", g: 352, bcG1: 0.89, bcG7: null, v0: 939, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "eurooptic.com", sourceNote: null,
      ref: { distances: [0], v: [939], e: [null] },
      dropCm: { distances: [], values: [], zero: null } },
    { n: "CheyTac Balanced Flight 350 gr", g: 350, bcG1: 0.988, bcG7: null, v0: 905, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "cheytac.com", sourceNote: "E0 weicht 1.9 % von 1/2mv^2 ab",
      ref: { distances: [0], v: [905], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".408 CheyTac": [
    { n: "CheyTac Balanced Flight 419 gr", g: 419, bcG1: 0.949, bcG7: null, v0: 839, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "cheytac.com", sourceNote: "WARNUNG: E0=11351 J gehoert zu v0=914 m/s (3000 fps Werksangabe), nicht zu 839 m/s. V0 oder E0 falsch — Quelle klaeren",
      ref: { distances: [0], v: [839], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".416 Barrett": [
    { n: "Barrett / Hornady A-Tip Match 500 gr", g: 500, bcG1: 0.976, bcG7: 0.492, v0: 869, barrelMm: 914,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "barrett.net", sourceNote: "Testlauf 914 mm (36 Zoll)",
      ref: { distances: [0], v: [869], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".44 Mag (Langwaffe)": [
    { n: "Hornady LEVERevolution FTX 225 gr", g: 225, bcG1: 0.145, bcG7: null, v0: 430, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "hornady.com", sourceNote: "Kurzwaffenmunition im Langwaffenlauf",
      ref: { distances: [0], v: [430], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".45-70 Gov": [
    { n: "Barnes VOR-TX TSX 300 gr Flat Nose", g: 300, bcG1: 0.163, bcG7: null, v0: 587, barrelMm: null,
      bulletLengthMm: 26.62, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "schaeferdefense", sourceNote: "Barnes-Daten",
      ref: { distances: [0], v: [587], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".450 Bushmaster": [
    { n: "Hornady FTX 250 gr", g: 250, bcG1: 0.210, bcG7: null, v0: 671, barrelMm: null,
      bulletLengthMm: 23.4, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "hornady.com", sourceNote: null,
      ref: { distances: [0, 100], v: [671, 561], e: [null, 2548] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  ".50 BMG": [
    { n: "Desert Tech Premium Match 750 gr Hornady Tipped", g: 750, bcG1: 1.050, bcG7: 0.581, v0: 823, barrelMm: null,
      bulletLengthMm: null, mrd: null, gee: null, generic: false, verified: false,
      sourceUrl: "deserttech.com", sourceNote: null,
      ref: { distances: [0], v: [823], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  "10mm Auto (Langwaffe)": [
    { n: "Hornady Custom XTP 180 gr", g: 180, bcG1: null, bcG7: null, v0: 360, barrelMm: null,
      bulletLengthMm: 15.85, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "cheaperthandirt", sourceNote: "Hornady-Daten; kein BC",
      ref: { distances: [0], v: [360], e: [null] },
      dropCm: { distances: [], values: [], zero: null } }
  ],

  /* ------------------------------------------------------------------------
     KOMPONENTEN — nur Geschossdaten (BC, Laenge), keine Laborierung.
     generic:true -> die App rechnet damit nicht, zeigt nur die Referenz.
     Nuetzlich fuer Miller-Sg und BC-Vergleich.
     ---------------------------------------------------------------------- */
  "Komponenten 6mm": [
    { n: "Hornady A-Tip Match 110 gr", g: 110, bcG1: 0.604, bcG7: 0.304, v0: null, barrelMm: null,
      bulletLengthMm: 33.07, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "snipershide", sourceNote: "Hornady-Direktauskunft; Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler RDF 115 gr", g: 115, bcG1: 0.634, bcG7: 0.312, v0: null, barrelMm: null,
      bulletLengthMm: 34.29, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "MidwayUSA", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Sierra MatchKing 107 gr", g: 107, bcG1: 0.547, bcG7: 0.271, v0: null, barrelMm: null,
      bulletLengthMm: 32.00, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } }
  ],

  "Komponenten 6.5mm": [
    { n: "Hornady A-Tip Match 153 gr", g: 153, bcG1: 0.704, bcG7: 0.355, v0: null, barrelMm: null,
      bulletLengthMm: 38.10, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "65creedmoor.com / Ultimate Reloader", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler RDF 150 gr", g: 150, bcG1: 0.670, bcG7: 0.342, v0: null, barrelMm: null,
      bulletLengthMm: 38.23, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "nosler.com", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler Ballistic Tip 140 gr", g: 140, bcG1: 0.509, bcG7: 0.253, v0: null, barrelMm: null,
      bulletLengthMm: 34.29, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "Precision Shooting Supplies", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Sierra MatchKing 142 gr", g: 142, bcG1: 0.626, bcG7: 0.303, v0: null, barrelMm: null,
      bulletLengthMm: 35.05, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "grafs.com / xxlreloading", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } }
  ],

  "Komponenten .308": [
    { n: "Nosler RDF 175 gr", g: 175, bcG1: 0.536, bcG7: 0.270, v0: null, barrelMm: null,
      bulletLengthMm: 33.78, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "nosler.com", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler AccuBond LR 168 gr", g: 168, bcG1: 0.525, bcG7: 0.265, v0: null, barrelMm: null,
      bulletLengthMm: 34.67, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "nosler.com", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler AccuBond LR 190 gr", g: 190, bcG1: 0.597, bcG7: 0.301, v0: null, barrelMm: null,
      bulletLengthMm: 37.59, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "nosler.com", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler Custom Competition 168 gr", g: 168, bcG1: null, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: 30.61, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "xxlreloading", sourceNote: "Komponente; kein BC in der Quelle",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Nosler Partition 180 gr", g: 180, bcG1: 0.474, bcG7: null, v0: null, barrelMm: null,
      bulletLengthMm: 32.00, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "BallisticsBoard", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Sierra MatchKing 168 gr", g: 168, bcG1: 0.462, bcG7: 0.224, v0: null, barrelMm: null,
      bulletLengthMm: 30.98, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Komponente. Laenge 30.98 mm weicht von Sierra 31.5 mm (1.240 in) ab — pruefen",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Sierra MatchKing 175 gr", g: 175, bcG1: 0.505, bcG7: 0.250, v0: null, barrelMm: null,
      bulletLengthMm: 31.55, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "federalpremium.com", sourceNote: "Komponente",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } },
    { n: "Sierra MatchKing 300 gr (.338)", g: 300, bcG1: 0.755, bcG7: 0.383, v0: null, barrelMm: null,
      bulletLengthMm: 43.18, mrd: null, gee: null, generic: true, verified: false,
      sourceUrl: "apexload.pro / brasscases.eu", sourceNote: "Komponente, Kaliber .338 — gehoert nicht nach .308, bitte in eigene Gruppe verschieben",
      ref: { distances: [], v: [], e: [] }, dropCm: { distances: [], values: [], zero: null } }
  ]
};