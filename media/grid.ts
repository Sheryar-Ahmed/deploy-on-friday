import type { Run } from "../experiment/claims.ts";
import { WAYS } from "../experiment/ways.ts";
import { COLOR, svg, text } from "./style.ts";

const NAMES: Record<(typeof WAYS)[number], readonly [string, string]> = {
  rolling: ["Rolling,", "no health check"],
  "rolling-with-check": ["Rolling, with", "a health check"],
  "blue-green": ["Test first, then", "move everyone"],
  "canary-with-limits": ["10% first,", "with fixed limits"],
  "canary-that-compares": ["10% first,", "compare with old"],
};
const RELEASES = [
  ["never-starts", "Never starts"],
  ["always-fails", "Every checkout fails"],
  ["slow", "Every checkout is slow"],
  ["sometimes-fails", "5% of checkouts fail"],
  ["breaks-later", "Breaks after 45 seconds"],
  ["wrong-price", "Wrong price, no errors"],
] as const;

const LEFT = 250;
const TOP = 134;
const CELL = { width: 146, height: 52, gap: 6 };
const WIDTH = LEFT + WAYS.length * CELL.width + 20;
const EXTRA = TOP + RELEASES.length * CELL.height + 48;
const HEIGHT = EXTRA + 2 * CELL.height + 54;

const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
/** Almost nobody, under 5%, and more. */
function look(hurt: number, all: number): { fill: string; ink: string } {
  if (hurt / all < 0.001) return { fill: "#e3f1e4", ink: COLOR.green };
  if (hurt / all < 0.05) return { fill: "#fdeccf", ink: "#8a5200" };
  return { fill: "#f6c6c6", ink: "#971c20" };
}
const number = (value: number): string => (value > 0 && value < 1 ? "under 1" : Math.round(value).toLocaleString("en-US"));

export function renderGrid(runs: readonly Run[], note: string): string {
  const of = (way: string, release: string): Run[] => {
    const mine = runs.filter((run) => run.way === way && run.release === release);
    if (mine.length === 0 || mine.some((run) => !run.valid)) throw new Error(`no good runs for ${way}, ${release}`);
    return mine;
  };
  const cell = (column: number, y: number, words: string, colors: { fill: string; ink: string }): string[] => {
    const x = LEFT + column * CELL.width;
    const width = CELL.width - CELL.gap;
    return [
      `<rect x="${x}" y="${y}" width="${width}" height="${CELL.height - CELL.gap}" rx="8" fill="${colors.fill}"/>`,
      text(x + width / 2, y + 29, words, { size: words.length > 14 ? 14 : 17, weight: 700, fill: colors.ink, anchor: "middle" }),
    ];
  };
  const out = [text(20, 42, "Customers hurt in the first 3 minutes, out of about 18,000", { size: 23, weight: 700 })];
  WAYS.forEach((way, column) => {
    const x = LEFT + column * CELL.width + (CELL.width - CELL.gap) / 2;
    out.push(...NAMES[way].map((line, i) => text(x, 88 + 21 * i, line, { size: 15, weight: 700, anchor: "middle" })));
  });
  RELEASES.forEach(([release, name], row) => {
    const y = TOP + row * CELL.height;
    out.push(text(20, y + 29, name, { size: 17 }));
    WAYS.forEach((way, column) => {
      const mine = of(way, release);
      const hurt = mean(mine.map((run) => run.hurt));
      out.push(...cell(column, y, number(hurt), look(hurt, mean(mine.map((run) => run.checkouts)))));
    });
  });
  out.push(text(20, EXTRA - 14, "And does a good release get through?", { size: 18, weight: 700 }));
  const good = [["good", "On a normal day"], ["good-on-a-bad-day", "While the bank is failing"]] as const;
  good.forEach(([release, name], row) => {
    const y = EXTRA + row * CELL.height;
    out.push(text(20, y + 29, name, { size: 17 }));
    WAYS.forEach((way, column) => {
      const mine = of(way, release);
      const through = mine.filter((run) => run.finishedAt !== null).length;
      const words = through === mine.length ? "yes" : through === 0 ? "stopped" : `${through} of ${mine.length} times`;
      out.push(...cell(column, y, words, through === mine.length ? { fill: "#e3f1e4", ink: COLOR.green } : { fill: "#fdeccf", ink: "#8a5200" }));
    });
  });
  out.push(text(20, HEIGHT - 18, note, { size: 14, fill: COLOR.muted }));
  return svg(WIDTH, HEIGHT, "Customers hurt by six bad releases with five ways to release", out);
}
