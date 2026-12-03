import { CARDS, CATS, isCat, MILD, SPICY_FROM, type Cat, type Mode } from "../../../data/prompts";
import type { PromptsTally, PromptsView } from "../../protocol";
import { asFingers, counted, deal, fold, hasWho, leftIn, pickWho, WHO_MIN, type Fingers } from "../../prompts";
import { range, type Api, type GameDef } from "../api";

/*
 * 我从来没有 and 谁最有可能 online. The host picks the 分类 (`packs`) the cards come from. A room
 * kept from before 分类 has `heat` instead (2: 辣 only) and its decks under old names; one from
 * before 尺度 and 数手指 has neither, nor `fingers`, `lost` or `tally`. Both play on (see norm).
 */
type S = {
  mode: Mode;
  packs?: Cat[];
  heat?: 1 | 2;
  decks?: unknown;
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
  /** the places (in CARDS) not dealt yet, per game: every category, dealt from the end */
  piles?: Partial<Record<Mode, number[]>>;
  /** 点名卡: the player the card that's out names (they sit it out), and the one named before */
  who?: string | null;
  lastWho?: string | null;
};
type N = S & { packs: Cat[] };

/**
 * A room from before 分类 carries on: on 辣 it deals 辣 only (its card, kept by its place among the
 * spicy ones, moves to its place in the one list), otherwise every category but 辣.
 */
function norm(s: S): N {
  if (!s.packs) {
    const hot = s.heat === 2;
    s.packs = hot ? ["spicy"] : [...MILD];
    if (hot && s.card !== null) s.card += SPICY_FROM[s.mode];
    delete s.heat;
    delete s.decks;
  }
  return s as N;
}

const ANSWER_MS = 30_000;
const cardOf = (s: S) => (s.card === null ? undefined : CARDS[s.mode][s.card]);
/** in the order the switches show them */
const ordered = (packs: Cat[]) => CATS.map((k) => k.id).filter((id) => packs.includes(id));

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
    // (the player a 点名卡 names sits it out)
    const playing = players.filter((id) => id !== s.who);
    const yes = playing.filter((id) => s.ans[id] === true);
    const answered = playing.filter((id) => s.ans[id] !== undefined).length;
    // story time: the only one who had (out of three or more who answered) tells it
    const only = yes.length === 1 && answered >= 3 ? yes[0] : null;
    const all = yes.length >= 2 && yes.length === playing.length;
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
  return s.mode === "never" ? ids.every((id) => id === s.who || s.ans[id] !== undefined) : ids.every((id) => s.votes[id] !== undefined);
}

/** Back to drawing, with no card out. */
function toDraw(s: S, api: Api) {
  s.phase = "draw";
  s.card = null;
  s.who = null;
  s.result = null;
  api.clear("answer");
}

export const prompts: GameDef<S> = {
  id: "prompts",
  min: 2,
  init(api) {
    return {
      mode: "never",
      packs: [...MILD],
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
      piles: {},
    };
  },

  act(st, pid, g, api) {
    const s = norm(st);
    const host = api.isHost(pid);
    switch (g.x) {
      case "draw": {
        if (s.phase !== "draw" || (pid !== s.reader && !host)) return;
        const piles = (s.piles ??= {});
        const pile = (piles[s.mode] ??= api.shuffle(range(CARDS[s.mode].length)));
        const ids = api.ids();
        // 点名卡 only with three or more players: the one named sits the card out
        s.card = deal(pile, CARDS[s.mode], s.packs, (a) => api.shuffle([...a]), null, (i) => ids.length >= WHO_MIN || !hasWho(CARDS[s.mode][i]));
        s.who = hasWho(CARDS[s.mode][s.card]) ? pickWho(ids, s.lastWho ?? null, () => api.rand()) : null;
        if (s.who) s.lastWho = s.who;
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
        if (s.phase !== "answer" || s.mode !== "never" || typeof g.yes !== "boolean" || !api.has(pid) || pid === s.who) return;
        s.ans[pid] = g.yes;
        if (everyoneIn(s, api)) reveal(s, api);
        return;
      }
      case "vote": {
        const target = String(g.target ?? "");
        if (s.phase !== "answer" || s.mode !== "likely" || !api.has(target) || target === pid || target === s.who || !api.has(pid)) return;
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
        s.who = null;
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
      case "packs": {
        // any time: the card that's out stays, the next one comes from the new 分类
        if (!host || !Array.isArray(g.packs)) return;
        const packs = ordered((g.packs as unknown[]).filter(isCat));
        if (packs.length) s.packs = packs;
        return;
      }
      case "heat": {
        // (a phone still on the page from before 分类)
        if (!host) return;
        s.packs = g.heat === 2 ? ["spicy"] : [...MILD];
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

  timer(st, key, _d, api) {
    if (key === "answer") reveal(norm(st), api);
  },

  leave(st, pid, api) {
    const s = norm(st);
    delete s.ans[pid];
    delete s.votes[pid];
    // a card naming them names nobody now
    if (s.who === pid) s.who = null;
    if (s.reader === pid) s.reader = api.ids()[0] ?? "";
    if (s.phase === "answer" && everyoneIn(s, api)) reveal(s, api);
  },

  view(st, pid): PromptsView {
    const s = norm(st);
    const c = cardOf(s);
    const pile = s.piles?.[s.mode];
    return {
      id: "prompts",
      mode: s.mode,
      packs: s.packs,
      phase: s.phase,
      reader: s.reader,
      card: c ? { zh: c.zh, en: c.en, cat: c.cat } : null,
      who: s.who ?? null,
      endsAt: s.endsAt,
      answered: s.mode === "never" ? Object.keys(s.ans) : Object.keys(s.votes),
      mine: s.mode === "never" ? s.ans[pid] ?? null : s.votes[pid] ?? null,
      result: s.phase === "reveal" ? s.result : null,
      left: pile ? leftIn(pile, CARDS[s.mode], s.packs) : CARDS[s.mode].filter((x) => s.packs.includes(x.cat)).length,
      fingers: s.fingers ?? 0,
      lost: s.lost ?? {},
      tally: s.tally ?? {},
    };
  },
};
