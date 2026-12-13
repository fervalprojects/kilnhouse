import { gsap } from "@/lib/gsap";

/** Resting width of the letters, as font-stretch. Anybody goes from 50 to 150. */
const REST = 88;
const SWELL = 52;
const LIFT_EM = 0.09;
/** How far the cursor reaches, as a part of the word's width. */
const REACH = 0.13;
/** Part of the container that the word fills. */
const FILL = 0.985;
const DAMPING = 10;

/** Fits the word to its container, raises its letters on scroll and, with a mouse, swells
 *  the ones near the cursor. In `root`, each [data-letter] holds a [data-glyph]. */
export function startWordmark(root: HTMLElement) {
  const word = root.querySelector<HTMLElement>("[data-word]")!;
  const letters = [...root.querySelectorAll<HTMLElement>("[data-letter]")];
  const glyphs = [...root.querySelectorAll<HTMLElement>("[data-glyph]")];
  const media = gsap.matchMedia();

  let centres: number[] = [];
  const near = letters.map(() => 0);

  /** The letters take their extra width from the rest, so the word always fits. */
  const stretch = () => {
    const mean = near.reduce((sum, value) => sum + value, 0) / near.length;
    glyphs.forEach((glyph, i) => {
      const on = near[i];
      glyph.style.fontStretch = `${(REST + (on - mean) * SWELL).toFixed(1)}%`;
      glyph.style.transform = on > 0.001 ? `translateY(${(-on * LIFT_EM).toFixed(4)}em)` : "";
      glyph.style.setProperty("--lit", `${(on * 100).toFixed(1)}%`);
    });
  };

  const fit = () => {
    near.fill(0);
    stretch();
    const size = parseFloat(getComputedStyle(word).fontSize);
    word.style.fontSize = `${((size * root.clientWidth * FILL) / word.offsetWidth).toFixed(2)}px`;
    centres = letters.map((letter) => letter.offsetLeft + letter.offsetWidth / 2);
  };
  // Only its width: fitting changes the height.
  let width = 0;
  const observer = new ResizeObserver(() => {
    if (root.clientWidth === width) return;
    width = root.clientWidth;
    fit();
  });
  observer.observe(root);
  void document.fonts.ready.then(fit);

  media.add("(prefers-reduced-motion: no-preference)", () => {
    // Below the word there's still the legal row, so the end is always reached.
    gsap.fromTo(
      letters,
      { yPercent: 112 },
      {
        yPercent: 0,
        ease: "power2.out",
        stagger: 0.09,
        scrollTrigger: { trigger: root, start: "top 96%", end: "bottom 98%", scrub: 0.5 },
      },
    );
  });

  media.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
    let pointer: number | null = null;
    let running = false;
    const tick = (_time: number, deltaMs: number) => {
      const k = 1 - Math.exp((-DAMPING * Math.min(deltaMs, 100)) / 1000);
      let moving = false;
      near.forEach((value, i) => {
        const distance = pointer === null ? Infinity : (pointer - centres[i]) / (width * REACH);
        const target = Math.exp(-(distance ** 2));
        near[i] += (target - value) * k;
        if (Math.abs(target - near[i]) < 0.002) near[i] = target;
        else moving = true;
      });
      stretch();
      // Each step lays the word out again, so it stops as soon as it's still.
      if (!moving) {
        gsap.ticker.remove(tick);
        running = false;
      }
    };
    const wake = () => {
      if (running) return;
      running = true;
      gsap.ticker.add(tick);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer = event.clientX - word.getBoundingClientRect().left;
      wake();
    };
    const onLeave = () => {
      pointer = null;
      wake();
    };
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      gsap.ticker.remove(tick);
    };
  });

  return () => {
    media.revert();
    observer.disconnect();
  };
}
