"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";
import styles from "./Read.module.css";

/** Behind the can: a warm glow and the beam that reads its label. */
export function ReadBack() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let spot = -1;
    let line = NaN;
    const tick = () => {
      if (rig.spot !== spot) root.current!.style.opacity = String((spot = rig.spot));
      if (rig.readLine !== line) {
        line = rig.readLine;
        root.current!.style.setProperty("--line", `${(0.5 - line) * 100}%`);
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div ref={root} aria-hidden className={styles.back}>
      <div className={styles.glow} />
      <div className={styles.beam} />
    </div>
  );
}
