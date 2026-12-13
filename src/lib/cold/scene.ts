import * as THREE from "three";
import { isPhone } from "@/lib/device";
import { bubbleFragment } from "@/lib/dive/shaders";
import { idle } from "@/lib/idle";
import { rig } from "@/lib/rig";
import { turn, warm } from "@/lib/warmup";
import { useStore } from "@/store/useStore";
import type { Condensation, CondensationRequest } from "./condensation";
import { createDewMaps, dew, lid } from "./dew";

const DAMPING = 7;
const COUNTS = { wide: { floating: 70, burst: 130 }, phone: { floating: 32, burst: 70 } };
const BURST_S = 1.7;

/** Rise through the whole screen, for ever. aSeed: x, height, size, a spare. */
const floatingVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uPixels;
  uniform float uShow;
  varying float vSoft;
  varying float vAlpha;
  void main() {
    float y = fract(aSeed.y + uTime * mix(0.025, 0.075, aSeed.w));
    float x = aSeed.x + sin(uTime * (0.5 + aSeed.w) + aSeed.y * 40.0) * 0.012;
    vSoft = smoothstep(0.55, 1.0, aSeed.z);
    vAlpha = uShow * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.8, 1.0, y)) * mix(0.85, 0.4, vSoft);
    gl_Position = vec4(x * 2.0 - 1.0, y * 2.2 - 1.1, aSeed.z > 0.6 ? -0.9 : 0.999, 1.0);
    gl_PointSize = mix(0.007, 0.034, aSeed.z * aSeed.z) * uPixels;
  }
`;

/** Spray from the lid: up, out and back down. aSeed: direction, spread, speed, size. */
const burstVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uAge;
  uniform float uUnit;
  uniform float uPixels;
  uniform vec3 uLid;
  varying float vSoft;
  varying float vAlpha;
  void main() {
    float angle = aSeed.x * 6.28318;
    float late = aSeed.w * 0.22;
    float t = max(0.0, uAge - late);
    vec3 speed = vec3(cos(angle) * aSeed.y * 0.62, 0.35 + aSeed.z * 0.55, sin(angle) * aSeed.y * 0.4);
    // Air slows it down quickly, then it falls.
    vec3 offset = speed * (1.0 - exp(-t * 2.6)) / 2.6 * 1.5 - vec3(0.0, 0.16 * t * t, 0.0);
    offset.xz += vec2(cos(angle), sin(angle)) * 0.07;
    vec4 view = viewMatrix * vec4(uLid + offset * uUnit, 1.0);
    gl_Position = projectionMatrix * view;
    float life = t / (${BURST_S.toFixed(1)} - 0.22);
    vSoft = aSeed.y * 0.3;
    vAlpha = step(0.0001, t) * (1.0 - smoothstep(0.55, 1.0, life));
    gl_PointSize = mix(0.006, 0.024, aSeed.w * aSeed.w) * uPixels * (10.0 / -view.z);
  }
`;

/** Everything in 3D that belongs to the cold room, apart from the can itself. */
export function createCold(
  root: THREE.Group,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const phone = isPhone();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const counts = phone ? COUNTS.phone : COUNTS.wide;
  let stopped = false;

  // ---- Bubbles
  const shared = {
    uTime: { value: 0 },
    uPixels: { value: 1 },
    uShow: { value: 0 },
    uAge: { value: BURST_S },
    uUnit: { value: 1 },
    uLid: { value: lid },
    uAlpha: { value: 1 },
    uFoam: { value: new THREE.Color().setStyle("#5f9fc6", THREE.LinearSRGBColorSpace) },
  };
  const createPoints = (count: number, vertexShader: string, depthTest: boolean) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const seeds = Float32Array.from({ length: count * 4 }, () => Math.random());
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
    const material = new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader,
      fragmentShader: bubbleFragment,
      transparent: true,
      depthWrite: false,
      depthTest,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 30;
    return points;
  };
  const floating = createPoints(counts.floating, floatingVertex, true);
  const burst = createPoints(counts.burst, burstVertex, true);
  const parts = [floating, burst];
  root.add(...parts);
  warm(root, gl, scene, camera, { rank: 3 }).catch(console.error);

  // ---- Condensation, once the page has settled.
  const request: CondensationRequest = phone
    ? { width: 1024, height: 666, lite: true }
    : { width: 2048, height: 1332, lite: false };
  let worker: Worker | null = null;
  let maps: ReturnType<typeof createDewMaps> | null = null;
  let cancelIdle = () => {};

  const generate = () => {
    worker = new Worker(new URL("./condensation.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Condensation>) => {
      worker?.terminate();
      worker = null;
      const made = createDewMaps(data, request.width, request.height);
      maps = made;
      // Uploaded one at a time, and only then shown.
      const uploads = made.textures.map((texture) => turn(3, () => stopped || gl.initTexture(texture), true));
      void Promise.all(uploads).then(() => stopped || made.use());
    };
    // Without it the can just stays dry.
    worker.onerror = (event) => console.error("Condensation failed:", event.message);
    worker.postMessage(request);
  };
  const start = () => {
    const timer = setTimeout(() => (cancelIdle = idle(generate)), 1800);
    cancelIdle = () => clearTimeout(timer);
  };
  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.entered && !previous.entered) start();
  });
  if (useStore.getState().entered) start();

  // ---- Every frame.
  let fizzed = false;
  return {
    update(delta: number, worldHeight: number, pixels: number) {
      const dt = Math.min(delta, 0.1);
      dew.uFrost.value += (rig.frost - dew.uFrost.value) * (1 - Math.exp(-DAMPING * dt));
      if (rig.frost === 0 && dew.uFrost.value < 0.002) dew.uFrost.value = 0;

      // The can hisses when the scroll passes this point on the way down.
      const fizzing = rig.fizz > 0.5;
      if (fizzing && !fizzed && !still) shared.uAge.value = 0;
      fizzed = fizzing;

      const show = Math.min(1, dew.uFrost.value * 2);
      const spraying = shared.uAge.value < BURST_S;
      floating.visible = show > 0;
      burst.visible = spraying;
      if (!still) shared.uTime.value += dt;
      if (spraying) shared.uAge.value += dt;
      shared.uShow.value = show;
      shared.uPixels.value = pixels;
      shared.uUnit.value = rig.s * worldHeight;
    },
    dispose() {
      stopped = true;
      cancelIdle();
      unsubscribe();
      worker?.terminate();
      maps?.textures.forEach((texture) => texture.dispose());
      root.remove(...parts);
      parts.forEach(({ geometry, material }) => {
        geometry.dispose();
        material.dispose();
      });
    },
  };
}
