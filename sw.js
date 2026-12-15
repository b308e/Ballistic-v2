/* ============================================================================
   sw.js — Service Worker der Sniper-Ballistik-PWA
   ----------------------------------------------------------------------------
   Cache-Version: sniper-v0.144  (Stand: 2026-12-15, App v1.5.0)

   Änderung v0.144 (App v1.5.0):
     - Physik-Schulung (Sektion 'training'): isolierte Effekt-Simulationen
       (Coriolis, Eoetvoes, Spin Drift, Transsonik, Wind, Dichte, Neigung)
       mit Delta-Kurven, Impact-Diagramm, Δ-Modus im Haupt-Chart und
       Effekt-Marker in der ZF-Simulation. Neue Module ux-training*.js im Precache

   Änderung v0.143 (App v1.4.1): Tiefenpruefung-Fixes (8 Agenten, s. Bericht)
     - Miller-Sg mit T/P-Wetterkorrektur (statt Hoehen-Exponentialformel,
       +38 % Fehler bei 3000 m behoben); Legacy-Miller Druckfaktor invertiert korrigiert
     - ISA-Fallback erreichbar: pressureHpa/tempC optional in solve4DOF;
       App nutzt ISA-Druck bei nur gesetzter Hoehe; Range-Checks (Lat/Incl/Wind/Sicht)
     - DB: 6mm ARC ref.v entfernt, Norma ODIN .308 ref.e neu berechnet, GEE/MRD dokumentiert

   Änderung v0.142 (App v1.4.0):
     - Neuer Startbildschirm (home) als Default: Hero-Turm-Korrekturen,
       Wind-Dial, Wetter kompakt, Drop-Chart im Hero-Slot; Waffe & Patrone
       im eigenen Rechner-Tab. Dark-Mode-Designsystem in style.css (Absch. 19)

   Änderung v0.141 (App v1.3.0):
     - Punkt 4: Lauflänge→v0-Korrektur, Drallrichtung im Profil; Punkt 5:
       Referenz-Lauf-Linie/-Tabelle mit Δ Lauf; Punkt 6: Effekt-Linien
       (Coriolis/Spin Drift/Eötvös) im Chart; Punkt 7: Eigene Laborierungen
       (Envelope customAmmo); Punkt 8: BC-Schätzung aus Messwerten
       (ballistics-bc-estimate.js neu im Precache); Punkt 9.2: Bluetooth-
       Trennung bei Tab-Wechsel
   Strategie:
     - Navigation (HTML):  Network-first, Offline-Fallback auf gecachtes index.html
     - sw.js selbst:       Network-first, damit die Versions-Karte frisch liest
     - App-Assets:         Cache-first (Version-Bump bei JEDEM Release Pflicht!)
     - Wetter-APIs:        werden NIE gecacht (immer live, Offline = Fehlermeldung)
   Install ist fehlertolerant: einzelne fehlende Assets (z. B. Icons) verhindern
   nicht die Offline-Fähigkeit der Kern-App.
   WORKFLOW BEI UPDATES: CACHE_VERSION hochzählen -> pushen -> Seite neu laden.

   Änderung v0.140 (2026-12-13):
     - Langwaffen-DB auf 2026-12-13-aus-CSV-v4 aktualisiert (AmmoDB.csv des
       Nutzers, 169 Einträge / 63 Kaliber; Merge mit dokumentierten Alt-
       Auflösungen, 5 neue Daten-Kaliber, Komponenten .338-Gruppe)

   Änderung v0.139 (2026-12-13):
     - UX-Module werden wieder von index.html geladen (advanced/windage/reticle)
     - ux-bluetooth.js neu im Precache; app.js rendert #bt-settings und ruft
       runOnBoot()/refresh() (Modul-Vertrag ux-bluetooth.js)
     - app.js: IIFE-Scope-Fix (Boot-Absturz durch Render-Funktionen außerhalb
       der Closure behoben)

   Änderung v0.135 (App v1.2.0):
     - ballistics-4dof.js in den Precache aufgenommen (4DOF-Engine v2.1.0,
       wird ab index.html v1.2.0 an Position 2 der Skriptkette geladen)
     - ux-advanced.js / ux-windage.js / ux-reticle.js ergänzt: wurden von
       index.html geladen, fehlten aber im Precache (Offline-Lücke)
     - ballistics.js: echte BRL/JBM-Cd-Tabellen + cd(form,mach) für die 4DOF-Engine
   ========================================================================== */
'use strict';

var CACHE_VERSION = 'sniper-v0.144';
var CACHE_NAME = 'sniper-' + CACHE_VERSION;

/* Alle App-Assets relativ zum SW-Scope (funktioniert auf GitHub Pages
   unter /Ballistic-v2/ ebenso wie auf localhost oder eigener Domain).
   Reihenfolge spiegelt die Ladekette aus index.html:
   Engine -> 4DOF -> DB -> App -> UX. */
var PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './ballistics.js',
  './ballistics-4dof.js',
  './ballistics-bc-estimate.js',
  './ammo-db-long.js',
  './ammo-db-short.js',
  './app.js',
  './ux-training.js',
  './ux-training-chart.js',
  './ux-training-impact.js',
  './ux-advanced.js',
  './ux-windage.js',
  './ux-reticle.js',
  './ux-bluetooth.js',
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
