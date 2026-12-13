import { asset } from "@/lib/asset";

export const NAMES = [
  "hop",
  "grapefruit",
  "lime",
  "lemon",
  "barley",
  "salt",
  "pink-salt",
  "bean",
  "mango",
  "mango-cut",
  "kokum",
  "berry",
] as const;

export type IngredientName = (typeof NAMES)[number];
export const photoUrl = (name: IngredientName) => asset(`/ingredients/${name}.webp`);
