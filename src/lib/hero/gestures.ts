import type { Direction } from "@/store/useStore";

const DRAG_PX = 50;
const WHEEL_PX = 50;
/** Trackpads keep sending events after the fingers lift; a gap this long ends a gesture. */
const WHEEL_GAP_MS = 140;

/** Arrow keys anywhere on the page, horizontal drags on `surface` and sideways trackpad
 *  scroll over it. `enabled` is asked each time. */
export function listenForSwitches(
  surface: HTMLElement,
  enabled: () => boolean,
  go: (direction: Direction) => void,
) {
  const stop = new AbortController();
  const { signal } = stop;

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest("input, textarea, select")) return;
      if (!enabled()) return;
      event.preventDefault();
      go(event.key === "ArrowRight" ? 1 : -1);
    },
    { signal },
  );

  // The surface has touch-action: pan-y, so vertical drags stay with the browser
  // (which then cancels the pointer) and horizontal ones come here.
  let drag: { id: number; x: number; y: number } | null = null;
  let swallowClick = false;
  surface.addEventListener(
    "pointerdown",
    (event) => {
      swallowClick = false;
      if (!event.isPrimary || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerId !== drag?.id) return;
      const dx = event.clientX - drag.x;
      if (Math.abs(dx) < DRAG_PX || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
      drag = null; // one switch per drag
      swallowClick = true;
      if (enabled()) go(dx < 0 ? 1 : -1);
    },
    { signal, passive: true },
  );
  const endDrag = () => void (drag = null);
  window.addEventListener("pointerup", endDrag, { signal });
  window.addEventListener("pointercancel", endDrag, { signal });
  // A drag that began on a button must not press it.
  surface.addEventListener(
    "click",
    (event) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { signal, capture: true },
  );

  let travelled = 0;
  let fired = false;
  let lastWheel = 0;
  surface.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault(); // or the browser goes back a page
      if (event.timeStamp - lastWheel > WHEEL_GAP_MS) {
        travelled = 0;
        fired = false;
      }
      lastWheel = event.timeStamp;
      travelled += event.deltaX;
      if (fired || Math.abs(travelled) < WHEEL_PX || !enabled()) return;
      fired = true;
      go(travelled > 0 ? 1 : -1);
    },
    { signal, passive: false },
  );

  return () => stop.abort();
}
