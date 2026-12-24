// What stands in front of the test server for the phone (run.sh): the tool as it is, and the site's sign-in, which isn't
// part of it: any email is the test leader's, and the code comes with the answer. /in is a merchant who's signed in on
// the site already, and has come from there. What the phone asks for is written down.
//   npx esbuild scripts/ios/proxy.mjs --bundle --platform=node --format=esm | node --input-type=module - 8790 8793 LOG
import { appendFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { SESSION } from "../../tests/accounts.ts";

const [port, to, log] = process.argv.slice(2);
const said = (what) => appendFileSync(log, `${new Date().toISOString().slice(11, 19)} ${what}\n`);

createServer((q, s) => {
  const answer = (body) => s.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
  if (q.url === "/api/auth/code") return q.resume().on("end", () => answer({ sent: true, dev: "424242" }));
  if (q.url === "/in") return s.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(`<!doctype html><script>localStorage.setItem("changle.session", "${SESSION.leader}"); location.replace("/tuan/my");</script>`);
  if (q.url === "/api/auth/verify") return q.resume().on("end", () => answer({ token: SESSION.leader }));
  if (q.method === "POST" && /\/push$/.test(q.url)) said(`asked to be told: ${q.url}`);
  const on = request({ host: "127.0.0.1", port: Number(to), path: q.url, method: q.method, headers: q.headers }, (r) => {
    if (/^\/tuan\/(my)?$/.test(q.url) || /webmanifest/.test(q.url)) said(`${r.statusCode} ${q.url}`);
    s.writeHead(r.statusCode, r.headers);
    r.pipe(s);
  });
  on.on("error", (e) => s.writeHead(502).end(String(e)));
  q.pipe(on);
}).listen(Number(port), "127.0.0.1");
