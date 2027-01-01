import test from "node:test";
import assert from "node:assert/strict";
import { drawStereo } from "./src/stereo.js";

const item = (h, k, l, visible = true) => ({ h, k, l, visible, color: "#123456" });
function render(state, side = 1, grid = false) {
  const svg = {
    ownerDocument: { createElementNS: (_, tag) => ({
      tag,
      setAttribute(key, value) { this[key] = String(value); },
      append(title) { this.title = title; },
    }) },
    setAttribute() {},
    replaceChildren() { this.children = []; },
    append(el) { this.children.push(el); },
  };
  drawStereo(svg, { axes: [], vectors: [], planes: [], ...state }, side, grid);
  return svg.children;
}

test("directed vectors, visibility and fixed XY frame on both hemispheres", () => {
  const state = { axes: [true, true, true], vectors: [item(3, 0, 4), item(0, 3, -4), item(-1, 0, 0, false)] };
  const dots = side => render(state, side).filter(e => e.cx).map(e => [e.title.textContent, +e.cx, +e.cy]);
  const rim = [["[100]", 150, 0], ["[010]", 0, -150]];
  assert.deepEqual(dots(1), [...rim, ["[001]", 0, 0], ["[304]", 50, 0]]);
  assert.deepEqual(dots(-1), [...rim, ["[03-4]", 0, -50]]);
});

test("antipodal poles coincide and the great circle bows away from the pole", () => {
  const planes = [item(3, 0, 4), item(-3, 0, -4), item(0, 1, 0, false)];
  for (const side of [1, -1]) {
    const nodes = render({ planes }, side);
    assert.deepEqual(nodes.filter(e => e.cx).map(e => +e.cx), [50 * side, 50 * side]);
    assert.equal(nodes.find(e => e.d).d, `M0 150A187.5 187.5 0 0 ${side > 0 ? 1 : 0} 0 -150`);
  }
});

test("vertical and horizontal planes trace a diameter and the rim; grid is optional", () => {
  const nodes = render({ planes: [item(1, 0, 0), item(0, 0, 1)] });
  assert.deepEqual(nodes.filter(e => e.d).map(e => e.d), ["M0 150L 0 -150"]);
  assert.equal(nodes.find(e => e.title?.textContent === "(001)").r, "150");
  const net = render({}, 1, true).find(e => e.d).d;
  assert.equal(net.match(/A/g).length, 32);
  assert.doesNotMatch(net, /NaN|Infinity/);
});
