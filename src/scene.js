import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { section, segment } from "./model.js";

function label(text, color) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const font = "bold 48px Arial, sans-serif";
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 16;
  canvas.height = 72;
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#fff";
  ctx.strokeText(text, 8, 36);
  ctx.fillStyle = color;
  ctx.fillText(text, 8, 36);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.scale.set(canvas.width / 400, canvas.height / 400, 1);
  sprite.renderOrder = 3;
  return sprite;
}

function fitCube(v) {
  return v.divideScalar(
    Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) || 1,
  );
}

function arrow({ h, k, l, color, labelText }, mode) {
  const tip = new THREE.Vector3(h, k, l);
  if (mode === "unit") tip.normalize();
  if (mode === "fit") fitCube(tip);
  const dir = tip.clone().normalize();
  const result = new THREE.ArrowHelper(
    dir,
    new THREE.Vector3(),
    tip.length(),
    color,
    0.1,
    0.05,
  );
  if (labelText) {
    const sprite = label(labelText, color);
    sprite.position.set(0, tip.length() + 0.17, 0);
    result.add(sprite);
  }
  return result;
}

function dashed(points, color) {
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineDashedMaterial({
      color,
      dashSize: 0.1,
      gapSize: 0.05,
      transparent: true,
      depthWrite: false,
    }),
  );
  line.computeLineDistances();
  line.renderOrder = 1;
  return line;
}

function polygon(plane) {
  const points = section(plane);
  if (points.length < 3) return null;
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const triangles = [];
  for (let i = 2; i < points.length; i++) triangles.push(0, i - 1, i);
  geometry.setIndex(triangles);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: plane.color,
      opacity: plane.opacity,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  if (plane.cubeIntersectionVisible)
    mesh.add(dashed([...points, points[0]], plane.color));
  return mesh;
}

function pairLine(a, b) {
  const points = segment(a, b);
  if (!points) return null;
  return dashed(
    points,
    new THREE.Color(a.color).lerp(new THREE.Color(b.color), 0.5),
  );
}

function remove(root) {
  if (!root) return;
  root.removeFromParent();
  root.traverse((node) => {
    // Three shares sprite and ArrowHelper geometries across instances.
    if (!node.isSprite && !(node.parent instanceof THREE.ArrowHelper)) {
      node.geometry?.dispose();
    }
    node.material?.map?.dispose();
    node.material?.dispose();
  });
}

export function createScene(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffffff);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.appendChild(renderer.domElement);
  const camera = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.01, 1000);
  camera.position.set(5, 5, 5);
  const box = new THREE.BoxGeometry(2, 2, 2);
  scene.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color: 0 }),
    ),
  );
  box.dispose();
  const axes = ["#ff0000", "#00ff00", "#0000ff"].map((color, i) => {
    const [h, k, l] = new THREE.Vector3().setComponent(i, 1).toArray();
    const axis = arrow({ h, k, l, color, labelText: `[${h}${k}${l}]` });
    scene.add(axis);
    return axis;
  });

  let frame = 0;
  function invalidate() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
  }

  function resize() {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const scale = 3 / Math.min(w, h);
    camera.left = -w * scale;
    camera.right = w * scale;
    camera.top = h * scale;
    camera.bottom = -h * scale;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    invalidate();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const cache = new Map();
  function sync({ vectors, planes, axes: enabled, mode, hidden }) {
    const active = new Set();
    function keep(key, inputs, create) {
      active.add(key);
      const signature = JSON.stringify(inputs);
      const old = cache.get(key);
      if (old?.signature === signature) return;
      remove(old?.object);
      const object = create();
      if (object) scene.add(object);
      cache.set(key, { signature, object });
    }
    axes.forEach((axis, i) => {
      axis.visible = enabled[i];
    });
    for (const v of vectors) {
      if (v.visible) keep(`v${v.id}`, [v, mode], () => arrow(v, mode));
    }
    const excluded = new Set(hidden);
    for (let i = 0; i < planes.length; i++) {
      const a = planes[i];
      if (!a.visible) continue;
      keep(`p${a.id}`, a, () => polygon(a));
      for (let j = i + 1; j < planes.length; j++) {
        const b = planes[j];
        const key = `${a.id}:${b.id}`;
        if (!b.visible || excluded.has(key)) continue;
        keep(
          key,
          [a.h, a.k, a.l, a.offset, a.color, b.h, b.k, b.l, b.offset, b.color],
          () => pairLine(a, b),
        );
      }
    }
    for (const [key, entry] of cache) {
      if (active.has(key)) continue;
      remove(entry.object);
      cache.delete(key);
    }
    invalidate();
  }

  let controls = new OrbitControls(camera, renderer.domElement);
  controls.addEventListener("change", invalidate);
  function cameraState() {
    return {
      position: camera.position.toArray(),
      target: controls.target.toArray(),
      zoom: camera.zoom,
      up: camera.up.toArray(),
    };
  }

  function restoreCamera({ position, target, zoom, up }) {
    // OrbitControls r148 captures the up direction at construction.
    controls.dispose();
    camera.up.fromArray(up);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.addEventListener("change", invalidate);
    camera.position.fromArray(position);
    controls.target.fromArray(target);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    controls.update();
    invalidate();
  }

  function view(indices) {
    const direction = new THREE.Vector3(...indices).normalize();
    if (!direction.lengthSq()) return;
    const up =
      Math.abs(direction.y) > 0.99999
        ? [0, 0, -Math.sign(direction.y)]
        : [0, 1, 0];
    restoreCamera({
      position: direction.multiplyScalar(Math.sqrt(75)).toArray(),
      target: [0, 0, 0],
      zoom: camera.zoom,
      up,
    });
  }

  function png() {
    return new Promise((resolve, reject) => {
      const ratio = renderer.getPixelRatio();
      try {
        renderer.setPixelRatio(2);
        renderer.render(scene, camera);
        renderer.domElement.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error("PNG export failed")),
          "image/png",
        );
      } finally {
        renderer.setPixelRatio(ratio);
        invalidate();
      }
    });
  }

  return { sync, view, cameraState, restoreCamera, png };
}
