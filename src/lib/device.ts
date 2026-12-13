export const isPhone = () => window.matchMedia("(pointer: coarse)").matches;

/** Between which pixel ratios a canvas moves to keep its frame rate. */
export function resolutionRange() {
  const phone = isPhone();
  const max = Math.min(phone ? 1.6 : 2, window.devicePixelRatio);
  return { min: Math.min(phone ? 1.25 : 1, max), max };
}
