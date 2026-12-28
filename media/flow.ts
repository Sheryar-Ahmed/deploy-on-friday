import sharp from "sharp";
import { createRng } from "../load/plan.ts";
import { COLOR, svg, text } from "./style.ts";

/**
 * The same broken release and the same customers, twice. Above, every server
 * gets it. Below, one server gets it first and is compared with the others.
 * The pace is chosen to fit into a few seconds. The measured numbers are in
 * results/.
 */
const WIDTH = 1000;
const HEIGHT = 580;
const FRAME_MS = 50;
const LOOP = 12_000;
const CUSTOMERS = 96;
const RELEASE = 1500;
const CAUGHT = 4300;

/** Times in ms. */
const TO_DOOR = 700;
const TO_SERVER = 500;
const AWAY = 700;

const NEW = "#f47230";
const PANEL = { x: 20, y: 20, width: 150, height: 476 };
const LANE = { x: 188, width: 792, height: 230, step: 246 };
const DOOR = { x: 372, width: 26 };
const SERVER = { x: 520, y: 62, size: 50, gapX: 12, gapY: 22, columns: 5 };
const SCORE = { x: 846, y: 50, width: 118, height: 164 };
const COPIES = Array.from({ length: 10 }, (_, i) => i);

type Way = "everyone" | "one-first";
interface Point { x: number; y: number }

/** Which copies run the new version at time `t`. */
function isNew(way: Way, copy: number, t: number): boolean {
  if (way === "everyone") return t >= RELEASE + 260 * copy;
  return copy === 0 && t >= RELEASE && t < CAUGHT;
}

interface Bag { start: number; copy: number; color: string }
const COLORS = ["#257de0", "#6a4ce2", "#0f8a7e"] as const;
/** The first half of the next loop is drawn too, so nothing pops up at the start. */
const bags: Bag[] = (() => {
  const rng = createRng(7);
  const one = Array.from({ length: CUSTOMERS }, (_, i) => ({
    start: ((i + 0.6 * (rng() - 0.5)) * LOOP) / CUSTOMERS,
    copy: Math.floor(rng() * COPIES.length),
    color: COLORS[i % COLORS.length]!,
  }));
  return [-1, 0].flatMap((n) => one.map((bag) => ({ ...bag, start: bag.start + n * LOOP })));
})();

const clamp = (n: number): number => Math.max(0, Math.min(1, n));
const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const smooth = (t: number): number => t * t * (3 - 2 * t);
const place = (top: number, copy: number): Point => ({
  x: SERVER.x + (copy % SERVER.columns) * (SERVER.size + SERVER.gapX) + SERVER.size / 2,
  y: top + SERVER.y + Math.floor(copy / SERVER.columns) * (SERVER.size + SERVER.gapY) + SERVER.size / 2,
});

const bag = (p: Point, color: string, look: { turn?: number; opacity?: number; sad?: boolean } = {}): string => {
  const { turn = 0, opacity = 1, sad = false } = look;
  const face = sad ? "M-4 7Q0 3 4 7" : "M-4 4Q0 8 4 4";
  return (
    `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${turn.toFixed(0)})" opacity="${opacity.toFixed(2)}">` +
    `<path d="M-5 -7V-10a5 5 0 0 1 10 0V-7" fill="none" stroke="${color}" stroke-width="2.4"/>` +
    `<path d="M-11 -7H11L13 12H-13z" fill="${color}" stroke="${COLOR.card}" stroke-width="1.8" stroke-linejoin="round"/>` +
    `<circle cx="-4" cy="-1" r="1.5" fill="${COLOR.card}"/><circle cx="4" cy="-1" r="1.5" fill="${COLOR.card}"/>` +
    `<path d="${face}" fill="none" stroke="${COLOR.card}" stroke-width="1.7" stroke-linecap="round"/></g>`
  );
};

const bug = (p: Point): string =>
  `<g transform="translate(${p.x} ${p.y})" stroke="${COLOR.card}" stroke-width="2" stroke-linecap="round"><path d="M-10 -6L-5 -3M-11 2H-5M-10 9L-5 6M10 -6L5 -3M11 2H5M10 9L5 6M-3 -9L-5 -13M3 -9L5 -13" fill="none"/><ellipse cy="2" rx="6" ry="9" fill="${COLOR.card}"/><path d="M0 -5V10" stroke="${NEW}" stroke-width="1.6"/></g>`;

function server(p: Point, isNewVersion: boolean): string {
  const half = SERVER.size / 2;
  const frame = `<rect x="${p.x - half}" y="${p.y - half}" width="${SERVER.size}" height="${SERVER.size}" rx="9"`;
  if (isNewVersion) return `${frame} fill="${NEW}"/>${bug(p)}`;
  const lines = [-13, 0, 13].map(
    (dy) => `<rect x="${p.x - 16}" y="${p.y + dy - 5}" width="32" height="9" rx="3" fill="${COLOR.empty}"/><circle cx="${p.x - 11}" cy="${p.y + dy - 0.5}" r="2.2" fill="${COLOR.green}"/>`,
  );
  return `${frame} fill="${COLOR.card}" stroke="${COLOR.line}" stroke-width="1.8"/>${lines.join("")}`;
}

function drawLane(way: Way, t: number, top: number): string[] {
  const middle = top + SERVER.y + SERVER.size + SERVER.gapY / 2;
  const from: Point = { x: LANE.x, y: middle };
  const door: Point = { x: DOOR.x, y: middle };
  const out: Point = { x: DOOR.x + DOOR.width, y: middle };
  const careful = way === "one-first";
  const caught = careful && t >= CAUGHT;
  const parts: string[] = [
    `<rect x="${LANE.x}" y="${top}" width="${LANE.width}" height="${LANE.height}" rx="14" fill="${COLOR.panel}"/>`,
    text(LANE.x + 18, top + 33, careful ? "One server first, compared with the rest" : "Every server gets the new version", { size: 19, weight: 700 }),
    `<line x1="${from.x}" x2="${door.x}" y1="${middle}" y2="${middle}" stroke="#c6d0dc" stroke-width="2"/>`,
    ...COPIES.map((copy) => {
      const p = place(top, copy);
      return `<line x1="${out.x}" y1="${out.y}" x2="${p.x}" y2="${p.y}" stroke="#d7dee7" stroke-width="1.5"/>`;
    }),
  ];

  const behind: string[] = [];
  const front: string[] = [];
  let hurt = 0;
  for (const { start, copy, color } of bags) {
    const arrive = start + TO_DOOR + TO_SERVER;
    // At the start of the loop, all servers run the old version again.
    const isHurt = arrive >= 0 && isNew(way, copy, arrive);
    if (isHurt && arrive <= t) hurt++;
    const age = t - start;
    const target = place(top, copy);
    if (age >= 0 && age < TO_DOOR) behind.push(bag(mix(from, door, age / TO_DOOR), color));
    else if (age >= TO_DOOR && age < TO_DOOR + TO_SERVER) behind.push(bag(mix(out, target, smooth((age - TO_DOOR) / TO_SERVER)), color));
    else if (age >= TO_DOOR + TO_SERVER && age < TO_DOOR + TO_SERVER + AWAY) {
      const s = (age - TO_DOOR - TO_SERVER) / AWAY;
      if (isHurt) front.push(bag({ x: target.x + 10 * s, y: target.y - 34 * s + 100 * s * s }, COLOR.red, { turn: 70 * s, opacity: 1 - s ** 3, sad: true }));
      else front.push(`<g transform="translate(${target.x} ${(target.y - 22 - 16 * s).toFixed(1)})" opacity="${(1 - s).toFixed(2)}"><circle r="8" fill="${COLOR.green}"/><path d="M-3.5 0L-1 3L4 -3" fill="none" stroke="${COLOR.card}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`);
    }
  }
  parts.push(...behind, ...COPIES.map((copy) => server(place(top, copy), isNew(way, copy, t))));
  parts.push(`<rect x="${DOOR.x}" y="${top + SERVER.y}" width="${DOOR.width}" height="${2 * SERVER.size + SERVER.gapY}" rx="8" fill="${COLOR.ink}"/>`);
  parts.push(`<g transform="translate(${DOOR.x + DOOR.width / 2 + 5} ${middle}) rotate(-90)">${text(0, 0, "load balancer", { size: 14, weight: 700, fill: COLOR.card, anchor: "middle" })}</g>`);

  if (careful) {
    // The check, drawn as a traffic light on the door.
    const waiting = t >= RELEASE && t < CAUGHT;
    const back = t >= CAUGHT + 3200;
    const words = back ? "Everyone is back on the old version" : caught ? "Worse than the others: stopped" : waiting ? "Is it worse than the others?" : "All servers run the old version";
    const color = caught && !back ? COLOR.red : waiting ? "#d99a00" : COLOR.green;
    parts.push(`<circle cx="${SERVER.x + 8}" cy="${top + 208}" r="7" fill="${color}"/>`, text(SERVER.x + 22, top + 213, words, { size: 15, weight: 700, fill: waiting ? COLOR.ink : color }));
  } else {
    const updated = COPIES.filter((copy) => isNew(way, copy, t)).length;
    parts.push(text(SERVER.x, top + 213, updated === 0 ? "All servers run the old version" : `${updated} of 10 run the new version`, { size: 15, weight: 700, fill: updated === 0 ? COLOR.green : COLOR.ink }));
  }
  parts.push(...front);

  const ink = hurt > 0 ? COLOR.red : COLOR.green;
  const x = SCORE.x + SCORE.width / 2;
  parts.push(
    `<rect x="${SCORE.x}" y="${top + SCORE.y}" width="${SCORE.width}" height="${SCORE.height}" rx="10" fill="${COLOR.card}" stroke="${COLOR.line}" stroke-width="1.5"/>`,
    text(x, top + SCORE.y + 34, "Customers", { size: 16, weight: 700, anchor: "middle" }),
    text(x, top + SCORE.y + 102, String(hurt), { size: 52, weight: 700, fill: ink, anchor: "middle" }),
    text(x, top + SCORE.y + 138, "hurt", { size: 18, weight: 700, fill: ink, anchor: "middle" }),
  );
  return parts;
}

function calendar(t: number): string[] {
  const x = PANEL.x + PANEL.width / 2;
  const released = t >= RELEASE;
  const hand = (degrees: number, length: number, width: number): string => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return `<line x1="${x}" y1="346" x2="${(x + length * Math.cos(angle)).toFixed(1)}" y2="${(346 + length * Math.sin(angle)).toFixed(1)}" stroke="${COLOR.card}" stroke-width="${width}" stroke-linecap="round"/>`;
  };
  return [
    `<rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.width}" height="${PANEL.height}" rx="10" fill="${COLOR.ink}"/>`,
    `<rect x="${x - 50}" y="96" width="100" height="104" rx="12" fill="${COLOR.card}"/><path d="M${x - 50} 128V108a12 12 0 0 1 12 -12H${x + 38}a12 12 0 0 1 12 12V128z" fill="${COLOR.red}"/>`,
    `<path d="M${x - 24} 88V104M${x + 24} 88V104" stroke="${COLOR.card}" stroke-width="6" stroke-linecap="round"/>`,
    text(x, 176, "FRI", { size: 36, weight: 700, anchor: "middle" }),
    `<circle cx="${x}" cy="346" r="46" fill="none" stroke="${COLOR.card}" stroke-width="3.5"/>`,
    // The long hand goes round once per loop, so the clock never jumps.
    hand(150, 24, 5), hand((360 * t) / LOOP, 35, 3.5),
    `<circle cx="${x}" cy="346" r="4" fill="${COLOR.card}"/>`,
    text(x, 258, "Release", { size: 19, weight: 700, fill: COLOR.card, anchor: "middle" }),
    text(x, 281, released ? "is out" : "coming up", { size: 17, weight: 700, fill: released ? NEW : "#9a9a9a", anchor: "middle" }),
  ];
}

export function drawFrame(t: number): string {
  return svg(WIDTH, HEIGHT, "The same broken release, twice. On every server it hurts almost everyone. On one server first, it is stopped early.", [
    ...drawLane("everyone", t, 20),
    ...drawLane("one-first", t, 20 + LANE.step),
    ...calendar(t),
    text(20, 548, "Same bug, same customers. Only one release stops itself.", { size: 25, weight: 700 }),
  ]);
}

export async function renderFlow(file: string): Promise<string> {
  const count = LOOP / FRAME_MS;
  const images = await Promise.all(
    Array.from({ length: count }, (_, i) =>
      sharp(Buffer.from(drawFrame(i * FRAME_MS))).flatten({ background: COLOR.card }).png().toBuffer(),
    ),
  );
  await sharp(images, { join: { animated: true } })
    // One delay per frame: a single number is applied to the first frame only.
    .gif({ delay: images.map(() => FRAME_MS), loop: 0, colours: 96, dither: 0, effort: 7 })
    .toFile(file);
  return `${count} frames, ${LOOP / 1000} s`;
}
