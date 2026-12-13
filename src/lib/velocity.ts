import { gsap } from "./gsap";
import { rig } from "./rig";
import { viewport } from "./scroll";

const SMOOTHING = 8; // per second; higher follows the scroll more closely
const DEGREES_PER_SPEED = 0.8; // skew at one viewport height per second
const MAX_SKEW = 2.5;
const MAX_STRETCH = 46;

/** Skews and stretches elements marked data-velocity="skew stretch" with the scroll
 *  speed, through the --skew and --stretch properties (see globals.css). */
export function startVelocity() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const near = new Set<HTMLElement>();
  let lastY = viewport.scrollY;
  let skew = 0;
  let stretch = 0;

  const write = (element: HTMLElement) => {
    element.style.setProperty("--skew", String(skew));
    element.style.setProperty("--stretch", String(stretch));
  };

  // Changing the width axis lays out every glyph again, so skip what's far away.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const element = target as HTMLElement;
        if (isIntersecting) {
          near.add(element);
          write(element);
        } else {
          near.delete(element);
        }
      }
    },
    { rootMargin: "25%" },
  );
  document
    .querySelectorAll<HTMLElement>("[data-velocity]")
    .forEach((element) => observer.observe(element));

  const tick = (_time: number, deltaMs: number) => {
    const dt = Math.max(deltaMs, 1) / 1000;
    const speed = (viewport.scrollY - lastY) / viewport.viewportHeight / dt;
    lastY = viewport.scrollY;
    rig.velocity += (speed - rig.velocity) * (1 - Math.exp(-SMOOTHING * dt));

    const raw = reducedMotion.matches
      ? 0
      : gsap.utils.clamp(-MAX_SKEW, MAX_SKEW, rig.velocity * DEGREES_PER_SPEED);
    // Rounded, so a page at rest (or nearly) writes nothing.
    const nextSkew = Math.round(raw * 100) / 100;
    const nextStretch = Math.round(Math.min(MAX_STRETCH, Math.abs(raw) * 18));
    if (nextSkew === skew && nextStretch === stretch) return;
    skew = nextSkew;
    stretch = nextStretch;
    near.forEach(write);
  };
  gsap.ticker.add(tick);

  return () => {
    gsap.ticker.remove(tick);
    observer.disconnect();
  };
}
