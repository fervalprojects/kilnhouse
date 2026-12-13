import { stageTops } from "@/lib/director";
import { gsap } from "@/lib/gsap";
import { viewport } from "@/lib/scroll";

/** Height of the section, in vh. */
export const POUR_HEIGHT = 320;

const { clamp } = gsap.utils;

/** `arrived` goes from 0 to 1 while the section slides into view, `pinned` while it's held
 *  and `left` while it slides away. */
export function pourProgress() {
  const top = stageTops.get("pour");
  if (top === undefined) return { arrived: 0, pinned: 0, left: 0 };
  const screens = (viewport.scrollY - top) / (viewport.panelHeight || 1);
  const pin = POUR_HEIGHT / 100 - 1;
  return {
    arrived: clamp(0, 1, screens + 1),
    pinned: clamp(0, 1, screens / pin),
    left: clamp(0, 1, screens - pin),
  };
}
