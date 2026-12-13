"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { beers, type BeerId } from "@/data/beers";
import { checkout } from "@/lib/pack/checkout";
import { hand } from "@/lib/pack/hand";
import { DISCOUNT_PERCENT, fullPrice, packPrice } from "@/lib/pack/price";
import { EMPTY_PACK, useStore } from "@/store/useStore";
import styles from "./Pack.module.css";
import { PackCanvas } from "./PackCanvas";
import { Tile } from "./Tile";

const beerOf = (id: BeerId) => beers.find((beer) => beer.id === id)!;
const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;
const anySix = () => EMPTY_PACK.map(() => beers[Math.floor(Math.random() * beers.length)].id);

function Stamp() {
  // Two drawings: one that turns whole is painted only once.
  return (
    <div aria-hidden className={styles.stamp}>
      <svg viewBox="0 0 120 120" className={styles.turning}>
        <circle cx="60" cy="60" r="58" />
        <path id="pack-stamp" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1 -86 0" fill="none" />
        <text>
          <textPath href="#pack-stamp" textLength="262">
            ANY SIX ✦ ANY MIX ✦
          </textPath>
        </text>
      </svg>
      <svg viewBox="0 0 120 120" className={styles.stampMiddle}>
        <text x="60" y="73" textAnchor="middle">
          6
        </text>
      </svg>
    </div>
  );
}

/** The can in each cell, to take it out. The scene lays these buttons over its cans. */
function Cells() {
  const pack = useStore((state) => state.pack);
  const leaving = useStore((state) => state.packStage === "leaving");
  return pack.map((id, cell) => (
    <button
      key={cell}
      data-cell
      type="button"
      disabled={!id || leaving}
      aria-label={id ? `Take out ${beerOf(id).name}` : "Empty cell"}
      className={styles.cell}
      onPointerEnter={(event) => event.pointerType === "mouse" && (hand.hoveredCell = cell)}
      onPointerLeave={() => hand.hoveredCell === cell && (hand.hoveredCell = -1)}
      onClick={() => useStore.getState().takeFromPack(cell)}
    />
  ));
}

function Bar() {
  const pack = useStore((state) => state.pack);
  const stage = useStore((state) => state.packStage);
  const refusals = useStore((state) => state.packRefusals);
  const button = useRef<HTMLButtonElement>(null);
  const missing = pack.filter((id) => !id).length;
  const full = missing === 0;

  useEffect(() => {
    if (refusals === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    button.current!.animate(
      { transform: ["none", "translateX(-9px) rotate(-1deg)", "translateX(8px) rotate(1deg)", "translateX(-5px)", "translateX(3px)", "none"] },
      { duration: 420, easing: "ease-out" },
    );
  }, [refusals]);

  let label = "Pick 6 cans";
  if (stage === "packed") label = "Packed! In your cart ✓";
  else if (full) label = "Add the six-pack →";
  else if (missing < 6) label = `Pick ${missing} more`;

  return (
    <button
      ref={button}
      type="button"
      data-full={full || stage === "packed"}
      aria-disabled={!full || stage !== "building"}
      className={styles.bar}
      onClick={checkout}
    >
      <span aria-hidden className={styles.pips}>
        {pack.map((id, cell) => (
          <span key={cell} data-on={id !== null} style={id ? ({ "--pip": beerOf(id).colors.accent } as CSSProperties) : undefined} />
        ))}
      </span>
      <span aria-live="polite" className={styles.label}>
        {label}
      </span>
      <span className={styles.price}>
        {full && <s>{rupees(fullPrice(pack))}</s>}
        {full ? rupees(packPrice(pack)) : missing < 6 ? rupees(fullPrice(pack)) : `−${DISCOUNT_PERCENT}%`}
      </span>
    </button>
  );
}

/** Over the main canvas, with one of its own. An ordinary section, not a pinned stage;
 *  data-stage is so that the director knows where it is. */
export function Pack() {
  const section = useRef<HTMLDivElement>(null);

  return (
    <section id="pack" data-stage data-tint="pack" className="relative z-20 bg-paper">
      <div ref={section} className={styles.section}>
        <div aria-hidden className={styles.panel}>
          <div className="grain absolute inset-0 rounded-[inherit]" />
        </div>
        <div className={styles.layout}>
          <header className={styles.header}>
            <p className={styles.kicker}>can’t pick one?</p>
            <h2 className={styles.title}>
              Build your <span className={styles.six}>6</span> pack
              <br />& save {DISCOUNT_PERCENT}%
            </h2>
          </header>
          <ul className={styles.tiles}>
            {beers.map((beer) => (
              <Tile key={beer.id} beer={beer} section={section} />
            ))}
          </ul>
          <div className={styles.stage}>
            <Stamp />
            <div data-carrier className={styles.carrier} />
          </div>
          <div className={styles.chips}>
            <button type="button" onClick={() => useStore.getState().setPack(beers.map(({ id }) => id))}>
              One of each
            </button>
            <button type="button" onClick={() => useStore.getState().setPack(anySix())}>
              Surprise me
            </button>
            <button type="button" onClick={() => useStore.getState().setPack(EMPTY_PACK)}>
              Empty it
            </button>
          </div>
          <Bar />
        </div>
        <Cells />
        <PackCanvas section={section} />
      </div>
    </section>
  );
}
