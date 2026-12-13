import * as THREE from "three";
import { beers, type BeerId } from "@/data/beers";
import { isPhone } from "@/lib/device";
import { rig } from "@/lib/rig";
import { skipHidden } from "@/lib/skipHidden";
import { viewport as page } from "@/lib/scroll";
import { gateReady, track, turn, warm } from "@/lib/warmup";
import { useStore, type Direction } from "@/store/useStore";
import { BLOW_S, BREATH_S, createBreath, PUFF_S } from "./breath";
import { createFace } from "./face";
import { compactSlots, kits, wideSlots, type Slot } from "./kits";
import { loadModel } from "./models";

const ENTER_S = 0.95;
const ENTER_DELAY_S = 0.22;
const LEAVE_S = 0.75;
const WHIRL = 4; // radians

const FIRST_BREATH_S = 1.6;
const BREATH_EVERY_S = 9;

/** Screens wider than this, in can heights from the centre, don't spread the pieces more. */
const MAX_HALF_WIDTH = 1.08;
// The copy's share of the screen, in pixels from the bottom and as a fraction from the top.
const COPY_PX = { compact: 152, left: 150, right: 98 };
const COMPACT_NAME_BOTTOM = 0.42;
const NAV_PX = 74;

const { clamp, lerp, randFloat } = THREE.MathUtils;
const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
const easeOutBack = (p: number) => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2;

/** Displacement from the slot, in can heights; `spin` in radians. */
type Offset = { x: number; y: number; scale: number; spin: number };

type Piece = {
  slot: Slot;
  /** Moves and scales. */
  holder: THREE.Group;
  /** Turns. The face stays out of it. */
  body: THREE.Object3D;
  rest: THREE.Euler;
  scale: number;
  phase: number;
  now: Offset;
  from: Offset;
  to: Offset;
  start: number;
};

type BuiltKit = {
  id: BeerId;
  group: THREE.Group;
  pieces: Piece[];
  materials: THREE.MeshStandardMaterial[];
  character: Piece;
  face: ReturnType<typeof createFace>;
  breath: ReturnType<typeof createBreath>;
  leaving: boolean;
  /** When the next breath starts. */
  breathAt: number;
};

/** Size of the visible world at z = 0. */
type View = { width: number; height: number; canvasHeight: number };

/** The fruit, hops and leaves around the hero can. `root` is an empty group in `scene`. */
export function createIngredients(
  root: THREE.Group,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = isPhone();
  const built = new Map<BeerId, Promise<BuiltKit>>();
  const ready = new Map<BeerId, BuiltKit>();
  let stopped = false;
  let time = 0;
  let compact = page.viewportWidth < 768 || page.viewportWidth < page.viewportHeight;

  // ---- Building. Each kit is made once.
  const build = async (id: BeerId): Promise<BuiltKit> => {
    const kit = kits[id];
    const looks = {
      large: kit.large,
      character: kit.character,
      small: kit.small,
      leaf: { model: "leaf", rotation: [0.2, 0.3, 0], tint: kit.leafTint } as typeof kit.small,
    };
    // The first beer's is wanted as soon as the gate opens.
    const rank = id === beers[useStore.getState().active].id ? 0 : 1;
    if (rank) await gateReady;
    const roles = Object.keys(looks) as Slot["role"][];
    const sources = await Promise.all(
      roles.map(async (role) => {
        const look = looks[role];
        const mesh = await loadModel(look.model);
        const material = (mesh.material as THREE.MeshStandardMaterial).clone();
        if (look.tint) material.color.setRGB(...look.tint);
        // Always, so that fading them out needs no other shader.
        material.transparent = true;
        material.side = role === "leaf" || look.model === "hop" ? THREE.DoubleSide : THREE.FrontSide;
        // They write depth. With two passes three would also look for their shader in every frame.
        material.forceSinglePass = true;
        return { role, look, mesh, material };
      }),
    );

    await turn(rank, () => {}); // or all six would be built in one go
    const group = skipHidden(new THREE.Group());
    const slots = compact ? compactSlots : wideSlots;
    const pieces = slots.map((slot, i): Piece => {
      const { look, mesh, material } = sources.find((source) => source.role === slot.role)!;
      const holder = new THREE.Group();
      const body = new THREE.Group();
      const model = new THREE.Mesh(mesh.geometry, material);
      // Decoding leaves a scale and an offset on the node.
      mesh.matrixWorld.decompose(model.position, model.quaternion, model.scale);
      body.add(model);
      holder.add(body);
      group.add(holder);
      const hidden = { x: 0, y: 0, scale: 0, spin: 0 };
      return {
        slot,
        holder,
        body,
        rest: new THREE.Euler(...look.rotation),
        scale: look.scale ?? 1,
        phase: i * 2.4,
        now: { ...hidden },
        from: { ...hidden },
        to: { ...hidden },
        start: 0,
      };
    });

    const character = pieces.find(({ slot }) => slot.role === "character")!;
    const { y, z, scale, brows } = kit.character.face;
    const face = createFace(brows);
    face.group.position.set(0, y, z);
    face.group.scale.setScalar(scale);
    character.holder.add(face.group);

    const breath = createBreath(id, phone ? 24 : 44);
    group.add(breath.group);

    const materials = sources.map((source) => source.material);
    root.add(group);
    group.visible = false;
    await warm(group, gl, scene, camera, { rank });
    return { id, group, pieces, materials, character, face, breath, leaving: true, breathAt: Infinity };
  };

  const prepare = (id: BeerId) => {
    let kit = built.get(id);
    if (!kit) {
      const madeFor = compact;
      kit = build(id).then((result) => {
        if (stopped || madeFor !== compact) disposeKit(result);
        else ready.set(id, result);
        return result;
      });
      built.set(id, kit);
      // Only the first one is worth keeping the gate shut while it downloads.
      if (id === beers[useStore.getState().active].id) track(kit);
    }
    return kit;
  };

  const disposeKit = (kit: BuiltKit) => {
    root.remove(kit.group);
    kit.materials.forEach((material) => material.dispose());
    kit.face.dispose();
    kit.breath.dispose();
  };

  // ---- Coming and going. Both start from wherever the piece is, so they can interrupt
  // each other.
  const enter = (kit: BuiltKit, direction: Direction) => {
    const wasHidden = !kit.group.visible;
    kit.group.visible = true;
    kit.leaving = false;
    kit.pieces.forEach((piece, i) => {
      if (wasHidden) {
        piece.now = {
          x: direction * randFloat(1.5, 2.1),
          y: randFloat(-0.35, 0.25),
          scale: 0,
          spin: direction * WHIRL,
        };
      }
      piece.from = { ...piece.now };
      piece.to = { x: 0, y: 0, scale: 1, spin: 0 };
      piece.start = still ? -Infinity : time + ENTER_DELAY_S + i * 0.055;
    });
    kit.breathAt = kit.character.start + ENTER_S + FIRST_BREATH_S;
  };

  const leave = (kit: BuiltKit, direction: Direction) => {
    kit.leaving = true;
    kit.breathAt = Infinity;
    kit.pieces.forEach((piece) => {
      piece.from = { ...piece.now };
      piece.to = {
        x: -direction * randFloat(1.1, 1.7),
        y: randFloat(0.55, 1.1),
        scale: 0,
        spin: piece.now.spin - direction * 5,
      };
      piece.start = still ? -Infinity : time;
    });
  };

  const show = async (index: number, direction: Direction) => {
    const { id } = beers[index];
    const kit = ready.get(id) ?? (await prepare(id));
    // It may have taken a while.
    const { active, entered } = useStore.getState();
    if (ready.get(id) === kit && entered && active === index) enter(kit, direction);
  };

  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.entered && !previous.entered) {
      void show(state.active, 1);
    } else if (state.entered && state.active !== previous.active) {
      for (const kit of ready.values()) if (!kit.leaving) leave(kit, state.direction);
      void show(state.active, state.direction);
    }
  });

  /** Every beer's, nearest first. */
  const prepareAll = () => {
    const { active } = useStore.getState();
    for (const step of [0, 1, -1, 2, -2, 3]) {
      prepare(beers[(active + step + beers.length) % beers.length].id).catch(console.error);
    }
  };

  // ---- Every frame.
  const centre = new THREE.Vector2();
  const mouth = new THREE.Vector3();
  const path = new THREE.Vector2();
  const look = { x: 0, y: 0 };

  const updatePiece = (kit: BuiltKit, piece: Piece, unit: number, half: number, floor: number[], ceiling: number) => {
    const { slot, now, from, to, phase, rest, holder, body } = piece;
    const p = clamp((time - piece.start) / (kit.leaving ? LEAVE_S : ENTER_S), 0, 1);
    const move = kit.leaving ? p * p : easeOutCubic(p);
    const grow = kit.leaving ? p * p * p : easeOutBack(p);
    now.x = lerp(from.x, to.x, move);
    now.y = lerp(from.y, to.y, move);
    now.spin = lerp(from.spin, to.spin, move);
    now.scale = Math.max(0, lerp(from.scale, to.scale, grow));

    const size = slot.size * half;
    const t = still ? 0 : time;
    const bob = Math.sin(t * 0.9 + phase) * 0.014;
    // Nearer pieces move more with the mouse.
    const depth = 0.015 + (slot.z + 0.4) * 0.07;
    const spread = 1 + rig.leave * 1.3;
    const radius = (size * piece.scale) / 2;
    const y = Math.min(Math.max(slot.y, floor[slot.x < 0 ? 0 : 1] + radius), ceiling - radius);
    holder.position.set(
      centre.x + (slot.x * half * spread + now.x - rig.pointerX * depth) * unit,
      centre.y + (y * spread + now.y + bob - rig.pointerY * depth) * unit,
      0,
    );
    // Slid along its line to the camera, and scaled to match, a piece looks the same at
    // any depth. Depth only decides what is in front.
    const nearer = (slot.z * unit) / camera.position.z;
    holder.position.lerp(camera.position, nearer);
    holder.scale.setScalar(Math.max(1e-4, size * piece.scale * now.scale * unit * (1 - nearer)));

    if (slot.role === "small" || slot.role === "leaf") {
      // A leaf never turns all the way: seen edge-on it would disappear.
      const turn = slot.role === "leaf" ? Math.sin(t * 0.45 + phase) * 0.8 : t * 0.3 + phase;
      body.rotation.set(
        rest.x + Math.sin(t * 0.5 + phase) * 0.45,
        rest.y + turn,
        rest.z + Math.sin(t * 0.37 + phase * 2) * 0.4 + now.spin,
      );
    } else {
      // The big ones only sway: one has to show its cut side, the other its face.
      const sway = slot.role === "large" ? 0.3 : 0.1;
      body.rotation.set(
        rest.x + Math.sin(t * 0.55 + phase) * sway * 0.6,
        rest.y + Math.sin(t * 0.42 + phase) * sway + now.spin * 0.5,
        rest.z + Math.sin(t * 0.33 + phase) * sway * 0.5 + now.spin,
      );
    }
    return p;
  };

  const updateCharacter = (kit: BuiltKit, dt: number, unit: number, opacity: number) => {
    const { character, face, breath } = kit;
    if (!still && time > kit.breathAt + BREATH_S) kit.breathAt += BREATH_EVERY_S;
    const breathing = still ? -1 : time - kit.breathAt;
    const blowing = breathing - PUFF_S;
    const puff = breathing > 0 && blowing < 0 ? Math.sin((breathing / PUFF_S) * (Math.PI / 2)) : 0;
    const blow = blowing > 0 ? clamp(Math.min(blowing * 8, (BLOW_S - blowing) * 5), 0, 1) : 0;

    const { holder, body } = character;
    // Leans back to inhale, forward to blow. Tide shivers.
    holder.position.x += (puff * 0.02 - blow * 0.02) * unit;
    if (blow && kit.id === "tide") holder.position.x += Math.sin(time * 70) * 0.006 * unit * blow;
    holder.rotation.z = character.now.spin + puff * -0.1 + blow * 0.08;
    body.rotation.z -= character.now.spin; // the holder already turns it, face included
    holder.scale.x *= 1 + puff * 0.06;

    // On the line from the fruit to the camera, or it would look off-centre.
    const { y: faceY, z: faceZ } = kits[kit.id].character.face;
    const depth = camera.position.z - holder.position.z;
    face.group.position.x = ((camera.position.x - holder.position.x) / depth) * faceZ;
    face.group.position.y = faceY + ((camera.position.y - holder.position.y) / depth) * faceZ;

    // Where the mouse is from here, in half screens.
    look.x = rig.pointerX - holder.position.x / (viewWidth / 2);
    look.y = rig.pointerY - holder.position.y / (viewHeight / 2);
    if (phone) {
      look.x = Math.sin(time * 0.7) * 1.2;
      look.y = Math.sin(time * 0.43) * 0.8;
    }
    if (blow) Object.assign(look, { x: -1, y: 0.5 });
    look.x *= 2;
    look.y *= 2;
    face.update(still ? 0 : dt, look, blow, puff);
    face.setOpacity(opacity);

    holder.updateWorldMatrix(true, true);
    face.mouth.getWorldPosition(mouth);
    // Across the can and out on the other side. On phones it stops short of the name.
    path
      .set(centre.x - 0.16 * unit - mouth.x, centre.y + (compact ? 0 : 0.08) * unit - mouth.y)
      .multiplyScalar(compact ? 1.45 : 1.7);
    breath.update(breathing, mouth, path, unit, opacity);
  };

  let viewWidth = 1;
  let viewHeight = 1;
  const update = (dt: number, view: View) => {
    time += Math.min(dt, 0.1);
    root.visible = rig.leave < 0.75;
    if (!root.visible) return;

    viewWidth = view.width;
    viewHeight = view.height;
    const pixels = page.stageHeight || view.canvasHeight;
    const height = view.height * (pixels / view.canvasHeight);
    const unit = rig.s * height;
    centre.set(rig.x * view.width, (view.height - height) / 2 + rig.y * height);
    const half = Math.min(MAX_HALF_WIDTH, view.width / 2 / unit);
    const opacity = clamp(1 - rig.leave * 1.7, 0, 1);

    // Keeps the pieces off the copy, whatever the screen's height. In can heights.
    const above = (bottomPx: number) => (bottomPx / pixels - 0.5 - rig.y) / rig.s;
    const floor = compact
      ? [above(COPY_PX.compact), above(COPY_PX.compact)]
      : [above(COPY_PX.left), above(COPY_PX.right)];
    const ceiling = above(compact ? (1 - COMPACT_NAME_BOTTOM) * pixels : pixels - NAV_PX);

    for (const kit of ready.values()) {
      if (!kit.group.visible) continue;
      let gone = kit.leaving;
      for (const piece of kit.pieces) {
        if (updatePiece(kit, piece, unit, half, floor, ceiling) < 1) gone = false;
      }
      if (gone) {
        kit.group.visible = false;
        continue;
      }
      kit.materials.forEach((material) => (material.opacity = opacity));
      updateCharacter(kit, dt, unit, opacity);
    }
  };

  // ---- Between phone and desktop the slots differ: build again.
  const layout = window.matchMedia("(max-width: 767px), (max-aspect-ratio: 0.9999)");
  const onLayout = () => {
    if (layout.matches === compact) return;
    compact = layout.matches;
    ready.forEach(disposeKit);
    ready.clear();
    built.clear();
    if (useStore.getState().entered) void show(useStore.getState().active, 1);
    prepareAll();
  };
  compact = layout.matches;
  layout.addEventListener("change", onLayout);

  if (useStore.getState().entered) void show(useStore.getState().active, 1);
  prepareAll();

  return {
    update,
    dispose: () => {
      stopped = true;
      unsubscribe();
      layout.removeEventListener("change", onLayout);
      ready.forEach(disposeKit);
    },
  };
}
