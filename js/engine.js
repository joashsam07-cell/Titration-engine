/* js/engine.js - Chemistry engine: titration curve maths (pH, polyprotic, redox, complexometry) and indicator colours. */

  
  /*HELPERS_START*/
  function polyAlphaSum(pH, pKas) {            // average charge number sum(i*alpha_i)
    const h = Math.pow(10, -pH);
    let prod = 1, sumT = 1, sumI = 0;
    for (let i = 0; i < pKas.length; i++) {
      prod *= Math.pow(10, -pKas[i]) / h;
      sumT += prod; sumI += (i + 1) * prod;
    }
    return sumI / sumT;
  }

  function solvePH(fn) {                       // bisection: fn decreases with pH
    let lo = -1, hi = 15;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (fn(mid) > 0) lo = mid; else hi = mid;
    }
    return Math.max(0, Math.min(14, (lo + hi) / 2));
  }

  function polyProticPH(v, N1, N2, V1, bData, fData) {
    const Vt = V1 + v, Kw = 1e-14;
    const bT = bData.acidBaseType, fT = fData.acidBaseType;
    // A) polyprotic acid in flask, strong base titrant
    if (fData.pKas && !fData.baseSpecies && bT === 'SB') {
      const n = fData.mw / fData.eq, Cs = (N1 / n) * V1 / Vt, Cb = N2 * v / Vt;
      return solvePH(pH => { const h = Math.pow(10, -pH); return Cb + h - Kw / h - Cs * polyAlphaSum(pH, fData.pKas); });
    }
    // B) polyprotic base (e.g. carbonate) in flask, strong acid titrant
    if (fData.pKas && fData.baseSpecies && bT === 'SA') {
      const m = fData.pKas.length, n = fData.mw / fData.eq, Cs = (N1 / n) * V1 / Vt, Ca = N2 * v / Vt;
      return solvePH(pH => { const h = Math.pow(10, -pH); return m * Cs + h - Kw / h - Ca - Cs * polyAlphaSum(pH, fData.pKas); });
    }
    // C) polyprotic acid titrant into strong base in flask
    if (bData.pKas && !bData.baseSpecies && fT === 'SB') {
      const n = bData.mw / bData.eq, Na = N1 * V1 / Vt, Ct = (N2 / n) * v / Vt;
      return solvePH(pH => { const h = Math.pow(10, -pH); return Na + h - Kw / h - Ct * polyAlphaSum(pH, bData.pKas); });
    }
    return null;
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

  function getIndicatorColor(indicator, pH) {
      if (indicator === 'phenolphthalein') {
          if (pH < 8.2) return '#e2e8f0'; // Colorless
          if (pH > 10.0) return '#f472b6'; // Pink
          return '#fbcfe8'; // Mid transition
      }
      if (indicator === 'methyl_orange') {
          if (pH < 3.1) return '#ef4444'; // Red
          if (pH > 4.4) return '#facc15'; // Yellow
          return '#f97316'; // Orange
      }
      if (indicator === 'bromothymol_blue') {
          if (pH < 6.0) return '#facc15'; // Yellow
          if (pH > 7.6) return '#3b82f6'; // Blue
          return '#22c55e'; // Green
      }
      if (indicator === 'methyl_red') {
          if (pH < 4.4) return '#ef4444'; // Red
          if (pH > 6.2) return '#facc15'; // Yellow
          return '#f97316'; // Orange
      }
      if (indicator === 'crystal_violet') {
          if (pH < 0.5) return '#eab308'; // Yellow
          if (pH > 2.0) return '#6b21a8'; // Violet
          return '#8b5cf6'; // Blue-violet mid
      }
      return '#e2e8f0';
  }

  function applyIndicatorColor(flaskLiq, current_Y, eqVolume, isAcidBase, startColor, endColor) {
      if (globalSelectedIndicator === 'auto' || !isAcidBase) {
          flaskLiq.setAttribute('fill', (simVol >= eqVolume) ? endColor : startColor);
          return;
      }
      flaskLiq.setAttribute('fill', getIndicatorColor(globalSelectedIndicator, current_Y));
  }
