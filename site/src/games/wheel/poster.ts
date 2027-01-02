import QRCode from "qrcode";
import { widthOf, type Slice } from "../../data/wheel";
import type { ReadyId } from "../../data/wheelReady";
import type { Lang } from "../../i18n";
import { SEAT_COLORS, type Hat } from "../../shared/looks";
import { guestPics, inks, pen, person, type Ctx, type Pics } from "../posterKit";
import { GAME_BY_ID } from "../registry";
import { wheelLink } from "./code";
import { restingLook, type Look, type Painter } from "./engine";
import { createFlat } from "./flat";
import { slicesOf } from "./looks";
import { hostPic, picture, toyPic } from "./pictures";
import { faceOf, fontReady, inDepth } from "./Stage";

/**
 * 今晚的转盘 · the table's wheel as a picture to send: the wheel itself, as large as the picture takes it, with
 * every slice to read; who wrote it; what came up most tonight; and a code that puts the same wheel on
 * whoever's phone scans it (code.ts: no server keeps anything).
 */

/** What came of it so far: how many spins, and the slice that came up most, how often, and whose it was (which of `people`). */
export type Night = { spins: number; top?: { i: number; n: number; by?: number } | null };
export type WheelPicture = {
  name: string;
  slices: readonly Slice[];
  label: (s: Slice) => string;
  /** the table plays for a penalty of its own: no glasses */
  dry: boolean;
  lang: Lang;
  /** tonight's people, as they look */
  people: readonly { name: string; c?: number; h?: Hat | null }[];
  /** they wrote it themselves (大家来写); or it's this ready-made one */
  wrote?: boolean;
  ready?: ReadyId | null;
  night?: Night;
};

const W = 1080;
const H = 1440;
// As in lib/station.ts, Vancouver keeps UTC-7 all year, even on older phones.
const today = () => new Date(Date.now() - 7 * 3600_000).toISOString().slice(0, 10);
/** where the wheel stands, and how far out its frame goes */
const WHEEL = { x: 528, y: 684, r: 450 };

/** The wheel in a picture of its own, stopped on `front`, 骰子团子 holding up what that is: in 3D where the stage is. */
async function wheelIn(p: WheelPicture, front: number): Promise<HTMLCanvasElement> {
  const list = slicesOf([...p.slices], p.label, p.dry);
  const [face, up, , ...toys] = await Promise.all([picture(hostPic("cheer")), picture(toyPic("up")), fontReady(), ...list.map((s) => (s.pic ? picture(s.pic) : null))]);
  const f = faceOf(list, p.slices.map(widthOf), 2048);
  /** `k`: how far the others go down for the one it stopped on: not much, on a picture every slice is to be read */
  const draw = async (paint: Painter, from: HTMLCanvasElement, frames: number, k: number) => {
    const look: Look = { ...restingLook(-(f.ring.mid[front] ?? 0)), lit: { i: front, k }, pop: 1, glow: 0.7, mood: "cheer" };
    paint.resize(W / 2, H / 2, 2);
    paint.place(WHEEL.x / 2, WHEEL.y / 2, WHEEL.r / 2);
    paint.setGel(GAME_BY_ID.wheel.gel);
    paint.setFace(f.canvas, f.ring, f.colors, f.spots);
    paint.setHost(face, up);
    paint.setPop(toys[front]);
    // (its light comes up over a few frames, and textures and shaders are there from the second one on)
    for (let i = 0; i < frames; i++) {
      paint.render(look, 0.4);
      await new Promise((r) => requestAnimationFrame(r));
    }
    paint.render(look, 0);
    // (a 3D canvas has its picture only till the next frame)
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    out.getContext("2d")!.drawImage(from, 0, 0, W, H);
    return out;
  };
  if (inDepth())
    try {
      const { createWorld } = await import("./world");
      const canvas = document.createElement("canvas");
      const world = createWorld(canvas);
      try {
        return await draw(world, canvas, 4, 0.42);
      } finally {
        world.dispose();
      }
    } catch {
      // (no more 3D to be had just now: the flat one looks much the same)
    }
  const flat = document.createElement("canvas");
  return draw(createFlat(flat), flat, 3, 0.16);
}

export async function drawWheel(p: WheelPicture): Promise<File> {
  const zh = p.lang === "zh";
  const { gel } = GAME_BY_ID.wheel;
  const { ink, moon, soft, paper, display, body } = inks();
  const top = p.night?.top;
  const front = top?.i ?? Math.max(0, p.slices.findIndex((s) => s.kind === "custom"));
  const people = p.people.map((x, i) => ({ ...x, c: x.c ?? i % SEAT_COLORS.length }));
  const link = wheelLink(p.name, p.slices, "poster", p.lang, p.ready);
  // (sixteen slices with as many words as each takes: a code of more dots, on a larger card)
  const many = QRCode.create(link, { errorCorrectionLevel: "M" }).modules.size > 77;
  const [wheel, pics, qr] = await Promise.all([
    wheelIn(p, front),
    // (somebody's hat didn't come: the picture does without the people)
    guestPics(people.map((x) => ({ ...x, mood: "cheer" as const }))).catch(() => null),
    QRCode.toCanvas(link, { margin: 1, scale: 10, errorCorrectionLevel: many ? "L" : "M", color: { dark: ink, light: paper } }),
    document.fonts.ready,
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const { text, fit, box, glow } = pen(ctx, body);

  /* ---------- the room ---------- */
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, W, H);
  glow(90, 300, 640, SEAT_COLORS[0], 0.42);
  glow(1010, 520, 700, gel, 0.4);
  glow(300, 1300, 620, SEAT_COLORS[4], 0.2);
  ctx.drawImage(wheel, 0, 0);

  /* ---------- what it is called ---------- */
  const day = today().replaceAll("-", ".");
  const spins = p.night?.spins ?? 0;
  const over = [zh ? "今晚的转盘" : "Tonight's wheel", day, spins > 1 && (zh ? `转了 ${spins} 把` : `${spins} spins`)].filter(Boolean).join("　");
  text(over, 66, 92, fit(over, 34, top ? 560 : 900, body, 800), gel, 900, body, 800);
  const room = top ? 540 : W - 128;
  text(p.name, 64, 184, fit(p.name, 88, room, display, 900), moon, room, display, 900);

  /* ---------- what came up most: whoever put it there stands on the rim and says so ---------- */
  const who = (pics && top?.by !== undefined && people[top.by]) || null;
  if (top) {
    const says = who ? (zh ? `我塞的！中了 ${top.n} 次` : `My idea! ×${top.n} tonight`) : zh ? `中得最多，${top.n} 次` : `Came up ×${top.n}`;
    if (who && pics) {
      ctx.save();
      ctx.translate(838, 372);
      ctx.rotate(0.2);
      glow(0, 0, 90, ink, 0.55, 0.3);
      person(ctx, pics, who, "cheer", false, 0, 0, 200);
      ctx.restore();
    }
    bubble(ctx, says, W - 64 - 200, who ? 172 : 150, who ? 0.12 : -0.72, ink, `900 ${fit(says, 38, 336, body, 900)}px ${body}`);
  }

  /* ---------- who wrote it, and what to do with it ---------- */
  const q = many ? 388 : 312;
  const right = W - 64;
  const foot = H - 56;
  ctx.save();
  ctx.shadowColor = "#06031499";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  box(right - q, foot - q, q, q, 32, paper);
  ctx.restore();
  // (inside the card's round corners: its own are square. The card is the rest of the white a code needs round it)
  ctx.drawImage(qr, right - q + 11, foot - q + 11, q - 22, q - 22);
  if (pics) crew(ctx, pics, people.filter((x) => x !== who), 64, foot - 172, right - q - 64 - 40);
  const ask = zh ? "扫码，转同一个转盘" : "Scan to spin the same wheel";
  text(ask, 64, foot - 110, fit(ask, 48, 600, body, 900), moon, 610, body, 900);
  text(zh ? "不用下载，打开就能转" : "No app needed", 66, foot - 66, 28, soft, 600, body, 700);
  const w = text("changle", 64, foot - 4, 48, moon, 400, display, 900);
  text(".", 64 + w, foot - 4, 48, SEAT_COLORS[4], 60, display, 900);

  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.92));
  return new File([blob], `changle-wheel-${today()}.jpg`, { type: "image/jpeg" });
}

/** Something said, in a bubble round (x, y); `tail`: how far from its middle it points down, of half its width. */
function bubble(ctx: Ctx, says: string, x: number, y: number, tail: number, ink: string, font: string) {
  ctx.save();
  ctx.font = font;
  const w = ctx.measureText(says).width + 60;
  const h = 76;
  ctx.translate(x, y);
  ctx.rotate(-0.035);
  ctx.shadowColor = "#060314b0";
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 12;
  const white = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  white.addColorStop(0, "#ffffff");
  white.addColorStop(1, "#e9e4fb");
  ctx.fillStyle = white;
  const t = (w / 2) * tail;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 30);
  ctx.moveTo(t - 16, h / 2 - 4);
  ctx.lineTo(t + 18, h / 2 - 4);
  ctx.lineTo(t + 4, h / 2 + 24);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.fillText(says, 0, 14);
  ctx.restore();
}

/** Everyone, shoulder to shoulder, their feet on y; more than seven stand in two rows, the ones behind looking over. */
function crew(ctx: Ctx, pics: Pics, people: { name: string; c: number; h?: Hat | null }[], x: number, y: number, wide: number) {
  const behind = people.length > 7 ? Math.ceil(people.length / 2) : 0;
  const per = Math.max(behind, people.length - behind);
  const size = Math.min(150, wide / (0.72 + (per - (behind ? 0.5 : 1)) * 0.62));
  const step = Math.min(size * 0.64, 96);
  // (their pictures have room at the sides, for arms)
  const from = x + size * 0.36;
  people.forEach((who, i) => person(ctx, pics, who, "happy", false, from + (i < behind ? i + 0.5 : i - behind) * step, i < behind ? y - size * 0.42 : y, size));
}
