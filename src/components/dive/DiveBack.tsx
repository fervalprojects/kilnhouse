"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";
import styles from "./Dive.module.css";

/** Behind the can, and the first thing the beer swallows. */
export function DiveBack() {
  const type = useRef<HTMLHeadingElement>(null);

  // Once swallowed it's gone: the beer clears before this panel has left the screen. The
  // words stay available to screen readers, so only their opacity changes.
  useEffect(() => {
    let swallowed = false;
    const tick = () => {
      if (rig.dive >= 1 === swallowed) return;
      swallowed = !swallowed;
      type.current!.style.opacity = swallowed ? "0" : "";
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <h2 ref={type} aria-label="Dive in." className={styles.type}>
      <span aria-hidden data-velocity="skew stretch" className={`${styles.dive} ink-texture`}>
        DIVE
      </span>
      <span aria-hidden className={styles.in}>
        in.
      </span>
    </h2>
  );
}
