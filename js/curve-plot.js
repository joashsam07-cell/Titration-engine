/* js/curve-plot.js - Canvas drawing of the titration curve and derivative plots. */

  function drawTitrationCurveOnCanvas(canvasId, infoId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const width = canvas.width;
    const height = canvas.height;
    
    const bKey = document.getElementById('buretteChem').value;
    const fKey = document.getElementById('flaskChem').value;
    if(!bKey || !fKey || !isTitrationValid) {
        const info = document.getElementById(infoId);
        if (info) info.innerHTML = "⚠️ Please select a valid titrant and sample first.";
        return;
    }

    const theoreticalVeq = getTheoreticalVeq();
    if (theoreticalVeq === null) return;
    
    const titerData = getCalculatedTiter();
    const manualVeq = titerData ? titerData.value : theoreticalVeq; 
    
    const V1 = parseFloat(document.getElementById('pipettedVol').value) || 10.0;
    const bData = buretteDb[bKey];
    const fData = flaskDb[fKey];
    
    const N2 = (buretteInputMode === 'molarity') 
      ? (parseFloat(document.getElementById('buretteMolarity').value) || 0.1) * (bData.mw / bData.eq) 
      : (parseFloat(document.getElementById('buretteNormality').value) || 0.1);

    const theoN1 = (theoreticalVeq * N2) / V1;
    const expN1 = (manualVeq * N2) / V1;

    let plotMode = 'both';
    if (canvasId === 'reportCanvas') {
        const plotModeRadio = document.querySelector('input[name="plotMode"]:checked');
        if (plotModeRadio) plotMode = plotModeRadio.value;
    }

    // Determine Derivative Mode
    let derivMode = 'none';
    let inputName = (canvasId === 'titrationChart') ? 'sideGraphDeriv' : 'graphDerivative';
    const derivRadio = document.querySelector(`input[name="${inputName}"]:checked`);
    if(derivRadio) derivMode = derivRadio.value;
    
    let zX = 1, zY = 1;
    if (canvasId === 'reportCanvas') {
        zX = parseFloat(document.getElementById('zoomX_report')?.value) || 1;
        zY = parseFloat(document.getElementById('zoomY_report')?.value) || 1;
    } else if (canvasId === 'titrationChart') {
        zX = parseFloat(document.getElementById('zoomX_side')?.value) || 1;
        zY = parseFloat(document.getElementById('zoomY_side')?.value) || 1;
    }

    const isBaseTitrant = bData.acidBaseType === 'SB' || bData.acidBaseType === 'WB';
    let isRedox = bData.type.includes("Redox") || bData.type.includes("Oxidizing") || bData.type.includes("Cerimetric") || bData.type.includes("Iodimetric");
    let isComplex = bData.type.includes("Complexometric");
    let isAcidBase = (bData.acidBaseType && fData.acidBaseType);

    // FIX 2: Dynamic Y-Axis limits for Zooming and proper Derivative scaling
    let minY = isRedox ? -0.6 : 0.0;
    let maxY = isRedox ? 1.6 : (isComplex ? 18.0 : 14.0);

    if (derivMode === 'first') {
        minY = 0; maxY = 1; // 1st derivative is absolute (always positive)
    } else if (derivMode === 'second') {
        minY = -1; maxY = 1; // 2nd derivative crosses zero
    } else if (zY > 1) {
        // Standard Curve Y-Zoom: Center around the equivalence point
        let center_Y = getGlobalSimpH(theoreticalVeq, theoreticalVeq, theoN1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant);
        let range = (maxY - minY) / zY;
        minY = Math.max(isRedox ? -0.6 : 0, center_Y - (range / 2));
        maxY = minY + range;
    }
    
    const baseMaxVol = Math.max(Math.max(theoreticalVeq, manualVeq) * 1.8, 25.0); 
    const windowVol = baseMaxVol / zX;
    
    let startV = Math.max(0, theoreticalVeq - windowVol / 2);
    let endV = startV + windowVol;
    if (endV > baseMaxVol && zX > 1) {
        endV = baseMaxVol;
        startV = Math.max(0, endV - windowVol);
    }

    const paddingLeft = 35;
    const paddingRight = 15;
    const paddingTop = 15;
    const paddingBottom = 30;

    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;

    const mapX = (v) => paddingLeft + ((v - startV) / windowVol) * plotWidth;
    const mapY = (val) => paddingTop + plotHeight - ((val - minY) / (maxY - minY)) * plotHeight;

    ctx.lineWidth = 1;
    ctx.strokeStyle = '#e2e8f0';
    ctx.fillStyle = '#64748b';
    ctx.font = '9px Segoe UI, sans-serif';

    const xStep = windowVol <= 15 ? 2 : (windowVol <= 30 ? 5 : 10);
    let firstTick = Math.ceil(startV / xStep) * xStep;
    for (let v = firstTick; v <= endV; v += xStep) {
      const x = mapX(v);
      if (x >= paddingLeft && x <= paddingLeft + plotWidth) {
          ctx.beginPath(); ctx.moveTo(x, paddingTop); ctx.lineTo(x, paddingTop + plotHeight); ctx.stroke();
          ctx.textAlign = 'center'; ctx.fillText(v.toFixed(0), x, paddingTop + plotHeight + 12);
      }
    }

    const yStep = isRedox ? 0.2 : (derivMode !== 'none' ? 0.5 : ((maxY - minY) / 7));
    for (let p = minY; p <= maxY + 0.01; p += yStep) {
      const y = mapY(p);
      if (y >= paddingTop && y <= paddingTop + plotHeight) {
          ctx.beginPath(); ctx.moveTo(paddingLeft, y); ctx.lineTo(paddingLeft + plotWidth, y); ctx.stroke();
          ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; 
          ctx.fillText(p.toFixed(isRedox ? 1 : (derivMode !== 'none' ? 1 : 1)), paddingLeft - 5, y);
      }
    }

    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.rect(paddingLeft, paddingTop, plotWidth, plotHeight); ctx.stroke();

    ctx.fillStyle = '#1e3a8a'; ctx.font = 'bold 9px Segoe UI, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('Titrant Volume V₂ (mL)', paddingLeft + plotWidth / 2, height - 3);

    ctx.save(); ctx.translate(10, paddingTop + plotHeight / 2); ctx.rotate(-Math.PI / 2);
    let yLabel = isAcidBase ? 'pH' : (isRedox ? 'Potential (E) in V' : 'pM (Metal Ion)');
    if (derivMode === 'first') yLabel = '|1st Deriv| |dY/dV|';
    if (derivMode === 'second') yLabel = '2nd Deriv (d²Y/dV²)';
    ctx.fillText(yLabel, 0, 0); ctx.restore();

    function drawSpecificCurve(eqVol, currentN1, colorMain) {
        let current_eq_Y = getGlobalSimpH(eqVol, eqVol, currentN1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant);

        let isPoly = false;
        let polyVeq1, polyVeq2, polyVeq3;
        if (fKey === 'na2co3') { isPoly = true; polyVeq1 = eqVol / 2; polyVeq2 = eqVol; } 
        else if (fKey === 'h3po4') { isPoly = true; polyVeq1 = eqVol / 2; polyVeq2 = eqVol; } 

        function getYForVolume(v) {
            return getGlobalSimpH(v, eqVol, currentN1, N2, V1, bKey, fKey, bData, fData, isAcidBase, isRedox, isComplex, isBaseTitrant);
        }

        // FIX 1 & 3: Smooth Array Generation & Anomaly Spike Removal
        // Inject exact equivalence points to prevent array resolution gaps from creating vertical lines
        let pts = 600;
        let curveData = [];
        for (let i = 0; i <= pts; i++) {
          let v = (i / pts) * baseMaxVol;
          curveData.push({v: v, y: getYForVolume(v)});
        }
        curveData.push({v: eqVol, y: current_eq_Y});
        if(isPoly) {
            if(polyVeq1) curveData.push({v: polyVeq1, y: getYForVolume(polyVeq1)});
            if(polyVeq2) curveData.push({v: polyVeq2, y: getYForVolume(polyVeq2)});
            if(polyVeq3) curveData.push({v: polyVeq3, y: getYForVolume(polyVeq3)});
        }
        curveData.sort((a, b) => a.v - b.v);

       // Numerically compute derivatives
        let renderData = [];
        if (derivMode === 'none') {
            renderData = curveData;
        } else {
            let dyData = [];
            for (let i = 1; i < curveData.length - 1; i++) {
                let dv = curveData[i+1].v - curveData[i-1].v;
                if (dv === 0) continue;
                let dy = (curveData[i+1].y - curveData[i-1].y) / dv;
                dyData.push({v: curveData[i].v, y: dy});
            }
            
            if (derivMode === 'first') {
                // Fix: Plot Math.abs(dy) so acid-base downwards spikes project upwards correctly
                let maxDy = Math.max(...dyData.map(d => Math.abs(d.y)));
                if (maxDy === 0) maxDy = 1;
                renderData = dyData.map(d => ({ v: d.v, y: (Math.abs(d.y) / maxDy) * zY }));
            } else if (derivMode === 'second') {
                let d2yData = [];
                for (let i = 1; i < dyData.length - 1; i++) {
                    let dv = dyData[i+1].v - dyData[i-1].v;
                    if (dv === 0) continue;
                    let d2y = (dyData[i+1].y - dyData[i-1].y) / dv;
                    d2yData.push({v: dyData[i].v, y: d2y});
                }
                let maxD2y = Math.max(...d2yData.map(d => Math.abs(d.y)));
                if (maxD2y === 0) maxD2y = 1;
                renderData = d2yData.map(d => ({ v: d.v, y: (d.y / maxD2y) * zY }));
                renderData.unshift({v: 0, y: 0}); 
                renderData.push({v: baseMaxVol, y: 0});
            }
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(paddingLeft, paddingTop, plotWidth, plotHeight);
        ctx.clip();

        // Render Loop
        ctx.strokeStyle = colorMain;
        ctx.lineWidth = (derivMode === 'none') ? 2 : 1.5;
        ctx.beginPath();
        
        let hasMoved = false;
        for (let i = 0; i < renderData.length; i++) {
          const px = mapX(renderData[i].v);
          const py = mapY(renderData[i].y);
          if (px >= paddingLeft && px <= paddingLeft + plotWidth) {
              if (!hasMoved) { ctx.moveTo(px, py); hasMoved = true; }
              else { ctx.lineTo(px, py); }
          }
        }
        ctx.stroke();
        ctx.restore();

        // Markers & Guidelines at Equivalence points
        const eqX = mapX(eqVol);
        const eqY = mapY(derivMode === 'none' ? current_eq_Y : (derivMode === 'first' ? 1 : 0)); 
        
        if (eqX >= paddingLeft && eqX <= paddingLeft + plotWidth) {
            ctx.strokeStyle = colorMain; 
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 4]); 
            
            if(isPoly && derivMode === 'none') {
                 [polyVeq1, polyVeq2, polyVeq3].forEach(pV => {
                     if(pV && pV <= baseMaxVol) {
                         let px = mapX(pV);
                         let py = mapY(getYForVolume(pV));
                         if (px >= paddingLeft && px <= paddingLeft + plotWidth) {
                             ctx.beginPath();
                             ctx.moveTo(px, py); ctx.lineTo(px, paddingTop + plotHeight); ctx.stroke();
                             ctx.fillStyle = colorMain;
                             ctx.beginPath(); ctx.arc(px, py, 3, 0, 2 * Math.PI); ctx.fill();
                         }
                     }
                 });
            } else {
                 ctx.beginPath();
                 ctx.moveTo(eqX, eqY); ctx.lineTo(eqX, paddingTop + plotHeight); ctx.stroke();
                 if (derivMode === 'none') {
                     ctx.beginPath(); ctx.moveTo(paddingLeft, eqY); ctx.lineTo(eqX, eqY); ctx.stroke(); 
                 }
                 ctx.fillStyle = colorMain;
                 ctx.beginPath(); ctx.arc(eqX, eqY, 4, 0, 2 * Math.PI); ctx.fill();
                 ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
            }
            ctx.setLineDash([]); 
        }

        return current_eq_Y;
    }

    let theoY = 7.0;
    let expY = 7.0;

    if (plotMode === 'both' || plotMode === 'theoretical') {
        theoY = drawSpecificCurve(theoreticalVeq, theoN1, '#059669'); // Green
    }
    
    if (plotMode === 'both' || plotMode === 'experimental') {
        if (plotMode === 'experimental' || Math.abs(theoreticalVeq - manualVeq) > 0.02) {
            expY = drawSpecificCurve(manualVeq, expN1, '#dc2626'); // Red
        } else {
            expY = theoY; 
        }
    }

    const infoContainer = document.getElementById(infoId);
    if (infoContainer) {
      let yType = isAcidBase ? 'pH' : (isRedox ? 'Potential (E)' : 'pM');
      let yUnit = isAcidBase ? '' : (isRedox ? ' V' : '');
      
      let infoHTML = '';
      if (derivMode !== 'none') {
          infoHTML += `📈 <strong>Advanced Plot Active:</strong> Displaying normalized analytical ${derivMode} derivative to visually isolate equivalence inflection zones.<br>`;
      } else {
          if (plotMode === 'both' || plotMode === 'theoretical') {
            infoHTML += `🟢 <strong>Theoretical Ideal Curve:</strong> Eq Pt at <span style="color: #059669; font-weight: bold;">${theoreticalVeq.toFixed(2)} mL</span> (${yType} <span style="color: #059669; font-weight: bold;">${theoY.toFixed(2)}${yUnit}</span>)<br>`;
          }
          if (plotMode === 'both' || plotMode === 'experimental') {
            infoHTML += `🔴 <strong>Observed Experimental Curve:</strong> Eq Pt at <span style="color: #dc2626; font-weight: bold;">${manualVeq.toFixed(2)} mL</span> (${yType} <span style="color: #dc2626; font-weight: bold;">${expY.toFixed(2)}${yUnit}</span>)<br>`;
          }
          if (plotMode === 'both') {
            infoHTML += `⚠️ <strong>Absolute Method Error Margin:</strong> <span style="color: #7c2d12; font-weight: bold;">${Math.abs(theoreticalVeq - manualVeq).toFixed(2)} mL</span>`;
          }
      }
      infoContainer.innerHTML = infoHTML;
    }
  }
