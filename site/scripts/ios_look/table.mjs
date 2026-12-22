/**
 * An online table for the iPhone simulator, which has no rooms server and nobody else in the room: an
 * evening's first minute, recorded once, played back to the page by a WebSocket that isn't one.
 *
 *   node scripts/fake_table.mjs JAZZ 5 --play &      (with a local rooms server that has not had this table yet)
 *   node scripts/ios_look/table.mjs                  sits down as one more phone and writes table.json
 *
 * The tape is what the server sent that phone, with how long after sitting down each message came; `info` is
 * what the door is told before. ios_scenes.mjs puts `player(tape)` into the page before anything else runs.
 */
import { readFileSync, writeFileSync } from "node:fs";

export const CODE = "JAZZ";
/** the phone that was recorded: the page has to be the same one */
export const PID = "iphone0000000000";
const FILE = new URL("table.json", import.meta.url);
export const readTape = () => JSON.parse(readFileSync(FILE, "utf8"));

/** Runs in the page: `/info` and the room's socket, from the tape. */
const play = (tape) => {
  const real = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    if (/\/info$/.test(url.pathname)) return Promise.resolve(Response.json(tape.info));
    if (/^rooms\./.test(url.hostname) || url.port === "8787") return Promise.resolve(Response.json({}));
    return real(input, init);
  };
  // (the page works out the server's clock from what it's told: it goes on from the moment the tape was made)
  let since = 0;
  const clock = () => tape.at + (performance.now() - since);
  window.WebSocket = class extends EventTarget {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = 0;
    bufferedAmount = 0;
    binaryType = "arraybuffer";
    constructor(url) {
      super();
      this.url = String(url);
      setTimeout(() => {
        this.readyState = 1;
        this.onopen?.(new Event("open"));
      }, 60);
    }
    tell(data) {
      if (this.readyState === 1) this.onmessage?.(new MessageEvent("message", { data }));
    }
    send(raw) {
      if (raw === "?") return void setTimeout(() => this.tell("!"), 30);
      const m = typeof raw === "string" ? JSON.parse(raw) : {};
      if (m.t === "ping") return void setTimeout(() => this.tell(JSON.stringify({ t: "pong", c: m.c, s: clock() })), 30);
      if (m.t !== "hello") return;
      since = performance.now();
      for (const [ms, data] of tape.said) setTimeout(() => this.tell(data), ms + 40);
    }
    close() {
      this.readyState = 3;
      this.onclose?.(new CloseEvent("close", { code: 1000 }));
    }
  };
};
export const player = (tape = readTape()) => `(${play})(${JSON.stringify(tape).replace(/</g, "\\u003c")});`;

/** Another table, the same people: Ben's birthday (online/fire). Three seconds after sitting down somebody sets off fireworks, and then everybody taps. */
export const FIRE = "BANG";
export const fireTape = () => {
  const tape = JSON.parse(JSON.stringify(readTape()).replaceAll(CODE, FIRE));
  const who = [0, 1, 2, 3, 4].map((i) => `fake0${i}aaaaaaaaaaaa`);
  const said = tape.said.filter(([ms]) => ms < 100);
  const tell = (ms, e) => said.push([ms, JSON.stringify({ t: "event", e, now: tape.at + ms })]);
  tell(3000, { k: "fire", by: who[0], say: "birthday", at: tape.at + 7200, pid: who[1] });
  for (let i = 0; i < 44; i++) tell(9400 + i * 230, { k: "spark", pid: who[(i * 3) % 5], x: 0.1 + ((i * 37) % 80) / 100, y: 0.12 + ((i * 23) % 30) / 100 });
  return { ...tape, said };
};

if (process.argv[1]?.endsWith("ios_look/table.mjs")) {
  const rooms = process.env.ROOMS ?? "ws://127.0.0.1:8787";
  const info = await (await fetch(`${rooms.replace(/^ws/, "http")}/room/${CODE}/info`)).json();
  const ws = new WebSocket(`${rooms}/room/${CODE}/ws`);
  await new Promise((ok) => (ws.onopen = ok));
  const said = [];
  const start = performance.now();
  let at = 0;
  ws.onmessage = ({ data }) => {
    if (typeof data !== "string" || !data.startsWith("{")) return;
    const m = JSON.parse(data);
    if (!at && m.now) at = m.now - (performance.now() - start);
    said.push([Math.round(performance.now() - start), data]);
  };
  ws.send(JSON.stringify({ t: "hello", pid: PID, name: "Steve", create: false, look: { c: 4, h: "party" } }));
  await new Promise((ok) => setTimeout(ok, 24_000));
  ws.close();
  writeFileSync(FILE, JSON.stringify({ at: Math.round(at), info, said }));
  console.log(`${said.length} messages, ${Math.round(JSON.stringify(said).length / 1024)} KB`);
  process.exit(0);
}
