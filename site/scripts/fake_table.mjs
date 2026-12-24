// Made-up people at a table on the local rooms server, for looking at an online table without five phones.
//   node scripts/fake_table.mjs CODE [people=5] [--play]
// The first of them opens the table and hosts it. They wear things, wish for games, and with --play the
// host turns the table to 国王游戏 after a while and starts it, and they shout now and then. Stays until killed.
// Only ever a local server (ws://127.0.0.1:8787, or ROOMS=ws://…): the real one is for people.
const [code = "KQ7B", count = "5", ...flags] = process.argv.slice(2);
const ROOMS = process.env.ROOMS ?? "ws://127.0.0.1:8787";
if (!/^wss?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(ROOMS)) throw new Error(`only a local rooms server, not ${ROOMS}`);
const NAMES = ["Amy", "Ben", "小雨", "Carlos", "阿May", "Ken", "思琪", "Leo", "大雄", "Nina", "阿强", "Sophie", "老王", "Jay"];
const HATS = ["party", "chef", "steamer", "cat", "bunny", "shades", "egg", "sprout", "phones", "flower", "beanie", "halo", "horns", "bow"];
const people = [];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

for (let i = 0; i < Math.min(Number(count), NAMES.length); i++) {
  const ws = new WebSocket(`${ROOMS}/room/${code}/ws`);
  await new Promise((ok, no) => {
    ws.onopen = ok;
    ws.onerror = () => no(new Error(`no rooms server at ${ROOMS}`));
  });
  const p = { act: (a) => ws.send(JSON.stringify({ t: "act", a })), room: null };
  ws.onmessage = ({ data }) => {
    const m = typeof data === "string" && data.startsWith("{") ? JSON.parse(data) : null;
    if (m?.t === "room") p.room = m.room;
    if (m?.t === "error") console.log(NAMES[i], m);
  };
  ws.send(JSON.stringify({ t: "hello", pid: `fake${String(i).padStart(2, "0")}${"a".repeat(12)}`, name: NAMES[i], create: i === 0, look: { c: (i * 4 + 3) % 15, h: HATS[i] } }));
  people.push(p);
  await wait(150);
}
console.log(`${people.length} at table ${code}`);
people[1]?.act({ a: "want", game: "king" });
people[2]?.act({ a: "want", game: "draw" });

if (flags.includes("--play")) {
  const host = people[0];
  // (someone real sits down first: everyone there is one more than the made-up ones)
  while ((host.room?.seats.filter((s) => s.on).length ?? 0) <= people.length) await wait(200);
  await wait(2500);
  // the host's hand on the table: two dishes along and back, told as often as a real one's (Lobby.tsx, TELL_MS)
  const near = ["truth", "undercover", "draw"];
  for (let i = 0; i <= 28; i++) {
    const at = 2 * Math.sin((Math.PI * i) / 28);
    const next = 2 * Math.sin((Math.PI * Math.min(28, i + 1)) / 28);
    host.act({ a: "turn", g: near[Math.round(at)], f: at - Math.round(at), v: (next - at) / 0.09 });
    await wait(90);
  }
  await wait(1200);
  host.act({ a: "spin", scope: "lobby", index: 4, delta: 1, duration: 3.24 });
  await wait(5500);
  people[3]?.act({ a: "react", r: "cheers" });
  await wait(1500);
  host.act({ a: "start", game: "king" });
  await wait(4000);
  for (const [i, r] of ["haha", "cheers", "cheers", "nice"].entries()) {
    people[(i % 3) + 1]?.act({ a: "react", r });
    await wait(500);
  }
}
setInterval(() => {}, 1e6);
