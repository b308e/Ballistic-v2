/* ============================================================================
   ux-advanced.js — Wind-Ring, Drop-Kurve, Sensor-Overlay, Einstellungen v2.1.0
   Datenquelle Chart: window.SniperData. Kein DOM-Parsing der Tabelle.
   Kurve: dropCm positiv = tief, y-Achse waechst nach unten (Geschossfall).
   Alle DOM-Writes geguardet + Render-Budget gegen Observer-Kaskaden.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__sniperUxMounted) return;
  window.__sniperUxMounted = true;

  var UX_KEY = 'sniperUx.v1';
  var prefs = { sensorSecs: 5, tiltZero: 0 };
  function savePrefs() { try { localStorage.setItem(UX_KEY, JSON.stringify(prefs)); } catch (e) {} }
  try {
    var raw = localStorage.getItem(UX_KEY);
    var pp = raw ? JSON.parse(raw) : null;
    if (pp) {
      if (pp.sensorSecs >= 2 && pp.sensorSecs <= 10) prefs.sensorSecs = pp.sensorSecs;
      var tz = parseFloat(String(pp.tiltZero).replace(',', '.'));
      if (isFinite(tz)) prefs.tiltZero = Math.max(-60, Math.min(60, tz));
    }
    if (!pp || !isFinite(parseFloat(String(pp.tiltZero)))) {
      var lg = parseFloat(String(localStorage.getItem('sniperTiltZero') || '').replace(',', '.'));
      if (isFinite(lg)) { prefs.tiltZero = Math.max(-60, Math.min(60, lg)); savePrefs(); }
    }
  } catch (e) {}

  function DE() { return (document.documentElement.lang || 'de').toLowerCase().indexOf('de') === 0; }
  function L(a, b) { return DE() ? a : b; }
  function cssVar(n, f) { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || f; }
  function setHTML(el, h) { if (el && el.innerHTML !== h) el.innerHTML = h; }
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function setVal(el, v) { if (el && el.value !== v) el.value = v; }
  function setHidden(el, v) { if (el && el.hidden !== v) el.hidden = v; }

  var budget = { n: 0, t0: 0, off: 0 };
  function allow() {
    var now = Date.now();
    if (now < budget.off) return false;
    if (now - budget.t0 > 250) { budget.t0 = now; budget.n = 0; }
    if (++budget.n > 24) { budget.off = now + 2000; console.warn('[ux-advanced] Kaskade gestoppt'); return false; }
    return true;
  }

  function appVersion() { var m = document.querySelector('meta[name="app-version"]'); return m && m.content ? m.content : '2.1.0'; }
  function toast(msg) {
    var r = document.getElementById('toast-root');
    if (!r) { r = document.createElement('div'); r.id = 'toast-root'; r.setAttribute('aria-live', 'polite'); document.body.appendChild(r); }
    var el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; r.appendChild(el);
    setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 320); }, 2600);
  }
  function fireField(inp, v) { inp.value = String(v); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); }
  function isImp() { return !!(window.SniperData && window.SniperData.units === 'imperial'); }

  /* ---------------------------------------------------------- A) WIND-RING */
  function dialSVG() {
    var s = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="dial-face" cx="60" cy="60" r="57"/><circle class="dial-ring-inner" cx="60" cy="60" r="44"/>';
    for (var a = 0; a < 360; a += 15) {
      var mj = a % 45 === 0, r1 = mj ? 48 : 51, rad = (a - 90) * Math.PI / 180;
      s += '<line class="dial-tick' + (mj ? ' major' : '') + '" x1="' + (60 + r1 * Math.cos(rad)).toFixed(2) + '" y1="' + (60 + r1 * Math.sin(rad)).toFixed(2) + '" x2="' + (60 + 55 * Math.cos(rad)).toFixed(2) + '" y2="' + (60 + 55 * Math.sin(rad)).toFixed(2) + '"/>';
    }
    [[0, '0', ' head'], [90, '90', ''], [180, '180', ''], [270, '270', '']].forEach(function (c) {
      var rad = (c[0] - 90) * Math.PI / 180;
      s += '<text class="dial-cardinal' + c[2] + '" x="' + (60 + 37 * Math.cos(rad)).toFixed(2) + '" y="' + (60 + 37 * Math.sin(rad)).toFixed(2) + '">' + c[1] + '</text>';
    });
    s += '<g class="dial-rotor"><line class="dial-tail" x1="60" y1="14" x2="60" y2="6"/><line class="dial-arrow" x1="60" y1="16" x2="60" y2="40"/><path class="dial-arrow-head" d="M60 46 L55.5 37 L64.5 37 Z"/><circle class="dial-handle" cx="60" cy="10" r="6.5"/></g><circle class="dial-hub" cx="60" cy="60" r="5"/></svg>';
    return s;
  }

  function mountWindDial() {
    var range = document.querySelector('input.range[data-field="env.windAngleDeg"]');
    if (!range) return;
    /* Nur EIN Dial: der erste Range-Treffer ist das Home-Panel (vor Calc im DOM).
       Nach dem Ersetzen dieses Inputs wuerde der Calc-Range zum "ersten" Treffer
       und ein zweites Dial (mit Duplikat-ID) erzeugen -- daher frueh raus. */
    if (document.getElementById('ux-wind-dial')) return;
    var field = range.closest ? range.closest('.field') : null;
    /* Home-Panel evtl. ohne .field (nur Labels um die Inputs): dann ist das
       Elternelement des Range-Inputs der Einfuegepunkt (replaceWith unten). */
    var host = field || range.parentElement;
    if (!host || host.dataset.uxWind) return;
    host.dataset.uxWind = '1';
    if (field) field.classList.add('wind-cell');
    var cur = parseFloat(range.value) || 0;
    var lay = document.createElement('div');
    lay.className = 'wind-layout';
    lay.innerHTML =
      '<div class="wind-dial" id="ux-wind-dial" role="slider" tabindex="0" aria-label="' + L('Windrichtung in Grad', 'Wind direction in degrees') + '" aria-valuemin="0" aria-valuemax="360" aria-valuenow="' + cur + '">' + dialSVG() + '</div>' +
      '<div class="wind-side"><input class="input" type="number" inputmode="decimal" min="0" max="360" step="1" data-field="env.windAngleDeg" value="' + cur + '">' +
      '<div class="dial-quick">' + [0, 90, 180, 270].map(function (a) { return '<button type="button" class="btn btn-small" data-quick="' + a + '">' + a + '°</button>'; }).join('') + '</div>' +
      '<span class="hint">' + L('Ziehen am Ring · Pfeile = feine Schritte', 'Drag the ring · arrow keys = fine steps') + '</span></div>';
    range.replaceWith(lay);
    syncDial(cur);
  }

  function dialEls() {
    var dial = document.getElementById('ux-wind-dial');
    var input = document.querySelector('.wind-side input[data-field="env.windAngleDeg"]');
    if (!input && dial) {
      /* Fallback ohne .wind-side-Struktur: Input in der Dial-Umgebung suchen */
      var host = dial.closest ? (dial.closest('.wind-layout') || dial.parentElement) : dial.parentElement;
      if (host && host.querySelector) input = host.querySelector('input[data-field="env.windAngleDeg"]');
    }
    if (!input) input = document.querySelector('input[data-field="env.windAngleDeg"]');
    return { dial: dial,
      input: input,
      val: document.getElementById('wind-angle-val') };
  }

  function syncDial(deg) {
    var e = dialEls();
    if (!e.dial) return;
    deg = ((Math.round(deg) % 360) + 360) % 360;
    var rot = e.dial.querySelector('.dial-rotor');
    if (rot && rot.getAttribute('transform') !== 'rotate(' + deg + ' 60 60)') rot.setAttribute('transform', 'rotate(' + deg + ' 60 60)');
    if (e.dial.getAttribute('aria-valuenow') !== String(deg)) e.dial.setAttribute('aria-valuenow', deg);
    setText(e.val, deg + '°');
    if (e.input && document.activeElement !== e.input) setVal(e.input, String(deg));
    /* Weiteres Range-Input (Calc-Tab, wenn Dial im Home sitzt) nur wertmaessig
       spiegeln -- kein Event feuern, daher kein Loop mit fireField/app.js. */
    var ranges = document.querySelectorAll('input.range[data-field="env.windAngleDeg"]');
    for (var j = 0; j < ranges.length; j++) {
      if (ranges[j] !== e.input && document.activeElement !== ranges[j]) setVal(ranges[j], String(deg));
    }
    var qhost = e.dial.parentElement;
    var q = qhost ? qhost.querySelectorAll('[data-quick]') : [];
    for (var i = 0; i < q.length; i++) q[i].classList.toggle('active', parseInt(q[i].getAttribute('data-quick'), 10) === deg);
  }

  function evPoint(ev) {
    if (typeof ev.clientX === 'number') return { x: ev.clientX, y: ev.clientY };
    var t = (ev.touches && ev.touches[0]) || (ev.changedTouches && ev.changedTouches[0]);
    return t ? { x: t.clientX, y: t.clientY } : null;
  }
  function angleFrom(ev, dial) {
    var p = evPoint(ev); if (!p) return null;
    var r = dial.getBoundingClientRect(); if (!r.width || !r.height) return null;
    var dx = p.x - (r.left + r.width / 2), dy = p.y - (r.top + r.height / 2);
    if (!dx && !dy) return null;
    return ((Math.round(Math.atan2(dy, dx) * 180 / Math.PI + 90) % 360) + 360) % 360;
  }
  function bindDrag(dial) {
    if (!dial || dial.dataset.uxDragBound) return;
    dial.dataset.uxDragBound = '1';
    dial.style.touchAction = 'none'; dial.style.webkitUserSelect = 'none';
    var act = false;
    function setA(ev) { var d = angleFrom(ev, dial); if (d !== null) syncDial(d); }
    function down(ev) {
      if (act) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      act = true; if (ev.cancelable) ev.preventDefault();
      dial.classList.add('dragging');
      try { dial.setPointerCapture(ev.pointerId); } catch (e) {}
      setA(ev);
    }
    function move(ev) { if (!act) return; if (ev.cancelable) ev.preventDefault(); setA(ev); }
    function up(ev) {
      if (!act) return; act = false; dial.classList.remove('dragging');
      try { dial.releasePointerCapture(ev.pointerId); } catch (e) {}
      var d = angleFrom(ev, dial);
      if (d === null) d = parseInt(dial.getAttribute('aria-valuenow'), 10) || 0;
      syncDial(d);
      var inp = dialEls().input; if (inp) fireField(inp, d);
    }
    if (window.PointerEvent) {
      dial.addEventListener('pointerdown', down); dial.addEventListener('pointermove', move);
      dial.addEventListener('pointerup', up); dial.addEventListener('pointercancel', up);
      dial.addEventListener('lostpointercapture', up);
    } else {
      dial.addEventListener('touchstart', down, { passive: false });
      dial.addEventListener('touchmove', move, { passive: false });
      dial.addEventListener('touchend', up); dial.addEventListener('touchcancel', up);
      dial.addEventListener('mousedown', down);
      window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    }
  }
  document.addEventListener('pointerdown', function (ev) {
    var d = ev.target.closest && ev.target.closest('.wind-dial'); if (d) bindDrag(d);
  }, true);
  document.addEventListener('keydown', function (ev) {
    var d = ev.target.closest && ev.target.closest('.wind-dial'); if (!d) return;
    var cur = parseInt(d.getAttribute('aria-valuenow'), 10) || 0, step = ev.shiftKey ? 15 : 1, nx = null;
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') nx = cur + step;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') nx = cur - step;
    if (ev.key === 'Home') nx = 0;
    if (ev.key === 'End') nx = 359;
    if (nx === null) return;
    ev.preventDefault(); nx = ((nx % 360) + 360) % 360; syncDial(nx);
    var inp = dialEls().input; if (inp) fireField(inp, nx);
  });
  document.addEventListener('click', function (ev) {
    var q = ev.target.closest && ev.target.closest('[data-quick]'); if (!q) return;
    var v = parseInt(q.getAttribute('data-quick'), 10);
    syncDial(v); /* Rotor/aria/Range-Sync wie bei Drag+Keydown (fehlte hier) */
    var inp = dialEls().input; if (inp) fireField(inp, v);
  });
  /* Umgekehrte Richtung: Calc-Range bewegt -> Dial/Number-Input im Home nachziehen.
     Nur syncDial (wertmaessig, kein fireField), app.js hoert selbst auf dem Original-Event. */
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t || !t.classList || !t.classList.contains('range')) return;
    if (!t.getAttribute || t.getAttribute('data-field') !== 'env.windAngleDeg') return;
    syncDial(parseFloat(t.value) || 0);
  });

  /* --------------------------------------------------------- B) DROP-KURVE */
  var chartState = { maxD: 0, unit: 'cm', grid: true, zero: true, refs: true, deltaMode: false, off: {}, effects: { master: false, coriolis: false, spin: false, eotvos: false } };
  var chartCanvas = null, chartRO = null;
  var PAL = [
    { key: 'A', c: '--amber', fb: '#f5a524', dash: [] },
    { key: 'B', c: '--green', fb: '#38d39f', dash: [7, 4] },
    { key: 'A·DB', c: '--blue', fb: '#58a6ff', dash: [2, 4] },
    { key: 'B·DB', c: '--magenta', fb: '#e879f9', dash: [10, 4, 2, 4] }
  ];
  /* Lauf-Referenz (Coder 1, optional) + Effekt-Linien nur Datensatz A.
     Magnus bewusst KEINE eigene Linie/Farbe: magnusCm ist identisch
     spinDriftCm (ballistics-4dof.js) — ein Phaenomen, eine Linie. */
  var BARREL_REF_COLOR = '#8a94a6';
  var EFFECT_DEFS = [
    { key: 'coriolis', id: 'FX·COR', field: 'coriolisCm', de: 'Coriolis', en: 'Coriolis', color: '#4287f5', dash: [5, 4], width: 1.4 },
    { key: 'spin', id: 'FX·SPIN', field: 'spinDriftCm', de: 'Spin Drift', en: 'Spin Drift', color: '#f5a524', dash: [5, 4], width: 1.4 },
    { key: 'eotvos', id: 'FX·EOT', field: 'eotvosCm', de: 'Eötvös', en: 'Eötvös', color: '#38d39f', dash: [5, 4], width: 1.4 }
  ];
  /* Δ-Modus (Coder 3, optional): window.UXTraining.lastResult.effects[key].deltas
     = Effekt-Lauf minus Baseline. Farben/Namen sind Vertrag, keine Solver-Aufrufe. */
  var DELTA_EFFECT_DEFS = [
    { key: 'coriolis', color: '#4287f5', de: 'Coriolis', en: 'Coriolis' },
    { key: 'eotvos', color: '#38d39f', de: 'Eötvös', en: 'Eötvös' },
    { key: 'spin', color: '#f5a524', de: 'Spin Drift', en: 'Spin Drift' },
    { key: 'transsonic', color: '#9b59b6', de: 'Transsonik', en: 'Transsonic' },
    { key: 'wind', color: '#22c3d8', de: 'Wind', en: 'Wind' },
    { key: 'density', color: '#9db0c3', de: 'Dichte', en: 'Density' },
    { key: 'slope', color: '#e06c5a', de: 'Hangneigung', en: 'Slope' }
  ];
  function deltaActive() { return !!(chartState.deltaMode && window.UXTraining); }
  function deltaExagg() {
    var sel = document.getElementById('tr-exagg');
    if (sel) { var v = parseFloat(sel.value); if (isFinite(v) && v > 0) return v; }
    return 10;
  }
  function fmtExagg(n) { return String(Math.round(n * 100) / 100); }
  function trainingEffects() {
    try {
      var t = window.UXTraining; if (!t) return null;
      var lr = t.lastResult;
      if (typeof lr === 'function') { try { lr = lr(); } catch (e) { lr = null; } }
      if (!lr || typeof lr !== 'object') return null;
      return (lr.effects && typeof lr.effects === 'object') ? lr.effects : null;
    } catch (e) { return null; }
  }
  function deltaSeriesFor(entry, field, exagg) {
    var p = [], any = false;
    (entry || []).forEach(function (r) {
      if (!r || !isNum(r.d)) return;
      if (isNum(r[field])) { p.push({ d: r.d, y: r[field] * exagg }); any = true; }
      else p.push({ d: r.d, y: null });
    });
    if (!any) return [];
    while (p.length && !isNum(p[0].y)) p.shift();
    while (p.length && !isNum(p[p.length - 1].y)) p.pop();
    return p.sort(function (a, b) { return a.d - b.d; });
  }
  function collectDeltaSeries() {
    var effects = trainingEffects(); if (!effects) return [];
    var exagg = deltaExagg(), out = [], known = {};
    DELTA_EFFECT_DEFS.forEach(function (d) { known[d.key] = true; });
    var defs = DELTA_EFFECT_DEFS.slice();
    Object.keys(effects).forEach(function (k) {
      if (known[k] || !effects[k]) return;
      var pretty = k.charAt(0).toUpperCase() + k.slice(1);
      defs.push({ key: k, color: '#9db0c3', de: pretty, en: pretty });
    });
    defs.forEach(function (fx) {
      var entry = effects[fx.key];
      var deltas = Array.isArray(entry) ? entry : (entry && Array.isArray(entry.deltas) ? entry.deltas : null);
      if (!deltas || !deltas.length) return;
      var name = L(fx.de, fx.en);
      var dropPts = deltaSeriesFor(deltas, 'dDropCm', exagg);
      if (dropPts.length) out.push({ id: 'dxdrop-' + fx.key, label: name + ' ΔDrop', color: fx.color, dash: [], width: 2, pts: dropPts, ref: false, delta: true, deltaKind: 'drop' });
      var windPts = deltaSeriesFor(deltas, 'dWindCm', exagg);
      if (windPts.length) out.push({ id: 'dxwind-' + fx.key, label: name + ' ΔWind', color: fx.color, dash: [6, 4], width: 1.8, pts: windPts, ref: false, delta: true, deltaKind: 'wind' });
    });
    return out;
  }
  function convSeriesY(s, p) { return (s && s.delta) ? p.y : convY(p.y, p.d); }

  function calcPoints(co) {
    if (!co || !Array.isArray(co.rows)) return [];
    var p = [];
    for (var i = 0; i < co.rows.length; i++) {
      var r = co.rows[i];
      if (!r.unreachable && isFinite(r.dropCm)) p.push({ d: r.d, y: r.dropCm });
    }
    return p.sort(function (a, b) { return a.d - b.d; });
  }
  function refPoints(co) {
    if (!co || !co.sel || !co.sel.entry) return [];
    var dc = co.sel.entry.dropCm;
    if (!dc || !Array.isArray(dc.distances) || !Array.isArray(dc.values)) return [];
    var p = [];
    for (var i = 0; i < dc.distances.length; i++) {
      var d = dc.distances[i], v = dc.values[i];
      if (isFinite(d) && isFinite(v)) p.push({ d: d, y: v });
    }
    p.sort(function (a, b) { return a.d - b.d; });
    if (!p.length) return [];
    if (p[p.length - 1].y < 0) p = p.map(function (q) { return { d: q.d, y: -q.y }; });
    return p;
  }
  function isNum(v) { return v !== null && v !== undefined && isFinite(v); } /* isFinite(null) waere true */
  function barrelRefPoints(co) {
    var raw = (co && Array.isArray(co.refRows)) ? co.refRows : (window.SniperData && Array.isArray(window.SniperData.refRows) ? window.SniperData.refRows : null);
    if (!raw) return [];
    var p = [];
    raw.forEach(function (r) {
      if (!r) return;
      var d = isNum(r.d) ? r.d : r.distance, y = r.dropCm;
      if (isNum(d) && isNum(y)) p.push({ d: d, y: y });
    });
    return p.sort(function (a, b) { return a.d - b.d; });
  }
  function effectPoints(co, field) {
    if (!co || !Array.isArray(co.rows)) return [];
    var p = [], any = false;
    co.rows.forEach(function (r) {
      if (!r || !isNum(r.d)) return;
      if (isNum(r[field])) { p.push({ d: r.d, y: r[field] }); any = true; }
      else p.push({ d: r.d, y: null }); /* null = Luecke, keine Linie darueber */
    });
    if (!any) return [];
    while (p.length && !isNum(p[0].y)) p.shift();
    while (p.length && !isNum(p[p.length - 1].y)) p.pop();
    return p.sort(function (a, b) { return a.d - b.d; });
  }
  function barrelDelta(vis, maxD) {
    var user = null, ref = null;
    (vis || []).forEach(function (s) { if (s.id === 'A') user = s; if (s.barrelRef) ref = s; });
    if (!user || !ref) return null;
    var best = null;
    user.pts.forEach(function (p) {
      if (p.d > maxD || !isNum(p.y)) return;
      var rp = null, bd = Infinity;
      ref.pts.forEach(function (q) {
        if (q.d > maxD || !isNum(q.y)) return;
        var dd = Math.abs(q.d - p.d);
        if (dd < bd) { bd = dd; rp = q; }
      });
      if (!rp || bd > 1) return; /* nur gemeinsame Distanzen (Toleranz 1 m) */
      if (!best || p.d > best.d) best = { d: p.d, y: p.y, delta: p.y - rp.y };
    });
    return best;
  }
  function collectSeries() {
    var d = window.SniperData; if (!d) return [];
    var out = [];
    [['A', d.A, 0], ['B', d.B, 1]].forEach(function (pr) {
      var co = pr[1], ix = pr[2]; if (!co) return;
      var selName = (co.sel && co.sel.entry) ? ((co.sel.caliber || '') + ' · ' + co.sel.entry.n) : '';
      var cp = calcPoints(co);
      if (cp.length) {
        var label = selName ? pr[0] + ' · ' + selName : pr[0];
        if (ix === 0 && isNum(co.barrelUserMm)) label += ' · ' + L('Meine Waffe', 'My weapon') + ' (' + co.barrelUserMm + ' mm)';
        out.push({ id: PAL[ix].key, label: label, color: cssVar(PAL[ix].c, PAL[ix].fb), dash: PAL[ix].dash, pts: cp, ref: false });
      }
      if (ix === 0) {
        var bp = barrelRefPoints(co);
        if (bp.length) {
          var brefMm = isNum(co.barrelRefMm) ? co.barrelRefMm : (isNum(d.barrelRefMm) ? d.barrelRefMm : null);
          out.push({ id: 'A·LAUF', label: L('Referenz (DB-Lauf' + (brefMm != null ? ', ' + brefMm + ' mm' : '') + ')', 'Reference (DB barrel' + (brefMm != null ? ', ' + brefMm + ' mm' : '') + ')'), color: BARREL_REF_COLOR, dash: [6, 4], width: 1.8, pts: bp, ref: false, barrelRef: true });
        }
      }
      var rp = refPoints(co);
      if (rp.length) { var pi = ix + 2; out.push({ id: PAL[pi].key, label: PAL[pi].key + ' · ' + L('Hersteller', 'Manufacturer'), color: cssVar(PAL[pi].c, PAL[pi].fb), dash: PAL[pi].dash, pts: rp, ref: true }); }
    });
    /* Effekt-Linien: nur A, nur wenn per Checkbox aktiviert, keine Solver-Aufrufe. */
    if (d.A && chartState.effects) {
      EFFECT_DEFS.forEach(function (fx) {
        if (!chartState.effects[fx.key]) return;
        var ep = effectPoints(d.A, fx.field);
        if (ep.length) out.push({ id: fx.id, label: L(fx.de, fx.en), color: fx.color, dash: fx.dash, width: fx.width, pts: ep, ref: false, effect: true });
      });
    }
    return out;
  }

  function mountChart() {
    if (document.getElementById('ux-drop-chart')) return;
    /* Hero-Slot gewinnt: Chart in #hero-drop-slot, kompakt, KEINE Abhaengigkeit
       von #results/.result-card mehr (Daten aus window.SniperData wie bisher).
       Ohne Slot exakt das bisherige Legacy-Verhalten als Fallback. */
    var slot = document.getElementById('hero-drop-slot');
    var res = null;
    if (!slot) {
      res = document.getElementById('results');
      if (!res || !document.querySelector('.result-card')) return;
    }
    var c = document.createElement('div');
    c.className = 'card chart-card' + (slot ? ' chart-compact' : ''); c.id = 'ux-drop-chart';
    c.innerHTML =
      '<div class="chart-head"><h3>' + L('Flugbahn · Geschossfall', 'Trajectory · Bullet Drop') + '</h3><div class="chart-legend" id="ux-legend"></div></div>' +
      '<div class="chart-controls"><span class="control-label">' + L('Distanz', 'Range') + '</span>' +
      '<select class="input" id="ux-maxd"><option value="0">' + L('Auto', 'Auto') + '</option><option value="300">300</option><option value="500">500</option><option value="800">800</option><option value="1000">1000</option><option value="1500">1500</option></select>' +
      '<span class="control-label">' + L('Einheit', 'Unit') + '</span>' +
      '<select class="input" id="ux-unit"><option value="cm">cm</option><option value="in">in</option><option value="mil">mil</option><option value="m">m</option></select>' +
      '<button type="button" class="btn btn-small" id="ux-grid">' + L('Raster', 'Grid') + '</button>' +
      '<button type="button" class="btn btn-small" id="ux-zero">' + L('Nulllinie', 'Zero line') + '</button>' +
      '<button type="button" class="btn btn-small" id="ux-refs">' + L('DB-Referenz', 'DB reference') + '</button>' +
      (window.UXTraining ? '<button type="button" class="btn btn-small" id="ux-delta-mode" aria-pressed="false">' + L('Δ-Effekte', 'Δ effects') + '</button>' : '') +
      '<label style="display:inline-flex;align-items:center;gap:4px;font-size:.78rem;color:var(--text-dim);cursor:pointer"><input type="checkbox" id="ux-fx-master" style="accent-color:var(--amber)">' + L('Effekt-Linien', 'Effect lines') + '</label>' +
      '<label style="display:inline-flex;align-items:center;gap:4px;font-size:.78rem;color:var(--text-dim);cursor:pointer"><input type="checkbox" id="ux-fx-coriolis" style="accent-color:#4287f5">Coriolis</label>' +
      '<label style="display:inline-flex;align-items:center;gap:4px;font-size:.78rem;color:var(--text-dim);cursor:pointer"><input type="checkbox" id="ux-fx-spin" style="accent-color:#f5a524">Spin Drift</label>' +
      '<label style="display:inline-flex;align-items:center;gap:4px;font-size:.78rem;color:var(--text-dim);cursor:pointer"><input type="checkbox" id="ux-fx-eotvos" style="accent-color:#38d39f">Eötvös</label>' +
      '<button type="button" class="btn btn-small btn-primary" id="ux-export">PNG</button></div>' +
      '<div class="chart-wrap"><canvas class="drop-canvas" id="ux-canvas"></canvas><div class="chart-tip" id="ux-tip"></div><div class="chart-empty" id="ux-empty" hidden></div></div>' +
      '<p class="hint">' + L('Positiv = Treffpunkt unter der Visierlinie, Kurve faellt nach unten. Hersteller-Werte werden auf dieselbe Konvention normalisiert.', 'Positive = impact below line of sight, curve falls downward. Manufacturer values normalized to the same convention.') + '</p>';
    if (slot) slot.appendChild(c); else res.insertAdjacentElement('afterend', c);
    chartCanvas = c.querySelector('#ux-canvas');
    setVal(c.querySelector('#ux-maxd'), String(chartState.maxD));
    setVal(c.querySelector('#ux-unit'), chartState.unit);
    syncChartButtons();
    if (chartRO) chartRO.disconnect();
    if (window.ResizeObserver) { chartRO = new ResizeObserver(function () { drawChart(); }); chartRO.observe(c.querySelector('.chart-wrap')); }
    chartCanvas.addEventListener('pointermove', chartHover);
    chartCanvas.addEventListener('pointerleave', function () {
      var t = document.getElementById('ux-tip'); if (t) t.classList.remove('show'); drawChart();
    });
    drawChart();
  }

  /* Δ-Button ggf. nachruesten, wenn UXTraining erst nach mountChart auftaucht.
     Ohne UXTraining wird nie etwas gerendert (Altverhalten). */
  function ensureDeltaButton() {
    if (!window.UXTraining) return;
    if (document.getElementById('ux-delta-mode')) { syncChartButtons(); return; }
    var controls = document.querySelector('#ux-drop-chart .chart-controls'); if (!controls) return;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn btn-small'; btn.id = 'ux-delta-mode';
    btn.setAttribute('aria-pressed', String(!!chartState.deltaMode));
    btn.textContent = L('Δ-Effekte', 'Δ effects');
    var fxInp = document.getElementById('ux-fx-master');
    var anchor = fxInp ? (fxInp.closest ? (fxInp.closest('label') || fxInp) : fxInp) : document.getElementById('ux-export');
    if (anchor && anchor.parentElement === controls) controls.insertBefore(btn, anchor);
    else controls.appendChild(btn);
    syncChartButtons();
  }

  function syncChartButtons() {
    var g = document.getElementById('ux-grid'), z = document.getElementById('ux-zero'), r = document.getElementById('ux-refs');
    if (g) g.classList.toggle('btn-primary', chartState.grid);
    if (z) z.classList.toggle('btn-primary', chartState.zero);
    if (r) r.classList.toggle('btn-primary', chartState.refs);
    var dm = document.getElementById('ux-delta-mode');
    if (dm) { dm.classList.toggle('btn-primary', deltaActive()); dm.setAttribute('aria-pressed', String(deltaActive())); }
    var fx = chartState.effects || {};
    function setChk(id, v) { var el = document.getElementById(id); if (el && el.checked !== !!v) el.checked = !!v; }
    setChk('ux-fx-master', fx.master); setChk('ux-fx-coriolis', fx.coriolis);
    setChk('ux-fx-spin', fx.spin); setChk('ux-fx-eotvos', fx.eotvos);
  }
  function handleEffectToggle(el) {
    if (!el || !el.id || !chartState.effects) return;
    var fx = chartState.effects;
    if (el.id === 'ux-fx-master') {
      fx.coriolis = fx.spin = fx.eotvos = fx.master = !!el.checked;
    } else {
      var key = el.id === 'ux-fx-coriolis' ? 'coriolis' : el.id === 'ux-fx-spin' ? 'spin' : el.id === 'ux-fx-eotvos' ? 'eotvos' : null;
      if (!key) return;
      fx[key] = !!el.checked;
      fx.master = !!(fx.coriolis || fx.spin || fx.eotvos);
    }
    syncChartButtons(); drawChart();
  }
  function convY(cm, d) {
    if (chartState.unit === 'm') return cm / 100;
    if (chartState.unit === 'in') return cm / 2.54;
    if (chartState.unit === 'mil') return d > 0 ? (cm * 10) / d : 0;
    return cm;
  }
  function dX(d) { return isImp() ? d / 0.9144 : d; }
  function xU() { return isImp() ? 'yd' : 'm'; }
  function visible() {
    if (deltaActive()) return collectDeltaSeries().filter(function (s) { return !chartState.off[s.id]; });
    return collectSeries().filter(function (s) { return (s.ref && !chartState.refs) ? false : !chartState.off[s.id]; });
  }

  function drawChart(hoverD) {
    var cv = chartCanvas; if (!cv || !cv.isConnected) return;
    var wrap = cv.parentElement, W = wrap.clientWidth, H = wrap.clientHeight;
    if (!W || !H) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (cv.width !== pw) cv.width = pw;
    if (cv.height !== ph) cv.height = ph;
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var series = visible(), empty = document.getElementById('ux-empty'), isDelta = deltaActive();
    buildLegend();
    if (!series.length) {
      ctx.clearRect(0, 0, W, H);
      if (empty) {
        setHidden(empty, false);
        setText(empty, isDelta ? L('Keine Δ-Effekt-Daten – erst Schulungslauf berechnen.', 'No Δ effect data – run a training calculation first.') : (window.SniperData ? L('Keine berechneten Werte – BC/V0 prüfen oder Laborierung wählen.', 'No computed values – check BC/V0 or select a load.') : L('app.js v2.1 erforderlich (SniperData fehlt).', 'app.js v2.1 required (SniperData missing).')));
      }
      return;
    }
    setHidden(empty, true);
    var maxD = chartState.maxD;
    if (!maxD) { series.forEach(function (s) { s.pts.forEach(function (p) { if (p.d > maxD) maxD = p.d; }); }); maxD = Math.max(100, Math.ceil(maxD / 100) * 100); }
    var yMin = 0, yMax = 0;
    series.forEach(function (s) { s.pts.forEach(function (p) { if (p.d > maxD || !isNum(p.y)) return; var y = convSeriesY(s, p); if (y < yMin) yMin = y; if (y > yMax) yMax = y; }); });
    if (yMin === yMax) { yMin -= 1; yMax += 1; }
    var pad = (yMax - yMin) * 0.12; yMin -= pad; yMax += pad;
    var PL = 54, PR = 14, PT = 14, PB = 28, iw = W - PL - PR, ih = H - PT - PB;
    function X(d) { return PL + (d / maxD) * iw; }
    function Y(y) { return PT + ((y - yMin) / (yMax - yMin)) * ih; }
    var cLine = cssVar('--line-soft', '#1a2636'), cText = cssVar('--text-faint', '#64788e'), cZero = cssVar('--text-dim', '#9db0c3');
    ctx.clearRect(0, 0, W, H);
    ctx.font = '10px ' + cssVar('--font-num', 'monospace');
    if (chartState.grid) {
      ctx.strokeStyle = cLine; ctx.lineWidth = 1; ctx.fillStyle = cText;
      var xs = maxD <= 300 ? 50 : maxD <= 800 ? 100 : 200;
      for (var d = 0; d <= maxD; d += xs) { ctx.beginPath(); ctx.moveTo(X(d), PT); ctx.lineTo(X(d), PT + ih); ctx.stroke(); ctx.textAlign = 'center'; ctx.fillText(Math.round(dX(d)) + '', X(d), H - 10); }
      var ys = niceStep((yMax - yMin) / 5);
      for (var y = Math.ceil(yMin / ys) * ys; y <= yMax; y += ys) { ctx.beginPath(); ctx.moveTo(PL, Y(y)); ctx.lineTo(PL + iw, Y(y)); ctx.stroke(); ctx.textAlign = 'right'; ctx.fillText(fmtY(y), PL - 6, Y(y) + 3); }
    }
    if ((chartState.zero || isDelta) && yMin < 0 && yMax > 0) {
      ctx.strokeStyle = cZero; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(PL, Y(0)); ctx.lineTo(PL + iw, Y(0)); ctx.stroke(); ctx.setLineDash([]);
    }
    if (isDelta) {
      /* Eigene Δ-Skala: yMin/yMax wurden nur aus den (ueberhoehten) Δ-Serien
         abgeleitet (inkl. 0), keine cm->in/mil-Umrechnung via convY. */
      ctx.fillStyle = cText; ctx.textAlign = 'left';
      ctx.fillText('cm Δ (×' + fmtExagg(deltaExagg()) + ')', PL + 2, PT + 11);
    }
    series.forEach(function (s) {
      ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 2.2; ctx.setLineDash(s.dash);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
      var st = false;
      s.pts.forEach(function (p) {
        if (p.d > maxD || !isNum(p.y)) { st = false; return; }
        var x = X(p.d), y = Y(convSeriesY(s, p));
        if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y);
      });
      ctx.stroke(); ctx.setLineDash([]);
    });
    if (hoverD != null) {
      ctx.strokeStyle = cssVar('--amber', '#f5a524'); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(X(hoverD), PT); ctx.lineTo(X(hoverD), PT + ih); ctx.stroke(); ctx.setLineDash([]);
      series.forEach(function (s) {
        var p = nearest(s.pts, hoverD, maxD); if (!p) return;
        ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(X(p.d), Y(convSeriesY(s, p)), 4, 0, Math.PI * 2); ctx.fill();
      });
    }
    var bd = isDelta ? null : barrelDelta(series, maxD);
    if (bd) {
      var bx = X(bd.d), by = Y(convY(bd.y, bd.d));
      ctx.font = '700 10px ' + cssVar('--font-num', 'monospace'); ctx.fillStyle = BARREL_REF_COLOR;
      ctx.textAlign = bx > PL + iw - 130 ? 'right' : 'left';
      ctx.fillText(L('Δ Lauf: ', 'Δ barrel: ') + (bd.delta >= 0 ? '+' : '') + bd.delta.toFixed(1) + ' cm', ctx.textAlign === 'right' ? bx - 6 : bx + 6, Math.max(PT + 10, Math.min(PT + ih - 4, by - 8)));
    }
    ctx.textAlign = 'left'; ctx.fillStyle = cText;
    ctx.fillText(L('Distanz', 'Distance') + ' (' + xU() + ')', PL, H - 10);
  }
  function fmtY(y) { var a = Math.abs(y); return (a >= 100 ? y.toFixed(0) : a >= 10 ? y.toFixed(1) : y.toFixed(2)) + ''; }
  function niceStep(r) { var p = Math.pow(10, Math.floor(Math.log10(r || 1))), n = r / p; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p; }
  function nearest(pts, d, maxD) { var b = null, bd = Infinity; pts.forEach(function (p) { if (p.d > maxD || !isNum(p.y)) return; var f = Math.abs(p.d - d); if (f < bd) { bd = f; b = p; } }); return b; }
  function buildLegend() {
    var leg = document.getElementById('ux-legend'); if (!leg) return;
    var isDelta = deltaActive();
    var all = isDelta ? collectDeltaSeries() : collectSeries();
    var html = all.map(function (s) {
      var off = chartState.off[s.id] || (!isDelta && s.ref && !chartState.refs);
      var dot;
      if (s.deltaKind === 'drop') dot = '<span class="legend-dot" style="background:transparent;border-top:3px solid ' + s.color + ';height:0;border-radius:0;box-shadow:none"></span>';
      else if (s.deltaKind === 'wind') dot = '<span class="legend-dot" style="background:transparent;border-top:3px dashed ' + s.color + ';height:0;border-radius:0;box-shadow:none"></span>';
      else if (s.barrelRef || s.effect) dot = '<span class="legend-dot" style="background:transparent;border-top:3px dashed ' + s.color + ';height:0;border-radius:0;box-shadow:none"></span>';
      else dot = '<span class="legend-dot" style="background:' + s.color + ';box-shadow:0 0 8px ' + s.color + '55"></span>';
      return '<button type="button" class="legend-item' + (off ? ' off' : '') + '" data-series="' + s.id + '">' + dot + s.label + '</button>';
    }).join('');
    if (!isDelta && all.some(function (s) { return s.id === 'A' || s.barrelRef || s.effect; })) {
      html += '<span class="legend-item" style="cursor:default;opacity:.8" title="' + L('Magnus und Spin Drift sind dieselbe physikalische Größe – eine Linie, keine zweite Kurve.', 'Magnus and spin drift are the same physical quantity – one line, no second curve.') + '">' + L('Magnus = Spin Drift (gleiche Größe, eine Linie)', 'Magnus = spin drift (same quantity, one line)') + '</span>';
    }
    setHTML(leg, html);
  }
  function chartHover(ev) {
    var cv = chartCanvas; if (!cv) return;
    var r = cv.getBoundingClientRect(), series = visible(); if (!series.length) return;
    var maxD = chartState.maxD;
    if (!maxD) series.forEach(function (s) { s.pts.forEach(function (p) { if (p.d > maxD) maxD = p.d; }); });
    maxD = Math.max(100, Math.ceil(maxD / 100) * 100);
    var PL = 54, PR = 14, frac = (ev.clientX - r.left - PL) / (r.width - PL - PR);
    var tip = document.getElementById('ux-tip');
    if (frac < 0 || frac > 1) { if (tip) tip.classList.remove('show'); return; }
    var d = Math.round(frac * maxD);
    var rowsHtml = series.map(function (s) {
      var p = nearest(s.pts, d, maxD); if (!p) return '';
      return '<div class="tip-row"><span><i style="background:' + s.color + '"></i>' + s.id + '</span><b>' + (s.delta ? fmtY(p.y) + ' cm Δ' : fmtY(convY(p.y, p.d)) + ' ' + chartState.unit) + '</b></div>';
    }).join('');
    if (tip) {
      setHTML(tip, '<div class="tip-title">' + Math.round(dX(d)) + ' ' + xU() + '</div>' + rowsHtml);
      tip.style.left = Math.min(Math.max(ev.clientX - r.left, 70), r.width - 70) + 'px';
      tip.style.top = (ev.clientY - r.top) + 'px';
      tip.classList.add('show');
    }
    drawChart(d);
  }
  document.addEventListener('change', function (ev) {
    if (!ev.target || !ev.target.id) return;
    if (ev.target.id === 'ux-maxd') { chartState.maxD = parseInt(ev.target.value, 10) || 0; drawChart(); }
    if (ev.target.id === 'ux-unit') { chartState.unit = ev.target.value; drawChart(); }
    if (ev.target.id === 'tr-exagg' && deltaActive()) drawChart();
    if (ev.target.id.indexOf('ux-fx-') === 0) handleEffectToggle(ev.target);
  });
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (t && t.id && t.id.indexOf('ux-fx-') === 0) { handleEffectToggle(t); return; }
    if (t.id === 'ux-grid') { chartState.grid = !chartState.grid; syncChartButtons(); drawChart(); }
    if (t.id === 'ux-zero') { chartState.zero = !chartState.zero; syncChartButtons(); drawChart(); }
    if (t.id === 'ux-refs') { chartState.refs = !chartState.refs; syncChartButtons(); drawChart(); }
    if (t.id === 'ux-delta-mode') {
      if (!window.UXTraining) return;
      chartState.deltaMode = !chartState.deltaMode; syncChartButtons(); drawChart();
    }
    if (t.id === 'ux-export' && chartCanvas) {
      var a = document.createElement('a'); a.download = 'drop-kurve.png'; a.href = chartCanvas.toDataURL('image/png'); a.click();
      toast(L('Kurve als PNG exportiert.', 'Chart exported as PNG.'));
    }
    var li = t.closest && t.closest('[data-series]');
    if (li) { var id = li.getAttribute('data-series'); chartState.off[id] = !chartState.off[id]; drawChart(); }
  });
  /* Δ-Daten von Coder 3: nur zeichnen, keine Solver-Aufrufe. Gleiches Event
     kann an document UND window ankommen (Bubbling) -> Objektidentitaet dedupt. */
  var lastTrainingEvent = null;
  function onTrainingData(ev) {
    if (ev && ev === lastTrainingEvent) return;
    lastTrainingEvent = ev || null;
    ensureDeltaButton();
    if (deltaActive()) drawChart();
  }
  window.addEventListener('sniper:training-data', onTrainingData);
  document.addEventListener('sniper:training-data', onTrainingData);

  /* ------------------------------------------------------ C) SENSOR-OVERLAY */
  var sensor = null, orientHandler = null;
  function roseSVG() {
    var s = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="rose-ring" cx="60" cy="60" r="57"/><circle class="rose-ring-inner" cx="60" cy="60" r="46"/>';
    for (var a = 0; a < 360; a += 15) {
      var mj = a % 90 === 0, rad = (a - 90) * Math.PI / 180, r1 = mj ? 48 : 52;
      s += '<line class="rose-tick' + (mj ? ' major' : '') + '" x1="' + (60 + r1 * Math.cos(rad)).toFixed(2) + '" y1="' + (60 + r1 * Math.sin(rad)).toFixed(2) + '" x2="' + (60 + 55 * Math.cos(rad)).toFixed(2) + '" y2="' + (60 + 55 * Math.sin(rad)).toFixed(2) + '"/>';
    }
    [['N', 0, ' n'], ['O', 90, ''], ['S', 180, ''], ['W', 270, '']].forEach(function (c) {
      var rad = (c[1] - 90) * Math.PI / 180;
      s += '<text class="rose-card' + c[2] + '" x="' + (60 + 38 * Math.cos(rad)).toFixed(2) + '" y="' + (60 + 38 * Math.sin(rad)).toFixed(2) + '">' + c[0] + '</text>';
    });
    s += '<g class="rose-rotor"><path class="rose-needle" d="M60 12 L65 58 L55 58 Z"/><path class="rose-needle-tail" d="M60 108 L64 62 L56 62 Z"/></g><circle class="rose-hub" cx="60" cy="60" r="5"/></svg>';
    return s;
  }
  function secureOrigin() {
    if (window.isSecureContext === true) return true;
    if (location.protocol === 'https:') return true;
    return /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/.test(location.hostname);
  }
  function openSensor() {
    closeSensor();
    var ov = document.createElement('div');
    ov.className = 'sensor-overlay'; ov.id = 'ux-sensor';
    ov.innerHTML =
      '<div class="sensor-panel" role="dialog" aria-modal="true"><h2>' + L('Sensor-Messung', 'Sensor Measurement') + '</h2>' +
      '<div class="segmented sensor-modes"><button type="button" class="seg-btn active" data-mode="compass">' + L('Kompass', 'Compass') + '</button><button type="button" class="seg-btn" data-mode="tilt">' + L('Neigung', 'Incline') + '</button></div>' +
      '<div class="sensor-stage" data-stage="compass"><div class="sensor-rose">' + roseSVG() + '</div><div class="sensor-heading"><b id="ux-head">—</b><span>Heading</span></div></div>' +
      '<div class="tilt-stage" data-stage="tilt" hidden><div class="tilt-track"><div class="tilt-zero"></div><div class="tilt-bubble" id="ux-bubble"></div></div>' +
      '<div class="tilt-readout"><span id="ux-tilt">0.0°</span><small>' + L('Bergauf / Bergab', 'Uphill / Downhill') + '</small></div>' +
      '<div class="tilt-calib-row" style="display:flex;align-items:center;gap:10px;margin-top:8px"><button type="button" class="btn btn-small btn-ghost" id="ux-tilt-zero">' + L('Jetzt nullen', 'Zero now') + '</button><span class="hint" style="margin:0">' + L('Null:', 'Zero:') + ' <b id="ux-tilt-zerov">0.0°</b></span></div></div>' +
      '<div class="sensor-progress"><div class="count-ring"><svg viewBox="0 0 54 54"><circle class="count-track" cx="27" cy="27" r="24"/><circle class="count-prog" id="ux-prog" cx="27" cy="27" r="24"/></svg><div class="count-num" id="ux-count">' + prefs.sensorSecs + '</div></div>' +
      '<div class="sensor-status"><span id="ux-status">' + L('Warte auf Sensor…', 'Waiting for sensor…') + '</span> <b id="ux-samples">0</b> Samples<div class="sensor-quality" id="ux-quality">' + '<span class="qbar"></span>'.repeat(5) + '</div></div></div>' +
      '<div class="sensor-calib notice notice-warn" id="ux-calib" hidden><span class="calib-icon">∞</span><span>' + L('Kompass ungenau – Telefon in einer Acht bewegen.', 'Compass inaccurate – move phone in a figure-eight.') + '</span></div>' +
      '<div class="notice notice-muted" style="margin-top:10px">' + L('Manuelle Korrektur:', 'Manual correction:') + ' <input class="input" type="number" id="ux-manual" step="0.1" style="min-height:38px;height:38px;margin-top:6px" placeholder="°"></div>' +
      '<div class="sensor-actions"><button type="button" class="btn" id="ux-sensor-cancel">' + L('Abbrechen', 'Cancel') + '</button><button type="button" class="btn btn-primary" id="ux-sensor-apply" disabled>' + L('Übernehmen', 'Apply') + '</button></div></div>';
    document.body.appendChild(ov);
    sensor = { mode: 'compass', heading: null, tiltRaw: 0, tilt: 0, samples: [], tiltSamples: [], accuracy: null, left: prefs.sensorSecs, done: false, timer: null, gotEvent: false };

    function relTilt() { return Math.max(-60, Math.min(60, sensor.tiltRaw - (prefs.tiltZero || 0))); }
    function renderTilt() {
      if (!sensor) return;
      var t = relTilt(); sensor.tilt = t;
      var b = document.getElementById('ux-bubble');
      if (b) b.style.transform = 'translateX(' + (t / 60 * 45) + '%)';
      setText(document.getElementById('ux-tilt'), t.toFixed(1) + '°');
    }
    function renderZero() { setText(document.getElementById('ux-tilt-zerov'), (prefs.tiltZero || 0).toFixed(1) + '°'); }

    ov.addEventListener('click', function (ev) {
      if (ev.target === ov || ev.target.id === 'ux-sensor-cancel') { closeSensor(); return; }
      var mb = ev.target.closest && ev.target.closest('[data-mode]');
      if (mb) {
        sensor.mode = mb.getAttribute('data-mode');
        ov.querySelectorAll('[data-mode]').forEach(function (b) { b.classList.toggle('active', b === mb); });
        setHidden(ov.querySelector('[data-stage="compass"]'), sensor.mode !== 'compass');
        setHidden(ov.querySelector('[data-stage="tilt"]'), sensor.mode !== 'tilt');
        return;
      }
      if (ev.target.id === 'ux-tilt-zero' || (ev.target.closest && ev.target.closest('#ux-tilt-zero'))) {
        prefs.tiltZero = Math.max(-60, Math.min(60, isFinite(sensor.tiltRaw) ? sensor.tiltRaw : 0));
        savePrefs(); sensor.tiltSamples = []; renderZero(); renderTilt();
        toast(L('Neigung genullt: ', 'Tilt zeroed at ') + prefs.tiltZero.toFixed(1) + '°');
        return;
      }
      if (ev.target.id === 'ux-sensor-apply') applySensor();
    });
    renderZero(); renderTilt();

    function onOrient(ev) {
      if (!sensor) return;
      sensor.gotEvent = true;
      var head = null;
      if (typeof ev.webkitCompassHeading === 'number' && !isNaN(ev.webkitCompassHeading)) {
        head = ev.webkitCompassHeading;
        if (typeof ev.webkitCompassAccuracy === 'number') sensor.accuracy = ev.webkitCompassAccuracy;
      } else if (ev.absolute && typeof ev.alpha === 'number') head = (360 - ev.alpha) % 360;
      if (head !== null) {
        sensor.heading = head; sensor.samples.push(head);
        var rot = ov.querySelector('.rose-rotor');
        if (rot) rot.setAttribute('transform', 'rotate(' + (-head) + ' 60 60)');
        setText(document.getElementById('ux-head'), Math.round(head) + '°');
      }
      var land = Math.abs(window.orientation || 0) === 90;
      sensor.tiltRaw = Math.max(-60, Math.min(60, land ? (ev.gamma || 0) : ((ev.beta || 0) - 90)));
      sensor.tiltSamples.push(relTilt());
      renderTilt();
      setText(document.getElementById('ux-samples'), String(sensor.samples.length + sensor.tiltSamples.length));
      updateQuality();
    }
    function startListen() {
      orientHandler = onOrient;
      window.addEventListener('deviceorientation', orientHandler, true);
      sensor.timer = setInterval(function () {
        if (!sensor) return;
        sensor.left--;
        setText(document.getElementById('ux-count'), String(Math.max(0, sensor.left)));
        var pr = document.getElementById('ux-prog');
        if (pr) pr.style.strokeDashoffset = String(150.8 * (sensor.left / prefs.sensorSecs));
        if (!sensor.gotEvent && sensor.left <= prefs.sensorSecs - 2) setText(document.getElementById('ux-status'), L('Kein Sensor-Signal – manuellen Wert eingeben.', 'No sensor signal – enter value manually.'));
        if (sensor.left <= 0) {
          clearInterval(sensor.timer); sensor.done = true;
          setText(document.getElementById('ux-status'), L('Messung abgeschlossen.', 'Measurement complete.'));
          var ap = document.getElementById('ux-sensor-apply'); if (ap) ap.disabled = false;
          var man = document.getElementById('ux-manual');
          if (man && sensor.heading !== null && sensor.mode === 'compass') man.value = circMean(sensor.samples).toFixed(1);
          if (man && sensor.mode === 'tilt') man.value = mean(sensor.tiltSamples).toFixed(1);
        }
      }, 1000);
    }
    function fallback(msg) {
      if (sensor && sensor.timer) { clearInterval(sensor.timer); sensor.timer = null; }
      if (!sensor) return;
      sensor.done = true;
      setText(document.getElementById('ux-status'), msg);
      setText(document.getElementById('ux-count'), '—');
      var ap = document.getElementById('ux-sensor-apply'); if (ap) ap.disabled = false;
      var man = document.getElementById('ux-manual'); if (man) man.focus();
      toast(msg);
    }
    function start() { try { startListen(); } catch (e) { fallback(L('Sensorfehler – bitte manuell eingeben.', 'Sensor error – enter manually.')); } }

    if (!secureOrigin()) { fallback(L('Sensoren benötigen HTTPS oder localhost – Wert manuell eingeben.', 'Sensors require HTTPS or localhost – enter manually.')); return; }
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        var pr = DeviceOrientationEvent.requestPermission();
        if (pr && typeof pr.then === 'function') {
          pr.then(function (r) { if (!sensor) return; if (r === 'granted') start(); else fallback(L('Zugriff verweigert. Manuell eingeben.', 'Access denied. Enter manually.')); })
            .catch(function () { fallback(L('Berechtigung fehlgeschlagen. Manuell eingeben.', 'Permission failed. Enter manually.')); });
        } else start();
      } else if ('DeviceOrientationEvent' in window) start();
      else fallback(L('Kein Sensor verfügbar. Manuell eingeben.', 'No sensor available. Enter manually.'));
    } catch (e) { fallback(L('Sensorinitialisierung fehlgeschlagen. Manuell eingeben.', 'Sensor init failed. Enter manually.')); }
  }
  function updateQuality() {
    var q = document.getElementById('ux-quality'); if (!q || !sensor) return;
    var lv;
    if (sensor.accuracy !== null && sensor.accuracy >= 0) lv = sensor.accuracy <= 15 ? 5 : sensor.accuracy <= 30 ? 3 : 1;
    else { var sp = circSpread(sensor.samples); lv = sp < 3 ? 5 : sp < 8 ? 4 : sp < 15 ? 3 : sp < 30 ? 2 : 1; }
    var cls = lv >= 4 ? 'g' : lv >= 3 ? 'y' : 'r', bars = q.children;
    for (var i = 0; i < bars.length; i++) bars[i].className = 'qbar' + (i < lv ? ' on ' + cls : '');
    setHidden(document.getElementById('ux-calib'), lv >= 3);
  }
  function circMean(a) { if (!a.length) return 0; var sx = 0, sy = 0; a.forEach(function (x) { var r = x * Math.PI / 180; sx += Math.cos(r); sy += Math.sin(r); }); return ((Math.atan2(sy, sx) * 180 / Math.PI) + 360) % 360; }
  function circSpread(a) { if (a.length < 2) return 0; var m = circMean(a), s = 0; a.forEach(function (x) { var d = Math.abs(((x - m + 540) % 360) - 180); s += d * d; }); return Math.sqrt(s / a.length); }
  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function applySensor() {
    if (!sensor) return;
    var man = document.getElementById('ux-manual');
    var mv = man && man.value !== '' ? parseFloat(man.value) : null;
    if (sensor.mode === 'compass') {
      var v = (mv !== null && isFinite(mv)) ? mv : (sensor.samples.length ? circMean(sensor.samples) : null);
      if (v === null) { toast(L('Kein Messwert vorhanden.', 'No measurement available.')); return; }
      var t = document.querySelector('[data-field="env.azimuthDeg"]');
      if (!t) { toast(L('Azimut-Feld nicht gefunden.', 'Azimuth field not found.')); return; }
      fireField(t, Math.round(((v % 360) + 360) % 360));
      toast(L('Schussrichtung übernommen: ', 'Azimuth applied: ') + Math.round(v) + '°');
    } else {
      var tv = (mv !== null && isFinite(mv)) ? mv : (sensor.tiltSamples.length ? mean(sensor.tiltSamples) : sensor.tilt);
      var f = document.querySelector('[data-field="env.shotAngleDeg"]');
      if (!f) { toast(L('Winkel-Feld nicht gefunden.', 'Angle field not found.')); return; }
      fireField(f, Math.round(Math.max(-60, Math.min(60, tv)) * 10) / 10);
      toast(L('Schusswinkel übernommen: ', 'Shot angle applied: ') + tv.toFixed(1) + '°');
    }
    closeSensor();
  }
  function closeSensor() {
    if (sensor && sensor.timer) clearInterval(sensor.timer);
    if (orientHandler) { window.removeEventListener('deviceorientation', orientHandler, true); orientHandler = null; }
    sensor = null;
    var ov = document.getElementById('ux-sensor'); if (ov) ov.remove();
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-action="sensor"]') : null;
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    try { openSensor(); } catch (e) { toast(L('Sensor-Overlay konnte nicht geöffnet werden.', 'Sensor overlay failed to open.')); }
  }, true);

  /* ------------------------------------------------------- D) EINSTELLUNGEN */
  function mountSettings() {
    var sec = document.getElementById('sec-settings');
    if (!sec || !sec.innerHTML) return;
    if (!document.getElementById('ux-duration-card')) {
      var dc = document.createElement('div');
      dc.className = 'card'; dc.id = 'ux-duration-card';
      dc.innerHTML = '<h3>' + L('Sensorik', 'Sensors') + '</h3>' +
        '<label class="field"><span class="field-label">' + L('Messdauer Kompass / Neigung', 'Compass / incline duration') + ' <b id="ux-secs-val">' + prefs.sensorSecs + ' s</b></span>' +
        '<input class="range" type="range" min="2" max="10" step="1" value="' + prefs.sensorSecs + '" data-ux="sensorSecs"></label>' +
        '<p class="hint">' + L('Längere Messung = mehr Samples = ruhigerer Mittelwert. 2–10 Sekunden.', 'Longer measurement = more samples = steadier average. 2–10 seconds.') + '</p>';
      sec.appendChild(dc);
    }
    if (!document.getElementById('ux-version-card')) {
      var vc = document.createElement('div');
      vc.className = 'card'; vc.id = 'ux-version-card';
      var core = (window.Ballistics && window.Ballistics.VERSION) || '—';
      var e4 = (window.Ballistics4DOF && window.Ballistics4DOF.version) || '—';
      var K = (window.Ballistics4DOF && window.Ballistics4DOF.constants) || {};
      vc.innerHTML = '<h3>' + L('App-Version', 'App Version') + '</h3>' +
        '<div class="version-hero"><div class="version-badge">v' + appVersion() + '</div><div class="version-meta"><span>Sniper Ballistik · Offline-PWA</span><span>Build <b>2026-12-05</b></span></div></div>' +
        '<div class="version-rows">' +
        '<div class="version-row"><span>' + L('Cache-Version', 'Cache version') + '</span><b id="ux-cache-ver">…</b></div>' +
        '<div class="version-row"><span>' + L('4DOF-Engine (aktiv)', '4DOF engine (active)') + '</span><b>' + e4 + '</b></div>' +
        '<div class="version-row"><span>' + L('Cd-Tabellen / Helfer', 'Cd tables / helpers') + '</span><b>' + core + '</b></div>' +
        '<div class="version-row"><span>DRAG_NORM</span><b>' + (K.DRAG_NORM != null ? K.DRAG_NORM.toFixed(3) : '—') + '</b></div>' +
        '<div class="version-row"><span>K_MAGNUS</span><b>' + (K.K_MAGNUS != null ? K.K_MAGNUS.toFixed(3) : '—') + '</b></div>' +
        '<div class="version-row"><span>' + L('DB Langwaffen', 'DB long guns') + '</span><b>' + (window.AMMO_DB_VERSION_LONG || '—') + '</b></div>' +
        '<div class="version-row"><span>' + L('DB Kurzwaffen', 'DB handguns') + '</span><b>' + (window.AMMO_DB_VERSION_SHORT || '—') + '</b></div></div>';
      sec.appendChild(vc);
      try {
        fetch('sw.js', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (txt) {
          var m = txt.match(/CACHE_VERSION\s*=\s*['"]([^'"]+)['"]/);
          setText(document.getElementById('ux-cache-ver'), m ? m[1] : '—');
        }).catch(function () { setText(document.getElementById('ux-cache-ver'), '—'); });
      } catch (e) {}
    }
  }
  document.addEventListener('input', function (ev) {
    if (ev.target.getAttribute && ev.target.getAttribute('data-ux') === 'sensorSecs') {
      prefs.sensorSecs = parseInt(ev.target.value, 10) || 5;
      savePrefs();
      setText(document.getElementById('ux-secs-val'), prefs.sensorSecs + ' s');
    }
  });

  /* ------------------------------------------------------------- LIFECYCLE */
  var pend = false, busy = false;
  function mountAll() {
    if (busy || !allow()) return;
    busy = true;
    try {
      mountWindDial(); mountChart(); ensureDeltaButton(); mountSettings();
      if (chartCanvas && !chartCanvas.isConnected) chartCanvas = null;
      if (chartCanvas) drawChart();
    } finally { busy = false; }
  }
  function sched() { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; mountAll(); }); }
  var root = document.getElementById('app');
  if (root) new MutationObserver(sched).observe(root, { childList: true, subtree: true });
  window.addEventListener('resize', function () { if (chartCanvas) drawChart(); });
  mountAll();
  window.SniperUX = { prefs: prefs, redraw: drawChart, openSensor: openSensor };
})();
