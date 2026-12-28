import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { RELEASES, type Release } from "../app/bugs.ts";
import type { Counted } from "../load/count.ts";
import type { Run } from "./claims.ts";
import { usesArgo, WAYS, type Way } from "./ways.ts";

/**
 * Releases every bad version with every method and counts the hurt customers.
 *
 *   node experiment/run.ts --releases slow,good --ways rolling --seed 1 --output results/slow.json
 */
const SECONDS = 180;
const WARM_UP = 10;
const PER_SECOND = 100;
const MAX_LATE_SHARE = 0.01;

function kubectl(args: readonly string[], input?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile("kubectl", args, { maxBuffer: 2 ** 26 }, (error, stdout) => (error ? reject(error) : resolve(stdout)));
    child.stdin?.end(input);
  });
}

function fill(file: string, values: Record<string, string | number>): string {
  const text = readFileSync(new URL(`../deploy/${file}.yaml`, import.meta.url), "utf8");
  return text.replace(/\$([A-Z_]+)/g, (_, name: string) => String(values[name] ?? fail(`no value for ${name}`)));
}

function fail(message: string): never {
  throw new Error(message);
}

/** Removes the shop of the last run and starts 10 copies of the old version. */
async function startOver(way: Way): Promise<void> {
  await kubectl(["delete", "deployment/shop", "rollout/shop", "job/customers", "--ignore-not-found", "--wait"]);
  await kubectl(["delete", "analysisruns,analysistemplates", "--all", "--wait"]);
  await kubectl(["delete", "service/shop", "service/shop-preview", "--ignore-not-found", "--wait"]);
  while ((await kubectl(["get", "pods", "-l", "app=shop", "-o", "name"])).trim()) await sleep(500);
  await kubectl(["rollout", "restart", "deployment/bank"]);
  await kubectl(["rollout", "status", "deployment/bank", "--timeout=60s"]);
  await kubectl(["apply", "-f", "-"], fill("base", {}));
  await kubectl(["apply", "-f", "-"], fill(way, { RELEASE: "good", VERSION: "old" }));
  if (usesArgo(way)) {
    await kubectl(["wait", "rollout/shop", "--for=jsonpath={.status.phase}=Healthy", "--timeout=120s"]);
    await prometheusSeesTheShop();
  } else await kubectl(["rollout", "status", "deployment/shop", "--timeout=120s"]);
}

async function prometheusSeesTheShop(): Promise<void> {
  // Only copies of this run count, so old numbers cannot hide a problem.
  const pods = (await kubectl(["get", "pods", "-l", "app=shop", "-o", "jsonpath={.items[*].metadata.name}"])).split(" ");
  const query = encodeURIComponent(`count(shop_orders_total{pod=~"${pods.join("|")}"})`);
  const path = `/api/v1/namespaces/default/services/prometheus:9090/proxy/api/v1/query?query=${query}`;
  let answer = "";
  for (let tries = 0; tries < 60; tries++) {
    answer = await kubectl(["get", "--raw", path]);
    const { data } = JSON.parse(answer) as { data: { result: { value: [number, string] }[] } };
    if (data.result[0]?.value[1] === "10") return;
    await sleep(1000);
  }
  throw new Error(`Prometheus does not see all 10 copies of the shop: ${answer}`);
}

async function measure(way: Way, release: Release, seed: number): Promise<Run> {
  await startOver(way);
  // Time for the customers' pod to start, and for the old version to be warm.
  const start = Date.now() + 25_000;
  const values = { START: start, SECONDS, WARM_UP, PER_SECOND, SEED: seed, BAD_SHARE: release === "good-on-a-bad-day" ? 0.2 : 0 };
  await kubectl(["apply", "-f", "-"], fill("customers", values));
  await sleep(start - Date.now());
  await kubectl(["apply", "-f", "-"], fill(way, { RELEASE: release, VERSION: "new" }));
  await kubectl(["wait", "job/customers", "--for=condition=Complete", `--timeout=${SECONDS + 60}s`]);
  const counted = JSON.parse((await kubectl(["logs", "job/customers"])).trim().split("\n").at(-1)!) as Counted;
  if (counted.hurtBefore > 0) console.log(`${counted.hurtBefore} customers were hurt before the release started`);
  const reason = usesArgo(way) ? await whyItStopped() : "";
  // A check that could not be done also stops a release. That says nothing about the method.
  const checked = !/assessed (Error|Inconclusive)/.test(reason);
  const valid = counted.lateShare < MAX_LATE_SHARE && counted.hurtBefore === 0 && checked;
  return { way, release, seed, valid, reason, ...counted };
}

async function whyItStopped(): Promise<string> {
  const message = await kubectl(["get", "rollout/shop", "-o", "jsonpath={.status.message}"]);
  const measured = await kubectl(["get", "analysisruns", "-o", "jsonpath={range .items[*].status.metricResults[*]}{.name}: {.phase} {.message} {.measurements[*].value}; {end}"]);
  const jobs = (await kubectl(["get", "jobs", "-o", "name"])).split("\n").filter((name) => name && name !== "job.batch/customers");
  const tests = await Promise.all(jobs.map((job) => kubectl(["logs", job]).catch(() => "no log")));
  return [message, measured, ...tests].map((part) => part.trim()).filter(Boolean).join(" # ");
}

function choose<T extends string>(all: readonly T[], wanted: string | undefined): readonly T[] {
  if (!wanted) return all;
  return wanted.split(/[, ]+/).map((name) => all.find((known) => known === name) ?? fail(`unknown: ${name}`));
}

const { values: options } = parseArgs({
  options: { releases: { type: "string" }, ways: { type: "string" }, seed: { type: "string", default: "1" }, output: { type: "string" } },
});
const runs: Run[] = [];
console.log("| Release | Method | Seed | Hurt | Finished after | Stopped | Late | |\n|---|---|---|---|---|---|---|---|");
for (const release of choose(RELEASES, options.releases)) {
  for (const way of choose(WAYS, options.ways)) {
    const run = await measure(way, release, Number(options.seed));
    runs.push(run);
    const finished = run.finishedAt === null ? "no" : `${run.finishedAt} s`;
    console.log(
      `| ${release} | ${way} | ${run.seed} | ${run.hurt} of ${run.checkouts} | ${finished} | ${run.stopped ? "yes" : "no"} ` +
        `| ${(100 * run.lateShare).toFixed(1)}%${run.valid ? "" : " **THROWN AWAY**"} | ${run.reason.replaceAll("|", "/").replaceAll("\n", " ").slice(0, 700)} |`,
    );
    if (options.output) writeFileSync(options.output, `${JSON.stringify(runs)}\n`);
  }
}
if (runs.some((run) => !run.valid)) {
  console.error("At least one run does not count.");
  process.exit(1);
}
