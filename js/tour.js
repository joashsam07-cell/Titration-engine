/* js/tour.js - Guided quick tour. */

  const titrationTourSteps = [
    { sel: '.header-box', title: 'Welcome to the Engine! ✨', text: 'This Quick Tour will guide you through the process of simulating and calculating a full titration experiment without leaving this page.' },
    { sel: '#tour-target-burette', title: 'Step 1: The Burette', text: 'Start by selecting your Titrant (the solution in the burette). You can set its concentration exactness by switching between standard input modes.' },
    { sel: '#tour-target-flask', title: 'Step 2: The Conical Flask', text: 'Select your sample chemical. Try checking out the "Digital Titration Practice" mode to test your estimation skills with random unknown concentrations!' },
    { sel: '#simContainer', title: 'Step 3: Virtual Simulator', text: 'Watch chemistry happen in real-time. Use the controls to drop titrant visually until you witness the equivalence point color change indicator.' },
    { sel: '#toggleTableBtn', title: 'Step 4: Record Readings', text: 'Open the table to feed your initial and final burette readings (V2). You can add trial rows and select Concordant or Mean calculation methods.' },
    { sel: '#tour-target-calculate', title: 'Step 5: Get Results', text: 'Click any of these to crunch the numbers. The app will generate precise analytics, dynamic curve graphs, and a shareable PDF summary report below.' }
  ];

  const reagentTourSteps = [
    { sel: '#reagentMakerCard h2', title: 'Reagent Preparation Calculator ⚖️', text: 'This tool helps you calculate exactly how to prepare standard solutions.' },
    { sel: '#prepChem', title: 'Step 1: Select Chemical', text: 'Choose the chemical you want to prepare from the standard list.' },
    { sel: 'input[name="reagentSourceType"]', title: 'Step 2: Source Type', text: 'Select whether you are starting from a solid powder, liquid stock, or preparing a percentage solution.' },
    { sel: '#reagentSolidMode', title: 'Step 3: Target Concentration', text: 'Set your desired concentration (Normality or Molarity) and the final volume.' },
    { sel: 'button[onclick="calculatePreparation()"]', title: 'Step 4: Calculate Recipe', text: 'Click here to generate step-by-step instructions and required mass/volume to prepare your reagent.' }
  ];

  
  let activeTourSteps = titrationTourSteps;
  let currentStep = -1;
  let highlightedElement = null;

  function startTour() {
    if (document.getElementById('titrationApp').style.display !== 'none') {
        activeTourSteps = titrationTourSteps;
    } else {
        activeTourSteps = reagentTourSteps;
    }

    currentStep = 0;
    document.body.classList.add('tour-active');
    document.getElementById('tourOverlay').style.display = 'block';
    document.getElementById('tourTooltip').style.display = 'block';
    
    const floater = document.getElementById('tourFloater');
    if(floater) {
        clearTimeout(floaterTimeout);
        floater.style.display = 'none';
    }

    setTimeout(() => {
      document.getElementById('tourOverlay').style.opacity = '1';
      document.getElementById('tourTooltip').style.opacity = '1';
      showTourStep();
    }, 10);
  }

  function showTourStep() {
    if (highlightedElement) {
      highlightedElement.classList.remove('tour-highlight');
    }
    
    if (currentStep >= activeTourSteps.length) {
      endTour();
      return;
    }

    const step = activeTourSteps[currentStep];
    const el = document.querySelector(step.sel);
    
    if (el) {
      highlightedElement = el;
      highlightedElement.classList.add('tour-highlight');
      highlightedElement.scrollIntoView({ behavior: 'instant', block: 'center' });
      
      document.getElementById('tourTitle').innerText = step.title;
      document.getElementById('tourText').innerText = step.text;
      document.getElementById('tourNextBtn').innerText = (currentStep === activeTourSteps.length - 1) ? 'Finish ✓' : 'Next ➔';
      
      const rect = highlightedElement.getBoundingClientRect();
      const tooltip = document.getElementById('tourTooltip');
      
      let top = rect.bottom + 15;
      let left = rect.left;
      
      if (top + tooltip.offsetHeight > window.innerHeight) {
          let topAbove = rect.top - tooltip.offsetHeight - 15;
          if (topAbove > 15) {
              top = topAbove;
          } else {
              top = Math.max(15, window.innerHeight - tooltip.offsetHeight - 15);
          }
      }
      
      if (top < 15) {
          top = 15;
      }

      if (left + tooltip.offsetWidth > window.innerWidth) {
          left = window.innerWidth - tooltip.offsetWidth - 20;
      }
      
      tooltip.style.top = top + 'px';
      tooltip.style.left = Math.max(10, left) + 'px';
    } else {
        nextTourStep(); 
    }
  }

  function nextTourStep() {
    currentStep++;
    showTourStep();
  }

  function endTour() {
    if (highlightedElement) highlightedElement.classList.remove('tour-highlight');
    document.body.classList.remove('tour-active');
    document.getElementById('tourOverlay').style.opacity = '0';
    document.getElementById('tourTooltip').style.opacity = '0';
    setTimeout(() => {
      document.getElementById('tourOverlay').style.display = 'none';
      document.getElementById('tourTooltip').style.display = 'none';
    }, 300);
    currentStep = -1;
  }
