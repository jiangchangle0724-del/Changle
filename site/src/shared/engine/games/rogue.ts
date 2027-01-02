import { canSnatch, cardsOf, customWay, fullDeck, MANY, paceOf, POWER_RANK, RANKS, REST_MS, ROGUE_MS, ROGUE_NOTES as N, ruleFor, ruleWords, SNATCH_MS, tenseFor, VARIANTS, whyNote, type House, type Rank } from "../../../data/rogue13";
import type { T } from "../../../i18n";
import type { RogueHolders, RoguePhase, RogueView, SnatchEnd } from "../../protocol";
import { byPenalty, intIn, type Api, type GameDef } from "../api";

const DECK = fullDeck();

type Interrupt =
  | { kind: "camera"; by: string; phase: "freeze" | "judge"; endsAt: number }
  | { kind: "nose"; by: string; endsAt: number; taps: Record<string, number> }
  | Snatch;

/**
 * 抢票 (Steve, 12-31): `by` is after the bathroom pass `holder` has. "dare": the holder takes them on, or gives it up;
 * "set": both have a finger ready for the word, at `opens`; "done": everyone sees who has it (`won`) and why.
 * `slaps`: how many ms after the word each of them was, by their own phone's clock, so that a slow line loses nobody the pass.
 */
type Snatch = { kind: "snatch"; by: string; holder: string; phase: "dare" | "set" | "done"; opens: number; endsAt: number; slaps: Record<string, number>; won?: string; why?: SnatchEnd };

type S = {
  deck: number[];
  turn: string;
  drawer: string | null;
  card: number | null;
  phase: RoguePhase;
  holders: RogueHolders;
  wcUsed: boolean;
  /** 抢票: who has already been after the pass, and off whom ("p2>p0"): everyone gets one try at each of its holders */
  tried?: string[];
  reshuffled: boolean;
  garden: { kind: number; speaker: string; endsAt: number; said: number; last?: string } | null;
  /** `opens`: when the number may be tapped, once everyone has seen the card (tables from before this field: at once) */
  grab: { next: number; claimed: Record<string, number>; opens?: number; endsAt: number; last: { n: number; pid: string; at: number } | null } | null;
  sevens: { n: number; speaker: string; endsAt: number; streak: number; log: { pid: string; n: number; pass: boolean }[] } | null;
  interrupt: Interrupt | null;
  /** the camera and the nose go once per card: which ones their current holder has used (tables from before this field have none) */
  used?: { camera?: boolean; nose?: boolean };
  /** this deck's cards as they came (牌谱): the card, who drew it, who its own penalty landed on (tables from before this field start theirs late) */
  log?: { c: number; by: string; hit: string[] }[];
  /** this deck's penalties by player, the powers' included (the deck's recap when it runs out) */
  tally?: Record<string, number>;
  /** 每张牌可换玩法: the host's choice for each rank (a rank left out plays the classic way) */
  house?: House;
  /** which deck of the night this is, from 1 */
  decks?: number;
  /** who sits where, once the table has been seated as the room is: the next one is on the right */
  order?: string[];
  /** 报数: the table is counting off to be seated, each on the right of the one before: who has so far */
  line?: string[] | null;
  /** 慢慢来 or not, when the host has said; otherwise it goes by how many are here (MANY) */
  pace?: "slow" | "quick";
  /** 慢慢来: who has to drink before the next card, from when (their stamp) and until when at the latest */
  rest?: { who: string[]; from: number; until: number } | null;
  /** whom the last deck landed on most: they wear the crown for this one */
  kings?: string[];
  /** 国王杯: how many kings have poured into the cup this deck (tables from before it have none) */
  cup?: number;
  /** 快局: the host has the table play with half a deck */
  quick?: boolean;
};

/** The rule a rank plays by at this table. */
const ruleOf = (s: S, rank: Rank) => ruleFor(rank, s.house);
const isRank = (x: unknown): x is Rank => typeof x === "string" && (RANKS as string[]).includes(x);

const COLLIDE_MS = 400;

const isSeven = (n: number) => n % 7 === 0 || String(n).includes("7");

/** 慢慢来: one thing at a time. A big table does unless its host says otherwise. */
const slow = (s: S, api: Api) => (s.pace ? s.pace === "slow" : api.ids().length >= MANY);
const pace = (s: S, api: Api) => paceOf(slow(s, api));

/** 慢慢来: the next card waits until they have drunk, or for so long. */
function rest(s: S, api: Api, who: string[], kind: keyof typeof REST_MS, delay = 0) {
  if (!slow(s, api) || !who.length) return;
  const from = api.now + delay;
  const was = s.rest;
  s.rest = { who: [...new Set([...(was?.who ?? []), ...who])], from: Math.min(was?.from ?? from, from), until: Math.max(was?.until ?? 0, from + REST_MS[kind]) };
  api.timer("rest", s.rest.until);
}
function rested(s: S, api: Api) {
  if (!s.rest) return;
  s.rest = null;
  api.clear("rest");
}
/** One of them has drunk (or will, later). */
function oneLess(s: S, api: Api, pid: string) {
  if (!s.rest?.who.includes(pid)) return false;
  s.rest.who = s.rest.who.filter((id) => id !== pid);
  if (!s.rest.who.length) rested(s, api);
  return true;
}
/** Between two cards, with nothing going on: what may be started then. */
const calm = (s: S) => !s.interrupt && !s.rest && !s.line && (s.phase === "draw" || s.phase === "done");

/** The room keeps its seats as a clock goes, the next one on your left (Action "sit"); this game goes round to the right. Either way round. */
const turned = (o: string[]) => [...o.slice(0, 1), ...o.slice(1).reverse()];

/** 报数 is over: everyone sits in the order they counted off; whoever didn't keeps their turn at the end. The room keeps it, for every game after this one. */
function seated(s: S, api: Api) {
  const said = s.line ?? [];
  s.order = [...said, ...sit(s, api).filter((id) => !said.includes(id))];
  s.line = null;
  api.sit?.(turned(s.order));
  // (the very first card is the first one's; later it stays with whoever it was)
  if ((s.decks ?? 1) === 1 && !s.log?.length && s.phase === "draw") s.turn = s.order[0];
}

/** Who has come since the table was seated and hasn't said where: their phone asks them (Action "beside"). */
const late = (s: S, api: Api) => (s.order ? api.ids().filter((id) => !s.order!.includes(id)) : []);

/** Everyone in the order they sit: as they joined, or as they were seated; newcomers at the end. */
function sit(s: S, api: Api) {
  const ids = api.ids();
  if (!s.order) return ids;
  const kept = s.order.filter((id) => ids.includes(id));
  return [...kept, ...ids.filter((id) => !kept.includes(id))];
}
/** Whoever sits next to `id`, after them or before: a phone that is away just now is passed over, whether it is for a turn or a penalty (nobody is, when they all are). */
function beside(s: S, api: Api, id: string, by: 1 | -1) {
  const o = sit(s, api);
  const i = o.indexOf(id);
  // (someone who has left: the room still knows where they sat)
  if (i < 0) return by > 0 ? api.next(id) : api.prev(id);
  const here = o.filter((x) => api.online(x));
  for (let k = 1; k < o.length; k++) {
    const x = o[(i + by * k + o.length) % o.length];
    if (!here.length || here.includes(x)) return x;
  }
  return id;
}
/** Whose draw it is: once a card is done with, the next player's. The phones go by this, not by who sits there (Jan 1: a phone asleep was passed over here and waited for there). */
const upNext = (s: S, api: Api) => (s.phase === "draw" || !s.drawer ? s.turn : beside(s, api, s.drawer, 1));

/** The card is done with: the turn moves on to whoever sits next to its drawer. */
function pass(s: S, api: Api) {
  s.turn = beside(s, api, s.drawer ?? s.turn, 1);
  s.phase = "draw";
  s.card = null;
  s.drawer = null;
}

/** The deck has run out: a new one is shuffled, the kept cards back in it, and whoever the last one landed on most is its king. */
function freshDeck(s: S, api: Api) {
  const most = Math.max(0, ...Object.values(s.tally ?? {}));
  s.kings = most ? Object.entries(s.tally ?? {}).filter(([, n]) => n === most).map(([id]) => id) : [];
  s.deck = api.shuffle(cardsOf(!!s.quick));
  s.card = null;
  s.drawer = null;
  s.holders = {};
  s.wcUsed = false;
  s.tried = [];
  s.used = {};
  s.log = [];
  s.tally = {};
  s.cup = 0;
  s.decks = (s.decks ?? 1) + 1;
  s.reshuffled = true;
  api.fx("shuffle");
}

const isKing = (c: number) => DECK[c].rank === "K";

/** A timed round of a card is on: the camera and the nose wait (their screen would cover the round's buttons while its clock ran on). */
const inRound = (s: S) => s.phase === "garden" || s.phase === "grab" || s.phase === "sevens";
/** Whether a power may stop the whole table now: at a slow one, only between two cards. */
const mayStop = (s: S, api: Api) => (slow(s, api) ? calm(s) : !s.interrupt && !s.line && !inRound(s));

/** The card's title, in the words of the table's penalty. */
function noteFor(s: S, api: Api) {
  return s.card !== null ? ruleWords(ruleOf(s, DECK[s.card].rank), api.customPenalty).title : undefined;
}

/** One more against each of them in this deck's tally (or as many as the penalty is done). */
function count(s: S, who: string[], times = 1) {
  const t = (s.tally ??= {});
  for (const id of who) t[id] = (t[id] ?? 0) + times;
}

/** The card's own penalty: the stamp, and the names on the card's line of the deck's log. */
function pen(s: S, api: Api, who: string[], kind: "sip" | "full", note = noteFor(s, api), delay = 0, times?: number) {
  api.penalty(who, kind, note, { buddy: s.holders.buddy, delay, times });
  const line = s.log?.[s.log.length - 1];
  if (line && line.c === s.card) line.hit.push(...who);
  count(s, who, times);
  rest(s, api, who, kind, delay);
}

/** The whole table's penalty (a waterfall, the king's round): everyone's, the buddy's included, on the card's line too. */
function penAll(s: S, api: Api, note: T | undefined, delay: number) {
  const who = api.ids();
  api.penalty(who, "everyone", note, { delay });
  const line = s.log?.[s.log.length - 1];
  if (line && line.c === s.card) line.hit.push(...who);
  count(s, who);
  rest(s, api, who, "everyone", delay);
}

/** A power's penalty: it lands during someone else's card, so it stays off that card's line (it still counts in the deck's tally). */
function penPower(s: S, api: Api, who: string[], note: T) {
  api.penalty(who, "sip", note, { buddy: s.holders.buddy });
  count(s, who);
  rest(s, api, who, "sip");
}

/** How many of each rank are still in the deck, in RANKS order (剩牌). */
function stockOf(deck: number[]) {
  const n = RANKS.map(() => 0);
  for (const c of deck) n[RANKS.indexOf(DECK[c].rank)] += 1;
  return n;
}

function endSub(s: S, api: Api) {
  s.phase = "done";
  s.garden = null;
  s.grab = null;
  s.sevens = null;
  api.clear("garden");
  api.clear("grab");
  api.clear("sevens");
}

/** The players still to grab a number: a phone that is away right now is left out of the race and its penalty. */
function remainingGrab(s: S, api: Api) {
  return api.ids().filter((id) => s.grab && s.grab.claimed[id] === undefined && api.online(id));
}

/** The players who must touch their nose: everyone but the caller whose phone is here right now. */
function noseOthers(s: S, api: Api) {
  const it = s.interrupt;
  return it ? api.ids().filter((id) => id !== it.by && api.online(id)) : [];
}

function startGrab(s: S, api: Api, drawer: string) {
  const opens = api.now + pace(s, api).ready;
  s.grab = { next: 2, claimed: { [drawer]: 1 }, opens, endsAt: opens + pace(s, api).grab, last: null };
  s.phase = "grab";
  api.timer("grab", s.grab.endsAt);
  const left = remainingGrab(s, api);
  if (left.length <= 1) {
    pen(s, api, left, "sip", N.grabLast, pace(s, api).told);
    endSub(s, api);
  }
}

function resolveNose(s: S, api: Api, timedOut: boolean) {
  const it = s.interrupt;
  if (!it || it.kind !== "nose") return;
  const missing = noseOthers(s, api).filter((id) => it.taps[id] === undefined);
  s.interrupt = null;
  api.clear("nose");
  if (missing.length && timedOut) {
    penPower(s, api, missing, N.noseMiss);
    return;
  }
  const tapped = Object.entries(it.taps).sort((a, b) => b[1] - a[1]);
  if (tapped.length) penPower(s, api, [tapped[0][0]], N.noseSlow);
}

/** Whether `pid` may go after the pass now, and off whom: it is unused, its holder's phone is here, and they haven't tried that holder before. */
function after(s: S, pid: string, api: Api) {
  const holder = s.holders.wc;
  if (!holder || holder === pid || s.wcUsed || !canSnatch(s.house) || !api.has(pid) || !api.online(holder)) return null;
  return s.tried?.includes(`${pid}>${holder}`) ? null : holder;
}

/** The pass is somebody's again: everyone sees whose and why, then the loser pays (the timer below). */
function settle(s: S, it: Snatch, won: string, why: SnatchEnd, api: Api) {
  it.phase = "done";
  it.won = won;
  it.why = why;
  it.endsAt = api.now + SNATCH_MS.won;
  s.holders.wc = won;
  api.timer("snatch", it.endsAt);
}

/** Both have slapped, or the clock has run out: the faster of them has it (as fast as each other: its holder keeps it). */
function judge(s: S, it: Snatch, api: Api) {
  const [a, h] = [it.slaps[it.by], it.slaps[it.holder]];
  if (a === undefined && h === undefined) return settle(s, it, it.holder, "nobody", api);
  settle(s, it, h === undefined || (a !== undefined && a < h) ? it.by : it.holder, "slow", api);
}

export const rogue: GameDef<S> = {
  id: "rogue",
  min: 2,
  init(api) {
    const ids = api.ids();
    return {
      deck: api.shuffle(cardsOf(false)),
      turn: ids[0],
      // (seated as the room is already, in another game: the same seats, the other way round)
      ...(api.placed ? { order: turned(ids) } : {}),
      drawer: null,
      card: null,
      phase: "draw",
      holders: {},
      wcUsed: false,
      reshuffled: false,
      garden: null,
      grab: null,
      sevens: null,
      interrupt: null,
      used: {},
      log: [],
      tally: {},
    };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "draw": {
        if (s.interrupt) return;
        // (a page that knows nothing of counting off or of waiting just goes on)
        s.line = null;
        // the next player may simply draw: that says the card before is done with
        if (s.phase === "done" && s.drawer && (pid === beside(s, api, s.drawer, 1) || host)) pass(s, api);
        if (s.phase !== "draw") return;
        if (pid !== s.turn && !host) return;
        rested(s, api);
        // (the last card's penalty, if it hasn't landed yet: now, and not over the new card)
        api.land?.();
        const drawer = s.turn;
        s.reshuffled = false;
        // (a phone from before "shuffle": its draw off an empty deck does both)
        if (!s.deck.length) freshDeck(s, api);
        s.card = s.deck.pop() ?? 0;
        s.drawer = drawer;
        (s.log ??= []).push({ c: s.card, by: drawer, hit: [] });
        api.fx("card", drawer);
        const rank = DECK[s.card].rank;
        const rule = ruleOf(s, rank);
        const title = whyNote(rule, api.name?.(drawer) ?? "") ?? ruleWords(rule, api.customPenalty).title;
        const told = pace(s, api).told;
        switch (rule.kind) {
          case "pick":
            s.phase = "pick";
            return;
          case "judge":
            s.phase = "judge";
            return;
          case "self-sip":
            pen(s, api, [drawer], "sip", title, told);
            s.phase = "done";
            return;
          case "self-full":
            pen(s, api, [drawer], "full", title, told);
            s.phase = "done";
            return;
          case "left":
            pen(s, api, [beside(s, api, drawer, -1)], "sip", title, told);
            s.phase = "done";
            return;
          case "right":
            pen(s, api, [beside(s, api, drawer, 1)], "sip", title, told);
            s.phase = "done";
            return;
          case "sides": {
            // (two players: the one neighbour, once)
            const sides = [...new Set([beside(s, api, drawer, -1), beside(s, api, drawer, 1)])];
            pen(s, api, sides, "sip", title, told);
            s.phase = "done";
            return;
          }
          case "all":
            penAll(s, api, title, told);
            s.phase = "done";
            return;
          /* every king pours some in; the deck's last one drinks it all (or does the table's own penalty for each one saved up; with nothing in it, a table that changed its mind late, it is a king like any other) */
          case "cup":
            if (s.deck.some(isKing)) s.cup = (s.cup ?? 0) + 1;
            else pen(s, api, [drawer], "full", s.cup ? byPenalty(api, N.cup, N.cupCustom) : title, told, api.customPenalty && (s.cup ?? 0) > 1 ? s.cup : undefined);
            s.phase = "done";
            return;
          case "hold": {
            const key = rule.power;
            if (key) s.holders[key] = drawer;
            if (key === "wc") {
              s.wcUsed = false;
              s.tried = [];
            }
            // a new card is a new shot, whoever holds it
            if (key === "camera" || key === "nose") delete (s.used ??= {})[key];
            s.phase = "done";
            return;
          }
          case "group":
            if (rule.play === "garden") s.phase = "garden-pick";
            else if (rule.play === "grab") startGrab(s, api, drawer);
            else s.phase = "sevens-start";
            return;
        }
        return;
      }

      /* the deck has run out: whoever is next, or the host, shuffles; the first card of the new one is theirs to draw */
      case "shuffle": {
        if (s.interrupt || s.deck.length || (s.phase !== "done" && s.phase !== "draw")) return;
        const next = s.phase === "done" && s.drawer ? beside(s, api, s.drawer, 1) : s.turn;
        if (pid !== next && !host) return;
        rested(s, api);
        if (s.phase === "done") pass(s, api);
        freshDeck(s, api);
        return;
      }

      /* a round played off the screen: the drawer names who lost, or nobody */
      case "judge": {
        if (s.phase !== "judge" || (pid !== s.drawer && !host)) return;
        const target = g.target ? String(g.target) : null;
        if (target && api.has(target)) pen(s, api, [target], "sip");
        s.phase = "done";
        return;
      }

      /* 每张牌可换玩法: the host picks how a rank plays, or writes a way of the table's own; not for the card up while its round is on */
      case "house": {
        const rank = g.rank;
        const id = String(g.id ?? "");
        const written = id === "custom" ? customWay(g) : null;
        if (!host || !isRank(rank) || (!written && !VARIANTS[rank].some((r) => r.id === id))) return;
        if (s.card !== null && DECK[s.card].rank === rank && s.phase !== "draw" && s.phase !== "done") return;
        // (two people have their hands over the pass)
        if (rank === POWER_RANK.wc && s.interrupt?.kind === "snatch") return;
        const was = ruleOf(s, rank);
        const way = written ?? id;
        const now = ruleFor(rank, { [rank]: way });
        if (!written && was.id === now.id) return;
        // the rank's old power goes back in the deck unless the new way hands out the same one
        if (was.power && was.power !== now.power) {
          delete s.holders[was.power];
          if (was.power === "camera" || was.power === "nose") delete (s.used ??= {})[was.power];
        }
        // (the king's cup starts, and stops, empty)
        if (rank === "K") s.cup = 0;
        s.house ??= {};
        if (now.id === VARIANTS[rank][0].id) delete s.house[rank];
        else s.house[rank] = way;
        return;
      }

      /* 快局: before a deck's first card, the host has the table play with half of it, or the whole again */
      case "quick": {
        const on = g.on === true;
        if (!host || s.phase !== "draw" || s.log?.length || !s.deck.length || on === !!s.quick) return;
        s.quick = on;
        s.deck = api.shuffle(cardsOf(on));
        return;
      }

      case "pick": {
        const target = String(g.target ?? "");
        if (s.phase !== "pick" || (pid !== s.drawer && !host) || !api.has(target)) return;
        pen(s, api, [target], "sip", (s.card !== null && whyNote(ruleOf(s, DECK[s.card].rank), api.name?.(s.drawer ?? "") ?? "")) || undefined);
        s.phase = "done";
        return;
      }

      case "next": {
        if (s.interrupt) return;
        if (s.phase === "done" && (pid === s.drawer || pid === s.turn || host)) {
          rested(s, api);
          pass(s, api);
        }
        return;
      }

      /* 慢慢来: the host has the table take its cards one at a time, or not */
      case "pace": {
        if (!host || typeof g.slow !== "boolean") return;
        // (what it would do by itself is no choice: it goes by how many they are again)
        s.pace = g.slow === api.ids().length >= MANY ? undefined : g.slow ? "slow" : "quick";
        if (!g.slow) rested(s, api);
        return;
      }
      /* 慢慢来: nobody waits any longer, says whoever is next (or the drawer, or the host); or one of those drinking will do it later (`me`) */
      case "enough": {
        if (g.me !== true && (host || pid === s.drawer || pid === upNext(s, api))) return rested(s, api);
        oneLess(s, api, pid);
        return;
      }

      /* 报数 (Jan 1): everyone presses in turn, each on the right of the one before, and the table sits as the room does. The host starts it, may press for somebody whose phone is away, and may leave it at that */
      case "line": {
        if (!host) return;
        if (g.on === false) s.line = null;
        else if (calm(s)) s.line = api.has(pid) ? [pid] : [];
        return;
      }
      case "here": {
        const who = host && g.who ? String(g.who) : pid;
        // (`after`: whom they say they sit beside. Two at once: the second of them is beside somebody else by now)
        if (!s.line || !api.has(who) || s.line.includes(who) || String(g.after ?? "") !== (s.line[s.line.length - 1] ?? "")) return;
        s.line.push(who);
        if (api.ids().every((id) => s.line!.includes(id) || !api.online(id))) seated(s, api);
        return;
      }
      /* somebody who came late says who is on their left: they draw right after them (nobody named: last) */
      case "beside": {
        if (!s.order || !late(s, api).includes(pid)) return;
        const i = s.order.indexOf(String(g.of ?? ""));
        s.order.splice(i < 0 ? s.order.length : i + 1, 0, pid);
        if (!late(s, api).length) api.sit?.(turned(sit(s, api)));
        return;
      }
      case "oops": {
        if (!s.line?.length || (s.line[s.line.length - 1] !== pid && !host)) return;
        s.line.pop();
        return;
      }
      case "seated": {
        if (!host || !s.line) return;
        if (s.line.length > 1) seated(s, api);
        else s.line = null;
        return;
      }

      /* before a deck's first card: the host has two people change places, so that left and right are the room's */
      case "seat": {
        const [a, b] = [String(g.a ?? ""), String(g.b ?? "")];
        if (!host || s.phase !== "draw" || s.log?.length || a === b || !api.has(a) || !api.has(b)) return;
        const o = sit(s, api);
        const [i, j] = [o.indexOf(a), o.indexOf(b)];
        [o[i], o[j]] = [o[j], o[i]];
        s.order = o;
        // (a table seated as the room is stays so)
        if (api.placed) api.sit?.(turned(o));
        // (the very first card is the first seat's; a later deck goes on with whoever was next)
        if ((s.decks ?? 1) === 1) s.turn = o[0];
        return;
      }

      case "skip": {
        // (the turn or card the host meant to skip: a second tap, or one sent late, mustn't skip the next one too)
        if (!host || (g.at !== undefined && g.at !== `${s.phase}:${s.turn}`)) return;
        rested(s, api);
        if (s.phase === "draw") {
          s.turn = beside(s, api, s.turn, 1);
          return;
        }
        endSub(s, api);
        return;
      }

      /* 3: three gardens */
      case "garden": {
        const kind = intIn(g.kind, 0, 2);
        if (s.phase !== "garden-pick" || kind === null || (pid !== s.drawer && !host) || !s.drawer) return;
        s.garden = { kind, speaker: beside(s, api, s.drawer, 1), endsAt: api.now + pace(s, api).garden, said: 0 };
        s.phase = "garden";
        api.timer("garden", s.garden.endsAt);
        return;
      }
      case "said": {
        if (s.phase !== "garden" || !s.garden || pid !== s.garden.speaker) return;
        s.garden.last = pid;
        s.garden.speaker = beside(s, api, s.garden.speaker, 1);
        s.garden.said += 1;
        s.garden.endsAt = api.now + pace(s, api).garden;
        api.timer("garden", s.garden.endsAt);
        return;
      }
      case "repeat": {
        if (s.phase !== "garden" || !s.garden || (pid !== s.drawer && !host)) return;
        // the judge names who it was: the one speaking, or the one who just finished (a word is
        // judged after it is said, and the speaker may already have tapped 说完了)
        const who = g.who ? String(g.who) : s.garden.speaker;
        if (who !== s.garden.speaker && who !== s.garden.last) return;
        pen(s, api, [who], "sip", N.garden);
        endSub(s, api);
        return;
      }

      /* 4: grab the number */
      case "grab": {
        const n = intIn(g.n, 1, 99);
        const gr = s.grab;
        // (players only: someone just watching, host or not, takes no number)
        if (s.phase !== "grab" || !gr || n === null || !api.has(pid) || api.now < (gr.opens ?? 0)) return;
        if (gr.claimed[pid] === undefined && n === gr.next) {
          gr.claimed[pid] = n;
          gr.last = { n, pid, at: api.now };
          gr.next += 1;
          api.fx("grab", pid, [n]);
          const left = remainingGrab(s, api);
          if (left.length <= 1) {
            pen(s, api, left, "sip", N.grabLast, 700);
            endSub(s, api);
          }
          return;
        }
        // a second phone on the same number inside the window: both drink
        if (gr.last && n === gr.last.n && pid !== gr.last.pid && api.now - gr.last.at <= COLLIDE_MS && gr.claimed[pid] === undefined) {
          api.fx("collide", pid, [n]);
          pen(s, api, [gr.last.pid, pid], "sip", N.grabCollide);
          endSub(s, api);
        }
        return;
      }

      /* 7: sevens */
      case "sevens": {
        const start = intIn(g.start, 1, 20);
        // (the drawer says the first number out loud: not one that has to be a 过)
        if (s.phase !== "sevens-start" || start === null || isSeven(start) || (pid !== s.drawer && !host) || !s.drawer) return;
        s.sevens = { n: start + 1, speaker: beside(s, api, s.drawer, 1), endsAt: api.now + pace(s, api).sevens, streak: 0, log: [{ pid: s.drawer, n: start, pass: false }] };
        s.phase = "sevens";
        api.timer("sevens", s.sevens.endsAt);
        return;
      }
      case "say": {
        const sv = s.sevens;
        if (s.phase !== "sevens" || !sv || pid !== sv.speaker || typeof g.pass !== "boolean") return;
        const right = g.pass === isSeven(sv.n);
        sv.log.push({ pid, n: sv.n, pass: g.pass });
        if (sv.log.length > 6) sv.log = sv.log.slice(-6);
        if (!right) {
          pen(s, api, [pid], "sip", N.sevensWrong);
          endSub(s, api);
          return;
        }
        sv.n += 1;
        sv.streak += 1;
        if (sv.n > 99) {
          endSub(s, api);
          return;
        }
        sv.speaker = beside(s, api, sv.speaker, 1);
        sv.endsAt = api.now + Math.max(pace(s, api).least, pace(s, api).from - sv.streak * 120);
        api.timer("sevens", sv.endsAt);
        return;
      }

      /* standing powers */
      case "camera": {
        if (pid !== s.holders.camera || !mayStop(s, api) || s.used?.camera) return;
        (s.used ??= {}).camera = true;
        s.interrupt = { kind: "camera", by: pid, phase: "freeze", endsAt: api.now + ROGUE_MS.freeze };
        api.fx("camera", pid);
        api.timer("camera", s.interrupt.endsAt);
        return;
      }
      case "moved": {
        const it = s.interrupt;
        if (!it || it.kind !== "camera" || it.phase !== "judge" || pid !== it.by) return;
        const target = g.target ? String(g.target) : null;
        s.interrupt = null;
        api.clear("camera");
        if (target && api.has(target) && target !== pid) penPower(s, api, [target], N.camera);
        return;
      }
      case "nose": {
        if (pid !== s.holders.nose || !mayStop(s, api) || s.used?.nose) return;
        (s.used ??= {}).nose = true;
        s.interrupt = { kind: "nose", by: pid, endsAt: api.now + pace(s, api).nose, taps: {} };
        api.fx("nose", pid);
        api.timer("nose", s.interrupt.endsAt);
        return;
      }
      case "tap": {
        const it = s.interrupt;
        if (!it || it.kind !== "nose" || pid === it.by || it.taps[pid] !== undefined || !api.has(pid)) return;
        it.taps[pid] = api.now;
        if (noseOthers(s, api).every((id) => it.taps[id] !== undefined)) resolveNose(s, api, false);
        return;
      }
      case "trouble": {
        const target = String(g.target ?? "");
        if (pid !== s.holders.trouble || !api.has(target) || target === pid) return;
        api.fx("trouble", pid);
        penPower(s, api, [target], ruleOf(s, POWER_RANK.trouble).note ?? N.trouble);
        return;
      }
      case "wc": {
        // (it can't be used up while somebody is after it)
        if (s.interrupt?.kind === "snatch") return;
        if (pid === s.holders.wc && !s.wcUsed) {
          s.wcUsed = true;
          api.fx("wc", pid);
          return;
        }
        // (their own business: nobody waits for it)
        api.penalty([pid], "sip", byPenalty(api, N.wc, N.wcCustom), { buddy: s.holders.buddy });
        count(s, [pid]);
        return;
      }

      /* 抢票: somebody is after the pass; its holder takes them on, or lets them have it; on the word both slap */
      case "snatch": {
        const holder = mayStop(s, api) ? after(s, pid, api) : null;
        if (!holder) return;
        (s.tried ??= []).push(`${pid}>${holder}`);
        s.interrupt = { kind: "snatch", by: pid, holder, phase: "dare", opens: 0, endsAt: api.now + SNATCH_MS.dare, slaps: {} };
        api.timer("snatch", s.interrupt.endsAt);
        return;
      }
      case "take": {
        const it = s.interrupt;
        if (it?.kind !== "snatch" || it.phase !== "dare" || pid !== it.holder) return;
        if (g.no === true) return settle(s, it, it.by, "given", api);
        it.phase = "set";
        it.opens = api.now + tenseFor(api.rand());
        it.endsAt = it.opens + SNATCH_MS.slap;
        api.timer("snatch", it.endsAt);
        return;
      }
      case "slap": {
        const it = s.interrupt;
        if (it?.kind !== "snatch" || it.phase !== "set" || (pid !== it.by && pid !== it.holder) || it.slaps[pid] !== undefined) return;
        const gone = api.now - it.opens;
        // too early: the other one has it (their own phone says so; its clock may be a little off ours, never that much)
        if (g.early === true || gone < -400) return settle(s, it, pid === it.by ? it.holder : it.by, "early", api);
        it.slaps[pid] = Math.round(Math.max(0, Math.min(typeof g.ms === "number" && Number.isFinite(g.ms) ? g.ms : gone, gone + 400)));
        if (it.slaps[it.by] !== undefined && it.slaps[it.holder] !== undefined) return judge(s, it, api);
        // the other one may have been faster on a slower line
        it.endsAt = Math.min(it.endsAt, api.now + SNATCH_MS.line);
        api.timer("snatch", it.endsAt);
        return;
      }
    }
  },

  // (an older one they had put off: the table is still waiting for the one on this card)
  drank: (s, pid, api, at) => !!s.rest && at >= s.rest.from - 300 && oneLess(s, api, pid),

  timer(s, key, _data, api) {
    if (key === "rest") s.rest = null;
    else if (key === "garden" && s.phase === "garden" && s.garden) {
      pen(s, api, [s.garden.speaker], "sip", N.gardenSlow);
      endSub(s, api);
    } else if (key === "grab" && s.phase === "grab" && s.grab) {
      const left = remainingGrab(s, api);
      if (left.length) pen(s, api, left, "sip", N.grabNone);
      endSub(s, api);
    } else if (key === "sevens" && s.phase === "sevens" && s.sevens) {
      pen(s, api, [s.sevens.speaker], "sip", N.sevensSlow);
      endSub(s, api);
    } else if (key === "camera" && s.interrupt?.kind === "camera") {
      if (s.interrupt.phase === "freeze") {
        // the holder looks at the photo; with no answer by the deadline, nobody moved (the table
        // was stuck behind "X is checking the photo" when the holder's phone went away)
        s.interrupt.phase = "judge";
        s.interrupt.endsAt = api.now + ROGUE_MS.judge;
        api.timer("camera", s.interrupt.endsAt);
      } else s.interrupt = null;
    } else if (key === "nose" && s.interrupt?.kind === "nose") {
      resolveNose(s, api, true);
    } else if (key === "snatch" && s.interrupt?.kind === "snatch") {
      const it = s.interrupt;
      // (nobody took them on: the pass goes without a fight)
      if (it.phase === "dare") return settle(s, it, it.by, "given", api);
      if (it.phase === "set") return judge(s, it, api);
      s.interrupt = null;
      if (it.why === "slow" || it.why === "early") penPower(s, api, [it.won === it.by ? it.holder : it.by], it.why === "early" ? N.snatchEarly : N.snatchSlow);
    }
  },

  leave(s, pid, api) {
    for (const k of Object.keys(s.holders) as (keyof RogueHolders)[]) if (s.holders[k] === pid) delete s.holders[k];
    oneLess(s, api, pid);
    if (s.line) s.line = s.line.filter((id) => id !== pid);
    if (s.interrupt && (s.interrupt.by === pid || (s.interrupt.kind === "snatch" && s.interrupt.holder === pid))) {
      s.interrupt = null;
      api.clear("camera");
      api.clear("nose");
      api.clear("snatch");
    }
    if (s.turn === pid) {
      s.turn = api.ids()[0] ?? "";
      if (s.phase === "draw" || s.phase === "done") {
        s.phase = "draw";
        s.card = null;
        s.drawer = null;
      }
    }
    if (s.drawer === pid && s.phase !== "draw") endSub(s, api);
    if (s.garden?.speaker === pid) s.garden.speaker = api.ids()[0] ?? "";
    if (s.sevens?.speaker === pid) s.sevens.speaker = api.ids()[0] ?? "";
  },

  view(s, _pid, api): RogueView {
    const it = s.interrupt;
    return {
      id: "rogue",
      turn: s.turn,
      next: upNext(s, api),
      drawer: s.drawer,
      card: s.card !== null ? DECK[s.card] : null,
      left: s.deck.length,
      phase: s.phase,
      holders: s.holders,
      wcUsed: s.wcUsed,
      tried: (s.tried ?? []).filter((x) => x.endsWith(`>${s.holders.wc}`)).map((x) => x.slice(0, x.indexOf(">"))),
      used: s.used ?? {},
      reshuffled: s.reshuffled,
      stock: stockOf(s.deck),
      log: (s.log ?? []).map((e) => ({ rank: DECK[e.c].rank, suit: DECK[e.c].suit, by: e.by, hit: e.hit })),
      tally: s.tally ?? {},
      house: s.house ?? {},
      deck: s.decks ?? 1,
      order: sit(s, api),
      kings: s.kings ?? [],
      cup: s.cup ?? 0,
      quick: !!s.quick,
      slow: slow(s, api),
      rest: s.rest ?? null,
      line: s.line ?? null,
      seated: !!api.placed,
      late: late(s, api),
      garden: s.garden,
      grab: s.grab ? { next: s.grab.next, claimed: s.grab.claimed, opens: s.grab.opens, endsAt: s.grab.endsAt } : null,
      sevens: s.sevens ? { n: s.sevens.n, speaker: s.sevens.speaker, endsAt: s.sevens.endsAt, log: s.sevens.log } : null,
      interrupt: !it
        ? null
        : it.kind === "nose"
          ? { kind: "nose", by: it.by, endsAt: it.endsAt, tapped: Object.keys(it.taps) }
          : // (how fast they were is for when it is over)
            it.kind === "snatch" && it.phase !== "done"
            ? { ...it, slaps: {} }
            : { ...it },
    };
  },
};
