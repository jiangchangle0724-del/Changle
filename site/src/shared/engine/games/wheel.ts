import { countHit, cutLabel, DEFAULT_SLICES, eachOf, mostHit, NO_LUCK, ownId, OWN_TOYS, putInBy, sliceLabel, takenBut, stampNote, wheelOf, widthOf, withLuck, WRITTEN, type Hits, type Luck, type OwnToy } from "../../../data/wheel";
import { cameDown, fallsOn, landed, namesNext, wentRound, type Hads } from "../../../data/wheelNight";
import { DARES, promptText, TRUTHS, type Heat } from "../../../data/truthDare";
import { maskDanmu } from "../../dj/danmu";
import type { WheelSliceKind, WheelSliceView, WheelView } from "../../protocol";
import { MIN_TRAVEL, ringOf, SHOW, speedTo, turn, TURN_OVER, type Ring } from "../../wheelSpin";
import { clean, intIn, num, range, t as say, type Api, type GameDef } from "../api";

/**
 * 命运转盘 at an online table. A phone says how hard its wheel was flung and from where; the server
 * works out where that stops (shared/wheelSpin.ts: every phone and the big screen work out the same),
 * lets everyone see it land, and then does what the slice says. Once the penalty is out or the card is
 * done, the next person's turn comes by itself.
 *
 * 大家来写: everyone puts a slice or more on the wheel from their own phone. Nobody is told whose is
 * whose until the wheel stops on it; whoever wrote that one may then put a new one in its place.
 */
type S = {
  turn: string;
  slices: WheelSliceView[];
  phase: WheelView["phase"];
  result: number | null;
  revealAt: number;
  prompt: number | null;
  promptKind: "truth" | "dare" | null;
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
};

const KINDS: WheelSliceKind[] = ["drink", "safe", "truth", "dare", "again", "custom"];

/** After a penalty the phones show it full screen; after a card that is done there is nothing to look at. */
const NEXT_AFTER_PENALTY = 4500;
const NEXT_AFTER_CARD = 900;
/** Somebody's own words landed: a moment longer, for everyone to see whose they are. */
const SHOW_BY = 1000;
/** Everyone's are in: the last face lights up, then the disc turns over. */
const UP_AFTER = 1300;

function defaults(): WheelSliceView[] {
  return DEFAULT_SLICES.map((s) => ({ id: s.id, label: { ...s.label }, kind: s.kind }));
}

const ringFor = (s: S): Ring => ringOf(s.slices.map(widthOf));

/** A slice's words as somebody typed them: one line, no invisible marks, no longer than a slice, the worst words starred out. */
const typed = (x: unknown) => maskDanmu(cutLabel(clean(typeof x === "string" ? x.replace(/[\p{C}\p{Z}\s]+/gu, " ") : "", 60)));

/** A slice as a phone puts it in: one of the wheel's own, by its id, or a thing to do in their words (its toy is in the id). */
function putIn(raw: unknown): WheelSliceView | null {
  const r = (raw ?? {}) as { id?: unknown; label?: { zh?: unknown; en?: unknown } };
  const id = clean(r.id, 16);
  const ours = DEFAULT_SLICES.find((x) => x.id === id);
  if (ours) return { id: ours.id, kind: ours.kind, label: { ...ours.label } };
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

/** A fresh turn: `who` spins. */
function start(s: S, who: string, api: Api, again = false) {
  freshen(s);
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
}

/** This turn has nothing left to it: the next one comes by itself in a while (or at once, with a tap). */
function over(s: S, api: Api, ms: number) {
  s.phase = "result";
  api.timer("next", api.now + ms, s.n ?? 0);
}

/** The disc turns over to these people's names and spins again. */
function askFate(s: S, api: Api, list: string[], why: "pick" | "doer") {
  const ring = ringOf(list.map(() => 1));
  const speed = 1150 + 500 * api.rand();
  const go = turn(ring, 0, speed);
  s.phase = "fate";
  s.fate = { list, speed, at: api.now + TURN_OVER, why, to: go.index };
  api.timer("fate", s.fate.at + go.time * 1000 + SHOW, s.n ?? 0);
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
    case "again":
      return start(s, s.turn, api, true);
    case "custom":
      // a slice the table wrote itself is a thing to do: the stamp says it, in its own words
      api.penalty([pid], "sip", by ? line : undefined, { say: sliceLabel(slice, api.customPenalty) });
      return over(s, api, NEXT_AFTER_PENALTY);
    case "drink":
      // (they still have to say who)
      if (!who) return void (s.phase = "pick");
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
    const s: S = { turn: "", slices: defaults(), phase: "spin", result: null, revealAt: 0, prompt: null, promptKind: null, tDeck: [], dDeck: [], heat: 1, who: "self" };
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
        const go = turn(ring, from, speed);
        if (Math.abs(go.to - go.from) < MIN_TRAVEL) return;
        s.result = go.index;
        s.spin = { from, speed, at: api.now };
        s.revealAt = api.now + go.time * 1000;
        s.phase = "spinning";
        s.again = false;
        s.began ??= api.now;
        s.had = wentRound(s.had ?? {}, s.turn, go.to - go.from);
        // (for the older pages: they turn their own wheel to the slice)
        api.spin("wheel", pid, go.index, Math.max(-5000, Math.min(5000, go.to - go.from)), Math.min(6.5, go.time));
        api.timer("apply", s.revealAt + SHOW + (s.by?.[go.index] ? SHOW_BY : 0));
        return;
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
        return;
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
        return;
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
        const mine = pid === (s.doer ?? s.turn);
        if (s.phase !== "prompt" || (!mine && pid !== s.turn && !host)) return;
        if (g.x === "pass" && mine) {
          api.penalty([pid], "sip");
          over(s, api, NEXT_AFTER_PENALTY);
        } else over(s, api, NEXT_AFTER_CARD);
        return;
      }
      case "next": {
        if (s.phase !== "result" || (pid !== s.turn && !host)) return;
        start(s, api.next(s.turn), api);
        return;
      }
      case "skip": {
        // (the turn the host meant to skip: a second tap, or one sent late, mustn't skip the next player too)
        if (!host || s.phase === "spinning" || s.phase === "fate" || s.phase === "write" || (g.at !== undefined && g.at !== `${s.phase}:${s.turn}`)) return;
        start(s, api.next(s.turn), api);
        return;
      }
      case "slices": {
        if (!host || (s.phase !== "spin" && s.phase !== "result")) return;
        if (!Array.isArray(g.slices)) return;
        const list: WheelSliceView[] = [];
        for (const raw of g.slices.slice(0, WRITTEN.most)) {
          const r = raw as { id?: unknown; kind?: unknown; w?: unknown; label?: { zh?: unknown; en?: unknown } };
          const kind = KINDS.includes(r.kind as WheelSliceKind) ? (r.kind as WheelSliceKind) : "custom";
          const zh = cutLabel(clean(r.label?.zh, 60));
          const en = cutLabel(clean(r.label?.en, 60)) || zh;
          if (!zh && !en) continue;
          const w = widthOf({ w: r.w as number | undefined });
          list.push({ id: clean(r.id, 16) || `c${list.length}`, kind, label: { zh: zh || en, en }, ...(w !== 1 ? { w } : {}) });
        }
        if (list.length < 2) return;
        s.slices = list;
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
        start(s, s.phase === "spin" ? s.turn : api.next(s.turn), api);
        s.phase = "end";
        s.over = { at: api.now, ms: Math.round(api.now - (s.began ?? api.now)) };
        return;
      }
      case "back":
      case "again": {
        // 接着转: as if nothing had been said. 再来一局: the same wheel, and everybody starts at none
        if (!host || !s.over) return;
        if (g.x === "again") Object.assign(s, { spins: 0, hits: undefined, had: undefined, luck: undefined, began: undefined });
        else if (s.began !== undefined) s.began += api.now - s.over.at;
        s.over = null;
        start(s, s.turn, api);
        return;
      }
      case "reset": {
        if (!host || s.phase === "spinning" || s.phase === "fate") return;
        s.slices = defaults();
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
    if (key === "next" && s.phase === "result") start(s, api.next(s.turn), api);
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

  // 大家来写 waits for whoever is here
  join: (s, _pid, api) => allIn(s, api),
  presence: (s, _pid, _on, api) => allIn(s, api),

  leave(s, pid, api) {
    const ids = api.ids();
    if (s.turn === pid) {
      // the next one round, not whoever sits first
      const order = s.order ?? [];
      const at = order.indexOf(pid);
      const after = at < 0 ? undefined : [...order.slice(at + 1), ...order.slice(0, at)].find((id) => ids.includes(id));
      if (s.phase === "write" || s.phase === "end") s.turn = after ?? ids[0] ?? "";
      else start(s, after ?? ids[0] ?? "", api);
    }
    if (s.phase === "write") return ids.length < 2 ? (void (s.write = null), start(s, s.turn, api)) : allIn(s, api);
    if (s.phase === "prompt" && s.doer === pid) over(s, api, NEXT_AFTER_CARD);
  },

  view(s, pid, api): WheelView {
    const by = s.result !== null ? s.by?.[s.result]?.pid : undefined;
    const list = s.promptKind === "dare" ? DARES : TRUTHS;
    const p = s.prompt !== null ? list[s.prompt] : null;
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
      fate: s.fate ? { list: s.fate.list, speed: s.fate.speed, at: s.fate.at, why: s.fate.why } : null,
      doer: s.doer ?? null,
      who: s.who ?? "self",
      again: !!s.again,
      // a spicy card has its own words for a table that plays for its own penalty
      prompt: p ? promptText(p, api.customPenalty) : null,
      promptKind: s.promptKind,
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
