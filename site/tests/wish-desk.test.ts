/**
 * 许愿罐 on the server (worker/wishes.ts) and what a wish is (src/shared/wish.ts), on Node's own SQLite in
 * place of the hub's: one sentence is a wish; a wish has its writer's own vote; the same wish twice is a
 * vote for the first; one vote an account or phone; rude words and what Haiku turns down wait for the
 * owner, seen only by their writer; no links or numbers; the translation goes beside the words and never
 * over them; a wish that comes true rewards, mails once and is told once; a phone's wishes move onto the
 * account that signs in on it; the owner can undo hiding; the old wishes and the old form still work.
 *
 *   npx tsx tests/wish-desk.test.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { alike, core, likely, long, wishProblem, type Wish } from "../src/shared/wish";
import { aiSchema } from "../worker/ai";
import { madeAt, wishNews, wishRoute, wishTables, type Asker, type Desk, type WishSql } from "../worker/wishes";

let n = 0;
const ok = (what: string) => console.log(`ok   ${++n}. ${what}`);

const T0 = 1_800_000_000_000;
type Mail = { to: string; subject: string; lines: string[]; link: { href: string; label: string } };

function sqlite(): WishSql & { db: DatabaseSync } {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT)`);
  return { db, exec: (q, ...args) => ((rows) => ({ toArray: () => rows }))(db.prepare(q).all(...args) as Record<string, unknown>[]) };
}

function jar(opts: { key?: string } = {}) {
  const sql = sqlite();
  wishTables(sql, T0);
  aiSchema((q) => sql.db.exec(q));
  const mails: Mail[] = [];
  const rewards: string[] = [];
  const nudged: string[] = [];
  const work: Promise<unknown>[] = [];
  const used = new Map<string, number>();
  const clock = { at: T0 + 1000 };
  const desk: Desk = {
    sql,
    env: opts.key ? { ANTHROPIC_API_KEY: opts.key } : {},
    now: () => clock.at,
    allow: (k, max) => (used.set(k, (used.get(k) ?? 0) + 1), used.get(k)! <= max),
    later: (w) => void work.push(w),
    tellOwner: (subject, lines, link) => void mails.push({ to: "owner", subject, lines, link }),
    tellUser: (uid, subject, lines, link) => void mails.push({ to: uid, subject, lines, link }),
    reward: (uid) => void rewards.push(uid),
    nudge: (uid) => void nudged.push(uid),
  };
  const call = (who: Asker, method: string, path: string, b: Record<string, unknown> = {}) => wishRoute(desk, { method, path }, who, b);
  return {
    sql,
    mails,
    rewards,
    nudged,
    clock,
    used,
    call,
    done: () => Promise.all(work.splice(0)),
    list: (who: Asker, all = false) => (call(who, "GET", "/wishes", all ? { all: "1" } : {}).json as { wishes: Wish[] }).wishes,
    wish: (who: Asker, text: string, more: Record<string, unknown> = {}) => call(who, "POST", "/wishes", { text, ...more }).json as { wish: Wish; same?: boolean; error?: string },
  };
}
const phone = (device: string, uid = "", admin = false): Asker => ({ device, ip: `ip-${device}`, uid, admin });
const ANN = phone("phone-ann");
const BEN = phone("phone-ben");
const BOSS = phone("phone-boss", "uboss0000000", true);

/** Haiku, for a moment: what it answers, and what it was asked */
function haiku(answer: Record<string, unknown> | "down") {
  const asked: { system: { text: string }[]; messages: { content: string }[] }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_: unknown, init: { body: string }) => {
    asked.push(JSON.parse(init.body));
    if (answer === "down") return new Response("no", { status: 529 });
    return Response.json({ content: [{ type: "tool_use", name: "look_over", input: answer }], usage: { input_tokens: 500, output_tokens: 60 } });
  }) as typeof fetch;
  return { asked, back: () => void (globalThis.fetch = real) };
}

// ---- what a wish is ----
assert.equal(wishProblem("掼蛋"), null);
assert.equal(wishProblem("蛋"), "too-short");
assert.equal(wishProblem("!!! ???"), "too-short");
assert.equal(wishProblem("🎲🎲"), "too-short");
assert.equal(long("想玩🎲"), 3);
assert.equal(wishProblem("狼".repeat(80)), null);
assert.equal(wishProblem("狼".repeat(81)), "too-long");
assert.equal(wishProblem("狼人杀", "x".repeat(301)), "too-long");
for (const s of ["看 https://a.b/c", "来 example.com 玩", "加微信：abcd1234", "vx abc12345", "打 604 555 0199 22", "a@b.co", "WeChat: friends99"]) assert.equal(wishProblem(s), "links", s);
for (const s of ["用微信登录", "Log in with WeChat instead", "24 点", "德州扑克 6 到 10 人", "3.5 小时的桌游", "Node vs. deno trivia", "QQ 农场那样的游戏"]) assert.equal(wishProblem(s), null, s);
ok("one sentence of 2 to 80 characters is a wish; links, mails, numbers and contact names aren't");

assert.equal(core("我想玩狼人杀！"), core("狼人杀"));
assert.equal(core("please add Werewolf"), core("werewolf"));
assert.ok(alike("想玩一局带丘比特的狼人杀", "狼人杀") > 0.7);
assert.ok(alike("手机当球拍打乒乓球", "手机当球拍，对着电视打乒乓") > 0.5);
assert.ok(alike("海龟汤", "传话走样：戴着耳机把一句话传一圈") < 0.2);
assert.ok(alike("shopping list", "ping") < 0.6);
assert.deepEqual(
  likely("狼人杀 12 人局", [{ text: "狼人杀" }, { text: "下雨天去哪玩" }]).map((w) => w.text),
  ["狼人杀"],
);
assert.deepEqual(likely("a mystery", [{ text: "半小时破案：每人领一个角色", en: "A mystery in half an hour: everyone gets a part" }]).length, 1);
ok("two ways of asking for the same thing are found alike, two different things aren't");

// ---- a fresh jar, and an old one ----
{
  const j = jar();
  const all = j.list(ANN);
  const house = all.filter((w) => w.house);
  assert.ok(house.length >= 10 && house.every((w) => w.votes === 0 && w.name === "" && w.en && !w.mine && !w.voted));
  assert.ok(house.every((w) => wishProblem(w.text) === null && long(w.text) <= 40 && w.en!.length <= 90), "the site's own ideas fit the strip");
  assert.equal(new Set(house.map((w) => core(w.text))).size, house.length);
  assert.equal(all.filter((w) => w.status === "done").length, 7);
  ok(`a new jar has ${house.length} ideas of the site's own, said to be its own, with no votes made up`);

  // from before Dec 22: no new columns, the seeds hidden, one wish of a person's
  const sql = sqlite();
  sql.db.exec(`CREATE TABLE wishes (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', created_at INTEGER NOT NULL, device TEXT NOT NULL DEFAULT '', user_id TEXT, votes INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, description TEXT NOT NULL DEFAULT '', rules TEXT NOT NULL DEFAULT '');
    CREATE TABLE wish_votes (wish_id INTEGER NOT NULL, voter TEXT NOT NULL, PRIMARY KEY (wish_id, voter));
    INSERT INTO meta (k, v) VALUES ('seeded', '1'), ('seeds-made', '1');
    INSERT INTO wishes (text, kind, name, status, created_at, device, hidden) VALUES ('Limbo 林波舞', 'game', 'Steve', 'done', 1, 'seed', 1);
    INSERT INTO wishes (text, kind, name, created_at, device, description, rules, votes) VALUES ('狼人杀', 'game', '', 2, 'phone-ann', '一个晚上狼人悄悄地选人', '六到十二个人，闭眼睁眼', 1);
    INSERT INTO wish_votes VALUES (2, 'phone-ben');`);
  wishTables(sql, T0);
  wishTables(sql, T0 + 5000);
  const desk = { sql, env: {}, now: () => T0, allow: () => true, later: () => {}, tellOwner: () => {}, tellUser: () => {}, reward: () => {}, nudge: () => {} };
  const list = (wishRoute(desk, { method: "GET", path: "/wishes" }, BEN, {}).json as { wishes: Wish[] }).wishes;
  const wolf = list.find((w) => w.text === "狼人杀")!;
  assert.equal(list.filter((w) => !w.house).length, 1);
  assert.equal(list.filter((w) => w.house).length, house.length, "the ideas go in once");
  assert.deepEqual([wolf.en, wolf.desc, wolf.rules, wolf.votes, wolf.voted, wolf.mine], ["Werewolf", "一个晚上狼人悄悄地选人", "六到十二个人，闭眼睁眼", 1, true, false]);
  assert.equal(list[0].text === "狼人杀" || list[list.length - 1].text === "狼人杀", true);
  ok("the jar from before opens as it was: its wish, its words, its votes, what was hidden stays hidden");
}

// ---- making one ----
{
  const j = jar();
  const { wish } = j.wish(ANN, "  密室逃脱   两人版 ", { name: "Ann", kind: "game" });
  assert.deepEqual([wish.text, wish.name, wish.votes, wish.voted, wish.mine, wish.claimed, wish.held], ["密室逃脱 两人版", "Ann", 1, true, true, false, undefined]);
  await j.done();
  assert.equal(j.mails.length, 1);
  assert.match(j.mails[0].subject, /密室逃脱/);
  assert.equal(j.mails[0].link.href, `https://changle.ca/wish/${wish.id}`);
  assert.equal(j.list(BEN).find((w) => w.id === wish.id)!.mine, false);
  ok("one sentence is enough; whoever wished it wants it; the owner hears of it");

  const again = j.wish(BEN, "想玩密室逃脱两人版！");
  assert.deepEqual([again.same, again.wish.id, again.wish.votes, again.wish.voted], [true, wish.id, 2, true]);
  assert.deepEqual([j.wish(BEN, "密室逃脱 两人版").wish.votes, j.list(ANN).filter((w) => /密室/.test(w.text)).length], [2, 1]);
  ok("the same wish again is a vote for the first one, once");

  assert.deepEqual([j.wish(phone("p1"), "粉色的星星", { paper: 2 }).wish.paper, j.wish(phone("p2"), "没有这种纸", { paper: 9 }).wish.paper! < 7, j.wish(phone("p3"), "也没有这种", { paper: "2" }).wish.paper! < 7], [2, true, true]);

  assert.equal(j.wish(ANN, "a").error, "too-short");
  assert.equal(j.wish(ANN, "加我微信 abc12345 一起玩").error, "links");
  assert.equal(j.wish(phone("", ""), "没有手机号的人").error, "no-device");
  // the form people still have open sends a description and rules
  const old = j.wish(BEN, "桌上冰球", { desc: "两个人推冰球进对方的门，进一个算一分", rules: "先进七个的赢，输的喝一口", kind: "feature" }).wish;
  assert.deepEqual([old.desc, old.rules, old.kind], ["两个人推冰球进对方的门，进一个算一分", "先进七个的赢，输的喝一口", "feature"]);
  for (let i = 0; i < 3; i++) assert.ok(j.wish(BEN, `第${"甲乙丙"[i]}种桌游`).wish);
  assert.ok(j.wish(BEN, "第丁种桌游").wish && j.wish(BEN, "第戊种桌游").wish);
  assert.equal(j.wish(BEN, "第己种桌游").error, "slow-down");
  ok("too little, contact details and too many at once are turned away; the old form's boxes are kept");
}

// ---- words the owner reads first ----
{
  const j = jar();
  const { wish } = j.wish(ANN, "你们都是傻逼");
  assert.equal(wish.held, true);
  assert.ok(!j.list(BEN).some((w) => w.id === wish.id));
  assert.ok(j.list(ANN).some((w) => w.id === wish.id && w.held));
  assert.ok(j.list(BOSS).some((w) => w.id === wish.id && w.held));
  await j.done();
  assert.match(j.mails[0].subject, /看一眼/);
  assert.equal(j.call(BEN, "POST", `/wishes/${wish.id}/vote`, {}).status, 404);
  assert.equal(j.call(BEN, "PUT", `/wishes/${wish.id}`, { held: false }).status, 403);
  assert.equal(j.call(BOSS, "PUT", `/wishes/${wish.id}`, { held: false }).status, 200);
  assert.ok(j.list(BEN).some((w) => w.id === wish.id && !w.held));
  ok("a rude one is seen by its writer and the owner only, until he lets it out");
}

// ---- Haiku's look ----
{
  const j = jar({ key: "sk-test" });
  const h = haiku({ fine: true, kind: "feature", zh: "改掉的话", en: "Split a taxi with whoever lives nearby" });
  const { wish } = j.wish(ANN, "跟住得近的人拼出租车", { kind: "game", desc: "散场的时候" });
  assert.equal(wish.held, undefined);
  assert.ok(!j.list(BEN).some((w) => w.id === wish.id), "strangers wait until it's been looked at");
  assert.ok(j.list(ANN).some((w) => w.id === wish.id && !w.held), "its writer doesn't");
  await j.done();
  const seen = j.list(BEN).find((w) => w.id === wish.id)!;
  assert.deepEqual([seen.text, seen.zh, seen.en, seen.kind], ["跟住得近的人拼出租车", undefined, "Split a taxi with whoever lives nearby", "feature"]);
  assert.deepEqual(JSON.parse(h.asked[0].messages[0].content), { wish: "跟住得近的人拼出租车", more: "散场的时候" });
  assert.equal(Number(j.sql.exec(`SELECT micro_usd FROM ai_spend`).toArray()[0].micro_usd), 80);
  assert.equal(j.sql.exec(`SELECT name FROM sqlite_master WHERE name = 'uses'`).toArray().length, 0, "nobody's free uses are touched");
  h.back();

  const bad = haiku({ fine: false, kind: "game", zh: "x", en: "x" });
  const nasty = j.wish(BEN, "大家来投诉隔壁老王").wish;
  await j.done();
  bad.back();
  assert.ok(!j.list(ANN).some((w) => w.id === nasty.id) && j.list(BEN).find((w) => w.id === nasty.id)!.held);
  assert.match(j.mails.at(-1)!.subject, /看一眼/);

  const down = haiku("down");
  const still = j.wish(phone("phone-cy"), "Karaoke scores").wish;
  await j.done();
  down.back();
  assert.ok(j.list(ANN).some((w) => w.id === still.id && !w.zh));
  // the hub stopped before the answer came: out after a minute
  j.sql.exec(`UPDATE wishes SET held = 2 WHERE id = ?`, still.id);
  assert.ok(!j.list(ANN).some((w) => w.id === still.id));
  j.clock.at += 61_000;
  assert.ok(j.list(ANN).some((w) => w.id === still.id));
  ok("Haiku sorts it, puts it in the other language beside its own words, and holds what isn't fit; without Haiku it goes in all the same");
}

// ---- wanting one ----
{
  const j = jar();
  const { wish } = j.wish(ANN, "桌上冰球");
  const vote = (who: Asker, up: boolean) => j.call(who, "POST", `/wishes/${wish.id}/vote`, { up }).json;
  assert.deepEqual(vote(BEN, true), { votes: 2, voted: true });
  assert.deepEqual(vote(BEN, true), { votes: 2, voted: true });
  assert.deepEqual(vote(BEN, false), { votes: 1, voted: false });
  assert.deepEqual(vote(ANN, false), { votes: 0, voted: false });
  assert.deepEqual(vote(ANN, false), { votes: 0, voted: false });
  // signed in, on two phones: one vote; one from before signing in counts as theirs too
  const cy = phone("phone-c1", "ucyyyyyyyyyy");
  const cy2 = phone("phone-c2", "ucyyyyyyyyyy");
  assert.deepEqual(vote(phone("phone-c1"), true), { votes: 1, voted: true });
  assert.deepEqual(vote(cy, true), { votes: 1, voted: true });
  assert.deepEqual(vote(cy, false), { votes: 0, voted: false });
  vote(cy, true);
  assert.deepEqual(vote(cy2, true), { votes: 1, voted: true });
  assert.equal(j.list(cy2).find((w) => w.id === wish.id)!.voted, true);
  // one network pretending to be a crowd
  let last = 0;
  for (let i = 0; i < 40; i++) last = j.call({ device: `fake-${i}`, ip: "one-ip", uid: "", admin: false }, "POST", `/wishes/${wish.id}/vote`, { up: true }).status;
  assert.equal(last, 429);
  assert.equal(j.list(ANN).find((w) => w.id === wish.id)!.votes, 31);
  assert.equal(j.call(ANN, "POST", "/wishes/9999/vote", {}).status, 404);
  ok("one vote an account or phone, taken back as easily; one network can't make a crowd");
}

// ---- it comes true ----
{
  const j = jar();
  const { wish } = j.wish(ANN, "桌上冰球");
  await j.done();
  const ann = phone("phone-ann", "uannaaaaaaaa");
  assert.equal(j.call(ANN, "POST", `/wishes/${wish.id}/mail`, { on: true }).status, 401);
  assert.equal(j.call(BEN, "POST", `/wishes/${wish.id}/mail`, { on: true }).status, 403);
  assert.equal(j.call(ANN, "POST", "/wishes/claim").status, 401);
  assert.deepEqual(j.call(ann, "POST", "/wishes/claim").json, { ids: [wish.id] });
  assert.deepEqual(j.call(ann, "POST", "/wishes/claim").json, { ids: [] });
  const asked = (j.call(ann, "POST", `/wishes/${wish.id}/mail`, { on: true }).json as { wish: Wish }).wish;
  assert.deepEqual([asked.claimed, asked.mail], [true, true]);
  assert.equal(j.call(ann, "PUT", `/wishes/${wish.id}`, { status: "done" }).status, 403);
  assert.equal(j.call(BOSS, "PUT", `/wishes/${wish.id}`, { status: "nope" }).status, 400);
  assert.equal(j.call(BOSS, "PUT", `/wishes/${wish.id}`, { status: "planned" }).status, 200);
  assert.equal(j.rewards.length, 0);
  assert.equal(wishNews(j.sql, "uannaaaaaaaa"), undefined);
  j.mails.length = 0;
  assert.equal(j.call(BOSS, "PUT", `/wishes/${wish.id}`, { status: "done", made: "https://changle.ca/g/hang-on" }).status, 200);
  assert.deepEqual([j.rewards, j.nudged], [["uannaaaaaaaa"], ["uannaaaaaaaa"]]);
  assert.deepEqual(j.mails.map((m) => [m.to, m.link.href]), [["uannaaaaaaaa", "https://changle.ca/g/hang-on"]]);
  assert.match(j.mails[0].lines.join(" "), /桌上冰球/);
  assert.deepEqual(wishNews(j.sql, "uannaaaaaaaa"), { id: wish.id, text: "桌上冰球", made: "/g/hang-on" });
  const seen = j.list(ann).find((w) => w.id === wish.id)!;
  assert.deepEqual([seen.news, seen.made, seen.status, !!seen.doneAt], [true, "/g/hang-on", "done", true]);
  assert.equal(j.list(BEN).find((w) => w.id === wish.id)!.news, undefined);
  // said twice, it's still one mail
  j.call(BOSS, "PUT", `/wishes/${wish.id}`, { status: "done" });
  assert.equal(j.mails.length, 1);
  assert.equal(j.call(BEN, "POST", `/wishes/${wish.id}/told`).status, 403);
  assert.equal(j.call(ann, "POST", `/wishes/${wish.id}/told`).status, 200);
  assert.equal(wishNews(j.sql, "uannaaaaaaaa"), undefined);
  assert.equal(j.list(ann).find((w) => w.id === wish.id)!.news, undefined);
  ok("it comes true: the reward, one mail if they asked, the news until they've seen it");

  // nobody was signed in: the reward finds them when they are
  const late = j.wish(BEN, "手机投壶").wish;
  j.call(BOSS, "PUT", `/wishes/${late.id}`, { status: "done", made: "/g/hang-on" });
  assert.equal(j.rewards.length, 1);
  assert.equal(j.list(BEN).find((w) => w.id === late.id)!.news, true);
  j.call(phone("phone-ben", "ubennnnnnnnn"), "POST", "/wishes/claim");
  assert.deepEqual(j.rewards, ["uannaaaaaaaa", "ubennnnnnnnn"]);
  ok("a wish made before signing in goes onto the account later, and its reward with it");

  assert.deepEqual([madeAt("https://changle.ca/g/hang-on"), madeAt("/tools/clock"), madeAt("https://changle.ca"), madeAt("https://evil.example/x"), madeAt("//evil.example"), madeAt("javascript:alert(1)")], ["/g/hang-on", "/tools/clock", "", null, null, null]);
  ok("what it became is an address on this site and nothing else");
}

// ---- out of the jar ----
{
  const j = jar();
  const { wish } = j.wish(ANN, "桌上冰球");
  assert.equal(j.call(BEN, "DELETE", `/wishes/${wish.id}`).status, 403);
  assert.equal(j.call(BOSS, "DELETE", `/wishes/${wish.id}`).status, 200);
  assert.ok(!j.list(ANN).some((w) => w.id === wish.id) && !j.list(BOSS).some((w) => w.id === wish.id));
  assert.equal(j.list(BOSS, true).find((w) => w.id === wish.id)!.hidden, true);
  assert.ok(!j.list(ANN, true).some((w) => w.hidden), "only the owner can ask for the hidden ones");
  assert.equal(j.call(BOSS, "PUT", `/wishes/${wish.id}`, { hide: false }).status, 200);
  assert.ok(j.list(BEN).some((w) => w.id === wish.id));
  assert.equal(j.call(ANN, "DELETE", `/wishes/${wish.id}`).status, 200);
  assert.ok(!j.list(ANN).some((w) => w.id === wish.id));
  const two = j.wish(ANN, "手机投壶").wish;
  j.call(BOSS, "PUT", `/wishes/${two.id}`, { status: "planned" });
  assert.equal(j.call(ANN, "DELETE", `/wishes/${two.id}`).status, 403);
  for (const [m, p] of [["GET", "/wishes/1"], ["POST", "/wishes/x"], ["POST", "/wishes/1/nope"], ["PUT", "/wishes"], ["PUT", "/wishes/99999"]]) assert.ok(j.call(BOSS, m, p, {}).status >= 400, `${m} ${p}`);
  ok("hidden by the owner and put back; its writer can take it out until it's being built");
}

// ---- the owner's rights not open on this phone (hub.ts, `unlocked`) ----
{
  const j = jar();
  const shut: Asker = { ...BOSS, locked: true };
  const { wish } = j.wish(ANN, "桌上冰球");
  const own = j.wish(shut, "给站长自己的愿望").wish;
  for (const [m, b] of [["PUT", { status: "done" }], ["PUT", { hide: true }], ["DELETE", {}]] as const) assert.deepEqual(j.call(shut, m, `/wishes/${wish.id}`, b), { status: 403, json: { error: "locked" } });
  assert.deepEqual([j.list(ANN).find((w) => w.id === wish.id)?.status, j.rewards.length], ["new", 0]);
  assert.equal(j.call(shut, "DELETE", `/wishes/${own.id}`).status, 200);
  assert.ok(j.list(shut, true).some((w) => w.id === own.id && w.hidden));
  assert.equal(j.call(BOSS, "PUT", `/wishes/${wish.id}`, { status: "planned" }).status, 200);
  assert.deepEqual(j.call(ANN, "PUT", `/wishes/${wish.id}`, { status: "done" }).json, { error: "forbidden" });
  ok("with his lock on, the owner reads the jar and changes nothing in it but his own wish");
}

// ---- somebody who only knows a phone's id ----
{
  const j = jar();
  const KEY = "a1".repeat(20);
  const { wish } = j.call(ANN, "POST", "/wishes", { text: "桌上冰球", key: KEY }).json as { wish: Wish };
  // (a table tells everyone everyone's phone id: that alone takes nothing, neither back nor onto an account)
  const thief = phone("phone-ann", "uthiefffffff");
  assert.equal(j.call(ANN, "DELETE", `/wishes/${wish.id}`).status, 403);
  assert.equal(j.call(ANN, "DELETE", `/wishes/${wish.id}`, { key: "b2".repeat(20) }).status, 403);
  assert.deepEqual(j.call(thief, "POST", "/wishes/claim", { key: "b2".repeat(20) }).json, { ids: [] });
  assert.equal(j.call(thief, "POST", `/wishes/${wish.id}/mail`, { on: true }).status, 403);
  assert.ok(!JSON.stringify([j.list(ANN), j.list(BOSS, true)]).includes(KEY), "the secret never comes back out");
  assert.deepEqual(j.call(phone("phone-ann", "uannaaaaaaaa"), "POST", "/wishes/claim", { key: KEY }).json, { ids: [wish.id] });
  assert.equal(j.call(ANN, "DELETE", `/wishes/${wish.id}`, { key: KEY }).status, 200);
  // the site's own ideas are nobody's phone's
  for (const device of ["house", "seed"]) {
    const x = phone(device, "uthiefffffff");
    assert.ok(!j.list(x).some((w) => w.mine), device);
    assert.deepEqual(j.call(x, "POST", "/wishes/claim").json, { error: "no-device" });
    const id = j.list(BEN).find((w) => (device === "house" ? w.house : w.status === "done"))!.id;
    assert.equal(j.call(x, "DELETE", `/wishes/${id}`).status, 403);
    assert.equal(j.call(x, "POST", `/wishes/${id}/mail`, { on: true }).status, 403);
  }
  ok("a phone's id opens nothing: taking a wish back or claiming it needs that phone's own secret");
}
console.log(`${n} passed`);
