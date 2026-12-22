/**
 * What the site's posters are drawn with (今晚战报 after a game, 今晚战绩 of an online table): the site's type and
 * colours on a canvas, its lights, and tonight's people, 骰子团子 laid over one another as the page does (Guest.tsx).
 */
import { art } from "../lib/art";
import { FACE, TUCKED, type Mood } from "../online/table/mood";
import type { Hat } from "../shared/looks";

export type Ctx = CanvasRenderingContext2D;
/** Somebody's look: their colour by number, and what they wear. */
export type Look = { c: number; h?: Hat | null };
export type Pics = (name: string) => HTMLImageElement;

export const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = no;
    img.src = src;
  });

/** The pictures these people are put together from, and the crown. */
export async function guestPics(people: readonly (Look & { mood: Mood })[]): Promise<Pics> {
  const names = new Set<string>(["hat-crown"]);
  for (const p of people) {
    names.add(`body-${p.c}`).add(`arm-${p.c}`).add(`face-${FACE[p.mood]}`);
    if (p.h) names.add(`hat-${p.h}`);
  }
  const pics = new Map(await Promise.all([...names].map(async (n) => [n, await load(art("guest", n))] as const)));
  return (n) => pics.get(n)!;
}

/** Someone standing on (x, y), their box `size` wide. */
export function person(ctx: Ctx, pic: Pics, who: Look, mood: Mood, crown: boolean, x: number, y: number, size: number) {
  const left = x - size / 2;
  const top = y - size * 0.867;
  const put = (name: string) => ctx.drawImage(pic(name), left, top, size, size);
  const arm = (side: 1 | -1, deg: number) => {
    ctx.save();
    ctx.translate(x + side * size * 0.233, top + size * 0.608);
    ctx.rotate((side * deg * Math.PI) / 180);
    ctx.drawImage(pic(`arm-${who.c}`), -size / 2, -size * 0.608, size, size);
    ctx.restore();
  };
  if (mood === "cheer" || mood === "dizzy" || mood === "wave" || mood === "wow") {
    const deg = mood === "dizzy" ? 82 : 32;
    if (mood !== "wave") arm(-1, deg);
    arm(1, deg);
  }
  put(`body-${who.c}`);
  put(`face-${FACE[mood]}`);
  if (who.h && !(crown && TUCKED.includes(who.h))) put(`hat-${who.h}`);
  if (crown) put("hat-crown");
}

/** A name as long as there is room for, whole letters (an emoji is one), then "…". */
export function fitName(name: string, width: number, measure: (text: string) => number) {
  if (measure(name) <= width) return name;
  const letters = "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(name), (s) => s.segment)
    : Array.from(name);
  let prefix = "";
  for (const letter of letters) {
    if (measure(prefix + letter + "…") > width) break;
    prefix += letter;
  }
  return prefix + "…";
}

/** The site's tokens, for a canvas. */
export function inks() {
  const style = getComputedStyle(document.documentElement);
  const token = (key: string) => style.getPropertyValue(`--${key}`).trim();
  return { token, ink: token("color-bg"), moon: token("color-text"), soft: token("color-text-2"), paper: token("color-paper"), display: token("font-display"), body: token("font-text") };
}

/** Two colours (#rrggbb) in one: `t` of the second. */
export const mix = (a: string, b: string, t: number) => {
  const at = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(at(a, i) * (1 - t) + at(b, i) * t).toString(16).padStart(2, "0")).join("")}`;
};

export function pen(ctx: Ctx, font: string) {
  return {
    /** On its baseline; no wider than `width` (cut with "…"). How wide it came out. */
    text(value: string, x: number, y: number, size: number, color: string, width: number, family = font, weight = 800) {
      ctx.font = `${weight} ${size}px ${family}`;
      ctx.fillStyle = color;
      ctx.fillText(fitName(value, width, (v) => ctx.measureText(v).width), x, y);
      return Math.min(width, ctx.measureText(value).width);
    },
    /** The largest size, `size` at most, at which it is no wider than `width`. */
    fit(value: string, size: number, width: number, family = font, weight = 800) {
      ctx.font = `${weight} ${size}px ${family}`;
      return Math.min(size, Math.floor((size * width) / Math.max(1, ctx.measureText(value).width)));
    },
    box(x: number, y: number, w: number, h: number, r: number | number[], color: string | CanvasGradient) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    },
    /** A light in the room, seen in its haze. `flat`: lying on the floor. */
    glow(x: number, y: number, r: number, color: string, alpha: number, flat = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, flat);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, color);
      g.addColorStop(1, `${color}00`);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      ctx.restore();
    },
  };
}
