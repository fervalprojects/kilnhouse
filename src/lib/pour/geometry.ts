import * as THREE from "three";
import { BOTTOM, radiusAt, WALL } from "./glass";

const between = (from: number, to: number, steps: number) =>
  Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);

/** Three lathes: the outside with its rolled rim, the inside, and the beer that fills it. */
export function createGlassGeometries(segments: number) {
  const point = (x: number, y: number) => new THREE.Vector2(x, y);
  const roll = WALL / 2;
  const rim = radiusAt(1) - roll;
  const outside = [
    point(0, 0),
    point(radiusAt(0) - 0.022, 0),
    point(radiusAt(0) - 0.007, 0.006),
    point(radiusAt(0), 0.022),
    ...between(0.04, 1 - roll * 2, 48).map((y) => point(radiusAt(y), y)),
    ...between(0, Math.PI, 8).map((a) => point(rim + Math.cos(a) * roll * 1.25, 1 - roll + Math.sin(a) * roll)),
  ];
  const inside = between(1 - roll * 2, BOTTOM + 0.012, 48).map((y) => point(radiusAt(y) - WALL, y));
  inside.push(point(radiusAt(BOTTOM) - WALL - 0.02, BOTTOM), point(0, BOTTOM));
  const beer = [
    point(0, BOTTOM + 0.001),
    point(radiusAt(BOTTOM) - WALL - 0.022, BOTTOM + 0.001),
    ...between(BOTTOM + 0.014, 1, 48).map((y) => point(radiusAt(y) - WALL - 0.002, y)),
  ];
  return {
    outside: new THREE.LatheGeometry(outside, segments),
    inside: new THREE.LatheGeometry(inside, segments),
    beer: new THREE.LatheGeometry(beer, segments),
  };
}
