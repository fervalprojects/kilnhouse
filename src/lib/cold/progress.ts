import { stageTops } from "@/lib/director";
import { gsap } from "@/lib/gsap";
import { viewport } from "@/lib/scroll";

/** Height of the section, in vh. */
export const COLD_HEIGHT = 230;

/** Part of the pinned scroll in which everything cools down. */
export const FREEZE = [0.04, 0.7] as const;

const { clamp } = gsap.utils;

/** `screens` is how far the section has scrolled past its pin, in screens. `cold` goes from
 *  0 to 1 and stays there on the way out, unlike rig.frost: the can thaws for the pour, but
 *  the room behind it leaves frozen. */
export function coldProgress() {
  const top = stageTops.get("cold");
  if (top === undefined) return { screens: -Infinity, cold: 0 };
  const screens = (viewport.scrollY - top) / (viewport.panelHeight || 1);
  const pinned = screens / (COLD_HEIGHT / 100 - 1);
  return { screens, cold: clamp(0, 1, (pinned - FREEZE[0]) / (FREEZE[1] - FREEZE[0])) };
}
