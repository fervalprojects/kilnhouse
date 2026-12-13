import * as THREE from "three";
import { LENS_RANGE, type Condensation } from "./condensation";

/** One pixel, until the worker delivers the maps. */
function createMap(data: Uint8ClampedArray<ArrayBuffer>, width = 1, height = 1) {
  const texture = new THREE.DataTexture(data, width, height);
  texture.wrapS = THREE.RepeatWrapping;
  // The shoulder carries on above the label, with the same beads upside down.
  texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** The cold on the cans. Every can's materials share these; lib/cold/scene.ts writes them. */
export const dew = {
  uFrost: { value: 0 },
  uDewNormal: { value: createMap(new Uint8ClampedArray([128, 128, 255, 0])) },
  uDewLens: { value: createMap(new Uint8ClampedArray([128, 128, 255, 255])) },
  uDewMist: { value: createMap(new Uint8ClampedArray([0, 0, 0, 255])) },
  /** From texels to fractions of the map. */
  uDewTexel: { value: new THREE.Vector2(1, 1) },
};

export function createDewMaps(maps: Condensation, width: number, height: number) {
  const textures = [maps.normal, maps.lens, maps.mist].map((data) => createMap(data, width, height));
  return {
    textures,
    use() {
      [dew.uDewNormal.value, dew.uDewLens.value, dew.uDewMist.value] = textures;
      dew.uDewTexel.value.set(1 / width, 1 / height);
    },
  };
}

/** Middle of the active can's lid, in the world. Cans.tsx writes it. */
export const lid = new THREE.Vector3();

/** For vertex shaders. vDewUv goes around the can, and from the label's top down. The two
 *  tangents point the same ways. */
export const dewVertexHead = /* glsl */ `
  varying vec2 vDewUv;
  varying vec3 vDewRight;
`;
export const dewVertexBody = (top: number, height: number) => /* glsl */ `
  vDewUv = vec2(uv.x, (${top.toFixed(4)} - position.y) / ${height.toFixed(4)});
  vDewRight = normalMatrix * vec3(position.z, 0.0, -position.x);
`;

/** For fragment shaders: what the water is like at this point. */
export const dewFragmentHead = /* glsl */ `
  uniform float uFrost;
  uniform sampler2D uDewNormal;
  uniform sampler2D uDewLens;
  uniform sampler2D uDewMist;
  uniform vec2 uDewTexel;
  varying vec2 vDewUv;
  varying vec3 vDewRight;

  struct Dew {
    float bead;   // 1 under a bead
    float wall;   // 1 at its edge
    float lower;  // 1 where its surface faces down
    float mist;
    vec2 lens;    // shift of the print, as a fraction of the label
    vec3 normal;  // right, down, out
  };

  Dew readDew() {
    vec4 shape = texture2D(uDewNormal, vDewUv);
    vec4 lens = texture2D(uDewLens, vDewUv);
    vec4 air = texture2D(uDewMist, vDewUv);
    Dew dew;
    // Beads grow from their middle, each from its own moment.
    float grown = clamp((uFrost * 1.28 - lens.b) / 0.24, 0.0, 1.0);
    dew.bead = smoothstep(1.0 - grown, 1.12 - grown, shape.a) * step(0.001, grown);
    dew.wall = dew.bead * (1.0 - smoothstep(0.05, 0.75, shape.a - (1.0 - grown)));
    dew.normal = normalize(mix(vec3(0.0, 0.0, 1.0), shape.rgb * 2.0 - 1.0, dew.bead));
    dew.lower = dew.bead * smoothstep(0.3, 0.85, dew.normal.y);
    dew.lens = (lens.rg * 2.0 - 1.0) * ${LENS_RANGE.toFixed(1)} * uDewTexel * dew.bead;
    float clean = air.g * smoothstep(air.b, air.b + 0.04, uFrost);
    dew.mist = air.r * smoothstep(0.0, 0.7, uFrost) * (1.0 - dew.bead) * (1.0 - clean);
    return dew;
  }

  vec3 dewNormal(vec3 surface, vec3 bumps) {
    vec3 right = normalize(vDewRight - surface * dot(vDewRight, surface));
    vec3 down = cross(right, surface);
    return normalize(right * bumps.x + down * bumps.y + surface * bumps.z);
  }
`;

/** Covers a printed material in condensation. Costs nothing while uFrost is 0. */
export function addDew(shader: THREE.WebGLProgramParametersWithUniforms, top: number, height: number) {
  Object.assign(shader.uniforms, dew);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${dewVertexHead}`)
    .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${dewVertexBody(top, height)}`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${dewFragmentHead}`)
    .replace(
      "#include <map_fragment>",
      /* glsl */ `
      bool cold = uFrost > 0.002;
      Dew dew;
      vec2 dewLens = vec2(0.0);
      if (cold) {
        dew = readDew();
        dewLens = vec2(dew.lens.x, -dew.lens.y);
      }
      #ifdef USE_MAP
        // Derivatives of the plain coordinates: the jumps at the beads would pick tiny mips.
        diffuseColor *= textureGrad(map, vMapUv + dewLens, dFdx(vMapUv), dFdy(vMapUv));
      #endif
      if (cold) {
        // Wet print is deeper, print behind mist paler and bluer.
        vec3 wet = diffuseColor.rgb * mix(vec3(1.0), diffuseColor.rgb, 0.25) * 1.04;
        diffuseColor.rgb = mix(diffuseColor.rgb, wet, dew.bead);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.88, 0.9), dew.mist * 0.27);
        diffuseColor.rgb *= 1.0 - dew.wall * 0.34;
      }`,
    )
    .replace(
      "#include <roughnessmap_fragment>",
      /* glsl */ `#include <roughnessmap_fragment>
      if (cold) roughnessFactor = mix(mix(roughnessFactor, 0.85, dew.mist), 0.08, dew.bead);`,
    )
    .replace(
      "#include <clearcoat_normal_fragment_maps>",
      /* glsl */ `#include <clearcoat_normal_fragment_maps>
      if (cold) normal = clearcoatNormal = dewNormal(nonPerturbedNormal, dew.normal);`,
    )
    .replace(
      "#include <emissivemap_fragment>",
      /* glsl */ `#include <emissivemap_fragment>
      // Light goes in at the top of a bead and gathers at the bottom.
      if (cold) totalEmissiveRadiance += (diffuseColor.rgb * 0.9 + 0.1) * dew.lower * 0.55;`,
    )
    .replace(
      "#include <lights_physical_fragment>",
      /* glsl */ `#include <lights_physical_fragment>
      if (cold) {
        material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.7, dew.mist);
        material.clearcoat *= 1.0 - 0.55 * dew.mist;
      }`,
    );
}

/** A skin just over the label that adds sharp points of light on the beads, and nothing
 *  anywhere else. */
export function createSheen(top: number, height: number) {
  return new THREE.ShaderMaterial({
    uniforms: dew,
    vertexShader: /* glsl */ `
      ${dewVertexHead}
      varying vec3 vSurface;
      varying vec3 vView;
      void main() {
        ${dewVertexBody(top, height)}
        vSurface = normalMatrix * normal;
        vec4 view = modelViewMatrix * vec4(position + normal * 0.0016, 1.0);
        vView = -view.xyz;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      ${dewFragmentHead}
      varying vec3 vSurface;
      varying vec3 vView;
      float glint(vec3 normal, vec3 view, vec3 light, float sharpness) {
        return pow(max(dot(normal, normalize(normalize(light) + view)), 0.0), sharpness);
      }
      void main() {
        Dew dew = readDew();
        if (dew.bead < 0.05) discard;
        vec3 normal = dewNormal(normalize(vSurface), dew.normal);
        vec3 view = normalize(vView);
        float light = glint(normal, view, vec3(-0.75, 1.1, 0.75), 260.0) * 1.5
          + glint(normal, view, vec3(0.9, 0.5, 0.7), 420.0) * 0.8
          + glint(normal, view, vec3(0.1, -1.0, 0.6), 90.0) * 0.16;
        gl_FragColor = vec4(vec3(0.95, 0.98, 1.0), light * dew.bead);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
