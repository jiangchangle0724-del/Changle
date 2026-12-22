import { blend, type Hour } from "./hours";

/**
 * The stage's sky and water painted on a canvas, for what leaves the page: the poster (poster.ts) and
 * the film (film/). On the page the same evening is laid out in CSS (Backdrop.tsx, styles/limbo.css).
 */

/** A picture's size, where its horizon is, how far up and down from there the colours are spread (a screen's height), and how big the sun is (half its width). */
export type Plane = { w: number; h: number; line: number; span: number; sun: number; /** how many stars */ stars: number; /** the moon: how far across, and how high over the horizon as it comes up and when it's up */ moon: [across: number, low: number, high: number]; /** how tall the green light of the last bars is (1: the poster's) */ aurora: number };
/** A word in colour is up, and the lights go down behind it, the sun to an ember (limbo.css `.lbs-dusk`): a pass's, or a miss's (further down still). */
export type Dusk = "gel" | "stop" | null;

const NIGHT = "#0e0c22";
const STOP = "#ff4d6d";

export const alpha = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
export const sheet = (w: number, h: number) => {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d")!] as const;
};

/** Words cut to a width, with an ellipsis (a name can be an emoji that is several letters long: whole ones only). */
export function fit(c: CanvasRenderingContext2D, text: string, width: number): string {
  if (c.measureText(text).width <= width) return text;
  const letters = "Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment) : Array.from(text);
  while (letters.length > 1 && c.measureText(letters.join("") + "…").width > width) letters.pop();
  return letters.join("") + "…";
}

/** The site's two typefaces, loaded with every letter these words need (a canvas doesn't wait for a font by itself). */
export async function typefaces(words: string): Promise<{ display: string; body: string }> {
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const body = css.getPropertyValue("--font-text").trim() || "sans-serif";
  await Promise.all([document.fonts.load(`900 100px ${display}`, words + "0123456789°"), document.fonts.load(`700 40px ${body}`, words)]).catch(() => undefined);
  return { display, body };
}

/** The sky and the water at this hour: the page's own (styles/limbo.css), painted. */
export function evening(c: CanvasRenderingContext2D, p: Plane, hour: Hour, angle: number, dusk: Dusk = null) {
  const { w: W, h: H, line: LINE, span } = p;
  const up = c.createLinearGradient(0, LINE, 0, LINE - span);
  up.addColorStop(0, hour.low);
  up.addColorStop(0.05, blend(hour.mid, hour.low, 0.55));
  up.addColorStop(0.18, hour.mid);
  up.addColorStop(0.42, hour.top);
  c.fillStyle = up;
  c.fillRect(0, 0, W, LINE);
  const down = c.createLinearGradient(0, LINE, 0, LINE + span);
  down.addColorStop(0, blend(hour.top, hour.low, 0.82));
  down.addColorStop(0.08, blend(hour.top, hour.mid, 0.88));
  down.addColorStop(0.24, blend(hour.top, hour.mid, 0.5));
  down.addColorStop(0.46, blend(NIGHT, hour.top, 0.7));
  c.fillStyle = down;
  c.fillRect(0, LINE, W, H - LINE);

  if (dusk) {
    c.fillStyle = alpha(blend(NIGHT, hour.top, 0.46), dusk === "gel" ? 0.56 : 0.76);
    c.fillRect(0, 0, W, H);
  }

  // the stars, and their doubles in the water
  if (hour.stars > 0.02) {
    let seed = 41;
    const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < p.stars; i++) {
      const x = next() * W;
      const y = next() ** 0.85 * LINE * 0.94;
      const r = 0.9 + next() ** 6 * 3;
      const a = (0.35 + next() * 0.65) * hour.stars;
      c.fillStyle = next() > 0.8 ? alpha("#cfe4ff", a) : alpha("#ffffff", a);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = alpha("#ffffff", a * 0.32);
      c.beginPath();
      c.ellipse(x, LINE + (LINE - y) * 0.9, r * 0.8, r * 2.2, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the green light over the last bars: curtains of it, thick and thin
  const aurora = Math.max(0, Math.min(1, (angle - 74) / 12));
  if (aurora > 0) {
    c.save();
    c.globalCompositeOperation = "screen";
    for (let x = -60; x < W + 60; x += 7) {
      const wave = Math.sin(x * 0.006 + 1.2) * 46 + Math.sin(x * 0.017) * 20;
      const k = 0.5 + 0.5 * Math.sin(x * 0.011 + 0.6) * Math.sin(x * 0.0043 + 2);
      const foot = LINE - (96 - wave) * p.aurora;
      const tall = (250 + 130 * k) * p.aurora;
      const g = c.createLinearGradient(0, foot, 0, foot - tall);
      g.addColorStop(0, alpha("#4be38f", 0));
      g.addColorStop(0.16, alpha("#4be38f", 0.34 * k * aurora));
      g.addColorStop(0.55, alpha("#4be38f", 0.13 * k * aurora));
      g.addColorStop(0.8, alpha("#8c86ff", 0.12 * k * aurora));
      g.addColorStop(1, alpha("#8c86ff", 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - 9, foot);
      c.lineTo(x + 9, foot);
      c.lineTo(x + 45, foot - tall);
      c.lineTo(x + 27, foot - tall);
      c.fill();
    }
    c.restore();
  }

  // the sun, as low as the bar, and the same sun in the water, broken into strokes
  const r = p.sun;
  const ember = (own: string, out: string, k: number) => (dusk ? blend(own, out, k) : own);
  const sunTop = ember(hour.sunTop, dusk === "gel" ? blend(STOP, hour.mid, 0.72) : blend(hour.top, hour.mid, 0.58), dusk === "gel" ? 0.8 : 0.96);
  const sunLow = ember(hour.sunLow, dusk === "gel" ? blend(hour.top, hour.low, 0.52) : blend(hour.top, STOP, 0.3), dusk === "gel" ? 0.8 : 0.96);
  const sunY = LINE - hour.sun * r;
  if (hour.sun > -1) {
    c.save();
    c.beginPath();
    c.rect(0, 0, W, LINE);
    c.clip();
    const halo = c.createRadialGradient(W / 2, sunY, r * 0.9, W / 2, sunY, r * 1.5);
    halo.addColorStop(0, alpha(hour.glow, dusk ? 0.2 : 0.42));
    halo.addColorStop(1, alpha(hour.glow, 0));
    c.fillStyle = halo;
    c.fillRect(0, 0, W, LINE);
    const face = c.createLinearGradient(0, sunY - r, 0, sunY + r);
    face.addColorStop(0, sunTop);
    face.addColorStop(0.82, sunLow);
    c.fillStyle = face;
    c.beginPath();
    c.arc(W / 2, sunY, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
    const [cv, g] = sheet(W, H - LINE);
    const low = hour.sun * r;
    const mirror = g.createLinearGradient(0, low - r, 0, low + r);
    mirror.addColorStop(0.18, sunLow);
    mirror.addColorStop(1, sunTop);
    g.fillStyle = mirror;
    g.beginPath();
    g.arc(W / 2, low, r, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = "destination-out";
    for (let y = 0; y < H - LINE; y += 26) {
      g.fillStyle = `rgba(0, 0, 0, ${0.62 + 0.3 * Math.min(1, y / 420)})`;
      g.fillRect(0, y + 13, W, 7 + y * 0.012);
    }
    const fade = g.createLinearGradient(0, 0, 0, 640);
    fade.addColorStop(0, "rgba(0, 0, 0, 0.26)");
    fade.addColorStop(1, "#000");
    g.fillStyle = fade;
    g.fillRect(0, 0, W, H - LINE);
    c.drawImage(cv, 0, LINE);
  }
  if (hour.moon > 0.05) {
    const [across, low, high] = p.moon;
    const x = W * across;
    const y = LINE - low - hour.moon * (high - low);
    const glow = c.createRadialGradient(x, y, 40, x, y, 330);
    const out = dusk ? 0.3 : 1;
    glow.addColorStop(0, `rgba(200, 210, 255, ${0.42 * hour.moon * out})`);
    glow.addColorStop(1, "rgba(160, 176, 255, 0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, W, LINE);
    const face = c.createRadialGradient(x - 17, y - 20, 4, x, y, 62);
    face.addColorStop(0, "#fffef6");
    face.addColorStop(0.62, "#e6e4ff");
    face.addColorStop(1, "#b9bdf0");
    c.globalAlpha = Math.min(1, hour.moon * 6) * out;
    c.fillStyle = face;
    c.beginPath();
    c.arc(x, y, 60, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    // its road on the water
    for (let i = 0; i < 16; i++) {
      const k = i / 16;
      c.fillStyle = `rgba(214, 220, 255, ${0.3 * hour.moon * out * (1 - k)})`;
      c.beginPath();
      c.ellipse(x + Math.sin(i * 2.3) * 14, LINE + 16 + i * i * 1.9 + i * 12, 58 - 22 * k + Math.sin(i * 1.7) * 13, 3 + 2 * k, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  // the glow along the horizon
  c.save();
  c.translate(W / 2, LINE);
  c.scale(1, 0.2);
  const haze = c.createRadialGradient(0, 0, 0, 0, 0, W * 0.72);
  const lit = dusk === "stop" ? 0.4 : 1;
  haze.addColorStop(0, alpha(hour.glow, 0.7 * lit));
  haze.addColorStop(0.46, alpha(hour.glow, 0.24 * lit));
  haze.addColorStop(0.95, alpha(hour.glow, 0));
  c.fillStyle = haze;
  c.fillRect(-W, -W, W * 2, W * 2);
  c.restore();
}
