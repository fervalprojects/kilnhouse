import type { BeerId } from "@/data/beers";

/** Files in public/models/ingredients, made by scripts/ingredients/prepare-models.mjs.
 *  Each is centred and 1 unit across its longest side. */
export type ModelName =
  | "grapefruit-slice"
  | "grapefruit"
  | "lime-slice"
  | "lime"
  | "lemon"
  | "mango-cut"
  | "mango"
  | "mangosteen"
  | "raspberry"
  | "halite"
  | "barley"
  | "bean"
  | "chocolate"
  | "granola"
  | "hop"
  | "leaf";

type Look = {
  model: ModelName;
  /** Radians. The side that faces the camera at rest. */
  rotation: [number, number, number];
  /** Multiplies the texture; above 1 brightens scans that came out dark. */
  tint?: [number, number, number];
  /** Relative to the slot's size. */
  scale?: number;
};

export type Kit = {
  /** The big piece on the left. */
  large: Look;
  /** The big piece on the right, the one with a face. Face offsets are in model units. */
  character: Look & { face: { y: number; z: number; scale: number; brows?: string } };
  small: Look;
  leafTint: [number, number, number];
};

const hop: Look = { model: "hop", rotation: [0.25, 0, -0.35], tint: [0.8, 0.82, 0.8] };

export const kits: Record<BeerId, Kit> = {
  ember: {
    large: { model: "grapefruit-slice", rotation: [1.1, 0.35, 0.2], tint: [2.5, 1.75, 1.7] },
    character: {
      model: "grapefruit",
      rotation: [0.15, 0, 0],
      tint: [2.5, 1.5, 1.6],
      face: { y: 0, z: 0.48, scale: 0.46 },
    },
    small: hop,
    leafTint: [0.75, 1.15, 0.6],
  },
  tide: {
    large: { model: "lime-slice", rotation: [0.15, -0.35, 0], tint: [1.9, 2, 1.5] },
    character: {
      model: "lime",
      rotation: [0, 0, 0.1],
      tint: [1.35, 1.4, 0.9],
      face: { y: 0, z: 0.4, scale: 0.4 },
    },
    // The same pink halite, cooled down to sea salt.
    small: { model: "halite", rotation: [0.6, 0, 0], tint: [0.85, 1.12, 1.15] },
    leafTint: [0.7, 1.15, 0.65],
  },
  nightjar: {
    large: { model: "granola", rotation: [1.15, 0, 0.5] },
    character: {
      model: "bean",
      rotation: [-Math.PI / 2, 0, 0.1],
      tint: [2.6, 2.1, 1.8],
      face: { y: 0, z: 0.23, scale: 0.34, brows: "#f3d9a4" },
    },
    small: { model: "chocolate", rotation: [1.1, 0.4, 0.3], tint: [1.3, 0.95, 0.8] },
    leafTint: [0.55, 0.9, 0.5],
  },
  "golden-hour": {
    large: { model: "barley", rotation: [0, 0.4, 0.45], tint: [1.35, 1.15, 0.8], scale: 1.35 },
    character: {
      model: "lemon",
      rotation: [0, 0, -0.12],
      tint: [1.6, 1.42, 0.85],
      face: { y: 0, z: 0.37, scale: 0.37 },
    },
    small: hop,
    leafTint: [0.85, 1.15, 0.55],
  },
  haze: {
    large: { model: "mango-cut", rotation: [1.15, 0.3, 0.25], tint: [2.3, 1.75, 1] },
    character: {
      model: "mango",
      rotation: [0, 0, -0.25],
      tint: [1.45, 1.35, 1.1],
      face: { y: -0.01, z: 0.39, scale: 0.39 },
    },
    small: hop,
    leafTint: [0.7, 1.15, 0.6],
  },
  kokum: {
    large: { model: "raspberry", rotation: [0.35, 0.3, 0.2], tint: [0.95, 0.75, 0.95] },
    character: {
      model: "mangosteen",
      rotation: [0.1, 0, 0.08],
      tint: [1.1, 0.75, 0.95],
      face: { y: -0.14, z: 0.4, scale: 0.39 },
    },
    small: { model: "halite", rotation: [0.6, 0, 0] },
    leafTint: [0.7, 1, 0.65],
  },
};

/** x and size are fractions of half the screen's width, which stops growing on wide
 *  screens; y and z are in can heights. All from the centre of the hero can. */
export type Slot = {
  role: "large" | "character" | "small" | "leaf";
  x: number;
  y: number;
  z: number;
  size: number;
};

export const wideSlots: Slot[] = [
  { role: "large", x: -0.63, y: 0.42, z: -0.15, size: 0.29 },
  { role: "character", x: 0.54, y: -0.28, z: 0.28, size: 0.36 },
  { role: "small", x: -0.36, y: 0.5, z: -0.35, size: 0.13 },
  { role: "small", x: 0.6, y: 0.44, z: 0.05, size: 0.16 },
  { role: "small", x: -0.45, y: -0.3, z: 0.22, size: 0.17 },
  { role: "leaf", x: -0.8, y: -0.2, z: 0.1, size: 0.12 },
  { role: "leaf", x: 0.85, y: 0.24, z: -0.3, size: 0.1 },
  { role: "leaf", x: 0.31, y: 0.5, z: -0.4, size: 0.09 },
  { role: "leaf", x: -0.27, y: -0.17, z: 0.35, size: 0.11 },
];

/** Phones: six pieces, tucked between the arrows and the copy on both sides of the can. */
export const compactSlots: Slot[] = [
  { role: "large", x: -0.67, y: -0.08, z: -0.1, size: 0.38 },
  { role: "character", x: 0.66, y: -0.3, z: 0.25, size: 0.48 },
  { role: "small", x: -0.55, y: -0.42, z: 0.15, size: 0.22 },
  { role: "small", x: 0.76, y: 0.01, z: -0.2, size: 0.19 },
  { role: "leaf", x: -0.88, y: -0.3, z: 0, size: 0.15 },
  { role: "leaf", x: 0.42, y: 0.3, z: -0.3, size: 0.13 },
];
