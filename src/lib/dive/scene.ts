import * as THREE from "three";
import { beers } from "@/data/beers";
import { isPhone } from "@/lib/device";
import { rig } from "@/lib/rig";
import { track, warm } from "@/lib/warmup";
import { useStore } from "@/store/useStore";
import { bubbleFragment, bubbleVertex, sheetFragment, sheetVertex, SURFACE } from "./shaders";

const BUBBLES = 320;
const PHONE_BUBBLES = 170;
/** Screen heights per second at rest, and the extra per unit of scroll speed. */
const BUBBLE_SPEED = 0.07;
const BUBBLE_SCROLL_SPEED = 0.16;

/** Raw sRGB values: the shaders write straight to the screen. */
const raw = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
const palette = beers.map(({ colors }) => ({
  liquid: raw(colors.liquid),
  foam: raw(colors.foam),
  deep: raw(colors.deep),
}));

/** The beer that rises over the screen: a nearly opaque sheet behind the can, a thin one
 *  in front of it, and bubbles on both sides. */
export function createBeer(
  root: THREE.Group,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const phone = isPhone();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const first = palette[useStore.getState().active];
  // Shared by the three materials, so each value is written once.
  const uniforms = {
    uTime: { value: 0 },
    uRise: { value: SURFACE.from },
    uChop: { value: 1 },
    uAspect: { value: 1 },
    uSink: { value: 0 },
    uAlpha: { value: 1 },
    uLiquid: { value: first.liquid.clone() },
    uFoam: { value: first.foam.clone() },
    uDeep: { value: first.deep.clone() },
    uTravel: { value: 0 },
    uPixels: { value: 1 },
    uAmount: { value: 0 },
  };

  const sheet = new THREE.PlaneGeometry(2, 2);
  const createSheet = (front: boolean) =>
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uDepth: { value: front ? -0.5 : 0.9999 } },
      vertexShader: sheetVertex,
      fragmentShader: sheetFragment,
      defines: { ...(front && { FRONT: "" }), ...(phone && { LIGHT: "" }) },
      transparent: true,
      depthWrite: false,
      // The back one relies on the can having been drawn already.
      depthTest: !front,
    });
  const back = new THREE.Mesh(sheet, createSheet(false));
  const front = new THREE.Mesh(sheet, createSheet(true));

  const count = phone ? PHONE_BUBBLES : BUBBLES;
  const seeds = Float32Array.from({ length: count * 4 }, () => Math.random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const bubbles = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: bubbleVertex,
      fragmentShader: bubbleFragment,
      transparent: true,
      depthWrite: false,
    }),
  );

  const parts = [back, front, bubbles];
  [-10, 50, 51].forEach((order, i) => {
    parts[i].renderOrder = order;
    parts[i].frustumCulled = false;
  });
  root.visible = false;
  root.add(...parts);
  track(warm(root, gl, scene, camera, { rank: 2 })).catch(console.error);

  return {
    update(delta: number, width: number, height: number, dpr: number) {
      const visible = rig.dive > 0 && rig.beer > 0;
      root.visible = visible;

      const dt = Math.min(delta, 0.1);
      const { liquid, foam, deep } = palette[useStore.getState().active];
      const k = visible ? 1 - Math.exp(-5 * dt) : 1;
      uniforms.uLiquid.value.lerp(liquid, k);
      uniforms.uFoam.value.lerp(foam, k);
      uniforms.uDeep.value.lerp(deep, k);
      if (!visible) return;

      const speed = Math.abs(rig.velocity);
      if (!still) uniforms.uTime.value += dt;
      uniforms.uTravel.value += dt * ((still ? 0 : BUBBLE_SPEED) + speed * BUBBLE_SCROLL_SPEED);
      uniforms.uRise.value = THREE.MathUtils.lerp(SURFACE.from, SURFACE.to, rig.dive);
      uniforms.uChop.value = 1 + Math.min(1.4, speed * 0.7);
      uniforms.uAspect.value = width / height;
      uniforms.uPixels.value = height * dpr;
      uniforms.uSink.value = rig.deep;
      uniforms.uAlpha.value = rig.beer;
      uniforms.uAmount.value = rig.bubbles;
    },
    dispose() {
      root.remove(...parts);
      parts.forEach((part) => {
        part.geometry.dispose();
        part.material.dispose();
      });
    },
  };
}
