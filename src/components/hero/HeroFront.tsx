"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { beers } from "@/data/beers";
import { flyToCart } from "@/lib/cart/token";
import { gsap } from "@/lib/gsap";
import { startHero } from "@/lib/hero/hero";
import { useStore } from "@/store/useStore";
import styles from "./Hero.module.css";

const twoDigits = (value: number) => String(value).padStart(2, "0");
/** Height of the can that comes out of the button, in pixels. */
const TOKEN_PX = 84;
const tinted = { color: "var(--tinted)" };

function Arrow({ direction }: { direction: 1 | -1 }) {
  const forward = direction === 1;
  return (
    <button
      type="button"
      data-enter
      aria-label={forward ? "Next beer" : "Previous beer"}
      onClick={() => {
        const { active, setActive } = useStore.getState();
        setActive(active + direction, direction);
      }}
      className={`${styles.arrow} absolute top-1/2 -mt-6 size-12 wide:-mt-8 wide:size-16 ${
        forward ? "right-3 wide:right-8" : "left-3 wide:left-8"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5 wide:size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={forward ? "M4 12h16m-6-6 6 6-6 6" : "M20 12H4m6-6-6 6 6 6"} />
      </svg>
    </button>
  );
}

/** In front of the can: arrows, pager and the current beer's details. */
export function HeroFront() {
  const root = useRef<HTMLDivElement>(null);
  const active = useStore((state) => state.active);
  const shown = useRef(active);
  const beer = beers[active];

  useEffect(
    () => startHero(document.querySelector<HTMLElement>("[data-hero-back]")!, root.current!),
    [],
  );

  // The copy comes in from the side the new beer comes from.
  useLayoutEffect(() => {
    if (shown.current === active) return;
    shown.current = active;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      root.current!.querySelectorAll("[data-copy]"),
      { x: useStore.getState().direction * 56, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.8, ease: "expo.out", stagger: 0.06, delay: 0.18, overwrite: true },
    );
  }, [active]);

  return (
    <div ref={root} className={styles.front}>
      <div data-controls className="absolute inset-0">
        <Arrow direction={-1} />
        <Arrow direction={1} />

        <div
          data-enter
          className="absolute top-20 left-1/2 flex w-max -translate-x-1/2 items-center gap-3 squat:top-auto squat:bottom-1 roomy:top-auto roomy:bottom-9"
        >
          <div className="flex" style={tinted}>
            {beers.map(({ id, name }, i) => (
              <button
                key={id}
                type="button"
                aria-label={`Show ${name}`}
                aria-current={i === active || undefined}
                onClick={() => useStore.getState().setActive(i)}
                className="grid h-8 min-w-6 place-items-center px-1"
              >
                <span className={styles.dot} />
              </button>
            ))}
          </div>
          <p className="text-sm font-medium tabular-nums squat:hidden">
            {twoDigits(active + 1)} / {twoDigits(beers.length)}
          </p>
        </div>

        <div className="pointer-events-none absolute inset-x-5 bottom-[max(1.25rem,var(--safe-bottom))] flex flex-col gap-3 wide:inset-x-8 wide:bottom-8 wide:flex-row wide:items-end wide:justify-between">
          <div data-enter>
            <h1 className="sr-only">Kilnhouse {beer.name}</h1>
            <div data-copy className="flex items-center gap-3" style={tinted}>
              <span className="rounded-full border border-current px-2.5 py-0.5 text-sm font-semibold tabular-nums">
                {twoDigits(active + 1)}
              </span>
              <span className="font-note text-2xl italic wide:text-[2rem] wide:leading-tight">
                {beer.style}
              </span>
            </div>
            {/* The description's first sentence. */}
            <p data-copy className="mt-2 hidden text-lg leading-snug whitespace-nowrap roomy:block">
              {beer.description.slice(0, beer.description.indexOf(".") + 1)}
            </p>
            <p data-copy className="mt-1.5 text-sm font-medium tabular-nums wide:mt-3">
              {beer.abv.toFixed(1)}% ABV · {beer.ibu} IBU · {beer.volumeMl} ml
            </p>
          </div>

          <div data-enter className="flex items-center justify-between gap-5">
            <p data-copy className="text-3xl font-semibold tabular-nums wide:text-4xl">
              ₹{beer.priceInr}
            </p>
            <button
              type="button"
              onClick={({ currentTarget }) =>
                flyToCart(beer.id, () => {
                  const { left, top, width } = currentTarget.getBoundingClientRect();
                  return { x: left + width / 2, y: top, height: TOKEN_PX };
                })
              }
              className={`${styles.buy} pointer-events-auto flex h-14 items-center gap-3 rounded-full px-7 font-semibold whitespace-nowrap`}
              style={{ backgroundColor: beer.colors.can, color: beer.colors.ink }}
            >
              ADD TO CART
              <span aria-hidden className="text-xl leading-none">
                +
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
