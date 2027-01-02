// 邀请好友 in the middle of a one-phone game: that very game goes on in a room of friends. This is what its page
// sends (`carryOf`), and how the server takes it up (`readCarry`).
//
// A room's door is open to everyone, so nothing is taken as it comes. Each thing is read on its own, has to be
// something a game can have, and goes into a state put together here; and what has been read has to be a game
// that can be played on (the computer tries, on a copy, through the turn that's on and the one after). So what
// comes in can neither break the room nor leave it waiting for ever. The dice to come are the room's own.
import * as E from "../engine";
import { DROP } from "./drop";
import { DICE, MAX_TEAMS, TIMING, type Carry, type DiceId, type Tally } from "./protocol";
import type { RoomState } from "./room";
import { TRIVIA_BY_ID } from "./trivia";

/** The game on this phone, for a room to go on with, `id`'s team being whoever's that opens it. Null if none is on. */
export function carryOf(st: RoomState, id: string, now: number): Carry | null {
  const g = st.game;
  if (!g || g.s.over) return null;
  const { s } = g;
  // (a game that stands still, paused or held by a forfeit, has its clocks where they stood then)
  const stood = (g.paused || g.forfeit) && g.pausedAt ? g.pausedAt : now;
  const till = (at: number | null | undefined) => (at == null ? null : Math.max(0, Math.round(at - stood)));
  const mine = g.seats.indexOf(st.members[id]?.team ?? "");
  return {
    teams: g.seats.map((x) => {
      const t = st.teams.find((y) => y.id === x);
      return { name: t?.name ?? "", bot: t?.bot ?? null, color: t?.color ?? 0, ...(t?.dice ? { dice: t.dice } : {}) };
    }),
    me: mine >= 0 && !s.ps[mine].out ? mine : null,
    s: {
      ps: s.ps.map(({ name: _name, ...p }) => p),
      deeds: s.deeds,
      turn: s.turn,
      dir: s.dir,
      decks: s.decks,
      fx: s.fx,
      news: s.news ?? null,
      newsSeen: s.newsSeen ?? [],
      world: s.world ?? null,
      worldSeen: s.worldSeen ?? [],
      struck: s.struck ?? [],
      pot: s.pot ?? 0,
      turns: s.turns,
      pending: s.pending,
      stack: s.stack,
      dice: s.dice,
      landings: s.stats.landings,
      rents: s.stats.rentByOwner,
    },
    left: till(g.endsAt),
    timeUp: g.timeUp,
    since: Math.max(0, stood - g.startedAt),
    worldIn: till(g.worldAt),
    worlds: g.worldCount ?? 0,
    dropIn: g.dropTurn == null ? null : Math.max(0, g.dropTurn - s.turns),
    asked: g.triviaAsked,
    tally: g.tally ?? null,
  };
}

/** A game a page sent, read: ready for a room to go on with (its teams get their ids there). */
export interface Carried extends Omit<Carry, "s"> {
  s: E.GameState;
}

/**
 * A page's game, or null if it isn't one. `mode` and `config` are the room's (its rules came along, and are read
 * by setup.ts); `seed`: the dice from here on.
 */
export function readCarry(raw: unknown, mode: E.Mode, config: (teams: number) => E.GameConfig, seed: number): Carried | null {
  try {
    const c = read(raw, mode, config, seed);
    return playsOn(c.s) ? c : null;
  } catch {
    // (something in it that no game has; or a game the rules themselves trip over)
    return null;
  }
}

// ---------- reading, a thing at a time: it's what it should be, or none of it counts ----------

const no = (): never => {
  throw new Error("not a game");
};
const rec = (x: unknown) => (x !== null && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : no());
const int = (x: unknown, from: number, to: number): number => (typeof x === "number" && Number.isInteger(x) && x >= from && x <= to ? x : no());
const yes = (x: unknown): boolean => (typeof x === "boolean" ? x : no());
const oneOf = <T>(x: unknown, all: readonly T[]): T => (all.includes(x as T) ? (x as T) : no());
const list = <T>(x: unknown, least: number, most: number, one: (y: unknown, i: number) => T): T[] =>
  Array.isArray(x) && x.length >= least && x.length <= most ? x.map(one) : no();
/** So long at most (ms): a phone's own clock may have been put back meanwhile. */
const time = (x: unknown, most: number) => Math.min(most, int(x, 0, Number.MAX_SAFE_INTEGER));
/** Nothing in it twice. */
const once = <T>(xs: T[]): T[] => (new Set(xs).size === xs.length ? xs : no());
/** What a game can go on without: left out when it isn't right. */
const orElse = <T>(one: () => T, without: T): T => {
  try {
    return one();
  } catch {
    return without;
  }
};

const MONEY = 1_000_000;
const POT_MOST = 20_000;
const STYLES = Object.keys(E.STYLES) as E.StyleId[];
const CITIES = E.CITIES.map((c) => c.id);
const NEWS = E.NEWS.map((n) => n.id);
const DECKS = { journey: E.JOURNEY_CARDS, postcard: E.POSTCARDS };
/** The cards a team keeps in hand. */
const KEPT = [...E.JOURNEY_CARDS, ...E.POSTCARDS].filter((c) => c.keep).map((c) => c.id);
const zeros = () => E.BOARD.map(() => 0);

/** A space with a city on it; one that can be bought. */
const town = (x: unknown) => ((at) => (E.CITY_AT[at] ? at : no()))(int(x, 0, E.BOARD_SIZE - 1));
const place = (x: unknown) => ((at) => (E.OWNABLE[at] ? at : no()))(int(x, 0, E.BOARD_SIZE - 1));

function read(raw: unknown, mode: E.Mode, config: (teams: number) => E.GameConfig, seed: number): Carried {
  const c = rec(raw);
  const teams = list(c.teams, 2, MAX_TEAMS, (x) => {
    const t = rec(x);
    return { name: typeof t.name === "string" ? t.name : "", bot: t.bot === null ? null : oneOf(t.bot, STYLES), color: int(t.color, 0, MAX_TEAMS - 1), ...(DICE.includes(t.dice as DiceId) ? { dice: t.dice as DiceId } : {}) };
  });
  once(teams.map((t) => t.color));
  const n = teams.length;
  const cfg = config(n);
  const g = rec(c.s);
  const turns = int(g.turns, 0, cfg.maxTurns - 1);
  const ps = list(g.ps, n, n, (x): E.Player => {
    const p = rec(x);
    return {
      name: "",
      cash: int(p.cash, 0, MONEY),
      pos: int(p.pos, 0, E.BOARD_SIZE - 1),
      out: yes(p.out),
      jail: yes(p.jail),
      dbl: int(p.dbl, 0, 2),
      keep: once(list(p.keep, 0, KEPT.length, (y) => oneOf(y, KEPT))),
      stamps: once(list(p.stamps, 0, CITIES.length, (y) => oneOf(y, CITIES))),
      bonus: yes(p.bonus),
      policy: yes(p.policy),
      permits: int(p.permits, 0, 2),
      jetlag: yes(p.jetlag),
      turns: int(p.turns, 0, turns),
      ...(p.city === undefined ? {} : { city: town(p.city) }),
    };
  });
  const seat = (x: unknown) => int(x, 0, n - 1);
  const alive = (x: unknown) => ((p) => (ps[p].out ? no() : p))(seat(x));
  const payee = (x: unknown) => (x === -1 ? -1 : alive(x));
  if (ps.filter((p) => !p.out).length < 2) no();
  const held = new Set(once(ps.flatMap((p) => p.keep)));

  const deeds = list(g.deeds, E.BOARD_SIZE, E.BOARD_SIZE, (x, at): E.Deed | null => {
    if (!E.OWNABLE[at]) return x === null ? null : no();
    const d = rec(x);
    const owner = d.owner === -1 ? -1 : alive(d.owner);
    const houses = int(d.houses, 0, E.CITY_AT[at] ? 5 : 0);
    const mort = yes(d.mort);
    return (houses || mort) && (owner < 0 || (houses && mort)) ? no() : { owner, houses, mort };
  });
  const deck = (k: "journey" | "postcard") =>
    once(list(rec(g.decks)[k], 0, DECKS[k].length, (x) => ((i) => (held.has(DECKS[k][i].id) ? no() : i))(int(x, 0, DECKS[k].length - 1))));
  const decks = { journey: deck("journey"), postcard: deck("postcard") };

  const f = rec(g.fx);
  const fx: E.Effects = {
    ban: f.ban === null ? null : ((b, lo) => ({ lo, hi: lo + 1, by: alive(b.by) }))(rec(f.ban), oneOf(rec(f.ban).lo, [1, 3, 5])),
    typhoon: f.typhoon === null ? null : alive(f.typhoon),
    sales: f.sales === null ? null : alive(f.sales),
    salesUsed: int(f.salesUsed, 0, 2),
    permits: int(f.permits, 0, 2),
    policies: int(f.policies, 0, 2),
  };
  // (two car permits and two policies in the whole game: what the teams don't have, the bank has)
  if (fx.permits + ps.reduce((a, p) => a + p.permits, 0) !== 2 || fx.policies + ps.filter((p) => p.policy).length !== 2) no();

  // What lasts two rounds: told, or come, in one of the turns before this.
  const until = (x: unknown) => int(x, 0, turns + 2 * MAX_TEAMS);
  const news = !cfg.news || g.news == null ? null : ((x) => ({ id: oneOf(x.id, NEWS), until: until(x.until) }))(rec(g.news));
  const world =
    g.world == null
      ? null
      : ((x) => {
          const id = oneOf(x.id, E.WORLD_IDS);
          return { id, at: id === "meteor" || id === "terror" ? town(x.at) : null, until: until(x.until) };
        })(rec(g.world));

  const turn = seat(g.turn);
  const state: E.GameState = {
    cfg,
    seed: seed | 0,
    ps,
    deeds,
    turn,
    dir: oneOf(g.dir, [1, -1]),
    decks,
    fx,
    news,
    newsSeen: orElse(() => once(list(g.newsSeen, 0, NEWS.length, (x) => oneOf(x, NEWS))), []),
    world,
    worldSeen: orElse(() => once(list(g.worldSeen, 0, E.WORLD_IDS.length, (x) => oneOf(x, E.WORLD_IDS))), []),
    struck: [...new Set(orElse(() => list(g.struck, 0, 60, town), []))],
    // (not more in it than the teams could ever have paid)
    ...(cfg.pot ? { pot: orElse(() => int(g.pot, 0, POT_MOST), 0) } : {}),
    turns,
    pending: null,
    stack: [],
    dice: list(g.dice, 2, 2, (x) => int(x, 0, 6)),
    over: false,
    winner: null,
    reason: "",
    stats: {
      landings: orElse(() => list(g.landings, E.BOARD_SIZE, E.BOARD_SIZE, (x) => int(x, 0, MONEY)), zeros()),
      rentByOwner: orElse(() => list(g.rents, n, n, (x) => int(x, 0, MONEY)), ps.map(() => 0)),
      rentBySpace: zeros(),
      boughtAt: zeros(),
      auctions: 0,
      auctionTotal: 0,
      trades: 0,
      builds: 0,
      ruleUses: {},
      bankrupt: ps.flatMap((p, i) => (p.out ? [i] : [])),
    },
    log: null,
    forced: [],
    events: [],
  };

  const votes = <T>(x: unknown, one: (y: unknown, by: number) => T): E.Votes<T> => {
    const out: E.Votes<T> = {};
    for (const [k, y] of Object.entries(rec(x))) {
      const by = alive(Number(k));
      out[by] = one(y, by);
    }
    return out;
  };
  /** Somebody else's city, where `visitor` has just come: who has it. */
  const hostAt = (at: number, visitor: number) => ((o) => (o < 0 || o === visitor ? no() : o))(deeds[at]!.owner);
  const forSale = (x: unknown) => ((at) => (deeds[at]!.owner < 0 ? at : no()))(place(x));
  const { newyork, lasvegas, shanghai, venice, seoul } = E.CITY_SPACE;

  /** What the game is waiting for. */
  const decision = (x: unknown): E.Pending => {
    const p = rec(x);
    const k = p.k as E.PendingKind;
    switch (k) {
      // (a throw, and the end of a turn, are the team's on turn)
      case "roll":
        return { k, who: alive(turn), jail: ps[turn].jail };
      case "end":
        return { k, who: alive(turn) };
      case "permit":
        return { k, who: ps[alive(p.who)].permits ? seat(p.who) : no(), steps: int(p.steps, 0, 12), again: yes(p.again) };
      case "buy":
        return { k, who: alive(p.who), at: forSale(p.at), price: int(p.price, 0, E.priceOf(state, place(p.at))) };
      case "auction":
        // (called out, not written down: it begins again in the room)
        return { k, at: forSale(p.at), bids: {} };
      case "debt":
        return { k, who: alive(p.who), amount: int(p.amount, 1, MONEY), to: p.to === p.who ? no() : payee(p.to) };
      case "card-route":
      case "card-player":
      case "tango":
      case "ban":
      case "dance":
      case "mumbai":
      case "jump":
      case "reverse":
      case "sales":
        return { k, who: alive(p.who) };
      case "card-house":
        return { k, who: alive(p.who), card: oneOf(p.card, ["typhoon", "cash", "review"]) };
      case "koi":
        return { k, who: ps[alive(p.who)].keep.includes("koi") ? seat(p.who) : no(), rent: int(p.rent, 1, MONEY), to: p.to === p.who ? no() : payee(p.to) };
      case "water":
        return { k, votes: votes(p.votes, yes) };
      case "tango-reply":
        return { k, who: p.who === p.from ? no() : alive(p.who), from: alive(p.from) };
      case "scores": {
        const dancer = alive(p.dancer);
        return { k, dancer, votes: votes(p.votes, (y, by) => (by === dancer ? no() : int(y, 1, 10))) };
      }
      case "peek":
        // (the top cards of that very pile)
        return { k, who: alive(p.who), cards: decks.journey.slice(-3).reverse() };
      case "bet":
        return { k, who: alive(p.who), at: lasvegas };
      case "freeze":
        return { k, who: hostAt(newyork, alive(p.who)) >= 0 ? seat(p.who) : no(), at: newyork, votes: votes(p.votes, yes) };
      case "quiz":
        return { k, who: hostAt(shanghai, alive(p.visitor)), visitor: seat(p.visitor), at: shanghai };
      case "barrier":
        return { k, who: hostAt(venice, alive(p.visitor)), visitor: seat(p.visitor), at: venice };
      case "splash":
        return { k, who: alive(p.who), votes: votes(p.votes, (y, by) => (y === by ? no() : alive(y))) };
      case "coe":
        return { k, who: fx.permits ? alive(p.who) : no(), bids: votes(p.bids, (y, by) => int(y, 0, ps[by].cash)) };
      case "policy":
        return { k, who: alive(p.who), to: p.to === p.who ? no() : payee(p.to) };
      case "silence":
        return { k, who: alive(p.who), at: seoul };
      case "bags": {
        // (twelve cases, as they're always packed, whatever lies where; and not three alike open already)
        const bags = list(p.bags, E.BAGS, E.BAGS, (y) => int(y, 0, E.BAG_KINDS.length - 1));
        const open = once(list(p.open, 0, E.BAGS - 1, (y) => int(y, 0, E.BAGS - 1)));
        if (!cfg.bags || p.from === p.who || E.BAG_KINDS.some((b, i) => bags.filter((y) => y === i).length !== b.n) || E.bagsOut(bags, open).some((x) => x >= E.BAG_MATCH)) no();
        return { k, who: alive(p.who), from: alive(p.from), bags, open };
      }
      default:
        return no();
    }
  };
  /** What's still to be done in this turn after that. */
  const toDo = (x: unknown): E.StackItem => {
    const i = rec(x);
    switch (i.t) {
      case "check":
        return { t: i.t };
      case "land":
        return { t: i.t, p: seat(i.p), noTango: i.noTango === true };
      case "rule":
        return { t: i.t, p: seat(i.p), at: town(i.at), noTango: i.noTango === true };
      case "prop":
        return {
          t: i.t,
          p: seat(i.p),
          at: place(i.at),
          double: i.double === true,
          base: i.base === true,
          toBank: i.toBank === true,
          ...(i.mult == null ? {} : { mult: oneOf(i.mult, [0.5, 1, 2]) }),
        };
      case "after":
        return { t: i.t, p: seat(i.p), at: town(i.at) };
      case "endMove":
        return { t: i.t, p: seat(i.p), again: yes(i.again) };
      case "pay":
        return { t: i.t, p: seat(i.p), amount: int(i.amount, 0, MONEY), to: i.to === -1 ? -1 : seat(i.to) };
      case "card":
        return { t: i.t, p: seat(i.p), deck: oneOf(i.deck, ["journey", "postcard"] as const) };
      case "bags":
        return { t: i.t, p: seat(i.p) };
      default:
        return no();
    }
  };
  state.pending = decision(g.pending);
  state.stack = list(g.stack, 0, 40, toDo);

  const me = c.me === null ? null : ((p) => (teams[p].bot ? no() : p))(alive(c.me));
  return {
    teams,
    me,
    s: state,
    left: mode === "target" ? null : time(c.left, mode * 60_000),
    timeUp: mode !== "target" && c.timeUp === true,
    since: orElse(() => time(c.since, 30 * 24 * 3600_000), 0),
    worldIn: c.worldIn === null ? null : orElse(() => time(c.worldIn, TIMING.worldEvery), null),
    worlds: orElse(() => int(c.worlds, 0, 1000), 0),
    dropIn: c.dropIn === null ? null : orElse(() => int(c.dropIn, 0, 1000), DROP.first),
    asked: orElse(() => [...new Set(list(c.asked, 0, 2000, (x) => x as string))].filter((x) => TRIVIA_BY_ID.has(x)), []),
    tally: orElse(() => list(c.tally, n, n, tallyOf), null),
  };
}

function tallyOf(x: unknown): Tally {
  const t = rec(x);
  const n = (y: unknown) => int(y, 0, MONEY);
  const top = t.topRent == null ? null : rec(t.topRent);
  return {
    throws: n(t.throws),
    pips: n(t.pips),
    doubles: n(t.doubles),
    totals: list(t.totals, 11, 11, n),
    rentPaid: n(t.rentPaid),
    rentGot: n(t.rentGot),
    topRent: top && { amount: n(top.amount), at: place(top.at) },
    bought: n(t.bought),
    auctionsWon: n(t.auctionsWon),
    quizWins: n(t.quizWins),
    caught: t.caught === undefined ? 0 : n(t.caught),
    jail: n(t.jail),
  };
}

/** Whether the game goes on from here: the computer plays it, on a copy, through this turn and the next. */
function playsOn(s: E.GameState): boolean {
  const g = JSON.parse(JSON.stringify(s)) as E.GameState;
  g.events = null;
  const brains = g.ps.map((_, i) => E.newBrain(E.STYLES.balanced, i + 1));
  for (let left = 600; left > 0; left--) {
    if (g.over || g.turns >= s.turns + 2) return true;
    const pd = g.pending;
    const seat = E.whoMustAct(g)[0];
    if (!pd || seat === undefined) return false;
    const a = E.decide(g, seat, brains);
    if (!E.act(g, seat, a) && !E.act(g, seat, E.fallbackAction(g, seat, pd.k))) return false;
  }
  return false;
}
