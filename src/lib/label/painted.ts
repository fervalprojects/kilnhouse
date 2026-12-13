import type { BeerId } from "@/data/beers";
import type { LabelLine } from "./backPanel";

// Apart from the rest of this folder, which needs three.js: the page reads these too.

/** What the reading light stops at on each label, in order. Filled in as labels are painted. */
export const labelLines: Partial<Record<BeerId, LabelLine[]>> = {};

export const painted = new Map<BeerId, HTMLCanvasElement>();

/** The canvas a label was painted on, once it has been. */
export const paintedLabel = (id: BeerId) => painted.get(id);
