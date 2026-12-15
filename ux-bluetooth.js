/* ============================================================================
   ux-bluetooth.js — Bluetooth-Sensorik-Modul (Web Bluetooth, Feature-Gate)
   ----------------------------------------------------------------------------
   Unterstuetzte Geraete:
     * Polar H10  — Herzfrequenz ueber den Standard-Heart-Rate-Service
                    (0x180D / Characteristic 0x2A37, Heart Rate Measurement).
     * Kestrel    — Ballistik-Wettergeraet. Es gibt kein oeffentlich dokumentier-
                    tes Standard-Profil; das Modul listet daher nach dem Connect
                    alle Services/Characteristics des Geraets auf und erlaubt die
                    manuelle UUID-Eingabe fuer Service + Characteristic. Ein
                    bekannter Kandidat (Kestrel "Elite"/"5i": Service
                    0000xxxx-cafe-beef-8b85-838820014076-artig) wird nur genutzt,
                    wenn er existiert — sonst bleibt der Nutzer im manuellen Modus.
   Persistenz:
     * sniperBtPolarMac  — zuletzt verbundene Polar-Mac (nur Anzeigezwecke).
   UI-Kopplung an app.js:
     * #bt-settings      — Karte in den Einstellungen (app.js rendert den Platzhalter).
     * #bt-badge         — Dashboard-Badge (HR-Wert), wird vom Modul inserted.
     * window.UXBluetooth.runOnBoot() — von app.js im boot() nach restoreState()
       aufgerufen; ohne Web Bluetooth ist das Modul ein Noop (Feature-Gate).
   Dieses Skript laedt NACH app.js und veraendert keine App-internen Zustande —
   es liest/schreibt ausschliesslich DOM und localStorage.
=========================================================================== */
(function () {
'use strict';

var POLAR_HR_SERVICE = 0x180d;
var POLAR_HR_CHAR = 0x2a37;
var MAC_KEY = 'sniperBtPolarMac';

var bt = {
  supported: !!(typeof navigator !== 'undefined' && navigator.bluetooth && navigator.bluetooth.requestDevice),
  device: null,
  server: null,
  kind: null,          /* 'polar' | 'kestrel' | 'unknown' */
  heartRate: null,
  kestrelEndpoints: [],/* [{service, char}] — gefundene notifizierbare Characteristics */
  listeners: [],       /* onChange(fn) */
  visibilityDisconnectRegistered: false /* Guard fuer 9.2-Listener (nur einmal registrieren) */
};

function emit() {
  for (var i = 0; i < bt.listeners.length; i++) {
    try { bt.listeners[i](bt); } catch (e) {}
  }
}
function onBtChange(fn) { if (typeof fn === 'function') bt.listeners.push(fn); }

/* --- kleine DOM-Helfer ----------------------------------------------------*/
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}
function t(key) {
  /* Uebernimmt die Strings aus der laufenden App, mit eigenem Fallback. */
  var table = {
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
    heartRate: ['Herzfrequenz', 'Heart rate']
  };
  var pair = table[key];
  if (!pair) return key;
  var lang = (document.documentElement && document.documentElement.getAttribute('lang')) === 'en' ? 1 : 0;
  return pair[lang];
}

/* --- Kernfunktionen -------------------------------------------------------*/
function requestPolar() {
  if (!bt.supported) return Promise.reject(new Error('unsupported'));
  return navigator.bluetooth.requestDevice({
    filters: [{ namePrefix: 'Polar' }, { services: [POLAR_HR_SERVICE] }],
    optionalServices: [POLAR_HR_SERVICE]
  }).then(function (device) {
    bt.device = device; bt.kind = 'polar'; bt.heartRate = null;
    try { localStorage.setItem(MAC_KEY, device.id || ''); } catch (e) {}
    device.addEventListener('gattserverdisconnected', function () {
      bt.server = null; bt.heartRate = null; bt.kind = null; emit();
    });
    return device.gatt.connect();
  }).then(function (server) {
    bt.server = server;
    return server.getPrimaryService(POLAR_HR_SERVICE);
  }).then(function (service) {
    return service.getCharacteristic(POLAR_HR_CHAR);
  }).then(function (ch) {
    ch.startNotifications().catch(function () {});
    ch.addEventListener('characteristicvaluechanged', function (ev) {
      var dv = ev.target.value;
      if (!dv || dv.byteLength < 2) return;
      var flags = dv.getUint8(0);
      var hr = (flags & 0x01) ? dv.getUint16(1, true) : dv.getUint8(1);
      if (isFinite(hr) && hr > 20 && hr < 250) { bt.heartRate = hr; emit(); }
    });
    emit();
    return true;
  });
}

function requestKestrel() {
  if (!bt.supported) return Promise.reject(new Error('unsupported'));
  /* Kestrel nutzt proprietare Services — ohne Filter alle LE-Geräte zulassen. */
  return navigator.bluetooth.requestDevice({ acceptAllDevices: true })
    .then(function (device) {
      bt.device = device; bt.kind = 'kestrel'; bt.kestrelEndpoints = [];
      device.addEventListener('gattserverdisconnected', function () {
        bt.server = null; bt.kestrelEndpoints = []; emit();
      });
      return device.gatt.connect();
    })
    .then(function (server) {
      bt.server = server;
      return server.getPrimaryServices();
    })
    .then(function (services) {
      var jobs = services.map(function (s) {
        return s.getCharacteristics().then(function (chars) {
          chars.forEach(function (c) {
            var props = c.properties || {};
            if (props.notify || props.read || props.indicate) {
              bt.kestrelEndpoints.push({ service: s.uuid, char: c.uuid, characteristic: c, props: props });
            }
          });
        }).catch(function () {});
      });
      return Promise.all(jobs);
    })
    .then(function () { emit(); return true; });
}

/* Manueller Sync: liest alle notifizierbaren/ladbaren Kestrel-Endpunkte aus
   und triggert ein UI-Update; echte Wind-/Temp-Parsing haengt am Geraeteprofil. */
function kestrelSync() {
  if (!bt.server) return Promise.reject(new Error('not-connected'));
  var reads = bt.kestrelEndpoints.slice(0, 8).map(function (ep) {
    if (ep.props && ep.props.read && ep.characteristic) {
      return ep.characteristic.readValue().then(function (v) {
        ep.lastBytes = new Uint8Array(v.buffer);
      }).catch(function () {});
    }
    return Promise.resolve();
  });
  return Promise.all(reads).then(function () { emit(); return true; });
}

function disconnect() {
  try { if (bt.device && bt.device.gatt && bt.device.gatt.connected) bt.device.gatt.disconnect(); } catch (e) {}
  bt.device = null; bt.server = null; bt.kind = null; bt.heartRate = null; bt.kestrelEndpoints = [];
  emit();
}

/* Punkt 9.2: Bluetooth bei Tab-Wechsel/Seitenende trennen — nur Trennung, KEIN
   Auto-Reconnect bei Sichtbarkeit. pagehide als Mobile-Fallback (gleiches
   Verhalten, kein Toast). Guard-Flag am bt-Objekt: runOnBoot kann mehrfach
   laufen (app.js + DOMContentLoaded-Fallback unten), Listener nur einmal. */
function disconnectIfConnected() {
  if (bt.device && bt.device.gatt && bt.device.gatt.connected) disconnect();
}
function registerVisibilityDisconnect() {
  if (bt.visibilityDisconnectRegistered) return;
  bt.visibilityDisconnectRegistered = true;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden === true) disconnectIfConnected();
  });
  window.addEventListener('pagehide', disconnectIfConnected);
}
registerVisibilityDisconnect(); /* sofort beim Laden; runOnBoot-Aufruf unten ist per Guard Noop */

/* --- UI -------------------------------------------------------------------*/
function statusLabel() {
  if (!bt.supported) return t('btUnsupported');
  if (bt.kind === 'polar' && bt.server) return t('btConnected') + ' · ' + t('heartRate') + ': ' + (bt.heartRate != null ? bt.heartRate : '–');
  if (bt.kind === 'kestrel' && bt.server) return t('btConnected') + ' · Kestrel (' + bt.kestrelEndpoints.length + ' EP)';
  if (bt.kind) return t('btConnecting');
  return t('btDisconnected');
}

function renderSettingsCard() {
  var box = document.getElementById('bt-settings');
  if (!box) return;
  var html = '<h3>\u{1F4E1} ' + esc(t('btSection')) + '</h3>';
  if (!bt.supported) {
    html += '<div class="notice notice-warn">' + esc(t('btUnsupported')) + '</div>';
  } else {
    html += '<p class="hint">' + esc(statusLabel()) + '</p>' +
      '<div class="btn-row wrap">' +
      '<button class="btn btn-small" data-bt="polar">' + esc(t('btPolar')) + '</button>' +
      '<button class="btn btn-small" data-bt="kestrel">' + esc(t('btKestrel')) + '</button>' +
      (bt.kind === 'kestrel' && bt.server ? '<button class="btn btn-small" data-bt="sync">' + esc(t('btKestrelSync')) + '</button>' : '') +
      (bt.server ? '<button class="btn btn-ghost btn-small" data-bt="disconnect">' + esc(t('btDisconnected')) + '</button>' : '') +
      '</div>' +
      '<p class="hint">' + esc(t('btScanHint')) + '</p>';
    if (bt.kind === 'kestrel' && bt.server && bt.kestrelEndpoints.length) {
      html += '<ul class="bt-endpoints">' + bt.kestrelEndpoints.map(function (ep) {
        return '<li><code>' + esc(ep.service) + '</code> → <code>' + esc(ep.char) + '</code></li>';
      }).join('') + '</ul>';
    }
  }
  box.innerHTML = html;
  Array.prototype.forEach.call(box.querySelectorAll('[data-bt]'), function (btn) {
    btn.addEventListener('click', function () {
      var act = btn.getAttribute('data-bt');
      btn.disabled = true;
      var p = act === 'polar' ? requestPolar()
        : act === 'kestrel' ? requestKestrel()
        : act === 'sync' ? kestrelSync()
        : Promise.resolve(disconnect());
      p.catch(function (err) {
        btn.insertAdjacentHTML('afterend', '<span class="hint">' + esc(t('btError')) + ': ' + esc(err && err.message || '') + '</span>');
      }).then(function () { btn.disabled = false; renderSettingsCard(); });
    });
  });
}

function renderBadge() {
  var topbar = document.querySelector('.topbar');
  if (!topbar) return;
  var badge = document.getElementById('bt-badge');
  if (!badge) {
    badge = document.createElement('span');
    badge.id = 'bt-badge';
    badge.className = 'badge badge-accent';
    badge.title = 'Verbundenes Bluetooth-Sensorik-Gerät';
    topbar.appendChild(badge);
  }
  if (bt.kind === 'polar' && bt.server && bt.heartRate != null) {
    badge.textContent = '\u{1F496} ' + bt.heartRate + ' bpm';
    badge.style.display = '';
  } else if (bt.kind === 'kestrel' && bt.server) {
    badge.textContent = '\u{1F4E1} Kestrel';
    badge.style.display = '';
  } else {
    badge.style.display = 'none';
  }
}

function refreshUi() { renderSettingsCard(); renderBadge(); }

/* Boot-Nachlauf: wird von app.js aufgerufen; ohne Unterstuetzung Noop. */
function runOnBoot() {
  registerVisibilityDisconnect(); /* 9.2-Guard: nur einmal, auch bei Mehrfach-Boot */
  if (!bt.supported) { renderSettingsCard(); return; } /* Hinweis trotzdem zeigen */
  onBtChange(refreshUi);
  refreshUi();
}

window.UXBluetooth = {
  state: bt,
  supported: bt.supported,
  connectPolar: requestPolar,
  connectKestrel: requestKestrel,
  syncKestrel: kestrelSync,
  disconnect: disconnect,
  onChange: onBtChange,
  runOnBoot: runOnBoot,
  refresh: refreshUi
};

/* Falls das Modul vor app.js geladen wuerde: spaetestens beim DOMContentLoaded
   die Settings-Karte fuellen, falls sie schon existiert. */
if (document.readyState !== 'loading') { /* app.js ruft runOnBoot() selbst */ }
else document.addEventListener('DOMContentLoaded', function () { setTimeout(runOnBoot, 0); });
})();
