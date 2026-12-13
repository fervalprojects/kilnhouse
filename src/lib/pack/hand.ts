import type { BeerId } from "@/data/beers";
import { useStore } from "@/store/useStore";

const DRAG_PX = 6;
/** The carrier takes a can dropped this near to it, in pixels. */
const REACH_PX = 40;

/** What the mouse is doing, for the scene to read every frame. Positions are in pixels
 *  from the section's corner. */
export const hand = {
  hoveredTile: null as BeerId | null,
  hoveredCell: -1,
  /** The can being dragged. */
  holding: null as BeerId | null,
  x: 0,
  y: 0,
  /** True while a can let go over the carrier is being added: it starts from the hand,
   *  not from its tile. */
  dropping: false,
};

/** Call on pointerdown. `onDrag` is called once, if it turns out to be a drag, so that
 *  the click that may follow can be ignored. Mouse only: a finger has to scroll. */
export function pickUp(event: PointerEvent, id: BeerId, section: HTMLElement, onDrag: () => void) {
  if (event.pointerType !== "mouse" || event.button !== 0) return;
  const start = { x: event.clientX, y: event.clientY };
  const stop = new AbortController();
  const { signal } = stop;

  const move = ({ clientX, clientY }: PointerEvent) => {
    const { left, top } = section.getBoundingClientRect();
    hand.x = clientX - left;
    hand.y = clientY - top;
    if (hand.holding || Math.hypot(clientX - start.x, clientY - start.y) < DRAG_PX) return;
    if (useStore.getState().packStage === "leaving") return;
    hand.holding = id;
    document.documentElement.style.cursor = "grabbing";
    onDrag();
  };
  const letGo = (last?: PointerEvent) => {
    stop.abort();
    if (!hand.holding) return;
    document.documentElement.style.cursor = "";
    if (last) {
      const box = section.querySelector("[data-carrier]")!.getBoundingClientRect();
      const { clientX: x, clientY: y } = last;
      const acrossOk = x > box.left - REACH_PX && x < box.right + REACH_PX;
      const downOk = y > box.top - REACH_PX && y < box.bottom + REACH_PX;
      if (acrossOk && downOk) {
        hand.dropping = true;
        useStore.getState().addToPack(id);
        hand.dropping = false;
      }
    }
    hand.holding = null;
  };
  window.addEventListener("pointermove", move, { signal });
  window.addEventListener("pointerup", letGo, { signal });
  window.addEventListener("pointercancel", () => letGo(), { signal });
  window.addEventListener("blur", () => letGo(), { signal });
}
