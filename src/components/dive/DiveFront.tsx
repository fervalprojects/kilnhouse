"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";
import { useLaterBeer } from "@/store/useLaterBeer";
import styles from "./Dive.module.css";

// The copy appears as the water gets dark enough to read it, one line after another.
const COPY_FROM = 0.3;
const COPY_FADE = 0.28;
const COPY_STAGGER = 0.1;

const { clamp } = gsap.utils;

/** In front of the can: the tag, the hint, and the copy that shows up underwater. */
export function DiveFront() {
  const root = useRef<HTMLDivElement>(null);
  const beer = useLaterBeer();

  useEffect(() => {
    const tag = root.current!.querySelector<HTMLElement>("[data-tag]")!;
    const hint = root.current!.querySelector<HTMLElement>("[data-hint]")!;
    const lines = [...root.current!.querySelectorAll<HTMLElement>("[data-line]")];
    let drawn = "";

    const tick = () => {
      const { dive, deep } = rig;
      const state = `${dive.toFixed(3)} ${deep.toFixed(3)}`;
      if (state === drawn) return;
      drawn = state;
      hint.style.opacity = String(clamp(0, 1, 1 - dive * 7));
      // Out of the way while the surface passes it, then back in a light colour.
      const below = deep > 0.2;
      tag.style.opacity = String(below ? clamp(0, 1, (deep - 0.25) * 5) : clamp(0, 1, 1 - (dive - 0.5) * 6));
      tag.style.color = below ? "var(--color-paper)" : "";
      lines.forEach((line, i) => {
        const shown = clamp(0, 1, (deep - COPY_FROM - i * COPY_STAGGER) / COPY_FADE);
        line.style.setProperty("--shown", String(shown));
      });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div ref={root} className="absolute inset-0">
      <p data-tag className="absolute top-24 left-5 text-sm font-medium wide:left-8">
        <span className="font-note text-base italic">(01)</span> Dive in
      </p>

      <div
        data-hint
        className="absolute inset-x-0 bottom-[max(1.25rem,var(--safe-bottom))] flex flex-col items-center gap-3 text-center squat:right-8 squat:left-auto"
      >
        <p className="font-note text-lg italic">keep going, it&rsquo;s rising</p>
        <span aria-hidden className={styles.drip} />
      </div>

      <div className="absolute inset-x-5 bottom-[7svh] text-paper wide:inset-x-auto wide:top-1/2 wide:bottom-auto wide:left-[7vw] wide:w-[min(44vw,40rem)] wide:-translate-y-1/2">
        <p data-line className={`${styles.line} font-note text-base italic opacity-80 wide:text-xl`}>
          unfiltered · unpasteurised · alive —
        </p>
        <h3
          data-line
          className={`${styles.line} mt-3 font-display text-[clamp(1.7rem,min(9.6vw,7svh),3.4rem)] leading-[0.94] font-extrabold tracking-tight [font-stretch:82%] wide:mt-5 wide:text-[clamp(2rem,min(4.9vw,10svh),5.2rem)]`}
        >
          Tank to fridge
          <br />
          in days, not months
        </h3>
        <p
          data-line
          className={`${styles.line} mt-4 max-w-[34ch] text-base leading-relaxed wide:mt-6 wide:text-lg squat:hidden`}
        >
          {beer.name} goes from our tank to the can cold, cloudy and still ticking. No filter, no
          heat, no warehouse. Keep it in the fridge and drink it while it&rsquo;s young.
        </p>
      </div>
    </div>
  );
}
