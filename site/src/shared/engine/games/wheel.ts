import { BUILT_IN, countHit, cutLabel, eachOf, mostHit, NO_LUCK, ours, ownId, OWN_TOYS, playSlice, putInBy, sliceLabel, takenBut, stampNote, wheelOf, widthOf, withLuck, WRITTEN, type Hits, type Luck, type OwnToy } from "../../../data/wheel";
import { cameDown, fallsOn, landed, lostAs, namesNext, wentRound, type Hads } from "../../../data/wheelNight";
import { forfeitOf, howTo, payOn, playOf, without, withRule, type Pay, type Ruled } from "../../../data/wheelPlays";
import { deal, readyOf, swap, type ReadyId } from "../../../data/wheelReady";
import { DARES, promptText, TRUTHS, type Heat } from "../../../data/truthDare";
import { maskDanmu } from "../../dj/danmu";
import type { WheelSliceKind, WheelSliceView, WheelView } from "../../protocol";
import { MIN_TRAVEL, mod, ringOf, SHOW, speedTo, turn, TURN_OVER, type Ring } from "../../wheelSpin";
import { clean, intIn, num, range, t as say, type Api, type GameDef } from "../api";

/**
 * 命运转盘 at an online table. A phone says how hard its wheel was flung and from where; the server
 * works out where that stops (shared/wheelSpin.ts: every phone and the big screen work out the same),
 * lets everyone see it land, and then does what the slice says. Once the penalty is out or the card is
 * done, the next person's turn comes by itself.
 *
 * 大家来写: everyone puts a slice or more on the wheel from their own phone. Nobody is told whose is
 * whose until the wheel stops on it; whoever wrote that one may then put a new one in its place.
 *
 * 小游戏, 立规矩 (data/wheelPlays.ts): the card says how it goes, the table plays, and whoever it catches says so on their
 * own phone, or whoever spun says it for them. A rule holds until its owner's next turn; anybody who hears it broken taps
 * it and says who. On a ready-made wheel what has come up makes room for something fresh before the next turn (`renew`).
 *
 * 掉线 is no way out (Steve, 2027-01-01: 「掉线的玩家好像不会被抽到？要让抽到，并且掉线的玩家会更有几率被抽到」): a phone
 * that has dropped keeps its turn, the wheel turns for it by itself, and until it is back its chances are double: an
 * extra turn a round (`after`), and a name twice as wide when a second spin picks who (`askFate`).
 */
type S = {
  turn: string;
  slices: WheelSliceView[];
  phase: WheelView["phase"];
  result: number | null;
  revealAt: number;
  prompt: number | null;
  promptKind: WheelView["promptKind"];
  /** the game or the rule on the card, and who has said so far that it caught them */
  play?: { id: string; pay: Pay; who: string; in: string[] } | null;
  /** what holds just now, and when somebody was last caught breaking it */
  rules?: Ruled[];
  broke?: number;
  /** the wheel on is this ready-made one; what has been up on it; which slice has just come up, and which one is fresh */
  ready?: ReadyId | null;
  seen?: string[];
  spent?: number | null;
  news?: number | null;
  tDeck: number[];
  dDeck: number[];
  /** the cards' heat: 1 mild, 2 spicy; the decks are of that heat (older rooms: mild) */
  heat?: Heat;
  spin?: WheelView["spin"];
  fate?: (NonNullable<WheelView["fate"]> & { to: number }) | null;
  doer?: string | null;
  who?: "self" | "fate";
  again?: boolean;
  luck?: Luck;
  /** tonight's spins, and how often each slice came up */
  spins?: number;
  hits?: Hits;
  /** what came down on everybody, by seat; when the first spin left the hand */
  had?: Hads;
  began?: number;
  /** 结束: when the host ended it, and how long it had gone on */
  over?: { at: number; ms: number } | null;
  /** which turn this is, so a timer left over from the last one does nothing */
  n?: number;
  /** who sat here, in order, when this turn began: whoever comes after one who leaves */
  order?: string[];
  /** 大家来写, while it's on: how many each puts in, and what is in from whom */
  write?: { each: number; got: Record<string, WheelSliceView[]> } | null;
  /** the wheel on is one the table wrote: whose each slice is, in the wheel's order (null: ours), and whether it has come up */
  by?: ({ pid: string; hit?: boolean } | null)[] | null;
  /** new slices waiting to go on with the next turn, one a person */
  fresh?: Record<string, WheelSliceView>;
  /** how many wheels this table has written */
  wrote?: number;
  /** where the disc stood after the last spin: one that starts by itself starts there */
  rest?: number;
  /** the wheel is about to turn by itself, for a phone that has dropped: in which turn, and when */
  auto?: { n: number; at: number } | null;
  /** an extra turn, of somebody whose phone has dropped: after whom the round goes on */
  cut?: string | null;
};

const KINDS: WheelSliceKind[] = ["drink", "safe", "truth", "dare", "again", "custom"];
/** What makes room for something fresh once it has come up. */
const PASSING: WheelSliceKind[] = ["game", "rule", "custom"];

/** After a penalty the phones show it full screen; after a card that is done there is nothing to look at. */
const NEXT_AFTER_PENALTY = 4500;
const NEXT_AFTER_CARD = 900;
/** Somebody's own words landed: a moment longer, for everyone to see whose they are. */
const SHOW_BY = 1000;
/** Everyone's are in: the last face lights up, then the disc turns over. */
const UP_AFTER = 1300;
/** It's the turn of somebody whose phone has dropped: everyone reads that, then the wheel turns for them. */
const AUTO_AFTER = 2600;
/** ...and one that drops in the middle of its turn may be back in a moment (a lock screen, a lift). */
const AUTO_GONE = 7000;
/** How much likelier the wheel picks a phone that has dropped than one that is here. */
const AWAY = 2;
/** A new rule is up this long for everyone to read; then the next turn comes by itself. */
const READ_RULE = 11_000;
/** Two people who hear the same slip at the same moment catch it once. */
const ONE_SLIP = 2500;

/** The wheel a table starts with: 经典, with other games on it every night. */
function dealt(s: S, api: Api) {
  s.slices = deal("classic", () => api.rand());
  s.ready = "classic";
  s.seen = [];
  s.spent = s.news = null;
}

const ringFor = (s: S): Ring => ringOf(s.slices.map(widthOf));

/** A slice's words as somebody typed them: one line, no invisible marks, no longer than a slice, the worst words starred out. */
const typed = (x: unknown) => maskDanmu(cutLabel(clean(typeof x === "string" ? x.replace(/[\p{C}\p{Z}\s]+/gu, " ") : "", 60)));

/** A slice as a phone puts it in: one of the wheel's own, a game or a rule, by its id, or a thing to do in their words (its toy is in the id). */
function putIn(raw: unknown): WheelSliceView | null {
  const r = (raw ?? {}) as { id?: unknown; label?: { zh?: unknown; en?: unknown } };
  const id = clean(r.id, 16);
  if (BUILT_IN.some((x) => x.id === id)) return ours(id);
  const play = playOf(id);
  if (play) return playSlice(play);
  const zh = typed(r.label?.zh);
  const en = typed(r.label?.en) || zh;
  if (!en) return null;
  const toy = /^own-([a-z]+)/.exec(id)?.[1] as OwnToy;
  return { id: `own-${OWN_TOYS.includes(toy) ? toy : "star"}`, kind: "custom", label: { zh: zh || en, en } };
}

/** What everyone put in goes onto the wheel. */
function turnUp(s: S, api: Api) {
  const got = s.write?.got ?? {};
  const put = api.ids().flatMap((pid) => (got[pid] ?? []).map((slice) => ({ slice, by: { pid } })));
  if (!put.length) return;
  const { slices, by } = wheelOf(put, (list) => api.shuffle(list));
  s.slices = slices;
  s.by = by;
  s.ready = null;
  s.wrote = (s.wrote ?? 0) + 1;
  s.write = null;
  start(s, s.turn, api);
}

/** Everyone whose phone is here has put theirs in: the disc turns over by itself in a moment. */
function allIn(s: S, api: Api) {
  const w = s.write;
  if (s.phase !== "write" || !w) return;
  const here = api.ids().filter((id) => api.online(id));
  if (here.length && here.every((id) => (w.got[id]?.length ?? 0) >= w.each)) api.timer("up", api.now + UP_AFTER, s.n ?? 0);
  else api.clear("up");
}

/** Whether `pid` may put a new slice in: one of theirs has come up, or they sat down after the writing. */
function due(s: S, pid: string): "hit" | "late" | null {
  if (!s.by || s.fresh?.[pid]) return null;
  const mine = s.by.filter((b) => b?.pid === pid);
  if (mine.some((b) => b!.hit)) return "hit";
  return !mine.length && s.slices.length < WRITTEN.most ? "late" : null;
}

/** The new ones go on between two turns: in the place of the one that came up, or as one more. */
function freshen(s: S) {
  if (!s.by || !s.fresh) return;
  const slices = [...s.slices];
  const by = [...s.by];
  for (const [pid, x] of Object.entries(s.fresh)) {
    const at = by.findIndex((b) => b?.pid === pid && b.hit);
    const i = at < 0 ? slices.length : at;
    if (i >= WRITTEN.most) continue;
    slices[i] = ownId(x, i);
    by[i] = { pid };
  }
  s.slices = slices;
  s.by = by;
  s.fresh = undefined;
}

/** 转过的换新: what has just come up on a ready-made wheel makes room for something nobody has seen tonight. */
function renew(s: S, api: Api) {
  const at = s.spent ?? null;
  s.spent = null;
  const next = at === null ? null : swap(s.ready, s.slices, at, s.seen ?? [], () => api.rand());
  s.news = next ? at : null;
  if (next) Object.assign(s, next);
}

/** A fresh turn: `who` spins. What they laid down the last time is over. */
function start(s: S, who: string, api: Api, again = false) {
  freshen(s);
  renew(s, api);
  s.rules = without(s.rules, who);
  s.play = null;
  s.turn = who;
  s.phase = "spin";
  s.result = null;
  s.prompt = null;
  s.promptKind = null;
  s.spin = null;
  s.fate = null;
  s.doer = null;
  s.again = again;
  s.n = (s.n ?? 0) + 1;
  s.order = api.ids();
  mind(s, api);
}

/** Somebody at the table has their phone here. */
const anyHere = (api: Api) => api.ids().some((id) => api.online(id));

/**
 * Whose turn it is has dropped off, and somebody else is here to see it: the wheel turns for them (or picks for them,
 * 指定一人喝). Nobody here at all: it waits for the first one back.
 */
function mind(s: S, api: Api, ms = AUTO_AFTER) {
  const waits = (s.phase === "spin" || s.phase === "pick") && api.has(s.turn) && !api.online(s.turn) && anyHere(api);
  if (!waits) {
    if (s.auto) api.clear("auto");
    s.auto = null;
  } else if (!s.auto || s.auto.n !== s.n || api.now > s.auto.at + 1000) {
    s.auto = { n: s.n ?? 0, at: api.now + ms };
    api.timer("auto", s.auto.at, s.n ?? 0);
  }
}

/** Who sits after `pid`: round the table, whether their phone is here or not. */
function beside(pid: string, api: Api, order = api.ids()): string {
  const ids = api.ids();
  const at = order.indexOf(pid);
  return [...order.slice(at + 1), ...order.slice(0, at + 1)].find((id) => ids.includes(id)) ?? ids[0] ?? "";
}

/**
 * Whose turn comes after this one. It goes round the table; and in between, somebody whose phone has dropped can get one
 * more: on average one a round for each of them, so they have two turns for everybody else's one. Never right before or
 * after their own (with two at the table there is no in between).
 */
function after(s: S, api: Api): string {
  const ids = api.ids();
  const next = beside(s.cut ?? s.turn, api);
  const extra = !s.cut && anyHere(api) ? ids.filter((id) => !api.online(id) && id !== s.turn && id !== next) : [];
  if (extra.length && api.rand() < (extra.length * (AWAY - 1)) / (ids.length - 2)) {
    s.cut = s.turn;
    return extra[api.int(extra.length)];
  }
  s.cut = null;
  return next;
}

/** The disc is on its way: how hard, and from where. Where that stops is worked out here. `own`: a hand flung it. */
function send(s: S, api: Api, from: number, speed: number, by: string, own = true) {
  const go = turn(ringFor(s), from, speed);
  if (Math.abs(go.to - go.from) < MIN_TRAVEL) return;
  s.result = go.index;
  s.spin = { from, speed, at: api.now };
  s.rest = mod(go.to, 360);
  s.revealAt = api.now + go.time * 1000;
  s.phase = "spinning";
  s.again = false;
  s.began ??= api.now;
  if (own) s.had = wentRound(s.had ?? {}, s.turn, go.to - go.from);
  // (for the older pages: they turn their own wheel to the slice)
  api.spin("wheel", by, go.index, Math.max(-5000, Math.min(5000, go.to - go.from)), Math.min(6.5, go.time));
  mind(s, api);
  api.timer("apply", s.revealAt + SHOW + (s.by?.[go.index] ? SHOW_BY : 0));
}

/** This turn has nothing left to it: the next one comes by itself in a while (or at once, with a tap). */
function over(s: S, api: Api, ms: number) {
  s.phase = "result";
  api.timer("next", api.now + ms, s.n ?? 0);
}

/** The disc turns over to these people's names and spins again. Whoever's phone has dropped has more of it. */
function askFate(s: S, api: Api, list: string[], why: "pick" | "doer") {
  const wide = list.map((id) => (api.online(id) ? 1 : AWAY));
  const speed = 1150 + 500 * api.rand();
  const go = turn(ringOf(wide), 0, speed);
  s.phase = "fate";
  s.fate = { list, speed, at: api.now + TURN_OVER, why, to: go.index, ...(wide.some((w) => w !== 1) ? { wide } : {}) };
  mind(s, api);
  api.timer("fate", s.fate.at + go.time * 1000 + SHOW, s.n ?? 0);
}

/** The game is over and these are the ones it caught; or somebody has broken a rule. `what`: the game, the rule. */
function pays(s: S, api: Api, who: string[], pay: Pay, what: string) {
  s.had = cameDown(s.had ?? {}, who, lostAs(pay));
  const say = forfeitOf(pay);
  api.penalty(who, !say && who.length > 1 && who.length === api.ids().length ? "everyone" : "sip", playOf(what)?.label, say && { say });
}

/** What the slice does to `pid`. */
function settle(s: S, api: Api, pid: string) {
  const slice = s.slices[s.result!];
  const { luck, line: lucky } = withLuck(s.luck ?? NO_LUCK, pid, slice, api.customPenalty);
  s.luck = luck;
  // somebody's own words: the stamp says whose, or that they walked into it themselves
  const by = s.by?.[s.result!]?.pid;
  const who = fallsOn(slice, pid, api.ids());
  s.had = landed(s.had ?? {}, { slice, doer: pid, who: who ?? [], author: by });
  const name = by && by !== pid ? api.name?.(by) : "";
  const line = by === pid || name ? putInBy(name ?? "", by === pid) : lucky;
  const note = line ?? stampNote(slice, api.customPenalty);
  switch (slice.kind) {
    case "safe":
      api.penalty([pid], "safe", line);
      return over(s, api, NEXT_AFTER_PENALTY);
    case "truth":
    case "dare": {
      const key = slice.kind === "truth" ? "tDeck" : "dDeck";
      const list = slice.kind === "truth" ? TRUTHS : DARES;
      const heat = s.heat ?? 1;
      if (!s[key].length) s[key] = api.shuffle(range(list.length).filter((i) => list[i].heat === heat));
      s.prompt = s[key].pop() ?? 0;
      s.promptKind = slice.kind;
      s.doer = pid === s.turn ? null : pid;
      s.phase = "prompt";
      return;
    }
    case "game":
    case "rule": {
      // the whole table plays: whom it catches they say themselves (`in`, `lost`)
      const pay = payOn(s.slices, api.customPenalty, () => api.rand());
      s.play = { id: slice.id, pay, who: pid, in: [] };
      s.promptKind = slice.kind;
      s.phase = "prompt";
      if (slice.kind === "game") return;
      s.rules = withRule(s.rules, { id: slice.id, who: pid, pay });
      api.timer("next", api.now + READ_RULE, s.n ?? 0);
      return;
    }
    case "again":
      return start(s, s.turn, api, true);
    case "custom":
      // a slice the table wrote itself is a thing to do: the stamp says it, in its own words
      api.penalty([pid], "sip", by ? line : undefined, { say: sliceLabel(slice, api.customPenalty) });
      return over(s, api, NEXT_AFTER_PENALTY);
    case "drink":
      // 命运点名: the wheel says who, whoever that is
      if (!who && slice.id === "fate") return askFate(s, api, api.ids(), "pick");
      // (they still have to say who)
      if (!who) {
        s.phase = "pick";
        return mind(s, api);
      }
      api.penalty(who, slice.id === "all" ? "everyone" : slice.id === "full" ? "full" : slice.id === "two" ? "two" : "sip", note);
      return over(s, api, NEXT_AFTER_PENALTY);
  }
}

function apply(s: S, api: Api) {
  if (s.phase !== "spinning" || s.result === null) return;
  const slice = s.slices[s.result];
  const by = s.by?.[s.result];
  if (by) by.hit = true;
  if (slice.kind !== "again") s.spins = (s.spins ?? 0) + 1;
  if (PASSING.includes(slice.kind)) s.spent = s.result;
  s.hits = countHit(s.hits, slice);
  const ids = api.ids();
  // the table plays "a second spin picks": only for what one person does
  if (s.who === "fate" && namesNext(slice, ids.length)) return askFate(s, api, ids, "doer");
  settle(s, api, s.turn);
}

export const wheel: GameDef<S> = {
  id: "wheel",
  min: 1,
  init(api) {
    const s: S = { turn: "", slices: [], phase: "spin", result: null, revealAt: 0, prompt: null, promptKind: null, tDeck: [], dDeck: [], heat: 1, who: "self" };
    dealt(s, api);
    start(s, api.ids()[0], api);
    return s;
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    // the night's summary is up: only the way back into the game, or into a new one
    if (s.phase === "end" && g.x !== "again" && g.x !== "back") return;
    switch (g.x) {
      case "spin": {
        if (s.phase !== "spin" || (pid !== s.turn && !host)) return;
        const ring = ringFor(s);
        const flung = num(g.speed, -2400, 2400);
        const was = num(g.from, -1e7, 1e7);
        let from = 0;
        let speed: number;
        if (g.speed !== undefined && flung !== null && was !== null) {
          from = was % 360;
          speed = flung;
        } else {
          // a phone still on an older page says where its wheel stops: one that stops there too
          const index = intIn(g.index, 0, s.slices.length - 1);
          if (index === null || num(g.duration, 0.3, 6.5) === null || num(g.delta, -5000, 5000) === null) return;
          speed = speedTo(ring, 0, index, () => api.rand());
        }
        return send(s, api, from, speed, pid);
      }
      case "write": {
        // 大家来写: the host asks everyone for a slice, or calls it off
        if (!host) return;
        if (g.on === false) {
          if (s.phase !== "write") return;
          s.write = null;
          start(s, s.turn, api);
          return;
        }
        if ((s.phase !== "spin" && s.phase !== "result") || api.ids().length < 2) return;
        start(s, s.turn, api);
        s.phase = "write";
        s.write = { each: eachOf(api.ids().length), got: {} };
        return mind(s, api);
      }
      case "put": {
        if (!api.has(pid) || !Array.isArray(g.slices)) return;
        if (s.phase === "write" && s.write) {
          // (all of this phone's at once, each time it changes one)
          const list = g.slices.slice(0, s.write.each).map(putIn).filter((x): x is WheelSliceView => !!x);
          s.write.got = { ...s.write.got, [pid]: list };
          return allIn(s, api);
        }
        const x = due(s, pid) && putIn(g.slices[0]);
        if (x) s.fresh = { ...s.fresh, [pid]: x };
        return;
      }
      case "up": {
        // the host won't wait for the rest
        if (host && s.phase === "write") turnUp(s, api);
        return;
      }
      case "pick": {
        const target = String(g.target ?? "");
        if (s.phase !== "pick" || (pid !== s.turn && !host) || !api.has(target) || s.result === null) return;
        s.had = cameDown(s.had ?? {}, [target], s.slices[s.result]);
        api.penalty([target], "sip", sliceLabel(s.slices[s.result], api.customPenalty));
        over(s, api, NEXT_AFTER_PENALTY);
        return mind(s, api);
      }
      case "fate": {
        // 让命运来挑: the disc turns over and picks one of the others
        if (s.phase !== "pick" || (pid !== s.turn && !host)) return;
        const list = api.ids().filter((id) => id !== s.turn);
        if (list.length > 1) askFate(s, api, list, "pick");
        return;
      }
      case "done":
      case "pass": {
        const doer = s.doer ?? s.turn;
        const mine = pid === doer;
        if (s.phase !== "prompt" || (!mine && pid !== s.turn && !host)) return;
        // (their own phone says they'd rather pay; of one that has dropped, the host's does)
        if (g.x === "pass" && (mine || !api.online(doer))) {
          // (on a wheel with no drink on it they don't get one for passing either)
          const say = forfeitOf(payOn(s.slices, api.customPenalty, () => api.rand()));
          api.penalty([doer], "sip", undefined, say && { say });
          over(s, api, NEXT_AFTER_PENALTY);
        } else over(s, api, NEXT_AFTER_CARD);
        return;
      }
      case "in": {
        // 我中招了: everybody says it for themselves. A game that only catches one is over with that
        const play = s.phase === "prompt" && s.promptKind === "game" && s.play ? s.play : null;
        if (!play || !api.has(pid)) return;
        if (g.on === false) play.in = play.in.filter((id) => id !== pid);
        else if (!play.in.includes(pid)) play.in = [...play.in, pid];
        if (!playOf(play.id)?.one || !play.in.length) return;
        pays(s, api, play.in, play.pay, play.id);
        return over(s, api, NEXT_AFTER_PENALTY);
      }
      case "lost": {
        // whoever spun (or the host; anybody, when the spinner's phone has dropped) says whom it caught, and that it's over. Nobody: on to the next
        if (s.phase !== "prompt" || s.promptKind !== "game" || !s.play || !api.has(pid) || (pid !== s.turn && !host && api.online(s.turn))) return;
        const who = [...new Set(Array.isArray(g.who) ? g.who.map(String) : [])].filter((id) => api.has(id));
        if (!who.length) return over(s, api, NEXT_AFTER_CARD);
        pays(s, api, who, s.play.pay, s.play.id);
        return over(s, api, NEXT_AFTER_PENALTY);
      }
      case "broke": {
        // somebody has broken a rule, and anybody may say so; never under a spin
        const rule = s.rules?.find((r) => r.id === g.rule);
        const who = String(g.who ?? "");
        if (!rule || !api.has(pid) || !api.has(who) || s.phase === "spinning" || s.phase === "fate" || s.phase === "write" || s.phase === "end") return;
        if (api.now - (s.broke ?? -Infinity) < ONE_SLIP) return;
        s.broke = api.now;
        pays(s, api, [who], rule.pay, rule.id);
        // (the next turn waits until everyone has seen that)
        if (s.phase === "result" || s.promptKind === "rule") api.timer("next", api.now + NEXT_AFTER_PENALTY, s.n ?? 0);
        return;
      }
      case "next": {
        if (s.phase !== "result" || (pid !== s.turn && !host)) return;
        start(s, after(s, api), api);
        return;
      }
      case "skip": {
        // (the turn the host meant to skip: a second tap, or one sent late, mustn't skip the next player too)
        if (!host || s.phase === "spinning" || s.phase === "fate" || s.phase === "write" || (g.at !== undefined && g.at !== `${s.phase}:${s.turn}`)) return;
        start(s, after(s, api), api);
        return;
      }
      case "slices": {
        if (!host || (s.phase !== "spin" && s.phase !== "result")) return;
        if (!Array.isArray(g.slices)) return;
        const list: WheelSliceView[] = [];
        for (const raw of g.slices.slice(0, WRITTEN.most)) {
          const r = raw as { id?: unknown; kind?: unknown; w?: unknown; label?: { zh?: unknown; en?: unknown } };
          const w = widthOf({ w: r.w as number | undefined });
          const wide = w !== 1 ? { w } : {};
          const play = playOf(String(r.id));
          if (play) {
            list.push({ ...playSlice(play), ...wide });
            continue;
          }
          const kind = KINDS.includes(r.kind as WheelSliceKind) ? (r.kind as WheelSliceKind) : "custom";
          const zh = cutLabel(clean(r.label?.zh, 60));
          const en = cutLabel(clean(r.label?.en, 60)) || zh;
          if (!zh && !en) continue;
          list.push({ id: clean(r.id, 16) || `c${list.length}`, kind, label: { zh: zh || en, en }, ...wide });
        }
        if (list.length < 2) return;
        s.slices = list;
        s.ready = readyOf(g.ready)?.id ?? null;
        s.seen = [];
        s.spent = null;
        s.by = null;
        s.fresh = undefined;
        // (a result on the screen is of the old wheel, so that turn spins again)
        start(s, s.turn, api);
        return;
      }
      case "heat": {
        // the host turns the truth and dare cards mild or spicy; the decks refill at that heat
        if (!host) return;
        const heat: Heat = g.heat === 2 ? 2 : 1;
        if (heat === (s.heat ?? 1)) return;
        s.heat = heat;
        s.tDeck = [];
        s.dDeck = [];
        return;
      }
      case "who": {
        if (host) s.who = g.who === "fate" ? "fate" : "self";
        return;
      }
      case "finish": {
        // 结束: every phone and the big screen go to the night's summary together, from this moment on (never out of a spin on its way)
        if (!host || !s.spins || s.phase === "spinning" || s.phase === "fate" || s.phase === "write") return;
        start(s, s.phase === "spin" ? s.turn : after(s, api), api);
        s.phase = "end";
        mind(s, api);
        s.over = { at: api.now, ms: Math.round(api.now - (s.began ?? api.now)) };
        return;
      }
      case "back":
      case "again": {
        // 接着转: as if nothing had been said. 再来一局: the same wheel, and everybody starts at none
        if (!host || !s.over) return;
        if (g.x === "again") Object.assign(s, { spins: 0, hits: undefined, had: undefined, luck: undefined, began: undefined, rules: [] });
        else if (s.began !== undefined) s.began += api.now - s.over.at;
        s.over = null;
        start(s, s.turn, api);
        return;
      }
      case "reset": {
        if (!host || s.phase === "spinning" || s.phase === "fate") return;
        dealt(s, api);
        s.write = null;
        s.by = null;
        s.fresh = undefined;
        start(s, s.turn, api);
        return;
      }
    }
  },

  timer(s, key, d, api) {
    if (key === "apply") return apply(s, api);
    if (d !== undefined && d !== (s.n ?? 0)) return;
    if (key === "up" && s.phase === "write") return turnUp(s, api);
    if (key === "next" && (s.phase === "result" || (s.phase === "prompt" && s.promptKind === "rule"))) start(s, after(s, api), api);
    if (key === "auto") {
      s.auto = null;
      if (api.online(s.turn) || !anyHere(api)) return;
      if (s.phase === "spin") return send(s, api, s.rest ?? 0, 1080 + 620 * api.rand(), s.turn, false);
      if (s.phase === "pick") askFate(s, api, api.ids().filter((id) => id !== s.turn), "pick");
      return;
    }
    if (key === "fate" && s.phase === "fate" && s.fate && s.result !== null) {
      const { list, to, why } = s.fate;
      const target = list[to];
      s.fate = null;
      // (gone in the meantime: nobody pays)
      if (!api.has(target)) return over(s, api, NEXT_AFTER_CARD);
      if (why === "doer") return settle(s, api, target);
      s.had = cameDown(s.had ?? {}, [target], s.slices[s.result]);
      api.penalty([target], "sip", say("命运点的名", "Fate picked"));
      over(s, api, NEXT_AFTER_PENALTY);
    }
  },

  // 大家来写 waits for whoever is here; and a wheel that turns by itself for a dropped phone stops waiting once it is back
  join(s, _pid, api) {
    allIn(s, api);
    mind(s, api);
  },
  presence(s, pid, on, api) {
    allIn(s, api);
    mind(s, api, !on && pid === s.turn ? AUTO_GONE : AUTO_AFTER);
  },

  leave(s, pid, api) {
    const ids = api.ids();
    s.rules = without(s.rules, pid);
    if (s.play) s.play.in = s.play.in.filter((id) => id !== pid);
    // (an extra turn in the middle of a round: where that goes on if the one it goes on after has left)
    if (s.cut === pid) {
      const order = s.order ?? [];
      const at = order.indexOf(pid);
      s.cut = [...order.slice(at + 1), ...order.slice(0, Math.max(0, at))].reverse().find((id) => ids.includes(id)) ?? null;
    }
    if (s.turn === pid) {
      // the next one round, not whoever sits first
      const next = beside(s.cut ?? pid, api, s.order);
      s.cut = null;
      if (s.phase === "write" || s.phase === "end") s.turn = next;
      else start(s, next, api);
    } else mind(s, api);
    if (s.phase === "write") return ids.length < 2 ? (void (s.write = null), start(s, s.turn, api)) : allIn(s, api);
    if (s.phase === "prompt" && s.doer === pid) over(s, api, NEXT_AFTER_CARD);
  },

  view(s, pid, api): WheelView {
    const by = s.result !== null ? s.by?.[s.result]?.pid : undefined;
    const list = s.promptKind === "dare" ? DARES : TRUTHS;
    const p = s.prompt !== null ? list[s.prompt] : null;
    const play = s.play && playOf(s.play.id);
    const top = mostHit(s.slices, s.hits);
    // (whose it is, only once it has come up on this wheel)
    const wrote = top && s.by?.[top.i]?.hit ? s.by[top.i]!.pid : undefined;
    return {
      id: "wheel",
      turn: s.turn,
      slices: s.slices,
      phase: s.phase,
      result: s.result,
      revealAt: s.revealAt,
      spin: s.spin ?? null,
      fate: s.fate ? { list: s.fate.list, speed: s.fate.speed, at: s.fate.at, why: s.fate.why, ...(s.fate.wide ? { wide: s.fate.wide } : {}) } : null,
      doer: s.doer ?? null,
      who: s.who ?? "self",
      again: !!s.again,
      ...(s.cut && s.phase !== "end" ? { extra: true as const } : {}),
      // a spicy card has its own words for a table that plays for its own penalty
      prompt: play ? howTo(play, api.name?.(s.play!.who) || "", s.play!.pay) : p ? promptText(p, api.customPenalty) : null,
      promptKind: s.promptKind,
      play: s.play ? { id: s.play.id, pay: s.play.pay, in: s.play.in } : null,
      rules: s.rules ?? [],
      ready: s.ready ?? null,
      news: s.news ?? null,
      // (the wheel only plays 1 or 2; Heat also has 3 now, for 真心话大冒险's extreme cards)
      heat: s.heat === 2 ? 2 : 1,
      write: s.phase === "write" && s.write ? { each: s.write.each, in: Object.fromEntries(api.ids().map((id) => [id, s.write!.got[id]?.length ?? 0])), mine: s.write.got[pid] ?? [], taken: takenBut(pid, s.write.got) } : null,
      wrote: s.by ? (s.wrote ?? 1) : 0,
      by: by && api.name?.(by) !== "" ? by : null,
      due: api.has(pid) ? due(s, pid) : null,
      had: Object.fromEntries(api.ids().flatMap((id) => (s.had?.[id] ? [[id, s.had[id]]] : []))),
      over: s.phase === "end" ? (s.over ?? null) : null,
      night: { spins: s.spins ?? 0, top: top && { ...top, ...(wrote && api.name?.(wrote) !== "" ? { by: wrote } : {}) } },
    };
  },
};
