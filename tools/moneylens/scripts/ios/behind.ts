// The real app for a real finger on an iPhone (plays/app.mjs): its own server on this machine, with the stand-in for
// changle.ca's accounts that the tests have (tests/accounts), and before it a door that speaks for the phone. A page on plain
// http://127.0.0.1 is given none of this app's cookies, which are for HTTPS alone: the door keeps them, and says where the
// page comes from as a browser says it on the real address. Invented money only (SEC-12), and never published.
//
// With `away` after the port it is as it is out there: signing in leads over another address, as over changle.ca (here a page
// that is one large button), and who is signed in hangs on a cookie, so Safari may be and the app by its icon not.
//
// (Not beside the walk on the same machine: one `wrangler dev` finds the other's workers, which go by the same names.)
//
//   npm run build && npx tsx scripts/ios/behind.ts 8861
//   BEHIND=http://127.0.0.1:8861 ... node ../../site/scripts/ios_touch.mjs app      (README, "On an iPhone")
import { createServer, type IncomingHttpHeaders, request } from "node:http";
import { MAIN, ORIGIN, start } from "../../tests/platform/run";

const PORT = Number(process.argv[2] ?? 8861), ACCOUNT = "utestaaaa1";
const server = await start(PORT + 1, { GATE: "list", ALLOWED_ACCOUNTS: ACCOUNT, CONSENT: "required" });

const away = process.argv.includes("away"), jars = new Map<string, Map<string, string>>();
type Answer = { status: number; headers: IncomingHttpHeaders; body: Buffer };
const ask = (jar: Map<string, string>, site: string, path: string, method: string, headers: IncomingHttpHeaders, body?: Buffer): Promise<Answer> => new Promise((done, failed) => {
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
    const { host = "", cookie = "", referer: _referer, "accept-encoding": _packed, origin, connection: _connection, ...rest } = from.headers;
    const known = away ? /(?:^|; )door=(\w+)/.exec(cookie)?.[1] : "everyone", key = known && (!away || jars.has(known)) ? known : Math.random().toString(36).slice(2);
    const jar = jars.get(key) ?? jars.set(key, new Map()).get(key)!, url = from.url ?? "/", home = `http://127.0.0.1:${host.split(":")[1]}`;
    const signIn = async (at: string): Promise<Answer> => {
      await fetch(`${server.base}/test/who`, { method: "POST", body: JSON.stringify({ id: ACCOUNT, master: false }) });
      return ask(jar, MAIN, at, "GET", {});
    };
    let answer: Answer;
    if (url.startsWith("/__away/")) {
      const back = (await signIn(url.slice("/__away".length))).headers.location?.replace(ORIGIN, home);
      answer = { status: 200, headers: { "content-type": "text/html; charset=utf-8" }, body: Buffer.from(`<!doctype html><meta name="viewport" content="width=device-width"><title>changle.ca</title><a href="${back}" style="position:fixed;inset:0;display:grid;place-items:center;font:600 24px system-ui">signed in here: back to the app</a>`) };
    } else {
      answer = await ask(jar, ORIGIN, url, from.method ?? "GET", { ...rest, ...(origin ? { origin: ORIGIN } : {}) }, parts.length ? Buffer.concat(parts) : undefined);
      // (on to changle.ca to sign in, and straight back with its code: the phone only sees that it comes back)
      const on = answer.headers.location;
      if (on?.startsWith(MAIN)) answer = away ? { ...answer, headers: { location: `${home.replace("127.0.0.1", "localhost")}/__away${on.slice(MAIN.length)}` } } : await signIn(on.slice(MAIN.length));
    }
    console.log(from.method, url.replace(/[?#].*/, ""), answer.status, answer.status > 399 ? answer.body.toString("utf8", 0, 80) : "");
    const { location } = answer.headers;
    to.writeHead(answer.status, { "content-type": answer.headers["content-type"] ?? "text/plain", "cache-control": "no-store", ...(known === key ? {} : { "set-cookie": `door=${key}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000` }), ...(location ? { location: location.replace(ORIGIN, "") } : {}) });
    to.end(answer.body);
  })().catch((error) => to.writeHead(502).end(String(error))));
}).listen(PORT, "127.0.0.1", () => console.log(`the app's server is behind http://127.0.0.1:${PORT}`));
for (const end of ["SIGTERM", "SIGINT"] as const) process.on(end, () => void server.stop().finally(() => process.exit(0)));
