import { format, indices } from "./model.js";

const R = 150;
const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const colors = ["#ff0000", "#00ff00", "#0000ff"];

// The projected great circle meets the rim perpendicular to (h,k).
// Its center is R*(h,-k)/(side*l); choose the arc inside the rim.
function trace(h, k, l) {
  const scale = R / Math.hypot(h, k);
  const x = k * scale, y = h * scale;
  const r = R * Math.hypot(h, k, l) / Math.abs(l);
  const arc = l ? `A${r} ${r} 0 0 ${l > 0 ? 1 : 0}` : "L";
  return `M${x} ${y}${arc} ${-x} ${-y}`;
}

function wulff() {
  let d = `M${-R} 0H${R}`;
  for (let deg = -80; deg <= 80; deg += 10) {
    const a = deg * Math.PI / 180;
    const c = Math.cos(a), s = Math.sin(a);
    d += trace(c, 0, s);
    if (!deg) continue;
    // Parallels: y on the unit sphere is constant at sin(latitude).
    const x = R * c, y = -R * s, r = Math.abs(x / s);
    d += `M${-x} ${y}A${r} ${r} 0 0 ${s < 0 ? 1 : 0} ${x} ${y}`;
  }
  return d;
}

export function drawStereo(svg, state, side, grid) {
  function add(tag, attrs, parent = svg) {
    const el = svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }
  svg.setAttribute("viewBox", "-180 -180 360 360");
  svg.replaceChildren();
  add("rect", { x: -180, y: -180, width: 360, height: 360, fill: "white" });
  if (grid) add("path", { d: wulff(), fill: "none", stroke: "#d6dee7" });
  add("circle", { r: R, fill: "none", stroke: "#465569" });
  for (const [x, y, label] of [[167, 5, "+X"], [0, -160, "+Y"]]) {
    add("text", { x, y, fill: "#334155", "font-family": "sans-serif",
      "font-size": 14, "text-anchor": "middle" }).textContent = label;
  }

  const planes = state.planes.filter(p => p.visible);
  for (const p of planes) {
    const attrs = { fill: "none", stroke: p.color, "stroke-width": 2 };
    const line = p.h || p.k
      ? add("path", { ...attrs, d: trace(p.h, p.k, side * p.l) })
      : add("circle", { ...attrs, r: R });
    add("title", {}, line).textContent = format(indices(p), true);
  }

  function mark(t, color, pole = false) {
    const [h, k, l] = t;
    if (!pole && side * l < 0) return;
    // Choose a consistent representative for antipodes on the equator too.
    const sign = pole && (side * l || h || k) < 0 ? -1 : 1;
    const scale = sign * R / (Math.hypot(h, k, l) + Math.abs(l));
    const dot = add("circle", {
      cx: h * scale, cy: -k * scale, r: pole ? 8 : 5,
      fill: pole ? "none" : color, stroke: pole ? color : "#334155",
      "stroke-width": pole ? 2.5 : 1,
    });
    add("title", {}, dot).textContent = format(t, pole);
  }
  for (const p of planes) mark(indices(p), p.color, true);
  axes.forEach((t, i) => { if (state.axes[i]) mark(t, colors[i]); });
  for (const v of state.vectors) if (v.visible) mark(indices(v), v.color);
}
