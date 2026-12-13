import * as THREE from "three";
import type { BeerColors } from "@/data/beers";
import { addDew, createSheen } from "@/lib/cold/dew";
import { PANEL_HALF } from "@/lib/label/backPanel";

/** The label mesh, in the model's units. */
export const LABEL = { top: 0.386, height: 0.829 };

/** The light that reads the back of the can. Shared by the six labels; Lighting.tsx
 *  writes it. uBand is x: centre, y: half height, as fractions from the label's top. */
export const labelLight = {
  uSpot: { value: 0 },
  uBand: { value: new THREE.Vector2(0.13, 0.06) },
};

/** Brushed aluminium: fine streaks running around the can. Roughness is read from green. */
function createBrushedRoughness() {
  const width = 64;
  const height = 1024;
  const data = new Uint8Array(width * height * 4);
  // Small seeded generator, so every visit gets the same can.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let y = 0; y < height; y++) {
    const streak = 0.72 + random() * 0.24;
    for (let x = 0; x < width; x++) {
      const value = Math.round((streak + (random() - 0.5) * 0.08) * 255);
      data.set([value, value, value, 255], (y * width + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

let brushedRoughness: THREE.DataTexture | undefined;

type Dim = { value: number };

/** Lets a can go dark together with its card. */
function addDim(shader: THREE.WebGLProgramParametersWithUniforms, dim: Dim) {
  shader.uniforms.uDim = dim;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uDim;")
    .replace("#include <opaque_fragment>", "outgoingLight *= uDim;\n#include <opaque_fragment>");
}

/** Printed aluminium under a coat of varnish. */
export function createPrint(options: { color?: string; map?: THREE.Texture }) {
  brushedRoughness ??= createBrushedRoughness();
  return new THREE.MeshPhysicalMaterial({
    ...options,
    metalness: 0.15,
    roughness: 0.24,
    roughnessMap: brushedRoughness,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
}

/** Printed label that can go dark except for a band of warm light on its back panel. */
function createLabel(map: THREE.Texture, dim: Dim) {
  const material = createPrint({ map });
  material.onBeforeCompile = (shader) => {
    addDew(shader, LABEL.top, LABEL.height);
    addDim(shader, dim);
    Object.assign(shader.uniforms, labelLight);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vFromTop;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFromTop = (${LABEL.top.toFixed(4)} - position.y) / ${LABEL.height.toFixed(4)};`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uSpot;
        uniform vec2 uBand;
        varying float vFromTop;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        /* glsl */ `#include <emissivemap_fragment>
        // The seam (u = 0 = 1) runs down the middle of the back panel.
        float fromSeam = abs(fract(vMapUv.x + 0.5) - 0.5);
        float onPanel = 1.0 - smoothstep(${PANEL_HALF.toFixed(4)}, ${(PANEL_HALF + 0.004).toFixed(4)}, fromSeam);
        float fromBand = abs(vFromTop - uBand.x) - uBand.y;
        float band = (1.0 - smoothstep(-0.004, 0.009, fromBand)) * onPanel;
        // A little of it spills onto the lines around it.
        float spill = exp(-max(fromBand, 0.0) * 26.0) * onPanel * 0.16;
        // Hottest in the middle of the panel.
        band *= 1.0 - 0.45 * pow(fromSeam / ${PANEL_HALF.toFixed(4)}, 2.0);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.44)
          * (band * 1.45 + spill) * uSpot;
        diffuseColor.rgb *= mix(1.0, 0.12, uSpot * (1.0 - band));`,
      );
  };
  return material;
}

/** The painted shoulder above the label. */
function createShoulder(color: string, dim: Dim) {
  const material = createPrint({ color });
  material.onBeforeCompile = (shader) => {
    addDew(shader, LABEL.top, LABEL.height);
    addDim(shader, dim);
  };
  return material;
}

/** Bare metal. The lid is too small for real ambient occlusion, so the two places
 *  that need it are shaded by position, in the model's units (see prepare-can.mjs). */
export function createMetal(color: string, dim: Dim) {
  const material = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.2 });
  material.onBeforeCompile = (shader) => {
    addDim(shader, dim);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCanPosition;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCanPosition = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vCanPosition;

        float canOcclusion(vec3 p) {
          // Countersink: the groove between the lid panel and the rim, darker with depth.
          float radius = length(p.xz);
          float groove = smoothstep(0.133, 0.140, radius) * (1.0 - smoothstep(0.148, 0.154, radius));
          groove *= 1.0 - smoothstep(0.457, 0.480, p.y);
          groove *= step(0.45, p.y);

          // Under the tab: a soft rounded box on the lid panel, below the tab itself.
          vec2 q = abs(p.xz - vec2(0.0, -0.0196)) - vec2(0.005, 0.031);
          float distanceToTab = length(max(q, 0.0)) - 0.044;
          float tab = 1.0 - smoothstep(-0.012, 0.014, distanceToTab);
          tab *= 1.0 - smoothstep(0.4765, 0.4785, p.y);
          tab *= step(0.45, p.y);

          return (1.0 - 0.75 * groove) * (1.0 - 0.6 * tab);
        }`,
      )
      .replace(
        "#include <aomap_fragment>",
        /* glsl */ `#include <aomap_fragment>
        float canAo = canOcclusion(vCanPosition);
        reflectedLight.indirectDiffuse *= canAo;
        reflectedLight.indirectSpecular *= canAo;
        reflectedLight.directSpecular *= mix(1.0, canAo, 0.6);`,
      );
  };
  return material;
}

/** `dim` is a uniform: 1 leaves the can as it is, 0 turns it black. */
export function createCanMaterials(colors: BeerColors, label: THREE.Texture, dim: Dim) {
  return {
    label: createLabel(label, dim),
    shoulder: createShoulder(colors.can, dim),
    sheen: createSheen(LABEL.top, LABEL.height),
    metal: createMetal(colors.lid, dim),
  };
}
