"use client";

import { useEffect, useRef } from "react";
import { beers } from "@/data/beers";
import { startRange } from "@/lib/range/range";
import { useStore } from "@/store/useStore";
import { Card } from "./Card";
import styles from "./Range.module.css";

/** The whole section is behind the canvas: the cans stand in the cards. */
export function RangeBack() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => startRange(root.current!), []);

  return (
    <div
      ref={root}
      className={styles.range}
      onClick={(event) => {
        if (!(event.target as Element).closest("[data-card]")) useStore.getState().closeCard();
      }}
    >
      <header className={styles.header}>
        <p className={styles.tag}>
          <span className="font-note text-base italic">(06)</span> The range
        </p>
        <h2 className={styles.title}>
          THE <em>line-up</em>
        </h2>
        <p className={styles.claim}>Six cans. One brewery. Zero filler.</p>
      </header>
      <ul className={styles.cards}>
        {beers.map((beer) => (
          <Card key={beer.id} beer={beer} />
        ))}
      </ul>
    </div>
  );
}
