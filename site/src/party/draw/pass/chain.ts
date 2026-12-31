import { reduced } from "../../../lib/motion";
import { saidIn } from "../../../shared/drawPass";
import { code, fit, LINK, shining, type Ctx } from "../card";
import { paintLines } from "../ink";
import { linesOf } from "../lines";
import { mainColor } from "../neon/show";
import { fitted } from "../signs";
import { chainSize, type Chain } from "./chainShape";
import { breakUp } from "./said";

export type { Chain };

const PINK = "#ff5fa2";
const GO = "#4be38f";
const OFF = "#ffb82e";
const NIGHT = "#0d0b1f";

/** Text on as many lines as it needs, as big as its place lets it be. */
function set(text: string, o: { face: string; big: number; room: number; tall: number; most: number; rows?: number }) {
  const { lines, w } = breakUp(text, o.most, o.rows ?? 2);
  const size = Math.min(o.big, o.room / Math.max(1, w), o.tall / (lines.length * 1.16));
  return { lines, size, face: o.face, tall: size * 1.16 * lines.length };
}
/** ...in light, about (x, y). */
function block(ctx: Ctx, t: ReturnType<typeof set>, x: number, y: number, color: string) {
  ctx.font = `800 ${t.size}px ${t.face}`;
  t.lines.forEach((l, i) => shining(ctx, l.trim(), x, y + (i - (t.lines.length - 1) / 2) * t.size * 1.16 + t.size * 0.35, color, t.size * 0.5));
}

/** Bricks at night, lit a little from where the drawings are. */
function wall(ctx: Ctx, W: number, H: number, lights: { x: number; y: number; r: number; c: string }[]) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#1a1433");
  g.addColorStop(1, NIGHT);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const l of lights) {
    const r = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    r.addColorStop(0, `${l.c}3a`);
    r.addColorStop(0.55, `${l.c}14`);
    r.addColorStop(1, `${l.c}00`);
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  // the joints between the bricks, and here and there one that is a little darker
  const [bw, bh] = [108, 45];
  ctx.fillStyle = "rgba(8, 6, 20, 0.5)";
  for (let r = 0; r * bh < H; r++) {
    ctx.fillRect(0, r * bh, W, 4);
    for (let c = -1; c * bw < W; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0);
      ctx.fillRect(x, r * bh, 4, bh);
      if ((r * 7 + c * 13) % 9 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x, r * bh, bw, bh);
        ctx.restore();
      }
    }
  }
}

/** A drawing on its glass, in a tube of its own color; the foot of the glass is left for whose it is. */
function glass(ctx: Ctx, ink: string, x: number, y: number, size: number) {
  const lines = linesOf(ink);
  const color = mainColor(lines, PINK);
  ctx.save();
  ctx.fillStyle = "rgba(9, 7, 22, 0.55)";
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 30);
  ctx.fill();
  ctx.shadowColor = color;
  for (const [w, c, b] of [
    [7, color, 34],
    [3, "#fff", 0],
  ] as const) {
    ctx.shadowBlur = b;
    ctx.lineWidth = w;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  ctx.restore();
  const art = document.createElement("canvas");
  const side = Math.round(size - 52);
  art.width = art.height = side;
  const a = art.getContext("2d");
  if (a) paintLines(a, fitted(lines), side);
  ctx.drawImage(art, x + (size - side) / 2, y + 6);
}

/** A short arrow, from one thing to what became of it. */
function arrow(ctx: Ctx, x: number, y: number, dx: number, dy: number, color: string) {
  const l = Math.hypot(dx, dy);
  const [ux, uy] = [dx / l, dy / l];
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.moveTo(x + dx - ux * 20 - uy * 16, y + dy - uy * 20 + ux * 16);
  ctx.lineTo(x + dx, y + dy);
  ctx.lineTo(x + dx - ux * 20 + uy * 16, y + dy - uy * 20 - ux * 16);
  ctx.stroke();
  ctx.restore();
}

const breath = () => new Promise<void>((go) => (reduced() ? setTimeout(go) : requestAnimationFrame(() => setTimeout(go))));

/**
 * A whole book of 传画 as one tall picture to keep and send: the word it began with, every drawing with what it was taken
 * for beside it, left and right by turns, and at the bottom what it ended as. Made on this phone; nothing goes anywhere
 * until a player sends it.
 */
export async function paintChain(chain: Chain, zh: boolean): Promise<{ canvas: HTMLCanvasElement; lit: boolean }> {
  const { pages } = chain;
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "sans-serif";
  const text = css.getPropertyValue("--font-text").trim() || "sans-serif";
  const said = pages.flatMap((p) => (p.said === undefined ? [] : [saidIn(p.said, zh)]));
  const all = `${said.join("")}${pages.map((p) => p.name).join("")}传画Pass It On一开始是最后成了猜描的画也来传一轮不用下载从这儿歪了一路都传对团子月日「」“”?？`;
  await Promise.all([document.fonts?.load(`800 76px ${display}`, all), document.fonts?.load(`700 40px ${text}`, all)]).catch(() => {});

  const [W, H] = chainSize(chain);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  const pics = pages.flatMap((p, k) => (p.ink ? [k] : []));
  const off = pages.findIndex((p) => p.ok === false);
  const well = off < 0;
  // the first word, the drawings under one another, the last word, and the line at the foot
  const [HEAD, TAIL] = [262, 356];
  const row = (H - HEAD - TAIL) / pics.length;
  const size = Math.round(Math.min(500, row - 34));
  const place = (i: number) => ({ x: i % 2 ? W - 56 - size : 56, y: HEAD + i * row + (row - size) / 2 });
  wall(
    ctx,
    W,
    H,
    pics.map((k, i) => ({ x: place(i).x + size / 2, y: place(i).y + size / 2, r: size * 1.15, c: mainColor(linesOf(pages[k].ink), PINK) })),
  );
  await breath();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const quoted = (s: string) => (zh ? `「${s}」` : `“${s}”`);
  const small = (s: string, x: number, y: number, max: number, px = 32, color = "#c9c6e2") => {
    ctx.save();
    ctx.shadowColor = NIGHT;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    const t = fit(ctx, s, 700, text, max, px, 18);
    ctx.fillText(t, x, y);
    ctx.restore();
  };
  small(zh ? "一开始是" : "It began as", W / 2, 66, 600, 34);
  block(ctx, set(quoted(said[0] ?? ""), { face: display, big: 104, room: W - 150, tall: 164, most: 10, rows: 2 }), W / 2, 168, GO);

  for (const [i, k] of pics.entries()) {
    const p = pages[k];
    const { x, y } = place(i);
    glass(ctx, p.ink!, x, y, size);
    await breath();
    small(p.dango ? (zh ? "团子描的" : "traced by Dumpling") : zh ? `${p.name} 画的` : `by ${p.name}`, x + size / 2, y + size - 18, size - 60, 28, "#f5f4fd");
    // what it was taken for, beside it
    const after = pages[k + 1];
    if (!after) continue;
    const from = i % 2 ? 40 : x + size + 26;
    const room = i % 2 ? x - 26 - 40 : W - 40 - from;
    const cx = from + room / 2;
    const cy = y + size * 0.5;
    const wrong = k + 1 === off;
    const last = k + 1 === pages.length - 1;
    const color = after.ok ? GO : wrong ? OFF : PINK;
    const words = set(saidIn(after.said ?? "", zh), { face: display, big: 72, room: room - 8, tall: size * 0.5, most: 4.6, rows: 3 });
    const { tall } = words;
    small(after.dango ? (zh ? "团子猜" : "Dumpling saw") : zh ? `${after.name} 猜` : `${after.name} saw`, cx, cy - tall / 2 - 26, room, 32);
    block(ctx, words, cx, cy, color);
    if (wrong) small(zh ? "从这儿歪了" : "It went off here", cx, cy + tall / 2 + 48, room, 30, OFF);
    // on to the next drawing, across and down
    if (!last) arrow(ctx, cx, y + size * 0.5 + tall / 2 + (wrong ? 72 : 38), i % 2 ? -40 : 40, 46, color);
  }

  // what became of it
  const g = ctx.createLinearGradient(0, H - TAIL, 0, H);
  g.addColorStop(0, "rgba(9, 7, 22, 0)");
  g.addColorStop(0.35, "rgba(9, 7, 22, 0.72)");
  g.addColorStop(1, "rgba(9, 7, 22, 0.94)");
  ctx.fillStyle = g;
  ctx.fillRect(0, H - TAIL, W, TAIL);
  const end = H - TAIL + 60;
  small(well ? (zh ? "一路都传对了" : "It came through in one piece") : zh ? "最后成了" : "It ended as", W / 2, end, 700, 34, well ? GO : "#c9c6e2");
  block(ctx, set(quoted(said[said.length - 1] ?? ""), { face: display, big: 92, room: W - 150, tall: 116, most: 11, rows: 2 }), W / 2, end + 76, well ? GO : OFF);

  code(ctx, W - 44 - 132, H - 36 - 132, 132, LINK);
  ctx.textAlign = "left";
  ctx.font = `800 48px ${display}`;
  shining(ctx, zh ? "传画" : "Pass It On", 52, H - 100, PINK, 22);
  const at = 52 + ctx.measureText(zh ? "传画" : "Pass It On").width + 22;
  const day = new Date();
  ctx.fillStyle = "#f5f4fd";
  ctx.fillText(fit(ctx, zh ? "扫一下，你们也传一轮" : "Scan it and pass one round", 700, text, W - 44 - 132 - 24 - at, 34, 20), at, H - 102);
  ctx.fillStyle = "#b6b4d0";
  ctx.fillText(fit(ctx, zh ? `不用下载  ·  changle.ca  ·  ${day.getMonth() + 1} 月 ${day.getDate()} 日` : `Nothing to install  ·  changle.ca  ·  ${day.toLocaleDateString("en-CA", { month: "short", day: "numeric" })}`, 700, text, W - 300, 28, 18), 52, H - 48);
  await breath();
  return { canvas, lit: true };
}
