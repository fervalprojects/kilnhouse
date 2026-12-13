"use client";

import { useEffect } from "react";
import { beers } from "@/data/beers";
import { idle } from "@/lib/idle";
import { useStore } from "@/store/useStore";

/** How long the hero takes to change beer. */
const SETTLE_MS = 1150;
/** Where a beer can be changed from. The rest of the page is out of sight meanwhile. */
const ON_SCREEN = "intro hero range";

/** Writes the active beer's colours without re-rendering React. Each part of the page marked
 *  with data-tint has its own copy, because these properties are inherited: on the root
 *  element, one change is a new style for everything in the page. */
export function ThemeSync() {
  useEffect(() => {
    const parts = [...document.querySelectorAll<HTMLElement>("[data-tint]")];
    const seen = parts.filter((part) => ON_SCREEN.includes(part.dataset.tint!));
    const unseen = parts.filter((part) => !seen.includes(part));
    const tint = (targets: HTMLElement[]) => {
      const { accent, deep } = beers[useStore.getState().active].colors;
      for (const { style } of targets) {
        style.setProperty("--accent", accent);
        style.setProperty("--deep", deep);
      }
    };
    let cancel = () => {};
    tint(parts);
    const unsubscribe = useStore.subscribe((state, previous) => {
      if (state.active === previous.active) return;
      tint(seen);
      cancel();
      const timer = window.setTimeout(() => {
        cancel = idle(() => {
          tint(unseen);
          useStore.getState().setSettled(useStore.getState().active);
        });
      }, SETTLE_MS);
      cancel = () => window.clearTimeout(timer);
    });
    return () => {
      cancel();
      unsubscribe();
    };
  }, []);

  return null;
}
