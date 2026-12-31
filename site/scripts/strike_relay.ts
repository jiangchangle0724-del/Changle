/*
 * 趁热打铁 at a real table of the rooms server, by phones without a page: as many as a table holds, nobody linked straight,
 * so every hand goes through the server (the worst a table can do to it). It says whether everybody has the same table,
 * and what went through.
 *   npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1
 *   npx tsx scripts/strike_relay.ts [phones] [seconds] [mode]
 *   npx tsx scripts/strike_relay.ts join CODE [phones]     sit down at a table that is there (scripts/strike_check.cjs), and play until it is over
 */
import { ONLINE_GAMES, type RoomView, type StrikeView } from "../src/shared/protocol";

// (what the lines want of a browser: nothing of it is used without a straight line)
Object.assign(globalThis, { window: globalThis, addEventListener: () => {}, removeEventListener: () => {} });
const ROOMS = process.env.ROOMS ?? "ws://127.0.0.1:8787";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const { Together } = await import("../src/party/strike/together");
  const { hand } = await import("../src/party/strike/sim");
  const [first, ...rest] = process.argv.slice(2);
  const joins = first === "join";
  const code = joins ? rest[0] : Array.from({ length: 4 }, () => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)]).join("");
  const count = joins ? Number(rest[1] ?? 4) : Number(first ?? 16);
  const seconds = joins ? 600 : Number(rest[0] ?? 25);
  const mode = joins ? undefined : rest[1];

  type Phone = { ws: WebSocket; net: InstanceType<typeof Together>; room: RoomView | null; k: number; up: number; down: number; wrong: string[] };
  const phones: Phone[] = [];
  const say = (p: Phone, a: object) => p.ws.send(JSON.stringify({ t: "act", a }));
  const g = (p: Phone, x: string, more: object = {}) => say(p, { a: "g", g: { x, ...more } });
  const view = (p = phones[0]) => (p.room?.game?.id === "strike" ? (p.room.game as StrikeView) : null);
  const sit = async (i: number) => {
    const ws = new WebSocket(`${ROOMS}/room/${code}/ws`);
    ws.binaryType = "arraybuffer";
    const p: Phone = { ws, net: null!, room: null, k: i * 37, up: 0, down: 0, wrong: [] };
    p.net = new Together({ post: (b) => (p.up++, ws.readyState === ws.OPEN && (ws.send(b), true)), act: (x, more) => g(p, x, more), now: () => Date.now(), noDirect: true });
    await new Promise((done, no) => ((ws.onopen = done), (ws.onerror = no)));
    ws.onmessage = (e) => {
      if (e.data instanceof ArrayBuffer) return void (p.down++, p.net.hear(e.data));
      const m = JSON.parse(String(e.data));
      if (m.t === "error") p.wrong.push(m.code);
      if (m.t !== "room") return;
      p.room = m.room;
      const v = view(p);
      if (v) p.net.update(v);
    };
    ws.onclose = (e) => p.wrong.push(`closed ${e.code} ${e.reason}`);
    ws.send(JSON.stringify({ t: "hello", pid: `bare${i}x${Math.random().toString(36).slice(2, 9)}`, name: `Bare ${i + 1}`, create: !joins && i === 0 }));
    for (let k = 0; k < 200 && !p.room && !p.wrong.length; k++) await sleep(20);
    phones.push(p);
  };

  await sit(0);
  if (!joins) {
    say(phones[0], { a: "spin", scope: "lobby", index: ONLINE_GAMES.indexOf("strike"), delta: 0, duration: 0.2 });
    await sleep(500);
  }
  for (let i = 1; i < count; i++) await sit(i);
  console.log(`${code}: ${phones[0].room?.seats.length} at the table${phones.some((p) => p.wrong.length) ? `, trouble: ${phones.flatMap((p) => p.wrong)}` : ""}`);
  if (!joins) {
    say(phones[0], { a: "start", game: "strike" });
    await sleep(800);
    if (mode) g(phones[0], "mode", { mode });
    await sleep(200);
    g(phones[0], "go");
  }
  while (view()?.phase !== "play") await sleep(50);

  const since = performance.now();
  let pictures = 0;
  while (performance.now() - since < seconds * 1000 && view()?.phase === "play") {
    const t = performance.now();
    phones.forEach((p, i) => {
      p.k++;
      p.net.match?.frame(1 / 60, () => hand(Math.sin(p.k / (23 + i)) * 0.4, p.k % (90 + i * 7) < 60));
    });
    pictures++;
    await sleep(Math.max(0, 16.6 - (performance.now() - t)));
  }
  const took = (performance.now() - since) / 1000;
  const v = view();
  const tables = phones.flatMap((p) => p.net.match ?? []);
  if (!joins && tables.length) {
    await sleep(300);
    const marks = tables.map((m) => new Map(Array.from({ length: 60 }, (_, i) => m.r.final - i).filter((k) => k > 0 && m.r.mark(k) >= 0).map((k) => [k, m.r.mark(k)])));
    const both = [...marks[0].keys()].filter((k) => marks.every((m) => m.has(k)));
    const same = both.filter((k) => marks.every((m) => m.get(k) === marks[0].get(k)));
    console.log(`${v?.mode}, ${v?.n} a side, ${took.toFixed(0)} s, ${(pictures / took).toFixed(0)} pictures a second: the same table in ${same.length} of ${both.length} moments, ${tables[0].r.g.score.join(":")}`);
    console.log(`through the server every second: ${(phones.reduce((s, p) => s + p.up, 0) / took).toFixed(0)} messages in, ${(phones.reduce((s, p) => s + p.down, 0) / took).toFixed(0)} out; there and back ${Math.max(...tables.map((m) => m.seat?.rtt ?? 0)).toFixed(0)} ms at most; put right ${tables.reduce((s, m) => s + (m.seat?.healed ?? 0), 0)} times`);
    if (!both.length || same.length < both.length || phones.some((p) => p.wrong.length)) process.exitCode = 1;
  }
  if (phones.some((p) => p.wrong.length)) console.log(`trouble: ${phones.flatMap((p) => p.wrong)}`);
  if (joins) await sleep(20_000);
  process.exit();
}
void main();
