import { gsap, ScrollTrigger } from "./gsap";
import { pickPoses } from "./poses";
import { resetScrollDriven, rig, type Pose, type ScrollDriven } from "./rig";
import { LANDED, viewport } from "./scroll";

const RESIZE_DEBOUNCE_MS = 180;

/** A stage in document pixels. Its panels are pinned from `top` for `pin` pixels;
 *  it slides into view during the `vh` pixels before `top`, right after the
 *  previous stage unpins. */
type Span = { top: number; pin: number; vh: number };

/** Top of each stage in document pixels, as of the last build. */
export const stageTops = new Map<string, number>();

function measure() {
  const spans = new Map<string, Span>();
  const vh = window.innerHeight;
  for (const section of document.querySelectorAll<HTMLElement>("[data-stage]")) {
    // The panels are 100lvh, which the URL bar doesn't change. innerHeight does change.
    const tall = (section.firstElementChild as HTMLElement).offsetHeight;
    const { top, height } = section.getBoundingClientRect();
    spans.set(section.id, { top: top + window.scrollY, pin: height - tall, vh: tall });
    stageTops.set(section.id, top + window.scrollY);
  }
  return {
    spans,
    panelHeight: document.querySelector<HTMLElement>("[data-panel]")?.offsetHeight ?? vh,
    stageHeight: document.querySelector<HTMLElement>("[data-screen]")?.offsetHeight ?? vh,
    width: window.innerWidth,
    maxScroll: document.documentElement.scrollHeight - window.innerHeight,
  };
}

/** One timeline for the whole page. One unit of its time is one pixel of scroll. */
function build() {
  const { spans, stageHeight, panelHeight: vh, width, maxScroll } = measure();
  const poses = pickPoses(width, stageHeight);
  Object.assign(viewport, { stageHeight, panelHeight: vh });

  resetScrollDriven();
  Object.assign(rig, poses.hero, {
    glassX: poses.glass.x,
    glassY: poses.glass.y,
    glassH: poses.glass.h,
    readLine: poses.readLine,
  });

  // lazy: false makes each tween start from the finished value of the one before
  // it, even when the first render jumps to the middle of the page.
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none", lazy: false } });

  /** Tween the rig between two scroll positions. */
  const move = (from: number, to: number, values: Partial<ScrollDriven>, ease = "none") =>
    tl.to(rig, { ...values, ease, duration: Math.max(1, to - from) }, from);

  /** Run a block if its stage is on the page. `during` takes fractions of the
   *  pinned length; `arrive` covers the stage sliding into view. */
  const stage = (
    id: string,
    script: (cue: {
      during: (a: number, b: number, values: Partial<ScrollDriven>, ease?: string) => void;
      arrive: (values: Partial<ScrollDriven>, pose?: Pose) => void;
      top: number;
      end: number;
    }) => void,
  ) => {
    const span = spans.get(id);
    if (!span) return;
    const { top, pin } = span;
    script({
      during: (a, b, values, ease) => move(top + a * pin, top + b * pin, values, ease),
      arrive: (values, pose) => {
        const from = Math.max(0, top - span.vh);
        move(from, top, values);
        if (pose) move(from, top, pose, "power2.inOut");
      },
      top,
      end: top + pin,
    });
  };

  // The hero isn't pinned: it leaves while the dive arrives.
  stage("hero", ({ end }) => {
    move(end, end + vh, { leave: 1 });
  });

  stage("dive", ({ arrive, during }) => {
    arrive({}, poses.dive);
    during(0.05, 0.62, { dive: 1 });
    during(0.12, 0.35, { bubbles: 1 });
    during(0.2, 0.95, poses.sunk, "sine.inOut");
    during(0.46, 0.95, { deep: 1 });
  });

  stage("read", ({ arrive, during }) => {
    arrive({ spot: 1, bubbles: 0, beer: 0 }, poses.read);
    during(0.05, 0.92, { read: 1 });
    during(0, 1, { ry: poses.read.ry + 0.5 });
  });

  stage("storm", ({ arrive, during }) => {
    arrive({ spot: 0, deep: 0, dive: 0 }, poses.storm);
    during(0, 0.3, { burst: 1 }, "power2.out");
    during(0, 0.24, { pop: 1 }, "back.out(1.6)");
    during(0, 1, { orbit: 1, ry: poses.storm.ry + 0.7 });
  });

  stage("cold", ({ arrive, during }) => {
    arrive({ burst: 0, pop: 0 }, poses.cold);
    during(0, 1, { ry: poses.cold.ry + 0.5 });
    during(0.04, 0.7, { frost: 1 }); // FREEZE in lib/cold/progress.ts
    during(0.74, 0.8, { fizz: 1 });
  });

  stage("pour", ({ arrive, during }) => {
    arrive({ frost: 0, fizz: 0 }, poses.counter);
    // Up first and then over, so that it never goes through the glass; the same on the way back.
    const { y: up, ...over } = poses.pour;
    const { y: down, ...back } = poses.counter;
    during(0.04, 0.2, { y: up }, "power2.inOut");
    during(0.08, 0.26, over, "power2.inOut");
    during(0.14, 0.26, { lock: 1 }, "power1.inOut");
    during(0.28, 0.84, { pour: 1 });
    // Further as it empties.
    during(0.3, 0.78, { rz: poses.pour.rz + 0.2 });
    during(0.83, 0.9, { lock: 0 }, "power1.inOut");
    during(0.83, 0.95, back, "power2.inOut");
    during(0.87, 0.99, { y: down }, "power2.inOut");
  });

  stage("range", ({ arrive, top }) => {
    arrive({}, poses.range);
    // From here on each can belongs to its card (lib/range).
    move(top - 0.3 * vh, top + LANDED * vh, { range: 1 });
  });

  // Pad to the bottom of the page. A tween may also run past it (the last exit), so
  // the trigger ends where the timeline does: one pixel is always one unit.
  tl.set({}, {}, maxScroll);
  ScrollTrigger.create({ animation: tl, start: 0, end: tl.duration(), scrub: true });
  tl.time(viewport.scrollY);
  return tl;
}

export function startDirector() {
  let timeline = build();
  let width = window.innerWidth;
  let timer = 0;
  let stopped = false;

  const rebuild = () => {
    if (stopped) return;
    timeline.scrollTrigger?.kill();
    timeline.kill();
    timeline = build();
  };

  const isTouch = window.matchMedia("(pointer: coarse)");
  const onResize = () => {
    // On touch devices a height-only resize is the URL bar sliding.
    if (isTouch.matches && window.innerWidth === width) return;
    width = window.innerWidth;
    window.clearTimeout(timer);
    timer = window.setTimeout(rebuild, RESIZE_DEBOUNCE_MS);
  };

  document.fonts.ready.then(rebuild);
  window.addEventListener("resize", onResize);

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.removeEventListener("resize", onResize);
    timeline.scrollTrigger?.kill();
    timeline.kill();
  };
}
