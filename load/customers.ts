import { lookup } from "node:dns/promises";
import http from "node:http";
import { checkout } from "./checkout.ts";
import { countAll, type Done } from "./count.ts";
import { planCustomers } from "./plan.ts";

/** Sends all customers and prints one line of JSON with what happened to them. */
const env = (name: string): number => {
  const value = Number(process.env[name]);
  if (!Number.isFinite(value)) throw new Error(`${name} is missing`);
  return value;
};
/** When the release starts, in ms since 1970. */
const start = env("START");
const seconds = env("SECONDS");
const warmUp = env("WARM_UP");
const badShare = env("BAD_SHARE");

const setBank = (share: number): Promise<void> =>
  new Promise((resolve, reject) => {
    http.request(`http://bank/bad-day?share=${share}`, { method: "POST" }, (r) => r.resume().on("end", resolve)).on("error", reject).end();
  });

// Looked up once: a real customer's computer does not ask our cluster for the address.
const { address } = await lookup("shop");
const customers = planCustomers(env("SEED"), -warmUp, seconds, env("PER_SECOND"));
if (Date.now() > start - warmUp * 1000) throw new Error("the customers started too late");

if (badShare > 0) setTimeout(() => void setBank(badShare), start - Date.now());
const done = await Promise.all(
  customers.map(
    ({ at, items }) =>
      new Promise<Done>((resolve) => {
        const due = start + at * 1000;
        setTimeout(async () => {
          const late = (Date.now() - due) / 1000;
          resolve({ at, late, ...(await checkout(address, 80, items)) });
        }, due - Date.now());
      }),
  ),
);
console.log(JSON.stringify(countAll(done, seconds)));
