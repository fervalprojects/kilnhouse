import { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { beers, type Beer } from "@/data/beers";
import { asset } from "@/lib/asset";
import { createCanMaterials, LABEL, labelLight } from "@/lib/canMaterials";
import { dew, lid } from "@/lib/cold/dew";
import { swaps } from "@/lib/hero/canSwap";
import { createLabelTexture, paintLabels, type LabelTexture } from "@/lib/label";
import { LIP, placeGlass, pouring } from "@/lib/pour/glass";
import { pourProgress } from "@/lib/pour/progress";
import { cards, canOnScreen } from "@/lib/range/cards";
import { rig } from "@/lib/rig";
import { viewport as page } from "@/lib/scroll";
import { skipHidden } from "@/lib/skipHidden";
import { createShadowTexture } from "@/lib/shadowTexture";
import { allTracked, turn, warm } from "@/lib/warmup";
import { useStore } from "@/store/useStore";

const MODEL = asset("/models/can.glb");
/** The model is 1 unit tall. */
const CAN_RADIUS = 0.2027;
/** Radius of the rolled edge of the lid. */
const LIP_RADIUS = 0.158;

const DAMPING = 7;
/** How long the gate waits for the rest of the warm-up, once the labels are painted. What's
 *  left goes on during the logo's finale, the cans first. */
const LONGEST_WAIT_MS = 400;

const { clamp, lerp } = THREE.MathUtils;

const axis = new THREE.Vector3();
const downhill = new THREE.Vector3();

/** From the can's centre to the lowest point of its rim, where beer would run out. */
function lipOffset(quaternion: THREE.Quaternion, scale: number, target: THREE.Vector3) {
  axis.set(0, 1, 0).applyQuaternion(quaternion);
  downhill.set(0, -1, 0).addScaledVector(axis, axis.y);
  // An upright can has no lowest point.
  if (downhill.lengthSq() < 1e-6) downhill.set(-1, 0, 0);
  downhill.normalize();
  return target.copy(axis).multiplyScalar(0.5).addScaledVector(downhill, LIP_RADIUS).multiplyScalar(scale);
}

/** The point at z = 0 that shows at some pixel of the canvas. */
function worldAt(x: number, y: number, size: { width: number; height: number }, camera: THREE.Camera, target: THREE.Vector3) {
  target.set((x / size.width) * 2 - 1, 1 - (y / size.height) * 2, 0.5).unproject(camera).sub(camera.position);
  return target.multiplyScalar(-camera.position.z / target.z).add(camera.position);
}

type CanProps = { beer: Beer; index: number; label: LabelTexture; shadow: THREE.Texture };

function Can({ beer, index, label, shadow }: CanProps) {
  const { nodes } = useGLTF(MODEL, false) as unknown as { nodes: Record<string, THREE.Mesh> };
  const materials = useMemo(() => createCanMaterials(beer.colors, label, cards[index].dim), [beer, label, index]);
  const root = useRef<THREE.Group>(null);
  const can = useRef<THREE.Group>(null);
  const sheen = useRef<THREE.Group>(null);
  const shadowMesh = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>(null);
  const pose = useRef({ x: 0, y: 0, s: 0, rx: 0, ry: 0, rz: 0, lock: 0, started: false });
  const toLip = useRef(new THREE.Vector3());
  const stand = useRef({ x: 0, y: 0, height: 1 });
  const place = useRef(new THREE.Vector3());
  const parallax = useRef({ x: 0, y: 0, lean: 0 });

  useEffect(
    () => () => Object.values(materials).forEach((material) => material.dispose()),
    [materials],
  );

  useEffect(() => void skipHidden(root.current!), []);

  useFrame(({ viewport, size, camera, clock }, delta) => {
    if (!root.current || !can.current || !sheen.current || !shadowMesh.current) return;
    const body = can.current;

    // Visible size at z = 0. The canvas is as tall as the screen without its URL bar;
    // poses are relative to the pinned panels, which fill the top of it.
    const width = viewport.width;
    const height = viewport.height * ((page.stageHeight || size.height) / size.height);
    const centreY = (viewport.height - height) / 2;

    const swap = swaps[index];
    const card = cards[index];
    const solo = 1 - card.land; // no swaps on the cards, where every can is out
    const targetX = rig.x * width;
    const targetY = centreY + rig.y * height;
    const targetScale = rig.s * height;

    const damped = pose.current;
    const k = damped.started ? 1 - Math.exp(-DAMPING * Math.min(delta, 0.1)) : 1;
    damped.started = true;
    damped.x = lerp(damped.x, targetX, k);
    damped.y = lerp(damped.y, targetY, k);
    damped.s = lerp(damped.s, targetScale, k);
    damped.rx = lerp(damped.rx, rig.rx, k);
    damped.ry = lerp(damped.ry, rig.ry, k);
    damped.rz = lerp(damped.rz, rig.rz, k);

    damped.lock = lerp(damped.lock, rig.lock, k);

    const drift = parallax.current;
    drift.x = lerp(drift.x, rig.pointerX, k);
    drift.y = lerp(drift.y, rig.pointerY, k);
    drift.lean = lerp(drift.lean, clamp(rig.velocity * 0.05, -0.18, 0.18), k);

    // While it's being read the can moves so that the band of light stays put on screen.
    // The label is nearer than the can's centre, so it looks further from eye level.
    const spot = labelLight.uSpot.value;
    const nearer = camera.position.z / (camera.position.z - CAN_RADIUS * damped.s);
    const eye = camera.position.y;
    const lightY = eye + (centreY + rig.readLine * height - eye) / nearer;
    const bandY = LABEL.top - LABEL.height * labelLight.uBand.value.x;
    const readingY = lightY - bandY * damped.s * Math.cos(damped.rz);
    const calm = (1 - spot * 0.8) * (1 - damped.lock);

    // The entrance after the preloader and the beer swaps have easings of their own, so
    // they're added on top, undamped.
    const below = 1 - rig.intro;
    body.position.x = damped.x + drift.x * 0.15 * (1 - damped.lock) + swap.x * solo * width;
    body.position.y = lerp(damped.y, readingY, spot) + drift.y * 0.08 * calm + (swap.y * solo - below * 1.15) * height;
    body.scale.setScalar(damped.s);
    body.rotation.x = damped.rx + (drift.lean - drift.y * 0.08) * calm;
    body.rotation.y = damped.ry + drift.x * 0.25 * (1 - damped.lock) + swap.ry * solo - below * 4;
    body.rotation.z = damped.rz + swap.rz * solo - below * 0.5;

    // While it pours, it hangs from its lip, whatever its angle.
    const offset = lipOffset(body.quaternion, damped.s, toLip.current);
    if (damped.lock > 0.001) {
      const glass = placeGlass(width, height, centreY);
      body.position.x = lerp(body.position.x, glass.x + LIP.x * glass.size - offset.x + swap.x * width, damped.lock);
      body.position.y = lerp(body.position.y, glass.base + LIP.y * glass.size - offset.y + swap.y * height, damped.lock);
      body.position.z = -offset.z * damped.lock;
    } else body.position.z = 0;

    // ---- On its card. The active can comes from wherever it was, the others from above.
    const landed = card.land * card.land * (3 - 2 * card.land);
    const active = index === useStore.getState().active;
    const box = canOnScreen(card, stand.current);
    const standing = worldAt(box.x, box.y, size, camera, place.current);
    const boxHeight = (box.height / size.height) * viewport.height * card.pop.value * (1 - card.tuck);
    if (card.land > 0) {
      const fall = active ? 0 : (1 - landed) * height * 1.15;
      const from = active ? landed : 1;
      body.position.x = lerp(body.position.x, standing.x, from);
      body.position.y = lerp(body.position.y, standing.y, from) + fall;
      body.position.z *= 1 - from;
      body.scale.setScalar(Math.max(1e-4, lerp(damped.s, boxHeight, from)));
      // It faces the camera even at the end of the row.
      const facing = Math.atan2(camera.position.x - standing.x, camera.position.z);
      const wobble = Math.sin(clock.elapsedTime * 8) * 0.055 * card.hover;
      body.rotation.x = lerp(body.rotation.x, 0, from);
      body.rotation.y = lerp(body.rotation.y, damped.ry + facing, from) + card.spin - (fall / height) * 4;
      body.rotation.z = lerp(body.rotation.z, wobble, from) + (fall / height) * 0.5;
    }
    Object.assign(card.at, { x: body.position.x, y: body.position.y, z: body.position.z });
    card.size = body.scale.x;

    root.current.visible = swap.shown || card.land > 0.001;
    sheen.current.visible = dew.uFrost.value > 0.02;
    if (active) {
      pouring.lip.x = body.position.x + offset.x;
      pouring.lip.y = body.position.y + offset.y;
      pouring.lip.z = body.position.z + offset.z;
      lid.set(0, 0.49 * damped.s, 0).applyQuaternion(body.quaternion).add(body.position);
    }

    // The shadow stays level under the lowest point of the tilted can.
    const scale = body.scale.x;
    const cos = Math.abs(Math.cos(body.rotation.z));
    const sin = Math.abs(Math.sin(body.rotation.z));
    const halfHeight = (0.5 * cos + CAN_RADIUS * sin) * scale;
    const halfWidth = (CAN_RADIUS * cos + 0.5 * sin) * scale;
    const plane = shadowMesh.current;
    const floor = body.position.y - halfHeight - 0.05 * scale * (1 - landed);
    plane.position.set(body.position.x, floor, -0.5);
    // Further back than the can, so at the ends of the row it would show off to one side.
    const further = 1 + (0.5 / camera.position.z) * landed;
    plane.position.x = camera.position.x + (plane.position.x - camera.position.x) * further;
    plane.position.y = camera.position.y + (plane.position.y - camera.position.y) * further;
    plane.scale.set(halfWidth * 2.8, scale * 0.13, 1);
    // There is no floor inside the beer or in the dark, nor near a can in mid-air.
    const tipped = pourProgress().arrived * Math.abs(damped.rz) * 2;
    const airborne = Math.min(1, (Math.abs(swap.y) * solo + below) * 2.5 + tipped + (1 - card.pop.value) * 2 + card.tuck * 3 + (active ? 0 : (1 - landed) * 4));
    plane.material.opacity = 0.42 * Math.max(0, 1 - rig.dive * 4) * (1 - rig.deep) * (1 - airborne);
  });

  return (
    <group ref={root}>
      <group ref={can} rotation-order="ZXY">
        <mesh geometry={nodes.label.geometry} material={materials.label} />
        <mesh geometry={nodes.shoulder.geometry} material={materials.shoulder} />
        <mesh geometry={nodes.metal.geometry} material={materials.metal} />
        <group ref={sheen}>
          <mesh geometry={nodes.label.geometry} material={materials.sheen} renderOrder={20} />
          <mesh geometry={nodes.shoulder.geometry} material={materials.sheen} renderOrder={20} />
        </group>
      </group>
      <mesh ref={shadowMesh} renderOrder={-1}>
        <planeGeometry />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function Cans() {
  const root = useRef<THREE.Group>(null);
  const shadow = useMemo(() => createShadowTexture(), []);
  const labels = useMemo(() => beers.map(createLabelTexture), []);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  useEffect(() => () => shadow.dispose(), [shadow]);

  // Mounts once the model has loaded. The gate opens when the labels are painted, and
  // waits a bit more for the rest.
  useEffect(() => {
    const stop = new AbortController();
    const prepare = async () => {
      const labelled = paintLabels(labels, (label) => void turn(0, () => gl.initTexture(label), true), stop.signal);
      const enough = labelled.then(() => new Promise((resolve) => setTimeout(resolve, LONGEST_WAIT_MS)));
      const warmed = warm(root.current!, gl, scene, camera, { rank: 0, painted: labelled });
      await Promise.race([warmed.then(allTracked), enough]);
      if (!stop.signal.aborted) useStore.getState().setReady();
    };
    void prepare();
    return () => {
      stop.abort();
      labels.forEach((label) => label.dispose());
    };
  }, [gl, scene, camera, labels]);

  return (
    <group ref={root}>
      {beers.map((beer, index) => (
        <Can key={beer.id} beer={beer} index={index} label={labels[index]} shadow={shadow} />
      ))}
    </group>
  );
}

useGLTF.preload(MODEL, false);
