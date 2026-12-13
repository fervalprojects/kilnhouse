import * as THREE from "three";
import { beers, type BeerId } from "@/data/beers";
import { isPhone } from "@/lib/device";
import { loadModel } from "@/lib/ingredients/models";
import { createRandom } from "@/lib/random";
import { rig } from "@/lib/rig";
import { viewport as page } from "@/lib/scroll";
import { gateReady, turn, warm } from "@/lib/warmup";
import { useStore } from "@/store/useStore";
import { storms } from "./pieces";
import { updateWind, wind } from "./wind";

/** Pieces hugging the can, and pieces in the storm around it. */
const COUNTS = { wide: { close: 12, far: 58 }, phone: { close: 7, far: 21 } };
/** Size of an average piece, in can heights. */
const CLOSE_SIZE = 0.105;
const FAR_SIZE = 0.16;
/** Depth of the storm compared to its width. */
const FLATTEN = 0.5;
const DAMPING = 8;
/** In the warm-up. */
const RANK = 4;

/** Where there is copy on wide screens, as ellipses in half screens from the centre.
 *  Pieces shrink away as they reach them: the section's tag, the aside and the gauge. */
const CALM_SPOTS = [
  { x: -0.93, y: 0.76, rx: 0.1, ry: 0.07 },
  { x: 0.76, y: 0.6, rx: 0.29, ry: 0.24 },
  { x: 0, y: -0.93, rx: 0.28, ry: 0.18 },
];

const TURN = Math.PI * 2;
const { smoothstep, lerp } = THREE.MathUtils;

type Piece = {
  close: boolean;
  /** Distance from the axis: can heights if close, else a fraction of half the screen. */
  radius: number;
  angle: number;
  /** Radians per second in calm weather. */
  speed: number;
  /** Where in its climb it starts, 0 at the bottom and 1 at the top. */
  height: number;
  climb: number;
  size: number;
  axis: THREE.Vector3;
  tumble: number;
  turned: number;
  /** When it leaves the can, from 0 to 0.35 of the burst. */
  delay: number;
};

type Swarm = { mesh: THREE.InstancedMesh; model: THREE.Matrix4; pieces: Piece[] };
type Storm = { group: THREE.Group; swarms: Swarm[] };

/** The ingredients that fly out of the can and around it. All six beers' are built, and
 *  only the active one is drawn, so switching costs nothing. */
export function createStorm(
  root: THREE.Group,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const counts = isPhone() ? COUNTS.phone : COUNTS.wide;
  const built = new Map<BeerId, Storm>();
  let stopped = false;

  const build = async (id: BeerId) => {
    const flyers = storms[id];
    await gateReady;
    const meshes = await Promise.all(flyers.map(({ model }) => loadModel(model)));
    await turn(RANK, () => {}); // or all six would be built in one go
    if (stopped) return;
    const random = createRandom(beers.findIndex((beer) => beer.id === id) * 97 + 13);

    // Deal the pieces out, so that each ingredient is spread over the whole storm.
    const dealt: Piece[][] = flyers.map(() => []);
    const total = counts.close + counts.far;
    const owed = flyers.map(() => 0);
    for (let i = 0; i < total; i++) {
      flyers.forEach(({ share }, f) => (owed[f] += share));
      const next = owed.indexOf(Math.max(...owed));
      owed[next] -= 1;
      const close = i < counts.close;
      const along = close ? i / counts.close : (i - counts.close) / counts.far;
      dealt[next].push({
        close,
        radius: close ? 0.29 + random() * 0.08 : 0.42 + random() * 0.62,
        // The golden angle keeps neighbours in height far apart around the axis.
        angle: i * 2.39996 + random() * 0.5,
        speed: close ? 0.75 + random() * 0.35 : 0.28 + random() * 0.22,
        height: along,
        climb: close ? 0.035 + random() * 0.02 : 0.045 + random() * 0.035,
        size: flyers[next].size * (close ? CLOSE_SIZE : FAR_SIZE) * (0.7 + random() * 0.6),
        axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
        tumble: 0.5 + random() * 1.1,
        turned: random() * TURN,
        delay: random() * 0.35,
      });
    }

    const group = new THREE.Group();
    const swarms = flyers.map(({ tint, model }, f): Swarm => {
      const source = meshes[f];
      const material = (source.material as THREE.MeshStandardMaterial).clone();
      if (tint) material.color.setRGB(...tint);
      if (model === "leaf" || model === "hop") material.side = THREE.DoubleSide;
      const mesh = new THREE.InstancedMesh(source.geometry, material, dealt[f].length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const nothing = new THREE.Matrix4().makeScale(0, 0, 0);
      dealt[f].forEach((_, i) => mesh.setMatrixAt(i, nothing));
      // The bounds of a swarm change every frame.
      mesh.frustumCulled = false;
      group.add(mesh);
      return { mesh, model: source.matrixWorld.clone(), pieces: dealt[f] };
    });
    group.visible = false;
    root.add(group);

    await warm(group, gl, scene, camera, { rank: RANK });
    if (!stopped) built.set(id, { group, swarms });
  };
  // The active beer first.
  const { active } = useStore.getState();
  beers.forEach((_, i) => build(beers[(active + i) % beers.length].id).catch(console.error));

  // ---- Every frame.
  const damped = { burst: 0, pop: 0 };
  let travelled = 0; // seconds of calm wind
  const centre = new THREE.Vector2();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();

  const update = (delta: number, width: number, viewHeight: number, canvasHeight: number) => {
    const dt = Math.min(delta, 0.1);
    updateWind(dt);
    const k = 1 - Math.exp(-DAMPING * dt);
    damped.burst = lerp(damped.burst, rig.burst, k);
    damped.pop = lerp(damped.pop, rig.pop, k);
    const visible = damped.burst > 0.002 || rig.burst > 0;
    const current = beers[useStore.getState().active].id;
    root.visible = visible;
    for (const [id, storm] of built) storm.group.visible = id === current;
    const storm = built.get(current);
    if (!visible || !storm) return;

    if (!still) travelled += dt * wind.speed;
    // Scrolling carries it along too, even without any wind.
    const time = travelled + rig.orbit * 4;

    const height = viewHeight * ((page.stageHeight || canvasHeight) / canvasHeight);
    const unit = rig.s * height;
    centre.set(rig.x * width, (viewHeight - height) / 2 + rig.y * height);
    const half = width / 2;
    const eye = camera.position;
    const spots = page.viewportWidth >= 768 && width > height && page.viewportHeight >= 560 ? CALM_SPOTS : [];

    for (const { mesh, model, pieces } of storm.swarms) {
      pieces.forEach((piece, i) => {
        const { close, delay } = piece;
        const out = smoothstep(damped.burst, delay, delay + 0.65);
        const climbed = piece.height + time * piece.climb;
        const h = climbed - Math.floor(climbed);
        const angle = piece.angle + time * piece.speed;
        // Wider at the top, like a tornado.
        const radius = close ? piece.radius * unit : piece.radius * half * (0.72 + h * 0.4);
        position.set(
          centre.x + Math.cos(angle) * radius * out,
          centre.y + (h - 0.5) * (close ? unit * 0.95 : viewHeight * 1.25) * out,
          Math.sin(angle) * radius * (close ? 1 : FLATTEN) * out,
        );
        quaternion.setFromAxisAngle(piece.axis, piece.turned + time * piece.tumble);
        // Gone at both ends of the climb, so nobody sees it go back to the bottom.
        let shown = smoothstep(h, 0, 0.1) * (1 - smoothstep(h, 0.9, 1));
        // Where it is on screen (the camera looks straight ahead), for the copy's sake.
        const nearer = eye.z / (eye.z - position.z);
        const x = (eye.x + (position.x - eye.x) * nearer) / half;
        const y = ((position.y - eye.y) * nearer) / (viewHeight / 2);
        for (const spot of spots) {
          shown *= smoothstep(Math.hypot((x - spot.x) / spot.rx, (y - spot.y) / spot.ry), 0.95, 1.5);
        }
        scale.setScalar(Math.max(1e-5, piece.size * unit * damped.pop * shown));
        matrix.compose(position, quaternion, scale).multiply(model);
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    update,
    dispose() {
      stopped = true;
      for (const { group, swarms } of built.values()) {
        root.remove(group);
        for (const { mesh } of swarms) {
          (mesh.material as THREE.Material).dispose();
          mesh.dispose();
        }
      }
    },
  };
}
