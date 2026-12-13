"use client";

import { useRef, type CSSProperties, type RefObject } from "react";
import type { Beer } from "@/data/beers";
import { hand, pickUp } from "@/lib/pack/hand";
import { useStore } from "@/store/useStore";
import styles from "./Pack.module.css";

/** One beer to pick from. The canvas draws its can over the box marked data-tile-can. */
export function Tile({ beer, section }: { beer: Beer; section: RefObject<HTMLElement | null> }) {
  const { id, name, style, colors } = beer;
  const packed = useStore((state) => state.pack.filter((other) => other === id).length);
  const dragged = useRef(false);

  return (
    <li className={styles.tile} style={{ "--can": colors.can, "--ink": colors.ink, "--glow": colors.accent } as CSSProperties}>
      <button
        type="button"
        aria-label={`Add ${name}, ${style}. ${packed} in the pack`}
        className={styles.pick}
        onPointerDown={(event) => {
          dragged.current = false;
          pickUp(event.nativeEvent, id, section.current!, () => (dragged.current = true));
        }}
        onPointerEnter={(event) => event.pointerType === "mouse" && (hand.hoveredTile = id)}
        onPointerLeave={() => hand.hoveredTile === id && (hand.hoveredTile = null)}
        onClick={() => {
          // A can dropped back on its own tile isn't a tap.
          if (!dragged.current) useStore.getState().addToPack(id);
          dragged.current = false;
        }}
      >
        <span className={styles.card}>
          <span data-tile-can className={styles.can} />
        </span>
        <span data-on={packed > 0} className={styles.badge}>
          × {packed}
        </span>
        <span className={styles.plus}>
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <span className={styles.name}>{name}</span>
        <span className={styles.style}>{style}</span>
      </button>
    </li>
  );
}
