/* ============================================================================
   ux-reticle.js — Zielfernrohr-Simulation / Holdover v2.1.0
   Datenquelle: window.SniperData. Rohe metrische Werte, Vorzeichen bleibt.
   dropCm positiv = tief => impactY = cy + dropMil*ppm (Canvas-Y nach unten).
   Vor der Zero ist drop negativ => Treffpunkt oben, Haltepunkt unten.
   Alle DOM-Writes geguardet + Render-Budget gegen Observer-Kaskaden.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__sniperReticleMounted) return;
  window.__sniperReticleMounted = true;

  var KEY = 'sniperReticle.v2';
  var MIL_PER_MOA = 0.2908882086657216;
  var DEF = { ret: 'mildot', mag: 10, ffp: true, dist: 0, target: 'ipsc', hCm: 45, mode: 'hold', wind: true, illum: true, sway: false, sceneOffsetMil: 0, fx: '' };
  var S = JSON.parse(JSON.stringify(DEF));
  try { var p = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('sniperReticle.v1') || '{}'); for (var k in DEF) if (p[k] !== undefined) S[k] = p[k]; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  // Schulungs-Modul (optional): Effekt-Isolation nur wenn window.UXTraining existiert.
  var FX = [
    { key: 'coriolis', de: 'Coriolis', en: 'Coriolis', color: '#4287f5' },
    { key: 'eotvos', de: 'Eötvös', en: 'Eötvös', color: '#38d39f' },
    { key: 'spin', de: 'Spin Drift', en: 'Spin drift', color: '#f5a524' },
    { key: 'transsonic', de: 'Transsonik', en: 'Transsonic', color: '#9b59b6' },
    { key: 'wind', de: 'Wind', en: 'Wind', color: '#22c3d8' },
    { key: 'density', de: 'Dichte', en: 'Density', color: '#9db0c3' },
    { key: 'slope', de: 'Neigung', en: 'Slope', color: '#e06c5a' }
  ];
  function fxDef(key) { for (var i = 0; i < FX.length; i++) if (FX[i].key === key) return FX[i]; return null; }
  function fxName(def) { return L(def.de, def.en); }
  function fxSelectHtml() {
    if (!window.UXTraining) return '';
    var opts = FX.map(function (f) { return '<option value="' + f.key + '">' + L(f.de, f.en) + '</option>'; }).join('');
    return '<label class="field"><span class="field-label">' + L('Effekt isolieren', 'Isolate effect') + '</span><select class="input" id="rt-fx"><option value="">' + L('Alle (wie bisher)', 'All (as before)') + '</option>' + opts + '</select></label>';
  }
  function fxDeltaAt(key, distM) {
    var tr = window.UXTraining;
    if (!tr || !tr.lastResult || !tr.lastResult.effects) return null;
    var eff = tr.lastResult.effects[key];
    if (!eff || !Array.isArray(eff.deltas)) return null;
    var best = null;
    for (var i = 0; i < eff.deltas.length; i++) {
      var r = eff.deltas[i];
      if (isFinite(r.d) && r.d <= distM && (!best || r.d > best.d)) best = r;
    }
    if (!best) return null;
    return { d: best.d, dDropCm: isFinite(best.dDropCm) ? best.dDropCm : 0, dWindCm: isFinite(best.dWindCm) ? best.dWindCm : 0 };
  }

  function DE() { return (document.documentElement.lang || 'de').toLowerCase().indexOf('de') === 0; }
  function L(a, b) { return DE() ? a : b; }
  function cssVar(n, f) { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || f; }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  function setHTML(el, h) { if (el && el.innerHTML !== h) el.innerHTML = h; }
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function setVal(el, v) { if (el && el.value !== String(v)) el.value = String(v); }
  function setChk(el, v) { if (el && el.checked !== !!v) el.checked = !!v; }

  var budget = { n: 0, t0: 0, off: 0 };
  function allow() {
    var now = Date.now();
    if (now < budget.off) return false;
    if (now - budget.t0 > 250) { budget.t0 = now; budget.n = 0; }
    if (++budget.n > 24) { budget.off = now + 2000; console.warn('[ux-reticle] Kaskade gestoppt'); return false; }
    return true;
  }

  function isImp() { return !!(window.SniperData && window.SniperData.units === 'imperial'); }
  function dX(m) { return isImp() ? m / 0.9144 : m; }
  function xU() { return isImp() ? 'yd' : 'm'; }
  function clickMil() { var d = window.SniperData; return d && d.clickUnit === 'moa25' ? 0.25 * MIL_PER_MOA : 0.1; }

  function rows() {
    var d = window.SniperData;
    if (!d || !d.A || !Array.isArray(d.A.rows)) return [];
    var o = [];
    for (var i = 0; i < d.A.rows.length; i++) {
      var r = d.A.rows[i];
      if (r.unreachable || !isFinite(r.dropCm)) continue;
      o.push({ d: r.d, drop: r.dropCm, drift: isFinite(r.windageCm) ? r.windageCm : 0 });
    }
    return o;
  }
  function solution() {
    var rs = rows().filter(function (r) { return r.d > 0; });
    if (!rs.length) return null;
    if (!S.dist || !rs.some(function (r) { return r.d === S.dist; })) S.dist = rs[Math.min(3, rs.length - 1)].d;
    var r = null;
    for (var i = 0; i < rs.length; i++) if (rs[i].d === S.dist) r = rs[i];
    if (!r) return null;
    return { d: r.d, dropMil: (r.drop * 10) / r.d, windMil: S.wind ? (r.drift * 10) / r.d : 0, cm: clickMil() };
  }

  var canvas = null, wrap = null, ro = null, raf = null;

  function mount() {
    if (document.getElementById('ux-reticle')) return;
    var sec = document.getElementById('sec-calc');
    if (!sec || !document.querySelector('.result-card')) return;
    var c = document.createElement('div');
    c.className = 'card'; c.id = 'ux-reticle';
    c.innerHTML =
      '<div class="chart-head"><h3>' + L('Zielfernrohr · Haltepunkt', 'Scope · Hold Point') + '</h3><div class="chips" id="rt-chips" style="margin:0"></div></div>' +
      '<div id="rt-wrap" style="position:relative;height:min(62vw,440px);border:1px solid var(--line-soft);border-radius:14px;overflow:hidden;background:#04060a">' +
      '<canvas id="rt-canvas" style="position:absolute;inset:0;width:100%;height:100%;display:block"></canvas></div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;font-size:.7rem;color:var(--text-faint)">' +
      '<span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + cssVar('--amber', '#f5a524') + ';margin-right:5px"></i>' + L('Haltepunkt (hier zielen)', 'Hold point (aim here)') + '</span>' +
      '<span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + cssVar('--green', '#38d39f') + ';margin-right:5px"></i>' + L('Treffpunkt bei Zentrum-Halt', 'Impact if holding center') + '</span></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:12px">' +
      '<label class="field"><span class="field-label">' + L('Absehen', 'Reticle') + '</span><select class="input" id="rt-ret"><option value="mildot">Mil-Dot</option><option value="moa">MOA</option><option value="horus">Horus</option><option value="tremor">Tremor3</option><option value="g2c">G2C (4er)</option></select></label>' +
      '<label class="field"><span class="field-label">' + L('Vergrößerung', 'Magnification') + ' <b id="rt-magv">10×</b></span><input class="range" type="range" id="rt-mag" min="1" max="25" step="1" value="10"></label>' +
      '<div class="field"><span class="field-label">' + L('Absehen-Ebene', 'Reticle plane') + '</span><div class="segmented" style="margin:0"><button type="button" class="seg-btn" id="rt-ffp">FFP</button><button type="button" class="seg-btn" id="rt-sfp">SFP</button></div></div>' +
      '<label class="field"><span class="field-label">' + L('Distanz', 'Distance') + '</span><select class="input" id="rt-dist"></select></label>' +
      '<label class="field"><span class="field-label">' + L('Ziel', 'Target') + '</span><select class="input" id="rt-target"><option value="ipsc">IPSC (45 cm)</option><option value="mann">' + L('Mann (175 cm)', 'Man (175 cm)') + '</option><option value="brust">' + L('Brust (50 cm)', 'Chest (50 cm)') + '</option><option value="hase">' + L('Hase (35 cm)', 'Hare (35 cm)') + '</option><option value="custom">' + L('Eigene Höhe', 'Custom height') + '</option></select></label>' +
      '<label class="field"><span class="field-label">' + L('Zielhöhe (cm)', 'Target height (cm)') + '</span><input class="input" type="number" id="rt-h" min="5" max="300" step="1" value="45"></label>' +
      '<div class="field"><span class="field-label">' + L('Korrektur', 'Correction') + '</span><div class="segmented" style="margin:0"><button type="button" class="seg-btn" id="rt-hold">Hold</button><button type="button" class="seg-btn" id="rt-dial">Dial</button></div></div>' +
      '<div class="field"><span class="field-label">' + L('Wind einrechnen', 'Include wind') + '</span><span class="toggle-row" style="min-height:38px"><span class="hint" style="margin:0">' + L('Seitenabweichung', 'Lateral drift') + '</span><span class="switch"><input type="checkbox" id="rt-wind"><span class="slider"></span></span></span></div>' +
      '<div class="field"><span class="field-label">' + L('Beleuchtung', 'Illumination') + '</span><span class="toggle-row" style="min-height:38px"><span class="hint" style="margin:0">' + L('Rotpunkt', 'Red dot') + '</span><span class="switch"><input type="checkbox" id="rt-illum"><span class="slider"></span></span></span></div>' +
      '<div class="field"><span class="field-label">' + L('Atem-Sway', 'Breathing sway') + '</span><span class="toggle-row" style="min-height:38px"><span class="hint" style="margin:0">' + L('Simulation', 'Simulation') + '</span><span class="switch"><input type="checkbox" id="rt-sway"><span class="slider"></span></span></span></div>' +
      '<label class="field"><span class="field-label">' + L('Szenenversatz (Mil)', 'Scene offset (Mil)') + ' <b id="rt-offv">0.0</b></span><input class="range" type="range" id="rt-offset" min="-10" max="10" step="0.5" value="0"></label>' +
      fxSelectHtml() +
      '<div class="field"><span class="field-label">' + L('Aktionen', 'Actions') + '</span><div class="btn-row" style="margin:0"><button type="button" class="btn btn-small btn-primary" id="rt-export">PNG</button><button type="button" class="btn btn-small btn-ghost" id="rt-reset">Reset</button></div></div></div>' +
      '<p class="hint">' + L('Treffpunkt positiv = tief. Vor der Einschießdistanz liegt das Geschoss über der Visierlinie — dann zeigt der Haltepunkt nach unten.', 'Positive impact = low. Before zero the bullet is above the line of sight — the hold point then points downward.') + '</p>';
    sec.appendChild(c);
    wrap = c.querySelector('#rt-wrap');
    canvas = c.querySelector('#rt-canvas');
    syncControls();
    c.addEventListener('input', onCtl);
    c.addEventListener('change', onCtl);
    c.addEventListener('click', function (ev) {
      var id = ev.target.id;
      if (id === 'rt-ffp') { S.ffp = true; save(); syncControls(); draw(); }
      if (id === 'rt-sfp') { S.ffp = false; save(); syncControls(); draw(); }
      if (id === 'rt-hold') { S.mode = 'hold'; save(); syncControls(); draw(); }
      if (id === 'rt-dial') { S.mode = 'dial'; save(); syncControls(); draw(); }
      if (id === 'rt-export' && canvas) { var a = document.createElement('a'); a.download = 'zielfernrohr-haltepunkt.png'; a.href = canvas.toDataURL('image/png'); a.click(); }
      if (id === 'rt-reset') { S = JSON.parse(JSON.stringify(DEF)); save(); syncControls(); draw(); }
    });
    if (ro) ro.disconnect();
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { draw(); }); ro.observe(wrap); }
    draw();
  }

  function onCtl(ev) {
    var id = ev.target.id, v = ev.target.value;
    if (id === 'rt-ret') S.ret = v;
    else if (id === 'rt-mag') { S.mag = parseInt(v, 10) || 10; setText(document.getElementById('rt-magv'), S.mag + '×'); }
    else if (id === 'rt-dist') S.dist = parseInt(v, 10) || 0;
    else if (id === 'rt-target') {
      S.target = v;
      var h = { mann: 175, brust: 50, hase: 35, ipsc: 45 }[v];
      if (h) { S.hCm = h; setVal(document.getElementById('rt-h'), h); }
    }
    else if (id === 'rt-h') { S.hCm = Math.max(5, Math.min(300, num(v) || 45)); S.target = 'custom'; setVal(document.getElementById('rt-target'), 'custom'); }
    else if (id === 'rt-wind') S.wind = ev.target.checked;
    else if (id === 'rt-illum') S.illum = ev.target.checked;
    else if (id === 'rt-sway') { S.sway = ev.target.checked; save(); loop(); return; }
    else if (id === 'rt-offset') { S.sceneOffsetMil = Math.max(-10, Math.min(10, num(v) || 0)); setText(document.getElementById('rt-offv'), S.sceneOffsetMil.toFixed(1)); }
    else if (id === 'rt-fx') S.fx = v;
    else return;
    save(); draw();
  }

  function syncControls() {
    var c = document.getElementById('ux-reticle'); if (!c) return;
    setVal(c.querySelector('#rt-ret'), S.ret);
    setVal(c.querySelector('#rt-mag'), S.mag);
    setVal(c.querySelector('#rt-h'), S.hCm);
    setVal(c.querySelector('#rt-target'), S.target);
    setVal(c.querySelector('#rt-offset'), S.sceneOffsetMil || 0);
    setChk(c.querySelector('#rt-wind'), S.wind);
    setChk(c.querySelector('#rt-illum'), S.illum);
    setChk(c.querySelector('#rt-sway'), S.sway);
    setText(c.querySelector('#rt-magv'), S.mag + '×');
    setText(c.querySelector('#rt-offv'), (S.sceneOffsetMil || 0).toFixed(1));
    if (window.UXTraining) setVal(c.querySelector('#rt-fx'), S.fx || '');
    c.querySelector('#rt-ffp').classList.toggle('active', S.ffp);
    c.querySelector('#rt-sfp').classList.toggle('active', !S.ffp);
    c.querySelector('#rt-hold').classList.toggle('active', S.mode === 'hold');
    c.querySelector('#rt-dial').classList.toggle('active', S.mode === 'dial');
    var ds = c.querySelector('#rt-dist');
    var rs = rows().filter(function (r) { return r.d > 0; });
    setHTML(ds, rs.map(function (r) { return '<option value="' + r.d + '">' + Math.round(dX(r.d)) + ' ' + xU() + '</option>'; }).join(''));
    setVal(ds, S.dist);
  }

  function loop() {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    if (!S.sway) { draw(0); return; }
    var tick = function (t) { draw(t); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = null; } }
    else if (S.sway) loop();
  });

  function draw(t) {
    if (!canvas || !canvas.isConnected || !wrap) return;
    var W = wrap.clientWidth, H = wrap.clientHeight; if (!W || !H) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var sol = solution();
    var cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 4;
    var fovMil = 370 / S.mag, ppm = (R * 2) / fovMil;
    var retPPM = S.ffp ? ppm : (R * 2) / (370 / 10);
    var sx = 0, sy = 0;
    if (S.sway && t) {
      sx = Math.sin(t / 900) * ppm * 0.22 + Math.sin(t / 311) * ppm * 0.06;
      sy = Math.cos(t / 1150) * ppm * 0.18 + Math.sin(t / 477) * ppm * 0.05;
    }
    var offPx = (S.sceneOffsetMil || 0) * ppm, groundY = cy + R * 0.35;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, cssVar('--bg-deep', '#06090d'));
    sky.addColorStop(0.55, cssVar('--surface-2', '#16202e'));
    sky.addColorStop(0.72, cssVar('--surface-3', '#1c2938'));
    sky.addColorStop(1, cssVar('--bg-deep', '#06090d'));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    var glow = ctx.createRadialGradient(cx, groundY + offPx, 4, cx, groundY + offPx, R * 1.2);
    glow.addColorStop(0, 'rgba(245,165,36,0.16)'); glow.addColorStop(1, 'rgba(245,165,36,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(6,9,13,0.55)'; ctx.fillRect(0, groundY + offPx, W, H);
    ctx.strokeStyle = 'rgba(157,176,195,0.10)'; ctx.lineWidth = 1;
    for (var g = 1; g <= 4; g++) { ctx.beginPath(); ctx.moveTo(0, groundY + offPx + g * R * 0.14); ctx.lineTo(W, groundY + offPx + g * R * 0.14); ctx.stroke(); }
    ctx.translate(sx, sy);
    var hMil = sol ? (S.hCm * 10) / sol.d : (S.hCm * 10) / 300;
    var hPx = Math.max(3, hMil * ppm);
    var aimY = cy + offPx, topY = aimY - hPx * 0.55, baseY = topY + hPx;
    ctx.fillStyle = cssVar('--text-dim', '#9db0c3');
    ctx.strokeStyle = 'rgba(245,165,36,0.5)'; ctx.lineWidth = 1;
    if (S.target === 'hase') {
      ctx.beginPath(); ctx.ellipse(cx, aimY, hPx * 0.55, hPx * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx - hPx * 0.2, topY + hPx * 0.2, hPx * 0.09, hPx * 0.28, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + hPx * 0.12, topY + hPx * 0.2, hPx * 0.09, hPx * 0.28, 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (S.target === 'ipsc' || S.target === 'brust' || S.target === 'custom') {
      var bw = hPx * 0.62, hw = bw / 2, sh = hPx * 0.14, headW = hPx * 0.2, headH = hPx * 0.17;
      ctx.beginPath();
      ctx.moveTo(cx - hw, topY + sh); ctx.lineTo(cx - headW, topY + headH); ctx.lineTo(cx - headW, topY);
      ctx.lineTo(cx + headW, topY); ctx.lineTo(cx + headW, topY + headH); ctx.lineTo(cx + hw, topY + sh);
      ctx.lineTo(cx + hw, baseY); ctx.lineTo(cx - hw, baseY); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeRect(cx - hw * 0.66, aimY + hPx * 0.1, hw * 1.32, hPx * 0.3);
      var aw = hPx * 0.26, ah = hPx * 0.22;
      ctx.strokeRect(cx - aw, aimY - ah, aw * 2, ah * 2);
      ctx.fillStyle = 'rgba(245,165,36,0.35)';
      ctx.beginPath(); ctx.arc(cx, aimY, Math.max(1.5, hPx * 0.06), 0, Math.PI * 2); ctx.fill();
    } else {
      var mw = hPx * 0.28, mhw = mw / 2, mhH = hPx * 0.13, kr = mhH / 2, hTop = topY, shY = hTop + mhH;
      ctx.beginPath(); ctx.arc(cx, hTop + kr, kr, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - mhw, shY); ctx.lineTo(cx + mhw, shY);
      ctx.lineTo(cx + mhw * 0.85, hTop + hPx * 0.56); ctx.lineTo(cx + mhw * 0.6, baseY);
      ctx.lineTo(cx + mhw * 0.15, baseY); ctx.lineTo(cx, hTop + hPx * 0.6);
      ctx.lineTo(cx - mhw * 0.15, baseY); ctx.lineTo(cx - mhw * 0.6, baseY);
      ctx.lineTo(cx - mhw * 0.85, hTop + hPx * 0.56); ctx.closePath(); ctx.fill();
    }
    if (sol) {
      var ix = cx + sol.windMil * ppm, iy = cy + sol.dropMil * ppm + offPx;
      if (S.mode === 'dial') { ix = cx; iy = cy + offPx; }
      ctx.font = '700 9px ' + cssVar('--font-ui', 'sans-serif');
      function label(txt, col, x, y) {
        var padX = 4, hgt = 13, w = ctx.measureText(txt).width + padX * 2;
        var flip = (x + 12 + w) > (cx + R - 6), bx = flip ? x - 12 - w : x + 12;
        var by = Math.max(cy - R + 6, Math.min(cy + R - hgt - 6, y - hgt / 2));
        ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(4,6,10,0.78)';
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, w, hgt, 3); ctx.fill(); } else ctx.fillRect(bx, by, w, hgt);
        ctx.strokeStyle = col; ctx.lineWidth = 1;
        if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, w, hgt, 3); ctx.stroke(); } else ctx.strokeRect(bx, by, w, hgt);
        ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(txt, bx + padX, by + hgt / 2 + 0.5); ctx.restore();
      }
      ctx.fillStyle = cssVar('--green', '#38d39f');
      ctx.shadowColor = cssVar('--green', '#38d39f'); ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(ix, iy, 4, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = cssVar('--green', '#38d39f'); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ix, iy, 8, 0, Math.PI * 2); ctx.stroke();
      label(L('TREFFPUNKT', 'IMPACT'), cssVar('--green', '#38d39f'), ix, iy);
      if (S.mode === 'hold') {
        var hx = cx - sol.windMil * ppm, hy = cy - sol.dropMil * ppm + offPx;
        ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(245,165,36,0.6)';
        ctx.beginPath(); ctx.moveTo(cx, cy + offPx); ctx.lineTo(hx, hy); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = cssVar('--amber', '#f5a524');
        ctx.shadowColor = cssVar('--amber', '#f5a524'); ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
        ctx.strokeStyle = cssVar('--amber', '#f5a524'); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2); ctx.stroke();
        label(L('HALTEPUNKT', 'HOLD'), cssVar('--amber', '#f5a524'), hx, hy);
      }
      // Schulung: isolierter Effekt als Δ-Raute relativ zum Haltepunkt (bestehende Zeichnung unverändert).
      if (window.UXTraining && S.fx && fxDef(S.fx) && sol.d > 0) {
        var fxD = fxDef(S.fx);
        var fxDelta = fxDeltaAt(S.fx, sol.d);
        if (fxDelta) {
          var fxDropMil = (fxDelta.dDropCm / 100) / sol.d * 1000;
          var fxWindMil = (fxDelta.dWindCm / 100) / sol.d * 1000;
          var fxHx = cx - sol.windMil * ppm, fxHy = cy - sol.dropMil * ppm + offPx;
          var fxMx = fxHx + fxWindMil * ppm, fxMy = fxHy + fxDropMil * ppm;
          var fxS = 7;
          ctx.save();
          ctx.shadowColor = fxD.color; ctx.shadowBlur = 10;
          ctx.fillStyle = fxD.color; ctx.strokeStyle = fxD.color; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(fxMx, fxMy - fxS); ctx.lineTo(fxMx + fxS, fxMy); ctx.lineTo(fxMx, fxMy + fxS); ctx.lineTo(fxMx - fxS, fxMy); ctx.closePath();
          ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
          ctx.restore();
          if (fxMx > cx - R && fxMx < cx + R && fxMy > cy - R && fxMy < cy + R) {
            function fxNum(v) { return (v > 0 ? '+' : '') + v.toFixed(1); }
            label('Δ ' + fxName(fxD) + ': ' + fxNum(fxDelta.dDropCm) + ' cm / ' + fxNum(fxDelta.dWindCm) + ' cm', fxD.color, fxMx, fxMy);
          }
        }
      }
    }
    drawReticle(ctx, cx, cy, R, retPPM);
    ctx.restore();
    ctx.fillStyle = '#04060a';
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(cx, cy, R, 0, Math.PI * 2, true); ctx.fill('evenodd');
    ctx.strokeStyle = cssVar('--line', '#24344a'); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    var glass = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.1, cx, cy, R);
    glass.addColorStop(0, 'rgba(88,166,255,0.07)'); glass.addColorStop(0.6, 'rgba(88,166,255,0.015)'); glass.addColorStop(1, 'rgba(4,6,10,0.35)');
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = glass; ctx.fillRect(0, 0, W, H); ctx.restore();
    updateChips(sol, fovMil, hMil);
  }

  function drawReticle(ctx, cx, cy, R, ppm) {
    var etch = cssVar('--text', '#e9f0f7'), lw = Math.max(1, ppm * 0.045);
    ctx.strokeStyle = etch; ctx.fillStyle = etch; ctx.lineWidth = lw;
    ctx.font = '600 8px ' + cssVar('--font-num', 'monospace'); ctx.textAlign = 'center';
    function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(cx + x1 * ppm, cy + y1 * ppm); ctx.lineTo(cx + x2 * ppm, cy + y2 * ppm); ctx.stroke(); }
    function dot(x, y, r) { ctx.beginPath(); ctx.arc(cx + x * ppm, cy + y * ppm, Math.max(1.1, r * ppm), 0, Math.PI * 2); ctx.fill(); }
    var ext = R / ppm + 1;
    if (S.ret === 'mildot') {
      line(-ext, 0, -10, 0); line(10, 0, ext, 0); line(0, -ext, 0, -10); line(0, 10, 0, ext);
      ctx.lineWidth = lw * 0.6; line(-10, 0, 10, 0); line(0, -10, 0, 10);
      for (var i = 1; i <= 10; i++) { dot(i, 0, 0.11); dot(-i, 0, 0.11); dot(0, i, 0.11); dot(0, -i, 0.11); }
    } else if (S.ret === 'moa') {
      var moa = MIL_PER_MOA;
      line(-ext, 0, -20 * moa, 0); line(20 * moa, 0, ext, 0); line(0, -ext, 0, -20 * moa); line(0, 20 * moa, 0, ext);
      ctx.lineWidth = lw * 0.6; line(-20 * moa, 0, 20 * moa, 0); line(0, -20 * moa, 0, 20 * moa);
      for (var m = 1; m <= 20; m++) {
        var len = m % 5 === 0 ? 0.5 : 0.25;
        line(m * moa, -len, m * moa, len); line(-m * moa, -len, -m * moa, len);
        line(-len, m * moa, len, m * moa); line(-len, -m * moa, len, -m * moa);
        if (m % 5 === 0) { ctx.fillText(m + '', cx + m * moa * ppm, cy - 0.7 * ppm); ctx.fillText(m + '', cx - 0.9 * ppm, cy + m * moa * ppm); }
      }
    } else if (S.ret === 'horus') {
      ctx.lineWidth = lw * 0.55; line(-ext, 0, ext, 0); line(0, -ext, 0, ext);
      for (var y = 1; y <= 10; y++) {
        line(-5, y, 5, y);
        for (var x = -5; x <= 5; x += 0.5) { var hl = (x % 1 === 0) ? 0.22 : 0.1; line(x, y - hl, x, y + hl); }
        ctx.fillText(y + '', cx + 5.6 * ppm, cy + y * ppm + 2);
      }
      for (var xx = -5; xx <= 5; xx++) if (xx !== 0) line(xx, 0, xx, 10);
    } else if (S.ret === 'tremor') {
      ctx.lineWidth = lw * 0.55; line(-ext, 0, ext, 0); line(0, -ext, 0, ext);
      for (var ty = 1; ty <= 10; ty++) {
        for (var tx = -6; tx <= 6; tx++) dot(tx, ty, 0.09);
        if (ty % 2 === 0) ctx.fillText(ty + '', cx + 6.7 * ppm, cy + ty * ppm + 2);
      }
      for (var ux = -6; ux <= 6; ux++) dot(ux, 0, 0.07);
    } else {
      ctx.lineWidth = lw * 3.2;
      line(-ext, 0, -6, 0); line(6, 0, ext, 0); line(0, -ext, 0, -6); line(0, 6, 0, ext);
      ctx.lineWidth = lw * 0.6; line(-6, 0, 6, 0); line(0, -6, 0, 6);
      [4, 6, 8].forEach(function (b) { ctx.lineWidth = lw * 1.4; line(-1.2, b, 1.2, b); });
    }
    if (S.illum) {
      ctx.fillStyle = cssVar('--red', '#ff5d6c');
      ctx.shadowColor = cssVar('--red', '#ff5d6c'); ctx.shadowBlur = 9;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.6, ppm * 0.09), 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = etch;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, ppm * 0.06), 0, Math.PI * 2); ctx.fill();
    }
  }

  function updateChips(sol, fovMil, hMil) {
    var el = document.getElementById('rt-chips'); if (!el) return;
    var html;
    if (!sol) {
      html = '<span class="chip"><span class="chip-label">' + L('Status', 'Status') + '</span><span class="chip-value">' +
        (window.SniperData ? L('Keine Berechnung', 'No solution') : L('app.js v2.1 erforderlich', 'app.js v2.1 required')) + '</span></span>';
    } else {
      var cm = sol.cm, eC = sol.dropMil / cm, wC = -sol.windMil / cm;
      var dir = sol.dropMil > 0.005 ? L('tief', 'low') : sol.dropMil < -0.005 ? L('hoch', 'high') : '–';
      html =
        '<span class="chip"><span class="chip-label">' + L('Treffpunkt', 'Impact') + '</span><span class="chip-value">' + (sol.dropMil >= 0 ? '+' : '') + sol.dropMil.toFixed(2) + ' mil · ' + dir + '</span></span>' +
        '<span class="chip"><span class="chip-label">' + L('Abdrift', 'Drift') + '</span><span class="chip-value">' + (sol.windMil >= 0 ? '+' : '') + sol.windMil.toFixed(2) + ' mil</span></span>' +
        '<span class="chip"><span class="chip-label">' + L('Höhe Klicks', 'Elev clicks') + '</span><span class="chip-value">' + Math.abs(eC).toFixed(1) + (eC > 0.05 ? ' ↑' : eC < -0.05 ? ' ↓' : '') + '</span></span>' +
        '<span class="chip"><span class="chip-label">' + L('Seite Klicks', 'Wind clicks') + '</span><span class="chip-value">' + Math.abs(wC).toFixed(1) + (wC < -0.05 ? ' L' : wC > 0.05 ? ' R' : '') + '</span></span>' +
        '<span class="chip"><span class="chip-label">FOV</span><span class="chip-value">' + fovMil.toFixed(1) + ' mil</span></span>' +
        '<span class="chip"><span class="chip-label">' + L('Ziel', 'Target') + '</span><span class="chip-value">' + hMil.toFixed(2) + ' mil</span></span>';
    }
    setHTML(el, html);
  }

  var pend = false, busy = false;
  function flush() {
    if (busy || !allow()) return;
    busy = true;
    try {
      mount();
      if (canvas && !canvas.isConnected) canvas = null;
      if (canvas) { syncControls(); draw(); }
    } finally { busy = false; }
  }
  function sched() { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; flush(); }); }
  window.SniperReticle = { redraw: sched, state: S };
  var root = document.getElementById('app');
  if (root) new MutationObserver(sched).observe(root, { childList: true, subtree: true });
  window.addEventListener('resize', function () { draw(); });
  function onTrainingData() { if (!window.UXTraining) return; if (canvas && canvas.isConnected) draw(); else sched(); }
  window.addEventListener('sniper:training-data', onTrainingData);
  document.addEventListener('sniper:training-data', onTrainingData);
  sched();
})();
