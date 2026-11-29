import { DECKS, type Heat, type Mode } from "../../../data/prompts";
import type { PromptsTally, PromptsView } from "../../protocol";
import { asFingers, counted, fold, type Fingers } from "../../prompts";
import { range, type Api, type GameDef } from "../api";

/*
 * 我从来没有 and 谁最有可能 online. A room kept from before 尺度 and 数手指 has none of `heat`,
 * `fingers`, `lost` or `tally`, and its decks under the old names: it plays on mild, not counting,
 * from new decks.
 */
type DeckKey = `${Mode}${Heat}`;
type S = {
  mode: Mode;
  heat?: Heat;
  fingers?: Fingers;
  /** fingers folded, per player */
  lost?: Record<string, number>;
  tally?: Record<string, PromptsTally>;
  phase: "draw" | "answer" | "reveal";
  reader: string;
  card: number | null;
  endsAt: number;
  ans: Record<string, boolean>;
  votes: Record<string, string>;
  result: PromptsView["result"];
  decks: Partial<Record<DeckKey, number[]>>;
};

const ANSWER_MS = 30_000;
const heatOf = (s: S): Heat => (s.heat === 2 ? 2 : 1);
const keyOf = (s: S): DeckKey => `${s.mode}${heatOf(s)}`;
const list = (s: S) => DECKS[s.mode][heatOf(s)];
const cardOf = (s: S) => (s.card === null ? undefined : list(s)[s.card]);

function noteFor(s: S) {
  const c = cardOf(s);
  if (!c) return undefined;
  return s.mode === "never" ? { zh: `我曾经${c.zh}`, en: `Never have I ever ${c.en}` } : { zh: `在座谁最有可能${c.zh}`, en: `Most likely to ${c.en}` };
}

function reveal(s: S, api: Api) {
  if (s.phase !== "answer") return;
  api.clear("answer");
  s.phase = "reveal";
  const players = api.ids();
  let guilty: string[];
  if (s.mode === "never") {
    const yes = players.filter((id) => s.ans[id] === true);
    const answered = players.filter((id) => s.ans[id] !== undefined).length;
    // story time: the only one who had (out of three or more who answered) tells it
    const only = yes.length === 1 && answered >= 3 ? yes[0] : null;
    const all = yes.length >= 2 && yes.length === players.length;
    s.result = { yes, counts: null, votes: null, top: null, only, all };
    s.tally = counted(s.tally ?? {}, yes, "y");
    if (only) s.tally = counted(s.tally, [only], "o");
    guilty = yes;
  } else {
    const counts: Record<string, number> = {};
    for (const [voter, target] of Object.entries(s.votes)) if (api.has(voter) && api.has(target)) counts[target] = (counts[target] ?? 0) + 1;
    const max = Math.max(0, ...Object.values(counts));
    const top = max > 0 ? Object.keys(counts).filter((id) => counts[id] === max) : [];
    s.result = { yes: null, counts, votes: { ...s.votes }, top };
    s.tally = counted(s.tally ?? {}, top, "v");
    guilty = top;
  }
  const delay = s.mode === "never" ? 1400 : 1600;
  // 数手指: each one caught folds a finger; whoever folds their last one finishes their drink, after
  // the others' sip, and the next card starts a new game
  const fingers = s.fingers ?? 0;
  let out: string[] = [];
  if (fingers > 0 && guilty.length) {
    const folded = fold(s.lost ?? {}, guilty, fingers);
    s.lost = folded.lost;
    out = folded.out;
    if (out.length) s.tally = counted(s.tally, out, "x");
  }
  s.result.out = out;
  const rest = guilty.filter((id) => !out.includes(id));
  if (rest.length) api.penalty(rest, "sip", noteFor(s), { delay });
  if (out.length) api.penalty(out, "full", { zh: `${fingers} 根手指都弯下去了，这局结束`, en: `All ${fingers} fingers down. Game over.` }, { delay: rest.length ? delay + 600 : delay });
  api.fx("reveal");
}

function everyoneIn(s: S, api: Api) {
  const ids = api.ids();
  return s.mode === "never" ? ids.every((id) => s.ans[id] !== undefined) : ids.every((id) => s.votes[id] !== undefined);
}

/** Back to drawing, with no card out. */
function toDraw(s: S, api: Api) {
  s.phase = "draw";
  s.card = null;
  s.result = null;
  api.clear("answer");
}

export const prompts: GameDef<S> = {
  id: "prompts",
  min: 2,
  init(api) {
    return {
      mode: "never",
      heat: 1,
      fingers: 0,
      lost: {},
      tally: {},
      phase: "draw",
      reader: api.ids()[0],
      card: null,
      endsAt: 0,
      ans: {},
      votes: {},
      result: null,
      decks: {},
    };
  },

  act(s, pid, g, api) {
    const host = api.isHost(pid);
    switch (g.x) {
      case "draw": {
        if (s.phase !== "draw" || (pid !== s.reader && !host)) return;
        const key = keyOf(s);
        if (!s.decks[key]?.length) s.decks[key] = api.shuffle(range(list(s).length));
        s.card = s.decks[key]!.pop() ?? 0;
        s.ans = {};
        s.votes = {};
        s.result = null;
        s.phase = "answer";
        s.endsAt = api.now + ANSWER_MS;
        api.timer("answer", s.endsAt);
        api.fx("card", pid);
        return;
      }
      case "ans": {
        // (players only: someone just watching, host or not, doesn't answer)
        if (s.phase !== "answer" || s.mode !== "never" || typeof g.yes !== "boolean" || !api.has(pid)) return;
        s.ans[pid] = g.yes;
        if (everyoneIn(s, api)) reveal(s, api);
        return;
      }
      case "vote": {
        const target = String(g.target ?? "");
        if (s.phase !== "answer" || s.mode !== "likely" || !api.has(target) || target === pid || !api.has(pid)) return;
        s.votes[pid] = target;
        if (everyoneIn(s, api)) reveal(s, api);
        return;
      }
      case "force": {
        if (!host) return;
        reveal(s, api);
        return;
      }
      case "next": {
        if (s.phase !== "reveal" || (pid !== s.reader && !host)) return;
        // someone folded their last finger: everyone's come back up for the next game
        if (s.result?.out?.length) s.lost = {};
        s.reader = api.next(s.reader);
        s.phase = "draw";
        s.card = null;
        s.result = null;
        return;
      }
      case "mode": {
        if (!host) return;
        const m: Mode = g.mode === "likely" ? "likely" : "never";
        if (m === s.mode && s.phase === "draw") return;
        s.mode = m;
        toDraw(s, api);
        return;
      }
      case "heat": {
        if (!host) return;
        const h: Heat = g.heat === 2 ? 2 : 1;
        if (h === heatOf(s)) return;
        s.heat = h;
        toDraw(s, api);
        return;
      }
      case "fingers": {
        // between cards only, and a new count starts a new game
        if (!host || s.phase !== "draw") return;
        s.fingers = asFingers(g.n);
        s.lost = {};
        return;
      }
    }
  },

  timer(s, key, _d, api) {
    if (key === "answer") reveal(s, api);
  },

  leave(s, pid, api) {
    delete s.ans[pid];
    delete s.votes[pid];
    if (s.reader === pid) s.reader = api.ids()[0] ?? "";
    if (s.phase === "answer" && everyoneIn(s, api)) reveal(s, api);
  },

  view(s, pid): PromptsView {
    const c = cardOf(s);
    return {
      id: "prompts",
      mode: s.mode,
      heat: heatOf(s),
      phase: s.phase,
      reader: s.reader,
      card: c ? { zh: c.zh, en: c.en } : null,
      endsAt: s.endsAt,
      answered: s.mode === "never" ? Object.keys(s.ans) : Object.keys(s.votes),
      mine: s.mode === "never" ? s.ans[pid] ?? null : s.votes[pid] ?? null,
      result: s.phase === "reveal" ? s.result : null,
      left: s.decks[keyOf(s)]?.length ?? list(s).length,
      fingers: s.fingers ?? 0,
      lost: s.lost ?? {},
      tally: s.tally ?? {},
    };
  },
};
