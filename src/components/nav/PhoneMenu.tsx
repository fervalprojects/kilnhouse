"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { lockScroll } from "@/lib/scroll";
import { useStore } from "@/store/useStore";
import { links } from "./links";
import styles from "./Nav.module.css";
import { SectionLink } from "./SectionLink";

/** By then it covers the page. */
const OPENING_MS = 900;

/** Burger and full-screen menu, below the `md` breakpoint. */
export function PhoneMenu() {
  const [open, setOpen] = useState(false);

  const toggle = (next: boolean) => {
    setOpen(next);
    // Here and not in an effect: a tapped link scrolls right after closing the menu.
    lockScroll(next);
  };

  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
      lockScroll(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    const wide = window.matchMedia("(min-width: 48rem)");
    // The page behind can't be reached with the keyboard while it's covered.
    const stages = document.querySelectorAll("[data-stage], footer");
    stages.forEach((stage) => stage.setAttribute("inert", ""));
    const timer = window.setTimeout(() => useStore.getState().setMenuOpen(true), OPENING_MS);
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", close);
    return () => {
      window.clearTimeout(timer);
      useStore.getState().setMenuOpen(false);
      stages.forEach((stage) => stage.removeAttribute("inert"));
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", close);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="phone-menu"
        onClick={() => toggle(!open)}
        className="relative grid size-11 shrink-0 items-center rounded-full border border-current/25 md:hidden"
      >
        <span className={styles.bar} />
        <span className={styles.bar} />
      </button>

      <nav
        id="phone-menu"
        aria-label="Menu"
        data-open={open}
        className={`${styles.menu} fixed inset-0 -z-10 flex flex-col justify-center overflow-y-auto bg-ink px-5 pt-20 pb-6 text-paper md:hidden`}
      >
        <ul>
          {links.map(({ label, to }, i) => (
            <li key={to} className="overflow-clip border-b border-paper/20">
              <SectionLink
                to={to}
                onClick={() => toggle(false)}
                className={`${styles.menuItem} flex items-baseline gap-4 py-[1.6svh]`}
                style={{ "--index": i } as CSSProperties}
              >
                <span className="w-7 font-note text-lg text-paper/70 italic">{i + 1}</span>
                <span className="font-display text-[min(23vw,15svh)] leading-none font-extrabold [font-stretch:72%]">
                  {label}
                </span>
              </SectionLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
