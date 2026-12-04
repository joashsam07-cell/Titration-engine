/* js/reagents.js - Reagent pair validation, indicator pair config, custom-reagent engine, reagent info cards. */

  function reagentClass(key, isBurette) {
    const d = isBurette ? buretteDb[key] : flaskDb[key];
    if (!d) return null;
    if (key === 'custom') return ['acid','base','wacid','wbase'].includes(d.role) ? 'ab' : d.role;
    if (d.acidBaseType) return 'ab';
    if (isBurette) return (d.type && d.type.includes('Complexometric')) ? 'complex' : 'redox';
    return key === 'znso4' ? 'complex' : 'redox';
  }

  function acidBaseFallback(bData, fData) {
    const bT = bData.acidBaseType, fT = fData.acidBaseType;
    if (!bT || !fT) return null;
    const bAcid = (bT === 'SA' || bT === 'WA'), fAcid = (fT === 'SA' || fT === 'WA');
    if (bAcid === fAcid) return null; // acid vs acid / base vs base: no neutralisation
    let colors, indicator;
    if (!bAcid) { // base titrant -> acid in flask (pH rises)
      if (fT === 'SA' && bT === 'SB') { indicator = 'Phenolphthalein or Methyl Orange'; colors = ['#e2e8f0', '#f472b6']; }
      else if (fT === 'WA' && bT === 'SB') { indicator = 'Phenolphthalein (Colourless to Pink)'; colors = ['#e2e8f0', '#f472b6']; }
      else if (fT === 'SA' && bT === 'WB') { indicator = 'Methyl Orange (Red to Yellow)'; colors = ['#ef4444', '#facc15']; }
      else { indicator = 'Bromothymol Blue (Yellow to Green/Blue)'; colors = ['#facc15', '#22c55e']; }
    } else {      // acid titrant -> base in flask (pH falls)
      if (fT === 'SB' && bT === 'SA') { indicator = 'Phenolphthalein or Methyl Orange'; colors = ['#ec4899', '#e2e8f0']; }
      else if (fT === 'WB' && bT === 'SA') { indicator = 'Methyl Orange (Yellow to Orange-Pink)'; colors = ['#facc15', '#f97316']; }
      else if (fT === 'SB' && bT === 'WA') { indicator = 'Phenolphthalein (Pink to Colourless)'; colors = ['#ec4899', '#e2e8f0']; }
      else { indicator = 'Bromothymol Blue (Blue to Green/Yellow)'; colors = ['#3b82f6', '#22c55e']; }
    }
    return { colors: colors, indicator: indicator };
  }

  function getPairConfig(bKey, fKey) {
    const pairKey = `${bKey}_${fKey}`;
    if (pairConfigMap[pairKey]) return pairConfigMap[pairKey];

    const bData = buretteDb[bKey];
    const fData = flaskDb[fKey];
    if (!bData || !fData) return null;

    if (bKey === 'custom' || fKey === 'custom') {
      const cb = reagentClass(bKey, true), cf = reagentClass(fKey, false);
      if (!cb || cb !== cf) return null;
      if (cb === 'ab') return acidBaseFallback(bData, fData);
      if (cb === 'redox') { const t = getRedoxCouple(bKey, true), q = getRedoxCouple(fKey, false); if (!t || !q || t.ox === q.ox) return null; }
      if (cb === 'redox') return { colors: ['#e2e8f0', '#f472b6'], indicator: 'Suitable redox / self-indicator (analyst-chosen)' };
      if (cb === 'complex') return { colors: ['#881337', '#2563eb'], indicator: 'Metal-ion indicator, e.g. EBT (Wine-Red to Blue)' };
      return null;
    }
    return acidBaseFallback(bData, fData);
  }

  /* CUSTOM REAGENT ENGINE */
  function refreshCustomReagent(side) {
    const p = (side === 'burette') ? 'customB' : 'customF';
    const g = id => document.getElementById(p + id);
    if (!g('Name')) return;
    const num = (id, def, allowNeg) => { const x = parseFloat(g(id).value); return (isNaN(x) || (!allowNeg && x <= 0)) ? def : x; };
    const name = (g('Name').value || '').trim() || 'Custom Reagent';
    const mw = num('MW', 100), nf = num('NF', 1);
    const role = g('Role').value;
    const abMap = { acid: 'SA', base: 'SB', wacid: 'WA', wbase: 'WB' };

    g('pKaWrap').style.display = (role === 'wacid') ? 'block' : 'none';
    g('pKbWrap').style.display = (role === 'wbase') ? 'block' : 'none';
    g('RedoxWrap').style.display = (role === 'redox') ? 'grid' : 'none';
    g('KWrap').style.display = (role === 'complex') ? 'block' : 'none';

    const common = {
      name: name, mw: mw, eq: mw / nf, role: role, acidBaseType: abMap[role] || null,
      state: 'User-defined', structure: 'User-defined', mp: 'N/A', bp: 'N/A',
      solubility: 'User-defined', indicator: 'Analyst-selected / auto'
    };
    if (role === 'wacid') common.pKa = num('pKa', 4.76, true);
    if (role === 'wbase') common.pKb = num('pKb', 4.75, true);
    if (role === 'redox') common.redox = { E: num('E', 0.77, true), n: nf, ox: g('Ox').value === 'ox' };
    if (role === 'complex') common.logK = num('logK', 11, true);

    const typeMap = { acid: 'Custom Strong Acid Titrant', base: 'Custom Strong Base Titrant', wacid: 'Custom Weak Acid Titrant',
                      wbase: 'Custom Weak Base Titrant', redox: 'Custom Redox Titrant', complex: 'Custom Complexometric Titrant' };
    if (side === 'burette') {
      buretteDb.custom = Object.assign({}, common, { type: typeMap[role], color: '#a78bfa' });
    } else {
      flaskDb.custom = Object.assign({}, common, { formula: 'User-defined', reaction: `User-defined stoichiometry (n-factor = ${nf})` });
    }
  }

  function onCustomChange(side, roleChanged) {
    refreshCustomReagent(side);
    if (side === 'burette') updateBuretteInfo(); else updateFlaskInfo();
    validatePair();
    if (roleChanged) resetSim();
  }

  const INDICATOR_FAMILY_NAMES = {
    acidbase: 'Acid–Base', redox: 'Redox', complex: 'Metallochromic (Complexometric)',
    iodo: 'Iodometric / Iodimetric', nonaq: 'Non-Aqueous'
  };

  /* Rebuild the indicator dropdown so it lists only indicators that suit this kind of titration. */
  function populateIndicatorOptions(family) {
    const sel = document.getElementById('customIndicator');
    const want = savedIndicatorChoice || sel.value || 'auto';
    sel.innerHTML = '';
    const add = function (value, text) { const o = document.createElement('option'); o.value = value; o.textContent = text; sel.appendChild(o); };
    add('auto', 'Recommended Indicator (Auto-selected)');
    if (family) Object.keys(indicatorLibrary).forEach(function (k) { if (indicatorLibrary[k].family === family) add(k, indicatorLibrary[k].label); });
    sel.value = Array.from(sel.options).some(function (o) { return o.value === want; }) ? want : 'auto';
    const lab = document.querySelector('label[for="customIndicator"]');
    if (lab) lab.textContent = family ? 'Select Reaction Indicator (' + INDICATOR_FAMILY_NAMES[family] + ' indicators):' : 'Select Reaction Indicator (For Experimentation):';
    indicatorFamilyShown = family;
  }

  /* Educational hint: would this indicator give an accurate end point for the current titration? */
  function indicatorAdviceHTML(key) {
    if (flaskInputMode === 'unknown' || flaskInputMode === 'game') return '';
    const c = getPairContext();
    if (!c) return '';
    const r = estimateEndpointError(key, c);
    if (!r.reachable) {
      return '<div style="color:#b91c1c;">✖ Unsuitable: ' + (r.early
        ? 'this indicator changes colour long before the equivalence point (within the first 30 % of the titrant).'
        : 'this indicator would not change colour until well after the equivalence point (beyond 170 %).') + '</div>';
    }
    const a = Math.abs(r.errPct), sign = r.errPct >= 0 ? '+' : '−';
    const where = 'colour change at ≈ ' + r.vEnd.toFixed(2) + ' mL (' + sign + a.toFixed(2) + ' % vs equivalence at ' + c.eqVol.toFixed(2) + ' mL)';
    if (a <= 0.5) return '<div style="color:#15803d;">✔ Good choice: ' + where + '.</div>';
    if (a <= 2) return '<div style="color:#b45309;">⚠ Marginal: ' + where + '.</div>';
    return '<div style="color:#b91c1c;">✖ Poor choice: ' + where + '.</div>';
  }

  function updateCustomIndicator() {
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    const config = (bKey && fKey) ? getPairConfig(bKey, fKey) : null;
    const family = config ? getTitrationFamily(bKey, fKey) : null;
    if (family !== indicatorFamilyShown) populateIndicatorOptions(family);
    if (config) savedIndicatorChoice = null;               // a saved choice is applied once, then forgotten

    const sel = document.getElementById('customIndicator');
    globalSelectedIndicator = sel.value || 'auto';
    const infoDiv = document.getElementById('indicatorDisplayInfo');
    if (globalSelectedIndicator === 'auto' || !indicatorLibrary[globalSelectedIndicator]) {
      infoDiv.textContent = (bKey && fKey && config) ? 'Auto-selected: ' + config.indicator : '';
    } else {
      infoDiv.innerHTML = '';
      const t = document.createElement('div'); t.textContent = indicatorLibrary[globalSelectedIndicator].text; infoDiv.appendChild(t);
      const adv = indicatorAdviceHTML(globalSelectedIndicator);
      if (adv) { const d = document.createElement('div'); d.innerHTML = adv; d.style.fontWeight = 'normal'; infoDiv.appendChild(d); }
    }
    updateSimColors();
  }

  function validatePair(forceReset) {
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    const banner = document.getElementById('simInvalidBanner');
    const simContainer = document.getElementById('simContainer');
    const btns = document.querySelectorAll('#simContainer .sim-controls button:not(.reset)');

    if (!bKey || !fKey) {
      isTitrationValid = false;
      banner.style.display = 'none';
      simContainer.classList.add('disabled-sim');
      btns.forEach(b => b.disabled = true);
      return;
    }

    const config = getPairConfig(bKey, fKey);
    
    if (!config) {
      isTitrationValid = false;
      banner.innerHTML = "❌ <strong>Invalid titration</strong>: This specific Titrant-Titrand combination is chemically incompatible or lacks a defined endpoint in this engine. Please select a valid combination.";
      banner.style.display = 'block';
      simContainer.classList.add('disabled-sim');
      btns.forEach(b => b.disabled = true);
    } else {
      let wasInvalid = !isTitrationValid;
      isTitrationValid = true;
      banner.style.display = 'none';
      if(flaskInputMode !== 'unknown') {
        simContainer.classList.remove('disabled-sim');
        btns.forEach(b => b.disabled = false);
      }
      
      if (wasInvalid || forceReset === true) resetSim();
      else updateSimColors();
    }
    updateCustomIndicator();
  }

  function updateBuretteInfo() {
    const key = document.getElementById('buretteChem').value;
    const card = document.getElementById('buretteInfoCard');
    const cBox = document.getElementById('customBuretteBox');
    if (cBox) cBox.style.display = (key === 'custom') ? 'block' : 'none';
    if (key === 'custom') refreshCustomReagent('burette');
    if (!key) {
        card.style.display = 'none';
        return;
    }
    const data = buretteDb[key];
    card.innerHTML = `
      <div><strong>Reagent:</strong> ${data.name}</div>
      <div><strong>Type:</strong> ${data.type}</div>
      <div><strong>Molecular Wt:</strong> ${data.mw} g/mol | <strong>Equivalent Wt:</strong> ${data.eq} g/eq</div>
      <div><strong>Melting Point (m.p.):</strong> ${data.mp} | <strong>Boiling Point (b.p.):</strong> ${data.bp}</div>
      <div><strong>Aqueous Solubility:</strong> ${data.solubility}</div>
      <div><strong>Physical State:</strong> ${data.state}</div>
      <div><strong>Structure:</strong> <code>${data.structure}</code></div>
      <div><strong>Indicator Used:</strong> ${data.indicator || 'N/A'}</div>
    `;
  }

  function updateFlaskInfo() {
    const key = document.getElementById('flaskChem').value;
    const card = document.getElementById('flaskInfoCard');
    const cBox = document.getElementById('customFlaskBox');
    if (cBox) cBox.style.display = (key === 'custom') ? 'block' : 'none';
    if (key === 'custom') refreshCustomReagent('flask');
    if (!key) {
        card.style.display = 'none';
        return;
    }
    const data = flaskDb[key];
    card.innerHTML = `
      <div><strong>Chemical:</strong> ${data.name} (${data.formula})</div>
      <div><strong>Molecular Wt:</strong> ${data.mw} g/mol | <strong>Equivalent Wt:</strong> ${data.eq} g/eq</div>
      <div><strong>Melting Point (m.p.):</strong> ${data.mp} | <strong>Boiling Point (b.p.):</strong> ${data.bp}</div>
      <div><strong>Aqueous Solubility:</strong> ${data.solubility}</div>
      <div><strong>Physical State:</strong> ${data.state}</div>
      <div><strong>Structure:</strong> <code>${data.structure}</code></div>
      <div><strong>Reaction Equation:</strong> <code>${data.reaction}</code></div>
      <div><strong>Indicator Used:</strong> ${data.indicator || 'N/A'}</div>
    `;
  }
