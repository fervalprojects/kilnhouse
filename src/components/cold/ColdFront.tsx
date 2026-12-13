"use client";

import { useEffect, useRef } from "react";
import { drawFrost } from "@/lib/cold/frost";
import { coldProgress } from "@/lib/cold/progress";
import { gsap } from "@/lib/gsap";
import { idle } from "@/lib/idle";
import { useLaterBeer } from "@/store/useLaterBeer";
import { useStore } from "@/store/useStore";
import styles from "./Cold.module.css";

const ROOM_TEMPERATURE = 24;

const { clamp } = gsap.utils;

/** In front of the can: frost on the edges of the screen, the thermometer and the copy. */
export function ColdFront() {
  const root = useRef<HTMLDivElement>(null);
  const frost = useRef<HTMLCanvasElement>(null);
  const degrees = useRef<HTMLSpanElement>(null);
  const beer = useLaterBeer();
  const entered = useStore((state) => state.entered);
  const { servingTempC } = beer;

  useEffect(() => {
    if (!entered) return;
    let cancel = () => {};
    // Fires once when it starts too. Ice doesn't need a retina screen.
    const observer = new ResizeObserver(([{ contentRect }]) => {
      cancel();
      cancel = idle(() => drawFrost(frost.current!, contentRect.width, contentRect.height));
    });
    observer.observe(root.current!.closest("[data-panel]")!);
    return () => {
      cancel();
      observer.disconnect();
    };
  }, [entered]);

  useEffect(() => {
    let drawn = -1;
    const tick = () => {
      const { cold } = coldProgress();
      if (cold === drawn) return;
      drawn = cold;
      const cooled = 1 - (1 - drawn) ** 1.6;
      degrees.current!.textContent = String(
        Math.round(ROOM_TEMPERATURE + (servingTempC - ROOM_TEMPERATURE) * cooled),
      );
      const iced = clamp(0, 1, (drawn - 0.2) / 0.5);
      frost.current!.style.opacity = String(iced);
      frost.current!.style.transform = `scale(${1.16 - iced * 0.16})`;
    };
    tick();
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [servingTempC]);

  return (
    <div ref={root} className={styles.front}>
      <canvas ref={frost} aria-hidden className={styles.frost} />
      <p className="absolute top-24 left-5 text-sm font-medium wide:left-8 squat:hidden">
        <span className="font-note text-base italic">(04)</span> Cold room
      </p>

      <div className={styles.copy}>
        <p className={styles.temperature}>
          <span className="sr-only">Serve at {servingTempC}°C</span>
          <span aria-hidden ref={degrees}>
            {ROOM_TEMPERATURE}
          </span>
          <span aria-hidden className={styles.unit}>
            °C
          </span>
        </p>
        <h2 className={styles.title}>
          Cold-conditioned. <br />
          Never rushed.
        </h2>
        <p className={styles.text}>
          {beer.name} finishes in a tank kept just above freezing, until the rough edges settle out
          on their own. We could hurry it along. You&rsquo;d taste it.
        </p>
      </div>
    </div>
  );
}
