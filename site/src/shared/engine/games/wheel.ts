import { DEFAULT_SLICES, sliceLabel } from "../../../data/wheel";
import { DARES, promptText, TRUTHS, type Heat } from "../../../data/truthDare";
import type { WheelSliceKind, WheelSliceView, WheelView } from "../../protocol";
import { clean, intIn, num, range, type Api, type GameDef } from "../api";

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
};

const KINDS: WheelSliceKind[] = ["drink", "safe", "truth", "dare", "again", "custom"];

function defaults(): WheelSliceView[] {
  return DEFAULT_SLICES.map((s) => ({ id: s.id, label: { ...s.label }, kind: s.kind }));
}

function apply(s: S, api: Api) {
  if (s.phase !== "spinning" || s.result === null) return;
  const slice = s.slices[s.result];
  const me = s.turn;
  const note = sliceLabel(slice, api.customPenalty);
  s.phase = "result";
  switch (slice.kind) {
    case "safe":
      api.penalty([me], "safe", note);
      return;
    case "truth":
    case "dare": {
      const key = slice.kind === "truth" ? "tDeck" : "dDeck";
      const list = slice.kind === "truth" ? TRUTHS : DARES;
      const heat = s.heat ?? 1;
      if (!s[key].length) s[key] = api.shuffle(range(list.length).filter((i) => list[i].heat === heat));
      s.prompt = s[key].pop() ?? 0;
      s.promptKind = slice.kind;
      s.phase = "prompt";
      return;
    }
    case "again":
      s.phase = "spin";
      s.result = null;
      return;
    case "custom":
      // a slice the table wrote itself is a thing to do: the stamp says it, in its own words
      api.penalty([me], "sip", undefined, { say: note });
      return;
    case "drink":
      switch (slice.id) {
        case "full":
          api.penalty([me], "full", note);
          return;
        case "two":
          api.penalty([me], "two", note);
          return;
        case "pick": {
          // alone at the table there is nobody to point at, so it's the spinner's
          if (api.ids().length < 2) {
            api.penalty([me], "sip", note);
            return;
          }
          s.phase = "pick";
          return;
        }
        case "neighbors": {
          const who = [api.prev(me), api.next(me)].filter((id, i, a) => id !== me && a.indexOf(id) === i);
          api.penalty(who.length ? who : [me], "sip", note);
          return;
        }
        case "all":
          api.penalty(api.ids(), "everyone", note);
          return;
        default:
          api.penalty([me], "sip", note);
          return;
      }
  }
}

export const wheel: GameDef<S> = {
  id: "wheel",
  min: 1,
  init(api) {
    return { turn: api.ids()[0], slices: defaults(), phase: "spin", result: null, revealAt: 0, prompt: null, promptKind: null, tDeck: [], dDeck: [], heat: 1 };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "spin": {
        if (s.phase !== "spin" || (pid !== s.turn && !host)) return;
        const index = intIn(g.index, 0, s.slices.length - 1);
        const duration = num(g.duration, 0.3, 6.5);
        const delta = num(g.delta, -5000, 5000);
        if (index === null || duration === null || delta === null) return;
        s.result = index;
        s.revealAt = api.now + duration * 1000;
        s.phase = "spinning";
        api.spin("wheel", pid, index, delta, duration);
        api.timer("apply", s.revealAt + 350);
        return;
      }
      case "pick": {
        const target = String(g.target ?? "");
        if (s.phase !== "pick" || (pid !== s.turn && !host) || !api.has(target) || s.result === null) return;
        api.penalty([target], "sip", sliceLabel(s.slices[s.result], api.customPenalty));
        s.phase = "result";
        return;
      }
      case "done":
      case "pass": {
        if (s.phase !== "prompt" || (pid !== s.turn && !host)) return;
        if (g.x === "pass" && pid === s.turn) api.penalty([pid], "sip");
        s.phase = "result";
        return;
      }
      case "next": {
        if (s.phase !== "result" || (pid !== s.turn && !host)) return;
        s.turn = api.next(s.turn);
        s.phase = "spin";
        s.result = null;
        s.prompt = null;
        s.promptKind = null;
        return;
      }
      case "skip": {
        // (the turn the host meant to skip: a second tap, or one sent late, mustn't skip the next player too)
        if (!host || s.phase === "spinning" || (g.at !== undefined && g.at !== `${s.phase}:${s.turn}`)) return;
        s.turn = api.next(s.turn);
        s.phase = "spin";
        s.result = null;
        s.prompt = null;
        s.promptKind = null;
        return;
      }
      case "slices": {
        if (!host || (s.phase !== "spin" && s.phase !== "result")) return;
        if (!Array.isArray(g.slices)) return;
        const list: WheelSliceView[] = [];
        for (const raw of g.slices.slice(0, 12)) {
          const r = raw as { id?: unknown; kind?: unknown; label?: { zh?: unknown; en?: unknown } };
          const kind = KINDS.includes(r.kind as WheelSliceKind) ? (r.kind as WheelSliceKind) : "custom";
          const zh = clean(r.label?.zh, 16);
          const en = clean(r.label?.en, 16) || zh;
          if (!zh && !en) continue;
          list.push({ id: clean(r.id, 16) || `c${list.length}`, kind, label: { zh: zh || en, en } });
        }
        if (list.length < 2) return;
        s.slices = list;
        s.result = null;
        if (s.phase === "result") s.phase = "spin";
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
      case "reset": {
        // (like "slices": a result on the screen is of the old wheel, so that turn spins again)
        if (!host || s.phase === "spinning") return;
        s.slices = defaults();
        s.result = null;
        if (s.phase === "result") s.phase = "spin";
        return;
      }
    }
  },

  timer(s, key, _d, api) {
    if (key === "apply") apply(s, api);
  },

  leave(s, pid, api) {
    if (s.turn === pid) {
      s.turn = api.ids()[0] ?? "";
      s.phase = "spin";
      s.result = null;
      s.prompt = null;
    }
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
      // a spicy card has its own words for a table that plays for its own penalty
      prompt: p ? promptText(p, api.customPenalty) : null,
      promptKind: s.promptKind,
      // (the wheel only plays 1 or 2; Heat also has 3 now, for 真心话大冒险's extreme cards)
      heat: s.heat === 2 ? 2 : 1,
    };
  },
};
