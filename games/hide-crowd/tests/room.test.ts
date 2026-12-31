import assert from "node:assert/strict";
import test from "node:test";
import { ARENA, BIKE_MS, BITE_MS, LIGHT_SWITCHES, MATCH_MS, MAX_PLAYERS, READY_MS, SCORE_TO_WIN, SIMULATION_STEP_MS, STALLS, STUN_MS, SWITCH_DELAY_MS, TAGGER_SHOWN_MS, THIN_MS, characterForOwner, rideBike } from "../src/engine";
import { FLAVOURS } from "../src/client/dango";
import { HOST_GRACE, HOST_HOLD, Room } from "../src/room/room";

const first = "player-one";
const second = "player-two";
const third = "player-three";
const screen = "screen-one";

function twoPlayerRoom() {
  const room = Room.create("1234", 0, 1, {}, {});
  assert.equal(room.join(first, "Ari", "en", "player", 1), "ok");
  assert.equal(room.join(second, "Bo", "zh", "player", 2), "ok");
  return room;
}

/** Put two players face to face, everyone else far away, and let the first punch. */
function tag(room: Room, attacker: string, target: string, at: number) {
  const game = room.st.game!;
  const actor = characterForOwner(game, attacker)!;
  const victim = characterForOwner(game, target)!;
  actor.x = 40;
  actor.y = 28;
  actor.facing = 0;
  victim.x = 46;
  victim.y = 28;
  for (const other of game.characters) if (other !== actor && other !== victim) Object.assign(other, { x: 8, y: 8 });
  room.handle(attacker, { t: "punch" }, at);
  room.advance(at + 170);
}

test("the first player becomes host, and a host who drops hands over after a grace period", () => {
  const room = twoPlayerRoom();
  assert.equal(room.view(first, "player", 3).you.host, true);
  room.presence(first, false, 4);
  assert.equal(room.view(second, "player", 5).you.host, false, "a reload doesn't cost the host the role");
  room.claimHost(4 + HOST_GRACE + 1);
  assert.equal(room.view(second, "player", 5 + HOST_GRACE).you.host, true);
  assert.equal(room.info(5).players, 2);
});

test("a room opened from a changle.ca table keeps the table's host, its code and its own penalty", () => {
  const room = Room.create("5678", 0, 2, { host: "0123456789abcdef01234567", table: "ABCD", penalty: "10 squats" }, {});
  assert.equal(room.join(second, "Bo", "zh", "player", 10), "ok");
  assert.equal(room.view(second, "player", 11).you.host, false, "the table's host has a while to arrive");
  assert.equal(room.join("0123456789abcdef01234567", "Steve", "zh", "player", 20), "ok");
  const view = room.view("0123456789abcdef01234567", "player", 21);
  assert.equal(view.you.host, true);
  assert.equal(view.table, "ABCD");
  assert.equal(view.settings.custom, "10 squats");
  // a host who never comes: after the hold, the next player in
  const late = Room.create("5679", 0, 2, { host: "0123456789abcdef01234567", table: "ABCD" });
  late.join(second, "Bo", "zh", "player", 10);
  late.claimHost(HOST_HOLD + 1);
  assert.equal(late.view(second, "player", HOST_HOLD + 2).you.host, true);
  // and nonsense is ignored
  const odd = Room.create("5680", 0, 2, { host: "<script>", table: "toolong", penalty: 42 });
  assert.equal(odd.st.hostId, null);
  assert.equal(odd.st.table, null);
  assert.equal(odd.st.settings.custom, "");
});

test("only the host starts and the server requires at least two online players", () => {
  const room = Room.create("4321", 0, 2, {}, {});
  room.join(first, "Ari", "en", "player", 1);
  room.handle(first, { t: "start" }, 2);
  assert.equal(room.st.game, null);
  room.join(second, "Bo", "en", "player", 3);
  room.handle(second, { t: "start" }, 4);
  assert.equal(room.st.game, null);
  room.handle(first, { t: "start" }, 5);
  assert.equal(room.view(first, "player", 6).game?.phase, "playing");
  assert.equal(room.view(first, "player", 6).round, 1);
});

test("movement frames coalesce to simulation ticks and stale input brakes to rest", () => {
  const room = twoPlayerRoom();
  room.handle(first, { t: "start" }, 3);
  const player = characterForOwner(room.st.game!, first)!;
  const startX = player.x;
  room.handle(first, { t: "move", x: 1, y: 0 }, 10);
  assert.equal(room.st.game!.lastTickAt, 3);
  assert.equal(player.x, startX);
  room.advance(3 + SIMULATION_STEP_MS);
  const moving = characterForOwner(room.st.game!, first)!;
  assert.ok(moving.x > startX || moving.velocity.x > 0);
  room.advance(400);
  const stopped = characterForOwner(room.st.game!, first)!;
  assert.equal(room.st.inputs[first], undefined);
  assert.ok(stopped.velocity.x < moving.velocity.x || stopped.velocity.x === 0);
});

test("players vote for an arena and the winning rule starts for every screen; no votes takes turns", () => {
  const room = twoPlayerRoom();
  room.handle(first, { t: "vote", arena: "metro" }, 3);
  room.handle(second, { t: "vote", arena: "metro" }, 4);
  room.handle(first, { t: "vote", arena: "gallery" }, 5);
  assert.deepEqual(room.view(first, "player", 6).arenaVotes, { plaza: 0, metro: 1, gallery: 1, market: 0 });
  assert.equal(room.view(first, "player", 6).you.vote, "gallery");
  room.handle(first, { t: "start" }, 7);
  assert.ok(["metro", "gallery"].includes(room.view(second, "player", 8).game!.arena));
  // (one place at a time, with nobody voting: each round goes to the next place)
  const quiet = twoPlayerRoom();
  quiet.handle(first, { t: "match", on: false }, 9);
  const arenas: string[] = [];
  for (let round = 0; round < 5; round++) {
    quiet.handle(first, { t: "start" }, 10 + round * (MATCH_MS + 20_000));
    arenas.push(quiet.st.game!.arena);
    quiet.advance(10 + round * (MATCH_MS + 20_000) + MATCH_MS + 5_000);
  }
  assert.deepEqual(arenas, ["plaza", "metro", "gallery", "market", "plaza"]);
});

test("a match: three places in a row, the lobby's pick first, the points adding up; then a winner and its titles", () => {
  const room = twoPlayerRoom();
  room.join(third, "Cy", "en", "player", 3);
  room.handle(first, { t: "vote", arena: "market" }, 4);
  assert.equal(room.view(first, "player", 5).settings.match, true, "a match unless the host turns it off");
  let at = 10;
  const places: string[] = [];
  for (let index = 1; index <= 3; index++) {
    room.handle(first, { t: "start" }, at);
    places.push(room.st.game!.arena);
    assert.deepEqual(room.view(second, "player", at + 1).match, { index, of: 3 }, `place ${index} of 3 while it's on`);
    // Ari tags Bo once a round; in the second, Cy tags Bo twice
    tag(room, first, second, at + 20);
    if (index === 2) {
      for (const step of [1, 2]) {
        room.advance(at + 20 + step * (170 + STUN_MS + 100));
        tag(room, third, second, at + 20 + step * (170 + STUN_MS + 100));
      }
    }
    at += MATCH_MS + 1_000;
    room.advance(at);
    const view = room.view(first, "player", at);
    assert.equal(view.phase, "over");
    assert.equal(view.result!.match!.index, index);
    assert.equal(view.result!.match!.done, index === 3);
    assert.equal(view.result!.match!.next, index === 3 ? null : room.st.match!.places[index]);
    at += 1_000;
  }
  assert.equal(places[0], "market", "the lobby's pick first");
  assert.equal(new Set(places).size, 3, "three different places");
  const end = room.view(first, "player", at);
  const totals = Object.fromEntries(end.players.map((player) => [player.name, player.total]));
  assert.deepEqual(totals, { Ari: 3, Bo: 0, Cy: 2 });
  assert.equal(end.result!.match!.winner, "Ari");
  assert.equal(end.result!.match!.youWon, true);
  assert.equal(room.view(third, "player", at).result!.match!.youWon, false);
  const titles = Object.fromEntries(end.result!.match!.awards.map((item) => [item.name, item.award]));
  assert.equal(titles.Cy, "double", "Cy's two in a row, in the second place");
  assert.equal(titles.Bo, "punchingBag");
  // the next start is a new match
  room.handle(first, { t: "start" }, at);
  assert.deepEqual(room.view(first, "player", at + 1).match, { index: 1, of: 3 });
  assert.equal(room.view(first, "player", at + 1).players.find((player) => player.name === "Ari")!.total, 0);
});

test("one place at a time, the host's choice: no match, no totals; back to the lobby ends a match", () => {
  const room = twoPlayerRoom();
  room.handle(second, { t: "match", on: false }, 3);
  assert.equal(room.view(first, "player", 4).settings.match, true, "only the host can turn it off");
  room.handle(first, { t: "match", on: false }, 5);
  room.handle(first, { t: "start" }, 10);
  room.advance(10 + MATCH_MS + 1_000);
  const view = room.view(first, "player", 10 + MATCH_MS + 1_000);
  assert.equal(view.match, null);
  assert.equal(view.result!.match, null);
  assert.equal(view.players[0].total, undefined);
  // with a match on, the lobby ends it
  room.handle(first, { t: "match", on: true }, 10 + MATCH_MS + 2_000);
  room.handle(first, { t: "start" }, 10 + MATCH_MS + 3_000);
  room.advance(10 + 2 * MATCH_MS + 4_000);
  assert.equal(room.view(first, "player", 10 + 2 * MATCH_MS + 4_000).result!.match!.index, 1);
  room.handle(first, { t: "lobby" }, 10 + 2 * MATCH_MS + 5_000);
  assert.equal(room.st.match, null);
});

test("the big screen sees the crowd and the scores but never who is a player", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "start" }, 4);
  room.handle(first, { t: "move", x: 1, y: 0 }, 5);
  room.advance(4 + SIMULATION_STEP_MS);
  const tv = room.view(screen, "screen", 60);
  const phone = room.view(first, "player", 60);
  assert.equal(tv.game!.avatars.some((avatar) => avatar.me), false, "no body is marked on the big screen");
  assert.equal([...tv.game!.avatars, ...phone.game!.avatars].some((avatar) => avatar.n !== undefined || avatar.w), false, "nobody is named while the round is on");
  assert.equal(tv.game!.me, null);
  assert.equal(phone.game!.avatars.filter((avatar) => avatar.me).length, 1, "a phone sees its own body");
  const text = JSON.stringify(tv);
  for (const secret of [first, second, "human-", "npc-", "ownerId", "kind", "maxSpeed"]) assert.equal(text.includes(secret), false, `the big screen's view has no ${secret}`);
  // a phone learns nothing about the others either: the same fields for every body, in a shuffled order
  const keys = new Set(phone.game!.avatars.map((avatar) => Object.keys(avatar).filter((key) => key !== "me").sort().join(",")));
  assert.equal(keys.size, 1);
  assert.equal(JSON.stringify(phone).includes(second), false);
  // the order the bodies come in doesn't put the players first
  const playersAt = room.st.game!.characters.map((character, index) => (character.kind === "player" ? index : -1)).filter((index) => index >= 0);
  assert.notDeepEqual(playersAt, [0, 1]);
});

test("a tag scores, the tagged player slips into the crowd, and the round ends in a penalty for the most spotted", () => {
  const room = twoPlayerRoom();
  room.join(third, "Cy", "en", "player", 3);
  room.handle(first, { t: "start" }, 10);
  let at = 20;
  for (let hit = 0; hit < SCORE_TO_WIN; hit++) {
    tag(room, first, second, at);
    at += 170 + STUN_MS + 50;
    room.advance(at);
  }
  const view = room.view(first, "player", at);
  assert.equal(view.phase, "over");
  assert.equal(view.result?.winner, "Ari");
  assert.equal(view.result?.youWon, true);
  assert.deepEqual(view.result?.penalty, { kind: "sip", who: ["Bo"], seats: [1], times: SCORE_TO_WIN });
  assert.equal(view.result?.winnerSeat, 0);
  // the titles: five in a row is a penta (ahead of the sharpest eye), the most spotted, the one never spotted
  const titles = Object.fromEntries(view.result!.awards.map((item) => [item.name, item.award]));
  assert.equal(titles.Ari, "penta");
  assert.equal(titles.Bo, "punchingBag");
  assert.equal(titles.Cy, "ghost");
  assert.equal(view.result!.awards.find((item) => item.name === "Ari")?.you, true);
  assert.equal(view.players.find((player) => player.name === "Bo")?.tagged, SCORE_TO_WIN);
  // the round is over: every screen finds out who was who (by name, nothing else), and the winner dances
  const named = view.game!.avatars.filter((avatar) => avatar.n !== undefined);
  assert.deepEqual(named.map((avatar) => avatar.n).sort(), ["Ari", "Bo", "Cy"]);
  assert.equal(named.filter((avatar) => avatar.w).length, 1);
  assert.deepEqual([named.find((avatar) => avatar.w)?.n, named.find((avatar) => avatar.w)?.p], ["Ari", "dance"]);
  assert.equal(JSON.stringify(view.game).includes(second), false, "still no ids");
  const events = room.st.game!.events.map((event) => event.t);
  assert.ok(events.includes("hide"), "the tagged player slipped away");
  // the host can switch penalties off for the next round
  room.handle(first, { t: "penalties", on: false }, at + 1);
  room.handle(first, { t: "start" }, at + 2);
  room.advance(at + 2 + MATCH_MS + 5_000);
  assert.equal(room.view(first, "player", at + MATCH_MS + 5_003).result?.penalty, null);
});

test("a tag names the other player on the two phones it concerns, and the tagged phone sees, for a moment, the body that did it", () => {
  const room = twoPlayerRoom();
  room.join(third, "Cy", "en", "player", 3);
  room.handle(first, { t: "start" }, 10);
  const at = 20;
  tag(room, first, second, at);
  const now = at + 200;
  const event = (viewer: string) => room.view(viewer, "player", now).game!.events.find((item) => item.t === "tag")!;
  assert.equal(event(second).onYou, true);
  assert.equal(event(second).name, "Ari", "the tagged phone hears who did it");
  assert.equal(event(first).byYou, true);
  assert.equal(event(first).name, "Bo", "the tagger's phone hears whom");
  assert.equal(event(third).name, undefined, "nobody else hears a name");
  assert.equal(room.view(screen, "screen", now).game?.events.some((item) => item.name !== undefined) ?? false, false);
  // the tagger's body is named on the tagged phone (in the shuffled list, where the tagger stands)
  const tagger = characterForOwner(room.st.game!, first)!;
  const named = (viewer: string, when: number) => room.view(viewer, "player", when).game!.avatars.filter((avatar) => avatar.by !== undefined);
  const seen = named(second, now);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].by, "Ari");
  assert.deepEqual([seen[0].x, seen[0].y], [Math.round(tagger.x * 100) / 100, Math.round(tagger.y * 100) / 100]);
  assert.equal(named(first, now).length, 0, "the tagger isn't named on their own phone");
  assert.equal(named(third, now).length, 0, "nor on anyone else's");
  // still there once the tagged player has slipped away into another body, then gone
  room.advance(at + 170 + STUN_MS + 100);
  assert.equal(named(second, at + 170 + STUN_MS + 100).length, 1);
  room.advance(at + 170 + TAGGER_SHOWN_MS + 50);
  assert.equal(named(second, at + 170 + TAGGER_SHOWN_MS + 50).length, 0);
});

test("a tagger named on a phone stops being named if that body stops being theirs", () => {
  const room = twoPlayerRoom();
  room.join(third, "Cy", "en", "player", 3);
  room.handle(first, { t: "start" }, 10);
  tag(room, first, second, 20);
  // Cy tags Ari straight away: Ari slips into another body, and the one Bo saw is a passer-by's
  const later = 20 + 170 + 300;
  tag(room, third, first, later);
  room.advance(later + 170 + STUN_MS + 100);
  const avatars = room.view(second, "player", later + 170 + STUN_MS + 100).game!.avatars;
  assert.equal(avatars.some((avatar) => avatar.by === "Ari"), false);
});

test("the announcer calls every tag on every screen with who got whom: first blood, then each run (二连杀, 三连杀), a shutdown, and the count that stands after it (大杀特杀)", () => {
  const room = twoPlayerRoom();
  room.join(third, "Cy", "en", "player", 3);
  room.handle(first, { t: "start" }, 10);
  const called = (viewer: string, role: "player" | "screen", when: number) =>
    room.view(viewer, role, when).game!.events.filter((item) => item.call).map((item) => [item.call, item.who, item.whom, item.ended]);
  tag(room, first, second, 20);
  let at = 20 + 170 + STUN_MS + 100;
  room.advance(at);
  for (const [viewer, role] of [[first, "player"], [second, "player"], [third, "player"], [screen, "screen"]] as const) {
    assert.deepEqual(called(viewer, role, at), [["first", "Ari", "Bo", undefined]], `${viewer} sees first blood, and who got whom`);
  }
  tag(room, first, third, at);
  at += 170 + STUN_MS + 100;
  room.advance(at);
  assert.deepEqual(called(screen, "screen", at).at(-1), ["double", "Ari", "Cy", undefined]);
  // however long after, a third is a triple: a run lasts until its player is spotted
  at += 20_000;
  room.advance(at);
  tag(room, first, second, at);
  at += 170 + STUN_MS + 100;
  room.advance(at);
  assert.deepEqual(called(second, "player", at).at(-1), ["triple", "Ari", "Bo", undefined]);
  // Cy tags Ari: Cy's first (一杀), and the end of Ari's triple (终结), on every screen
  tag(room, third, first, at);
  at += 170 + STUN_MS + 100;
  room.advance(at);
  for (const [viewer, role] of [[first, "player"], [second, "player"], [screen, "screen"]] as const) {
    assert.deepEqual(called(viewer, role, at).at(-1), ["kill", "Cy", "Ari", 3], `${viewer} hears the shutdown`);
  }
  // Ari's run is over, their count is not: the next is their fourth this round (杀人如麻)
  tag(room, first, third, at);
  at += 170 + STUN_MS + 100;
  room.advance(at);
  assert.deepEqual(called(screen, "screen", at).at(-1), ["rampage", "Ari", "Cy", undefined]);
});

test("a big screen says whether its sound can be heard: the phones speak for one that can't", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "", "zh", "screen", 3), "ok");
  const speakers = () => room.view(first, "player", 10).speakers;
  assert.equal(room.view(first, "player", 10).screens, 1);
  assert.equal(speakers(), 0, "nobody has clicked the big screen yet");
  room.takeDirty();
  room.handle(screen, { t: "ears", on: false }, 11);
  assert.equal(room.takeDirty(), false, "nothing new: nothing to store or send");
  room.handle(screen, { t: "ears", on: true }, 12);
  assert.equal(speakers(), 1);
  assert.equal(room.takeDirty(), true);
  // a phone can't claim to be the room's speaker
  room.handle(first, { t: "ears", on: true }, 13);
  assert.equal(speakers(), 1);
  // gone, it isn't heard; back (a reload: its sound is locked again), not until it says so
  room.presence(screen, false, 14);
  assert.equal(speakers(), 0);
  room.join(screen, "", "zh", "screen", 15);
  assert.equal(room.view(first, "player", 16).screens, 1);
  assert.equal(speakers(), 0);
  room.handle(screen, { t: "ears", on: true }, 17);
  assert.equal(speakers(), 1);
  room.handle(screen, { t: "ears", on: false }, 18);
  assert.equal(speakers(), 0, "muted from its menu");
});

test("a second round's events are numbered on from the first's: a screen that stays open across rounds takes them as new", () => {
  const room = twoPlayerRoom();
  room.handle(first, { t: "start" }, 10);
  tag(room, first, second, 20);
  room.advance(20 + 170 + STUN_MS + 100);
  const before = room.view(screen, "screen", 600).game!.events;
  assert.ok(before.length >= 2, "a tag, and the tagged player slipping away");
  const last = before.at(-1)!.id;
  // the round runs out; the host starts the next straight from its results (no lobby between)
  const over = 10 + MATCH_MS + 5_000;
  room.advance(over);
  assert.equal(room.view(screen, "screen", over).phase, "over");
  room.handle(first, { t: "start" }, over + 10);
  assert.equal(room.view(screen, "screen", over + 20).phase, "playing");
  assert.deepEqual(room.view(screen, "screen", over + 20).game!.events, [], "a new round: nothing has happened yet");
  tag(room, second, first, over + 30);
  room.advance(over + 30 + 170 + STUN_MS + 100);
  const after = room.view(screen, "screen", over + 600).game!.events;
  assert.ok(after.length >= 1);
  for (const event of after) assert.ok(event.id > last, `event ${event.id} comes after the first round's last (${last})`);
  // and it is the new round's first blood, with who got whom
  assert.deepEqual([after[0].call, after[0].who, after[0].whom], ["first", "Bo", "Ari"]);
  // the same events are numbered alike on every screen
  assert.deepEqual(room.view(first, "player", over + 600).game!.events.map((event) => event.id), after.map((event) => event.id));
});

test("the results tell each player who spotted them and whom they spotted; a big screen gets neither", () => {
  const room = twoPlayerRoom();
  room.join(third, "Cy", "en", "player", 3);
  room.handle(first, { t: "start" }, 10);
  let at = 20;
  for (const [attacker, target] of [[first, second], [third, second], [first, second], [first, third]] as const) {
    tag(room, attacker, target, at);
    at += 170 + STUN_MS + 50;
    room.advance(at);
  }
  room.advance(at + MATCH_MS);
  const mine = (viewer: string) => room.view(viewer, "player", at + MATCH_MS).result!.mine;
  assert.deepEqual(mine(second), { by: [{ name: "Ari", seat: 0, n: 2 }, { name: "Cy", seat: 2, n: 1 }], got: [] });
  assert.deepEqual(mine(first), { by: [], got: [{ name: "Bo", seat: 1, n: 2 }, { name: "Cy", seat: 2, n: 1 }] });
  assert.deepEqual(mine(third), { by: [{ name: "Ari", seat: 0, n: 1 }], got: [{ name: "Bo", seat: 1, n: 1 }] });
  assert.equal(room.view(screen, "screen", at + MATCH_MS).result!.mine, null);
});

/** Stand a player still at one of the night market's stalls (everyone else far off) until it's tasted. */
function taste(room: Room, owner: string, stall: number, from: number): number {
  const game = room.st.game!;
  const body = characterForOwner(game, owner)!;
  for (const other of game.characters) if (other !== body) Object.assign(other, { x: 8, y: 50 });
  Object.assign(body, { x: STALLS[stall], y: ARENA.marginY + 2, velocity: { x: 0, y: 0 } });
  let at = from;
  for (; at <= from + BITE_MS + 3 * SIMULATION_STEP_MS; at += SIMULATION_STEP_MS) room.advance(at);
  return at;
}

test("at the night market a bite lights its stall on every screen, but only the taster's phone knows it was them", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "vote", arena: "market" }, 4);
  room.handle(second, { t: "vote", arena: "market" }, 4);
  room.handle(first, { t: "start" }, 5);
  assert.equal(room.st.game!.arena, "market");
  // halfway through tasting: your own phone shows it filling
  const body = characterForOwner(room.st.game!, first)!;
  for (const other of room.st.game!.characters) if (other !== body) Object.assign(other, { x: 8, y: 50 });
  Object.assign(body, { x: STALLS[2], y: ARENA.marginY + 2, velocity: { x: 0, y: 0 } });
  room.advance(5 + SIMULATION_STEP_MS);
  room.advance(5 + SIMULATION_STEP_MS + BITE_MS / 2);
  const halfway = room.view(first, "player", 5 + SIMULATION_STEP_MS + BITE_MS / 2).game!.me!;
  assert.equal(halfway.at, 2);
  assert.ok(halfway.tasting > 0.3 && halfway.tasting < 0.7, `tasting ${halfway.tasting}`);
  assert.equal(room.view(second, "player", 600).game!.me!.at, -1);
  const at = taste(room, first, 2, 5 + SIMULATION_STEP_MS + BITE_MS / 2);
  const mine = room.view(first, "player", at).game!;
  const theirs = room.view(second, "player", at).game!;
  const tv = room.view(screen, "screen", at).game!;
  for (const [game, byYou] of [[mine, true], [theirs, false], [tv, false]] as const) {
    const bite = game.events.find((event) => event.t === "bite");
    assert.equal(bite?.stall, 2, "everyone sees which stall lit up");
    assert.equal(bite?.byYou, byYou, "only the taster's phone knows it was them");
  }
  assert.equal(mine.me!.bites, 1 << 2);
  assert.equal(theirs.me!.bites, 0);
  assert.equal(JSON.stringify(tv).includes(first), false, "still no ids");
});

test("all four stalls is a feast: 2 points, a fresh start, and the round's foodie title", () => {
  const room = twoPlayerRoom();
  room.handle(first, { t: "vote", arena: "market" }, 4);
  room.handle(first, { t: "start" }, 5);
  let at = 10;
  for (const stall of [3, 0, 2, 1]) at = taste(room, first, stall, at);
  const view = room.view(first, "player", at);
  assert.deepEqual(view.game!.events.filter((event) => event.t === "bite" || event.t === "feast").map((event) => event.t), ["bite", "bite", "bite", "bite", "feast"]);
  assert.equal(view.game!.me!.bites, 0, "a feast starts the four over");
  assert.equal(view.players.find((player) => player.you)?.score, 2);
  room.advance(5 + MATCH_MS + 10);
  const titles = Object.fromEntries(room.view(first, "player", 5 + MATCH_MS + 20).result!.awards.map((item) => [item.name, item.award]));
  assert.equal(titles.Ari, "foodie");
});

test("the round's last half minute: every screen hears the crowd is leaving, and a body that walked off is marked gone", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "start" }, 4);
  const game = room.st.game!;
  const quiet = game.endsAt - THIN_MS - 1_000;
  for (let at = 4 + SIMULATION_STEP_MS; at < quiet; at += SIMULATION_STEP_MS * 4) room.advance(at);
  for (const [viewer, kind] of [[first, "player"], [screen, "screen"]] as const) {
    const view = room.view(viewer, kind, quiet).game!;
    assert.equal(view.thinning, false);
    assert.equal(view.avatars.some((avatar) => avatar.o), false);
  }
  const late = game.endsAt - 2_000;
  for (let at = quiet; at < late; at += SIMULATION_STEP_MS) room.advance(at);
  const tv = room.view(screen, "screen", late).game!;
  const phone = room.view(first, "player", late).game!;
  assert.equal(tv.thinning, true);
  assert.equal(phone.thinning, true);
  const gone = tv.avatars.filter((avatar) => avatar.o === 1).length;
  assert.ok(gone >= 4, `${gone} walked off`);
  assert.equal(phone.avatars.filter((avatar) => avatar.o === 1).length, gone, "the same bodies on every screen");
  assert.equal(phone.avatars.some((avatar) => avatar.me && avatar.o), false, "a player never leaves");
  assert.equal(MATCH_MS >= THIN_MS * 2, true);
});

test("the transit hall's light switch: the phone by one can pull it, only it hears it was them, every screen sees which switch went dark", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "vote", arena: "metro" }, 4);
  room.handle(second, { t: "vote", arena: "metro" }, 4);
  room.handle(first, { t: "start" }, 5);
  const game = room.st.game!;
  assert.equal(game.arena, "metro");
  Object.assign(characterForOwner(game, first)!, { x: ARENA.marginX, y: LIGHT_SWITCHES[0].y });
  Object.assign(characterForOwner(game, second)!, { x: 50, y: 29 });
  const at = 2_000;
  room.advance(at);
  assert.equal(room.view(first, "player", at).game!.me!.canPull, true);
  assert.equal(room.view(second, "player", at).game!.me!.canPull, false, "too far from a switch");
  room.handle(first, { t: "lights" }, at + 10);
  const dark = at + 10 + SWITCH_DELAY_MS + 100;
  room.advance(dark);
  const views = { [first]: room.view(first, "player", dark), [second]: room.view(second, "player", dark), [screen]: room.view(screen, "screen", dark) };
  for (const view of Object.values(views)) {
    assert.equal(view.game!.lights?.box, 0, "every screen sees which switch went");
    assert.equal(view.game!.moment?.kind, "blackout");
  }
  assert.equal(views[first].game!.events.some((event) => event.t === "lights" && event.byYou), true, "the puller is told");
  assert.equal(views[second].game!.events.some((event) => event.t === "lights"), false, "nobody else hears whose it was");
  assert.equal(views[screen].game!.events.some((event) => event.t === "lights"), false);
  assert.equal(views[first].game!.me!.switches, 1);
  assert.equal(views[first].game!.me!.canPull, false, "not while the lights are out");
});

/** A room of `n` players (player-0, player-1...) and a big screen. */
function bigRoom(n: number) {
  const room = Room.create("5678", 0, 7, {}, {});
  for (let index = 0; index < n; index++) assert.equal(room.join(`player-${index}`, `P${index}`, "en", "player", 1 + index), "ok");
  assert.equal(room.join(screen, "TV", "en", "screen", 20), "ok");
  return room;
}

/** End the round on now, with these points (and times spotted) for its players. */
function endStage(room: Room, points: Record<string, [number, number]>) {
  const game = room.st.game!;
  for (const [owner, [score, tagged]] of Object.entries(points)) Object.assign(characterForOwner(game, owner)!, { score, tagged, scoredAt: score ? 1_000 : undefined });
  room.advance(game.endsAt);
  assert.equal(room.st.game!.phase, "over");
}

test("five players play a knockout: each stage runs its whole time, the best three go through, the rest watch; the final leaves a champion", () => {
  const room = bigRoom(5);
  room.handle("player-0", { t: "start" }, 30);
  assert.ok(room.st.knockout, "four or more: a knockout");
  assert.equal(room.st.match, null);
  assert.equal(room.st.game!.scoreToWin, null);
  let tv = room.view(screen, "screen", 40);
  assert.deepEqual(tv.knockout, { stage: 1, stages: 2, through: 3, final: false, path: [5, 3, 1], out: null, done: false });
  assert.equal(tv.game!.scoreToWin, null);
  // live standings: whoever leads is through
  Object.assign(characterForOwner(room.st.game!, "player-4")!, { score: 1, scoredAt: 35 });
  assert.equal(room.view("player-4", "player", 40).players.find((player) => player.you)!.rank, 1);
  // stage 1: P0 3, P3 2 (never spotted), P1 2 (spotted once), P2 1, P4 0
  endStage(room, { "player-0": [3, 0], "player-1": [2, 1], "player-2": [1, 0], "player-3": [2, 0], "player-4": [0, 2] });
  tv = room.view(screen, "screen", room.st.game!.endsAt + 10);
  assert.equal(tv.result!.winner, "P0", "the stage's crown is its best");
  assert.deepEqual(
    tv.players.map((player) => [player.name, player.rank, player.through]),
    [["P0", 1, true], ["P1", 3, true], ["P2", 4, false], ["P3", 2, true], ["P4", 5, false]]
  );
  assert.equal(tv.result!.knockout!.you, null);
  assert.equal(tv.result!.knockout!.nextPlayers, 3);
  assert.equal(tv.result!.knockout!.nextTricksters, 2);
  assert.ok(tv.result!.knockout!.next);
  assert.equal(room.view("player-1", "player").result!.knockout!.you, "through");
  const p2 = room.view("player-2", "player");
  assert.equal(p2.result!.knockout!.you, "out");
  assert.equal(p2.knockout!.out, 1);
  // stage 2, the final: only the three still in play; the others watch
  room.handle("player-0", { t: "start" }, room.st.game!.endsAt + 100);
  const final = room.st.game!;
  assert.deepEqual(final.characters.filter((body) => body.kind === "player").map((body) => body.ownerId).sort(), ["player-0", "player-1", "player-3"]);
  assert.equal(final.arena, tv.result!.knockout!.next);
  // (the two who went out play it as tricksters, in passers-by's bodies)
  assert.deepEqual(final.characters.filter((body) => body.kind === "trickster").map((body) => body.ownerId).sort(), ["player-2", "player-4"]);
  const watching = room.view("player-2", "player", final.startedAt + 10);
  assert.equal(watching.game!.me!.trickster, true);
  assert.equal(watching.players.find((player) => player.you)!.inRound, false);
  assert.equal(watching.players.find((player) => player.you)!.trickster, 0);
  assert.deepEqual(watching.knockout, { stage: 2, stages: 2, through: 1, final: true, path: [5, 3, 1], out: 1, done: false });
  endStage(room, { "player-0": [0, 1], "player-1": [2, 0], "player-3": [1, 0] });
  const won = room.view("player-1", "player", final.endsAt + 10);
  assert.equal(won.result!.knockout!.you, "champion");
  assert.equal(won.result!.knockout!.done, true);
  assert.equal(won.result!.knockout!.champion, "P1");
  assert.ok(won.result!.knockout!.awards.length > 0, "the knockout's titles");
  assert.equal(room.view("player-3", "player", final.endsAt + 10).result!.knockout!.you, "out");
  // and again: a new knockout, everyone in
  room.handle("player-0", { t: "start" }, final.endsAt + 200);
  assert.equal(room.st.game!.characters.filter((body) => body.kind === "player").length, 5);
  assert.equal(room.st.knockout!.played, 0);
});

test("out of a knockout, you play on as a trickster: a punch you draw is named on the two phones, counted, and crowns you at the end", () => {
  const room = bigRoom(4);
  room.handle("player-0", { t: "start" }, 30);
  endStage(room, { "player-0": [2, 0], "player-1": [1, 0], "player-2": [0, 1], "player-3": [0, 2] });
  const out = room.view("player-2", "player", room.st.game!.endsAt + 10);
  assert.equal(out.result!.knockout!.you, "out");
  assert.equal(out.result!.tricksters, undefined, "no tricksters in the first stage");
  room.handle("player-0", { t: "start" }, room.st.game!.endsAt + 100);
  const final = room.st.game!;
  const start = final.startedAt;
  // a trickster moves and feints like anyone, but has no distractions
  room.handle("player-2", { t: "move", x: 1, y: 0 }, start + 10);
  assert.deepEqual(room.st.inputs["player-2"], { x: 1, y: 0 });
  // the big screen: the standings are the two still in; the tricksters under them; nobody marked
  let tv = room.view(screen, "screen", start + 20);
  assert.deepEqual(tv.players.filter((player) => player.inRound).map((player) => player.name).sort(), ["P0", "P1"]);
  assert.deepEqual(tv.players.filter((player) => player.trickster !== undefined).map((player) => player.name).sort(), ["P2", "P3"]);
  assert.equal(tv.game!.avatars.some((avatar) => avatar.me || avatar.n || avatar.k), false);
  // P0 punches the trickster P2
  tag(room, "player-0", "player-2", start + 1_000);
  const drew = room.view("player-2", "player", start + 1_200);
  const threw = room.view("player-0", "player", start + 1_200);
  tv = room.view(screen, "screen", start + 1_200);
  const event = (view: typeof tv) => view.game!.events.find((item) => item.t === "fooled")!;
  assert.deepEqual([event(drew).onYou, event(drew).name, event(drew).who], [true, "P0", "P2"]);
  assert.deepEqual([event(threw).byYou, event(threw).name], [true, "P2"]);
  assert.deepEqual([event(tv).name, event(tv).who], [undefined, "P2"], "the big screen hears which trickster, never who threw it");
  assert.equal(drew.players.find((player) => player.you)!.trickster, 1);
  assert.equal(characterForOwner(room.st.game!, "player-0")!.score, 0);
  // the final ends: the result lists the tricksters, the names at the end say who was one, and the titles crown P2
  Object.assign(characterForOwner(room.st.game!, "player-1")!, { score: 1, scoredAt: start + 2_000 });
  room.advance(final.endsAt);
  tv = room.view(screen, "screen", final.endsAt + 10);
  assert.deepEqual(tv.result!.tricksters, [{ name: "P2", seat: 2, n: 1, you: false }, { name: "P3", seat: 3, n: 0, you: false }]);
  assert.equal(tv.game!.avatars.filter((avatar) => avatar.k).length, 2);
  assert.equal(tv.result!.knockout!.champion, "P1");
  assert.deepEqual(tv.result!.knockout!.awards.find((item) => item.name === "P2")?.award, "trickster");
  assert.equal(room.view("player-2", "player", final.endsAt + 10).result!.tricksters![0].you, true);
});

test("one who came during a knockout and only played it as a trickster gets no player's title (隐身大师 for never being spotted)", () => {
  const room = bigRoom(4);
  room.handle("player-0", { t: "start" }, 30);
  assert.equal(room.join("player-late", "Late", "en", "player", 40), "ok");
  endStage(room, { "player-0": [2, 0], "player-1": [1, 0], "player-2": [0, 1], "player-3": [0, 2] });
  room.handle("player-0", { t: "start" }, room.st.game!.endsAt + 100);
  const final = room.st.game!;
  assert.equal(characterForOwner(final, "player-late")!.kind, "trickster");
  Object.assign(characterForOwner(final, "player-1")!, { score: 1, scoredAt: final.startedAt + 2_000 });
  room.advance(final.endsAt);
  const awards = room.view(screen, "screen", final.endsAt + 10).result!.knockout!.awards;
  assert.equal(awards.some((item) => item.name === "Late"), false, "nothing for a trickster who drew no punch");
  // and the one who drew a punch, even one who came late, is the knockout's trickster
  const again = bigRoom(4);
  again.handle("player-0", { t: "start" }, 30);
  assert.equal(again.join("player-late", "Late", "en", "player", 40), "ok");
  endStage(again, { "player-0": [2, 0], "player-1": [1, 0], "player-2": [0, 1], "player-3": [0, 2] });
  again.handle("player-0", { t: "start" }, again.st.game!.endsAt + 100);
  Object.assign(characterForOwner(again.st.game!, "player-late")!, { fooled: 2 });
  Object.assign(characterForOwner(again.st.game!, "player-1")!, { score: 1, scoredAt: again.st.game!.startedAt + 2_000 });
  again.advance(again.st.game!.endsAt);
  assert.deepEqual(again.view(screen, "screen", again.st.game!.endsAt + 10).result!.knockout!.awards.find((item) => item.name === "Late")?.award, "trickster");
});

test("a knockout: one who leaves is out; with one left, they win it; two or three players play a match of places instead", () => {
  const room = bigRoom(4);
  room.handle("player-0", { t: "start" }, 30);
  endStage(room, { "player-0": [2, 0], "player-1": [1, 0], "player-2": [0, 0], "player-3": [0, 1] });
  assert.deepEqual(room.st.knockout!.alive, ["player-0", "player-1"]);
  room.presence("player-1", false, room.st.game!.endsAt + 50);
  room.handle("player-0", { t: "start" }, room.st.game!.endsAt + 100);
  assert.equal(room.st.knockout!.done, true);
  assert.equal(room.st.knockout!.champion, "player-0");
  assert.equal(room.st.knockout!.out["player-1"], 2);
  assert.equal(room.view("player-0", "player").result!.knockout!.you, "champion");
  // three players: a match of places, first to five as before
  const small = bigRoom(3);
  small.handle("player-0", { t: "start" }, 30);
  assert.equal(small.st.knockout, null);
  assert.ok(small.st.match);
  assert.equal(small.st.game!.scoreToWin, 5);
});

test("a tied final plays overtime on every screen; the first point after it makes the champion", () => {
  const room = bigRoom(4);
  room.handle("player-0", { t: "start" }, 30);
  endStage(room, { "player-0": [2, 0], "player-1": [1, 0], "player-2": [0, 1], "player-3": [0, 2] });
  room.handle("player-0", { t: "start" }, room.st.game!.endsAt + 100);
  const final = room.st.game!;
  // time's up at nothing each: overtime
  room.advance(final.endsAt);
  assert.equal(room.st.game!.phase, "playing");
  const tv = room.view(screen, "screen", final.endsAt + 500);
  assert.deepEqual(tv.game!.overtime, { sinceMs: 500 });
  assert.equal(tv.game!.remainingMs, 0);
  assert.equal(tv.game!.events.some((event) => event.t === "overtime"), true);
  assert.equal(tv.result, null);
  // a point: it's over, and it went to overtime
  Object.assign(characterForOwner(room.st.game!, "player-1")!, { score: 1, scoredAt: final.endsAt + 800 });
  room.advance(final.endsAt + 850);
  assert.equal(room.st.game!.phase, "over");
  const won = room.view("player-1", "player", final.endsAt + 900);
  assert.equal(won.result!.knockout!.you, "champion");
  assert.equal(won.result!.overtime, true);
});

test("someone who joins during a round watches it and plays the next", () => {
  const room = twoPlayerRoom();
  room.handle(first, { t: "start" }, 5);
  assert.equal(room.join(third, "Cy", "en", "player", 6), "ok");
  const watching = room.view(third, "player", 7);
  assert.equal(watching.game!.me, null);
  assert.equal(watching.players.find((player) => player.you)?.inRound, false);
  room.handle(third, { t: "move", x: 1, y: 0 }, 8);
  assert.equal(room.st.inputs[third], undefined, "a watcher can't move anyone");
  room.advance(5 + MATCH_MS + 5_000);
  room.handle(first, { t: "start" }, 5 + MATCH_MS + 5_001);
  assert.ok(room.view(third, "player", 5 + MATCH_MS + 5_002).game!.me, "in the next round");
});

test("the host takes everyone back to the table: the room says so to every page", () => {
  const room = twoPlayerRoom();
  room.join(screen, "TV", "en", "screen", 3);
  room.handle(second, { t: "end" }, 4);
  assert.equal(room.view(second, "player", 5).ended, false, "only the host can");
  room.handle(first, { t: "end" }, 6);
  assert.equal(room.view(second, "player", 7).ended, true);
  assert.equal(room.view(screen, "screen", 7).ended, true);
  assert.equal(room.info(7).phase, "over");
});

test("room rejects invalid identities and takes a whole table of twenty; a seat left behind frees up", () => {
  const room = Room.create("6789", 0, 3, {}, {});
  assert.equal(room.join("bad", "Guest", "en", "player", 1), "identity");
  for (let i = 0; i < 20; i++) assert.equal(room.join("player-" + String(i).padStart(2, "0"), "P" + i, "en", "player", i + 2), "ok");
  assert.equal(room.join("player-20", "Extra", "en", "player", 25), "full");
  assert.equal(room.info(25).full, true);
  room.presence("player-03", false, 30);
  assert.equal(room.info(35).full, false, "a phone waiting at the door is told so");
  assert.equal(room.join("player-20", "Extra", "en", "player", 40), "ok", "someone who left gives up their seat");
  assert.equal(room.info(45).full, true);
});

test("screens don't take player seats, an id can't switch sides, and players can reconnect", () => {
  const room = Room.create("9876", 0, 4, {}, {});
  assert.equal(room.join(screen, "TV", "en", "screen", 1), "ok");
  assert.equal(room.join(first, "Ari", "en", "player", 2), "ok");
  assert.equal(room.join(screen, "TV", "en", "player", 3), "identity");
  assert.equal(room.info(3).players, 1);
  room.presence(first, false, 4);
  assert.equal(room.join(first, "Ari", "en", "player", 5), "ok");
  assert.equal(room.view(first, "player", 6).you.host, true);
});

test("names are tidied: no markup, no control characters, sixteen characters at most", () => {
  const room = Room.create("1111", 0, 5, {}, {});
  room.join(first, "  <b>Ari</b>\u0007  the   Great Explorer  ", "en", "player", 1);
  const name = room.view(first, "player", 2).players[0].name;
  assert.ok(!/[<>\u0000-\u001f]/.test(name));
  assert.ok(name.length <= 16);
  room.join(second, "   ", "zh", "player", 3);
  assert.equal(room.view(second, "player", 4).players[1].name, "玩家");
});

test("a distraction is heard of only by whoever made it: the others just see a passer-by swing", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "start" }, 5);
  room.handle(first, { t: "distract" }, 100);
  const mine = room.view(first, "player", 120).game!;
  assert.equal(mine.events.filter((event) => event.t === "decoy" && event.byYou).length, 1);
  assert.equal(mine.me!.distracts, 1);
  for (const view of [room.view(second, "player", 120), room.view(screen, "screen", 120)]) {
    assert.equal(view.game!.events.some((event) => event.t === "decoy"), false);
  }
  assert.equal(room.view(second, "player", 120).game!.me!.distracts, 2);
  // the passer-by's swing is in every view, like anyone's
  room.advance(150);
  assert.ok(room.view(screen, "screen", 150).game!.avatars.some((avatar) => avatar.p === "windup"));
});

test("a distraction turns every camera but its maker's towards the passer-by, for a moment", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "start" }, 5);
  room.handle(first, { t: "distract" }, 100);
  const theirs = room.view(second, "player", 200).game!.glance;
  const tv = room.view(screen, "screen", 200).game!.glance;
  assert.ok(theirs && tv, "the others' cameras look");
  assert.deepEqual(theirs, tv);
  assert.equal(room.view(first, "player", 200).game!.glance, null, "the maker's stays on the whole floor");
  assert.equal(room.view(second, "player", 100 + 1_600).game!.glance, null, "and only for a moment");
});

test("the night market's firecrackers go out to every screen, and a blast tells only the phone whose player it knocked down", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "vote", arena: "market" }, 4);
  room.handle(second, { t: "vote", arena: "market" }, 4);
  room.handle(first, { t: "start" }, 5);
  let at = 5;
  for (; at <= 5 + 10_000 + SIMULATION_STEP_MS; at += SIMULATION_STEP_MS) room.advance(at);
  const moments = [room.view(first, "player", at), room.view(second, "player", at), room.view(screen, "screen", at)].map((view) => view.game!.moment!);
  for (const moment of moments) {
    assert.equal(moment.kind, "crackers");
    assert.ok((moment.crackers ?? []).length >= 3, "where each lands, and when it bangs");
  }
  assert.deepEqual(moments[0].crackers, moments[2].crackers, "the same on every screen");
  // One stands at the first firecracker; Two is well away from them all
  const game = room.st.game!;
  const cracker = game.crackers![0];
  Object.assign(characterForOwner(game, first)!, { x: cracker.x, y: cracker.y, velocity: { x: 0, y: 0 } });
  Object.assign(characterForOwner(game, second)!, { x: ARENA.marginX, y: ARENA.height - ARENA.marginY, velocity: { x: 0, y: 0 } });
  for (; at <= cracker.bangsAt + 2 * SIMULATION_STEP_MS; at += SIMULATION_STEP_MS) room.advance(at);
  const blast = (id: string, role: "player" | "screen") => room.view(id, role, at).game!.events.find((event) => event.t === "blast");
  assert.equal(blast(first, "player")?.onYou, true, "One's phone is told it was them");
  assert.equal(blast(second, "player")?.onYou, false, "Two's isn't");
  assert.equal(blast(screen, "screen")?.onYou, false);
  assert.equal(JSON.stringify(room.view(screen, "screen", at)).includes(first), false, "still no ids");
});

test("the seawall's bike goes out to every screen with its line, and a crash tells only the phone whose player it knocked down", () => {
  const room = twoPlayerRoom();
  assert.equal(room.join(screen, "TV", "en", "screen", 3), "ok");
  room.handle(first, { t: "vote", arena: "plaza" }, 4);
  room.handle(second, { t: "vote", arena: "plaza" }, 4);
  room.handle(first, { t: "start" }, 5);
  // (the horn first, then the bike, 14 s later)
  let at = 5;
  for (; at <= 5 + 23_000 + SIMULATION_STEP_MS; at += SIMULATION_STEP_MS) room.advance(at);
  const moments = [room.view(first, "player", at), room.view(second, "player", at), room.view(screen, "screen", at)].map((view) => view.game!.moment!);
  for (const moment of moments) assert.equal(moment.kind, "bike");
  const ride = rideBike(room.st.game!.seed, room.st.game!.startedAt, room.st.game!.startedAt + 23_000);
  assert.deepEqual(moments[0].bike, moments[2].bike, "the same on every screen");
  assert.equal(moments[0].bike!.dir, ride.dir);
  assert.ok(Math.abs(moments[0].bike!.y - ride.y) < 0.01, "its line");
  assert.equal(moments[0].bike!.sinceMs, at - ride.startsAt, "and how far along it is");
  // One stands on its line in the middle of the floor; Two well off it
  const game = room.st.game!;
  Object.assign(characterForOwner(game, first)!, { x: 50, y: ride.y, velocity: { x: 0, y: 0 } });
  Object.assign(characterForOwner(game, second)!, { x: 50, y: ride.y > 29 ? ARENA.marginY : ARENA.height - ARENA.marginY, velocity: { x: 0, y: 0 } });
  for (; at <= ride.startsAt + BIKE_MS; at += SIMULATION_STEP_MS) room.advance(at);
  const crashes = (id: string, role: "player" | "screen") => room.view(id, role, at).game!.events.filter((event) => event.t === "bike");
  assert.ok(crashes(screen, "screen").length >= 1, "every screen hears of it");
  assert.ok(crashes(first, "player").some((event) => event.onYou), "One's phone is told it was them");
  assert.ok(!crashes(second, "player").some((event) => event.onYou), "Two's isn't");
  assert.ok(!crashes(screen, "screen").some((event) => event.onYou));
  assert.equal(JSON.stringify(room.view(screen, "screen", at)).includes(first), false, "still no ids");
});

test("everyone in a room is a colour of their own, theirs until they're gone; a tap between rounds takes the next one free", () => {
  assert.equal(FLAVOURS, MAX_PLAYERS, "as many 团子 as a room has players");
  const room = Room.create("2468", 0, 1, {}, {});
  const ids = Array.from({ length: MAX_PLAYERS }, (_, index) => `player-${index}`);
  for (const [index, id] of ids.entries()) assert.equal(room.join(id, `P${index}`, "en", "player", index), "ok");
  const seats = () => room.view(ids[0], "player", 20).players.map((player) => player.seat);
  assert.deepEqual(seats(), ids.map((_, index) => index));
  // away and back: the same one
  room.presence(ids[3], false, 21);
  room.join(ids[3], "P3", "en", "player", 22);
  assert.equal(seats()[3], 3);
  // a full room has none to change to
  room.handle(ids[0], { t: "seat" }, 23);
  assert.equal(new Set(seats()).size, MAX_PLAYERS);
  // two leave: theirs are free, a tap takes the next one round, and a new player the lowest
  room.handle(ids[2], { t: "leave" }, 24);
  room.handle(ids[5], { t: "leave" }, 24);
  room.handle(ids[0], { t: "seat" }, 25);
  assert.deepEqual(seats(), [2, 1, 3, 4, ...Array.from({ length: MAX_PLAYERS - 6 }, (_, index) => index + 6)]);
  room.join("player-new", "New", "en", "player", 26);
  assert.equal(room.view(ids[0], "player", 27).players.at(-1)!.seat, 0);
  // the votes say whose they are; not during a round
  room.handle(ids[0], { t: "vote", arena: "market" }, 28);
  assert.deepEqual(room.view("screen-one", "screen", 29).arenaVoters.market, [2]);
  room.handle(ids[0], { t: "start" }, 30);
  room.handle(ids[1], { t: "seat" }, 31);
  assert.equal(seats()[1], 1);
});

test("a round opens with time to get ready: everyone can walk to find themselves, nothing else counts, and the clock starts full", () => {
  const room = Room.create("1357", 0, 1);
  room.join(first, "Ari", "en", "player", 0);
  room.join(second, "Bo", "en", "player", 1);
  room.handle(first, { t: "start" }, 1_000);
  const game = () => room.view(first, "player", now).game!;
  let now = 1_000;
  assert.equal(game().readyMs, READY_MS);
  assert.equal(game().remainingMs, MATCH_MS);
  const [one, two] = [characterForOwner(room.st.game!, first)!, characterForOwner(room.st.game!, second)!];
  Object.assign(one, { x: 40, y: 30, facing: 0 });
  Object.assign(two, { x: 46, y: 30 });
  for (const body of room.st.game!.characters) if (body !== one && body !== two) Object.assign(body, { x: 90, y: 50 });
  // a punch, a look around, a distraction: none yet
  for (const t of ["punch", "blend", "distract"] as const) room.handle(first, { t }, now + 50);
  assert.equal(characterForOwner(room.st.game!, first)!.attackResolveAt, null);
  assert.equal(characterForOwner(room.st.game!, first)!.distracts, 2);
  // the stick works
  room.setInput(first, { x: 0, y: 1 }, now + 100);
  const from = characterForOwner(room.st.game!, first)!.y;
  for (; now < 2_000; now += SIMULATION_STEP_MS) {
    room.setInput(first, { x: 0, y: 1 }, now);
    room.advance(now);
  }
  assert.ok(characterForOwner(room.st.game!, first)!.y > from + 2);
  assert.equal(game().remainingMs, MATCH_MS, "the clock waits");
  for (; now < 1_000 + READY_MS; now += SIMULATION_STEP_MS) room.advance(now);
  now = 1_000 + READY_MS + 50;
  assert.equal(game().readyMs, 0);
  assert.equal(game().remainingMs, MATCH_MS - 50);
  room.handle(first, { t: "punch" }, now);
  assert.notEqual(characterForOwner(room.st.game!, first)!.attackResolveAt, null, "now a punch goes out");
});

/** Who hunts in the round on now, and who tricks them, by number. */
const roles = (room: Room) => {
  const of = (kind: string) => room.st.game!.characters.filter((body) => body.kind === kind).map((body) => Number(body.ownerId!.slice(7))).sort((a, b) => a - b);
  return { hunting: of("player"), tricking: of("trickster") };
};

test("more people than a round takes: eight hunt, everyone else is in the crowd to trick them, and they take turns", () => {
  const room = bigRoom(11);
  room.handle("player-0", { t: "match", on: false }, 25);
  // the lobby says whose turn it is first: whoever came first (colours, as they sit)
  assert.deepEqual(room.view("player-9", "player", 26).turns, [0, 1, 2, 3, 4, 5, 6, 7]);
  const times = new Map<number, number>();
  let now = 30;
  let waited: number[] = [];
  for (let round = 1; round <= 11; round++) {
    const said = room.view(screen, "screen", now).turns!;
    room.handle("player-0", { t: "start" }, now);
    const { hunting, tricking } = roles(room);
    assert.equal(hunting.length, 8);
    assert.equal(hunting.length + tricking.length, 11, "nobody just watches");
    assert.deepEqual([...said].sort((a, b) => a - b), hunting, "as it was said");
    assert.ok(waited.every((player) => hunting.includes(player)), "whoever waited plays");
    waited = tricking;
    for (const player of hunting) times.set(player, (times.get(player) ?? 0) + 1);
    const view = room.view(`player-${tricking[0]}`, "player", now + 10);
    assert.equal(view.game!.me!.trickster, true);
    assert.equal(view.turns, undefined, "nothing to say of it while a round is on");
    assert.equal(view.knockout, null);
    now = room.st.game!.endsAt;
    room.advance(now);
    assert.equal(room.st.game!.phase, "over");
    now += 100;
  }
  assert.deepEqual(new Set(times.values()), new Set([8]), "the same number of rounds each: 88 places, 11 people");
  // someone new is next, and with three gone everyone plays
  room.join("player-11", "P11", "en", "player", now);
  assert.ok(room.view(screen, "screen", now).turns!.includes(11));
  for (const gone of [1, 2, 3, 4]) room.presence(`player-${gone}`, false, now);
  assert.equal(room.view(screen, "screen", now).turns, undefined);
  room.handle("player-0", { t: "start" }, now);
  assert.deepEqual(roles(room), { hunting: [0, 5, 6, 7, 8, 9, 10, 11], tricking: [] });
});

test("木头人 takes everyone at once; so nobody waits their turn, and nobody is a trickster", () => {
  const room = bigRoom(15);
  room.handle("player-0", { t: "play", play: "statues" }, 25);
  assert.equal(room.view(screen, "screen", 26).turns, undefined);
  room.handle("player-0", { t: "start" }, 30);
  assert.deepEqual(roles(room), { hunting: Array.from({ length: 15 }, (_, index) => index), tricking: [] });
});

test("a whole match with more than eight: all four places, in turns, and a punch a trickster draws is a point too", () => {
  const room = bigRoom(12);
  let now = 30;
  const totals = new Map<number, number>();
  for (let place = 1; place <= 4; place++) {
    room.handle("player-0", { t: "start" }, now);
    assert.equal(room.st.knockout, null, "a match, not a knockout");
    assert.equal(room.st.match!.places.length, 4);
    assert.equal(new Set(room.st.match!.places).size, 4);
    const { hunting, tricking } = roles(room);
    const start = room.st.game!.startedAt;
    tag(room, `player-${hunting[0]}`, `player-${hunting[1]}`, start + 1_000);
    tag(room, `player-${hunting[2]}`, `player-${tricking[0]}`, start + 4_000);
    for (const player of [hunting[0], tricking[0]]) totals.set(player, (totals.get(player) ?? 0) + 1);
    now = room.st.game!.endsAt;
    room.advance(now);
    const view = room.view(screen, "screen", now + 10);
    assert.equal(view.result!.match!.index, place);
    assert.equal(view.result!.match!.done, place === 4);
    for (const [index, player] of view.players.entries()) assert.equal(player.total, totals.get(index) ?? 0, `P${index} after ${place}`);
    assert.equal(view.result!.tricksters![0].n, 1);
    now += 100;
  }
  assert.ok([...totals.values()].reduce((sum, points) => sum + points, 0) === 8);
});

test("淘汰挑战赛 with fifteen: all of them walk first, and the trickster who drew the most punches is back for the next stage", () => {
  const room = bigRoom(15);
  room.handle("player-0", { t: "play", play: "gauntlet" }, 25);
  assert.equal(room.view(screen, "screen", 26).turns, undefined);
  room.handle("player-0", { t: "start" }, 30);
  const walk = room.st.game!;
  assert.equal(walk.mode, "statues");
  assert.equal(walk.keep, 8);
  assert.equal(room.st.members.some((member) => member.bot !== undefined), false, "no computers");
  assert.deepEqual(room.view(screen, "screen", 40).knockout!.path, [15, 8, 6, 4, 2, 1]);
  // the first eight are home
  walk.home = Array.from({ length: 8 }, (_, index) => `player-${index}`);
  room.advance(walk.startedAt + 100);
  let view = room.view("player-12", "player", walk.startedAt + 120);
  assert.equal(view.phase, "over");
  assert.equal(view.result!.board!.length, 15);
  assert.equal(view.result!.board!.filter((place) => place.through).length, 8);
  assert.equal(view.result!.knockout!.you, "out");
  assert.equal(view.result!.knockout!.nextTricksters, 7);
  assert.deepEqual(view.result!.penalty!.seats.sort((a, b) => a - b), [8, 9, 10, 11, 12, 13, 14], "whoever went out drinks");
  // the second stage: eight play, seven trick them, and there's a way back
  room.st.knockout!.modes![1] = "classic";
  room.goOn(room.st.knockout!.nextAt!);
  const stage = room.st.game!;
  assert.deepEqual(roles(room), { hunting: [0, 1, 2, 3, 4, 5, 6, 7], tricking: [8, 9, 10, 11, 12, 13, 14] });
  assert.equal(stage.characters.length, 26);
  assert.equal(room.view(screen, "screen", stage.startedAt).knockout!.wild, true);
  const start = stage.startedAt;
  tag(room, "player-0", "player-12", start + 1_000);
  tag(room, "player-1", "player-9", start + 6_000);
  tag(room, "player-2", "player-12", start + 11_000);
  view = room.view("player-12", "player", start + 11_300);
  assert.equal(view.players.find((player) => player.you)!.wild, true, "the last place is theirs as it stands");
  assert.equal(view.players.filter((player) => player.wild).length, 1);
  assert.equal(view.players.filter((player) => player.through).length, 5, "so five of the eight are through as it stands");
  Object.assign(room.st.game!, { endsAt: start + 11_400, overtimeMs: 1 });
  while (room.playing) room.advance(room.st.game!.lastTickAt + 50);
  view = room.view("player-12", "player", room.st.game!.lastTickAt + 10);
  assert.equal(view.result!.knockout!.you, "back");
  assert.deepEqual(view.result!.tricksters!.map((item) => [item.seat, item.n, !!item.back]), [[12, 2, true], [9, 1, false]]);
  const bumped = view.result!.board!.filter((place) => place.wild);
  assert.equal(bumped.length, 1);
  assert.deepEqual([bumped[0].through, bumped[0].swap], [false, "P12"]);
  assert.equal(view.result!.board!.filter((place) => place.through).length, 5);
  assert.equal(view.result!.knockout!.nextPlayers, 6);
  assert.equal(view.result!.penalty!.who.length, 3, "three of the eight haven't made it");
  assert.equal(view.knockout!.out, null, "in again");
  room.goOn(room.st.knockout!.nextAt!);
  assert.ok(roles(room).hunting.includes(12));
  assert.equal(roles(room).hunting.length, 6);
  assert.equal(roles(room).tricking.length, 9);
});
