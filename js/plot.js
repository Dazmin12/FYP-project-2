import { COLORS, EXTRA_LINES, STRAIGHT_LINES, VIEW_BOX, VALIDATION_BOX } from "./data.js";
import { evaluateFullProfile, getGlobalValidationSeries, getResult } from "./curveEngine.js";

const SVG_NS = "http://www.w3.org/2000/svg";

// ─── Portrait canvas: 520×720 gives a tall chair silhouette ──────────────────
const PLOT = { width: 520, height: 720, pad: { left: 58, right: 24, top: 30, bottom: 52 } };

// ─── Core helpers ─────────────────────────────────────────────────────────────
export function clear(svg) {
  while (svg.firstChild) svg.removeChild(svg.firstChild);
}

export function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === null || val === undefined) continue;
    if (key === "text")      { node.textContent = val; continue; }
    if (key === "className") { node.setAttribute("class", val); continue; }
    if (key === "style" && typeof val === "object") {
      for (const [k, v] of Object.entries(val)) node.style[k] = v;
      continue;
    }
    node.setAttribute(key, val);
  }
  if (parent) parent.appendChild(node);
  return node;
}

export function pathFromPoints(points, mapper) {
  return points.map((p, i) => {
    const [x, y] = mapper(p);
    return `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(" ");
}

function mapperFor(box, width = PLOT.width, height = PLOT.height, pad = PLOT.pad) {
  const plotW = width  - pad.left - pad.right;
  const plotH = height - pad.top  - pad.bottom;
  return point => [
    pad.left + ((point[0] - box.xMin) / (box.xMax - box.xMin)) * plotW,
    pad.top  + (1 - (point[1] - box.yMin) / (box.yMax - box.yMin)) * plotH
  ];
}

// ─── Grid ─────────────────────────────────────────────────────────────────────
function drawGrid(svg, box = VIEW_BOX, w = PLOT.width, h = PLOT.height, pad = PLOT.pad) {
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  const map = mapperFor(box, w, h, pad);
  const xTk = niceTicks(box.xMin, box.xMax, 4);
  const yTk = niceTicks(box.yMin, box.yMax, 7);
  for (const x of xTk) {
    const [sx] = map([x, box.yMin]);
    el("line", { x1: sx, y1: pad.top, x2: sx, y2: h-pad.bottom, className: "grid-line" }, svg);
    el("text", { x: sx, y: h-pad.bottom+18, className: "axis-label", "text-anchor": "middle", text: x.toFixed(1) }, svg);
  }
  for (const y of yTk) {
    const [, sy] = map([box.xMin, y]);
    el("line", { x1: pad.left, y1: sy, x2: w-pad.right, y2: sy, className: "grid-line" }, svg);
    el("text", { x: pad.left-10, y: sy+4, className: "axis-label", "text-anchor": "end", text: y.toFixed(1) }, svg);
  }
  el("line", { x1: pad.left, y1: h-pad.bottom, x2: w-pad.right, y2: h-pad.bottom, className: "axis-line" }, svg);
  el("line", { x1: pad.left, y1: pad.top,      x2: pad.left,    y2: h-pad.bottom, className: "axis-line" }, svg);
  el("text", { x: w/2, y: h-10, className: "axis-label", "text-anchor": "middle", text: "x" }, svg);
  el("text", { x: 13, y: h/2,  className: "axis-label", "text-anchor": "middle", transform: `rotate(-90 13 ${h/2})`, text: "y" }, svg);
  return map;
}

function niceTicks(min, max, count) {
  const step = (max - min) / (count - 1);
  return Array.from({ length: count }, (_, i) => min + step * i);
}

function animatePath(path, duration = 1000) {
  requestAnimationFrame(() => {
    try {
      const len = path.getTotalLength();
      path.style.setProperty("--dash", `${len}`);
      path.classList.remove("path-draw");
      void path.getBoundingClientRect();
      path.classList.add("path-draw");
      path.style.animationDuration = `${duration}ms`;
    } catch (_) { /* decorative */ }
  });
}

// ─── Base chair frame (straight structural lines) ────────────────────────────
function drawBaseChair(svg, map, opts = {}) {
  const straightD = pathFromPoints(STRAIGHT_LINES, map);
  const extraD    = pathFromPoints(EXTRA_LINES, map);
  el("path", { d: straightD, className: "straight-line" }, svg);
  el("path", { d: extraD,    className: "straight-line" }, svg);
  if (opts.points !== false) {
    [...STRAIGHT_LINES, ...EXTRA_LINES].forEach(p => {
      const [x, y] = map(p);
      el("circle", { cx: x, cy: y, r: 3.5, fill: "#111827" }, svg);
    });
  }
}

// ─── Main curve plot ──────────────────────────────────────────────────────────
export function drawCurvePlot(svg, result, { showPolygon = true, animate = true, box = VIEW_BOX } = {}) {
  clear(svg);
  // Portrait dimensions
  const W = PLOT.width, H = PLOT.height, pad = PLOT.pad;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const map   = drawGrid(svg, box, W, H, pad);
  const color = COLORS[result.curveType][result.degree];
  drawBaseChair(svg, map);

  result.segments.forEach(seg => {
    if (showPolygon) {
      el("path", { d: pathFromPoints(seg.controlPoints, map), className: "control-line" }, svg);
      seg.controlPoints.forEach(p => {
        const [x, y] = map(p);
        el("circle", { cx: x, cy: y, r: 4.5, className: "control-point" }, svg);
      });
    }
    const path = el("path", {
      d: pathFromPoints(seg.points, map),
      className: "curve-line",
      stroke: color
    }, svg);
    const [sx, sy] = map(seg.points[0]);
    const [ex, ey] = map(seg.points.at(-1));
    el("circle", { cx: sx, cy: sy, r: 5, className: "marker-start", stroke: color }, svg);
    el("rect", { x: ex-4, y: ey-4, width: 8, height: 8, rx: 2, className: "marker-end", fill: color, stroke: color }, svg);
    if (animate) animatePath(path);
  });
}

// ─── Morph frame — also portrait ─────────────────────────────────────────────
export function drawMorphFrame(svg, currentProfile, nextProfile, progress, curveType, degreeLabel, showPolygon) {
  clear(svg);
  const W = PLOT.width, H = PLOT.height, pad = PLOT.pad;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const map   = drawGrid(svg, VIEW_BOX, W, H, pad);
  const color = COLORS[curveType][degreeLabel] || COLORS[curveType][2];
  drawBaseChair(svg, map, { points: false });

  currentProfile.forEach((seg, idx) => {
    const next = nextProfile[idx];
    const pts  = seg.points.map((p, i) => [
      p[0] + (next.points[i][0] - p[0]) * progress,
      p[1] + (next.points[i][1] - p[1]) * progress
    ]);
    if (showPolygon && progress > 0.6) {
      el("path", { d: pathFromPoints(next.controlPoints, map), className: "control-line" }, svg);
      next.controlPoints.forEach(pt => {
        const [x, y] = map(pt);
        el("circle", { cx: x, cy: y, r: 4, className: "control-point" }, svg);
      });
    }
    el("path", { d: pathFromPoints(pts, map), className: "curve-line", stroke: color }, svg);
  });
}

// ─── Multi-degree overlay frame (all degrees visible simultaneously) ───────────
export function drawAllDegreesFrame(svg, profiles, curveType, highlightDegree) {
  clear(svg);
  const W = PLOT.width, H = PLOT.height, pad = PLOT.pad;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const map = drawGrid(svg, VIEW_BOX, W, H, pad);
  drawBaseChair(svg, map, { points: false });

  const degrees = [2, 3, 4, 5];
  degrees.forEach(deg => {
    const isHighlight = deg === highlightDegree;
    const color  = COLORS[curveType][deg];
    const width  = isHighlight ? 5 : 2.5;
    const opacity = isHighlight ? 1 : 0.32;
    profiles[deg].forEach(seg => {
      el("path", {
        d: pathFromPoints(seg.points, map),
        fill: "none", stroke: color,
        "stroke-width": width,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        opacity
      }, svg);
    });
    if (isHighlight) {
      // degree label near top of backrest
      const topSeg   = profiles[deg][0];
      const topPt    = topSeg.points[Math.floor(topSeg.points.length * 0.1)];
      const [lx, ly] = map(topPt);
      el("rect", { x: lx-18, y: ly-24, width: 36, height: 22, rx: 10, fill: color, opacity: 0.9 }, svg);
      el("text", { x: lx, y: ly-8, "text-anchor": "middle", fill: "#fff", "font-size": 11, "font-weight": 900, text: `D${deg}` }, svg);
    }
  });
}

// ─── Hero animated chair ──────────────────────────────────────────────────────
export function drawHeroChair(svg, results) {
  clear(svg);
  svg.setAttribute("viewBox", "0 0 380 520");
  const map = mapperFor(VIEW_BOX, 380, 520, { left: 48, right: 28, top: 32, bottom: 42 });
  // subtle grid
  for (let i = 0; i < 8; i++) {
    const y = 40 + i * 58;
    el("line", { x1: 30, y1: y, x2: 352, y2: y, stroke: "#dce4ee", "stroke-width": 1 }, svg);
  }
  const result = getResult(results, "Bezier", 4);
  drawBaseChair(svg, map, { points: false });
  result.segments.forEach((seg, idx) => {
    const path = el("path", {
      d: pathFromPoints(seg.points, map),
      fill: "none",
      stroke: idx % 2 ? "#315a9d" : "#2c7a5a",
      "stroke-width": 6,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    }, svg);
    animatePath(path, 1300 + idx * 80);
  });
  el("circle", { cx: 80, cy: 58, r: 28, fill: "#e7efff" }, svg);
  el("text",   { x: 80, y: 65, "text-anchor": "middle", fill: "#315a9d", "font-size": 17, "font-weight": 900, text: "D4" }, svg);
}

// ─── Human sitting sketch ─────────────────────────────────────────────────────
// Phases: 0 = standing to side, 1 = approaching, 2 = sitting, 3 = seated settled
const PERSON_FRAMES = {
  standing: {
    // Body pivot: upright, slightly to the right of chair
    tx: 90, ty: -40,
    head:   { cx: 0, cy: 0 },
    spine:  "M0 38 L0 140",
    thighL: "M0 140 L-22 220",
    thighR: "M0 140 L22 220",
    shinL:  "M-22 220 L-28 310",
    shinR:  "M22 220 L28 310",
    footL:  "M-28 310 L-58 318",
    footR:  "M28 310 L58 318",
    armL:   "M-14 75 L-52 170",
    armR:   "M14 75 L52 170",
    fgL:    "M-52 170 L-62 210",
    fgR:    "M52 170 L62 210"
  },
  approaching: {
    tx: 40, ty: -20,
    head: { cx: 0, cy: 0 },
    spine: "M0 38 L-8 140",
    thighL: "M-8 140 L-32 210",
    thighR: "M-8 140 L18 220",
    shinL: "M-32 210 L-24 305",
    shinR: "M18 220 L26 312",
    footL: "M-24 305 L-54 312",
    footR: "M26 312 L56 318",
    armL: "M-14 75 L-48 160",
    armR: "M10 75 L42 160",
    fgL: "M-48 160 L-55 200",
    fgR: "M42 160 L48 200"
  },
  lowering: {
    tx: 8, ty: 14,
    head: { cx: -10, cy: 0 },
    spine: "M-10 38 L-22 120",
    thighL: "M-22 120 L-66 170",
    thighR: "M-22 120 L28 168",
    shinL: "M-66 170 L-52 278",
    shinR: "M28 168 L42 280",
    footL: "M-52 278 L-82 286",
    footR: "M42 280 L72 286",
    armL: "M-24 75 L-56 138",
    armR: "M4 75 L36 138",
    fgL: "M-56 138 L-70 175",
    fgR: "M36 138 L48 175"
  },
  seated: {
    tx: 0, ty: 0,
    head: { cx: -14, cy: 0 },
    spine: "M-14 38 C-26 80 -32 110 -36 140",
    thighL: "M-36 140 L-82 165",
    thighR: "M-36 140 L24 162",
    shinL: "M-82 165 L-78 270",
    shinR: "M24 162 L30 270",
    footL: "M-78 270 L-108 276",
    footR: "M30 270 L60 276",
    armL: "M-26 78 C-50 110 -62 138 -68 160",
    armR: "M-2 78 C16 108 22 138 24 162",
    fgL: "M-68 160 L-80 195",
    fgR: "M24 162 L30 198"
  }
};

function lerpStr(a, b, t) {
  // Numerically interpolate path 'd' attribute values
  const numA = a.match(/-?[\d.]+/g).map(Number);
  const numB = b.match(/-?[\d.]+/g).map(Number);
  const chars = a.replace(/-?[\d.]+/g, "§").split("§");
  let ni = 0;
  return chars.reduce((acc, ch, i) => {
    if (i === chars.length - 1) return acc + ch;
    const v = numA[ni] + (numB[ni] - numA[ni]) * t;
    ni++;
    return acc + ch + v.toFixed(2);
  }, "");
}

function interpFrame(f1, f2, t) {
  const lerp = (a, b) => a + (b - a) * t;
  return {
    tx:     lerp(f1.tx, f2.tx),
    ty:     lerp(f1.ty, f2.ty),
    head:   { cx: lerp(f1.head.cx, f2.head.cx), cy: lerp(f1.head.cy, f2.head.cy) },
    spine:  lerpStr(f1.spine,  f2.spine,  t),
    thighL: lerpStr(f1.thighL, f2.thighL, t),
    thighR: lerpStr(f1.thighR, f2.thighR, t),
    shinL:  lerpStr(f1.shinL,  f2.shinL,  t),
    shinR:  lerpStr(f1.shinR,  f2.shinR,  t),
    footL:  lerpStr(f1.footL,  f2.footL,  t),
    footR:  lerpStr(f1.footR,  f2.footR,  t),
    armL:   lerpStr(f1.armL,   f2.armL,   t),
    armR:   lerpStr(f1.armR,   f2.armR,   t),
    fgL:    lerpStr(f1.fgL,    f2.fgL,    t),
    fgR:    lerpStr(f1.fgR,    f2.fgR,    t)
  };
}

function renderPersonFrame(svg, frame, strokeW = 5.5) {
  const limb = (d, w = strokeW) =>
    el("path", { d, fill: "none", stroke: "#172033", "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
  // head
  el("circle", { cx: frame.head.cx, cy: frame.head.cy, r: 28,
    fill: "#fff", stroke: "#172033", "stroke-width": strokeW }, svg);
  // neck
  el("line", { x1: frame.head.cx, y1: 28, x2: frame.head.cx, y2: 40,
    stroke: "#172033", "stroke-width": strokeW, "stroke-linecap": "round" }, svg);
  limb(frame.spine,  strokeW + 0.5);
  limb(frame.thighL, strokeW + 1);
  limb(frame.thighR, strokeW + 1);
  limb(frame.shinL);
  limb(frame.shinR);
  limb(frame.footL,  strokeW - 1);
  limb(frame.footR,  strokeW - 1);
  limb(frame.armL,   strokeW - 0.5);
  limb(frame.armR,   strokeW - 0.5);
  limb(frame.fgL,    strokeW - 1);
  limb(frame.fgR,    strokeW - 1);
}

// Person sits at a fixed offset relative to the chair mapped coords
const PERSON_ANCHOR = { x: 305, y: 175 }; // px in 520×720 SVG

export function drawHumanSketch(svg, result, options = {}) {
  clear(svg);
  const W = 520, H = 720;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const pad = { left: 58, right: 24, top: 30, bottom: 52 };
  const map = mapperFor(VIEW_BOX, W, H, pad);

  // subtle grid
  for (let i = 0; i < 8; i++) {
    const y = 40 + i * 82;
    el("line", { x1: 40, y1: y, x2: W-16, y2: y, stroke: "#e4ebf4", "stroke-width": 1 }, svg);
  }

  // Chair curves
  drawBaseChair(svg, map, { points: false });
  result.segments.forEach(seg => {
    el("path", {
      d: pathFromPoints(seg.points, map),
      fill: "none", stroke: "#315a9d",
      "stroke-width": 6,
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    }, svg);
  });

  // Person group — anchored at seat area
  const personG = el("g", { transform: `translate(${PERSON_ANCHOR.x} ${PERSON_ANCHOR.y})` }, svg);

  if (!options.animate) {
    // Static seated
    renderPersonFrame(personG, PERSON_FRAMES.seated);
    el("text", { x: 20, y: H-16, fill: "#64748b", "font-size": 12, "font-weight": 800,
      text: "Seated posture on curve-designed chair" }, svg);
    return;
  }

  // Animation: standing → approaching → lowering → seated
  const PHASES = ["standing", "approaching", "lowering", "seated"];
  const DURATIONS = [700, 750, 700, 600]; // ms per transition
  const totalMs = DURATIONS.reduce((a, b) => a + b, 0);
  const start = performance.now();

  function tick(now) {
    const elapsed = Math.min(now - start, totalMs);
    let acc = 0;
    let phaseIdx = 0;
    for (let i = 0; i < DURATIONS.length; i++) {
      if (elapsed < acc + DURATIONS[i]) { phaseIdx = i; break; }
      acc += DURATIONS[i];
      phaseIdx = i;
    }
    const localT = Math.min(1, (elapsed - acc) / DURATIONS[phaseIdx]);
    const eased = easeInOutCubic(localT);

    const fromFrame = PERSON_FRAMES[PHASES[phaseIdx]];
    const toFrame   = PERSON_FRAMES[PHASES[Math.min(phaseIdx + 1, PHASES.length - 1)]];
    const frame     = interpFrame(fromFrame, toFrame, eased);

    // Clear just the person group and redraw
    while (personG.firstChild) personG.removeChild(personG.firstChild);
    const frameG = el("g", { transform: `translate(${frame.tx} ${frame.ty})` }, personG);
    renderPersonFrame(frameG, frame);

    if (elapsed < totalMs) requestAnimationFrame(tick);
    else {
      // Ensure final seated pose
      while (personG.firstChild) personG.removeChild(personG.firstChild);
      const g = el("g", { transform: "translate(0 0)" }, personG);
      renderPersonFrame(g, PERSON_FRAMES.seated);
    }
  }
  requestAnimationFrame(tick);
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4*x*x*x : 1 - (-2*x+2)**3/2;
}

// ─── Validation plots ─────────────────────────────────────────────────────────
export function drawCombinedValidationShape(svg, bezierResult, nb1Result, degree) {
  clear(svg);
  const W = 520, H = 720, pad = { left: 58, right: 24, top: 30, bottom: 52 };
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const map = drawGrid(svg, VALIDATION_BOX, W, H, pad);
  drawBaseChair(svg, map);
  [bezierResult, nb1Result].forEach(result => {
    const color = COLORS[result.curveType][degree];
    result.segments.forEach(seg => {
      el("path", { d: pathFromPoints(seg.points, map), className: "curve-line secondary", stroke: color }, svg);
    });
  });
  [[2,3],[3,4],[4,5],[5,1]].forEach(([a], idx) => {
    const seg = bezierResult.segments[a-1];
    const p   = seg.points.at(-1);
    const [x, y] = map(p);
    el("circle", { cx: x, cy: y, r: 6, className: "join-dot" }, svg);
    el("text",   { x: x+10, y: y-8, className: "join-label", text: `J${idx+1}` }, svg);
  });
  drawLegend(svg, W, [
    { label: `Bezier D${degree}`, color: COLORS.Bezier[degree] },
    { label: `NB1 D${degree}`,    color: COLORS.NB1[degree] },
    { label: "Join point",         color: "#f05252", dot: true }
  ]);
}

export function drawSmoothnessPlot(svg, bezierResult, nb1Result, degree) {
  clear(svg);
  const W = 520, H = 720, pad = { left: 62, right: 54, top: 34, bottom: 56 };
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const series = [
    { result: bezierResult, color: COLORS.Bezier[degree], label: "Bezier G1" },
    { result: nb1Result,    color: COLORS.NB1[degree],    label: "NB1 G1"    }
  ];
  const prepared = series.map(s => ({ ...s, data: getGlobalValidationSeries(s.result) }));
  const allX = prepared.flatMap(s => s.data.globalT);
  const allY = prepared.flatMap(s => s.data.thetaChange);
  const xMin = Math.min(...allX), xMax = Math.max(...allX);
  const yMax = Math.max(0.25, percentile(allY, 0.98) * 1.25);

  const mapPt = (x, y) => [
    pad.left + (x-xMin)/(xMax-xMin) * (W-pad.left-pad.right),
    H-pad.bottom - (Math.min(y,yMax)/yMax) * (H-pad.top-pad.bottom)
  ];

  for (let i = 0; i <= 5; i++) {
    const y = pad.top + i/5 * (H-pad.top-pad.bottom);
    el("line", { x1: pad.left, y1: y, x2: W-pad.right, y2: y, className: "grid-line" }, svg);
    el("text", { x: pad.left-10, y: y+4, className: "axis-label", "text-anchor": "end",
      text: (yMax*(1-i/5)).toFixed(2) }, svg);
  }
  for (let seg = 0; seg <= 5; seg++) {
    const x = pad.left + seg/5 * (W-pad.left-pad.right);
    el("line", { x1: x, y1: pad.top, x2: x, y2: H-pad.bottom, className: "grid-line" }, svg);
    el("text", { x, y: H-pad.bottom+18, className: "axis-label", "text-anchor": "middle", text: `${seg}` }, svg);
  }
  el("line", { x1: pad.left, y1: H-pad.bottom, x2: W-pad.right, y2: H-pad.bottom, className: "axis-line" }, svg);
  el("line", { x1: pad.left, y1: pad.top, x2: pad.left, y2: H-pad.bottom, className: "axis-line" }, svg);
  el("text", { x: W/2, y: H-14, className: "axis-label", "text-anchor": "middle", text: "Segment" }, svg);
  el("text", { x: 14, y: H/2, className: "axis-label", "text-anchor": "middle",
    transform: `rotate(-90 14 ${H/2})`, text: "G1 angle change (°)" }, svg);

  prepared.forEach(s => {
    const pts = s.data.globalT.map((x, i) => mapPt(x, s.data.thetaChange[i]));
    const d   = pts.map((p, i) => `${i?"L":"M"}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(" ");
    const path = el("path", { d, fill: "none", stroke: s.color, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    animatePath(path, 900);
  });

  drawLegend(svg, W, [
    { label: "Bezier G1 diff", color: COLORS.Bezier[degree] },
    { label: "NB1 G1 diff",    color: COLORS.NB1[degree] }
  ]);
}

function percentile(values, p) {
  const v = values.filter(Number.isFinite).sort((a, b) => a-b);
  return v.length ? v[Math.min(v.length-1, Math.floor(p*v.length))] : 0;
}

function drawLegend(svg, svgWidth, items) {
  const boxW  = 150;
  const boxH  = 20 + items.length * 22;
  const bx    = svgWidth - boxW - 10;
  const g     = el("g", { transform: `translate(${bx} 36)` }, svg);
  el("rect", { x: 0, y: 0, width: boxW, height: boxH, rx: 12,
    fill: "rgba(255,255,255,.92)", stroke: "#dce4ee" }, g);
  items.forEach((item, i) => {
    const y = 20 + i * 22;
    if (item.dot)
      el("circle", { cx: 14, cy: y-4, r: 4, fill: item.color }, g);
    else
      el("line", { x1: 8, y1: y-4, x2: 24, y2: y-4, stroke: item.color, "stroke-width": 3.5, "stroke-linecap": "round" }, g);
    el("text", { x: 32, y, fill: "#52667e", "font-size": 11, "font-weight": 800, text: item.label }, g);
  });
}

export { drawHeroChair };
