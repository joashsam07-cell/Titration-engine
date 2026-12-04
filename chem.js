/* chem.js - chemical databases & configuration data (loaded before app.js) */

const indicatorLibrary = {
    /* ---- Acid-base (colour follows pH) ---- */
    phenolphthalein: { family: 'acidbase', unit: 'pH', name: 'Phenolphthalein', range: [8.2, 10.0], colors: ['#e2e8f0', '#fbcfe8', '#f472b6'],
      label: 'Phenolphthalein (pH 8.2 - 10.0 | Colourless ➔ Pink)', text: 'Phenolphthalein (Colourless to Pink) [pH 8.2-10.0]' },
    methyl_orange: { family: 'acidbase', unit: 'pH', name: 'Methyl Orange', range: [3.1, 4.4], colors: ['#ef4444', '#f97316', '#facc15'],
      label: 'Methyl Orange (pH 3.1 - 4.4 | Red ➔ Yellow)', text: 'Methyl Orange (Red to Yellow) [pH 3.1-4.4]' },
    bromothymol_blue: { family: 'acidbase', unit: 'pH', name: 'Bromothymol Blue', range: [6.0, 7.6], colors: ['#facc15', '#22c55e', '#3b82f6'],
      label: 'Bromothymol Blue (pH 6.0 - 7.6 | Yellow ➔ Blue)', text: 'Bromothymol Blue (Yellow to Blue) [pH 6.0-7.6]' },
    methyl_red: { family: 'acidbase', unit: 'pH', name: 'Methyl Red', range: [4.4, 6.2], colors: ['#ef4444', '#f97316', '#facc15'],
      label: 'Methyl Red (pH 4.4 - 6.2 | Red ➔ Yellow)', text: 'Methyl Red (Red to Yellow) [pH 4.4-6.2]' },
    crystal_violet: { family: 'acidbase', unit: 'pH', name: 'Crystal Violet', range: [0.0, 2.0], colorRange: [0.5, 2.0], colors: ['#eab308', '#8b5cf6', '#6b21a8'],
      label: 'Crystal Violet (pH 0.0 - 2.0 | Yellow ➔ Violet)', text: 'Crystal Violet (Yellow to Violet) [pH 0.0-2.0]' },
    bromophenol_blue: { family: 'acidbase', unit: 'pH', name: 'Bromophenol Blue', range: [3.0, 4.6], colors: ['#facc15', '#4ade80', '#3b82f6'],
      label: 'Bromophenol Blue (pH 3.0 - 4.6 | Yellow ➔ Blue)', text: 'Bromophenol Blue (Yellow to Blue) [pH 3.0-4.6]' },
    bromocresol_green: { family: 'acidbase', unit: 'pH', name: 'Bromocresol Green', range: [3.8, 5.4], colors: ['#facc15', '#4ade80', '#3b82f6'],
      label: 'Bromocresol Green (pH 3.8 - 5.4 | Yellow ➔ Blue)', text: 'Bromocresol Green (Yellow to Blue) [pH 3.8-5.4]' },
    litmus: { family: 'acidbase', unit: 'pH', name: 'Litmus', range: [5.0, 8.0], colors: ['#ef4444', '#a855f7', '#3b82f6'],
      label: 'Litmus (pH 5.0 - 8.0 | Red ➔ Blue)', text: 'Litmus (Red to Blue) [pH 5.0-8.0]' },
    phenol_red: { family: 'acidbase', unit: 'pH', name: 'Phenol Red', range: [6.8, 8.4], colors: ['#facc15', '#fb923c', '#dc2626'],
      label: 'Phenol Red (pH 6.8 - 8.4 | Yellow ➔ Red)', text: 'Phenol Red (Yellow to Red) [pH 6.8-8.4]' },
    thymol_blue: { family: 'acidbase', unit: 'pH', name: 'Thymol Blue', range: [8.0, 9.6], colors: ['#facc15', '#84cc16', '#2563eb'],
      label: 'Thymol Blue, basic range (pH 8.0 - 9.6 | Yellow ➔ Blue)', text: 'Thymol Blue, second transition (Yellow to Blue) [pH 8.0-9.6]' },
    thymolphthalein: { family: 'acidbase', unit: 'pH', name: 'Thymolphthalein', range: [9.3, 10.5], colors: ['#e2e8f0', '#bfdbfe', '#2563eb'],
      label: 'Thymolphthalein (pH 9.3 - 10.5 | Colourless ➔ Blue)', text: 'Thymolphthalein (Colourless to Blue) [pH 9.3-10.5]' },
    alizarin_yellow_r: { family: 'acidbase', unit: 'pH', name: 'Alizarin Yellow R', range: [10.1, 12.0], colors: ['#facc15', '#f97316', '#dc2626'],
      label: 'Alizarin Yellow R (pH 10.1 - 12.0 | Yellow ➔ Red)', text: 'Alizarin Yellow R (Yellow to Red) [pH 10.1-12.0]' },

    /* ---- Redox (colour follows the electrode potential, in volts) ---- */
    ferroin: { family: 'redox', unit: 'V', name: 'Ferroin', match: ['ferroin'], range: [1.00, 1.12], colors: ['#dc2626', '#c4b5fd', '#93c5fd'],
      label: 'Ferroin (E° ≈ 1.06 V | Red ➔ Pale Blue)', text: 'Ferroin (Red to Pale Blue) [E° ≈ 1.06 V; transition 1.00-1.12 V]' },
    n_phenylanthranilic: { family: 'redox', unit: 'V', name: 'N-Phenylanthranilic Acid', range: [1.04, 1.12], colors: ['#e2e8f0', '#f9a8d4', '#be185d'],
      label: 'N-Phenylanthranilic Acid (E° ≈ 1.08 V | Colourless ➔ Purple-Red)', text: 'N-Phenylanthranilic Acid (Colourless to Purple-Red) [E° ≈ 1.08 V]' },
    diphenylamine_sulfonate: { family: 'redox', unit: 'V', name: 'Diphenylamine Sulphonate', range: [0.82, 0.88], colors: ['#e2e8f0', '#c084fc', '#a21caf'],
      label: 'Diphenylamine Sulphonate (E° ≈ 0.85 V | Colourless ➔ Red-Violet)', text: 'Diphenylamine Sulphonate (Colourless to Red-Violet) [E° ≈ 0.85 V]' },
    diphenylamine: { family: 'redox', unit: 'V', name: 'Diphenylamine', range: [0.73, 0.79], colors: ['#e2e8f0', '#a78bfa', '#6d28d9'],
      label: 'Diphenylamine (E° ≈ 0.76 V | Colourless ➔ Violet)', text: 'Diphenylamine (Colourless to Violet) [E° ≈ 0.76 V]' },
    methylene_blue_redox: { family: 'redox', unit: 'V', name: 'Methylene Blue', range: [0.50, 0.56], colors: ['#e2e8f0', '#93c5fd', '#2563eb'],
      label: 'Methylene Blue (E° ≈ 0.53 V | Colourless ➔ Blue)', text: 'Methylene Blue as redox indicator (Colourless to Blue) [E° ≈ 0.53 V]' },

    /* ---- Metallochromic (complexometry; colour follows pM; transition ranges are illustrative) ---- */
    ebt: { family: 'complex', unit: 'pM', name: 'Eriochrome Black T (EBT)', match: ['eriochrome black', 'mordant black', 'ebt'], range: [6.5, 8.0], colors: ['#9f1239', '#7e22ce', '#2563eb'],
      label: 'Eriochrome Black T (pH 10 | Wine-Red ➔ Blue)', text: 'Eriochrome Black T (Wine-Red to Blue) [pH 10 buffer; illustrative pM transition 6.5-8.0]' },
    calmagite: { family: 'complex', unit: 'pM', name: 'Calmagite', range: [7.0, 8.5], colors: ['#9f1239', '#7e22ce', '#2563eb'],
      label: 'Calmagite (pH 10 | Wine-Red ➔ Blue)', text: 'Calmagite (Wine-Red to Blue) [pH 10 buffer; illustrative pM transition 7.0-8.5]' },
    calcon: { family: 'complex', unit: 'pM', name: 'Calcon', range: [6.0, 7.5], colors: ['#9f1239', '#7e22ce', '#2563eb'],
      label: 'Calcon (pH 12-13, Ca²⁺ | Wine-Red ➔ Blue)', text: 'Calcon (Wine-Red to Blue) [pH 12-13; illustrative pM transition 6.0-7.5]' },
    murexide: { family: 'complex', unit: 'pM', name: 'Murexide', range: [4.0, 5.0], colors: ['#f472b6', '#a855f7', '#7c3aed'],
      label: 'Murexide (pH 11-12, Ca²⁺ | Pink ➔ Violet)', text: 'Murexide (Pink to Violet) [pH 11-12; illustrative pM transition 4.0-5.0]' },
    xylenol_orange: { family: 'complex', unit: 'pM', name: 'Xylenol Orange', range: [5.5, 7.0], colors: ['#be185d', '#f59e0b', '#fde047'],
      label: 'Xylenol Orange (pH 5-6 | Red-Violet ➔ Yellow)', text: 'Xylenol Orange (Red-Violet to Yellow) [pH 5-6; illustrative pM transition 5.5-7.0]' },
    pan: { family: 'complex', unit: 'pM', name: 'PAN', range: [5.0, 6.5], colors: ['#dc2626', '#f59e0b', '#facc15'],
      label: 'PAN (pH 4-6, Cu²⁺ | Red ➔ Yellow)', text: 'PAN (Red to Yellow) [pH 4-6; illustrative pM transition 5.0-6.5]' },

    /* ---- Iodometry / Iodimetry (colour follows the potential: iodine present at higher E) ---- */
    starch: { family: 'iodo', unit: 'V', name: 'Starch', match: ['starch'], range: [0.30, 0.34], colors: ['#e2e8f0', '#64748b', '#1e1b4b'],
      label: 'Starch (with iodine | Colourless ➔ Blue-Black)', text: 'Starch (Colourless to Blue-Black when iodine is present)' },
    iodine_self: { family: 'iodo', unit: 'V', name: 'Iodine (self-indicator)', range: [0.30, 0.36], colors: ['#e2e8f0', '#fde68a', '#b45309'],
      label: 'No indicator – iodine colour (Colourless ➔ Yellow-Brown)', text: 'Iodine acts as its own indicator (Colourless to Yellow-Brown); the end point is hard to see without starch' },

    /* ---- Non-aqueous (HClO4 in glacial acetic acid; apparent-pH scale of this model) ---- */
    crystal_violet_nonaq: { family: 'nonaq', unit: 'pH*', name: 'Crystal Violet (non-aqueous)', match: ['crystal violet'], range: [2.3, 3.2],
      stops: [[2.3, '#a3b818'], [3.2, '#14b8a6'], [4.2, '#3b82f6'], [Infinity, '#6b21a8']],
      label: 'Crystal Violet in glacial acetic acid (Violet ➔ Blue ➔ Blue-Green ➔ Yellow-Green)', text: 'Crystal Violet, 0.5 % in glacial acetic acid (Violet to Blue to Blue-Green to Yellow-Green); end point = blue-green' },
    oracet_blue_b: { family: 'nonaq', unit: 'pH*', name: 'Oracet Blue B', range: [2.4, 3.4], colors: ['#ec4899', '#a855f7', '#2563eb'],
      label: 'Oracet Blue B (Blue ➔ Pink)', text: 'Oracet Blue B in glacial acetic acid (Blue to Pink at the end point)' },
    naphtholbenzein: { family: 'nonaq', unit: 'pH*', name: 'Naphtholbenzein', range: [2.2, 3.2], colors: ['#d97706', '#a3b818', '#15803d'],
      label: 'Naphtholbenzein (Green ➔ Yellow-Orange)', text: 'Naphtholbenzein in glacial acetic acid (Green to Yellow-Orange at the end point)' },
    quinaldine_red: { family: 'nonaq', unit: 'pH*', name: 'Quinaldine Red', range: [1.9, 2.9], colors: ['#e2e8f0', '#f9a8d4', '#be185d'],
      label: 'Quinaldine Red (Magenta-Red ➔ Colourless)', text: 'Quinaldine Red in glacial acetic acid (Magenta-Red to Colourless at the end point)' }
  };


const buretteDb = {
    acetic: { name: "Acetic Acid (CH3COOH)", mw: 60.05, eq: 60.05, state: "Clear liquid solution", structure: "CH3-COOH", type: "Weak Acid Titrant", acidBaseType: "WA", pKa: 4.76, mp: "16.6 °C", bp: "117.9 °C", solubility: "Miscible in all proportions with H2O", color: "#93c5fd", indicator: "Phenolphthalein" },
    ammonia: { name: "Ammonia Solution (NH3)", mw: 17.03, eq: 17.03, state: "Aqueous alkaline solution", structure: "NH3 · H2O", type: "Weak Base Titrant", acidBaseType: "WB", pKb: 4.75, mp: "-77.7 °C", bp: "-33.3 °C (anhydrous NH3); ~36 °C (conc. solution)", solubility: "Miscible with H2O", color: "#60a5fa", indicator: "Methyl Orange / Mixed Indicator" },
    ceric: { name: "Ceric Ammonium Sulphate", mw: 632.55, eq: 632.55, state: "Yellow-orange solution", structure: "(NH4)4Ce(SO4)4 · 2H2O", type: "Cerimetric Titrant", acidBaseType: null, mp: "130 °C (decomposes)", bp: "Decomposes", solubility: "Soluble in dilute H2SO4 solutions", color: "#f59e0b", indicator: "Ferroin (Intense Red to Pale Blue)" },
    edta: { name: "Disodium EDTA", mw: 372.24, eq: 372.24, state: "Clear aqueous solution", structure: "Na2H2EDTA · 2H2O", type: "Complexometric Titrant", acidBaseType: null, mp: "252 °C (decomposes)", bp: "Decomposes", solubility: "108 g/L (at 20 °C in H2O)", color: "#e2e8f0", indicator: "Mordant Black II / EBT (Wine-Red to Clean Distinct Blue)" },
    custom: { name: "Custom Reagent", mw: 100, eq: 100, role: "acid", acidBaseType: "SA", type: "Custom Acid Titrant", state: "User-defined", structure: "User-defined", mp: "N/A", bp: "N/A", solubility: "User-defined", color: "#a78bfa", indicator: "Analyst-selected / auto" },
    hcl: { name: "Hydrochloric Acid (HCl)", mw: 36.46, eq: 36.46, state: "Clear fuming liquid solution", structure: "H+ Cl-", type: "Primary Acid Titrant", acidBaseType: "SA", mp: "-30 °C (37% soln)", bp: "108.5 °C (20.2% constant boiling azeotrope)", solubility: "Miscible in all proportions with H2O", color: "#93c5fd", indicator: "Methyl Orange (Yellow to Faint Reddish-Orange)" },
    hclo4: { name: "Perchloric Acid (HClO4)", mw: 100.46, eq: 100.46, state: "Clear liquid in Glacial Acetic Acid", structure: "H+ [ClO4]-", type: "Nonaqueous Titrant", acidBaseType: "SA", mp: "-18 °C (70% soln) / -112 °C (anhydrous)", bp: "203 °C (70% azeotrope) / 75 °C (anhydrous, decomposes)", solubility: "Miscible in H2O & glacial acetic acid", color: "#e2e8f0", indicator: "Crystal Violet (Violet to Yellowish-Green / Emerald Green)" },
    hno3: { name: "Nitric Acid (HNO3)", mw: 63.01, eq: 63.01, state: "Clear aqueous acid solution", structure: "H+ [NO3]-", type: "Acid Titrant", acidBaseType: "SA", mp: "-42 °C", bp: "83 °C", solubility: "Miscible in all proportions with H2O", color: "#93c5fd", indicator: "Methyl Orange or Phenolphthalein" },
    h2so4: { name: "Sulphuric Acid (H2SO4)", mw: 98.08, eq: 49.04, state: "Clear viscous liquid solution", structure: "2 H+ [SO4]2-", type: "Diprotic Acid Titrant", acidBaseType: "SA", mp: "10.31 °C", bp: "337 °C", solubility: "Miscible in all proportions with H2O", color: "#93c5fd", indicator: "Methyl Orange or Phenolphthalein" },
    i2: { name: "Iodine Solution (I2)", mw: 253.81, eq: 126.90, state: "Deep brown solution in KI", structure: "I3- (Triiodide complex)", type: "Iodimetric Titrant", acidBaseType: null, mp: "113.7 °C (pure I2)", bp: "184.3 °C (pure I2)", solubility: "0.33 g/L in pure H2O; highly soluble in aqueous KI", color: "#b45309", indicator: "Starch Mucilage (Colourless/Straw-Yellow to Dark Blue-Black)" },
    khp: { name: "Potassium Hydrogen Phthalate (KHP)", mw: 204.22, eq: 204.22, state: "Aqueous solution", structure: "C8H5KO4", type: "Acidic Standard Titrant", acidBaseType: "WA", pKa: 5.4, mp: "295 °C", bp: "Decomposes", solubility: "80 g/L in H2O", color: "#93c5fd", indicator: "Phenolphthalein" },
    kmno4: { name: "Potassium Permanganate (KMnO4)", mw: 158.03, eq: 31.61, state: "Dark purple solution", structure: "K+ [MnO4]-", type: "Oxidizing Titrant", acidBaseType: null, mp: "240 °C (decomposes)", bp: "Decomposes before boiling", solubility: "63.8 g/L (at 20 °C in H2O)", color: "#7e22ce", indicator: "Self-indicator (Colourless to Faint Pink Tint)" },
    oxalic: { name: "Oxalic Acid Dihydrate", mw: 126.07, eq: 63.03, state: "Aqueous solution", structure: "C2H2O4 · 2H2O", type: "Acidic Titrant", acidBaseType: "WA", pKa: 1.25, pKa2: 4.14, pKas: [1.25, 4.14], mp: "101.5 °C", bp: "157 °C", solubility: "90 g/L in H2O", color: "#93c5fd", indicator: "Phenolphthalein / KMnO4" },
    pyridine: { name: "Pyridine (C5H5N)", mw: 79.10, eq: 79.10, state: "Clear liquid", structure: "C5H5N", type: "Weak Base Titrant", acidBaseType: "WB", pKb: 8.75, mp: "-42 °C", bp: "115.2 °C", solubility: "Miscible with H2O", color: "#60a5fa", indicator: "Bromothymol Blue / Methyl Orange" },
    naoh: { name: "Sodium Hydroxide (NaOH)", mw: 40.00, eq: 40.00, state: "Solid pellets / Aqueous solution", structure: "Na+ OH-", type: "Primary Base Titrant", acidBaseType: "SB", mp: "318 °C", bp: "1388 °C", solubility: "1090 g/L (at 20 °C in H2O)", color: "#60a5fa", indicator: "Phenolphthalein (Colourless to Permanent Pale Pink)" },
    na2s2o3: { name: "Sodium Thiosulphate (Na2S2O3·5H2O)", mw: 248.18, eq: 248.18, state: "Clear aqueous solution", structure: "2 Na+ [S2O3]2- · 5H2O", type: "Redox Titrant", acidBaseType: null, mp: "48.3 °C", bp: "Decomposes at 100 °C", solubility: "701 g/L (at 20 °C in H2O)", color: "#cbd5e1", indicator: "Starch Mucilage (Dark Blue-Black to Completely Colourless)" }
  };

const flaskDb = {
    acetic: { name: "Acetic Acid", formula: "CH3COOH", mw: 60.05, eq: 60.05, state: "Clear liquid", structure: "CH3-COOH", acidBaseType: "WA", pKa: 4.76, mp: "16.6 °C", bp: "117.9 °C", solubility: "Miscible in all proportions with H2O", reaction: "CH3COOH + NaOH → CH3COONa + H2O", indicator: "Phenolphthalein (Colourless to Light Pink)" },
    ammonia: { name: "Ammonia Solution", formula: "NH3", mw: 17.03, eq: 17.03, state: "Aqueous solution", structure: "NH3 · H2O", acidBaseType: "WB", pKb: 4.75, mp: "-77.7 °C", bp: "-33.3 °C (anhydrous NH3); ~36 °C (conc. solution)", solubility: "Miscible with H2O", reaction: "NH3 + HCl → NH4Cl", indicator: "Methyl Orange / Mixed Indicator" },
    as2o3: { name: "Arsenic Trioxide", formula: "As2O3", mw: 197.84, eq: 49.46, state: "Fine powder (White)", structure: "As2O3 / H3AsO3 in solution", acidBaseType: null, mp: "312 °C", bp: "465 °C", solubility: "20 g/L (at 25 °C in H2O, soluble in NaHCO3/NaOH)", reaction: "As2O3 + 2 I2 + 2 H2O → As2O5 + 4 HI", indicator: "Starch Mucilage (Colourless/Straw-Yellow to Dark Blue-Black)" },
    aspirin: { name: "Acetylsalicylic Acid (Aspirin)", formula: "C9H8O4", mw: 180.16, eq: 180.16, state: "Crystalline powder", structure: "2-(CH3COO)-C6H4-COOH", acidBaseType: "WA", pKa: 3.5, mp: "135 °C", bp: "140 °C (decomposes)", solubility: "3.3 g/L (at 20 °C in H2O)", reaction: "C9H8O4 + NaOH → C9H7O4Na + H2O", indicator: "Phenolphthalein (Colourless to Pink Tint)" },
    benzoic: { name: "Benzoic Acid", formula: "C7H6O2", mw: 122.12, eq: 122.12, state: "Monoclinic crystalline flakes", structure: "C6H5-COOH", acidBaseType: "WA", pKa: 4.2, mp: "122.3 °C", bp: "249.2 °C", solubility: "2.9 g/L (at 20 °C) / 3.4 g/L (at 25 °C in H2O)", reaction: "C6H5COOH + NaOH → C6H5COONa + H2O", indicator: "Phenolphthalein (Colourless to Pink)" },
    boric: { name: "Boric Acid", formula: "H3BO3", mw: 61.83, eq: 61.83, state: "Crystalline powder", structure: "B(OH)3", acidBaseType: "WA", pKa: 9.24, mp: "170.9 °C", bp: "Decomposes above 170.9 °C to metaboric acid", solubility: "47.2 g/L (at 20 °C in H2O)", reaction: "H3BO3 + Glycerol + NaOH → Sodium Glyceroborate + H2O", indicator: "Phenolphthalein + Glycerol (Colourless to Distinct Pink)" },
    feso4: { name: "Ferrous Sulphate Heptahydrate", formula: "FeSO4·7H2O", mw: 278.01, eq: 278.01, state: "Blue-green crystals", structure: "[Fe]2+ [SO4]2- · 7H2O", acidBaseType: null, mp: "64 °C (loses hydration water)", bp: "Decomposes > 300 °C", solubility: "295 g/L (at 20 °C in H2O)", reaction: "10 FeSO4 + 2 KMnO4 + 8 H2SO4 → 5 Fe2(SO4)3 + 2 MnSO4 + K2SO4 + 8 H2O", indicator: "Self-indicator (Very Pale Green to Pink Flash) / Ferroin (Intense Red to Pale Blue)" },
    h2o2: { name: "Hydrogen Peroxide", formula: "H2O2", mw: 34.015, eq: 17.008, state: "Clear liquid", structure: "H-O-O-H", acidBaseType: null, mp: "-0.43 °C", bp: "150.2 °C", solubility: "Miscible in all proportions with H2O", reaction: "5 H2O2 + 2 KMnO4 + 3 H2SO4 → 2 MnSO4 + K2SO4 + 5 O2 + 8 H2O", indicator: "Self-indicator in H2SO4 (Colourless to Persistent Pale Pink)" },
    h3po4: { name: "Phosphoric Acid", formula: "H3PO4", mw: 97.99, eq: 48.995, state: "Clear viscous liquid", structure: "PO(OH)3", acidBaseType: "WA", pKa: 2.15, pKa2: 7.20, pKas: [2.15, 7.20, 12.35], mp: "42.3 °C", bp: "158 °C", solubility: "Miscible", reaction: "H3PO4 + 2 NaOH → Na2HPO4 + 2 H2O", indicator: "Methyl Orange / Phenolphthalein" },
    hcl: { name: "Hydrochloric Acid", formula: "HCl", mw: 36.46, eq: 36.46, state: "Aqueous solution", structure: "H+ Cl-", acidBaseType: "SA", mp: "-30 °C", bp: "108.5 °C", solubility: "Miscible in H2O", reaction: "HCl + NaOH → NaCl + H2O", indicator: "Phenolphthalein / Methyl Orange" },
    h2so4_flask: { name: "Sulphuric Acid", formula: "H2SO4", mw: 98.08, eq: 49.04, state: "Clear viscous liquid", structure: "2 H+ [SO4]2-", acidBaseType: "SA", pKa2: 1.99, mp: "10.31 °C", bp: "337 °C", solubility: "Miscible", reaction: "H2SO4 + 2 NaOH → Na2SO4 + 2 H2O", indicator: "Phenolphthalein" },
    i2_flask: { name: "Iodine Solution", formula: "I2", mw: 253.81, eq: 126.90, state: "Deep brown solution in KI", structure: "I3- (Triiodide complex)", acidBaseType: null, mp: "113.7 °C (pure I2)", bp: "184.3 °C (pure I2)", solubility: "Highly soluble in aqueous KI solution", reaction: "I2 + 2 Na2S2O3 → 2 NaI + Na2S4O6", indicator: "Starch Mucilage (Dark Blue-Black to Completely Colourless)" },
    kbro3: { name: "Potassium Bromate", formula: "KBrO3", mw: 167.00, eq: 27.83, state: "Crystalline powder (White)", structure: "K+ [BrO3]-  (6 e- oxidant)", acidBaseType: null, mp: "350 °C (decomposes ~370 °C)", bp: "Decomposes", solubility: "69 g/L (at 20 °C in H2O)", reaction: "KBrO3 + 6 KI + 6 HCl → 3 I2 + KBr + 6 KCl + 3 H2O ; I2 + 2 Na2S2O3 → 2 NaI + Na2S4O6", indicator: "Starch Mucilage, added near endpoint (Dark Blue-Black to Colourless)" },
    na2s2o3: { name: "Sodium Thiosulphate (Na2S2O3·5H2O)", formula: "Na2S2O3·5H2O", mw: 248.18, eq: 248.18, state: "Crystalline solid (Colourless)", structure: "2 Na+ [S2O3]2- · 5H2O", acidBaseType: null, mp: "48.3 °C", bp: "Decomposes at 100 °C", solubility: "701 g/L (at 20 °C in H2O)", reaction: "2 Na2S2O3 + I2 → Na2S4O6 + 2 NaI", indicator: "Starch Mucilage (Colourless to Dark Blue-Black)" },
    custom: { name: "Custom Reagent", formula: "User-defined", mw: 100, eq: 100, role: "acid", acidBaseType: "SA", state: "User-defined", structure: "User-defined", mp: "N/A", bp: "N/A", solubility: "User-defined", reaction: "User-defined stoichiometry (n-factor = 1)", indicator: "Analyst-selected / auto" },
    khp: { name: "Potassium Hydrogen Phthalate (KHP)", formula: "C8H5KO4", mw: 204.22, eq: 204.22, state: "Crystalline powder (White)", structure: "C6H4(COOK)(COOH)", acidBaseType: "WA", pKa: 5.4, mp: "295 °C (decomposes)", bp: "Decomposes", solubility: "80 g/L (at 20 °C in H2O)", reaction: "C8H5KO4 + NaOH → C8H4KNaO4 + H2O", indicator: "Phenolphthalein (Colourless to Light Pink)" },
    na2co3: { name: "Sodium Carbonate", formula: "Na2CO3", mw: 105.99, eq: 52.99, state: "Fine powder (White)", structure: "Na+ [O-C(=O)-O]- Na+", acidBaseType: "WB", pKb: 3.65, pKb2: 7.67, pKas: [6.35, 10.33], baseSpecies: true, mp: "851 °C", bp: "1600 °C (decomposes)", solubility: "215 g/L (at 20 °C in H2O)", reaction: "Na2CO3 + 2 HCl → 2 NaCl + CO2 + H2O", indicator: "Methyl Orange (Yellow to Faint Reddish-Orange)" },
    na_benzoate: { name: "Sodium Benzoate", formula: "C7H5NaO2", mw: 144.11, eq: 144.11, state: "Crystalline powder", structure: "C6H5-COO- Na+", acidBaseType: "WB", pKb: 9.8, mp: "> 300 °C", bp: "410 °C", solubility: "629 g/L (at 20 °C in H2O)", reaction: "C6H5COONa + HClO4 → C6H5COOH + NaClO4", indicator: "Methyl Orange in Ether-Water Biphasic System (Yellow to Orange-Pink) / Crystal Violet (Violet to Yellowish-Green)" },
    nahco3: { name: "Sodium Bicarbonate", formula: "NaHCO3", mw: 84.01, eq: 84.01, state: "Crystalline powder", structure: "Na+ [HO-C(=O)-O]-", acidBaseType: "WB", pKb: 7.63, mp: "50 °C (decomposes)", bp: "Decomposes", solubility: "96 g/L (at 20 °C in H2O)", reaction: "NaHCO3 + HCl → NaCl + CO2 + H2O", indicator: "Methyl Orange (Yellow to Pinkish-Orange)" },
    naoh_flask: { name: "Sodium Hydroxide Solution", formula: "NaOH", mw: 40.00, eq: 40.00, state: "Aqueous solution", structure: "Na+ OH-", acidBaseType: "SB", mp: "318 °C", bp: "1388 °C", solubility: "1090 g/L", reaction: "NaOH + HCl → NaCl + H2O", indicator: "Phenolphthalein (Pink to Colourless) / Methyl Red (Yellow to Red)" },
    nh4cl: { name: "Ammonium Chloride", formula: "NH4Cl", mw: 53.49, eq: 53.49, state: "Crystalline solid", structure: "[NH4]+ Cl-", acidBaseType: "WA", pKa: 9.25, mp: "338 °C (sublimes)", bp: "520 °C", solubility: "372 g/L (at 20 °C in H2O)", reaction: "4 NH4Cl + 6 HCHO → (CH2)6N4 + 4 HCl + 6 H2O ; HCl + NaOH → NaCl + H2O", indicator: "Phenolphthalein - Formol Titration (Colourless to Pale Pink)" },
    oxalic: { name: "Oxalic Acid Dihydrate", formula: "C2H2O4·2H2O", mw: 126.07, eq: 63.03, state: "Crystalline solid (White)", structure: "HOOC-COOH · 2H2O", acidBaseType: "WA", pKa: 1.25, pKa2: 4.14, pKas: [1.25, 4.14], mp: "101.5 °C", bp: "157 °C (sublimes)", solubility: "90 – 100 g/L (at 20 °C in H2O)", reaction: "C2H2O4 + 2 NaOH → Na2C2O4 + 2 H2O", indicator: "Phenolphthalein (Colourless to Permanent Pale Pink) / Self-indicator (KMnO4)" },
    pyridine: { name: "Pyridine", formula: "C5H5N", mw: 79.10, eq: 79.10, state: "Clear liquid", structure: "C5H5N", acidBaseType: "WB", pKb: 8.75, mp: "-42 °C", bp: "115.2 °C", solubility: "Miscible with H2O", reaction: "C5H5N + HCl → C5H5NH+ Cl-", indicator: "Bromothymol Blue / Methyl Orange" },
    salicylic: { name: "Salicylic Acid", formula: "C7H6O3", mw: 138.12, eq: 138.12, state: "Needle-like crystals", structure: "2-(HO)-C6H4-COOH", acidBaseType: "WA", pKa: 2.97, mp: "158.6 °C", bp: "211 °C (at 20 mmHg)", solubility: "2.24 g/L (at 25 °C in H2O)", reaction: "C6H4(OH)COOH + NaOH → C6H4(OH)COONa + H2O", indicator: "Phenolphthalein (Colourless to Pink) / Crystal Violet in Nonaqueous (Violet to Emerald Green)" },
    znso4: { name: "Zinc Sulphate Heptahydrate", formula: "ZnSO4·7H2O", mw: 287.54, eq: 287.54, state: "Crystalline solid", structure: "[Zn(H2O)6]2+ [SO4]2- · H2O", acidBaseType: null, logK: 16.04, mp: "100 °C", bp: "740 °C", solubility: "960 g/L", reaction: "ZnSO4 + Na2H2EDTA → Na2[ZnEDTA] + H2SO4", indicator: "Mordant Black II / Eriochrome Black T / EBT at pH 10 Buffer (Wine-Red to Clean Distinct Blue)" }
  };

const pairConfigMap = {
    'naoh_oxalic': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Phenolphthalein (Colourless to Permanent Pale Pink)' },
    'naoh_khp': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Phenolphthalein (Colourless to Light Pink)' },
    'naoh_benzoic': { colors: ['#e2e8f0', '#ec4899'], indicator: 'Phenolphthalein (Colourless to Pink)' },
    'naoh_salicylic': { colors: ['#e2e8f0', '#ec4899'], indicator: 'Phenolphthalein (Colourless to Pink)' },
    'naoh_aspirin': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Phenolphthalein (Colourless to Pink Tint)' },
    'naoh_acetic': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Phenolphthalein (Colourless to Light Pink)' },
    'naoh_boric': { colors: ['#e2e8f0', '#ec4899'], indicator: 'Phenolphthalein + Glycerol (Colourless to Distinct Pink)' },
    'naoh_nh4cl': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Phenolphthalein - Formol Titration (Colourless to Pale Pink)' },
    'naoh_h3po4': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Phenolphthalein (Colourless to Pink; ends at Na2HPO4 / Na3PO4 stage)' },
    'hcl_na2co3': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Faint Reddish-Orange)' },
    'hno3_na2co3': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Faint Reddish-Orange)' },
    'h2so4_na2co3': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Faint Reddish-Orange)' },
    'hcl_nahco3': { colors: ['#facc15', '#fb923c'], indicator: 'Methyl Orange (Yellow to Pinkish-Orange)' },
    'hno3_nahco3': { colors: ['#facc15', '#fb923c'], indicator: 'Methyl Orange (Yellow to Pinkish-Orange)' },
    'h2so4_nahco3': { colors: ['#facc15', '#fb923c'], indicator: 'Methyl Orange (Yellow to Pinkish-Orange)' },
    'hcl_na_benzoate': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange in Ether-Water Biphasic System' },
    'hno3_na_benzoate': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange in Ether-Water Biphasic System' },
    'h2so4_na_benzoate': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange in Ether-Water Biphasic System' },
    'hcl_naoh_flask': { colors: ['#ec4899', '#e2e8f0'], indicator: 'Phenolphthalein (Pink to Colourless)' },
    'hno3_naoh_flask': { colors: ['#ec4899', '#e2e8f0'], indicator: 'Phenolphthalein (Pink to Colourless)' },
    'h2so4_naoh_flask': { colors: ['#ec4899', '#e2e8f0'], indicator: 'Phenolphthalein (Pink to Colourless)' },
    'naoh_h2so4_flask': { colors: ['#e2e8f0', '#ec4899'], indicator: 'Phenolphthalein (Colourless to Pink)' },
    'hcl_ammonia': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Orange-Pink)' },
    'hno3_ammonia': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Orange-Pink)' },
    'h2so4_ammonia': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Orange-Pink)' },
    'hcl_pyridine': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Orange-Pink)' },
    'hno3_pyridine': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Orange-Pink)' },
    'h2so4_pyridine': { colors: ['#facc15', '#f97316'], indicator: 'Methyl Orange (Yellow to Orange-Pink)' },
    'acetic_naoh_flask': { colors: ['#ec4899', '#e2e8f0'], indicator: 'Phenolphthalein (Pink to Colourless)' },
    'ammonia_hcl': { colors: ['#ef4444', '#facc15'], indicator: 'Methyl Orange (Red to Yellow)' },
    'pyridine_hcl': { colors: ['#ef4444', '#f97316'], indicator: 'Methyl Orange (Red to Orange)' },
    'kmno4_oxalic': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Self-indicator at ~60°C (Colourless to Faint Pink)' },
    'kmno4_h2o2': { colors: ['#e2e8f0', '#f472b6'], indicator: 'Self-indicator (Colourless to Persistent Pale Pink)' },
    'kmno4_feso4': { colors: ['#dcfce7', '#f472b6'], indicator: 'Self-indicator (Very Pale Green to Lasting Pink)' },
    'na2s2o3_i2': { colors: ['#1e1b4b', '#e2e8f0'], indicator: 'Starch Mucilage (Dark Blue-Black to Colourless)' },
    'na2s2o3_i2_flask': { colors: ['#1e1b4b', '#e2e8f0'], indicator: 'Starch Mucilage (Dark Blue-Black to Colourless)' },
    'i2_na2s2o3': { colors: ['#e2e8f0', '#1e1b4b'], indicator: 'Starch Mucilage (Colourless to Dark Blue-Black)' },
    'na2s2o3_kbro3': { colors: ['#1e1b4b', '#e2e8f0'], indicator: 'Starch Mucilage, added near endpoint (Dark Blue-Black to Colourless)' },
    'i2_as2o3': { colors: ['#e2e8f0', '#1e1b4b'], indicator: 'Starch Mucilage (Colourless to Dark Blue-Black)' },
    'ceric_feso4': { colors: ['#dc2626', '#38bdf8'], indicator: 'Ferroin Indicator (Intense Red to Pale Blue)' },
    'hclo4_na_benzoate': { colors: ['#6b21a8', '#84cc16'], indicator: 'Crystal Violet (Violet to Yellowish-Green)' },
    'hclo4_salicylic': { colors: ['#6b21a8', '#10b981'], indicator: 'Crystal Violet (Violet to Emerald Green)' },
    'edta_znso4': { colors: ['#881337', '#2563eb'], indicator: 'Mordant Black II / EBT (Wine-Red to Blue)' }
  };

const redoxTitrants = {
    kmno4:   { E: 1.51, n: 5, ox: true  },  // MnO4- / Mn2+ (acid)
    ceric:   { E: 1.44, n: 1, ox: true  },  // Ce4+/Ce3+ (1 M H2SO4 formal)
    i2:      { E: 0.54, n: 2, ox: true  },  // I2 / 2 I-
    na2s2o3: { E: 0.08, n: 2, ox: false }   // S4O6 2- / 2 S2O3 2-
};
const redoxSamples = {
    feso4:   { E: 0.77, n: 1, ox: false },  // Fe3+/Fe2+
    h2o2:    { E: 0.68, n: 2, ox: false },  // O2/H2O2 (H2O2 acts as reductant)
    oxalic:  { E: -0.49, n: 2, ox: false }, // CO2/H2C2O4
    i2_flask:{ E: 0.54, n: 2, ox: true  },
    kbro3:   { E: 0.54, n: 2, ox: true  },  // acts through the iodine it liberates
    as2o3:   { E: 0.06, n: 2, ox: false },  // H3AsO4/H3AsO3 at pH ~8 (NaHCO3 buffer)
    na2s2o3: { E: 0.08, n: 2, ox: false }
};

const ucUnits = {
      mass: [
          { id: 'g', name: 'Grams (g)', factor: 1 },
          { id: 'mg', name: 'Milligrams (mg)', factor: 0.001 },
          { id: 'kg', name: 'Kilograms (kg)', factor: 1000 },
          { id: 'ug', name: 'Micrograms (µg)', factor: 1e-6 },
          { id: 'lb', name: 'Pounds (lb)', factor: 453.592 },
          { id: 'oz', name: 'Ounces (oz)', factor: 28.3495 }
      ],
      volume: [
          { id: 'L', name: 'Liters (L)', factor: 1 },
          { id: 'mL', name: 'Milliliters (mL)', factor: 0.001 },
          { id: 'uL', name: 'Microliters (µL)', factor: 1e-6 },
          { id: 'gal', name: 'US Gallons (gal)', factor: 3.78541 },
          { id: 'oz_fl', name: 'Fluid Ounces (fl oz)', factor: 0.0295735 }
      ]
  };
