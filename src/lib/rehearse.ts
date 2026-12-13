import { useStore } from "@/store/useStore";

const FRAMES = 2;
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** The first time the browser paints something in a new way (a mask, a blend, a gradient
 *  along a curve) it stops to prepare a shader for it, for up to 250 ms. Scrolling down the
 *  page for the first time used to find nine of those. So each panel is painted here first,
 *  while the gate is shut: over it, but too faint to be seen. First as it is, and then with
 *  everything that starts out hidden. The styles are in globals.css.
 *
 *  Only a transform brings it to the screen: the director may be measuring the page. */
export async function rehearse() {
  for (const panel of document.querySelectorAll<HTMLElement>("[data-stage]:not(#hero) > *")) {
    panel.style.transform = `translateY(${-panel.getBoundingClientRect().top}px)`;
    for (const way of ["as it is", "revealed"]) {
      if (useStore.getState().entered) break;
      panel.dataset.rehearsal = way;
      for (let i = 0; i < FRAMES; i++) await frame();
      delete panel.dataset.rehearsal;
    }
    panel.style.transform = "";
    if (useStore.getState().entered) return;
  }
}
