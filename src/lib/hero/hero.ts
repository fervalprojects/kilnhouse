import { beers } from "@/data/beers";
import { gsap } from "@/lib/gsap";
import { idle } from "@/lib/idle";
import { rig } from "@/lib/rig";
import { useStore, type Direction } from "@/store/useStore";
import { placeCan, swapCans } from "./canSwap";
import { createDroplets, type Droplets } from "./droplets";
import { listenForSwitches } from "./gestures";
import { picture } from "./pictures";

const COUNT = beers.length;
const STEP_S = 0.95;
const EXTRA_STEP_S = 0.15;
/** Names further than this from the current position are not painted. At rest it is only
 *  the current one, or the neighbours' spatter would show at the edges. */
const REACH = 1.2;
const BACKDROP_S = 0.9;

// Stretch of the names: a damped spring that follows the slide's speed.
const STRETCH_PER_SPEED = 0.075; // at one name per second
const MAX_STRETCH = 0.34;
const SPRING = 210;
const DAMPING = 15;

const BLUR_PER_SPEED = 5; // px
const MAX_BLUR = 22;

const EASE_BRAND = "cubic-bezier(0.16, 1, 0.3, 1)";

const { clamp } = gsap.utils;
const wrap = (value: number) => ((value % COUNT) + COUNT) % COUNT;

/** Signed distance from `position` to the nearest copy of name `index` on the loop. */
function offsetOf(index: number, position: number) {
  const offset = wrap(index - position);
  return offset > COUNT / 2 ? offset - COUNT : offset;
}

/** Moving something with an SVG filter is only cheap enough in Chrome and Firefox on a computer. */
function canFilter() {
  const desktop = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  return desktop && /Chrome|Firefox/.test(navigator.userAgent);
}

/** The swipes wipe on from the left, the droplets pop, then the letters wipe on. */
const painting = new WeakMap<HTMLElement, Animation[]>();
function paintName(slide: HTMLElement, droplets: Droplets, delay: number) {
  // Remembered, because asking the browser for them makes it work out every style first.
  painting.get(slide)?.forEach((animation) => animation.cancel());
  const animations: Animation[] = [];
  painting.set(slide, animations);
  /** The box comes in from the left while its content stays where it is. */
  const wipe = (box: Element, content: Element, options: KeyframeAnimationOptions) => {
    animations.push(
      box.animate({ transform: ["translateX(-100%)", "none"] }, options),
      content.animate({ transform: ["translateX(100%)", "none"] }, options),
    );
  };
  slide.querySelectorAll("[data-swipe]").forEach((swipe, i) => {
    wipe(swipe, swipe.firstElementChild!, { duration: 700, delay: delay + i * 90, easing: EASE_BRAND, fill: "backwards" });
  });
  droplets.paint((delay + 260) / 1000);
  wipe(slide.querySelector("[data-sweep]")!, slide.querySelector("[data-sheet]")!, {
    duration: 800,
    delay: delay + 430,
    easing: "cubic-bezier(0.5, 0, 0.2, 1)",
    fill: "backwards",
  });
}

/** Finds the font size that makes each name one unit wide, from the extent of its ink. */
async function fitNames(slides: HTMLElement[]) {
  const font = `100px ${getComputedStyle(slides[0]).fontFamily}`;
  await document.fonts.load(font).catch(() => {});
  const context = document.createElement("canvas").getContext("2d")!;
  context.font = font;
  slides.forEach((slide, i) => {
    const ink = context.measureText(beers[i].name);
    const width = ink.actualBoundingBoxLeft + ink.actualBoundingBoxRight;
    slide.style.setProperty("--fit", String(100 / width));
  });
}

/** Swaps the SVG filter and masks of the names for pictures of their result, the first beer's
 *  right away and the others when there's time. A name keeps its SVG until its pictures are
 *  decoded, or for good if they fail. */
function swapInPictures(slides: HTMLElement[], first: number) {
  let cancel = () => {};
  let stopped = false;

  const bake = async (index: number) => {
    const slide = slides[index];
    const { id } = beers[index];
    const letters = new Image();
    const swipes = new Image();
    letters.alt = "";
    // In this order: the browser picks one as soon as it has the addresses.
    Object.assign(letters, picture(id, "name"));
    Object.assign(swipes, picture(id, "swipes"));
    await Promise.all([letters.decode(), swipes.decode()]);
    if (stopped) return;
    slide.querySelector("[data-sheet]")!.append(letters);
    slide.style.setProperty("--sheet", `url(${swipes.currentSrc})`);
    slide.dataset.baked = "";
  };
  const queue = slides.map((_, i) => wrap(first + i));
  const next = () => {
    const index = queue.shift();
    if (index === undefined || stopped) return;
    void bake(index)
      .catch(() => {})
      .then(() => (cancel = idle(next)));
  };
  next();
  return () => {
    stopped = true;
    cancel();
  };
}

/** Runs the hero. `back` and `front` are its two panels (see components/hero). */
export function startHero(back: HTMLElement, front: HTMLElement) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const track = back.querySelector<HTMLElement>("[data-track]")!;
  const blur = back.querySelector("[data-speed-blur]")!;
  const backdrop = back.querySelector<HTMLElement>("[data-backdrop]")!;
  const fade = back.querySelector<HTMLElement>("[data-fade]")!;
  const washes = [...back.querySelectorAll<HTMLElement>("[data-wash]")];
  const names = [...back.querySelectorAll<HTMLElement>("[data-name]")];
  const controls = front.querySelector<HTMLElement>("[data-controls]")!;
  const entrances = [...front.querySelectorAll<HTMLElement>("[data-enter]")];
  const blurs = !reducedMotion && canFilter();
  // Elsewhere a name whose pictures haven't arrived yet has clean edges.
  track.toggleAttribute("data-unfiltered", !canFilter());

  const spatters = names.map((name) => {
    const swipes = [...name.querySelectorAll<HTMLElement>("[data-swipe]")];
    return createDroplets(name.querySelector("[data-droplets]")!, () =>
      swipes.map((swipe) => getComputedStyle(swipe).color),
    );
  });

  const initial = useStore.getState().active;
  // Once behind the gate, so the browser has their shaders before they're seen.
  spatters[initial].show();
  /** Position on the endless track: beer `wrap(position)` is centred. */
  const slide = { position: initial };
  let target = initial;
  let lastPosition = initial;
  let stretch = 0;
  let stretchSpeed = 0;
  let blurred = 0;

  const inView = () => rig.leave < 0.5;

  // ---- Backdrop: the layer that shows least takes the new colour and fades in.
  const fadeBackdrop = (index: number, instant: boolean) => {
    const [a, b] = washes;
    const next = Number(a.style.opacity) <= Number(b.style.opacity) ? a : b;
    next.style.setProperty("--wash", beers[index].colors.accent);
    const tween = { duration: instant ? 0 : BACKDROP_S, ease: "power1.inOut", overwrite: true };
    gsap.to(next, { ...tween, opacity: 1 });
    gsap.to(next === a ? b : a, { ...tween, opacity: 0 });
  };

  // ---- Changing beer. Everything that changes it goes through the store.
  const change = (from: number, to: number, direction: Direction) => {
    const steps = wrap((to - from) * direction);
    const instant = reducedMotion || !inView();
    const moving = gsap.isTweening(slide);
    target += steps * direction;
    gsap.killTweensOf(slide);
    fadeBackdrop(to, instant);

    if (instant) {
      slide.position = lastPosition = target;
      spatters[to].show();
      placeCan(to);
      return;
    }
    swapCans(from, to, direction);
    gsap.to(slide, {
      position: target,
      duration: STEP_S + EXTRA_STEP_S * (steps - 1),
      // Easing in again while already moving would look like a stall.
      ease: moving ? "power3.out" : "power3.inOut",
    });
    paintName(names[to], spatters[to], 330 + EXTRA_STEP_S * 1000 * (steps - 1));
  };

  // ---- Entrance, as the gate opens.
  const enter = () => {
    track.style.visibility = "";
    if (reducedMotion) {
      rig.intro = 1;
      spatters[useStore.getState().active].show();
      gsap.set(entrances, { opacity: 1 });
      return;
    }
    gsap.to(rig, { intro: 1, duration: 2.4, ease: "expo.out" });
    const { active } = useStore.getState();
    paintName(names[active], spatters[active], 350);
    gsap.fromTo(
      entrances,
      { y: 36, opacity: 0 },
      { y: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.08, delay: 0.9, clearProps: "transform" },
    );
  };

  // ---- Every frame.
  let drawn = "";
  const tick = (_time: number, deltaMs: number) => {
    const dt = clamp(0.001, 0.05, deltaMs / 1000);
    const speed = Math.abs(slide.position - lastPosition) / dt;
    lastPosition = slide.position;
    const pull = Math.min(MAX_STRETCH, speed * STRETCH_PER_SPEED) - stretch;
    stretchSpeed += (pull * SPRING - stretchSpeed * DAMPING) * dt;
    stretch += stretchSpeed * dt;

    if (blurs) {
      const next = Math.round(Math.min(MAX_BLUR, speed * BLUR_PER_SPEED));
      if (next !== blurred) {
        blurred = next;
        blur.setAttribute("stdDeviation", `${next} 0`);
        track.style.filter = next ? "url(#hero-speed-blur)" : "";
      }
    }

    const { leave } = rig;
    const state = `${slide.position.toFixed(4)} ${stretch.toFixed(3)} ${leave.toFixed(4)}`;
    if (state === drawn) return; // at rest, nothing is written
    drawn = state;

    const reach = Number.isInteger(slide.position) ? 0.5 : REACH;
    names.forEach((name, i) => {
      const offset = offsetOf(i, slide.position);
      const near = Math.abs(offset) < reach && leave < 1;
      name.style.visibility = near ? "" : "hidden";
      if (Math.abs(offset) >= reach) spatters[i].clear();
      if (near) name.style.transform = `translate3d(${offset * 100}%, 0, 0) scaleX(${1 + stretch})`;
    });
    // The page carries the panels up. The name sinks against it; the controls run ahead.
    track.style.transform = leave ? `translateY(${leave * 46}%) scale(${1 + leave * 0.35})` : "";
    track.style.opacity = String(clamp(0, 1, 1.15 - leave * 1.7));
    backdrop.style.opacity = String(clamp(0, 1, 2 - leave * 2));
    fade.style.opacity = String(Math.min(1, leave * 4));
    controls.style.transform = leave ? `translateY(${leave * -22}%)` : "";
    controls.style.opacity = String(clamp(0, 1, 1 - leave * 2.4));
    controls.style.visibility = leave > 0.45 ? "hidden" : "";
  };

  washes[0].style.opacity = "1";
  washes[1].style.opacity = "0";
  washes[0].style.setProperty("--wash", beers[initial].colors.accent);
  placeCan(initial);
  void fitNames(names);
  const stopBaking = swapInPictures(names, initial);

  if (useStore.getState().entered) {
    enter();
  } else {
    track.style.visibility = "hidden";
    gsap.set(entrances, { opacity: 0 });
  }
  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.entered && !previous.entered) enter();
    if (state.active !== previous.active) change(previous.active, state.active, state.direction);
  });
  gsap.ticker.add(tick);
  const stopListening = listenForSwitches(
    front,
    // The phone menu makes the page under it inert.
    () => inView() && useStore.getState().entered && !front.closest("[inert]"),
    (direction) => {
      const { active, setActive } = useStore.getState();
      setActive(active + direction, direction);
    },
  );

  return () => {
    stopBaking();
    spatters.forEach((spatter) => spatter.dispose());
    stopListening();
    unsubscribe();
    gsap.ticker.remove(tick);
    gsap.killTweensOf([slide, ...washes, ...entrances]);
    gsap.killTweensOf(rig, "intro"); // the rest of the rig is the director's
  };
}
