import type { Release } from "../app/bugs.ts";
import type { Counted } from "../load/count.ts";
import type { Way } from "./ways.ts";

export interface Run extends Counted {
  way: Way;
  release: Release;
  seed: number;
  valid: boolean;
  /** What Argo Rollouts says about the release. */
  reason: string;
}

type Get = (way: Way, release: Release) => Run;
interface Claim {
  text: string;
  /** True or false for one seed, and the numbers behind it. */
  check: (get: Get) => [boolean, string];
}
const CANARIES = ["canary-with-limits", "canary-that-compares"] as const;
const finished = (run: Run): boolean => run.finishedAt !== null;
const how = (run: Run): string => (finished(run) ? "finished" : run.stopped ? "stopped" : "neither");

/** The claims and limits in docs/plan.md. */
export const CLAIMS: readonly Claim[] = [
  {
    text: "A health check only stops a release that cannot start",
    check: (get) => {
      const never = get("rolling-with-check", "never-starts").hurt;
      const always = get("rolling-with-check", "always-fails").hurt;
      return [never < 180 && always > 9000, `never starts ${never}, always fails ${always}`];
    },
  },
  {
    text: "A test before the switch misses what shows up later",
    check: (get) => {
      const blueGreen = get("blue-green", "breaks-later").hurt;
      const canaries = CANARIES.map((way) => get(way, "breaks-later").hurt);
      return [blueGreen > 9000 && canaries.every((hurt) => hurt < 900), `blue-green ${blueGreen}, canaries ${canaries.join(" and ")}`];
    },
  },
  {
    text: "A canary keeps the damage small",
    check: (get) => {
      const all = CANARIES.flatMap((way) => (["always-fails", "sometimes-fails", "slow", "breaks-later"] as const).map((release) => get(way, release)));
      return [all.every((run) => run.hurt < 540 && run.stopped), `at most ${Math.max(...all.map((run) => run.hurt))}, ${all.filter((run) => run.stopped).length} of ${all.length} stopped`];
    },
  },
  {
    text: "Error rates cannot see a wrong price",
    check: (get) => {
      const [limits, compares] = CANARIES.map((way) => get(way, "wrong-price")) as [Run, Run];
      return [finished(limits) && compares.stopped, `limits ${how(limits)} (${limits.hurt}), compares ${how(compares)} (${compares.hurt})`];
    },
  },
  {
    text: "Fixed limits blame the new version for somebody else's outage",
    check: (get) => {
      const [limits, compares] = CANARIES.map((way) => get(way, "good-on-a-bad-day")) as [Run, Run];
      return [limits.stopped && finished(compares), `limits ${how(limits)}, compares ${how(compares)}`];
    },
  },
  {
    text: "Being careful costs time, not releases",
    check: (get) => {
      const all = (["rolling", "rolling-with-check", "blue-green", ...CANARIES] as const).map((way) => get(way, "good"));
      const times = all.map((run) => run.finishedAt ?? Infinity);
      const holds = all.every(finished) && times.slice(3).every((time) => time >= times[0]! + 60);
      return [holds, `finished after ${times.join(", ")} s`];
    },
  },
];

export function checkClaims(runs: readonly Run[]): { text: string; holds: boolean | undefined; seeds: string[] }[] {
  const byKey = new Map<string, Run>();
  for (const run of runs) {
    const key = `${run.way} ${run.release} ${run.seed}`;
    if (!run.valid) throw new Error(`this run does not count: ${key}`);
    if (byKey.has(key)) throw new Error(`more than one run: ${key}`);
    byKey.set(key, run);
  }
  const seeds = [...new Set(runs.map((run) => run.seed))].sort((a, b) => a - b);
  return CLAIMS.map(({ text, check }) => {
    let missing = false;
    const results = seeds.map((seed): [boolean, string] => {
      try {
        return check((way, release) => {
          const run = byKey.get(`${way} ${release} ${seed}`);
          if (!run) throw new MissingRun();
          return run;
        });
      } catch (error) {
        if (!(error instanceof MissingRun)) throw error;
        missing = true;
        return [false, "not run"];
      }
    });
    return { text, holds: missing ? undefined : results.every(([holds]) => holds), seeds: results.map(([, numbers], i) => `seed ${seeds[i]}: ${numbers}`) };
  });
}
class MissingRun extends Error {}
