"use client";

import { useEffect, useRef } from "react";
import { SectionLink } from "@/components/nav/SectionLink";
import { beers, type Beer } from "@/data/beers";
import { gsap } from "@/lib/gsap";
import { windUnits } from "@/lib/storm/pieces";
import { stormProgress } from "@/lib/storm/progress";
import { createSplat, wantsDarkText } from "@/lib/storm/splat";
import { wind } from "@/lib/storm/wind";
import { useLaterBeer } from "@/store/useLaterBeer";
import styles from "./Storm.module.css";

/** When each splat lands, as a fraction of the pinned scroll. */
const LANDINGS = [0.14, 0.34, 0.54];

/** What the gauge shows per unit of wind. */
const GAUGE_SCALE = 12.4;
const GAUGE_EVERY_MS = 90;
const TICKS = 25;

const splats = beers.map((_, beer) => LANDINGS.map((_, i) => createSplat(beer * 3 + i)));

/** "pine, then grapefruit, then toast". Saaz is a place, so it keeps its capital. */
function tastesLike({ tastingNotes }: Beer) {
  return tastingNotes
    .map(({ title }) => (title === "Saaz" ? title : title.toLowerCase()))
    .join(", then ");
}

function Splat({ beer, note }: { beer: number; note: number }) {
  const { title, text, splat } = beers[beer].tastingNotes[note];
  const { path, drops } = splats[beer][note];
  return (
    <li
      data-splat
      className={styles.splat}
      style={{ color: wantsDarkText(splat) ? "var(--color-ink)" : "var(--color-paper)" }}
    >
      <svg aria-hidden viewBox="-110 -110 220 220" fill={splat}>
        <path d={path} className={styles.blob} />
        {drops.map(({ x, y, width, length, angle }, i) => (
          <g key={i} className={styles.drop} style={{ "--x": `${-x}px`, "--y": `${-y}px` } as React.CSSProperties}>
            <ellipse rx={length} ry={width} transform={`translate(${x} ${y}) rotate(${angle})`} />
          </g>
        ))}
      </svg>
      <div className={styles.note}>
        <h3 data-long={title.length > 8 || undefined}>{title}</h3>
        <p>{text}</p>
      </div>
    </li>
  );
}

/** In front of the can: three tasting notes land as ink, with the weather report below. */
export function StormFront() {
  const root = useRef<HTMLDivElement>(null);
  const beer = useLaterBeer();

  useEffect(() => {
    const front = root.current!;
    const speed = front.querySelector<HTMLElement>("[data-speed]")!;
    const needle = front.querySelector<HTMLElement>("[data-needle]")!;
    const late = front.querySelectorAll<HTMLElement>("[data-late]");
    let written = 0;
    let entered = -1;
    const tick = (time: number) => {
      const { arrived, pinned } = stormProgress();
      if (arrived !== entered) {
        entered = arrived;
        // Once the page is pale enough for dark text.
        const opacity = String(gsap.utils.clamp(0, 1, (arrived - 0.65) * 4));
        late.forEach((element) => (element.style.opacity = opacity));
      }
      // Looked up each time: a new beer brings new ones.
      front.querySelectorAll("[data-splat]").forEach((splat, i) => {
        splat.toggleAttribute("data-landed", pinned >= LANDINGS[i]);
      });
      if (arrived === 0 || time * 1000 - written < GAUGE_EVERY_MS) return;
      written = time * 1000;
      // Never quite steady, like any wind.
      const flutter = 1 + Math.sin(time * 2.3) * 0.012 + Math.sin(time * 5.1) * 0.008;
      speed.textContent = (wind.speed * GAUGE_SCALE * flutter).toFixed(1);
      needle.style.setProperty("--wind", String(Math.min(1, (wind.speed * flutter) / 3.6)));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div ref={root} className="absolute inset-0">
      <p data-late className={`${styles.late} absolute top-24 left-5 text-sm font-medium wide:left-8 squat:hidden`}>
        <span className="font-note text-base italic">(03)</span> Flavour
      </p>

      <div data-late className={`${styles.aside} ${styles.late}`}>
        <p>
          <span className="font-note text-lg italic">Tastes like</span>
          <span className="mt-1 block font-display text-2xl leading-[1.08] font-extrabold text-balance [font-stretch:86%]">
            {tastesLike(beer)}.
          </span>
        </p>
        <SectionLink to="pour" className={styles.pour}>
          pour at {beer.servingTempC}°C <span aria-hidden>→</span>
        </SectionLink>
      </div>

      {/* Keyed, so that a new beer's splats land from scratch. */}
      <ul key={beer.id}>
        {LANDINGS.map((_, i) => (
          <Splat key={i} beer={beers.indexOf(beer)} note={i} />
        ))}
      </ul>

      <div data-late aria-hidden className={`${styles.gauge} ${styles.late}`}>
        <span>Wind speed</span>
        <span data-speed className={styles.speed}>
          {GAUGE_SCALE}
        </span>
        <span>{windUnits[beer.ingredients[0].kind]} / sec</span>
        <span data-needle className={styles.ticks}>
          {Array.from({ length: TICKS }, (_, i) => (
            <span key={i} style={{ "--at": i / (TICKS - 1) } as React.CSSProperties} />
          ))}
        </span>
      </div>
    </div>
  );
}
