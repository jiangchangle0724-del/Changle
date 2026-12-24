import { ORDER_WORDS, type Pack } from "../../../data/orderup";
import type { OrderUpView } from "../../protocol";
import { CALL_MS, PICK_MS, call, dealWords, foul, lift, newTable, other, split, stop, TEAMS, timeUp, troubleWith, waiting, type Owner, type Table, type Team } from "../../orderup/rules";
import { t, type Api, type GameDef } from "../api";

/**
 * 暗号上菜 · Order Up at a table, every phone its own. The rules are shared/orderup/rules.ts, the same as on one
 * phone; here is who may do what, the voting, and what each phone is told. Whose dish is under which lid leaves
 * the server for the two callers only (`view().key`), until the game is over: not to the others' phones, not to
 * someone watching, not to the big screen.
 */

/** From the vote that decides it to the lid coming off: long enough to see it, and to take a slip of the thumb back. */
export const LIFT_MS = 1100;
/** The last lid is seen, then the stamp. */
const SEEN_MS = 3400;
/** Below this many people everybody plays together. */
export const TEAMS_FROM = 4;
/** as many words as the last three tables had */
const REMEMBER = 75;
const STOP = -1;

type S = {
  teams: Record<string, Team>;
  callers: Record<Team, string | null>;
  how: { lang: "zh" | "en"; pack: Pack; timer: boolean };
  table: Table | null;
  /** who points at which lid (-1: that'll do) */
  votes: Record<string, number>;
  lifting: { i: number; at: number } | null;
  last: { i: number; what: Owner; at: number } | null;
  endsAt: number;
  recent: string[];
  /** who called last time: the next game somebody else does */
  games: number;
};

const playing = (s: S) => !!s.table && s.table.phase !== "end";
const members = (s: S, team: Team, api: Api) => api.ids().filter((p) => s.teams[p] === team);
const pickers = (s: S, team: Team, api: Api) => members(s, team, api).filter((p) => p !== s.callers[team]);
/** Whose voice counts: the team's people who are here. (All of them away: then all of them, and the table waits.) */
const voters = (s: S, api: Api) => {
  const all = s.table ? pickers(s, s.table.team, api) : [];
  const here = all.filter((p) => api.online(p));
  return here.length ? here : all;
};
const needed = (n: number) => Math.floor(n / 2) + 1;

/** Two teams that can play, each with somebody to call and somebody to pick; or, two or three people, one. */
function settle(s: S, api: Api) {
  const ids = api.ids();
  const coop = s.table && playing(s) ? s.table.coop : ids.length < TEAMS_FROM;
  for (const p of Object.keys(s.teams)) if (!ids.includes(p)) delete s.teams[p];
  for (const p of ids) {
    if (coop) s.teams[p] = "red";
    else s.teams[p] ??= members(s, "clear", api).length < members(s, "red", api).length ? "clear" : "red";
  }
  if (!coop)
    for (const team of TEAMS)
      while (members(s, team, api).length < 2 && members(s, other(team), api).length > 2) {
        // (never the other caller, who has seen what is under the lids)
        const from = pickers(s, other(team), api);
        s.teams[from[from.length - 1]] = team;
      }
  for (const team of TEAMS) {
    const mine = members(s, team, api);
    if (!s.callers[team] || !mine.includes(s.callers[team]!)) s.callers[team] = mine[0] ?? null;
  }
}

/** Is there still a game to go on with? */
const enough = (s: S, api: Api) => (s.table!.coop ? (["red"] as Team[]) : TEAMS).every((team) => members(s, team, api).length >= 2);

function clock(s: S, api: Api) {
  api.clear("clock");
  s.endsAt = 0;
  if (!s.table || !s.how.timer || s.table.phase === "end") return;
  s.endsAt = api.now + (s.table.phase === "call" ? CALL_MS : PICK_MS);
  api.timer("clock", s.endsAt);
}

function unlift(s: S, api: Api) {
  s.lifting = null;
  api.clear("lift");
}

/** After anything that may have moved the table on: whose turn, the clock, or the end. */
function onward(s: S, was: { phase: Table["phase"]; team: Team; turns: number }, api: Api) {
  const b = s.table!;
  if (b.phase === "end") {
    s.votes = {};
    unlift(s, api);
    clock(s, api);
    const red = members(s, "red", api);
    if (b.coop) {
      if (b.winner) api.won(red);
      else api.penalty(red, "sip", b.why === "chili" ? t("掀到魔鬼椒，全桌一起", "The devil pepper. All of you") : t("九个回合用完，菜没上齐", "Nine rounds gone, dishes still waiting"), { delay: SEEN_MS });
      api.fx(b.winner ? "win" : "out");
      return;
    }
    const lost = other(b.winner!);
    api.won(members(s, b.winner!, api));
    api.fx("win");
    api.penalty(members(s, lost, api), b.why === "chili" ? "two" : "sip", b.why === "chili" ? t("掀到了魔鬼椒", "Lifted the devil pepper") : t("对面的菜先上齐", "The other side was served first"), { delay: SEEN_MS });
    return;
  }
  if (b.phase !== was.phase || b.team !== was.team || b.turns.length !== was.turns) {
    s.votes = {};
    unlift(s, api);
    clock(s, api);
  }
}

const mark = (b: Table) => ({ phase: b.phase, team: b.team, turns: b.turns.length });

/** Do more than half point at the same one? Then its lid is on its way up (or they've had enough). */
function count(s: S, api: Api) {
  const b = s.table;
  if (!b || b.phase !== "pick") return;
  const who = voters(s, api);
  const need = needed(who.length);
  const tally = new Map<number, number>();
  for (const p of who) if (s.votes[p] !== undefined) tally.set(s.votes[p], (tally.get(s.votes[p]) ?? 0) + 1);
  const chosen = [...tally].find(([, n]) => n >= need)?.[0];
  if (chosen === STOP) {
    const was = mark(b);
    if (stop(b)) onward(s, was, api);
    return;
  }
  if (chosen === s.lifting?.i) return;
  unlift(s, api);
  if (chosen === undefined) return;
  s.lifting = { i: chosen, at: api.now + LIFT_MS };
  api.timer("lift", s.lifting.at);
}

function deal(s: S, api: Api) {
  const coop = api.ids().length < TEAMS_FROM;
  const list = ORDER_WORDS[s.how.lang][s.how.pack];
  const words = dealWords(list, s.recent, s.how.lang, () => api.rand());
  // (the little pack would run out: only the last table's are kept back)
  s.recent = [...s.recent.filter((w) => !words.includes(w)), ...words].slice(-Math.min(REMEMBER, list.length - 30));
  s.table = newTable({ words, lang: s.how.lang, coop, first: s.games % 2 ? other(s.table?.first ?? "red") : undefined, rand: () => api.rand() });
  s.games++;
  s.votes = {};
  s.last = null;
  unlift(s, api);
  clock(s, api);
  api.fx("start");
}

export const orderup: GameDef<S> = {
  id: "orderup",
  min: 2,
  init(api) {
    const s: S = { teams: {}, callers: { red: null, clear: null }, how: { lang: "zh", pack: "all", timer: false }, table: null, votes: {}, lifting: null, last: null, endsAt: 0, recent: [], games: 0 };
    const ids = api.ids();
    if (ids.length >= TEAMS_FROM) {
      const two = split(api.shuffle(ids));
      for (const team of TEAMS) for (const p of two[team]) s.teams[p] = team;
      for (const team of TEAMS) s.callers[team] = two[team][0];
    }
    settle(s, api);
    return s;
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    const b = s.table;
    const team = s.teams[pid] as Team | undefined;
    const live = playing(s);
    switch (g.x) {
      /* ---- before a game (and between two) */
      case "how": {
        if (!host || live) return;
        if (g.lang === "zh" || g.lang === "en") s.how.lang = g.lang;
        if (g.pack === "all" || g.pack === "van") s.how.pack = g.pack;
        if (typeof g.timer === "boolean") s.how.timer = g.timer;
        return;
      }
      case "team": {
        // yourself; the host moves anyone
        const who = typeof g.pid === "string" && host ? g.pid : pid;
        const to = g.team;
        if (live || !api.has(who) || api.ids().length < TEAMS_FROM || (to !== "red" && to !== "clear") || s.teams[who] === to) return;
        const from = s.teams[who];
        s.teams[who] = to;
        if (s.callers[from] === who) s.callers[from] = null;
        settle(s, api);
        return;
      }
      case "caller": {
        // whoever wants to; the host picks anyone. In the middle of a game the host may, when a caller's phone is gone
        const who = typeof g.pid === "string" && host ? g.pid : pid;
        if (!api.has(who)) return;
        const at = s.teams[who];
        if (live && (!host || (s.callers[at] && api.online(s.callers[at]!)))) return;
        s.callers[at] = who;
        delete s.votes[who];
        count(s, api);
        return;
      }
      case "mix": {
        if (!host || live || api.ids().length < TEAMS_FROM) return;
        const two = split(api.shuffle(api.ids()));
        for (const x of TEAMS) for (const p of two[x]) s.teams[p] = x;
        for (const x of TEAMS) s.callers[x] = two[x][0];
        api.fx("shuffle");
        return;
      }
      case "deal": {
        if (!host || live) return;
        settle(s, api);
        deal(s, api);
        return;
      }
      case "again": {
        if (!host || live || !b) return;
        // somebody else calls this time
        for (const x of TEAMS) {
          const mine = members(s, x, api);
          if (mine.length) s.callers[x] = mine[(mine.indexOf(s.callers[x] ?? "") + 1) % mine.length];
        }
        settle(s, api);
        deal(s, api);
        return;
      }
      case "teams": {
        // back to choosing teams
        if (!host || live) return;
        s.table = null;
        s.last = null;
        settle(s, api);
        return;
      }

      /* ---- the game */
      case "call": {
        if (!live || !b || pid !== s.callers[b.team]) return;
        const word = typeof g.word === "string" ? g.word : "";
        if (troubleWith(word, b)) return;
        const was = mark(b);
        if (call(b, word, Number(g.n))) {
          onward(s, was, api);
          api.fx("called");
        }
        return;
      }
      case "vote": {
        if (!live || !b || b.phase !== "pick" || team !== b.team || pid === s.callers[b.team] || !api.has(pid)) return;
        const i = Number(g.i);
        if (i === STOP ? !b.turns[b.turns.length - 1].hits.length : !Number.isInteger(i) || i < 0 || i >= b.words.length || b.up[i]) return;
        if (s.votes[pid] === i) delete s.votes[pid];
        else s.votes[pid] = i;
        count(s, api);
        return;
      }
      case "foul": {
        // the other side's to call
        if (!live || !b || b.phase !== "pick" || b.coop || team !== other(b.team) || !api.has(pid)) return;
        const was = mark(b);
        const i = foul(b, () => api.rand());
        if (i === null) return;
        s.last = { i, what: b.key[i], at: api.now };
        onward(s, was, api);
        api.fx("wrong");
        return;
      }
      case "skip": {
        // (the tap names the table it was made on: a double tap skips one turn)
        if (!host || !live || !b || g.step !== b.step) return;
        const was = mark(b);
        if (timeUp(b)) onward(s, was, api);
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    const b = s.table;
    if (!b || b.phase === "end") return;
    const was = mark(b);
    if (key === "clock") {
      if (timeUp(b)) {
        api.fx("timeup");
        onward(s, was, api);
      }
      return;
    }
    if (key === "lift" && s.lifting) {
      const { i } = s.lifting;
      s.lifting = null;
      const what = lift(b, i);
      if (!what) return;
      s.votes = {};
      s.last = { i, what, at: api.now };
      onward(s, was, api);
    }
  },

  join(s, _pid, api) {
    settle(s, api);
    count(s, api);
  },

  leave(s, pid, api) {
    delete s.teams[pid];
    delete s.votes[pid];
    for (const team of TEAMS) if (s.callers[team] === pid) s.callers[team] = null;
    settle(s, api);
    if (!playing(s)) return;
    if (enough(s, api)) return count(s, api);
    // too few to go on: back to the teams
    s.table = null;
    s.last = null;
    s.votes = {};
    unlift(s, api);
    clock(s, api);
    settle(s, api);
  },

  presence(s, _pid, _on, api) {
    if (playing(s)) count(s, api);
  },

  view(s, pid, api): OrderUpView {
    const b = s.table;
    const over = b?.phase === "end";
    // (the only place where whose dish is under a lid goes out)
    const caller = !!b && api.has(pid) && TEAMS.some((team) => s.callers[team] === pid && s.teams[pid] === team);
    return {
      id: "orderup",
      phase: b?.phase ?? "setup",
      ...s.how,
      ...(b && { lang: b.lang }),
      coop: b ? b.coop : api.ids().length < TEAMS_FROM,
      teams: { ...s.teams },
      callers: { ...s.callers },
      words: b?.words ?? [],
      shown: b ? b.key.map((k, i) => (over || b.up[i] ? k : null)) : [],
      up: b?.up ?? [],
      key: b && caller ? b.key : null,
      first: b?.first ?? "red",
      team: b?.team ?? "red",
      left: b?.left ?? 0,
      waiting: b ? { red: waiting(b, "red"), clear: waiting(b, "clear") } : { red: 0, clear: 0 },
      turns: b?.turns ?? [],
      winner: b?.winner ?? null,
      why: b?.why ?? null,
      votes: { ...s.votes },
      need: b?.phase === "pick" ? needed(voters(s, api).length) : 0,
      lifting: s.lifting,
      last: s.last,
      endsAt: s.endsAt,
      step: b?.step ?? 0,
    };
  },
};
