import { beers } from "@/data/beers";
import type { Pack } from "@/store/useStore";

export const DISCOUNT_PERCENT = 12;

/** What the cans cost one by one. */
export function fullPrice(pack: Pack) {
  return pack.reduce((sum, id) => sum + (beers.find((beer) => beer.id === id)?.priceInr ?? 0), 0);
}

/** With the discount, rounded up to the next price that ends in 9. */
export function packPrice(pack: Pack) {
  const discounted = (fullPrice(pack) * (100 - DISCOUNT_PERCENT)) / 100;
  return Math.ceil((discounted - 9) / 10) * 10 + 9;
}
