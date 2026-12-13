import { rig } from "@/lib/rig";
import { viewport } from "@/lib/scroll";

/** Scroll speed, in pixels per second, that adds one to the wind. */
const PIXELS_PER_GUST = 650;
const MAX_GUST = 2.6;

/** 1 in calm weather, up to 3.6. The storm updates it; the gauge reads it. */
export const wind = { speed: 1 };

/** Gusts arrive quickly and take their time to die down. */
export function updateWind(dt: number) {
  const pixels = Math.abs(rig.velocity) * viewport.viewportHeight;
  const target = 1 + Math.min(MAX_GUST, pixels / PIXELS_PER_GUST);
  const rate = target > wind.speed ? 10 : 1.8;
  wind.speed += (target - wind.speed) * (1 - Math.exp(-rate * dt));
}
