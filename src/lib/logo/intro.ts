import { world } from "@/components/world";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";
import { lockScroll } from "@/lib/scroll";
import { useStore } from "@/store/useStore";
import { createLogoCan } from "./can";

const SEEN_KEY = "kilnhouse-intro";
const SEEN_SPEED = 1.9;
/** If WebGL or a download fails, the page still opens. */
const READY_TIMEOUT_MS = 12_000;

/** Every letter of the wordmark, named in components/logo/LogoSvg.tsx. */
const letterNames = ["Kiln", "house"].flatMap((word) => [...word].map((_, i) => `${word}-${i}`));

/** How often the beer in the nav's logo moves: it's 44 pixels tall, and every frame of an SVG
 *  has to be painted. */
const CALM_FRAME_S = 1 / 15;
const LIVELY_FRAME_S = 1 / 30;

/** Where the two cans stand, in drawing units from the middle. */
const APART = 66;

function hasSeenIntro() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false; // storage can be blocked
  }
}

function rememberIntro() {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {}
}

/** Runs the preloader, then keeps the beer in the nav's logo moving for good.
 *  `root` holds the gate and the nav (see components/Intro.tsx). */
export function startIntro(root: HTMLElement) {
  const find = <T extends Element = HTMLElement>(selector: string) =>
    root.querySelector<T & (HTMLElement | SVGElement)>(selector)!;
  const gate = find("[data-gate]");
  const gateLogo = find("[data-gate-logo]");
  const counter = find("[data-gate-counter]");
  const number = find("[data-gate-number]");
  const status = find("[data-gate-status]");
  const slot = find("[data-logo-slot]");
  const logo = find("[data-logo]");
  const word = find("[data-nav-word]");
  const nav = find("[data-nav]");
  const twinLayer = find<SVGElement>('[data-part="extras"]');
  const effects = find<SVGElement>('[data-part="effects"]');

  const main = createLogoCan(find<SVGElement>('[data-can="main"]'), 1);
  const twin = createLogoCan(find<SVGElement>('[data-can="twin"]'), -1);
  const cans = [main, twin];

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const load = { percent: 0 };
  /** 0 is the middle of the gate, 1 the nav's slot. */
  const flight = { progress: 0 };
  let stopped = false;
  let twinVisible = true;
  let logoLanded = false;
  /** Conditions checked every frame. */
  const waiting: { condition: () => boolean; resolve: () => void }[] = [];
  /** Lets go of what is still being waited for when the intro is torn down. */
  const releases: (() => void)[] = [];

  // ---- Placing the logo. It always lives in the nav; until it lands, a transform
  // holds it over the gate, so there is only ever one logo.
  let offset = { x: 0, y: 0, scale: 1, screen: 0 };
  let logoTilt = 0;
  const measure = () => {
    const from = gateLogo.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    offset = {
      x: from.left + from.width / 2 - (to.left + to.width / 2),
      y: from.top + from.height / 2 - (to.top + to.height / 2),
      scale: from.height / to.height,
      screen: window.innerWidth,
    };
  };
  const placeLogo = () => {
    const p = flight.progress;
    const away = 1 - p;
    const arc = Math.sin(Math.PI * p);
    // Tossed: it swings out to the side and down a little before it is pulled up.
    const x = offset.x * away + arc * offset.screen * 0.07;
    const y = offset.y * away + arc * Math.abs(offset.y) * 0.16;
    logoTilt = Math.sin(Math.PI * 2 * p) * 16 * away - arc * 14;
    const scale = 1 + (offset.scale - 1) * away;
    logo.style.transform = `translate(${x}px, ${y}px) rotate(${logoTilt}deg) scale(${scale})`;
  };
  const onResize = () => {
    if (logoLanded) return;
    measure();
    placeLogo();
  };

  const showPercent = () => {
    number.textContent = String(Math.round(load.percent));
  };
  const hideTwin = () => {
    twinVisible = false;
    twinLayer.setAttribute("display", "none");
  };
  const landLogo = () => {
    logoLanded = true;
    logoTilt = 0;
    logo.style.transform = "";
    useStore.getState().setLogoDone();
  };
  // Together with the 3D's own start, which stops everything for a moment anyway.
  void world?.then(() => nav.setAttribute("data-warm", ""));
  const showNav = () => {
    nav.removeAttribute("data-warm");
    // So that the transition starts from here.
    void nav.offsetWidth;
    nav.setAttribute("data-ready", "");
    nav.removeAttribute("inert");
  };
  const closeGate = () => {
    gate.style.display = "none";
    lockScroll(false);
  };

  // ---- Build: draw the cans and pour the colour.
  const buildDone = { current: false };
  const createBuild = () => {
    const timeline = gsap.timeline({ paused: true });
    cans.forEach(({ state }, i) => {
      const at = i * 0.14;
      Object.assign(state, {
        x: i ? APART : -APART,
        outline: 0, band: 0, lid: 0, tab: 0, slot: 0, color: 0, level: 0,
      });
      timeline
        .to(state, { outline: 1, duration: 0.85, ease: "power2.inOut" }, at)
        .to(state, { band: 1, duration: 0.4, ease: "back.out(2.4)" }, at + 0.65)
        .to(state, { lid: 1, duration: 0.45, ease: "back.out(2.4)" }, at + 0.75)
        .to(state, { tab: 1, duration: 0.4, ease: "back.out(2.4)" }, at + 0.95)
        .to(state, { color: 1, duration: 0.8, ease: "power1.in" }, at + 0.95);
    });
    return timeline;
  };

  // ---- Finale: crack, clink, merge, letters.
  const createFinale = () => {
    const star = find<SVGElement>('[data-part="star"]');
    const drops = [...root.querySelectorAll<SVGElement>("[data-drop]")];
    const fizz = [...root.querySelectorAll<SVGElement>("[data-fizz]")];
    const timeline = gsap.timeline({ paused: true });
    effects.removeAttribute("display");
    gsap.set([star, ...drops, ...fizz], { opacity: 0, svgOrigin: "0 0" });

    const CRACK = 0.3;
    const CLINK = 1.25;
    const MERGE = CLINK + 0.55;
    const LETTERS = MERGE + 0.42;

    timeline.call(() => void (status.textContent = "Cracking one open"), [], 0);
    cans.forEach(({ state, kick }, i) => {
      const side = i ? 1 : -1;
      timeline
        // The tab lifts, then drops and cracks the lid.
        .to(state, { tabAngle: -34, duration: 0.2, ease: "power2.out" }, CRACK - 0.28)
        .to(state, { tabAngle: 0, duration: 0.09, ease: "power3.in" }, CRACK - 0.08)
        .to(state, { slot: 1, duration: 0.18, ease: "back.out(3)" }, CRACK)
        .to(state, { scaleY: 0.86, scaleX: 1.1, duration: 0.09, ease: "power2.out" }, CRACK)
        .to(state, { scaleY: 1, scaleX: 1, duration: 0.6, ease: "elastic.out(1.1, 0.4)" }, CRACK + 0.09)
        .call(() => kick(side * 4), [], CRACK)
        // Wind up, swing and hit.
        .to(state, { x: side * (APART + 24), rotation: side * 20, duration: 0.42, ease: "power2.inOut" }, CLINK - 0.6)
        .to(state, { x: side * (APART + 1), rotation: side * -11, duration: 0.17, ease: "power3.in" }, CLINK - 0.17)
        .call(() => kick(side * -9), [], CLINK)
        .to(state, { x: side * (APART + 9), rotation: side * 6, duration: 0.16, ease: "power2.out" }, CLINK + 0.02)
        .to(state, { x: side * APART, rotation: 0, duration: 0.4, ease: "back.out(2)" }, CLINK + 0.18)
        // Into one.
        .to(state, { x: 0, duration: 0.38, ease: "power3.in" }, MERGE)
        .to(state, { scaleX: 0.84, scaleY: 1.1, duration: 0.2, ease: "power2.in" }, MERGE + 0.18);
    });

    timeline
      .call(() => void (status.textContent = "Cheers!"), [], CLINK)
      .to(main.state, { blend: 0.85, duration: 0.14 }, MERGE + 0.28)
      .call(() => {
        hideTwin();
        main.kick(7);
      }, [], MERGE + 0.39)
      .to(main.state, { scaleX: 1.16, scaleY: 0.9, duration: 0.1, ease: "power2.out" }, MERGE + 0.39)
      .to(main.state, { scaleX: 1, scaleY: 1, duration: 0.75, ease: "elastic.out(1.1, 0.4)" }, MERGE + 0.49)
      .to(main.state, { blend: 0, duration: 0.5, ease: "power2.out" }, MERGE + 0.45)
      .to(main.state, { shine: 1, duration: 0.7, ease: "power2.inOut" }, MERGE + 0.6);

    // Fizz out of both lids.
    fizz.forEach((bubble, i) => {
      const order = i >> 1; // ten for each can
      const x = 60 + (i % 2 ? APART : -APART) + (order - 4.5) * 1.5;
      const spread = (order - 4.5) * 7;
      const height = 24 + ((order * 7) % 10) * 4;
      timeline
        .set(bubble, { x, y: 12, opacity: 1, scale: 1 }, CRACK)
        .to(bubble, { x: x + spread, duration: 0.7, ease: "power2.out" }, CRACK)
        .to(bubble, { y: 12 - height, duration: 0.4, ease: "power3.out" }, CRACK)
        .to(bubble, { y: 30 - height, opacity: 0, scale: 0.4, duration: 0.35, ease: "power1.in" }, CRACK + 0.38);
    });

    // Clink: a starburst where the shoulders meet, and flung beer.
    timeline
      .set(star, { x: 60, y: 34, scale: 0, rotation: -20, opacity: 1 }, CLINK - 0.01)
      .to(star, { scale: 1.25, rotation: 12, duration: 0.18, ease: "back.out(2.5)" }, CLINK)
      .to(star, { scale: 0, rotation: 40, duration: 0.24, ease: "power2.in" }, CLINK + 0.26);
    drops.forEach((drop, i) => {
      const angle = Math.PI * (1.08 + (0.84 * i) / (drops.length - 1));
      const reach = 50 + ((i * 29) % 46);
      const rise = Math.sin(angle) * reach;
      timeline
        .set(drop, { x: 60, y: 30, opacity: 1, scale: 1 }, CLINK)
        .to(drop, { x: 60 + Math.cos(angle) * reach * 1.4, duration: 0.8, ease: "power1.out" }, CLINK)
        .to(drop, { y: 30 + rise, duration: 0.32, ease: "power2.out" }, CLINK)
        .to(drop, { y: 30 + rise + 90, duration: 0.48, ease: "power2.in" }, CLINK + 0.32)
        .to(drop, { opacity: 0, duration: 0.14 }, CLINK + 0.66);
    });

    // Each letter is two layers of the sticker, which must fall as one.
    letterNames.forEach((name, i) => {
      const layers = root.querySelectorAll(`[data-letter="${name}"]`);
      const at = LETTERS + i * 0.055;
      timeline
        .to(layers, { opacity: 1, duration: 0.08 }, at)
        .fromTo(
          layers,
          { y: -95, rotation: i % 2 ? 24 : -24 },
          { y: 0, rotation: 0, duration: 0.85, ease: "elastic.out(1, 0.5)", immediateRender: false },
          at,
        )
        .call(() => main.kick(i % 2 ? 1.6 : -1.6), [], at + 0.16);
    });
    return timeline;
  };

  // ---- Exit: the gate wipes up and the logo flies to the nav.
  const createExit = () => {
    const timeline = gsap.timeline({ paused: true });
    timeline
      .call(() => {
        measure();
        effects.setAttribute("display", "none");
      }, [], 0)
      .to([counter, status], { y: -24, opacity: 0, duration: 0.3, ease: "power2.in" }, 0)
      .fromTo(
        gate,
        { clipPath: "inset(0% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 100% 0%)", duration: 0.95, ease: "expo.inOut", immediateRender: false },
        0.1,
      )
      .call(() => useStore.getState().setEntered(), [], 0.6) // half open
      .call(closeGate, [], 1.06)
      .call(showNav, [], 0.95)
      .to(flight, { progress: 1, duration: 1.5, ease: "power3.inOut" }, 0.1)
      .call(() => main.kick(6), [], 0.5)
      .set(word, { visibility: "visible" }, 1.38)
      .to(word, { xPercent: 0, duration: 0.8, ease: "expo.out" }, 1.38)
      .call(() => {
        landLogo();
        main.kick(-5);
      }, [], 1.6)
      .fromTo(
        main.state,
        { scaleY: 0.84, scaleX: 1.12 },
        { scaleY: 1, scaleX: 1, duration: 0.7, ease: "elastic.out(1, 0.4)", immediateRender: false },
        1.6,
      );
    return timeline;
  };

  // ---- Waiting for things.
  const whenReady = new Promise<void>((resolve) => {
    if (useStore.getState().ready) return resolve();
    const unsubscribe = useStore.subscribe((state) => state.ready && done());
    const timer = window.setTimeout(() => done(), READY_TIMEOUT_MS);
    const done = () => {
      window.clearTimeout(timer);
      unsubscribe();
      resolve();
    };
    releases.push(done);
  });
  const whenFonts = document.fonts
    .load('700 40px "Fredoka"')
    .catch(() => {})
    .then(() => document.fonts.ready);
  const until = (condition: () => boolean) =>
    new Promise<void>((resolve) => waiting.push({ condition, resolve }));
  const play = (timeline: gsap.core.Timeline, speed = 1) =>
    new Promise<void>((resolve) => {
      timeline.timeScale(speed).eventCallback("onComplete", resolve).play();
    });

  const context = gsap.context(() => {});
  let build: gsap.core.Timeline | null = null;
  const startedAt = performance.now();

  async function run() {
    const speed = hasSeenIntro() ? SEEN_SPEED : 1;
    context.add(() => {
      build = createBuild();
      gsap.set(root.querySelectorAll("[data-letter]"), { opacity: 0, transformOrigin: "50% 50%" });
      gsap.set(word, { xPercent: -105 });
    });

    await new Promise<void>((resolve) => {
      context.add(() => {
        gsap.to(load, { percent: 86, duration: 2.2, ease: "power2.out", onUpdate: showPercent, onComplete: resolve });
      });
    });
    await whenReady;
    if (stopped) return;
    context.add(() => {
      gsap.to(load, { percent: 100, duration: 0.35, ease: "power2.in", onUpdate: showPercent });
      gsap
        .timeline({ delay: 0.35 })
        .to(counter, { scale: 1.18, duration: 0.12, ease: "power2.out" })
        .to(counter, { scale: 1, duration: 0.55, ease: "elastic.out(1, 0.4)" });
    });

    await Promise.all([
      whenFonts,
      until(() => buildDone.current && load.percent >= 100 && main.state.level > 0.985),
    ]);
    if (stopped) return;
    let finale!: gsap.core.Timeline;
    context.add(() => void (finale = createFinale()));
    await play(finale, speed);
    if (stopped) return;
    let exit!: gsap.core.Timeline;
    context.add(() => void (exit = createExit()));
    rememberIntro();
    await play(exit);
  }

  /** Reduced motion: the finished logo waits with the counter, then the page is there. */
  async function runStill() {
    hideTwin();
    load.percent = 86;
    showPercent();
    await Promise.all([whenReady, whenFonts]);
    if (stopped) return;
    status.textContent = "Cheers!";
    load.percent = 100;
    showPercent();
    flight.progress = 1;
    word.style.visibility = "visible";
    landLogo();
    showNav();
    closeGate();
    useStore.getState().setEntered();
  }

  // ---- Every frame.
  let last = startedAt;
  const tick = () => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    if (logoLanded && !gsap.isTweening(main.state)) {
      const lively = Math.abs(rig.velocity) > 0.05;
      if (dt < (lively ? LIVELY_FRAME_S : CALM_FRAME_S) - 0.004) return;
    }
    const time = (now - startedAt) / 1000;
    last = now;

    if (build && !buildDone.current) {
      // Wall clock, so a busy main thread skips frames instead of slowing it down.
      build.time(Math.min(time, build.duration()));
      buildDone.current = time >= build.duration();
    }
    if (!logoLanded) {
      if (build) {
        for (const { state } of cans) {
          state.level += (load.percent / 100 - state.level) * (1 - Math.exp(-7 * dt));
        }
      }
      placeLogo();
    }
    for (let i = waiting.length - 1; i >= 0; i--) {
      if (waiting[i].condition()) waiting.splice(i, 1)[0].resolve();
    }

    const scrollSpeed = logoLanded ? rig.velocity : 0;
    for (const can of twinVisible ? cans : [main]) {
      can.step(dt, time, scrollSpeed, logoTilt);
      can.render();
    }
  };

  lockScroll(true);
  measure();
  placeLogo();
  twinLayer.removeAttribute("display");
  if (reducedMotion) {
    // The markup is already a still of the finished logo.
    void runStill();
  } else {
    void run();
    tick();
    gsap.ticker.add(tick);
  }
  logo.style.visibility = "visible";
  window.addEventListener("resize", onResize);

  return () => {
    stopped = true;
    gsap.ticker.remove(tick);
    window.removeEventListener("resize", onResize);
    releases.forEach((release) => release());
    context.revert();
    lockScroll(false);
  };
}
