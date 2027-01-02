// The real app for a real finger on an iPhone (plays/app.mjs): its own server on this machine, with the stand-in for
// changle.ca's accounts that the tests have (tests/accounts), and before it a door that speaks for the phone. A page on plain
// http://127.0.0.1 is given none of this app's cookies, which are for HTTPS alone: the door keeps them, and says where the
// page comes from as a browser says it on the real address. Invented money only (SEC-12), and never published.
//
//   npm run build && npx tsx scripts/ios/behind.ts 8861
//   BEHIND=http://127.0.0.1:8861 ... node ../../site/scripts/ios_touch.mjs app      (README, "On an iPhone")
import { createServer, type IncomingHttpHeaders, request } from "node:http";
import { MAIN, ORIGIN, start } from "../../tests/platform/run";

const PORT = Number(process.argv[2] ?? 8861), ACCOUNT = "utestaaaa1";
const server = await start(PORT + 1, { GATE: "list", ALLOWED_ACCOUNTS: ACCOUNT, CONSENT: "required" });

const jar = new Map<string, string>();
type Answer = { status: number; headers: IncomingHttpHeaders; body: Buffer };
const ask = (site: string, path: string, method: string, headers: IncomingHttpHeaders, body?: Buffer): Promise<Answer> => new Promise((done, failed) => {
  const there = request({ host: "127.0.0.1", port: PORT + 1, path, method, headers: { ...headers, host: new URL(site).host, ...(jar.size ? { cookie: [...jar].map((one) => one.join("=")).join("; ") } : {}) } }, (answer) => {
    const parts: Buffer[] = [];
    answer.on("data", (part: Buffer) => parts.push(part));
    answer.on("end", () => {
      for (const said of answer.headers["set-cookie"] ?? []) {
        const [, name, value] = /^([^=]+)=([^;]*)/.exec(said) ?? [];
        if (name) /max-age=0\b/i.test(said) || !value ? jar.delete(name) : jar.set(name, value);
      }
      done({ status: answer.statusCode ?? 502, headers: answer.headers, body: Buffer.concat(parts) });
    });
  });
  there.on("error", failed);
  there.end(body);
});

createServer((from, to) => {
  const parts: Buffer[] = [];
  from.on("data", (part: Buffer) => parts.push(part));
  from.on("end", () => void (async () => {
    const { host: _host, cookie: _cookie, referer: _referer, "accept-encoding": _packed, origin, connection: _connection, ...rest } = from.headers;
    let answer = await ask(ORIGIN, from.url ?? "/", from.method ?? "GET", { ...rest, ...(origin ? { origin: ORIGIN } : {}) }, parts.length ? Buffer.concat(parts) : undefined);
    // (on to changle.ca to sign in, and straight back with its code: the phone only sees that it comes back)
    if (answer.headers.location?.startsWith(MAIN)) {
      await fetch(`${server.base}/test/who`, { method: "POST", body: JSON.stringify({ id: ACCOUNT, master: false }) });
      answer = await ask(MAIN, answer.headers.location.slice(MAIN.length), "GET", {});
    }
    console.log(from.method, from.url?.replace(/[?#].*/, ""), answer.status, answer.status > 399 ? answer.body.toString("utf8", 0, 80) : "");
    const { location } = answer.headers;
    to.writeHead(answer.status, { "content-type": answer.headers["content-type"] ?? "text/plain", "cache-control": "no-store", ...(location ? { location: location.replace(ORIGIN, "") } : {}) });
    to.end(answer.body);
  })().catch((error) => to.writeHead(502).end(String(error))));
}).listen(PORT, "127.0.0.1", () => console.log(`the app's server is behind http://127.0.0.1:${PORT}`));
for (const end of ["SIGTERM", "SIGINT"] as const) process.on(end, () => void server.stop().finally(() => process.exit(0)));
