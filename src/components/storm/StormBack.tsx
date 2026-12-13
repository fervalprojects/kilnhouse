"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { stormProgress } from "@/lib/storm/progress";
import styles from "./Storm.module.css";

const WORD = "FLAVOUR";
/** How much later each letter starts than the one before, in screens of scroll. */
const STAGGER = 0.07;
const RISE = 0.5;
/** Every new weight or width is a new shape for the letters, which are huge: in steps too
 *  small to see there are far fewer. */
const WEIGHT_STEP = 20;
const WIDTH_STEPS = 100;

const { clamp } = gsap.utils;

/** Behind the can: the word gets up letter by letter, then leans into the wind. */
export function StormBack() {
  const word = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const letters = [...word.current!.querySelectorAll("span")];
    let drawn = NaN;
    const tick = () => {
      const { arrived, pinned } = stormProgress();
      const state = arrived + pinned;
      if (state === drawn) return;
      drawn = state;
      // From halfway through its arrival, so that it's all seen.
      letters.forEach((letter, i) => {
        const p = clamp(0, 1, (state - 0.5 - i * STAGGER) / RISE);
        const eased = 1 - (1 - p) ** 3;
        letter.style.transform = `translateY(${(1 - eased) * 105}%)`;
        letter.style.fontWeight = String(100 + Math.round((eased * 800) / WEIGHT_STEP) * WEIGHT_STEP);
      });
      word.current!.style.setProperty("--drift", pinned.toFixed(4));
      word.current!.style.setProperty("--widened", String(Math.round(pinned * WIDTH_STEPS) / WIDTH_STEPS));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <h2 ref={word} aria-label="Flavour" className={`${styles.word} ink-texture`}>
      {[...WORD].map((letter, i) => (
        <span key={i} aria-hidden>
          {letter}
        </span>
      ))}
    </h2>
  );
}
