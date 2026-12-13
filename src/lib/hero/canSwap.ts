import { beers } from "@/data/beers";
import { gsap } from "@/lib/gsap";
import type { Direction } from "@/store/useStore";

/** Added to the rig's pose while the beer changes: x and y in viewport fractions,
 *  rotations in radians. `shown` is false once a can has left. */
export type Swap = { x: number; y: number; ry: number; rz: number; shown: boolean };

const HOME = { x: 0, y: 0, ry: 0, rz: 0 };
const OUT = { x: 0.34, y: -1.15, ry: 3.4, rz: 1.25 };

export const swaps: Swap[] = beers.map((_, i) => ({ ...HOME, shown: i === 0 }));

/** Puts one can in place and the rest away, at once. */
export function placeCan(index: number) {
  gsap.killTweensOf(swaps);
  swaps.forEach((swap, i) => Object.assign(swap, HOME, { shown: i === index }));
}

/** The old can falls out of the bottom towards the side it leaves by, and the new one
 *  rises from the other side. `direction` 1 moves everything left. */
export function swapCans(from: number, to: number, direction: Direction) {
  const outgoing = swaps[from];
  const incoming = swaps[to];

  gsap.to(outgoing, {
    x: -direction * OUT.x,
    y: OUT.y,
    ry: -direction * OUT.ry,
    rz: direction * OUT.rz,
    duration: 0.7,
    ease: "power3.in",
    overwrite: true,
    onComplete: () => void (outgoing.shown = false),
  });

  // Called back while still on its way out: it turns around where it is.
  const turnsBack = incoming.shown;
  if (!turnsBack) {
    Object.assign(incoming, {
      x: direction * OUT.x,
      y: OUT.y,
      ry: direction * OUT.ry,
      rz: -direction * OUT.rz,
      shown: true,
    });
  }
  gsap.to(incoming, {
    ...HOME,
    duration: 1.15,
    delay: turnsBack ? 0 : 0.3,
    ease: "power4.out",
    overwrite: true,
  });
}
