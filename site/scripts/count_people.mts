/**
 * Made-up people who can count off (报数: online/table/Count.tsx) at a table on the local rooms server: the first of them runs the
 * table, and they sit round it in the order they are named, each on the right of the one before. Whoever has the crown starts
 * the count; each of these says "here" when it is their turn, except the one who sleeps (somebody has to press for him).
 *
 *   npx tsx scripts/count_people.mts CODE [people=5] [what]
 *     crown    the first newcomer gets the crown a moment after sitting down
 *     count    they count off by themselves, before anybody else comes
 */
const [code = "CNTS", count = "5", what = ""] = process.argv.slice(2);
const ROOMS = process.env.ROOMS ?? "ws://127.0.0.1:8787";
if (!/^wss?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(ROOMS)) throw new Error(`only a local rooms server, not ${ROOMS}`);
const NAMES = ["阿强", "小美", "老王", "Kelly", "大卫", "思思", "Tom", "Nina", "豆豆", "Leo", "阿May", "大雄"].slice(0, Number(count));
/** his phone is in his coat: he never presses */
const SLEEPS = "老王";
const HATS = ["chef", "cat", "bunny", "shades", "egg", "sprout", "phones", "flower", "beanie", "halo", "horns", "bow"];
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
type Room = { host: string; placed?: boolean; line?: string[]; seats: { id: string; name: string; on: boolean }[] };

/** (a server that has only just come up drops a call now and then) */
async function line() {
  for (let k = 0; k < 8; k++) {
    const ws = new WebSocket(`${ROOMS}/room/${code}/ws`);
    if (await new Promise<boolean>((ok) => ((ws.onopen = () => ok(true)), (ws.onerror = () => ok(false))))) return ws;
    await wait(1000);
  }
  throw new Error(`no rooms server at ${ROOMS}`);
}

for (let i = 0; i < NAMES.length; i++) {
  const ws = await line();
  const me = `count${String(i).padStart(2, "0")}${"a".repeat(12)}`;
  const act = (a: object) => ws.send(JSON.stringify({ t: "act", a }));
  let said = "";
  let crowned = false;
  let began = false;
  ws.onmessage = ({ data }) => {
    const all: { t: string; room?: Room }[] = typeof data === "string" && /^[[{]/.test(data) ? [JSON.parse(data)].flat() : [];
    for (const m of all) if (m.t === "error") console.log(NAMES[i], m);
    const room = all.filter((m) => m.t === "room").pop()?.room;
    if (!room) return;
    const named = (id: string) => room.seats.find((s) => s.id === id)?.name ?? "";
    if (i === 0 && what === "count" && !began && room.seats.length === NAMES.length) {
      began = true;
      setTimeout(() => act({ a: "line" }), 600);
    }
    const guest = room.seats.find((s) => !NAMES.includes(s.name));
    if (i === 0 && what === "crown" && !crowned && guest && room.host === me) {
      crowned = true;
      setTimeout(() => act({ a: "makeHost", pid: guest.id }), 3000);
    }
    const line = room.line;
    if (!line) return void (said = "");
    // (whoever sits on my left has just said so, or it is somebody none of us knows: then the first of us is on their right)
    const last = line[line.length - 1] ?? "";
    const at = NAMES.indexOf(named(last));
    const next = at < 0 ? 0 : at + 1;
    if (next !== i || line.includes(me) || said === last) return;
    said = last;
    if (NAMES[i] !== SLEEPS) setTimeout(() => act({ a: "here", after: last }), 900);
    // (by themselves, the one who runs the table presses for him)
    else if (what === "count") setTimeout(() => act({ a: "here", after: last }), 900);
  };
  ws.send(JSON.stringify({ t: "hello", pid: me, name: NAMES[i], create: i === 0, look: { c: (i * 4 + 3) % 15, h: HATS[i] } }));
  setInterval(() => ws.send(JSON.stringify({ t: "ping", c: 1 })), 20_000);
  await wait(150);
}
console.log(`${NAMES.length} at table ${code}`);
setInterval(() => {}, 1e6);
