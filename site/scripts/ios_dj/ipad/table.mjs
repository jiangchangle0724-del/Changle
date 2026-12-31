// The tables for the iPad's walk (run.sh), on Node: the rooms server's own Room (worker/index.ts), any code (the big
// screen makes its own up), and somebody's phone at each, told what to do over /phone/… (serve.mjs passes it on).
//   in site/:  npx esbuild scripts/ios_dj/ipad/table.mjs --bundle --platform=node --alias:cloudflare:workers=./tests/support/cloudflare-workers.mjs --outfile=TABLE.cjs
//              node TABLE.cjs PORT
import { createServer } from "node:http";
import { WebSocketServer } from "ws";
import { LINE_ASK, LINE_OK } from "../../../src/shared/protocol";
import { Room } from "../../../worker/index";

globalThis.WebSocketRequestResponsePair = class {};
const held = (line) => {
  let note = null;
  return { send: (d) => line.send(d), close: (code, why) => line.close(code, why), serializeAttachment: (a) => void (note = structuredClone(a)), deserializeAttachment: () => structuredClone(note) };
};
// (no `then`: a hub given back by an async function would be waited for, for ever)
const hub = new Proxy({}, { get: (_, what) => (what === "then" ? undefined : async () => (what === "admit" ? { who: null } : {})) });

const tables = new Map();
function tableOf(code) {
  if (tables.has(code)) return tables.get(code);
  const lines = [];
  const kept = new Map();
  let bell;
  let last = Promise.resolve();
  const next = (what) => (last = last.then(what).catch((e) => console.error(code, e)));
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
  const room = new Room(ctx, { HUB: { idFromName: () => "hub", get: () => hub } });
  const heard = (line, said) => {
    if (said === LINE_ASK) return line.send(LINE_OK);
    next(() => room.webSocketMessage(line, said));
    // (the big screen is here: no dancer, whose 3D is more than a Mac with a whole iPad on it has left)
    if (!t.phone && /"screen":true/.test(said)) act(t, { x: "dancer", on: false });
  };
  const t = { code, room, lines, next, heard, phone: null, deck: null };
  tables.set(code, t);
  return t;
}
/** somebody's phone: sits down, asks for songs, skips */
function phoneAt(t) {
  if (t.phone) return t.phone;
  const line = held({ send: (d) => { const g = typeof d === "string" ? JSON.parse(d).room?.game : null; if (g?.deck) { const [a, b] = [t.deck, g.deck].map((d) => (d ? `${d.paused ? "PAUSED" : "plays"}${d.still ? ", no screen" : ""}, ${d.song?.text ?? "nothing"} at ${d.song?.at}` : "")); if (a !== b) console.log(new Date().toISOString().slice(11, 21), t.code, b); t.deck = g.deck; } }, close() {} });
  line.serializeAttachment({ pid: "" });
  t.lines.push(line);
  t.heard(line, JSON.stringify({ t: "hello", pid: "pphone0000000", name: "Steve", create: false, key: "0123456789abcdef0123456789abcdef0123456789abcdef" }));
  return (t.phone = line);
}
const act = (t, g) => t.heard(phoneAt(t), JSON.stringify({ t: "act", a: { a: "g", g } }));

const server = createServer((q, s) => {
  const { pathname } = new URL(q.url, "http://127.0.0.1");
  const say = (what, status = 200) => s.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" }).end(JSON.stringify(what));
  const [, at, code, what] = pathname.split("/");
  if (pathname === "/" || pathname === "/api/time") return void say({ now: Date.now() });
  if (at === "room" && code && (what === "info" || what === "data")) {
    const t = tableOf(code);
    return void t.next(async () => say(await (await t.room.fetch(new Request(`http://rooms/room/${code}/${what}?code=${code}`))).json()));
  }
  // the phone: /phone/CODE/sit, /ask, /next, /deck
  if (at === "phone" && tables.has(code)) {
    const t = tables.get(code);
    if (what === "sit") phoneAt(t);
    if (what === "ask") act(t, { x: "req", yt: ["M7lc1UVf-VE", "告白气球", "周杰伦"] });
    if (what === "next" || what === "pause" || what === "play") act(t, { x: what });
    if (what === "on") act(t, { x: "seek", by: 30 });
    if (what === "sfx") act(t, { x: "sfx", i: 0 });
    return void t.next(async () => { const d = t.deck; say({ song: d?.song && [d.song.text, d.song.yt, !!d.song.auto], up: d?.up && [d.up.text, d.up.yt], tap: !!d?.tap, paused: !!d?.paused, still: !!d?.still }); });
  }
  if (pathname.startsWith("/api/yt/")) return void say({ hits: [], out: [] });
  say({ error: "not here" }, 404);
});
const door = new WebSocketServer({ noServer: true });
server.on("upgrade", (q, socket, first) => {
  const code = /^\/room\/([A-Z0-9]{4})\/ws/.exec(q.url)?.[1];
  if (!code) return void socket.destroy();
  const t = tableOf(code);
  door.handleUpgrade(q, socket, first, (ws) => {
    ws.binaryType = "arraybuffer";
    const line = held(ws);
    line.serializeAttachment({ pid: "" });
    t.lines.push(line);
    const gone = (how) => { if (!t.lines.includes(line)) return; t.lines.splice(t.lines.indexOf(line), 1); void t.next(() => t.room.webSocketClose(line, how)); };
    ws.on("message", (d, binary) => t.heard(line, binary ? d : Buffer.from(d).toString()));
    ws.on("close", (how) => gone(how));
    ws.on("error", () => gone(1011));
  });
});
server.listen(Number(process.argv[2]), "127.0.0.1", () => console.log("the tables are up"));
