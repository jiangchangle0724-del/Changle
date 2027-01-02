import type { PassphraseView } from "../../protocol";
import type { Extra } from "../../../data/passphrase";
import { allow, ANY, CALL_MS, call, cover, covers, dealWords, extrasOf, flip, foul, GLASS_MS, medals, modeOf, newTable, other, PICK_MS, split, stop, TEAMS, timeUp, troubleWith, waiting, type Knocks, type Owner, type Table, type Team, type Three, type WordLang } from "../../passphrase/rules";
import { t, type Api, type GameDef } from "../api";

/**
 * 接头暗号 · Passphrase at a table, every phone its own. The rules are shared/passphrase/rules.ts, the same as on one
 * phone; here is who may do what, the voting, and what each phone is told. Who is behind which word leaves the
 * server for the two captains only (`view().key`), until the game is over: not to the others' phones, not to
 * someone watching, not to the big screen. What it sounds like the screens make of the view themselves
 * (party/passphrase/useShow.ts): no `fx` from here but the dealing of teams and the sand-glass.
 */

/**
 * From the vote that decides it to the blind going up: three knocks and somebody coming to the window. Long enough to see
 * which one it is, and to take a slip of the thumb back.
 */
export const FLIP_MS = 1400;
/** The last window is seen, then the end, then the stamp (useShow.ts has how long each of them takes). */
export const SEEN_MS = 6000;
/** as many words as the last three tables had */
const REMEMBER = 75;
const STOP = ANY;

type S = {
  teams: Record<string, Team>;
  callers: Record<Team, string | null>;
  /** three people, two captains: the one who guesses for both */
  shared: string | null;
  /** `van`: a table from before there were packs */
  how: { lang: WordLang; packs?: Extra[]; night?: boolean; van?: boolean; timer: boolean; three: Three };
  /** somebody has said which language the words are in */
  said?: true;
  table: Table | null;
  /** who points at which card (-1: that'll do) */
  votes: Record<string, number>;
  flipping: { i: number; at: number } | null;
  last: { i: number; what: Owner; at: number } | null;
  endsAt: number;
  /** when something happened last (missing: a game from before anybody could turn the glass over) */
  since?: number;
  /** who has turned it over, for whoever is up now */
  turned?: string;
  recent: string[];
  /** who knocked where (for the medals at the end) */
  knocks?: Record<string, Knocks>;
};

const packsOf = (s: S): Extra[] => s.how.packs ?? (s.how.van ? ["van"] : []);

const playing = (s: S) => !!s.table && s.table.phase !== "end";
const members = (s: S, team: Team, api: Api) => api.ids().filter((p) => s.teams[p] === team || p === s.shared);
const pickers = (s: S, team: Team, api: Api) => members(s, team, api).filter((p) => p !== s.callers[team]);
/** Whose voice counts: the team's people who are here. (All of them away: then all of them, and the table waits.) */
const voters = (s: S, api: Api) => {
  const all = s.table ? pickers(s, s.table.team, api) : [];
  const here = all.filter((p) => api.online(p));
  return here.length ? here : all;
};
const needed = (n: number) => Math.floor(n / 2) + 1;
/** Who rules on a team's clue: the other captain, or anyone of theirs while that phone is away. */
const mayRule = (s: S, pid: string, api: Api) => {
  const judge = s.callers[other(s.table!.team)];
  if (judge && api.online(judge)) return pid === judge;
  return pid !== s.shared && s.teams[pid] === other(s.table!.team);
};
const mode = (s: S, api: Api) => (s.table && playing(s) ? (s.table.coop ? "coop" : s.shared ? "duel" : "teams") : modeOf(api.ids().length, s.how.three));

/** Two teams that can play, each with a captain and somebody to guess; or one; or two captains and the one between them. */
function settle(s: S, api: Api) {
  const ids = api.ids();
  const how = mode(s, api);
  for (const p of Object.keys(s.teams)) if (!ids.includes(p)) delete s.teams[p];
  if (how !== "duel") s.shared = null;
  else if (!s.shared || !ids.includes(s.shared)) s.shared = playing(s) ? null : ids[ids.length - 1];
  for (const p of ids) {
    if (how === "coop") s.teams[p] = "red";
    else if (p === s.shared) s.teams[p] ??= "red";
    else {
      const count = (team: Team) => ids.filter((x) => x !== p && x !== s.shared && s.teams[x] === team).length;
      if (how === "duel" && !playing(s) && count(s.teams[p] ?? "red") > 0) s.teams[p] = "blue";
      s.teams[p] ??= count("blue") < count("red") ? "blue" : "red";
    }
  }
  if (how === "teams")
    for (const team of TEAMS)
      while (members(s, team, api).length < 2 && members(s, other(team), api).length > 2) {
        // (never the other captain, who has seen the key)
        const from = pickers(s, other(team), api);
        s.teams[from[from.length - 1]] = team;
      }
  for (const team of TEAMS) {
    const mine = members(s, team, api).filter((p) => p !== s.shared);
    if (!s.callers[team] || !mine.includes(s.callers[team]!)) s.callers[team] = mine[0] ?? null;
  }
}

/** Is there still a game to go on with? */
const enough = (s: S, api: Api) => (s.table!.coop ? (["red"] as Team[]) : TEAMS).every((team) => s.callers[team] && pickers(s, team, api).length >= 1);

/** How long whoever is up has with the sand-glass on. */
const longest = (s: S) => (s.table!.phase === "call" ? CALL_MS : PICK_MS);
/**
 * With it off, whoever has to wait may turn one over, once: from when nothing has happened for so long that nobody has less
 * time than with it on. (null: one is running, or there is nobody to wait for.)
 */
const glassAt = (s: S) => (playing(s) && !s.endsAt && s.since !== undefined ? s.since + longest(s) - GLASS_MS : null);
/** Is it this one everybody waits for? */
const upNow = (s: S, pid: string, api: Api) => {
  const { phase, team } = s.table!;
  return phase === "pick" ? pickers(s, team, api).includes(pid) : phase === "rule" ? mayRule(s, pid, api) : pid === s.callers[team];
};
/** The captain everybody waits for (null: it isn't a captain's turn to think). */
const thinking = (s: S) => (playing(s) && (s.table!.phase === "call" || s.table!.phase === "cover") ? s.callers[s.table!.team] : null);

function clock(s: S, api: Api) {
  api.clear("clock");
  s.endsAt = 0;
  delete s.turned;
  if (!s.table || !s.how.timer || s.table.phase === "end") return;
  s.endsAt = api.now + longest(s);
  api.timer("clock", s.endsAt);
}

/** Another captain has to think now, in the same turn: everybody's patience begins again, and a glass turned over for the one before is put back. */
function another(s: S, api: Api) {
  s.since = api.now;
  if (s.turned) clock(s, api);
}

function unflip(s: S, api: Api) {
  s.flipping = null;
  api.clear("flip");
}

/** After anything that may have moved the table on: whose turn, the clock, or the end. */
function onward(s: S, was: { phase: Table["phase"]; team: Team; turns: number }, api: Api) {
  const b = s.table!;
  s.since = api.now;
  if (b.phase === "end") {
    s.votes = {};
    unflip(s, api);
    clock(s, api);
    const red = members(s, "red", api);
    const killed = b.why === "killer";
    if (b.coop) {
      if (b.winner === "red") api.won(red);
      else api.penalty(red, "sip", killed ? t("撞上了刺客，全桌一起", "The assassin. All of you") : t("对方的特工先到齐了", "The other side got there first"), { delay: SEEN_MS });
      return;
    }
    const lost = other(b.winner!);
    // (the one who guessed for both has neither won nor lost)
    const side = (team: Team) => members(s, team, api).filter((p) => p !== s.shared);
    api.won(side(b.winner!));
    api.penalty(side(lost), killed ? "two" : "sip", killed ? t("撞上了刺客", "Walked into the assassin") : t("对方的特工先到齐了", "The other side found all its agents first"), { delay: SEEN_MS });
    return;
  }
  if (b.phase !== was.phase || b.team !== was.team || b.turns.length !== was.turns) {
    s.votes = {};
    unflip(s, api);
    clock(s, api);
  }
}

/** Whoever is thinking has thought enough. (A captain who covers nothing: chance does it.) */
function hurry(s: S, api: Api) {
  const b = s.table!;
  const was = mark(b);
  const up = [...b.up];
  if (!timeUp(b, () => api.rand())) return;
  const i = b.up.findIndex((x, k) => x && !up[k]);
  if (i >= 0) s.last = { i, what: b.key[i], at: api.now };
  onward(s, was, api);
}

const mark = (b: Table) => ({ phase: b.phase, team: b.team, turns: b.turns.length });

/** Do more than half point at the same one? Then it is about to turn over (or they've had enough). */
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
  if (chosen === s.flipping?.i) return;
  unflip(s, api);
  if (chosen === undefined) return;
  s.flipping = { i: chosen, at: api.now + FLIP_MS };
  api.timer("flip", s.flipping.at);
}

function deal(s: S, api: Api) {
  const night = !!s.how.night;
  const words = dealWords({ lang: s.how.lang, extras: packsOf(s), night, recent: s.recent, rand: () => api.rand() });
  s.recent = [...s.recent.filter((w) => !words.includes(w)), ...words].slice(-REMEMBER);
  s.table = newTable({ words, lang: s.how.lang, coop: modeOf(api.ids().length, s.how.three) === "coop", night, rand: () => api.rand() });
  s.knocks = {};
  s.votes = {};
  s.last = null;
  s.since = api.now;
  unflip(s, api);
  clock(s, api);
}

const mixed = (s: S, api: Api) => {
  const order = api.shuffle(api.ids());
  if (mode(s, api) === "duel") s.shared = order.pop()!;
  const two = split(order);
  for (const team of TEAMS) for (const p of two[team]) s.teams[p] = team;
  for (const team of TEAMS) s.callers[team] = two[team][0] ?? null;
};

export const passphrase: GameDef<S> = {
  id: "passphrase",
  min: 2,
  init(api) {
    const s: S = { teams: {}, callers: { red: null, blue: null }, shared: null, how: { lang: "zh", packs: [], night: false, timer: false, three: "together" }, table: null, votes: {}, flipping: null, last: null, endsAt: 0, recent: [] };
    if (api.ids().length >= 4) mixed(s, api);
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
        if (g.lang === "zh" || g.lang === "en" || g.lang === "mix") {
          s.how.lang = g.lang;
          s.said = true;
        }
        if (Array.isArray(g.packs)) s.how.packs = extrasOf(g.packs);
        // (a phone from before there were packs)
        else if (typeof g.van === "boolean") s.how.packs = [...packsOf(s).filter((p) => p !== "van"), ...(g.van ? (["van"] as const) : [])];
        // (adults only: the host's phone asks for it, and never offers it in family mode)
        if (typeof g.night === "boolean") s.how.night = g.night;
        if (g.three === "together" || g.three === "duel") {
          s.how.three = g.three;
          settle(s, api);
        }
        if (typeof g.timer === "boolean") s.how.timer = g.timer;
        return;
      }
      case "team": {
        // yourself; the host moves anyone
        const who = typeof g.pid === "string" && host ? g.pid : pid;
        const to = g.team;
        if (live || !api.has(who) || mode(s, api) !== "teams" || (to !== "red" && to !== "blue") || s.teams[who] === to) return;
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
        if (who === s.shared) {
          // three people: the one between the teams changes places with this team's captain
          if (live) return;
          s.shared = s.callers[at];
        }
        if (live && (!host || (s.callers[at] && api.online(s.callers[at]!)))) return;
        const before = thinking(s);
        s.callers[at] = who;
        delete s.votes[who];
        if (before !== thinking(s)) another(s, api);
        count(s, api);
        return;
      }
      case "mix": {
        if (!host || live || mode(s, api) === "coop") return;
        mixed(s, api);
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
        // somebody else is captain this time
        settle(s, api);
        if (s.shared) {
          const was = s.shared;
          s.shared = s.callers.red!;
          s.teams[was] = "blue";
          s.teams[s.callers.blue!] = "red";
          s.callers = { red: s.callers.blue, blue: was };
        } else for (const x of TEAMS) {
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
        const trouble = troubleWith(word, b);
        if (trouble?.sure) return;
        const was = mark(b);
        const aim = Array.isArray(g.aim) ? g.aim.slice(0, b.words.length).map(Number) : [];
        if (call(b, word, Number(g.n), trouble, aim)) {
          onward(s, was, api);
        }
        return;
      }
      case "vote": {
        if (!live || !b || b.phase !== "pick" || (team !== b.team && pid !== s.shared) || pid === s.callers[b.team] || !api.has(pid)) return;
        const i = Number(g.i);
        if (i === STOP ? !b.turns[b.turns.length - 1].hits.length : !Number.isInteger(i) || i < 0 || i >= b.words.length || b.up[i]) return;
        if (s.votes[pid] === i) delete s.votes[pid];
        else s.votes[pid] = i;
        count(s, api);
        return;
      }
      case "allow":
      case "foul": {
        // the other captain's to say
        if (!live || !b || b.coop || !mayRule(s, pid, api)) return;
        const was = mark(b);
        if (g.x === "allow" ? !allow(b) : !foul(b)) return;
        onward(s, was, api);
        return;
      }
      case "cover": {
        // a captain puts a card down: one of their own after a foul, one of the enemy's with one team only
        if (!live || !b || !covers(b) || pid !== s.callers[b.team]) return;
        const was = mark(b);
        const i = Number(g.i);
        if (!cover(b, i)) return;
        s.last = { i, what: b.key[i], at: api.now };
        onward(s, was, api);
        return;
      }
      case "glass": {
        // somebody has waited long enough (the tap names what for: a moment late it would be the next one's)
        const from = live ? glassAt(s) : null;
        if (!b || from === null || api.now < from || g.step !== b.step || !api.has(pid) || upNow(s, pid, api)) return;
        s.turned = pid;
        s.endsAt = api.now + GLASS_MS;
        api.timer("clock", s.endsAt);
        return;
      }
      case "skip": {
        // (the tap names the table it was made on: a double tap skips one turn)
        if (!host || !live || !b || g.step !== b.step) return;
        hurry(s, api);
        return;
      }
    }
  },

  timer(s, key, _data, api) {
    const b = s.table;
    if (!b || b.phase === "end") return;
    const was = mark(b);
    if (key === "clock") {
      // (they made up their minds in time: somebody is knocking at this very moment)
      if (s.flipping) return api.timer("clock", s.flipping.at + 60);
      api.fx("timeup");
      hurry(s, api);
      return;
    }
    if (key === "flip" && s.flipping) {
      const { i } = s.flipping;
      s.flipping = null;
      const team = b.team;
      const what = flip(b, i);
      if (!what) return;
      for (const p of Object.keys(s.votes))
        if (s.votes[p] === i) {
          const k = ((s.knocks ??= {})[p] ??= { hit: 0, miss: 0 });
          if (what === team) k.hit++;
          else k.miss++;
          if (what === "killer") k.killer = true;
        }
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
    const before = thinking(s);
    delete s.teams[pid];
    delete s.votes[pid];
    for (const team of TEAMS) if (s.callers[team] === pid) s.callers[team] = null;
    settle(s, api);
    if (!playing(s)) return;
    if (before !== thinking(s)) another(s, api);
    if (enough(s, api)) return count(s, api);
    // too few to go on: back to the teams
    s.table = null;
    s.last = null;
    s.votes = {};
    unflip(s, api);
    clock(s, api);
    settle(s, api);
  },

  presence(s, _pid, _on, api) {
    if (playing(s)) count(s, api);
  },

  view(s, pid, api): PassphraseView {
    const b = s.table;
    const over = b?.phase === "end";
    // (the only place where who is behind a word goes out)
    const caller = !!b && api.has(pid) && TEAMS.some((team) => s.callers[team] === pid && s.teams[pid] === team);
    return {
      id: "passphrase",
      phase: b?.phase ?? "setup",
      lang: b?.lang ?? s.how.lang,
      packs: packsOf(s),
      van: packsOf(s).includes("van"),
      night: b ? !!b.night : !!s.how.night,
      timer: s.how.timer,
      three: s.how.three,
      ...(!b && !s.said && { fresh: true as const }),
      coop: b ? b.coop : mode(s, api) === "coop",
      shared: s.shared,
      gift: b?.gift ?? false,
      teams: { ...s.teams },
      callers: { ...s.callers },
      words: b?.words ?? [],
      shown: b ? b.key.map((k, i) => (over || b.up[i] ? k : null)) : [],
      up: b?.up ?? [],
      key: b && caller ? b.key : null,
      first: b?.first ?? "red",
      team: b?.team ?? "red",
      left: b?.left ?? 0,
      waiting: b ? { red: waiting(b, "red"), blue: waiting(b, "blue") } : { red: 0, blue: 0 },
      // (what a captain had in mind stays here until it can't help anybody)
      turns: over ? b.turns : (b?.turns ?? []).map(({ aim: _, ...c }) => c),
      winner: b?.winner ?? null,
      why: b?.why ?? null,
      ...(b && over && { medals: medals({ turns: b.turns, callers: s.callers, knocks: s.knocks ?? {} }) }),
      votes: { ...s.votes },
      need: b?.phase === "pick" ? needed(voters(s, api).length) : 0,
      flipping: s.flipping,
      last: s.last,
      endsAt: s.endsAt,
      ...(glassAt(s) !== null && { glassAt: glassAt(s)! }),
      ...(s.turned && { turned: s.turned }),
      step: b?.step ?? 0,
    };
  },
};
