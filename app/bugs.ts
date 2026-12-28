/** Everything that can be wrong with a release. The shop picks one by name. */
export const RELEASES = [
  "good",
  "never-starts",
  "always-fails",
  "sometimes-fails",
  "slow",
  "breaks-later",
  "wrong-price",
  "good-on-a-bad-day",
] as const;
export type Release = (typeof RELEASES)[number];

export const PRICE_CENTS = 1000;
/** Slower than this counts as hurt, in the shop's own numbers and for the customers. */
export const SLOW_MS = 300;

export const rightPrice = (items: number): number => items * PRICE_CENTS;

export interface Bug {
  fails: boolean;
  delayMs: number;
  price: number;
}

/** What the bug does to one checkout. `random` is between 0 and 1. */
export function bug(release: Release, items: number, secondsRunning: number, random: number): Bug {
  const fine: Bug = { fails: false, delayMs: 0, price: rightPrice(items) };
  switch (release) {
    case "always-fails":
      return { ...fine, fails: true };
    case "sometimes-fails":
      return { ...fine, fails: random < 0.05 };
    case "slow":
      return { ...fine, delayMs: 400 };
    case "breaks-later":
      return { ...fine, fails: secondsRunning >= 45 };
    case "wrong-price":
      return { ...fine, price: PRICE_CENTS };
    default:
      return fine;
  }
}
