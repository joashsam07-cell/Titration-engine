/* js/session.js - Saving / restoring the user's inputs between visits. */

  /* LOCAL STORAGE PERSISTENCY ENGINE */
  function saveAppSession() {
    const state = {
      flaskInputMode: flaskInputMode,
      buretteInputMode: buretteInputMode,
      inputs: {},
      radios: {},
      table: []
    };
    
    document.querySelectorAll('input[id]:not([id^="precip"]), select[id]:not([id^="precip"])').forEach(el => {
      state.inputs[el.id] = el.value;
    });
    
    document.querySelectorAll('input[type="radio"]:checked').forEach(el => {
      state.radios[el.name] = el.value;
    });
    
    document.querySelectorAll('#readingTable tbody tr').forEach(tr => {
      const i = tr.querySelector('.b-init'), f = tr.querySelector('.b-final');
      if (!i || !f) return;                       // not an input row (e.g. a display copy)
      state.table.push({ init: i.value, fin: f.value });
    });
    
    localStorage.setItem('titrationEngineSession', JSON.stringify(state));
  }

  function restoreAppSession() {
    const stateStr = localStorage.getItem('titrationEngineSession');
    if (!stateStr) return;
    
    try {
      const state = JSON.parse(stateStr);
      
      if(state.flaskInputMode) setFlaskInputMode(state.flaskInputMode);
      if(state.buretteInputMode) setBuretteInputMode(state.buretteInputMode);

      if(state.inputs) {
        Object.keys(state.inputs).forEach(id => {
          const el = document.getElementById(id);
          if (id === 'customIndicator') savedIndicatorChoice = state.inputs[id];
          if (el && !id.startsWith('precip')) el.value = state.inputs[id];
        });
      }

      if(state.radios) {
        Object.keys(state.radios).forEach(name => {
          const el = document.querySelector(`input[name="${name}"][value="${state.radios[name]}"]`);
          if (el) el.checked = true;
        });
      }

      if(state.table && state.table.length > 0) {
        const tbody = document.querySelector('#readingTable tbody');
        tbody.innerHTML = '';
        state.table.forEach((r, i) => {
          const tr = document.createElement('tr');
          const diff = (r.init !== "" && r.fin !== "") ? Math.max(0, parseFloat(r.fin) - parseFloat(r.init)).toFixed(2) : "0.00";
          tr.innerHTML = `
            <td class="row-num">${i + 1}</td>
            <td><input type="number" class="b-init" value="${r.init}" step="0.05" oninput="updateTiter(this); saveAppSession();"></td>
            <td><input type="number" class="b-final" value="${r.fin}" step="0.05" oninput="updateTiter(this); saveAppSession();"></td>
            <td class="titer-val">${diff}</td>
            <td><button class="btn-delete" onclick="deleteRow(this)">❌</button></td>
          `;
          tbody.appendChild(tr);
        });
      }
    } catch(e) {
      console.warn("Local storage restore failed, continuing with fresh state.", e);
    }
  }

  document.addEventListener('input', (e) => {
      if ((e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') && !e.target.id.startsWith('precip') && !e.target.id.startsWith('zoom')) saveAppSession();
  });
  document.addEventListener('change', (e) => {
      if ((e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') && !e.target.id.startsWith('precip') && !e.target.id.startsWith('zoom')) saveAppSession();
  });
