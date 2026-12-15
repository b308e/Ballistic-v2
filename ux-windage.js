/* ============================================================================
   ux-windage.js — Seitenwind-Korrektur v2.1.0
   Datenquelle: window.SniperData (app.js v2.1). Kein DOM-Parsing.
   Konvention: + Abdrift = rechts => Korrektur LINKS (negativ).
   Alle DOM-Writes geguardet + Render-Budget gegen Observer-Kaskaden.
   Hero-Modus: #hero-windage-slot vorhanden => kompakte Card (nur Hero-Zahl,
   Richtung, Trim) im Slot; Ref-Distanz = SniperData.homeDistM (Fallback:
   naechste Zeile <= homeDistM, sonst bisherige Default-Logik).
   ========================================================================== */
(function () {
  'use strict';
  if (window.__sniperWindageMounted) return;
  window.__sniperWindageMounted = true;

  var KEY = 'sniperUxWindage.v2';
  var MIL_PER_MOA = 0.2908882086657216;
  var st = { trim: 0, ref: 0 };
  try { var p = JSON.parse(localStorage.getItem(KEY) || '{}'); if (isFinite(p.trim)) st.trim = p.trim; if (isFinite(p.ref)) st.ref = p.ref; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  function DE() { return (document.documentElement.lang || 'de').toLowerCase().indexOf('de') === 0; }
  function L(a, b) { return DE() ? a : b; }
  function num(v) { if (v == null) return null; var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function setHTML(el, h) { if (el && el.innerHTML !== h) el.innerHTML = h; }
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function setVal(el, v) { if (el && el.value !== v) el.value = v; }

  var budget = { n: 0, t0: 0, off: 0 };
  function allow() {
    var now = Date.now();
    if (now < budget.off) return false;
    if (now - budget.t0 > 250) { budget.t0 = now; budget.n = 0; }
    if (++budget.n > 24) { budget.off = now + 2000; console.warn('[ux-windage] Kaskade gestoppt'); return false; }
    return true;
  }

  function clickMil() { var d = window.SniperData; return d && d.clickUnit === 'moa25' ? 0.25 * MIL_PER_MOA : 0.1; }
  function isImp() { return !!(window.SniperData && window.SniperData.units === 'imperial'); }
  function dX(m) { return isImp() ? m / 0.9144 : m; }
  function xU() { return isImp() ? 'yd' : 'm'; }
  function dY(cm) { return isImp() ? cm / 2.54 : cm; }
  function yU() { return isImp() ? 'in' : 'cm'; }
  function f1(n) { return (n == null || !isFinite(n)) ? '–' : (Math.round(n * 10) / 10).toFixed(1); }

  function wind() {
    var sp = num((document.querySelector('[data-field="env.windSpeed"]') || {}).value) || 0;
    var u = (document.querySelector('[data-field="env.windUnit"]') || {}).value || 'ms';
    if (u === 'kmh') sp /= 3.6;
    var a = num((document.querySelector('input[data-field="env.windAngleDeg"]') || {}).value) || 0;
    var r = a * Math.PI / 180;
    return { cross: sp * Math.sin(r), head: sp * Math.cos(r) };
  }

  function rows() {
    var d = window.SniperData;
    if (!d || !d.A || !Array.isArray(d.A.rows)) return [];
    var o = [];
    for (var i = 0; i < d.A.rows.length; i++) {
      var r = d.A.rows[i];
      if (!r.unreachable && r.d > 0 && isFinite(r.windageCm)) o.push({ d: r.d, drift: r.windageCm });
    }
    return o;
  }

  function corr(d, drift, cm) { return d > 0 ? -(((drift * 10) / d) / cm) : null; }
  function dT(c) { return c < -0.005 ? 'L' : c > 0.005 ? 'R' : '·'; }
  function dL(c) { return c < -0.005 ? L('links', 'left') : c > 0.005 ? L('rechts', 'right') : L('keine', 'none'); }

  var heroMode = false;
  function heroRow(rs) {
    var hd = num(window.SniperData && window.SniperData.homeDistM);
    if (hd !== null && hd > 0) {
      var best = null;
      for (var i = 0; i < rs.length; i++) {
        if (rs[i].d === hd) return rs[i];
        if (rs[i].d < hd && (!best || rs[i].d > best.d)) best = rs[i];
      }
      if (best) return best;
    }
    return rs.length ? rs[Math.min(2, rs.length - 1)] : null;
  }

  function mount() {
    if (document.getElementById('ux-windage')) return;
    var slot = document.getElementById('hero-windage-slot');
    var c = document.createElement('div');
    if (slot) {
      heroMode = true;
      c.className = 'card hero-panel'; c.id = 'ux-windage';
      c.innerHTML =
        '<div class="version-hero" style="margin-top:10px"><div class="version-badge" id="ux-whero">–</div>' +
        '<div class="version-meta"><span id="ux-wdir">–</span><span>' + L('Korrektur bei Referenzdistanz (inkl. Trim)', 'Correction at reference distance (incl. trim)') + '</span></div></div>' +
        '<div class="chart-controls"><span class="control-label">Trim</span>' +
        '<button type="button" class="btn btn-small" data-wtrim="-0.5">−0.5</button>' +
        '<b class="num" id="ux-wtrim" style="min-width:52px;text-align:center">+0.0</b>' +
        '<button type="button" class="btn btn-small" data-wtrim="0.5">+0.5</button></div>';
      slot.appendChild(c);
    } else {
      heroMode = false;
      var res = document.getElementById('results');
      if (!res || !document.querySelector('.result-card')) return;
      c.className = 'card'; c.id = 'ux-windage';
      c.innerHTML =
        '<h3>' + L('Seitenwind-Korrektur', 'Crosswind Correction') + '</h3>' +
        '<div class="chips" id="ux-wchips"></div>' +
        '<div class="version-hero" style="margin-top:10px"><div class="version-badge" id="ux-whero">–</div>' +
        '<div class="version-meta"><span id="ux-wdir">–</span><span>' + L('Korrektur bei Referenzdistanz (inkl. Trim)', 'Correction at reference distance (incl. trim)') + '</span></div></div>' +
        '<div class="chart-controls"><span class="control-label">' + L('Referenz', 'Reference') + '</span>' +
        '<select class="input" id="ux-wref"></select><span class="control-label">Trim</span>' +
        '<button type="button" class="btn btn-small" data-wtrim="-0.5">−0.5</button>' +
        '<b class="num" id="ux-wtrim" style="min-width:64px;text-align:center">+0.0</b>' +
        '<button type="button" class="btn btn-small" data-wtrim="0.5">+0.5</button>' +
        '<button type="button" class="btn btn-small btn-ghost" id="ux-wreset">' + L('Nullen', 'Zero') + '</button></div>' +
        '<div class="table-scroll"><table class="data-table" style="min-width:380px"><thead><tr>' +
        '<th>' + L('Distanz', 'Distance') + ' (' + xU() + ')</th><th>' + L('Abdrift', 'Drift') + ' (' + yU() + ')</th>' +
        '<th>mil</th><th>' + L('Klicks korrigiert', 'Clicks corrected') + '</th></tr></thead><tbody id="ux-wbody"></tbody></table></div>' +
        '<p class="hint">' + L('+ Abdrift = Geschoss rechts → Korrektur links (L). Trim + = Korrektur nach rechts, gespeichert.', '+ drift = bullet right → correct left (L). Trim + = correction right, saved.') + '</p>';
      res.insertAdjacentElement('afterend', c);
    }
    c.addEventListener('click', function (ev) {
      var t = ev.target.closest && ev.target.closest('[data-wtrim]');
      if (t) { st.trim = Math.round((st.trim + parseFloat(t.getAttribute('data-wtrim'))) * 10) / 10; save(); update(); return; }
      if (ev.target.id === 'ux-wreset') { st.trim = 0; save(); update(); }
    });
    c.addEventListener('change', function (ev) {
      if (ev.target.id === 'ux-wref') { st.ref = parseInt(ev.target.value, 10) || 0; save(); update(); }
    });
  }

  var busy = false;
  function update() {
    if (busy || !allow()) return;
    busy = true;
    try {
      var c = document.getElementById('ux-windage');
      if (!c) { mount(); c = document.getElementById('ux-windage'); }
      if (!c) return;
      var slotEl = document.getElementById('hero-windage-slot');
      var hero = heroMode || !!(slotEl && slotEl.contains && slotEl.contains(c));
      if (hero) heroMode = true;
      if (!window.SniperData) {
        if (hero) {
          setText(document.getElementById('ux-whero'), '–');
          setText(document.getElementById('ux-wdir'), L('Keine berechneten Werte – BC/V0 prüfen.', 'No computed values – check BC/V0.'));
          setText(document.getElementById('ux-wtrim'), (st.trim >= 0 ? '+' : '') + f1(st.trim));
        } else {
          setHTML(c, '<h3>' + L('Seitenwind-Korrektur', 'Crosswind Correction') + '</h3><div class="notice notice-warn">' +
            L('app.js v2.1 erforderlich (SniperData fehlt).', 'app.js v2.1 required (SniperData missing).') + '</div>');
        }
        return;
      }
      var w = wind(), cm = clickMil(), rs = rows();
      setHTML(document.getElementById('ux-wchips'),
        '<span class="chip"><span class="chip-label">' + L('Seitenwind', 'Crosswind') + '</span><span class="chip-value">' + f1(Math.abs(w.cross)) + ' m/s ' + (w.cross > 0.01 ? L('von rechts', 'from right') : w.cross < -0.01 ? L('von links', 'from left') : '–') + '</span></span>' +
        '<span class="chip"><span class="chip-label">' + L('Längswind', 'Head/Tail') + '</span><span class="chip-value">' + f1(Math.abs(w.head)) + ' m/s ' + (w.head > 0.01 ? L('Gegenwind', 'head') : w.head < -0.01 ? L('Rückenwind', 'tail') : '–') + '</span></span>' +
        '<span class="chip"><span class="chip-label">' + L('Klickwert', 'Click value') + '</span><span class="chip-value">' + (Math.round(cm * 10000) / 10000) + ' mil</span></span>');
      var row = null;
      if (hero) {
        row = heroRow(rs);
      } else {
        var sel = document.getElementById('ux-wref');
        if (sel) {
          setHTML(sel, rs.map(function (r) { return '<option value="' + r.d + '">' + Math.round(dX(r.d)) + ' ' + xU() + '</option>'; }).join(''));
          if (!st.ref || !rs.some(function (r) { return r.d === st.ref; })) st.ref = rs.length ? rs[Math.min(2, rs.length - 1)].d : 0;
          setVal(sel, String(st.ref));
        }
        for (var i = 0; i < rs.length; i++) if (rs[i].d === st.ref) row = rs[i];
      }
      if (row) {
        var k = corr(row.d, row.drift, cm) + st.trim;
        setText(document.getElementById('ux-whero'), f1(Math.abs(k)) + ' ' + dT(k));
        setText(document.getElementById('ux-wdir'), L('Klicks nach ', 'clicks ') + dL(k) + ' · ' + f1(Math.abs(k) * cm) + ' mil');
      } else {
        setText(document.getElementById('ux-whero'), '–');
        setText(document.getElementById('ux-wdir'), L('Keine berechneten Werte – BC/V0 prüfen.', 'No computed values – check BC/V0.'));
      }
      setText(document.getElementById('ux-wtrim'), (st.trim >= 0 ? '+' : '') + f1(st.trim));
      setHTML(document.getElementById('ux-wbody'), rs.map(function (r) {
        var b = corr(r.d, r.drift, cm);
        if (b === null) return '<tr><td>' + Math.round(dX(r.d)) + '</td><td>–</td><td>–</td><td>–</td></tr>';
        var k = b + st.trim;
        return '<tr><td>' + Math.round(dX(r.d)) + '</td><td>' + f1(dY(r.drift)) + '</td><td>' + f1(Math.abs(b) * cm) + '</td><td><span class="strong">' + f1(Math.abs(k)) + ' ' + dT(k) + '</span></td></tr>';
      }).join('') || '<tr><td colspan="4">–</td></tr>');
    } finally { busy = false; }
  }

  var pend = false;
  function sched() { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; update(); }); }
  var root = document.getElementById('app');
  if (root) new MutationObserver(function () { if (!document.getElementById('ux-windage')) mount(); sched(); }).observe(root, { childList: true, subtree: true });
  ['input', 'change'].forEach(function (e) {
    document.addEventListener(e, function (ev) {
      var f = ev.target.getAttribute && ev.target.getAttribute('data-field');
      if (f && (/wind/i.test(f) || /clickUnit/.test(f))) sched();
    });
  });
  sched();
})();
