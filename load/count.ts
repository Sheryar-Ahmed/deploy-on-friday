import type { Answer, Problem } from "./checkout.ts";

export interface Second {
  total: number;
  hurt: number;
  /** Answers from the new version, right or wrong. */
  fromNew: number;
  fromOld: number;
}

export interface Counted {
  checkouts: number;
  hurt: number;
  problems: Record<Problem, number>;
  /** Hurt before the release started. Must be 0. */
  hurtBefore: number;
  lateShare: number;
  /** The new version is the only one that answers from this second on. */
  finishedAt: number | null;
  /** In the last 10 seconds, only the old version answered. */
  stopped: boolean;
  /** One entry for every second after the release started. */
  seconds: Second[];
}

export const LATE_SECONDS = 0.1;

export interface Done extends Answer {
  at: number;
  late: number;
}

export function countAll(done: readonly Done[], length: number): Counted {
  const seconds = Array.from({ length }, (): Second => ({ total: 0, hurt: 0, fromNew: 0, fromOld: 0 }));
  const problems: Record<Problem, number> = { failed: 0, slow: 0, "wrong price": 0 };
  let hurtBefore = 0;
  for (const { at, version, problem } of done) {
    if (at < 0) {
      if (problem) hurtBefore++;
      continue;
    }
    const second = seconds[Math.floor(at)]!;
    second.total++;
    if (version === "new") second.fromNew++;
    if (version === "old") second.fromOld++;
    if (problem) {
      second.hurt++;
      problems[problem]++;
    }
  }
  const lastOld = seconds.findLastIndex((second) => second.fromOld > 0);
  const last = seconds.slice(-10);
  const newAnswersNow = last.every((second) => second.fromNew > 0);
  return {
    checkouts: done.filter(({ at }) => at >= 0).length,
    hurt: Object.values(problems).reduce((a, b) => a + b, 0),
    problems,
    hurtBefore,
    lateShare: done.filter(({ late }) => late > LATE_SECONDS).length / done.length,
    finishedAt: newAnswersNow && lastOld + 1 <= length - last.length ? lastOld + 1 : null,
    stopped: last.every((second) => second.fromNew === 0 && second.fromOld > 0),
    seconds,
  };
}
