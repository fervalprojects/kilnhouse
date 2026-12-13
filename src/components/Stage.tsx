import type { ReactNode } from "react";

type StageProps = {
  /** The director finds the stage by this id. */
  id: string;
  /** Section height in vh. Anything over 100 is how long the panels stay pinned. */
  height: number;
  /** Behind the canvas: giant type. */
  back?: ReactNode;
  /** In front of the canvas: copy and buttons. */
  front?: ReactNode;
};

/** Tall section with two pinned, screen-sized panels. The section must not create a
 *  stacking context: the fixed canvas sits at z-10, between the two panels.
 *
 *  On a phone the panels are as tall as the screen without its URL bar (lvh), so there's never
 *  a strip of nothing at the bottom, and what's in them is laid out in the part that can be
 *  seen with it (svh). Backgrounds reach down to the end of the panel with --spill.
 *
 *  The browser skips the insides of a panel that's off the screen (content-visibility).
 *  Nothing in there hears about a change of size until it's near, so observe the panel (data-panel). */
export function Stage({ id, height, back, front }: StageProps) {
  return (
    <section id={id} data-stage data-tint={id} style={{ height: `${height}vh` }}>
      <div data-panel className="sticky top-0 z-0 h-lvh overflow-clip [content-visibility:auto]">
        <div data-screen className="relative h-svh">
          {back}
        </div>
      </div>
      {/* Only if there is one: it would take the clicks meant for the back. */}
      {front && (
        <div data-panel className="sticky top-0 z-20 -mt-[100lvh] h-lvh overflow-clip [content-visibility:auto]">
          <div className="relative mr-(--safe-right) ml-(--safe-left) h-svh">{front}</div>
        </div>
      )}
    </section>
  );
}
