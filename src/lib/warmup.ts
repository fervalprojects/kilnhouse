import * as THREE from "three";
import { useStore } from "@/store/useStore";

// Everything the 3D scenes need from the driver is asked for here, in small steps, because
// the first time it meets a shader, a texture or a geometry it stops for as long as it takes.
// Most of it happens behind the preloader's gate. What doesn't fit goes on afterwards.

/** Time for it in each frame: behind the gate, while the logo does its finale, and after. */
const BUDGET_MS = { gate: 10, finale: 6, page: 3 };
/** Nothing while the gate opens and the can comes in. */
const ENTRANCE_MS = 1800;
/** A layer no object is on. */
const LAYER = 31;
/** Textures this wide take a frame of their own. */
const BIG = 512;

type Turn = { rank: number; heavy: boolean; run: () => void };

const queue: Turn[] = [];
let running = false;
let enteredAt = Infinity;

function frame() {
  const { ready, entered } = useStore.getState();
  const start = performance.now();
  if (entered) enteredAt = Math.min(enteredAt, start);
  if (!entered || start - enteredAt > ENTRANCE_MS) {
    const budget = entered ? BUDGET_MS.page : ready ? BUDGET_MS.finale : BUDGET_MS.gate;
    while (queue.length) {
      const { run, heavy } = queue.shift()!;
      run();
      if (heavy || performance.now() - start > budget) break;
    }
  }
  running = queue.length > 0;
  if (running) requestAnimationFrame(frame);
}

/** Runs a small piece of work when its turn comes, the lowest rank first. A `heavy` one is
 *  the last of its frame. */
export function turn<T>(rank: number, run: () => T, heavy = false) {
  return new Promise<T>((resolve, reject) => {
    const at = queue.findIndex((other) => other.rank > rank);
    const item = {
      rank,
      heavy,
      run: () => {
        try {
          resolve(run());
        } catch (error) {
          reject(error);
        }
      },
    };
    queue.splice(at < 0 ? queue.length : at, 0, item);
    if (running) return;
    running = true;
    requestAnimationFrame(frame);
  });
}

const pending = new Set<Promise<unknown>>();

/** The gate waits for this too, up to a point. Not for what comes late in the page and has
 *  to be downloaded: there is time for that during the finale. */
export function track<T>(work: Promise<T>) {
  pending.add(work);
  const done = () => void pending.delete(work);
  work.then(done, done);
  return work;
}

/** Resolves when everything tracked is done. */
export async function allTracked() {
  while (pending.size) await Promise.allSettled(pending);
}

/** Resolves when the gate is about to open: from then on the connection is free for what
 *  comes later in the page. */
export const gateReady = new Promise<void>((resolve) => {
  if (useStore.getState().ready) return resolve();
  const unsubscribe = useStore.subscribe(({ ready }) => {
    if (!ready) return;
    unsubscribe();
    resolve();
  });
});

type Drawable =
  | THREE.Mesh<THREE.BufferGeometry, THREE.Material>
  | THREE.Points<THREE.BufferGeometry, THREE.Material>;
const isDrawable = (object: THREE.Object3D): object is Drawable =>
  (object as THREE.Mesh).isMesh || (object as THREE.Points).isPoints;

function texturesOf(material: THREE.Material) {
  const uniforms = Object.values((material as THREE.ShaderMaterial).uniforms ?? {}).map(({ value }) => value);
  return [...Object.values(material), ...uniforms].filter(
    (value): value is THREE.Texture => value instanceof THREE.Texture && !value.isRenderTargetTexture && !!value.image,
  );
}

/** Draws an object into one pixel of the canvas. Not into a target of its own, which would
 *  take other shaders. The next frame, or the gate, covers it. */
function drawOnce(object: Drawable, gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const restore: (() => void)[] = [];
  for (let up: THREE.Object3D | null = object; up; up = up.parent) {
    if (up.visible) continue;
    const hidden = up;
    hidden.visible = true;
    restore.push(() => (hidden.visible = false));
  }
  const show = (target: THREE.Object3D) => {
    const { mask } = target.layers;
    target.layers.enable(LAYER);
    restore.push(() => (target.layers.mask = mask));
  };
  scene.traverse((other) => {
    if ((other as THREE.Light).isLight) show(other);
  });
  show(object);
  const { frustumCulled } = object;
  const { mask } = camera.layers;
  const { autoClear } = gl;
  const scissor = gl.getScissor(new THREE.Vector4());
  const scissorTest = gl.getScissorTest();
  object.frustumCulled = false;
  camera.layers.set(LAYER);
  gl.autoClear = false;
  gl.setScissor(0, 0, 1, 1);
  gl.setScissorTest(true);
  try {
    gl.render(scene, camera);
  } finally {
    gl.setScissor(scissor);
    gl.setScissorTest(scissorTest);
    gl.autoClear = autoClear;
    camera.layers.mask = mask;
    object.frustumCulled = frustumCulled;
    restore.forEach((undo) => undo());
  }
}

const uploaded = new WeakMap<THREE.WebGLRenderer, WeakSet<THREE.Texture>>();

type Options = {
  rank: number;
  /** When its textures are ready to be uploaded. */
  painted?: Promise<unknown>;
};

/** Gets an object of the scene ready to be drawn: its shaders, then its textures, then its
 *  geometry. It can stay hidden. */
export async function warm(
  root: THREE.Object3D,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  { rank, painted }: Options,
) {
  // The shaders depend on there being reflections.
  await scene.userData.studio;
  // One of each is enough.
  const materials = new Map<THREE.Material, Drawable>();
  const pairs = new Map<string, Drawable>();
  root.traverse((object) => {
    if (!isDrawable(object)) return;
    materials.set(object.material, object);
    pairs.set(`${object.geometry.id} ${object.material.id}`, object);
  });

  // Asked for in batches, and linked by the driver in threads of its own.
  const links: Promise<unknown>[] = [];
  await Promise.all(
    [...materials.values()].map((object) =>
      turn(rank, () => void links.push(gl.compileAsync(object, camera, scene))),
    ),
  );
  await Promise.all(links);

  await painted;
  const seen = uploaded.get(gl) ?? new WeakSet();
  uploaded.set(gl, seen);
  const textures = new Set([...materials.keys()].flatMap(texturesOf).filter((texture) => !seen.has(texture)));
  await Promise.all(
    [...textures].map((texture) => {
      seen.add(texture);
      const { width = 0 } = texture.image as { width?: number };
      return turn(rank, () => gl.initTexture(texture), width >= BIG);
    }),
  );

  await Promise.all([...pairs.values()].map((object) => turn(rank, () => drawOnce(object, gl, scene, camera))));
}
