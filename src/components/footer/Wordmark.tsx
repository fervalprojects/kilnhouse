"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { beers } from "@/data/beers";
import { startWordmark } from "@/lib/footer/wordmark";
import styles from "./Footer.module.css";

export function Wordmark() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => startWordmark(root.current!), []);

  return (
    <div ref={root} className={styles.wordmark} role="img" aria-label="Kilnhouse">
      <span data-word aria-hidden className={styles.word}>
        {[..."KILNHOUSE"].map((letter, i) => (
          <span key={i} data-letter className={styles.letter}>
            <span
              data-glyph
              className={styles.glyph}
              style={{ "--light": beers[i % beers.length].colors.accent } as CSSProperties}
            >
              {letter}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}
