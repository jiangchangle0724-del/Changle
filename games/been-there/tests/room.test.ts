// The room, driven by scripted phones on a fake clock: whole games, reconnects, auctions, saves.
// Phones decide from what their own view shows (the same data a real phone gets).
import assert from "node:assert/strict";
import { test } from "node:test";
import * as E from "../src/engine";
import { random } from "../src/engine/rng";
import { TIMING, TRIVIA_PRIZE, TRIVIA_WRONG, type ClientMsg, type RoomView, type ServerMsg } from "../src/room/protocol";
import { DROP } from "../src/room/drop";
import { Room, type RoomEnv } from "../src/room/room";
import { playMs } from "../src/room/beats";
import { FORFEITS } from "../src/room/party";
import { SEEN_KEEP, TRIVIA, TRIVIA_BY_ID } from "../src/room/trivia";

class Clock {
  t = 1_700_000_000_000;
  now = () => this.t;
}

function makeEnv(clock: Clock, seed = 1): RoomEnv {
  const h = { seed };
  return { now: clock.now, random: () => random(h) };
}

interface Phone {
  id: string;
  key: string;
  brain: E.Brain;
  toasts: string[];
  tried: Set<string>;
  declineBuys?: boolean;
}

function phone(n: number): Phone {
  return { id: `member-${n}-xxxxxxxx`, key: `key-${n}-secret-xxxx`, brain: E.newBrain(E.STYLES.balanced, 100 + n), toasts: [], tried: new Set() };
}

class Table {
  clock = new Clock();
  room: Room;
  phones: Phone[] = [];
  views = new Map<string, RoomView>();
  /** Every feed item the room ever produced (the room itself keeps only the latest). */
  seen: import("../src/room/protocol").FeedItem[] = [];
  private lastFeed = 0;
  constructor(settings: Partial<import("../src/room/protocol").Settings> = {}, seed = 1) {
    this.room = Room.create("1234", makeEnv(this.clock, seed), { speed: 0.05, ...settings });
  }
  join(p: Phone, name: string) {
    assert.ok(this.room.join(p.id, p.key, { name }));
    this.phones.push(p);
    this.settle();
  }
  refusals: string[] = [];
  send(p: Phone, msg: ClientMsg) {
    const before = p.toasts.length;
    const pk = this.room.st.game?.s.pending?.k;
    this.room.handle(p.id, msg);
    this.settle();
    if (p.toasts.length > before && p.toasts.at(-1) === "cantDoThat") {
      let extra = "";
      if (msg.t === "manage") {
        const gs = this.room.st.game!.s;
        const grp = E.groupAt(msg.at);
        extra = ` at=${msg.at} seat=${msg.seat} who=${(gs.pending as { who?: number })?.who} group=${grp} ` +
          JSON.stringify((grp ? E.GROUP_SPACES[grp] : [msg.at]).map((x) => [x, gs.deeds[x]]));
      }
      this.refusals.push(`${msg.t}${"k" in msg ? ":" + msg.k : ""}@${pk}${msg.t === "act" ? " " + JSON.stringify(msg.a) : ""}${extra}`);
    }
  }
  settle() {
    for (const f of this.room.st.feed) if (f.id > this.lastFeed) this.seen.push(f);
    this.lastFeed = Math.max(this.lastFeed, ...this.room.st.feed.map((f) => f.id));
    const out = this.room.flush();
    for (const [id, msg] of out.direct) {
      const ph = this.phones.find((x) => x.id === id);
      if (ph && msg.t === "toast") ph.toasts.push(msg.key);
    }
    return out;
  }
  view(p: Phone) {
    return this.room.view(p.id);
  }
  /**
   * Each phone makes the decision its view says it owes. Returns true if anyone did something.
   * With `stop`: not one move more once it says so.
   */
  phonesAct(stop?: () => boolean): boolean {
    let acted = false;
    for (const p of this.phones) {
      if (acted && stop?.()) return true;
      const v = this.view(p);
      const g = v.game;
      if (!g || v.phase !== "playing" || g.paused) continue;
      // A party forfeit holds the game: its team does it and says so; nobody else can move meanwhile.
      if (g.forfeit) {
        if (v.you.seats.includes(g.forfeit.seat)) {
          this.send(p, { t: "forfeit", id: g.forfeit.id, op: "done" });
          return true;
        }
        continue;
      }
      assert.equal(g.s.seed, 0, "the dice seed never leaves the server");
      assert.equal(g.s.decks.journey.length, 0, "card order never leaves the server");
      const pd = g.s.pending;
      if (!pd) continue;
      if ("votes" in pd) assert.deepEqual(pd.votes, {}, "votes stay hidden until everyone has answered");
      // Rio: a dance waits for its team's Start. One of its phones presses it; everyone else waits.
      if (pd.k === "scores" && g.dance && g.dance.at === null) {
        if (v.you.seats.includes(g.dance.seat)) {
          this.send(p, { t: "dance-go" });
          return true;
        }
        continue;
      }
      for (const seat of v.you.seats) {
        if (pd.k === "auction" && g.auction) {
          const min = g.auction.price === 0 ? 10 : g.auction.price + 10;
          const limit = E.auctionLimit(g.s, seat, this.styleFor(p));
          if (g.auction.leader !== seat && limit >= min) {
            this.send(p, { t: "bid", aid: g.auction.id, amount: min, seat });
            return true;
          }
          continue;
        }
        if (!g.mustAct.includes(seat)) continue;
        if (pd.k === "quiz") continue;
        if (pd.k === "silence" && g.silenceUntil && v.now < g.silenceUntil) continue;
        // (Rio's judges: the buttons light up once the dance is over)
        if (pd.k === "scores" && g.dance && (g.dance.at === null || v.now < g.dance.at + g.dance.ms)) continue;
        const state = structuredClone(g.s);
        const brains = state.ps.map(() => p.brain);
        const key = `${g.decision}:${seat}`;
        const offers: ClientMsg[] = [];
        let a = E.decide(state, seat, brains, {
          isHuman: () => true,
          propose: (_from, to, give, get) => offers.push({ t: "offer", to, give, get, seat }),
        });
        for (const o of offers) this.send(p, o);
        // The phone's decision may have built, sold or mortgaged on its copy: do the same for real first.
        this.mirrorAssets(p, seat, g.s, state);
        if (pd.k === "buy" && p.declineBuys) a = { yes: false };
        if (p.tried.has(key)) a = E.fallbackAction(state, seat, pd.k);
        p.tried.add(key);
        this.send(p, { t: "act", d: this.view(p).game!.decision, a, seat });
        acted = true;
        if (stop?.()) return true;
      }
      for (const tr of g.trades) {
        if (!v.you.seats.includes(tr.to)) continue;
        const accept = E.botAcceptsTrade(structuredClone(g.s), tr.to, tr.get, tr.give, E.STYLES.balanced);
        this.send(p, { t: "offer-reply", id: tr.id, accept });
        acted = true;
      }
      if (g.quiz && v.you.seats.includes(g.quiz.visitor)) {
        this.send(p, { t: "quiz", qid: g.quiz.id, choice: 0 });
        acted = true;
      }
    }
    return acted;
  }
  /** Send the build / sell / mortgage / unmortgage messages that turn `from` into `to` for this seat. */
  mirrorAssets(p: Phone, seat: number, from: E.GameState, to: E.GameState) {
    void from;
    // One house at a time, tallest first when selling and shortest first when building (even-building rule).
    for (let n = 0; n < 60; n++) {
      const cur = this.room.st.game!.s;
      const mine = to.deeds.map((d, at) => ({ d, at })).filter((x) => x.d && x.d.owner === seat);
      const sells = mine.filter((x) => x.d!.houses < cur.deeds[x.at]!.houses).sort((a, b) => cur.deeds[b.at]!.houses - cur.deeds[a.at]!.houses);
      const builds = mine.filter((x) => x.d!.houses > cur.deeds[x.at]!.houses).sort((a, b) => cur.deeds[a.at]!.houses - cur.deeds[b.at]!.houses);
      if (sells.length) this.send(p, { t: "manage", k: "sell", at: sells[0].at, seat });
      else if (builds.length) this.send(p, { t: "manage", k: "build", at: builds[0].at, seat });
      else break;
    }
    const cur = this.room.st.game!.s;
    for (const [at, d] of to.deeds.entries()) {
      if (!d || d.owner !== seat) continue;
      if (d.mort && !cur.deeds[at]!.mort) this.send(p, { t: "manage", k: "mortgage", at, seat });
      if (!d.mort && cur.deeds[at]!.mort) this.send(p, { t: "manage", k: "unmortgage", at, seat });
    }
  }
  styleFor(_p: Phone) {
    return E.STYLES.balanced;
  }
  /**
   * Jump the clock to the room's next timer and run it. (Or to the moment a phone answers by itself:
   * the end of Seoul's silence, or of Rio's dance for the judges. The room has no timer for those, and
   * jumping past them would hand the team's move to the turn clock.)
   */
  wait() {
    const g = this.room.st.game;
    const own = [g?.silenceUntil ?? 0, g?.danceAt && g.dancePlan ? g.danceAt + g.dancePlan.len : 0].filter((x) => x > this.clock.t);
    const w = Math.min(this.room.nextWake() ?? Infinity, ...own);
    this.clock.t = Math.max(this.clock.t + 50, Math.min(Number.isFinite(w) ? w : this.clock.t + 1000, this.clock.t + 60_000));
    this.room.tick();
    this.settle();
  }
  playUntil(done: () => boolean, maxSteps = 200_000) {
    for (let i = 0; i < maxSteps && !done(); i++) if (!this.phonesAct()) this.wait();
    assert.ok(done(), "condition reached");
  }
  get game() {
    return this.room.st.game!;
  }
}

function lobby(t: Table, humans: number, bots = 0) {
  const ps = Array.from({ length: humans }, (_, i) => phone(i));
  ps.forEach((p, i) => t.join(p, `P${i}`));
  for (const p of ps) t.send(p, { t: "team", op: "create" });
  for (let i = 0; i < bots; i++) t.send(ps[0], { t: "bot", op: "add", style: "balanced" });
  return ps;
}

test("four people play a whole unlimited game to the target", () => {
  const t = new Table();
  const ps = lobby(t, 4);
  assert.equal(t.view(ps[0]).you.host, true);
  t.send(ps[0], { t: "start" });
  assert.equal(t.view(ps[1]).phase, "playing");
  t.playUntil(() => t.game.s.over);
  assert.ok(["target", "last"].includes(t.game.s.reason));
  assert.equal(t.view(ps[2]).phase, "over");
  // Phones only ever made moves their view allowed: nothing they sent was refused.
  assert.deepEqual(t.refusals, []);
  const offers = t.seen.filter((f) => f.t === "offer").length;
  const deals = t.seen.filter((f) => f.t === "offer-done" && f.accepted).length;
  assert.ok(offers > 0, "phones offered trades");
  console.log(`trade offers ${offers}, accepted ${deals}, turns ${t.game.s.turns}`);
  assert.ok(t.seen.some((f) => f.t === "game" && f.e.t === "over"));
});

test("people and computer teams finish a 15-minute game on the clock", () => {
  const t = new Table({ mode: 15 });
  const ps = lobby(t, 2, 2);
  t.send(ps[0], { t: "start" });
  // Two cities dealt to each team.
  assert.equal(t.game.s.deeds.filter((d) => d && d.owner >= 0).length, 8);
  // (Here phones answer at once and nothing animates, so a minute holds far more turns than at a real
  // table: the clock is cut to what a table would play in it, about 40 turns.)
  assert.equal(t.game.endsAt, t.clock.t + 15 * 60_000 * 0.05);
  t.game.endsAt = t.clock.t + 5_000;
  t.playUntil(() => t.game.s.over);
  assert.equal(t.game.timeUp, true);
  assert.ok(["rounds", "last"].includes(t.game.s.reason));
  assert.ok(t.seen.some((f) => f.t === "timeup"));
});

test("a phone that drops for 60 seconds comes back to the same seat, and the computer covers meanwhile", () => {
  const t = new Table({}, 5);
  const ps = lobby(t, 3);
  t.send(ps[0], { t: "start" });
  const seat = t.view(ps[1]).you.seats[0];
  t.room.leave(ps[1].id);
  t.settle();
  const start = t.clock.t;
  // Everyone else keeps playing for a minute.
  t.phones = t.phones.filter((p) => p !== ps[1]);
  t.playUntil(() => t.clock.t - start >= 60_000 || t.game.s.over);
  assert.ok(t.seen.some((f) => f.t === "autoplay" && f.seat === seat && f.on), "computer covered the empty seat");
  // Same phone storage (id + key) reconnects.
  assert.ok(t.room.join(ps[1].id, ps[1].key));
  t.phones.push(ps[1]);
  t.settle();
  const v = t.view(ps[1]);
  assert.deepEqual(v.you.seats, [seat]);
  assert.equal(v.teams.find((x) => x.seat === seat)!.covered, false);
  // Someone else can't take over that identity.
  assert.equal(t.room.join(ps[1].id, "wrong-key-xxxx"), false);
});

test("two bids at the same moment: one wins, the other is told it was outbid", () => {
  const t = new Table({}, 9);
  const ps = lobby(t, 3);
  for (const p of ps) p.declineBuys = true;
  t.send(ps[0], { t: "start" });
  t.playUntil(() => t.game.s.pending?.k === "auction" && !!t.game.auction);
  const a = t.game.auction!;
  const [x, y] = ps.filter((p) => t.view(p).you.seats.length);
  const sx = t.view(x).you.seats[0];
  const sy = t.view(y).you.seats[0];
  t.room.handle(x.id, { t: "bid", aid: a.id, amount: 10, seat: sx });
  t.room.handle(y.id, { t: "bid", aid: a.id, amount: 10, seat: sy });
  t.settle();
  assert.equal(t.game.auction!.price, 10);
  assert.equal(t.game.auction!.leader, sx);
  assert.ok(y.toasts.includes("outbid"));
  // The countdown runs out and the leader pays their bid.
  const cash = t.game.s.ps[sx].cash;
  t.clock.t = t.game.auction!.endsAt;
  t.room.tick();
  t.settle();
  assert.equal(t.game.s.deeds[a.at]!.owner, sx);
  assert.equal(t.game.s.ps[sx].cash, cash - 10);
});

test("stale or out-of-turn moves are refused", () => {
  const t = new Table();
  const ps = lobby(t, 2);
  t.send(ps[0], { t: "start" });
  const v = t.view(ps[0]);
  const g = v.game!;
  const idle = ps.find((p) => !g.mustAct.includes(t.view(p).you.seats[0]))!;
  t.send(idle, { t: "act", d: g.decision, a: {} });
  assert.ok(idle.toasts.includes("notYourTurn"));
  const active = ps.find((p) => p !== idle)!;
  t.send(active, { t: "act", d: g.decision - 1, a: {} });
  assert.ok(active.toasts.includes("tooLate"));
});

test("a saved game resumes in a new room and plays to the end", () => {
  const t = new Table({ mode: 60 });
  const ps = lobby(t, 2, 1);
  t.send(ps[0], { t: "start" });
  t.playUntil(() => t.game.s.turns >= 12);
  t.room.handle(ps[0].id, { t: "save" });
  const out = t.settle();
  assert.ok(out.save);
  const file = JSON.parse(JSON.stringify(out.save!.file));
  const t2 = new Table();
  t2.room = Room.fromSave("5678", file, makeEnv(t2.clock, 3));
  for (const p of ps) t2.join(p, "again");
  const teams = t2.view(ps[0]).teams.filter((x) => !x.bot);
  t2.send(ps[0], { t: "team", op: "join", team: teams[0].id });
  t2.send(ps[1], { t: "team", op: "join", team: teams[1].id });
  assert.equal(t2.view(ps[0]).game!.paused, true);
  t2.send(ps[0], { t: "pause", on: false });
  assert.equal(t2.game.s.turns, t.game.s.turns);
  t2.playUntil(() => t2.game.s.over);
});

test("spectators bet on whether the player on turn pays rent", () => {
  const t = new Table({}, 4);
  const ps = lobby(t, 2);
  const fan = phone(9);
  t.join(fan, "Fan");
  t.send(ps[0], { t: "start" });
  let bets = 0;
  t.playUntil(() => {
    const v = t.view(fan);
    if (v.game?.bets?.open && v.game.bets.mine === null) {
      t.send(fan, { t: "bet", yes: true });
      bets += 1;
    }
    return bets >= 8 || t.game.s.over;
  });
  t.playUntil(() => t.seen.some((f) => f.t === "bets") || t.game.s.over);
  assert.ok(t.seen.some((f) => f.t === "bets"));
});

test("a computer team can't take a city from a team whose phones dropped: it sends an offer instead", () => {
  const t = new Table({}, 21);
  const ps = lobby(t, 2, 1);
  t.send(ps[0], { t: "start" });
  const g = t.game;
  const seatOf = (teamId: string) => g.seats.indexOf(teamId);
  const bot = seatOf(t.room.st.teams.find((x) => x.bot)!.id);
  const away = seatOf(t.room.st.members[ps[1].id].team!);
  // Cairo (1) belongs to the computer team, Cape Town (3) to the team that is about to drop.
  g.s.deeds[1]!.owner = bot;
  g.s.deeds[3]!.owner = away;
  t.room.leave(ps[1].id);
  t.phones = t.phones.filter((p) => p !== ps[1]);
  t.settle();
  t.playUntil(() => g.trades.some((x) => x.from === bot && x.to === away) || g.s.turns > 40);
  const offer = g.trades.find((x) => x.from === bot && x.to === away);
  assert.ok(offer, "the computer team made an offer");
  assert.deepEqual(offer!.get.deeds, [3]);
  assert.equal(g.s.deeds[3]!.owner, away, "Cape Town still belongs to the absent team");
});

// ---------- the waiting players' quiz (抢答) ----------
// (The question bank itself is checked in trivia.test.ts.)

const cityOf = (qid: string) => TRIVIA_BY_ID.get(qid)!.city;
/** The city a team stands on (null on any other space): the team on turn, unless a seat is given. */
const cityUnder = (g: Table["game"], seat = g.s.turn) => {
  const sp = E.BOARD[g.s.ps[seat].pos];
  return sp.k === "city" ? sp.id : null;
};
/** A test room for the quiz itself: every landing on a city brings a question, with no rest between two. */
const OFTEN = { triviaEvery: 0 };
/** The room's private parts the quiz tests reach for. */
type QuizRoom = { landedOn(city: string, firstVisit?: boolean): void; openTrivia(city: string): "asked" | "nobody" | "none" };
/**
 * The question on its way and the one that is up, read through a function: after an assertion on the
 * property itself, TypeScript would take it to stay as asserted through everything the room does next.
 */
const dueOf = (g: Table["game"]) => g.triviaDue ?? null;
const upIn = (g: Table["game"]) => g.trivia;
/** The game is busy with what a landing asks of the table: anything but a team ending its turn or about to throw. */
const busy = (g: Table["game"]) => !!g.s.pending && g.s.pending.k !== "end" && g.s.pending.k !== "roll";

/**
 * Play on until a team lands on a city and a question is on its way, then let the move play on the
 * screens and the table settle what the landing asks of it (the team buys or doesn't, an auction
 * runs): the landing's question is up. The team that landed doesn't end its turn: the scripted phones
 * move only when asked to, and here they are asked to stop when the landing is settled.
 */
function nextQuestion(t: Table) {
  const g = t.game;
  for (let landings = 0; landings < 40 && !g.trivia; landings++) {
    t.playUntil(() => !!g.triviaDue || !!g.trivia);
    if (g.trivia) break;
    const due = g.triviaDue!;
    assert.equal(due.city, cityUnder(g, due.seat), "the question on its way is about the city its team landed on");
    for (let i = 0; i < 400 && !g.trivia && g.triviaDue; i++) {
      if (busy(g)) {
        if (!t.phonesAct(() => !busy(g))) t.wait();
        continue;
      }
      if (t.clock.t >= g.triviaDue.at) break;
      t.clock.t = g.triviaDue.at;
      t.room.tick();
      t.settle();
    }
  }
  assert.ok(g.trivia, "the landing brought a question");
  return g.trivia!;
}

/**
 * A table whose game is under way with a question up (a test room where every landing on a city
 * brings one): the team that landed, still on turn; the others, the teams it's for; each one's seat.
 * With the quiz off, the game has only started: the first team hasn't thrown.
 */
function quizTable(settings: Partial<import("../src/room/protocol").Settings> = {}, seed = 5, humans = 3, bots = 0) {
  const t = new Table({ ...OFTEN, ...settings }, seed);
  const ps = lobby(t, humans, bots);
  t.send(ps[0], { t: "start" });
  if (settings.trivia !== false) nextQuestion(t);
  const seatOf = (p: Phone) => t.view(p).you.seats[0];
  const onTurn = ps.find((p) => seatOf(p) === t.game.s.turn)!;
  const others = ps.filter((p) => p !== onTurn);
  return { t, ps, seatOf, onTurn, others };
}

test("a landing on a city brings the waiting teams a question about that city, once its move has played on every screen", () => {
  // (the first throw, 5 + 6, lands on Istanbul)
  const t = new Table({ ...OFTEN, dice: [5, 6] }, 5);
  const ps = lobby(t, 3);
  t.send(ps[0], { t: "start" });
  const g = t.game;
  const seatOf = (p: Phone) => t.view(p).you.seats[0];
  const onTurn = ps.find((p) => seatOf(p) === g.s.turn)!;
  const other = ps.find((p) => p !== onTurn)!;
  assert.equal(upIn(g), null, "a new turn brings no question by itself");
  assert.equal(dueOf(g), null);
  const thrown = t.clock.t;
  t.send(onTurn, { t: "act", d: g.decision, a: {}, seat: g.s.turn });
  assert.equal(cityUnder(g), "istanbul");
  // (the team's first visit to Istanbul: the question waits for the move and the landing scene to play)
  assert.deepEqual(g.triviaDue, { city: "istanbul", seat: g.s.turn, at: thrown + TIMING.landing * 0.05 }, "the question waits for the move and the landing scene");
  assert.equal(upIn(g), null);
  assert.equal(t.view(other).game!.trivia, null, "nothing on a phone says where the token is going");
  // Istanbul is for sale, and the team buys it. (What a landing asks of the table comes first: the next test.)
  assert.equal(g.s.pending?.k, "buy");
  t.send(onTurn, { t: "act", d: g.decision, a: { yes: true }, seat: g.s.turn });
  assert.equal(g.s.pending?.k, "end");
  assert.equal(upIn(g), null);
  assert.ok(t.room.nextWake()! <= g.triviaDue!.at, "the room wakes up for it");
  t.clock.t = g.triviaDue!.at - 1;
  t.room.tick();
  t.settle();
  assert.equal(upIn(g), null, "not a moment before");
  t.clock.t += 1;
  t.room.tick();
  t.settle();
  const tv = g.trivia!;
  assert.ok(tv, "the stamp is down: the question comes up");
  assert.equal(cityOf(tv.qid), "istanbul");
  assert.equal(dueOf(g), null);
  assert.equal(g.triviaAt, t.clock.t, "the quiz's rest before the next one starts here");
  assert.deepEqual(
    [...tv.eligible].sort(),
    ps
      .filter((p) => p !== onTurn)
      .map(seatOf)
      .sort(),
    "for the teams whose turn it isn't",
  );
  assert.equal(t.view(other).game!.trivia!.city, "istanbul");
  assert.equal(t.view(onTurn).game!.trivia!.answerFor, null);

  // A landing anywhere else brings none (1 + 3: the departure tax).
  const t2 = new Table({ ...OFTEN, dice: [1, 3] }, 5);
  const ps2 = lobby(t2, 3);
  t2.send(ps2[0], { t: "start" });
  const g2 = t2.game;
  t2.send(ps2.find((p) => t2.view(p).you.seats[0] === g2.s.turn)!, { t: "act", d: g2.decision, a: {}, seat: g2.s.turn });
  assert.equal(E.BOARD[g2.s.ps[g2.s.turn].pos].k, "tax");
  assert.equal(dueOf(g2), null);
  t2.clock.t += 60_000;
  t2.room.tick();
  assert.equal(upIn(g2), null);
});

test("the quiz rests eight minutes between two questions, and four from the start of a game to its first; a pause doesn't count", () => {
  // (a room at its real pace but for the tests' clock, a twentieth of the real one)
  const ms = (k: keyof typeof TIMING) => TIMING[k] * 0.05;
  assert.equal(TIMING.triviaEvery, 8 * 60_000);
  assert.equal(TIMING.triviaFirst, 4 * 60_000);
  const t = new Table({}, 5);
  const ps = lobby(t, 3);
  t.send(ps[0], { t: "start" });
  const g = t.game;
  /** The team on turn lands on this city (a city it has been to before: no landing scene to wait for). */
  const land = (city: string) => {
    g.s.ps[g.s.turn].pos = E.BOARD.findIndex((sp) => sp.k === "city" && sp.id === city);
    (t.room as unknown as QuizRoom).landedOn(city);
  };
  const start = t.clock.t;
  assert.equal(g.triviaAt, start);
  land("tokyo");
  assert.equal(dueOf(g), null, "too early: a landing in a game's first minutes brings none");
  t.clock.t = start + ms("triviaFirst") - 1;
  land("tokyo");
  assert.equal(dueOf(g), null, "still resting a moment before the four minutes are up");
  // A pause in between: its time is not the quiz's.
  t.send(ps[0], { t: "pause", on: true });
  t.clock.t += 5 * 60_000;
  t.send(ps[0], { t: "pause", on: false });
  land("tokyo");
  assert.equal(dueOf(g), null, "the pause didn't count");
  t.clock.t += 1;
  land("tokyo");
  assert.deepEqual(g.triviaDue, { city: "tokyo", seat: g.s.turn, at: t.clock.t + ms("triviaLand") }, "four minutes of play: this landing brings the game's first");
  // A pause before it comes up moves it on too.
  const due = g.triviaDue!.at;
  t.send(ps[0], { t: "pause", on: true });
  t.clock.t += 1000;
  t.room.tick();
  assert.equal(upIn(g), null, "nothing comes up in a pause");
  t.send(ps[0], { t: "pause", on: false });
  assert.equal(g.triviaDue!.at, due + 1000);
  t.clock.t = g.triviaDue!.at;
  t.room.tick();
  t.settle();
  const first = g.trivia!;
  assert.equal(cityOf(first.qid), "tokyo");
  const asked = t.clock.t;
  // The rest starts again from the question: nothing until eight more minutes have gone by.
  land("paris");
  assert.equal(dueOf(g), null, "not while a question is up");
  t.clock.t = first.endsAt;
  t.room.tick();
  t.clock.t = g.trivia!.revealUntil;
  t.room.tick();
  t.settle();
  assert.equal(upIn(g), null);
  t.clock.t = asked + ms("triviaFirst");
  land("paris");
  assert.equal(dueOf(g), null, "four minutes on: that was for the first, now it's eight");
  t.clock.t = asked + ms("triviaEvery") - 1;
  land("paris");
  assert.equal(dueOf(g), null, "resting still");
  t.clock.t += 1;
  land("paris");
  assert.equal(g.triviaDue?.city, "paris");
});

test("what a landing asks of the table comes first: its question waits for the purchase, the auction or the vote, then leaves the teams that took part a moment to see how it came out", () => {
  const ms = (k: keyof typeof TIMING) => TIMING[k] * 0.05;
  /** (read through a function: after an assertion on it, TypeScript would take it to stay as asserted) */
  const asks = (g: Table["game"]) => g.s.pending?.k;
  /** Three teams of people, the first one made throwing first, with these dice. */
  const table = (dice: number[]) => {
    const t = new Table({ ...OFTEN, inOrder: true, dice }, 5);
    const ps = lobby(t, 3);
    t.send(ps[0], { t: "start" });
    const seat = (p: Phone) => t.view(p).you.seats[0];
    assert.equal(t.game.s.turn, seat(ps[0]));
    /** This phone's team makes this move. */
    const act = (p: Phone, a: E.Action = {}) => t.send(p, { t: "act", d: t.game.decision, a, seat: seat(p) });
    /** The clock moves on to `time`, and the room does what is due by then. */
    const at = (time: number) => {
      t.clock.t = time;
      t.room.tick();
      t.settle();
    };
    return { t, g: t.game, ps, seat, act, at };
  };

  // The first team throws 5 + 6: Istanbul, for sale. The question's time comes while it decides: it waits.
  const { t, g, ps, seat, act, at } = table([5, 6]);
  const [a, b] = ps;
  act(a);
  assert.equal(asks(g), "buy");
  at(dueOf(g)!.at);
  assert.equal(upIn(g), null, "not while the team decides whether to buy");
  // It doesn't buy it: the whole table bids for it. Nor over the auction.
  act(a, { yes: false });
  assert.equal(asks(g), "auction");
  assert.equal(dueOf(g)?.busy, true, "the teams it's for have a part in the auction");
  t.send(b, { t: "bid", aid: g.auction!.id, amount: 10, seat: seat(b) });
  at(g.auction!.endsAt - 1);
  assert.equal(upIn(g), null, "not over the auction");
  at(g.auction!.endsAt);
  assert.equal(g.s.deeds[11]?.owner, seat(b), "sold");
  assert.equal(asks(g), "end");
  // A moment to see who has won it, and then the question.
  const sold = t.clock.t;
  assert.equal(dueOf(g)!.at, sold + ms("triviaLand"));
  at(sold + ms("triviaLand") - 1);
  assert.equal(upIn(g), null);
  at(sold + ms("triviaLand"));
  assert.equal(cityOf(upIn(g)!.qid), "istanbul");

  // The team buys and ends its turn at once, and the next team throws (1 + 3: the departure tax) a
  // moment before the question's time: the question comes once that throw has played on the screens.
  const next = table([5, 6, 1, 3]);
  next.act(next.ps[0]);
  next.act(next.ps[0], { yes: true });
  next.act(next.ps[0]);
  const due = dueOf(next.g)!.at;
  next.at(due - 100);
  next.act(next.ps[1]);
  assert.equal(E.BOARD[next.g.s.ps[next.seat(next.ps[1])].pos].k, "tax");
  next.at(due);
  assert.equal(upIn(next.g), null, "not over the next team's ride");
  assert.equal(dueOf(next.g)!.at, due - 100 + ms("triviaLand"));
  next.at(due - 100 + ms("triviaLand"));
  assert.equal(cityOf(upIn(next.g)!.qid), "istanbul");
  assert.equal(next.t.view(next.ps[0]).game!.trivia!.answerFor, next.seat(next.ps[0]), "the team that has just been there answers it too");

  // A newer landing doesn't take the place of a question on its way: first come. The next team
  // throws 1 + 2: Cape Town, where the whole table votes on the water. Istanbul's question waits for
  // the vote and for that team to decide whether to buy, then for a moment to see how the vote came out.
  const vote = table([5, 6, 1, 2]);
  vote.act(vote.ps[0]);
  vote.act(vote.ps[0], { yes: true });
  vote.act(vote.ps[0]);
  const istanbul = { ...dueOf(vote.g)! };
  vote.act(vote.ps[1]);
  assert.equal(asks(vote.g), "water");
  assert.deepEqual(dueOf(vote.g), { ...istanbul, busy: true }, "Istanbul's keeps its place");
  vote.at(istanbul.at + 100);
  assert.equal(upIn(vote.g), null, "not over the vote");
  for (const p of vote.ps) vote.act(p, { use: true });
  assert.equal(asks(vote.g), "buy");
  assert.equal(upIn(vote.g), null);
  vote.act(vote.ps[1], { yes: true });
  assert.equal(dueOf(vote.g)!.at, vote.t.clock.t + ms("triviaLand"), "a moment to see how the vote came out");
  vote.at(dueOf(vote.g)!.at);
  assert.equal(cityOf(upIn(vote.g)!.qid), "istanbul", "the first landing's question");
  assert.deepEqual(vote.t.refusals, []);

  // Rio: the team dances, every screen plays it, and the teams the question is for are the judges.
  // It waits while the team gets ready, the countdown, the lesson and the scores.
  const rio = table([4, 5]);
  rio.act(rio.ps[0]);
  rio.act(rio.ps[0], { yes: true });
  assert.equal(asks(rio.g), "scores");
  assert.equal(dueOf(rio.g)?.busy, true);
  rio.at(dueOf(rio.g)!.at + ms("danceReady") / 2);
  assert.equal(upIn(rio.g), null, "not while the team gets ready to dance");
  rio.t.send(rio.ps[0], { t: "dance-go" });
  rio.at(rio.g.danceAt! + ms("dance") / 2);
  assert.equal(upIn(rio.g), null, "not over the lesson");
  rio.at(rio.g.deadline! - 1);
  assert.equal(upIn(rio.g), null, "nor while the judges score it");
  for (const p of rio.ps.slice(1)) rio.act(p, { score: 8 });
  assert.equal(asks(rio.g), "buy");
  rio.act(rio.ps[0], { yes: true });
  assert.equal(dueOf(rio.g)!.at, rio.t.clock.t + ms("triviaLand"), "a moment to see the scores");
  rio.at(dueOf(rio.g)!.at);
  assert.equal(cityOf(upIn(rio.g)!.qid), "rio");
  assert.deepEqual(rio.t.refusals, []);
});

test("a team that moves on before its question is up leaves it in place: it's about the city the team has just been to; a second visit's question comes sooner", () => {
  // The first team throws 4 + 4: Mexico City, and doubles, so it throws again: 1 + 2, Istanbul.
  const t0 = new Table({ ...OFTEN, dice: [4, 4, 1, 2] }, 5);
  lobby(t0, 3);
  t0.send(t0.phones[0], { t: "start" });
  const g = t0.game;
  const seat = g.s.turn;
  const rolls = () => t0.seen.filter((f) => f.t === "game" && f.e.t === "roll").length;
  const thrower = t0.phones.find((p) => t0.view(p).you.seats.includes(seat))!;
  const act = () => {
    const v = t0.view(thrower).game!;
    const k = v.s.pending?.k;
    // (Mexico City has its visitor ban two faces of the dice: the fives and sixes, which this test doesn't throw)
    t0.send(thrower, { t: "act", d: v.decision, a: k === "ban" ? { pair: 2 } : k === "buy" ? { yes: true } : {}, seat });
  };
  act();
  assert.equal(rolls(), 1);
  const first = { ...dueOf(g)! };
  assert.equal(first.city, "mexicocity");
  assert.equal(first.seat, seat);
  // The team settles what Mexico City asks of it and throws again, before the question is up.
  for (let i = 0; i < 20 && rolls() < 2; i++) act();
  assert.equal(rolls(), 2);
  assert.equal(g.s.turn, seat, "still its turn");
  assert.equal(cityUnder(g), "istanbul");
  assert.equal(upIn(g), null);
  assert.deepEqual(dueOf(g), first, "Mexico City's question keeps its place (a newer landing doesn't put it off)");
  // The team buys Istanbul too; at Mexico City's time the question comes up, about Mexico City.
  for (let i = 0; i < 5 && g.s.pending?.k === "buy"; i++) act();
  t0.clock.t = first.at;
  t0.room.tick();
  t0.settle();
  assert.equal(cityOf(upIn(g)!.qid), "mexicocity");

  // A city the team has been to before has no landing scene to wait for: its question comes once the move has played.
  const { t } = quizTable({ trivia: false }, 5);
  t.room.st.settings.trivia = true;
  (t.room as unknown as QuizRoom).landedOn("paris");
  assert.equal(dueOf(t.game)!.at, t.clock.t + TIMING.triviaLand * 0.05);
  assert.ok(TIMING.triviaLand < TIMING.landing);
  // (the longest move, from the press on the dice to the stamp and the question's return: tests/ride-oracle.test.ts)
  // (the longest throw to a city: a dozen spaces, and a card that walks it six more)
  assert.ok(TIMING.triviaLand >= playMs([{ t: "roll", p: 0, dice: [6, 6], steps: 12 }, { t: "move", p: 0, from: 0, to: 12 }, { t: "move", p: 0, from: 12, to: 18 }], 1), "never before the token is down");
});

test("waiting teams race to answer: a wrong answer locks you out, the first right one wins", () => {
  const { t, seatOf, onTurn, others } = quizTable({}, 5);
  const g = t.game;
  const tv = g.trivia!;
  const [slow, quick] = others;
  const shown = t.view(slow).game!.trivia!;
  assert.equal(shown.city, cityOf(tv.qid));
  assert.equal(shown.city, cityUnder(g), "about the city the team on turn has just landed on");
  assert.equal(shown.key, tv.qid, "phones get the question's id, to remember it");
  assert.equal(shown.answerFor, seatOf(slow));
  assert.equal(t.view(onTurn).game!.trivia!.answerFor, null, "the team on turn doesn't answer");
  assert.equal(shown.correct, null, "phones never hold the answer while the question is open");
  assert.equal(shown.fact, null);
  const right = tv.order.indexOf(0);
  const wrong = (right + 1) % 3;
  const decision = g.decision;
  const cash = g.s.ps.map((p) => p.cash);

  t.send(onTurn, { t: "trivia", id: tv.id, choice: right });
  assert.deepEqual(g.trivia!.answers, {}, "the team on turn can't answer");
  t.send(slow, { t: "trivia", id: tv.id, choice: wrong });
  assert.equal(g.trivia!.closed, false);
  assert.deepEqual(t.view(quick).game!.trivia!.answered, [seatOf(slow)]);
  assert.equal(t.view(slow).game!.trivia!.answerFor, null);
  t.send(slow, { t: "trivia", id: tv.id, choice: right });
  assert.equal(g.trivia!.winner, null, "a wrong answer locks the team out");
  t.send(quick, { t: "trivia", id: tv.id, choice: right });

  assert.equal(g.trivia!.winner, seatOf(quick));
  assert.equal(g.s.ps[seatOf(quick)].cash, cash[seatOf(quick)] + TRIVIA_PRIZE);
  assert.equal(g.s.ps[seatOf(slow)].cash, cash[seatOf(slow)] - TRIVIA_WRONG, "a wrong answer costs a little");
  assert.ok(t.seen.some((f) => f.t === "game" && f.e.t === "fine" && f.e.p === seatOf(slow) && f.e.amount === TRIVIA_WRONG), "the charge is in the feed");
  assert.equal(g.decision, decision, "the quiz doesn't make the decision on the table stale");
  assert.ok(t.seen.some((f) => f.t === "game" && f.e.t === "bonus" && f.e.p === seatOf(quick)));
  const after = t.view(onTurn).game!.trivia!;
  assert.equal(after.open, false);
  assert.equal(after.correct, right);
  assert.ok(after.fact?.zh && after.source?.startsWith("https://"), "the reveal shows the fact and its source");
  assert.deepEqual(after.fact, TRIVIA_BY_ID.get(tv.qid)!.fact, "the question's own fact");
  assert.equal(after.source, TRIVIA_BY_ID.get(tv.qid)!.source);
  t.send(quick, { t: "trivia", id: tv.id, choice: right });
  assert.equal(g.s.ps[seatOf(quick)].cash, cash[seatOf(quick)] + TRIVIA_PRIZE, "one prize per question");

  t.clock.t = g.trivia!.revealUntil;
  t.room.tick();
  t.settle();
  assert.equal(upIn(g), null, "the answer has been up long enough: it goes");
  assert.deepEqual(t.refusals, []);
});

test("nobody right: the question times out and shows the answer; a later landing brings another", () => {
  const { t, ps } = quizTable({}, 8, 2);
  const g = t.game;
  const first = g.trivia!;
  t.clock.t = first.endsAt;
  t.room.tick();
  t.settle();
  assert.equal(g.trivia!.closed, true);
  assert.equal(g.trivia!.winner, null);
  const shown = t.view(ps[1]).game!.trivia!;
  assert.equal(shown.correct, first.order.indexOf(0), "the answer is shown when time runs out");
  t.clock.t = g.trivia!.revealUntil;
  t.room.tick();
  t.settle();
  assert.equal(upIn(g), null);
  const second = nextQuestion(t);
  assert.notEqual(second.id, first.id);
  assert.notEqual(second.qid, first.qid);
});

test("never the same question twice in one game, each about the city just landed on; a city with none left brings none", () => {
  const t = new Table({ ...OFTEN, testRounds: 60 }, 5);
  lobby(t, 1, 3);
  t.send(t.phones[0], { t: "start" });
  const g = t.game;
  const asked: number[] = [];
  const ids: string[] = [];
  let onItsWay: string | null = null;
  let noted: unknown = null;
  const note = () => {
    if (g.triviaDue && g.triviaDue !== noted) {
      noted = g.triviaDue;
      assert.equal(g.triviaDue.seat, g.s.turn);
      assert.equal(g.triviaDue.city, cityUnder(g), "a question on its way is about the city the team on turn has just landed on");
    }
    if (g.triviaDue) onItsWay = g.triviaDue.city;
    const tv = g.trivia;
    if (tv && asked.at(-1) !== tv.id) {
      asked.push(tv.id);
      ids.push(tv.qid);
      assert.equal(cityOf(tv.qid), onItsWay, "the question that comes up is the landing's");
    }
  };
  // (one person and three computer teams: a landing brings a question when the person is one of the
  // teams waiting, none is up and the table is free for it, a good ten times in this long game)
  t.playUntil(() => (note(), ids.length >= 10 || g.s.over));
  assert.ok(ids.length >= 10, `only ${ids.length} questions in a long game`);
  assert.equal(new Set(ids).size, ids.length, "no question twice");
  assert.deepEqual(g.triviaAsked, ids);

  // The same game later on, with one of Tokyo's questions left to ask: that one, then none about Tokyo.
  t.playUntil(() => (!g.trivia && !g.triviaDue) || g.s.over);
  assert.equal(g.s.over, false);
  const room = t.room as unknown as QuizRoom;
  const tokyo = TRIVIA.filter((q) => q.city === "tokyo").map((q) => q.id);
  const last = tokyo.find((id) => !g.triviaAsked.includes(id)) ?? tokyo[3];
  g.triviaAsked = [...g.triviaAsked.filter((id) => id !== last), ...tokyo.filter((id) => id !== last && !g.triviaAsked.includes(id))];
  const human = t.view(t.phones[0]).you.seats[0];
  // (the person's team has to be one of the waiting teams: it's for them)
  t.playUntil(() => (g.s.turn !== human && !g.trivia && !g.triviaDue) || g.s.over);
  assert.equal(g.s.over, false);
  room.openTrivia("tokyo");
  assert.equal(upIn(g)?.qid, last, "the one left");
  g.trivia = null;
  const before = [...g.triviaAsked];
  room.openTrivia("tokyo");
  assert.equal(upIn(g), null, "none left about Tokyo: landing there brings none");
  assert.deepEqual(g.triviaAsked, before);
  room.openTrivia("paris");
  const paris = upIn(g);
  assert.ok(paris === null || cityOf(paris.qid) === "paris", "other cities still have theirs");
});

/** The team on turn settles what its landing asks (it buys what's for sale) and ends its turn. */
function endTurn(t: Table, p: Phone) {
  const g = t.game;
  const seat = g.s.turn;
  for (let i = 0; i < 20 && g.s.turn === seat; i++) {
    const v = t.view(p).game!;
    t.send(p, { t: "act", d: v.decision, a: v.s.pending?.k === "buy" ? { yes: true } : {}, seat });
  }
  assert.notEqual(g.s.turn, seat, "the turn is over");
}

test("nobody there to answer yet: the question waits for the turn to pass, so a person playing the computer is asked about the city they've just been to", () => {
  // One person and two computer teams. The person throws first: 5 + 6, Istanbul.
  const alone = () => {
    const t = new Table({ ...OFTEN, inOrder: true, dice: [5, 6] }, 6);
    const ps = lobby(t, 1, 2);
    t.send(ps[0], { t: "start" });
    const g = t.game;
    const me = t.view(ps[0]).you.seats[0];
    assert.equal(g.s.turn, me);
    t.send(ps[0], { t: "act", d: g.decision, a: {}, seat: me });
    const due = { ...dueOf(g)! };
    assert.equal(due.city, "istanbul");
    return { t, g, me, p: ps[0], due };
  };
  const { t, g, me, p, due } = alone();
  // Its time comes with the person still on their turn: only the computer teams are waiting.
  t.clock.t = due.at;
  t.room.tick();
  t.settle();
  assert.equal(upIn(g), null, "no question for the computer teams alone");
  assert.deepEqual(dueOf(g), due, "it waits");
  assert.deepEqual(g.triviaAsked, [], "no question was used up");
  assert.ok(t.room.nextWake()! > t.clock.t, "the room has nothing to wake up for until something moves");
  t.clock.t += 1000;
  t.room.tick();
  assert.equal(upIn(g), null);
  // The person buys Istanbul and ends the turn: now they are one of the teams waiting, and it comes up.
  endTurn(t, p);
  assert.equal(cityOf(upIn(g)!.qid), "istanbul");
  assert.equal(dueOf(g), null);
  assert.equal(g.triviaAt, t.clock.t);
  const shown = t.view(p).game!.trivia!;
  assert.equal(shown.answerFor, me, "the person answers, about the city they've just been to");
  assert.equal(shown.forYou, true);

  // A person who takes minutes over the turn is still standing in Istanbul when it ends: the question comes then.
  const slow = alone();
  slow.t.clock.t = slow.due.at + 5 * 60_000;
  endTurn(slow.t, slow.p);
  assert.equal(cityOf(upIn(slow.g)!.qid), "istanbul");
  // A team that isn't on that city any more (sent on by another team's landing, say) still has it
  // asked: it's about the city the team has just been to.
  const moved = alone();
  moved.t.clock.t = moved.due.at;
  moved.g.s.ps[moved.me].pos = 12;
  endTurn(moved.t, moved.p);
  assert.equal(cityOf(upIn(moved.g)!.qid), "istanbul");

  // A newer landing doesn't take the place of a question on its way, nor of one waiting for the
  // table: first come…
  const newer = alone();
  const room = newer.t.room as unknown as QuizRoom;
  const bot = newer.g.seats.findIndex((_, seat) => seat !== newer.me);
  /** (the room takes the team on turn for the one that landed) */
  const botLands = (city: string) => {
    newer.g.s.turn = bot;
    room.landedOn(city);
    newer.g.s.turn = newer.me;
  };
  botLands("paris");
  assert.equal(dueOf(newer.g)!.city, "istanbul", "Istanbul's is still on its way");
  newer.t.clock.t = newer.due.at;
  newer.t.room.tick();
  botLands("paris");
  assert.equal(dueOf(newer.g)!.city, "istanbul", "Istanbul's waits for the person to decide whether to buy");
  // …but one waiting for someone to answer it gives way to a newer landing.
  newer.t.send(newer.p, { t: "act", d: newer.g.decision, a: { yes: true }, seat: newer.me });
  assert.equal(newer.g.s.pending?.k, "end");
  assert.equal(dueOf(newer.g)!.nobody, true, "only the computer teams are waiting");
  botLands("paris");
  assert.deepEqual(dueOf(newer.g), { city: "paris", seat: bot, at: newer.t.clock.t + TIMING.triviaLand * 0.05 }, "Istanbul's was waiting for someone: the newer landing's takes its place");

  // People whose phones have all gone are nobody to ask either: it waits for them too.
  const gone = new Table({ ...OFTEN, inOrder: true, dice: [5, 6] }, 6);
  const [a, b] = lobby(gone, 2);
  gone.send(a, { t: "start" });
  gone.send(a, { t: "act", d: gone.game.decision, a: {}, seat: gone.game.s.turn });
  gone.room.leave(b.id);
  gone.clock.t = dueOf(gone.game)!.at;
  gone.room.tick();
  gone.settle();
  assert.equal(upIn(gone.game), null, "the other team's phone is away");
  assert.ok(dueOf(gone.game));
});

test("the one-phone demo: the question waits for the move of the team that landed to be over, then the phone answers for the teams waiting", () => {
  // Two teams of people at one phone (the first throw, 5 + 6: Istanbul). The phone is busy with that team's move.
  const t = new Table({ hotseat: true, ...OFTEN, dice: [5, 6] }, 3);
  const dp = phone(1);
  t.join(dp, "Me");
  t.send(dp, { t: "team", op: "create" });
  t.send(dp, { t: "team", op: "create" });
  t.send(dp, { t: "start" });
  const g = t.game;
  const lander = g.s.turn;
  t.send(dp, { t: "act", d: g.decision, a: {}, seat: lander });
  const due = dueOf(g)!;
  assert.equal(due.city, "istanbul");
  t.clock.t = due.at;
  t.room.tick();
  t.settle();
  assert.equal(upIn(g), null, "not over the play window of the team that is still on its move");
  assert.ok(dueOf(g));
  endTurn(t, dp);
  const shown = t.view(dp).game!.trivia!;
  assert.equal(shown.city, "istanbul");
  assert.equal(shown.forYou, true);
  assert.equal(shown.answerFor, lander, "the other team is on turn now: the phone answers for the team that has just been there");

  // A person alone with a computer team at that phone: asked about their own landing once their turn is over…
  const solo = new Table({ hotseat: true, ...OFTEN, inOrder: true, dice: [5, 6] }, 3);
  const sp = phone(2);
  solo.join(sp, "Me");
  solo.send(sp, { t: "team", op: "create" });
  solo.send(sp, { t: "bot", op: "add", style: "balanced" });
  solo.send(sp, { t: "start" });
  const sg = solo.game;
  const me = solo.view(sp).you.seats[0];
  assert.equal(sg.s.turn, me);
  solo.send(sp, { t: "act", d: sg.decision, a: {}, seat: me });
  solo.clock.t = dueOf(sg)!.at;
  solo.room.tick();
  assert.equal(upIn(sg), null);
  endTurn(solo, sp);
  assert.equal(solo.view(sp).game!.trivia?.answerFor, me);
  assert.equal(solo.view(sp).game!.trivia?.city, "istanbul");
  // …and about the computer team's landing while they wait, when that is what comes next.
  const room = solo.room as unknown as QuizRoom;
  solo.playUntil(() => sg.s.turn !== me && !sg.trivia && !sg.triviaDue);
  assert.equal(room.openTrivia("tokyo"), "asked");
  assert.equal(solo.view(sp).game!.trivia?.answerFor, me);

  // Three teams of people at the phone, and a question waiting (the first team has landed in Istanbul).
  // It doesn't come up in the middle of another team's move either: only between two turns.
  const three = new Table({ hotseat: true, ...OFTEN, inOrder: true, dice: [5, 6, 1, 3] }, 3);
  const tp = phone(3);
  three.join(tp, "Me");
  for (let i = 0; i < 3; i++) three.send(tp, { t: "team", op: "create" });
  three.send(tp, { t: "start" });
  const tg = three.game;
  three.send(tp, { t: "act", d: tg.decision, a: {}, seat: 0 });
  const waiting = { ...dueOf(tg)! };
  endTurn(three, tp);
  // (its time hasn't come yet: the clock stood still while the first team finished its turn)
  assert.equal(upIn(tg), null);
  assert.equal(tg.s.turn, 1);
  // The second team throws (1 + 3: the departure tax). The question's time comes while it is on its move.
  three.send(tp, { t: "act", d: tg.decision, a: {}, seat: 1 });
  three.clock.t = waiting.at;
  three.room.tick();
  three.settle();
  assert.equal(upIn(tg), null, "not over the second team's move");
  assert.equal(dueOf(tg)?.city, "istanbul", "its question waits");
  endTurn(three, tp);
  assert.equal(tg.s.turn, 2);
  const between = three.view(tp).game!.trivia!;
  assert.equal(between.city, "istanbul", "between two turns, before the third team throws");
  assert.ok([0, 1].includes(between.answerFor!), "the phone answers for a team that's waiting");
});

test("a big screen prints the fact behind a city's rule on its arrival card: the landing's question isn't that one", () => {
  const { t } = quizTable({}, 5);
  const g = t.game;
  const room = t.room as unknown as QuizRoom;
  const others = TRIVIA.filter((q) => q.city === "bangkok" && q.id !== "bangkok-01").map((q) => q.id);
  // No big screen: phones don't show that fact on a landing, so it can be asked.
  g.trivia = null;
  g.triviaAsked = [...others];
  room.openTrivia("bangkok");
  assert.equal(upIn(g)?.qid, "bangkok-01");
  // A big screen on: with the others asked, none.
  assert.ok(t.room.join("member-9-xxxxxxxx", "key-9-secret-xxxx", { role: "screen" }));
  g.trivia = null;
  g.triviaAsked = [...others];
  room.openTrivia("bangkok");
  assert.equal(upIn(g), null);
  // …and with all of them to choose from, never that one.
  for (let i = 0; i < 30; i++) {
    g.trivia = null;
    g.triviaAsked = [];
    room.openTrivia("bangkok");
    assert.notEqual(upIn(g)!.qid, "bangkok-01");
  }
});

test("computer teams answer the quiz, but the computer covering for absent people doesn't", () => {
  const t = new Table({ ...OFTEN }, 6);
  const ps = lobby(t, 2, 2);
  t.send(ps[0], { t: "start" });
  const away = t.game.seats.indexOf(t.room.st.members[ps[1].id].team!);
  t.room.leave(ps[1].id);
  t.phones = t.phones.filter((p) => p !== ps[1]);
  t.settle();
  const bonuses = () => t.seen.filter((f) => f.t === "game" && f.e.t === "bonus");
  t.playUntil(() => bonuses().length >= 4 || t.game.s.over);
  assert.ok(bonuses().length >= 4, "computer teams win questions");
  assert.ok(
    bonuses().every((f) => f.t === "game" && f.e.t === "bonus" && f.e.p !== away),
    "a team whose phones dropped doesn't win money it didn't answer for",
  );
});

test("pausing holds the quiz clock, and a saved game comes back without a stale question", () => {
  const { t, ps } = quizTable({}, 7);
  const tv = t.game.trivia!;
  const left = tv.endsAt - t.clock.t;
  t.send(ps[0], { t: "pause", on: true });
  t.clock.t += 60_000;
  t.room.tick();
  t.settle();
  assert.equal(t.game.trivia!.closed, false);
  t.send(ps[0], { t: "pause", on: false });
  assert.equal(t.game.trivia!.endsAt - t.clock.t, left);

  t.room.handle(ps[0].id, { t: "save" });
  const file = JSON.parse(JSON.stringify(t.settle().save!.file));
  assert.ok(file.game.trivia, "the save was made with a question up");
  assert.deepEqual(file.game.triviaAsked, [tv.qid], "the save knows what was asked");
  // Saves from before the quiz have none of its fields.
  delete file.game.triviaAsked;
  delete file.game.triviaTurn;
  delete file.game.triviaAt;
  delete file.game.triviaDue;
  const t2 = new Table();
  t2.room = Room.fromSave("5678", file, makeEnv(t2.clock, 3));
  assert.equal(t2.game.trivia, null);
  assert.deepEqual(t2.game.triviaAsked, []);
  assert.equal(t2.game.triviaDue, null);
  assert.equal(t2.game.triviaAt, t2.clock.t, "the quiz's rest starts afresh in the new room");
  for (const p of ps) t2.join(p, "again");
  const teams = t2.view(ps[0]).teams.filter((x) => !x.bot);
  ps.forEach((p, i) => t2.send(p, { t: "team", op: "join", team: teams[i].id }));
  t2.send(ps[0], { t: "pause", on: false });
  // (the save kept the test room's settings: the next landing on a city brings a question)
  t2.playUntil(() => t2.game.s.turns >= t.game.s.turns + 3);
  nextQuestion(t2);
});

test("rooms and saves from before question ids: what was asked carries over, a question up is dropped", () => {
  const { t, ps } = quizTable({}, 7, 2);
  t.room.handle(ps[0].id, { t: "save" });
  const file = JSON.parse(JSON.stringify(t.settle().save!.file));
  assert.ok(file.game.trivia, "a question is up");
  // How a save looked then: questions counted by their place in the list of 22.
  delete file.game.triviaAsked;
  file.game.triviaUsed = [0, 11, 21];
  file.game.trivia = { ...file.game.trivia, q: 11, qid: undefined };
  const t2 = new Table();
  t2.room = Room.fromSave("5678", file, makeEnv(t2.clock, 3));
  assert.deepEqual(t2.game.triviaAsked, ["cairo-01", "tokyo-01", "hongkong-01"]);
  // A room that was running then (a server restart reads it back as it was).
  const st = JSON.parse(JSON.stringify(t.room.st));
  delete st.game.triviaAsked;
  st.game.triviaUsed = [3];
  st.game.trivia = { ...st.game.trivia, q: 3, qid: undefined };
  // (and from before questions came with landings: no time of the last one, none on its way)
  delete st.game.triviaAt;
  delete st.game.triviaDue;
  const back = new Room(st, makeEnv(t.clock, 4));
  assert.equal(back.st.game!.trivia, null, "a question from the old list isn't shown");
  assert.deepEqual(back.st.game!.triviaAsked, ["mexicocity-01"]);
  assert.equal("triviaUsed" in back.st.game!, false);
  // Such a room counts the quiz's rest from the game's start.
  const room = back as unknown as QuizRoom;
  back.st.settings.triviaEvery = 1000;
  back.st.game!.startedAt = t.clock.t - 999;
  room.landedOn("tokyo");
  assert.equal(back.st.game!.triviaDue ?? null, null);
  back.st.game!.startedAt = t.clock.t - 1000;
  room.landedOn("tokyo");
  assert.equal(back.st.game!.triviaDue?.city, "tokyo");
});

/**
 * The bug Steve saw ("sometimes the quiz can't be answered"): a question was up, for the other teams,
 * when a team's turn ended a few seconds later, and on its phone the question sat there with three
 * answers that did nothing when tapped (and a line saying the first right answer wins). Now a team
 * joins in once its turn is over: the team whose landing brought the question, most often.
 */
test("the team on turn when a question comes up can answer it once its turn is over", () => {
  // (a throw of 5 + 6 lands on Istanbul, for sale: its question comes up; buy it, end the turn)
  const { t, seatOf, onTurn, others } = quizTable({ dice: [5, 6] }, 5);
  const g = t.game;
  const tv = g.trivia!;
  assert.equal(cityOf(tv.qid), "istanbul");
  const first = seatOf(onTurn);
  assert.equal(t.view(onTurn).game!.trivia!.answerFor, null, "not during its own turn");
  const turns = g.s.turns;
  for (let i = 0; i < 20 && g.s.turns === turns; i++) {
    const v = t.view(onTurn).game!;
    if (!v.mustAct.includes(first)) break;
    const a = v.s.pending?.k === "buy" ? { yes: true } : {};
    t.send(onTurn, { t: "act", d: v.decision, a, seat: first });
  }
  assert.notEqual(g.s.turn, first, "its turn is over");
  assert.equal(g.trivia?.id, tv.id, "the same question is still up");
  assert.equal(g.trivia!.closed, false);
  const shown = t.view(onTurn).game!.trivia!;
  assert.equal(shown.answerFor, first, "now it can answer");
  assert.equal(shown.forYou, true);
  // The team now on turn was asked before its turn: it keeps its chance.
  const next = others.find((p) => seatOf(p) === g.s.turn)!;
  assert.equal(t.view(next).game!.trivia!.answerFor, seatOf(next), "a team asked before its turn keeps its chance");
  const right = tv.order.indexOf(0);
  const cash = g.s.ps[first].cash;
  t.send(onTurn, { t: "trivia", id: tv.id, choice: right, seat: first });
  assert.equal(g.trivia!.winner, first, "its answer counts");
  assert.equal(g.s.ps[first].cash, cash + TRIVIA_PRIZE);
});

test("a team on turn whose turn ends with the question nearly over doesn't get it for a moment", () => {
  const { t, seatOf, onTurn } = quizTable({ dice: [5, 6] }, 5);
  const g = t.game;
  const first = seatOf(onTurn);
  // Less than the time to read and answer is left when its turn ends.
  t.clock.t = g.trivia!.endsAt - TIMING.triviaJoin * 0.05 + 1;
  for (let i = 0; i < 20 && g.s.turn === first; i++) {
    const v = t.view(onTurn).game!;
    t.send(onTurn, { t: "act", d: v.decision, a: v.s.pending?.k === "buy" ? { yes: true } : {}, seat: first });
  }
  assert.notEqual(g.s.turn, first);
  assert.equal(t.view(onTurn).game!.trivia!.answerFor, null);
  assert.equal(t.view(onTurn).game!.trivia!.forYou, false, "and no answer pops up for it afterwards");
});

test("这题不答 (skip): no charge, the question goes from that phone, and it closes once every team is done", () => {
  const { t, seatOf, others } = quizTable({}, 5);
  const g = t.game;
  const tv = g.trivia!;
  const [x, y] = others;
  const cash = g.s.ps.map((p) => p.cash);
  t.send(x, { t: "trivia-skip", id: tv.id });
  const vx = t.view(x).game!.trivia!;
  assert.equal(vx.skipped, true);
  assert.equal(vx.answerFor, null, "nothing to answer on that phone any more");
  assert.deepEqual(
    g.s.ps.map((p) => p.cash),
    cash,
    "no charge",
  );
  assert.equal(g.trivia!.closed, false, "the other team can still answer");
  assert.equal(t.view(y).game!.trivia!.skipped, false, "another phone's skip is its own");
  const right = tv.order.indexOf(0);
  t.send(x, { t: "trivia", id: tv.id, choice: right });
  assert.equal(g.trivia!.winner, null, "a phone that skipped can't answer after all");
  t.send(x, { t: "trivia-skip", id: tv.id });
  assert.equal(g.trivia!.skipped.length, 1, "a second skip changes nothing");
  t.send(y, { t: "trivia", id: tv.id, choice: (right + 1) % 3 });
  assert.equal(g.trivia!.closed, true, "every team has answered or skipped: the answer comes out");
  assert.equal(t.view(x).game!.trivia!.forYou, true, "the skip is remembered after it closes");
  assert.equal(t.view(x).game!.trivia!.skipped, true);
  assert.ok(!t.seen.some((f) => f.t === "game" && f.e.t === "fine" && f.e.p === seatOf(x)));
  // A skip for a question that's gone, or from the team on turn, does nothing.
  t.send(x, { t: "trivia-skip", id: 999_999 });
  assert.deepEqual(t.refusals, []);
});

test("这题不答 on one phone of a team of two: the other phone can still answer for the team", () => {
  // (a seed where the pair's team isn't the one whose landing brings the question, so it's for the pair)
  for (let seed = 1; seed < 50; seed++) {
    const t = new Table({ ...OFTEN }, seed);
    const ps = lobby(t, 2);
    const mate = phone(7);
    t.join(mate, "Mate");
    t.send(mate, { t: "team", op: "join", team: t.view(ps[1]).you.team! });
    t.send(ps[0], { t: "start" });
    const g = t.game;
    const pair = t.view(ps[1]).you.seats[0];
    const tv = nextQuestion(t);
    if (pair === g.s.turn) continue;
    t.send(ps[1], { t: "trivia-skip", id: tv.id });
    assert.equal(g.trivia!.closed, false, "one of the two phones skipped: the team is still in");
    assert.equal(t.view(mate).game!.trivia!.answerFor, pair, "the other phone answers for the team");
    t.send(mate, { t: "trivia-skip", id: tv.id });
    assert.equal(g.trivia!.closed, true, "both phones skipped: the only team asked is done");
    return;
  }
  assert.fail("no seed put the pair off turn");
});

test("phones send the questions they've seen; the room asks the ones they haven't first", () => {
  // (the first throw, 5 + 6, lands on Istanbul: of its questions, the phones have seen all but two)
  const t = new Table({ ...OFTEN, dice: [5, 6] }, 9);
  const ps = lobby(t, 2);
  const fresh = ["istanbul-03", "istanbul-07"];
  const seen = TRIVIA.map((q) => q.id).filter((id) => !fresh.includes(id));
  for (const p of ps) t.send(p, { t: "seen", ids: seen });
  t.send(ps[0], { t: "start" });
  const tv = nextQuestion(t);
  assert.ok(fresh.includes(tv.qid), `asked ${tv.qid}, which they've seen`);
  // The room remembers what it asked, for the next game in this room.
  assert.ok(t.room.st.members[ps[0].id].seen!.includes(tv.qid));
  // Anything that isn't a list of question ids is left out; a phone keeps only its newest ids.
  t.send(ps[1], { t: "seen", ids: ["<b>", 42, "tokyo-01", "tokyo-01", "x".repeat(300)] as unknown as string[] });
  assert.deepEqual(t.room.st.members[ps[1].id].seen, ["tokyo-01"]);
  t.send(ps[1], { t: "seen", ids: Array.from({ length: SEEN_KEEP + 50 }, (_, i) => `cairo-${String(i).padStart(3, "0")}`) });
  assert.equal(t.room.st.members[ps[1].id].seen!.length, SEEN_KEEP);
  assert.equal(t.room.st.members[ps[1].id].seen!.at(-1), `cairo-${SEEN_KEEP + 49}`, "the newest are kept");
  t.send(ps[1], { t: "seen", ids: "nope" as unknown as string[] });
  assert.equal(t.room.st.members[ps[1].id].seen!.length, SEEN_KEEP, "nonsense changes nothing");
});

test("the host can turn the quiz off for the whole game in the lobby; it's on unless they do", () => {
  const t = new Table({ ...OFTEN }, 4);
  const ps = lobby(t, 2, 1);
  assert.equal(t.view(ps[1]).settings.trivia, true, "on by default");
  t.send(ps[1], { t: "settings", trivia: false });
  assert.equal(ps[1].toasts.at(-1), "hostOnly");
  assert.equal(t.view(ps[0]).settings.trivia, true);
  t.send(ps[0], { t: "settings", trivia: false });
  assert.equal(t.view(ps[1]).settings.trivia, false);
  t.send(ps[0], { t: "start" });
  t.send(ps[0], { t: "settings", trivia: true });
  assert.equal(t.view(ps[1]).settings.trivia, false, "not mid-game");
  let onItsWay = 0;
  t.playUntil(() => {
    if (t.game.triviaDue) onItsWay += 1;
    return t.game.s.turns >= 15 || t.game.s.over;
  });
  assert.equal(onItsWay, 0, "no landing brings a question");
  assert.equal(t.game.trivia, null);
  assert.deepEqual(t.game.triviaAsked, []);
  assert.ok(!t.seen.some((f) => f.t === "game" && (f.e.t === "bonus" || f.e.t === "fine")), "no quiz money either way");
  // Rooms and saves from before the switch had the quiz.
  const old = Room.create("4321", makeEnv(new Clock()));
  delete old.st.settings.trivia;
  assert.equal(old.view("x").settings.trivia, true);
});

test("a phone that joins without a name is called Player 1 in English, 玩家1 in Chinese", () => {
  const room = Room.create("1234", makeEnv(new Clock()));
  assert.ok(room.join("member-1-xxxxxxxx", "key-1-secret-xxxx", { lang: "en" }));
  assert.ok(room.join("member-2-xxxxxxxx", "key-2-secret-xxxx", { lang: "zh" }));
  assert.ok(room.join("member-3-xxxxxxxx", "key-3-secret-xxxx", { name: "  ", lang: "en" }));
  assert.ok(room.join("member-4-xxxxxxxx", "key-4-secret-xxxx", { role: "screen", lang: "en" }));
  assert.ok(room.join("member-5-xxxxxxxx", "key-5-secret-xxxx", { name: "Mia", lang: "en" }));
  const names = room.view("member-1-xxxxxxxx").members.map((m) => m.name);
  assert.deepEqual(names, ["Player 1", "玩家2", "Player 3", "Big screen", "Mia"]);
  // Their teams take the name too.
  room.handle("member-1-xxxxxxxx", { t: "team", op: "create" });
  assert.equal(room.view("member-1-xxxxxxxx").teams[0].name, "Player 1");
});

// ---------- the turn clock ----------

/** A table of two people (no computer teams): the team on turn, the other, and the room's speed. */
function clockTable(settings: Partial<import("../src/room/protocol").Settings> = {}, seed = 5) {
  const { t, ps, seatOf, onTurn, others } = quizTable({ trivia: false, ...settings }, seed, 2);
  const ms = (k: keyof typeof TIMING) => TIMING[k] * (settings.speed ?? 0.05);
  return { t, ps, seatOf, idler: onTurn, other: others[0], ms };
}

test("turn clock: 60 s of nothing, then everyone sees 15 s, then the computer makes that one move", () => {
  const { t, seatOf, idler, other, ms } = clockTable();
  const g = t.game;
  const seat = seatOf(idler);
  const start = t.clock.t;
  const clock = t.view(other).game!.turnClock!;
  assert.deepEqual(clock, { seat, warnAt: start + ms("idle"), at: start + ms("idle") + ms("idleWarn") }, "every phone knows when");
  assert.deepEqual(t.view(idler).game!.turnClock, clock);
  assert.ok(t.room.nextWake()! <= clock.at, "the room wakes up for it");
  const decision = g.decision;
  t.clock.t = clock.at - 1;
  t.room.tick();
  t.settle();
  assert.equal(g.decision, decision, "nothing before the countdown is over");
  t.clock.t = clock.at;
  t.room.tick();
  t.settle();
  assert.notEqual(g.decision, decision, "the computer made the move");
  assert.ok(t.seen.some((f) => f.t === "idle" && f.seat === seat), "the log says so");
  assert.ok(t.seen.some((f) => f.t === "game" && f.e.t === "roll" && f.e.p === seat), "it threw the dice for them");
  const team = t.view(other).teams.find((x) => x.seat === seat)!;
  assert.equal(team.autoplay, false, "the team isn't handed to the computer");
  assert.equal(team.covered, false);
  // Their next decision gets a whole new clock, which waits for the ride and the landing first.
  const next = t.view(other).game!.turnClock;
  if (next && next.seat === seat) assert.equal(next.warnAt, t.clock.t + ms("landing") + ms("idle"));
  // And the team plays its next move itself.
  const v = t.view(idler).game!;
  if (v.mustAct.includes(seat)) {
    const before = t.seen.filter((f) => f.t === "idle").length;
    t.send(idler, { t: "act", d: v.decision, a: v.s.pending?.k === "buy" ? { yes: false } : {}, seat });
    assert.equal(t.seen.filter((f) => f.t === "idle").length, before);
  }
});

test("turn clock: a throw's ride and landing come first, and anything the team does starts it again", () => {
  const { t, seatOf, idler, other, ms } = clockTable({ dice: [5, 6] });
  const g = t.game;
  const seat = seatOf(idler);
  // The team throws (5 + 6: Istanbul, for sale) and is asked to buy.
  t.send(idler, { t: "act", d: g.decision, a: {}, seat });
  assert.equal(g.s.pending?.k, "buy");
  const thrown = t.clock.t;
  assert.equal(t.view(other).game!.turnClock!.warnAt, thrown + ms("landing") + ms("idle"), "the clock starts once the token is down");
  // Building a house, an offer, any move: the team is there.
  t.clock.t += ms("landing") + ms("idle") - 10;
  t.send(idler, { t: "offer", to: seatOf(other), give: { cash: 10, deeds: [], cards: [] }, get: { cash: 0, deeds: [], cards: [] }, seat });
  assert.equal(t.view(other).game!.turnClock!.warnAt, t.clock.t + ms("idle"), "it starts again from the team's last move");
  // Not for the other team's moves, nor for a phone checking in.
  const warnAt = t.view(other).game!.turnClock!.warnAt;
  t.clock.t += 5;
  t.send(other, { t: "offer-cancel", id: 1 });
  t.send(idler, { t: "ping" });
  assert.equal(t.view(other).game!.turnClock!.warnAt, warnAt);
});

test("turn clock: it stands still in a pause and a party forfeit", () => {
  const { t, ps, seatOf, other, ms } = clockTable({ party: true });
  const g = t.game;
  const clock = t.view(other).game!.turnClock!;
  t.clock.t = clock.warnAt + 10;
  t.send(ps[0], { t: "pause", on: true });
  assert.equal(t.view(other).game!.frozenAt, t.clock.t, "the countdown on screen stands still");
  t.clock.t += 10 * 60_000;
  t.room.tick();
  t.settle();
  assert.equal(g.s.pending?.k, "roll", "nothing moved in the pause");
  t.send(ps[0], { t: "pause", on: false });
  assert.equal(t.view(other).game!.turnClock!.at, clock.at + 10 * 60_000 + 0, "it picks up where it stopped");
  const at = t.view(other).game!.turnClock!.at;
  (t.room as unknown as { party(seat: number, why: string): void }).party(seatOf(other), "rent");
  t.settle();
  t.clock.t += ms("forfeitMax") - 10;
  t.room.tick();
  t.settle();
  assert.equal(g.s.pending?.k, "roll", "nothing moved while the forfeit held the game");
  t.send(other, { t: "forfeit", id: g.forfeit!.id, op: "done" });
  assert.equal(t.view(other).game!.turnClock!.at, at + ms("forfeitMax") - 10);
});

test("computers wait for the last token to be down on every screen: their next throw, and the end of their turn", () => {
  const t = new Table({ trivia: false, world: false }, 3);
  const ps = lobby(t, 1, 3);
  t.send(ps[0], { t: "start" });
  const g = t.game;
  const botAt = (seat: number) => !!t.room.st.teams.find((x) => x.id === g.seats[seat])?.bot;
  let waited = 0;
  let passed = 0;
  let last: { at: number; ready: number } | null = null;
  let seen = 0;
  let turn = { n: g.s.turns, seat: g.s.turn };
  t.playUntil(() => {
    // (a computer's turn is over: not while its own token was still walking)
    if (g.s.turns !== turn.n) {
      if (last && botAt(turn.seat)) {
        assert.ok(t.clock.t >= last.ready - 1e-6, `the turn passed ${last.ready - t.clock.t} ms too soon`);
        passed++;
      }
      turn = { n: g.s.turns, seat: g.s.turn };
    }
    for (const f of t.seen.slice(seen)) {
      // (a computer's card that throws again, in the same step: that's the first throw's move still)
      if (f.t !== "game" || f.e.t !== "roll" || (f.at === last?.at && botAt(f.e.p))) continue;
      if (last && botAt(f.e.p)) {
        assert.ok(f.at >= last.ready - 1e-6, `threw ${last.ready - f.at} ms too soon`);
        if (f.at < last.ready + 60) waited++;
      }
      // (what came of this throw at once; the scripted person can throw again in the same moment)
      const step = t.seen.filter((x) => x.t === "game" && x.at === f.at && x.id >= f.id).map((x) => (x as { e: E.GameEvent }).e);
      // (at the quickest pace it could have had: a later turn's)
      const ms = playMs(step, 20, f.e.q);
      last = ms ? { at: f.at, ready: f.at + ms * 0.05 } : null;
    }
    seen = t.seen.length;
    return g.s.turns > 40 || g.s.over;
  });
  assert.ok(waited > 3, `${waited} throws came the moment the last token was down`);
  assert.ok(passed > 10, `${passed} computers' turns ended`);
  // The clock stopped, the wait stops with it.
  t.playUntil(() => (g.movedAt ?? 0) > t.clock.t || g.s.over);
  if (!g.s.over) {
    const left = g.movedAt! - t.clock.t;
    t.send(ps[0], { t: "pause", on: true });
    t.clock.t += 60_000;
    t.send(ps[0], { t: "pause", on: false });
    assert.equal(g.movedAt! - t.clock.t, left);
  }
});

test("turn clock: not for computer teams, a team the computer covers, the one-phone demo, or a question with its own clock", () => {
  // Computer teams move after a moment anyway.
  const t = new Table({ trivia: false }, 3);
  const ps = lobby(t, 1, 2);
  t.send(ps[0], { t: "start" });
  const g = t.game;
  const botOnIt = () => {
    const seat = E.whoMustAct(g.s)[0];
    return seat !== undefined && !E.SIMULTANEOUS.has(g.s.pending!.k) && !!t.room.st.teams.find((x) => x.id === g.seats[seat])?.bot;
  };
  t.playUntil(botOnIt);
  assert.equal(t.view(ps[0]).game!.turnClock, null, "a computer team's decision has no clock");
  // A team handed to the computer.
  const h = clockTable();
  h.t.send(h.idler, { t: "autoplay", on: true });
  assert.equal(h.t.view(h.other).game!.turnClock, null);
  // The one-phone demo: one person plays every team, nobody waits on anyone.
  const demo = new Table({ hotseat: true, trivia: false }, 3);
  const dp = phone(1);
  demo.join(dp, "Me");
  demo.send(dp, { t: "team", op: "create" });
  demo.send(dp, { t: "team", op: "create" });
  demo.send(dp, { t: "start" });
  assert.equal(demo.view(dp).game!.turnClock, null);
  // An auction counts down by itself.
  const a = clockTable({}, 9);
  for (const p of a.t.phones) p.declineBuys = true;
  a.t.playUntil(() => a.t.game.s.pending?.k === "auction" && !!a.t.game.auction);
  assert.equal(a.t.view(a.other).game!.turnClock, null, "no clock in an auction");
});

// ---------- party forfeits (派对惩罚) ----------

test("party mode deals a forfeit that fits what happened, and doesn't repeat one soon", () => {
  for (const f of FORFEITS) assert.ok(f.text.zh.trim() && f.text.en.trim());
  const t = new Table({ party: true }, 11);
  const ps = lobby(t, 4);
  t.send(ps[0], { t: "start" });
  t.playUntil(() => t.game.s.over);
  const dares = t.seen.flatMap((f) => (f.t === "party" ? [f] : []));
  assert.ok(dares.length >= 3, `only ${dares.length} forfeits in a whole game`);
  for (const d of dares) {
    const f = FORFEITS[d.dare!];
    assert.ok(f, "every forfeit is a real one");
    assert.ok(!f.why || f.why === d.why, `"${f.text.en}" was dealt for ${d.why}`);
  }
  for (let i = 0; i < dares.length; i++)
    for (let j = Math.max(0, i - 8); j < i; j++) assert.notEqual(dares[i].dare, dares[j].dare, "no repeat within nine forfeits");
});

/** A party table whose game is under way, the first team's turn up. */
function partyTable(seed = 11, settings: Partial<import("../src/room/protocol").Settings> = {}) {
  const t = new Table({ party: true, ...settings }, seed);
  const ps = lobby(t, 3);
  t.send(ps[0], { t: "start" });
  const seatOf = (p: Phone) => t.view(p).you.seats[0];
  const deal = (seat: number) => (t.room as unknown as { party(seat: number, why: string): void }).party(seat, "rent");
  return { t, ps, seatOf, deal };
}

test("a party forfeit holds the game, every clock with it, until its team says it's done", () => {
  const { t, ps, seatOf, deal } = partyTable(11, OFTEN);
  const g = t.game;
  // (a team lands on a city and its question comes up: one more clock for the forfeit to hold)
  nextQuestion(t);
  const onTurn = ps.find((p) => seatOf(p) === g.s.turn)!;
  const doer = ps.find((p) => p !== onTurn)!;
  const other = ps.find((p) => p !== onTurn && p !== doer)!;
  const before = { decision: g.decision, pending: g.pendingSince, trivia: g.trivia!.endsAt, turn: g.s.turn };
  deal(seatOf(doer));
  t.settle();
  const f = t.view(other).game!.forfeit!;
  assert.ok(f, "every screen shows the forfeit");
  assert.equal(f.seat, seatOf(doer));
  assert.equal(t.view(other).game!.frozenAt, t.clock.t, "the countdowns stand still from here");

  // Time passes (less than the limit); nothing moves, nobody can move.
  t.clock.t += TIMING.forfeitMax * 0.05 * 0.8;
  t.room.tick();
  t.settle();
  assert.equal(g.decision, before.decision);
  assert.equal(g.trivia!.closed, false, "the quiz clock stopped too");
  t.send(onTurn, { t: "act", d: g.decision, a: {}, seat: g.s.turn });
  assert.equal(onTurn.toasts.at(-1), "forfeitWait");
  t.send(other, { t: "forfeit", id: f.id, op: "done" });
  assert.equal(other.toasts.at(-1), "notYours", "only its own team says it's done");
  assert.ok(g.forfeit);

  const held = t.clock.t - f.at;
  t.send(doer, { t: "forfeit", id: f.id, op: "done" });
  assert.equal(g.forfeit, null);
  assert.equal(t.view(other).game!.frozenAt, null);
  assert.equal(g.pendingSince, before.pending + held, "the clocks pick up where they stopped");
  assert.equal(g.trivia!.endsAt, before.trivia + held);
  assert.ok(t.seen.some((x) => x.t === "party-done" && x.seat === seatOf(doer) && x.how === "done"));
  t.send(doer, { t: "forfeit", id: f.id, op: "done" });
  assert.equal(t.seen.filter((x) => x.t === "party-done").length, 1, "a second tap does nothing");
  t.playUntil(() => g.s.turns >= 3);
});

test("forfeits wait their turn; the host can skip one; a pause and a forfeit together count the time once", () => {
  const { t, ps, seatOf, deal } = partyTable(12);
  const g = t.game;
  const host = ps[0];
  const [a, b] = ps.filter((p) => p !== host);
  const start = { pending: g.pendingSince, at: t.clock.t };
  deal(seatOf(a));
  deal(seatOf(b));
  t.settle();
  assert.equal(g.forfeit!.seat, seatOf(a));
  assert.equal(t.view(host).game!.forfeit!.waiting, 1, "the second waits its turn");
  t.clock.t += 1000;
  t.send(host, { t: "pause", on: true });
  t.clock.t += 1000;
  t.send(a, { t: "forfeit", id: g.forfeit!.id, op: "done" });
  assert.equal(g.forfeit!.seat, seatOf(b), "the next comes up");
  assert.equal(g.forfeit!.at, t.clock.t);
  t.send(b, { t: "forfeit", id: g.forfeit!.id, op: "skip" });
  assert.equal(b.toasts.at(-1), "hostOnly");
  t.send(host, { t: "forfeit", id: g.forfeit!.id, op: "skip" });
  assert.equal(g.forfeit, null);
  assert.ok(t.seen.some((x) => x.t === "party-done" && x.seat === seatOf(b) && x.how === "skip"));
  assert.equal(g.pendingSince, start.pending, "still paused: nothing moved yet");
  t.clock.t += 1000;
  t.send(host, { t: "pause", on: false });
  assert.equal(g.pendingSince, start.pending + (t.clock.t - start.at), "stood still from the first forfeit to the end of the pause, once");
});

test("a forfeit nobody closes lets the game go on after a while; computer teams don't do forfeits", () => {
  const { t, ps, seatOf, deal } = partyTable(13);
  const g = t.game;
  deal(seatOf(ps[1]));
  t.settle();
  assert.ok(g.forfeit);
  t.clock.t += TIMING.forfeitMax * 0.05 + 10;
  t.room.tick();
  t.settle();
  assert.equal(g.forfeit, null);
  assert.ok(t.seen.some((x) => x.t === "party-done" && x.how === "timeout"));

  const t2 = new Table({ party: true }, 14);
  const ps2 = lobby(t2, 1, 2);
  t2.send(ps2[0], { t: "start" });
  const bot = t2.game.seats.findIndex((id) => t2.room.st.teams.find((x) => x.id === id)?.bot);
  (t2.room as unknown as { party(seat: number, why: string): void }).party(bot, "rent");
  assert.equal(t2.game.forfeit, null);
  assert.equal(t2.room.st.feed.filter((x) => x.t === "party").length, 0);
});

test("a wrong answer in the waiting teams' quiz costs a little, never more than the team has", () => {
  const { t, seatOf, others } = quizTable({}, 5);
  const g = t.game;
  const tv = g.trivia!;
  const [x, y] = others;
  const wrong = (tv.order.indexOf(0) + 1) % 3;
  g.s.ps[seatOf(x)].cash = 4;
  g.s.ps[seatOf(y)].cash = 0;
  t.send(x, { t: "trivia", id: tv.id, choice: wrong });
  t.send(y, { t: "trivia", id: tv.id, choice: wrong });
  assert.equal(g.s.ps[seatOf(x)].cash, 0, "the team pays what it has");
  assert.equal(g.s.ps[seatOf(y)].cash, 0);
  const fines = t.seen.flatMap((f) => (f.t === "game" && f.e.t === "fine" ? [f.e] : []));
  assert.deepEqual(
    fines.map((e) => [e.p, e.amount]),
    [[seatOf(x), 4]],
    "nothing to take, no charge",
  );
  assert.equal(g.trivia!.closed, true, "everyone answered");
});

test("party mode is off unless the host turns it on", () => {
  const t = new Table({}, 11);
  const ps = lobby(t, 4);
  t.send(ps[0], { t: "start" });
  t.playUntil(() => t.game.s.over);
  assert.equal(t.seen.filter((f) => f.t === "party").length, 0);
});

test("a new room is saved as soon as it's made, before anyone joins", () => {
  const room = Room.create("1234", makeEnv(new Clock()));
  assert.equal(room.flush().changed, true);
  assert.equal(room.flush().changed, false);
});

test("a room opened from a changle.ca table keeps the host role for the table's host, and knows its table", () => {
  const clock = new Clock();
  const host = { id: "a1b2c3d4e5f6a7b8c9d0e1f2", key: "host-key-secret-xxxx" };
  const room = Room.create("4321", makeEnv(clock), {}, { host: host.id, table: "N55C" });
  // someone else's phone gets there first: they don't become the host
  assert.ok(room.join("member-9-xxxxxxxx", "key-9-secret-xxxx", { name: "Mia" }));
  assert.equal(room.view("member-9-xxxxxxxx").you.host, false);
  assert.equal(room.view("member-9-xxxxxxxx").table, "N55C");
  assert.ok(room.join(host.id, host.key, { name: "Steve" }));
  assert.equal(room.view(host.id).you.host, true);
  // a host who never arrives hands over once the hold is past
  const late = Room.create("4322", makeEnv(clock), {}, { host: "ffffffffffffffffffffffff", table: "N55C" });
  assert.ok(late.join("member-9-xxxxxxxx", "key-9-secret-xxxx", { name: "Mia" }));
  assert.equal(late.view("member-9-xxxxxxxx").you.host, false);
  clock.t += 91_000;
  late.handle("member-9-xxxxxxxx", { t: "ping" });
  assert.equal(late.view("member-9-xxxxxxxx").you.host, true);
  // anything that doesn't look like an id or a table code is ignored
  const odd = Room.create("4323", makeEnv(clock), {}, { host: "<script>", table: "no!" });
  assert.equal(odd.st.hostId, null);
  assert.equal(odd.view("x").table, null);
});

// ---------- Rio's dance ----------

/** A table whose team on turn is in Rio and has just said it will dance: its phone, a judge's, and when it said so. */
function rioTable(settings: Partial<import("../src/room/protocol").Settings> = {}, humans = 3, bots = 0, seed = 8) {
  const t = new Table({ speed: 1, trivia: false, ...settings }, seed);
  const ps = lobby(t, humans, bots);
  t.send(ps[0], { t: "start" });
  const s = t.game.s;
  // (a person's team on turn)
  const dancerPhone = ps.find((p) => t.view(p).you.seats.includes(s.turn)) ?? ps[0];
  const dancer = t.view(dancerPhone).you.seats.includes(s.turn) ? s.turn : t.view(dancerPhone).you.seats[0];
  s.turn = dancer;
  s.pending = { k: "dance", who: dancer };
  t.send(dancerPhone, { t: "act", d: t.view(dancerPhone).game!.decision, a: { yes: true }, seat: dancer });
  assert.equal(t.game.s.pending?.k, "scores");
  const judge = ps.find((p) => p !== dancerPhone);
  const votes = () => (t.game.s.pending?.k === "scores" ? t.game.s.pending.votes : {});
  const score = (p: Phone, n = 7) => {
    const seat = t.view(p).you.seats.find((x) => x !== dancer)!;
    t.send(p, { t: "act", d: t.view(p).game!.decision, a: { score: n }, seat });
    return seat;
  };
  return { t, ps, dancer, dancerPhone, judge, said: t.clock.t, votes, score };
}

test("Rio: the dance waits for its team's Start, counts down on every screen, and the judges' 25 s start when the lesson is over", () => {
  const { t, ps, dancer, dancerPhone, judge, said, votes, score } = rioTable();
  // The ready card: nothing has started. Every screen knows the countdown and the lesson to come.
  assert.deepEqual(t.view(ps[0]).game!.dance, { seat: dancer, at: null, count: TIMING.danceCount, ms: TIMING.dance, short: false, auto: said + TIMING.danceReady });
  assert.equal(t.game.deadline, null, "the judges' time hasn't started");
  // A judge who scores now is told to watch first, and only the dancing team can start it.
  score(judge!);
  assert.equal(judge!.toasts.at(-1), "stillDancing");
  t.send(judge!, { t: "dance-go" });
  assert.equal(judge!.toasts.at(-1), "notYours");
  assert.equal(t.view(ps[0]).game!.dance!.at, null);
  // The team takes its time, then presses Start: five seconds on every screen, then the lesson.
  t.clock.t += 12_000;
  t.send(dancerPhone, { t: "dance-go" });
  const at = t.clock.t + TIMING.danceCount;
  assert.deepEqual(t.view(judge!).game!.dance, { seat: dancer, at, count: TIMING.danceCount, ms: TIMING.dance, short: false, auto: null });
  assert.equal(t.game.deadline, at + TIMING.dance + TIMING.vote, "the vote's time starts after the dance");
  // (a second press changes nothing)
  t.clock.t += 1000;
  t.send(dancerPhone, { t: "dance-go" });
  assert.equal(t.view(judge!).game!.dance!.at, at);
  // Through the countdown and the lesson the judges wait; the room wakes when it's over, not before.
  score(judge!);
  assert.equal(judge!.toasts.at(-1), "stillDancing");
  assert.deepEqual(votes(), {});
  t.clock.t = at + TIMING.dance - 1;
  t.room.tick();
  t.settle();
  score(judge!);
  assert.deepEqual(votes(), {});
  t.clock.t = at + TIMING.dance;
  t.room.tick();
  t.settle();
  const told = judge!.toasts.length;
  const seat = score(judge!);
  assert.equal(judge!.toasts.length, told, "no toast: the score counts");
  assert.equal(votes()[seat], 7);
  // The dance's own messages mean nothing once it's being scored, or on any other decision.
  t.send(dancerPhone, { t: "dance-go" });
  assert.equal(t.view(judge!).game!.dance!.at, at);
  assert.deepEqual(t.refusals, []);
});

test("Seoul with only computers at the table: they try to keep quiet, one may sneeze at any moment and pays; nobody is asked. With a friend there it's the ten seconds and the question", () => {
  /** A person lands in Seoul (nobody's yet) among `humans` people and `bots` computers. */
  const seoul = (humans: number, bots: number, seed: number) => {
    const t = new Table({ speed: 1, trivia: false }, seed);
    const ps = lobby(t, humans, bots);
    t.send(ps[0], { t: "start" });
    const s = t.game.s;
    const me = t.view(ps[0]).you.seats[0];
    s.turn = me;
    s.ps[me].pos = E.CITY_SPACE.seoul;
    s.pending = { k: "silence", who: me, at: E.CITY_SPACE.seoul };
    s.stack = [{ t: "endMove", p: me, again: false }, { t: "after", p: me, at: E.CITY_SPACE.seoul }];
    (t.room as unknown as { afterMove(): void }).afterMove();
    t.settle();
    return { t, ps, me, s, from: t.clock.t, asked: () => s.pending?.k as string | undefined };
  };
  const sneezes: number[] = [];
  const when = new Set<number>();
  const quiet: number[] = [];
  for (let seed = 1; seed <= 60; seed++) {
    const { t, ps, me, s, from, asked } = seoul(1, 3, seed);
    const g = () => t.view(ps[0]).game!;
    assert.equal(g().alone, true);
    assert.equal(g().silenceUntil, from + TIMING.hush);
    // (what the page is sent doesn't say who or when)
    assert.ok(!JSON.stringify(g()).includes('"slip"'));
    const cash = s.ps.map((p) => p.cash);
    // Saying who it was doesn't work: it isn't ours to say.
    t.send(ps[0], { t: "act", d: g().decision, a: { sound: (me + 1) % 4 }, seat: me });
    assert.equal(ps[0].toasts.at(-1), "stillQuiet");
    while (asked() === "silence") {
      const next = t.room.nextWake()!;
      assert.ok(next <= from + TIMING.hush, `seed ${seed}: woken by ${next - from}`);
      t.clock.t = Math.max(t.clock.t + 1, next);
      t.room.tick();
      t.settle();
    }
    const said = t.seen.flatMap((f) => (f.t === "game" && f.e.t === "rule" && f.e.city === "seoul" ? [f.e.sound as number] : []));
    assert.equal(said.length, 1);
    if (said[0] < 0) {
      assert.equal(t.clock.t, from + TIMING.hush, "five seconds, and nobody did");
      assert.deepEqual(s.ps.map((p) => p.cash), cash);
      quiet.push(seed);
    } else {
      assert.ok(t.clock.t >= from + TIMING.hush * 0.3 && t.clock.t <= from + TIMING.hush * 0.9);
      assert.notEqual(said[0], me);
      assert.equal(s.ps[said[0]].cash, cash[said[0]] - 50);
      assert.equal(s.ps[me].cash, cash[me] + 50);
      when.add(t.clock.t - from);
      sneezes.push(said[0]);
    }
    // And the visit goes on: Seoul is for sale.
    assert.equal(asked(), "buy");
    assert.deepEqual(t.refusals, []);
  }
  assert.ok(sneezes.length > 24 && sneezes.length < 48 && quiet.length > 10, `${sneezes.length} of 60`);
  assert.ok(new Set(sneezes).size >= 3 && when.size > 20, "any of them, at any moment");

  // A friend at the table: it's the two of them who keep quiet, and the one on turn says who didn't.
  const two = seoul(2, 2, 5);
  assert.equal(two.t.view(two.ps[0]).game!.alone, false);
  assert.equal(two.t.view(two.ps[0]).game!.silenceUntil, two.from + TIMING.silence);
  two.t.clock.t = two.from + TIMING.silence + 1;
  two.t.room.tick();
  assert.equal(two.asked(), "silence", "it waits for the answer");
});

test("Rio: a computer's short dance can be scored at once, and is over as soon as every person has; a person's own can be skipped", () => {
  // Two people and two computers; a computer dances.
  const t = new Table({ speed: 1, trivia: false }, 4);
  const ps = lobby(t, 2, 2);
  t.send(ps[0], { t: "start" });
  const s = t.game.s;
  const people = ps.map((p) => t.view(p).you.seats[0]);
  const bot = s.ps.findIndex((_, i) => !people.includes(i));
  const asked = () => s.pending?.k as string | undefined;
  s.turn = bot;
  s.pending = { k: "dance", who: bot };
  (t.room as unknown as { afterMove(): void }).afterMove();
  t.clock.t += TIMING.bot;
  t.room.tick();
  t.settle();
  assert.equal(asked(), "scores");
  const at = t.view(ps[0]).game!.dance!;
  assert.ok(at.short && at.at! + at.ms > t.clock.t, "it's dancing");
  const vote = (i: number) => t.send(ps[i], { t: "act", d: t.view(ps[i]).game!.decision, a: { score: 8 }, seat: people[i] });
  const votes = () => (t.game.s.pending?.k === "scores" ? Object.keys(t.game.s.pending.votes).map(Number) : null);
  vote(0);
  assert.deepEqual(votes(), [people[0]], "counted, and the dance goes on for the other one");
  assert.equal(t.view(ps[0]).game!.dance!.at, at.at);
  vote(1);
  const now = t.view(ps[0]).game!.dance;
  assert.ok(!now || now.at! + now.ms <= t.clock.t, "over");
  const from = t.clock.t;
  for (let i = 0; i < 10 && asked() === "scores"; i++) {
    t.clock.t = Math.max(t.clock.t + 1, t.room.nextWake()!);
    t.room.tick();
    t.settle();
  }
  assert.notEqual(asked(), "scores", "the other computer has scored it, and it's paid");
  assert.ok(t.clock.t - from < 4000, `${t.clock.t - from} ms later`);
  assert.deepEqual(t.refusals, []);

  // A person who said yes and would rather not: no dance, and the judges can score.
  const rio = rioTable();
  rio.t.send(rio.judge!, { t: "dance-go", skip: true });
  assert.equal(rio.judge!.toasts.at(-1), "notYours");
  rio.t.send(rio.dancerPhone, { t: "dance-go", skip: true });
  const over = rio.t.view(rio.judge!).game!.dance!;
  assert.ok(over.at! + over.ms <= rio.t.clock.t);
  assert.equal(rio.t.game.deadline, rio.t.clock.t + TIMING.vote);
  const seat = rio.score(rio.judge!, 3);
  assert.equal(rio.votes()[seat], 3);
});

test("Rio: a dance nobody starts begins by itself after a minute, so nobody holds the game; not in the one-phone demo", () => {
  const { t, ps, said } = rioTable();
  assert.equal(t.room.nextWake(), said + TIMING.danceReady, "the room wakes for it");
  t.clock.t = said + TIMING.danceReady - 1;
  t.room.tick();
  t.settle();
  assert.equal(t.view(ps[0]).game!.dance!.at, null);
  t.clock.t = said + TIMING.danceReady;
  t.room.tick();
  t.settle();
  const d = t.view(ps[0]).game!.dance!;
  assert.equal(d.at, t.clock.t + TIMING.danceCount, "the countdown, then the lesson");
  assert.equal(d.auto, null);
  assert.equal(t.game.deadline, d.at! + TIMING.dance + TIMING.vote);

  // One phone plays every team: it starts when the people round it press Start, however long that takes.
  const demo = new Table({ hotseat: true, trivia: false, speed: 1 }, 3);
  const dp = phone(1);
  demo.join(dp, "Me");
  demo.send(dp, { t: "team", op: "create" });
  demo.send(dp, { t: "team", op: "create" });
  demo.send(dp, { t: "start" });
  const s = demo.game.s;
  const dancer = s.turn;
  s.pending = { k: "dance", who: dancer };
  demo.send(dp, { t: "act", d: demo.view(dp).game!.decision, a: { yes: true }, seat: dancer });
  assert.equal(demo.view(dp).game!.dance!.auto, null);
  demo.clock.t += 10 * 60_000;
  demo.room.tick();
  demo.settle();
  assert.equal(demo.view(dp).game!.dance!.at, null, "still waiting");
  demo.send(dp, { t: "dance-go" });
  assert.equal(demo.view(dp).game!.dance!.at, demo.clock.t + TIMING.danceCount);
});

test("Rio: a computer team dances a short one straight away, and so does a team the computer takes over while it gets ready", () => {
  // A computer team on turn in Rio: it says yes when its turn to think comes, and its dance is on.
  const t = new Table({ speed: 1, trivia: false }, 4);
  const ps = lobby(t, 1, 1);
  t.send(ps[0], { t: "start" });
  const bot = t.game.seats.findIndex((id) => !!t.room.st.teams.find((x) => x.id === id)?.bot);
  t.game.s.turn = bot;
  t.game.s.pending = { k: "dance", who: bot };
  (t.room as unknown as { afterMove(): void }).afterMove();
  t.clock.t += TIMING.bot;
  t.room.tick();
  t.settle();
  assert.equal(t.game.s.pending?.k, "scores", "a computer team dances (all but the saver always do)");
  const at = t.clock.t;
  assert.deepEqual(t.view(ps[0]).game!.dance, { seat: bot, at, count: 0, ms: TIMING.danceBot, short: true, auto: null });
  assert.equal(t.game.deadline, at + TIMING.danceBot + TIMING.vote);
  const mine = t.view(ps[0]).you.seats[0];
  // (nobody has to see a computer's out: the only judge scores it, and that's that)
  t.clock.t = at + 1500;
  t.send(ps[0], { t: "act", d: t.view(ps[0]).game!.decision, a: { score: 9 }, seat: mine });
  assert.deepEqual(ps[0].toasts, []);
  assert.ok(t.seen.some((f) => f.t === "game" && f.e.t === "rule" && f.e.city === "rio"), "scored, and the bank paid");

  // A person's team says yes, then all its phones drop off: after the takeover time the computer plays
  // for it, nobody is there to press Start, and the short dance begins.
  const r = rioTable({}, 2);
  r.t.room.leave(r.dancerPhone.id);
  r.t.phones = r.t.phones.filter((p) => p !== r.dancerPhone);
  r.t.settle();
  const left = r.t.clock.t;
  assert.equal(r.t.view(r.judge!).game!.dance!.at, null);
  assert.ok(r.t.room.nextWake()! <= left + TIMING.takeover, "the room wakes when the computer takes over");
  r.t.clock.t = left + TIMING.takeover;
  r.t.room.tick();
  r.t.settle();
  assert.deepEqual(r.t.view(r.judge!).game!.dance, { seat: r.dancer, at: r.t.clock.t, count: 0, ms: TIMING.danceBot, short: true, auto: null });

  // A team handed to the computer (托管) while its ready card is up: the same.
  const h = rioTable({}, 2);
  h.t.send(h.dancerPhone, { t: "autoplay", on: true });
  assert.equal(h.t.room.nextWake(), h.t.clock.t, "the room wakes at once");
  h.t.room.tick();
  h.t.settle();
  assert.equal(h.t.view(h.judge!).game!.dance!.short, true);
  assert.equal(h.t.view(h.judge!).game!.dance!.at, h.t.clock.t);
});

test("Rio: a pause holds the ready card's clock, the countdown and the lesson", () => {
  const { t, ps, dancerPhone, said } = rioTable();
  t.clock.t += 20_000;
  t.send(ps[0], { t: "pause", on: true });
  t.clock.t += 5 * 60_000;
  t.room.tick();
  t.settle();
  assert.equal(t.view(ps[0]).game!.dance!.at, null, "it doesn't start by itself in a pause");
  t.send(dancerPhone, { t: "dance-go" });
  assert.equal(dancerPhone.toasts.at(-1), "paused");
  t.send(ps[0], { t: "pause", on: false });
  assert.equal(t.view(ps[0]).game!.dance!.auto, said + TIMING.danceReady + 5 * 60_000, "its minute goes on from where it stopped");
  t.send(dancerPhone, { t: "dance-go" });
  const at = t.clock.t + TIMING.danceCount;
  t.clock.t += 2000;
  t.send(ps[0], { t: "pause", on: true });
  t.clock.t += 60_000;
  t.send(ps[0], { t: "pause", on: false });
  assert.equal(t.view(ps[0]).game!.dance!.at, at + 60_000);
  assert.equal(t.game.deadline, at + 60_000 + TIMING.dance + TIMING.vote);
});

test("Rio: a room read back from before the ready step shows the dance that was on as the short one it was", () => {
  const { t, ps, dancer, dancerPhone } = rioTable();
  t.send(dancerPhone, { t: "dance-go" });
  const st = JSON.parse(JSON.stringify(t.room.st));
  // How a dance looked then: only when it started.
  delete st.game.dancePlan;
  st.game.danceAt = t.clock.t - 3000;
  const back = new Room(st, makeEnv(t.clock, 2));
  assert.deepEqual(back.view(ps[0].id).game!.dance, { seat: dancer, at: t.clock.t - 3000, count: 0, ms: 10_600, short: true, auto: null });
});

test("a test room can keep the teams in the order they were made: the first team made throws first", () => {
  const seatOf = (settings: Partial<import("../src/room/protocol").Settings>, seed: number) => {
    const t = new Table(settings, seed);
    const ps = lobby(t, 1, 2);
    t.send(ps[0], { t: "start" });
    return t.view(ps[0]).you.seats[0];
  };
  const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
  assert.deepEqual(seeds.map((n) => seatOf({ inOrder: true }, n)), seeds.map(() => 0));
  // (otherwise the order is drawn)
  assert.ok(seeds.some((n) => seatOf({}, n) !== 0));
});

// 更多规则: the host's starting cash, auctions off, and the money hidden until the end.

test("more rules: the starting cash the host picks; a game to the target moves its target with it", () => {
  for (const [cash, start] of [
    ["low", 1000],
    ["high", 2000],
  ] as const) {
    const t = new Table();
    const ps = lobby(t, 3);
    t.send(ps[1], { t: "settings", cash });
    assert.equal(t.view(ps[0]).settings.cash, "normal", "only the host changes it");
    t.send(ps[0], { t: "settings", cash });
    assert.equal(t.view(ps[2]).settings.cash, cash);
    t.send(ps[0], { t: "start" });
    const s = t.game.s;
    s.ps.forEach((p, i) => assert.equal(p.cash, start + s.cfg.seatBonus[i]));
    assert.deepEqual(s.cfg.end, { kind: "target", amount: E.TARGETS.more + E.POT_TARGET + DROP.target + start - E.START_CASH });
  }
  // A timed game keeps its clock; and a room from before the choice starts with $1,500.
  const t = new Table({ mode: 60 });
  const ps = lobby(t, 2);
  t.send(ps[0], { t: "settings", cash: "high" });
  t.send(ps[0], { t: "start" });
  assert.equal(t.game.s.cfg.end.kind, "rounds");
  assert.equal(t.game.s.ps[0].cash, 2000 + t.game.s.cfg.seatBonus[0]);
  const old = new Table();
  const ops = lobby(old, 2);
  old.send(ops[0], { t: "start" });
  assert.equal(old.game.s.cfg.startCash, E.START_CASH);
  assert.equal(old.view(ops[0]).settings.cash, "normal");
  assert.equal(old.view(ops[0]).settings.auctions, true);
  assert.equal(old.view(ops[0]).settings.hideCash, false);
});

test("more rules: with auctions off, a city its visitor doesn't buy stays with the bank, and the log says so", () => {
  const t = new Table({}, 3);
  const ps = lobby(t, 3);
  for (const p of ps) p.declineBuys = true;
  t.send(ps[0], { t: "settings", auctions: false });
  t.send(ps[0], { t: "start" });
  assert.equal(t.game.s.cfg.auctions, false);
  const passes = () => t.seen.filter((f) => f.t === "game" && f.e.t === "pass");
  t.playUntil(() => passes().length >= 3);
  assert.ok(!t.seen.some((f) => f.t === "game" && f.e.t === "auction"), "no auction");
  for (const f of passes()) {
    const e = (f as { e: E.GameEvent }).e as { at: number };
    assert.equal(t.game.s.deeds[e.at]!.owner, -1, "still the bank's");
  }
  assert.deepEqual(t.refusals, []);
});

test("more rules: hidden money: a phone sees only its own team's cash and worth, the big screen none, all at the end", () => {
  const t = new Table();
  const ps = lobby(t, 3);
  t.send(ps[0], { t: "settings", hideCash: true });
  assert.ok(t.room.join("member-9-xxxxxxxx", "key-9-secret-xxxx", { role: "screen" }));
  t.send(ps[0], { t: "start" });
  const check = () => {
    const s = t.game.s;
    for (const p of ps) {
      const v = t.view(p);
      for (let seat = 0; seat < s.ps.length; seat++) {
        const own = v.you.seats.includes(seat);
        assert.equal(v.game!.s.ps[seat].cash, own ? s.ps[seat].cash : -1);
        assert.equal(v.game!.worth[seat], own ? E.netWorth(s, seat) : -1);
      }
    }
    const tv = t.room.view("member-9-xxxxxxxx");
    assert.ok(tv.game!.s.ps.every((p) => p.cash === -1) && tv.game!.worth.every((w) => w === -1), "the big screen shows none");
    assert.ok(s.ps.every((p) => p.cash >= 0), "the room itself keeps the real money");
  };
  check();
  t.playUntil(() => t.game.s.turns >= 12);
  check();
  t.playUntil(() => t.game.s.over);
  const s = t.game.s;
  const end = t.view(ps[1]).game!;
  assert.deepEqual(
    end.s.ps.map((p) => p.cash),
    s.ps.map((p) => p.cash),
    "at the end everyone sees everything",
  );
  assert.deepEqual(end.worth, s.ps.map((_, i) => E.netWorth(s, i)));
  assert.deepEqual(t.refusals, []);
});

test("a big screen that can't be heard yet: the room knows, from it and nobody else, until somebody taps it or it is opened again", () => {
  const t = new Table();
  const [ann] = lobby(t, 2);
  const tv = "member-9-xxxxxxxx";
  assert.ok(t.room.join(tv, "key-9-secret-xxxx", { role: "screen" }));
  t.room.flush();
  const deaf = () => t.room.view(ann.id).members.find((m) => m.id === tv)?.deaf;
  assert.equal(deaf(), undefined);
  t.room.handle(tv, { t: "ears", on: false });
  assert.equal(deaf(), true);
  assert.equal(t.room.flush().changed, true, "every phone is told");
  t.room.handle(tv, { t: "ears", on: false });
  t.room.handle(ann.id, { t: "ears", on: false });
  assert.equal(t.room.flush().changed, false, "said twice, or by a phone: nothing new");
  assert.equal(t.room.view(ann.id).members.find((m) => m.id === ann.id)?.deaf, undefined);
  t.room.handle(tv, { t: "ears", on: true });
  assert.equal(deaf(), undefined);
  t.room.handle(tv, { t: "ears", on: false });
  assert.ok(t.room.join(tv, "key-9-secret-xxxx", { role: "screen" }));
  assert.equal(deaf(), undefined, "opened again it says so again, or it is heard");
});

test("reactions: a team's player reacts, every page in the room hears it at once, nothing is kept, one per 1.5 s", () => {
  const t = new Table();
  const ps = lobby(t, 2);
  assert.ok(t.room.join("member-9-xxxxxxxx", "key-9-secret-xxxx", { role: "screen" }));
  const watcher = phone(7);
  t.join(watcher, "W");
  t.send(ps[0], { t: "start" });
  t.settle();
  const before = JSON.stringify(t.room.st);
  const heard = () => {
    const out = t.room.flush();
    return { changed: out.changed, to: out.direct.filter(([, m]) => m.t === "react").map(([id, m]) => [id, m]) as [string, ServerMsg][] };
  };
  t.room.handle(ps[0].id, { t: "react", r: "shock" });
  const first = heard();
  assert.equal(first.changed, false, "nothing in the room changes");
  assert.deepEqual(first.to.map(([id]) => id).sort(), [ps[0].id, ps[1].id, watcher.id, "member-9-xxxxxxxx"].sort(), "every page, the big screen too");
  const msg = first.to[0][1] as Extract<ServerMsg, { t: "react" }>;
  assert.equal(msg.r, "shock");
  assert.equal(msg.team, t.room.st.members[ps[0].id].team);
  // Too soon: dropped. A screen, a player with no team, or a reaction that isn't one: dropped.
  t.room.handle(ps[0].id, { t: "react", r: "happy" });
  t.room.handle("member-9-xxxxxxxx", { t: "react", r: "happy" });
  t.room.handle(watcher.id, { t: "react", r: "happy" });
  t.room.handle(ps[1].id, { t: "react", r: "dance" as never });
  assert.equal(heard().to.length, 0);
  t.clock.t += TIMING.reactEvery;
  t.room.handle(ps[0].id, { t: "react", r: "happy" });
  t.room.handle(ps[1].id, { t: "react", r: "smug" });
  const second = heard();
  assert.equal(second.to.length, 8, "two reactions, four pages each");
  assert.ok(second.to.every(([, m]) => m.t === "react" && m.id > msg.id));
  // (the room's lastSeen moves with any message; nothing else)
  const strip = (s: string) => s.replace(/"lastSeen":\d+/g, "");
  assert.equal(strip(JSON.stringify(t.room.st)), strip(before));
});

test("the report card's tallies: every throw, rent, buy, auction, quiz win and trip to Immigration, counted per seat, sent at the end", () => {
  const t = new Table({ mode: 60, testRounds: 6 });
  const ps = lobby(t, 3);
  t.send(ps[0], { t: "start" });
  assert.equal(t.view(ps[0]).game!.tally, null, "not before the end");
  t.playUntil(() => t.game.s.over);
  const tally = t.view(ps[1]).game!.tally!;
  assert.equal(tally.length, 3);
  const events = t.seen.flatMap((f) => (f.t === "game" ? [f.e] : []));
  const count = (pred: (e: E.GameEvent) => boolean) => events.filter(pred).length;
  for (let seat = 0; seat < 3; seat++) {
    const mine = tally[seat];
    assert.equal(mine.throws, count((e) => e.t === "roll" && e.p === seat));
    assert.equal(mine.totals.reduce((a, b) => a + b, 0), mine.throws, "every throw of two dice has its total");
    const rents = events.filter((e): e is Extract<E.GameEvent, { t: "rent" }> => e.t === "rent");
    assert.equal(mine.rentPaid, rents.filter((e) => e.p === seat).reduce((a, e) => a + e.amount, 0));
    assert.equal(mine.rentGot, rents.filter((e) => e.to === seat).reduce((a, e) => a + e.amount, 0));
    assert.equal(mine.bought, count((e) => e.t === "buy" && e.p === seat));
    assert.equal(mine.jail, count((e) => e.t === "jail" && e.p === seat));
    assert.equal(mine.auctionsWon, count((e) => e.t === "auction" && e.winner === seat));
    if (mine.topRent) assert.equal(mine.topRent.amount, Math.max(...rents.filter((e) => e.p === seat).map((e) => e.amount)));
  }
  assert.ok(tally.some((x) => x.throws > 0));
});

// ---------- 世界大动荡 (engine/world.ts; when, in room.ts) ----------

type WorldItem = { at: number; e: Extract<E.GameEvent, { t: "world" }>; pending: string; dbl: number; played: number };

/** Play on until `n` more world events have come, noting for each what the game was doing when it came. */
function untilWorld(t: Table, n = 1, maxSteps = 200_000): WorldItem[] {
  const before = new Set(t.seen.filter((f) => f.t === "game" && f.e.t === "world").map((f) => f.id));
  const got: WorldItem[] = [];
  const look = () => {
    for (const f of t.seen)
      if (f.t === "game" && f.e.t === "world" && f.e.on && !before.has(f.id) && !got.some((x) => x.e === f.e)) {
        const g = t.game;
        got.push({ at: f.at, e: f.e, pending: g.s.pending?.k ?? "none", dbl: g.s.ps[g.s.turn].dbl, played: g.playedAt ?? 0 });
      }
    return got.length >= n || t.game.s.over;
  };
  for (let i = 0; i < maxSteps && !look(); i++) if (!t.phonesAct(look)) t.wait();
  return got;
}

/** The computer plays every team (so nobody's quick phone throws before a world event can come): the phones put down. */
function allComputer(t: Table) {
  for (const id of t.game.seats) {
    const team = t.room.st.teams.find((x) => x.id === id)!;
    if (!team.bot) team.autoplay = true;
  }
  t.phones = [];
}

test("世界大动荡: 20 minutes in and every 20 after, 8 minutes in a 15-minute game and only then, never with the switch off; at the start of a turn once the last throw has played", () => {
  for (const [mode, first, again] of [
    [60, TIMING.worldEvery, true],
    [15, TIMING.worldShort, false],
  ] as const) {
    const t = new Table({ mode }, 3);
    const ps = lobby(t, 1, 2);
    t.send(ps[0], { t: "start" });
    allComputer(t);
    const g = t.game;
    assert.equal(g.worldAt, g.startedAt + first * 0.05, `${mode}: the first's time`);
    const seen: string[] = [];
    for (let k = 0; k < (again ? 2 : 1); k++) {
      // (straight to its time: the computer's games are over long before 20 minutes of the test's clock)
      t.clock.t = Math.max(t.clock.t, g.worldAt!);
      const [w] = untilWorld(t);
      assert.ok(w, `${mode}: it came`);
      assert.equal(w.pending, "roll", "at the start of a turn");
      assert.equal(w.dbl, 0, "not a throw again after doubles");
      assert.ok(w.at >= w.played, "once the last throw has played on the screens");
      assert.equal(g.worldAt, again ? w.at + TIMING.worldEvery * 0.05 : null, `${mode}: the next one's time`);
      seen.push(w.e.id);
    }
    assert.equal(new Set(seen).size, seen.length, "not the same one twice");
  }
  const off = new Table({ mode: 60, world: false }, 4);
  const qs = lobby(off, 1, 2);
  off.send(qs[0], { t: "start" });
  assert.equal(off.view(qs[0]).settings.world, false);
  assert.equal(off.game.worldAt, null);
  off.playUntil(() => off.game.s.over);
  assert.ok(!off.seen.some((f) => f.t === "game" && f.e.t === "world"));
});

test("世界大动荡: its card holds the table (the computer waits), its two rounds end, a pause doesn't count toward the next, a save keeps its time", () => {
  const t = new Table({ mode: "target", worldEvery: 8_000, worldOrder: ["boom", "crash"] }, 6);
  const ps = lobby(t, 1, 2);
  t.send(ps[0], { t: "start" });
  allComputer(t);
  const g = t.game;
  const [w] = untilWorld(t);
  assert.equal(w.e.id, "boom", "the order the test asked for");
  assert.equal(g.worldHold, w.at + TIMING.worldCard * 0.05);
  const until = g.s.world!.until;
  assert.equal(until, g.s.turns + 2 * 3, "two rounds of three teams");
  // Nothing moves while its card is up.
  const firstRoll = () => t.seen.find((f) => f.at >= w.at && f.t === "game" && f.e.t === "roll");
  t.playUntil(() => !!firstRoll());
  assert.ok(firstRoll()!.at >= g.worldHold!, "the computer waited for the card");
  // Two rounds on, at the start of the same seat's turn, it's over.
  t.playUntil(() => g.s.turns >= until || g.s.over);
  assert.ok(!g.s.over, "(this seed's game goes on)");
  assert.equal(g.s.world ?? null, null);
  assert.ok(t.seen.some((f) => f.t === "game" && f.e.t === "world" && f.e.id === "boom" && !f.e.on));
  // A pause: the next one comes that much later.
  {
    assert.ok(g.worldAt != null);
    const due = g.worldAt!;
    t.send(ps[0], { t: "pause", on: true });
    t.clock.t += 50_000;
    t.send(ps[0], { t: "pause", on: false });
    assert.equal(g.worldAt, due + 50_000);
    // A save: the next one as long after the restart as it was due after the save.
    t.room.handle(ps[0].id, { t: "save" });
    const out = t.settle();
    const file = JSON.parse(JSON.stringify(out.save!.file));
    const t2 = new Table({ worldEvery: 8_000 });
    t2.clock.t = t.clock.t + 3_600_000;
    t2.room = Room.fromSave("5678", file, makeEnv(t2.clock, 3));
    assert.equal(t2.game.worldAt, t2.clock.t + (g.worldAt! - t.clock.t));
    assert.equal(t2.game.worldHold, undefined);
  }
});

test("the lobby: a phone's typed name is its team's too, while the team is its own and still called by the old one", () => {
  const t = new Table();
  const [a, b] = [phone(1), phone(2)];
  t.join(a, "玩家1");
  t.join(b, "玩家2");
  t.send(a, { t: "team", op: "create" });
  const team = () => t.room.st.teams[0];
  assert.equal(team().name, "玩家1");
  t.send(a, { t: "name", name: "阿福" });
  assert.equal(team().name, "阿福", "the name typed after the team was made is the team's");
  t.send(a, { t: "team", op: "rename", name: "环游队" });
  t.send(a, { t: "name", name: "小福" });
  assert.equal(team().name, "环游队", "a team with a name of its own keeps it");
  t.send(a, { t: "team", op: "rename", name: "小福" });
  t.send(b, { t: "team", op: "join", team: team().id });
  t.send(a, { t: "name", name: "大福" });
  assert.equal(team().name, "小福", "and so does a team of two");
});

test("the lobby: picking a traveler: a free one, a computer team's (they swap), another player's not, unless the host says so", () => {
  const t = new Table();
  const [a, b] = [phone(1), phone(2)];
  t.join(a, "甲");
  t.join(b, "乙");
  t.send(a, { t: "team", op: "create" });
  t.send(b, { t: "team", op: "create" });
  t.send(a, { t: "bot", op: "add" });
  const looks = () => t.room.st.teams.map((x) => x.color);
  const [ca, cb, cc] = looks();
  assert.equal(new Set([ca, cb, cc]).size, 3, "each its own to begin with");
  const free = [0, 1, 2, 3, 4, 5].find((c) => !looks().includes(c))!;
  t.send(b, { t: "team", op: "look", color: free });
  assert.deepEqual(looks(), [ca, free, cc], "a free one");
  t.send(b, { t: "team", op: "look", color: cc });
  assert.deepEqual(looks(), [ca, cc, free], "the computer's: they swap");
  t.send(b, { t: "team", op: "look", color: ca });
  assert.deepEqual(looks(), [ca, cc, free], "another player's: no");
  assert.equal(b.toasts.at(-1), "lookTaken", "and it's told why");
  t.send(b, { t: "team", op: "look", color: 9 });
  assert.deepEqual(looks(), [ca, cc, free], "no such traveler");
  // the host gives them out
  t.send(a, { t: "team", op: "look", color: ca, team: t.room.st.teams[1].id });
  assert.deepEqual(looks(), [cc, ca, free]);
  // (someone who isn't the host changes no team but their own)
  t.send(b, { t: "team", op: "look", color: cc, team: t.room.st.teams[2].id });
  assert.deepEqual(looks(), [cc, ca, free]);
});

test("the lobby: the host takes away a team nobody is on; never one with people on it, never a guest's doing", () => {
  const t = new Table();
  const [a, b] = [phone(1), phone(2)];
  t.join(a, "甲");
  t.join(b, "乙");
  t.send(a, { t: "team", op: "create" });
  t.send(b, { t: "team", op: "create" });
  const theirs = t.room.st.teams[1].id;
  t.send(a, { t: "team", op: "drop", team: theirs });
  assert.equal(t.room.st.teams.length, 2, "someone is on it");
  const empty = { ...t.room.st.teams[1], id: "empty-team", name: "空队", color: 5 };
  t.room.st.teams.push(empty);
  t.send(b, { t: "team", op: "drop", team: empty.id });
  assert.equal(t.room.st.teams.length, 3, "a guest can't");
  t.send(a, { t: "team", op: "drop", team: empty.id });
  assert.deepEqual(t.room.st.teams.map((x) => x.id).includes(empty.id), false);
});
