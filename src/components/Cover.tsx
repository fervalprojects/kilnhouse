"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useStore } from "@/store/useStore";

/** The opaque end of the page. Once it has reached the top of the screen nothing of the
 *  main canvas can be seen, so that stops drawing. */
export function Cover({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The margin leaves only the top line of the screen to watch.
    const observer = new IntersectionObserver(
      ([entry]) => useStore.getState().setCovered(entry.isIntersecting),
      { rootMargin: "0px 0px -100%" },
    );
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  return <div ref={root}>{children}</div>;
}
