/* ============================================================================
   ux-training-impact.js — Impact-Diagramm (Zielscheibe) des Effekt-Trainings
   Datenquelle ausschliesslich window.UXTraining.lastResult (Coder 3):
     { ok, effects: { coriolis|eotvos|spin|transsonic|wind|density|slope:
         { deltas: [{ d, dDropCm, dWindCm }] } } }
   Delta = Effekt-Lauf minus Baseline: dDropCm positiv = tiefer (TrPunkt
   UNTEN, Canvas-Y waechst nach unten), dWindCm positiv = rechts.
   Panel-Elemente (Coder 3): <canvas id="tr-impact-canvas">,
   <div id="tr-impact-legend">; Controls #tr-dist (Default 800) und
   #tr-exagg (Default 10). Redraw bei 'sniper:training-data',
   'sniper:training-dist', 'sniper:training-exagg'. Keine Solver-Aufrufe.
   Ohne window.UXTraining.lastResult bleibt das Modul still (no-op).
   Nur Einzel-Effekte (Schulungszweck) — keine Summen-Linie/-Marker.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__sniperTrainingImpactMounted) return;
  window.__sniperTrainingImpactMounted = true;

  var EFFECTS = [
    { key: 'coriolis',   color: '#4287f5', de: 'Coriolis',          en: 'Coriolis' },
    { key: 'eotvos',     color: '#38d39f', de: 'Eötvös',            en: 'Eötvös' },
    { key: 'spin',       color: '#f5a524', de: 'Spin Drift',        en: 'Spin drift' },
    { key: 'transsonic', color: '#9b59b6', de: 'Transsonisch',      en: 'Transsonic' },
    { key: 'wind',       color: '#22c3d8', de: 'Wind',              en: 'Wind' },
    { key: 'density',    color: '#9db0c3', de: 'Luftdichte',        en: 'Air density' },
    { key: 'slope',      color: '#e06c5a', de: 'Neigung (Hang)',    en: 'Slope' }
  ];
  var DEF_DIST = 800;
  var DEF_EXAGG = 10;
  var MAX_EXAGG = 20; /* hoechste waehlbare Ueberhoehung in #tr-exagg */

  function DE() { return (document.documentElement.lang || 'de').toLowerCase().indexOf('de') === 0; }
  function L(a, b) { return DE() ? a : b; }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function cssVar(n, f) {
    try { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || f; }
    catch (e) { return f; }
  }
  function setHTML(el, h) { if (el && el.innerHTML !== h) el.innerHTML = h; }
  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function fmtSigned(v) {
    var r = Math.round(v * 10) / 10;
    if (r === 0) r = 0; /* -0.0 vermeiden */
    return (r > 0 ? '+' : '') + r.toFixed(1);
  }
  function fmtExagg(n) {
    return Math.round(n) === n ? String(Math.round(n)) : String(Math.round(n * 100) / 100);
  }
  function fmtTick(v) {
    var r = Math.round(v * 10) / 10;
    return String(r === 0 ? 0 : r);
  }
  function niceStep(r) {
    var p = Math.pow(10, Math.floor(Math.log10(r || 1))), n = r / p;
    return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p;
  }

  function lastResult() {
    try { var t = window.UXTraining; return (t && t.lastResult) ? t.lastResult : null; }
    catch (e) { return null; }
  }

  /* Distanz/Ueberhoehung: explizites Detail aus den Vertrags-Events gewinnt,
     sonst liest jeder Redraw frisch die Selects (Default 800 bzw. 10). */
  var state = { dist: null, exagg: null, distSel: null, exaggSel: null };
  function selectNum(id) {
    try {
      var s = document.getElementById(id);
      if (s) { var n = parseFloat(s.value); if (isFinite(n) && n > 0) return n; }
    } catch (e) {}
    return null;
  }
  /* Detail-Override nur, solange das Select seit dem Event unveraendert ist;
     ein danach geaendertes Select (ohne passendes Event) gewinnt wieder. */
  function getDist() {
    var sel = selectNum('tr-dist');
    if (isNum(state.dist) && state.dist > 0) {
      if (sel !== null && sel !== state.distSel && sel !== state.dist) state.dist = null;
      else return state.dist;
    }
    return sel !== null ? sel : DEF_DIST;
  }
  function getExagg() {
    var sel = selectNum('tr-exagg');
    if (isNum(state.exagg) && state.exagg > 0) {
      if (sel !== null && sel !== state.exaggSel && sel !== state.exagg) state.exagg = null;
      else return state.exagg;
    }
    return sel !== null ? sel : DEF_EXAGG;
  }
  function detailNum(ev, keys) {
    if (!ev || ev.detail === undefined || ev.detail === null) return null;
    var d = ev.detail;
    if (isNum(d)) return d;
    if (typeof d === 'string') { var n0 = parseFloat(d); return isFinite(n0) ? n0 : null; }
    if (typeof d === 'object') {
      for (var i = 0; i < keys.length; i++) {
        var v = d[keys[i]];
        if (isNum(v)) return v;
        if (typeof v === 'string') { var n = parseFloat(v); if (isFinite(n)) return n; }
      }
    }
    return null;
  }

  /* Naechste Deltas-Zeile <= gewaehlte Distanz (groesste solche Zeile). */
  function pickRow(deltas, dist) {
    if (!Array.isArray(deltas)) return null;
    var best = null;
    for (var i = 0; i < deltas.length; i++) {
      var r = deltas[i];
      if (!r || !isNum(r.d)) continue;
      if (r.d <= dist && (!best || r.d > best.d)) best = r;
    }
    return best;
  }

  function buildItems(effects, dist) {
    var items = [];
    for (var i = 0; i < EFFECTS.length; i++) {
      var def = EFFECTS[i];
      if (!Object.prototype.hasOwnProperty.call(effects, def.key)) continue;
      var fx = effects[def.key];
      var row = pickRow(fx && fx.deltas, dist);
      items.push({
        def: def,
        no: items.length + 1,
        row: row,
        dDrop: (row && isNum(row.dDropCm)) ? row.dDropCm : 0,
        dWind: (row && isNum(row.dWindCm)) ? row.dWindCm : 0
      });
    }
    return items;
  }

  function dropWord(v) {
    return v > 0 ? L('tiefer', 'lower') : v < 0 ? L('hoeher', 'higher') : L('kein Effekt', 'no effect');
  }
  function windWord(v) {
    return v > 0 ? L('rechts', 'right') : v < 0 ? L('links', 'left') : L('kein Effekt', 'no effect');
  }

  function buildLegend(items) {
    var leg = null;
    try { leg = document.getElementById('tr-impact-legend'); } catch (e) {}
    if (!leg) return;
    var html = items.map(function (it) {
      var name = L(it.def.de, it.def.en);
      var text;
      if (!it.row || (it.dDrop === 0 && it.dWind === 0)) {
        text = name + ': ' + L('kein Effekt an dieser Distanz', 'no effect at this distance');
      } else {
        text = name + ': ΔDrop ' + fmtSigned(it.dDrop) + ' cm (' + dropWord(it.dDrop) + '), ' +
          'ΔWind ' + fmtSigned(it.dWind) + ' cm (' + windWord(it.dWind) + ')';
      }
      return '<div class="tr-impact-row" style="display:flex;gap:6px;align-items:baseline;padding:2px 0;font-size:.78rem">' +
        '<span style="display:inline-block;min-width:15px;text-align:center;border-radius:50%;background:' + it.def.color +
          ';color:#fff;font-weight:700;font-size:.65rem;line-height:15px;padding:1px 0">' + it.no + '</span>' +
        '<span>' + escHtml(text) + '</span></div>';
    }).join('');
    setHTML(leg, html);
  }

  /* Anzeigefenster in ueberhoehten cm (Halbseite, quadratisch):
     Basis ±60 bei ×1 (nur bei Einzel-Deltas > ~52 cm erweitert).
     Bei Ueberhoehung wird das Fenster einmalig auf die Maximalauslenkung
     ×20 (MAX_EXAGG) ausgelegt, damit ×5/×10/×20 dieselbe Skala behalten
     (Abstaende vervielfachen sich exakt mit ×) und kein Marker herausfaellt.
     Die Achsen beschriften echte cm, der Plot ehrlich '×N überhöht'. */
  function halfWindow(maxAbs, exagg) {
    var ref = exagg > 1 ? MAX_EXAGG : 1;
    return Math.max(60, maxAbs * ref * 1.15);
  }

  /* Logische Canvas-Groesse: client-/rect-Maß von Canvas/Parent zuerst,
     sonst gemerktes Fallback-/Attribut-Maß (wie Bestand in ux-training-chart). */
  function sizeFor(cv) {
    var parent = null;
    try { parent = cv.parentElement; } catch (e) {}
    var cands = [cv, parent], W = 0, H = 0, i, el, r;
    for (i = 0; i < cands.length; i++) {
      el = cands[i]; if (!el) continue;
      if (!W && isNum(el.clientWidth) && el.clientWidth > 0) W = el.clientWidth;
      if (!H && isNum(el.clientHeight) && el.clientHeight > 0) H = el.clientHeight;
    }
    for (i = 0; i < cands.length; i++) {
      el = cands[i]; if (!el) continue;
      try { r = el.getBoundingClientRect ? el.getBoundingClientRect() : null; } catch (e) { r = null; }
      if (r) {
        if (!W && isNum(r.width) && r.width > 0) W = r.width;
        if (!H && isNum(r.height) && r.height > 0) H = r.height;
      }
    }
    if (!W || !H) {
      if (isNum(cv.__trIW) && cv.__trIW > 0) { W = W || cv.__trIW; H = H || cv.__trIH; }
      else {
        if (!W && isNum(cv.width) && cv.width > 0) W = cv.width;
        if (!H && isNum(cv.height) && cv.height > 0) H = cv.height;
        if (!W) W = 320;
        if (!H) H = W; /* quadratisch */
      }
      try { cv.__trIW = W; cv.__trIH = H; } catch (e) {}
    }
    return { w: W, h: H };
  }

  function drawCanvas(cv, items, dist, exagg) {
    var size = sizeFor(cv), W = size.w, H = size.h;
    if (!(W > 0) || !(H > 0)) return;
    var dpr = 1;
    try { var dp = parseFloat(window.devicePixelRatio); if (isFinite(dp) && dp > 0) dpr = dp; } catch (e) {}
    dpr = Math.min(dpr, 2);
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    try { if (cv.width !== pw) cv.width = pw; if (cv.height !== ph) cv.height = ph; } catch (e) {}
    var ctx = cv.getContext ? cv.getContext('2d') : null;
    if (!ctx) return;
    if (ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ctx.clearRect) ctx.clearRect(0, 0, W, H);

    /* Quadratischer Plot, exakt auf die Canvas-Mitte zentriert (symmetrische
       Ränder: Plotmitte = Fadenkreuz = Baseline-Aufschlagpunkt (0,0)). */
    var inset = Math.max(24, Math.round(Math.min(W, H) * 0.07));
    var P = Math.max(40, Math.min(W, H) - 2 * inset);
    var px = (W - P) / 2, py = (H - P) / 2;
    var cx = W / 2, cy = H / 2, half = P / 2;

    var maxAbs = 0;
    items.forEach(function (it) {
      if (!it.row) return;
      maxAbs = Math.max(maxAbs, Math.abs(it.dDrop), Math.abs(it.dWind));
    });
    var halfWin = halfWindow(maxAbs, exagg); /* in überhöhten cm */
    function X(dWindCm) { return cx + (dWindCm * exagg / halfWin) * half; }
    function Y(dDropCm) { return cy + (dDropCm * exagg / halfWin) * half; }

    var cLine = cssVar('--line-soft', '#1a2636');
    var cRing = cssVar('--line', '#24344a');
    var cText = cssVar('--text-faint', '#64788e');
    var cDim = cssVar('--text-dim', '#9db0c3');

    ctx.fillStyle = cssVar('--surface-2', '#111823');
    ctx.fillRect(px, py, P, P);

    /* Zielscheiben-Ringe */
    ctx.strokeStyle = cRing;
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      ctx.beginPath(); ctx.arc(cx, cy, half * f, 0, Math.PI * 2); ctx.stroke();
    });

    /* cm-Raster in ECHTEN cm (Achsenwerte = Delta ohne Überhöhung) */
    var realHalf = halfWin / exagg;
    var step = niceStep(realHalf / 3);
    ctx.font = '9px ' + cssVar('--font-num', 'monospace');
    ctx.strokeStyle = cLine;
    ctx.lineWidth = 1;
    ctx.fillStyle = cText;
    var k0 = Math.ceil(-realHalf / step - 1e-9), k1 = Math.floor(realHalf / step + 1e-9);
    for (var k = k0; k <= k1; k++) {
      if (k === 0) continue; /* Nulllinie = Fadenkreuz darunter */
      var gv = Math.round(k * step * 10) / 10;
      var gx = X(gv), gy = Y(gv);
      ctx.beginPath(); ctx.moveTo(gx, py); ctx.lineTo(gx, py + P); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + P, gy); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(fmtTick(gv), gx, py + P - 4);
      ctx.textAlign = 'left';
      ctx.fillText(fmtTick(gv), px + 3, gy - 3);
    }

    /* Fadenkreuz = Baseline (0,0 relativ) */
    ctx.strokeStyle = cDim;
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(px, cy); ctx.lineTo(px + P, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, py); ctx.lineTo(cx, py + P); ctx.stroke();
    ctx.fillStyle = cDim;
    ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = '9px ' + cssVar('--font-ui', 'sans-serif');
    ctx.textAlign = 'left';
    ctx.fillText('0,0 · ' + L('Baseline', 'Baseline'), cx + 5, cy - 5);

    /* Ehrliche Beschriftung: Überhöhung + gewaehlte Distanz */
    ctx.font = '700 10px ' + cssVar('--font-ui', 'sans-serif');
    ctx.fillStyle = cDim;
    ctx.textAlign = 'left';
    ctx.fillText(exagg > 1
      ? '×' + fmtExagg(exagg) + ' ' + L('überhöht', 'exaggerated')
      : '×' + fmtExagg(exagg), px + 6, py + 14);
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(dist) + ' m', px + P - 6, py + 14);
    ctx.textAlign = 'left';

    /* Je Effekt: Verbindungslinie Zentrum → Marker (Richtung + Größe) */
    items.forEach(function (it) {
      if (!it.row || (it.dDrop === 0 && it.dWind === 0)) return;
      var mx = X(it.dWind), my = Y(it.dDrop);
      mx = Math.max(px + 9, Math.min(px + P - 9, mx));
      my = Math.max(py + 9, Math.min(py + P - 9, my));
      ctx.strokeStyle = it.def.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
      ctx.fillStyle = it.def.color;
      ctx.beginPath(); ctx.arc(mx, my, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = cssVar('--bg', '#0b0f16');
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(mx, my, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 9px ' + cssVar('--font-ui', 'sans-serif');
      ctx.textAlign = 'center';
      ctx.fillText(String(it.no), mx, my + 3);
      ctx.textAlign = 'left';
    });

    /* Plotrahmen zum Schluss (Linien/Marker bleiben sichtbar darunter) */
    ctx.strokeStyle = cRing;
    ctx.lineWidth = 1;
    ctx.strokeRect(px, py, P, P);
  }

  var busy = false;
  function draw() {
    if (busy) return;
    busy = true;
    try {
      var res = lastResult();
      if (!res || !res.effects) return; /* still no-op ohne UXTraining.lastResult */
      var dist = getDist(), exagg = getExagg();
      var items = buildItems(res.effects, dist);
      buildLegend(items);
      var cv = null;
      try { cv = document.getElementById('tr-impact-canvas'); } catch (e) {}
      if (cv) {
        ensureObserver(cv);
        try { drawCanvas(cv, items, dist, exagg); } catch (e) {}
      }
    } catch (e) {} finally { busy = false; }
  }

  /* ---------------------------------------------------------- LIFECYCLE */
  var ro = null, roCanvas = null, roTarget = null;
  function ensureObserver(cv) {
    var target = null;
    try { target = cv.parentElement || cv; } catch (e) { target = cv; }
    if (ro && roCanvas === cv && roTarget === target) return;
    roCanvas = cv; roTarget = target;
    if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }
    if (!window.ResizeObserver) return;
    try {
      ro = new ResizeObserver(function () { draw(); });
      ro.observe(target);
    } catch (e) { ro = null; }
  }

  /* Gleiches Event-Objekt kann über document- UND window-Listener laufen:
     kurzzeitiges Dedupe per Identität + Zeitstempel. */
  var lastEv = null, lastEvT = 0;
  function seen(ev) {
    if (!ev) return false;
    var now = Date.now();
    if (ev === lastEv && now - lastEvT < 100) return true;
    lastEv = ev; lastEvT = now;
    return false;
  }
  function onDist(ev) {
    if (seen(ev)) return;
    var v = detailNum(ev, ['dist', 'distance', 'd', 'value']);
    state.dist = (v !== null && v > 0) ? v : null;
    state.distSel = selectNum('tr-dist');
    draw();
  }
  function onExagg(ev) {
    if (seen(ev)) return;
    var v = detailNum(ev, ['exagg', 'factor', 'multiplier', 'value']);
    state.exagg = (v !== null && v > 0) ? v : null;
    state.exaggSel = selectNum('tr-exagg');
    draw();
  }
  function onData(ev) {
    if (seen(ev)) return;
    draw();
  }
  function onWin(type, fn) {
    try { if (window.addEventListener) window.addEventListener(type, fn); } catch (e) {}
    try { if (document.addEventListener) document.addEventListener(type, fn); } catch (e) {}
  }
  onWin('sniper:training-data', onData);
  onWin('sniper:training-dist', onDist);
  onWin('sniper:training-exagg', onExagg);
  onWin('resize', function () { draw(); });
  try {
    document.addEventListener('change', function (ev) {
      if (ev && ev.target && (ev.target.id === 'tr-dist' || ev.target.id === 'tr-exagg')) {
        state.dist = null; state.exagg = null;
        draw();
      }
    });
  } catch (e) {}

  /* Panel/Canvas erscheint ggf. erst nach Script-Ladung (Coder 3 mountet):
     bei neuer Canvas-Identität einmal zeichnen + Observer umhängen. */
  try {
    var moRoot = (typeof document !== 'undefined' && document.body) ? document.body
      : (typeof document !== 'undefined' ? document.documentElement : null);
    if (moRoot && window.MutationObserver) {
      new MutationObserver(function () {
        if (busy) return;
        var cv = null;
        try { cv = document.getElementById('tr-impact-canvas'); } catch (e) {}
        if (cv && cv !== roCanvas) draw();
      }).observe(moRoot, { childList: true, subtree: true });
    }
  } catch (e) {}

  draw();
  window.UXTrainingImpact = { redraw: draw, effects: EFFECTS };
  window.SniperTrainingImpact = window.UXTrainingImpact;
})();
