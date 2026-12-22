/**
 * How a computer player at the Euchre table thinks, and what your partner whispers to you (`advise`).
 *
 * It only ever looks at what its own seat can see: its hand, what is on the table, every card played
 * so far and who has run out of what (`Mind`). A computer player goes by rules of thumb (quickCard),
 * which take no time at all on the rooms server. The whisper is worked out on the phone (Weigher): the
 * cards nobody can see are dealt out many times over, and each deal is played to the end.
 * Whether to name trump is a sum: what each card in the hand is worth, fitted on 120,000 deals played
 * out (scripts/euchre_lab.ts), which comes out as the chance of taking three tricks.
 */
import { BOTS, effSuit, isTrump, legalPlays, partnerOf, power, rankOf, RANKS, sameColor, suitOf, SUITS, team, trickWinner, worstCard, type EMove, type ERank, type EState } from "./euchre";
import type { ECard, EPlay, ESuit, EuchreView } from "./protocol";

/** What one seat knows. */
export type Mind = {
  seat: number;
  phase: EState["phase"];
  hand: ECard[];
  counts: number[];
  dealer: number;
  upcard: ECard | null;
  trump: ESuit | null;
  maker: number | null;
  alone: boolean;
  sitter: number | null;
  trick: EPlay[];
  /** every card of the tricks already taken, and who played it */
  seen: EPlay[];
  tricks: [number, number];
  /** the card this seat threw away as the dealer */
  buried?: ECard | null;
};

export function mindOf(st: EState, seat: number): Mind {
  return {
    seat,
    phase: st.phase,
    hand: st.hands[seat],
    counts: st.hands.map((h) => h.length),
    dealer: st.dealer,
    upcard: st.upcard,
    trump: st.trump,
    maker: st.maker,
    alone: st.alone,
    sitter: st.sitter,
    trick: st.trick,
    seen: st.seen ?? [],
    tricks: st.tricks,
    buried: seat === st.dealer ? st.buried : null,
  };
}

/** The same, from what the rooms server (or the one phone) shows a seat: null when it isn't in the game. */
export function mindOfView(v: EuchreView): Mind | null {
  if (v.mySeat === null || v.phase === "setup") return null;
  return {
    seat: v.mySeat,
    phase: v.phase,
    hand: v.hand,
    counts: v.counts,
    dealer: v.dealer,
    upcard: v.turned ?? v.upcard,
    trump: v.trump,
    maker: v.maker,
    alone: v.alone,
    sitter: v.sitter,
    trick: v.trick,
    seen: v.seen ?? [],
    tricks: v.tricks,
    buried: v.buried ?? null,
  };
}

const ORDER: Record<ERank, number> = { "9": 0, "10": 1, J: 2, Q: 3, K: 4, A: 5 };
const lowest = (cs: ECard[], key: (c: ECard) => number) => cs.reduce((a, b) => (key(b) < key(a) ? b : a));

/* ------------------------------------------------------------------ naming trump */

/** What a hand is worth if `trump` were trump: the features the fit was made on, in this order. */
export function features(hand: ECard[], trump: ESuit, leads: boolean): number[] {
  const f = new Array<number>(13).fill(0);
  let n = 0;
  const off = new Map<ESuit, ERank[]>();
  for (const c of hand) {
    if (isTrump(c, trump)) {
      n++;
      const r = rankOf(c);
      f[r === "J" ? (suitOf(c) === trump ? 0 : 1) : r === "A" ? 2 : r === "K" ? 3 : r === "Q" ? 4 : 5]++;
    } else off.set(suitOf(c), [...(off.get(suitOf(c)) ?? []), rankOf(c)]);
  }
  for (const [s, rs] of off) {
    if (rs.includes("A")) f[sameColor(trump) === s ? 6 : 7]++;
    else if (rs.includes("K")) f[8] += rs.length > 1 ? 1 : 0.5;
  }
  if (n) f[9] = 3 - off.size;
  f[10] = n >= 4 ? 1 : 0;
  f[11] = leads ? 1 : 0;
  f[12] = n <= 1 ? 1 : 0;
  return f;
}

/** The fit: the thirteen features, then (round one) whose the turned card becomes and what it is, then the seat. */
const ROUND1 = [1.72, 1.24, 1, 0.85, 0.76, 0.69, 0.48, 0.56, 0.1, 0.22, 1.54, -0.96, -0.04, 0.49, -0.33, -0.56, -1.37, -0.78, -0.71, -2.33, -0.96, -0.4, -1.9];
/** The thirteen features, then the seat, twice each: another colour, the turned card's own colour. */
const ROUND2 = [1.53, 0.99, 0.83, 0.71, 0.54, 0.5, 0.51, 0.61, 0.1, 0.25, 1.67, -1.09, -0.06, -2.13, -1.34, -0.9, -0.19, -1.12, -1.6, -2.08, -1.75];
/** All five tricks without a partner. */
const ALL_FIVE = [3.37, 2.26, 1.47, 1.13, 1.11, 1.08, 2.35, 2.33, 1.32, 1.89, 0.08, 0.18, -0.7, -12.57];
/** How sure to be before naming trump, by seat from the dealer (the dealer, their left, their partner, their right). */
const SURE1 = [0.64, 0.75, 0.85, 0.72];
const SURE2 = [0, 0.51, 0.54, 0.66];
/** (at this, about one hand in sixteen is played alone: often enough to be a treat, and it comes off two times in three) */
const SURE_ALONE = 0.4;

const squash = (w: number[], f: number[]) => 1 / (1 + Math.exp(-f.reduce((a, x, i) => a + x * w[i], 0)));
const place = (m: Mind) => (m.seat - m.dealer + 4) % 4;

/** The hand a dealer is left with after taking the turned card and throwing one away. */
export function withUpcard(hand: ECard[], up: ECard, trump: ESuit) {
  const h = [...hand, up];
  h.splice(h.indexOf(worstCard(h, trump)), 1);
  return h;
}

export type Chance = { suit: ESuit; make: number; five: number };

/** Round one: how likely three tricks (and all five, alone) are if this seat orders the turned card up. */
export function chanceUp(m: Mind): Chance {
  const up = m.upcard!;
  const suit = suitOf(up);
  const at = place(m);
  const f = features(at === 0 ? withUpcard(m.hand, up, suit) : m.hand, suit, at === 1);
  const kind = rankOf(up) === "J" ? 0 : rankOf(up) === "A" || rankOf(up) === "K" ? 1 : 2;
  const side = [0, 0, 0, 0, 0, 0];
  if (at) side[(at === 2 ? 0 : 3) + kind] = 1;
  const seat = [0, 0, 0, 0];
  seat[at] = 1;
  return { suit, make: squash(ROUND1, [...f, ...side, ...seat]), five: squash(ALL_FIVE, [...f, 1]) };
}

/** Round two: the same for each suit that can still be named, the best first. */
export function chanceCall(m: Mind): Chance[] {
  const turned = suitOf(m.upcard!);
  const at = place(m);
  return SUITS.filter((s) => s !== turned)
    .map((suit) => {
      const f = features(m.hand, suit, at === 1);
      const seat = [0, 0, 0, 0, 0, 0, 0, 0];
      seat[at * 2 + (suit === sameColor(turned) ? 1 : 0)] = 1;
      return { suit, make: squash(ROUND2, [...f, ...seat]), five: squash(ALL_FIVE, [...f, 1]) };
    })
    .sort((a, b) => b.make - a.make);
}

/** Pass, or name trump. `nerve` is how much bolder (below 0) or shyer (above) than the sums this player is. */
export function chooseBid(m: Mind, nerve = 0): EMove {
  if (m.phase === "bid1") {
    const c = chanceUp(m);
    return c.make >= SURE1[place(m)] + nerve ? { t: "order", alone: c.five >= SURE_ALONE } : { t: "pass" };
  }
  const c = chanceCall(m)[0];
  // (the dealer has to name one)
  return m.seat === m.dealer || c.make >= SURE2[place(m)] + nerve ? { t: "call", suit: c.suit, alone: c.five >= SURE_ALONE } : { t: "pass" };
}

/* ------------------------------------------------------------------ every card known: the best line of play */

/*
 * For a deal where all hands are known, the most tricks the makers can take if everyone plays perfectly.
 * A card is one bit of 24, laid out for this trump: trump first (9 10 Q K A left right), then the other
 * suit of its colour (9 10 Q K A), then the two suits of the other colour (9 10 J Q K A). Inside a suit a
 * higher bit wins, so a trick is won by the highest bit of the suit that counts.
 */
const SUIT_AT = [0, 7, 12, 18, 24];
const MASK = [0x7f, 0x1f << 7, 0x3f << 12, 0x3f << 18];
const suitOfBit = (b: number) => (b < 1 << 7 ? 0 : b < 1 << 12 ? 1 : b < 1 << 18 ? 2 : 3);

export function bitsFor(trump: ESuit): Record<ECard, number> {
  const same = sameColor(trump);
  const rest = SUITS.filter((s) => s !== trump && s !== same);
  const out: Record<ECard, number> = {};
  (["9", "10", "Q", "K", "A"] as const).forEach((r, i) => {
    out[`${r}${trump}`] = 1 << i;
    out[`${r}${same}`] = 1 << (SUIT_AT[1] + i);
  });
  out[`J${same}`] = 1 << 5;
  out[`J${trump}`] = 1 << 6;
  rest.forEach((s, k) => RANKS.forEach((r, i) => (out[`${r}${s}`] = 1 << (SUIT_AT[2 + k] + i))));
  return out;
}

const top = (m: number) => 1 << (31 - Math.clz32(m));

export class Solver {
  private h: number[] = [0, 0, 0, 0];
  private known = new Map<number, number>();
  /** which seats are the makers' (they want tricks; the others want them not to have any) */
  constructor(
    private makers: 0 | 1,
    private sitter: number | null,
  ) {}

  private next(s: number) {
    const n = (s + 1) & 3;
    return n === this.sitter ? (n + 1) & 3 : n;
  }

  /** The makers' tricks from here, a trick under way. */
  from(hands: number[], turn: number, led: number, best: number, bestSeat: number, down: number) {
    this.h = hands.slice();
    this.known.clear();
    return down ? this.play(turn, led, best, bestSeat, down, best, 0, 9) : this.lead(turn, 0, 9);
  }

  /** The makers' tricks from the start of a trick led by `s`, as far as the answer lies between a and b. */
  private lead(s: number, a: number, b: number): number {
    const h = this.h;
    const mine = h[s];
    if (!mine) return 0;
    const all = h[0] | h[1] | h[2] | h[3];
    // (which cards are left says who holds them, on a deal that doesn't change)
    const key = all * 4 + s;
    const was = this.known.get(key);
    if (was !== undefined) {
      const lo = was & 15;
      const hi = was >> 4;
      if (lo === hi || lo >= b) return lo;
      if (hi <= a) return hi;
      if (lo > a) a = lo;
      if (hi < b) b = hi;
    }
    const v = this.pick(s, mine, -1, 0, s, 0, 0, a, b);
    this.known.set(key, v <= a ? (was !== undefined ? was & 15 : 0) | (v << 4) : v >= b ? v | ((was !== undefined ? was >> 4 : 9) << 4) : v | (v << 4));
    return v;
  }

  private play(s: number, led: number, best: number, bestSeat: number, down: number, onTable: number, a: number, b: number): number {
    const mine = this.h[s];
    const follow = mine & MASK[led];
    return this.pick(s, follow || mine, led, best, bestSeat, down, onTable, a, b);
  }

  /** Try each card worth telling apart, the likely best ones first. */
  private pick(s: number, can: number, led: number, best: number, bestSeat: number, down: number, onTable: number, a: number, b: number): number {
    const h = this.h;
    const max = (s & 1) === this.makers;
    let v = max ? -1 : 99;
    const seats = this.sitter === null ? 4 : 3;
    const others = (h[0] | h[1] | h[2] | h[3] | onTable) & ~h[s];
    const moves: number[] = [];
    for (let k = 0; k < 4; k++) {
      let m = can & MASK[k];
      let last = 0;
      while (m) {
        const c = top(m);
        m ^= c;
        // a card next to one already tried, with nobody's card between them, does the same thing
        if (last && !(others & (last - 1) & ~(c | (c - 1)))) continue;
        last = c;
        moves.push(c);
      }
    }
    if (moves.length > 1) {
      const wins = (c: number) => (down === 0 ? c : beats(c, best, led) ? 1 << 26 : 0);
      moves.sort((x, y) => wins(y) - wins(x) || (down === 0 ? 0 : x - y));
    }
    for (const c of moves) {
      h[s] ^= c;
      const l = down === 0 ? suitOfBit(c) : led;
      const w = down === 0 || beats(c, best, led);
      const nb = w ? c : best;
      const ns = w ? s : bestSeat;
      let got: number;
      if (down + 1 === seats) {
        const one = (ns & 1) === this.makers ? 1 : 0;
        got = one + this.lead(ns, a - one, b - one);
      } else got = this.play(this.next(s), l, nb, ns, down + 1, onTable | c, a, b);
      h[s] ^= c;
      if (max) {
        if (got > v) v = got;
        if (v > a) a = v;
      } else {
        if (got < v) v = got;
        if (v < b) b = v;
      }
      if (a >= b) break;
    }
    return v;
  }
}

/** Does card `c` take the trick from `best`, this suit led? (both as bits) */
function beats(c: number, best: number, led: number) {
  const cs = suitOfBit(c);
  const bs = suitOfBit(best);
  if (cs === bs) return c > best;
  return cs === 0 || (cs === led && bs !== 0);
}

/** What a hand is worth to its makers for this many tricks. */
export const pointsFor = (tricks: number, alone: boolean) => (tricks >= 5 ? (alone ? 4 : 2) : tricks >= 3 ? 1 : -2);

/* ------------------------------------------------------------------ dealing what can't be seen */

/** Who is known to have run out of which suit. */
export function voidsOf(m: Mind): Set<ESuit>[] {
  const out = [new Set<ESuit>(), new Set<ESuit>(), new Set<ESuit>(), new Set<ESuit>()];
  if (!m.trump) return out;
  const size = m.sitter === null ? 4 : 3;
  const plays = [...m.seen, ...m.trick];
  for (let i = 0; i < plays.length; i++) {
    const led = plays[i - (i % size)].card;
    const s = effSuit(led, m.trump);
    if (effSuit(plays[i].card, m.trump) !== s) out[plays[i].seat].add(s);
  }
  return out;
}

/** One way the cards this seat can't see may lie: everyone's hand, fitting all that has been seen. */
export function dealUnseen(m: Mind, rand: () => number): ECard[][] | null {
  const trump = m.trump!;
  const used = new Set<ECard>([...m.hand, ...m.seen.map((p) => p.card), ...m.trick.map((p) => p.card)]);
  if (m.buried) used.add(m.buried);
  const hands: ECard[][] = [[], [], [], []];
  hands[m.seat] = m.hand.slice();
  const need = m.counts.slice();
  need[m.seat] = 0;
  if (m.sitter !== null && m.sitter !== m.seat) need[m.sitter] = 0; // their cards are out of play, like the kitty
  if (m.upcard) {
    if (m.maker !== null && suitOf(m.upcard) !== trump) used.add(m.upcard); // turned down: nobody has it
    else if (!used.has(m.upcard) && m.dealer !== m.seat && m.dealer !== m.sitter && need[m.dealer] > 0) {
      hands[m.dealer].push(m.upcard); // ordered up: the dealer still holds it
      need[m.dealer]--;
      used.add(m.upcard);
    } else if (m.dealer === m.sitter) used.add(m.upcard);
  }
  const rest: ECard[] = [];
  for (const s of SUITS) for (const r of RANKS) if (!used.has(`${r}${s}`)) rest.push(`${r}${s}`);
  const voids = voidsOf(m);
  const seats = [0, 1, 2, 3].filter((s) => need[s] > 0);
  const total = seats.reduce((n, s) => n + need[s], 0);
  if (!total) return hands;
  for (let tries = 0; tries < 40; tries++) {
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    const out = hands.map((h) => h.slice());
    const left = need.slice();
    let got = 0;
    for (const c of rest) {
      if (got === total) break;
      const s = effSuit(c, trump);
      // (after many misses, never mind who has run out: better a rough deal than none)
      const who = seats.filter((k) => left[k] > 0 && (tries > 30 || !voids[k].has(s)));
      if (!who.length) continue;
      let r = rand() * who.reduce((n, k) => n + left[k], 0);
      const k = who.find((x) => (r -= left[x]) < 0) ?? who[who.length - 1];
      out[k].push(c);
      left[k]--;
      got++;
    }
    if (got === total) return out;
  }
  return null;
}

/* ------------------------------------------------------------------ choosing a card */

export type Weighed = { card: ECard; points: number; tricks: number };

/**
 * Every card this seat may play, weighed over many ways the rest may lie. It works in small steps
 * (`more`), so a phone can do it between two frames while the last card is still landing.
 */
export class Weigher {
  readonly legal: ECard[];
  /** deals looked at so far */
  n = 0;
  private sum: Weighed[];
  private bit: Record<ECard, number>;
  private makers: 0 | 1;
  private mine: 1 | -1;
  private solver: Solver;
  private led = 0;
  private best = 0;
  private bestSeat: number;

  constructor(
    private m: Mind,
    private rand: () => number,
  ) {
    const trump = m.trump!;
    this.legal = legalPlays(m.hand, m.trick, trump);
    this.sum = this.legal.map((card) => ({ card, points: 0, tricks: 0 }));
    this.bit = bitsFor(trump);
    this.makers = team(m.maker ?? 0);
    this.mine = team(m.seat) === this.makers ? 1 : -1;
    this.solver = new Solver(this.makers, m.sitter);
    this.bestSeat = m.seat;
    m.trick.forEach((p, i) => {
      const b = this.bit[p.card];
      if (!i) this.led = suitOfBit(b);
      if (!i || beats(b, this.best, this.led)) {
        this.best = b;
        this.bestSeat = p.seat;
      }
    });
  }

  /** Look at one more way the cards may lie. */
  more() {
    const { m, bit, solver, makers } = this;
    const hands = dealUnseen(m, this.rand);
    if (!hands) return;
    this.n++;
    const bits = hands.map((h, i) => (i === m.sitter ? 0 : h.reduce((a, c) => a | bit[c], 0)));
    const size = m.sitter === null ? 4 : 3;
    const down = m.trick.length;
    let after = (m.seat + 1) & 3;
    if (after === m.sitter) after = (after + 1) & 3;
    for (const w of this.sum) {
      const c = bit[w.card];
      bits[m.seat] ^= c;
      const led = down ? this.led : suitOfBit(c);
      const win = !down || beats(c, this.best, led);
      const best = win ? c : this.best;
      const seat = win ? m.seat : this.bestSeat;
      const got = down + 1 === size ? (team(seat) === makers ? 1 : 0) + solver.from(bits, seat, 0, 0, seat, 0) : solver.from(bits, after, led, best, seat, down + 1);
      bits[m.seat] ^= c;
      w.tricks += this.mine * got;
      w.points += this.mine * pointsFor(m.tricks[makers] + got, m.alone);
    }
  }

  /** The cards, the best first. As good as each other: the cheaper one goes, and a trump stays. */
  ranked(): Weighed[] {
    const trump = this.m.trump!;
    const n = Math.max(1, this.n);
    const cost = (c: ECard) => (isTrump(c, trump) ? 20 : 0) + power(c, trump, suitOf(c)) / 20;
    const worth = (w: Weighed) => (w.points + w.tricks * 0.08) / n - cost(w.card) * 0.0012;
    return this.sum
      .slice()
      .sort((a, b) => worth(b) - worth(a))
      .map((w) => ({ card: w.card, points: w.points / n, tricks: w.tricks / n }));
  }
}

/** The best card by dealing the unseen ones `deals` times (the lab's measure of the rules of thumb). */
export function thinkCard(m: Mind, deals: number, rand: () => number): ECard {
  const w = new Weigher(m, rand);
  if (w.legal.length === 1) return w.legal[0];
  for (let i = 0; i < deals; i++) w.more();
  return w.ranked()[0].card;
}

/** The highest card of its suit nobody has seen fall yet: nothing but a trump beats it. */
export function isBoss(c: ECard, m: Mind): boolean {
  const trump = m.trump!;
  const s = effSuit(c, trump);
  const gone = new Set([...m.seen, ...m.trick].map((p) => p.card));
  if (m.upcard && m.maker !== null && suitOf(m.upcard) !== trump) gone.add(m.upcard);
  const p = power(c, trump, s);
  for (const x of SUITS) for (const r of RANKS) {
    const o = `${r}${x}`;
    if (o !== c && effSuit(o, trump) === s && power(o, trump, s) > p && !gone.has(o) && !m.hand.includes(o)) return false;
  }
  return true;
}

/** Rules of thumb: what a careful player does without working it out. */
export function quickCard(m: Mind): ECard {
  const trump = m.trump!;
  const legal = legalPlays(m.hand, m.trick, trump);
  if (legal.length === 1) return legal[0];
  const trumps = legal.filter((c) => isTrump(c, trump)).sort((a, b) => power(b, trump, trump) - power(a, trump, trump));
  const off = legal.filter((c) => !isTrump(c, trump));
  const makers = m.maker !== null && team(m.maker) === team(m.seat);
  const suitSize = (c: ECard) => m.hand.filter((x) => effSuit(x, trump) === effSuit(c, trump)).length;
  // the least useful card: off suit before trump, a lone card (so the suit runs out) before one of several, low first
  const throwAway = (cs: ECard[]) =>
    lowest(cs, (c) => (isTrump(c, trump) ? 100 + power(c, trump, trump) / 10 : ORDER[rankOf(c)] * 2 + (isBoss(c, m) ? 14 : 0) + (rankOf(c) === "K" && suitSize(c) > 1 ? 3 : 0) + (suitSize(c) === 1 && trumpsLeft(m) ? -3 : 0)));

  if (!m.trick.length) {
    const seenTrumps = [...m.seen].filter((p) => isTrump(p.card, trump)).length;
    const othersHaveTrump = 7 - seenTrumps - m.hand.filter((c) => isTrump(c, trump)).length > 0;
    if (trumps.length && othersHaveTrump) {
      // the one who named it pulls trump with a card that holds; their partner starts by handing them one
      if (m.maker === m.seat && (isBoss(trumps[0], m) || trumps.length >= 3)) return trumps[0];
      if (makers && m.maker !== m.seat && m.seen.length === 0) return trumps[0];
    }
    const bosses = off.filter((c) => isBoss(c, m));
    if (bosses.length) return lowest(bosses, suitSize);
    if (makers && trumps.length >= 2 && othersHaveTrump) return trumps[0];
    if (off.length) return lowest(off, (c) => suitSize(c) * 10 + ORDER[rankOf(c)]);
    return trumps[0];
  }

  const led = effSuit(m.trick[0].card, trump);
  const winSeat = trickWinner(m.trick, trump);
  const best = m.trick.find((p) => p.seat === winSeat)!.card;
  const size = m.sitter === null ? 4 : 3;
  const last = m.trick.length === size - 1;
  const winners = legal.filter((c) => power(c, trump, led) > power(best, trump, led)).sort((a, b) => power(a, trump, led) - power(b, trump, led));
  if (team(winSeat) === team(m.seat)) {
    // ours already: help only when someone is still to come and theirs could be beaten
    if (last || !winners.length || isTrump(best, trump) || isBoss(best, m)) return throwAway(legal);
    const sure = winners.filter((c) => !isTrump(c, trump) && isBoss(c, m));
    return sure.length ? sure[0] : throwAway(legal);
  }
  if (!winners.length) return throwAway(legal);
  if (last) return winners[0];
  // someone still to come: in the led suit only the best card is worth it, otherwise the smallest trump
  const inSuit = winners.filter((c) => effSuit(c, trump) === led);
  if (inSuit.length && led !== trump) {
    const boss = inSuit.find((c) => isBoss(c, m));
    return boss ?? (rankOf(inSuit[inSuit.length - 1]) === "K" ? inSuit[inSuit.length - 1] : throwAway(legal));
  }
  if (led === trump) return isBoss(winners[winners.length - 1], m) && m.tricks[team(m.seat)] < 3 ? winners[winners.length - 1] : winners[0];
  return winners[0];
}

const trumpsLeft = (m: Mind) => m.hand.some((c) => isTrump(c, m.trump));

/* ------------------------------------------------------------------ a computer player's move */

/** What the computer player in this seat does now. */
export function botMove(st: EState, seat: number): EMove {
  const m = mindOf(st, seat);
  if ((st.phase === "bid1" || st.phase === "bid2") && st.upcard) return chooseBid(m, BOTS[seat].nerve);
  if (st.phase === "discard" && st.trump) return { t: "discard", card: worstCard(m.hand, st.trump) };
  if (st.phase === "play" && st.trump) return { t: "play", card: quickCard(m) };
  return { t: "pass" };
}

/* ------------------------------------------------------------------ the whisper */

/** Why: one short reason for each piece of advice (party/euchre/words.ts says it). */
export type Why =
  /* `mine`: the card on the table comes to me, and is counted; `jack`: it is the biggest there is */
  | { k: "up-right" | "up-many" | "up-ours" | "up-good" | "no-theirs" | "no-few" | "no-weak"; suit: ESuit; n: number; mine: boolean; jack: boolean }
  /* `left`: the other jack of the colour is among the n */
  | { k: "call-right" | "call-many" | "call-good" | "call-stuck"; suit: ESuit; n: number; left: boolean }
  | { k: "call-no" }
  | { k: "bury-void" | "bury-low"; suit: ESuit }
  | { k: "only" | "lead-pull" | "lead-boss" | "lead-low" | "lead-last" | "mate-has-it" | "win-last" | "win-trump" | "win-high" | "cant-win" };

export type Advice = { move: EMove; why: Why; /** the chance of making it, when it is about naming trump */ sure?: number };

const countTrump = (h: ECard[], s: ESuit) => h.filter((c) => isTrump(c, s)).length;

/** What to bid or throw away, and why. */
export function adviseBid(m: Mind): Advice | null {
  if ((m.phase === "bid1" || m.phase === "bid2") && m.upcard) {
    const move = chooseBid(m);
    if (m.phase === "bid1") {
      const c = chanceUp(m);
      const mine = m.seat === m.dealer;
      const ours = team(m.seat) === team(m.dealer);
      const h = mine ? withUpcard(m.hand, m.upcard, c.suit) : m.hand;
      const n = countTrump(h, c.suit);
      const said = { suit: c.suit, n, mine, jack: rankOf(m.upcard) === "J" };
      if (move.t === "order") return { move, sure: c.make, why: { k: h.includes(`J${c.suit}`) ? "up-right" : n >= 3 ? "up-many" : ours && !mine ? "up-ours" : "up-good", ...said } };
      return { move, sure: c.make, why: { k: n <= 1 ? "no-few" : !ours && rankOf(m.upcard) !== "9" ? "no-theirs" : "no-weak", ...said } };
    }
    const c = chanceCall(m)[0];
    if (move.t === "pass") return { move, sure: c.make, why: { k: "call-no" } };
    const n = countTrump(m.hand, c.suit);
    return { move, sure: c.make, why: { k: m.hand.includes(`J${c.suit}`) ? "call-right" : n >= 3 ? "call-many" : m.seat === m.dealer && c.make < SURE2[1] ? "call-stuck" : "call-good", suit: c.suit, n, left: m.hand.includes(`J${sameColor(c.suit)}`) } };
  }
  if (m.phase === "discard" && m.trump) {
    const card = worstCard(m.hand, m.trump);
    const s = effSuit(card, m.trump);
    const alone = s !== m.trump && m.hand.filter((c) => effSuit(c, m.trump) === s).length === 1;
    return { move: { t: "discard", card }, why: { k: alone ? "bury-void" : "bury-low", suit: s } };
  }
  return null;
}

/** Why playing this card makes sense, in the words a partner would use. */
export function whyCard(m: Mind, card: ECard): Why {
  const trump = m.trump!;
  const legal = legalPlays(m.hand, m.trick, trump);
  if (m.hand.length === 1) return { k: "lead-last" };
  if (legal.length === 1) return { k: "only" };
  if (!m.trick.length) {
    if (isTrump(card, trump)) return { k: "lead-pull" };
    return { k: isBoss(card, m) ? "lead-boss" : "lead-low" };
  }
  const led = effSuit(m.trick[0].card, trump);
  const seat = trickWinner(m.trick, trump);
  const best = m.trick.find((p) => p.seat === seat)!.card;
  const wins = power(card, trump, led) > power(best, trump, led);
  if (!wins) return { k: seat === partnerOf(m.seat) ? "mate-has-it" : "cant-win" };
  if (m.trick.length === (m.sitter === null ? 3 : 2)) return { k: "win-last" };
  return { k: isTrump(card, trump) && led !== trump ? "win-trump" : "win-high" };
}
