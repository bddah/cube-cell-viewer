import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { domainPairs } from "./src/domains.js";
import { jump, compatible, findWalls } from "./src/walls.js";

test("tetragonal 90 degree twin and equal strain reversal", () => {
  const E = jump([1, 0, 0], [0, 1, 0], 1, 1);
  assert.ok(compatible(E, [1, 1, 0]));
  assert.ok(compatible(E, [1, -1, 0]));
  assert.ok(!compatible(E, [1, 0, 0]));
  assert.ok(compatible(jump([1, 0, 0], [-1, 0, 0], 1, 1), [1, 2, 3]));
});
test("compare unoriented (111) traces with 111O_all", () => {
  const key = (t) => (t.find(Boolean) < 0 ? t.map((x) => -x) : t).join();
  const { walls, unrestricted } = findWalls(
    domainPairs("110", [1, 1, 1], 1),
    [1, 1, 1],
    1,
    1,
    4,
  );
  const ref = JSON.parse(readFileSync("111O_all.json"));
  const expected = new Set(
    ref.vectors
      .filter(({ h, k, l }) => h + k + l === 0)
      .map(({ h, k, l }) => key([h, k, l])),
  );
  const actual = new Set(walls.filter((w) => w.trace).map((w) => key(w.trace)));
  assert.equal(unrestricted, 6);
  assert.deepEqual(actual, expected);
});
