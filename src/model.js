import { Vector3 } from "three";

export const indices = ({ h, k, l }) => [h, k, l];
const valid = (t) =>
  t.every((x) => Number.isInteger(x) && Math.abs(x) <= 9999) && t.some(Boolean);
export function parse(text, plane = false) {
  let s = text.trim().replaceAll("−", "-");
  if (s.startsWith(plane ? "(" : "[") && s.endsWith(plane ? ")" : "]"))
    s = s.slice(1, -1).trim();
  const compact = /^([+-]?\d)([+-]?\d)([+-]?\d)$/.exec(s);
  const parts = compact ? compact.slice(1) : s.split(/\s*,\s*|\s+/);
  if (parts.length !== 3 || !parts.every((x) => /^[+-]?\d+$/.test(x)))
    return null;
  const t = parts.map((x) => Number(x) || 0);
  return valid(t) ? t : null;
}
export function format(t, plane = false) {
  const s = t.join(t.some((x) => Math.abs(x) > 9) ? ", " : "");
  return plane ? `(${s})` : `[${s}]`;
}
const vector = (p) => new Vector3(...indices(p));
export function intersection(a, b) {
  const t = vector(a).cross(vector(b)).toArray();
  const gcd = (x, y) => (y ? gcd(y, x % y) : Math.abs(x));
  const divisor = t.reduce(gcd);
  return divisor ? t.map((x) => x / divisor || 0) : null;
}
export function angle(a, b) {
  const degrees = (vector(a).angleTo(vector(b)) * 180) / Math.PI;
  const acute = Math.min(degrees, 180 - degrees);
  if ("opacity" in a !== "opacity" in b) return 90 - acute;
  return "opacity" in a ? acute : degrees;
}

export function family(t, plane = false) {
  const unique = new Map();
  for (const order of ["012", "021", "102", "120", "201", "210"]) {
    for (let mask = 0; mask < 8; mask++) {
      const v = [...order].map(
        (j, i) => Math.abs(t[j]) * (mask & (1 << i) ? -1 : 1) || 0,
      );
      if (plane && v.find(Boolean) < 0) continue;
      unique.set(v.join(","), v);
    }
  }
  return [...unique.values()];
}

// Solve both equations with the dominant line coordinate fixed at zero,
// then clip the line against the three cube slabs.
export function segment(a, b) {
  const n = vector(a),
    m = vector(b),
    d = n.clone().cross(m);
  const axis = d.toArray().map(Math.abs);
  const i = axis.indexOf(Math.max(...axis));
  if (!axis[i]) return null;
  const j = (i + 1) % 3,
    k = (i + 2) % 3,
    A = a.offset ?? 0,
    B = b.offset ?? 0;
  const origin = new Vector3()
    .setComponent(
      j,
      (A * m.getComponent(k) - B * n.getComponent(k)) / d.getComponent(i),
    )
    .setComponent(
      k,
      (B * n.getComponent(j) - A * m.getComponent(j)) / d.getComponent(i),
    );
  d.divideScalar(axis[i]);
  let lo = -1,
    hi = 1;
  for (const index of [j, k]) {
    const x = origin.getComponent(index),
      v = d.getComponent(index);
    if (!v) {
      if (Math.abs(x) > 1 + 1e-12) return null;
      continue;
    }
    const u = (-1 - x) / v,
      w = (1 - x) / v;
    lo = Math.max(lo, Math.min(u, w));
    hi = Math.min(hi, Math.max(u, w));
  }
  return hi - lo > 1e-12
    ? [lo, hi].map((t) => origin.clone().addScaledVector(d, t))
    : null;
}

// Solve one coordinate on each of the 12 edges.
export function section(p) {
  const n = vector(p),
    points = [];
  for (let i = 0; i < 3; i++) {
    if (!n.getComponent(i)) continue;
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const point = new Vector3()
          .setComponent((i + 1) % 3, x)
          .setComponent((i + 2) % 3, y);
        const z = ((p.offset ?? 0) - point.dot(n)) / n.getComponent(i);
        point.setComponent(i, z);
        if (Math.abs(z) <= 1 && !points.some((q) => q.equals(point)))
          points.push(point);
      }
  }
  if (points.length < 3) return [];
  const center = points
    .reduce((sum, q) => sum.add(q), new Vector3())
    .divideScalar(points.length);
  const u = points[0].clone().sub(center).normalize(),
    v = n.cross(u).normalize();
  const azimuth = (q) => {
    const r = q.clone().sub(center);
    return Math.atan2(r.dot(v), r.dot(u));
  };
  return points.sort((a, b) => azimuth(a) - azimuth(b));
}

export function project(data) {
  function check(ok) {
    if (!ok)
      throw Error(
        "Invalid or unsupported project. Check indices and settings.",
      );
  }
  check(data && [undefined, 2].includes(data.version));
  const {
    vectors,
    planes,
    axes = [true, true, true],
    mode = "original",
    hidden = [],
    camera,
  } = data;
  check(
    Array.isArray(vectors) &&
      Array.isArray(planes) &&
      vectors.length <= 500 &&
      planes.length <= 100,
  );
  const triple = (t) => Array.isArray(t) && t.length === 3;
  check(
    triple(axes) &&
      axes.every((x) => typeof x === "boolean") &&
      ["original", "fit", "unit"].includes(mode),
  );
  if (camera !== undefined) {
    check(
      camera &&
        [camera.position, camera.target, camera.up].every(
          (t) =>
            triple(t) &&
            t.every((x) => Number.isFinite(x) && Math.abs(x) < 1e7),
        ),
    );
    check(
      Number.isFinite(camera.zoom) &&
        camera.zoom > 0 &&
        new Vector3(...camera.up).lengthSq() > 0 &&
        new Vector3(...camera.position).distanceTo(
          new Vector3(...camera.target),
        ) > 0,
    );
  }
  const ids = new Set();
  function item(p, plane, i) {
    check(
      p &&
        valid(indices(p)) &&
        typeof p.color === "string" &&
        /^#[\da-f]{6}$/i.test(p.color),
    );
    const {
      h,
      k,
      l,
      color,
      visible = true,
      labelText = "",
      opacity = 0.5,
      cubeIntersectionVisible = true,
    } = p;
    const id = data.version === 2 ? p.id : i + 1 + (plane ? vectors.length : 0);
    check(Number.isSafeInteger(id) && id > 0 && id < 1e10 && !ids.has(id));
    ids.add(id);
    if (plane && p.offset !== undefined)
      check(Number.isFinite(p.offset) && section(p).length >= 3);
    check(
      typeof visible === "boolean" &&
        typeof cubeIntersectionVisible === "boolean" &&
        typeof labelText === "string" &&
        labelText.length <= 128 &&
        Number.isFinite(opacity) &&
        opacity >= 0 &&
        opacity <= 1,
    );
    return {
      id,
      h,
      k,
      l,
      color,
      visible,
      ...(plane
        ? { opacity, cubeIntersectionVisible, offset: p.offset ?? 0 }
        : { labelText }),
    };
  }
  const result = {
    version: 2,
    axes,
    mode,
    hidden,
    camera,
    vectors: vectors.map((p, i) => item(p, false, i)),
    planes: planes.map((p, i) => item(p, true, i)),
  };
  const order = new Map(result.planes.map((p, i) => [String(p.id), i]));
  check(
    Array.isArray(hidden) &&
      hidden.length <= 4950 &&
      hidden.every((key) => {
        if (typeof key !== "string") return false;
        const [a, b, ...rest] = key.split(":");
        return !rest.length && order.get(a) < order.get(b);
      }),
  );
  result.hidden = [...new Set(hidden)];
  return result;
}
