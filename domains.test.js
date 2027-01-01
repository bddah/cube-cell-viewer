import test from "node:test";
import assert from "node:assert/strict";
import { domainPairs } from "./src/domains.js";

test("unique domain pairs, switching angles and neutral (111) walls", () => {
  for (const [phase, count, neutral, angles] of [
    ["100", 15, 6, [90, 180]],
    ["110", 66, 21, [60, 90, 120, 180]],
    ["111", 28, 6, [71, 109, 180]],
  ]) {
    const rows = domainPairs(phase, [1, 1, 1], 1);
    assert.equal(rows.length, count);
    assert.equal(rows.filter((r) => r.neutral).length, neutral);
    assert.deepEqual(
      [...new Set(rows.map((r) => Math.round(r.angle)))].sort((a, b) => a - b),
      angles,
    );
  }
});
test("bound charge sign, magnitude, normal normalization and jump", () => {
  const reversal = (n) =>
    domainPairs("100", n, 0.25).find((r) => r.a[0] === 1 && r.b[0] === -1);
  assert.equal(reversal([2, 0, 0]).charge, 0.5);
  assert.equal(reversal([-1, 0, 0]).charge, -0.5);
  assert.deepEqual(reversal([0, 1, 0]).delta, [-0.5, 0, 0]);
  assert.ok(reversal([0, 1, 0]).neutral);
});
