import { Vector3 } from "three";
import { jump } from "./walls.js";

// A nonzero compatible traceless strain jump has eigenvalues λ, 0, −λ.
// Its two candidate normals bisect the positive and negative eigenvectors.
export function normals(E) {
  const scale = Math.max(...E.flat().map(Math.abs));
  if (!scale) return [];
  const rows = E.map((r) => new Vector3(...r.map((x) => x / scale)));
  const apply = (v) => new Vector3(...rows.map((r) => r.dot(v)));
  const strongest = (vs) =>
    vs.reduce((a, b) => (a.lengthSq() > b.lengthSq() ? a : b));
  const kernel = strongest(
    rows.map((r, i) => r.clone().cross(rows[(i + 1) % 3])),
  ).normalize();
  if (!kernel.lengthSq() || apply(kernel).length() > 1e-10) return [];
  const lambda = Math.sqrt(rows.reduce((s, r) => s + r.lengthSq(), 0) / 2);
  const plus = strongest(
    rows.map((r) => apply(r).addScaledVector(r, lambda)),
  ).normalize();
  const minus = kernel.cross(plus).normalize();
  return [1, -1].map((sign) =>
    plus.clone().addScaledVector(minus, sign).normalize(),
  );
}
const sameAxis = (a, b) => a.clone().cross(b).length() < 1e-9;
export function traceMap(pairs, cut, D, S) {
  const z = new Vector3(...cut).normalize();
  const x = new Vector3(1, 0, 0).projectOnPlane(z);
  if (x.length() < 1e-10) x.set(0, 1, 0);
  x.normalize();
  const y = z.clone().cross(x);
  const axes = [],
    walls = [];
  let equal = 0;
  for (const pair of pairs) {
    const { a, b } = pair,
      E = jump(a, b, D, S);
    if (!E.flat().some(Boolean)) {
      equal++;
      continue;
    }
    const delta = new Vector3(...b).sub(new Vector3(...a));
    for (const n of normals(E)) {
      if (Math.abs(n.dot(delta)) > 1e-10 * delta.length()) continue;
      let wall = walls.find((w) => sameAxis(n, w.n));
      if (!wall) {
        wall = { n, pairs: [] };
        walls.push(wall);
        const t = z.clone().cross(n);
        if (t.length() > 1e-9) {
          t.normalize();
          let axis = axes.find((r) => sameAxis(t, r.t));
          if (!axis) {
            const angle =
              ((Math.atan2(t.dot(y), t.dot(x)) * 180) / Math.PI + 180) % 180;
            axis = { t, angle: angle > 180 - 1e-9 ? 0 : angle, walls: [] };
            axes.push(axis);
          }
          axis.walls.push(wall);
        }
      }
      wall.pairs.push(pair);
    }
  }
  return { axes: axes.sort((a, b) => a.angle - b.angle), walls, equal, x, y };
}
