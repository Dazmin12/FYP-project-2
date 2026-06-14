export const DT = 0.01;
export const T = Array.from({ length: 101 }, (_, i) => +(i * DT).toFixed(2));

export const STRAIGHT_LINES = [
  [2.5, 6.7],
  [2.4, 5.5],
  [2.55, 4.5],
  [3.7, 4.3]
];

export const EXTRA_LINES = [
  [2.4, 5.5],
  [3.25, 5.67]
];

export const BASE_CURVES = [
  [[2.5, 10.5], [3.5, 8.00], [2.5, 6.70]],
  [[3.7, 4.30], [4.4, 4.67], [4.2, 5.10]],
  [[4.2, 5.10], [4.2, 5.67], [3.25, 5.67]],
  [[3.25, 5.67], [4.6, 7.00], [4.51, 9.50]],
  [[4.51, 9.50], [4.0, 11.0], [2.5, 10.5]]
];

export const CURVE_TYPES = ["Bezier", "NB1"];
export const DEGREES = [2, 3, 4, 5];
export const JOIN_PAIRS = [[2, 3], [3, 4], [4, 5], [5, 1]];

export const COLORS = {
  Bezier: { 2: "#1f6f4a", 3: "#315a9d", 4: "#b96b2c", 5: "#7c3f98" },
  NB1:    { 2: "#d64545", 3: "#168995", 4: "#9b842a", 5: "#e07a30" },
  straight: "#111827",
  control:  "#111827",
  grid:     "#dbe4ee",
  muted:    "#64748b"
};

// Portrait orientation — taller than wide so chair reads upright
export const VIEW_BOX = { xMin: 1.8, xMax: 5.6, yMin: 3.8, yMax: 12.4 };
export const VALIDATION_BOX = { xMin: 1.8, xMax: 5.0, yMin: 3.8, yMax: 11.5 };

export const FORMULA = {
  Bezier: {
    2: "P(t) = (1−t)²P₀ + 2t(1−t)P₁ + t²P₂",
    3: "P(t) = (1−t)³P₀ + 3t(1−t)²P₁ + 3t²(1−t)P₂ + t³P₃",
    4: "P(t) = (1−t)⁴P₀ + 4t(1−t)³P₁ + 6t²(1−t)²P₂ + 4t³(1−t)P₃ + t⁴P₄",
    5: "P(t) = Σ C(5,i) tⁱ(1−t)⁵⁻ⁱ Pᵢ"
  },
  NB1: {
    2: "N(t) = [N₀P₀ + N₁P₁ + N₂P₂] / ΣNᵢ",
    3: "N(t) = [N₀P₀ + N₁P₁ + N₂P₂ + N₃P₃] / ΣNᵢ",
    4: "N(t) = [N₀P₀ + N₁P₁ + N₂P₂ + N₃P₃ + N₄P₄] / ΣNᵢ",
    5: "N(t) = [N₀P₀ + … + N₅P₅] / ΣNᵢ"
  }
};

export const INFO = {
  Bezier: {
    2: { title: "Quadratic Bézier", body: "3 control points. The simplest smooth curve — great for a gentle seat edge or basic ergonomic transition." },
    3: { title: "Cubic Bézier", body: "4 control points. Strong lumbar and thoracic control without extra complexity." },
    4: { title: "Quartic Bézier", body: "5 control points. Extra flexibility for seamless seat-to-back transitions." },
    5: { title: "Quintic Bézier", body: "6 control points. Maximum flexibility for compound ergonomic curvature." }
  },
  NB1: {
    2: { title: "NB1 Degree 2", body: "3 points, NB1 basis. Similar quadratic profile to Bézier with different local shape behaviour." },
    3: { title: "NB1 Degree 3", body: "4 points. Cubic flexibility with the NB1 polynomial structure for direct comparison." },
    4: { title: "NB1 Degree 4", body: "5 points. Broader local influence — easier to observe how each point pulls the curve." },
    5: { title: "NB1 Degree 5", body: "6 points. Highest NB1 option. Compare directly against quintic Bézier." }
  }
};
