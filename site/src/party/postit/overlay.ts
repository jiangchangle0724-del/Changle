import { MARKED } from "../../data/postit";
import type { T } from "../../i18n";
import { load, noteArt, paperHex, type PaperColor } from "./art";
import type { Film } from "./film";
import { line, writeWord } from "./paper/ink";
import { marker, markerReady } from "./paper/marker";

/*
 * What is laid over a film (film.ts): the word that was on the forehead, on its note, torn off when it
 * was got and flipped away when it was passed, the clock, the count, and how it came out. One drawing
 * for both: over the film as it plays (Replay.tsx), and written into the one that is kept (keep.ts).
 */

const NIGHT = "#0e0c22";
const MOON = "#f5f4fd";
const GO = "#4be38f";
const ZH = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const DISPLAY = `"Unbounded Variable", "Unbounded", ${ZH}`;

/** The writing on a note, in the note's picture (notes.css: .pi-note and .pi-note-on). */
const ON = { x: 0.156, y: 0.192, w: 0.721, h: 0.584 };
/** The paper is .82 of its picture across. */
const PIC = 1.22;
const TEAR_MS = 640;
const FLIP_MS = 420;
const SLAP_MS = 260;
const NAME_MS = 2600;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const out = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
/** a little past, and back */
const pop = (t: number) => {
  const x = clamp(t) - 1;
  return 1 + 2.7 * x * x * x + 1.7 * x * x;
};

export type Look = { zh: boolean; paper: PaperColor; /** nobody has said their names: "you" */ you?: boolean };
export type Dress = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

export const rightBy = (film: Film, t: number) => film.shots.filter((s) => s.ok && s.to <= t).length;

/** Everything it takes to draw, once: then `dress(ctx, w, h, t)` draws the film's moment t over a picture w by h. */
export async function dresser(film: Film, { zh, paper, you = false }: Look): Promise<Dress> {
  const says = you ? (zh ? "你" : "You") : film.who;
  const all = [says, ...film.shots.flatMap((s) => [s.word.zh, s.word.en])].join("") + "0123456789";
  const [note] = await Promise.all([
    load(noteArt(paper)),
    markerReady(),
    document.fonts?.load(marker(40), all).catch(() => null),
    document.fonts?.load(`800 40px "Unbounded Variable"`).catch(() => null),
  ]);

  /** a blank note `n` wide, and something written on it */
  const sheet = (n: number, write: (ctx: CanvasRenderingContext2D, p: number) => void) => {
    const p = Math.ceil(n * PIC);
    const c = document.createElement("canvas");
    c.width = c.height = p;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    if (note) ctx.drawImage(note, 0, 0, p, p);
    else {
      ctx.fillStyle = paperHex(paper);
      ctx.fillRect(p * 0.107, p * 0.156, n, n * 0.88);
    }
    write(ctx, p);
    return c;
  };
  const made = new Map<string, HTMLCanvasElement>();
  const keep = (key: string, make: () => HTMLCanvasElement) => {
    const had = made.get(key);
    if (had) return had;
    const c = make();
    made.set(key, c);
    return c;
  };
  const noteOf = (i: number, n: number) => {
    const w: T = film.shots[i].word;
    return keep(`${i}/${n}`, () => sheet(n, (ctx, p) => writeWord(ctx, { x: p * ON.x, y: p * ON.y, w: p * ON.w, h: p * ON.h }, w, zh, MARKED.get(w.zh))));
  };

  const tick = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    ctx.fillStyle = GO;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = NIGHT;
    ctx.lineWidth = r * 0.26;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x - r * 0.42, y + r * 0.04);
    ctx.lineTo(x - r * 0.1, y + r * 0.36);
    ctx.lineTo(x + r * 0.46, y - r * 0.32);
    ctx.stroke();
  };

  return (ctx, W, H, t) => {
    const k = Math.min(W, H);
    // a tall picture has room under everybody for the note; in a wide one it keeps to the corner, off their faces
    const wide = W > H * 1.15;
    const n = Math.round(k * (wide ? 0.44 : 0.5));
    const p = Math.ceil(n * PIC);
    const [nx, ny] = wide ? [k * 0.07 + n * 0.5, H - k * 0.075 - n * 0.44] : [W / 2, H - k * 0.115 - n * 0.44];
    const over = t >= film.over;
    const end = clamp((t - film.over) / 420);

    // the picture a little darker top and bottom, so what is on it reads
    const shade = (y0: number, y1: number, a: number) => {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, `rgba(14,12,34,${a})`);
      g.addColorStop(1, "rgba(14,12,34,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0));
    };
    shade(0, k * 0.24, 0.5);
    shade(H, H - k * 0.5, 0.55);

    /** one note: where its middle is, how it leans, how big, how much of it shows */
    const put = (c: HTMLCanvasElement, o: { x?: number; y?: number; r?: number; s?: number; sy?: number; a?: number; ok?: number }) => {
      ctx.save();
      ctx.globalAlpha = o.a ?? 1;
      ctx.translate(nx + (o.x ?? 0), ny + (o.y ?? 0));
      ctx.rotate((o.r ?? 0) - 0.03);
      ctx.scale(o.s ?? 1, (o.s ?? 1) * (o.sy ?? 1));
      // (the picture's middle is a little under the paper's)
      ctx.drawImage(c, -p / 2, -p * 0.516, p, p);
      if (o.ok) {
        ctx.translate(n * 0.46, -n * 0.4);
        ctx.scale(o.ok, o.ok);
        tick(ctx, 0, 0, n * 0.13);
      }
      ctx.restore();
    };

    // the word that is up; the ones just gone, on top of it on their way off
    const i = film.shots.findIndex((s) => t >= s.from && t < s.to);
    const fade = 1 - end;
    if (i >= 0 && !over) {
      const first = i === 0 ? clamp((t - film.shots[0].from) / SLAP_MS) : 1;
      put(noteOf(i, n), { s: 1 + 0.4 * (1 - out(first)), r: -0.24 * (1 - out(first)), a: out(first) });
    }
    film.shots.forEach((s, m) => {
      const since = t - s.to;
      if (since < 0) return;
      if (s.ok) {
        if (since >= TEAR_MS) return;
        const go = clamp((since - 150) / (TEAR_MS - 150));
        put(noteOf(m, n), { y: H * 0.42 * go * go, x: k * 0.05 * go, r: 0.6 * go * go, ok: pop(since / 170) });
      } else if (s.ok === false) {
        if (since >= FLIP_MS) return;
        const go = clamp(since / FLIP_MS);
        put(noteOf(m, n), { y: -n * 0.62 * go, sy: Math.max(0.04, Math.cos(go * 1.5)), r: -0.12 * go, a: 1 - go * go });
      } else if (end < 1) put(noteOf(m, n), { a: fade });
    });

    // the clock on the left, the count on the right
    const pad = k * 0.045;
    const size = k * 0.082;
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.globalAlpha = fade;
    const left = Math.max(0, Math.ceil((film.total - t) / 1000));
    ctx.font = `800 ${size}px ${DISPLAY}`;
    ctx.shadowColor = "rgba(14,12,34,.6)";
    ctx.shadowBlur = k * 0.02;
    ctx.textAlign = "left";
    ctx.fillStyle = left <= 10 ? "#ff8a9b" : MOON;
    if (film.total > 0) ctx.fillText(String(left), pad, pad + size * 0.55);
    const right = rightBy(film, t);
    const lastOk = film.shots.filter((s) => s.ok && s.to <= t).at(-1);
    const beat = lastOk ? 1 + 0.35 * (1 - out((t - lastOk.to) / 380)) : 1;
    ctx.textAlign = "right";
    ctx.fillStyle = GO;
    ctx.translate(W - pad, pad + size * 0.55);
    ctx.scale(beat, beat);
    ctx.fillText(String(right), 0, 0);
    const digits = ctx.measureText(String(right)).width;
    ctx.shadowColor = "transparent";
    tick(ctx, -digits - size * 0.62, 0, size * 0.36);
    ctx.restore();

    // whose turn it is, for a moment
    if (!you && t < NAME_MS) {
      const say = zh ? `${film.who}${/[a-z0-9]$/i.test(film.who) ? " " : ""}来猜` : `${film.who}'s turn`;
      const px = k * 0.062;
      const come = pop((t - 250) / 320) * (1 - out((t - NAME_MS + 300) / 300));
      ctx.save();
      ctx.font = marker(px);
      const w = Math.min(W * 0.62, ctx.measureText(say).width + px * 1.3);
      ctx.translate(W / 2, pad + size * 0.55 - (1 - come) * k * 0.22);
      ctx.rotate(-0.025);
      ctx.fillStyle = paperHex(paper);
      ctx.shadowColor = "rgba(0,0,0,.45)";
      ctx.shadowBlur = k * 0.02;
      ctx.shadowOffsetY = k * 0.008;
      ctx.fillRect(-w / 2, -px * 0.85, w, px * 1.7);
      ctx.shadowColor = "transparent";
      line(ctx, say, 0, 0, px * Math.min(1, (W * 0.62 - px * 1.3) / Math.max(1, w - px * 1.3)));
      ctx.restore();
    }

    // the time is up: how many
    if (over) {
      ctx.fillStyle = `rgba(14,12,34,${0.52 * end})`;
      ctx.fillRect(0, 0, W, H);
      const big = Math.round(k * 0.62);
      const bp = Math.ceil(big * PIC);
      const got = rightBy(film, Infinity);
      const card = keep(`end/${big}`, () =>
        sheet(big, (c, q) => {
          const mid = q * (ON.x + ON.w / 2);
          const at = (y: number) => q * (ON.y + ON.h * y);
          line(c, zh ? `${says}${/[a-z0-9]$/i.test(says) ? " " : ""}猜对` : `${says} got`, mid, at(0.12), q * Math.min(0.095, 0.62 / Math.max(6, says.length * (zh ? 1 : 0.6) + 3)));
          line(c, String(got), mid, at(0.52), q * 0.36);
          line(c, zh ? "个" : "right", mid, at(0.92), q * 0.085);
        }),
      );
      const s = pop((t - film.over - 120) / 360);
      ctx.save();
      ctx.globalAlpha = clamp((t - film.over - 120) / 120);
      ctx.translate(W / 2, H * 0.46);
      ctx.rotate(-0.05);
      ctx.scale(0.55 + 0.45 * s, 0.55 + 0.45 * s);
      ctx.drawImage(card, -bp / 2, -bp * 0.516, bp, bp);
      ctx.restore();
    }

    // where to play it
    ctx.save();
    ctx.shadowColor = "rgba(14,12,34,.7)";
    ctx.shadowBlur = k * 0.012;
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = MOON;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "center";
    ctx.font = `800 ${k * 0.036}px ${DISPLAY}`;
    ctx.fillText(`changle.ca · ${zh ? "额头便利贴" : "Post-it Note"}`, W / 2, H - k * 0.042);
    ctx.restore();
  };
}
