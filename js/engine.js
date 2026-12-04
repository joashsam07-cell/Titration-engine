/* js/engine.js - Chemistry engine: titration curve maths (pH, polyprotic, redox, complexometry) and indicator colours. */

  
  /*HELPERS_START*/
  function polyAlphaSum(pH, pKas) {            // average charge number sum(i*alpha_i), kept for tests / external use
    return polyAlphaH(Math.pow(10, -pH), pKas.map(function (p) { return Math.pow(10, -p); }));
  }
  function polyAlphaH(h, Ka) {                  // same, from [H+] and precomputed Ka values (fast path)
    let prod = 1, sumT = 1, sumI = 0;
    for (let i = 0; i < Ka.length; i++) { prod *= Ka[i] / h; sumT += prod; sumI += (i + 1) * prod; }
    return sumI / sumT;
  }

  function solvePH(fn) {                       // bisection on pH (fn receives pH, must decrease with pH)
    let lo = -1, hi = 15;
    for (let i = 0; i < 44; i++) {
      const mid = (lo + hi) / 2;
      if (fn(mid) > 0) lo = mid; else hi = mid;
    }
    return Math.max(0, Math.min(14, (lo + hi) / 2));
  }

  /* Exact charge-balance pH for ANY acid-base pair: strong or weak, mono- or polyprotic, on either side.
       h + (strong-base cations) + (protons held by base species) = OH + (strong-acid anions) + (charge carried by acid species)
     Acid species H_mA   (pKas = Ka1..Kam):  carries charge  C * S(pH)
     Base species A^m-   (pKas of its conjugate acids): holds C * (m - S(pH)) protons
     A strong acid or base contributes its normality directly.  Returns null only if a reagent cannot be classified. */
  function polyProticPH(v, N1, N2, V1, bData, fData) {
    const Vt = V1 + v, Kw = 1e-14;
    const pKasOf = function (d) {
      if (d.pKas) return d.pKas;
      // a single pKa with n-factor > 1: every one of the n protons is assumed to have that same pKa
      const rep = function (pk) { const n = Math.max(1, Math.round(d.mw / d.eq)), arr = []; for (let i = 0; i < n; i++) arr.push(pk); return arr; };
      if (d.acidBaseType === 'WA' && typeof d.pKa === 'number') return rep(d.pKa);
      if (d.acidBaseType === 'WB' && typeof d.pKb === 'number') return rep(14 - d.pKb);
      return null;
    };
    const species = function (d, Neq, vol) {
      const t = d.acidBaseType, eqConc = Neq * vol / Vt;          // equivalents per litre after mixing
      if (t === 'SA') return { kind: 'sa', c: eqConc };
      if (t === 'SB') return { kind: 'sb', c: eqConc };
      const pk = pKasOf(d);
      if (!pk) return null;
      return { kind: (d.baseSpecies || t === 'WB') ? 'base' : 'acid', c: eqConc / Math.max(1, d.mw / d.eq), Ka: pk.map(function (p) { return Math.pow(10, -p); }), m: pk.length };
    };
    const F = species(fData, N1, V1), T = species(bData, N2, v);
    if (!F || !T) return null;
    return solvePH(function (pH) {
      const h = Math.pow(10, -pH);
      let f = h - Kw / h;
      [F, T].forEach(function (p) {
        if (p.kind === 'sb') f += p.c;
        else if (p.kind === 'sa') f -= p.c;
        else if (p.kind === 'acid') f -= p.c * polyAlphaH(h, p.Ka);
        else f += p.c * (p.m - polyAlphaH(h, p.Ka));
      });
      return f;
    });
  }

  function getRedoxCouple(key, isBurette) {
    if (key === 'custom') return (isBurette ? buretteDb : flaskDb).custom.redox || null;
    return (isBurette ? redoxTitrants : redoxSamples)[key] || null;
  }

  function redoxCurve(v, eqVol, bKey, fKey) {
    const t = getRedoxCouple(bKey, true), a = getRedoxCouple(fKey, false);
    if (!t || !a || t.ox === a.ox) return null;
    const S = 0.059;
    let E;
    if (Math.abs(v - eqVol) < 1e-9) {
      E = (a.n * a.E + t.n * t.E) / (a.n + t.n);
    } else if (v < eqVol) {
      const f = Math.max(v / eqVol, 1e-9);
      const r = t.ox ? f / (1 - f) : (1 - f) / f;
      E = a.E + (S / a.n) * Math.log10(Math.max(r, 1e-12));
    } else {
      const x = (v - eqVol) / eqVol;
      E = t.E + (S / t.n) * Math.log10(t.ox ? x : 1 / x);
    }
    return Math.max(-0.6, Math.min(1.6, E));
  }

  function getLogK(bKey, fKey) {
    if (bKey === 'custom') return buretteDb.custom.logK || 11;
    if (fKey === 'custom') return flaskDb.custom.logK || 11;
    return (flaskDb[fKey] && flaskDb[fKey].logK) || 11;
  }

  function complexCurve(v, N1, N2, V1, logK) {     // exact 1:1 M + Y <-> MY equilibrium
    const Vt = V1 + v, CM = N1 * V1 / Vt, CY = N2 * v / Vt, K = Math.pow(10, logK);
    const b = 1 + K * (CY - CM);
    const x = (b >= 0) ? (2 * CM) / (b + Math.sqrt(b * b + 4 * K * CM))
                       : (-b + Math.sqrt(b * b + 4 * K * CM)) / (2 * K);
    return Math.max(0, Math.min(18, -Math.log10(Math.max(x, 1e-30))));
  }
  /*HELPERS_END*/

  function getGlobalSimpH(v, eqVol, currentN1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant) {
      let yVal = 7.0;
      if (isRedox) { const rv = redoxCurve(v, eqVol, bKey, fKey); if (rv !== null) return rv; }
      if (isComplex) { return complexCurve(v, currentN1, N2, V1, getLogK(bKey, fKey)); }
      if (isAcidBase) { const pv = polyProticPH(v, currentN1, N2, V1, bData, fData); if (pv !== null) return pv; }
      if (Math.abs(v - eqVol) < 1e-5) {
          if (isAcidBase) {
              let cSalt = (currentN1 * V1) / (V1 + eqVol);
              if ((bData.acidBaseType === 'SB' && fData.acidBaseType === 'WA') || (bData.acidBaseType === 'WA' && fData.acidBaseType === 'SB')) {
                  let pKa = fData.pKa || bData.pKa;
                  yVal = 7.0 + 0.5 * pKa + 0.5 * Math.log10(Math.max(cSalt, 1e-10));
              } else if ((bData.acidBaseType === 'SA' && fData.acidBaseType === 'WB') || (bData.acidBaseType === 'WB' && fData.acidBaseType === 'SA')) {
                  let pKb = fData.pKb || bData.pKb;
                  yVal = 7.0 - 0.5 * pKb - 0.5 * Math.log10(Math.max(cSalt, 1e-10));
              } else if ((bData.acidBaseType === 'WA' && fData.acidBaseType === 'WB') || (bData.acidBaseType === 'WB' && fData.acidBaseType === 'WA')) {
                  let pKa = fData.pKa || bData.pKa;
                  let pKb = fData.pKb || bData.pKb;
                  yVal = 7.0 + 0.5 * pKa - 0.5 * pKb; 
              } else {
                   yVal = 7.0; 
              }
          } else if (isRedox) { yVal = 0.8; }
          else if (isComplex) { yVal = 6.0; }
          return Math.max(isRedox ? 0 : 0, Math.min(isRedox ? 1.6 : 14, yVal));
      } 
      else if (isAcidBase) {
          if (isBaseTitrant) {
              if (v < eqVol) {
                  if (fData.acidBaseType === 'WA') {
                      let Ka = Math.pow(10, -fData.pKa);
                      let Ca = ((eqVol - v) * N2) / (V1 + v);
                      let Cb = (v * N2) / (V1 + v);
                      let H = (-(Cb + Ka) + Math.sqrt(Math.pow(Cb + Ka, 2) + 4 * Ka * Ca)) / 2;
                      yVal = -Math.log10(Math.max(H, 1e-14));
                  } else {
                      let excessH = ((eqVol - v) * N2) / (V1 + v);
                      yVal = -Math.log10(Math.max(excessH, 1e-14));
                  }
              } else {
                  if (bData.acidBaseType === 'WB') {
                      let Kb = Math.pow(10, -bData.pKb);
                      let Cb = ((v - eqVol) * N2) / (V1 + v);
                      let Ca = (eqVol * N2) / (V1 + v);
                      let OH = (-(Ca + Kb) + Math.sqrt(Math.pow(Ca + Kb, 2) + 4 * Kb * Cb)) / 2;
                      yVal = 14.0 + Math.log10(Math.max(OH, 1e-14));
                  } else {
                      let excessOH = ((v - eqVol) * N2) / (V1 + v);
                      yVal = 14.0 + Math.log10(Math.max(excessOH, 1e-14));
                  }
              }
          } else { 
              if (v < eqVol) { 
                  if (fData.acidBaseType === 'WB') {
                      let Kb = Math.pow(10, -fData.pKb);
                      let Cb = ((eqVol - v) * N2) / (V1 + v);
                      let Ca = (v * N2) / (V1 + v);
                      let OH = (-(Ca + Kb) + Math.sqrt(Math.pow(Ca + Kb, 2) + 4 * Kb * Cb)) / 2;
                      yVal = 14.0 + Math.log10(Math.max(OH, 1e-14));
                  } else {
                      let excessOH = ((eqVol - v) * N2) / (V1 + v);
                      yVal = 14.0 + Math.log10(Math.max(excessOH, 1e-14));
                  }
              } else {
                  if (bData.acidBaseType === 'WA') {
                      let Ka = Math.pow(10, -bData.pKa);
                      let Ca = ((v - eqVol) * N2) / (V1 + v);
                      let Cb = (eqVol * N2) / (V1 + v);
                      let H = (-(Cb + Ka) + Math.sqrt(Math.pow(Cb + Ka, 2) + 4 * Ka * Ca)) / 2;
                      yVal = -Math.log10(Math.max(H, 1e-14));
                  } else {
                      let excessH = ((v - eqVol) * N2) / (V1 + v);
                      yVal = -Math.log10(Math.max(excessH, 1e-14));
                  }
              }
          }
          return Math.max(0, Math.min(14, yVal));
      } 
      else if (isRedox) {
          if (v < eqVol) {
              let ratio = Math.max(v / Math.max(eqVol - v, 1e-6), 1e-6);
              yVal = 0.4 + 0.059 * Math.log10(ratio);
          } else {
              let ratio = Math.max((v - eqVol) / Math.max(eqVol, 1e-6), 1e-6);
              yVal = 1.2 - 0.059 * Math.log10(1 / ratio);
          }
          return Math.max(0, Math.min(1.6, yVal));
      } 
      else if (isComplex) {
          if (v < eqVol) {
              let excessM = ((eqVol - v) * N2) / (V1 + v);
              yVal = -Math.log10(Math.max(excessM, 1e-6));
          } else {
              yVal = 11.0 + Math.log10(Math.max((v - eqVol) / eqVol, 1e-9)); // pM = logK' + log([Y]excess/[MY])
          }
          return Math.max(0, Math.min(14, yVal));
      }
      return yVal;
  }

  function updateLiveMonitor(current_Y, isAcidBase, isRedox, isComplex) {
    const monitor = document.getElementById('simLiveMonitor');
    if (!monitor) return;
    if (isAcidBase) monitor.innerText = `pH: ${current_Y.toFixed(2)}`;
    else if (isRedox) monitor.innerText = `Potential: ${current_Y.toFixed(3)} V`;
    else if (isComplex) monitor.innerText = `pM: ${current_Y.toFixed(2)}`;
    else monitor.innerText = `--`;
  }

  /* Which kind of titration is this?  Decides which indicators are offered. */
  function getTitrationFamily(bKey, fKey) {
    const b = buretteDb[bKey], f = flaskDb[fKey];
    if (!b || !f) return null;
    if (bKey === 'hclo4') return 'nonaq';
    if (b.acidBaseType && f.acidBaseType) return 'acidbase';
    const bc = reagentClass(bKey, true);
    if (bc === 'complex') return 'complex';
    if (bc === 'redox') return (bKey === 'i2' || bKey === 'na2s2o3' || fKey === 'i2_flask' || fKey === 'kbro3') ? 'iodo' : 'redox';
    return null;
  }

  /* Colour of an indicator at the measured value Y (pH, potential in V, or pM). */
  function getIndicatorColor(indicator, Y) {
    const ind = indicatorLibrary[indicator];
    if (!ind) return '#e2e8f0';
    if (ind.stops) {
      for (let i = 0; i < ind.stops.length; i++) if (Y < ind.stops[i][0]) return ind.stops[i][1];
      return ind.stops[ind.stops.length - 1][1];
    }
    const r = ind.colorRange || ind.range;
    if (Y < r[0]) return ind.colors[0];
    if (Y > r[1]) return ind.colors[2];
    return ind.colors[1];
  }

  /* The user's chosen indicator, but only if it belongs to the current kind of titration. */
  function getActiveIndicator() {
    if (!globalSelectedIndicator || globalSelectedIndicator === 'auto') return null;
    const ind = indicatorLibrary[globalSelectedIndicator];
    if (!ind) return null;
    const fam = getTitrationFamily(document.getElementById('buretteChem').value, document.getElementById('flaskChem').value);
    return ind.family === fam ? globalSelectedIndicator : null;
  }

  function applyIndicatorColor(flaskLiq, current_Y, eqVolume, isAcidBase, startColor, endColor) {
      const ind = getActiveIndicator();
      if (!ind) {
          flaskLiq.setAttribute('fill', (simVol >= eqVolume) ? endColor : startColor);
          return;
      }
      flaskLiq.setAttribute('fill', getIndicatorColor(ind, current_Y));
  }

  /* Everything needed to evaluate the current titration curve (null if inputs are incomplete). */
  function getPairContext() {
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    if (!bKey || !fKey) return null;
    const eqVol = getTheoreticalVeq();
    if (eqVol === null || isNaN(eqVol) || eqVol <= 0) return null;
    const bData = buretteDb[bKey], fData = flaskDb[fKey];
    const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
    const N2 = (buretteInputMode === 'molarity')
      ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * (bData.mw / bData.eq)
      : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);
    const N1 = (eqVol * N2) / V1;
    const isBaseTitrant = bData.acidBaseType === 'SB' || bData.acidBaseType === 'WB';
    const isAcidBase = !!(bData.acidBaseType && fData.acidBaseType);
    const isRedox = bData.type.includes('Redox') || bData.type.includes('Oxidizing') || bData.type.includes('Cerimetric') || bData.type.includes('Iodimetric');
    const isComplex = bData.type.includes('Complexometric');
    return {
      bKey: bKey, fKey: fKey, bData: bData, fData: fData, eqVol: eqVol, N1: N1, N2: N2, V1: V1,
      isAcidBase: isAcidBase, isRedox: isRedox, isComplex: isComplex, isBaseTitrant: isBaseTitrant,
      y: function (v) { return getGlobalSimpH(v, eqVol, N1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant); }
    };
  }

  /* Where would this indicator change colour, and how far is that from the true equivalence point?
     c = { eqVol, y(v) } (monotonic curve).  Returns { reachable, vEnd, errPct }. */
  function estimateEndpointError(indKey, c) {
    const ind = indicatorLibrary[indKey];
    if (!ind) return { reachable: false };
    const yMid = (ind.range[0] + ind.range[1]) / 2;
    let lo = c.eqVol * 0.3, hi = c.eqVol * 1.7;
    let flo = c.y(lo) - yMid, fhi = c.y(hi) - yMid;
    if (flo * fhi > 0) {
      const rising = c.y(hi) > c.y(lo);
      return { reachable: false, early: (rising && flo > 0) || (!rising && flo < 0) };   // early = changes before 30 % of the titrant is added
    }
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2, fm = c.y(mid) - yMid;
      if (flo * fm <= 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
    }
    const vEnd = (lo + hi) / 2;
    return { reachable: true, vEnd: vEnd, errPct: (vEnd - c.eqVol) / c.eqVol * 100 };
  }
