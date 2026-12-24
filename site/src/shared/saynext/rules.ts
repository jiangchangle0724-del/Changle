import { CHAINS, LETTER_THINGS, SHAPES } from "../../data/saynext/cards";
import { LETTERS_EN, LETTERS_ZH, STARTS } from "../../data/saynext/letters";

/**
 * 接得上 · Say Next: a burning fuse goes back and forth between two teams. Say something that follows, out loud,
 * and hand it over before it runs out. Every pass makes the next fuse shorter. The same rules run on the one
 * phone in the middle of the table and on the rooms server. Nothing here is a secret, and nothing listens.
 */
export type Side = "left" | "right";
export const SIDES = ["left", "right"] as const;
export const other = (s: Side): Side => (s === "left" ? "right" : "left");

export type Lang = "zh" | "en";
/** 成语接龙 / 叠词 / 首字母造句, and Last Letter / Word Chain / Initials */
export const KINDS = ["idiom", "shape", "letters", "last", "chain", "initials"] as const;
export type Kind = (typeof KINDS)[number];
export const KINDS_OF: Record<Lang, readonly Kind[]> = { zh: ["idiom", "shape", "letters"], en: ["last", "chain", "initials"] };
export const isSentence = (k: Kind) => k === "letters" || k === "initials";

/** how many of each there are */
export const DECK: Record<Kind, number> = { idiom: STARTS.length, shape: SHAPES.length, letters: LETTERS_ZH.length, last: LETTER_THINGS.length, chain: CHAINS.length, initials: LETTERS_EN.length };

/** What is on the table: what kind, which card, and (a sentence from first letters) the one after every pass. */
export type Card = { kind: Kind; i: number };

/** the first fuse, what each pass takes off it, and the shortest it gets */
export const FUSE = { first: 10_000, step: 500, least: 4000 };
/** a whole sentence from five letters nobody saw coming needs longer */
export const LONG = { first: 20_000, step: 1000, least: 9000 };
export function fuse(kind: Kind, passes: number) {
  const f = isSentence(kind) ? LONG : FUSE;
  return Math.max(f.least, f.first - passes * f.step);
}
/** nobody hands it over this fast: the second half of a double tap */
export const TOO_SOON = 350;
/** back to whoever said something that didn't count: at least this long */
const BACK_MS = 3000;
/** 不算 is good for this many a round, for each team: a no takes one, so that it isn't a way to buy time */
export const OBJECTIONS = 2;
export const ROUNDS_TO_WIN = 2;

export type Pass = { round: number; side: Side; who: string | null; ms: number };
export type Table = {
  phase: "ready" | "burn" | "vote" | "boom" | "end";
  cards: Card[];
  /** 同音也行: idioms may go on by sound */
  sound: boolean;
  round: number;
  /** passes since the fuse was lit */
  n: number;
  turn: Side;
  /** who was named to answer (null: anybody in the team) */
  called: string | null;
  /** this fuse: when it was lit, how long it is, when it is out (the caller's clock) */
  at: number;
  span: number;
  until: number;
  /** what was left on it when somebody said 不算, and what the ones before had left */
  left: number;
  spare: number;
  no: Record<Side, number>;
  wins: Record<Side, number>;
  log: Pass[];
  calls: Record<string, number>;
  /** sentences: how many cards this round has gone through */
  deal: number;
};

type Rand = (n: number) => number;
const shuffled = <T>(a: readonly T[], int: Rand): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = int(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** Three rounds' cards: one kind all through, or each round another. `seen`: cards of the last games ("idiom:3"). */
export function deal(lang: Lang, kind: Kind | "mix", int: Rand, seen: readonly string[] = []): Card[] {
  const kinds = kind === "mix" ? shuffled(KINDS_OF[lang], int) : [kind, kind, kind];
  const cards: Card[] = [];
  for (const k of kinds) {
    const all = Array.from({ length: DECK[k] }, (_, i) => i).filter((i) => !cards.some((c) => c.kind === k && c.i === i));
    const fresh = all.filter((i) => !seen.includes(`${k}:${i}`));
    const from = fresh.length ? fresh : all;
    cards.push({ kind: k, i: from[int(from.length)] });
  }
  return cards;
}

export function newTable(cards: Card[], first: Side, sound: boolean): Table {
  return { phase: "ready", cards, sound, round: 0, n: 0, turn: first, called: null, at: 0, span: 0, until: 0, left: 0, spare: 0, no: { left: 0, right: 0 }, wins: { left: 0, right: 0 }, log: [], calls: {}, deal: 0 };
}
export const cardOf = (t: Table): Card => t.cards[Math.min(t.round, t.cards.length - 1)];
/** The letters on show: a new five after every pass, a walk through the deck from the round's own card. */
export const letterAt = (t: Table): number => {
  const c = cardOf(t);
  return (c.i + t.deal * 37) % DECK[c.kind];
};

const lit = (t: Table, now: number, span: number): Table => ({ ...t, phase: "burn", at: now, span, until: now + span });

/** The round begins: `now` may lie a little ahead. */
export function light(t: Table, now: number): Table {
  if (t.phase !== "ready") return t;
  return lit({ ...t, n: 0, deal: 0, called: null, no: { left: 0, right: 0 } }, now, fuse(cardOf(t).kind, 0));
}

/** They said it: over to the others, or to one of them by name. `by`: whose phone it was, if a phone is one person's. */
export function pass(t: Table, side: Side, now: number, called: string | null = null, by: string | null = null): Table {
  if (t.phase !== "burn" || t.turn !== side || now - t.at < TOO_SOON || now >= t.until) return t;
  const n = t.n + 1;
  return lit(
    {
      ...t,
      n,
      deal: t.deal + 1,
      turn: other(side),
      called,
      calls: called ? { ...t.calls, [called]: (t.calls[called] ?? 0) + 1 } : t.calls,
      spare: t.until - now,
      log: [...t.log, { round: t.round, side, who: t.called ?? by, ms: now - t.at }],
    },
    now,
    fuse(cardOf(t).kind, n),
  );
}

/** 不算: the ones who have it now say that what they were given doesn't count. The fuse waits for the table. */
export function object(t: Table, side: Side, now: number): Table {
  if (t.phase !== "burn" || t.turn !== side || !t.n || t.no[side] >= OBJECTIONS || now >= t.until) return t;
  return { ...t, phase: "vote", left: t.until - now, no: { ...t.no, [side]: t.no[side] + 1 } };
}
/** It counts: the fuse goes on from where it was. It doesn't: back to whoever said it, with what they had left. */
export function rule(t: Table, counts: boolean, now: number): Table {
  if (t.phase !== "vote") return t;
  if (counts) return { ...t, phase: "burn", until: now + t.left, at: now + t.left - t.span };
  const span = Math.max(BACK_MS, t.spare);
  const back = t.log[t.log.length - 1];
  const calls = t.called ? { ...t.calls, [t.called]: t.calls[t.called] - 1 } : t.calls;
  // (they were right: that one doesn't use up an objection)
  return lit({ ...t, n: t.n - 1, deal: t.deal - 1, turn: other(t.turn), called: back?.who ?? null, calls, log: t.log.slice(0, -1), no: { ...t.no, [t.turn]: t.no[t.turn] - 1 } }, now, span);
}

/** Has it burnt down? Whoever holds it loses the round. */
export function burn(t: Table, now: number): Table {
  if (t.phase !== "burn" || now < t.until) return t;
  const w = other(t.turn);
  const wins = { ...t.wins, [w]: t.wins[w] + 1 };
  return { ...t, phase: wins[w] >= ROUNDS_TO_WIN ? "end" : "boom", wins };
}
/** The next round, begun by whoever lost the last. */
export function next(t: Table): Table {
  return t.phase === "boom" ? { ...t, phase: "ready", round: t.round + 1, n: 0, deal: 0, called: null } : t;
}
export const winner = (t: Pick<Table, "wins">): Side | null => SIDES.find((s) => t.wins[s] >= ROUNDS_TO_WIN) ?? null;

export type Awards = {
  /** said in all */
  said: number;
  longest: number;
  quick: Pass | null;
  /** named most often */
  called: { pid: string; n: number } | null;
};
export function awards(t: Table): Awards {
  const per = new Map<number, number>();
  for (const p of t.log) per.set(p.round, (per.get(p.round) ?? 0) + 1);
  const quick = t.log.reduce<Pass | null>((a, p) => (!a || p.ms < a.ms ? p : a), null);
  const most = Object.entries(t.calls).reduce<{ pid: string; n: number } | null>((a, [pid, n]) => (n > (a?.n ?? 0) ? { pid, n } : a), null);
  return { said: t.log.length, longest: Math.max(0, ...per.values()), quick, called: most };
}

/** What stands on the card. */
export function face(card: Card, at = card.i): { big: string; small?: string; /** one way out, or several */ say: string[] } {
  switch (card.kind) {
    case "idiom":
      return { big: STARTS[card.i], say: [] };
    case "shape": {
      const s = SHAPES[card.i];
      return { big: s.name, small: s.tip, say: s.say.split(" ") };
    }
    case "letters": {
      const x = LETTERS_ZH[at];
      return { big: x.slice(5).split("").join(" "), say: [x.slice(0, 5)] };
    }
    case "last": {
      const s = LETTER_THINGS[card.i];
      return { big: s.first, small: s.name, say: s.say.split(", ") };
    }
    case "chain": {
      const s = CHAINS[card.i].split(", ");
      return { big: s[0], say: s.slice(1) };
    }
    case "initials": {
      const x = LETTERS_EN[at];
      return { big: x.split(/\s+/).map((w) => w[0].toUpperCase()).join(" "), say: [x] };
    }
  }
}
