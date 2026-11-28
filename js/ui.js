/* js/ui.js - General UI: floaters, tab switching, info cards, sidebar, click-outside handling. */

  document.addEventListener('click', function(e) {
    if (!e.target.closest('.bulb-btn') && !e.target.closest('.chem-info-card')) {
      document.querySelectorAll('.chem-info-card').forEach(c => {
        c.style.display = 'none';
      });
    }
  });

  function showRealityFloater(id) {
    const el = document.getElementById(id);
    if(el) {
        el.style.opacity = '1';
        clearTimeout(realityFloaterTimeouts[id]);
        realityFloaterTimeouts[id] = setTimeout(() => {
            el.style.opacity = '0';
        }, 3000);
    }
  }

  function showQuickTourFloater(mode) {
    const floater = document.getElementById('tourFloater');
    if(floater) {
      if (mode === 'titration') {
        floater.innerText = "Try the quick tour for titration engine";
      } else if (mode === 'reagent') {
        floater.innerText = "Try the quick tour for reagent maker";
      }
      
      floater.style.display = 'block';
      clearTimeout(floaterTimeout);
      floaterTimeout = setTimeout(() => {
        floater.style.display = 'none';
      }, 20000);
    }
  }

  function switchAppMode(mode) {
    document.getElementById('titrationApp').style.display = (mode === 'titration') ? 'block' : 'none';
    document.getElementById('reagentApp').style.display = (mode === 'reagent') ? 'block' : 'none';
    
    document.getElementById('tabTitration').classList.toggle('active', mode === 'titration');
    document.getElementById('tabReagent').classList.toggle('active', mode === 'reagent');
    
    showQuickTourFloater(mode);
  }

  function toggleInfo(cardId) {
    const card = document.getElementById(cardId);
    
    document.querySelectorAll('.chem-info-card').forEach(c => {
      if (c.id !== cardId) c.style.display = 'none';
    });

    const associatedSelectId = cardId === 'buretteInfoCard' ? 'buretteChem' : 'flaskChem';
    if(document.getElementById(associatedSelectId).value !== "") {
        card.style.display = (card.style.display === 'block') ? 'none' : 'block';
    }
  }

function toggleSidebar() {
    const sidebar = document.getElementById('labToolsSidebar');
    sidebar.classList.toggle('open');
  }
