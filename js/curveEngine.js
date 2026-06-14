import { BASE_CURVES, CURVE_TYPES, DEGREES, JOIN_PAIRS, T, DT } from "./data.js";

const EPS = Number.EPSILON;

const add  = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub  = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul  = (a, s) => [a[0] * s, a[1] * s];
const mid  = (a, b) => mul(add(a, b), 0.5);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function makeControlPoints(P, degree) {
  const [P0, P1, P2] = P;
  const Q01Mid = mid(P0, P1);
  const Q12Mid = mid(P1, P2);
  const Q011   = add(P0, mul(sub(P1, P0), 1 / 3));
  const Q012   = add(P0, mul(sub(P1, P0), 2 / 3));
  switch (degree) {
    case 2:  return [P0, P1, P2];
    case 3:  return [P0, P1, Q12Mid, P2];
    case 4:  return [P0, Q01Mid, P1, Q12Mid, P2];
    case 5:  return [P0, Q011, Q012, P1, Q12Mid, P2];
    default: throw new Error("Degree must be 2–5.");
  }
}

function choose(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - i + 1)) / i;
  return r;
}

export function bernsteinBasis(n, tArray = T) {
  return Array.from({ length: n + 1 }, (_, i) =>
    tArray.map(t => choose(n, i) * (1 - t) ** (n - i) * t ** i)
  );
}

export function nb1Basis(n, tArray = T) {
  const rows = Array.from({ length: n + 1 }, () => []);
  for (const t of tArray) {
    let values;
    switch (n) {
      case 2: values = [1-2*t+t**2, 2*t-2*t**2, t**2]; break;
      case 3: values = [1-2*t+t**2, 4*t-8*t**2+4*t**3, 4*t**2-4*t**3, t**2]; break;
      case 4: values = [1-2*t+t**2, 2*t-6*t**2+6*t**3-2*t**4, 4*t**2-8*t**3+4*t**4, 2*t**3-2*t**4, t**2]; break;
      case 5: values = [1-2*t+t**2, 2*t-6*t**2+6*t**3-2*t**4, 12*t**2-36*t**3+36*t**4-12*t**5, 12*t**3-24*t**4+12*t**5, 2*t**3-2*t**4, t**2]; break;
      default: throw new Error("NB1 degree must be 2–5.");
    }
    values.forEach((v, i) => rows[i].push(v));
  }
  return rows;
}

export function evaluateCurve(curveType, degree, controlPoints, tArray = T) {
  const raw   = curveType === "Bezier" ? bernsteinBasis(degree, tArray) : nb1Basis(degree, tArray);
  const basis = raw.map(row => row.slice());
  if (curveType === "NB1") {
    for (let j = 0; j < tArray.length; j++) {
      const sum = raw.reduce((acc, row) => acc + row[j], 0);
      const s   = Math.max(Math.abs(sum), EPS) * Math.sign(sum || 1);
      for (let i = 0; i < basis.length; i++) basis[i][j] = raw[i][j] / s;
    }
  }
  return tArray.map((_, j) => {
    let x = 0, y = 0;
    for (let i = 0; i < controlPoints.length; i++) {
      x += controlPoints[i][0] * basis[i][j];
      y += controlPoints[i][1] * basis[i][j];
    }
    return [x, y];
  });
}

export function evaluateFullProfile(curveType, degree, tArray = T) {
  return BASE_CURVES.map(base => {
    const controlPoints = makeControlPoints(base, degree);
    const points        = evaluateCurve(curveType, degree, controlPoints, tArray);
    return { controlPoints, points };
  });
}

function gradient(values, dt = DT) {
  return values.map((_, i) =>
    i === 0                  ? (values[1] - values[0]) / dt
    : i === values.length-1  ? (values[i] - values[i-1]) / dt
    :                          (values[i+1] - values[i-1]) / (2 * dt)
  );
}

function unwrapAngles(theta) {
  if (!theta.length) return [];
  const out = [theta[0]];
  for (let i = 1; i < theta.length; i++) {
    let diff = theta[i] - theta[i-1];
    while (diff >  Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    out.push(out[i-1] + diff);
  }
  return out;
}

function meanFinite(values) {
  const good = values.filter(Number.isFinite);
  return good.length ? good.reduce((a, b) => a + b, 0) / good.length : NaN;
}

function derivativeAndCurvature(points, dt = DT) {
  const px  = points.map(p => p[0]);
  const py  = points.map(p => p[1]);
  const dx  = gradient(px, dt);
  const dy  = gradient(py, dt);
  const ddx = gradient(dx, dt);
  const ddy = gradient(dy, dt);
  const theta = unwrapAngles(dx.map((v, i) => Math.atan2(dy[i], v)));
  const kappaSigned = dx.map((v, i) => {
    const denom = (v ** 2 + dy[i] ** 2) ** 1.5;
    return (v * ddy[i] - dy[i] * ddx[i]) / Math.max(Math.abs(denom), EPS);
  });
  const kappaAbs = kappaSigned.map(Math.abs);
  return { px, py, dx, dy, ddx, ddy, theta, kappaSigned, kappaAbs };
}

function segmentSmoothnessMetrics({ dx, dy, ddx, ddy, theta, kappaSigned }) {
  const c1 = [], c2 = [], g1 = [], kappa = [];
  for (let i = 3; i < theta.length - 4; i++) {
    c1.push(Math.hypot(dx[i+1]-dx[i], dy[i+1]-dy[i]));
    c2.push(Math.hypot(ddx[i+1]-ddx[i], ddy[i+1]-ddy[i]));
    g1.push(Math.abs(theta[i+1]-theta[i]) * 180 / Math.PI);
    kappa.push(Math.abs(kappaSigned[i+1]-kappaSigned[i]));
  }
  return {
    meanC1Difference:        meanFinite(c1),
    meanC2Difference:        meanFinite(c2),
    meanG1AngleDifferenceDeg: meanFinite(g1),
    meanCurvatureDifference: meanFinite(kappa)
  };
}

function globalSmoothnessMetrics(result) {
  const c1=[], c2=[], g1=[], k=[];
  result.segments.forEach(seg => {
    c1.push(seg.metrics.meanC1Difference);
    c2.push(seg.metrics.meanC2Difference);
    g1.push(seg.metrics.meanG1AngleDifferenceDeg);
    k.push(seg.metrics.meanCurvatureDifference);
  });
  const join = joinValidationMetrics(result);
  return {
    meanG0Error:              meanFinite(join.map(r => r.G0Error)),
    meanC1Difference:         meanFinite(c1),
    meanC2Difference:         meanFinite(c2),
    meanG1AngleDifferenceDeg: meanFinite(g1),
    meanCurvatureDifference:  meanFinite(k)
  };
}

export function precomputeCurveData() {
  const results = [];
  for (const curveType of CURVE_TYPES) {
    for (const degree of DEGREES) {
      const t0       = performance.now();
      const segments = BASE_CURVES.map(base => {
        const controlPoints = makeControlPoints(base, degree);
        const points        = evaluateCurve(curveType, degree, controlPoints, T);
        const derivatives   = derivativeAndCurvature(points, DT);
        const metrics       = segmentSmoothnessMetrics(derivatives);
        return { controlPoints, points, derivatives, metrics };
      });
      const result = { curveType, degree, name: `${curveType} Deg ${degree}`, segments, curveTime: (performance.now()-t0)/1000 };
      result.globalMetrics = globalSmoothnessMetrics(result);
      results.push(result);
    }
  }
  return results;
}

export function getResult(results, curveType, degree) {
  return results.find(r => r.curveType === curveType && r.degree === degree);
}

export function joinValidationMetrics(result) {
  return JOIN_PAIRS.map(([a, b], idx) => {
    const segA = result.segments[a-1];
    const segB = result.segments[b-1];
    const pA   = segA.points.at(-1);
    const pB   = segB.points[0];
    const dA   = [segA.derivatives.dx.at(-1), segA.derivatives.dy.at(-1)];
    const dB   = [segB.derivatives.dx[0],     segB.derivatives.dy[0]];
    return { join: idx+1, segmentPair: `${a} → ${b}`, G0Error: dist(pA,pB), tangentAngleAtJoinDeg: vectorAngleDegrees(dA,dB) };
  });
}

export function vectorAngleDegrees(v1, v2) {
  const n1 = Math.hypot(v1[0], v1[1]);
  const n2 = Math.hypot(v2[0], v2[1]);
  if (n1 < EPS || n2 < EPS) return NaN;
  const cos = Math.max(-1, Math.min(1, (v1[0]*v2[0]+v1[1]*v2[1])/(n1*n2)));
  return Math.acos(cos) * 180 / Math.PI;
}

export function curvatureArray(result) {
  const deg    = result.degree;
  const exactT = Array.from({ length: deg+1 }, (_, i) => i/deg);
  const averages = exactT.map(tv => {
    const idx = Math.round(tv / DT);
    return meanFinite(result.segments.map(seg => seg.derivatives.kappaAbs[idx] ?? NaN));
  });
  return { exactT, averages };
}

export function getGlobalValidationSeries(result) {
  const globalT = [], thetaChange = [], kappa = [];
  result.segments.forEach((seg, si) => {
    const { theta, kappaSigned } = seg.derivatives;
    for (let i = 3; i < T.length-3; i++) {
      globalT.push(si + T[i]);
      thetaChange.push(i === 3 ? 0 : Math.abs(theta[i]-theta[i-1]) * 180/Math.PI);
      kappa.push(kappaSigned[i]);
    }
  });
  return { globalT, thetaChange, kappa };
}

export function formatNumber(value, digits = 6) {
  if (!Number.isFinite(value)) return "—";
  if (Math.abs(value) < 1e-10) return "0";
  if (Math.abs(value) >= 1000 || Math.abs(value) < 0.001) return value.toExponential(3);
  return Number(value).toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
}
