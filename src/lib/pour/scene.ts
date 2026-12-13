import * as THREE from "three";
import { beers } from "@/data/beers";
import { dew } from "@/lib/cold/dew";
import { isPhone } from "@/lib/device";
import { createRandom } from "@/lib/random";
import { rig } from "@/lib/rig";
import { viewport as page } from "@/lib/scroll";
import { skipHidden } from "@/lib/skipHidden";
import { warm } from "@/lib/warmup";
import { useStore } from "@/store/useStore";
import { createFoamTexture } from "./foam";
import { createGlassGeometries } from "./geometry";
import { contents, placeGlass, pouring, stream } from "./glass";
import { pourProgress } from "./progress";
import * as shaders from "./shaders";

const DAMPING = 7;
/** In the warm-up. */
const RANK = 3;
const COLOUR_DAMPING = 5;
const BUBBLES_PER_STRING = 18;

/** Colours as they end up on screen, which is how these shaders count. */
const onScreen = (colour: string) => new THREE.Color().setStyle(colour, THREE.LinearSRGBColorSpace);

/** The canvas has no page behind it to refract, so this glass is only what it reflects:
 *  black, and as opaque as its reflections are bright. */
function createGlassMaterial(side: THREE.Side, uniforms: Record<string, THREE.IUniform>) {
  const material = new THREE.MeshPhysicalMaterial({
    color: "#000",
    roughness: 0.04,
    ior: 1.5,
    envMapIntensity: 1.15,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    side,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vHeight;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHeight = position.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vHeight;\nuniform vec3 uBeer;\nuniform float uFill;",
      )
      .replace(
        "#include <premultiplied_alpha_fragment>",
        /* glsl */ `
        float edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
        float brightness = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
        // Only the bright strips. The dim panels around the scene would show as boxes.
        float keep = smoothstep(0.2, 0.5, brightness);
        gl_FragColor.rgb *= keep;
        brightness *= keep;
        // The thick base carries the colour of what stands on it.
        float base = smoothstep(0.1, 0.07, vHeight) * smoothstep(0.0, 0.03, vHeight);
        vec3 glow = uBeer * base * (0.2 + 0.5 * edge) * uFill;
        gl_FragColor = vec4(gl_FragColor.rgb + glow, clamp(max(brightness, edge * 0.42), 0.0, 1.0));`,
      );
  };
  return material;
}

/** The glass, what's in it, and the beer on its way there. */
export function createPour(
  root: THREE.Group,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const phone = isPhone();
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bubbles = createFoamTexture(RANK);
  const uniforms = {
    ...dew, // the maps; uFrost is the glass's own
    uFrost: { value: 0 },
    uBeer: { value: new THREE.Color() },
    uFoam: { value: new THREE.Color() },
    uBubbles: { value: bubbles.texture },
    uLevel: { value: 0 },
    uTop: { value: 0 },
    uFill: { value: 0 },
    uBusy: { value: 0 },
    uTime: { value: 0 },
    uLip: { value: pouring.lip },
    uLanding: { value: new THREE.Vector3() },
    uFront: { value: 0 },
    uTail: { value: 0 },
    uSize: { value: 1 },
    uPixels: { value: 1 },
  };
  // The maps are replaced once the worker is done, so look them up every frame.
  const maps = ["uDewNormal", "uDewLens", "uDewMist"] as const;
  const own = { ...uniforms, uDewNormal: { value: dew.uDewNormal.value }, uDewLens: { value: dew.uDewLens.value }, uDewMist: { value: dew.uDewMist.value } };

  const palette = beers.map(({ colors }) => ({ beer: onScreen(colors.liquid), foam: onScreen(colors.foam) }));
  uniforms.uBeer.value.copy(palette[useStore.getState().active].beer);
  uniforms.uFoam.value.copy(palette[useStore.getState().active].foam);

  const shade = (vertexShader: string, fragmentShader: string, options: THREE.ShaderMaterialParameters = {}) =>
    new THREE.ShaderMaterial({
      uniforms: own,
      vertexShader,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      ...options,
    });

  const { outside, inside, beer } = createGlassGeometries(phone ? 56 : 96);
  const glass = new THREE.Group();
  skipHidden(root);
  const meshes: (THREE.Mesh | THREE.Points)[] = [];
  /** In drawing order: from the back of the glass to the front. */
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 2 + meshes.length;
    mesh.frustumCulled = false;
    parent.add(mesh);
    meshes.push(mesh);
    return mesh;
  };

  const pool = add(
    new THREE.CircleGeometry(1.3, 48),
    shade(shaders.poolVertex, shaders.poolFragment, { depthWrite: false }),
    glass,
  );
  pool.rotation.x = -Math.PI / 2;
  add(outside, createGlassMaterial(THREE.BackSide, own), glass);
  add(inside, createGlassMaterial(THREE.FrontSide, own), glass);
  const liquid = add(beer, shade(shaders.beerVertex, shaders.beerFragment), glass);

  // Where bubbles form: scratches on the base and the wall, mostly where they can be seen.
  const random = createRandom(58);
  const sites = phone ? 8 : 13;
  const site = new Float32Array(sites * BUBBLES_PER_STRING * 3);
  const bubble = new Float32Array(sites * BUBBLES_PER_STRING * 2);
  for (let i = 0; i < sites; i++) {
    const place = [(random() - 0.5) * 2.5, 0.35 + random() * 0.6, 0.095 + random() ** 3 * 0.35];
    const start = random();
    const size = 0.6 + random() * 0.6;
    for (let n = 0; n < BUBBLES_PER_STRING; n++) {
      const at = i * BUBBLES_PER_STRING + n;
      site.set(place, at * 3);
      bubble.set([start + (n + random() * 0.35) / BUBBLES_PER_STRING, size], at * 2);
    }
  }
  const points = new THREE.BufferGeometry();
  points.setAttribute("position", new THREE.BufferAttribute(new Float32Array(site.length), 3));
  points.setAttribute("aSite", new THREE.BufferAttribute(site, 3));
  points.setAttribute("aBubble", new THREE.BufferAttribute(bubble, 2));
  // They're inside the beer, whose front has already been drawn.
  const strings = new THREE.Points(
    points,
    shade(shaders.stringsVertex, shaders.stringsFragment, { depthTest: false, depthWrite: false }),
  );
  strings.renderOrder = 2 + meshes.length;
  strings.frustumCulled = false;
  glass.add(strings);
  meshes.push(strings);

  const foam = add(
    new THREE.PlaneGeometry(1, 1, phone ? 48 : 80, 26),
    shade(shaders.foamVertex, shaders.foamFragment, { side: THREE.DoubleSide }),
    glass,
  );
  const falling = add(
    new THREE.PlaneGeometry(1, 1, 20, phone ? 60 : 100),
    shade(shaders.streamVertex, shaders.streamFragment, { side: THREE.DoubleSide }),
    root,
  );
  add(outside, createGlassMaterial(THREE.FrontSide, own), glass);
  const beads = add(outside, shade(shaders.beadsVertex, shaders.beadsFragment, { depthWrite: false }), glass);
  root.add(glass);

  root.visible = false;
  warm(root, gl, scene, camera, { rank: RANK, painted: bubbles.painted }).catch(console.error);

  return {
    update(delta: number, worldWidth: number, worldHeight: number, canvasHeight: number, dpr: number) {
      const dt = Math.min(delta, 0.1);
      pouring.amount += (rig.pour - pouring.amount) * (1 - Math.exp(-DAMPING * dt));
      if (Math.abs(rig.pour - pouring.amount) < 0.0005) pouring.amount = rig.pour;

      const { arrived, left } = pourProgress();
      root.visible = arrived > 0 && left < 1;
      if (!root.visible) return;

      const colours = palette[useStore.getState().active];
      const k = 1 - Math.exp(-COLOUR_DAMPING * dt);
      uniforms.uBeer.value.lerp(colours.beer, k);
      uniforms.uFoam.value.lerp(colours.foam, k);
      for (const map of maps) own[map].value = dew[map].value;

      // It stands on the counter, which moves with the page, and gets there a bit later.
      const height = worldHeight * ((page.stageHeight || canvasHeight) / canvasHeight);
      const place = placeGlass(worldWidth, height, (worldHeight - height) / 2);
      const late = (1 - arrived) ** 2 * 0.4;
      const base = place.base + (left - (1 - arrived) - late) * height;
      glass.position.set(place.x, base, 0);
      glass.scale.setScalar(place.size);

      const { top, level, fill } = contents(pouring.amount);
      const { front, tail } = stream(pouring.amount);
      uniforms.uTop.value = top;
      uniforms.uLevel.value = level;
      uniforms.uFill.value = fill;
      uniforms.uBusy.value = front === 1 ? 1 - tail : 0;
      uniforms.uFrost.value = THREE.MathUtils.smoothstep(pouring.amount, 0.25, 1) * 0.72;
      uniforms.uFront.value = front;
      uniforms.uTail.value = tail;
      uniforms.uLanding.value.set(place.x - 0.03 * place.size, base + (top + 0.012) * place.size, 0);
      uniforms.uSize.value = place.size;
      uniforms.uPixels.value = (place.size / worldHeight) * canvasHeight * dpr;
      if (!still) uniforms.uTime.value += dt;

      liquid.visible = foam.visible = strings.visible = fill > 0.001;
      falling.visible = front > 0.001 && tail < 1;
      beads.visible = uniforms.uFrost.value > 0.01;
    },
    dispose() {
      uniforms.uBubbles.value.dispose();
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      root.remove(glass, falling);
    },
  };
}
