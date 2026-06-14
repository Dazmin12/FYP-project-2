BEZIER × NB1 ERGONOMIC CHAIR VISUALIZER
========================================

A browser-based tool for exploring Bezier and NB1 curve modelling
on an ergonomic chair profile. No MATLAB needed to run.

FILES
-----
index.html          Main page (visualizer, animation, sitting sketch)
validation.html     Validation dashboard (G0, G1, C1, C2, curvature)
css/styles.css      All styles
js/data.js          Curve data, control points, colours, formulas
js/curveEngine.js   Bezier and NB1 math (basis, evaluation, derivatives)
js/plot.js          SVG drawing engine (curves, person animation, morph)
js/app.js           Main page controller
js/validation-page.js  Validation page controller

WHAT'S NEW
----------
- Chair plot is now portrait (taller than wide) so the chair shape reads correctly
- Degree animation shows D2 → D3 → D4 → D5 one at a time with holds between each
- Final animation frame overlays all 4 degrees together for easy comparison
- Stick figure walks up to the chair and sits down (3-phase animation)
- Simpler wording throughout

HOW TO RUN
----------
Option A: VS Code + Live Server
1. Open this folder in VS Code
2. Right-click index.html → "Open with Live Server"

Option B: Python
1. Open a terminal inside this folder
2. Run:   python -m http.server 5500
3. Open:  http://localhost:5500

NOTES
-----
- No external libraries required (pure SVG + vanilla JS)
- The validation page follows the corrected MATLAB interpretation:
  tangent angle itself does not need to be zero — smaller *change*
  in tangent, C1, C2, and curvature = smoother behaviour
