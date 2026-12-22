import { DEFAULT_SLICES, NO_LUCK, sliceLabel, stampNote, widthOf, withLuck, type Luck } from "../../../data/wheel";
import { DARES, promptText, TRUTHS, type Heat } from "../../../data/truthDare";
import type { WheelSliceKind, WheelSliceView, WheelView } from "../../protocol";
import { MIN_TRAVEL, ringOf, SHOW, speedTo, turn, TURN_OVER, type Ring } from "../../wheelSpin";
import { clean, intIn, num, range, t as say, type Api, type GameDef } from "../api";

/**
 * 命运转盘 at an online table. A phone says how hard its wheel was flung and from where; the server
 * works out where that stops (shared/wheelSpin.ts: every phone and the big screen work out the same),
 * lets everyone see it land, and then does what the slice says. Once the penalty is out or the card is
 * done, the next person's turn comes by itself.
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
  /** which turn this is, so a timer left over from the last one does nothing */
  n?: number;
  /** who sat here, in order, when this turn began: whoever comes after one who leaves */
  order?: string[];
};

const KINDS: WheelSliceKind[] = ["drink", "safe", "truth", "dare", "again", "custom"];

/** After a penalty the phones show it full screen; after a card that is done there is nothing to look at. */
const NEXT_AFTER_PENALTY = 4500;
const NEXT_AFTER_CARD = 900;

function defaults(): WheelSliceView[] {
  return DEFAULT_SLICES.map((s) => ({ id: s.id, label: { ...s.label }, kind: s.kind }));
}

const ringFor = (s: S): Ring => ringOf(s.slices.map(widthOf));

/** A fresh turn: `who` spins. */
function start(s: S, who: string, api: Api, again = false) {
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
  const { luck, line } = withLuck(s.luck ?? NO_LUCK, pid, slice, api.customPenalty);
  s.luck = luck;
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
      api.penalty([pid], "sip", undefined, { say: sliceLabel(slice, api.customPenalty) });
      return over(s, api, NEXT_AFTER_PENALTY);
    case "drink":
      if (slice.id === "pick" && pid === s.turn) {
        const others = api.ids().filter((x) => x !== pid);
        // alone at the table there is nobody to point at, so it's the spinner's; with one other it can only be them
        if (others.length < 2) {
          api.penalty([others[0] ?? pid], "sip", note);
          return over(s, api, NEXT_AFTER_PENALTY);
        }
        s.phase = "pick";
        return;
      }
      if (slice.id === "neighbors") {
        const who = [api.prev(pid), api.next(pid)].filter((id, i, a) => id !== pid && a.indexOf(id) === i);
        api.penalty(who.length ? who : [pid], "sip", note);
      } else if (slice.id === "all") api.penalty(api.ids(), "everyone", note);
      else api.penalty([pid], slice.id === "full" ? "full" : slice.id === "two" ? "two" : "sip", note);
      return over(s, api, NEXT_AFTER_PENALTY);
  }
}

function apply(s: S, api: Api) {
  if (s.phase !== "spinning" || s.result === null) return;
  const slice = s.slices[s.result];
  const ids = api.ids();
  // the table plays "a second spin picks": only for what one person does
  if (s.who === "fate" && ids.length > 1 && slice.kind !== "safe" && slice.kind !== "again" && slice.id !== "all" && slice.id !== "pick") return askFate(s, api, ids, "doer");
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
        // (for the older pages: they turn their own wheel to the slice)
        api.spin("wheel", pid, go.index, Math.max(-5000, Math.min(5000, go.to - go.from)), Math.min(6.5, go.time));
        api.timer("apply", s.revealAt + SHOW);
        return;
      }
      case "pick": {
        const target = String(g.target ?? "");
        if (s.phase !== "pick" || (pid !== s.turn && !host) || !api.has(target) || s.result === null) return;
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
        if (!host || s.phase === "spinning" || s.phase === "fate" || (g.at !== undefined && g.at !== `${s.phase}:${s.turn}`)) return;
        start(s, api.next(s.turn), api);
        return;
      }
      case "slices": {
        if (!host || (s.phase !== "spin" && s.phase !== "result")) return;
        if (!Array.isArray(g.slices)) return;
        const list: WheelSliceView[] = [];
        for (const raw of g.slices.slice(0, 12)) {
          const r = raw as { id?: unknown; kind?: unknown; w?: unknown; label?: { zh?: unknown; en?: unknown } };
          const kind = KINDS.includes(r.kind as WheelSliceKind) ? (r.kind as WheelSliceKind) : "custom";
          const zh = clean(r.label?.zh, 16);
          const en = clean(r.label?.en, 24) || zh;
          if (!zh && !en) continue;
          const w = widthOf({ w: r.w as number | undefined });
          list.push({ id: clean(r.id, 16) || `c${list.length}`, kind, label: { zh: zh || en, en }, ...(w !== 1 ? { w } : {}) });
        }
        if (list.length < 2) return;
        s.slices = list;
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
      case "reset": {
        if (!host || s.phase === "spinning" || s.phase === "fate") return;
        s.slices = defaults();
        start(s, s.turn, api);
        return;
      }
    }
  },

  timer(s, key, d, api) {
    if (key === "apply") return apply(s, api);
    if (d !== undefined && d !== (s.n ?? 0)) return;
    if (key === "next" && s.phase === "result") start(s, api.next(s.turn), api);
    if (key === "fate" && s.phase === "fate" && s.fate && s.result !== null) {
      const { list, to, why } = s.fate;
      const target = list[to];
      s.fate = null;
      // (gone in the meantime: nobody pays)
      if (!api.has(target)) return over(s, api, NEXT_AFTER_CARD);
      if (why === "doer") return settle(s, api, target);
      api.penalty([target], "sip", say("命运点的名", "Fate picked"));
      over(s, api, NEXT_AFTER_PENALTY);
    }
  },

  leave(s, pid, api) {
    const ids = api.ids();
    if (s.turn === pid) {
      // the next one round, not whoever sits first
      const order = s.order ?? [];
      const at = order.indexOf(pid);
      const after = at < 0 ? undefined : [...order.slice(at + 1), ...order.slice(0, at)].find((id) => ids.includes(id));
      start(s, after ?? ids[0] ?? "", api);
    } else if (s.phase === "prompt" && s.doer === pid) over(s, api, NEXT_AFTER_CARD);
  },

  view(s, _pid, api): WheelView {
    const list = s.promptKind === "dare" ? DARES : TRUTHS;
    const p = s.prompt !== null ? list[s.prompt] : null;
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
    };
  },
};
