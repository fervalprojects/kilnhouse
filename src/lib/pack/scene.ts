import * as THREE from "three";
import { beers, type BeerId } from "@/data/beers";
import { boxIn } from "@/lib/boxIn";
import { createMetal, createPrint } from "@/lib/canMaterials";
import { flyToCart } from "@/lib/cart/token";
import { isPhone } from "@/lib/device";
import { gsap } from "@/lib/gsap";
import { copyLabels } from "@/lib/label";
import { rig } from "@/lib/rig";
import { createShadowTexture } from "@/lib/shadowTexture";
import { warm } from "@/lib/warmup";
import { useStore } from "@/store/useStore";
import { CELLS, createCarrier, OUTLINE } from "./carrier";
import { departures } from "./checkout";
import { hand } from "./hand";
import { BLEED_PX } from "./bleed";


/** So far away that the perspective hardly shows. One unit is one pixel at z = 0. */
const CAMERA_PX = 3200;
const TILT = 0.4;
const YAW = -0.36;
const CAN_RADIUS = 0.2027;
const CAN_ASPECT = 0.42;
/** How high over its cell a can stops being carried and drops, in can heights. */
const HOVER = 1.02;
/** And how big it is up there, next to one in the carrier: it has to fit on the screen. */
const AIRBORNE = 0.72;
const DROP = { delay: 0.5, duration: 0.62 };
/** When bounce.out first touches the floor, as a part of its duration. */
const FIRST_BOUNCE = 1 / 2.75;
const TURN = Math.PI * 2;

const { clamp, lerp } = THREE.MathUtils;
const UPRIGHT = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const indexOf = (id: BeerId) => beers.findIndex((beer) => beer.id === id);

/** A can that has left its tile. The numbers are tweened, and `place` turns them into a
 *  pose, so it can change its mind halfway without a jump. */
type Traveller = {
  id: BeerId;
  /** Once it has been taken out, a negative number that still says which one it was. */
  cell: number;
  object: THREE.Group;
  from: { x: number; y: number; height: number };
  /** Over to above its cell... */
  over: number;
  /** ...and down into it. */
  drop: number;
  spin: number;
  /** Taken out: up, and gone. */
  out: number;
  /** Checked out: up, where a token takes over. */
  lift: number;
  hover: number;
};

export function createPackScene(
  root: THREE.Group,
  gl: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  nodes: Record<string, THREE.Mesh>,
  section: HTMLElement,
) {
  // ---- Cans. One set of materials per beer.
  const labels = copyLabels(isPhone() ? 768 : 1024);
  const materials = beers.map(({ colors }, i) => ({
    label: createPrint({ map: labels.textures[i] }),
    shoulder: createPrint({ color: colors.can }),
    metal: createMetal(colors.lid, { value: 1 }),
  }));
  const createCan = (id: BeerId, castShadow = true) => {
    const can = new THREE.Group();
    const set = materials[indexOf(id)];
    for (const part of ["label", "shoulder", "metal"] as const) {
      const mesh = new THREE.Mesh(nodes[part].geometry, set[part]);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      can.add(mesh);
    }
    root.add(can);
    return can;
  };

  // ---- Light
  const key = new THREE.DirectionalLight("#fff0da", 2.1);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 1.2;
  const fill = new THREE.DirectionalLight("#cfe1ff", 0.7);
  fill.position.set(-6, 2, 4);
  root.add(new THREE.AmbientLight("#ffffff", 0.5), key, key.target, fill);

  // ---- The carrier. `stand` is where it is, `body` is what hops and shakes.
  const font = getComputedStyle(document.documentElement).getPropertyValue("--font-anybody").trim();
  const carrier = createCarrier(font);
  const stand = new THREE.Group();
  const body = new THREE.Group();
  body.add(carrier.group);
  stand.add(body);
  root.add(stand);
  // Three objects, because a new tween takes over with overwrite: true. killTweensOf(x, "y")
  // on a tween that hasn't started yet leaves its value stuck.
  const hop = { value: 0 };
  const dip = { value: 0 };
  const shake = { value: 0 };

  const blot = createShadowTexture();
  const flat = new THREE.PlaneGeometry();
  const blotMaterial = new THREE.MeshBasicMaterial({ map: blot, transparent: true, depthWrite: false, toneMapped: false });
  const contact = new THREE.Mesh(flat, blotMaterial);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.01;
  contact.scale.set(carrier.width * 1.75, carrier.depth * 2, 1);
  contact.renderOrder = -2;
  const caught = new THREE.ShadowMaterial({ opacity: 0.4, depthWrite: false });
  const ground = new THREE.Mesh(flat, caught);
  ground.rotation.x = -Math.PI / 2;
  // Not as far as the tiles: the shadow of a can in the air would fall on them.
  ground.scale.set(2.2, 2.2, 1);
  ground.position.x = 0.38;
  ground.receiveShadow = true;
  ground.renderOrder = -1;
  stand.add(contact, ground);

  // ---- The tiles
  const tileElements = [...section.querySelectorAll<HTMLElement>("[data-tile-can]")];
  const tiles = beers.map(({ id }) => {
    const shadow = new THREE.Mesh(flat, blotMaterial.clone());
    shadow.renderOrder = -1;
    root.add(shadow);
    return { id, can: createCan(id, false), shadow, x: 0, y: 0, height: 1, pop: 1, hover: 0 };
  });
  /** A new can, once one has been taken. */
  const restock = (id: BeerId) => {
    const tile = tiles[indexOf(id)];
    gsap.fromTo(tile, { pop: 0 }, { pop: 1, duration: 0.65, delay: 0.14, ease: "back.out(1.7)", overwrite: true });
  };

  // ---- Layout. Only when something changes size.
  const carrierElement = section.querySelector<HTMLElement>("[data-carrier]")!;
  const cellElements = [...section.querySelectorAll<HTMLElement>("[data-cell]")];
  const point = new THREE.Vector3();
  const layout = () => {
    const width = section.offsetWidth;
    const height = section.offsetHeight;
    if (!width || !height) return;

    // R3F keeps its hands off a camera marked like this.
    (camera as THREE.PerspectiveCamera & { manual?: boolean }).manual = true;
    camera.position.set(width / 2, (BLEED_PX - height) / 2, CAMERA_PX);
    camera.rotation.set(0, 0, 0);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((height + BLEED_PX) / 2 / CAMERA_PX));
    camera.aspect = width / (height + BLEED_PX);
    camera.near = CAMERA_PX - 1500;
    camera.far = CAMERA_PX + 1500;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    tileElements.forEach((element, i) => {
      const box = boxIn(section, element);
      const tall = Math.min(box.height, box.width / CAN_ASPECT);
      Object.assign(tiles[i], { x: box.x, y: -(box.y + (box.height - tall) / 2), height: tall });
    });

    stand.rotation.set(TILT, YAW, 0);
    const extent = new THREE.Box3();
    for (const corner of OUTLINE) extent.expandByPoint(point.copy(corner).applyEuler(stand.rotation));
    const room = boxIn(section, carrierElement);
    const size = Math.min(room.width / (extent.max.x - extent.min.x), room.height / (extent.max.y - extent.min.y));
    stand.scale.setScalar(size);
    extent.getCenter(point).multiplyScalar(-size);
    stand.position.set(room.x + point.x, -room.y + point.y, 0);

    key.target.position.set(room.x, -room.y, 0);
    key.position.set(room.x - 380, -room.y + 1150, 900);
    const lens = key.shadow.camera;
    lens.left = lens.bottom = -size * 1.5;
    lens.right = lens.top = size * 1.5;
    lens.near = 300;
    lens.far = 2900;
    lens.updateProjectionMatrix();

    // The buttons over the packed cans.
    stand.updateMatrixWorld(true);
    cellElements.forEach((element, i) => {
      const { x, y } = stand.localToWorld(point.copy(CELLS[i]));
      const wide = size * CAN_RADIUS * 2;
      const tall = size * (Math.cos(TILT) + CAN_RADIUS * 2 * Math.sin(TILT));
      Object.assign(element.style, {
        left: `${x - wide / 2}px`,
        top: `${-y - tall / 2}px`,
        width: `${wide}px`,
        height: `${tall}px`,
      });
    });
  };
  const observer = new ResizeObserver(layout);
  [section, carrierElement, ...tileElements].forEach((element) => observer.observe(element));
  layout();

  // ---- What the cans do
  const travellers = new Set<Traveller>();
  const remove = (can: Traveller) => {
    gsap.killTweensOf(can);
    root.remove(can.object);
    travellers.delete(can);
  };
  const thud = (strength: number) => {
    gsap.fromTo(dip, { value: strength }, { value: 0, duration: 0.7, ease: "elastic.out(1.1, 0.35)", overwrite: true });
  };
  const put = (id: BeerId, cell: number, delay: number, settled = reducedMotion()) => {
    const tile = tiles[indexOf(id)];
    const dropped = hand.dropping;
    const rest = settled ? 1 : 0;
    const can: Traveller = {
      id,
      cell,
      object: createCan(id),
      from: dropped ? { x: hand.x, y: -hand.y, height: tile.height } : { x: tile.x, y: tile.y, height: tile.height },
      over: rest,
      drop: rest,
      spin: 0,
      out: 0,
      lift: 0,
      hover: 0,
    };
    travellers.add(can);
    if (settled) return;

    const start = () => {
      if (!travellers.has(can)) return;
      can.object.visible = true;
      restock(id);
      gsap.to(can, { over: 1, duration: 0.58, ease: "power2.inOut" });
      gsap.to(can, { spin: TURN, duration: 1.05, ease: "power2.out" });
      gsap.to(can, { drop: 1, ...DROP, ease: "bounce.out" });
      gsap.delayedCall(DROP.delay + DROP.duration * FIRST_BOUNCE, () => {
        if (travellers.has(can) && can.cell >= 0 && can.lift === 0) thud(1);
      });
    };
    if (delay === 0) return start();
    can.object.visible = false;
    gsap.delayedCall(delay, start);
  };
  const takeOut = (can: Traveller, delay: number) => {
    can.cell = -1 - can.cell;
    // A can that hasn't set off yet just doesn't.
    if (reducedMotion() || !can.object.visible) return remove(can);
    gsap.killTweensOf(can);
    gsap.to(can, { spin: can.spin + Math.PI, duration: 0.6, delay, ease: "power1.inOut" });
    gsap.to(can, { out: 1, duration: 0.6, delay, ease: "power2.in", onComplete: () => remove(can) });
  };
  const inCell = (cell: number) => [...travellers].find((can) => can.cell === cell);

  /** The can in the hand, and on its way back to its tile if it's let go elsewhere. */
  const held = { id: null as BeerId | null, can: null as THREE.Group | null, x: 0, y: 0, lean: 0 };
  const dropHeld = () => {
    if (held.can) root.remove(held.can);
    held.id = held.can = null;
  };

  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.packRefusals !== previous.packRefusals && !reducedMotion()) {
      gsap.fromTo(shake, { value: 0.11 }, { value: 0, duration: 0.9, ease: "elastic.out(1.4, 0.16)", overwrite: true });
    }
    if (state.pack === previous.pack) return;
    let outs = 0;
    let ins = 0;
    state.pack.forEach((id, cell) => {
      if (id === previous.pack[cell]) return;
      const old = inCell(cell);
      if (old) takeOut(old, outs++ * 0.05);
      if (id) put(id, cell, ins++ * 0.12 + (old ? 0.3 : 0));
    });
    if (hand.dropping) dropHeld();
  });
  // It may have been filled before the scene was there.
  useStore.getState().pack.forEach((id, cell) => id && put(id, cell, 0, true));

  /** Where a can shows on the screen right now. */
  const onScreen = ({ position, scale }: THREE.Object3D) => {
    const { width, height, top } = section.getBoundingClientRect();
    point.copy(position).project(camera);
    return {
      x: ((point.x + 1) / 2) * width,
      y: ((1 - point.y) / 2) * (height + BLEED_PX) + top - BLEED_PX,
      height: (scale.x * CAMERA_PX) / (CAMERA_PX - position.z),
    };
  };
  departures.fly = (onDone) => {
    const { pack, addToCart } = useStore.getState();
    const leaving = [...travellers].filter((can) => can.cell >= 0).sort((a, b) => b.cell - a.cell);
    if (reducedMotion() || leaving.length !== pack.length) {
      [...travellers].forEach(remove);
      pack.forEach((id) => addToCart(id!, { quiet: true }));
      return onDone();
    }
    gsap.to(hop, { value: 1, duration: 0.24, ease: "power2.out" });
    gsap.to(hop, { value: 0, duration: 0.55, delay: 0.24, ease: "bounce.out" });
    gsap.delayedCall(0.24 + 0.55 * FIRST_BOUNCE, thud, [1.4]);
    let landed = 0;
    leaving.forEach((can, i) => {
      // It may still have been landing, or not even have set off.
      gsap.killTweensOf(can);
      can.object.visible = true;
      gsap.to(can, { over: 1, drop: 1, spin: 0, duration: 0.25 });
      gsap.to(can, {
        lift: 1,
        spin: TURN,
        duration: 0.5,
        delay: 0.62 + i * 0.19,
        ease: "power2.out",
        onComplete: () => {
          // It's facing the camera by now, like the token that takes over from it.
          flyToCart(can.id, () => onScreen(can.object), {
            quiet: true,
            onLand: () => ++landed === leaving.length && onDone(),
          });
          remove(can);
        },
      });
    });
  };

  // ---- Every frame
  const target = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const standing = new THREE.Quaternion();
  const place = (can: Traveller, k: number) => {
    const { object, from, over, cell } = can;
    const { position } = object;
    const size = stand.scale.x;
    const hovered = hand.hoveredCell === cell && can.drop === 1 ? 1 : 0;
    can.hover += (hovered - can.hover) * k;

    target.copy(CELLS[cell < 0 ? -1 - cell : cell]);
    target.y += HOVER * (1 - can.drop) + can.out * 0.95 + can.lift * 0.62 + can.hover * 0.07;
    body.localToWorld(target);
    const arc = Math.sin(over * Math.PI) * size;
    position.set(
      lerp(from.x, target.x, over),
      lerp(from.y, target.y, over) + arc * 0.2,
      lerp(120, target.z, over) + arc * 0.7,
    );
    const arriving = lerp(from.height, size * lerp(AIRBORNE, 1, can.drop), over);
    const height = arriving * (1 - can.out ** 3) * lerp(1, AIRBORNE, can.lift);
    object.scale.setScalar(Math.max(0.01, height));
    const leaning = over * (1 - can.lift);
    object.quaternion.slerpQuaternions(UPRIGHT, standing, leaning);
    // The label looks at the camera, not where the carrier does.
    object.quaternion.multiply(turn.setFromAxisAngle(UP, can.spin - YAW * 0.85 * leaning));
  };

  const carry = (dt: number, k: number) => {
    if (hand.holding && held.id !== hand.holding) {
      dropHeld();
      const tile = tiles[indexOf(hand.holding)];
      Object.assign(held, { id: hand.holding, can: createCan(hand.holding), x: tile.x, y: tile.y, lean: 0 });
      gsap.killTweensOf(tile);
      tile.pop = 0;
    }
    if (!held.can || !held.id) return;
    const tile = tiles[indexOf(held.id)];
    const to = hand.holding ? { x: hand.x, y: -hand.y } : tile;
    const follow = 1 - Math.exp(-(hand.holding ? 22 : 13) * dt);
    const dx = (to.x - held.x) * follow;
    held.x += dx;
    held.y += (to.y - held.y) * follow;
    held.lean += (clamp(-dx * 0.03, -0.5, 0.5) - held.lean) * k;
    held.can.position.set(held.x, held.y, 420);
    held.can.scale.setScalar(tile.height);
    held.can.rotation.z = held.lean;
    if (!hand.holding && Math.hypot(tile.x - held.x, tile.y - held.y) < 1) {
      dropHeld();
      tile.pop = 1;
    }
  };

  const update = (delta: number) => {
    const dt = Math.min(delta, 0.1);
    const k = 1 - Math.exp(-11 * dt);

    stand.rotation.y += (YAW + rig.pointerX * 0.06 - stand.rotation.y) * (1 - Math.exp(-5 * dt));
    body.position.y = hop.value * 0.2 - dip.value * 0.028;
    body.rotation.z = shake.value;
    stand.updateMatrixWorld(true);
    body.getWorldQuaternion(standing);
    blotMaterial.opacity = 0.75 * (1 - hop.value * 0.4);

    travellers.forEach((can) => place(can, k));
    carry(dt, k);

    for (const tile of tiles) {
      const hovered = hand.hoveredTile === tile.id && !hand.holding ? 1 : 0;
      tile.hover += (hovered - tile.hover) * k;
      const size = Math.max(0.01, tile.height * tile.pop);
      const floor = tile.y - tile.height / 2;
      tile.can.position.set(tile.x, floor + size / 2 + tile.hover * tile.height * 0.07, 60);
      tile.can.scale.setScalar(size);
      tile.can.rotation.set(0, tile.hover * -0.35, tile.hover * 0.07);
      tile.shadow.position.set(tile.x, floor, 0);
      tile.shadow.scale.set(size * (0.62 - tile.hover * 0.08), size * 0.12, 1);
      tile.shadow.material.opacity = 0.5 * clamp(tile.pop, 0, 1) * (1 - tile.hover * 0.35);
    }
  };

  update(0);
  warm(scene, gl, scene, camera, { rank: 6 }).catch(console.error);

  return {
    update,
    dispose() {
      departures.fly = null;
      unsubscribe();
      observer.disconnect();
      [...travellers].forEach(remove);
      gsap.killTweensOf([hop, dip, shake, ...tiles]);
      root.clear();
      carrier.dispose();
      labels.dispose();
      key.dispose();
      [blot, flat, blotMaterial, caught, ...tiles.map(({ shadow }) => shadow.material)].forEach((r) => r.dispose());
      materials.forEach((set) => Object.values(set).forEach((material) => material.dispose()));
    },
  };
}
