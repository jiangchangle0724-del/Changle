// 我的护照 (client/album.ts) and the dice it earns: what's kept on the phone can be anything and is still read right, a
// city goes in once however often a game is looked at, a region filled gives its own pair; and the room's part of it
// (protocol.ts DICE): a team throws the pair its phone says, everyone sees it, and it goes where the team goes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CITIES, CITY_SPACE, GROUPS } from "../src/engine";
import { random } from "../src/engine/rng";
import { addTo, album, citiesOf, earned, filled, gained, myTeams, nextUp, noteGame, pickDice, readAlbum, type Album } from "../src/client/album";
import { DICE_LOOKS, DICE_OF } from "../src/client/diceLooks";
import { carryOf } from "../src/room/carry";
import { DICE, type ClientMsg, type Settings } from "../src/room/protocol";
import { Room } from "../src/room/room";

const ALL = CITIES.map((c) => c.id);
const empty = (): Album => readAlbum(null);
const id = (n: number) => n.toString(16).padStart(2, "0").repeat(12);

test("存着什么都读得懂：空的、坏的、不认识的城市、没得到的骰子，都不会出错", () => {
  const fresh = { been: [], own: [], dice: "ivory", seen: [], game: null };
  for (const raw of [null, "", "nonsense", "null", "7", "[]", '{"been":"cairo"}', '{"been":{"0":"cairo"},"own":9,"game":{"at":"now"}}']) assert.deepEqual(readAlbum(raw), fresh, String(raw));
  const a = readAlbum(JSON.stringify({ been: ["cairo", "cairo", "atlantis", 4], own: ["capetown"], seen: ["cairo"], dice: "gold", game: { at: 5, been: ["cairo", "nowhere"] } }));
  // (a city somebody owned is one they've been to)
  assert.deepEqual(a.been, ["cairo", "capetown"]);
  assert.deepEqual(a.own, ["capetown"]);
  assert.equal(a.dice, "ivory", "not earned");
  assert.deepEqual(a.game, { at: 5, been: ["cairo"], own: [] });
  assert.equal(readAlbum(JSON.stringify({ been: ["cairo", "capetown"], dice: "ebony" })).dice, "ebony", "earned");
});

test("每个区域有自己的一副骰子，十副都有样子，名字中英文都不重复", () => {
  assert.deepEqual(Object.keys(DICE_LOOKS).sort(), [...DICE].sort());
  assert.deepEqual(GROUPS.map((g) => DICE_OF[g.id]).sort(), DICE.filter((d) => d !== "ivory" && d !== "gold").sort());
  for (const lang of ["zh", "en"] as const) assert.equal(new Set(DICE.map((d) => DICE_LOOKS[d].name[lang])).size, DICE.length);
});

test("一局里去到的新城市进护照，只进一次；集齐一个区域就得那副骰子，从此用它", () => {
  let { album: a, news } = addTo(empty(), 100, ["cairo"], []);
  assert.deepEqual(news, { been: ["cairo"], own: [], dice: [] });
  assert.deepEqual(a.game, { at: 100, been: [], own: [] });
  // The same game looked at again, as it is at every message: nothing new, and the very same album.
  const again = addTo(a, 100, ["cairo"], []);
  assert.equal(again.news, null);
  assert.equal(again.album, a);
  ({ album: a, news } = addTo(a, 100, ["cairo", "capetown"], ["capetown"]));
  assert.deepEqual(news, { been: ["capetown"], own: ["capetown"], dice: ["ebony"] });
  assert.equal(a.dice, "ebony");
  assert.ok(filled(a, 1));
  assert.deepEqual(gained(a), { been: ["cairo", "capetown"], own: ["capetown"] });
  // Another game: what's gained is counted from its start, and nothing in there is lost.
  ({ album: a, news } = addTo(a, 200, ["cairo"], []));
  assert.equal(news, null);
  assert.deepEqual(gained(a), { been: [], own: [] });
  ({ album: a } = addTo(a, 200, ["cairo", "paris"], []));
  assert.deepEqual(gained(a).been, ["paris"]);
  assert.deepEqual(a.been, ["cairo", "capetown", "paris"]);
});

test("全买过才有纯金的；接下来去哪，说的是差得最少的那个区域", () => {
  assert.deepEqual(nextUp(empty()), { group: 1, missing: ["cairo", "capetown"] });
  const a = { ...empty(), been: ["cairo", "capetown", "tokyo", "beijing"] };
  assert.deepEqual(nextUp(a), { group: 5, missing: ["shanghai"] });
  const all = addTo(empty(), 1, ALL, ALL.slice(0, 21)).album;
  assert.equal(nextUp(all), null);
  assert.equal(earned(all).length, 9);
  const { news } = addTo(all, 1, ALL, ALL);
  assert.deepEqual(news?.dice, ["gold"]);
  assert.deepEqual([...earned({ been: ALL, own: ALL })].sort(), [...DICE].sort());
});

/** A table: `people` phones with a team each (or one phone for all of them), and `computers` computers. */
function table(people: number, computers: number, settings: Partial<Settings> = {}) {
  const clock = { t: Date.UTC(2027, 5, 1) };
  const h = { seed: 11 };
  const room = Room.create("1234", { now: () => clock.t, random: () => random(h) }, { trivia: false, world: false, drops: false, ...settings });
  const on = (n: number, msg: ClientMsg) => {
    room.handle(id(n), msg);
    room.flush();
  };
  for (let n = 1; n <= (settings.hotseat ? 1 : people); n++) room.join(id(n), `key-${n}-secret-xxxx`, { name: `P${n}` });
  for (let n = 1; n <= people; n++) on(settings.hotseat ? 1 : n, { t: "team", op: "create" });
  for (let i = 0; i < computers; i++) on(1, { t: "bot", op: "add", style: "balanced" });
  return { clock, room, on, view: (n = 1) => room.view(id(n)), dice: () => room.view(id(1)).teams.map((t) => t.dice) };
}

test("房间：自己的队换骰子，大家都看得到；别人的队、电脑队、没有的骰子都换不了", () => {
  const t = table(2, 1);
  // (by name: the start puts the teams in another order)
  const of = (v: { teams: { name: string; dice?: string }[] }) => Object.fromEntries(v.teams.map((x) => [x.name, x.dice ?? "ivory"]));
  const now = { P1: "gold", P2: "porcelain", "": "ivory" };
  assert.deepEqual(of(t.view()), { P1: "ivory", P2: "ivory", "": "ivory" });
  t.on(2, { t: "team", op: "dice", dice: "porcelain" });
  assert.deepEqual(of(t.view()), { P1: "ivory", P2: "porcelain", "": "ivory" });
  t.on(2, { t: "team", op: "dice", dice: "diamond" as never });
  t.on(2, { t: "team", op: "dice" } as never);
  assert.deepEqual(of(t.view()), { P1: "ivory", P2: "porcelain", "": "ivory" });
  // In a game too, and into the next one.
  t.on(1, { t: "start" });
  t.on(1, { t: "team", op: "dice", dice: "gold" });
  assert.deepEqual(of(t.view()), now);
  // A game moved to another room, and one saved and read back, keep them.
  const on = carryOf(t.room.st, id(2), t.clock.t)!;
  assert.deepEqual(of(on), now);
  const file = (t.room as unknown as { exportSave(): Parameters<typeof Room.fromSave>[1] }).exportSave();
  const back = Room.fromSave("5678", JSON.parse(JSON.stringify(file)), { now: () => t.clock.t, random: () => 0.5 });
  assert.deepEqual(of(back.view(id(9))), now);
});

test("几个人传一部手机：手机主人的骰子，这几队都用；电脑队不用", () => {
  const t = table(3, 1, { hotseat: true });
  t.on(1, { t: "team", op: "dice", dice: "marble" });
  assert.deepEqual(t.dice(), ["marble", "marble", "marble", "ivory"]);
  assert.equal(myTeams(t.view()).length, 3);
});

test("真的玩一局：护照里是这部手机的队盖过的每一个章、拥有过的每一座城，卖了也还在；别的队的不算", () => {
  const t = table(1, 3, { hotseat: true, mode: "target" });
  t.on(1, { t: "start" });
  const { room } = t;
  room.st.teams.find((x) => !x.bot)!.autoplay = true;
  const g = room.st.game!;
  const mine = g.seats.indexOf(t.view().teams.find((x) => !x.bot)!.id);
  const owned = new Set<string>();
  let news = 0;
  for (let i = 0; i < 40_000 && !g.s.over; i++) {
    t.clock.t = Math.max(t.clock.t + 1, room.nextWake()!);
    room.tick();
    room.flush();
    const v = t.view();
    for (const c of CITIES) if (v.game!.s.deeds[CITY_SPACE[c.id]]?.owner === mine) owned.add(c.id);
    if (noteGame(v)) news++;
  }
  assert.ok(g.s.over);
  const a = album();
  assert.deepEqual([...a.been].sort(), [...new Set([...g.s.ps[mine].stamps, ...owned])].sort());
  assert.deepEqual([...a.own].sort(), [...owned].sort());
  assert.ok(news >= 4 && news <= a.been.length + a.own.length, `${news} times something new`);
  // (and the dice a region filled gives are the ones it throws; another earned pair can be picked, one that isn't can't)
  for (const grp of GROUPS) assert.equal(earned(a).includes(DICE_OF[grp.id]), citiesOf(grp.id).every((c) => a.been.includes(c.id)));
  pickDice("ivory");
  assert.equal(album().dice, "ivory");
  const not = DICE.find((d) => !earned(a).includes(d))!;
  pickDice(not);
  assert.equal(album().dice, "ivory");
});
