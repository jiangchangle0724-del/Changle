// The big screen for the finger's phone (run.sh), and the table they both sit at, on Node by itself: the rooms server's
// own Room (worker/index.ts) with a stand-in for what Cloudflare gives it, and a TV that says what the DJ booth's page
// says and draws nothing. Writes the table's code into a file, and stays until it's stopped.
// (wrangler, and a Chrome for the TV, left nothing of a hosted Mac's three cores and 7 GB for the phone: on Dec 24 it
// waited a quarter of an hour for its first answer.)
//   in site/:  npx esbuild scripts/ios_dj/tv.mjs --bundle --platform=node --alias:cloudflare:workers=./tests/support/cloudflare-workers.mjs --outfile=TV.cjs
//              node TV.cjs PORT FILE
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { LINE_ASK, LINE_OK } from "../../src/shared/protocol";
import { Room } from "../../worker/index";

const [port, file] = process.argv.slice(2);
const CODE = "DJ27";

/* what the Workers runtime would give the table */
globalThis.WebSocketRequestResponsePair = class {};
/** a phone's line, or the TV's, as the table knows it */
const held = (line) => {
  let note = null;
  return { send: (d) => line.send(d), close: (code, why) => line.close(code, why), serializeAttachment: (a) => void (note = structuredClone(a)), deserializeAttachment: () => structuredClone(note) };
};
const lines = [];
const kept = new Map();
let bell;
const ctx = {
  storage: {
    get: async (k) => structuredClone(kept.get(k)),
    put: async (k, v) => void kept.set(k, structuredClone(v)),
    deleteAll: async () => kept.clear(),
    setAlarm: async (at) => {
      clearTimeout(bell);
      bell = setTimeout(() => next(() => room.alarm()), Math.max(0, at - Date.now()));
    },
  },
  getWebSockets: () => [...lines],
  setWebSocketAutoResponse: () => {},
  waitUntil: () => {},
};
// (the accounts' server: nobody here has one)
// (no `then`: a hub given back by an async function would be waited for, for ever)
const hub = new Proxy({}, { get: (_, what) => (what === "then" ? undefined : async () => (what === "admit" ? { who: null } : {})) });
const room = new Room(ctx, { HUB: { idFromName: () => "hub", get: () => hub } });

/** one thing at a time, as a Durable Object takes them */
let last = Promise.resolve();
const next = (what) => (last = last.then(what).catch((e) => console.error(e)));
const heard = (line, said) => (said === LINE_ASK ? line.send(LINE_OK) : void next(() => room.webSocketMessage(line, said)));
const gone = (line, code) => {
  if (!lines.includes(line)) return;
  lines.splice(lines.indexOf(line), 1);
  void next(() => room.webSocketClose(line, code));
};

const server = createServer((q, s) => {
  const { pathname } = new URL(q.url, "http://127.0.0.1");
  const say = (what, status = 200) => s.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(what));
  if (pathname === "/" || pathname === "/api/time") return void say({ now: Date.now() });
  const [, at, code, what] = pathname.split("/");
  if (at === "room" && code === CODE && (what === "info" || what === "data")) return void next(async () => say(await (await room.fetch(new Request(`http://rooms/room/${CODE}/${what}?code=${CODE}`))).json()));
  say({ error: "not here" }, 404);
});
const door = new WebSocketServer({ noServer: true });
server.on("upgrade", (q, socket, first) => {
  if (!q.url.startsWith(`/room/${CODE}/ws`)) return void socket.destroy();
  door.handleUpgrade(q, socket, first, (ws) => {
    ws.binaryType = "arraybuffer";
    const line = held(ws);
    line.serializeAttachment({ pid: "" });
    lines.push(line);
    ws.on("message", (d, binary) => heard(line, binary ? d : Buffer.from(d).toString()));
    ws.on("close", (code) => gone(line, code));
    ws.on("error", () => gone(line, 1011));
  });
});

/* the big screen (src/party/dj/TvDj.tsx): opens the booth, starts the party, says every ten seconds where its bars
   fall, and how long a song is once it's on */
const BPM = 125;
const BAR = (4 * 60_000) / BPM;
let began = 0;
let song = "";
let sit = null;
const tv = held({
  send(d) {
    const table = typeof d === "string" ? JSON.parse(d).room : null;
    if (table?.seats?.length && sit) {
      setTimeout(sit, 3000);
      sit = null;
    }
    const on = table?.game?.deck?.song;
    if (!on || on.id === song) return;
    song = on.id;
    setTimeout(() => act({ x: "len", id: on.id, s: 243 }), 900);
  },
  close() {},
});
const act = (g) => heard(tv, JSON.stringify({ t: "act", a: { a: "g", g } }));
const bars = () => {
  const bar = Math.ceil((Date.now() - began) / BAR) + 1;
  act({ x: "grid", at: began + bar * BAR, bar, bpm: BPM });
};
server.listen(Number(port), "127.0.0.1", async () => {
  await next(() => room.fetch(new Request(`http://rooms/room/${CODE}/info?code=${CODE}`)));
  tv.serializeAttachment({ pid: "" });
  lines.push(tv);
  heard(tv, JSON.stringify({ t: "hello", pid: "tv-iphone-check", name: "", create: true, screen: true, game: "dj" }));
  began = Date.now();
  act({ x: "live", source: "fake" });
  act({ x: "decks", a: "house", b: null });
  bars();
  setInterval(bars, 10_000);
  // someone else at the table, for 禁词接歌: sings when it's their turn, and never listens for the word
  const mate = held({
    send(d) {
      const r = typeof d === "string" && JSON.parse(d).room?.game?.relay;
      if (r?.at === "sing" && r.who === "pmate00000000") setTimeout(() => heard(mate, JSON.stringify({ t: "act", a: { a: "g", g: { x: "relay", do: "sung", who: r.who } } })), 4000);
    },
    close() {},
  });
  // (after the phone: whoever sits down first is the host)
  sit = () => {
    mate.serializeAttachment({ pid: "" });
    lines.push(mate);
    heard(mate, JSON.stringify({ t: "hello", pid: "pmate00000000", name: "小明", create: false, key: "0123456789abcdef0123456789abcdef0123456789abcdef" }));
  };
  await last;
  writeFileSync(file, CODE);
  console.log(`the table is up: ${CODE}`);
});
