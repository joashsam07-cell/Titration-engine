/* js/simulator.js - Burette/flask simulator: input modes, colours, dispensing, reset, practice mode. */

  function setBuretteInputMode(mode) {
    buretteInputMode = mode;
    document.getElementById('btnBuretteNormality').className = 'toggle-btn' + (mode === 'normality' ? ' active' : '');
    document.getElementById('btnBuretteMolarity').className = 'toggle-btn' + (mode === 'molarity' ? ' active' : '');
    document.getElementById('containerBuretteNormality').style.display = (mode === 'normality') ? 'block' : 'none';
    document.getElementById('containerBuretteMolarity').style.display = (mode === 'molarity') ? 'block' : 'none';
  }

 function updateSimColors() {
    if(!isTitrationValid) return;
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    if(!bKey || !fKey) return;
    
    const bColor = buretteDb[bKey].color;
    document.getElementById('simBuretteLiquid').setAttribute('fill', bColor);
    document.getElementById('simDrop').setAttribute('stroke', bColor);

    const config = getPairConfig(bKey, fKey);
    
    if (simVol === 0.0 && config) {
      let startColor = config.colors[0];
      
      const bData = buretteDb[bKey];
      const fData = flaskDb[fKey];
      const isAcidBase = bData.acidBaseType && fData.acidBaseType;

      if (globalSelectedIndicator !== 'auto' && isAcidBase) {
          const eqVolume = getTheoreticalVeq() || 10.0;
          const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
          const N2 = (buretteInputMode === 'molarity') ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * (bData.mw / bData.eq) : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);
          const N1 = (eqVolume * N2) / V1;
          const isBaseTitrant = bData.acidBaseType === 'SB' || bData.acidBaseType === 'WB';
          
          let start_Y = getGlobalSimpH(0, eqVolume, N1, N2, V1, bKey, fKey, bData, fData, isAcidBase, false, false, isBaseTitrant);
          startColor = getIndicatorColor(globalSelectedIndicator, start_Y);
      }
      
      document.getElementById('simFlaskLiquid').setAttribute('fill', startColor);
    }
  }

  function getTheoreticalVeq() {
      const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
      const bKey = document.getElementById('buretteChem').value;
      const fKey = document.getElementById('flaskChem').value;
      if (!bKey || !fKey) return null;

      const bData = buretteDb[bKey];
      const fData = flaskDb[fKey];
      const N2 = (buretteInputMode === 'molarity')
        ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * (bData.mw / bData.eq)
        : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);

      let N1 = 0.1;
      if (flaskInputMode === 'normality') {
        N1 = parseFloat(document.getElementById('flaskNormality').value) || 0.1;
      } else if (flaskInputMode === 'molarity') {
        N1 = (parseFloat(document.getElementById('flaskMolarity').value) || 0.1) * (fData.mw / fData.eq);
      } else if (flaskInputMode === 'weight') {
        const mass = parseFloat(document.getElementById('flaskMass').value) || 0.6303;
        const volMade = parseFloat(document.getElementById('flaskVolMade').value) || 100;
        N1 = (mass * 1000) / (fData.eq * volMade);
      } else if (flaskInputMode === 'game') {
        N1 = gameSecretNormality;
      }
      return (N1 * V1) / N2;
  }

  function subTitrant(amt) {
    if (flaskInputMode === 'unknown' || !isTitrationValid) return;
    if (simVol - amt < 0) return; 

    simVol -= amt;
    dispensedSinceRefill = Math.max(0, dispensedSinceRefill - amt);
    document.getElementById('simDispensed').innerText = simVol.toFixed(2);

    const liquidElem = document.getElementById('simBuretteLiquid');
    const newHeight = Math.max(0, 128 - (dispensedSinceRefill * 5.12));
    const newY = 21 + (128 - newHeight);
    liquidElem.setAttribute('height', newHeight);
    liquidElem.setAttribute('y', newY);

    showRealityFloater('realityFloater1');

    const eqVolume = getTheoreticalVeq();
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    const bData = buretteDb[bKey];
    const fData = flaskDb[fKey];
    const config = getPairConfig(bKey, fKey);
    const flaskLiq = document.getElementById('simFlaskLiquid');
    const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
    const N2 = (buretteInputMode === 'molarity') ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * (bData.mw / bData.eq) : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);
    
    const isBaseTitrant = bData.acidBaseType === 'SB' || bData.acidBaseType === 'WB';
    const isAcidBase = bData.acidBaseType && fData.acidBaseType;
    const isRedox = bData.type.includes("Redox") || bData.type.includes("Oxidizing") || bData.type.includes("Cerimetric") || bData.type.includes("Iodimetric");
    const isComplex = bData.type.includes("Complexometric");
    const N1 = (eqVolume * N2) / V1;

    let current_Y = getGlobalSimpH(simVol, eqVolume, N1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant);

    updateLiveMonitor(current_Y, isAcidBase, isRedox, isComplex);
    applyIndicatorColor(flaskLiq, current_Y, eqVolume, isAcidBase, config.colors[0], config.colors[1]);
  }

  function addTitrant(amt) {
    if (flaskInputMode === 'unknown' || !isTitrationValid) return;
    
    if (dispensedSinceRefill + amt > 25.0) {
      alert("Not enough titrant left in the physical burette for this drop. Please click 'Refill & Continue' to top it up.");
      return;
    }

    simVol += amt;
    dispensedSinceRefill += amt;

    document.getElementById('simDispensed').innerText = simVol.toFixed(2);

    const liquidElem = document.getElementById('simBuretteLiquid');
    const newHeight = Math.max(0, 128 - (dispensedSinceRefill * 5.12));
    const newY = 21 + (128 - newHeight);
    liquidElem.setAttribute('height', newHeight);
    liquidElem.setAttribute('y', newY);

    const drop = document.getElementById('simDrop');
    drop.style.opacity = '1';
    setTimeout(() => { drop.style.opacity = '0'; }, 200);

    const eqVolume = getTheoreticalVeq();
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    const bData = buretteDb[bKey];
    const fData = flaskDb[fKey];
    const config = getPairConfig(bKey, fKey);
    const flaskLiq = document.getElementById('simFlaskLiquid');
    const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
    const N2 = (buretteInputMode === 'molarity') ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * (bData.mw / bData.eq) : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);
    
    const isBaseTitrant = bData.acidBaseType === 'SB' || bData.acidBaseType === 'WB';
    const isAcidBase = bData.acidBaseType && fData.acidBaseType;
    const isRedox = bData.type.includes("Redox") || bData.type.includes("Oxidizing") || bData.type.includes("Cerimetric") || bData.type.includes("Iodimetric");
    const isComplex = bData.type.includes("Complexometric");
    const N1 = (eqVolume * N2) / V1;

    let current_Y = getGlobalSimpH(simVol, eqVolume, N1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant);

    updateLiveMonitor(current_Y, isAcidBase, isRedox, isComplex);
    applyIndicatorColor(flaskLiq, current_Y, eqVolume, isAcidBase, config.colors[0], config.colors[1]);
  }
  
  function refillBurette() {
    dispensedSinceRefill = 0.0;
    const liquidElem = document.getElementById('simBuretteLiquid');
    liquidElem.setAttribute('height', '128');
    liquidElem.setAttribute('y', '21');
  }

  function resetSim() {
    simVol = 0.0;
    dispensedSinceRefill = 0.0;
    document.getElementById('simDispensed').innerText = "0.00";
    
    // Clear live monitor text on reset
    const monitor = document.getElementById('simLiveMonitor');
    if(monitor) monitor.innerText = "--";
    
    refillBurette();
    updateSimColors();
  }
  function setFlaskInputMode(mode) {
    flaskInputMode = mode;
    
    document.getElementById('btnModeNormality').className = 'toggle-btn' + (mode === 'normality' ? ' active' : '');
    document.getElementById('btnModeMolarity').className = 'toggle-btn' + (mode === 'molarity' ? ' active' : '');
    document.getElementById('btnModeWeight').className = 'toggle-btn' + (mode === 'weight' ? ' active' : '');
    document.getElementById('btnModeUnknown').className = 'toggle-btn' + (mode === 'unknown' ? ' active' : '');
    document.getElementById('btnModeGame').className = 'toggle-btn' + (mode === 'game' ? ' active' : '');

    document.getElementById('containerFlaskNormality').style.display = (mode === 'normality') ? 'block' : 'none';
    document.getElementById('containerFlaskMolarity').style.display = (mode === 'molarity') ? 'block' : 'none';
    document.getElementById('containerFlaskWeight').style.display = (mode === 'weight') ? 'block' : 'none';
    document.getElementById('containerFlaskUnknown').style.display = (mode === 'unknown') ? 'block' : 'none';
    document.getElementById('containerFlaskGame').style.display = (mode === 'game') ? 'block' : 'none';
    
    if (mode === 'game') {
        document.body.classList.add('practice-mode-active');
        document.querySelectorAll('.sim-btn-neg').forEach(btn => btn.style.display = 'none');
        gameSecretNormality = (Math.random() * (0.50 - 0.01) + 0.01).toFixed(4); 
        document.getElementById('gameResultDisplay').innerHTML = '';
        document.getElementById('gameUserReading').value = '';
        resetSim(); 
    } else {
        document.body.classList.remove('practice-mode-active');
        document.querySelectorAll('.sim-btn-neg').forEach(btn => btn.style.display = 'inline-block');
    }

    const simFreezeBanner = document.getElementById('simFreezeBanner');
    const btns = document.querySelectorAll('#simContainer .sim-controls button:not(.reset)');
    
    validatePair();

    if (mode === 'unknown') {
      simFreezeBanner.style.display = 'block';
      btns.forEach(b => b.disabled = true);
    } else {
      simFreezeBanner.style.display = 'none';
      if(isTitrationValid) {
         btns.forEach(b => b.disabled = false);
      }
    }
  }

  function checkGameResult() {
    const userV2 = parseFloat(document.getElementById('gameUserReading').value) || 0;
    if (userV2 <= 0) {
      alert('Please enter your observed burette reading first.');
      return;
    }
    
    const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
    const bKey = document.getElementById('buretteChem').value;
    const bEqWt = buretteDb[bKey].eq;
    const bMw = buretteDb[bKey].mw;
    const bNFactor = bMw / bEqWt;
    const N2 = (buretteInputMode === 'molarity') 
      ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * bNFactor 
      : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);

    const trueN1 = parseFloat(gameSecretNormality);
    const trueV2 = (trueN1 * V1) / N2;
    const userN1 = (N2 * userV2) / V1;
    
    const volDiff = Math.abs(userV2 - trueV2);
    let feedback = "";
    
    if (volDiff <= 0.101) {
      feedback = `🎯 <strong style="color: #059669;">Excellent!</strong> Your reading is perfectly within the 1-drop (±0.1 mL) precision.`;
    } else if (volDiff <= 0.501) {
      feedback = `✅ <strong style="color: #d97706;">Good job.</strong> Your reading is close, but slightly off.`;
    } else {
      feedback = `❌ <strong style="color: #dc2626;">Needs practice.</strong> You overshot or undershot the endpoint significantly.`;
    }
    
    document.getElementById('gameResultDisplay').innerHTML = `
      ${feedback}<br>
      <strong>Your Calculated Flask Normality:</strong> ${userN1.toFixed(4)} N<br>
      <strong>Actual Secret Normality:</strong> ${trueN1.toFixed(4)} N<br>
      <strong>Expected Exact Reading:</strong> ${trueV2.toFixed(2)} mL
    `;
  }
