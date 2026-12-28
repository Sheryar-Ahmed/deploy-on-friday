# Can you deploy on a Friday?

A new version of your app has a bug. How many customers does it hurt before something stops it?

We released the same bugs to a real Kubernetes cluster with five different methods, and nobody was watching. **With a bad enough bug, the usual way hurt almost all 18,000 customers. Trying it on one server first, and comparing it with the others, never hurt more than 109.**

![The same broken release, twice. Above, all ten servers get the new version and almost every customer is hurt. Below, one server gets it first, is found to be worse than the others, and is taken back.](media/flow.gif)

## What we measured

100 customers per second buy something. A release goes out. We count everyone who gets an error, waits too long or sees the wrong price in the next 3 minutes.

![A table of five ways to release and six bad releases. Only the canary that compares the new version with the old one keeps the damage small for every bad release and still lets a good release through while the bank is failing.](media/results.svg)

**Three things to take away:**

- **A health check does not mean the app works.** It says "I started". If checkout is broken, it still says "I started".
- **A test before the release only finds what is broken right now.** The bug that shows up after 45 seconds got past it every time and hurt about 13,278 customers.
- **Compare with the old version, not with a fixed limit.** A fixed limit let the wrong price through, because nothing failed. It also stopped a good release because the bank had a bad day.

## Which one should you use?

| If you have | Use |
|---|---|
| Kubernetes and nothing else yet | Rolling with a health check. It is a few lines, and it stops a version that cannot start |
| A few good tests | Blue-green: test the new version on the side, then move everyone |
| Enough customers to compare, and numbers in Prometheus | A canary that compares |

"Enough customers" matters. With 5 checkouts a minute, the first 10% would tell you nothing for hours.

## How the comparing works

1. One of ten servers gets the new version, so about 10% of customers do too.
2. Every 5 seconds, Prometheus is asked two questions about the same 20 seconds: are more checkouts failing or slow on the new version than on the old one? Is the average order very different?
3. If an answer is bad, all customers go back to the old version. If not, 30% get it, then 60%, then everyone.

The first question needs care. With few customers, a healthy version can look worse by bad luck. So the difference has to be [more than three times what chance would explain](deploy/canary-that-compares.yaml).

Each method is one file that you can copy: [rolling](deploy/rolling.yaml), [rolling with a health check](deploy/rolling-with-check.yaml), [blue-green](deploy/blue-green.yaml), [canary with limits](deploy/canary-with-limits.yaml), [canary that compares](deploy/canary-that-compares.yaml).

## What it costs you

- **Time.** A good release takes about 95 seconds, not 5. In real life you would give it minutes or hours.
- **More to run:** Argo Rollouts, Prometheus, and numbers from your app that show whether customers get what they came for.
- **Some customers are still hurt.** Somebody has to be in the first 10%.
- **If the check breaks, every release stops.** That is safe, but annoying. [It happened to us](docs/plan.md#two-runs-that-do-not-count).
- It does not help with a bad database change. Both versions use the same database, and a switch back does not undo it.

## Try it

You need Docker, kind, kubectl and Node 22.18 or later.

```
bash scripts/cluster.sh up
node experiment/run.ts --releases wrong-price --ways canary-with-limits,canary-that-compares
bash scripts/cluster.sh down
```

This releases the wrong price twice and takes about 8 minutes. All releases with all methods take about 2.5 hours, so we run them [on GitHub](.github/workflows/ci.yml).

## Can you trust these numbers?

- We published [our predictions](docs/plan.md) before we wrote the code. Some were wrong, and [we say which](docs/plan.md#what-happened).
- Our first two runs were broken, and [we say how](docs/plan.md#two-runs-that-do-not-count).
- All 200 runs are [in the repo](results/full-2026-12-28). [The full report](results/full-2026-12-28/report.md)
- The bugs are made up, and so is the shop. A bug that hurts 1 customer in 1,000 would get past all five methods here.
- The count stops after 3 minutes. In real life, someone notices sooner or later, and the usual way keeps hurting people until then.
