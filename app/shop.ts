import http from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { bug, RELEASES, SLOW_MS, type Release } from "./bugs.ts";

/** The shop: GET /checkout?items=3, /ready and /metrics. */
const release = RELEASES.find((name) => name === process.env["RELEASE"]) ?? fail("unknown RELEASE");
const version = process.env["VERSION"] ?? "old";
const bank = process.env["BANK_URL"] ?? "http://bank";
const port = Number(process.env["PORT"] ?? 8080);

function fail(message: string): never {
  throw new Error(message);
}

if (release === "never-starts") {
  await sleep(1000);
  fail("a setting is missing");
}

const started = Date.now();
const toBank = new http.Agent({ keepAlive: true });
const count = { ok: 0, hurt: 0, orders: 0, soldCents: 0 };

const pay = (): Promise<boolean> =>
  new Promise((resolve) => {
    const request = http.get(`${bank}/pay`, { agent: toBank, timeout: 1000 }, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on("timeout", () => request.destroy()).on("error", () => resolve(false));
  });

async function checkout(items: number): Promise<number | undefined> {
  const { fails, delayMs, price } = bug(release as Release, items, (Date.now() - started) / 1000, Math.random());
  if (delayMs > 0) await sleep(delayMs);
  return !fails && (await pay()) ? price : undefined;
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://shop");
  response.setHeader("x-version", version);
  if (url.pathname === "/ready") return void response.end("ready");
  if (url.pathname === "/metrics") {
    // Prometheus 3 ignores a page that does not say what it is.
    response.setHeader("content-type", "text/plain; version=0.0.4");
    return void response.end(
      [
        "# TYPE shop_checkouts_total counter",
        `shop_checkouts_total{result="ok"} ${count.ok}`,
        `shop_checkouts_total{result="hurt"} ${count.hurt}`,
        "# TYPE shop_orders_total counter",
        `shop_orders_total ${count.orders}`,
        "# TYPE shop_sold_cents_total counter",
        `shop_sold_cents_total ${count.soldCents}`,
        "",
      ].join("\n"),
    );
  }
  if (url.pathname !== "/checkout") return void response.writeHead(404).end();

  const begin = performance.now();
  const price = await checkout(Number(url.searchParams.get("items")));
  // The shop only knows about errors and slowness. It cannot know that a price is wrong.
  count[price === undefined || performance.now() - begin > SLOW_MS ? "hurt" : "ok"]++;
  if (price === undefined) return void response.writeHead(500).end();
  count.orders++;
  count.soldCents += price;
  response.end(JSON.stringify({ price }));
});
server.listen(port);

// Kubernetes keeps sending customers for a moment after it asks us to stop.
process.on("SIGTERM", async () => {
  await sleep(3000);
  server.close(() => process.exit(0));
  server.closeIdleConnections();
});
