import { suitOf, team } from "../../shared/euchre";
import type { ECard, EuchreView } from "../../shared/protocol";
import type { Pose } from "./engine";
import { DECK, LIE, SOCKETS, spot, TRICK, type Layout, type Rel } from "./space";

/*
 * What is on the table and where, worked out from what this screen may see. Every card is one sprite
 * from the deal to the end of its trick, so it can be followed all the way: the card turned up goes into
 * the dealer's hand and is the same one when they play it; a card someone plays is the back that was in
 * their fan a moment ago, turning over on its way down.
 */

export type Place =
  /** in my own hand */
  | { at: "hand"; i: number; n: number }
  /** in someone's hand, its back to us */
  | { at: "held"; rel: Rel; i: number; n: number }
  /** their partner plays alone: the hand lies face down in front of them */
  | { at: "out"; rel: Rel; i: number }
  /** the card turned up; `down` once everyone has passed on it */
  | { at: "up"; down: boolean }
  /** the three under it */
  | { at: "kitty"; i: number }
  | { at: "trick"; rel: Rel; k: number; won: boolean }
  /** before the first deal: the seven trumps from the biggest down (`low`: clear of the buttons at the empty chairs) */
  | { at: "show"; i: number; n: number; low: boolean };

export type Sprite = { key: string; card: ECard | null; place: Place };

/** The seven trumps when hearts are trump: the one thing about the game nobody guesses. */
export const SHOWN: ECard[] = ["JH", "JD", "AH", "KH", "QH", "10H", "9H"];

export const relOf = (seat: number, base: number) => ((seat - base + 4) % 4) as Rel;
export const seatOf = (rel: Rel, base: number) => (base + rel) % 4;

/** Whether the turned card is in the dealer's hand now, to be shown there as its own sprite. */
export function takenUp(v: EuchreView): ECard | null {
  const up = v.turned ?? null;
  if (!up || !v.trump || suitOf(up) !== v.trump || v.sitter === v.dealer || v.mySeat === v.dealer) return null;
  if (v.trick.some((p) => p.card === up) || (v.seen ?? []).some((p) => p.card === up)) return null;
  return up;
}

/** `sent`: a card this phone has just thrown that the table hasn't answered for yet. */
export function sceneOf(v: EuchreView, sent: ECard | null, winSeat: number | null, chairs = false): Sprite[] {
  if (v.phase === "setup") return SHOWN.map((card, i) => ({ key: `show:${card}`, card, place: { at: "show", i, n: SHOWN.length, low: chairs } }));
  const base = v.mySeat ?? 0;
  const h = v.handNo;
  const out: Sprite[] = [];
  const taken = takenUp(v);
  for (let seat = 0; seat < 4; seat++) {
    if (seat === v.mySeat) continue;
    const rel = relOf(seat, base);
    const n = v.counts[seat] ?? 0;
    const sits = v.sitter === seat;
    const own = taken && seat === v.dealer ? 1 : 0;
    for (let i = 0; i < n - own; i++) out.push({ key: `${h}:b${seat}-${i}`, card: null, place: sits ? { at: "out", rel, i } : { at: "held", rel, i, n } });
    if (own) out.push({ key: `${h}:${taken}`, card: taken, place: { at: "held", rel, i: n - 1, n } });
  }
  if (v.phase === "bid1" || v.phase === "bid2") {
    for (let i = 0; i < 3; i++) out.push({ key: `${h}:k${i}`, card: null, place: { at: "kitty", i } });
    if (v.upcard) out.push({ key: `${h}:${v.upcard}`, card: v.upcard, place: { at: "up", down: v.phase === "bid2" } });
  }
  const mine = v.hand.filter((c) => c !== sent);
  mine.forEach((card, i) => out.push({ key: `${h}:${card}`, card, place: { at: "hand", i, n: mine.length } }));
  v.trick.forEach((p, k) => out.push({ key: `${h}:${p.card}`, card: p.card, place: { at: "trick", rel: relOf(p.seat, base), k, won: winSeat === p.seat } }));
  if (sent && v.phase === "play" && !v.trick.some((p) => p.card === sent)) out.push({ key: `${h}:${sent}`, card: sent, place: { at: "trick", rel: 0, k: v.trick.length, won: false } });
  return out;
}

/* ------------------------------------------------------------------ how it lies there */

const lying = (L: Layout, u: number, v: number, h: number, size: number, spin: number, flip: number, o = 1): Pose => ({ ...spot(u, v, h, L.R), tilt: LIE, spin, flip, s: (L.R * size) / L.cw, o });

/** How far apart the hand's cards stand, in pixels. */
export const stepOf = (L: Layout, n: number) => Math.min(L.cw * 0.76, (Math.min(L.w - 16, 720) - L.cw * 1.04) / Math.max(1, n - 1));
/** Where the middle of a hand's card is across the screen, from the table's middle. */
export const handX = (L: Layout, i: number, n: number) => L.hand.x + (i - (n - 1) / 2) * stepOf(L, n);

/** Where each seat's fan of backs is, and which way it leans. */
const FAN: Record<Rel, { u: number; v: number; h: number; lean: number }> = {
  0: { u: 0, v: 1.0, h: 0.16, lean: 0 },
  1: { u: -0.68, v: -0.31, h: 0.06, lean: -18 },
  2: { u: 0, v: -0.725, h: 0.06, lean: 0 },
  3: { u: 0.68, v: -0.31, h: 0.06, lean: 18 },
};
/** Where the deck sits while each seat deals. */
const DEALT_FROM: Record<Rel, { u: number; v: number }> = { 0: { u: 0, v: 0.8 }, 1: { u: -0.8, v: -0.24 }, 2: { u: 0, v: -0.76 }, 3: { u: 0.8, v: -0.24 } };

/** The deck in front of the dealer, `i` cards from the top. */
export const deckPose = (L: Layout, dealer: Rel, i: number): Pose => lying(L, DEALT_FROM[dealer].u, DEALT_FROM[dealer].v, 0.004 * (24 - i), 0.3, dealer === 1 ? -60 : dealer === 3 ? 60 : 4, 180);

/** Off the table at the dealer's side: where the cards nobody plays with go. */
export const awayPose = (L: Layout, dealer: Rel): Pose => {
  const d = DEALT_FROM[dealer];
  return lying(L, d.u * 1.18 + (dealer === 0 ? 0.6 : dealer === 2 ? -0.5 : 0), d.v * (dealer === 0 ? 1.02 : 1.1), 0.05, 0.2, dealer === 1 ? -70 : dealer === 3 ? 70 : 20, 180, 0);
};

/** A trick taken goes to its place in the row: ours from the left, theirs from the right. */
export const socketOf = (ours: boolean, nth: number) => (ours ? nth : 4 - nth);
export const wonPose = (L: Layout, socket: number): Pose => lying(L, SOCKETS[socket].u, SOCKETS[socket].v, 0.02, 0.11, socket * 40, 180, 0);

export function poseOf(p: Place, L: Layout, tv: boolean): Pose {
  switch (p.at) {
    case "hand": {
      const mid = (p.n - 1) / 2;
      const d = p.i - mid;
      return { x: handX(L, p.i, p.n), y: L.hand.y + d * d * L.cw * 0.021, z: 0, tilt: 0, spin: d * 4, flip: 0, s: 1, o: 1 };
    }
    case "held": {
      const f = FAN[p.rel];
      const at = spot(f.u, f.v, f.h, L.R);
      const d = p.i - (p.n - 1) / 2;
      const lean = (f.lean * Math.PI) / 180;
      const gap = L.R * (tv ? 0.07 : 0.054);
      const x = d * gap;
      const y = d * d * L.R * 0.0065;
      return { x: at.x + x * Math.cos(lean) - y * Math.sin(lean), y: at.y + x * Math.sin(lean) + y * Math.cos(lean), z: at.z, tilt: 14, spin: f.lean + d * 7, flip: 180, s: (L.R * (tv ? 0.18 : 0.165)) / L.cw, o: 1 };
    }
    case "out": {
      const f = FAN[p.rel];
      return lying(L, f.u * 0.92 + p.i * 0.012, f.v * 0.92 + p.i * 0.006, 0.004 * p.i, 0.19, f.lean + 8 - p.i * 5, 180);
    }
    case "up":
      return lying(L, DECK.u, DECK.v, 0.024, 0.5, 4, p.down ? 180 : 0);
    case "kitty":
      return lying(L, DECK.u + 0.02 - p.i * 0.012, DECK.v - 0.012 + p.i * 0.006, 0.006 * p.i, 0.5, -5 + p.i * 4, 180);
    case "trick": {
      const t = TRICK[p.rel];
      const lie = L.lie * (L.cw / L.R);
      return lying(L, t.u, t.v, p.won ? 0.05 : 0.006 * p.k, lie * (p.won ? 1.1 : 1), t.spin, 0);
    }
    case "show": {
      const d = p.i - (p.n - 1) / 2;
      const big = p.i === 0 ? 1.22 : p.i === 1 ? 1.08 : 1;
      return lying(L, d * 0.228 - (p.i === 0 ? 0.03 : 0), (p.low ? 0.13 : -0.04) + d * d * 0.012, 0.01 * (p.n - p.i), 0.3 * big, d * 3.6, 0);
    }
  }
}

/** What lies over what. */
export function orderOf(p: Place): number {
  switch (p.at) {
    case "kitty":
      return 10 + p.i;
    case "up":
      return 16;
    case "show":
      return 40 + p.i;
    case "out":
      return 20 + p.i;
    case "trick":
      return 40 + p.k + (p.won ? 60 : 0);
    case "held":
      return 80 + p.i;
    case "hand":
      return 400 + p.i;
  }
}

/** When each card of a deal leaves the deck (ms): packets of two and three, as Euchre is dealt, from the dealer's left. */
export function dealTime(rel: Rel, i: number, dealer: Rel): { at: number; packet: number } {
  const turn = (rel - dealer + 3) % 4; // 0: the dealer's left, 3: the dealer
  const first = turn % 2 === 0 ? 2 : 3;
  const packet = i < first ? turn : 4 + turn;
  const inPacket = i < first ? i : i - first;
  return { at: 60 + packet * 125 + inPacket * 30, packet };
}
/** When the last three and the turned card are put down, and when that one is turned over. */
export const KITTY_AT = 1080;
export const TURN_AT = 1440;
/** From here on the table may speak: the deal is done. */
export const DEAL_MS = 1850;

export const ours = (v: EuchreView, seat: number) => team(seat) === team(v.mySeat ?? 0);
