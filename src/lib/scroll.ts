import Lenis from "lenis";
import { gsap, ScrollTrigger } from "./gsap";

/** Per-frame code reads this, never window.scrollY or innerHeight: reading those
 *  after GSAP has written styles forces a layout flush. */
export const viewport = {
  scrollY: 0,
  viewportHeight: 1,
  viewportWidth: 1,
  /** Height of what's laid out in the panels (100svh), which poses are relative to. The director
   *  measures it; 0 until then. */
  stageHeight: 0,
  /** Height of the panels themselves (100lvh), which is what the scroll is measured in. */
  panelHeight: 0,
};

let lenis: Lenis | null = null;
let locked = false;

/** Holds the page still, for the preloader and the phone menu. Can be called before scrolling starts. */
export function lockScroll(lock: boolean) {
  locked = lock;
  // Lenis handles the wheel; overflow covers keys, touch and the scrollbar.
  document.documentElement.style.overflow = lock ? "hidden" : "";
  if (lock) lenis?.stop();
  else lenis?.start();
}

/** Screens into the range at which all its cans have landed. */
export const LANDED = 0.6;

export function scrollToStage(id: string) {
  lenis?.scrollTo(`#${id}`, { offset: id === "range" ? LANDED * viewport.panelHeight : 0 });
}

/** To the very bottom, which may just have moved. */
export function scrollToEnd() {
  lenis?.resize();
  lenis?.scrollTo("bottom");
}

export function startSmoothScroll() {
  const instance = new Lenis({
    lerp: 0.085,
    wheelMultiplier: 0.95,
    smoothWheel: true,
    syncTouch: false, // phones keep their native momentum
  });

  lenis = instance;
  if (locked) instance.stop();

  const onResize = () => {
    viewport.viewportHeight = window.innerHeight;
    viewport.viewportWidth = window.innerWidth;
  };
  onResize();
  viewport.scrollY = window.scrollY;

  // Fires from lenis.raf (before any style is written this frame) or from a native
  // scroll event, so reading innerHeight here is free.
  instance.on("scroll", () => {
    viewport.scrollY = instance.scroll;
    viewport.viewportHeight = window.innerHeight;
    ScrollTrigger.update();
  });

  const raf = (seconds: number) => instance.raf(seconds * 1000);
  gsap.ticker.add(raf, false, true); // true = ahead of every other callback
  gsap.ticker.lagSmoothing(0);
  window.addEventListener("resize", onResize);

  return () => {
    window.removeEventListener("resize", onResize);
    gsap.ticker.remove(raf);
    instance.destroy();
    lenis = null;
  };
}
