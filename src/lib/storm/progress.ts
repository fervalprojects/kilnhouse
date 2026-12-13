import { stageTops } from "@/lib/director";
import { gsap } from "@/lib/gsap";
import { viewport } from "@/lib/scroll";

/** Height of the section, in vh. */
export const STORM_HEIGHT = 240;

const { clamp } = gsap.utils;

/** `arrived` goes from 0 to 1 while the section slides into view, `pinned` while it's
 *  held in place. */
export function stormProgress() {
  const top = stageTops.get("storm");
  if (top === undefined) return { arrived: 0, pinned: 0 };
  const screens = (viewport.scrollY - top) / (viewport.panelHeight || 1);
  return {
    arrived: clamp(0, 1, screens + 1),
    pinned: clamp(0, 1, screens / (STORM_HEIGHT / 100 - 1)),
  };
}
