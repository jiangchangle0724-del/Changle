import type { SaynextView } from "../../protocol";
import { awards, burn, deal, KINDS, KINDS_OF, light, newTable, next, object, other, pass, rule, SIDES, winner, type Kind, type Lang, type Side, type Table } from "../../saynext/rules";
import { byPenalty, t, type Api, type GameDef } from "../api";

/**
 * 接得上 · Say Next at a table: the same fuse and the same cards as on one phone (shared/saynext/rules.ts), and
 * everybody's own phone to slap. Whoever is named answers alone; an answer somebody doubts is put to the table.
 */
type S = {
  lang: Lang;
  /** somebody has said which */
  said?: true;
  kind: Kind | "mix";
  sound: boolean;
  teams: Record<Side, string[]>;
  table: Table | null;
  /** 算 or 不算, by whoever has said, and until when */
  votes: Record<string, boolean>;
  voteEnd: number;
  nextAt: number;
  seen: string[];
};
/** the card is read before it burns */
const READ_MS = 4000;
const VOTE_MS = 15_000;
const NEXT_MS = 14_000;
/** a slap in the last moment is still on its way here */
const GRACE_MS = 250;
const SEEN_MS = 2600;

const sideOf = (s: S, pid: string): Side | null => SIDES.find((x) => s.teams[x].includes(pid)) ?? null;
function split(s: S, api: Api) {
  s.teams = { left: [], right: [] };
  api.shuffle(api.ids()).forEach((p, i) => s.teams[SIDES[i % 2]].push(p));
}
function sit(s: S, pid: string, side?: Side) {
  for (const x of SIDES) s.teams[x] = s.teams[x].filter((p) => p !== pid);
  s.teams[side ?? (s.teams.left.length <= s.teams.right.length ? "left" : "right")].push(pid);
}
function still(api: Api) {
  for (const k of ["burn", "vote", "next"]) api.clear(k);
}
/** The clock that goes with where the table is now. */
function wind(s: S, api: Api) {
  still(api);
  s.nextAt = 0;
  s.voteEnd = 0;
  const x = s.table!;
  if (x.phase === "burn") api.timer("burn", x.until + GRACE_MS);
  else if (x.phase === "vote") {
    s.votes = {};
    s.voteEnd = api.now + VOTE_MS;
    api.timer("vote", s.voteEnd);
  } else if (x.phase === "boom") {
    s.nextAt = api.now + NEXT_MS;
    api.timer("next", s.nextAt);
  }
}
function fire(s: S, api: Api) {
  s.table = light(s.table!, api.now + READ_MS);
  wind(s, api);
}
function start(s: S, api: Api, first: Side) {
  const cards = deal(s.lang, s.kind, (n) => api.int(n), s.seen);
  s.seen = [...s.seen, ...cards.map((c) => `${c.kind}:${c.i}`)].slice(-60);
  s.table = newTable(cards, first, s.sound);
  fire(s, api);
}
function settle(s: S, api: Api) {
  const v = Object.values(s.votes);
  const no = v.filter((x) => !x).length;
  // (it takes more noes than yeses: a tie is a yes)
  s.table = rule(s.table!, no <= v.length - no, api.now + 700);
  wind(s, api);
}
function finish(s: S, api: Api, w: Side) {
  still(api);
  const here = (side: Side) => s.teams[side].filter((p) => api.has(p));
  api.fx("win", here(w)[0]);
  if (here(w).length) api.won(here(w));
  if (here(other(w)).length) api.penalty(here(other(w)), "sip", byPenalty(api, t("接得上：没接上，一人一口", "Say Next: nothing came to mind, a sip each"), t("接得上：没接上，全队受罚", "Say Next: nothing came to mind, the whole team pays")), { delay: SEEN_MS });
}

export const saynextGame: GameDef<S> = {
  id: "saynext",
  min: 2,
  init(api) {
    const s: S = { lang: "zh", kind: "mix", sound: true, teams: { left: [], right: [] }, table: null, votes: {}, voteEnd: 0, nextAt: 0, seen: [] };
    split(s, api);
    return s;
  },
  act(s, pid, g, api) {
    const host = api.isHost(pid);
    const side = sideOf(s, pid);
    const x = s.table;
    switch (g.x) {
      case "set":
        if (!host || x) return;
        if (g.lang === "zh" || g.lang === "en") {
          s.lang = g.lang;
          s.said = true;
          if (s.kind !== "mix" && !KINDS_OF[s.lang].includes(s.kind)) s.kind = "mix";
        }
        if (g.kind === "mix" || (KINDS.includes(g.kind as Kind) && KINDS_OF[s.lang].includes(g.kind as Kind))) s.kind = g.kind as Kind | "mix";
        if (typeof g.sound === "boolean") s.sound = g.sound;
        return;
      case "mix":
        if (host && !x) split(s, api);
        return;
      case "side":
        if (!x && api.has(pid) && SIDES.includes(g.side as Side)) sit(s, pid, g.side as Side);
        return;
      case "go":
        if (!host || x || api.ids().length < 2) return;
        if (SIDES.some((k) => !s.teams[k].length)) split(s, api);
        start(s, api, SIDES[api.int(2)]);
        return;
      case "pass": {
        if (!x || !side || (x.called && x.called !== pid)) return;
        const to = typeof g.to === "string" && s.teams[other(side)].includes(g.to) ? g.to : null;
        // (a slap in the grace after the fuse counts as the last moment before it)
        const b = pass(x, side, Math.min(api.now, x.until - 1), to, pid);
        // (g.n: how many passes that phone had seen: a second slap of the same turn is nothing)
        if (b === x || g.n !== x.n) return;
        s.table = b;
        wind(s, api);
        return;
      }
      case "no": {
        if (!x || !side || g.n !== x.n) return;
        const b = object(x, side, Math.min(api.now, x.until - 1));
        if (b === x) return;
        s.table = b;
        wind(s, api);
        s.votes[pid] = false;
        return;
      }
      case "vote":
        if (x?.phase !== "vote" || !api.has(pid) || typeof g.counts !== "boolean") return;
        s.votes[pid] = g.counts;
        if (api.ids().every((p) => p in s.votes || !api.online(p))) settle(s, api);
        return;
      case "next":
        if (!host || x?.phase !== "boom") return;
        s.table = next(x);
        fire(s, api);
        return;
      case "again":
        if (!host || x?.phase !== "end") return;
        start(s, api, other(winner(x)!));
        return;
      case "stop":
        if (!host || !x) return;
        still(api);
        s.table = null;
        return;
    }
  },
  timer(s, key, _data, api) {
    const x = s.table;
    if (!x) return;
    if (key === "burn" && x.phase === "burn") {
      s.table = burn(x, Math.max(api.now, x.until));
      api.fx("out", x.called ?? undefined);
      wind(s, api);
      const w = winner(s.table);
      if (w) finish(s, api, w);
    } else if (key === "vote" && x.phase === "vote") settle(s, api);
    else if (key === "next" && x.phase === "boom") {
      s.table = next(x);
      fire(s, api);
    }
  },
  join(s, pid) {
    sit(s, pid);
  },
  // whoever was named has lost their signal: anybody in the team may answer
  presence(s, pid, on) {
    if (!on && s.table?.called === pid) s.table = { ...s.table, called: null };
  },
  leave(s, pid, api) {
    for (const k of SIDES) s.teams[k] = s.teams[k].filter((p) => p !== pid);
    if (!s.table) return;
    if (s.table.called === pid) s.table = { ...s.table, called: null };
    // a team with nobody in it: back to the start, with new ones
    if (SIDES.some((k) => !s.teams[k].length)) {
      still(api);
      s.table = null;
      split(s, api);
    }
  },
  view(s): SaynextView {
    const x = s.table;
    return { id: "saynext", lang: s.lang, ...(!x && !s.said && { fresh: true as const }), kind: s.kind, sound: s.sound, teams: s.teams, table: x, votes: Object.keys(s.votes).length, voted: x?.phase === "vote" ? s.votes : {}, voteEnd: s.voteEnd, nextAt: s.nextAt, winner: x?.phase === "end" ? winner(x) : null, awards: x?.phase === "end" ? awards(x) : null };
  },
};
