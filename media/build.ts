import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Run } from "../experiment/claims.ts";
import { renderFlow } from "./flow.ts";
import { renderGrid } from "./grid.ts";

/** Rebuilds the pictures in the README: npm run build */
const RESULTS = new URL("../results/full-2026-12-28/", import.meta.url);
const here = (name: string): URL => new URL(name, import.meta.url);

const files = readdirSync(RESULTS).filter((name) => name.endsWith(".json"));
const runs = files.flatMap((name) => JSON.parse(readFileSync(new URL(name, RESULTS), "utf8")) as Run[]);
const seeds = new Set(runs.map((run) => run.seed)).size;

writeFileSync(here("results.svg"), renderGrid(runs, `Average of ${seeds} runs. Same customers for everyone, and nobody steps in.`));
console.log(await renderFlow(fileURLToPath(here("flow.gif"))));
