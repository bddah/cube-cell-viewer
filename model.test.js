import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parse,
  format,
  section,
  intersection,
  family,
  segment,
  angle,
  project,
} from "./src/model.js";
const p = (h, k, l) => ({ h, k, l, opacity: 0.5, color: "#abcdef" });
test("cubic symmetry and opposite normals", () => {
  for (const [t, count] of [
    [[1, 0, 0], 6],
    [[1, 1, 0], 12],
    [[1, -1, 1], 8],
    [[1, 2, 3], 48],
  ]) {
    assert.equal(family(t).length, count);
    assert.equal(family(t, true).length, count / 2);
  }
});
test("offset sections and clipped lines", () => {
  const a = { ...p(1, 0, 0), offset: 0.5 },
    b = { ...p(0, 1, 0), offset: -1 };
  assert.equal(section({ ...p(1, 1, 1), offset: 2 }).length, 3);
  assert.equal(section({ ...p(1, 1, 1), offset: 3 }).length, 0);
  assert.equal(section(b).length, 4);
  assert.deepEqual(
    segment(a, b).map((q) => q.toArray()),
    [
      [0.5, -1, -1],
      [0.5, -1, 1],
    ],
  );
  assert.equal(segment(a, { ...p(1, 1, 0), offset: -1 }), null);
  assert.equal(segment(a, a), null);
  const data = project({ vectors: [], planes: [a, b] });
  assert.equal(project(data).planes[0].offset, 0.5);
  assert.throws(() => project({ vectors: [], planes: [{ ...a, offset: 2 }] }));
});
test("strict indices and reversible formatting", () => {
  for (const bad of [
    "000",
    "1a2b3",
    "1010",
    "1234",
    "[111",
    "1,,2,3",
    "(111)",
    "0,0,0",
  ])
    assert.equal(parse(bad), null);
  assert.deepEqual(parse("[-12−1]"), [-1, 2, -1]);
  for (const plane of [true, false])
    for (const t of [
      [10, 1, 0],
      [1, -1, 0],
      [-1, 2, -12],
    ])
      assert.deepEqual(parse(format(t, plane), plane), t);
});
test("section polygons on cube edges", () => {
  for (const [plane, size] of [
    [p(1, 0, 0), 4],
    [p(1, 1, 0), 4],
    [p(1, 1, 1), 6],
    [p(-1, 2, 3), 4],
  ]) {
    const points = section(plane);
    assert.equal(points.length, size);
    for (const { x, y, z } of points) {
      assert.ok(Math.abs(plane.h * x + plane.k * y + plane.l * z) < 1e-10);
      assert.equal(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), 1);
    }
  }
});
test("primitive directions and angles", () => {
  assert.deepEqual(intersection(p(2, 2, 2), p(1, -1, 0)), [1, 1, -2]);
  assert.equal(intersection(p(1, 1, 1), p(-1, -1, -1)), null);
  const x = { h: 1, k: 0, l: 0 };
  assert.equal(angle(x, { ...x, h: -1 }), 180);
  assert.equal(angle(x, p(0, 1, 0)), 0);
  assert.equal(angle(p(1, 0, 0), p(-1, 0, 0)), 0);
  assert.equal(angle(x, p(1, 1, 1)).toFixed(4), "35.2644");
});
test("legacy project roundtrip and invalid files", () => {
  const original = JSON.parse(readFileSync("111O_all.json"));
  const data = project(original);
  assert.equal(data.vectors.length, original.vectors.length);
  assert.deepEqual(project(JSON.parse(JSON.stringify(data))), data);
  for (const changes of [
    { planes: null },
    { vectors: [p(0, 0, 0)] },
    { planes: [data.vectors[0]] },
    { camera: {} },
    { hidden: ["1:2"] },
  ])
    assert.throws(() => project({ ...data, ...changes }));
});
