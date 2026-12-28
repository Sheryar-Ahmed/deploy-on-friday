import assert from "node:assert/strict";
import { test } from "node:test";
import { RELEASES } from "../app/bugs.ts";
import { checkClaims, type Run } from "../experiment/claims.ts";
import { WAYS } from "../experiment/ways.ts";

/** Results as the plan predicts them. */
function predicted(seed = 1): Run[] {
  return RELEASES.flatMap((release) =>
    WAYS.map((way): Run => {
      const canary = way.startsWith("canary");
      const good = release.startsWith("good");
      const blind = way === "canary-with-limits" && release === "wrong-price";
      const finishes = good ? way !== "canary-with-limits" || release === "good" : !canary || blind;
      const hurt = good || release === "never-starts" ? 0 : finishes ? 13_000 : 100;
      const finishedAt = finishes ? (canary ? 110 : 10) : null;
      return { way, release, seed, valid: true, reason: "", checkouts: 18_000, hurt, problems: { failed: hurt, slow: 0, "wrong price": 0 }, hurtBefore: 0, lateShare: 0, finishedAt, stopped: !finishes, seconds: [] };
    }),
  );
}
const holds = (runs: readonly Run[]): (boolean | undefined)[] => checkClaims(runs).map((claim) => claim.holds);
const change = (runs: Run[], way: string, release: string, values: Partial<Run>): Run[] =>
  runs.map((run) => (run.way === way && run.release === release ? { ...run, ...values } : run));

test("all claims hold if the predictions are right", () => {
  assert.deepEqual(holds(predicted()), Array(6).fill(true));
});
test("one bad seed is enough to break a claim", () => {
  const second = change(predicted(2), "canary-that-compares", "good-on-a-bad-day", { finishedAt: null, stopped: true });
  assert.deepEqual(holds([...predicted(1), ...second]), [true, true, true, true, false, true]);
});
test("a claim needs all of its runs", () => {
  assert.equal(holds(predicted().filter((run) => run.release !== "slow"))[2], undefined);
});
test("runs that do not count, or count twice, are refused", () => {
  assert.throws(() => holds(change(predicted(), "rolling", "good", { valid: false })), /does not count/);
  assert.throws(() => holds([...predicted(), ...predicted()]), /more than one/);
});
