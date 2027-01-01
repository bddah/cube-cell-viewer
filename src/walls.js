import { intersection } from "./model.js";

// Symmetry-related spontaneous strains, modulo a common isotropic term.
export function strain(v, D, S) {
  return v.map((x, i) => v.map((y, j) => x * y * (i === j ? D : S)));
}
export function jump(a, b, D, S) {
  const A = strain(a, D, S);
  return strain(b, D, S).map((row, i) => row.map((x, j) => x - A[i][j]));
}
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const record = ([h, k, l]) => ({ h, k, l });
// Linearized compatibility: the tangential block of Δε vanishes.
export function compatible(E, n) {
  const u = intersection(
    record(n),
    record(n[0] || n[1] ? [0, 0, 1] : [1, 0, 0]),
  );
  const v = intersection(record(n), record(u));
  const scale = Math.max(...E.flat().map(Math.abs));
  const zero = (x, y) =>
    Math.abs(
      dot(
        x,
        E.map((row) => dot(row, y)),
      ),
    ) <=
    1e-10 * scale * Math.hypot(...x) * Math.hypot(...y);
  return zero(u, u) && zero(u, v) && zero(v, v);
}
export function findWalls(pairs, cut, D, S, limit) {
  const candidates = [];
  for (let h = 0; h <= limit; h++)
    for (let k = -limit; k <= limit; k++)
      for (let l = -limit; l <= limit; l++) {
        const n = [h, k, l];
        if (!(n.find(Boolean) > 0)) continue;
        const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
        if (n.reduce(gcd) === 1) candidates.push(n);
      }
  const walls = new Map();
  let unrestricted = 0;
  for (const { a, b } of pairs) {
    const E = jump(a, b, D, S);
    if (!E.flat().some(Boolean)) {
      unrestricted++;
      continue;
    }
    for (const n of candidates) {
      if (dot(a, n) !== dot(b, n) || !compatible(E, n)) continue;
      const key = n.join();
      if (!walls.has(key))
        walls.set(key, {
          n,
          trace: intersection(record(cut), record(n)),
          pairs: [],
        });
      walls.get(key).pairs.push({ a, b });
    }
  }
  return { walls: [...walls.values()], unrestricted };
}
