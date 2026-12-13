import type { CSSProperties } from "react";
import { beers } from "@/data/beers";
import { asset } from "@/lib/asset";
import styles from "./Hero.module.css";

/** In % of the splash. They climb from bottom left to top right. */
const swipes = [
  { left: -2, top: 58, width: 62, height: 36, turn: -5, tone: "color-mix(in oklab, var(--tone-base) 62%, white)" },
  { left: 8, top: 34, width: 78, height: 42, turn: -7, tone: "var(--tone-base)" },
  { left: 30, top: 14, width: 68, height: 38, turn: -6, tone: "color-mix(in oklab, var(--tone-base) 80%, #ffd9a0)" },
  { left: 46, top: 0, width: 52, height: 26, turn: -9, tone: "color-mix(in oklab, var(--tone-base) 84%, black)" },
];

/** Every name on the track, with its splash. Moved and painted by lib/hero/hero.ts, which
 *  also swaps the filtered letters and the masked swipes for their pictures. */
export function HeroNames() {
  return (
    <div data-track aria-hidden className={styles.track}>
      {beers.map((beer, i) => (
        <div
          key={beer.id}
          data-name={beer.id}
          className={styles.name}
          style={
            {
              "--tone-base": beer.colors.accent,
              visibility: i === 0 ? undefined : "hidden",
            } as CSSProperties
          }
        >
          <div className={styles.tilted}>
            <div className={styles.splash}>
              {swipes.map(({ left, top, width, height, turn, tone }, n) => (
                <div
                  key={n}
                  data-swipe
                  className={styles.swipe}
                  style={
                    {
                      left: `${left}%`,
                      top: `${top}%`,
                      width: `${width}%`,
                      height: `${height}%`,
                      rotate: `${turn}deg`,
                      "--tone": tone,
                      "--shape": `url(${asset(`/brush/swipe-${n + 1}.svg`)})`,
                      "--row": n,
                    } as CSSProperties
                  }
                >
                  <div className={styles.paint} />
                </div>
              ))}
              <canvas data-droplets className={styles.droplets} />
            </div>
            <div data-letters className={styles.letters}>
              <span data-sweep className={styles.sweep}>
                <span data-sheet className={styles.sheet}>
                  <span data-ink className={styles.ink}>{beer.name}</span>
                </span>
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
