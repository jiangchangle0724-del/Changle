import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { ARENAS, FIELD, MAX_PLAYERS, MATCH_MS, OVERTIME_MS, MATCH_PLACES, READY_MS, SIMULATION_STEP_MS as step, knockoutPath } from "../../src/engine";
import { Room, KNOCKOUT_FROM } from "../../src/room/room";
import type { RoomView, ClientMsg } from "../../src/room/protocol";
import { checkWire, crowd, events, Ledger } from "./checks";

// Mulberry32, including the schedule of network and storage interruptions.
function random(seed: number) {
  return (limit: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = seed;
    x = Math.imul(x ^ x >>> 15, x | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return Math.floor(((x ^ x >>> 14) >>> 0) / 4294967296 * limit);
  };
}

const phone = (i: number) => "player-" + i;

export function evening(seed: number, restore: boolean, expected?: string[]) {
  const pick = random(seed);
  // (one table in three is more than a round takes: they take turns)
  const count = seed % 3 === 1 ? FIELD + 1 + pick(MAX_PLAYERS - FIELD) : 2 + pick(7);
  const screens = pick(3);
  // Some tables play the production clock with sleep gaps, others exercise every step
  // of short rounds with two rivals initially facing each other.
  const full = seed % 3 === 0;
  const roundMs = full ? MATCH_MS : 4000;
  const overtimeMs = full ? OVERTIME_MS : 1500;
  const phones = Array.from({ length: count }, (_, i) => phone(i));
  const tvs = Array.from({ length: screens }, (_, i) => "screen-" + i);
  const host = phones[0];
  const places = count > FIELD ? ARENAS.length : MATCH_PLACES;
  const saves = [2 + pick(8), 50 + pick(12)];
  const trace: string[] = [];
  let tick = 0, now = 0, floor = 0, highest = 0;
  let room = Room.create("1234", now, seed, {}, full ? undefined : { roundMs, overtimeMs, duel: true });
  let frame = "";
  let ledger = new Ledger();
  const previous = new Map<string, number>();
  const totals = new Map<string, number>();
  let remaining = roundMs;
  let deadline = 0;
  let latest: RoomView;
  let lastClock: RoomView["game"] = null;
  const eliminated = new Map<string, number>();

  // Neither reconnecting nor a second copy of the results should change the standings.
  function standings(v: RoomView) {
    // Phones join in index order, including the late arrivals. Names may coincide.
    v.players.forEach((p, i) => {
      const id = phones[i];
      assert.equal(p.score, ledger.scores.get(id) ?? 0);
      assert(p.score >= (previous.get(id) ?? 0));
      if (!p.online || eliminated.has(id)) assert.equal(p.score, previous.get(id) ?? 0);
      previous.set(id, p.score);
      if (v.match) assert.equal(p.total, (totals.get(id) ?? 0) + (v.phase === "over" ? p.score + (p.trickster ?? 0) : 0));
      if (eliminated.has(id)) assert.equal(p.out, eliminated.get(id));
    });
  }

  // With more people than a round takes, eight hunt and everyone else is a trickster: nobody just watches.
  function parts(v: RoomView) {
    const here = v.players.filter((p) => p.inRound || p.trickster !== undefined).length;
    const hunting = v.players.filter((p) => p.inRound).length;
    assert(hunting <= FIELD && here - hunting <= MAX_PLAYERS - hunting);
    if (!v.knockout && here > FIELD) assert.equal(hunting, FIELD);
    if (here < v.players.length) return;
    if (v.players.length > FIELD) assert.equal(here - hunting, v.players.length - hunting);
  }

  // An expired clock must not strand the table, even on the first tick after sleep.
  function clock(v: RoomView) {
    const g = v.game!;
    assert(g.remainingMs >= 0 && g.remainingMs <= remaining);
    if (lastClock?.overtime && g.overtime) assert(g.overtime.sinceMs >= lastClock.overtime.sinceMs);
    if (lastClock?.moment && g.moment && lastClock.moment.kind === g.moment.kind &&
        v.now - latest.now <= step) assert(g.moment.endsInMs <= lastClock.moment.endsInMs);
    lastClock = g;
    remaining = g.remainingMs;
    // (still while everyone gets ready: a full round's first few seconds, when nothing can happen yet)
    assert.equal(remaining, v.phase === "over" ? 0 : Math.min(roundMs, Math.max(0, g.endsAt - now)));
    assert.equal(g.readyMs, v.phase === "over" ? 0 : Math.max(0, g.endsAt - roundMs - now));
    if (g.readyMs > 0) assert(g.events.length === 0 && g.moment === null && v.players.every((p) => p.score === 0));
    assert(now < deadline || v.phase === "over");
    for (const ms of [g.overtime?.sinceMs, g.glance?.endsInMs, g.lights?.sinceMs, g.moment?.endsInMs,
      g.moment?.spot?.sinceMs, g.moment?.bike?.sinceMs]) assert((ms ?? 0) >= 0);
  }

  // Hash every serialized frame in delivery order without retaining an evening in memory.
  function inspect() {
    let common: RoomView | undefined;
    if (room.st.game) ledger.update(room.st.game, now);
    const batch = createHash("sha256");
    for (const { id, role, online } of room.st.members) {
      if (!online) continue;
      const v = room.view(id, role, now);
      frame = JSON.stringify(v);
      batch.update(id).update(frame);
      checkWire(v, JSON.parse(frame));
      common ??= v;

      if (!v.game) continue;
      clock(v);
      standings(v);
      parts(v);
      crowd(room, v, common.game!, id, ledger);
      highest = Math.max(highest, events(room, v, id, floor));
    }
    if (common) latest = common;
    else {
      // With every socket gone the next view would hide whether a point came while offline.
      for (const [id, score] of ledger.scores) assert.equal(score, previous.get(id) ?? 0);
    }
    const digest = batch.digest("hex");
    if (expected) assert.equal(digest, expected[trace.length], "delivery changed on replay");
    trace.push(digest);
    if (!common && now >= deadline) assert(!room.playing);
  }

  function send(id: string, msg: unknown) {
    room.handle(id, msg as ClientMsg, now);
    inspect();
  }
  function join(id: string) {
    assert.equal(room.join(id, id === phone(1) ? host : id, "en", id.startsWith("screen") ? "screen" : "player", now), "ok");
  }
  function advance(ms = step) {
    tick++;
    now += ms;
    room.advance(now);
    inspect();
    if (restore && saves.includes(tick)) room = new Room(structuredClone(room.st));
  }
  function reconnect(ids: string[], gap = step) {
    for (const id of ids) room.presence(id, false, now);
    advance(gap);
    for (const id of ids) room.presence(id, true, now);
    inspect();
  }

  // A stage must cut the field exactly once and leave the right phone wearing the crown.
  function finish(stage: number, path: number[]) {
    const v = latest;
    assert.equal(v.phase, "over");
    if (path.length) {
      const k = v.result!.knockout!;
      assert.equal(k.stage, stage);
      assert.equal(k.through, path[stage]);
      assert.equal(k.done, stage === path.length - 1);
      for (const [i, p] of v.players.entries()) {
        if (!p.inRound) continue;
        assert(!eliminated.has(phones[i]));
        if (!p.through) {
          assert.equal(p.out, stage);
          eliminated.set(phones[i], stage);
        }
      }
      assert.equal(count - eliminated.size, path[stage]);
      if (k.done) {
        const champions = phones.filter(id => room.view(id, "player", now).result!.knockout!.you === "champion");
        assert.equal(champions.length, 1);
        assert(!eliminated.has(champions[0]));
        assert.equal(k.champion, v.players[phones.indexOf(champions[0])].name);
      }
    } else if (v.match) {
      const m = v.result!.match!;
      assert.equal(m.index, stage);
      assert.equal(m.done, stage === places);
      for (const [i, p] of v.players.entries()) totals.set(phones[i], p.total!);
      const top = Math.max(...totals.values());
      const leaders = v.players.filter(p => p.total === top);
      const winner = m.done && top > 0 && leaders.length === 1 ? leaders[0] : null;
      assert.equal(m.winner, winner?.name ?? null);
      for (const [i, id] of phones.entries()) {
        assert.equal(room.view(id, "player", now).result!.match!.youWon, v.players[i] === winner);
      }
    }
  }

  // The lobby's warm-up: whatever a phone, a screen or a stranger says, only sound sticks and punches go on,
  // and only to whom they concern; once a round is on, none do.
  function warm() {
    for (const id of [...tvs, ...phones, "stranger"]) {
      const say = (msg: unknown) => room.handle(id, msg as ClientMsg, now);
      say({ t: "stage", on: pick(5) ? true : "yes" });
      for (const x of [NaN, Infinity, 1e9, "bad", { toString: 0 }, null, undefined, pick(3) - 1]) {
        if (!room.playing) now += 30;
        say({ t: "warm", x, y: -1 });
      }
      say({ t: "warmPunch" });
      for (const by of [0, 1, 99, -1, "0", null]) say({ t: "bonk", by, who: pick(3) });
    }
    const relays = room.takeRelays();
    if (room.playing) assert.equal(relays.length, 0);
    for (const { to, message } of relays) {
      assert(to.length);
      for (const id of to) {
        const member = room.st.members.find((item) => item.id === id);
        assert(member?.online);
        assert.equal(member.role, message.t === "bonk" ? "player" : "screen");
      }
      if (message.t === "warm") assert(Math.hypot(message.x, message.y) <= 1.01 && message.seat >= 0);
    }
    inspect();
  }

  function play(stage: number, path: number[], single = false) {
    floor = highest;
    ledger = new Ledger();
    previous.clear();
    lastClock = null;
    remaining = roundMs;
    deadline = now + (full ? READY_MS : 0) + roundMs + (path.length ? overtimeMs : 0) + 1000;
    send(host, { t: "start" });
    assert(room.playing);
    if (!single) assert(path.length ? latest.knockout : latest.match);
    else assert(!latest.knockout && !latest.match);
    send(host, { t: "punch" });
    advance();
    send(host, { t: "punch" });
    advance();
    advance();
    advance();
    for (const id of ledger.hits.keys()) reconnect([id]);
    reconnect([host]);
    if (single && stage === 1) {
      for (const id of phones.slice(2)) join(id);
      for (const id of tvs) join(id);
    }
    for (const id of [...phones, ...tvs, "stranger"]) {
      send(id, { t: "ears", on: true });
      for (const x of [NaN, Infinity, 1e9, "bad", { toString: 0 }, pick(3) - 1]) {
        send(id, { t: "move", x, y: -1 });
      }
      for (const t of ["lights", "distract", "blend", "punch", "punch"]) send(id, { t });
    }
    warm();
    reconnect([...phones, ...tvs]);
    send(phones[1], { t: "leave" });
    advance();
    join(phones[1]);
    if (single && stage === 2) {
      // Let accepted wind-ups finish first (the disconnect during wind-up has its own test).
      for (let i = 0; i < 4; i++) advance();
      // Nobody is there to receive the last frame. Reconnect to the finished round.
      reconnect([...phones, ...tvs], 600000);
      assert(!room.playing);
    }
    let dropped = false;
    const jump = 22 + pick(12);
    for (let i = 0; room.playing; i++) {
      if (latest.game?.overtime && !dropped) {
        dropped = true;
        reconnect([host]);
      }
      if (i % 4 === 0) {
        const id = phones[pick(count)];
        send(id, pick(2) ? { t: "punch" } : { t: "move", x: pick(3) - 1, y: pick(3) - 1 });
      }
      const sleep = i === jump || (full && i > jump && i % 5 === 0);
      advance(sleep ? (single || full ? 30000 : 2000) : step);
    }
    send(host, { t: "punch" });
    finish(stage, path);
  }

  try {
    phones.slice(0, 2).forEach(join);
    tvs.forEach(join);
    send(host, { t: "match", on: false });
    const penalties = !!pick(2);
    send(host, { t: "penalties", on: penalties });
    warm();
    play(1, [], true);
    play(2, [], true);
    send(host, { t: "lobby" });
    warm();
    for (const id of phones) send(id, { t: "vote", arena: ARENAS[pick(ARENAS.length)] });
    send(host, { t: "match", on: true });
    send(host, { t: "penalties", on: !penalties });
    const path = count >= KNOCKOUT_FROM && count <= FIELD ? knockoutPath(count) : [];
    const rounds = path.length ? path.length - 1 : places;
    for (let stage = 1; stage <= rounds; stage++) play(stage, path);
    assert(tick >= saves[1]);
    for (let i = count; i < MAX_PLAYERS; i++) join(phone(i));
    assert.equal(room.join(phone(MAX_PLAYERS), "Extra", "en", "player", now), "full");
    if (expected) assert.equal(trace.length, expected.length);
    return trace;
  } catch (cause) {
    throw new Error(`STRESS_SEED=${seed} tick=${tick} now=${now} frame=${frame}`, { cause });
  }
}
