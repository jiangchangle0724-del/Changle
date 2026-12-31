import { CARDS, PACKS } from "../../../data/straightface";
import { awards, cardOf, cleanOwn, createGame, DEFAULT_OPTIONS, foolCounts, GameError, MAX_PLAYERS, MIN_PLAYERS, nextJudge, OWN_LIMITS, OWN_PREFIX, privateView, publicView, reduce, removePlayer, type Deps } from "../../straightface/engine";
import { careers } from "../../straightface/night";
import { GAVEL_MS, runningTime } from "../../straightface/show";
import type { CrowdView, GameEvent, GameState, Level, NetSetup, OwnDraft, PublicView, StraightFaceView } from "../../straightface/types";
import { seasonOf } from "../../season";
import { intIn, t, type Api, type GameDef } from "../api";

/**
 * 一本正经 · In All Seriousness online: every phone its own. The rules are the one-phone game's pure
 * engine (src/shared/straightface) in its online mode: everyone reads their part at once, everyone
 * bets at once. This file only says who may send what, keeps the host's choices before the deal,
 * hands the room the penalties, and builds each phone's view: its own part (`privateView`) and what
 * the table may see (`publicView`), never anyone else's.
 *
 * The server knows ids, not names: the engine's players are named by their ids and each screen words
 * the reveal itself (`roundLines`), with the names the table shows.
 */
type S = {
  setup: NetSetup;
  /** the game, from the deal on */
  g: GameState | null;
  /** when the current step began (a phase, a speaker): the phones' soft clocks count from it */
  stepAt: number;
  /** this round's master bluffer has picked: whom (once per round) */
  picked: { round: number; target: string } | null;
  /** cards the table has played before (every phone hands in its own): the deal takes others first */
  seen: string[];
  /** 自己出题: each player's word, written before the deal; only its writer's phone ever sees it */
  own: Record<string, OwnDraft>;
  /** the audience's bets this round (keyed by the round's number and word), and their tally over the game */
  crowd?: { round: string; bets: Record<string, string>; right: Record<string, number> };
};

/** Which round the audience's bets are for: its number and its word (a round dealt again after someone left gets a new word). */
const roundKey = (g: GameState) => (g.current ? `${g.current.index}:${g.current.cardId}` : "");
/** The phases the audience may bet in: from the first explanation until the verdict. */
const CROWD_OPEN: GameState["phase"][] = ["explain", "bets", "accuse"];

const deps: Deps = { cards: CARDS };

/** Penalty notes: what happened, never the penalty itself (a table with its own penalty reads them too). */
const NOTE = {
  fooled: t("一本正经：裁判看走眼", "In All Seriousness: the judge was fooled"),
  caught: t("一本正经：瞎编被抓包", "In All Seriousness: tagged and caught bluffing"),
  master: t("一本正经：骗过裁判的人挑了你", "In All Seriousness: whoever fooled the judge picked you"),
};
/** The fooled and the caught take theirs once the books have all opened, on every phone and the big screen. */
const afterShow = (r: { speakOrder: string[]; accusedId: string | null; honestId: string }) => GAVEL_MS + runningTime(r.speakOrder, r.accusedId ?? r.honestId, r.honestId) + 200;
/** The lengths a host may choose: everyone judges once, or this many rounds. */
const ROUNDS = [0, 3, 5];
/** Nobody chose: at a big table everyone judging is most of an hour, so it is five rounds. */
const roundsFor = (chosen: number | null | undefined, people: number) => chosen ?? (people > 6 ? 5 : 0);

const LEVELS: Level[] = [1, 2, 3];
const CARD_IDS = new Set(CARDS.map((c) => c.id));
/** How many played cards a table remembers (the phones each send their most recent 300). */
const SEEN_MAX = 900;

/** Cards added to what the table has seen, the newest kept. */
function remember(seen: string[], ids: unknown[]): string[] {
  const add = ids.filter((x): x is string => typeof x === "string" && CARD_IDS.has(x));
  const keep = seen.filter((x) => !add.includes(x));
  return [...keep, ...new Set(add)].slice(-SEEN_MAX);
}

/** One event through the rules; false when they refuse it (a late tap, a double tap, out of turn). */
function step(s: S, ev: GameEvent, api: Api): boolean {
  if (!s.g) return false;
  try {
    const before = s.g;
    s.g = reduce(before, ev, deps);
    if (s.g.phase !== before.phase || s.g.current?.speakerIdx !== before.current?.speakerIdx || s.g.current?.index !== before.current?.index) s.stepAt = api.now;
    if (s.g.phase === "finished" && before.phase !== "finished") {
      const scores = s.g.scores;
      const hi = Math.max(0, ...Object.values(scores));
      if (hi) api.won(Object.keys(scores).filter((pid) => scores[pid] === hi));
    }
    return true;
  } catch (e) {
    if (e instanceof GameError) return false;
    throw e;
  }
}

/** The round's master bluffer while they still have someone to pick. */
function masterOf(s: S): string | null {
  const g = s.g;
  const r = g?.current;
  if (!g || !r || g.phase !== "reveal" || !r.result) return null;
  const m = r.result.penalties.find((p) => p.why === "master")?.playerId ?? null;
  if (!m || !g.players.some((p) => p.id === m)) return null;
  return s.picked?.round === r.index ? null : m;
}

/** The reveal as the table sees it, minus the server's wording (ids, and drinking lines). */
function tableView(g: GameState): PublicView {
  const v = publicView(g, deps);
  return v.reveal ? { ...v, reveal: { ...v.reveal, result: { ...v.reveal.result, preLines: [], lines: [], penalties: [] } } } : v;
}

/** The audience as one phone sees it: the count, its own bet; whom the others backed only from the verdict. */
function crowdView(s: S, g: GameState, pid: string): CrowdView {
  const live = s.crowd?.round === roundKey(g) ? s.crowd.bets : {};
  const inGame = g.players.some((p) => p.id === pid);
  const revealed = g.phase === "reveal" || g.phase === "between" || g.phase === "finished";
  return {
    count: Object.keys(live).length,
    mine: inGame ? null : (live[pid] ?? null),
    canBet: !inGame && CROWD_OPEN.includes(g.phase) && !live[pid],
    bets: revealed ? live : null,
    right: s.crowd?.right ?? {},
  };
}

export const straightface: GameDef<S> = {
  id: "straightface",
  min: MIN_PLAYERS,

  init(api) {
    return { setup: { packs: null, level: 2, seeds: true, bets: true, own: false, rounds: null }, g: null, stepAt: api.now, picked: null, seen: [], own: {} };
  },

  act(s, pid, a, api) {
    const host = api.isHost(pid);
    const g = s.g;
    const r = g?.current ?? null;
    const judge = r?.judgeId ?? null;
    const playing = !!g && g.players.some((p) => p.id === pid);
    const refuse = () => api.quiet();
    switch (a.x) {
      case "config": {
        // the host's choices: everything before the deal, the next rounds' difficulty at any time
        if (!host) return refuse();
        const level = intIn(a.level, 1, 3) as Level | null;
        if (level !== null && LEVELS.includes(level)) s.setup.level = level;
        if (g) return;
        if (ROUNDS.includes(a.rounds as number)) s.setup.rounds = a.rounds as number;
        if (Array.isArray(a.packs)) {
          const packs = [...new Set(a.packs.map(String))].filter((p) => (PACKS as readonly string[]).includes(p));
          if (packs.length) s.setup.packs = packs;
        }
        if (typeof a.seeds === "boolean") s.setup.seeds = a.seeds;
        if (typeof a.bets === "boolean") s.setup.bets = a.bets;
        if (typeof a.own === "boolean") s.setup.own = a.own;
        return;
      }
      case "write": {
        // 自己出题: a player at the table writes (or rewrites, or takes back) their word before the deal
        if (g || !s.setup.own || !api.ids().includes(pid)) return refuse();
        const term = cleanOwn(a.term, OWN_LIMITS.term);
        const definition = cleanOwn(a.definition, OWN_LIMITS.definition);
        if (!term) {
          s.own ??= {};
          delete s.own[pid];
          return;
        }
        if (!definition) return refuse();
        s.own = { ...(s.own ?? {}), [pid]: { term, definition, fact: cleanOwn(a.fact, OWN_LIMITS.fact) } };
        return;
      }
      case "seen": {
        // a phone hands in the cards it has played; nobody else hears of it until the deal
        if (g || !Array.isArray(a.ids)) return refuse();
        s.seen = remember(s.seen ?? [], a.ids.slice(0, 400));
        return refuse();
      }
      case "deal": {
        // the first nine to sit down play; anyone after them is the audience
        const ids = api.ids().slice(0, MAX_PLAYERS);
        if (!host || g || ids.length < MIN_PLAYERS) return refuse();
        const packs = s.setup.packs ?? [];
        const all = PACKS.every((p) => packs.includes(p));
        const game = createGame(
          ids.map((id, seat) => ({ id, name: id, seat })),
          { ...DEFAULT_OPTIONS, mode: "online", bluffSeeds: s.setup.seeds, sideBets: s.setup.bets, penalties: true, maxRounds: roundsFor(s.setup.rounds, ids.length), packs: all ? [] : packs, season: seasonOf(api.now) },
          api.int(0x7fffffff) + 1,
        );
        // 自己出题: the words of the players sitting at the deal
        const own = s.setup.own ? ids.filter((id) => s.own?.[id]).map((id) => ({ id: OWN_PREFIX + id, authorId: id, ...s.own[id] })) : [];
        try {
          // cards this table has played before come last (the engine falls back to them when a pack runs dry)
          s.g = reduce({ ...game, usedCardIds: [...(s.seen ?? [])], ownCards: own }, { type: "START_ROUND", level: s.setup.level }, deps);
        } catch (e) {
          if (e instanceof GameError) return refuse();
          throw e;
        }
        s.picked = null;
        s.stepAt = api.now;
        return;
      }
      case "peeked": {
        if (!g || !playing || !step(s, { type: "PEEKED", playerId: pid }, api)) return refuse();
        return;
      }
      case "force": {
        // the host starts the explanations without waiting for everyone's "got it" (their part stays on their phone)
        if (!host || !g || g.phase !== "peek") return refuse();
        for (const id of [...(r?.peekQueue ?? [])]) step(s, { type: "PEEKED", playerId: id }, api);
        return;
      }
      case "next": {
        // the next speaker: the judge, the one speaking (done), or the host; `at` is the speaker it was
        // pressed for, so two presses at once move on once
        if (!g || !r || g.phase !== "explain" || a.at !== r.speakerIdx) return refuse();
        const speaking = r.speakerIdx >= 0 ? r.speakOrder[r.speakerIdx] : null;
        if (pid !== judge && !host && pid !== speaking) return refuse();
        if (!step(s, { type: "NEXT_SPEAKER" }, api)) return refuse();
        return;
      }
      case "tag": {
        if (!g || !step(s, { type: "TAG_SUSPECT", byPlayerId: pid, targetId: String(a.target ?? "") }, api)) return refuse();
        return;
      }
      case "bet": {
        if (!g || !playing || !step(s, { type: "BET", playerId: pid, targetId: String(a.target ?? "") }, api)) return refuse();
        return;
      }
      case "close": {
        // stop waiting for the last bets: the judge, or the host
        if (!g || !judge || (pid !== judge && !host) || !step(s, { type: "CLOSE_BETS", byPlayerId: judge }, api)) return refuse();
        return;
      }
      case "guess": {
        // the audience backs someone as the honest one: once a round, for their own board only
        const target = String(a.target ?? "");
        if (!g || !r || !s.setup.bets || !CROWD_OPEN.includes(g.phase) || playing || !api.has(pid) || !r.speakOrder.includes(target)) return refuse();
        const key = roundKey(g);
        const crowd = s.crowd?.round === key ? s.crowd : { round: key, bets: {}, right: s.crowd?.right ?? {} };
        if (crowd.bets[pid]) return refuse();
        s.crowd = { ...crowd, bets: { ...crowd.bets, [pid]: target } };
        return;
      }
      case "accuse": {
        const key = g ? roundKey(g) : "";
        if (!g || !step(s, { type: "ACCUSE", byPlayerId: pid, targetId: String(a.target ?? "") }, api)) return refuse();
        // the verdict: the audience's bets count on their board
        if (s.crowd?.round === key && r) {
          const right = { ...s.crowd.right };
          for (const [who, target] of Object.entries(s.crowd.bets)) if (target === r.honestId) right[who] = (right[who] ?? 0) + 1;
          s.crowd = { ...s.crowd, right };
        }
        const done = s.g?.current;
        if (!done) return;
        const delay = afterShow(done);
        for (const p of done.result?.penalties ?? []) {
          if (p.why === "fooled") api.penalty([p.playerId], "sip", NOTE.fooled, { delay });
          if (p.why === "caught") api.penalty([p.playerId], "sip", NOTE.caught, { delay });
        }
        return;
      }
      case "pick": {
        // the bluffer who fooled the judge picks someone at the table, once
        const target = String(a.target ?? "");
        const m = masterOf(s);
        if (!g || !r || !m || pid !== m || target === pid || !g.players.some((p) => p.id === target)) return refuse();
        s.picked = { round: r.index, target };
        api.penalty([target], "sip", NOTE.master);
        return;
      }
      case "round": {
        // done with the reveal: the host or the judge; while the master bluffer still has to pick, only the
        // host. The next round is dealt at once ("between" stays only when there is nobody or nothing to deal)
        if (!g || !r || g.phase !== "reveal" || (!host && pid !== judge) || (masterOf(s) && !host)) return refuse();
        if (!step(s, { type: "NEXT_ROUND" }, api)) return refuse();
        if ((s.g as GameState).phase !== "finished") step(s, { type: "START_ROUND", level: s.setup.level }, api);
        return;
      }
      case "finish": {
        // the table has had enough: the round on show counts, and tonight's dictionary comes out
        if (!g || !host || !step(s, { type: "FINISH" }, api)) return refuse();
        return;
      }
      case "start": {
        // the next round: the host, or whoever judges it
        if (!g || (g.phase !== "between" && g.phase !== "lobby") || (!host && pid !== nextJudge(g))) return refuse();
        if (!step(s, { type: "START_ROUND", level: s.setup.level }, api)) return refuse();
        return;
      }
      case "again": {
        if (!host || !g || g.phase !== "finished") return refuse();
        s.seen = remember(s.seen ?? [], g.rounds.map((r) => r.cardId));
        // a new game, new words, a new audience
        s.own = {};
        s.crowd = undefined;
        s.g = null;
        s.picked = null;
        s.stepAt = api.now;
        return;
      }
    }
    refuse();
  },

  leave(s, pid, api) {
    // before the deal, a word goes with the one who wrote it
    if (!s.g) {
      if (s.own?.[pid]) delete s.own[pid];
      return;
    }
    const before = s.g;
    s.g = removePlayer(before, pid);
    if (s.g !== before && (s.g.phase !== before.phase || s.g.current?.speakerIdx !== before.current?.speakerIdx)) s.stepAt = api.now;
  },

  view(s, pid): StraightFaceView {
    const g = s.g;
    const r = g?.current ?? null;
    const revealed = !!g && !!r?.accusedId && (g.phase === "reveal" || g.phase === "between" || g.phase === "finished");
    return {
      id: "straightface",
      phase: g ? g.phase : "setup",
      setup: s.setup,
      players: g ? g.players.map((p) => p.id) : [],
      table: g ? tableView(g) : null,
      // a big screen, a seat that only watches, someone who sat down after the deal: nobody's part
      me: g && g.players.some((p) => p.id === pid) ? privateView(g, pid, deps) : null,
      stepAt: s.stepAt,
      // (at the reveal too: the button there deals the next round)
      nextJudge: g && (g.phase === "between" || g.phase === "lobby") ? nextJudge(g) : g?.phase === "reveal" && r ? nextJudge({ ...g, rounds: [...g.rounds, r] }) : null,
      cardId: revealed && r ? r.cardId : null,
      facts: revealed && r && r.accusedId ? { judgeId: r.judgeId, honestId: r.honestId, accusedId: r.accusedId, suspectId: r.suspectId, bets: r.bets, level: r.level } : null,
      master: masterOf(s),
      picked: g && r && s.picked?.round === r.index && revealed ? s.picked.target : null,
      fooled: g ? foolCounts(g) : {},
      learned:
        g?.phase === "finished"
          ? g.rounds.flatMap((rd) => {
              const c = cardOf(g, deps, rd.cardId, rd.level);
              return c ? [{ term: c.term, definition: c.definition, pack: c.pack, level: c.level }] : [];
            })
          : null,
      night: g?.phase === "finished" ? { careers: careers(g), turn: g.seed % 2 } : null,
      awards: g?.phase === "finished" ? awards(g) : null,
      writing: !g && s.setup.own ? { written: Object.keys(s.own ?? {}), mine: s.own?.[pid] ?? null } : null,
      crowd: g && s.setup.bets ? crowdView(s, g, pid) : null,
    };
  },
};
