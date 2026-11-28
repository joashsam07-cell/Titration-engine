/* js/unit-converter.js - Unit converter tool. */

  // UNIT CONVERTER LOGIC
  function updateUCUnits() {
      const category = document.getElementById('uc-category').value;
      const fromSelect = document.getElementById('uc-from');
      const toSelect = document.getElementById('uc-to');
      
      fromSelect.innerHTML = '';
      toSelect.innerHTML = '';
      
      ucUnits[category].forEach(unit => {
          fromSelect.add(new Option(unit.name, unit.factor));
          toSelect.add(new Option(unit.name, unit.factor));
      });
      
      if(ucUnits[category].length > 1) {
          toSelect.selectedIndex = 1; 
      }
      convertUnits();
  }

  function convertUnits() {
      const val = parseFloat(document.getElementById('uc-input').value) || 0;
      const fromFactor = parseFloat(document.getElementById('uc-from').value);
      const toFactor = parseFloat(document.getElementById('uc-to').value);
      const toSelect = document.getElementById('uc-to');
      
      const toLabel = toSelect.options[toSelect.selectedIndex].text.match(/\(([^)]+)\)/)[1];
      const result = (val * fromFactor) / toFactor;
      
      let formattedResult = result;
      if (result > 0 && (result < 1e-4 || result > 1e6)) {
          formattedResult = result.toExponential(4);
      } else {
          formattedResult = Number(result.toFixed(6));
      }
      
      document.getElementById('uc-result').innerText = formattedResult + ' ' + toLabel;
  }

  window.addEventListener('DOMContentLoaded', updateUCUnits);
