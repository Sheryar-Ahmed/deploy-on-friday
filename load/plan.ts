/** The same checkouts at the same times for everyone, set by the seed. */
export interface Customer {
  /** Seconds after the release started. Negative while warming up. */
  at: number;
  items: number;
}

/** A small random number generator, so that runs can be repeated (mulberry32). */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function planCustomers(seed: number, from: number, to: number, perSecond: number): Customer[] {
  const rng = createRng(seed);
  const customers: Customer[] = [];
  for (let at = from; ; ) {
    at -= Math.log(1 - rng()) / perSecond;
    if (at >= to) return customers;
    customers.push({ at, items: 1 + Math.floor(rng() * 5) });
  }
}
