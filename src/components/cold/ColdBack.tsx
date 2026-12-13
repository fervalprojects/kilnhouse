"use client";

import { useEffect, useRef } from "react";
import { coldProgress } from "@/lib/cold/progress";
import { gsap } from "@/lib/gsap";
import { createRandom } from "@/lib/random";
import { rig } from "@/lib/rig";
import { viewport } from "@/lib/scroll";
import { useLaterBeer } from "@/store/useLaterBeer";
import styles from "./Cold.module.css";

/** Corners of the growing sheet of ice: a circle with a crystal's edge. Radii from 0.96 to 1. */
const POINTS = 160;
const random = createRandom(31);
const corners = Array.from({ length: POINTS }, (_, i) => {
  const angle = (i / POINTS) * Math.PI * 2;
  const radius = (i % 2 ? 0.982 : 1) - random() * 0.022;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
});
/** Radius that covers the screen from anywhere on it, in vmax. */
const FULL = 112;
/** The room is cold when the can has only begun to sweat. */
const COLD_AT = 0.55;
/** How far the rows slide, as a part of the screen's width per screen of scroll. */
const SLIDE = 0.2;

const { clamp } = gsap.utils;

/** Behind the can: the ice that spreads from it, and two rows of giant type. */
export function ColdBack() {
  const ice = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const { name } = useLaterBeer();

  useEffect(() => {
    const [first, second] = rows.current!.children as unknown as HTMLElement[];
    let drawnIce = "";
    let drawnY = NaN;
    const tick = () => {
      const { screens, cold } = coldProgress();
      if (screens < -1.1 || screens > 2.5) return;

      const spread = clamp(0, 1, cold / COLD_AT);
      const state = `${spread} ${rig.x} ${rig.y}`;
      if (state !== drawnIce) {
        drawnIce = state;
        const radius = spread * spread * (3 - 2 * spread) * FULL;
        const x = 50 + rig.x * 100;
        const y = 50 - rig.y * 100;
        ice.current!.style.visibility = radius > 0 ? "visible" : "hidden";
        ice.current!.style.clipPath =
          spread === 1
            ? "none"
            : `polygon(${corners
                .map((c) => `calc(${x}% + ${(c.x * radius).toFixed(2)}vmax) calc(${y}% + ${(c.y * radius).toFixed(2)}vmax)`)
                .join(",")})`;
      }
      if (viewport.scrollY !== drawnY) {
        drawnY = viewport.scrollY;
        const slide = (screens + 1) * SLIDE * 100;
        first.style.transform = `translateX(${(-slide).toFixed(3)}vw)`;
        second.style.transform = `translateX(${(slide - 100 * SLIDE * 3.4).toFixed(3)}vw)`;
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  const repeat = [0, 1, 2];
  return (
    <div aria-hidden className="absolute inset-x-0 top-0 -bottom-(--spill) bg-paper">
      <div ref={ice} className={styles.ice}>
        <div className={styles.haze} />
        <div className={styles.haze} />
      </div>
      <div ref={rows} className={styles.rows}>
        <div className={styles.row}>
          {repeat.map((i) => (
            <span key={i} className={styles.phrase}>
              <span className={styles.heavy}>CRACK</span>
              <i>✦</i>
              <span className={styles.wide}>POUR</span>
              <i>✦</i>
              <span className={styles.soft}>repeat</span>
              <i>✦</i>
            </span>
          ))}
        </div>
        <div className={`${styles.row} ${styles.outlined}`}>
          {repeat.map((i) => (
            <span key={i} className={styles.phrase}>
              <span className={styles.wide}>ICE</span>
              <span className={styles.soft}>cold</span>
              <i>✦</i>
              <span className={styles.heavy}>{name.toUpperCase()}</span>
              <i>✦</i>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
