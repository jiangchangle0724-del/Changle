// The other ways to play (engine modes.ts), the computers in empty places, and 淘汰挑战赛 (room/gauntlet.ts).
import assert from "node:assert/strict";
import test from "node:test";
import {
  ARENAS,
  CALL_MS,
  CROWN_GOAL_MS,
  FINISH_X,
  HOT_CLOSE,
  HOT_GLOW_MS,
  HOT_LEAST_MS,
  HOT_RUN,
  HOT_SAFE_MS,
  MODES,
  PLAYER_SPEED,
  PUNCH_WINDUP_MS,
  READY_MS,
  SIMULATION_STEP_MS as step,
  START_X,
  STOP_GRACE_MS,
  STUN_MS,
  advanceMatch,
  createMatch,
  crowdFor,
  fuseFor,
  glowOf,
  heatOf,
  leanOf,
  livesFor,
  modeRanking,
  startPunch,
  statueBeat,
  stillIn,
  type Character,
  type MatchState,
  type Mode,
  type Vector
} from "../src/engine";
import { COMPUTER_NAMES, Computers, type Level } from "../src/room/computers";
import { GAUNTLET_SEATS, NEXT_STAGE_MS, comebacks, gauntletCut, gauntletLevels, gauntletModes, gauntletPath } from "../src/room/gauntlet";
import { Room } from "../src/room/room";
import type { RoomView } from "../src/room/protocol";
import { checkWire } from "./stress/checks";

const T0 = 1_000_000;
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const people = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `p${index}`, name: `P${index}` }));
const bodyOf = (state: MatchState, owner: string) => state.characters.find((body) => body.ownerId === owner)!;
const place = (body: Character, x: number, y: number, facing = 0) => Object.assign(body, { x, y, facing, velocity: { x: 0, y: 0 } });

/** On to `until`, with these sticks. */
function run(state: MatchState, from: number, until: number, inputs: Record<string, Vector> = {}): MatchState {
  for (let now = from + step; now <= until; now += step) state = advanceMatch(state, now, inputs);
  return state;
}

/** `hunter` face to face with `target`, everyone else out of the way, and the punch thrown and landed. */
function hit(state: MatchState, hunter: string, target: string, now: number): { state: MatchState; now: number } {
  state = structuredClone(state);
  for (const body of state.characters) if (body.ownerId !== hunter && body.ownerId !== target && Math.hypot(body.x - 50, body.y - 30) < 14) place(body, 12, body.y);
  place(bodyOf(state, hunter), 47, 30, 0);
  place(bodyOf(state, target), 53, 30, 0);
  Object.assign(bodyOf(state, hunter), { cooldownUntil: 0, stunnedUntil: 0, hideAt: null });
  Object.assign(bodyOf(state, target), { stunnedUntil: 0, hideAt: null });
  state = startPunch(state, hunter, now);
  const until = now + PUNCH_WINDUP_MS + step;
  return { state: run(state, now, until), now: until };
}

test("烫手团子: it lands on someone, is handed on with a punch, and can't come straight back", () => {
  let state = createMatch(people(3), T0, 5, "plaza", { mode: "hot" });
  state = run(state, T0, T0 + 1_500);
  const first = state.hot!.holder!;
  assert.ok(first, "someone has it");
  assert.equal(state.hot!.lasts, fuseFor(3));
  const second = stillIn(state).find((owner) => owner !== first)!;
  const third = stillIn(state).find((owner) => owner !== first && owner !== second)!;
  // anyone else's punch on a player only knocks them down where they stand
  let now = T0 + 1_500;
  ({ state, now } = hit(state, second, third, now));
  assert.equal(state.hot!.holder, first);
  assert.equal(state.events.at(-1)!.t, "shove");
  assert.equal(bodyOf(state, third).hideAt, null);
  assert.ok(now < bodyOf(state, third).stunnedUntil);
  // the holder's hands it on: theirs, in another body
  const before = state.characters.indexOf(bodyOf(state, second));
  ({ state, now } = hit(state, first, second, now + 100));
  assert.equal(state.hot!.holder, second);
  const handed = now;
  state = run(state, now, now + STUN_MS + step * 2);
  now += STUN_MS + step * 2;
  assert.notEqual(state.characters.indexOf(bodyOf(state, second)), before, "they get up in someone else");
  // straight back: they go down, but keep nothing
  ({ state, now } = hit(state, second, first, now));
  assert.ok(now < handed + HOT_SAFE_MS);
  assert.equal(state.hot!.holder, second);
  // later it can
  state = run(state, now, handed + HOT_SAFE_MS + 3_000);
  ({ state, now } = hit(state, second, first, handed + HOT_SAFE_MS + 3_000));
  assert.equal(state.hot!.holder, first);
});

test("烫手团子: handed on late there's still time, and it can't be put off for ever", () => {
  let state = createMatch(people(4), T0, 8, "plaza", { mode: "hot" });
  state = run(state, T0, T0 + 1_500);
  const { fuseAt, latest } = state.hot!;
  let now = fuseAt - 700;
  state = structuredClone(state);
  state.lastTickAt = now - step;
  const holder = state.hot!.holder!;
  const other = stillIn(state).find((owner) => owner !== holder)!;
  ({ state, now } = hit(state, holder, other, now));
  assert.equal(state.hot!.holder, other);
  assert.ok(state.hot!.fuseAt >= now + HOT_LEAST_MS - step * 2 && state.hot!.fuseAt <= latest);
});

test("烫手团子: when it goes off a life goes, out of lives they're out, and the last one in wins", () => {
  const players = 4;
  let state = createMatch(people(players), T0, 21, "plaza", { mode: "hot" });
  assert.equal(livesFor(players), 2);
  const events = new Map<string, number>();
  let last = 0;
  let now = T0;
  while (state.phase === "playing" && now < T0 + 300_000) {
    now += step;
    state = advanceMatch(state, now, {});
    for (const event of state.events) {
      if (event.id <= last) continue;
      last = event.id;
      events.set(event.t, (events.get(event.t) ?? 0) + 1);
      if (event.t === "boom" && event.n === 0) assert.ok(state.fallen!.includes(event.target!));
    }
  }
  assert.equal(state.phase, "over");
  assert.equal(stillIn(state).length, 1);
  assert.equal(state.winnerId, stillIn(state)[0]);
  assert.equal(state.fallen!.length, players - 1);
  const order = modeRanking(state);
  assert.deepEqual(order.slice(1), [...state.fallen!].reverse(), "last out comes second");
  assert.ok((events.get("boom") ?? 0) >= (players - 1) * livesFor(players));
  // (standing about all round: they sneeze)
  assert.ok((events.get("sneeze") ?? 0) > 0);
  // (whoever is out plays on as a trickster)
  for (const owner of state.fallen!) assert.equal(bodyOf(state, owner).kind, "trickster");
});

test("烫手团子: only its holder feels how near someone is, runs faster, and glows at the very end", () => {
  let state = createMatch(people(2), T0, 3, "plaza", { mode: "hot" });
  state = structuredClone(run(state, T0, T0 + 1_500));
  const now = T0 + 1_500;
  const holder = state.hot!.holder!;
  const other = holder === "p0" ? "p1" : "p0";
  place(bodyOf(state, holder), 20, 30);
  place(bodyOf(state, other), 80, 30);
  assert.equal(heatOf(state, now), 0);
  assert.equal(leanOf(state, now), 0, "to the right");
  place(bodyOf(state, other), 20, 45);
  assert.ok(Math.abs(leanOf(state, now)! - Math.PI / 2) < 1e-9, "down");
  const far = heatOf(state, now);
  place(bodyOf(state, other), 20, 30 + HOT_CLOSE - 1);
  assert.ok(heatOf(state, now) > far);
  assert.equal(leanOf(state, now), null, "right beside them its flame stands straight up");
  assert.equal(glowOf(state, now), null);
  assert.equal(glowOf(state, state.hot!.fuseAt - HOT_GLOW_MS + 100), state.characters.indexOf(bodyOf(state, holder)));
  place(bodyOf(state, holder), 10, 30);
  place(bodyOf(state, other), 10, 45);
  for (const body of state.characters) if (body.kind === "npc") place(body, body.x, 10);
  const ran = run(state, now, now + 1_500, { p0: { x: 1, y: 0 }, p1: { x: 1, y: 0 } });
  assert.ok(Math.abs(bodyOf(ran, holder).velocity.x - PLAYER_SPEED * HOT_RUN) < 0.3);
  assert.ok(Math.abs(bodyOf(ran, other).velocity.x - PLAYER_SPEED) < 0.3);
});

test("抢皇冠: every second with it counts, a punch takes it, both slip away, and the goal wins", () => {
  let state = createMatch(people(3), T0, 4, "plaza", { mode: "crown" });
  state = run(state, T0, T0 + 3_000);
  let now = T0 + 3_000;
  const first = state.crown!.holder!;
  assert.ok(first);
  assert.ok(state.crown!.kept[first] > 1_000);
  const thief = stillIn(state).find((owner) => owner !== first)!;
  ({ state, now } = hit(state, thief, first, now));
  assert.equal(state.crown!.holder, thief);
  const where = [state.characters.indexOf(bodyOf(state, thief)), state.characters.indexOf(bodyOf(state, first))];
  const kept = state.crown!.kept[first];
  state = run(state, now, now + STUN_MS + 200);
  now += STUN_MS + 200;
  assert.notEqual(state.characters.indexOf(bodyOf(state, thief)), where[0]);
  assert.notEqual(state.characters.indexOf(bodyOf(state, first)), where[1]);
  assert.equal(state.crown!.kept[first], kept, "theirs stops counting");
  // it glints, on a body and never by name
  let glints = 0;
  let last = 0;
  while (state.phase === "playing" && now < T0 + 200_000) {
    now += step;
    state = advanceMatch(state, now, {});
    for (const event of state.events) {
      if (event.id <= last) continue;
      last = event.id;
      if (event.t !== "glint") continue;
      glints++;
      assert.equal(event.actor ?? event.target, null);
      assert.equal(state.characters[event.body!].ownerId, state.crown!.holder);
    }
  }
  assert.ok(glints >= 5);
  assert.equal(state.winnerId, thief);
  assert.ok(state.crown!.kept[thief] >= CROWN_GOAL_MS);
});

test("抢皇冠: a stage tied at its cut when time's up plays on until it breaks", () => {
  let state = createMatch(people(4), T0, 4, "plaza", { mode: "crown", keep: 2, goalMs: null, lastsMs: 10_000 });
  state = run(state, T0, T0 + 10_500);
  // (only one of them ever wore it: second and third are level at nothing)
  assert.equal(state.phase, "playing");
  assert.ok(state.overtimeAt !== undefined);
  let now = T0 + 10_500;
  const thief = stillIn(state).find((owner) => owner !== state.crown!.holder)!;
  ({ state, now } = hit(state, thief, state.crown!.holder!, now));
  state = run(state, now, now + 1_000);
  assert.equal(state.phase, "over");
  assert.ok(modeRanking(state).slice(0, 2).includes(thief));
});

test("木头人: the big dumpling's turns come by the seed, with calls now quick, now slow", () => {
  const calls: number[] = [];
  for (let seed = 1; seed <= 20; seed++) {
    let before = -1;
    for (let now = T0; now < T0 + 60_000; now += step) {
      const beat = statueBeat(seed, T0, now);
      assert.deepEqual(beat, statueBeat(seed, T0, now));
      assert.ok(now >= beat.since && now < beat.endsAt);
      if (beat.phase === "call" && beat.n !== before) {
        before = beat.n;
        calls.push(beat.endsAt - beat.since);
      }
      if (beat.phase === "stop") assert.ok(beat.endsAt - beat.since > STOP_GRACE_MS + 500, "time to be seen");
    }
  }
  assert.ok(Math.min(...calls) >= CALL_MS.least && Math.max(...calls) <= CALL_MS.most);
  assert.ok(Math.max(...calls) - Math.min(...calls) > 800);
});

test("木头人: while it looks no passer-by moves, and a player who does goes back to the start", () => {
  let state = createMatch(people(2), T0, 9, "metro", { mode: "statues" });
  assert.equal(state.characters.length, 2 + crowdFor(2));
  for (const owner of ["p0", "p1"]) assert.ok(bodyOf(state, owner).x < START_X + 2);
  let caught = 0;
  let last = 0;
  let furthest = 0;
  for (let now = T0 + step; now < T0 + 60_000 && state.phase === "playing"; now += step) {
    const beat = statueBeat(state.seed, state.startedAt, now);
    // p0 never lets go of the stick; p1 stands still
    state = advanceMatch(state, now, { p0: { x: 1, y: 0 } });
    if (beat.phase === "stop" && now > beat.since + STOP_GRACE_MS + step) {
      for (const body of state.characters) {
        if (body.kind === "npc" && body.x > -9 && body.x < 109 && now >= body.stunnedUntil) assert.ok(Math.hypot(body.velocity.x, body.velocity.y) < 1, `${body.id} moves at ${body.x.toFixed(0)}`);
      }
    }
    furthest = Math.max(furthest, bodyOf(state, "p0").x);
    for (const event of state.events) {
      if (event.id <= last) continue;
      last = event.id;
      if (event.t !== "caught") continue;
      caught++;
      assert.equal(event.actor, "p0");
      const after = run(state, now, now + STUN_MS + step * 2);
      assert.ok(bodyOf(after, "p0").x < START_X + 12, `back at ${bodyOf(after, "p0").x.toFixed(0)}`);
    }
  }
  assert.ok(caught >= 5);
  assert.ok(furthest < FINISH_X, "never gets across like that");
  assert.equal(state.statues!.caught.p0, caught);
  assert.equal(state.statues!.caught.p1, undefined);
});

test("木头人: whoever walks when it looks away gets across, lap after lap, and home; the first home wins", () => {
  let state = createMatch(people(3), T0, 11, "plaza", { mode: "statues", laps: 2, keep: 2 });
  const seen: string[] = [];
  let last = 0;
  let now = T0;
  while (state.phase === "playing" && now < T0 + 170_000) {
    now += step;
    const walk = statueBeat(state.seed, state.startedAt, now).phase === "stop" ? { x: 0, y: 0 } : { x: 1, y: 0 };
    state = advanceMatch(state, now, { p0: walk, p1: { x: walk.x * 0.7, y: 0 } });
    for (const event of state.events) {
      if (event.id <= last) continue;
      last = event.id;
      if (event.t === "lap" || event.t === "home") seen.push(`${event.t} ${event.actor} ${event.n}`);
    }
  }
  assert.equal(state.phase, "over");
  assert.deepEqual(state.home, ["p0", "p1"]);
  assert.deepEqual(modeRanking(state), ["p0", "p1", "p2"]);
  assert.deepEqual(seen.filter((item) => item.includes("p0")), ["lap p0 1", "home p0 1"]);
  assert.equal(state.characters.filter((body) => body.ownerId === "p0").length, 0, "home: their body walks on as anyone's");
});

test("no view of a round says who is in which body, whatever is played", () => {
  for (const [index, mode] of MODES.entries()) {
    Math.random = dice(index + 50);
    const room = Room.create("1234", T0, 77 + index, { play: mode }, {});
    room.join("player-one", "One", "zh", "player", T0);
    room.join("player-two", "Two", "en", "player", T0);
    room.join("screen-one", "", "en", "screen", T0);
    room.handle("player-one", { t: "start" }, T0);
    let shown = 0;
    for (let now = T0 + step; now < T0 + 40_000 && room.playing; now += step) {
      room.advance(now);
      const game = room.st.game!;
      for (const [id, role] of [["player-one", "player"], ["player-two", "player"], ["screen-one", "screen"]] as const) {
        const view = room.view(id, role, now);
        checkWire(view, JSON.parse(JSON.stringify(view)));
        if (view.phase !== "playing") continue;
        for (const [at, body] of view.game!.avatars.entries()) {
          assert.equal(body.n ?? body.s, undefined);
          assert.equal(body.me, game.characters[at].ownerId === id ? 1 : undefined);
        }
        const hot = view.game!.hot;
        if (hot && hot.body !== null) {
          shown++;
          assert.ok(hot.leftMs <= HOT_GLOW_MS);
        }
        // (how hot it is, and which way: only in the hands it's in)
        assert.equal(view.game!.me?.heat !== undefined, game.hot?.holder === id);
        if (id === "screen-one") assert.equal(view.game!.me, null);
        const crown = view.game!.crown;
        if (crown) assert.equal(crown.name !== null, game.crown!.holder !== null);
      }
    }
    if (mode === "hot") assert.ok(shown > 0, "its last seconds show the body");
    // (混战 is for people; computers make up the number in the others)
    assert.equal(room.view("player-one", "player", T0).players.filter((player) => player.bot).length, { classic: 0, hot: 3, crown: 2, statues: 4 }[mode]);
  }
});

test("淘汰挑战赛's road: eight, six, four, three, two, one; every way to play comes up, never twice running", () => {
  assert.deepEqual(gauntletPath(8), [8, 6, 4, 3, 2, 1]);
  assert.deepEqual(gauntletPath(7), [7, 6, 4, 3, 2, 1]);
  assert.equal(gauntletCut(2), 1);
  const firsts = new Set<Mode>();
  for (let seed = 1; seed <= 200; seed++) {
    const modes = gauntletModes(8, seed);
    assert.equal(modes.length, 5);
    assert.equal(new Set(modes).size, 4);
    modes.forEach((mode, index) => index && assert.notEqual(mode, modes[index - 1]));
    assert.ok(modes.indexOf("statues") < 2);
    assert.ok(modes.indexOf("crown") >= 2);
    firsts.add(modes[0]);
  }
  assert.equal(firsts.size, 3);
  for (let count = 1; count <= 8; count++) assert.equal(gauntletLevels(count, 3).length, GAUNTLET_SEATS - count);
});

test("a comeback: once each, in the place of the last computer through, the best first; never in the final", () => {
  const computer = (owner: string) => owner.startsWith("c");
  const nobody = () => false;
  // a, b go out; c3 and c2 were the last computers through
  assert.deepEqual(comebacks(["c1", "p1", "c2", "c3", "a", "c4", "b"], 4, computer, nobody), { alive: ["c1", "p1", "a", "b"], back: [{ who: "a", from: "c3" }, { who: "b", from: "c2" }] });
  // a has had theirs
  assert.deepEqual(comebacks(["c1", "p1", "c2", "a", "b"], 3, computer, (owner) => owner === "a"), { alive: ["c1", "p1", "b"], back: [{ who: "b", from: "c2" }] });
  // more people than computers to take from
  assert.deepEqual(comebacks(["p1", "c1", "a", "b"], 2, computer, nobody), { alive: ["p1", "a"], back: [{ who: "a", from: "c1" }] });
  // no computers left; and the final has one winner
  assert.deepEqual(comebacks(["p1", "p2", "a"], 2, computer, nobody), { alive: ["p1", "p2"], back: [] });
  assert.deepEqual(comebacks(["c1", "a"], 1, computer, nobody), { alive: ["c1"], back: [] });
});

/** A gauntlet through the room, everyone wandering about, to its end; `each` view of the first person as it comes. */
function gauntlet(seed: number, ids: string[], each: (view: RoomView, now: number, room: Room) => void) {
  Math.random = dice(seed);
  let now = T0;
  const room = Room.create("1234", now, seed * 991, { play: "gauntlet" }, { readyMs: READY_MS });
  ids.forEach((id, index) => room.join(id, `P${index}`, "zh", "player", now + index));
  room.handle(ids[0], { t: "start" }, now);
  while (now < T0 + 1_500_000) {
    now += step;
    for (const [index, id] of ids.entries()) {
      const beat = room.st.game && room.view(id, "player", now).game!.beat;
      const turn = Math.floor(now / 1_500) + index * 3;
      room.setInput(id, beat ? { x: beat.phase === "stop" ? 0 : 0.9, y: 0 } : { x: Math.cos(turn * 1.7) * 0.5, y: Math.sin(turn * 1.7) * 0.5 }, now);
    }
    room.advance(now);
    room.goOn(now);
    const view = room.view(ids[0], "player", now);
    each(view, now, room);
    if (view.result?.knockout?.done) return { view, room, now };
  }
  throw new Error("the gauntlet never ended");
}

test("淘汰挑战赛: computers fill it up to eight, the last of each stage go out, and it goes on by itself", () => {
  let longest = 0;
  let comeback = 0;
  for (let seed = 1; seed <= 6; seed++) {
    let stage = 0;
    let over = 0;
    let was = "";
    const back = new Set<string>();
    const { view, room, now } = gauntlet(seed, ["person-one", "person-two"], (view, now, room) => {
      const game = view.game!;
      if (view.phase === "playing" && was !== "playing") {
        stage++;
        if (over) assert.ok(now - over >= NEXT_STAGE_MS && now - over < NEXT_STAGE_MS + 200, "a breath, then the next");
        const inside = view.players.filter((player) => player.inRound);
        assert.equal(inside.length, view.knockout!.path[stage - 1]);
        assert.equal(view.knockout!.stage, stage);
        assert.equal(game.mode, view.knockout!.modes![stage - 1]);
        assert.ok(!view.players.some((player) => player.bot && player.host));
      }
      if (view.phase === "over" && was === "playing") {
        over = now;
        const board = view.result!.board!;
        assert.equal(board.length, view.knockout!.path[stage - 1]);
        assert.equal(board.filter((place) => place.through).length, view.knockout!.path[stage]);
        if (!view.result!.knockout!.done) assert.equal(view.result!.knockout!.nextMode, view.knockout!.modes![stage]);
        // (whoever didn't get through drinks, back in a computer's place or not; computers don't)
        const missed = board.filter((place) => !place.bot && (!place.through || place.swap));
        assert.deepEqual([...(view.result!.penalty?.who ?? [])].sort(), missed.map((place) => place.name).sort());
        for (const place of missed) {
          if (!place.swap) continue;
          assert.ok(!back.has(place.name), "a comeback works once");
          back.add(place.name);
          const from = board.find((other) => other.name === place.swap)!;
          assert.ok(from.bot && !from.through && from.swap === place.name);
        }
        const mine = view.result!.knockout!.you;
        if (view.result!.knockout!.final) assert.ok(mine !== "back" && mine !== "through");
        else assert.equal(mine, !board.some((place) => place.you) ? null : missed.some((place) => place.you) ? (back.has("P0") && board.find((place) => place.you)!.swap ? "back" : "out") : "through");
      }
      was = view.phase;
      checkWire(view, JSON.parse(JSON.stringify(view)));
      assert.equal(room.info(now).players, 2);
    });
    const table = view.result!.knockout!.table!;
    assert.equal(table.length, GAUNTLET_SEATS);
    assert.deepEqual(table.map((place) => place.n), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(table[0].name, view.result!.knockout!.champion);
    assert.equal(table[0].out, undefined);
    const outs = table.slice(1).map((place) => place.out ?? 99);
    assert.deepEqual(outs, [...outs].sort((a, b) => b - a), "the later out, the higher up");
    longest = Math.max(longest, now - T0);
    comeback += back.size;
    assert.ok(stage >= 2, "nobody's evening ends in its first stage");
    // back to the lobby: only people there
    room.handle("person-one", { t: "lobby" }, now);
    assert.deepEqual(room.view("person-one", "player", now).players.map((player) => player.name), ["P0", "P1"]);
  }
  assert.ok(longest < 15 * 60_000);
  assert.ok(comeback > 0, "someone came back");
});

test("淘汰挑战赛: whoever comes in during it takes over a computer; whoever leaves is out; nobody can come in as one", () => {
  Math.random = dice(3);
  let now = T0;
  const room = Room.create("1234", now, 5, { play: "gauntlet" }, {});
  for (const id of ["person-one", "person-two"]) room.join(id, id, "en", "player", now);
  room.handle("person-one", { t: "start" }, now);
  assert.equal(room.st.members.filter((member) => member.bot !== undefined).length, 6);
  assert.equal(room.join("computer-1", "Sneaky", "en", "player", now), "identity");
  assert.equal(room.join("person-new", "Late", "en", "player", now), "ok");
  assert.ok(!room.view("person-new", "player", now).players.find((player) => player.you)!.inRound);
  const first = room.view("person-one", "player", now);
  const names = first.players.filter((player) => player.bot).map((player) => player.name);
  assert.ok(names.every((name) => (COMPUTER_NAMES.en as readonly string[]).includes(name)));
  assert.equal(new Set(first.players.filter((player) => player.inRound).map((player) => player.seat)).size, 8);
  while (room.playing) room.advance((now += step));
  room.presence("person-two", false, now);
  const alive = [...room.st.knockout!.alive];
  if (!alive.includes("person-one") && !alive.includes("person-two")) return;
  room.handle("person-one", { t: "start" }, now);
  assert.ok(room.playing);
  const view = room.view("person-new", "player", now);
  assert.ok(view.players.find((player) => player.you)!.inRound, "in it now");
  assert.ok(!view.players.find((player) => player.name === "person-two")?.inRound);
  assert.equal(view.players.filter((player) => player.inRound).length, alive.filter((owner) => owner !== "person-two").length);
});

test("the computers play each way to its end by themselves, in good time", () => {
  for (const mode of ["hot", "crown", "statues"] as const) {
    for (let seed = 1; seed <= 3; seed++) {
      Math.random = dice(seed * 31);
      let now = T0;
      const who = people(5).map((player, index) => ({ id: player.id, level: (index % 3) as Level }));
      let state = createMatch(people(5), now, seed * 17, ARENAS[seed % 4], { mode });
      const inputs: Record<string, Vector> = {};
      const brains = new Computers();
      while (state.phase === "playing" && now < T0 + 280_000) {
        now += step;
        brains.think(state, who, { move: (id, stick) => (inputs[id] = stick), act: (id, what) => what === "punch" && (state = startPunch(state, id, now)) }, now);
        state = advanceMatch(state, now, inputs);
      }
      const seconds = (now - T0) / 1000;
      assert.equal(state.phase, "over");
      assert.ok(seconds > 30 && seconds < 260, `${mode} took ${seconds} s`);
      assert.equal(modeRanking(state).length, 5);
    }
  }
});
