import assert from "node:assert/strict";
import test from "node:test";
import {
  ARENAS, MATCH_MS, NPC_FOUL_STUN_MS, PUNCH_WINDUP_MS, SIMULATION_STEP_MS as STEP, STUN_MS,
  advanceMatch, createMatch, leavesAt, momentAt, type ArenaId
} from "../src/engine";
import { Room } from "../src/room/room";

const players = ["one", "two", "three", "four"].map(id => ({ id, name: id }));

function round(arena: ArenaId, seed: number) {
  let game = createMatch(players, 0, seed, arena, { cut: 2 });
  const starts: [number, string][] = [];
  const last = new Map<string, number>();
  let people = 0;
  let crowd = 0;
  for (let now = STEP; now <= MATCH_MS + 5_000; now += STEP) {
    const before = game;
    game = advanceMatch(game, now, {});
    for (const body of game.characters) {
      if (body.lastCrowdPunchAt !== now) continue;
      assert.equal(body.kind, "npc");
      assert.equal(body.pose, "windup");
      assert.equal(body.attackResolveAt, now + PUNCH_WINDUP_MS);
      assert.ok(now >= 8_000 && now < MATCH_MS - 10_000 && game.overtimeAt === undefined);
      assert.equal(momentAt(game, now), null);
      assert.equal(momentAt(game, now + PUNCH_WINDUP_MS), null);
      assert.ok(now >= body.stunnedUntil && !body.gone && body.decoyAt == null);
      assert.ok(now < (leavesAt(game, body.id) ?? Infinity));
      assert.ok(now - (starts.at(-1)?.[0] ?? -Infinity) >= 2_500);
      assert.ok(now - (last.get(body.id) ?? -Infinity) >= 20_000);
      starts.push([now, body.id]);
      last.set(body.id, now);
    }
    for (const event of game.events) {
      if (event.id < before.nextEventId) continue;
      assert.notEqual(event.t, "swing");
      if (event.t !== "foul") continue;
      assert.equal(event.actor, null);
      if (event.target) people++;
      else crowd++;
    }
  }
  assert.ok(game.overtimeAt !== undefined);
  return { starts, people, crowd };
}

for (const arena of ARENAS) {
  test(arena + ": crowd punches over 20 rounds", () => {
    let total = 0, people = 0, crowd = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const result = round(arena, seed);
      total += result.starts.length;
      people += result.people;
      crowd += result.crowd;
    }
    console.log({ arena, average: total / 20, people, crowd, misses: total - people - crowd });
    assert.ok(total >= 200 && total <= 400);
  });
}

test("replaying a seed repeats every puncher and tick", () => {
  assert.deepEqual(round("gallery", 42), round("gallery", 42));
});

for (const kind of ["npc", "player", "trickster", "miss"] as const) {
  test("a passer-by resolves a punch: " + kind, () => {
    const members = players.map(({ id }) => ({ id: "player-" + id, name: id }));
    const room = Room.create("1234", 0, 1, {}, {});
    for (const player of members) assert.equal(room.join(player.id, player.name, "en", "player", 0), "ok");
    room.handle("player-one", { t: "start" }, 1);
    const game = createMatch(members, 0, 1, "plaza", { tricksters: [{ id: "joker", name: "Joker" }] });
    room.st.game = game;
    game.runs = { "player-one": { streak: 2, best: 2 } };
    game.spottedBy = { "player-one": { "player-two": 1 } };
    game.firstBlood = "player-two";
    const attacker = game.characters.length - 1;
    assert.equal(game.characters[attacker].kind, "npc");
    const victim = game.characters.findIndex(body => kind === "player" ? body.ownerId === "player-one" : body.kind === kind);
    // (out of the way, and off every spot there's something to do at)
    for (const body of game.characters) Object.assign(body, { x: 8, y: 34 });
    Object.assign(game.characters[attacker], { x: 40, y: 28, facing: 0, plan: { ...game.characters[attacker].plan, mode: "walk", x: 60, y: 28, until: 900 }, attackResolveAt: PUNCH_WINDUP_MS, pose: "windup" });
    if (victim >= 0) Object.assign(game.characters[victim], {
      x: 46, y: 28, blendUntil: 900, attackResolveAt: 800, decoyAt: 0
    });
    const stats = structuredClone(game);
    const views = (now: number) => {
      const tv = room.view("screen", "screen", now).game!;
      for (const { id } of members) {
        const phone = room.view(id, "player", now).game!;
        assert.deepEqual(phone.avatars.map(({ me, ...body }) => body), tv.avatars);
        assert.deepEqual(phone.events, tv.events.map(event => ({ ...event, onYou: kind === "player" && id === "player-one" })));
      }
      for (const event of tv.events) assert.deepEqual(event, { id: event.id, t: "foul", byYou: false, onYou: false });
    };
    views(0);
    let result = game;
    let now = 0;
    while (now < PUNCH_WINDUP_MS) {
      now += STEP;
      result = advanceMatch(result, now, {});
    }
    room.st.game = result;
    views(now);
    if (kind === "miss") {
      assert.deepEqual(result.events, []);
      assert.equal(result.characters[attacker].pose, "punch");
      return;
    }
    const hit = result.characters[victim];
    const puncher = result.characters[attacker];
    assert.deepEqual(result.events, [{ id: game.nextEventId, t: "foul", actor: null, target: hit.ownerId }]);
    assert.equal(puncher.pose, "stunned");
    assert.equal(puncher.stunnedUntil, now + NPC_FOUL_STUN_MS);
    assert.equal(hit.pose, "stunned");
    assert.equal(hit.stunnedUntil, now + STUN_MS);
    assert.ok(Math.abs(Math.hypot(hit.recoil.x, hit.recoil.y) - 12) < 1e-6);
    assert.equal(hit.hideAt, null);
    assert.equal(hit.attackResolveAt, null);
    assert.equal(hit.blendUntil, 0);
    assert.equal(hit.decoyAt, null);
    for (const key of ["runs", "spottedBy", "firstBlood"] as const) assert.deepEqual(result[key], stats[key]);
    for (const key of ["score", "fouls", "tagged", "fooled"] as const) {
      assert.deepEqual(result.characters.map(body => body[key]), stats.characters.map(body => body[key]));
    }
    for (let at = now + STEP; at <= hit.stunnedUntil + STEP; at += STEP) result = advanceMatch(result, at, {});
    const up = result.characters[victim];
    assert.equal(up.ownerId, hit.ownerId);
    assert.notEqual(up.pose, "stunned");
    assert.ok(Math.hypot(up.x - hit.x, up.y - hit.y) < 4);
    assert.equal(result.events.length, 1, JSON.stringify(result.events));
  });
}
