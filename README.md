# Universal Dynamic Titration Calculator 🧪

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Web-based](https://img.shields.io/badge/Platform-Web-blue.svg)]()

An advanced, browser-based analytical chemistry engine and visual simulation tool. Designed for pharmacy and chemistry students, educators, and laboratory professionals, this application provides real-time virtual titration simulations, complex analytical calculations, and dynamic titration curve plotting without requiring any external software installations. 

**Created by:** Joash Sam  
**Live Demo:** [Universal Dynamic Titration Calculator](https://joashsam07-cell.github.io/Titration-engine/)[cite: 2]

---

## ✨ Key Features

### 1. Interactive Titration Engine
* **Extensive Chemical Database:** Supports a wide range of standard titrants and samples, accommodating strong/weak acid-base, polyprotic (e.g., $H_3PO_4$, $Na_2CO_3$), redox, and complexometric titrations.
* **Real-Time Visual Simulator:** Features an SVG-based virtual burette and flask. The flask liquid dynamically changes color based on calculated pH transitions and the selected indicator (e.g., Phenolphthalein, Methyl Orange, Bromothymol Blue).
* **Digital Titration Practice Mode:** Gamifies the learning experience by generating a randomized, secret normality for the flask sample, challenging users to visually find the endpoint and grading their accuracy.
* **Advanced Analytics:** Automatically calculates Normality (or IUPAC Molarity), Assay / Percentage Purity (% w/v), and Solubility.

### 2. Analytical Graphing & Curve Plotting
* **Theoretical vs. Experimental:** Plots ideal theoretical curves overlaid with actual experimental tabular readings[cite: 2].
* **Derivative Analysis:** Calculates and graphs 1st ($dY/dV$) and 2nd ($d^2Y/dV^2$) numerical derivatives to precisely isolate equivalence point inflection zones[cite: 2].
* **Dynamic Viewport:** Includes X and Y-axis zoom sliders to inspect exact transition ranges[cite: 2].

### 3. Precipitation Titration Visualiser 💧
* Simulates and calculates precipitation titrations using **Mohr's**, **Volhard's**, and **Modified Volhard's (Back-Titration)** methods[cite: 2].
* Plots pAg (Silver Ion) or pX (Halide Ion) curves based on exact Solubility Product Constants (Ksp)[cite: 2].

### 4. Reagent Preparation Calculator ⚖️
* Generates precise step-by-step recipes to prepare chemical standard solutions[cite: 2].
* Supports starting from solid/pure powders (weighing), liquid stock solutions (dilution using $C_1V_1 = C_2V_2$), and percentage (% w/v) preparations[cite: 2].

### 5. Built-in Utilities
* **Floating Scientific Calculator:** A zero-lag, embedded scientific calculator with trigonometric and logarithmic functions built directly into the UI[cite: 2].
* **PDF Reporting:** Generates shareable summary PDF reports directly from the browser[cite: 2].
* **Session Persistence:** Automatically saves tabular readings and inputs to browser `localStorage` to prevent data loss upon refreshing[cite: 2].

---

## 🛠️ Technical Architecture

This application is built focusing on maximum accessibility and zero dependencies. 

* **Frontend:** Pure HTML5, CSS3, and Vanilla JavaScript[cite: 2].
* **Styling:** Custom glassmorphism UI design with CSS variables and responsive grid layouts[cite: 2].
* **Rendering:** Uses the HTML5 `<canvas>` API for rendering complex analytical graphs and numerical derivatives, and SVG for the fluid visual simulator[cite: 2].
* **PWA Ready:** Includes a `manifest.json` and service worker (`sw.js`) setup for offline installation capabilities[cite: 2].

---

## 🚀 Installation & Local Usage

Because the application is a fully static client-side tool, no complex build steps or backend servers are required.

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/joashsam07-cell/Titration-engine.git](https://github.com/joashsam07-cell/Titration-engine.git)
