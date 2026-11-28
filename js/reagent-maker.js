/* js/reagent-maker.js - Reagent Maker (preparation calculator). */

  function toggleReagentMode() {
    const mode = document.querySelector('input[name="reagentSourceType"]:checked').value;
    document.getElementById('reagentSolidMode').style.display = mode === 'solid' ? 'block' : 'none';
    document.getElementById('reagentLiquidMode').style.display = mode === 'liquid' ? 'block' : 'none';
    document.getElementById('reagentPercentMode').style.display = mode === 'percent' ? 'block' : 'none';
  }

  function calculatePreparation() {
    const chemKey = document.getElementById('prepChem').value;
    if(!chemKey) {
        alert("Please select a chemical to prepare.");
        return;
    }
    
    const mode = document.querySelector('input[name="reagentSourceType"]:checked').value;
    const isBurette = chemKey.startsWith('b_');
    const baseKey = chemKey.substring(2);
    const db = isBurette ? buretteDb : flaskDb;
    const chemData = db[baseKey];

    const mw = chemData.mw;
    const eq = chemData.eq;
    const nFactor = mw / eq;

    let resultHTML = "";

    if (mode === 'solid') {
      const concType = document.getElementById('prepConcType').value;
      const targetConc = parseFloat(document.getElementById('prepConcValue').value) || 0.1;
      const targetVol = parseFloat(document.getElementById('prepVol').value) || 1000;

      const normality = concType === 'N' ? targetConc : targetConc * nFactor;
      const massRequired = (normality * eq * targetVol) / 1000.0;

      resultHTML = `
        🧪 <strong>Reagent Preparation Recipe (${chemData.name}):</strong><br>
        • <strong>Target:</strong> ${targetConc} ${concType} in ${targetVol} mL solution<br>
        • <strong>Mass to Weigh:</strong> <span style="color:#065f46; font-size:1.1rem;">${massRequired.toFixed(4)} grams</span><br>
        • <strong>Procedure:</strong> Accurately weigh ${massRequired.toFixed(4)} g of ${chemData.name}, dissolve in distilled water in a volumetric flask, and make up the volume precisely to ${targetVol} mL.
      `;
    } else if (mode === 'liquid') {
      const stockConc = parseFloat(document.getElementById('liqStockConc').value) || 1.0;
      const targetConc = parseFloat(document.getElementById('liqTargetConc').value) || 0.1;
      const concUnit = document.getElementById('liqConcUnit').value;
      const targetVol = parseFloat(document.getElementById('liqTargetVol').value) || 1000;

      const aliquot = (targetConc * targetVol) / stockConc;

      resultHTML = `
        🧪 <strong>Liquid Dilution Recipe (${chemData.name}):</strong><br>
        • <strong>Dilution Formula:</strong> C₁V₁ = C₂V₂<br>
        • <strong>Volume of Stock Required (V₁):</strong> <span style="color:#065f46; font-size:1.1rem;">${aliquot.toFixed(2)} mL</span><br>
        • <strong>Procedure:</strong> Pipette out ${aliquot.toFixed(2)} mL of the ${stockConc} ${concUnit} stock solution and dilute with distilled water in a volumetric flask to a final volume of ${targetVol} mL.
      `;
    } else if (mode === 'percent') {
      const targetPercent = parseFloat(document.getElementById('prepPercentValue').value) || 1.0;
      const targetVol = parseFloat(document.getElementById('prepPercentVol').value) || 1000;
      const massRequired = (targetPercent / 100.0) * targetVol;

      resultHTML = `
        🧪 <strong>Reagent Preparation Recipe (${chemData.name}):</strong><br>
        • <strong>Target:</strong> ${targetPercent}% w/v in ${targetVol} mL solution<br>
        • <strong>Mass to Weigh:</strong> <span style="color:#065f46; font-size:1.1rem;">${massRequired.toFixed(4)} grams</span><br>
        • <strong>Procedure:</strong> Accurately weigh ${massRequired.toFixed(4)} g of ${chemData.name}, dissolve in a small amount of distilled water, and then make up the total volume precisely to ${targetVol} mL in a volumetric flask.
      `;
    }

    const box = document.getElementById('prepResultBox');
    box.innerHTML = resultHTML;
    box.style.display = 'block';
  }
