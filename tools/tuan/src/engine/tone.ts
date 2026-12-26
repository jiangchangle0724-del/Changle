// 帮你提亮 (T178): a picture taken in a dim kitchen, or under a yellow lamp, made as light as one by the window. What it needs is
// read off the picture itself, small (`toneOf`), and it's done to every dot of it (`toned`), on the merchant's phone, before
// it's sent (src/client/ui/photos.ts). One that's fine as it is, or dark on purpose, is left alone: null.

/** What each amount of red, green and blue becomes. */
export type Tone = readonly [red: Uint8Array, green: Uint8Array, blue: Uint8Array];

const between = (n: number, least: number, most: number): number => Math.min(most, Math.max(least, n));
const lightOf = (r: number, g: number, b: number): number => (54 * r + 183 * g + 19 * b) >> 8;

/** A picture on black (a third of it is), taken so on purpose. */
const ON_BLACK = 0.34;
/** Light enough as it is: its middle, and its lightest (of 255; most pictures by a window are 85 to 175, and over 200). */
const LIGHT_MIDDLE = 72;
const LIGHT_HIGH = 182;
/** Behind a haze: its darkest is no darker, and that near its lightest. */
const HAZE = 55;
const HAZE_REACH = 130;
/** Where the middle of a dark one is brought to (of 1), and how much of the way; and as far as somebody asking for it may take it (Retouch.tsx). */
const MIDDLE = { to: 0.47, by: 0.62, curve: 1 };
const ASKED = { to: 0.6, by: 0.85, curve: 0.8 };
/** So much more red than blue in what should be gray: a lamp's yellow, to mend though it's light enough. */
const YELLOW = 1.34;

/**
 * How a picture (its dots, four numbers each, as a canvas gives them) should be lightened; null: it shouldn't. `asked`:
 * somebody wants it lighter, whatever it is: as light as it can well be.
 */
export function toneOf(dots: Uint8ClampedArray, asked: true): Tone;
export function toneOf(dots: Uint8ClampedArray, asked?: boolean): Tone | null;
export function toneOf(dots: Uint8ClampedArray, asked = false): Tone | null {
  const n = dots.length / 4;
  const many = new Uint32Array(256);
  for (let at = 0; at < dots.length; at += 4) many[lightOf(dots[at], dots[at + 1], dots[at + 2])]++;
  /** how light the dot is that this share of the picture is darker than */
  const at = (share: number): number => {
    let left = share * n;
    for (let light = 0; light < 256; light++) if ((left -= many[light]) <= 0) return light;
    return 255;
  };
  const [low, middle, bright, high] = [at(0.02), at(0.5), at(0.7), at(0.985)];
  // (nothing to be seen in it, one color all over, or a dish on black)
  const plain = high - low < 24;
  if (!asked && (high < 40 || plain || at(ON_BLACK) < 18)) return null;

  // the lamp's color: what's light and nearly gray (a plate, a table, paper) should be gray
  const sum = [0, 0, 0];
  let gray = 0;
  for (let i = 0; i < dots.length; i += 4) {
    const [r, g, b] = [dots[i], dots[i + 1], dots[i + 2]];
    const most = Math.max(r, g, b);
    if (lightOf(r, g, b) < bright || most > 252 || most - Math.min(r, g, b) > most * 0.42) continue;
    gray++;
    sum[0] += r;
    sum[1] += g;
    sum[2] += b;
  }
  const [r, g, b] = sum;
  // (a lamp is yellow, shade is blue: anything else is the color of what's there)
  const lamp = gray > n * 0.05 && r >= g && g >= b && r > b * 1.12;
  const shade = gray > n * 0.05 && b >= g && g >= r && b > r * 1.1;
  const dark = asked || middle < LIGHT_MIDDLE || high < LIGHT_HIGH || (low > HAZE && high - low < HAZE_REACH);
  if (!dark && !(lamp && r > b * YELLOW)) return null;
  const gains = lamp || shade ? [r, g, b].map((one) => between(((54 * r + 183 * g + 19 * b) / 256 / one) ** 0.65, 0.84, 1.24)) : [1, 1, 1];

  // from its darkest to its lightest over all there is, and its middle where a middle should be
  const floor = dark && low > 12 && !plain ? Math.min(low * 0.55, 34) : 0;
  const reach = dark ? between(248 / Math.max(1, high - floor), 1, 2) : 1;
  const mid = between(((middle - floor) * reach) / 255, 0.02, 0.98);
  const { to, by, curve: most } = asked ? ASKED : MIDDLE;
  const curve = dark && mid < to ? between(Math.log(mid + (to - mid) * by) / Math.log(mid), 0.55, most) : asked ? most : 1;
  return gains.map((gain) =>
    Uint8Array.from({ length: 256 }, (_, value) => {
      const lit = (Math.max(0, value * gain - floor) * reach / 255) ** curve;
      // (what's nearly white comes near it, and doesn't burn out)
      return Math.round(255 * (lit > 0.88 ? 0.88 + 0.12 * (1 - Math.exp((0.88 - lit) / 0.12)) : lit));
    }),
  ) as unknown as Tone;
}

/** The picture's dots made so, each a little fuller in color, as light brings it out. */
export function toned(dots: Uint8ClampedArray, [red, green, blue]: Tone): void {
  for (let i = 0; i < dots.length; i += 4) {
    const [r, g, b] = [red[dots[i]], green[dots[i + 1]], blue[dots[i + 2]]];
    const light = lightOf(r, g, b);
    dots[i] = light + (r - light) * 1.07;
    dots[i + 1] = light + (g - light) * 1.07;
    dots[i + 2] = light + (b - light) * 1.07;
  }
}
