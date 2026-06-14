import { COLORS, FORMULA, INFO, DEGREES } from "./data.js";
import { evaluateFullProfile, getResult, precomputeCurveData } from "./curveEngine.js";
import { drawCurvePlot, drawHeroChair, drawHumanSketch, drawMorphFrame, drawAllDegreesFrame } from "./plot.js";

const results = precomputeCurveData();
const state = {
  curveType:   "Bezier",
  degree:      2,
  showPolygon: true,
  morphCurveType: "Bezier",
  morphPolygon:   true,
  morphRunning:   false
};

const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

function init() {
  bindControls();
  setupReveal();
  updateVisualizer(true);
  drawHeroChair($("#heroChair"), results);
  drawMorphInitial();
  drawHumanSketch($("#humanSketch"), getResult(results, "Bezier", 4));
}

function bindControls() {
  $$("[data-curve]").forEach(btn => btn.addEventListener("click", () => {
    state.curveType = btn.dataset.curve;
    $$("[data-curve]").forEach(b => b.classList.toggle("active", b === btn));
    updateVisualizer(true);
  }));

  $$("[data-degree]").forEach(btn => btn.addEventListener("click", () => {
    state.degree = Number(btn.dataset.degree);
    $$("[data-degree]").forEach(b => b.classList.toggle("active", b === btn));
    updateVisualizer(true);
  }));

  $("#polygonToggle").addEventListener("change", e => {
    state.showPolygon = e.target.checked;
    updateVisualizer(true);
  });

  $("#animateCurrent").addEventListener("click", () => updateVisualizer(true));
  $("#resetView").addEventListener("click", () => {
    state.curveType = "Bezier"; state.degree = 2; state.showPolygon = true;
    $("#polygonToggle").checked = true;
    $$("[data-curve]").forEach(b => b.classList.toggle("active", b.dataset.curve === "Bezier"));
    $$("[data-degree]").forEach(b => b.classList.toggle("active", Number(b.dataset.degree) === 2));
    updateVisualizer(true);
  });

  $$("[data-morph-curve]").forEach(btn => btn.addEventListener("click", () => {
    state.morphCurveType = btn.dataset.morphCurve;
    $$("[data-morph-curve]").forEach(b => b.classList.toggle("active", b === btn));
    drawMorphInitial();
  }));

  $("#morphPolygonToggle").addEventListener("change", e => {
    state.morphPolygon = e.target.checked;
    drawMorphInitial();
  });

  $("#playMorph").addEventListener("click", playMorphAnimation);
  $("#sitAnimate").addEventListener("click", () =>
    drawHumanSketch($("#humanSketch"), getResult(results, state.curveType, Math.max(4, state.degree)), { animate: true })
  );
  $("#postureReset").addEventListener("click", () =>
    drawHumanSketch($("#humanSketch"), getResult(results, "Bezier", 4))
  );
}

function updateVisualizer(animate = false) {
  const result = getResult(results, state.curveType, state.degree);
  $("#plotTitle").textContent    = `${state.curveType} Degree ${state.degree}`;
  $("#modeBadge").textContent    = `${state.curveType} mode`;
  const isBez = state.curveType === "Bezier";
  $("#modeBadge").style.background = isBez ? "#e7f7f0" : "#fff2e6";
  $("#modeBadge").style.color      = isBez ? "#2c7a5a" : "#b96b2c";
  $("#formulaText").textContent  = FORMULA[state.curveType][state.degree];
  $(".legend-note i").style.background = COLORS[state.curveType][state.degree];
  updateInfoCard();
  drawCurvePlot($("#mainPlot"), result, { showPolygon: state.showPolygon, animate });
}

function updateInfoCard() {
  const info = INFO[state.curveType][state.degree];
  $("#infoCard").innerHTML = `
    <h4>${info.title}</h4>
    <p>${info.body}</p>
    <code>${FORMULA[state.curveType][state.degree]}</code>
  `;
}

function drawMorphInitial() {
  const profile = evaluateFullProfile(state.morphCurveType, 2);
  drawMorphFrame($("#morphPlot"), profile, profile, 0, state.morphCurveType, 2, state.morphPolygon);
  $("#timelineFill").style.width = "0%";
  updateDegreeLabel(2);
}

// Animation sequence:
// 1. D2 shown alone (1s hold)
// 2. Morph D2→D3 (1.4s)
// 3. D3 shown alone (0.6s hold)
// 4. Morph D3→D4 (1.4s)
// 5. D4 shown alone (0.6s hold)
// 6. Morph D4→D5 (1.4s)
// 7. D5 shown alone (0.8s hold)
// 8. All degrees overlaid together (combined view, 2s fade-in hold)
function playMorphAnimation() {
  if (state.morphRunning) return;
  state.morphRunning = true;
  const btn = $("#playMorph");
  btn.textContent = "Animating…";
  btn.disabled = true;

  const ct = state.morphCurveType;

  // Pre-build all profiles
  const profiles = {};
  for (const d of DEGREES) profiles[d] = evaluateFullProfile(ct, d);

  // Timeline segments: [fromDeg, toDeg, holdBefore_ms, transMs]
  const segments = [
    { from: 2, to: 3, hold: 900,  trans: 1300 },
    { from: 3, to: 4, hold: 500,  trans: 1300 },
    { from: 4, to: 5, hold: 500,  trans: 1300 },
    { from: 5, to: 5, hold: 700,  trans: 0    }  // final hold, then combined
  ];
  const combinedDuration = 1800;
  const totalMs = segments.reduce((a, s) => a + s.hold + s.trans, 0) + combinedDuration;

  const start = performance.now();

  function tick(now) {
    const elapsed = Math.min(now - start, totalMs);
    const progress = elapsed / totalMs;
    $("#timelineFill").style.width = `${Math.min(100, progress * 100)}%`;

    // Determine which segment we're in
    let acc = 0;
    for (let si = 0; si < segments.length; si++) {
      const seg = segments[si];
      const segEnd = acc + seg.hold + seg.trans;
      if (elapsed < segEnd || si === segments.length - 1) {
        const segElapsed = elapsed - acc;
        if (segElapsed < seg.hold || seg.trans === 0) {
          // Hold phase: show fromDeg
          drawMorphFrame($("#morphPlot"), profiles[seg.from], profiles[seg.from], 0, ct, seg.from, state.morphPolygon);
          updateDegreeLabel(seg.from);
        } else {
          // Transition phase
          const t = (segElapsed - seg.hold) / seg.trans;
          drawMorphFrame($("#morphPlot"), profiles[seg.from], profiles[seg.to], easeInOutCubic(Math.min(1, t)), ct, seg.to, state.morphPolygon);
          updateDegreeLabel(seg.to);
        }
        break;
      }
      acc = segEnd;
    }

    // Combined overlay phase
    const combinedStart = totalMs - combinedDuration;
    if (elapsed >= combinedStart) {
      const t = (elapsed - combinedStart) / combinedDuration;
      // Fade in from D5 solo to combined view
      if (t < 0.25) {
        drawMorphFrame($("#morphPlot"), profiles[5], profiles[5], 0, ct, 5, state.morphPolygon);
        updateDegreeLabel("combined", t / 0.25);
      } else {
        drawAllDegreesFrame($("#morphPlot"), profiles, ct, 5);
        updateDegreeLabel("combined", 1);
      }
    }

    if (elapsed < totalMs) {
      requestAnimationFrame(tick);
    } else {
      drawAllDegreesFrame($("#morphPlot"), profiles, ct, 5);
      updateDegreeLabel("combined", 1);
      state.morphRunning = false;
      btn.textContent = "Play again";
      btn.disabled = false;
    }
  }
  requestAnimationFrame(tick);
}

function updateDegreeLabel(deg, combinedOpacity = 0) {
  const labels = document.querySelectorAll(".timeline-deg-label");
  labels.forEach(l => {
    const d = Number(l.dataset.deg);
    l.classList.toggle("active", d === deg);
  });
  const combinedLabel = document.querySelector(".timeline-combined");
  if (combinedLabel) {
    combinedLabel.style.opacity = deg === "combined" ? Math.max(0, Math.min(1, combinedOpacity)) : 0;
    combinedLabel.classList.toggle("active", deg === "combined");
  }
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4*x*x*x : 1 - (-2*x+2)**3/2;
}

function setupReveal() {
  const obs = new IntersectionObserver(entries =>
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add("in"); }),
    { threshold: 0.12 }
  );
  $$(".reveal").forEach(el => obs.observe(el));
}

init();
