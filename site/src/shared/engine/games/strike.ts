import type { StrikeView } from "../../protocol";
import { bestOf, END_MAX, LEAD, lineup, MODES, SIDES, TOGETHER, wonBy, type Deeds, type Outcome, type StrikeMode, type StrikeSide } from "../../strike/rules";
import { LINES } from "../../strike/wire";
import { intIn, num, t, type Api, type GameDef } from "../api";

/**
 * 趁热打铁 · Strike While Hot at a table: a phone each, up to eight at each end. The table itself runs on every phone at once
 * (party/strike); one phone, the hub, hands everybody's hands round, straight from phone to phone where it can. Here is only
 * who stands where, when it starts, whose phone is the hub (and another one as soon as that one goes), and how it ended.
 */
export type StrikeState = {
  phase: "ready" | "play" | "end";
  mode: StrikeMode;
  /** how well the house plays, 0 to 2; does the weather turn; people at each end at least (the house fills up) */
  who: number;
  sky: boolean;
  many: number;
  /** which end somebody is at. At a table of more than sixteen a few have none: they look on this time (`sat`: the match they last did) */
  sides: Record<string, StrikeSide>;
  sat?: Record<string, number>;
  /** matches so far, and the one on now or just over: `men` are the 2n places, gold first, the house (null) in some */
  round: number;
  seed: number;
  n: number;
  men: (string | null)[];
  /** when its clock starts, by the table's */
  at: number;
  /** everybody who hears it, by number: phones and screens, in the order they came (wire.ts) */
  lines: string[];
  /** the phone that hands the hands round, and how many there have been (each message says which it means) */
  hub: string;
  term: number;
  hubAt: number;
  /** phones whose page is out of sight; those that have lost the hub, and when they said so */
  hidden: string[];
  lost: Record<string, number>;
  result: Outcome | null;
  /** matches won tonight: the two ends, and together */
  wins: { gold: number; jade: number; both: number };
};

/** A match nobody has ended by then is over without a winner (the longest are a little over five minutes). */
const LONGEST = 9 * 60_000;
/** The words "light it up" are heard on every phone at the same moment: they have this long to be told. */
const SOON = 700;
/** The iron flowers and the words after the last goal are seen before the stamp. */
const SEEN = 4600;
/** Two phones that say so within this long of each other have both lost the hub; a new hub gets this long to be found. */
const LOST_MS = 6000;
const HUB_REST = 5000;

const at = (s: StrikeState, side: StrikeSide, api: Api) => api.ids().filter((p) => s.sides[p] === side);
/** The emptier end; neither, when there is somebody at every spout there can be. */
function sit(s: StrikeState, pid: string, api: Api) {
  const n = (x: StrikeSide) => at(s, x, api).filter((p) => p !== pid).length;
  const side = n("gold") <= n("jade") ? "gold" : "jade";
  if (n(side) < END_MAX) s.sides[pid] = side;
  else delete s.sides[pid];
}
/**
 * More people than spouts: some look on for a match, and are in the next one. It is for those it has been longest for,
 * the last to come first; so nobody does twice before everybody has once.
 */
function turns(s: StrikeState, api: Api) {
  const ids = api.ids();
  const since = (p: string) => s.sat?.[p] ?? 0;
  const out = [...ids].reverse().sort((a, b) => since(a) - since(b)).slice(0, Math.max(0, ids.length - 2 * END_MAX));
  for (const p of out) delete s.sides[p];
  for (const p of ids) if (!out.includes(p) && !s.sides[p]) sit(s, p, api);
}
function deal(s: StrikeState, api: Api) {
  api.shuffle(api.ids().filter((p) => s.sides[p])).forEach((p, i) => (s.sides[p] = SIDES[i % 2]));
}
/** Nobody at one end while two stand at the other, or more than there is room for: moved over, the last to come first. */
function even(s: StrikeState, api: Api) {
  for (const side of SIDES) {
    const here = at(s, side, api);
    const over = Math.max(here.length - END_MAX, 0);
    for (const p of here.slice(here.length - over)) s.sides[p] = side === "gold" ? "jade" : "gold";
  }
}
/** Spouts at each end: as many as the fuller one has people, or more when the host wants a crowd. */
export function endsOf(s: StrikeState, api: Api): number {
  return Math.min(END_MAX, Math.max(1, s.many, ...SIDES.map((x) => at(s, x, api).length)));
}

/** A line for this phone or screen, once and for all: its number is what the phones call it by. */
function line(s: StrikeState, id: string): boolean {
  if (s.lines.includes(id)) return false;
  if (s.lines.length >= LINES) return false;
  s.lines.push(id);
  return true;
}

/** Those who can be the hub: playing, here, their page in sight, the table heard. The host first: they stand in the middle of it all. */
function able(s: StrikeState, api: Api) {
  const ok = api.ids().filter((p) => api.online(p) && !s.hidden.includes(p) && s.lines.includes(p));
  return [...ok.filter((p) => api.isHost(p)), ...ok.filter((p) => !api.isHost(p))];
}
function crown(s: StrikeState, api: Api, not?: string) {
  const next = able(s, api).find((p) => p !== not) ?? (not === undefined ? api.ids()[0] : undefined);
  if (!next || next === s.hub) return;
  s.hub = next;
  s.term += 1;
  s.hubAt = api.now;
  s.lost = {};
}

function start(s: StrikeState, api: Api) {
  even(s, api);
  for (const p of api.ids()) line(s, p);
  s.n = endsOf(s, api);
  s.men = lineup(at(s, "gold", api), at(s, "jade", api), s.n);
  s.phase = "play";
  s.round += 1;
  for (const p of api.ids()) if (!s.sides[p]) (s.sat ??= {})[p] = s.round;
  s.seed = 1 + api.int(0x7ffffff);
  s.at = api.now + SOON;
  s.result = null;
  s.lost = {};
  if (!able(s, api).includes(s.hub)) crown(s, api);
  api.timer("longest", s.at + LONGEST);
}

function end(s: StrikeState, o: Outcome, api: Api) {
  api.clear("longest");
  s.phase = "end";
  s.result = o;
  const all = s.men.flatMap((p) => (p && api.has(p) ? [p] : []));
  const side = (p: string) => SIDES[s.men.indexOf(p) < s.n ? 0 : 1];
  const won = all.filter((p) => wonBy(o, side(p)));
  const lost = all.filter((p) => !won.includes(p));
  if (TOGETHER[s.mode]) {
    if (won.length) s.wins.both += 1;
  } else if (o.over < 2) s.wins[SIDES[o.over]] += 1;
  if (won.length) api.won(won);
  // (the house can win too: then there is nobody to praise, and those it beat drink)
  if (lost.length) {
    const why =
      s.mode === "nian"
        ? t("趁热打铁：年兽把火都吃光了", "Strike While Hot: the Nian ate the fires")
        : s.mode === "five"
          ? t("趁热打铁：一圈都没拼成", "Strike While Hot: not one ring finished")
          : o.over === 0
            ? t("趁热打铁：青炉输了", "Strike While Hot: Jade lost")
            : t("趁热打铁：金炉输了", "Strike While Hot: Gold lost");
    api.penalty(lost, "sip", why, { delay: SEEN });
  }
}

/** What the hub's phone says of the match, every number checked: it is a game among friends, but a table must not break on it. */
function outcome(s: StrikeState, g: Record<string, unknown>): Outcome | null {
  const over = intIn(g.over, 0, 4);
  const score = Array.isArray(g.score) ? g.score.map((x) => intIn(x, 0, 99)) : [];
  const men = Array.isArray(g.men) ? g.men : [];
  if (over === null || score.length !== 2 || score.some((x) => x === null) || men.length !== 2 * s.n) return null;
  if (TOGETHER[s.mode] ? over < 2 : over > 1) return null;
  const deeds: Deeds[] = men.map((m) => {
    const v = (i: number) => (Array.isArray(m) ? (intIn(m[i], 0, 9999) ?? 0) : 0);
    return { shots: v(0), hot: v(1), hits: v(2), goals: v(3), saves: v(4), lit: v(5) };
  });
  return { over, score: [score[0]!, score[1]!], rounds: intIn(g.rounds, 0, 99) ?? 0, secs: Math.round(num(g.secs, 0, 900) ?? 0), deeds };
}

function rest(s: StrikeState, api: Api) {
  api.clear("longest");
  s.phase = "ready";
  s.men = [];
  s.result = null;
  turns(s, api);
}

export const strikeGame: GameDef<StrikeState> = {
  id: "strike",
  min: 1,
  watcherActs: ["line"],
  init(api) {
    const s: StrikeState = { phase: "ready", mode: "duel", who: 0, sky: false, many: 1, sides: {}, round: 0, seed: 1, n: 1, men: [], at: 0, lines: [], hub: "", term: 0, hubAt: 0, hidden: [], lost: {}, result: null, wins: { gold: 0, jade: 0, both: 0 } };
    turns(s, api);
    deal(s, api);
    for (const p of api.ids()) line(s, p);
    crown(s, api);
    return s;
  },
  act(s, pid, g, api) {
    const host = api.isHost(pid);
    const ready = s.phase === "ready";
    switch (g.x) {
      case "line":
        // (a phone that only watches, and one the table has not met)
        if (!line(s, pid)) api.quiet();
        return;
      case "mode": {
        const mode = MODES.find((m) => m === g.mode);
        if (host && mode && s.phase !== "play") s.mode = mode;
        return;
      }
      case "set": {
        if (!host || s.phase === "play") return;
        const who = intIn(g.who, 0, 2);
        const many = intIn(g.many, 1, END_MAX);
        if (g.who !== undefined && who !== null) s.who = who;
        if (g.many !== undefined && many !== null) s.many = many;
        if (typeof g.sky === "boolean") s.sky = g.sky;
        return;
      }
      case "mix":
        if (host && ready) deal(s, api);
        return;
      case "side": {
        const side = SIDES.find((x) => x === g.side);
        if (ready && side && api.has(pid) && at(s, side, api).length < END_MAX) s.sides[pid] = side;
        return;
      }
      case "go":
        if (host && s.phase !== "play") start(s, api);
        return;
      case "over": {
        // only the hub's word, and only of this match
        if (s.phase !== "play" || pid !== s.hub || g.round !== s.round) return;
        const o = outcome(s, g);
        if (o) end(s, o, api);
        return;
      }
      case "hide": {
        const was = s.hidden.includes(pid);
        if (was === !!g.on) return api.quiet();
        s.hidden = g.on ? [...s.hidden, pid] : s.hidden.filter((p) => p !== pid);
        if (g.on && pid === s.hub) crown(s, api, pid);
        // (nobody else could: now somebody can)
        else if (!g.on && !able(s, api).includes(s.hub)) crown(s, api);
        else api.quiet(true);
        return;
      }
      case "lost": {
        if (s.phase !== "play" || pid === s.hub || g.term !== s.term || !s.men.includes(pid) || api.now - s.hubAt < HUB_REST) return api.quiet();
        s.lost[pid] = api.now;
        const say = Object.keys(s.lost).filter((p) => api.now - s.lost[p] < LOST_MS && s.men.includes(p)).length;
        const others = s.men.filter((p) => p && p !== s.hub && api.online(p) && !s.hidden.includes(p)).length;
        if (say * 2 < others) return api.quiet(true);
        crown(s, api, s.hub);
        return;
      }
      case "again":
        if (!host || s.phase !== "end") return;
        turns(s, api);
        start(s, api);
        return;
      case "stop":
        if (host && !ready) rest(s, api);
        return;
    }
  },
  screen(s, sid, g) {
    return g.x === "line" && line(s, sid);
  },
  timer(s, key, _data, api) {
    if (key === "longest" && s.phase === "play") rest(s, api);
  },
  presence(s, pid, on, api) {
    if (on) {
      s.hidden = s.hidden.filter((p) => p !== pid);
      if (!able(s, api).includes(s.hub)) crown(s, api);
    } else if (pid === s.hub) crown(s, api, pid);
  },
  join(s, pid, api) {
    line(s, pid);
    sit(s, pid, api);
    if (!s.hub) crown(s, api);
    if (s.phase !== "play") return;
    // in the middle of a match: a spout the house plays is theirs, at the end with fewer people if it has one
    const free = (x: StrikeSide) => s.men.findIndex((p, i) => p === null && (i < s.n ? "gold" : "jade") === x);
    const people = (x: StrikeSide) => s.men.filter((p, i) => p && (i < s.n ? "gold" : "jade") === x).length;
    const order: StrikeSide[] = people("gold") <= people("jade") ? ["gold", "jade"] : ["jade", "gold"];
    const side = order.find((x) => free(x) >= 0);
    if (!side) return;
    s.sides[pid] = side;
    s.men[free(side)] = pid;
  },
  leave(s, pid, api) {
    s.hidden = s.hidden.filter((p) => p !== pid);
    delete s.sides[pid];
    delete s.lost[pid];
    if (s.sat) delete s.sat[pid];
    // somebody who was looking on has the place; else the house does (on the last screen it stays who it was)
    const next = api.ids().find((p) => p !== pid && !s.sides[p]);
    if (next && s.phase === "ready") sit(s, next, api);
    if (s.phase === "play") {
      const i = s.men.indexOf(pid);
      if (i >= 0) s.men = s.men.map((p) => (p === pid ? (next ?? null) : p));
      if (i >= 0 && next) s.sides[next] = SIDES[i < s.n ? 0 : 1];
    }
    if (pid === s.hub) crown(s, api, pid);
  },
  reseat: () => true,
  view(s, pid, api): StrikeView {
    return {
      id: "strike",
      phase: s.phase,
      mode: s.mode,
      who: s.who,
      sky: s.sky,
      many: s.many,
      sides: s.sides,
      n: s.phase === "ready" ? endsOf(s, api) : s.n,
      match: s.phase === "ready" ? null : { round: s.round, seed: s.seed, at: s.at, lead: LEAD, men: s.men },
      line: s.lines.indexOf(pid),
      // (a screen's own id is nobody's business: it is "a screen")
      lines: s.lines.map((x) => (api.ids().includes(x) ? x : "")),
      hub: s.hub,
      term: s.term,
      result: s.result && { ...s.result, best: bestOf(s.mode, s.result.deeds) },
      wins: s.wins,
    };
  },
};
