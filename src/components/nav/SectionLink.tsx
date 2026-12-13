"use client";

import type { ComponentProps } from "react";
import { scrollToStage } from "@/lib/scroll";

type Props = Omit<ComponentProps<"a">, "href"> & { to: string };

/** A link to a stage that scrolls there smoothly. */
export function SectionLink({ to, onClick, ...props }: Props) {
  return (
    <a
      {...props}
      href={`#${to}`}
      onClick={(event) => {
        onClick?.(event);
        // Leave "open in a new tab" and the like to the browser.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        scrollToStage(to);
      }}
    />
  );
}
