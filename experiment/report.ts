import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RELEASES } from "../app/bugs.ts";
import { checkClaims, type Run } from "./claims.ts";
import { WAYS } from "./ways.ts";

/** Turns the results of many runs into tables: node experiment/report.ts results/full/*.json */
const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
export const spread = (values: readonly number[]): string =>
  values.length === 1 ? String(values[0]) : `${Math.round(mean(values))} (${Math.min(...values)} to ${Math.max(...values)})`;

export function report(runs: readonly Run[]): string {
  const cell = (way: string, release: string): string => {
    const mine = runs.filter((run) => run.way === way && run.release === release);
    if (mine.length === 0) return "not run";
    const done = mine.filter((run) => run.finishedAt !== null).length;
    const stopped = mine.filter((run) => run.stopped).length;
    return `${spread(mine.map((run) => run.hurt))}<br>finished ${done}, stopped ${stopped} of ${mine.length}`;
  };
  const head = `| Release | ${WAYS.join(" | ")} |\n${"|---".repeat(WAYS.length + 1)}|`;
  const good = WAYS.map((way) => runs.filter((run) => run.way === way && run.release === "good" && run.finishedAt !== null).map((run) => run.finishedAt!));
  return [
    `# Report of ${runs.length} runs\n\n## Claims\n\n| # | Claim | Holds | Every seed |\n|---|---|---|---|`,
    ...checkClaims(runs).map(({ text, holds, seeds }, i) => `| ${i + 1} | ${text} | ${holds === undefined ? "not run" : holds ? "yes" : "**no**"} | ${seeds.join("; ")} |`),
    `\n## Hurt checkouts in the first 3 minutes\n\nMean, with the lowest and highest seed. On the bad day the bank fails 20% of requests for everyone.\n\n${head}`,
    ...RELEASES.map((release) => `| ${release} | ${WAYS.map((way) => cell(way, release)).join(" | ")} |`),
    `\n## Seconds until everyone has a good release\n\n${head}`,
    `| good | ${good.map((times) => (times.length > 0 ? spread(times) : "not run")).join(" | ")} |`,
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(report(process.argv.slice(2).flatMap((file) => JSON.parse(readFileSync(file, "utf8")) as Run[])));
}
