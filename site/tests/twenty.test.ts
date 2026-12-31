/*
 * A table of twenty people and a big screen (Steve, 2026-12-31). Run with `npx tsx tests/twenty.test.ts`
 *  1. What a screen keeps between two changes (src/online/same.ts): every part that says the same is the same object.
 *  2. The table in words (RoomEngine.views): what all of them see alike is put into words once, and each gets just what
 *     view() gives, in every game there is, with twenty at the table.
 *  3. Everyone's body is drawn in every colour there is, wherever a game has pictures of its own (docs/ART.md): a colour
 *     without one is a hat and two eyes in the air.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { keep } from "../src/online/same";
import { GAME_BY_ID } from "../src/games/registry";
import { MAX_SEATS, ONLINE_GAMES, ONLINE_MIN } from "../src/shared/protocol";
import { freshRoom, RoomEngine } from "../src/shared/engine/room";
import { SEAT_COLORS } from "../src/shared/looks";

const ok = (s: string) => console.log(`ok   ${s}`);

/* ---------------- 1. what stays ---------------- */

{
  const was = { v: 1, seats: [{ id: "a", on: true }, { id: "b", on: true }], game: { s: { votes: { a: "b" } }, cards: [1, 2] }, night: null };
  const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
  assert.equal(keep(was, copy(was)), was);
  assert.equal(keep(was, { ...copy(was), v: 2 }, "v"), was);
  assert.notEqual(keep(was, { ...copy(was), v: 2 }), was);
  ok("the same table again is the very object it was, and a count that goes up is no news by itself");

  const now = copy(was);
  now.game.s.votes = { a: "b", b: "a" } as typeof now.game.s.votes;
  const next = keep(was, { ...now, v: 2 }, "v");
  assert.deepEqual(next, { ...now, v: 2 });
  assert.equal(next.seats, was.seats);
  assert.equal(next.game.cards, was.game.cards);
  assert.notEqual(next.game, was.game);
  ok("one vote: the game is new, the seats and the cards are not");

  const left = keep(was, { ...copy(was), seats: [{ id: "b", on: true }] });
  assert.deepEqual(left.seats, [{ id: "b", on: true }]);
  const came = keep(was, { ...copy(was), seats: [...copy(was.seats), { id: "c", on: true }] });
  assert.equal(came.seats.length, 3);
  assert.equal(came.seats[1], was.seats[1]);
  ok("somebody goes, somebody comes");

  // (a key that is gone, or is there without a value, isn't the same as one that says something)
  const { night: _, ...without } = copy(was);
  assert.ok(!("night" in keep<object>(was, without)));
  assert.deepEqual(keep<unknown>({ a: [1] }, { a: { 0: 1 } }), { a: { 0: 1 } });
  assert.deepEqual(keep<unknown>({ a: { 0: 1 } }, { a: [1] }), { a: [1] });
  assert.equal(keep<unknown>(null, was), was);
  assert.equal(keep<unknown>(was, null), null);
  assert.equal(keep<unknown>("x", "y"), "y");
  ok("a key that goes, a list that becomes something else, the first table of all");
}

/* ---------------- 2. everybody's words ---------------- */

{
  let t = Date.parse("2026-12-31T20:00:00Z");
  let n = 0;
  const host = { now: () => t, rand: () => ((n = (n * 1103515245 + 12345) % 2147483648), n / 2147483648) };
  const seat = (i: number) => `p${i}`;
  for (const id of ONLINE_GAMES) {
    const g = GAME_BY_ID[id];
    const eng = new RoomEngine(freshRoom("ABCD", t), host as never);
    const people = Math.min(MAX_SEATS, g.maxPlayers);
    for (let i = 0; i < people; i++) assert.equal(eng.hello(seat(i), `N${i}`, i === 0), null);
    assert.ok(people >= ONLINE_MIN[id]);
    eng.act(seat(0), { a: "start", game: id });
    const words = eng.views();
    for (const pid of [...Array.from({ length: people }, (_, i) => seat(i)), "a-screen"]) assert.deepEqual(JSON.parse(words(pid)), JSON.parse(JSON.stringify(eng.view(pid))), `${id}: ${pid}`);
    t += 60_000;
  }
  ok(`in every game (${ONLINE_GAMES.length}), at a full table, each of them hears just what is theirs`);
}

/* ---------------- 3. a body for every colour ---------------- */

{
  assert.equal(SEAT_COLORS.length, MAX_SEATS);
  assert.equal(new Set(SEAT_COLORS).size, MAX_SEATS);
  const art = new URL("../public/art/", import.meta.url);
  let n = 0;
  for (const dir of ["v1/guest", "v1/rogue/seat", "v1/postit", "v1/truth", "v1/awards/who", "undercover/v1/skin", "undercover/v1/arm"]) {
    // what the first colour has, every colour has: "body-0.webp", "0-rest.webp"
    const first = readdirSync(new URL(`${dir}/`, art)).filter((f) => /(^|-)0(-|\.)/.test(f));
    assert.ok(first.length > 0, dir);
    for (const f of first) for (let c = 0; c < SEAT_COLORS.length; c++, n++) assert.ok(existsSync(new URL(`${dir}/${f.replace(/(^|-)0(?=-|\.)/, `$1${c}`)}`, art)), `${dir}/${f}: none for colour ${c}`);
  }
  ok(`${n} pictures of people: every colour is there in every set`);
}
