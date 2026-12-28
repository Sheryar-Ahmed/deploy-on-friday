import { checkout } from "./checkout.ts";

/** The test before a blue-green switch: 20 checkouts, and all of them must be right. */
const [host = "shop-preview", port = "80"] = process.argv.slice(2);
for (let n = 0; n < 20; n++) {
  const begin = performance.now();
  const { problem } = await checkout(host, Number(port), 1 + (n % 5));
  if (problem) {
    console.log(`test checkout ${n + 1}: ${problem} after ${Math.round(performance.now() - begin)} ms`);
    process.exit(1);
  }
}
console.log("20 test checkouts are fine");
