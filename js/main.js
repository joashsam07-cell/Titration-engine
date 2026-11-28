/* js/main.js - Start-up (window.onload). */

  window.onload = function() {
    restoreAppSession();
    refreshCustomReagent('burette'); refreshCustomReagent('flask');
    updateBuretteInfo();
    updateFlaskInfo();
    validatePair();
    updateSimColors();
    
    if (isTitrationValid && document.getElementById('buretteChem').value) {
        drawTitrationCurveOnCanvas('titrationChart', 'graphInfo');
    }
    showQuickTourFloater('titration'); 
  };
