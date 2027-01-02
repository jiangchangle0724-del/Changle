import { heatFor, LIMITS, limitsOf, promptText, type Heat, type Limit } from "../../../data/truthDare";
import { cardAt, dealsNow, deckSizes, freshest, grown, placesOf, warmAgain, type CardKind as Kind } from "../../../data/truthFestive";
import { DRAW_WORDS } from "../../../data/drawGuess";
import { followed, forAll, guestOf } from "../../../data/truthGuests";
import { fromOf } from "../../../data/truthWorld";
import type { T } from "../../../i18n";
import { DRAW_ROUND_MS, TRUTH_DRAW_COUNT_MS, TRUTH_FLIP_MS, type GameAction, type TruthLive, type TruthShow, type TruthShown, type TruthTally, type TruthView, type TuneView } from "../../protocol";
import { seasonOf } from "../../season";
import { headStart } from "../../truthFair";
import { cardRoom, inBoth, says, tongueOf, type Tongue } from "../../tongue";
import { packMet, unpackMet, type Met } from "../../truthMet";
import { isList } from "../../../data/records";
import { crew } from "../../kingPlay";
import { clean, intIn, num, type Api, type GameDef } from "../api";
import { begin, end, gone, play, seen, tick, type Had, type Turn } from "./kingPlay";

/** A card the table wrote, dropped in anonymously; dealt before the built-in ones. `lang`: what it was written in; `too`: the same in the other language, once somebody's phone has it (lib/tongues.ts); `heart`: written while only 走心 was being dealt. */
type Slip = { id: string; k: "truth" | "dare"; text: string; by: string; lang?: Tongue | null; too?: string; heart?: true };

/** The most cards of their own a table can have waiting (how long one may be: cardRoom), and the longest other half. */
export const SLIP_MAX = 40;
const TOO_MAX = 260;
/** 悄悄话: how long the coin spins before everyone sees how it landed (ms). */
export const FLIP_MS = TRUTH_FLIP_MS;
/** 串场: no piece of another game lasts this long; one that never said it was over is (its screen was shut, say). */
const SHOW_MS = 5 * 60_000;

type S = {
  heat: Heat;
  /** 只玩走心: only the warm cards (data/truthDare.ts) are dealt */
  heart?: boolean;
  phase: "spin" | "choose" | "card" | "end";
  /** 结算: when the host ended it, the same moment on every screen */
  endAt?: number;
  spinner: string;
  chosen: string | null;
  revealAt: number;
  kind: Kind | null;
  /** the card on the table, a place in its kind's list */
  prompt: number | null;
  /** the card on the table is one the table wrote */
  own: Slip | null;
  /** 听天由命: truth or dare was left to chance */
  rand: boolean;
  /** cards still to come, by kind and heat ("truth1", "dare2", "secret1"…), dealt from the end */
  decks: Record<string, number[]>;
  /** how many cards there were when they were shuffled (a table that is going when more go up gets those too) */
  sizes?: ReturnType<typeof deckSizes>;
  /** how often the bottle has picked each player this game (the spinning phone evens it out) */
  picked: Record<string, number>;
  /** what whoever sat down (or came back) in the middle of it starts level with */
  head: Record<string, number>;
  /** who has used their one free swap this game */
  swapped: string[];
  /** the table's own cards still to come */
  slips: Slip[];
  slipN: number;
  /** 悄悄话: whom the one picked named, and the coin (open: everyone hears the question) */
  named: string | null;
  coin: "open" | "hidden" | null;
  flipAt: number;
  /** each player's own limits (每人底线): cards they'd rather skip */
  limits: Record<string, Limit[]>;
  /** this game so far, for the recap: truths answered, dares done, whispers, passes, named */
  tally: Record<string, TruthTally>;
  /** the countries its cards have come from so far, by flag */
  been: string[];
  /** the cards each phone here has met, on any evening (shared/truthMet.ts): the ones nobody knows are dealt first */
  met: Record<string, Met>;
  /** 串场: the piece of another game that is playing, and how the one on the card went */
  show: TruthShow | null;
  shown: TruthShown | null;
  /** ...what they are drawing (nobody else's phone is told before it's out) */
  drawn: T | null;
  /** ...three songs of 猜歌名, that game itself played inside this one (kingPlay.ts); the songs they've had; and who won and lost the last */
  race?: Turn | null;
  had?: Had;
  raced?: { win: string[]; lose: string[] } | null;
  /** before decks by kind (a room started earlier): the current heat's truths and dares */
  tDeck?: number[];
  dDeck?: number[];
};

const KINDS: Kind[] = ["truth", "dare", "secret"];

/** These cards, the ones the fewest here have met on top. */
function forThem(met: S["met"], kind: Kind, pile: number[], api: Api) {
  const lists = api.ids().flatMap((id) => (met[id]?.[kind] ? [unpackMet(met[id][kind])] : []));
  return freshest(kind, pile, (at) => lists.reduce((n, l) => n + Number(l.has(at)), 0));
}

/** Mild deals only the mild cards, spicy only the spicy ones; a feast's and the world's are spread among them. */
function deckFor(met: S["met"], kind: Kind, heat: number, api: Api) {
  return forThem(met, kind, api.shuffle(placesOf(kind, heat as Heat, seasonOf(api.now))), api);
}

/** Everyone here now, level with the others (truthFair): again whenever somebody comes, goes or comes back. */
function level(s: S, api: Api) {
  s.head = headStart(
    s.head,
    api.ids().filter((id) => api.online(id)),
    s.picked,
  );
}

/** A room started before these were kept gets them now. */
function fill(s: S, api: Api) {
  s.picked ??= {};
  s.head ??= Object.fromEntries(api.ids().map((id) => [id, 0]));
  s.swapped ??= [];
  s.slips ??= [];
  s.slipN ??= 0;
  s.own ??= null;
  // (a room from before 2027-01-02 kept its words alone)
  if (typeof s.own === "string") s.own = { id: "", k: s.kind === "dare" ? "dare" : "truth", text: s.own, by: "" };
  s.rand ??= false;
  s.named ??= null;
  s.coin ??= null;
  s.flipAt ??= 0;
  s.limits ??= {};
  s.tally ??= {};
  s.been ??= [];
  s.met ??= {};
  s.show ??= null;
  s.shown ??= null;
  s.drawn ??= null;
  // (three songs with a whole table racing take longer, and their own clocks bring them to an end)
  if (s.show && api.now - s.show.at > (s.race ? 4 : 1) * SHOW_MS) {
    stopRace(s, api);
    s.show = null;
  }
  if (!s.decks) {
    s.decks = {};
    if (s.tDeck) s.decks[`truth${s.heat}`] = s.tDeck;
    if (s.dDeck) s.decks[`dare${s.heat}`] = s.dDeck;
    delete s.tDeck;
    delete s.dDeck;
  }
  s.decks = grown(s.decks, s.sizes, api.shuffle);
  s.sizes = deckSizes();
}

/** What somebody here writes in. */
const written = (text: string, api: Api) => tongueOf(text, api.ids().map((id) => api.nameOf?.(id) ?? ""));
/** (a card from before 2027-01-02 never said) */
const inOwn = (x: Slip, api: Api) => (x.lang === undefined ? written(x.text, api) : x.lang);

const count = (s: S, pid: string, key: keyof TruthTally) => {
  const t = (s.tally[pid] ??= {});
  t[key] = (t[key] ?? 0) + 1;
};

/** The card on the table as everybody has read it: a whisper only once the coin has opened it. */
const readOut = (s: S) => (s.phase === "card" && s.kind && s.prompt !== null && (s.kind !== "secret" || s.coin === "open") ? cardAt(s.kind, s.prompt) : undefined);

const songs = (s: S) => (s.had ??= { words: [], songs: [] });
/** Whoever was picked runs it, or the host for them. */
const runs = (s: S, api: Api) => (pid: string) => pid === s.chosen || api.isHost(pid);
/** (a wrong title is a sip in 猜歌名 itself; here what losing costs is on the card) */
const free = (api: Api): Api => ({ ...api, penalty: () => {} });
/** The songs are over: back to the card, which says how it went. */
function finish(s: S, api: Api) {
  const over = s.race?.over;
  if (!over) return;
  s.race = null;
  s.show = null;
  api.resetStrokes();
  if (s.phase !== "card") return;
  s.shown = over.off ? "done" : s.chosen && over.lose.includes(s.chosen) ? "lost" : "won";
  s.raced = over.off ? null : { win: over.win, lose: over.lose };
}
/** ...or broken off. */
function stopRace(s: S, api: Api) {
  if (s.race?.s) end(s.race, songs(s), api, true);
  s.race = null;
}

function backToSpin(s: S, spinner: string, api: Api) {
  stopRace(s, api);
  const land = readOut(s)?.from?.flag;
  if (land && !s.been.includes(land)) s.been.push(land);
  s.spinner = spinner;
  s.phase = "spin";
  s.chosen = null;
  s.kind = null;
  s.prompt = null;
  s.own = null;
  s.rand = false;
  s.named = null;
  s.coin = null;
  s.show = null;
  s.shown = null;
  s.raced = null;
}

/** It's over, or stopped: the card is there again (or the bottle), and says how it went. `at`: which one it was, so a late word from the last one ends nothing. */
function showOver(s: S, g: GameAction): boolean {
  if (!s.show || (g.at !== undefined && g.at !== s.show.at)) return false;
  s.show = null;
  if (s.phase === "card") s.shown = g.how === "won" || g.how === "lost" ? g.how : "done";
  return true;
}

/** How long a word is, for whoever is guessing it: its characters, the letters among them, and the English as blanks (你画我猜's own hint: engine/games/draw.ts). */
function sized(w: T): NonNullable<TruthLive["hint"]> {
  const chars = [...w.zh];
  return { zh: chars.filter((c) => /\p{Script=Han}/u.test(c)).length, latin: chars.filter((c) => /\p{Script=Latin}/u.test(c)).length, en: [...w.en].map((c) => (/[\p{L}\p{N}]/u.test(c) ? "_" : c)).join("") };
}

/** No piece has more lines than this (data/truthPlays.ts). */
const LINES = 40;
/**
 * 串场 that one phone plays and the others follow (你画我猜, 戏精大赏): how far along it is. Whoever plays it says so; the one with the other
 * part in a play may move it on too, and the host may end either.
 */
function follow(s: S, pid: string, g: GameAction, api: Api) {
  const show = s.show;
  if (!show || !followed(show.guest) || (g.at !== undefined && g.at !== show.at)) return;
  const was = show.live;
  const mine = pid === show.by;
  if (show.guest.game === "draw") {
    if (g.step === "draw") {
      if (!mine) return;
      // (a word of the game's own, or somebody here; what only they know has none)
      const w = typeof g.word === "number" ? DRAW_WORDS[g.word] : undefined;
      const whom = typeof g.word === "string" && show.guest.what === "who" && api.has(g.word) ? (api.name?.(g.word) ?? "") : "";
      s.drawn = w ? { zh: w.zh, en: w.en } : whom ? { zh: whom, en: whom } : null;
      api.resetStrokes();
      show.live = { step: "draw", at: api.now, ends: api.now + TRUTH_DRAW_COUNT_MS + DRAW_ROUND_MS, ...(w ? { hint: sized(w) } : {}) };
    } else if ((g.step === "won" || g.step === "lost") && was?.step === "draw" && (mine || api.isHost(pid))) {
      show.live = { step: g.step, at: api.now, ...(s.drawn ? { word: s.drawn } : {}) };
    }
    return;
  }
  if (g.step === "bow") {
    if (was?.step === "play" && (mine || pid === was.with || api.isHost(pid))) show.live = { ...was, step: "bow", at: api.now };
    return;
  }
  const line = intIn(g.line, 0, LINES);
  if (g.step !== "play" || line === null) return;
  if (!was) {
    if (!mine) return;
    const other = typeof g.with === "string" && g.with !== pid && api.has(g.with) ? g.with : undefined;
    show.live = { step: "play", at: api.now, line, ...(other ? { with: other } : {}) };
  } else if (was.step === "play" && (mine || pid === was.with) && line !== was.line) {
    show.live = { ...was, at: api.now, line };
  }
}

/** On with it: they know the moves, or the lesson is over by itself. */
function showGo(s: S, g: GameAction): boolean {
  if (!s.show || s.show.go || (g.at !== undefined && g.at !== s.show.at)) return false;
  s.show.go = true;
  return true;
}

const clear = (tags: Limit[], limits: Limit[]) => !tags.some((t) => limits.includes(t));

/**
 * The next card of a kind for `to`: one the table wrote first (never their own), then the deck. A
 * player's limits skip the cards they'd rather not get, and `mild` deals them mild ones at a spicy
 * table; when nothing at all fits, the limits give way rather than the game stopping. 只玩走心 takes the
 * warm ones out of the same piles, and of the table's own those written since it was turned on: the
 * others wait till it's off.
 */
function deal(s: S, kind: Kind, to: string, api: Api) {
  const limits = s.limits[to] ?? [];
  const only = !!s.heart;
  stopRace(s, api);
  s.kind = kind;
  s.show = null;
  s.shown = null;
  s.raced = null;
  if (kind !== "secret") {
    const slips = s.slips.filter((x) => x.k === kind && x.by !== to && (!only || x.heart) && clear(limitsOf(`${x.text} ${x.too ?? ""}`, kind), limits));
    if (slips.length) {
      const slip = slips[api.int(slips.length)];
      s.slips = s.slips.filter((x) => x.id !== slip.id);
      s.own = slip;
      s.prompt = null;
      return;
    }
  }
  const tonight = seasonOf(api.now);
  const take = (heat: number, fresh: boolean, any = false) => {
    const key = `${kind}${heat}`;
    if (!s.decks[key]) s.decks[key] = deckFor(s.met, kind, heat, api);
    // (all of a pile has come up tonight: whoever knew them before, now everybody does)
    else if (fresh) s.decks[key] = only ? warmAgain(kind, s.decks[key], heat as Heat, tonight, api.shuffle) : deckFor({}, kind, heat, api);
    const deck = s.decks[key];
    for (let at = deck.length - 1; at >= 0; at--) {
      const card = cardAt(kind, deck[at]);
      if (dealsNow(card, heat as Heat, tonight) && (!only || card.warm) && (any || clear(limitsOf(card.zh, kind, card.love), limits))) return deck.splice(at, 1)[0];
    }
    return null;
  };
  // this heat's deck, then the same reshuffled, then each milder heat (只玩走心 has a dozen or two at each: the milder ones before
  // any comes up again); at worst the limits give way
  const heat = heatFor(s.heat, limits);
  let card: number | null = null;
  for (let h = heat; h >= 1 && card === null; h--) card = take(h, false) ?? (only ? null : take(h, true));
  for (let h = heat; only && h >= 1 && card === null; h--) card = take(h, true);
  s.prompt = card ?? take(heat, true, true);
  s.own = null;
}

export const truth: GameDef<S> = {
  id: "truth",
  min: 2,
  init(api) {
    return {
      heat: 1,
      phase: "spin",
      spinner: api.ids()[0],
      chosen: null,
      revealAt: 0,
      kind: null,
      prompt: null,
      own: null,
      rand: false,
      decks: { truth1: deckFor({}, "truth", 1, api), dare1: deckFor({}, "dare", 1, api) },
      sizes: deckSizes(),
      picked: {},
      head: Object.fromEntries(api.ids().map((id) => [id, 0])),
      swapped: [],
      slips: [],
      slipN: 0,
      named: null,
      coin: null,
      flipAt: 0,
      limits: {},
      tally: {},
      been: [],
      met: {},
      show: null,
      shown: null,
      drawn: null,
    };
  },
  // 串场: a big screen, or a phone that is one, says when the lesson is over and the dance begins, and when all of it is
  watcherActs: ["showGo", "showOver"],
  screen(s, _sid, g) {
    if (s.show?.on !== "tv") return false;
    return g.x === "showOver" ? showOver(s, g) : g.x === "showGo" && showGo(s, g);
  },
  act(s, pid, g, api) {
    fill(s, api);
    const host = api.isHost(pid);
    switch (g.x) {
      case "spin": {
        if (s.phase !== "spin" || s.show || (pid !== s.spinner && !host)) return;
        const ids = api.ids();
        const index = intIn(g.index, 0, ids.length - 1);
        const duration = num(g.duration, 0.3, 6.5);
        const delta = num(g.delta, -5000, 5000);
        if (index === null || duration === null || delta === null) return;
        s.chosen = ids[index];
        s.picked[s.chosen] = (s.picked[s.chosen] ?? 0) + 1;
        s.revealAt = api.now + duration * 1000;
        s.phase = "choose";
        api.spin("truth", pid, index, delta, duration);
        return;
      }
      case "pick": {
        if (s.phase !== "choose" || (pid !== s.chosen && !host)) return;
        if (api.now < s.revealAt - 400) return;
        const to = s.chosen ?? pid;
        s.rand = g.kind === "random";
        const kind: Kind = s.rand ? (api.int(2) ? "dare" : "truth") : g.kind === "dare" ? "dare" : g.kind === "secret" ? "secret" : "truth";
        deal(s, kind, to, api);
        s.named = null;
        s.coin = null;
        s.phase = "card";
        api.fx("card", to);
        return;
      }
      case "swap": {
        // one free swap per player per game, for a card they'd rather not (a whisper: before naming anyone)
        if (s.phase !== "card" || pid !== s.chosen || !s.kind || s.named || s.swapped.includes(pid)) return;
        s.swapped.push(pid);
        deal(s, s.kind, pid, api);
        api.fx("card", pid);
        return;
      }
      case "name": {
        // 悄悄话: the one picked answers with a name, out loud; then the coin
        if (s.phase !== "card" || s.kind !== "secret" || s.named || (pid !== s.chosen && !host) || !s.chosen) return;
        const who = typeof g.who === "string" && api.has(g.who) ? g.who : null;
        if (!who) return;
        s.named = who;
        s.coin = api.int(2) ? "open" : "hidden";
        s.flipAt = api.now + FLIP_MS;
        count(s, s.chosen, "s");
        count(s, who, "n");
        return;
      }
      case "peek": {
        // tails: the one named can take a penalty to hear the question (and so does everyone)
        if (s.phase !== "card" || s.kind !== "secret" || s.coin !== "hidden" || pid !== s.named) return;
        if (api.now < s.flipAt - 400) return;
        api.penalty([pid], "sip");
        count(s, pid, "p");
        s.coin = "open";
        return;
      }
      case "done": {
        if (s.phase !== "card" || !s.chosen) return;
        if (!host && (pid !== s.chosen || (s.kind === "secret" && !s.named))) return;
        if (s.kind === "truth" || s.kind === "dare") count(s, s.chosen, s.kind === "truth" ? "t" : "d");
        backToSpin(s, s.chosen, api);
        return;
      }
      case "pass": {
        if (s.phase !== "card" || pid !== s.chosen || s.named) return;
        api.penalty([pid], "sip");
        count(s, pid, "p");
        backToSpin(s, pid, api);
        return;
      }
      case "show": {
        // 串场: the card brings a piece of another game, or the host asks for one between two spins. What everybody plays is on
        // the big screen when there is one (their phone knows); what's for the one picked is on their own phone
        // (off the big screen and onto their own phone, should nobody see it there)
        if (s.show && !(s.show.on === "tv" && g.on === "phone")) return;
        const onCard = s.phase === "card" && s.kind && s.prompt !== null ? (cardAt(s.kind, s.prompt)?.guest ?? null) : null;
        const guest = s.phase === "spin" && host ? guestOf(g.guest) : onCard;
        if (!guest || (s.phase === "card" && pid !== s.chosen && !(host && forAll(guest))) || (s.phase === "spin" && !forAll(guest))) return;
        const seed = intIn(g.seed, 0, Number.MAX_SAFE_INTEGER);
        if (guest.game === "tune") {
          // the song game itself, for the ones it is about: one alone, the two of them, or everyone
          const other = typeof g.with === "string" && g.with !== pid && api.has(g.with) ? [g.with] : [];
          const called = guest.how === "all" ? api.ids() : guest.how === "duel" ? [pid, ...other] : [pid];
          const who = crew({ game: "tune" }, called, api.ids(), guest.how === "solo" ? 1 : 2);
          if (!who) return;
          const rec = typeof g.rec === "string" && isList(g.rec) ? g.rec : "hits";
          s.raced = null;
          s.race = begin({ game: "tune", rec }, { called, who, ...(guest.how === "all" ? { all: true } : {}) }, songs(s), pid, runs(s, api), free(api));
        }
        s.show = { guest, on: g.on === "tv" && forAll(guest) ? "tv" : "phone", by: pid, at: api.now, ...(seed === null ? {} : { seed }) };
        s.drawn = null;
        return;
      }
      case "showAt": {
        follow(s, pid, g, api);
        return;
      }
      // a move in the song game, and the way out of it
      case "in": {
        if (s.race?.s && g.g && typeof g.g === "object" && play(s.race, pid, g.g as GameAction, songs(s), runs(s, api), free(api))) finish(s, api);
        return;
      }
      case "play": {
        if (!s.race?.s || g.off !== true || !runs(s, api)(pid)) return;
        end(s.race, songs(s), api, true);
        finish(s, api);
        return;
      }
      case "showGo":
      case "showOver": {
        // whoever runs it, or the phone that is the big screen
        if (!s.show || !(host || pid === s.chosen || pid === s.show.by || pid === s.show.live?.with || (!api.has(pid) && s.show.on === "tv"))) return;
        if (s.race) {
          if (g.x === "showGo" || !runs(s, api)(pid)) return;
          end(s.race, songs(s), api, true);
          finish(s, api);
          return;
        }
        const drew = s.show.guest.game === "draw";
        // (the drawing goes with its piece: the next one starts on an empty board)
        if ((g.x === "showGo" ? showGo : showOver)(s, g) && drew && !s.show) api.resetStrokes();
        return;
      }
      case "add": {
        // anyone at the table can drop in a card; nobody sees who wrote it
        const text = clean(g.text, cardRoom(String(g.text ?? "")));
        const k = g.kind === "dare" ? "dare" : "truth";
        if (!text || s.slips.length >= SLIP_MAX || s.slips.some((x) => x.k === k && x.text === text)) return;
        s.slipN += 1;
        s.slips.push({ id: `o${s.slipN}`, k, text, by: pid, lang: written(text, api), ...(s.heart ? { heart: true as const } : {}) });
        return;
      }
      case "too": {
        // one of those in the other language, so that everybody reads it in their own: from the phone it was written on, or, once
        // it's on the table, from whoever was picked (the other couldn't, or has gone). The first one counts
        const is = (x: Slip | null) => !!x && x.k === g.kind && x.text === g.text && x.too === undefined;
        const open = is(s.own) && (pid === s.own?.by || pid === s.chosen || host) ? s.own : null;
        const card = open ?? s.slips.find((x) => x.by === pid && is(x));
        const too = clean(g.too, TOO_MAX);
        const lang = card && inOwn(card, api);
        if (!card || !lang || !too || !says(too, lang === "zh" ? "en" : "zh")) return api.quiet();
        card.too = too;
        // (one still in the pile: nobody has anything new to hear)
        if (!open) api.quiet(true);
        return;
      }
      case "clearOwn": {
        if (!host) return;
        s.slips = [];
        return;
      }
      case "limits": {
        // a player's own limits, from their own phone; nobody else sees them
        const list = Array.isArray(g.list) ? g.list : [];
        s.limits[pid] = LIMITS.filter((l) => list.includes(l));
        return;
      }
      case "heat": {
        if (!host) return;
        s.heat = g.heat === 3 ? 3 : g.heat === 2 ? 2 : 1;
        // (a pile they had been at already goes on where it was: nothing comes up twice)
        s.decks[`truth${s.heat}`] ??= deckFor(s.met, "truth", s.heat, api);
        s.decks[`dare${s.heat}`] ??= deckFor(s.met, "dare", s.heat, api);
        return;
      }
      case "heart": {
        // 只玩走心, and back
        if (host) s.heart = g.on === true;
        return;
      }
      case "met": {
        // a phone says which cards it has met: what's left of every pile is dealt with that in mind
        const list = g.list && typeof g.list === "object" ? (g.list as Record<string, unknown>) : {};
        s.met[pid] = Object.fromEntries(KINDS.map((k) => [k, packMet(unpackMet(list[k]))])) as Met;
        for (const [key, pile] of Object.entries(s.decks)) s.decks[key] = forThem(s.met, key.slice(0, -1) as Kind, pile, api);
        api.quiet(true);
        return;
      }
      case "end": {
        // 结算: how it went, on every phone and the big screen at once. The game is kept: 接着玩 goes on with it
        if (!host || s.phase === "end") return;
        backToSpin(s, s.chosen ?? s.spinner, api);
        s.phase = "end";
        s.endAt = api.now;
        return;
      }
      case "back": {
        if (host && s.phase === "end") backToSpin(s, s.spinner, api);
        return;
      }
      case "again": {
        // 再来一局: the count starts over; the piles go on, so nobody gets a card they've had tonight
        if (!host || s.phase !== "end") return;
        s.picked = {};
        s.head = Object.fromEntries(api.ids().map((id) => [id, 0]));
        s.swapped = [];
        s.tally = {};
        backToSpin(s, s.spinner, api);
        s.been = [];
        return;
      }
      case "skip": {
        if (!host || s.phase === "end" || (g.at !== undefined && g.at !== `${s.phase}:${s.phase === "spin" ? s.spinner : s.chosen}`)) return;
        backToSpin(s, s.phase === "spin" ? api.next(s.spinner) : (s.chosen ?? s.spinner), api);
        return;
      }
    }
  },
  timer(s, key, data, api) {
    if (s.race?.s && key.startsWith("p:") && tick(s.race, key.slice(2), data, songs(s), runs(s, api), free(api))) finish(s, api);
  },
  // 你画我猜 for a dare: whoever was picked draws, as long as the clock is running
  canStroke: (s, pid) => s.show?.guest.game === "draw" && s.show.by === pid && s.show.live?.step === "draw",
  reseat: (s) => s.phase === "spin",
  join(s, _pid, api) {
    fill(s, api);
    level(s, api);
  },
  presence(s, _pid, _on, api) {
    fill(s, api);
    level(s, api);
  },
  leave(s, pid, api) {
    fill(s, api);
    delete s.met[pid];
    level(s, api);
    if (s.race?.s && gone(s.race, pid, songs(s), runs(s, api), free(api))) finish(s, api);
    if (s.show?.by === pid && s.show.on === "phone") s.show = null;
    // (the one with the other part: whoever is left has both parts' words)
    if (s.show?.live?.with === pid) delete s.show.live.with;
    if (s.spinner === pid) s.spinner = api.ids()[0] ?? "";
    if (s.chosen === pid) backToSpin(s, s.spinner, api);
    // (the one a whisper named has gone, and the card would say nobody: on to the next spin)
    else if (s.named === pid && s.chosen) backToSpin(s, s.chosen, api);
  },
  view(s, pid, api): TruthView {
    fill(s, api);
    const p = s.prompt !== null && s.kind ? cardAt(s.kind, s.prompt) : null;
    // a whisper is read by the one picked only, until the coin opens it to everyone
    const unheard = s.kind === "secret" && pid !== s.chosen && s.coin !== "open";
    return {
      id: "truth",
      heat: s.heat,
      ...(s.heart ? { heart: true as const } : {}),
      phase: s.phase,
      ...(s.phase === "end" ? { endAt: s.endAt, been: s.been } : {}),
      spinner: s.spinner,
      chosen: s.chosen,
      revealAt: s.revealAt,
      kind: s.kind,
      prompt: unheard ? null : s.own ? inBoth(s.own.text, inOwn(s.own, api), s.own.too) : p ? promptText(p, api.customPenalty) : null,
      picked: s.picked,
      head: s.head,
      rand: s.rand,
      own: !!s.own,
      ...(s.own ? { wrote: inOwn(s.own, api) ?? "zh", ...(s.own.too === undefined && inOwn(s.own, api) ? { bare: true as const } : {}) } : {}),
      ...(p?.season && !unheard ? { season: p.season } : {}),
      ...(p?.from && !unheard ? { from: fromOf(p, api.customPenalty) } : {}),
      ...(p?.warm && !unheard ? { warm: true as const } : {}),
      ...(p?.guest && !unheard ? { guest: p.guest, ...(s.shown ? { shown: s.shown } : {}) } : {}),
      ...(s.show ? { show: s.show } : {}),
      ...(s.race ? { play: { at: s.race.at, game: "tune", who: s.race.who, v: s.race.s ? { ...(seen(s.race, pid, runs(s, api), api) as TuneView), free: true } : null } } : {}),
      ...(s.raced ? { raced: s.raced } : {}),
      ...(p && s.prompt !== null && !unheard ? { card: s.prompt } : {}),
      slips: {
        truth: s.slips.filter((x) => x.k === "truth").length,
        dare: s.slips.filter((x) => x.k === "dare").length,
        mine: s.slips.filter((x) => x.by === pid).length,
      },
      swapLeft: !s.swapped.includes(pid),
      named: s.named,
      coin: s.coin,
      flipAt: s.flipAt,
      limits: s.limits[pid] ?? [],
      tally: s.tally,
    };
  },
};
