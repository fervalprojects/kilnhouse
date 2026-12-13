export type LabelFonts = { condensed: string; serif: string };

/** Nothing in the DOM uses the label fonts, so the browser has to be asked for them. */
export async function loadLabelFonts(): Promise<LabelFonts> {
  const root = getComputedStyle(document.documentElement);
  const condensed = root.getPropertyValue("--font-big-shoulders").trim();
  const serif = root.getPropertyValue("--font-instrument-serif").trim();
  // If one fails, the label is painted with a fallback rather than not at all.
  await Promise.allSettled([
    document.fonts.load(`800 100px ${condensed}`),
    document.fonts.load(`900 100px ${condensed}`),
    document.fonts.load(`italic 400 100px ${serif}`),
  ]);
  return { condensed, serif };
}
