/**
 * Made-up people for a round of 传画 at a table on the local rooms server (party/draw/pass): the first of them runs the table,
 * starts 你画我猜 once everyone is there and has them all draw at once. They choose, draw (somebody's doodle), guess and laugh,
 * each in their own time; from the second book on the host turns the pages quickly. For looking at 传画 on one phone or a big
 * screen without three others.
 *
 *   npx tsx scripts/pass_people.mts CODE [people=3] [seats=people+1]     (seats: it begins once so many have sat down)
 */
import { DOODLES } from "../src/data/drawDoodles";
import type { PassView } from "../src/shared/drawPass";

const [code = "PASS", count = "3", seats = String(Number(count) + 1)] = process.argv.slice(2);
const ROOMS = process.env.ROOMS ?? "ws://127.0.0.1:8787";
if (!/^wss?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(ROOMS)) throw new Error(`only a local rooms server, not ${ROOMS}`);
const NAMES = ["小雨", "Ben", "阿May", "大雄", "Sophie", "老王", "Leo", "思琪", "Nina", "阿强", "Jay", "豆豆"];
const HATS = ["chef", "cat", "bunny", "shades", "egg", "sprout", "phones", "flower", "beanie", "halo", "horns", "bow"];
const SAYS = ["一只生气的土豆", "圣诞老人在跳舞", "a very sad giraffe", "雨伞", "外星人吃火锅", "Pizza", "自行车", "我妈", "企鹅", "电风扇坏了"];
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const pick = <X>(a: readonly X[]) => a[Math.floor(Math.random() * a.length)];

for (let i = 0; i < Math.min(Number(count), NAMES.length); i++) {
  const ws = new WebSocket(`${ROOMS}/room/${code}/ws`);
  await new Promise<void>((ok, no) => {
    ws.onopen = () => ok();
    ws.onerror = () => no(new Error(`no rooms server at ${ROOMS}`));
  });
  const act = (a: object) => ws.send(JSON.stringify({ t: "act", a }));
  const g = (x: string, rest: object = {}) => act({ a: "g", g: { x, ...rest } });
  let at = "";
  let begun = false;
  ws.onmessage = ({ data }) => {
    // (one thing at a time, or a list of what came at once)
    const all: { t: string; room?: any }[] = typeof data === "string" && /^[[{]/.test(data) ? [JSON.parse(data)].flat() : [];
    const m = all.find((x) => x.t === "room") ?? all[0];
    if (m?.t === "error") console.log(NAMES[i], m);
    if (m?.t !== "room") return;
    const game = m.room.game as { id: string; phase: string; pass?: PassView | null } | null;
    if (i === 0 && !game && !begun && m.room.seats.filter((s: { on: boolean }) => s.on).length >= Number(seats)) {
      begun = true;
      setTimeout(() => act({ a: "start", game: "draw" }), 2500);
    }
    if (i === 0 && game?.id === "draw" && !game.pass && game.phase === "pick") g("way", { w: "pass" });
    const v = game?.pass;
    if (!v) return;
    const now = `${v.round}.${v.phase}.${v.step}.${v.show ? `${v.show.book}.${v.show.pages.length}.${v.show.over}` : ""}`;
    if (now === at) return;
    at = now;
    const soon = 1500 + Math.random() * 6000;
    if (v.phase === "word" && v.task) setTimeout(() => g("word", Math.random() < 0.3 ? { text: pick(SAYS) } : { k: Math.floor(Math.random() * 3) }), soon);
    if (v.phase === "draw" && v.task) setTimeout(() => g("page", { n: v.step, ink: pick(DOODLES).ink, final: true }), soon);
    if (v.phase === "guess" && v.task) setTimeout(() => g("page", { n: v.step, text: (Math.random() < 0.4 && DOODLES.find((d) => d.ink === v.task!.ink)?.zh) || pick(SAYS), final: true }), soon);
    if (v.phase === "show" && v.show!.pages.length > 1 && Math.random() < 0.6) setTimeout(() => g("ha", { n: 1 + Math.floor(Math.random() * 6) }), 600 + Math.random() * 1500);
    if (v.phase === "show" && i === 0 && v.show!.book > 0) setTimeout(() => g("on"), 700);
  };
  ws.send(JSON.stringify({ t: "hello", pid: `pass${String(i).padStart(2, "0")}${"a".repeat(12)}`, name: NAMES[i], create: i === 0, look: { c: (i * 4 + 3) % 15, h: HATS[i] } }));
  await wait(150);
}
console.log(`${count} at table ${code}`);
setInterval(() => {}, 1e6);
