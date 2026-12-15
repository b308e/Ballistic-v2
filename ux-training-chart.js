/* ============================================================================
   ux-training-chart.js — Delta-Verläufe des Effekt-Trainings
   Datenquelle ausschliesslich window.UXTraining.lastResult (Coder 3):
     { ok, effects: { <key>: { deltas: [{ d, dDropCm, dWindCm, mach, v }] } } }
   Keine Solver-Aufrufe. Ohne lastResult bleibt das Modul still (no-op).
   Je <canvas class="tr-chart" data-tr-chart="<key>">: ΔDrop durchgezogen,
   ΔWind gestrichelt, in cm MIT Überhöhung aus #tr-exagg (Default ×10).
   Achse ehrlich im Plot beschriftet 'cm (×N)'; Auto-Skala = max|Wert| ×
   Überhöhung, Striche bei 0 / ±max/2 / ±max, Distanzmarken alle 250 m
   bis zum Datenmax. Null-Werte (unerreichte Samples) = Linienlücke.
   Redraw bei 'sniper:training-data' / 'sniper:training-exagg'.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__sniperTrainingChartMounted) return;
  window.__sniperTrainingChartMounted = true;

  var COLORS = {
    coriolis: '#4287f5', eotvos: '#38d39f', spin: '#f5a524',
    transsonic: '#9b59b6', wind: '#22c3d8', density: '#9db0c3', slope: '#e06c5a'
  };
  var DEF_EXAGG = 10;

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function cssVar(n, f) {
    try { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || f; }
    catch (e) { return f; }
  }
  function lastResult() {
    try { var t = window.UXTraining; return (t && t.lastResult) ? t.lastResult : null; }
    catch (e) { return null; }
  }
  function exaggeration() {
    try {
      var s = document.getElementById('tr-exagg');
      if (s) { var n = parseFloat(s.value); if (isFinite(n) && n > 0) return n; }
    } catch (e) {}
    return DEF_EXAGG;
  }
  function fmtExagg(n) { return Math.round(n) === n ? String(Math.round(n)) : String(Math.round(n * 100) / 100); }
  function fmtVal(v) {
    if (v === 0) return '0';
    var a = Math.abs(v);
    var s = a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2);
    if (parseFloat(s) === 0) return '0';
    return v > 0 ? '+' + s : s;
  }
  function dprOf() {
    var d = 0;
    try { d = parseFloat(window.devicePixelRatio); } catch (e) {}
    if (!isFinite(d) || d <= 0) d = 1;
    return Math.min(d, 2);
  }

  function findCanvases() {
    var list = null;
    try { list = document.querySelectorAll('canvas[data-tr-chart]'); } catch (e) {}
    if (!list || !list.length) {
      try { list = document.querySelectorAll('[data-tr-chart]'); } catch (e) { list = []; }
    }
    var out = [];
    if (list) for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].getContext) out.push(list[i]);
    }
    return out;
  }

  function chartKey(cv) {
    try { if (cv.getAttribute) { var k = cv.getAttribute('data-tr-chart'); if (k) return k; } } catch (e) {}
    try { if (cv.dataset && cv.dataset.trChart) return cv.dataset.trChart; } catch (e) {}
    return null;
  }

  /* Effekt-Daten normalisieren (Original bleibt unverändert gelassen). */
  function pointsFor(res, key) {
    var fx = (res && res.effects) ? res.effects[key] : null;
    var deltas = (fx && Array.isArray(fx.deltas)) ? fx.deltas : null;
    if (!deltas) return null;
    var pts = [], maxD = 0, maxAbs = null;
    for (var i = 0; i < deltas.length; i++) {
      var r = deltas[i];
      if (!r || !isNum(r.d) || r.d < 0) continue;
      var drop = isNum(r.dDropCm) ? r.dDropCm : null;
      var wind = isNum(r.dWindCm) ? r.dWindCm : null;
      pts.push({ d: r.d, drop: drop, wind: wind });
      if (r.d > maxD) maxD = r.d;
      var vals = [drop, wind];
      for (var j = 0; j < vals.length; j++) {
        if (vals[j] !== null) {
          var a = Math.abs(vals[j]);
          if (maxAbs === null || a > maxAbs) maxAbs = a;
        }
      }
    }
    if (!pts.length || maxAbs === null || !(maxD > 0)) return null;
    pts.sort(function (a, b) { return a.d - b.d; });
    return { pts: pts, maxD: maxD, maxAbs: maxAbs };
  }

  /* Logische Zeichenfläche: Canvas-Maß vor Parent-Maß (wie Bestand über den
     Wrap), sonst Attribut-/Fallback-Maß — verdeckte Panels zeichnen in
     Fallback-Größe und werden per ResizeObserver bei Sichtbarkeit neu
     gezeichnet. Einmal gewähltes Fallback-Maß wird gemerkt, damit das
     (DPR-skalierte) width-Attribut nicht als CSS-Maß missverstanden wird.
     Beim Canvas selbst zählt das Rect-Maß (Borderbox) vor clientWidth:
     ux-training.js (Coder 3) zeichnet dieselben Canvases und vergleicht
     canvas.width gegen rect×DPR — gleiches Backing-Maß verhindert, dass
     sein MutationObserver-Tick dieses Chart wieder überschreibt. */
  function sizeFor(cv) {
    var parent = null;
    try { parent = cv.parentElement; } catch (e) {}
    var W = 0, H = 0;
    function fromRect(el) {
      var r = null;
      try { r = el.getBoundingClientRect ? el.getBoundingClientRect() : null; } catch (e) {}
      if (r) {
        if (!W && isNum(r.width) && r.width > 0) W = r.width;
        if (!H && isNum(r.height) && r.height > 0) H = r.height;
      }
    }
    function fromClient(el) {
      if (!W && isNum(el.clientWidth) && el.clientWidth > 0) W = el.clientWidth;
      if (!H && isNum(el.clientHeight) && el.clientHeight > 0) H = el.clientHeight;
    }
    if (cv) { fromRect(cv); fromClient(cv); }
    if (parent) { fromClient(parent); fromRect(parent); }
    if (!W || !H) {
      if (isNum(cv.__trW) && cv.__trW > 0) { W = W || cv.__trW; H = H || cv.__trH; }
      else {
        if (!W && isNum(cv.width) && cv.width > 0) W = cv.width;
        if (!H && isNum(cv.height) && cv.height > 0) H = cv.height;
        if (!W) W = 320;
        if (!H) H = 150;
      }
      try { cv.__trW = W; cv.__trH = H; } catch (e) {}
    }
    return { w: W, h: H };
  }

  function clearCanvas(cv) {
    try {
      var s = sizeFor(cv);
      var ctx = cv.getContext ? cv.getContext('2d') : null;
      if (!ctx || !ctx.clearRect) return;
      var dpr = dprOf();
      if (ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, s.w, s.h);
    } catch (e) {}
  }

  function drawOne(cv, res, exagg) {
    var key = chartKey(cv);
    var color = key ? COLORS[key] : null;
    var data = (key && color) ? pointsFor(res, key) : null;
    if (!data) { clearCanvas(cv); return; }

    var size = sizeFor(cv), W = size.w, H = size.h;
    var dpr = dprOf();
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    try { if (cv.width !== pw) cv.width = pw; if (cv.height !== ph) cv.height = ph; } catch (e) {}
    var ctx = cv.getContext ? cv.getContext('2d') : null;
    if (!ctx) return;
    if (ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ctx.clearRect) ctx.clearRect(0, 0, W, H);

    var PL = 54, PR = 12, PT = 19, PB = 24;
    var iw = W - PL - PR, ih = H - PT - PB;
    if (!(iw > 10) || !(ih > 10)) return;

    var yMaxEx = data.maxAbs * exagg;
    if (!(yMaxEx > 0)) yMaxEx = exagg;
    var half = yMaxEx * 1.08; /* kleine Luft über ±max, Striche bleiben bei ±max */
    function X(d) { return PL + (d / data.maxD) * iw; }
    function Y(vEx) { return PT + ih / 2 - (vEx / half) * (ih / 2); }

    var cLine = cssVar('--line-soft', '#1a2636');
    var cText = cssVar('--text-faint', '#64788e');
    var cZero = cssVar('--text-dim', '#9db0c3');

    ctx.font = '10px ' + cssVar('--font-num', 'monospace');
    ctx.lineWidth = 1;

    /* Y-Striche: 0 / ±max/2 / ±max (× Überhöhung), Nulllinie stärker. */
    var yTicks = [-yMaxEx, -yMaxEx / 2, 0, yMaxEx / 2, yMaxEx];
    yTicks.forEach(function (v) {
      var yy = Y(v);
      if (v !== 0) {
        ctx.strokeStyle = cLine;
        ctx.beginPath(); ctx.moveTo(PL, yy); ctx.lineTo(PL + iw, yy); ctx.stroke();
      }
      ctx.fillStyle = cText;
      ctx.textAlign = 'right';
      ctx.fillText(fmtVal(v), PL - 6, yy + 3);
    });
    ctx.strokeStyle = cZero;
    ctx.lineWidth = 1.2;
    if (ctx.setLineDash) ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(PL, Y(0)); ctx.lineTo(PL + iw, Y(0)); ctx.stroke();
    if (ctx.setLineDash) ctx.setLineDash([]);
    ctx.lineWidth = 1;

    /* X-Striche: 0, 250, 500, ... bis Datenmax (+ Datenmax selbst am Ende). */
    var marks = [];
    for (var md = 0; md <= data.maxD; md += 250) marks.push(md);
    if (!marks.length || marks[marks.length - 1] !== data.maxD) marks.push(data.maxD);
    marks.forEach(function (m) {
      var xx = X(m);
      ctx.strokeStyle = cLine;
      ctx.beginPath(); ctx.moveTo(xx, PT); ctx.lineTo(xx, PT + ih); ctx.stroke();
      ctx.fillStyle = cText;
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.round(m)), xx, H - 8);
    });

    function series(field, dash) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (ctx.setLineDash) ctx.setLineDash(dash);
      ctx.beginPath();
      var started = false;
      data.pts.forEach(function (p) {
        var v = p[field];
        if (v === null || v === undefined) { started = false; return; } /* Lücke */
        var x = X(p.d), y = Y(v * exagg);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      if (ctx.setLineDash) ctx.setLineDash([]);
    }
    series('wind', [5, 4]); /* gestrichelt zuerst, ΔDrop liegt darüber */
    series('drop', []);

    /* Ehrliche Achseneinheit im Plot. */
    ctx.fillStyle = cText;
    ctx.textAlign = 'left';
    ctx.fillText('cm (×' + fmtExagg(exagg) + ')', PL, PT - 6);

    /* Mini-Legende: durchgezogen = ΔDrop, gestrichelt = ΔWind. */
    if (iw > 130) {
      ctx.font = '9px ' + cssVar('--font-num', 'monospace');
      function legendRow(label, y, dash) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        if (ctx.setLineDash) ctx.setLineDash(dash);
        ctx.beginPath(); ctx.moveTo(PL + iw - 74, y - 3); ctx.lineTo(PL + iw - 54, y - 3); ctx.stroke();
        if (ctx.setLineDash) ctx.setLineDash([]);
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.fillText(label, PL + iw - 48, y);
      }
      legendRow('ΔDrop', PT + 10, []);
      legendRow('ΔWind', PT + 22, [5, 4]);
    }
  }

  function drawAll(list) {
    var res = lastResult();
    if (!res || !res.effects) return; /* still no-op ohne Daten */
    var cvs = (list && list.length) ? list : findCanvases();
    if (!cvs.length) return;
    var ex = exaggeration();
    for (var i = 0; i < cvs.length; i++) {
      try { drawOne(cvs[i], res, ex); } catch (e) {}
    }
  }

  /* ---------------------------------------------------------- LIFECYCLE */
  var chartRO = null, observedParents = [];
  var pend = false, busy = false;

  function observeParent(cv) {
    var p = null;
    try { p = cv.parentElement; } catch (e) {}
    if (!p) return;
    if (observedParents.indexOf(p) >= 0) return;
    if (!chartRO) {
      if (!window.ResizeObserver) return;
      try { chartRO = new ResizeObserver(function () { sched(); }); } catch (e) { return; }
    }
    try { chartRO.observe(p); } catch (e) { return; }
    observedParents.push(p);
  }

  function mountAll() {
    if (busy) return;
    busy = true;
    try {
      var list = findCanvases();
      for (var i = 0; i < list.length; i++) observeParent(list[i]);
      drawAll(list);
    } catch (e) {} finally { busy = false; }
  }

  function sched() {
    if (pend) return;
    pend = true;
    var run = function () { pend = false; mountAll(); };
    try {
      if (window.requestAnimationFrame) { window.requestAnimationFrame(run); return; }
    } catch (e) {}
    run();
  }

  function onWin(type, fn) { try { if (window.addEventListener) window.addEventListener(type, fn); } catch (e) {} }
  /* Redraw direkt (synchron) auf die Vertrags-Events, wie Bestand-Module
     ihre Chart-Redraws auslösen. */
  onWin('sniper:training-data', function () { drawAll(); });
  onWin('sniper:training-exagg', function () { drawAll(); });
  onWin('resize', function () { drawAll(); });
  try {
    document.addEventListener('change', function (ev) {
      if (ev && ev.target && ev.target.id === 'tr-exagg') drawAll();
    });
  } catch (e) {}

  var root = null;
  try { root = document.getElementById('app'); } catch (e) {}
  if (root) {
    try {
      if (window.MutationObserver) new MutationObserver(sched).observe(root, { childList: true, subtree: true });
    } catch (e) {}
  }
  mountAll();
  window.SniperTrainingChart = { redraw: drawAll };
})();
