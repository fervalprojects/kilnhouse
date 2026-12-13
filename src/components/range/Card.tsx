"use client";

import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { beers, type Beer } from "@/data/beers";
import { sendToCart } from "@/lib/range/range";
import { useStore } from "@/store/useStore";
import styles from "./Range.module.css";

/** The flash, the shock rings and the glare of opening. On both sides, so that they turn
 *  with the card and whichever side is showing has them. */
function Effects() {
  return (
    <div aria-hidden className={styles.effects}>
      <span className={styles.ring} />
      <span className={styles.ring} />
      <span className={styles.glare} />
      <span className={styles.flash} />
    </div>
  );
}

/** A card that turns over. The 3D can isn't in here: the canvas draws it over the box
 *  marked data-can-box of whichever side is showing. */
export function Card({ beer }: { beer: Beer }) {
  const { id, name, colors } = beer;
  const open = useStore((state) => state.openCard === id);
  const dimmed = useStore((state) => state.openCard !== null && state.openCard !== id);
  const root = useRef<HTMLLIElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);

  // The side that turned away takes the keyboard's focus with it.
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    // Closed by opening another one, which is where the focus goes.
    if (!open && useStore.getState().openCard) return;
    const focused = document.activeElement;
    if (focused !== document.body && !root.current!.contains(focused)) return;
    (open ? closeButton : openButton).current!.focus({ preventScroll: true });
  }, [open]);

  const pointAt = (event: { clientX: number; clientY: number }, x: string, y: string) => {
    const { left, top, width, height } = root.current!.getBoundingClientRect();
    root.current!.style.setProperty(x, `${(((event.clientX - left) / width) * 100).toFixed(1)}%`);
    root.current!.style.setProperty(y, `${(((event.clientY - top) / height) * 100).toFixed(1)}%`);
  };
  const hover = (event: PointerEvent, inside: boolean) => {
    if (event.pointerType !== "mouse") return;
    const { hoveredCard, setHoveredCard } = useStore.getState();
    if (inside) setHoveredCard(id);
    else if (hoveredCard === id) setHoveredCard(null);
  };

  return (
    <li
      ref={root}
      data-card
      data-open={open}
      data-dimmed={dimmed}
      className={styles.card}
      style={
        {
          "--can": colors.can,
          "--ink": colors.ink,
          "--glow": colors.accent,
          "--name": name.length > 9 ? 12.5 : 19,
          // How wide the name gets under the mouse.
          "--stretch-to": name.length > 5 ? "86%" : "106%",
        } as CSSProperties
      }
      onPointerEnter={(event) => hover(event, true)}
      onPointerLeave={(event) => hover(event, false)}
      onPointerMove={(event) => event.pointerType === "mouse" && pointAt(event, "--mouse-x", "--mouse-y")}
    >
      <div data-body className={styles.body}>
        <div data-flipper className={styles.flipper}>
          <div className={styles.side} inert={open}>
            <span className={styles.sheen} />
            <h3 className={styles.name}>
              <button
                ref={openButton}
                type="button"
                aria-expanded={open}
                className={styles.whole}
                onClick={(event) => {
                  // From the keyboard there's no point: use the middle.
                  if (event.detail > 0) pointAt(event, "--tap-x", "--tap-y");
                  else {
                    root.current!.style.removeProperty("--tap-x");
                    root.current!.style.removeProperty("--tap-y");
                  }
                  const { tapCard, setActive } = useStore.getState();
                  setActive(beers.indexOf(beer));
                  tapCard(id);
                }}
              >
                {name}
              </button>
            </h3>
            <div data-can-box className={styles.box} />
            <p className={styles.style}>{beer.style}</p>
            <p className={styles.price}>₹{beer.priceInr}</p>
            <button
              type="button"
              aria-label={`Add ${name} to the cart`}
              className={styles.plus}
              onClick={() => sendToCart(id)}
            >
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <Effects />
          </div>

          <div className={`${styles.side} ${styles.back}`} inert={!open}>
            <p className={styles.name}>
              <button
                ref={closeButton}
                type="button"
                aria-label={`Close ${name}`}
                className={styles.whole}
                onClick={() => useStore.getState().closeCard()}
              >
                {name}
              </button>
            </p>
            <div data-can-box className={styles.box} />
            <dl className={styles.facts}>
              <div>
                <dt>ABV</dt>
                <dd>{beer.abv.toFixed(1)}%</dd>
              </div>
              <div>
                <dt>IBU</dt>
                <dd>{beer.ibu}</dd>
              </div>
              <div>
                <dt>Serve</dt>
                <dd>{beer.servingTempC}°C</dd>
              </div>
            </dl>
            <ul aria-label="Notes" className={styles.notes}>
              {beer.tastingNotes.map(({ title }) => (
                <li key={title}>{title}</li>
              ))}
            </ul>
            <button type="button" className={styles.add} onClick={() => sendToCart(id)}>
              Add · ₹{beer.priceInr}
            </button>
            <Effects />
          </div>
          <span aria-hidden className={styles.rim} />
        </div>

      </div>
    </li>
  );
}
