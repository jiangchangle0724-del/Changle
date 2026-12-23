/*
 * Where everything stands at the Euchre table (phone, computer and TV alike).
 *
 * The table is a picture (scripts/art/euchre.py) seen by one eye, and the cards are drawn by the page
 * from that same eye: the cloth's radius is 1, the eye is EYE away from its middle and PITCH degrees up.
 * A place on the table is (u, v, h): right, toward me, up off the cloth. `spot` turns it into the page's
 * own 3D (x right, y down, z toward the reader, in pixels from the table's middle), so a card put there
 * with `perspective(EYE)` lies on the picture's cloth.
 */
export const PITCH = 50;
export const EYE = 3.3;
/** How far a card lying on the cloth leans back from the screen's own plane, in degrees. */
export const LIE = 90 - PITCH;
/** The table's picture, in cloth radii at the table's middle; its own middle is PIC.mid below. */
export const PIC = { w: 2.86, h: 2.36, mid: 0.1 };

const SIN = Math.sin((PITCH * Math.PI) / 180);
const COS = Math.cos((PITCH * Math.PI) / 180);

export type At = { x: number; y: number; z: number };

/** A place on the table in the page's 3D, in pixels from the table's middle. */
export const spot = (u: number, v: number, h: number, R: number): At => ({ x: u * R, y: (v * SIN - h * COS) * R, z: (v * COS + h * SIN) * R });

/** Where the reader sees it: flat on the screen, and how much nearer (above 1) or farther it looks. */
export function seen(u: number, v: number, h: number, R: number) {
  const p = spot(u, v, h, R);
  const s = (EYE * R) / (EYE * R - p.z);
  return { x: p.x * s, y: p.y * s, s };
}

/** The rail's bulbs, as the picture has them. */
export const BULBS = Array.from({ length: 32 }, (_, i) => {
  const a = (2 * Math.PI * (i + 0.5)) / 32;
  return { u: 1.096 * Math.cos(a), v: -1.096 * Math.sin(a), h: 0.1 };
});

const clamp = (lo: number, x: number, hi: number) => Math.max(lo, Math.min(hi, x));

/** Seats as I see them: 0 me, 1 on my left, 2 my partner across, 3 on my right. */
export type Rel = 0 | 1 | 2 | 3;

export type Layout = {
  w: number;
  h: number;
  /** a phone held sideways: the buttons stand beside the hand, the score down the sides */
  wide: boolean;
  tv: boolean;
  /** the cloth's radius, and the table's middle on the screen */
  R: number;
  cx: number;
  cy: number;
  /** the size a card is drawn at: the hand's own (a card on the table is that, made smaller) */
  cw: number;
  ch: number;
  /** a card lying on the table, as a share of the drawn size */
  lie: number;
  /** the hand: the middle card's own middle, in pixels from the table's middle */
  hand: { x: number; y: number };
  /** where the hand's cards begin: a card let go above this line is played */
  line: number;
  /** the buttons' strip just above the hand */
  dock: { left: number; right: number; top: number; h: number };
  /** the four seats' faces: their middles, in pixels from the table's middle, and how big */
  face: Record<Rel, { x: number; y: number; size: number }>;
  /** the room under the bars */
  top: number;
  /** how far from the screen's sides things stand: held sideways, clear of the camera */
  side: number;
};

/**
 * The room to play in: `top` is the bottom of the game's bar, `safe` what the phone keeps at the bottom,
 * `ends` what it keeps at its sides (the camera's end, held sideways).
 * `hand`: whether this screen holds cards (a TV and someone watching don't); `deals`: it has the buttons
 * that deal all the same.
 */
export function layoutOf(room: { w: number; h: number; top: number; safe: number; ends: number }, how: { hand: boolean; tv?: boolean; deals?: boolean }): Layout {
  const { w, h, top, safe } = room;
  const side = Math.max(16, room.ends);
  const tv = !!how.tv;
  const wide = !tv && w > h * 1.25 && h < 560;
  if (tv) {
    const R = 326;
    const p = 176;
    const cy = top + p * 0.84 + R * 0.77;
    const cw = R * 0.44;
    return { w, h, wide: false, tv, R, cx: w / 2, cy, cw, ch: cw * 1.4, lie: 1, hand: { x: 0, y: h }, line: h, dock: { left: 0, right: w, top: h - 90, h: 90 }, face: faces(R, p, false), top, side };
  }
  if (!how.hand) {
    // watching on a phone: the whole table in the middle of the room, a line of words under it (or what can be chosen, and Deal)
    const room = h - safe - top - (wide ? 34 : how.deals ? 146 : 92);
    const R = Math.min((w - 8) / 2.43, room / (wide ? 2.5 : 2.62));
    const p = clamp(44, R * 0.56, 130);
    const cy = top + room / 2 - R * 0.12 + p * 0.3;
    const cw = R * 0.44;
    return { w, h, wide, tv, R, cx: w / 2, cy, cw, ch: cw * 1.4, lie: 1, hand: { x: 0, y: h }, line: h, dock: { left: side, right: w - side, top: h - safe - 72, h: 56 }, face: faces(R, p, false), top, side };
  }
  // (held sideways, five cards leave room on their left for the whisper and on their right for the buttons)
  const cw = wide ? clamp(60, Math.min(h * 0.25, (w - 2 * side + 32) * 0.116), 112) : clamp(62, Math.min(w * 0.245, h * 0.15), 132);
  const ch = cw * 1.4;
  // the hand sits a little under the screen's edge; held sideways, about a third of it does
  const crop = wide ? 0.4 : 0.05;
  const mid = h - safe * 0.6 - ch * (1 - crop) + ch / 2;
  const handTop = mid - ch / 2;
  const lift = wide ? 10 : 12;
  const bh = 56;
  if (wide) {
    // the near rail goes behind the hand; the trick and the five places for it stay clear
    const p = clamp(48, h * 0.16, 84);
    const R = Math.min(w * 0.25, (handTop - lift - 6 - top + 6 - p * 0.8) / 1.48);
    const cy = handTop - lift - 6 - R * 0.72;
    const reach = cw * (0.76 * 4 + 1) * 0.5 + 18;
    return {
      w, h, wide, tv, R, cx: w / 2, cy, cw, ch,
      lie: (R * 0.46) / cw,
      hand: { x: 0, y: mid - cy },
      line: handTop - 4,
      dock: { left: w / 2 + Math.max(reach, R * 1.05), right: w - side, top: h - safe * 0.6 - bh - 14, h: bh },
      face: faces(R, p, true),
      top,
      side,
    };
  }
  const p = clamp(64, Math.min(w * 0.25, h * 0.135), 150);
  // the near rail lies under the buttons' strip, right down to the hand
  const R = Math.min(w / 2.3, (handTop - top - p * 0.74) / 1.96, 360);
  const spare = handTop - top - p * 0.74 - R * 1.96;
  const cy = handTop - R * 1.19 - spare * 0.42;
  return {
    w, h, wide, tv, R, cx: w / 2, cy, cw, ch,
    lie: (R * 0.42) / cw,
    hand: { x: 0, y: mid - cy },
    line: handTop - 8,
    dock: { left: Math.max(12, w / 2 - 260), right: Math.min(w - 12, w / 2 + 260), top: handTop - lift - 8 - bh, h: bh },
    face: faces(R, p, false),
    top,
    side,
  };
}

/** My partner behind the far rail, the other two at ten and two o'clock; all of them a little hidden by it. */
function faces(R: number, p: number, wide: boolean): Layout["face"] {
  const side = p * (wide ? 0.96 : 0.92);
  const at = seen(0.985, -0.61, 0.09, R);
  return {
    // (low enough for their own cards to leave the face clear)
    0: { x: 0, y: seen(0, 1.16, 0.05, R).y + p * 0.09, size: p * 0.62 },
    1: { x: -at.x - side * (wide ? 0.24 : 0.1), y: at.y - side * 0.33, size: side },
    2: { x: 0, y: -0.765 * R - p * 0.31, size: p },
    3: { x: at.x + side * (wide ? 0.24 : 0.1), y: at.y - side * 0.33, size: side },
  };
}

/** How far from the screen's edge a round button stands so that it sits on the near rail (never closer than 12). */
export const besideRail = (L: Layout) => Math.max(12, L.w / 2 - L.R * 1.12 - 8);

/**
 * The scores: how far from the screen's sides they stand, and `low` on a short phone, where the heads
 * at the sides come up to the lamps under the numbers: there the lamps go beside them.
 */
export function scoreAt(L: Layout) {
  const edge = L.tv ? 48 : Math.max(L.side, L.cx - Math.max(L.R * 1.7, 272));
  const f = L.face[1];
  const low = !L.tv && L.cx + f.x - f.size / 2 < edge + 64 && L.cy + f.y - f.size / 2 < L.top + 84;
  return { edge, low };
}

/** Held sideways: the room between the table and the screen's right end, for the button that deals. */
export const beside = (L: Layout) => ({ left: L.cx + L.R * 1.22 + 14, right: L.side });

/* ------------------------------------------------------------------ places on the cloth */

/** Where each seat's card of a trick lies. */
export const TRICK: Record<Rel, { u: number; v: number; spin: number }> = {
  0: { u: 0.02, v: 0.38, spin: 3 },
  1: { u: -0.4, v: 0.07, spin: -9 },
  2: { u: -0.02, v: -0.32, spin: -4 },
  3: { u: 0.4, v: 0.09, spin: 8 },
};
/** The five places a hand's tricks go: ours fill from the left, theirs from the right. */
export const SOCKETS = [-0.42, -0.21, 0, 0.21, 0.42].map((u) => ({ u, v: 0.735 }));
/** Where the cards nobody is dealt lie, while trump is being named. */
export const DECK = { u: -0.02, v: -0.02 };
/** The trump coin beside whoever named it, the dealer's button beside the dealer. */
export const COIN: Record<Rel, { u: number; v: number }> = { 0: { u: -0.71, v: 0.47 }, 1: { u: -0.83, v: 0.05 }, 2: { u: 0.36, v: -0.79 }, 3: { u: 0.83, v: 0.05 } };
export const PUCK: Record<Rel, { u: number; v: number }> = { 0: { u: 0.71, v: 0.47 }, 1: { u: -0.77, v: 0.29 }, 2: { u: -0.36, v: -0.79 }, 3: { u: 0.77, v: 0.29 } };
