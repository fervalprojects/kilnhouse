"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { rig } from "@/lib/rig";

/** Turns the whole page to the beer's dark mood colour with rig.deep, and from there to
 *  near-black with rig.spot. Behind everything, fixed: only opacities change. */
export function DeepLayer() {
  const layer = useRef<HTMLDivElement>(null);
  const night = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let deep = -1;
    let spot = -1;
    const tick = () => {
      if (rig.deep === deep && rig.spot === spot) return;
      ({ deep, spot } = rig);
      layer.current!.style.opacity = String(deep);
      night.current!.style.opacity = String(spot);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div ref={layer} data-tint="deep" aria-hidden className="fixed inset-x-0 top-0 -z-10 h-lvh bg-deep opacity-0">
      <div ref={night} className="h-full bg-[#0b0705] opacity-0" />
    </div>
  );
}
