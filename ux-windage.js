/* ============================================================================
   UX-ERWEITERUNG: SEITENWIND-KORREKTUR (Windage) v2.0.0
   ----------------------------------------------------------------------------
   Architektur (sauber, eine Wahrheit):
     - app.js stellt window.SniperData bereit (berechnete Zeilen + Setup).
     - Dieses Modul liest daraus. Es parst NICHT die Ergebnistabelle und ruft
       NICHT selbst die Engine auf. Keine zweite Wahrheit.
     - Korrektur: Abdrift (windageCm, + = rechts) -> mil -> Klicks.
       Konvention: + Abdrift = Geschoss rechts => Korrektur LINKS (negativ).
     - Eigener Trim (± Klicks), persistiert, wirkt auf alle Distanzen.
     - Eigenes Panel mit Live-Readout der Windkomponenten, Referenzdistanz
       und Tabelle (Distanz / Abdrift / mil / Klicks korrigiert).
   Benötigt: app.js v2.1.0 (window.SniperData). Ohne SniperData -> Hinweis.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__sniperWindageMounted) return;
  window.__sniperWindageMounted = true;

  var STORE_KEY = 'sniperUxWindage.v2';
  var MIL_PER_MOA = 0.2908882086657216;
  var st = { trim: 0, ref: 0 };
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      var p = JSON.parse(raw);
      if (p && isFinite(p.trim)) st.trim = p.trim;
      if (p && isFinite(p.ref)) st.ref = p.ref;
    }
  } catch (e) {}

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function DE() { return (document.documentElement.lang || 'de').toLowerCase().indexOf('de') === 0; }
  function L(de, en) { return DE() ? de : en; }

  function num(v) {
    if (v === null || v === undefined) return null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  /* Klickwert in MIL aus dem Setup (kein Text-Parsing mehr). */
  function clickMil() {
    var d = window.SniperData;
    if (!d) return 0.1;
    return d.clickUnit === 'moa25' ? 0.25 * MIL_PER_MOA : 0.1;
  }

  /* Anzeige-Umrechnung aus dem Setup. */
  function isImp() { return window.SniperData && window.SniperData.units === 'imperial'; }
  function dispDist(m) { return isImp() ? (m / 0.9144) : m; }
  function distUnit() { return isImp() ? 'yd' : 'm'; }
  function dispLen(cm) { return isImp() ? (cm / 2.54) : cm; }
  function lenUnit() { return isImp() ? 'in' : 'cm'; }
  function fmt1(n) { return (n === null || !isFinite(n)) ? '–' : (Math.round(n * 10) / 10).toFixed(1); }

  /* Live-Wind aus den Eingabefeldern (nur Readout, keine Bahnrechnung). */
  function wind() {
    var sp = num((document.querySelector('[data-field="env.windSpeed"]') || {}).value) || 0;
    var unitEl = document.querySelector('[data-field="env.windUnit"]');
    var unit = unitEl ? unitEl.value : 'ms';
    if (unit === 'kmh') sp = sp / 3.6;
    var ang = num((document.querySelector('input[data-field="env.windAngleDeg"]') || {}).value) || 0;
    var rad = ang * Math.PI / 180;
    return { speed: sp, angle: ang, cross: sp * Math.sin(rad), head: sp * Math.cos(rad) };
  }

  /* Zeilen aus SniperData (eine Wahrheit). */
  function rows() {
    var d = window.SniperData;
    if (!d || !d.A || !Array.isArray(d.A.rows)) return [];
    var out = [];
    for (var i = 0; i < d.A.rows.length; i++) {
      var r = d.A.rows[i];
      if (r.unreachable) continue;
      if (r.d > 0 && typeof r.windageCm === 'number' && isFinite(r.windageCm)) {
        out.push({ d: r.d, drift: r.windageCm });
      }
    }
    return out;
  }

  /* Korrektur in Klicks: + Abdrift (rechts) => Korrektur links (negativ). */
  function corrClicks(d, driftCm, cm) {
    if (!d || d <= 0) return null;
    var mil = (driftCm * 10) / d;      // cm -> mil: mil = cm*10/m
    return -(mil / cm);
  }
  function dirTxt(c) { return c < -0.005 ? 'L' : c > 0.005 ? 'R' : '·'; }
  function dirLong(c) {
    return c < -0.005 ? L('links', 'left') : c > 0.005 ? L('rechts', 'right') : L('keine', 'none');
  }

  /* --- Panel -------------------------------------------------------------- */
  function mountPanel() {
    if (document.getElementById('ux-windage')) return;
    var sec = document.getElementById('sec-calc');
    var results = document.getElementById('results');
    if (!sec || !results) return;
    if (!document.querySelector('.result-card')) return;

    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'ux-windage';
    card.innerHTML =
      '<h3>' + L('Seitenwind-Korrektur', 'Crosswind Correction') + '</h3>' +
      '<div class="chips" id="ux-wchips"></div>' +
      '<div class="version-hero" style="margin-top:10px">' +
        '<div class="version-badge" id="ux-whero">–</div>' +
        '<div class="version-meta"><span id="ux-wdir">–</span>' +
        '<span>' + L('Korrektur bei Referenzdistanz (inkl. Trim)', 'Correction at reference distance (incl. trim)') + '</span></div>' +
      '</div>' +
      '<div class="chart-controls">' +
        '<span class="control-label">' + L('Referenz', 'Reference') + '</span>' +
        '<select class="input" id="ux-wref"></select>' +
        '<span class="control-label">Trim</span>' +
        '<button type="button" class="btn btn-small" data-wtrim="-0.5">−0.5</button>' +
        '<b class="num" id="ux-wtrim" style="min-width:64px;text-align:center">+0.0</b>' +
        '<button type="button" class="btn btn-small" data-wtrim="0.5">+0.5</button>' +
        '<button type="button" class="btn btn-small btn-ghost" id="ux-wreset">' + L('Nullen', 'Zero') + '</button>' +
      '</div>' +
      '<div class="table-scroll"><table class="data-table" style="min-width:380px">' +
        '<thead><tr><th>' + L('Distanz', 'Distance') + ' (' + distUnit() + ')</th>' +
        '<th>' + L('Abdrift', 'Drift') + ' (' + lenUnit() + ')</th>' +
        '<th>mil</th><th>' + L('Klicks korrigiert', 'Clicks corrected') + '</th></tr></thead>' +
        '<tbody id="ux-wbody"></tbody></table></div>' +
      '<p class="hint">' + L('Konvention: + Abdrift = Geschoss nach rechts → Korrektur links (L). Trim + = Korrektur nach rechts, wirkt auf alle Distanzen und bleibt gespeichert.', 'Convention: + drift = bullet right → correct left (L). Trim + = correction right, applies to all distances and is saved.') + '</p>';

    // Als Geschwister NACH #results einfügen: überlebt renderResults(),
    // weil nur #results.innerHTML ersetzt wird, nicht der Elternknoten.
    results.insertAdjacentElement('afterend', card);

    card.addEventListener('click', function (ev) {
      var t = ev.target.closest && ev.target.closest('[data-wtrim]');
      if (t) { st.trim = Math.round((st.trim + parseFloat(t.getAttribute('data-wtrim'))) * 10) / 10; save(); updatePanel(); return; }
      if (ev.target.id === 'ux-wreset') { st.trim = 0; save(); updatePanel(); }
    });
    card.addEventListener('change', function (ev) {
      if (ev.target.id === 'ux-wref') { st.ref = parseInt(ev.target.value, 10) || 0; save(); updatePanel(); }
    });
  }

  function updatePanel() {
    var card = document.getElementById('ux-windage');
    if (!card) { mountPanel(); card = document.getElementById('ux-windage'); }
    if (!card) return;

    if (!window.SniperData) {
      card.innerHTML = '<h3>' + L('Seitenwind-Korrektur', 'Crosswind Correction') + '</h3>' +
        '<div class="notice notice-warn">' + L('app.js v2.1 erforderlich (window.SniperData fehlt).', 'app.js v2.1 required (window.SniperData missing).') + '</div>';
      return;
    }

    var w = wind(), cm = clickMil(), rs = rows();

    var chips = document.getElementById('ux-wchips');
    if (chips) chips.innerHTML =
      '<span class="chip"><span class="chip-label">' + L('Seitenwind', 'Crosswind') + '</span><span class="chip-value">' + fmt1(Math.abs(w.cross)) + ' m/s ' + (w.cross > 0.01 ? L('von rechts', 'from right') : w.cross < -0.01 ? L('von links', 'from left') : '–') + '</span></span>' +
      '<span class="chip"><span class="chip-label">' + L('Längswind', 'Head/Tail') + '</span><span class="chip-value">' + fmt1(Math.abs(w.head)) + ' m/s ' + (w.head > 0.01 ? L('Gegenwind', 'head') : w.head < -0.01 ? L('Rückenwind', 'tail') : '–') + '</span></span>' +
      '<span class="chip"><span class="chip-label">' + L('Klickwert', 'Click value') + '</span><span class="chip-value">' + (Math.round(cm * 10000) / 10000) + ' mil</span></span>';

    var sel = document.getElementById('ux-wref');
    if (sel) {
      var opts = rs.map(function (r) { return '<option value="' + r.d + '">' + Math.round(dispDist(r.d)) + ' ' + distUnit() + '</option>'; }).join('');
      if (sel.innerHTML !== opts) sel.innerHTML = opts;
      if (!st.ref || !rs.some(function (r) { return r.d === st.ref; })) st.ref = rs.length ? rs[Math.min(2, rs.length - 1)].d : 0;
      sel.value = String(st.ref);
    }

    var hero = document.getElementById('ux-whero'), dir = document.getElementById('ux-wdir');
    var row = null;
    for (var i = 0; i < rs.length; i++) if (rs[i].d === st.ref) row = rs[i];
    if (row) {
      var corr = corrClicks(row.d, row.drift, cm) + st.trim;
      if (hero) hero.textContent = fmt1(Math.abs(corr)) + ' ' + dirTxt(corr);
      if (dir) dir.textContent = L('Klicks nach ', 'clicks ') + dirLong(corr) + ' · ' + fmt1(Math.abs(corr) * cm) + ' mil';
    } else {
      if (hero) hero.textContent = '–';
      if (dir) dir.textContent = L('Keine berechneten Werte – BC/V0 prüfen.', 'No computed values – check BC/V0.');
    }

    var tb = document.getElementById('ux-wtrim');
    if (tb) tb.textContent = (st.trim >= 0 ? '+' : '') + fmt1(st.trim);

    var body = document.getElementById('ux-wbody');
    if (body) body.innerHTML = rs.map(function (r) {
      var base = corrClicks(r.d, r.drift, cm);
      if (base === null) return '<tr><td>' + Math.round(dispDist(r.d)) + '</td><td>–</td><td>–</td><td>–</td></tr>';
      var corr = base + st.trim;
      return '<tr><td>' + Math.round(dispDist(r.d)) + '</td><td>' + fmt1(dispLen(r.drift)) + '</td>' +
        '<td>' + fmt1(Math.abs(base) * cm) + '</td>' +
        '<td><span class="strong">' + fmt1(Math.abs(corr)) + ' ' + dirTxt(corr) + '</span></td></tr>';
    }).join('') || '<tr><td colspan="4">–</td></tr>';
  }

  /* --- Lifecycle ---------------------------------------------------------- */
  function schedule() { requestAnimationFrame(updatePanel); }

  // Panel neu mounten, wenn buildShell() den DOM neu aufbaut (Theme/Sprache/Ansicht).
  new MutationObserver(function () {
    if (!document.getElementById('ux-windage')) mountPanel();
    updatePanel();
  }).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });

  // Live-Update bei Wind-/Klickwert-Änderung (nach dem app.js-Render).
  ['input', 'change'].forEach(function (evt) {
    document.addEventListener(evt, function (ev) {
      var f = ev.target.getAttribute && ev.target.getAttribute('data-field');
      if (f && (/wind/i.test(f) || /clickUnit/.test(f))) requestAnimationFrame(updatePanel);
    });
  });

  schedule();
})();