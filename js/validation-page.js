import { COLORS, CURVE_TYPES, DEGREES } from "./data.js";
import { curvatureArray, formatNumber, getResult, joinValidationMetrics, precomputeCurveData } from "./curveEngine.js";
import { drawCombinedValidationShape, drawSmoothnessPlot } from "./plot.js";

const results = precomputeCurveData();
let selectedDegree = 4;
const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

function init() {
  setupReveal();
  bindControls();
  renderSummaryTiles();
  renderValidation();
  renderAllTables();
}

function bindControls() {
  $$("[data-val-degree]").forEach(btn => btn.addEventListener("click", () => {
    selectedDegree = Number(btn.dataset.valDegree);
    $$("[data-val-degree]").forEach(b => b.classList.toggle("active", b === btn));
    renderValidation();
    renderJoinTable();
    $("#joinDegreeBadge").textContent = `Degree ${selectedDegree}`;
  }));
}

function renderSummaryTiles() {
  const bestG0    = results.reduce((a, b) => Math.abs(b.globalMetrics.meanG0Error)              < Math.abs(a.globalMetrics.meanG0Error)              ? b : a, results[0]);
  const bestG1    = results.reduce((a, b) => b.globalMetrics.meanG1AngleDifferenceDeg           < a.globalMetrics.meanG1AngleDifferenceDeg           ? b : a, results[0]);
  const bestC1    = results.reduce((a, b) => b.globalMetrics.meanC1Difference                   < a.globalMetrics.meanC1Difference                   ? b : a, results[0]);
  const bestKappa = results.reduce((a, b) => b.globalMetrics.meanCurvatureDifference            < a.globalMetrics.meanCurvatureDifference            ? b : a, results[0]);
  $("#validationSummary").innerHTML = `
    ${tile("Mean G0", formatNumber(bestG0.globalMetrics.meanG0Error, 4),    `${bestG0.name} · best position join`)}
    ${tile("Smallest G1 diff", formatNumber(bestG1.globalMetrics.meanG1AngleDifferenceDeg, 4), `${bestG1.name} · smoothest tangent`)}
    ${tile("Smallest C1 diff", formatNumber(bestC1.globalMetrics.meanC1Difference, 4),          `${bestC1.name} · smoothest first derivative`)}
    ${tile("Smallest κ diff",  formatNumber(bestKappa.globalMetrics.meanCurvatureDifference, 4), `${bestKappa.name} · smoothest curvature`)}
  `;
}

function tile(label, value, sub) {
  return `<div class="metric-tile"><strong>${value}</strong><span>${label}<br>${sub}</span></div>`;
}

function renderValidation() {
  const bezier = getResult(results, "Bezier", selectedDegree);
  const nb1    = getResult(results, "NB1",    selectedDegree);
  $("#shapeTitle").textContent  = `Bezier vs NB1 Degree ${selectedDegree}`;
  $("#smoothTitle").textContent = `Tangent & curvature · Degree ${selectedDegree}`;
  drawCombinedValidationShape($("#shapeValidationPlot"), bezier, nb1, selectedDegree);
  drawSmoothnessPlot($("#smoothValidationPlot"), bezier, nb1, selectedDegree);
}

function renderAllTables() { renderJoinTable(); renderSummaryTable(); renderCurvatureTable(); }

function renderJoinTable() {
  const rows = [];
  for (const curveType of CURVE_TYPES) {
    const result = getResult(results, curveType, selectedDegree);
    joinValidationMetrics(result).forEach(m => rows.push({
      Curve: result.name,
      Join: `J${m.join}`,
      "Segment pair": m.segmentPair,
      "G0 error": formatNumber(m.G0Error, 6),
      "Tangent angle": `${formatNumber(m.tangentAngleAtJoinDeg, 4)}°`
    }));
  }
  $("#joinTable").innerHTML = table(rows, ["Curve","Join","Segment pair","G0 error","Tangent angle"]);
}

function renderSummaryTable() {
  const rows = results.map(r => ({
    "Curve": r.name,
    "Mean G0": formatNumber(r.globalMetrics.meanG0Error, 6),
    "G1 diff (°)": formatNumber(r.globalMetrics.meanG1AngleDifferenceDeg, 6),
    "C1 diff": formatNumber(r.globalMetrics.meanC1Difference, 6),
    "C2 diff": formatNumber(r.globalMetrics.meanC2Difference, 6),
    "κ diff": formatNumber(r.globalMetrics.meanCurvatureDifference, 6),
    "Time (s)": formatNumber(r.curveTime, 6)
  }));
  $("#summaryTable").innerHTML = table(rows, ["Curve","Mean G0","G1 diff (°)","C1 diff","C2 diff","κ diff","Time (s)"]);
}

function renderCurvatureTable() {
  const rows = results.map(r => {
    const curv = curvatureArray(r);
    return {
      "Curve": r.name,
      "t values": `[${curv.exactT.map(v => v.toFixed(2)).join(", ")}]`,
      "|κ| avg":  `[${curv.averages.map(v => formatNumber(v, 3)).join(", ")}]`
    };
  });
  $("#curvatureTable").innerHTML = table(rows, ["Curve","t values","|κ| avg"]);
}

function table(rows, headers) {
  return `<table>
    <thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(row => `<tr>${headers.map(h =>
      `<td class="${isNumeric(row[h]) ? "num" : ""}">${row[h]}</td>`
    ).join("")}</tr>`).join("")}</tbody>
  </table>`;
}

function isNumeric(v) { return /^-?\d/.test(String(v)); }

function setupReveal() {
  const obs = new IntersectionObserver(entries =>
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add("in"); }),
    { threshold: 0.12 }
  );
  $$(".reveal").forEach(el => obs.observe(el));
}

init();
