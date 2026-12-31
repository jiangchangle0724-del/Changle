import assert from "node:assert/strict";
import { ARENA, EXIT_PAST, FEAST_POINTS, SHUTDOWN_FROM, TAGGER_SHOWN_MS, leavesAt, tagCall, type MatchState } from "../../src/engine";
import { EVENTS_A_ROUND, type Room } from "../../src/room/room";
import type { RoomView, GameView } from "../../src/room/protocol";

// protocol.ts: adding even one identifier could expose the shuffled crowd.
const fields: Record<string, Set<string>> = Object.fromEntries(Object.entries({
  view: "code table phase round you arenaVotes arenaVoters players screens speakers stage settings match knockout turns game result ended now",
  you: "role host vote", arenaVotes: "plaza gallery metro market", arenaVoters: "plaza gallery metro market", settings: "penalties custom match play",
  players: "name seat online host inRound you score tagged total rank through out trickster wild bot lives kept laps fallen home hat",
  match: "index of", knockout: "stage stages through final path out done modes spare wild",
  game: "phase off mode keep hot crown beat arena drift endsAt remainingMs readyMs intoMs scoreToWin overtime thinning avatars events me moment glance lights",
  hot: "name seat you leftMs lastsMs body lives", crown: "name seat you goalMs", beat: "phase n sinceMs callMs laps",
  drift: "x y", overtime: "sinceMs", glance: "x y endsInMs", lights: "box sinceMs",
  moment: "kind endsInMs crackers bike spot", crackers: "x y landsInMs bangsInMs",
  bike: "y dir sinceMs", spot: "dir y wave phase sinceMs",
  me: "trickster punchReadyAt blendReadyAt maxSpeed distracts switches canPull bites at tasting heat lean",
  avatars: "x y f vx vy p z me n w s by bs o k", events: "id t stall byYou onYou name nameSeat call ended whom whomSeat who whoSeat body n",
  result: "round mode board winner winnerSeat youWon penalty overtime tricksters awards mine match knockout",
  penalty: "kind who seats times", tricksters: "name seat n you back", awards: "name seat award you",
  mine: "by got", by: "name seat n", got: "name seat n",
  resultMatch: "index of next done winner winnerSeat youWon awards",
  resultKnockout: "stage final through you next nextPlayers nextTricksters nextWild nextMode nextInMs table done champion championSeat awards",
  board: "name seat you bot n through swap wild out", table: "name seat you bot n through out"
}).map(([key, names]) => [key, new Set(names.split(" "))]));

// A dropped field or NaN on the wire could freeze a phone's clock or crowd.
export function checkWire(a: any, b: any, key = "view"): void {
  if (a === null || typeof a !== "object") {
    if (a !== b || a === undefined || (typeof a === "number" && !Number.isFinite(a))) assert.fail(key);
    return;
  }
  if (Array.isArray(a)) {
    assert(Array.isArray(b));
    assert.equal(a.length, b.length);
    for (let i = 0; i < a.length; i++) checkWire(a[i], b[i], key);
    return;
  }
  const allowed = fields[key];
  assert.equal(Object.keys(a).length, Object.keys(b).length);
  for (const k of Object.keys(a)) {
    if (!allowed?.has(k)) assert.fail(`unknown ${key}.${k}`);
    const child = key === "result" && k === "match" ? "resultMatch"
      : key === "result" && k === "knockout" ? "resultKnockout" : k;
    checkWire(a[k], b[k], child);
  }
}

const kinds = new Set("tag foul fooled swing hide bite feast decoy lights blast bike overtime over".split(" "));
const publicKeys = ["x", "y", "f", "vx", "vy", "p", "z", "o"] as const;

// Comparing phones must not reveal a rival's body or keep a tagger labelled.
export function crowd(room: Room, view: RoomView, common: GameView, id: string, ledger: Ledger) {
  const game = room.st.game!;
  const g = view.game!;
  assert.equal(g.avatars.length, game.characters.length);
  assert.equal(g.avatars.length, common.avatars.length);
  const hit = ledger.hits.get(id);
  for (const [i, a] of g.avatars.entries()) {
    const body = game.characters[i];
    const at = leavesAt(game, body.id);
    const leaving = body.kind === "npc" && at !== null && at <= view.now;
    const min = leaving ? -EXIT_PAST - 2 : ARENA.marginX;
    assert(a.x >= min && a.x <= ARENA.width - min && a.y >= ARENA.marginY && a.y <= ARENA.height - ARENA.marginY);
    for (const k of publicKeys) assert.equal(a[k], common.avatars[i][k]);
    // (dizzy from a wrong punch: whoever threw it, a passer-by as well)
    assert.equal(a.z, body.pose === "stunned" && view.now < (body.dizzyUntil ?? 0) ? 1 : undefined);
    if (view.phase !== "playing") continue;
    assert(!("n" in a || "w" in a || "k" in a || "s" in a));
    assert.equal(a.me, body.ownerId === id ? 1 : undefined);
    const visible = hit && hit.index === i && body.ownerId === hit.actor && view.now < hit.at + TAGGER_SHOWN_MS;
    assert.equal(a.by, visible ? name(room, hit.actor) : undefined);
    assert.equal(a.bs, visible ? seat(room, hit.actor) : undefined);
  }
}

function name(room: Room, id: string | null) {
  return room.st.members.find(m => m.id === id)?.name;
}

function seat(room: Room, id: string | null) {
  return room.st.members.find(m => m.id === id)?.seat;
}

// Wrong recipients hear private cues or learn who threw a distraction.
export function events(room: Room, view: RoomView, id: string, floor: number) {
  let last = floor;
  let index = 0;
  for (const e of room.st.game!.events) {
    assert(kinds.has(e.t));
    const byYou = e.actor === id;
    const onYou = e.target === id || !!e.targets?.includes(id);
    if ((e.t === "decoy" || e.t === "lights") && !byYou) continue;
    const item = view.game!.events[index++];
    assert(item.id > last);
    last = item.id;
    assert.equal(last, view.round * EVENTS_A_ROUND + e.id);
    assert.equal(item.t, e.t);
    assert.equal(item.byYou, byYou);
    assert.equal(item.onYou, onYou);
    const personal = (e.t === "tag" || e.t === "fooled") && (byYou || onYou);
    assert.equal(item.name, personal ? name(room, onYou ? e.actor : e.target) : undefined);
    assert.equal(item.who, e.t === "tag" ? name(room, e.actor) : e.t === "fooled" ? name(room, e.target) : undefined);
    assert.equal(item.whom, e.t === "tag" ? name(room, e.target) : undefined);
    // (a colour says who as plainly as a name: it comes with the name, or not at all)
    assert.equal(item.nameSeat, personal ? seat(room, onYou ? e.actor : e.target) : undefined);
    assert.equal(item.whoSeat, e.t === "tag" ? seat(room, e.actor) : e.t === "fooled" ? seat(room, e.target) : undefined);
    assert.equal(item.whomSeat, e.t === "tag" ? seat(room, e.target) : undefined);
    assert.equal(item.call, e.t === "tag" ? e.call : undefined);
    assert.equal(item.ended, e.t === "tag" ? e.ended : undefined);
    assert.equal(item.stall, e.t === "bite" ? e.stall : undefined);
  }
  assert.equal(index, view.game!.events.length);
  return last;
}

// Reconstruct runs in event order, so simultaneous hits can't steal a point or a call.
export class Ledger {
  last = 0;
  hits = new Map<string, { actor: string; index: number; at: number }>();
  scores = new Map<string, number>();
  runs = new Map<string, { streak: number; tags: number }>();

  update(game: MatchState, now: number) {
    for (const e of game.events) {
      if (e.id <= this.last) continue;
      assert.equal(e.id, ++this.last);
      const actor = e.actor!;
      if (e.t === "tag") {
        const first = !this.runs.size;
        const run = this.runs.get(actor) ?? { streak: 0, tags: 0 };
        assert.equal(e.call, tagCall(++run.streak, ++run.tags, first));
        this.runs.set(actor, run);
        const victim = this.runs.get(e.target!);
        assert.equal(e.ended, victim && victim.streak >= SHUTDOWN_FROM ? victim.streak : undefined);
        if (victim) victim.streak = 0;
        this.hits.set(e.target!, { actor, index: game.characters.findIndex(c => c.ownerId === actor), at: now });
      }
      if (e.t === "tag" || e.t === "feast") {
        this.scores.set(actor, (this.scores.get(actor) ?? 0) + (e.t === "tag" ? 1 : FEAST_POINTS));
      }
    }
    for (const id of this.runs.keys()) assert(game.runs?.[id]);
    for (const [id, r] of Object.entries(game.runs ?? {})) {
      assert(r.streak <= (r.tags ?? 0) && r.best >= r.streak);
      assert.equal(r.streak, this.runs.get(id)?.streak ?? 0);
      assert.equal(r.tags, this.runs.get(id)?.tags ?? 0);
    }
  }
}
