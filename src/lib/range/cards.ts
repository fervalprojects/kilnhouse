import { beers } from "@/data/beers";
import { stageTops } from "@/lib/director";
import { viewport } from "@/lib/scroll";

/** Height of the section, in vh. */
export const RANGE_HEIGHT = 230;

/** A can standing in a box: its centre and height in pixels, from the panel's corner. */
export type Stand = { x: number; y: number; height: number };

/** One card, as both the page and the canvas see it. lib/range/range.ts writes all of it,
 *  except for what Cans.tsx reports back. */
function createCard() {
  return {
    /** Untransformed layout, in pixels from the panel's corner. */
    centre: { x: 0, y: 0 },
    width: 1,
    height: 1,
    front: { x: 0, y: 0, height: 1 } as Stand,
    back: { x: 0, y: 0, height: 1 } as Stand,
    /** How big it opens, and how far it moves to stay on the screen while it does. */
    openScale: 1.2,
    openShift: { x: 0, y: 0 },

    /** The can has landed, 0 to 1. */
    land: 0,
    /** The character has come out from behind the can, 0 to 1. */
    peek: 0,
    /** Its can makes way for the open card, which is under the canvas, 0 to 1. */
    tuck: 0,
    hover: 0,
    /** 0 the front, 1 the back. Overshoots. */
    flip: 0,
    scale: 1,
    /** Extra turn of the can, in radians. */
    spin: 0,
    /** Size of the can: a new one pops up when the last has left for the cart. */
    pop: { value: 1 },
    /** Seconds since it was opened, Infinity while closed. */
    openFor: Infinity,
    /** A uniform of the can's materials. */
    dim: { value: 1 },

    /** Written by Cans.tsx: where the can is in the world, and its height. */
    at: { x: 0, y: 0, z: 0 },
    size: 1,
  };
}
export type Card = ReturnType<typeof createCard>;

export const cards: Card[] = beers.map(createCard);

/** In pixels: how far a card rises under the mouse. */
export const LIFT = 10;

/** Top of the section's pinned panel, in pixels from the top of the screen. */
export function panelTop() {
  const top = stageTops.get("range");
  if (top === undefined) return Infinity;
  const past = viewport.scrollY - top;
  const pin = (RANGE_HEIGHT / 100 - 1) * viewport.panelHeight;
  return past < 0 ? -past : Math.min(0, pin - past);
}

/** Where the can of a card belongs on the screen right now, in pixels. */
export function canOnScreen(card: Card, target: Stand) {
  const { centre, front, back, scale, openShift, hover } = card;
  const turned = Math.min(1, Math.max(0, card.flip));
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  // The same transform that range.ts gives the card.
  const x = mix(front.x, back.x, turned) - centre.x;
  const y = mix(front.y, back.y, turned) - centre.y;
  target.height = mix(front.height, back.height, turned) * scale;
  target.x = centre.x + openShift.x * card.flip + x * scale;
  target.y = centre.y + openShift.y * card.flip + y * scale + panelTop();
  // The can rises more than its card.
  target.y -= hover * (LIFT + target.height * 0.05);
  return target;
}
