import http from "node:http";

/** The bank: GET /pay. POST /bad-day?share=0.2 makes it fail that share of requests. */
let badShare = 0;

http
  .createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://bank");
    if (url.pathname === "/bad-day" && request.method === "POST") badShare = Number(url.searchParams.get("share"));
    else if (url.pathname === "/pay" && Math.random() < badShare) response.statusCode = 503;
    response.end();
  })
  .listen(Number(process.env["PORT"] ?? 8080));

process.on("SIGTERM", () => process.exit(0));
