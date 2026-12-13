import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number];

function polygon(points: Point[]) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}

export function disc(radiusX: number, radiusY = radiusX, x = 0, y = 0) {
  return new THREE.Shape().absellipse(x, y, radiusX, radiusY, 0, Math.PI * 2, false, 0) as THREE.Shape;
}

/** An arc of constant thickness with round ends, opening downwards: a brow. */
export function arch(radius: number, halfAngle: number, thickness: number) {
  const outer = radius + thickness / 2;
  const inner = radius - thickness / 2;
  const from = Math.PI / 2 - halfAngle;
  const to = Math.PI / 2 + halfAngle;
  const end = (angle: number): Point => [Math.cos(angle) * radius, Math.sin(angle) * radius - radius];
  const shape = new THREE.Shape();
  shape.absarc(0, -radius, outer, from, to, false);
  shape.absarc(...end(to), thickness / 2, to, to + Math.PI, false);
  shape.absarc(0, -radius, inner, to, from, true);
  shape.absarc(...end(from), thickness / 2, from + Math.PI, from + Math.PI * 2, false);
  return shape;
}

/** Half-moon smile, `width` across, with its corners at `y`. */
export function grin(width: number, depth: number, y = 0) {
  const w = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w, y);
  shape.quadraticCurveTo(0, y - depth * 0.35, w, y);
  shape.bezierCurveTo(w * 0.9, y - depth * 1.25, -w * 0.9, y - depth * 1.25, -w, y);
  return shape;
}

/** Pointed at +y, round at the bottom. */
export function teardrop(size = 1) {
  const s = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, s * 1.5);
  shape.bezierCurveTo(s * 0.25, s * 0.75, s * 0.8, s * 0.35, s * 0.8, -s * 0.2);
  shape.bezierCurveTo(s * 0.8, -s * 1.25, -s * 0.8, -s * 1.25, -s * 0.8, -s * 0.2);
  shape.bezierCurveTo(-s * 0.8, s * 0.35, -s * 0.25, s * 0.75, 0, s * 1.5);
  return shape;
}

export function star(points: number, inner: number, size = 1) {
  const corners = Array.from({ length: points * 2 }, (_, i): Point => {
    const radius = (i % 2 ? inner : 1) * (size / 2);
    const angle = Math.PI / 2 + (i * Math.PI) / points;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  return polygon(corners);
}

export function bolt(size = 1) {
  const corners: Point[] = [[0.12, 0.6], [-0.3, -0.06], [-0.04, -0.06], [-0.14, -0.6], [0.32, 0.12], [0.05, 0.12], [0.3, 0.6]];
  return polygon(corners.map(([x, y]) => [x * size, y * size]));
}

export function heart(size = 1) {
  const s = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -s);
  shape.bezierCurveTo(-s * 1.5, -s * 0.05, -s * 0.95, s * 1.15, 0, s * 0.45);
  shape.bezierCurveTo(s * 0.95, s * 1.15, s * 1.5, -s * 0.05, 0, -s);
  return shape;
}

/** Six arms with two barbs each. `thickness` is the width of the strokes. */
export function snowflake(size: number, thickness: number) {
  const shapes: THREE.Shape[] = [];
  const stroke = (from: Point, to: Point, angle: number) => {
    const along = new THREE.Vector2(to[0] - from[0], to[1] - from[1]).normalize();
    const side = new THREE.Vector2(-along.y, along.x).multiplyScalar(thickness / 2);
    along.multiplyScalar(thickness / 2);
    const corners = [
      new THREE.Vector2(...from).add(side).sub(along),
      new THREE.Vector2(...from).sub(side).sub(along),
      new THREE.Vector2(...to).sub(side).add(along),
      new THREE.Vector2(...to).add(side).add(along),
    ];
    shapes.push(new THREE.Shape(corners.map((corner) => corner.rotateAround(new THREE.Vector2(), angle))));
  };
  const r = size / 2;
  for (let arm = 0; arm < 6; arm++) {
    const angle = (arm * Math.PI) / 3;
    stroke([0, 0], [0, r], angle);
    stroke([0, r * 0.55], [r * 0.26, r * 0.82], angle);
    stroke([0, r * 0.55], [-r * 0.26, r * 0.82], angle);
  }
  return shapes;
}

/** Merges flat coloured layers, first at the back, into one geometry with vertex colours.
 *  Draw it without depth testing: the layers are coplanar and rely on their order. */
export function layers(...parts: { shape: THREE.Shape | THREE.Shape[]; color: string }[]) {
  const geometries = parts.map(({ shape, color }) => {
    const geometry = new THREE.ShapeGeometry(shape, 24);
    const { r, g, b } = new THREE.Color(color);
    const count = geometry.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.deleteAttribute("uv");
    geometry.deleteAttribute("normal");
    return geometry;
  });
  const merged = mergeGeometries(geometries)!;
  geometries.forEach((geometry) => geometry.dispose());
  return merged;
}
