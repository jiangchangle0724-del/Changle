import { COMMANDS, commandText, fateText, offerThree, OWN_MAX, ownText, seasonOf, type Command, type Heat } from "../../../data/king";
import { danceById, DANCERS, danceText } from "../../../data/kingDance";
import type { Play } from "../../../data/kingKit";
import { isWay, RACERS, showId, showPlay, showText, type Show } from "../../../data/kingShow";
import { isList } from "../../../data/records";
import { fill, type T } from "../../../i18n";
import { crew, due, readsOf, recordFor } from "../../kingPlay";
import type { GameAction, KingDancing, KingOffer, KingView } from "../../protocol";
import { clean, intIn, range, t, type Api, type GameDef } from "../api";
import { begin, end, gone, mayDraw, play, seen, tick, type Had, type Turn } from "./kingPlay";

/** The crown is in the air this long after a revolt before anyone's told to drink (with a big screen at the table it's down on the phones a second after that one: party/king/behind.ts). */
export const KING_TOSS_MS = 4400;

type S = {
  /** 2 since King's Game 2.0; a game saved before that has none (`mend`) */
  v?: 2;
  phase: "deal" | "crown" | "command";
  round: number;
  /** every deal, a round dealt again too */
  deal: number;
  at: number;
  tokens: Record<string, number | "K">;
  /** the slip nobody took: the king's own number, and nobody looks */
  spare: number;
  slots: Record<string, number>;
  pulled: string[];
  ready: string[];
  king: string | null;
  last: string | null;
  heat: Heat;
  /** the orders offered (ids), those given tonight, and those offered tonight */
  offer: string[];
  used: string[];
  seen: string[];
  /** what the phones at this table have heard on other nights (ids): those come after all the others */
  met?: string[];
  /** whether each phone here reads Chinese, as it says itself: a race for songs is over ones its racers know */
  reads?: Record<string, boolean>;
  /** `fate`: where the reels stop, for an order left to them (thrown when it's given, told when they've turned) */
  /** `dance`, `show`: one the king picked himself; `all`: everyone's called */
  cmd: { c?: string | number; own?: string; dance?: string; show?: Show; all?: true; nums: number[]; fate?: number[] } | null;
  /** 一起跳: the stage is up (KingView.dance) */
  dance?: { at: number; by: string; tv?: boolean; quick?: boolean; skip?: boolean; off?: boolean; say?: KingDancing } | null;
  /** a turn of another game, on or just over (KingView.play), and what has been drawn and played tonight */
  play?: Turn | null;
  had?: Had;
  stepped: Record<string, string>;
  refused: string[];
  revolt: { who: string; wins: boolean; at: number } | null;
  crowns: Record<string, number>;
};

const REFUSE = t("国王游戏：抗旨不遵", "King's Game: defied the king");
const LOST = t("国王游戏：造反失败", "King's Game: the revolt failed");
const OVERTHROWN = t("国王游戏：造反成功", "King's Game: overthrown");
const UNSEEN = t("国王游戏：没人猜中", "King's Game: nobody guessed it");
const OUTSUNG = t("国王游戏：抢歌名输了", "King's Game: lost the race");
const OUTDONE = t("国王游戏：国王输了", "King's Game: the king lost his bet");
/** How it came out is read first, then whoever pays for it is told (the curtain's still opening: party/king/play/). */
export const KING_DUE_MS = 2400;

const byId = new Map(COMMANDS.map((c) => [c.id, c]));
const orderOf = (c: string | number | undefined): Command => (typeof c === "string" ? byId.get(c) : COMMANDS[(c ?? 0) % COMMANDS.length]) ?? COMMANDS[0];

/** A game saved by the version before: the same hand goes on, with what's new filled in. */
function mend(s: S) {
  if (s.v === 2) return s;
  s.v = 2;
  s.deal ??= s.round ?? 1;
  s.at ??= 0;
  s.spare ??= Object.keys(s.tokens ?? {}).length;
  s.slots ??= Object.fromEntries((s.pulled ?? []).map((id, i) => [id, i]));
  s.last ??= null;
  s.heat ??= 2;
  s.offer ??= [];
  s.used ??= [];
  s.seen ??= [];
  s.revolt ??= null;
  s.crowns ??= {};
  // (people owned up to their numbers one by one then; now they're found)
  if (s.cmd) for (const n of s.cmd.nums) s.stepped[String(n)] ??= holder(s, n) ?? "";
  return s;
}

function deal(s: S, api: Api) {
  const ids = api.ids();
  // whoever has worn it less tonight is likelier now (never certain: nobody can count it out)
  const least = Math.min(...ids.map((id) => s.crowns[id] ?? 0));
  const weight = ids.map((id) => 0.45 ** ((s.crowns[id] ?? 0) - least));
  let at = api.rand() * weight.reduce((a, b) => a + b, 0);
  let k = ids.findIndex((_, i) => (at -= weight[i]) < 0);
  if (k < 0) k = 0;
  const nums = api.shuffle(range(ids.length).map((i) => i + 1));
  s.tokens = {};
  ids.forEach((id, i) => (s.tokens[id] = i === k ? "K" : nums.pop()!));
  s.spare = nums.pop() ?? 1;
  s.slots = {};
  s.pulled = [];
  s.ready = [];
  s.last = s.king ?? s.last;
  s.king = null;
  s.cmd = null;
  s.dance = null;
  drop(s, api);
  s.offer = [];
  s.stepped = {};
  s.refused = [];
  s.revolt = null;
  s.phase = "deal";
  s.deal += 1;
  s.at = api.now;
}

/**
 * How many numbers there are: everyone but the king holds one, and the king's own lies in the cup. As
 * many as sat down to this hand: when someone has left it since, the others' numbers don't move.
 */
const count = (s: S) => Math.max(Object.keys(s.tokens).length, s.spare, ...Object.values(s.tokens).map((x) => (x === "K" ? 0 : x)));

function offer(s: S, api: Api) {
  const three = offerThree(s.heat, Math.min(3, count(s)), [...s.used, ...s.seen], () => api.rand(), seasonOf(api.now), s.met);
  s.offer = three.map((c) => c.id);
  // (a night's worth: what a king passed over doesn't come back a few rounds later)
  s.seen = [...s.seen, ...s.offer].slice(-240);
}

function take(s: S, pid: string, want: number | null) {
  const gone = new Set(Object.values(s.slots));
  const free = range(count(s) + 1).filter((i) => !gone.has(i));
  // two hands on one slip: the second gets the one beside it
  const slot = want === null ? free[0] : free.sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
  s.slots[pid] = slot ?? 0;
  s.pulled.push(pid);
}

function crown(s: S, api: Api) {
  // whoever hadn't pulled one is handed one: everyone has to know their number
  for (const id of Object.keys(s.tokens)) if (!s.pulled.includes(id)) take(s, id, null);
  const king = Object.keys(s.tokens).find((id) => s.tokens[id] === "K") ?? null;
  s.king = king;
  if (king) s.crowns[king] = (s.crowns[king] ?? 0) + 1;
  s.phase = "crown";
  s.at = api.now;
  offer(s, api);
}

/** Who holds a number; the slip left over is the king's, and so is one whose holder has gone home. */
function holder(s: S, n: number): string | null {
  return Object.keys(s.tokens).find((id) => s.tokens[id] === n) ?? s.king;
}

function issue(s: S, cmd: NonNullable<S["cmd"]>, api: Api) {
  s.cmd = cmd;
  s.dance = null;
  drop(s, api);
  const reels = typeof cmd.c === "string" ? byId.get(cmd.c)?.fate?.reels : undefined;
  if (reels) cmd.fate = reels.map((reel) => api.int(reel.length));
  const given = cmd.dance ? `dn-${cmd.dance}` : cmd.show ? undefined : cmd.c;
  if (typeof given === "string") s.used = [...s.used, given].slice(-120);
  s.offer = [];
  s.refused = [];
  s.revolt = null;
  s.phase = "command";
  s.at = api.now;
  // (the lamps find them on every screen; nobody has to own up)
  s.stepped = {};
  for (const n of cmd.nums) {
    const id = holder(s, n);
    if (id) s.stepped[String(n)] = id;
  }
}

/** The numbers a king may call: whole, on the table, no two alike. */
function numbers(s: S, raw: unknown, want: number | null, most = 3): number[] | null {
  if (!Array.isArray(raw)) return null;
  const out: number[] = [];
  for (const x of raw.slice(0, most)) {
    const n = intIn(x, 1, count(s));
    if (n === null || n !== Number(x) || out.includes(n)) return null;
    out.push(n);
  }
  return out.length && (want === null || out.length === want) ? out : null;
}

/** Every number there is: everyone dances, the king (whose own is among them) too. */
const everyone = (s: S) => range(count(s)).map((i) => i + 1);
/** The dance an order asks for. */
const danceOf = (cmd: S["cmd"]) => (cmd && cmd.own === undefined ? (cmd.dance ?? (cmd.c === undefined ? undefined : orderOf(cmd.c).dance)) : undefined);

/** The order's words with their blanks, as this table says them (its own penalty can change mid-round). */
function words(s: S, custom: boolean): T | null {
  if (!s.cmd) return null;
  if (s.cmd.own !== undefined) return ownText(s.cmd.own, s.cmd.nums.length);
  const picked = danceById(s.cmd.dance);
  if (picked) return danceText(picked, s.cmd.all ? "all" : s.cmd.nums.length);
  if (s.cmd.show) return showText(s.cmd.show, s.cmd.all ? "all" : s.cmd.nums.length, custom);
  const c = orderOf(s.cmd.c);
  return c.fate ? fateText(c.fate, s.cmd.fate ?? []) : commandText(c, custom);
}

/** What goes with the words: the picture it had among the three and the country it comes from, or that they're the king's own. */
const about = (cmd: NonNullable<S["cmd"]>) => {
  if (cmd.own !== undefined) return { own: true };
  const dance = danceOf(cmd);
  if (cmd.dance) return { id: `dn-${cmd.dance}`, toy: "dance", dance, ...(cmd.all ? { all: true } : {}) };
  if (cmd.show) return { id: showId(cmd.show), toy: cmd.show.game, play: playOf(cmd), ...(cmd.all ? { all: true } : {}) };
  const { id, toy, from, fate, zh, en, all, play } = orderOf(cmd.c);
  return { id, toy, ...(dance ? { dance } : {}), ...(play ? { play } : {}), ...(all ? { all: true } : {}), ...(from ? { from } : {}), ...(fate ? { fate: { tease: { zh, en }, reels: fate.reels, at: fate.reels.map((_, i) => cmd.fate?.[i] ?? 0) } } : {}) };
};

/** The ones called, as they were found (one who has left since isn't there any more). */
const called = (s: S) => (s.cmd ? s.cmd.nums.map((n) => ({ n, id: s.stepped[String(n)] })).filter((c) => !!c.id) : []);

const offered = (id: string, custom: boolean): KingOffer => {
  const c = orderOf(id);
  return { id: c.id, text: commandText(c, custom), people: c.people, heat: c.heat, toy: c.toy, ...(c.from ? { from: c.from } : {}), ...(c.fate ? { fate: true } : {}), ...(c.dance ? { dance: c.dance } : {}), ...(c.play ? { play: c.play } : {}), ...(c.all ? { all: true } : {}) };
};

/** The turn of another game an order asks for. */
function playOf(cmd: S["cmd"]): Play | undefined {
  if (!cmd || cmd.own !== undefined || cmd.dance) return undefined;
  return cmd.show ? showPlay(cmd.show, cmd.all ? "all" : cmd.nums.length) : cmd.c === undefined ? undefined : orderOf(cmd.c).play;
}

/** The king runs it, or the host for him. */
const runs = (s: S, api: Api) => (pid: string) => pid === s.king || api.isHost(pid);

/** Whatever's on comes off: a new round, another order. */
function drop(s: S, api: Api) {
  if (!s.play) return;
  end(s.play, (s.had ??= { words: [], songs: [] }), api, true);
  s.play = null;
  api.resetStrokes();
}

/** 开画, 开抢: the other game comes up, for the ones called who are still up for it. */
function start(s: S, pid: string, api: Api) {
  const rule = playOf(s.cmd);
  if (!rule || !s.cmd || s.phase !== "command" || s.play?.s) return;
  const up = called(s)
    .map((c) => c.id)
    .filter((id) => api.has(id) && !s.refused.includes(id));
  const who = crew(rule, up, api.ids(), s.cmd.all ? "all" : s.cmd.nums.length);
  if (!who) return;
  const rec = rule.game === "tune" ? { rec: rule.rec ?? recordFor(readsOf(who, s.reads), new Date(api.now - 7 * 3600e3), () => api.rand()) } : {};
  s.play = begin({ ...rule, ...rec }, { called: up, who, ...(s.cmd.all ? { all: true } : {}) }, (s.had ??= { words: [], songs: [] }), pid, runs(s, api), api);
}

/** It's over: whoever the order says pays, pays. */
function reckon(s: S, api: Api) {
  const p = s.play;
  if (!p?.over) return;
  const { pays, king } = due(p.rule, p.over);
  const kind = p.rule.pay === 2 ? "two" : "sip";
  if (pays.length) api.penalty(pays, kind, p.rule.game === "draw" ? UNSEEN : OUTSUNG, { delay: KING_DUE_MS });
  if (king && s.king && api.has(s.king)) api.penalty([s.king], p.rule.king === 2 ? "two" : "sip", OUTDONE, { delay: KING_DUE_MS });
}

/** A show the king picked himself, as his phone says it. */
function showOf(raw: unknown): Show | null {
  const x = raw as { game?: unknown; way?: unknown; rec?: unknown } | null | undefined;
  if (x?.game === "draw" && isWay(x.way)) return { game: "draw", way: x.way };
  if (x?.game === "tune" && typeof x.rec === "string" && isList(x.rec)) return { game: "tune", rec: x.rec };
  return null;
}

/** Whichever screen has the dance says how it's going. True when that's news. */
function dancing(s: S, g: Record<string, unknown>): boolean {
  const say = (["learn", "dance", "over"] as const).find((x) => x === g.say);
  if (!say || !s.dance || s.dance.off || s.phase !== "command" || g.at !== s.dance.at || s.dance.say === say || s.dance.say === "over") return false;
  s.dance.say = say;
  return true;
}

export const king: GameDef<S> = {
  id: "king",
  min: 3,
  init(api) {
    const s: S = {
      v: 2,
      phase: "deal",
      round: 1,
      deal: 0,
      at: api.now,
      tokens: {},
      spare: 1,
      slots: {},
      pulled: [],
      ready: [],
      king: null,
      last: null,
      heat: 2,
      offer: [],
      used: [],
      seen: [],
      cmd: null,
      stepped: {},
      refused: [],
      revolt: null,
      crowns: {},
    };
    deal(s, api);
    return s;
  },

  act(s, pid, g, api) {
    mend(s);
    const host = api.isHost(pid);
    const rules = pid === s.king || host;
    switch (g.x) {
      case "pull": {
        if (s.phase !== "deal" || s.tokens[pid] === undefined || s.pulled.includes(pid)) return;
        take(s, pid, intIn(g.slot, 0, count(s)));
        return;
      }
      case "ready": {
        if (s.phase !== "deal" || !s.pulled.includes(pid) || s.ready.includes(pid)) return;
        s.ready.push(pid);
        if (Object.keys(s.tokens).every((id) => s.ready.includes(id) || !api.has(id))) crown(s, api);
        return;
      }
      case "force": {
        if (!host || s.phase !== "deal") return;
        crown(s, api);
        return;
      }
      case "heat": {
        const n = intIn(g.n, 1, 3) as Heat | null;
        // before there's a king, the host sets it; then whoever wears the crown
        if (n === null || n === s.heat || !rules || s.phase === "command") return;
        s.heat = n;
        if (s.phase === "crown") offer(s, api);
        return;
      }
      case "reroll": {
        if (s.phase !== "crown" || !rules) return;
        offer(s, api);
        return;
      }
      case "issue": {
        if (s.phase !== "crown" || !rules) return;
        // his own words (or none: he says it out loud)
        if (typeof g.own === "string") {
          const nums = numbers(s, g.nums, null);
          if (nums) issue(s, { own: clean(g.own, OWN_MAX), nums }, api);
          return;
        }
        // a dance of his own choosing, for one to six of them or for everyone
        const dance = typeof g.dance === "string" ? danceById(g.dance) : undefined;
        if (dance) {
          const nums = g.all === true ? everyone(s) : numbers(s, g.nums, null, DANCERS);
          if (nums) issue(s, { dance: dance.id, nums, ...(g.all === true ? { all: true as const } : {}) }, api);
          return;
        }
        // a turn of another game, the same: one or two for a drawing, up to six or everyone for a race
        const show = showOf(g.show);
        if (show) {
          const all = show.game === "tune" && g.all === true;
          const nums = all ? everyone(s) : numbers(s, g.nums, null, show.game === "tune" ? RACERS : 2);
          if (nums) issue(s, { show, nums, ...(all ? { all: true as const } : {}) }, api);
          return;
        }
        const c = typeof g.id === "string" && s.offer.includes(g.id) ? byId.get(g.id) : undefined;
        const nums = c && (c.all ? everyone(s) : numbers(s, g.nums, c.people));
        if (c && nums) issue(s, { c: c.id, nums }, api);
        return;
      }
      // 开跳: the stage comes up (or it's danced again); then on with the music, or enough of it
      case "dance": {
        if (s.phase !== "command" || !danceOf(s.cmd)) return;
        if (g.go === true) {
          if (rules && (!s.dance || s.dance.off || s.dance.say === "over")) s.dance = { at: api.now, by: pid, ...(g.tv === true ? { tv: true } : {}), ...(g.quick === true ? { quick: true } : {}) };
          return;
        }
        if (!s.dance) return;
        if (rules && g.skip === true) s.dance.skip = true;
        else if (rules && g.off === true) s.dance.off = true;
        // (a phone sent on to the TV is the big screen, and says so from a seat of its own)
        else if (s.dance.tv || pid === s.dance.by) dancing(s, g);
        return;
      }
      // another game's turn: up it comes (again, when they want their revenge), or it's called off
      case "play": {
        if (!rules) return;
        if (g.go === true) start(s, pid, api);
        else if (g.off === true && s.play?.s) end(s.play, (s.had ??= { words: [], songs: [] }), api, true);
        return;
      }
      // a move in that game
      case "in": {
        if (s.play?.s && g.g && typeof g.g === "object" && play(s.play, pid, g.g as GameAction, (s.had ??= { words: [], songs: [] }), runs(s, api), api)) reckon(s, api);
        return;
      }
      // a phone says which orders it has heard on other nights, and what it reads
      case "met": {
        if (typeof g.zh === "boolean") (s.reads ??= {})[pid] = g.zh;
        if (!Array.isArray(g.ids)) return;
        const known = g.ids.filter((x): x is string => typeof x === "string" && byId.has(x));
        s.met = [...new Set([...(s.met ?? []), ...known])];
        return;
      }
      // the old button, and the host's when the king has wandered off: any order, any numbers
      case "command": {
        if (s.phase !== "crown" || !rules) return;
        if (!s.offer.length) offer(s, api);
        const c = byId.get(s.offer[api.int(s.offer.length)])!;
        issue(s, { c: c.id, nums: c.all ? everyone(s) : api.shuffle(everyone(s)).slice(0, c.people) }, api);
        return;
      }
      case "step": {
        // (a page from before 2.0: they're all out already)
        return;
      }
      case "refuse": {
        const target = g.target === undefined ? pid : String(g.target);
        if (s.phase !== "command" || (target !== pid && !rules) || !api.has(target) || s.refused.includes(target)) return;
        // someone who was called; a king who called on himself can only laugh it off as one of them
        if (!called(s).some((c) => c.id === target)) return;
        s.refused.push(target);
        api.penalty([target], "sip", REFUSE);
        return;
      }
      case "revolt": {
        const target = g.target === undefined ? pid : String(g.target);
        if (s.phase !== "command" || (target !== pid && !rules) || !api.has(target) || s.refused.includes(target)) return;
        if (!s.king || target === s.king || !api.has(s.king) || !called(s).some((c) => c.id === target)) return;
        const wins = api.rand() < 0.5;
        s.refused.push(target);
        s.revolt = { who: target, wins, at: api.now };
        api.penalty([wins ? s.king : target], "two", wins ? OVERTHROWN : LOST, { delay: KING_TOSS_MS });
        return;
      }
      case "next": {
        if (s.phase === "deal" || !rules) return;
        s.round += 1;
        deal(s, api);
        return;
      }
      case "redeal": {
        if (!host) return;
        deal(s, api);
        return;
      }
    }
  },

  timer(s, key, data, api) {
    if (s.play?.s && key.startsWith("p:") && tick(s.play, key.slice(2), data, (s.had ??= { words: [], songs: [] }), runs(s, api), api)) reckon(s, api);
  },

  canStroke: (s, pid) => mayDraw(s.play, pid),

  watcherActs: ["dance"],
  // (the big screen plays the dance when there is one)
  screen(s, _sid, g) {
    return g.x === "dance" && dancing(s, g);
  },

  leave(s, pid, api) {
    mend(s);
    // (the phone the dance was on has gone, and the dance with it)
    if (s.dance?.by === pid && !s.dance.tv) s.dance.off = true;
    delete s.reads?.[pid];
    if (s.king === pid) {
      s.king = null;
      s.round += 1;
      deal(s, api);
      return;
    }
    // before anyone's king, the crown may be in the hand that just left: a new deal
    if (s.phase === "deal" && s.tokens[pid] === "K" && api.ids().length) {
      deal(s, api);
      return;
    }
    delete s.tokens[pid];
    delete s.slots[pid];
    s.pulled = s.pulled.filter((x) => x !== pid);
    s.ready = s.ready.filter((x) => x !== pid);
    for (const n of Object.keys(s.stepped)) if (s.stepped[n] === pid) delete s.stepped[n];
    if (s.play?.s && gone(s.play, pid, (s.had ??= { words: [], songs: [] }), runs(s, api), api)) reckon(s, api);
    if (s.phase === "deal" && Object.keys(s.tokens).length && Object.keys(s.tokens).every((id) => s.ready.includes(id))) crown(s, api);
  },

  view(s, pid, api): KingView {
    mend(s);
    const pulled = s.pulled.includes(pid);
    const raw = words(s, api.customPenalty);
    const nums = s.cmd?.nums ?? [];
    const vars = Object.fromEntries([..."abcdef"].map((k, i) => [k, nums[Math.min(i, nums.length - 1)] ?? 1]));
    const crowned = s.phase !== "deal";
    return {
      id: "king",
      phase: s.phase,
      round: s.round,
      inRound: Object.keys(s.tokens),
      ready: s.ready,
      pulledIds: s.pulled,
      king: crowned ? s.king : null,
      cmd: raw ? { text: { zh: fill(raw.zh, vars), en: fill(raw.en, vars) }, nums, raw, ...about(s.cmd!) } : null,
      stepped: s.stepped,
      refused: s.refused,
      myToken: pulled ? s.tokens[pid] ?? null : null,
      pulled,
      count: count(s),
      deal: s.deal,
      at: s.at,
      slots: s.slots,
      slips: count(s) + 1,
      heat: s.heat,
      offer: s.phase === "crown" && (pid === s.king || api.isHost(pid)) ? s.offer.map((id) => offered(id, api.customPenalty)) : null,
      called: called(s),
      dance: s.dance ?? null,
      play: s.play ? { at: s.play.at, game: s.play.rule.game, who: s.play.who, v: seen(s.play, pid, runs(s, api), api), ...(s.play.over ? { over: s.play.over } : {}) } : null,
      revolt: s.revolt,
      last: s.last,
    };
  },
};
