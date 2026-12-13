import { useDeferredValue } from "react";
import { beers } from "@/data/beers";
import { useStore } from "./useStore";

/** The active beer, for the sections that are out of sight when it changes: they get it when
 *  the hero has finished moving, and render it in the background. */
export function useLaterBeer() {
  return useDeferredValue(useStore((state) => beers[state.settled]));
}
