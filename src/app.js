import { createScene } from "./scene.js";
import { drawStereo } from "./stereo.js";
import { domainPairs } from "./domains.js";
import {
  project,
  parse,
  format,
  indices,
  intersection,
  family,
  section,
  segment,
  angle,
} from "./model.js";
const $ = (id) => document.getElementById(id);
const scene = createScene($("scene"));
let state = project({ vectors: [], planes: [] });
const past = [],
  future = [];
const snapshot = () =>
  structuredClone({ ...state, camera: scene.cameraState() });
function change(update) {
  past.push(snapshot());
  if (past.length > 50) past.shift();
  future.length = 0;
  update();
  render();
}
function restore(next) {
  state = next;
  if (state.camera) scene.restoreCamera(state.camera);
  reset();
}
function travel(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  restore(from.pop());
  render();
}
$("undo").onclick = () => travel(past, future);
$("redo").onclick = () => travel(future, past);
function element(tag, text = "", style = "") {
  const el = document.createElement(tag);
  el.className = style;
  el.textContent = text;
  return el;
}
function button(name, action) {
  const el = element("button", name);
  el.onclick = action;
  return el;
}
function checkbox(name, value, update) {
  const input = element("input");
  input.type = "checkbox";
  input.checked = value;
  input.setAttribute("aria-label", name);
  input.onchange = () => change(() => update(input.checked));
  return input;
}
function notation(t, plane = false) {
  const span = element("span", "", "indices");
  span.title = format(t, plane);
  if (!$("bars").checked) {
    span.textContent = span.title;
    return span;
  }
  const sep = t.some((x) => Math.abs(x) > 9) ? ", " : "";
  span.append(plane ? "(" : "[");
  t.forEach((x, i) => {
    if (i) span.append(sep);
    if (x < 0) {
      const bar = element("span", String(-x), "overbar");
      bar.setAttribute("aria-label", String(x));
      span.append(bar);
    } else span.append(String(x));
  });
  span.append(plane ? ")" : "]");
  return span;
}
function objectLabel(p) {
  const span = notation(indices(p), "opacity" in p);
  if (p.offset) span.append(` n=${p.offset}`);
  return span;
}
$("bars").onchange = render;
const nameOf = (p) =>
  format(indices(p), "opacity" in p) + (p.offset ? ` n=${p.offset}` : "");
const objects = () => [...state.vectors, ...state.planes];
let editing = null;
const planeMode = () => $("type").value === "planes";
function reset() {
  editing = null;
  $("cancel").hidden = true;
  $("type").disabled = false;
  $("indices").value = "";
  $("label").value = "";
  $("error").value = "";
  $("family").checked = false;
  $("familyRow").hidden = false;
  $("offset").value = 0;
  $("offset").disabled = !planeMode();
  $("opacity").value = 0.5;
  $("outline").checked = true;
  $("planeFields").hidden = !planeMode();
  $("vectorFields").hidden = planeMode();
  $("indices").placeholder = planeMode() ? "(111)" : "[111]";
  $("submit").textContent = planeMode() ? "Add plane" : "Add vector";
}
$("cancel").onclick = reset;
$("type").onchange = () => {
  reset();
  $("color").value = planeMode() ? "#e78724" : "#1658bf";
};
function edit(p, type) {
  $("type").value = type;
  reset();
  editing = p.id;
  $("cancel").hidden = false;
  $("type").disabled = true;
  $("submit").textContent = "Apply changes";
  $("familyRow").hidden = true;
  $("indices").value = format(indices(p), planeMode());
  $("offset").value = p.offset ?? 0;
  $("color").value = p.color;
  if (planeMode()) {
    $("opacity").value = p.opacity;
    $("outline").checked = p.cubeIntersectionVisible;
  } else $("label").value = p.labelText;
  $("editor").scrollIntoView({ block: "nearest" });
  $("indices").focus();
}
function error(message) {
  $("error").value = message;
  $("error").scrollIntoView({ block: "nearest" });
}
$("editor").onsubmit = (e) => {
  e.preventDefault();
  const plane = planeMode(),
    list = state[$("type").value];
  const raw = $("indices").value.trim();
  const wrapped = plane ? /^\{(.+)\}$/ : /^(?:<(.+)>|⟨(.+)⟩)$/;
  const match = raw.match(wrapped);
  if (editing && match) return error("Use single indices when editing.");
  const generate = !editing && (match || $("family").checked);
  const t = parse(match ? (match[1] ?? match[2]) : raw, plane);
  if (!t)
    return error("Enter three integers from −9999 to 9999, not all zero.");
  const offset = Number($("offset").value);
  if (plane && !section({ h: t[0], k: t[1], l: t[2], offset }).length)
    return error(
      "No section of positive area. Move the plane closer to the center.",
    );
  const members = generate ? family(t, plane && !offset) : [t];
  if (!editing && list.length + members.length > (plane ? 100 : 500))
    return error("Project limit: 500 vectors and 100 planes.");
  const [h, k, l] = t;
  const fields = {
    h,
    k,
    l,
    color: $("color").value,
    ...(plane
      ? {
          offset,
          opacity: Number($("opacity").value),
          cubeIntersectionVisible: $("outline").checked,
        }
      : { labelText: $("label").value.trim() }),
  };
  change(() => {
    if (editing)
      Object.assign(
        list.find((p) => p.id === editing),
        fields,
      );
    else {
      const ids = new Set(objects().map((p) => p.id));
      let id = 1;
      for (const [h, k, l] of members) {
        while (ids.has(id)) id++;
        list.push({ id: id++, visible: true, ...fields, h, k, l });
      }
    }
    reset();
  });
};
function row(p, type) {
  const el = element("div", "", "row entry");
  const dot = element("span", "", "dot");
  dot.style.background = p.color;
  const title = nameOf(p) + (p.labelText ? " " + p.labelText : "");
  const caption = element("span", "", "grow");
  caption.append(objectLabel(p), p.labelText ? " " + p.labelText : "");
  el.append(
    checkbox(title, p.visible, (v) => (p.visible = v)),
    dot,
    caption,
    button("View", () => {
      showStereo(false);
      scene.view(indices(p));
    }),
    button("Edit", () => edit(p, type)),
    button("Delete", () =>
      change(() => {
        state[type] = state[type].filter((q) => q !== p);
        state.hidden = state.hidden.filter(
          (key) => !key.split(":").includes(String(p.id)),
        );
        if (editing === p.id) reset();
      }),
    ),
  );
  return el;
}
function renderPairs() {
  const pairs = $("pairs");
  pairs.replaceChildren();
  const hidden = new Set(state.hidden);
  state.planes.forEach((a, i) => {
    for (const b of state.planes.slice(i + 1)) {
      const dir = intersection(a, b);
      if (!dir || !segment(a, b)) continue;
      const key = `${a.id}:${b.id}`,
        text = `${nameOf(a)} ∩ ${nameOf(b)}: ${format(dir)}`;
      const label = element("label");
      const check = checkbox(text, !hidden.has(key), (on) => {
        if (on) hidden.delete(key);
        else hidden.add(key);
        state.hidden = [...hidden];
      });
      check.disabled = !a.visible || !b.visible;
      const caption = element("span", "", "grow");
      caption.append(
        objectLabel(a),
        " ∩ ",
        objectLabel(b),
        ": ",
        notation(dir),
      );
      label.append(check, caption);
      pairs.append(label);
    }
  });
  if (!pairs.childElementCount)
    pairs.append(element("small", "No intersection lines inside the cell."));
}
function measure() {
  const [a, b] = ["a", "b"].map((id) =>
    objects().find((p) => p.id === Number($(id).value)),
  );
  $("angle").value =
    a && b ? `${angle(a, b).toFixed(4)}°` : "Add two objects to compare.";
  if (a && b && "opacity" in a !== "opacity" in b) {
    const dot = a.h * b.h + a.k * b.k + a.l * b.l;
    $("angle").value +=
      ` · hu + kv + lw = ${dot}` + (dot === 0 ? " · Parallel to plane" : "");
  }
}
function render() {
  scene.sync(state);
  refreshProjection();
  $("undo").disabled = !past.length;
  $("redo").disabled = !future.length;
  $("mode").value = state.mode;
  $("axes").replaceChildren(
    ...["[100]", "[010]", "[001]"].map((name, i) => {
      const label = element("label");
      label.append(
        checkbox(name, state.axes[i], (v) => (state.axes[i] = v)),
        name,
      );
      return label;
    }),
  );
  for (const type of ["planes", "vectors"]) {
    $(type + "Title").textContent =
      `${type === "planes" ? "Planes" : "Vectors"} (${state[type].length})`;
    $(type).replaceChildren(...state[type].map((p) => row(p, type)));
  }
  renderPairs();
  for (const id of ["a", "b"]) {
    const select = $(id),
      prev = select.value;
    select.replaceChildren(
      ...objects().map(
        (p) => new Option(`#${p.id} ${nameOf(p)} ${p.labelText || ""}`, p.id),
      ),
    );
    select.value = prev;
    if (select.selectedIndex < 0) select.selectedIndex = id === "a" ? 0 : 1;
    select.onchange = measure;
  }
  measure();
}
$("mode").onchange = () => change(() => (state.mode = $("mode").value));
for (const t of [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 1, 0],
  [1, 1, 1],
])
  $("views").append(button(format(t), () => scene.view(t)));
const initial = scene.cameraState();
$("views").append(button("Reset", () => scene.restoreCamera(initial)));
function download(blob, name) {
  const a = element("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function refreshProjection() {
  if ($("scene").hidden)
    drawStereo(
      $("projection"),
      state,
      Number($("side").value),
      $("grid").checked,
    );
}
function showStereo(on) {
  $("scene").hidden = $("views").hidden = $("png").hidden = on;
  $("projection").toggleAttribute("hidden", !on);
  $("stereoTools").hidden = !on;
  $("toggleStereo").setAttribute("aria-pressed", String(on));
  $("toggleStereo").textContent = on ? "3D view" : "Stereogram";
  document.querySelector("footer").textContent = on
    ? "Fixed crystal axes · Hover over a mark for indices · Traces show orientation only"
    : "Drag to rotate · Right-drag to pan · Scroll to zoom";
  refreshProjection();
}
$("toggleStereo").onclick = () => showStereo(!$("scene").hidden);
$("side").onchange = $("grid").onchange = refreshProjection;
$("svg").onclick = () =>
  download(
    new Blob([new XMLSerializer().serializeToString($("projection"))], {
      type: "image/svg+xml",
    }),
    "stereogram.svg",
  );

import { jump, compatible, findWalls } from "./walls.js";
import { traceMap } from "./analytic.js";
function showMap(phase, cut, D, S) {
  const { axes, walls, equal } = traceMap(
    domainPairs(phase, cut, 1),
    cut,
    D,
    S,
  );
  $("analysisMap").hidden = false;
  $("axisCount").value =
    `${walls.length} walls · ${axes.length} axes · ${equal} equal-strain pairs excluded`;
  const plot = $("plot"),
    select = $("azimuth");
  select.replaceChildren(
    ...axes.map((axis, i) => new Option(axis.angle.toFixed(5) + "°", i)),
  );
  $("axisCsv").disabled = select.disabled = !axes.length;
  const lines = [
    "phase,D,S,cut_h,cut_k,cut_l,azimuth_deg,nx,ny,nz,Ax,Ay,Az,Bx,By,Bz,switch_deg",
  ];
  for (const axis of axes)
    for (const { n, pairs } of axis.walls)
      for (const { a, b, angle } of pairs)
        lines.push(
          [
            phase,
            D,
            S,
            ...cut,
            axis.angle,
            ...n.toArray(),
            ...a,
            ...b,
            angle,
          ].join(","),
        );
  $("axisCsv").onclick = () =>
    download(
      new Blob([lines.join("\r\n")], { type: "text/csv" }),
      "traces.csv",
    );
  function draw() {
    plot.replaceChildren();
    $("axisPairs").replaceChildren();
    function mark(tag, attrs) {
      const node = document.createElementNS(plot.namespaceURI, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      plot.append(node);
      return node;
    }
    mark("circle", { r: 96, fill: "#f6f9fb", stroke: "#9baebb" });
    mark("text", { x: 98, y: 3, "font-size": 9 }).textContent = "0°";
    mark("text", { x: -8, y: -100, "font-size": 9 }).textContent = "90°";
    axes.forEach(({ angle, walls }, i) => {
      const active = i === select.selectedIndex;
      const line = mark("line", {
        x1: -96,
        x2: 96,
        y1: 0,
        y2: 0,
        transform: `rotate(${-angle})`,
        stroke: active ? "#ba3325" : "#08716c",
        "stroke-width": active ? 3 : 1.5,
        cursor: "pointer",
      });
      line.onclick = () => {
        select.selectedIndex = i;
        draw();
      };
      if (!active) return;
      for (const { n, pairs } of walls) {
        $("axisPairs").append(
          element(
            "strong",
            `n̂ = (${n
              .toArray()
              .map((x) => +x.toFixed(5))
              .join(", ")})`,
          ),
        );
        for (const pair of pairs)
          $("axisPairs").append(
            element(
              "div",
              `${format(pair.a)} → ${format(pair.b)} · ${+pair.angle.toFixed(2)}°`,
            ),
          );
      }
    });
  }
  select.onchange = draw;
  draw();
}
function analyze() {
  const D = $("diag").valueAsNumber,
    S = $("shear").valueAsNumber;
  const strainOK =
    Number.isFinite(D) &&
    Number.isFinite(S) &&
    Math.max(Math.abs(D), Math.abs(S)) <= 1e6;
  $("wallList").replaceChildren();
  $("wallCount").value = "";
  $("addTraces").disabled = true;
  $("analysisMap").hidden = true;
  $("analytic").disabled = !strainOK;
  $("analytic").onclick = () => {
    const cut = parse($("cut").value, true);
    if (!cut) {
      $("wallCount").value = "Enter a valid cut.";
      return;
    }
    showMap(phase, cut, D, S);
  };
  $("searchWalls").disabled = !strainOK;
  $("searchWalls").onclick = () => {
    const cut = parse($("cut").value, true),
      limit = $("bound").valueAsNumber;
    if (!cut || !Number.isInteger(limit) || limit < 1 || limit > 10) {
      $("wallCount").value =
        "Enter a valid cut and an integer limit from 1 to 10.";
      return;
    }
    const { walls, unrestricted } = findWalls(
      domainPairs(phase, cut, 1),
      cut,
      D,
      S,
      limit,
    );
    const traces = new Map();
    $("wallList").replaceChildren();
    for (const { n, trace, pairs } of walls) {
      const line = element("div", "", "row");
      const select = button(format(n, true), () => {
        $("normal").value = format(n, true);
        analyze();
      });
      line.append(
        select,
        "→",
        trace ? notation(trace) : "parallel",
        `(${pairs.length} pairs)`,
      );
      $("wallList").append(line);
      if (trace) {
        const t = trace.find(Boolean) < 0 ? trace.map((x) => -x) : trace;
        traces.set(t.join(), t);
      }
    }
    $("wallCount").value =
      `${walls.length} walls · ${traces.size} trace axes · ${unrestricted} equal-strain pairs excluded`;
    $("addTraces").disabled = !traces.size;
    $("addTraces").onclick = () => {
      if (
        state.vectors.length + traces.size > 500 ||
        state.planes.length >= 100
      )
        return error("Project limit: 500 vectors and 100 planes.");
      change(() => {
        const ids = new Set(objects().map((p) => p.id));
        let id = 1;
        function item([h, k, l], color) {
          while (ids.has(id)) id++;
          return { id: id++, h, k, l, color, visible: true };
        }
        state.planes.push({
          ...item(cut, "#e78724"),
          offset: 0,
          opacity: 0.35,
          cubeIntersectionVisible: true,
        });
        for (const t of traces.values())
          state.vectors.push({ ...item(t, "#1658bf"), labelText: format(t) });
      });
    };
  };
  const normal = parse($("normal").value, true),
    ps = $("ps").valueAsNumber,
    phase = $("phase").value;
  const valid = strainOK && normal && ps > 0 && ps <= 1e6;
  const all = valid ? domainPairs(phase, normal, ps) : [];
  const neutral = all.filter((r) => r.neutral);
  for (const row of all)
    row.compatible = compatible(jump(row.a, row.b, D, S), normal);
  const rows = ($("neutralOnly").checked ? neutral : all).filter(
    (r) => !$("mechanical").checked || r.compatible,
  );
  $("domainCount").value = valid
    ? `${neutral.length} neutral of ${all.length} pairs · ${rows.length} shown`
    : strainOK
      ? "Enter a nonzero normal and 0 < Pₛ ≤ 10⁶."
      : "Enter finite D and S with magnitudes ≤ 10⁶.";
  $("addPair").disabled = $("csv").disabled = !rows.length;
  $("domainRows").replaceChildren();
  $("domainResult").value = "";
  let selected;
  function choose(row, tr) {
    selected = row;
    $("domainRows").querySelector(".selected")?.classList.remove("selected");
    tr.classList.add("selected");
    $("domainResult").value =
      `${format(row.a)} → ${format(row.b)} · ${row.neutral ? "Neutral" : "Charged"} · ${row.compatible ? "Compatible" : "Incompatible"} · ΔP = (${row.delta.map((x) => +x.toPrecision(5)).join(", ")}) C/m²`;
  }
  for (const row of rows) {
    const tr = element("tr"),
      cell = element("td");
    cell.append(
      button(`${format(row.a)} → ${format(row.b)}`, () => choose(row, tr)),
    );
    tr.append(
      cell,
      element("td", row.angle.toFixed(2) + "°"),
      element("td", String(+row.charge.toPrecision(4))),
    );
    $("domainRows").append(tr);
    if (!selected) choose(row, tr);
  }
  $("domainTable").scrollTop = 0;
  $("addPair").onclick = () => {
    if (state.vectors.length > 498 || state.planes.length >= 100)
      return error("Project limit: 500 vectors and 100 planes.");
    change(() => {
      const ids = new Set(objects().map((p) => p.id));
      let id = 1;
      function item([h, k, l], color) {
        while (ids.has(id)) id++;
        return { id: id++, h, k, l, color, visible: true };
      }
      state.vectors.push(
        { ...item(selected.a, "#1658bf"), labelText: "A" },
        { ...item(selected.b, "#bc294d"), labelText: "B" },
      );
      state.planes.push({
        ...item(normal, "#078377"),
        opacity: 0.35,
        offset: 0,
        cubeIntersectionVisible: true,
      });
    });
  };
  $("csv").onclick = () => {
    const header =
      "phase,Ps_C_m2,h,k,l,Ax,Ay,Az,Bx,By,Bz,angle_deg,dPx_C_m2,dPy_C_m2,dPz_C_m2,sigma_C_m2,neutral,D,S,compatible";
    const lines = rows.map((r) =>
      [
        phase,
        ps,
        ...normal,
        ...r.a,
        ...r.b,
        r.angle,
        ...r.delta,
        r.charge,
        r.neutral,
        D,
        S,
        r.compatible,
      ].join(","),
    );
    download(
      new Blob([[header, ...lines].join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
      "domain-pairs.csv",
    );
  };
}
for (const id of [
  "phase",
  "normal",
  "ps",
  "neutralOnly",
  "mechanical",
  "diag",
  "shear",
  "cut",
  "bound",
])
  $(id).oninput = analyze;
analyze();
$("png").onclick = async () => {
  try {
    download(await scene.png(), "cube.png");
  } catch (e) {
    error(e.message);
  }
};
$("save").onclick = () =>
  download(
    new Blob([JSON.stringify(snapshot(), null, 2)], {
      type: "application/json",
    }),
    "cubeViewerData.json",
  );
$("open").onclick = () => $("file").click();
$("file").onchange = async () => {
  const [file] = $("file").files;
  if (!file) return;
  $("file").value = "";
  try {
    if (file.size > 5 * 1024 * 1024) throw Error("Project exceeds 5 MB.");
    const next = project(JSON.parse(await file.text()));
    change(() => restore(next));
  } catch (e) {
    error(e.message);
  }
};
render();
