import QRCode from "qrcode";
import type { T } from "../../i18n";
import { oops } from "../../lib/oops";
import { paintLines } from "./ink";
import { streetWorks } from "./neon/ahead";
import { posterPlan, type Plan } from "./neon/plan";
import { mainColor } from "./neon/show";
import { ON, Street } from "./neon/street";
import { fitted, signsOf } from "./signs";
import type { Ink } from "./Replay";
import { glows } from "./Wall";

/** Where the code on every picture leads (and the count of who came from a poster): the game, or, from a game for one, straight into the same. */
export const LINK = "https://changle.ca/g/draw-and-guess?from=poster";
const ALONE = "https://changle.ca/g/draw-and-guess/play?c=solo&from=poster";
const PINK = "#ff5fa2";
const W = 1080;

export type PosterOf = {
  zh: boolean;
  /** the whole lap's street, or one drawing by itself */
  whole: boolean;
  lap: number;
  /** the best three, for the whole street's picture */
  top: { name: string; pts: number }[];
  pieces: { ink: readonly Ink[] | null; word: T; by: string; got: string[] }[];
  /** a round of 传画 */
  passed?: { laughs: (n: number) => string };
  /** played alone: how many 团子 got */
  alone?: { score: number; of: number; today: boolean };
  at?: Date;
};

export type Ctx = CanvasRenderingContext2D;

/** The largest size from `start` down at which the text fits on one line (cut short under `min`). */
export function fit(ctx: Ctx, text: string, weight: number, face: string, max: number, start: number, min: number): string {
  for (let size = start; size >= min; size -= 2) {
    ctx.font = `${weight} ${size}px ${face}`;
    if (ctx.measureText(text).width <= max) return text;
  }
  let cut = Array.from(text);
  while (cut.length > 1 && ctx.measureText(`${cut.join("")}…`).width > max) cut = cut.slice(0, -1);
  return `${cut.join("")}…`;
}

/** Words in light: their glow in the color, then themselves, nearly white. */
export function shining(ctx: Ctx, text: string, x: number, y: number, color: string, blur: number) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  for (const b of [blur, blur * 0.45]) {
    ctx.shadowBlur = b;
    ctx.fillText(text, x, y);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff";
  ctx.globalAlpha = 0.88;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** The code to scan, on a white plate. */
export function code(ctx: Ctx, x: number, y: number, size: number, link: string) {
  const q = QRCode.create(link, { errorCorrectionLevel: "M" });
  const n = q.modules.size;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 22);
  ctx.fill();
  const pad = 14;
  const m = (size - pad * 2) / n;
  ctx.fillStyle = "#0d0b1f";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.modules.get(r, c)) ctx.fillRect(x + pad + c * m, y + pad + r * m, m + 0.6, m + 0.6);
}

/** The screen's next picture is out: a piece of work between two of those, and nothing on it stands still. */
const breath = () => new Promise<void>((go) => requestAnimationFrame(() => setTimeout(go)));

/** The street itself, drawn at the picture's own size with what the one on the screen is drawn with. */
async function glowing(p: PosterOf, plan: Plan & { px: number }, H: number, night: Ctx): Promise<boolean> {
  if (!glows()) return false;
  let s: Street | null = null;
  try {
    s = new Street(streetWorks(), true);
    s.resize(W / plan.px, H / plan.px, plan.px);
    s.rain = 0.85;
    s.set(
      signsOf(p.pieces, p.zh),
      plan,
    );
    s.lit = p.pieces.map((q) => ({ ...ON, lit: q.got.length || !p.whole ? 1.3 : 0.7 }));
    for (const _ of s.passes(performance.now() + 4200)) await breath();
    const all = await s.pixels(breath);
    await breath();
    night.putImageData(all, 0, 0);
    return true;
  } catch (e) {
    // (a phone that took its graphics back in the middle is no fault of ours)
    if (!s?.gone) oops("error", e);
    return false;
  } finally {
    s?.destroy();
  }
}

/** The same without a graphics card: the drawings on dark boards, where the signs would hang. */
function plain(p: PosterOf, plan: Plan & { px: number }, H: number, ctx: Ctx, face: string) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1d1638");
  g.addColorStop(0.7, "#0e0c22");
  g.addColorStop(1, "#090716");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  plan.signs.forEach((s, i) => {
    const q = p.pieces[i];
    if (!q) return;
    const size = s.size * plan.px;
    const [x, y] = [s.x * plan.px, s.y * plan.px];
    ctx.fillStyle = "#17142e";
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 28);
    ctx.fill();
    const art = document.createElement("canvas");
    art.width = art.height = Math.round(size);
    const a = art.getContext("2d");
    if (a) paintLines(a, fitted(q.ink ?? []), size);
    ctx.drawImage(art, x, y);
    ctx.textAlign = "center";
    const word = fit(ctx, p.zh ? q.word.zh : q.word.en, 800, face, s.word.max * plan.px, s.word.h * plan.px, 18);
    shining(ctx, word, s.word.x * plan.px, (s.word.y + s.word.h * 0.35) * plan.px, mainColor(q.ink ?? [], PINK), 24);
  });
}

/**
 * The lap as a picture to keep and send (你画我猜): every drawing on its house on one wet street, who
 * drew it, who won, and a code to come and play. Or one drawing by itself. Made on this phone; nothing
 * goes anywhere until a player sends it. `lit`: with the street's own light, not drawn flat.
 */
export async function paintPoster(p: PosterOf): Promise<{ canvas: HTMLCanvasElement; lit: boolean }> {
  const H = p.whole ? 1440 : 1350;
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const text = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const all = p.pieces.map((q) => q.word.zh + q.word.en + q.by).join("") + p.top.map((t) => t.name).join("") + "传画最好笑的是Pass It On你画我猜Draw & Guess第圈幅画冠军扫码来玩画给团子猜认出今天的六个词Draw for Dumpling0123456789";
  // (the letters first, or the first picture comes out in the fallback)
  await Promise.all([document.fonts?.load(`800 76px ${display}`, all), document.fonts?.load(`700 40px ${text}`, all)]).catch(() => {});

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const plan = p.whole ? posterPlan(p.pieces.length, W, H) : posterPlan(1, W, H, 170, 190);
  const lit = await glowing(p, plan, H, ctx);
  if (!lit) plain(p, plan, H, ctx, display);
  await breath();

  const day = p.at ?? new Date();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  // the name of the game over the roofs
  if (p.whole) {
    ctx.font = `800 92px ${display}`;
    const name = p.alone ? (p.zh ? `团子认出 ${p.alone.score} / ${p.alone.of}` : `Dumpling got ${p.alone.score} of ${p.alone.of}`) : p.passed ? (p.zh ? "传画" : "Pass It On") : p.zh ? "你画我猜" : "Draw & Guess";
    shining(ctx, fit(ctx, name, 800, display, W - 160, 92, 60), W / 2, 122, PINK, 46);
    ctx.fillStyle = "#e9e6fb";
    const when = p.zh ? `${day.getMonth() + 1} 月 ${day.getDate()} 日` : day.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
    const best = p.top[0];
    const line = [
      ...(p.alone ? [p.zh ? "画给团子猜" : "Draw for Dumpling"] : []),
      when,
      ...(p.alone ? (p.alone.today ? [p.zh ? "今天的六个词" : "today's six"] : []) : [p.zh ? `${p.pieces.length} 幅画` : `${p.pieces.length} drawings`]),
      ...(best ? [p.passed ? (p.zh ? `最好笑的是 ${best.name}` : `${best.name} was the funniest`) : p.zh ? `冠军 ${best.name} ${best.pts} 分` : `${best.name} won with ${best.pts}`] : []),
    ].join("  ·  ");
    const said = fit(ctx, line, 700, text, W - 120, 36, 24);
    ctx.shadowColor = "#0d0b1f";
    ctx.shadowBlur = 12;
    ctx.fillText(said, W / 2, 180);
    ctx.shadowBlur = 0;
  } else {
    ctx.font = `800 52px ${display}`;
    shining(ctx, p.zh ? "你画我猜" : "Draw & Guess", W / 2, 92, PINK, 30);
  }

  // who drew each, small, under its word
  const n = p.pieces.length;
  plan.signs.forEach((s, i) => {
    const q = p.pieces[i];
    if (!q) return;
    const got = q.got.length ? (p.zh ? ` · ${q.got.slice(0, 3).join("、")}${q.got.length > 3 ? " 等" : ""} 猜中` : ` · got it: ${q.got.slice(0, 3).join(", ")}`) : p.zh ? " · 没人看出来" : " · nobody saw it";
    const line = (p.zh ? `${q.by} 画` : `by ${q.by}`) + (n <= 2 ? got : "");
    const size = n <= 2 ? 34 : Math.max(20, 27 * plan.px);
    const said = fit(ctx, line, 700, text, s.word.max * plan.px, size, 16);
    ctx.fillStyle = "#d9d6ee";
    ctx.shadowColor = "#0d0b1f";
    ctx.shadowBlur = 10;
    ctx.fillText(said, s.word.x * plan.px, (s.word.y + s.word.h * 0.62) * plan.px + size * 1.06);
    ctx.shadowBlur = 0;
  });

  // the road is dark enough to read on
  const g = ctx.createLinearGradient(0, H - 235, 0, H);
  g.addColorStop(0, "rgba(9, 7, 22, 0)");
  g.addColorStop(0.6, "rgba(9, 7, 22, 0.5)");
  g.addColorStop(1, "rgba(9, 7, 22, 0.78)");
  ctx.fillStyle = g;
  ctx.fillRect(0, H - 235, W, 235);
  code(ctx, W - 44 - 158, H - 40 - 158, 158, p.alone ? ALONE : LINK);
  ctx.textAlign = "left";
  ctx.fillStyle = "#f5f4fd";
  const call = p.alone ? (p.zh ? (p.alone.today ? "同样六个词，你来画" : "扫一下，看团子认得几个") : p.alone.today ? "Same six words. Your turn" : "How many will it get from you?") : p.zh ? "扫一下，你也来画" : "Scan it. Your turn to draw";
  ctx.fillText(fit(ctx, call, 800, text, W - 320, 46, 30), 52, H - 104);
  ctx.fillStyle = "#b6b4d0";
  ctx.fillText(fit(ctx, p.zh ? "一部手机就能玩，不用下载  ·  changle.ca" : "One phone is enough, nothing to install  ·  changle.ca", 700, text, W - 320, 30, 20), 52, H - 56);
  await breath();
  return { canvas, lit };
}

export const pictureOf = (c: HTMLCanvasElement): Promise<Blob> => new Promise((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.93));
