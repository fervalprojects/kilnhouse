import * as THREE from "three";
import { track } from "./warmup";

type Light = {
  position: [number, number, number];
  scale: [number, number];
  intensity: number;
  color?: string;
  ring?: true;
};

/** What the cans reflect: a photographer's studio. Every light faces the can. */
const LIGHTS: Light[] = [
  // Top softbox
  { intensity: 1.5, position: [0, 6, 2], scale: [8, 4] },
  // Tall side strips
  { intensity: 5, position: [-5, 1, 3], scale: [1, 9] },
  { intensity: 4, position: [5, 1, 2.5], scale: [0.8, 9] },
  // Warm front panel and floor bounce
  { intensity: 0.7, color: "#ffe2bd", position: [0, 0.5, 8], scale: [6, 4] },
  { intensity: 0.9, color: "#ffc48a", position: [0, -5, 2], scale: [8, 5] },
  { intensity: 2, position: [2, 4, 6], scale: [2.2, 2.2], ring: true },
  // Behind the can: thin highlights along the edges of the metal
  { intensity: 9, position: [-3, 0, -4], scale: [0.35, 9] },
  { intensity: 9, position: [3, 0, -4], scale: [0.35, 9] },
];
/** What the metal reflects between the lights; black would look like holes. */
const WALLS = "#4a443c";

function buildRoom() {
  const room = new THREE.Scene();
  room.background = new THREE.Color(WALLS);
  for (const { position, scale, intensity, color = "#fff", ring } of LIGHTS) {
    const light = new THREE.Mesh(
      ring ? new THREE.RingGeometry(0.25, 0.5, 64) : new THREE.PlaneGeometry(),
      new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }),
    );
    light.material.color.set(color).multiplyScalar(intensity);
    light.position.set(...position);
    light.scale.set(...scale, 1);
    light.lookAt(0, 0, 0);
    room.add(light);
  }
  return room;
}

/** The parts of three's generator that it has no public way to prepare. */
type Internals = {
  _setSize(size: number): void;
  _allocateTarget(): THREE.WebGLCubeRenderTarget;
  _getSourceTarget(depth: boolean): THREE.WebGLCubeRenderTarget;
  _applyPMREM(target: THREE.WebGLCubeRenderTarget): void;
  _renderCube(target: THREE.WebGLCubeRenderTarget, lod: number, material: THREE.Material): void;
};

/** Links the shaders that blur the reflections, without blocking. It goes through the motions
 *  of a blur, only to see which materials it would draw with. */
async function linkBlur(generator: THREE.PMREMGenerator, gl: THREE.WebGLRenderer, room: THREE.Scene, size: number) {
  const inside = generator as unknown as Internals;
  const materials = new Set<THREE.Material>();
  const render = inside._renderCube;
  let target: THREE.WebGLCubeRenderTarget;
  try {
    inside._setSize(size);
    target = inside._allocateTarget();
    inside._getSourceTarget(true);
    inside._renderCube = (_target, _lod, material) => void materials.add(material);
    inside._applyPMREM(target);
  } catch {
    return; // Another version of three: it links them when it draws.
  } finally {
    inside._renderCube = render;
  }
  const camera = new THREE.PerspectiveCamera();
  const box = new THREE.BoxGeometry();
  const shaders = [...materials].map((material) => new THREE.Mesh(box, material));
  // Shaders are different for the screen and for a target.
  const before = gl.getRenderTarget();
  gl.setRenderTarget(target);
  const linked = [room, ...shaders].map((object) => gl.compileAsync(object, camera));
  gl.setRenderTarget(before);
  await Promise.all(linked);
  target.dispose();
  box.dispose();
}

/** Lights a scene with the studio. warm() waits for it. Returns a way to take it down. */
export function lightStudio(gl: THREE.WebGLRenderer, scene: THREE.Scene, size: number) {
  let stopped = false;
  let made: THREE.WebGLCubeRenderTarget | null = null;
  const generator = new THREE.PMREMGenerator(gl);
  const room = buildRoom();
  const make = async () => {
    await linkBlur(generator, gl, room, size);
    if (!stopped) {
      made = generator.fromScene(room, 0, 0.1, 100, { size });
      scene.environment = made.texture;
    }
    generator.dispose();
    for (const child of room.children) {
      const light = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      light.geometry.dispose();
      light.material.dispose();
    }
  };
  scene.userData.studio = track(make());
  return () => {
    stopped = true;
    made?.dispose();
    scene.environment = null;
  };
}
