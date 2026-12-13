"use client";

import { useEffect, useRef } from "react";
import { stageTops } from "@/lib/director";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";
import { viewport } from "@/lib/scroll";
import { useStore } from "@/store/useStore";
import { links } from "./links";
import styles from "./Nav.module.css";
import { SectionLink } from "./SectionLink";

/** The last link whose stage begins above 45% of the viewport. */
function currentLink() {
  const line = viewport.scrollY + viewport.viewportHeight * 0.45;
  let current = 0;
  links.forEach(({ to }, i) => {
    if ((stageTops.get(to) ?? Infinity) < line) current = i;
  });
  return current;
}

/** The centred links. Follows the scroll once per frame, outside React, and also turns
 *  the header dark over the dark sections. */
export function NavLinks() {
  const list = useRef<HTMLUListElement>(null);
  const pill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ul = list.current!;
    const header = ul.closest("header")!;
    const anchors = [...ul.querySelectorAll("a")];
    const edges = { left: 0, right: 0 };
    let current = -1;
    let dark = false;

    const draw = () => {
      pill.current!.style.transform = `translateX(${edges.left}px)`;
      pill.current!.style.width = `${Math.max(0, edges.right - edges.left)}px`;
    };
    const movePill = (instant: boolean) => {
      const { offsetLeft, offsetWidth } = anchors[current];
      const right = offsetLeft + offsetWidth;
      const forward = offsetLeft > edges.left;
      const tween = { duration: instant ? 0 : 0.7, ease: "expo.out", overwrite: "auto" as const, onUpdate: draw };
      // The leading edge goes first, so the pill stretches on its way.
      gsap.to(edges, { ...tween, left: offsetLeft, delay: forward && !instant ? 0.09 : 0 });
      gsap.to(edges, { ...tween, right, delay: forward || instant ? 0 : 0.09 });
      if (instant) draw();
    };

    const tick = () => {
      const next = currentLink();
      if (next !== current) {
        const first = current < 0;
        anchors[current]?.removeAttribute("aria-current");
        anchors[next].setAttribute("aria-current", "true");
        current = next;
        movePill(first);
      }
      const onDark = rig.deep > 0.5 || useStore.getState().covered;
      if (onDark !== dark) {
        dark = !dark;
        header.toggleAttribute("data-dark", dark);
      }
    };
    tick();
    gsap.ticker.add(tick);
    // Link widths change when the font arrives, and from hidden to shown on resize.
    const observer = new ResizeObserver(() => movePill(true));
    observer.observe(ul);

    return () => {
      gsap.ticker.remove(tick);
      gsap.killTweensOf(edges);
      observer.disconnect();
    };
  }, []);

  return (
    <nav aria-label="Main" className={`${styles.ui} relative hidden md:block`}>
      <span
        ref={pill}
        aria-hidden
        className={`${styles.activePill} absolute inset-y-0 left-0 rounded-full`}
      />
      <ul ref={list} className="flex">
        {links.map(({ label, to }) => (
          <li key={to}>
            <SectionLink
              to={to}
              className="block rounded-full px-4 py-2 text-[0.9375rem] font-medium opacity-75 transition-opacity hover:opacity-100 aria-[current]:opacity-100"
            >
              {label}
            </SectionLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
