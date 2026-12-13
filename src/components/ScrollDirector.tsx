"use client";

import { useEffect } from "react";
import { markAway } from "@/lib/away";
import { startDirector } from "@/lib/director";
import { rig } from "@/lib/rig";
import { startSmoothScroll, viewport } from "@/lib/scroll";
import { startVelocity } from "@/lib/velocity";

function trackPointer() {
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    rig.pointerX = (event.clientX / viewport.viewportWidth) * 2 - 1;
    rig.pointerY = 1 - (event.clientY / viewport.viewportHeight) * 2;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  return () => window.removeEventListener("pointermove", onMove);
}

/** Connects scroll and pointer to the rig. Mount once, on the page with the stages. */
export function ScrollDirector() {
  useEffect(() => {
    // Order matters: the others read what smooth scroll caches.
    const stops = [startSmoothScroll(), startDirector(), startVelocity(), trackPointer(), markAway()];
    return () => stops.reverse().forEach((stop) => stop());
  }, []);

  return null;
}
