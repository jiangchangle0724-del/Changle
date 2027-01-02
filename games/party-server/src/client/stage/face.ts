// The teachers' expressions: how much of each of the face's shapes (head.ts; art/coach/head.py) makes one. Every
// number eases to the next look's, so one runs into another instead of popping: a blink, a wink, a laugh, a word.

/** One face. Everything from 0 (at rest) to 1; what isn't named is 0. */
export interface Look {
  /** each eye shut (R: the screen's right), both wide open, the lower lids up */
  shutR?: number;
  shutL?: number;
  wide?: number;
  squint?: number;
  /** the brows up, their inner ends up, drawn together, only the right one up */
  browUp?: number;
  browIn?: number;
  browDown?: number;
  browR?: number;
  /** the mouth: open, its corners back and up, a smile that shows teeth, lips apart, pursed, out (an O), its corners down */
  jaw?: number;
  smile?: number;
  grin?: number;
  part?: number;
  purse?: number;
  kiss?: number;
  down?: number;
  /** the cheeks up beside the nose */
  cheek?: number;
}

export const LOOKS = {
  smile: { smile: 0.72, squint: 0.16, cheek: 0.10 },
  grin: { smile: 0.78, grin: 0.56, squint: 0.30, cheek: 0.20, browUp: 0.14 },
  laugh: { smile: 0.64, grin: 0.60, jaw: 0.22, squint: 0.6, shutR: 1, shutL: 1, cheek: 0.34, browUp: 0.35 },
  cool: { smile: 0.34, squint: 0.44, browDown: 0.30, browR: 0.45 },
  smug: { smile: 0.62, squint: 0.52, browR: 0.80 },
  wink: { shutR: 1, smile: 0.66, grin: 0.44, squint: 0.25, cheek: 0.20, browUp: 0.15 },
  wow: { wide: 0.72, browUp: 0.90, jaw: 0.24, kiss: 0.46 },
  shy: { shutR: 1, shutL: 1, smile: 0.60, browIn: 0.60, cheek: 0.15 },
  focus: { browDown: 0.55, squint: 0.30, smile: 0.14 },
  star: { wide: 0.28, browUp: 0.45, smile: 0.70, grin: 0.50, jaw: 0.20, cheek: 0.25 },
  sleepy: { shutR: 1, shutL: 1, browIn: 0.25, smile: 0.10 },
} satisfies Record<string, Look>;

export type FaceName = keyof typeof LOOKS;
export const SHAPES: readonly (keyof Look)[] = ["shutR", "shutL", "wide", "squint", "browUp", "browIn", "browDown", "browR", "jaw", "smile", "grin", "part", "purse", "kiss", "down", "cheek"];
