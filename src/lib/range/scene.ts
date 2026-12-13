import * as THREE from "three";
import { beers, type BeerId } from "@/data/beers";
import { isPhone } from "@/lib/device";
import { BLOW_S, createBreath, PUFF_S } from "@/lib/ingredients/breath";
import { createFace } from "@/lib/ingredients/face";
import { kits } from "@/lib/ingredients/kits";
import { loadModel } from "@/lib/ingredients/models";
import { createRandom } from "@/lib/random";
import { rig } from "@/lib/rig";
import { skipHidden } from "@/lib/skipHidden";
import { viewport as page } from "@/lib/scroll";
import { storms } from "@/lib/storm/pieces";
import { gateReady, turn, warm } from "@/lib/warmup";
import { cards, type Card } from "./cards";

/** All in can heights, from the can's centre. */
const PEEK = {
  wide: { size: 0.42, hidden: 0.02, out: 0.35, further: 0.09, y: -0.25 },
  // Between the can and the edge of the card: the copy is on the other side.
  phone: { size: 0.34, hidden: 0, out: 0.26, further: 0.03, y: -0.33 },
};
const BEHIND = -0.32;

/** In the warm-up. */
const RANK = 5;

const BURST_S = 1.5;
const PER_FLYER = { wide: 6, phone: 4 };
const BURST_SIZE = 0.15;

const FIRST_BREATH_S = 0.75;
const BREATH_EVERY_S = 5;

const { clamp, lerp } = THREE.MathUtils;

type Piece = { direction: THREE.Vector3; axis: THREE.Vector3; size: number; delay: number };

async function buildPeeker(id: BeerId, index: number, phone: boolean) {
  const { character } = kits[id];
  const flyers = storms[id];
  await gateReady;
  const [mesh, ...sources] = await Promise.all([
    loadModel(character.model),
    ...flyers.map(({ model }) => loadModel(model)),
  ]);

  await turn(RANK, () => {}); // or all six would be built in one go
  const group = skipHidden(new THREE.Group());
  const holder = new THREE.Group();
  const body = new THREE.Group();
  const material = (mesh.material as THREE.MeshStandardMaterial).clone();
  const tint = new THREE.Color(...(character.tint ?? [1, 1, 1]));
  const fruit = new THREE.Mesh(mesh.geometry, material);
  // Decoding leaves a scale and an offset on the node.
  mesh.matrixWorld.decompose(fruit.position, fruit.quaternion, fruit.scale);
  body.add(fruit);
  holder.add(body);

  const face = createFace(character.face.brows);
  face.group.position.set(0, character.face.y, character.face.z);
  face.group.scale.setScalar(character.face.scale);
  holder.add(face.group);

  const breath = createBreath(id, phone ? 20 : 32);
  group.add(holder, breath.group);

  // What jumps out of the can when its card opens.
  const random = createRandom(index * 53 + 5);
  const count = phone ? PER_FLYER.phone : PER_FLYER.wide;
  const total = count * flyers.length;
  const swarms = flyers.map((flyer, f) => {
    const source = sources[f];
    const look = (source.material as THREE.MeshStandardMaterial).clone();
    if (flyer.tint) look.color.setRGB(...flyer.tint);
    if (flyer.model === "leaf" || flyer.model === "hop") look.side = THREE.DoubleSide;
    const swarm = new THREE.InstancedMesh(source.geometry, look, count);
    swarm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    swarm.frustumCulled = false;
    group.add(swarm);
    const pieces = Array.from({ length: count }, (_, i): Piece => {
      const angle = ((i * flyers.length + f + random() * 0.7) / total) * Math.PI * 2;
      const speed = 0.6 + random() * 0.55;
      return {
        direction: new THREE.Vector3(Math.cos(angle) * speed, Math.sin(angle) * speed + 0.15, (random() - 0.35) * 0.7),
        axis: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
        size: flyer.size * BURST_SIZE * (0.7 + random() * 0.6),
        delay: random() * 0.08,
      };
    });
    return { mesh: swarm, model: source.matrixWorld.clone(), pieces };
  });

  return { id, index, group, holder, body, material, tint, face, breath, swarms };
}
type Peeker = Awaited<ReturnType<typeof buildPeeker>>;

/** The characters behind the cans of the range, and what bursts out of an open card. */
export function createPeekers(
  root: THREE.Group,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = isPhone();
  const peekers: Peeker[] = [];
  let stopped = false;

  // ---- Building
  const disposePeeker = ({ group, material, face, breath, swarms }: Peeker) => {
    root.remove(group);
    material.dispose();
    face.dispose();
    breath.dispose();
    for (const { mesh } of swarms) {
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  };
  const build = async (id: BeerId, index: number) => {
    const peeker = await buildPeeker(id, index, phone);
    if (stopped) return disposePeeker(peeker);
    peeker.group.visible = false;
    root.add(peeker.group);
    await warm(peeker.group, gl, scene, camera, { rank: RANK });
    if (!stopped) peekers.push(peeker);
  };
  beers.forEach(({ id }, index) => build(id, index).catch(console.error));

  // ---- Every frame.
  let time = 0;
  const mouth = new THREE.Vector3();
  const path = new THREE.Vector2();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const look = { x: 0, y: 0 };

  const updateBurst = ({ swarms }: Peeker, card: Card) => {
    const bursting = !still && card.openFor < BURST_S + 0.1;
    for (const { mesh, model, pieces } of swarms) {
      mesh.visible = bursting;
      if (!mesh.visible) continue;
      pieces.forEach(({ direction, axis, size, delay }, i) => {
        const t = Math.max(0, card.openFor - 0.1 - delay);
        const life = clamp(t / (BURST_S - 0.2), 0, 1);
        // Out fast, held back by the air, then down.
        const gone = (1 - Math.exp(-t * 4.2)) * card.size;
        position.copy(card.at).addScaledVector(direction, gone);
        position.y -= t * t * 0.42 * card.size;
        quaternion.setFromAxisAngle(axis, t * 5 + i);
        scale.setScalar(Math.max(1e-5, size * card.size * Math.min(1, t * 9) * Math.min(1, (1 - life) * 3)));
        matrix.compose(position, quaternion, scale).multiply(model);
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  const updatePeeker = (peeker: Peeker, dt: number, width: number, height: number) => {
    const { id, index, group, holder, body, material, tint, face, breath } = peeker;
    const card = cards[index];
    group.visible = card.peek > 0.004;
    if (!group.visible) return;

    const portrait = page.viewportWidth < 768 || page.viewportWidth < page.viewportHeight;
    const place = portrait ? PEEK.phone : PEEK.wide;
    const turned = clamp(card.flip, 0, 1);
    // On the back of a wide card the can moves to the left, and the copy to its right.
    const side = portrait ? -1 : lerp(1, -1, turned);
    const reach = lerp(place.hidden, place.out + Math.max(card.hover, turned * 0.6) * place.further, card.peek);
    const unit = card.size;
    const t = still ? 0 : time + index * 1.7;

    // Same order as the hero's: cheeks first, then out.
    const since = card.openFor - FIRST_BREATH_S;
    const breathing = still || since < 0 || since === Infinity ? -1 : since % BREATH_EVERY_S;
    const blowing = breathing - PUFF_S;
    const puff = breathing > 0 && blowing < 0 ? Math.sin((breathing / PUFF_S) * (Math.PI / 2)) : 0;
    const blow = blowing > 0 ? clamp(Math.min(blowing * 8, (BLOW_S - blowing) * 5), 0, 1) : 0;

    const gone = card.pop.value < 0.5; // nothing to hide behind: it ducks
    const size = place.size * (kits[id].character.scale ?? 1);
    holder.position.set(
      card.at.x + side * reach * unit,
      card.at.y + (place.y + Math.sin(t * 1.3) * 0.012 + card.hover * 0.03) * unit,
      0,
    );
    // Slid back along its line to the camera, so it looks the same but is behind the can.
    const nearer = (BEHIND * unit) / camera.position.z;
    holder.position.lerp(camera.position, nearer);
    const shown = gone ? 0 : clamp(card.peek * 1.6, 0, 1);
    holder.userData.shown = lerp(holder.userData.shown ?? 0, shown, 1 - Math.exp(-14 * dt));
    holder.scale.setScalar(Math.max(1e-4, size * unit * holder.userData.shown * (1 - nearer)));
    holder.scale.x *= 1 + puff * 0.06;
    holder.rotation.z = -side * (0.16 + card.hover * 0.1) * card.peek + Math.sin(t * 1.1) * 0.03 + puff * 0.08;
    const [rx, ry, rz] = kits[id].character.rotation;
    body.rotation.set(rx + Math.sin(t * 0.55) * 0.05, ry + Math.sin(t * 0.42) * 0.1, rz);
    material.color.copy(tint).multiplyScalar(card.dim.value);

    const { y: faceY, z: faceZ } = kits[id].character.face;
    const depth = camera.position.z - holder.position.z;
    face.group.position.x = ((camera.position.x - holder.position.x) / depth) * faceZ;
    face.group.position.y = faceY + ((camera.position.y - holder.position.y) / depth) * faceZ;
    look.x = phone ? Math.sin(t * 0.7) * 2.2 : (rig.pointerX - holder.position.x / (width / 2)) * 2.5;
    look.y = phone ? Math.sin(t * 0.43) * 1.4 : (rig.pointerY - holder.position.y / (height / 2)) * 2.5;
    if (blow) Object.assign(look, { x: side * 2, y: 1 });
    face.update(still ? 0 : dt, look, blow, puff);
    face.setOpacity(clamp(card.dim.value * 1.4 - 0.4, 0.25, 1));

    holder.updateWorldMatrix(true, true);
    face.mouth.getWorldPosition(mouth);
    // Away from the copy.
    path.set(side * 0.75 * unit, 0.5 * unit);
    breath.update(breathing, mouth, path, unit * 0.8, 1);
    updateBurst(peeker, card);
  };

  return {
    update(delta: number, width: number, height: number) {
      const dt = Math.min(delta, 0.1);
      time += dt;
      for (const peeker of peekers) updatePeeker(peeker, dt, width, height);
    },
    dispose() {
      stopped = true;
      peekers.forEach(disposePeeker);
    },
  };
}
