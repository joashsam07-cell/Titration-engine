/* js/calculation.js - Titer table, result calculation, PDF report and data logging. */

  function toggleTable() {
    const btn = document.getElementById('toggleTableBtn');
    const container = document.getElementById('tableContainer');
    btn.classList.toggle('active');
    if (btn.classList.contains('active')) {
        container.style.maxHeight = container.scrollHeight + 500 + "px";
    } else {
        container.style.maxHeight = null;
    }
  }

  function updateTiter(inputElem) {
    const row = inputElem.closest('tr');
    const initVal = parseFloat(row.querySelector('.b-init').value) || 0;
    const finalVal = parseFloat(row.querySelector('.b-final').value) || 0;
    const diff = Math.max(0, finalVal - initVal);
    row.querySelector('.titer-val').innerText = diff.toFixed(2);
  }

  function addRow() {
    const tbody = document.querySelector('#readingTable tbody');
    const rowCount = tbody.rows.length + 1;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="row-num">${rowCount}</td>
      <td><input type="number" class="b-init" value="" step="0.05" oninput="updateTiter(this); saveAppSession();"></td>
      <td><input type="number" class="b-final" value="" step="0.05" oninput="updateTiter(this); saveAppSession();"></td>
      <td class="titer-val">0.00</td>
      <td><button class="btn-delete" onclick="deleteRow(this)">❌</button></td>
    `;
    tbody.appendChild(tr);
    const container = document.getElementById('tableContainer');
    if (container.style.maxHeight) {
        container.style.maxHeight = container.scrollHeight + 500 + "px";
    }
    saveAppSession();
  }

  function deleteRow(btn) {
    btn.closest('tr').remove();
    const rows = document.querySelectorAll('#readingTable tbody tr');
    rows.forEach((r, idx) => { r.querySelector('.row-num').innerText = idx + 1; });
    saveAppSession();
  }

  function getCalculatedTiter() {
    const inits = document.querySelectorAll('.b-init');
    const finals = document.querySelectorAll('.b-final');
    const titers = [];

    for (let i = 0; i < inits.length; i++) {
      const initStr = inits[i].value;
      const finalStr = finals[i].value;
      if (initStr === "" || finalStr === "") continue;

      const vInit = parseFloat(initStr) || 0;
      const vFinal = parseFloat(finalStr) || 0;
      const diff = Math.max(0, vFinal - vInit);
      if (diff > 0) titers.push(parseFloat(diff.toFixed(2)));
    }

    if (titers.length === 0) return null;

    const selectedMethod = document.querySelector('input[name="calcMethod"]:checked').value;

    if (selectedMethod === 'mean') {
      const sum = titers.reduce((a, b) => a + b, 0);
      return { value: sum / titers.length, type: 'Mean Tabular Volume (V2)' };
    } else {
      const freq = {};
      let maxFreq = 0;
      let concordantVal = titers[0];

      titers.forEach(val => {
        freq[val] = (freq[val] || 0) + 1;
        if (freq[val] > maxFreq) {
          maxFreq = freq[val];
          concordantVal = val;
        }
      });

      if (maxFreq < 2 && titers.length > 1) {
        alert('Notice: No identical concordant readings found. Using the first valid reading (' + concordantVal + ' mL).');
      }

      return { value: concordantVal, type: 'Concordant Tabular Volume (V2)' };
    }
  }

  function formatSci(val, isHTML = true) {
    if (val === 0) return "0.0000";
    const exp = Math.floor(Math.log10(Math.abs(val)));
    const mant = val / Math.pow(10, exp);
    if (Math.abs(exp) <= 2) return val.toFixed(4);
    if (isHTML) {
      return `${mant.toFixed(2)} &times; 10<sup>${exp}</sup>`;
    }
    return `${mant.toFixed(2)} × 10^${exp}`;
  }

  function sendDataToSheet(payload) {
    const syncStatus = document.getElementById('syncStatus');
    syncStatus.style.color = '#0369a1';
    syncStatus.innerText = "⌛ Transmitting data to Google Sheets...";

    fetch(SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload)
    })
    .then(() => {
      syncStatus.style.color = "#059669";
      syncStatus.innerText = "✓ Data recorded in Google Sheet.";
    })
    .catch(err => {
      syncStatus.style.color = "#d97706";
      syncStatus.innerHTML = "⚠️ Offline / Sync skipped. <strong>Your results are safely generated above</strong> and ready for PDF download.";
    });
  }

  // --- CALCULATION ROUTING LOGIC ---
  function calculate(actionType) {
    if (!isTitrationValid) {
        alert("Invalid Titrant-Sample combination. Please select a chemically compatible pair before calculating.");
        return;
    }
    pendingActionType = actionType;
    document.getElementById('calcChoiceModal').style.display = 'flex';
  }

  function closeCalcModal() {
    document.getElementById('calcChoiceModal').style.display = 'none';
    pendingActionType = null;
  }

  function performCalculation(mode) {
    document.getElementById('calcChoiceModal').style.display = 'none';
    let titerData = null;

    if (mode === 'table') {
        titerData = getCalculatedTiter();
        if (!titerData) {
            const btn = document.getElementById('toggleTableBtn');
            const container = document.getElementById('tableContainer');
            if (!btn.classList.contains('active')) {
                btn.classList.add('active');
                container.style.maxHeight = container.scrollHeight + 500 + "px";
            }
            alert('Please enter at least one valid set of burette readings in the table.');
            return;
        }
    } else if (mode === 'simulation') {
        const theoV2 = getTheoreticalVeq();
        if (theoV2 === null || isNaN(theoV2)) {
            alert('Cannot calculate theoretical reading based on current inputs.');
            return;
        }
        titerData = { value: theoV2, type: 'Simulated Theoretical Volume (V2)' };
    }

    executeCalculation(pendingActionType, titerData);
  }

  function executeCalculation(actionType, titerData) {
    const V2 = titerData.value;
    const V1 = parseFloat(document.getElementById('pipettedVol').value) || 0;

    if (V1 <= 0) {
      alert('Please enter a valid pipetted volume in the conical flask (V1).');
      return;
    }

    const flaskKey = document.getElementById('flaskChem').value;
    const buretteKey = document.getElementById('buretteChem').value;
    
    if(!flaskKey || !buretteKey) {
        alert("Please ensure both Reagent and Sample are properly selected.");
        return;
    }

    const flaskData = flaskDb[flaskKey];
    const flaskEqWt = flaskData.eq;
    const flaskMw = flaskData.mw;
    const flaskNFactor = flaskMw / flaskEqWt;

    const buretteName = buretteDb[buretteKey].name;
    const buretteEqWt = buretteDb[buretteKey].eq;
    const buretteMw = buretteDb[buretteKey].mw;
    const buretteNFactor = buretteMw / buretteEqWt;

    const pairConfig = getPairConfig(buretteKey, flaskKey);
    let indicatorText = pairConfig ? pairConfig.indicator : 'Invalid Titration';
    if (globalSelectedIndicator !== 'auto') {
        indicatorText = indicatorLibrary[globalSelectedIndicator].name + " (Manual Override)";
    }

    const factorGrams = (flaskEqWt / 1000).toFixed(5);
    const factorSentence = `📌 Volumetric Factor Standard: 1 mL of 1 N ${buretteName} ≡ ${factorGrams} g of ${flaskData.name} | Indicator: ${indicatorText}`;

    let flaskNormality = 0;
    if (flaskInputMode === 'normality') {
      flaskNormality = parseFloat(document.getElementById('flaskNormality').value) || 0;
    } else if (flaskInputMode === 'molarity') {
      const flaskM = parseFloat(document.getElementById('flaskMolarity').value) || 0;
      flaskNormality = flaskM * flaskNFactor;
    } else if (flaskInputMode === 'weight') {
      const mass = parseFloat(document.getElementById('flaskMass').value) || 0;
      const volMade = parseFloat(document.getElementById('flaskVolMade').value) || 1;
      flaskNormality = (mass * 1000) / (flaskEqWt * volMade);
    } else if (flaskInputMode === 'game') {
      flaskNormality = gameSecretNormality;
    }

    const buretteNormalityInput = (buretteInputMode === 'molarity')
      ? (parseFloat(document.getElementById('buretteMolarity').value) || 0) * buretteNFactor
      : (parseFloat(document.getElementById('buretteNormality').value) || 0);

    const resBox = document.getElementById('resultsBox');
    const resNormBuretteContainer = document.getElementById('resNormBuretteContainer');
    const resNormFlaskContainer = document.getElementById('resNormFlaskContainer');
    const resAssayContainer = document.getElementById('resAssayContainer');
    const resSolubilityContainer = document.getElementById('resSolubilityContainer');

    document.getElementById('lblTiterType').innerText = `${titerData.type}:`;
    document.getElementById('outMeanTiter').innerText = V2.toFixed(2) + ' mL';
    document.getElementById('factorSentenceBox').innerText = factorSentence;

    const originalTable = document.getElementById('readingTable');
    const reportTableWrapper = document.getElementById('reportTableWrapper');
    reportTableWrapper.innerHTML = '';
    
    // Check if table contains data to print, if empty (like via simulation bypass), just show a notice
    if(originalTable.querySelector('tbody').rows.length > 0) {
        const clonedTable = originalTable.cloneNode(true);
        // The copy is for display only: it must not repeat the original's ids (that made every later
        // '#readingTable tr' lookup also match the report rows, which have no input boxes).
        clonedTable.removeAttribute('id');
        clonedTable.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
        clonedTable.querySelectorAll('input').forEach(input => {
          const td = input.closest('td');
          td.innerText = input.value;
        });
        // drop the "Action" (delete) column from the printed copy
        const headCells = Array.from(clonedTable.querySelectorAll('thead th'));
        const actIdx = headCells.findIndex(th => /action/i.test(th.textContent));
        if (actIdx >= 0) {
          clonedTable.querySelectorAll('tr').forEach(tr => { if (tr.children[actIdx]) tr.removeChild(tr.children[actIdx]); });
        }
        reportTableWrapper.appendChild(clonedTable);
    } else {
        reportTableWrapper.innerHTML = `<em style="color:#64748b; font-size:0.9rem;">(Tabular readings not utilized for this calculation basis)</em>`;
    }

    drawTitrationCurveOnCanvas('reportCanvas', 'reportGraphInfo');

    let payload = {
      timestamp: new Date().toISOString(),
      actionType: actionType,
      buretteReagent: buretteName,
      flaskSample: flaskData.name,
      pipettedVol_V1: V1,
      titerVol_V2: V2,
      calculatedBuretteNormality: "N/A",
      calculatedFlaskNormality: "N/A",
      assayPurity: "N/A",
      solubility: "N/A"
    };

    if (actionType === 'std_burette') {
      if (flaskInputMode === 'unknown' || flaskInputMode === 'game' || flaskNormality <= 0) {
        alert('Cannot standardize the burette titrant when the flask concentration is unknown or randomized. Please switch to Free Experiment or By Mass mode.');
        return;
      }
      
      const calculatedBuretteNormality = (flaskNormality * V1) / V2;
      const calculatedBuretteMolarity = calculatedBuretteNormality / buretteNFactor;
      const buretteEquivalents = calculatedBuretteNormality * (V2 / 1000);
      const buretteMoles = calculatedBuretteMolarity * (V2 / 1000);
      
      document.getElementById('outNormBurette').innerText = calculatedBuretteNormality.toFixed(4) + ' N (' + calculatedBuretteMolarity.toFixed(4) + ' M)';
      document.getElementById('outMolarityBurette').innerText = `Molarity: ${calculatedBuretteMolarity.toFixed(4)} M`;
      document.getElementById('outMolesBurette').innerHTML = `Equivalents Present (Dispensed): ${formatSci(buretteEquivalents)} eq<br>Moles Present (Dispensed): ${formatSci(buretteMoles)} mol`;

      payload.calculatedBuretteNormality = calculatedBuretteNormality.toFixed(4);

      resNormBuretteContainer.style.display = 'block';
      resNormFlaskContainer.style.display = 'none';
      resAssayContainer.style.display = 'none';
      resSolubilityContainer.style.display = 'none';

    } else if (actionType === 'norm_flask') {
      if (buretteNormalityInput <= 0) {
        alert('Please specify a valid concentration for the burette titrant.');
        return;
      }
      
      const calculatedFlaskNormality = (buretteNormalityInput * V2) / V1;
      const calculatedFlaskMolarity = calculatedFlaskNormality / flaskNFactor;
      const flaskEquivalents = calculatedFlaskNormality * (V1 / 1000);
      const flaskMoles = calculatedFlaskMolarity * (V1 / 1000);
      
      document.getElementById('outNormFlask').innerText = calculatedFlaskNormality.toFixed(4) + ' N';
      document.getElementById('outMolarityFlask').innerText = `Molarity: ${calculatedFlaskMolarity.toFixed(4)} M [IUPAC Preferred]`;
      document.getElementById('outMolesFlask').innerHTML = `Equivalents Present (in V1): ${formatSci(flaskEquivalents)} eq<br>Moles Present (in V1): ${formatSci(flaskMoles)} mol`;

      payload.calculatedFlaskNormality = calculatedFlaskNormality.toFixed(4);

      resNormBuretteContainer.style.display = 'none';
      resNormFlaskContainer.style.display = 'block';
      resAssayContainer.style.display = 'none';
      resSolubilityContainer.style.display = 'none';

    } else if (actionType === 'assay') {
      if (buretteNormalityInput <= 0) {
        alert('Please specify a valid concentration for the burette titrant.');
        return;
      }
      
      const strengthGramsPerLitre = (buretteNormalityInput * V2 * flaskEqWt) / V1;
      const percentW_V = strengthGramsPerLitre / 10.0;
      
      document.getElementById('outAssay').innerText = percentW_V.toFixed(4) + ' % w/v (' + strengthGramsPerLitre.toFixed(2) + ' g/L)';
      payload.assayPurity = percentW_V.toFixed(4) + ' % w/v';

      resNormBuretteContainer.style.display = 'none';
      resNormFlaskContainer.style.display = 'none';
      resAssayContainer.style.display = 'block';
      resSolubilityContainer.style.display = 'none';

    } else if (actionType === 'solubility') {
      if (buretteNormalityInput <= 0) {
        alert('Please specify a valid concentration for the burette titrant.');
        return;
      }
      
      const solubilityPer100mL = (buretteNormalityInput * V2 * flaskEqWt) / (V1 * 10.0);
      const solubilityPerLitre = solubilityPer100mL * 10.0;
      
      document.getElementById('outSolubility').innerText = solubilityPer100mL.toFixed(4) + ' g / 100 mL (' + solubilityPerLitre.toFixed(2) + ' g/L)';
      payload.solubility = solubilityPer100mL.toFixed(4) + ' g/100mL';

      resNormBuretteContainer.style.display = 'none';
      resNormFlaskContainer.style.display = 'none';
      resAssayContainer.style.display = 'none';
      resSolubilityContainer.style.display = 'block';
    }

    resBox.style.display = 'block';
    resBox.scrollIntoView({ behavior: 'smooth' });
    sendDataToSheet(payload);
  }

  function generatePDFReport() {
    window.print();
  }
