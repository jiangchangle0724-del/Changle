// A one-phone game moved into a room of friends (邀请好友 in the middle of it): whatever moment it's at, all of it
// comes along and it goes on from there; whoever opened the room is back on their team, their friends take over
// the computer's; and nothing a page could send instead gets in.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "../src/engine";
import { random } from "../src/engine/rng";
import { carryOf, readCarry } from "../src/room/carry";
import type { ClientMsg, Rules, Settings } from "../src/room/protocol";
import { Room } from "../src/room/room";

const id = (n: number) => n.toString(16).padStart(2, "0").repeat(12);
const key = (n: number) => `key-${n}-secret-xxxx`;
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function envOf(seed: number) {
  const clock = { t: 1_700_000_000_000 };
  const h = { seed };
  return { clock, env: { now: () => clock.t, random: () => random(h) } };
}

/** One phone's game with `teams` teams, the first a person's (played by the computer here, as fast as it goes). */
function onePhone(seed: number, teams: number, settings: Partial<Settings> = {}) {
  const { clock, env } = envOf(seed);
  const room = Room.create("DEMO", env, { hotseat: true, ...settings });
  room.join(id(1), key(1), { name: "Steve" });
  const send = (msg: ClientMsg) => {
    room.handle(id(1), msg);
    room.flush();
  };
  send({ t: "team", op: "create" });
  const styles = Object.keys(E.STYLES) as E.StyleId[];
  for (let i = 1; i < teams; i++) send({ t: "bot", op: "add", style: styles[(seed + i) % styles.length] });
  send({ t: "start" });
  const mine = room.st.teams.find((t) => !t.bot)!;
  mine.autoplay = true;
  return {
    clock,
    room,
    send,
    /** On to the next thing that happens. False once the game is over. */
    step() {
      const g = room.st.game!;
      if (g.s.over) return false;
      clock.t = Math.max(clock.t + 1, room.nextWake()!);
      room.tick();
      room.flush();
      return !g.s.over;
    },
    carry: () => copy(carryOf(room.st, id(1), clock.t))!,
  };
}
type Phone = ReturnType<typeof onePhone>;

/** What 邀请好友 posts from that phone. */
const posted = (p: Phone) => {
  const { mode, party, news, trivia, cash, auctions, hideCash, world } = p.room.st.settings;
  return { setup: { rules: { mode, party, news, trivia, cash, auctions, hideCash, world } as Rules, seats: p.room.st.teams.length, computers: [] }, game: p.carry() };
};

/** A room it goes on in, whoever opened it (phone 1) not here yet. */
function moved(setup: unknown, game: unknown, seed = 99, host: number | null = 1) {
  const { clock, env } = envOf(seed);
  const room = Room.create("4321", env, {}, host ? { host: id(host) } : {}, setup, game);
  return {
    clock,
    room,
    view: (n: number) => room.view(id(n)),
    come: (n: number, name = `P${n}`) => assert.ok(room.join(id(n), key(n), { name })),
    send(n: number, msg: ClientMsg) {
      room.handle(id(n), msg);
      return room.flush().direct.flatMap(([, m]) => (m.t === "toast" ? [m.key] : []));
    },
    /** The computer plays everyone to the end. */
    finish() {
      for (const t of room.st.teams) if (!t.bot) t.autoplay = true;
      for (let i = 0; i < 60_000 && !room.st.game!.s.over; i++) {
        clock.t = Math.max(clock.t + 1, room.nextWake()!);
        room.tick();
        room.flush();
      }
      assert.ok(room.st.game!.s.over, "played to the end");
    },
  };
}

/** A state of the rules, as far as a room takes it over: the same however it's written down. */
function table(s: E.GameState) {
  const { cfg: _cfg, seed: _seed, stats, forced: _forced, events: _events, log: _log, ps, stack, world, worldSeen, struck, ...rest } = copy(s);
  const plain = (x: object) => Object.fromEntries(Object.entries(x).filter(([, y]) => y !== false && y !== undefined));
  return {
    ...rest,
    ps: ps.map(({ name: _name, ...p }) => p),
    stack: stack.map(plain),
    world: world ?? null,
    worldSeen: worldSeen ?? [],
    struck: [...new Set(struck ?? [])],
    landings: stats.landings,
    rents: stats.rentByOwner,
  };
}

const MIDDLES = [
  "roll", "permit", "buy", "auction", "debt", "end", "card-route", "card-player", "card-house", "koi", "water", "tango", "tango-reply", "ban", "dance", "scores",
  "mumbai", "peek", "bet", "freeze", "jump", "quiz", "splash", "reverse", "coe", "barrier", "sales", "policy", "silence", "bags",
];

/** Many games, looked at each time they come to something new to decide. */
function* moments(rounds: number, from = 0): Generator<{ p: Phone; kind: string }> {
  const games: [number, Partial<Settings>][] = [
    [4, {}],
    [2, { mode: 60, cash: "low" }],
    [6, { mode: 15, news: true, worldEvery: 60_000 }],
    [5, { news: true, party: true, worldEvery: 90_000, cash: "high" }],
    [3, { mode: 60, auctions: false, trivia: false }],
    [4, { mode: 15, hideCash: true, world: false }],
  ];
  for (let n = from; n < from + rounds * games.length; n++) {
    const [teams, settings] = games[n % games.length];
    const p = onePhone(1000 * Math.floor(n / games.length) + teams * 7 + n, teams, settings);
    let seen = -1;
    do {
      const g = p.room.st.game!;
      if (g.decision !== seen) yield { p, kind: g.s.pending?.k ?? "none" };
      seen = g.decision;
    } while (p.step());
  }
}

test("whatever a one-phone game is in the middle of, all of its table comes along, and it goes on from there", () => {
  const met = new Map<string, number>();
  let i = 0;
  for (const { p, kind } of moments(3)) {
    const s = p.room.st.game!.s;
    const { setup, game } = posted(p);
    met.set(kind, (met.get(kind) ?? 0) + 1);
    assert.ok(JSON.stringify({ host: id(1), setup, game }).length < 6000, "small enough for the door (8 KB, site/worker/guard.ts)");
    const got = readCarry(game, p.room.st.settings.mode, () => s.cfg, 5);
    assert.ok(got, `${kind}: ${JSON.stringify(s.pending)} ${JSON.stringify(s.stack)}`);
    assert.deepEqual(table(got.s), table(s), kind);
    // (whenever it's something new, and now and then, played to its end there)
    if (met.get(kind) === 1 || ++i % 400 === 0) {
      const r = moved(setup, game, i + 1);
      assert.deepEqual(table(r.room.st.game!.s), table(s), kind);
      r.come(1, "Steve");
      r.send(1, { t: "pause", on: false });
      r.finish();
    }
  }
  assert.deepEqual(MIDDLES.filter((k) => !met.has(k)), [], "every kind of moment has been tried");
});

/** The first time a game comes to something like that. */
function at(like: (pd: E.Pending, p: Phone) => boolean) {
  for (const { p } of moments(8)) if (like(p.room.st.game!.s.pending!, p)) return p;
  throw new Error("it never comes to that");
}

test("in the room it stands still: whoever opened it has their team back, friends take the computer's, and the host says go on", () => {
  const p = onePhone(3, 4, { mode: 60 });
  for (let i = 0; i < 60; i++) p.step();
  const was = p.room.st.game!;
  const mine = was.seats.indexOf(p.room.st.teams.find((t) => !t.bot)!.id);
  const { setup, game } = posted(p);
  const r = moved(setup, game);
  const g = () => r.room.st.game!;
  const bots = () => r.room.st.teams.flatMap((t, i) => (t.bot ? [i] : []));
  assert.equal(g().seats.length, 4);
  assert.equal(r.room.st.settings.mode, 60);
  assert.equal(r.room.st.settings.hotseat, false);
  // A friend is quicker than the one who sent the link: their team isn't on offer, and can't be had.
  r.come(2, "Ann");
  assert.equal(r.view(2).phase, "playing");
  assert.deepEqual([r.view(2).game!.gather, r.view(2).game!.paused], [true, true]);
  const kept = r.view(2).teams[mine];
  assert.deepEqual([kept.held, kept.bot, kept.members], [true, null, []]);
  assert.deepEqual(r.send(2, { t: "team", op: "take", team: kept.id }), ["takenAlready"]);
  assert.deepEqual(r.send(2, { t: "team", op: "take", team: r.view(2).teams[bots()[0]].id }), []);
  assert.equal(r.view(2).teams.find((t) => t.id === r.view(2).you.team)!.name, "Ann");
  // The host comes in: back on their team, by the name they go by here, and the host.
  r.come(1, "Steve");
  assert.deepEqual([r.view(1).you.team, r.view(1).you.seats, r.view(1).you.host], [kept.id, [mine], true]);
  assert.deepEqual([r.view(1).teams[mine].name, r.view(1).teams[mine].held, r.view(1).teams[mine].color], ["Steve", false, p.room.st.teams[mine].color]);
  assert.equal(r.view(1).game!.s.ps[mine].cash, was.s.ps[mine].cash);
  r.send(1, { t: "name", name: "蒋常乐" });
  assert.equal(r.view(2).teams[mine].name, "蒋常乐", "a name typed while it waits is the team's too");
  // Nothing moves till the host says so, however long the others take.
  const before = JSON.stringify(g().s);
  const left = g().endsAt! - r.clock.t;
  r.clock.t += 10 * 60_000;
  r.room.tick();
  assert.equal(JSON.stringify(g().s), before);
  assert.deepEqual(r.send(2, { t: "pause", on: false }), ["hostOnly"]);
  assert.equal(r.view(1).game!.gather, true);
  r.send(1, { t: "pause", on: false });
  assert.deepEqual([r.view(1).game!.gather, r.view(1).game!.paused], [false, false]);
  assert.equal(g().endsAt! - r.clock.t, left, "the time spent waiting isn't on the clock");
  // …and from there on names are the players' own, as in any game; somebody later still takes over the next one.
  r.send(1, { t: "name", name: "Steve" });
  assert.equal(r.view(2).teams[mine].name, "蒋常乐");
  r.come(3, "Bo");
  assert.deepEqual(r.send(3, { t: "team", op: "take", team: r.view(3).teams[bots()[0]].id }), []);
  r.finish();
  // Once more: the lobby, as many places as there were teams.
  r.send(1, { t: "again" });
  assert.deepEqual([r.view(1).phase, r.view(1).places, r.view(1).teams.length], ["lobby", 4, 4]);
});

test("the others who were on that phone take their own teams on phones of their own; left alone, the computer plays them", () => {
  const p = onePhone(5, 3);
  p.send({ t: "autoplay", on: false });
  const two = p.room.st.teams.find((t) => t.bot)!;
  two.bot = null;
  two.name = "第 2 队";
  const { setup, game } = posted(p);
  const r = moved(setup, game);
  r.come(1, "Steve");
  const other = r.view(1).teams.find((t) => t.name === "第 2 队")!;
  assert.deepEqual([other.held, other.members], [false, []]);
  r.come(2, "Ann");
  assert.deepEqual(r.send(2, { t: "team", op: "take", team: other.id }), []);
  assert.deepEqual([r.view(1).teams.find((t) => t.id === other.id)!.name, r.view(2).you.team], ["Ann", other.id]);
  r.come(3, "Bo");
  assert.deepEqual(r.send(3, { t: "team", op: "take", team: other.id }), ["takenAlready"]);
  // (nobody on it: fifteen seconds in, the computer covers for it, as for any phone that's gone)
  const alone = moved(setup, game);
  alone.come(1);
  alone.send(1, { t: "pause", on: false });
  const seat = alone.view(1).teams.findIndex((t) => t.name === "第 2 队");
  assert.equal(alone.view(1).teams[seat].covered, false);
  alone.clock.t += 16_000;
  alone.room.tick();
  assert.equal(alone.view(1).teams[seat].covered, true);
});

test("Rio's dance waits for the team as it is when the game goes on: a friend who took it over gets ready first", () => {
  const p = at((x, { room }) => x.k === "scores" && !!room.st.teams.find((t) => t.id === room.st.game!.seats[x.dancer])!.bot);
  const { setup, game } = posted(p);
  const pd = p.room.st.game!.s.pending as Extract<E.Pending, { k: "scores" }>;
  const go = (friend: boolean) => {
    const r = moved(setup, game);
    r.come(1, "Steve");
    const team = r.view(1).teams[pd.dancer];
    if (friend) {
      r.come(2, "Ann");
      assert.deepEqual(r.send(2, { t: "team", op: "take", team: team.id }), []);
    }
    r.clock.t += 60_000;
    r.send(1, { t: "pause", on: false });
    return { dance: r.view(1).game!.dance!, now: r.clock.t };
  };
  const alone = go(false);
  const with2 = go(true);
  assert.deepEqual([alone.dance.short, alone.dance.at], [true, alone.now], "the computer's: the short one, at once");
  assert.deepEqual([with2.dance.short, with2.dance.at], [false, null], "a person's: a card with Start");
});

test("gone broke, its player comes along to watch, and may take over a team like anyone", () => {
  const p = onePhone(1, 4);
  const g = p.room.st.game!;
  const mine = g.seats.indexOf(p.room.st.teams.find((t) => !t.bot)!.id);
  while (g.s.turn !== mine || g.s.pending?.k !== "roll") p.step();
  g.s.pending = { k: "debt", who: mine, amount: 900_000, to: -1 };
  p.step();
  while (!g.s.ps[mine].out) p.step();
  const { setup, game } = posted(p);
  assert.equal(game.me, null);
  const r = moved(setup, game);
  r.come(1, "Steve");
  assert.deepEqual([r.view(1).you.team, r.view(1).you.host], [null, true]);
  assert.deepEqual(r.send(1, { t: "team", op: "take", team: r.view(1).teams[mine].id }), ["takenAlready"], "not the one that's out");
  assert.deepEqual(r.send(1, { t: "team", op: "take", team: r.view(1).teams.find((t) => t.bot)!.id }), []);
  assert.equal(r.view(1).you.seats.length, 1);
  assert.equal(p.carry().me, null);
});

test("no game, one that's over, or something that isn't one: nothing to go on with", () => {
  const p = onePhone(2, 3);
  const { setup, game } = posted(p);
  const { mode } = p.room.st.settings;
  const cfg = () => p.room.st.game!.s.cfg;
  assert.ok(readCarry(game, mode, cfg, 1));
  for (const x of [null, undefined, 0, "x", [], {}, { teams: [] }, { ...game, s: null }, { ...game, teams: game.teams.slice(1) }, { ...game, me: 7 }]) assert.equal(readCarry(x, mode, cfg, 1), null);
  assert.equal(readCarry(game, 60, cfg, 1), null, "a game by the clock says what's left on it");
  const wrong = (change: (g: typeof game) => void) => {
    const g = copy(game);
    change(g);
    return readCarry(g, mode, cfg, 1);
  };
  assert.equal(wrong((g) => (g.s.ps[0].cash = -5)), null);
  assert.equal(wrong((g) => (g.s.ps[0].cash = 1.5)), null);
  assert.equal(wrong((g) => (g.s.ps[0].keep = ["koi", "koi"])), null);
  assert.equal(wrong((g) => (g.s.fx.permits = 1)), null, "two car permits in all");
  assert.equal(wrong((g) => (g.s.deeds[0] = { owner: 0, houses: 0, mort: false })), null, "Departure is nobody's");
  assert.equal(wrong((g) => (g.s.deeds[1] = { owner: -1, houses: 5, mort: false })), null);
  assert.equal(wrong((g) => (g.s.pending = { k: "koi", who: 0, rent: 100, to: -1 })), null, "no such card in hand");
  assert.equal(wrong((g) => (g.s.pending = null)), null);
  assert.equal(wrong((g) => (g.s.pending = { k: "card-house", who: 0, card: "review" })), null, "a question with no answer: the game would wait for ever");
  // (what a game can do without is left out)
  assert.ok(wrong((g) => ((g.tally as unknown) = "x")));
  assert.deepEqual(wrong((g) => ((g.asked as unknown[]) = ["cairo-01", 5, "nothing"]))!.asked, ["cairo-01"]);
  // The room of a page that sent one of those has no game in it (the server turns it down: worker.ts).
  assert.equal(moved(setup, { ...game, s: null }).room.st.game, null);
  assert.equal(moved(setup, undefined).room.st.game, null);
  // Over: nothing's sent at all.
  while (p.step());
  assert.equal(carryOf(p.room.st, id(1), p.clock.t), null);
});

test("junk anywhere in what a page sends: all of it is turned down, or it's a game that's played to its end", () => {
  const h = { seed: 4 };
  const pick = <T>(xs: T[]) => xs[Math.floor(random(h) * xs.length)];
  const junk = [null, -1, 0, 1, 3, 6, 10, 24, 39, 40, 1e9, 1.5, "x", true, false, [], {}, "roll", "koi", "land", "__proto__", { t: "card", p: 0, deck: "journey" }, { t: "pay", p: 0, amount: 9, to: 1 }];
  type Way = (string | number)[];
  const ways = (x: unknown, to: Way = []): Way[] =>
    x === null || typeof x !== "object" ? [to] : [to, ...Object.entries(x).flatMap(([k, y]) => ways(y, [...to, k]))];
  let taken = 0;
  let tried = 0;
  for (const { p, kind } of moments(1, 7)) {
    if (random(h) > (kind === "roll" || kind === "end" ? 0.02 : 0.2)) continue;
    const { setup, game } = posted(p);
    const all = ways(game).filter((w) => w.length > 1);
    for (let n = 0; n < 6; n++) {
      const bad = copy(game);
      const way = pick(all);
      const last = way[way.length - 1];
      const box = way.slice(0, -1).reduce((o: Record<string, unknown>, k) => o[k] as Record<string, unknown>, bad as unknown as Record<string, unknown>);
      box[last] = copy(pick(junk));
      tried += 1;
      const r = moved(setup, bad, n + 1);
      if (!r.room.st.game) continue;
      taken += 1;
      r.come(1);
      r.send(1, { t: "pause", on: false });
      r.finish();
      for (const q of r.room.st.game.s.ps) assert.ok(Number.isInteger(q.cash) && q.cash >= 0);
    }
  }
  assert.ok(tried > 200 && taken > 10 && taken < tried / 2, `${taken} of ${tried}`);
});

test("a room is woken when there's something to do, not over and over while a world event's card is up", () => {
  const p = onePhone(11, 4, { mode: 15, worldEvery: 60_000 });
  let idle = 0;
  let worst = 0;
  const { room, clock } = p;
  while (!room.st.game!.s.over) {
    clock.t = Math.max(clock.t + 5, room.nextWake()!);
    room.tick();
    idle = room.flush().changed ? 0 : idle + 1;
    worst = Math.max(worst, idle);
  }
  assert.ok(room.st.game!.worldCount! > 3);
  assert.ok(worst <= 2, `woken ${worst} times in a row for nothing`);
});
