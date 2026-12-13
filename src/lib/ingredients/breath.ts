import * as THREE from "three";
import type { BeerId } from "@/data/beers";
import { bolt, disc, heart, layers, snowflake, star, teardrop } from "./shapes";

/** Filling the cheeks, then blowing. A particle lives on for a while after that. */
export const PUFF_S = 0.4;
export const BLOW_S = 1.9;
const LIFE_S = 1.15;
export const BREATH_S = PUFF_S + BLOW_S + LIFE_S;

type Particle = {
  geometry: () => THREE.BufferGeometry;
  /** Share of the particles, 0 to 1. */
  share: number;
  /** In can heights. */
  size: number;
  /** Radians per second, either way; "forward" points the tip where it flies. */
  spin: number | "forward";
  opacity?: number;
  /** Flickers like lightning. */
  flicker?: boolean;
};

type Breath = {
  /** Drift at the end of its life, in can heights. */
  lift: number;
  /** Half-width of the stream at its far end, in can heights. */
  spread: number;
  particles: Particle[];
};

const breaths: Record<BeerId, Breath> = {
  ember: {
    lift: 0.16,
    spread: 0.2,
    particles: [
      {
        geometry: () =>
          layers(
            { shape: teardrop(1), color: "#e8361a" },
            { shape: teardrop(0.72), color: "#ff8a1f" },
            { shape: teardrop(0.42), color: "#ffe27a" },
          ),
        share: 0.8,
        size: 0.17,
        spin: "forward",
      },
      {
        geometry: () => layers({ shape: bolt(1.15), color: "#7a1408" }, { shape: bolt(0.92), color: "#ffd83d" }),
        share: 0.2,
        size: 0.17,
        spin: 0.6,
        flicker: true,
      },
    ],
  },
  tide: {
    lift: -0.1,
    spread: 0.24,
    particles: [
      {
        geometry: () =>
          layers(
            { shape: snowflake(1, 0.19), color: "#1f56cf" },
            { shape: snowflake(0.94, 0.09), color: "#f4fbff" },
          ),
        share: 0.6,
        size: 0.14,
        spin: 1.8,
      },
      {
        geometry: () => layers({ shape: disc(0.5), color: "#8fc6ff" }, { shape: disc(0.36), color: "#f4fbff" }),
        share: 0.4,
        size: 0.045,
        spin: 0,
      },
    ],
  },
  nightjar: {
    lift: 0.24,
    spread: 0.17,
    particles: [
      {
        geometry: () =>
          layers({
            shape: [disc(0.3, 0.3, -0.2, -0.05), disc(0.36, 0.36, 0.08, 0.08), disc(0.25, 0.25, 0.32, -0.1)],
            color: "#fff4e2",
          }),
        share: 0.62,
        size: 0.21,
        spin: 0.5,
        opacity: 0.72,
      },
      {
        geometry: () => layers({ shape: star(5, 0.46, 1.2), color: "#6d4708" }, { shape: star(5, 0.46, 0.94), color: "#ffc93c" }),
        share: 0.38,
        size: 0.1,
        spin: 2.4,
      },
    ],
  },
  "golden-hour": {
    lift: 0.08,
    spread: 0.24,
    particles: [
      {
        geometry: () => layers({ shape: star(4, 0.3, 1.2), color: "#f08a00" }, { shape: star(4, 0.28, 0.86), color: "#fff6c2" }),
        share: 0.65,
        size: 0.15,
        spin: 1.6,
      },
      {
        geometry: () => layers({ shape: disc(0.5), color: "#f08a00" }, { shape: disc(0.36), color: "#ffe45c" }),
        share: 0.35,
        size: 0.05,
        spin: 0,
      },
    ],
  },
  haze: {
    lift: -0.12,
    spread: 0.2,
    particles: [
      {
        geometry: () =>
          layers(
            { shape: teardrop(1), color: "#e2570c" },
            { shape: teardrop(0.8), color: "#ffb02e" },
            { shape: disc(0.09, 0.13, -0.14, -0.12), color: "#fff3cf" },
          ),
        share: 0.62,
        size: 0.12,
        spin: "forward",
      },
      {
        geometry: () => layers({ shape: heart(1.2), color: "#8f1240" }, { shape: heart(0.94), color: "#ff4f86" }),
        share: 0.38,
        size: 0.12,
        spin: 0.7,
      },
    ],
  },
  kokum: {
    lift: 0.14,
    spread: 0.2,
    particles: [
      {
        geometry: () =>
          layers(
            { shape: disc(0.5), color: "#c01f74" },
            { shape: disc(0.42), color: "#ff9ccb" },
            { shape: disc(0.11, 0.08, -0.17, 0.19), color: "#ffffff" },
          ),
        share: 0.72,
        size: 0.1,
        spin: 0,
        opacity: 0.88,
      },
      {
        geometry: () => layers({ shape: bolt(1.15), color: "#4d0f3c" }, { shape: bolt(0.92), color: "#d8f24a" }),
        share: 0.28,
        size: 0.16,
        spin: 0.6,
        flicker: true,
      },
    ],
  },
};

/** Repeatable noise from 0 to 1. */
function noise(seed: number) {
  const value = Math.sin(seed * 91.7 + 47.3) * 43758.5453;
  return value - Math.floor(value);
}

/** One beer's breath: instanced flat shapes, drawn over everything else. */
export function createBreath(beer: BeerId, count: number) {
  const { lift, spread, particles } = breaths[beer];
  const group = new THREE.Group();
  group.visible = false;
  const dummy = new THREE.Object3D();

  const swarms = particles.map((particle, i) => {
    const amount = Math.max(1, Math.round(count * particle.share));
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: particle.opacity ?? 1,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.InstancedMesh(particle.geometry(), material, amount);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 40 + i;
    group.add(mesh);
    return { ...particle, mesh, amount, seed: i * 100 };
  });

  /** `time` counts from the start of the breath. The stream flies from `from` along
   *  `path`, both in world units; `unit` is the can's height in them. */
  const update = (time: number, from: THREE.Vector3, path: THREE.Vector2, unit: number, fade: number) => {
    const blowing = time - PUFF_S;
    group.visible = blowing > 0 && time < BREATH_S && fade > 0;
    if (!group.visible) return;

    const heading = Math.atan2(path.y, path.x);
    const sideX = -Math.sin(heading);
    const sideY = Math.cos(heading);
    for (const { mesh, amount, seed, size, spin, flicker } of swarms) {
      for (let i = 0; i < amount; i++) {
        const random = (n: number) => noise(seed + i * 7 + n);
        const age = (blowing - (i / amount) * BLOW_S) / LIFE_S;
        if (age <= 0 || age >= 1) {
          dummy.scale.setScalar(0);
        } else {
          const along = (1 - (1 - age) ** 2) * (0.7 + random(1) * 0.3);
          const wave = Math.sin(age * 7 + random(2) * 6) * 0.025;
          const across = ((random(3) * 2 - 1) * spread * along + wave) * unit;
          dummy.position.set(
            from.x + path.x * along + sideX * across,
            from.y + path.y * along + sideY * across + lift * age * age * unit,
            from.z,
          );
          const turn = spin === "forward" ? heading - Math.PI / 2 : random(4) * 6 + (random(5) * 2 - 1) * spin * age * 3;
          dummy.rotation.z = turn;
          // Pops out of the mouth, then shrinks away.
          const grow = Math.min(1, age * 5) * Math.min(1, (1 - age) * 2.2) * (0.45 + along * 0.65);
          const spark = flicker && Math.sin(age * 60 + i) < -0.2 ? 0.25 : 1;
          dummy.scale.setScalar(size * (0.65 + random(6) * 0.7) * grow * spark * unit * fade);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    group,
    update,
    dispose: () => {
      swarms.forEach(({ mesh }) => {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.dispose();
      });
    },
  };
}
