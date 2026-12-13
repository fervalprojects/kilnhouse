import * as THREE from "three";
import { beers } from "@/data/beers";
import { createRandom } from "@/lib/random";

// Everything is in can heights: a can is 1 tall and 0.405 wide.
const PITCH = 0.445;
const CARD = 0.018;
const BASE = 0.03;
const WIDTH = PITCH * 3 + 0.04;
const DEPTH = PITCH * 2 + 0.05;
const PANEL = { height: 0.54, bumps: 9, bump: 0.05 };
const PRINT_HEIGHT = PANEL.height + PANEL.bump;
const DIVIDER_HEIGHT = 0.42;
const HANDLE = { top: 1.42, half: 0.31 };

const KRAFT = "#c39a67";
const INK = "#2b1a0f";

/** Where the middle of each can goes. The back row is first, and fills first. */
export const CELLS = [-1, 1].flatMap((row) =>
  [-1, 0, 1].map((column) => new THREE.Vector3(column * PITCH, BASE + 0.5, (row * (PITCH + CARD)) / 2)),
);

/** Points that have to fit on the screen. */
export const OUTLINE = [
  ...[-1, 1].flatMap((x) =>
    [-1, 1].flatMap((z) => [0, 1.02].map((y) => new THREE.Vector3((x * WIDTH) / 2, y, (z * DEPTH) / 2))),
  ),
  ...[-1, 1].map((x) => new THREE.Vector3(x * HANDLE.half, HANDLE.top, 0)),
];

type Ctx = CanvasRenderingContext2D;

/** The short fibres and specks of recycled cardboard. `size` is a can's height in pixels. */
function scatterFibres(ctx: Ctx, size: number, strength: number, seed: number) {
  const { width, height } = ctx.canvas;
  const random = createRandom(seed);
  const amount = (width * height) / size ** 2;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < amount * 2600; i++) {
    const x = random() * width;
    const y = random() * height;
    const length = (0.006 + random() * 0.03) * size;
    const angle = random() * Math.PI * 2;
    const bend = angle + (random() - 0.5) * 1.4;
    ctx.strokeStyle = random() < 0.5 ? "#6d4a28" : "#f0d6a8";
    ctx.globalAlpha = (0.05 + random() * 0.2) * strength;
    ctx.lineWidth = (0.0012 + random() * 0.0022) * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * length * 0.5,
      y + Math.sin(angle) * length * 0.5,
      x + Math.cos(bend) * length,
      y + Math.sin(bend) * length,
    );
    ctx.stroke();
  }
  ctx.fillStyle = "#4a2f18";
  for (let i = 0; i < amount * 260; i++) {
    ctx.globalAlpha = (0.1 + random() * 0.35) * strength;
    ctx.beginPath();
    ctx.arc(random() * width, random() * height, (0.001 + random() * 0.0025) * size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function createSheet(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = KRAFT;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return ctx;
}

function toTexture(ctx: Ctx) {
  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** The front panel: the headline, and a dot for each beer. */
function printFront(font: string) {
  const size = 760;
  const ctx = createSheet(WIDTH * size, PRINT_HEIGHT * size);
  const { width, height } = ctx.canvas;
  scatterFibres(ctx, size, 1, 11);

  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.92;
  /** A line of type, exactly as wide as asked. */
  const line = (text: string, wide: number, baseline: number) => {
    ctx.font = `900 100px ${font}`;
    ctx.font = `900 ${(100 * wide) / ctx.measureText(text).width}px ${font}`;
    ctx.fillText(text, width / 2, baseline);
  };
  line("THE KILNHOUSE", width * 0.84, height * 0.49);
  line("SIX", width * 0.25, height * 0.83);

  ctx.strokeStyle = INK;
  ctx.lineWidth = width * 0.0045;
  beers.forEach((beer, i) => {
    const fromMiddle = i < 3 ? i - 3 : i - 2;
    const x = width * (0.5 + Math.sign(fromMiddle) * 0.103 + fromMiddle * 0.092);
    ctx.fillStyle = beer.colors.accent;
    ctx.beginPath();
    ctx.arc(x, height * 0.72, width * 0.033, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // The paper shows through the ink.
  scatterFibres(ctx, size, 0.4, 29);
  return toTexture(ctx);
}

/** A panel with a row of bumps along its top. */
function scalloped() {
  const shape = new THREE.Shape();
  const step = WIDTH / PANEL.bumps;
  // A curve reaches three quarters of the way to its control points.
  const control = PANEL.height + (PANEL.bump * 4) / 3;
  shape.moveTo(-WIDTH / 2, 0);
  shape.lineTo(WIDTH / 2, 0);
  shape.lineTo(WIDTH / 2, PANEL.height);
  for (let i = 0; i < PANEL.bumps; i++) {
    const right = WIDTH / 2 - i * step;
    shape.bezierCurveTo(right, control, right - step, control, right - step, PANEL.height);
  }
  shape.closePath();
  return shape;
}

function roundedHole(left: number, bottom: number, right: number, top: number, radius: number) {
  const path = new THREE.Path();
  path.moveTo(left + radius, bottom);
  path.lineTo(right - radius, bottom);
  path.absarc(right - radius, bottom + radius, radius, -Math.PI / 2, 0, false);
  path.lineTo(right, top - radius);
  path.absarc(right - radius, top - radius, radius, 0, Math.PI / 2, false);
  path.lineTo(left + radius, top);
  path.absarc(left + radius, top - radius, radius, Math.PI / 2, Math.PI, false);
  path.lineTo(left, bottom + radius);
  path.absarc(left + radius, bottom + radius, radius, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** The board between the rows, with the hand hole. The window under it is there to show
 *  the can behind. */
function handleBoard() {
  const { top, half } = HANDLE;
  const low = DIVIDER_HEIGHT + 0.04;
  const shape = new THREE.Shape();
  shape.moveTo(-WIDTH / 2, 0);
  shape.lineTo(WIDTH / 2, 0);
  shape.lineTo(WIDTH / 2, low);
  shape.lineTo(half + 0.12, low);
  shape.quadraticCurveTo(half, low, half, low + 0.14);
  shape.lineTo(half, top - 0.1);
  shape.quadraticCurveTo(half, top, half - 0.1, top);
  shape.lineTo(-half + 0.1, top);
  shape.quadraticCurveTo(-half, top, -half, top - 0.1);
  shape.lineTo(-half, low + 0.14);
  shape.quadraticCurveTo(-half, low, -half - 0.12, low);
  shape.lineTo(-WIDTH / 2, low);
  shape.closePath();
  shape.holes.push(roundedHole(-0.23, low + 0.05, 0.23, 1.08, 0.07), roundedHole(-0.17, 1.19, 0.17, 1.31, 0.059));
  return shape;
}

const cut = (shape: THREE.Shape) =>
  new THREE.ExtrudeGeometry(shape, { depth: CARD, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -CARD / 2);

function rectangle(width: number, height: number) {
  const half = width / 2;
  return new THREE.Shape([
    new THREE.Vector2(-half, 0),
    new THREE.Vector2(half, 0),
    new THREE.Vector2(half, height),
    new THREE.Vector2(-half, height),
  ]);
}

/** A cardboard carrier for six, standing on y = 0. */
export function createCarrier(font: string) {
  const sheet = createSheet(512, 512);
  scatterFibres(sheet, 512, 1, 5);
  const textures = [toTexture(sheet), printFront(font)];
  const [kraft, printed] = textures.map(
    (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.92, envMapIntensity: 0.55 }),
  );

  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, x: number, z: number, turn = 0, face = kraft) => {
    geometries.push(geometry);
    // The faces, and then the cut edges.
    const mesh = new THREE.Mesh(geometry, [face, kraft]);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };

  const front = cut(scalloped());
  const uv = front.getAttribute("uv");
  const faces = front.groups[0];
  for (let i = faces.start; i < faces.start + faces.count; i++) {
    uv.setXY(i, uv.getX(i) / WIDTH + 0.5, uv.getY(i) / PRINT_HEIGHT);
  }
  add(front, 0, DEPTH / 2, 0, printed);
  add(cut(scalloped()), 0, -DEPTH / 2);
  for (const side of [-1, 1]) {
    add(cut(rectangle(DEPTH, PANEL.height)), (side * WIDTH) / 2, 0, Math.PI / 2);
    add(cut(rectangle(DEPTH, DIVIDER_HEIGHT)), (side * PITCH) / 2, 0, Math.PI / 2);
  }
  add(cut(handleBoard()), 0, 0);
  const base = cut(rectangle(WIDTH, DEPTH)).rotateX(-Math.PI / 2).translate(0, BASE - CARD / 2, DEPTH / 2);
  add(base, 0, 0);

  return {
    group,
    width: WIDTH,
    depth: DEPTH,
    dispose() {
      [...geometries, kraft, printed, ...textures].forEach((resource) => resource.dispose());
    },
  };
}
