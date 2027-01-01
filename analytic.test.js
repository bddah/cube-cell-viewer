import test from "node:test";
import assert from "node:assert/strict";
import { domainPairs } from "./src/domains.js";
import { findWalls, jump } from "./src/walls.js";
import { normals, traceMap } from "./src/analytic.js";
import { Vector3 } from "three";
test("analytical normals cover reference integer walls and trace axes", () => {
  const cut = [1, 1, 1];
  for (const phase of ["100", "110", "111"]) {
    const pairs = domainPairs(phase, cut, 1),
      map = traceMap(pairs, cut, 1, 1);
    const ref = findWalls(pairs, cut, 1, 1, 4);
    assert.equal(map.walls.length, ref.walls.length);
    for (const w of ref.walls) {
      const n = new Vector3(...w.n).normalize();
      assert.ok(map.walls.some((r) => r.n.clone().cross(n).length() < 1e-9));
    }
    if (phase === "110") assert.equal(map.axes.length, 12);
    for (const r of map.axes) assert.ok(r.angle >= 0 && r.angle < 180);
  }
});
test("irrational strain ratio: tangential strain vanishes for both solutions", () => {
  const E = jump([1, 1, 0], [1, 0, 1], Math.SQRT2, 1);
  const ns = normals(E);
  assert.equal(ns.length, 2);
  for (const n of ns) {
    const u = new Vector3(1, 0, 0).projectOnPlane(n).normalize(),
      v = n.clone().cross(u);
    for (const a of [u, v])
      for (const b of [u, v])
        assert.ok(
          Math.abs(
            a.dot(new Vector3(...E.map((row) => new Vector3(...row).dot(b)))),
          ) < 1e-10,
        );
  }
  const pairs = domainPairs("110", [1, 0, 0], 1);
  const map = traceMap(pairs, [1, 0, 0], Math.SQRT2, 1);
  assert.ok(
    map.walls.length >
      findWalls(pairs, [1, 0, 0], Math.SQRT2, 1, 4).walls.length,
  );
  assert.deepEqual(map.x.toArray(), [0, 1, 0]);
  assert.equal(traceMap(pairs, [1, 0, 0], 0, 0).equal, 66);
});
