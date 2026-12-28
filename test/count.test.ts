import assert from "node:assert/strict";
import { test } from "node:test";
import { countAll, type Done } from "../load/count.ts";
import { planCustomers } from "../load/plan.ts";

const every = (from: number, to: number, version: string | undefined, problem?: Done["problem"]): Done[] =>
  Array.from({ length: to - from }, (_, i) => ({ at: from + i + 0.5, late: 0, version, problem }));

test("same seed, same customers", () => {
  const customers = planCustomers(1, -10, 180, 100);
  assert.deepEqual(customers, planCustomers(1, -10, 180, 100));
  assert.notDeepEqual(customers, planCustomers(2, -10, 180, 100));
  assert.ok(Math.abs(customers.length - 19_000) < 500);
  assert.deepEqual([...new Set(customers.map(({ items }) => items))].sort(), [1, 2, 3, 4, 5]);
});

test("a finished release", () => {
  const counted = countAll([...every(-5, 0, "old"), ...every(0, 20, "old"), ...every(20, 60, "new", "failed")], 60);
  assert.equal(counted.finishedAt, 20);
  assert.equal(counted.stopped, false);
  assert.equal(counted.hurt, 40);
  assert.equal(counted.hurtBefore, 0);
});

test("a stopped release", () => {
  const counted = countAll([...every(0, 10, "new", "slow"), ...every(0, 60, "old")], 60);
  assert.equal(counted.finishedAt, null);
  assert.equal(counted.stopped, true);
  assert.equal(counted.problems.slow, 10);
});

test("nobody answers: neither finished nor saved", () => {
  const counted = countAll([...every(0, 10, "old"), ...every(10, 60, undefined, "failed")], 60);
  assert.equal(counted.finishedAt, null);
  assert.equal(counted.stopped, false);
  assert.equal(counted.hurt, 50);
});
