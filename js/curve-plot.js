/* js/curve-plot.js - Interactive titration-curve chart (zoom, pan, crosshair readout, adjustable scale).
   Known concentration  -> theoretical + experimental curves.
   Unknown / practice   -> experimental curve only (the theoretical curve would reveal the answer). */

  const chartStates = {};
  const CHART_PAD = { l: 54, r: 16, t: 30, b: 42 };

  function chartGetState(id) {
    if (!chartStates[id]) {
      chartStates[id] = { model: null, view: null, auto: true, sig: '', hover: null, infoId: null,
                          expanded: false, ptrs: new Map(), drag: null, pinch: null, bound: false,
                          layout: null, cssW: 0, cssH: 0 };
    }
    return chartStates[id];
  }

  /* ---------- helpers ---------- */
  function chartNiceStep(span, target) {
    const raw = span / Math.max(1, target);
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / p;
    return (m < 1.5 ? 1 : (m < 3 ? 2 : (m < 7 ? 5 : 10))) * p;
  }
  function chartFmt(v, step) {
    const d = Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));
    return v.toFixed(d);
  }
  function chartOpt(id, name) {
    const el = document.getElementById(id + '_opt' + name);
    return el ? el.checked : true;
  }

  /* ---------- model ---------- */
  function chartIndicatorBand(bKey, fKey, isAcidBase) {
    const family = getTitrationFamily(bKey, fKey);
    if (!family) return null;
    let key = null;
    const sel = (typeof globalSelectedIndicator !== 'undefined') ? globalSelectedIndicator : 'auto';
    if (sel && sel !== 'auto' && indicatorLibrary[sel] && indicatorLibrary[sel].family === family) {
      key = sel;
    } else {
      const cfg = getPairConfig(bKey, fKey);
      const t = ((cfg && cfg.indicator) || '').toLowerCase();
      let best = 0;
      Object.keys(indicatorLibrary).forEach(function (k) {
        const ind = indicatorLibrary[k];
        if (ind.family !== family) return;
        (ind.match || [ind.name.toLowerCase()]).forEach(function (tok) {
          if (t.indexOf(tok) >= 0 && tok.length > best) { best = tok.length; key = k; }
        });
      });
    }
    if (!key) return null;
    const ind = indicatorLibrary[key];
    return { lo: ind.range[0], hi: ind.range[1], name: ind.name, unit: ind.unit };
  }

  function chartBuildModel() {
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    if (!bKey || !fKey || !isTitrationValid) return { error: '⚠️ Please select a valid titrant and sample first.' };

    const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
    const bData = buretteDb[bKey], fData = flaskDb[fKey];
    const N2 = (buretteInputMode === 'molarity')
      ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * (bData.mw / bData.eq)
      : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);

    const blind = (flaskInputMode === 'unknown' || flaskInputMode === 'game');

    let titer = null;
    const _alert = window.alert; window.alert = function () {};
    try { titer = getCalculatedTiter(); } finally { window.alert = _alert; }
    const expVeq = titer ? titer.value : null;

    let theoVeq = null;
    if (!blind) {
      theoVeq = getTheoreticalVeq();
      if (theoVeq === null || isNaN(theoVeq) || theoVeq <= 0) return { error: '⚠️ Cannot compute the curve from the current inputs.' };
    }

    let plotMode = 'both';
    if (!blind) { const r = document.querySelector('input[name="plotMode"]:checked'); if (r) plotMode = r.value; }
    let derivMode = 'none';
    const dr = document.querySelector('input[name="graphDerivative"]:checked');
    if (dr) derivMode = dr.value;

    const wantTheo = !blind && (plotMode === 'both' || plotMode === 'theoretical');
    const wantExp = blind || plotMode === 'both' || plotMode === 'experimental';

    if (blind && expVeq === null) {
      return { blind: true, error: '🔬 Unknown-concentration mode: enter your burette readings in the table and press Calculate. Only the experimental curve is plotted in this mode.' };
    }

    const veqs = [];
    if (wantTheo) veqs.push(theoVeq);
    if (wantExp && expVeq !== null) veqs.push(expVeq);
    if (!veqs.length) {
      return { blind: blind, error: 'ℹ️ No experimental data yet. Enter burette readings in the table and press Calculate, or choose "Show Both / Theoretical Only".' };
    }

    const isBaseTitrant = bData.acidBaseType === 'SB' || bData.acidBaseType === 'WB';
    const isRedox = bData.type.includes('Redox') || bData.type.includes('Oxidizing') || bData.type.includes('Cerimetric') || bData.type.includes('Iodimetric');
    const isComplex = bData.type.includes('Complexometric');
    const isAcidBase = !!(bData.acidBaseType && fData.acidBaseType);

    const axis = isAcidBase ? { key: 'pH', label: 'pH', unit: '' }
               : (isRedox ? { key: 'E', label: 'Potential (E) in V', unit: ' V' } : { key: 'pM', label: 'pM (Metal ion)', unit: '' });

    let defY = isRedox ? [-0.6, 1.6] : (isComplex ? [0, 18] : [0, 14]);
    if (derivMode === 'first') defY = [0, 1.12];
    if (derivMode === 'second') defY = [-1.12, 1.12];

    const baseMax = Math.max(Math.max.apply(null, veqs) * 1.8, 25.0);

    function mk(id, label, color, dash, eqVol) {
      const N1 = (eqVol * N2) / V1;
      const ds = { id: id, label: label, color: color, dash: dash, eqVol: eqVol, N1: N1, poly: [], norm: {} };
      ds.eval = function (v) { return getGlobalSimpH(v, eqVol, N1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant); };
      ds.eqY = ds.eval(eqVol);
      if (fKey === 'na2co3' || fKey === 'h3po4') ds.poly = [eqVol / 2, eqVol];
      return ds;
    }
    const datasets = [];
    if (wantTheo) datasets.push(mk('theo', 'Theoretical', '#059669', [], theoVeq));
    if (wantExp && expVeq !== null) datasets.push(mk('exp', blind ? 'Experimental' : 'Experimental', '#dc2626', (wantTheo ? [7, 4] : []), expVeq));

    return {
      blind: blind, bKey: bKey, fKey: fKey, derivMode: derivMode, axis: axis, defY: defY, baseMax: baseMax,
      datasets: datasets, theoVeq: theoVeq, expVeq: expVeq, hasExpMissing: (wantExp && expVeq === null),
      band: (derivMode === 'none') ? chartIndicatorBand(bKey, fKey, isAcidBase) : null,
      sig: [bKey, fKey, derivMode, veqs.map(function (x) { return x.toFixed(4); }).join(','), baseMax.toFixed(2)].join('|')
    };
  }

  /* ---------- sampling (order 0 = value, 1 = |dy/dv|, 2 = d2y/dv2; derivatives are normalised) ---------- */
  function chartSeries(ds, a, b, n, order) {
    // Sample on a fixed grid (step = power of two) so that panning re-uses cached values; zooming only adds new ones.
    const step0 = (b - a) / n;
    const q = Math.pow(2, Math.floor(Math.log2(step0)));
    if (!ds.cache) ds.cache = {};
    const cache = ds.cache[q] || (ds.cache[q] = new Map());
    const k0 = Math.floor(a / q) - 1, k1 = Math.ceil(b / q) + 1;
    let pts = [];
    for (let k = k0; k <= k1; k++) {
      const v = k * q;
      if (v < 0) continue;
      pts.push({ v: v, k: k });
    }
    const inj = [ds.eqVol].concat(ds.poly);
    inj.forEach(function (e) {
      if (e > a - q && e < b + q) {
        const d = (order === 0) ? 0.02 : 0.25;
        pts.push({ v: e }, { v: e - q * d }, { v: e + q * d });
      }
    });
    pts = pts.filter(function (p) { return p.v >= 0; }).sort(function (p, r) { return p.v - r.v; });
    const vs = [], ys = [];
    pts.forEach(function (p) {
      if (vs.length && p.v - vs[vs.length - 1] < 1e-12) return;
      let y;
      if (p.k !== undefined) { y = cache.get(p.k); if (y === undefined) { y = ds.eval(p.v); cache.set(p.k, y); } }
      else y = ds.eval(p.v);
      vs.push(p.v); ys.push(y);
    });
    if (order === 0) return vs.map(function (v, i) { return { v: v, y: ys[i] }; });

    const d1 = [];
    for (let i = 1; i < vs.length - 1; i++) {
      const dv = vs[i + 1] - vs[i - 1];
      if (dv > 0) d1.push({ v: vs[i], y: (ys[i + 1] - ys[i - 1]) / dv });
    }
    if (order === 1) return d1.map(function (p) { return { v: p.v, y: Math.abs(p.y) }; });
    const d2 = [];
    for (let i = 1; i < d1.length - 1; i++) {
      const dv = d1[i + 1].v - d1[i - 1].v;
      if (dv > 0) d2.push({ v: d1[i].v, y: (d1[i + 1].y - d1[i - 1].y) / dv });
    }
    return d2;
  }

  /* Coalesce bursts of pointer / wheel events into one redraw per animation frame. */
  const chartPending = {};
  function chartRenderSoon(id) {
    if (chartPending[id]) return;
    chartPending[id] = requestAnimationFrame(function () { chartPending[id] = 0; chartRender(id); });
  }

  function chartNorm(ds, order, baseMax) {
    if (ds.norm[order]) return ds.norm[order];
    const s = chartSeries(ds, 0, baseMax, 2400, order);
    let mx = 0;
    s.forEach(function (p) { const q = Math.abs(p.y); if (isFinite(q) && q > mx) mx = q; });
    ds.norm[order] = mx || 1;
    return ds.norm[order];
  }

  function chartValueAt(ds, m, v, h) {
    const order = m.derivMode === 'first' ? 1 : (m.derivMode === 'second' ? 2 : 0);
    if (order === 0) return ds.eval(v);
    const nm = chartNorm(ds, order, m.baseMax);
    if (order === 1) return Math.abs((ds.eval(v + h) - ds.eval(Math.max(0, v - h))) / (v + h - Math.max(0, v - h))) / nm;
    return ((ds.eval(v + h) - 2 * ds.eval(v) + ds.eval(Math.max(0, v - h))) / (h * h)) / nm;
  }

  /* ---------- view management ---------- */
  function chartDefaultView(m) {
    return { x0: 0, x1: m.baseMax, y0: m.defY[0], y1: m.defY[1] };
  }
  function chartClampView(st) {
    const m = st.model, v = st.view;
    if (!m || !v) return;
    const bx = m.baseMax, dy = m.defY[1] - m.defY[0];
    let sx = v.x1 - v.x0, sy = v.y1 - v.y0;
    sx = Math.max(bx / 6000, Math.min(bx * 1.7, sx));      // cannot zoom out beyond the allowed window [-0.1, 1.6] x base
    sy = Math.max(dy / 2000, Math.min(dy * 2, sy));
    const cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2;
    v.x0 = cx - sx / 2; v.x1 = cx + sx / 2; v.y0 = cy - sy / 2; v.y1 = cy + sy / 2;
    if (v.x0 < -0.1 * bx) { v.x1 += (-0.1 * bx - v.x0); v.x0 = -0.1 * bx; }
    if (v.x1 > 1.6 * bx) { v.x0 -= (v.x1 - 1.6 * bx); v.x1 = 1.6 * bx; }
    const lo = m.defY[0] - 0.5 * dy, hi = m.defY[1] + 0.5 * dy;
    if (v.y0 < lo) { v.y1 += (lo - v.y0); v.y0 = lo; }
    if (v.y1 > hi) { v.y0 -= (v.y1 - hi); v.y1 = hi; }
  }
  function chartZoomAt(id, cx, cy, fx, fy) {
    const st = chartGetState(id); if (!st.view) return;
    const v = st.view;
    v.x0 = cx - (cx - v.x0) * fx; v.x1 = cx + (v.x1 - cx) * fx;
    v.y0 = cy - (cy - v.y0) * fy; v.y1 = cy + (v.y1 - cy) * fy;
    st.auto = false; chartClampView(st); chartRenderSoon(id);
  }
  function chartPanBy(id, dxData, dyData) {
    const st = chartGetState(id); if (!st.view) return;
    const v = st.view;
    v.x0 += dxData; v.x1 += dxData; v.y0 += dyData; v.y1 += dyData;
    st.auto = false; chartClampView(st); chartRenderSoon(id);
  }

  function chartAction(id, name) {
    const st = chartGetState(id);
    if (name === 'expand') {
      st.expanded = !st.expanded;
      const wrap = document.getElementById(id + 'Wrap');
      if (wrap) wrap.classList.toggle('chart-expanded', st.expanded);
      document.body.style.overflow = st.expanded ? 'hidden' : '';
      chartRender(id); return;
    }
    if (name === 'png') { chartExportPNG(id); return; }
    if (!st.model || !st.view) return;
    const v = st.view, cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2, Z = 0.7;
    if (name === 'zoomIn') chartZoomAt(id, cx, cy, Z, Z);
    else if (name === 'zoomOut') chartZoomAt(id, cx, cy, 1 / Z, 1 / Z);
    else if (name === 'xIn') chartZoomAt(id, cx, cy, Z, 1);
    else if (name === 'xOut') chartZoomAt(id, cx, cy, 1 / Z, 1);
    else if (name === 'yIn') chartZoomAt(id, cx, cy, 1, Z);
    else if (name === 'yOut') chartZoomAt(id, cx, cy, 1, 1 / Z);
    else if (name === 'left') chartPanBy(id, -(v.x1 - v.x0) * 0.2, 0);
    else if (name === 'right') chartPanBy(id, (v.x1 - v.x0) * 0.2, 0);
    else if (name === 'reset') { st.view = chartDefaultView(st.model); st.auto = true; chartRender(id); }
    else if (name === 'eq') {
      const m = st.model, ds = m.datasets[0];
      const eqs = m.datasets.map(function (d) { return d.eqVol; });
      const mid = (Math.min.apply(null, eqs) + Math.max.apply(null, eqs)) / 2;
      const spanX = Math.max(1.0, mid * 0.25, (Math.max.apply(null, eqs) - Math.min.apply(null, eqs)) * 2.5);
      const dy = m.defY[1] - m.defY[0];
      const yc = (m.derivMode === 'none') ? ds.eqY : (m.derivMode === 'first' ? 0.5 : 0);
      st.view = { x0: Math.max(0, mid - spanX / 2), x1: Math.max(0, mid - spanX / 2) + spanX, y0: yc - dy * 0.2, y1: yc + dy * 0.2 };
      if (m.derivMode === 'first') { st.view.y0 = 0; st.view.y1 = 1.12; }
      st.auto = false; chartClampView(st); chartRender(id);
    }
  }

  function chartSetScale(id) {
    const st = chartGetState(id); if (!st.view) return;
    const g = function (n) { return parseFloat((document.getElementById(id + '_' + n) || {}).value); };
    const x0 = g('xmin'), x1 = g('xmax'), y0 = g('ymin'), y1 = g('ymax');
    if ([x0, x1, y0, y1].some(isNaN) || x1 <= x0 || y1 <= y0) { chartSyncInputs(id, true); return; }
    st.view = { x0: x0, x1: x1, y0: y0, y1: y1 };
    st.auto = false; chartClampView(st); chartRender(id);
  }
  function chartSyncInputs(id, force) {
    const st = chartGetState(id); if (!st.view) return;
    const map = { xmin: st.view.x0, xmax: st.view.x1, ymin: st.view.y0, ymax: st.view.y1 };
    Object.keys(map).forEach(function (k) {
      const el = document.getElementById(id + '_' + k);
      if (el && (force || document.activeElement !== el)) el.value = (+map[k]).toFixed(2);
    });
  }

  function chartExportPNG(id) {
    const st = chartGetState(id), canvas = document.getElementById(id);
    if (!canvas || !st.model || st.model.error) return;
    const keep = st.hover; st.hover = null; chartRender(id);
    canvas.toBlob(function (blob) {
      if (blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'titration-curve.png';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      }
      st.hover = keep; chartRender(id);
    }, 'image/png');
  }

  /* ---------- rendering ---------- */
  function chartRender(id) {
    const st = chartGetState(id);
    const canvas = document.getElementById(id);
    if (!canvas) return;
    const box = canvas.parentElement;
    const cw = box.clientWidth;
    if (!cw) return;                                     // hidden
    const ch = st.expanded ? Math.max(220, box.clientHeight) : Math.max(250, Math.min(430, Math.round(cw * 0.68)));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    }
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    canvas.style.touchAction = st.expanded ? 'none' : 'pan-y';
    st.cssW = cw; st.cssH = ch;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);

    const m = st.model;
    if (!m || m.error || !st.view) {
      ctx.fillStyle = '#94a3b8'; ctx.font = '13px Segoe UI, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('No curve to display yet', cw / 2, ch / 2);
      st.layout = null; return;
    }

    const narrow = cw < 360;
    const L = { l: narrow ? 46 : CHART_PAD.l, r: CHART_PAD.r, t: CHART_PAD.t, b: CHART_PAD.b };
    L.pw = cw - L.l - L.r; L.ph = ch - L.t - L.b;
    st.layout = L;
    const v = st.view;
    const mapX = function (x) { return L.l + (x - v.x0) / (v.x1 - v.x0) * L.pw; };
    const mapY = function (y) { return L.t + L.ph - (y - v.y0) / (v.y1 - v.y0) * L.ph; };
    const FONT = '11px Segoe UI, system-ui, sans-serif';
    const order = m.derivMode === 'first' ? 1 : (m.derivMode === 'second' ? 2 : 0);

    /* grid + tick labels */
    const xs = chartNiceStep(v.x1 - v.x0, L.pw / 70), ys = chartNiceStep(v.y1 - v.y0, L.ph / 38);
    const showGrid = chartOpt(id, 'Grid');
    ctx.font = FONT; ctx.lineWidth = 1;
    for (let k = Math.ceil(v.x0 / xs - 1e-9); k * xs <= v.x1 + 1e-9; k++) {
      const x = mapX(k * xs);
      if (showGrid) { ctx.strokeStyle = '#e8edf3'; ctx.beginPath(); ctx.moveTo(x, L.t); ctx.lineTo(x, L.t + L.ph); ctx.stroke(); }
      ctx.fillStyle = '#64748b'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(chartFmt(k * xs, xs), x, L.t + L.ph + 5);
    }
    for (let k = Math.ceil(v.y0 / ys - 1e-9); k * ys <= v.y1 + 1e-9; k++) {
      const y = mapY(k * ys);
      if (showGrid) { ctx.strokeStyle = (Math.abs(k * ys) < 1e-9 && order === 2) ? '#94a3b8' : '#e8edf3'; ctx.beginPath(); ctx.moveTo(L.l, y); ctx.lineTo(L.l + L.pw, y); ctx.stroke(); }
      ctx.fillStyle = '#64748b'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(chartFmt(k * ys, ys), L.l - 6, y);
    }

    /* clipped content */
    ctx.save();
    ctx.beginPath(); ctx.rect(L.l, L.t, L.pw, L.ph); ctx.clip();

    if (m.band && chartOpt(id, 'Band')) {
      const yT = mapY(m.band.hi), yB = mapY(m.band.lo);
      ctx.fillStyle = 'rgba(245,158,11,0.16)'; ctx.fillRect(L.l, yT, L.pw, yB - yT);
      ctx.strokeStyle = 'rgba(245,158,11,0.55)'; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(L.l, yT); ctx.lineTo(L.l + L.pw, yT); ctx.moveTo(L.l, yB); ctx.lineTo(L.l + L.pw, yB); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#b45309'; ctx.font = '10px Segoe UI, system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      const bu = m.band.unit, rng = (bu === 'V') ? (m.band.lo.toFixed(2) + ' - ' + m.band.hi.toFixed(2) + ' V') : (bu + ' ' + m.band.lo + ' - ' + m.band.hi);
      ctx.fillText(m.band.name + ' range (' + rng + ')', L.l + L.pw - 6, Math.max(yT + 11, Math.min(yB - 2, yT + 12)));
    }

    const nPts = Math.max(240, Math.min(1800, Math.round(L.pw * 1.4)));
    m.datasets.forEach(function (ds) {
      const series = chartSeries(ds, v.x0, v.x1, nPts, order);
      const nm = order ? chartNorm(ds, order, m.baseMax) : 1;
      ctx.strokeStyle = ds.color; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.setLineDash(ds.dash || []);
      ctx.beginPath();
      let started = false;
      series.forEach(function (p) {
        let y = order === 0 ? p.y : (order === 1 ? p.y / nm : p.y / nm);
        if (!isFinite(y)) { started = false; return; }
        y = Math.max(-1e4, Math.min(1e4, y));
        const px = mapX(p.v), py = mapY(y);
        if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
      });
      ctx.stroke(); ctx.setLineDash([]);
    });

    /* equivalence markers */
    m.datasets.forEach(function (ds) {
      const pts = (order === 0 && ds.poly.length) ? ds.poly : [ds.eqVol];
      pts.forEach(function (pv) {
        const px = mapX(pv);
        const yv = order === 0 ? ds.eval(pv) : (order === 1 ? 1 : 0);
        const py = mapY(yv);
        ctx.strokeStyle = ds.color; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, L.t + L.ph);
        if (order === 0) { ctx.moveTo(px, py); ctx.lineTo(L.l, py); }
        ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = ds.color; ctx.beginPath(); ctx.arc(px, py, pv === ds.eqVol ? 4.5 : 3.2, 0, 2 * Math.PI); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
      });
    });
    ctx.restore();

    /* equivalence labels (kept inside the plot) */
    if (chartOpt(id, 'Labels')) {
      ctx.font = 'bold 11px Segoe UI, system-ui, sans-serif'; ctx.textBaseline = 'middle';
      m.datasets.forEach(function (ds, i) {
        const px = mapX(ds.eqVol);
        if (px < L.l - 2 || px > L.l + L.pw + 2) return;
        const yv = order === 0 ? ds.eqY : (order === 1 ? 1 : 0);
        const py = mapY(yv);
        let txt = 'Veq ' + ds.eqVol.toFixed(2) + ' mL';
        if (order === 0) txt += '  ·  ' + m.axis.key + ' ' + ds.eqY.toFixed(2);
        const w = ctx.measureText(txt).width;
        let tx = px + 9, align = 'left';
        if (tx + w > L.l + L.pw - 2) { tx = px - 9; align = 'right'; }
        let ty = py + (i === 0 ? 16 : 32);
        ty = Math.max(L.t + 8, Math.min(L.t + L.ph - 8, ty));
        ctx.textAlign = align;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = ds.color; ctx.fillText(txt, tx, ty);
      });
    }

    /* frame + axis titles */
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.3; ctx.strokeRect(L.l, L.t, L.pw, L.ph);
    ctx.fillStyle = '#1e3a8a'; ctx.font = 'bold 11px Segoe UI, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('Titrant Volume V₂ (mL)', L.l + L.pw / 2, ch - 6);
    ctx.save(); ctx.translate(12, L.t + L.ph / 2); ctx.rotate(-Math.PI / 2);
    let yl = m.axis.label;
    if (order === 1) yl = '|d' + m.axis.key + '/dV| (normalised)';
    if (order === 2) yl = 'd²' + m.axis.key + '/dV² (normalised)';
    ctx.textBaseline = 'middle'; ctx.fillText(yl, 0, 0); ctx.restore();

    /* legend strip */
    ctx.font = '11px Segoe UI, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    let lx = L.l;
    m.datasets.forEach(function (ds) {
      ctx.strokeStyle = ds.color; ctx.lineWidth = 2.5; ctx.setLineDash(ds.dash || []);
      ctx.beginPath(); ctx.moveTo(lx, 14); ctx.lineTo(lx + 22, 14); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#334155'; ctx.fillText(ds.label, lx + 27, 14);
      lx += 27 + ctx.measureText(ds.label).width + 16;
    });
    ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'right';
    ctx.fillText(st.auto ? 'auto scale' : 'custom scale', L.l + L.pw, 14);

    /* crosshair + readout */
    if (st.hover) {
      const hx = st.hover.x, hy = st.hover.y;
      if (hx >= L.l && hx <= L.l + L.pw && hy >= L.t && hy <= L.t + L.ph) {
        const dv = v.x0 + (hx - L.l) / L.pw * (v.x1 - v.x0);
        if (dv >= 0) {
          const h = Math.max((v.x1 - v.x0) / (L.pw * 2), 1e-4);
          ctx.strokeStyle = 'rgba(71,85,105,0.7)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(hx, L.t); ctx.lineTo(hx, L.t + L.ph); ctx.stroke(); ctx.setLineDash([]);
          const rows = ['V₂ = ' + dv.toFixed(2) + ' mL'];
          const cols = ['#0f172a'];
          m.datasets.forEach(function (ds) {
            const val = chartValueAt(ds, m, dv, h);
            const dispY = Math.max(v.y0, Math.min(v.y1, val));
            ctx.fillStyle = ds.color; ctx.beginPath(); ctx.arc(hx, mapY(dispY), 4, 0, 2 * Math.PI); ctx.fill();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
            const nm = order === 0 ? (m.axis.key + ' ') : (order === 1 ? '|d/dV| ' : 'd²/dV² ');
            rows.push(ds.label + ': ' + nm + (order === 0 ? val.toFixed(2) + m.axis.unit : val.toFixed(3)));
            cols.push(ds.color);
          });
          ctx.font = '11px Segoe UI, system-ui, sans-serif';
          let bw = 0; rows.forEach(function (r) { bw = Math.max(bw, ctx.measureText(r).width); });
          bw += 16; const bh = rows.length * 16 + 8;
          let bx = hx + 12, by = hy - bh - 8;
          if (bx + bw > L.l + L.pw) bx = hx - bw - 12;
          if (by < L.t) by = hy + 12;
          ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
          ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          rows.forEach(function (r, i) { ctx.fillStyle = cols[i]; ctx.font = (i === 0 ? 'bold ' : '') + '11px Segoe UI, system-ui, sans-serif'; ctx.fillText(r, bx + 8, by + 12 + i * 16); });
        }
      }
    }
    chartSyncInputs(id, false);
  }

  /* ---------- interaction ---------- */
  function chartCanvasXY(canvas, e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function chartToData(st, p) {
    const L = st.layout, v = st.view;
    return { x: v.x0 + (p.x - L.l) / L.pw * (v.x1 - v.x0), y: v.y1 - (p.y - L.t) / L.ph * (v.y1 - v.y0) };
  }

  function chartBind(id) {
    const st = chartGetState(id);
    const canvas = document.getElementById(id);
    if (!canvas || st.bound) return;
    st.bound = true;
    canvas.tabIndex = 0;

    canvas.addEventListener('pointerdown', function (e) {
      if (!st.layout || !st.view) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      const p = chartCanvasXY(canvas, e);
      st.ptrs.set(e.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, type: e.pointerType });
      if (st.ptrs.size === 1) {
        st.drag = { x: p.x, y: p.y, view: Object.assign({}, st.view) };
        st.pinch = null;
      } else if (st.ptrs.size === 2) {
        const a = Array.from(st.ptrs.values());
        st.pinch = { d: Math.max(10, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)), view: Object.assign({}, st.view),
                     cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2 };
        st.drag = null;
      }
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!st.layout || !st.view) return;
      const p = chartCanvasXY(canvas, e);
      const rec = st.ptrs.get(e.pointerId);
      if (!rec) {                                  // mouse hover (no button)
        if (e.pointerType === 'mouse') { st.hover = p; chartRenderSoon(id); }
        return;
      }
      rec.x = p.x; rec.y = p.y;
      if (Math.hypot(p.x - rec.sx, p.y - rec.sy) > 4) rec.moved = true;
      const L = st.layout;
      if (st.ptrs.size === 2 && st.pinch) {
        const a = Array.from(st.ptrs.values());
        const d = Math.max(10, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y));
        const f = st.pinch.d / d;
        const sv = st.pinch.view;
        const ax = sv.x0 + (st.pinch.cx - L.l) / L.pw * (sv.x1 - sv.x0);
        const ay = sv.y1 - (st.pinch.cy - L.t) / L.ph * (sv.y1 - sv.y0);
        st.view = { x0: ax - (ax - sv.x0) * f, x1: ax + (sv.x1 - ax) * f, y0: ay - (ay - sv.y0) * f, y1: ay + (sv.y1 - ay) * f };
        st.auto = false; chartClampView(st); st.hover = null; chartRenderSoon(id);
      } else if (st.drag && rec.moved) {
        const sv = st.drag.view;
        const dx = -(p.x - st.drag.x) / L.pw * (sv.x1 - sv.x0);
        const dy = (p.y - st.drag.y) / L.ph * (sv.y1 - sv.y0);
        st.view = { x0: sv.x0 + dx, x1: sv.x1 + dx, y0: sv.y0 + dy, y1: sv.y1 + dy };
        st.auto = false; chartClampView(st);
        st.hover = (rec.type === 'mouse') ? p : null;
        chartRenderSoon(id);
      }
    });

    function endPtr(e) {
      const rec = st.ptrs.get(e.pointerId);
      st.ptrs.delete(e.pointerId);
      if (rec && !rec.moved && st.ptrs.size === 0 && rec.type !== 'mouse') {   // tap: show/hide readout
        st.hover = (st.hover && Math.abs(st.hover.x - rec.x) < 12) ? null : { x: rec.x, y: rec.y };
        chartRender(id);
      }
      if (st.ptrs.size === 1) {
        const r = Array.from(st.ptrs.values())[0];
        st.drag = { x: r.x, y: r.y, view: Object.assign({}, st.view) }; st.pinch = null;
        r.sx = r.x; r.sy = r.y; r.moved = true;
      } else if (st.ptrs.size === 0) { st.drag = null; st.pinch = null; }
    }
    canvas.addEventListener('pointerup', endPtr);
    canvas.addEventListener('pointercancel', endPtr);
    canvas.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'mouse' && !st.ptrs.size) { st.hover = null; chartRender(id); }
    });

    canvas.addEventListener('wheel', function (e) {
      if (!chartOpt(id, 'Wheel') || !st.layout || !st.view) return;
      e.preventDefault();
      const p = chartToData(st, chartCanvasXY(canvas, e));
      const f = Math.exp(e.deltaY * 0.0016);
      let fx = f, fy = f;
      if (e.shiftKey) fy = 1;                     // Shift + wheel: X only
      else if (e.altKey || e.ctrlKey || e.metaKey) fx = 1;   // Alt/Ctrl + wheel: Y only
      chartZoomAt(id, p.x, p.y, fx, fy);
    }, { passive: false });

    canvas.addEventListener('dblclick', function () { chartAction(id, 'reset'); });

    canvas.addEventListener('keydown', function (e) {
      const k = e.key;
      if (k === 'ArrowLeft') chartAction(id, 'left');
      else if (k === 'ArrowRight') chartAction(id, 'right');
      else if (k === 'ArrowUp') { const v = st.view; if (v) chartPanBy(id, 0, (v.y1 - v.y0) * 0.15); }
      else if (k === 'ArrowDown') { const v = st.view; if (v) chartPanBy(id, 0, -(v.y1 - v.y0) * 0.15); }
      else if (k === '+' || k === '=') chartAction(id, 'zoomIn');
      else if (k === '-' || k === '_') chartAction(id, 'zoomOut');
      else if (k === '0' || k === 'Home') chartAction(id, 'reset');
      else return;
      e.preventDefault();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && st.expanded) chartAction(id, 'expand');
    });

    const wrap = document.getElementById(id + 'Wrap') || canvas.parentElement;
    let lastSize = '', rafId = 0;
    function onResize() {
      const size = st.expanded ? (wrap.clientWidth + 'x' + wrap.clientHeight) : String(wrap.clientWidth);
      if (size === lastSize) return;            // ignore changes caused by our own redraw
      lastSize = size;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(function () { rafId = 0; chartRender(id); });
    }
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(onResize).observe(wrap);
    else window.addEventListener('resize', onResize);
  }

  /* ---------- info panel ---------- */
  function chartInfoHTML(m) {
    if (m.error) return m.error;
    const ax = m.axis;
    let h = '';
    if (m.derivMode !== 'none') {
      h += '📈 <strong>Derivative view:</strong> the ' + (m.derivMode === 'first' ? '1st' : '2nd') + ' derivative (normalised) isolates the equivalence point: ' +
           (m.derivMode === 'first' ? 'peak' : 'zero-crossing') + ' at the equivalence volume.<br>';
    } else {
      m.datasets.forEach(function (ds) {
        const theo = ds.id === 'theo';
        h += (theo ? '🟢 <strong>Theoretical Ideal Curve:</strong>' : '🔴 <strong>Experimental Curve (from your readings):</strong>') +
             ' Eq. point at <span style="color:' + ds.color + ';font-weight:bold;">' + ds.eqVol.toFixed(2) + ' mL</span> (' + ax.key +
             ' <span style="color:' + ds.color + ';font-weight:bold;">' + ds.eqY.toFixed(2) + ax.unit + '</span>)<br>';
      });
      if (m.datasets.length === 2) {
        h += '⚠️ <strong>Absolute Method Error Margin:</strong> <span style="color:#7c2d12;font-weight:bold;">' + Math.abs(m.theoVeq - m.expVeq).toFixed(2) + ' mL</span><br>';
      }
    }
    if (m.blind) h += '🔬 <strong>Unknown concentration:</strong> only the experimental curve is shown; its equivalence point comes from your burette readings.<br>';
    else if (m.hasExpMissing) h += 'ℹ️ Enter burette readings in the table and press Calculate to overlay the experimental curve.<br>';
    return h;
  }

  /* ---------- public entry (called by the app) ---------- */
  function drawTitrationCurveOnCanvas(canvasId, infoId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const st = chartGetState(canvasId);
    st.infoId = infoId || st.infoId;
    chartBind(canvasId);

    const m = chartBuildModel();
    const wasSig = st.sig;
    st.model = m;

    const modeBox = document.getElementById('plotModeBox');
    if (modeBox) modeBox.style.display = (m.blind || (flaskInputMode === 'unknown' || flaskInputMode === 'game')) ? 'none' : '';
    const note = document.getElementById('plotModeNote');
    if (note) note.style.display = (flaskInputMode === 'unknown' || flaskInputMode === 'game') ? 'block' : 'none';

    if (!m.error) {
      if (!st.view || st.auto || m.sig !== wasSig) { st.view = chartDefaultView(m); st.auto = true; }
      st.sig = m.sig;
    } else {
      st.sig = '';
    }
    const info = document.getElementById(st.infoId);
    if (info) info.innerHTML = chartInfoHTML(m);
    chartRender(canvasId);
  }

  /* Redraw the report chart only if it is currently on screen (called when mode or reagents change). */
  function refreshChartIfVisible() {
    const cv = document.getElementById('reportCanvas');
    if (cv && cv.parentElement && cv.parentElement.clientWidth > 0) drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');
  }
