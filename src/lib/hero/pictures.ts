import type { BeerId } from "@/data/beers";
import { asset } from "@/lib/asset";

/** The pictures of each name, made by scripts/bake-names.mjs at 2x and at half that. `width` is
 *  the full one's, in pixels, and the sizes are how wide Hero.module.css makes them.
 *  The swipes are a little wider on a phone, but the half is sharp enough for it. */
const parts = {
  name: { width: 2400, phone: "97vw", wide: "82vw" },
  swipes: { width: 1600, phone: "68vw", wide: "63vw" },
};

export function picture(id: BeerId, part: keyof typeof parts) {
  const { width, phone, wide } = parts[part];
  const path = `/brush/${id}-${part}`;
  return {
    // The line between phones and the rest, as everywhere, but `sizes` can't have a list.
    sizes: `(max-width: 767px) ${phone}, (max-aspect-ratio: 0.9999) ${phone}, ${wide}`,
    srcset: `${asset(`${path}-half.webp`)} ${width / 2}w, ${asset(`${path}.webp`)} ${width}w`,
  };
}
