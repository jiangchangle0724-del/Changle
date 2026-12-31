/**
 * 禁词接歌 · Don't Sing It (打碟, Steve on Dec 24: "是不是可以把这个游戏加进去", with a page of party games: two teams
 * take turns singing a line that has the round's word in it, and there's a word they mustn't sing; it may be told to the
 * audience, never to whoever sings; a team that sings it or has nothing left to sing loses, and drinks together).
 *
 * Here each team has a word of its own it mustn't sing, and the other team is told it: so nobody sits out to judge, two
 * people are enough, and everyone listens. Someone who isn't in a team (the page's 主持人 and audience) knows both, may
 * call it too, and can set the round's words themselves.
 *
 * Kept in the booth's state on the rooms server (engine/games/dj.ts): the phones press, the big screen shows. A round
 * goes: `ready` (the word is out, the teams read each other's), `sing` (one after another, each with a little less
 * time), `out` (someone sang it, or time ran out), the next round; and `over` once a team has won enough of them.
 */
import { RELAY_CARDS, type RelayCard, type RelayDeck } from "../../data/djRelay";
import type { T } from "../../i18n";
import type { Api } from "../engine/api";

export const RELAY = {
  /** a team of this many at least and at most */
  teamMin: 1,
  teamMax: 12,
  /** rounds a team needs to win the match */
  wins: [1, 2, 3] as const,
  /** the first line's seconds, by how fast the table wants it; each time round it's `lessS` less, never under `leastS` */
  paces: { slow: 45, usual: 30, quick: 20 } as const,
  lessS: 3,
  leastS: 12,
  /** the round's word is out, and the phones have the other team's: singing starts by itself after this (the first
   *  round's later: whoever didn't start the game hasn't heard how it goes) */
  readyMs: 12_000,
  firstMs: 20_000,
  /** a different word, this many times a round */
  swaps: 3,
  /** songs to sing from, on the phones of the team whose turn it is: this many, others with every line, and others again
   *  this often a line (Steve on Dec 25: "确保每次都有提示三首歌"; till then once a round, when asked) */
  hints: 3,
  others: 3,
  /** one of them listened to ("点一下也可以听一下这首歌高潮的片段"): the line has this much longer, for this many of them */
  hearMs: 10_000,
  hears: 3,
  /** 「不算」 shows this long, and can't be said again before */
  nopeMs: 3500,
  /** the word was sung and the turn passed on at once: it can still be called this long */
  lateMs: 9000,
  /** the last round's end is looked at this long before the match's */
  lookMs: 7000,
  /** the words someone sets themselves, characters at most */
  sayMax: 10,
  banMax: 12,
};
export type RelayPace = keyof typeof RELAY.paces;
export type Side = "a" | "b";
export const other = (x: Side): Side => (x === "a" ? "b" : "a");

/** Why a round ended: the word was sung, or nobody sang in time. */
export type RelayOut = { side: Side; who: string; why: "ban" | "time"; by?: string; at: number };

/** A song with the word in it, to sing from: and its half minute on Apple Music (id, path, shop, the second its best part starts). */
export type RelaySong = { t: string; a: string; id?: number; p?: string; s?: string; at?: number };
const keyOf = (x: RelaySong) => (x.id ? String(x.id) : x.t);

export type RelayState = {
  at: "ready" | "sing" | "out" | "over";
  /** a new one with each match, for whoever draws it */
  id: string;
  by: string;
  /** red and blue, in the order they sing */
  teams: Record<Side, string[]>;
  deck: RelayDeck;
  pace: RelayPace;
  /** rounds to win, and won so far */
  win: number;
  score: Record<Side, number>;
  round: number;
  /** the round's word, and what's meant by it when it's a kind of thing (颜色, 地名) */
  say: string;
  about?: T;
  card: string;
  /** what each team mustn't sing: never sent to that team, nor to the big screen, till the round is over */
  bans: Record<Side, string>;
  /** whose turn, who sings, since when and till when (server time; `till` 0: the words are being read) */
  turn: Side;
  who: string;
  from: number;
  till: number;
  /** lines sung this round, and the most in one round tonight */
  chain: number;
  best: number;
  /** how many times each has sung this match: whoever sang least is next, unless the other team picks; and each
   *  team's last (not picked twice running, with someone else there) */
  sung: Record<string, number>;
  last: Record<Side, string>;
  /** the line before this one: the word in it can still be called for a moment */
  prev: { side: Side; who: string; at: number } | null;
  /** came later, or were watching: into the smaller team as the next round starts */
  late: string[];
  swaps: number;
  /** the songs this line's team can sing from, which of them were listened to (`by` whom, last), and in this line: how
   *  many songs gave it time, how often they asked for others */
  help: { side: Side; songs: RelaySong[]; heard: number[]; used: number; more: number; by?: string; at?: number } | null;
  /** the ones already given this round */
  given?: string[];
  nope: { by: string; at: number } | null;
  out: RelayOut | null;
  /** the cards already seen, so none comes twice in a night */
  seen: string[];
  /** the song was playing when the game began: it plays on after */
  held: boolean;
};

/** What a phone or the big screen is told: a team's own word is left out while it can still be sung. */
export type RelayView = Omit<RelayState, "bans" | "seen" | "help" | "held" | "given"> & { bans: Partial<Record<Side, string>>; help: { side: Side; songs?: RelaySong[]; heard?: number[]; used?: number; more?: number; by?: string; at?: number } | null };

export const sideOf = (r: Pick<RelayState, "teams">, pid: string): Side | null => (r.teams.a.includes(pid) ? "a" : r.teams.b.includes(pid) ? "b" : null);

/** How long a line has, in ms: less each time round both teams. */
export const lineMs = (pace: RelayPace, chain: number): number => Math.max(RELAY.leastS, RELAY.paces[pace] - Math.floor(chain / 2) * RELAY.lessS) * 1000;

/** Whether a card is for this day of the year (12-24 at home: UTC-7 all year). */
export function inDate(c: Pick<RelayCard, "from" | "to">, now: number): boolean {
  if (!c.from || !c.to) return true;
  const d = new Date(now - 7 * 3600_000);
  const at = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  const a = c.from[0] * 100 + c.from[1];
  const b = c.to[0] * 100 + c.to[1];
  return a <= b ? at >= a && at <= b : at >= a || at <= b;
}

/** A card nobody has seen tonight (all seen: any but the last), a season's own first when it's its time. */
export function dealCard(deck: RelayDeck, seen: string[], now: number, api: Pick<Api, "int">): RelayCard {
  const all = RELAY_CARDS[deck].filter((c) => inDate(c, now));
  const fresh = all.filter((c) => !seen.includes(`${deck}:${c.id}`));
  // (a season's: one of the first few of the night)
  const season = fresh.filter((c) => c.from);
  if (season.length && seen.length > 0 && api.int(3) === 0) return season[api.int(season.length)];
  const from = fresh.length ? fresh : all.filter((c) => `${deck}:${c.id}` !== seen.at(-1));
  return from[api.int(from.length)];
}

/** Two of a card's words, one for each team: its two commonest half as often as the rest. */
export function dealBans(c: Pick<RelayCard, "bans">, api: Pick<Api, "int">): [string, string] {
  const hat = c.bans.flatMap((b, i) => (i < c.bans.length - 2 ? [b, b] : [b]));
  const one = hat[api.int(hat.length)];
  const rest = hat.filter((b) => b !== one);
  return [one, rest[api.int(rest.length)]];
}

/** Who the other team may pick to sing next for `side`: anyone but whoever just did (alone in it, them). */
export const pickable = (r: Pick<RelayState, "teams" | "last">, side: Side): string[] => (r.teams[side].length > 1 ? r.teams[side].filter((p) => p !== r.last[side]) : r.teams[side]);

/** Who sings next for a team: whoever has sung least this match, in the team's order; someone whose phone is on first. */
export function nextFor(r: Pick<RelayState, "teams" | "sung" | "last">, side: Side, api: Pick<Api, "online">): string {
  const team = pickable(r, side);
  const here = team.filter((p) => api.online(p));
  const from = here.length ? here : team;
  let pick = from[0] ?? "";
  for (const p of from) if ((r.sung[p] ?? 0) < (r.sung[pick] ?? 0)) pick = p;
  return pick;
}

/** A word in a song's name: a Chinese one anywhere in it, an English one by itself (star, stars; not start). */
const inName = (w: string) => {
  const plain = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return /^[\x20-\x7e]+$/.test(w) ? `(?<![a-z])${plain}(?:e?s)?(?![a-z])` : plain;
};

/** The first songs with a word in their name, `most` of them, from `[title, singer, …]`s: the team's forbidden one isn't in it. (For words someone set themselves; a card's own are looked up: relayHints.ts) */
export function helpFrom<S extends readonly [string, string, ...unknown[]]>(songs: Iterable<S>, say: string, like: string | undefined, ban: string, most = Infinity): { t: string; a: string; of: S }[] {
  const re = new RegExp(like ?? inName(say), "iu");
  const no = ban ? new RegExp(inName(ban), "iu") : null;
  const out: { t: string; a: string; of: S }[] = [];
  const have = new Set<string>();
  for (const of of songs) {
    const [t, a] = of;
    const name = t.replace(/[(（\[【].*$/u, "").trim();
    const low = name.toLowerCase();
    if (!name || have.has(low) || !re.test(name) || no?.test(name)) continue;
    have.add(low);
    if (out.push({ t: name, a, of }) >= most) break;
  }
  return out;
}

type Hints = Pick<RelayHelp, "hints">;

/** The team whose turn it is has songs to sing from: of the best known they haven't had this round, none with the word they mustn't sing in that line. */
function give(r: RelayState, its: Hints, api: Pick<Api, "shuffle">, more = 0, used = 0) {
  const all = its.hints(r, r.bans[r.turn]);
  let fresh = all.filter((x) => !r.given?.includes(keyOf(x)));
  if (fresh.length < RELAY.hints) {
    // (every one of them given: round again, the last few not at once)
    const last = r.given?.slice(-RELAY.hints) ?? [];
    fresh = all.filter((x) => !last.includes(keyOf(x)));
    if (fresh.length < RELAY.hints) fresh = all;
    r.given = [];
  }
  const songs = api.shuffle(fresh.slice(0, RELAY.hints * 3)).slice(0, RELAY.hints);
  r.given = [...(r.given ?? []), ...songs.map(keyOf)];
  r.help = { side: r.turn, songs, heard: [], used, more };
}

/** Into the smaller team (red, when they're even). */
function into(r: RelayState, pid: string) {
  if (sideOf(r, pid)) return;
  const side: Side = r.teams.a.length <= r.teams.b.length ? "a" : "b";
  if (r.teams[side].length < RELAY.teamMax) r.teams[side] = [...r.teams[side], pid];
}

/** A round begins: its word, what each team mustn't sing, and who goes first. */
function deal(r: RelayState, first: Side, api: Api) {
  for (const pid of r.late) if (api.has(pid)) into(r, pid);
  r.late = [];
  const c = dealCard(r.deck, r.seen, api.now, api);
  const [a, b] = dealBans(c, api);
  r.seen = [...r.seen.slice(-200), `${r.deck}:${c.id}`];
  r.card = c.id;
  r.say = c.say;
  if (c.about) r.about = c.about;
  else delete r.about;
  r.bans = { a, b };
  ready(r, first, api);
}

/** The words are out: read for a moment, then `first` sings. */
function ready(r: RelayState, first: Side, api: Api) {
  r.at = "ready";
  r.turn = first;
  r.who = nextFor(r, first, api);
  r.from = api.now;
  r.till = api.now + (r.round === 1 ? RELAY.firstMs : RELAY.readyMs);
  r.chain = 0;
  r.given = [];
  r.nope = null;
  r.out = null;
  r.prev = null;
  r.help = null;
  api.timer("relay", r.till);
}

/** `who` sings for `side`, from now, with three songs to sing from. */
function sing(r: RelayState, side: Side, who: string, api: Api, its: Hints) {
  r.at = "sing";
  r.turn = side;
  r.who = who;
  r.from = api.now;
  r.till = api.now + lineMs(r.pace, r.chain);
  r.nope = null;
  r.out = null;
  give(r, its, api);
  api.timer("relay", r.till);
}

/** The line was sung: the other team's turn, `to` picked by whoever sang (else whoever has sung least). */
function sung(r: RelayState, to: unknown, api: Api, its: Hints) {
  r.sung[r.who] = (r.sung[r.who] ?? 0) + 1;
  r.last[r.turn] = r.who;
  r.prev = { side: r.turn, who: r.who, at: api.now };
  r.chain += 1;
  r.best = Math.max(r.best, r.chain);
  const side = other(r.turn);
  sing(r, side, typeof to === "string" && pickable(r, side).includes(to) ? to : nextFor(r, side, api), api, its);
}

/** The round is over: `r.turn`'s team sang what it mustn't, or had nothing to sing. */
function lost(r: RelayState, why: RelayOut["why"], by: string | undefined, api: Api) {
  const won = other(r.turn);
  r.at = "out";
  r.out = { side: r.turn, who: r.who, why, ...(by ? { by } : {}), at: api.now };
  r.score[won] += 1;
  r.help = null;
  r.nope = null;
  r.prev = null;
  // (the match: looked at for a moment, then said)
  if (r.score[won] >= r.win) api.timer("relay", api.now + RELAY.lookMs);
  else api.clear("relay");
}

const cleanWord = (v: unknown, max: number) => (typeof v === "string" ? Array.from(v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, "").replace(/\s+/g, " ").trim()).slice(0, max).join("") : "");

export type RelayDo = { do?: unknown; [k: string]: unknown };
/** What the booth does for the game: hold the music and let it go on, songs for the round's word (without `ban` in the line it's in), the best known first. */
export type RelayHelp = { hold: () => boolean; go: () => void; hints: (r: Pick<RelayState, "deck" | "card" | "say">, ban: string) => RelaySong[]; filter: (text: string) => string; past: RelayPast };
/** Tonight's games before this one: the cards seen, and the longest round. */
export type RelayPast = { seen: string[]; best: number };

/**
 * What a phone pressed. The new state (null: the game is over and gone), or undefined: nothing changed.
 * `r`: the game going on, if there is one.
 */
export function relayAct(r: RelayState | null, pid: string, g: RelayDo, api: Api, its: RelayHelp): RelayState | null | undefined {
  if (g.do === "start") {
    if (r && r.at !== "over") return undefined;
    const team = (v: unknown, not: string[] = []) => (Array.isArray(v) ? [...new Set(v.filter((p): p is string => typeof p === "string" && api.has(p) && !not.includes(p)))].slice(0, RELAY.teamMax) : []);
    const a = team(g.a);
    const b = team(g.b, a);
    if (a.length < RELAY.teamMin || b.length < RELAY.teamMin) return undefined;
    const pace: RelayPace = g.pace === "slow" || g.pace === "quick" ? g.pace : "usual";
    const n: RelayState = {
      at: "ready",
      id: `r${api.now.toString(36)}${api.int(1296).toString(36)}`,
      by: pid,
      teams: { a, b },
      deck: g.deck === "en" ? "en" : "zh",
      pace,
      win: RELAY.wins.find((w) => w === g.win) ?? 2,
      score: { a: 0, b: 0 },
      round: 1,
      say: "",
      card: "",
      bans: { a: "", b: "" },
      turn: "a",
      who: "",
      from: 0,
      till: 0,
      chain: 0,
      best: its.past.best,
      sung: {},
      last: { a: "", b: "" },
      prev: null,
      late: [],
      swaps: RELAY.swaps,
      help: null,
      nope: null,
      out: null,
      seen: its.past.seen,
      held: r?.held || its.hold(),
    };
    deal(n, api.int(2) ? "a" : "b", api);
    return n;
  }
  if (!r) return undefined;
  const mine = sideOf(r, pid);
  const host = api.isHost(pid);
  switch (g.do) {
    case "stop":
      api.clear("relay");
      if (r.held) its.go();
      return null;
    case "swap":
      // (before anyone sings: a word nobody has a song for goes back)
      if (r.at !== "ready" || r.swaps < 1) return undefined;
      deal(r, r.turn, api);
      r.swaps -= 1;
      return r;
    case "set": {
      // someone in neither team sets the words themselves, as the page's 主持人 does
      if (r.at !== "ready" || mine) return undefined;
      const [say, a, b] = [cleanWord(g.say, RELAY.sayMax), cleanWord(g.a, RELAY.banMax), cleanWord(g.b, RELAY.banMax)].map(its.filter);
      if (!say || !a || !b) return undefined;
      r.card = "";
      r.say = say;
      delete r.about;
      r.bans = { a, b };
      ready(r, r.turn, api);
      return r;
    }
    case "go":
      if (r.at !== "ready") return undefined;
      sing(r, r.turn, r.who, api, its);
      return r;
    case "sung":
      // (whoever sang, or their team for them: a finger free of the mic; the host for a phone that died)
      if (r.at !== "sing" || (mine !== r.turn && !host) || g.who !== r.who) return undefined;
      sung(r, g.to, api, its);
      return r;
    case "caught": {
      // (the other team, who know the word, or anyone watching; the line before too, for a moment: whoever sang it
      // may have passed the turn on fast)
      if (r.at !== "sing") return undefined;
      const p = r.prev;
      if (mine !== r.turn && g.who === r.who) {
        lost(r, "ban", pid, api);
        return r;
      }
      if (!p || mine === p.side || g.who !== p.who || api.now - p.at > RELAY.lateMs) return undefined;
      r.turn = p.side;
      r.who = p.who;
      r.sung[p.who] = Math.max(0, (r.sung[p.who] ?? 0) - 1);
      r.chain = Math.max(0, r.chain - 1);
      lost(r, "ban", pid, api);
      return r;
    }
    case "nope":
      if (r.at !== "sing" || mine === r.turn || (r.nope && api.now - r.nope.at < RELAY.nopeMs)) return undefined;
      r.nope = { by: pid, at: api.now };
      return r;
    case "help": {
      // (others: none of the three will do)
      const more = r.help?.more ?? 0;
      if (r.at !== "sing" || mine !== r.turn || more >= RELAY.others) return undefined;
      give(r, its, api, more + 1, r.help?.used);
      return r;
    }
    case "hear": {
      // one of them listened to: the line waits for it, once a song, three songs at most
      const h = r.help;
      const i = g.i;
      if (r.at !== "sing" || mine !== r.turn || !h || typeof i !== "number" || !h.songs[i] || h.heard?.includes(i)) return undefined;
      h.heard = [...(h.heard ?? []), i];
      if ((h.used ?? 0) >= RELAY.hears) return r;
      h.used = (h.used ?? 0) + 1;
      h.by = pid;
      h.at = api.now;
      r.till += RELAY.hearMs;
      api.timer("relay", r.till);
      return r;
    }
    case "undo": {
      // (it wasn't sung after all, or it was, and nobody pressed: the round goes on with the other team)
      if (r.at !== "out" || !r.out || (mine === r.out.side && !host)) return undefined;
      r.score[other(r.out.side)] -= 1;
      sung(r, null, api, its);
      return r;
    }
    case "join":
      // (they may know both words now: in from the next round)
      if (mine || r.late.includes(pid) || !api.has(pid)) return undefined;
      if (r.at === "over") into(r, pid);
      else r.late = [...r.late, pid];
      return r;
    case "next": {
      if (r.at !== "out" || !r.out || r.score[other(r.out.side)] >= r.win) return undefined;
      r.round += 1;
      r.swaps = RELAY.swaps;
      // (whoever lost goes first)
      deal(r, r.out.side, api);
      return r;
    }
  }
  return undefined;
}

/** The game's timer: reading is over, a line's time is up, or the last round has been looked at. True: something changed. */
export function relayTimer(r: RelayState, api: Api, its: Hints): boolean {
  if (r.at === "ready") sing(r, r.turn, r.who, api, its);
  else if (r.at === "sing") lost(r, "time", undefined, api);
  else if (r.at === "out" && r.out && r.score[other(r.out.side)] >= r.win) r.at = "over";
  else return false;
  return true;
}

/** Someone left the table: out of their team; their line is the next one's; a team with nobody left ends the game (null). */
export function relayLeave(r: RelayState, pid: string, api: Api, its: Pick<RelayHelp, "go" | "hints">): RelayState | null {
  const side = sideOf(r, pid);
  r.late = r.late.filter((p) => p !== pid);
  if (!side) return r;
  r.teams[side] = r.teams[side].filter((p) => p !== pid);
  if (r.at === "over") return r;
  if (!r.teams[side].length) {
    api.clear("relay");
    if (r.held) its.go();
    return null;
  }
  if (r.who === pid && r.at !== "out") {
    r.who = nextFor(r, side, api);
    if (r.at === "sing") sing(r, side, r.who, api, its);
  }
  return r;
}

/** What `pid` may know: `seat`, they sit at this table (a big screen doesn't, and shows nobody's word). */
export function relayView(r: RelayState, pid: string, seat: boolean): RelayView {
  const { bans, seen: _seen, help, held: _held, given: _given, ...rest } = r;
  const mine = sideOf(r, pid);
  const told: Partial<Record<Side, string>> = {};
  if (r.at === "out" || r.at === "over") Object.assign(told, bans);
  else if (seat) for (const side of ["a", "b"] as const) if (mine !== side) told[side] = bans[side];
  // (the songs for whoever sings from them; everyone's told that one's being listened to, or the clock would seem to run back.
  // `helps`: a page from before Dec 25 looks for it)
  const { songs, ...about } = help ?? { songs: [] };
  return { ...rest, ...{ helps: { a: 0, b: 0 } }, bans: told, help: help && ({ ...about, ...(mine === help.side ? { songs } : {}) } as RelayView["help"]) };
}
