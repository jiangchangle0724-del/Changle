import { askFor, CARDS, catAt, CATS, DEPTH, FAMILY_ALL, festAt, isCat, isFamily, isHot, isTonights, leadIn, LISTED, MILD, SHOWS, SPICY_FROM, toDo, type Cat, type Fest, type Mode } from "../../../data/prompts";
import type { PromptsTally, PromptsView } from "../../protocol";
import { asFingers, CARD_ROOM, counted, deal, FAMILY_FINGERS, fitCard, fillWho, fold, hasWho, joinIn, leftIn, metBy, oldTwist, pickWho, placesIn, PROMPTS_LOT, promptsFlips, twistFor, WHO_MIN, type Fingers, type Twist } from "../../prompts";
import { clean, range, type Api, type GameDef } from "../api";
import { WHO_PLAYERS } from "../../whodid";
import { huntAct, huntLeave, huntView, newHunt, pauseHunt, tell, type Hunt } from "./whodid";

/** A card someone at the table wrote, dropped in unseen and unsigned (12-22). */
type Slip = { id: string; mode: Mode; text: string; by: string };
/** The most of them a table can have waiting. */
export const PROMPT_SLIPS = 60;
/** One the AI wrote for tonight (worker/aiPrompts.ts), and how many come at once. */
type Written = { zh: string; en: string };
export const PROMPT_AI = 10;

/*
 * 我从来没有 and 谁最有可能 online. The host picks the 分类 (`packs`) the cards come from. A room
 * kept from before 分类 has `heat` instead (2: 辣 only) and its decks under old names; one from
 * before 尺度 and 数手指 has neither, nor `fingers`, `lost` or `tally`; one from before 12-22 has
 * nothing below `lastWho`. They all play on (see norm). A family table is one with 全家版's 分类 (the
 * host's phone picks them when it's in 全家模式): a card costs a finger there, never a drink. 谁干的, the third
 * way to play, has its rules in ./whodid.ts: it's on while `hunting`, and what's been handed in stays in `hunt`.
 */
type S = {
  mode: Mode;
  packs?: Cat[];
  /** 限定: false once the host has turned the feast's cards off */
  festive?: boolean;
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
  /** how long each list was the last time its pile was looked at (none in a room from before 12-25: LISTED) */
  listed?: Partial<Record<Mode, number>>;
  /** how many here have met each card on other nights, a digit a place, and whose phones have said so this game */
  met?: Partial<Record<Mode, string>>;
  told?: string[];
  /** 点名卡: the player the card that's out names (they sit it out), and the one named before */
  who?: string | null;
  lastWho?: string | null;
  /** cards dealt this game */
  n?: number;
  /** the card that's out is one of the table's own: its words, as written */
  own?: string | null;
  slips?: Slip[];
  slipN?: number;
  /** the AI's for tonight, sent over by the host's phone: waiting, per game, and the one that's out */
  ai?: Partial<Record<Mode, Written[]>>;
  aiCard?: Written | null;
  /** 加料卡: the one that's out, whether the host has them on, how long ago the last one was and which; and what 追问 has asked tonight */
  twist?: Twist | null;
  twists?: boolean;
  twistAgo?: number;
  lastTwist?: Twist | null;
  asked?: string[];
  hunting?: boolean;
  hunt?: Hunt | null;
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
const cardOf = (s: S): { zh: string; en: string; cat?: Cat; season?: Fest } | undefined => {
  const card = s.card === null ? undefined : CARDS[s.mode][s.card];
  return s.aiCard ?? (s.own ? { zh: s.own, en: s.own } : card && { zh: card.zh, en: card.en, cat: catAt(card, s.packs ?? MILD), ...(card.season && { season: card.season }) });
};
/** in the order the switches show them; a table is a family one or it isn't */
const ordered = (packs: Cat[]) => {
  const theirs = FAMILY_ALL.filter((id) => packs.includes(id));
  return theirs.length ? theirs : CATS.map((k) => k.id).filter((id) => packs.includes(id));
};

/** The card, on the stamp: said in full, with the name of whoever it names. */
function noteFor(s: S, api: Api) {
  const c = cardOf(s);
  if (!c) return undefined;
  const name = s.who ? (api.nameOf?.(s.who) ?? "") : "";
  const zh = fillWho(c.zh, name || "TA", "zh");
  const en = fillWho(c.en, name || "them", "en");
  const lead = leadIn(s.mode, c.season);
  return { zh: `${lead.zh}${zh}`, en: `${s.mode === "likely" && !c.season ? "Most likely to" : lead.en} ${en}` };
}

/** The next card goes out: the AI's for tonight first; then one the table wrote, turn about with the deck's; or the deck's. */
function draw(s: N, api: Api) {
  const ids = api.ids();
  const n = (s.n ?? 0) + 1;
  s.n = n;
  s.who = null;
  s.card = null;
  s.aiCard = s.ai?.[s.mode]?.shift() ?? null;
  const waiting = (s.slips ?? []).filter((x) => x.mode === s.mode);
  const slip = waiting.length && !s.own && !s.aiCard ? waiting[api.int(waiting.length)] : null;
  if (s.aiCard) s.own = null;
  else if (slip) {
    s.own = slip.text;
    s.slips = (s.slips ?? []).filter((x) => x.id !== slip.id);
  } else {
    s.own = null;
    const cards = CARDS[s.mode];
    const piles = (s.piles ??= {});
    const laid = piles[s.mode];
    const pile = laid ?? (piles[s.mode] = api.shuffle(range(cards.length)));
    if (laid) joinIn(pile, s.listed?.[s.mode] ?? LISTED[s.mode], cards.length, (n) => api.int(n));
    s.listed = { ...s.listed, [s.mode]: cards.length };
    const fest = s.festive === false ? null : festAt(api.now);
    // 点名卡 only with three or more players: the one named sits the card out
    s.card = deal(pile, cards, s.packs, (a) => api.shuffle([...a]), null, (i) => ids.length >= WHO_MIN || !hasWho(cards[i]), { n, depth: (i) => DEPTH[catAt(cards[i], s.packs)], random: () => api.rand(), met: (i) => Number(s.met?.[s.mode]?.[i] ?? 0), tonight: (i) => isTonights(cards[i], s.packs, fest) });
    s.who = hasWho(cards[s.card]) ? pickWho(ids, s.lastWho ?? null, () => api.rand()) : null;
    if (s.who) s.lastWho = s.who;
  }
  const ago = (s.twistAgo ?? 0) + 1;
  const twist = s.twists === false || s.fingers || s.who ? null : twistFor(n, ago, s.lastTwist ?? null, { mode: s.mode, players: ids.length, hot: isHot(s.packs), online: true, custom: !!api.customPenalty }, () => api.rand());
  s.twist = twist;
  s.twistAgo = twist ? 0 : ago;
  if (twist) s.lastTwist = twist;
  s.ans = {};
  s.votes = {};
  s.result = null;
  s.phase = "answer";
  s.endsAt = api.now + ANSWER_MS;
  api.timer("answer", s.endsAt);
}

/** On to whoever reads next. Someone folded their last finger: everyone's come back up for the next game. */
function pass(s: S, api: Api) {
  if (s.result?.out?.length) {
    s.lost = {};
    s.tally = {};
  }
  s.reader = api.next(s.reader);
}

function reveal(s: N, api: Api) {
  if (s.phase !== "answer") return;
  api.clear("answer");
  s.phase = "reveal";
  const players = api.ids();
  const flip = s.twist === "flip";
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
    // 反转: whoever hasn't (said so: no answer is no answer)
    guilty = flip ? playing.filter((id) => s.ans[id] === false) : yes;
  } else {
    const counts: Record<string, number> = {};
    for (const [voter, target] of Object.entries(s.votes)) if (api.has(voter) && api.has(target)) counts[target] = (counts[target] ?? 0) + 1;
    const max = Math.max(0, ...Object.values(counts));
    const top = max > 0 ? Object.keys(counts).filter((id) => counts[id] === max) : [];
    s.result = { yes: null, counts, votes: { ...s.votes }, top };
    // (反转 votes for the least likely: no title for that)
    if (!flip) s.tally = counted(s.tally ?? {}, top, "v");
    guilty = top;
  }
  // 替罪羊: one of them, by lot, drinks two for all; 最慢: whoever chose last does too (and whoever never did)
  const lot = s.twist === "one" && guilty.length > 1;
  if (lot) guilty = [guilty[api.int(guilty.length)]];
  if (s.twist === "last") {
    const said = Object.keys(s.mode === "never" ? s.ans : s.votes).filter((id) => players.includes(id));
    const none = players.filter((id) => !said.includes(id) && !(s.mode === "never" && id === s.who));
    const slow = none.length ? none : said.slice(-1);
    s.result.slow = slow;
    guilty = [...guilty, ...slow.filter((id) => !guilty.includes(id))];
  }
  if (s.twist === "ask" && guilty.length) {
    s.result.ask = askFor(s.mode, cardOf(s)?.cat, s.asked ?? [], () => api.rand());
    s.asked = [...(s.asked ?? []), s.result.ask.zh];
  }
  s.result.drink = guilty;
  // the stamp waits until every answer has flipped and everyone has seen what they came to
  // (谁最有可能 has more to look at: who picked whom)
  const delay = promptsFlips(players.length) + (s.mode === "never" ? 1100 : 1700) + (lot ? PROMPTS_LOT : 0);
  // 数手指: each one caught folds a finger; whoever folds their last one finishes their drink, after
  // the others' sip, and the next card starts a new game
  const fingers = s.fingers ?? 0;
  let out: string[] = [];
  if (fingers > 0 && guilty.length) {
    const folded = fold(s.lost ?? {}, guilty, fingers);
    s.lost = folded.lost;
    out = folded.out;
    if (out.length) s.tally = counted(s.tally ?? {}, out, "x");
  }
  s.result.out = out;
  if (isFamily(s.packs)) {
    // a finger is all it costs; whoever has none left is called on stage (on the phones and the big screen, not by a stamp)
    if (out.length) s.result.act = api.customPenalty ? null : SHOWS[api.int(SHOWS.length)];
    api.fx("reveal");
    return;
  }
  const rest = guilty.filter((id) => !out.includes(id));
  // (a 加料卡 with something to do says so on the stamp, where the card's words are otherwise)
  const does = toDo(s.twist, s.mode, s.result.ask, !!api.customPenalty);
  if (rest.length) api.penalty(rest, s.twist === "double" || s.twist === "one" ? "two" : "sip", does ?? noteFor(s, api), { delay });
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
  s.own = null;
  s.aiCard = null;
  s.who = null;
  s.twist = null;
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
      listed: { never: CARDS.never.length, likely: CARDS.likely.length },
      n: 0,
      slips: [],
      twists: true,
    };
  },

  act(st, pid, g, api) {
    const s = norm(st);
    const host = api.isHost(pid);
    if (s.hunting && huntAct(s, pid, g, api)) return;
    switch (g.x) {
      case "draw": {
        // from the reveal, one tap by whoever reads next is both: on to them, and their card
        if (s.phase === "reveal" && (host || pid === s.reader || pid === api.next(s.reader))) pass(s, api);
        else if (s.phase !== "draw" || (pid !== s.reader && !host)) return;
        draw(s, api);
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
        pass(s, api);
        toDraw(s, api);
        return;
      }
      case "add": {
        // a card of their own, from any player's phone: nobody sees whose
        const m: Mode = g.mode === "likely" ? "likely" : "never";
        const text = fitCard(clean(g.text, 2 * CARD_ROOM));
        const slips = (s.slips ??= []);
        if (!text || !api.has(pid) || slips.length >= PROMPT_SLIPS || slips.some((x) => x.mode === m && x.text === text)) return;
        s.slipN = (s.slipN ?? 0) + 1;
        slips.push({ id: `o${s.slipN}`, mode: m, text, by: pid });
        return;
      }
      case "clearOwn": {
        if (host) s.slips = [];
        return;
      }
      case "ai": {
        // tonight's ten, from the host's phone (it asked for them): next up, in place of any left over
        if (!host || !Array.isArray(g.cards)) return;
        const cards = (g.cards as unknown[]).slice(0, PROMPT_AI).flatMap((c) => {
          const { zh, en } = (c ?? {}) as { zh?: unknown; en?: unknown };
          const card = { zh: clean(zh, 60), en: clean(en, 140) };
          return card.zh && card.en ? [card] : [];
        });
        if (cards.length) (s.ai ??= {})[g.mode === "likely" ? "likely" : "never"] = cards;
        return;
      }
      case "skip": {
        // one of the AI's isn't fit to play: it goes, nobody drinks, and the same reader has the next one
        if (!host || !s.aiCard || s.phase !== "answer") return;
        draw(s, api);
        api.fx("card", pid);
        return;
      }
      case "met": {
        // the cards this phone has met on other nights, once a game: the ones nobody here has come first
        if (!api.has(pid) || s.told?.includes(pid)) return;
        s.told = [...(s.told ?? []), pid];
        for (const m of ["never", "likely"] as const) s.met = { ...s.met, [m]: metBy(s.met?.[m], placesIn(g[m], CARDS[m].length), CARDS[m].length) };
        return;
      }
      case "twists": {
        if (host && typeof g.on === "boolean") s.twists = g.on;
        return;
      }
      case "festive": {
        // (the card that's out stays, like with 分类)
        if (host && typeof g.on === "boolean") s.festive = g.on;
        return;
      }
      case "mode": {
        if (!host) return;
        if (g.mode === "who") {
          if (s.hunting || api.ids().length < WHO_PLAYERS) return;
          toDraw(s, api);
          s.hunting = true;
          s.hunt ??= newHunt();
          return;
        }
        const m: Mode = g.mode === "likely" ? "likely" : "never";
        if (s.hunting) {
          s.hunting = false;
          if (s.hunt) pauseHunt(s.hunt, api);
        } else if (m === s.mode && s.phase === "draw") return;
        s.mode = m;
        toDraw(s, api);
        return;
      }
      case "packs": {
        // any time: the card that's out stays, the next one comes from the new 分类
        if (!host || !Array.isArray(g.packs)) return;
        const packs = ordered((g.packs as unknown[]).filter(isCat));
        if (!packs.length) return;
        // to a family table, or back: another game, with everyone's fingers up (or not counted)
        if (isFamily(packs) !== isFamily(s.packs)) {
          s.fingers = isFamily(packs) ? FAMILY_FINGERS : 0;
          s.lost = {};
          s.tally = {};
          if (s.phase !== "draw") toDraw(s, api);
        }
        s.packs = packs;
        return;
      }
      case "act": {
        // 换一个: another little act for whoever is on stage, from their own phone or the host's
        const { result } = s;
        if (s.phase !== "reveal" || !result?.act || !(host || result.out?.includes(pid))) return;
        const others = SHOWS.filter((x) => x.zh !== result.act?.zh);
        result.act = others[api.int(others.length)];
        api.fx("card", pid);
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
        if (!host || s.phase !== "draw" || (isFamily(s.packs) && !asFingers(g.n))) return;
        s.fingers = asFingers(g.n);
        s.lost = {};
        return;
      }
    }
  },

  timer(st, key, _d, api) {
    if (key !== "answer") return;
    const s = norm(st);
    if (s.hunting) tell(s, api);
    else reveal(s, api);
  },

  leave(st, pid, api) {
    const s = norm(st);
    delete s.ans[pid];
    delete s.votes[pid];
    // a card naming them names nobody now
    if (s.who === pid) s.who = null;
    if (s.reader === pid) s.reader = api.ids()[0] ?? "";
    huntLeave(s, pid, api);
    if (s.phase === "answer" && everyoneIn(s, api)) reveal(s, api);
  },

  view(st, pid, api): PromptsView {
    const s = norm(st);
    const c = cardOf(s);
    const pile = s.piles?.[s.mode];
    // (counted once, not for each of a thousand cards)
    const crowd = api.ids().length >= WHO_MIN;
    const view: PromptsView = {
      id: "prompts",
      mode: s.mode,
      packs: s.packs,
      family: isFamily(s.packs),
      phase: s.phase,
      reader: s.reader,
      next: api.next(s.reader),
      n: s.n ?? 0,
      card: c ? { zh: c.zh, en: c.en, ...(c.cat ? { cat: c.cat } : {}), ...(c.season ? { season: c.season } : {}) } : null,
      fest: festAt(api.now),
      festive: s.festive !== false,
      own: !!s.own,
      ai: !!s.aiCard,
      aiLeft: s.ai?.[s.mode]?.length ?? 0,
      who: s.who ?? null,
      twist: oldTwist(s.twist),
      trick: s.twist ?? null,
      twists: s.twists !== false,
      endsAt: s.endsAt,
      answered: s.mode === "never" ? Object.keys(s.ans) : Object.keys(s.votes),
      mine: s.mode === "never" ? s.ans[pid] ?? null : s.votes[pid] ?? null,
      result: s.phase === "reveal" ? s.result : null,
      left: leftIn(pile ?? range(CARDS[s.mode].length), CARDS[s.mode], s.packs, (i) => crowd || !hasWho(CARDS[s.mode][i])),
      slips: {
        never: (s.slips ?? []).filter((x) => x.mode === "never").length,
        likely: (s.slips ?? []).filter((x) => x.mode === "likely").length,
        mine: (s.slips ?? []).filter((x) => x.by === pid).length,
      },
      knows: !api.has(pid) || !!s.told?.includes(pid),
      fingers: s.fingers ?? 0,
      lost: s.lost ?? {},
      tally: s.tally ?? {},
    };
    const h = s.hunting ? s.hunt : null;
    if (!h) return view;
    // (a phone still on the page from before 谁干的 sees the card, and who has pointed)
    const { up } = h;
    return {
      ...view,
      mode: "never",
      phase: h.phase === "guess" ? "answer" : h.phase === "told" ? "reveal" : "draw",
      n: h.n,
      card: up && (h.phase === "guess" || h.phase === "told") ? { zh: up.zh, en: up.en, ...(up.cat && { cat: up.cat }), ...(up.season && { season: up.season }) } : null,
      own: !!up && up.at === undefined,
      ai: false,
      who: null,
      twist: null,
      endsAt: h.endsAt,
      answered: Object.keys(h.votes),
      mine: null,
      result: null,
      hunt: huntView(h, pid, api),
    };
  },
};
