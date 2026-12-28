import http from "node:http";
import { rightPrice, SLOW_MS } from "../app/bugs.ts";

export type Problem = "failed" | "slow" | "wrong price";
export interface Answer {
  version: string | undefined;
  problem: Problem | undefined;
}

export function judge(status: number, price: number | undefined, items: number, ms: number): Problem | undefined {
  if (status !== 200) return "failed";
  if (ms > SLOW_MS) return "slow";
  return price === rightPrice(items) ? undefined : "wrong price";
}

/** One customer, on a new connection, as a customer would see it. */
export function checkout(host: string, port: number, items: number): Promise<Answer> {
  const begin = performance.now();
  return new Promise((resolve) => {
    const lost = (): void => resolve({ version: undefined, problem: "failed" });
    const request = http.get({ host, port, path: `/checkout?items=${items}`, agent: false, timeout: 2000 }, (response) => {
      let body = "";
      response.setEncoding("utf8").on("data", (part: string) => (body += part));
      response.on("error", lost).on("end", () => {
        const status = response.statusCode ?? 0;
        const price = status === 200 ? (JSON.parse(body) as { price: number }).price : undefined;
        const version = response.headers["x-version"];
        resolve({ version: typeof version === "string" ? version : undefined, problem: judge(status, price, items, performance.now() - begin) });
      });
    });
    request.on("timeout", () => request.destroy()).on("error", lost);
  });
}
