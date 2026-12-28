# Plan and predictions

Written on 2026-12-28, [before the code existed](https://github.com/Sheryar-Ahmed/deploy-on-friday/commit/ee6f1ee35cce20e0c78eb4666bfa5d1335e35d11). What happened is at the end.

## The question

A release goes out and nobody is watching. How many customers are hurt in the first 3 minutes, and does the release stop by itself?

## The setup

- A small shop with one important request: checkout. It asks a second service, the bank, before it answers.
- 10 copies of the shop on Kubernetes, in a kind cluster on a GitHub runner.
- 100 checkouts per second, each on a new connection, for 3 minutes after the release starts. That is 18,000 checkouts.
- A checkout is **hurt** if it fails, takes longer than 0.3 seconds, or shows the wrong price.
- Nobody steps in. In real life somebody would, later. That is why the count stops after 3 minutes.

## Five ways to release

| Name | What it does |
|---|---|
| Rolling | Kubernetes replaces the copies a few at a time. No health check is set |
| Rolling with a health check | The same, but a new copy must say "I'm ready" before the next one is replaced |
| Blue-green with a test | All 10 new copies start on the side. 20 test checkouts must succeed, then everyone is moved at once |
| Canary with limits | 10% of customers get the new version, then 30%, 60% and 100%. It stops if more than 1% of the new version's checkouts fail or are slow |
| Canary that compares | The same steps, but it compares the new version with the old one at the same moment: failed or slow checkouts, and the average price |

The last three use Argo Rollouts. The canaries read their numbers from Prometheus.

## Eight releases

| Release | What is wrong with it |
|---|---|
| Good | Nothing |
| Never starts | It stops 1 second after it starts |
| Always fails | Every checkout fails. The health check still says "ready" |
| Sometimes fails | 5% of checkouts fail |
| Slow | Every checkout takes 0.4 seconds longer |
| Breaks later | Each copy works for 45 seconds, then every checkout fails |
| Wrong price | It answers quickly and without errors, but charges for one item however many you buy |
| Good, on a bad day | Nothing is wrong with it, but the bank fails 20% of requests, for the old version too |

## What we expect

Hurt checkouts, of 18,000:

| Release | Rolling | With health check | Blue-green | Canary with limits | Canary that compares |
|---|---|---|---|---|---|
| Good | about 50 | 0 | 0 | 0 | 0 |
| Never starts | about 17,000 | 0 | 0 | 0 | 0 |
| Always fails | about 17,500 | about 17,500 | 0 | about 150 | about 150 |
| Sometimes fails | about 870 | about 870 | 0 or about 800 | about 10 | about 20 |
| Slow | about 17,500 | about 17,500 | 0 | about 150 | about 150 |
| Breaks later | about 13,000 | about 13,000 | about 13,000 | about 100 | about 100 |
| Wrong price | about 17,500 | about 17,500 | 0 | about 10,500 | about 150 |

On the bad day about 3,600 checkouts fail whatever we do. What matters there is whether the good release is allowed to finish: rolling yes, blue-green no, canary with limits no, canary that compares yes.

A release that fails 5% of checkouts passes 20 test checkouts with a chance of 0.95^20, or 36%. So blue-green should catch it in some runs and miss it in others.

## The claims

Each claim holds only if it is true for every seed.

| # | Claim | Holds if |
|---|---|---|
| 1 | A health check only stops a release that cannot start | With it, "never starts" hurts fewer than 180 checkouts, and "always fails" hurts more than 9,000 |
| 2 | A test before the switch misses what shows up later | "Breaks later" hurts more than 9,000 with blue-green, and fewer than 900 with both canaries |
| 3 | A canary keeps the damage small | "Always fails", "sometimes fails", "slow" and "breaks later" each hurt fewer than 540 (3%) with both canaries, and the release is stopped |
| 4 | Error rates cannot see a wrong price | "Wrong price" finishes with limits, and is stopped when the canary also compares the price |
| 5 | Fixed limits blame the new version for somebody else's outage | On the bad day the good release is stopped with limits, and finishes when compared |
| 6 | Being careful costs time, not releases | The good release finishes with all five, and the canaries take at least 60 seconds longer than rolling |

We think claim 5 is the most likely to fail. With 20% of all checkouts failing, a small group of customers can look unlucky by chance.

## Rules for the runs

- Everyone gets the same checkouts at the same times, set by a seed.
- A run is thrown away if 1% or more of the checkouts start over 0.1 seconds late. It is then repeated with the same seed. Every other run counts, whatever it shows.
- This page's predictions stay as they are. What really happened is added below them.

---

Everything above is the plan as it was published first. Everything below was added later.

## Two runs that do not count

Added on 2026-12-28, before the full run. We ran everything three times with seed 1. The first two did not measure what they should:

1. [First run](https://github.com/Sheryar-Ahmed/deploy-on-friday/actions/runs/52205332873): Argo Rollouts could not find Prometheus, because we used an address that only works in its own namespace. Both canaries stopped every release, even the good one. That made claims 2 and 3 look right by accident.
2. [Second run](https://github.com/Sheryar-Ahmed/deploy-on-friday/actions/runs/52207880909): Prometheus had no numbers. Version 3 refuses a page that does not say which format it has, and ours did not say.

In both, the blue-green test also started too early. A new copy is "ready" about a second before the network sends anyone to it, so the first test checkout sometimes reached nobody.

Three things changed because of this:

- A run is thrown away if a check stopped the release because the check itself was broken.
- Before every release that uses Argo Rollouts, the experiment makes sure that Prometheus sees all 10 copies.
- The blue-green test waits until the new version can be reached.

In the [third run](https://github.com/Sheryar-Ahmed/deploy-on-friday/actions/runs/52209560980), every check worked. The full run uses the same code with seeds 1 to 5.

## What happened

Added on 2026-12-28, from [the full run](https://github.com/Sheryar-Ahmed/deploy-on-friday/actions/runs/52211252586): 200 releases with seeds 1 to 5, none thrown away. [The report](../results/full-2026-12-28/report.md) has every number.

**All 6 claims held for all 5 seeds.** That includes claim 5, which we thought was the most likely to fail. With the bank failing 20% of requests, the canary that compares let the good release through 5 times out of 5.

### Where the predictions were wrong

| What | Predicted | Measured | Why |
|---|---|---|---|
| Wrong price, both rolling methods | about 17,500 | about 14,200 | We forgot that customers who buy one item pay the right price. That is 1 in 5 |
| Always fails and slow, both canaries | about 150 | about 90 | The first check comes about 10 seconds after the new copy starts, not 15 |
| Rolling without a health check, good release | about 50 | 17 (3 to 35) | Probably a faster start than we assumed. We did not check |
| Wrong price, canary with limits | about 10,500 | about 9,300 | The same 1 in 5 customers |

### What else we saw

- **Luck decides whether 20 test checkouts find a bug that hits 5% of customers.** They missed it in 3 of 5 runs. We had expected 36%, and 3 of 5 is too few runs to say more.
- **Comparing is slower to notice a small problem.** With 5% of checkouts failing, fixed limits stopped the release after 5 hurt customers, and comparing after 24. That is the price for not blaming the new version for the bank's bad day.
- **"Never starts" without a health check is the worst case of all.** Kubernetes thinks a copy is ready as soon as it runs, so without a health check nothing tells it to wait.
