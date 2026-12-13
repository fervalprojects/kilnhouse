"use client";

import { useEffect, useRef } from "react";
import { startIntro } from "@/lib/logo/intro";
import { rehearse } from "@/lib/rehearse";
import { Nav } from "./nav/Nav";

/** The preloader and the nav. They share one logo element: it belongs to the nav,
 *  and lib/logo/intro holds it over the gate until it flies home. Everything here is
 *  animated outside React, so this must not re-render. */
export function Intro() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => startIntro(root.current!), []);
  // Now, while the can is still downloading.
  useEffect(() => void rehearse(), []);

  return (
    <div ref={root} data-tint="intro">
      <noscript>
        <style>{"[data-gate]{display:none!important}[data-logo],[data-nav-word]{visibility:visible!important}"}</style>
      </noscript>

      <div
        data-gate
        className="fixed inset-0 z-40 flex touch-none flex-col items-center justify-center gap-[2svh] overflow-clip bg-paper"
      >
        {/* The room the logo takes; its own box is in the nav. */}
        <div data-gate-logo className="mb-[3svh] aspect-[120/172] h-[min(38svh,60vw)]" />
        <div
          data-gate-counter
          aria-hidden
          className="font-logo text-[min(9rem,24vw,20svh)] leading-none font-semibold"
        >
          <span data-gate-number>0</span>
          <span className="text-[0.5em] text-accent">%</span>
        </div>
        <p data-gate-status role="status" className="text-xs font-medium tracking-wide">
          Chilling the cans
        </p>
      </div>

      <Nav />
    </div>
  );
}
