/* js/scicalc.js - Scientific calculator. */

  /* -------------------------------------------------------------
     EMBEDDED SCIENTIFIC CALCULATOR LOGIC (100% FREE & ZERO-LAG)
  ------------------------------------------------------------- */
  let sciExpr = '';
  let sciAngleMode = 'DEG'; // DEG or RAD

  function toggleSciCalc() {
    const box = document.getElementById('sci-calc-box');
    box.style.display = (box.style.display === 'none' || box.style.display === '') ? 'flex' : 'none';
  }

  function sciUpdateDisplay() {
    document.getElementById('sciCalcExpr').innerText = sciExpr;
  }

  function sciInput(token) {
    if (token === 'degRad') {
      sciAngleMode = (sciAngleMode === 'DEG') ? 'RAD' : 'DEG';
      event.target.innerText = sciAngleMode;
      return;
    }
    if (token === 'pH') {
      sciExpr += '-log10(';
    } else if (token === '10^(') {
      sciExpr += '10^(';
    } else {
      sciExpr += token;
    }
    sciUpdateDisplay();
  }

  function sciClear() {
    sciExpr = '';
    document.getElementById('sciCalcRes').innerText = '0';
    sciUpdateDisplay();
  }

  function sciBackspace() {
    sciExpr = sciExpr.slice(0, -1);
    sciUpdateDisplay();
  }

  function sciEvaluate() {
    if (!sciExpr.trim()) return;
    try {
      let parsed = sciExpr;

      // Handle custom math tokens
      parsed = parsed.replace(/PI/g, 'Math.PI');
      parsed = parsed.replace(/\bE\b/g, 'Math.E');
      parsed = parsed.replace(/\blog10\(/g, 'Math.log10(');
      parsed = parsed.replace(/\blog\(/g, 'Math.log(');
      parsed = parsed.replace(/\bsqrt\(/g, 'Math.sqrt(');
      parsed = parsed.replace(/\^/g, '**');

      // Trigonometry with DEG/RAD awareness
      if (sciAngleMode === 'DEG') {
        parsed = parsed.replace(/\bsin\(([^)]+)\)/g, 'Math.sin(($1) * Math.PI / 180)');
        parsed = parsed.replace(/\bcos\(([^)]+)\)/g, 'Math.cos(($1) * Math.PI / 180)');
        parsed = parsed.replace(/\btan\(([^)]+)\)/g, 'Math.tan(($1) * Math.PI / 180)');
      } else {
        parsed = parsed.replace(/\bsin\(/g, 'Math.sin(');
        parsed = parsed.replace(/\bcos\(/g, 'Math.cos(');
        parsed = parsed.replace(/\btan\(/g, 'Math.tan(');
      }

      // Safe evaluation using Function
      const evaluated = Function('"use strict"; return (' + parsed + ')')();
      
      let outStr = "";
      if (Number.isInteger(evaluated)) {
        outStr = evaluated.toString();
      } else if (Math.abs(evaluated) < 1e-4 || Math.abs(evaluated) > 1e6) {
        outStr = evaluated.toExponential(4);
      } else {
        outStr = Number(evaluated.toFixed(6)).toString();
      }

      document.getElementById('sciCalcRes').innerText = outStr;
    } catch (e) {
      document.getElementById('sciCalcRes').innerText = 'Error';
    }
  }
