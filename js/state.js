/* js/state.js - Shared application state (global variables) and configuration. */

/* app.js - application logic */
 const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzkaI7_sznvCCu7bOIsZb2ZiXZ68pKxNGTX3QN71CA6_htPSX2bi7HgMWoJiJB_0nBX/exec";

  let flaskInputMode = 'normality';
  let buretteInputMode = 'normality';
  let simVol = 0.0;
  let dispensedSinceRefill = 0.0;
  let gameSecretNormality = 0.1;
  let isTitrationValid = false;
  let floaterTimeout;
  let realityFloaterTimeouts = {};
  let pendingActionType = null;
  let globalSelectedIndicator = 'auto'; // Tracks user indicator override
  let savedIndicatorChoice = null;   // indicator saved in the previous session (applied once the list is built)
  let indicatorFamilyShown = null;   // which indicator family the dropdown currently lists
