import { family } from "./model.js";

// Ideal pseudocubic variants with the same spontaneous polarization magnitude.
export function domainPairs(phase, normal, ps) {
  const variants = family(phase.split("").map(Number));
  const scale = ps / Math.hypot(...variants[0]);
  const pairs = [];
  for (const [i, a] of variants.entries())
    for (const b of variants.slice(i + 1)) {
      const diff = b.map((x, j) => x - a[j]);
      const dot = diff.reduce((s, x, j) => s + x * normal[j], 0);
      const cosine =
        a.reduce((s, x, j) => s + x * b[j], 0) /
        a.reduce((s, x) => s + x * x, 0);
      pairs.push({
        a,
        b,
        angle: (Math.acos(cosine) * 180) / Math.PI,
        delta: diff.map((x) => x * scale),
        neutral: dot === 0,
        charge: dot === 0 ? 0 : (-dot * scale) / Math.hypot(...normal),
      });
    }
  return pairs;
}
