import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { after, test } from "node:test";
import { bug, rightPrice } from "../app/bugs.ts";
import { checkout, judge } from "../load/checkout.ts";

const children: ChildProcess[] = [];
after(() => children.forEach((child) => child.kill("SIGKILL")));

function start(file: string, port: number, env: Record<string, string> = {}): ChildProcess {
  const child = spawn(process.execPath, [file], { env: { ...process.env, PORT: String(port), ...env }, stdio: "ignore" });
  children.push(child);
  return child;
}
async function up(url: string): Promise<void> {
  for (let tries = 0; ; tries++) {
    try {
      await fetch(url);
      return;
    } catch (error) {
      if (tries > 100) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
}

test("bugs do what the plan says", () => {
  assert.deepEqual(bug("good", 3, 100, 0), { fails: false, delayMs: 0, price: 3000 });
  assert.equal(bug("sometimes-fails", 1, 0, 0.049).fails, true);
  assert.equal(bug("sometimes-fails", 1, 0, 0.05).fails, false);
  assert.equal(bug("breaks-later", 1, 44, 0).fails, false);
  assert.equal(bug("breaks-later", 1, 45, 0).fails, true);
  assert.equal(bug("wrong-price", 4, 0, 0).price, 1000);
  assert.deepEqual(bug("good-on-a-bad-day", 2, 100, 0), bug("good", 2, 100, 0));
});

test("a checkout is hurt if it fails, is slow or shows the wrong price", () => {
  assert.equal(judge(200, rightPrice(2), 2, 10), undefined);
  assert.equal(judge(500, undefined, 2, 10), "failed");
  assert.equal(judge(200, rightPrice(2), 2, 301), "slow");
  assert.equal(judge(200, rightPrice(1), 2, 10), "wrong price");
});

test("shop, bank and customer together", async () => {
  start("app/bank.ts", 18090);
  const BANK_URL = "http://127.0.0.1:18090";
  const releases = ["good", "always-fails", "slow", "wrong-price"] as const;
  releases.forEach((RELEASE, i) => start("app/shop.ts", 18091 + i, { RELEASE, VERSION: "new", BANK_URL }));
  await up(`${BANK_URL}/`);
  await Promise.all(releases.map((_, i) => up(`http://127.0.0.1:${18091 + i}/ready`)));
  await checkout("127.0.0.1", 18091, 1); // the first one is slower
  const answers = await Promise.all(releases.map((_, i) => checkout("127.0.0.1", 18091 + i, 3)));
  assert.deepEqual(answers.map(({ problem }) => problem), [undefined, "failed", "slow", "wrong price"]);
  assert.ok(answers.every(({ version }) => version === "new"));

  await fetch(`${BANK_URL}/bad-day?share=1`, { method: "POST" });
  assert.equal((await checkout("127.0.0.1", 18091, 3)).problem, "failed");
  const page = await fetch("http://127.0.0.1:18091/metrics");
  assert.equal(page.headers.get("content-type"), "text/plain; version=0.0.4");
  const metrics = await page.text();
  assert.match(metrics, /shop_checkouts_total\{result="ok"\} 2\n/);
  assert.match(metrics, /shop_checkouts_total\{result="hurt"\} 1\n/);
  assert.match(metrics, /shop_orders_total 2\n/);
});

test("a release that never starts exits with an error and never answers", async () => {
  const child = start("app/shop.ts", 18099, { RELEASE: "never-starts" });
  const code = await new Promise((resolve) => child.on("exit", resolve));
  assert.equal(code, 1);
});

test("nobody listening means a failed checkout", async () => {
  assert.deepEqual(await checkout("127.0.0.1", 18098, 1), { version: undefined, problem: "failed" });
});
