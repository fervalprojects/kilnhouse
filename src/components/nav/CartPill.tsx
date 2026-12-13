"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { useStore } from "@/store/useStore";
import { SectionLink } from "./SectionLink";

export function CartPill() {
  const count = useStore((state) =>
    Object.values(state.cart).reduce((total, quantity) => total + quantity, 0),
  );
  const pill = useRef<HTMLAnchorElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const shown = useRef(count);

  useEffect(() => {
    if (shown.current === count) return;
    shown.current = count;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      pill.current,
      { scaleX: 1.1, scaleY: 0.8 },
      { scaleX: 1, scaleY: 1, duration: 0.8, ease: "elastic.out(1.1, 0.4)", overwrite: true },
    );
    gsap.fromTo(
      badge.current,
      { scale: 1.6 },
      { scale: 1, duration: 0.9, ease: "elastic.out(1, 0.4)", overwrite: true },
    );
  }, [count]);

  return (
    <SectionLink
      to="range"
      ref={pill}
      aria-label={`Cart, ${count} ${count === 1 ? "can" : "cans"}`}
      className="flex h-11 items-center gap-2 rounded-full bg-ink pr-2 pl-4 text-[0.9375rem] font-medium text-paper max-[350px]:pl-2"
    >
      <span className="max-[350px]:hidden">Cart</span>
      <span
        ref={badge}
        data-cart-badge
        className="grid h-7 min-w-7 place-items-center rounded-full bg-paper px-1.5 text-sm font-semibold text-ink tabular-nums"
      >
        {count}
      </span>
    </SectionLink>
  );
}
