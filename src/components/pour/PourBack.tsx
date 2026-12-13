"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { contents, pouring } from "@/lib/pour/glass";
import { pourProgress } from "@/lib/pour/progress";
import { createRandom } from "@/lib/random";
import styles from "./Pour.module.css";

/** Lamps at the far end of the bar, out of focus. */
const random = createRandom(12);
const lamps = Array.from({ length: 13 }, (_, i) => ({
  left: `${((i + random()) / 13) * 104 - 4}%`,
  top: `${6 + random() * 46}%`,
  "--size": `${(3 + random() * 6).toFixed(1)}rem`,
  "--glow": (0.14 + random() * 0.26).toFixed(2),
  "--time": `${(14 + random() * 14).toFixed(1)}s`,
  "--delay": `${(-random() * 20).toFixed(1)}s`,
}));
/** The width axis of the font, in percent. */
const NARROW = 50;
const WIDE = 150;

/** Behind the glass: the taproom, and a word that gets wider as the glass fills. */
export function PourBack() {
  const word = useRef<HTMLParagraphElement>(null);
  const counter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let drawnWidth = "";
    let drawnRise = NaN;
    const tick = () => {
      const { arrived, left } = pourProgress();
      if (arrived === 0 || left === 1) return;
      const fill = contents(pouring.amount).fill / contents(1).fill;
      const width = `${(NARROW + (WIDE - NARROW) * fill).toFixed(1)}%`;
      if (width !== drawnWidth) word.current!.style.fontStretch = drawnWidth = width;
      // It comes up later than the wall.
      const rise = (1 - arrived) ** 2 * 40;
      if (rise !== drawnRise) {
        drawnRise = rise;
        counter.current!.style.transform = `translateY(${rise.toFixed(3)}svh)`;
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div aria-hidden className={styles.room}>
      <div className={styles.window} />
      {lamps.map((style, i) => (
        <span key={i} className={styles.lamp} style={style as React.CSSProperties} />
      ))}
      <div className={styles.key} />
      <p ref={word} className={styles.word}>
        POUR
      </p>
      <div ref={counter} className={styles.counter} />
    </div>
  );
}
