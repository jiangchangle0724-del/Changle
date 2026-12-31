// Playing with friends who are somewhere else (邀请好友): a room opened as the one-phone game's start page was
// set, people who come in taking the computers' places, whoever opened it having it back, a late friend
// playing on for a computer team; and the one-phone game put away and taken up again.
import assert from "node:assert/strict";
import { test } from "node:test";
import { random } from "../src/engine/rng";
import { MAX_TEAMS, type ClientMsg, type RoomView } from "../src/room/protocol";
import { HOST_HOLD, Room, type RoomState } from "../src/room/room";
import { readSetup } from "../src/room/setup";

const id = (n: number) => n.toString(16).padStart(2, "0").repeat(12);
const key = (n: number) => `key-${n}-secret-xxxx`;
/** What 邀请好友 sends from a start page left as it opens: this player and three computer teams. */
const USUAL = {
  rules: { mode: 15, cash: "high", trivia: false, auctions: false },
  seats: 4,
  computers: [
    { style: "balanced", color: 1 },
    { style: "gambler", color: 2 },
    { style: "tycoon", color: 3 },
  ],
};

function open(setup: unknown = USUAL, host = 1) {
  const clock = { t: 1_700_000_000_000 };
  const h = { seed: 7 };
  const room = Room.create("1234", { now: () => clock.t, random: () => random(h) }, { inOrder: true, speed: 0.05 }, host ? { host: id(host) } : {}, setup);
  const toasts: [string, string][] = [];
  const flush = () => {
    for (const [who, msg] of room.flush().direct) if (msg.t === "toast") toasts.push([who, msg.key]);
  };
  return {
    clock,
    room,
    toasts,
    view: (n: number): RoomView => room.view(id(n)),
    send(n: number, msg: ClientMsg) {
      room.handle(id(n), msg);
      flush();
    },
    /** A phone opens the link, and its lobby asks for a team, as every phone's does. */
    come(n: number, name = `P${n}`, color?: number) {
      assert.ok(room.join(id(n), key(n), { name }));
      if (!room.st.game) room.handle(id(n), { t: "team", op: "create", color });
      flush();
    },
    teams: () => room.st.teams.map((t) => (t.bot ? `${t.bot}:${t.color}` : `${t.name}:${t.color}`)),
  };
}

test("a room is set up as the start page was, and nothing else a page says gets in", () => {
  const { room, view, come } = open();
  come(1);
  assert.deepEqual(
    { mode: room.st.settings.mode, cash: room.st.settings.cash, trivia: room.st.settings.trivia, auctions: room.st.settings.auctions, party: room.st.settings.party, hotseat: room.st.settings.hotseat },
    { mode: 15, cash: "high", trivia: false, auctions: false, party: false, hotseat: false },
  );
  assert.equal(view(1).places, 4);
  assert.equal(readSetup(null), null);
  assert.equal(readSetup("four teams"), null);
  const odd = readSetup({
    rules: 5,
    seats: 99,
    computers: [{ style: "balanced", color: 1 }, { style: "balanced", color: 1 }, { style: "constructor", color: 2 }, { style: "saver", color: 9 }, null, "x", { style: "saver", color: 0 }],
  })!;
  assert.deepEqual(odd.computers, [{ style: "balanced", color: 1 }], "one look each, styles there are (and no more than fit)");
  assert.equal(odd.seats, 2);
  assert.equal(readSetup({ seats: 2, computers: USUAL.computers })!.seats, 4, "always a place for whoever opens it");
  const { room: plain } = open({ rules: { mode: 7, party: "yes", hotseat: true, speed: 0.01, dice: [6, 6] }, seats: 3 });
  assert.equal(plain.st.settings.mode, "target");
  assert.equal(plain.st.settings.party, false);
  assert.equal(plain.st.settings.hotseat, false);
  assert.equal(plain.st.settings.speed, 0.05);
  assert.equal(plain.st.settings.dice, undefined);
  // (a room opened any other way has no number of its own)
  assert.equal(open(null).view(1).places, null);
});

test("friends who come in take the computers' places, whoever opened it first; more than it was set for are welcome too", () => {
  const { come, teams, toasts, room, view } = open();
  come(1, "Steve");
  assert.deepEqual(teams(), ["Steve:0", "balanced:1", "gambler:2", "tycoon:3"]);
  come(2, "Ann");
  assert.deepEqual(teams(), ["Steve:0", "Ann:3", "balanced:1", "gambler:2"], "the last computer team makes way, its look goes to the friend");
  come(3, "Bo");
  come(4, "Cy");
  assert.deepEqual(teams(), ["Steve:0", "Ann:3", "Bo:2", "Cy:1"]);
  come(5, "Di");
  come(6, "Ed");
  assert.equal(room.st.teams.length, MAX_TEAMS);
  // Six teams of people: from there on they go in together, the smallest team first, four to a team: a full table at changle.ca, twenty people, is in.
  come(7, "Fay");
  come(8, "Gus");
  assert.equal(room.st.teams.length, MAX_TEAMS);
  const on = (n: number) => room.st.teams.findIndex((t) => t.id === view(n).you.team);
  assert.deepEqual([on(1), on(7), on(2), on(8)], [0, 0, 1, 1]);
  const sizes = () => room.st.teams.map((t) => view(1).teams.find((x) => x.id === t.id)!.members.length);
  for (let n = 9; n <= 20; n++) come(n);
  assert.deepEqual(sizes(), [4, 4, 3, 3, 3, 3]);
  for (let n = 21; n <= 24; n++) come(n);
  assert.deepEqual(sizes(), [4, 4, 4, 4, 4, 4]);
  assert.deepEqual(toasts, []);
  come(25);
  assert.deepEqual(toasts, [[id(25), "tableFull"]]);
  assert.equal(view(25).you.team, null);
  // (the same phone asking again, a tap gone twice, doesn't take a second place)
  const two = open();
  two.come(1);
  two.come(2);
  two.send(2, { t: "team", op: "create" });
  assert.equal(two.room.st.teams.filter((t) => t.bot).length, 2);
});

test("a start page with two people on it keeps a seat for a friend: they're one more, no computer goes", () => {
  const { come, teams, view } = open({ ...USUAL, computers: USUAL.computers.slice(0, 2) });
  come(1, "Steve");
  assert.equal(view(1).places! - view(1).teams.length, 1);
  come(2, "Ann");
  assert.deepEqual(teams(), ["Steve:0", "Ann:3", "balanced:1", "gambler:2"]);
});

test("a full table opened any other way makes room for a person too; a table of people is full", () => {
  const { come, send, teams, toasts, room } = open(null);
  come(1, "Steve");
  for (let i = 0; i < 5; i++) send(1, { t: "bot", op: "add" });
  assert.equal(room.st.teams.length, MAX_TEAMS);
  come(2, "Ann");
  assert.deepEqual(teams().map((x) => x.split(":")[0]), ["Steve", "balanced", "balanced", "balanced", "balanced", "Ann"]);
  assert.deepEqual(toasts, []);
});

test("a phone asks for the traveler it had last: a computer team gives it up, a person doesn't", () => {
  const { come, teams } = open();
  come(1, "Steve", 2);
  assert.deepEqual(teams(), ["Steve:2", "balanced:1", "gambler:0", "tycoon:3"]);
  come(2, "Ann", 2);
  assert.deepEqual(teams(), ["Steve:2", "Ann:3", "balanced:1", "gambler:0"]);
  come(3, "Bo", 1);
  assert.deepEqual(teams(), ["Steve:2", "Ann:3", "Bo:1", "balanced:0"]);
});

test("whoever opened the room has it back when they're back, however long they were gone", () => {
  const { come, room, view, clock, send } = open();
  // The friend is quicker than the one who sent the link: they wait for the host…
  come(2, "Ann");
  assert.equal(view(2).you.host, false);
  // …and once the host's been away too long, anyone here can start.
  clock.t += HOST_HOLD + 1;
  send(2, { t: "ping" });
  assert.equal(view(2).you.host, true);
  come(1, "Steve");
  assert.equal(view(1).you.host, true);
  assert.equal(view(2).you.host, false);
  // Off in another app for five minutes, with the friend here all along.
  room.leave(id(1));
  clock.t += 5 * 60_000;
  send(2, { t: "ping" });
  assert.equal(view(2).you.host, true);
  assert.ok(room.join(id(1), key(1)));
  assert.equal(view(1).you.host, true);
  // (a room whose opener isn't known goes on as it did: the role stays with who has it)
  const plain = open(null, 0);
  plain.come(1);
  plain.come(2);
  plain.room.leave(id(1));
  plain.clock.t += 5 * 60_000;
  plain.send(2, { t: "ping" });
  assert.ok(plain.room.join(id(1), key(1)));
  assert.equal(plain.view(2).you.host, true);
});

test("a friend who comes in once the game is on plays on for a computer team: its money, its cities, its turn", () => {
  const { come, send, room, view, clock, toasts } = open({ ...USUAL, seats: 3, computers: USUAL.computers.slice(0, 2) });
  come(1, "Steve");
  send(1, { t: "start" });
  assert.equal(room.st.teams.length, 3);
  const g = room.st.game!;
  g.s.ps[1].cash = 1234;
  g.s.deeds[1] = { owner: 1, houses: 0, mort: false };
  come(2, "Ann");
  assert.equal(view(2).you.team, null);
  assert.deepEqual(view(2).you.seats, []);
  const bot = view(2).teams.find((t) => t.seat === 1)!;
  assert.equal(bot.bot, "balanced");
  send(2, { t: "team", op: "take", team: bot.id });
  assert.deepEqual(view(2).you.seats, [1]);
  const team = view(2).teams.find((t) => t.seat === 1)!;
  assert.deepEqual([team.bot, team.name, team.color, team.covered], [null, "Ann", 1, false]);
  assert.equal(view(2).game!.s.ps[1].cash, 1234);
  assert.equal(room.st.feed.at(-1)!.t, "took");
  // Her turn is hers: the computer doesn't throw for her, she does.
  g.s.turn = 1;
  g.s.pending = { k: "roll", who: 1, jail: false };
  g.decision += 1;
  clock.t += 2_000;
  room.tick();
  assert.equal(room.st.game!.s.pending?.k, "roll");
  send(2, { t: "act", d: g.decision, a: {} });
  assert.notEqual(room.st.game!.decision, 0);
  assert.ok(room.st.feed.some((f) => f.t === "game" && f.e.t === "roll" && f.e.p === 1));
  // One each, and only a computer's.
  const other = view(2).teams.find((t) => t.seat === 2)!;
  send(2, { t: "team", op: "take", team: other.id });
  assert.equal(view(2).teams.find((t) => t.seat === 2)!.bot, "gambler");
  come(3, "Bo");
  send(3, { t: "team", op: "take", team: bot.id });
  assert.deepEqual(toasts.at(-1), [id(3), "takenAlready"]);
  assert.equal(view(3).you.team, null);
  room.st.game!.s.ps[2].out = true;
  send(3, { t: "team", op: "take", team: other.id });
  assert.equal(view(3).you.team, null, "a team that's out of the game is no use to anybody");
  // Gone again, the computer covers for her as for anyone.
  room.leave(id(2));
  clock.t += 60_000;
  assert.equal(view(1).teams.find((t) => t.seat === 1)!.covered, true);
});

test("before the game there's nothing to take over", () => {
  const { come, send, view } = open();
  come(1);
  assert.ok(view(1));
  const bot = view(1).teams.find((t) => t.bot)!;
  send(1, { t: "team", op: "leave" });
  send(1, { t: "team", op: "take", team: bot.id });
  assert.equal(view(1).teams.find((t) => t.id === bot.id)!.bot, bot.bot);
});

test("one phone's game put away stands still: its clock and every other go on from there", () => {
  const clock = { t: 1_700_000_000_000 };
  const h = { seed: 3 };
  const env = { now: () => clock.t, random: () => random(h) };
  const room = Room.create("DEMO", env, { hotseat: true, mode: 15, inOrder: true });
  room.join(id(1), key(1), { name: "我" });
  room.handle(id(1), { t: "team", op: "create" });
  room.handle(id(1), { t: "team", op: "create" });
  room.handle(id(1), { t: "bot", op: "add" });
  room.handle(id(1), { t: "start" });
  const ends = room.st.game!.endsAt!;
  const world = room.st.game!.worldAt!;
  // An hour later, on a page opened afresh.
  const kept = JSON.parse(JSON.stringify(room.st)) as RoomState;
  const left = clock.t;
  clock.t += 3_600_000;
  const again = new Room(kept, env);
  again.presence([]);
  assert.ok(again.join(id(1), key(1)));
  again.cameBack(left);
  assert.equal(again.st.game!.endsAt! - ends, 3_600_000);
  assert.equal(again.st.game!.worldAt! - world, 3_600_000);
  again.tick();
  assert.equal(again.st.game!.timeUp, false);
  // (paused, it stood still anyway: resumed, it's moved on once, not twice)
  again.handle(id(1), { t: "pause", on: true });
  const at = clock.t;
  clock.t += 60_000;
  again.cameBack(at);
  again.handle(id(1), { t: "pause", on: false });
  assert.equal(again.st.game!.endsAt! - ends, 3_660_000);
  // Over, and another: everyone who played on this phone still does.
  again.st.game!.s.over = true;
  again.handle(id(1), { t: "again" });
  assert.equal(again.st.game, null);
  assert.deepEqual(again.st.teams.map((t) => !!t.bot).sort(), [false, false, true]);
});
