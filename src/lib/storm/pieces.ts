import type { BeerId, IngredientKind } from "@/data/beers";
import type { ModelName } from "@/lib/ingredients/kits";

export type Flyer = {
  model: ModelName;
  /** Its part of the storm. The four of a beer add up to 1. */
  share: number;
  /** Relative to the others. */
  size: number;
  /** Multiplies the texture; above 1 brightens scans that came out dark. */
  tint?: [number, number, number];
};

const hop: Omit<Flyer, "share"> = { model: "hop", size: 0.95, tint: [0.8, 0.82, 0.8] };
const barley: Omit<Flyer, "share"> = { model: "barley", size: 1.5, tint: [1.35, 1.15, 0.8] };
const leaf = (tint: Flyer["tint"]): Omit<Flyer, "share"> => ({ model: "leaf", size: 0.75, tint });

/** What flies out of each can, in the order of the beer's ingredients. */
export const storms: Record<BeerId, Flyer[]> = {
  ember: [
    { ...hop, share: 0.4 },
    { model: "grapefruit-slice", share: 0.26, size: 1.35, tint: [2.5, 1.75, 1.7] },
    { ...barley, share: 0.14 },
    { ...leaf([0.75, 1.15, 0.6]), share: 0.2 },
  ],
  tide: [
    { model: "lime-slice", share: 0.4, size: 1.1, tint: [1.9, 2, 1.5] },
    { model: "halite", share: 0.28, size: 0.7, tint: [0.85, 1.12, 1.15] },
    { ...barley, share: 0.14 },
    { ...leaf([0.7, 1.15, 0.65]), share: 0.18 },
  ],
  nightjar: [
    { model: "bean", share: 0.5, size: 0.62, tint: [2.6, 2.1, 1.8] },
    { model: "chocolate", share: 0.28, size: 0.95, tint: [1.3, 0.95, 0.8] },
    { model: "granola", share: 0.14, size: 1.35 },
    { ...leaf([0.55, 0.9, 0.5]), share: 0.08 },
  ],
  "golden-hour": [
    { ...hop, share: 0.36 },
    { ...barley, share: 0.26 },
    { model: "lemon", share: 0.2, size: 1.1, tint: [1.6, 1.42, 0.85] },
    { ...leaf([0.85, 1.15, 0.55]), share: 0.18 },
  ],
  haze: [
    { model: "mango-cut", share: 0.34, size: 1.35, tint: [2.3, 1.75, 1] },
    { ...hop, share: 0.34 },
    { ...barley, share: 0.12 },
    { ...leaf([0.7, 1.15, 0.6]), share: 0.2 },
  ],
  kokum: [
    { model: "mangosteen", share: 0.28, size: 1.15, tint: [1.1, 0.75, 0.95] },
    { model: "halite", share: 0.26, size: 0.65 },
    { model: "raspberry", share: 0.32, size: 0.8, tint: [0.95, 0.75, 0.95] },
    { ...leaf([0.7, 1, 0.65]), share: 0.14 },
  ],
};

/** What the wind is measured in, by the beer's lead ingredient. */
export const windUnits: Record<IngredientKind, string> = {
  hop: "hops",
  citrus: "slices",
  grain: "grains",
  bean: "beans",
  nib: "nibs",
  oat: "oats",
  mango: "mangoes",
  salt: "crystals",
  berry: "berries",
  kokum: "kokums",
};
