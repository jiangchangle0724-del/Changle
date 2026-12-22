/** The toy's portraits: what stands for you everywhere there's no room for 3D. */
import type { Toy } from "../../shared/toy";
import { api } from "../../lib/api";
import type { SelfUser } from "../AccountContext";
import { blobToB64 } from "../avatar/pics";
import { MOVE } from "./moves";
import type { ToyStage } from "./stage";

const blob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), type, q));
const canvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  return { c, g };
};

/** a wall behind it in their own colour, lit from above */
function wall(g: CanvasRenderingContext2D, w: number, h: number, color: string) {
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  const light = g.createRadialGradient(w / 2, h * 0.36, 0, w / 2, h * 0.42, Math.hypot(w, h) * 0.62);
  light.addColorStop(0, "rgba(255,255,255,.42)");
  light.addColorStop(0.5, "rgba(255,255,255,.06)");
  light.addColorStop(1, "rgba(14,12,34,.3)");
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
}

/** the see-through picture without the empty space round it */
function trim(src: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const d = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (d[(y * w + x) * 4 + 3] > 8) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  if (x1 <= x0 || y1 <= y0) return src;
  const { c, g } = canvas(Math.min(w, x1 - x0 + 8), Math.min(h, y1 - y0 + 6));
  g.drawImage(src, -Math.max(0, x0 - 3), -Math.max(0, y0 - 3));
  return c;
}

/** The whole of it, its face, and it alone for the games' stages. */
export async function portraits(stage: ToyStage, toy: Toy, color: string) {
  const m = MOVE[toy.move];
  const full = canvas(600, 800);
  wall(full.g, 600, 800, color);
  full.g.drawImage(stage.shot({ w: 600, h: 800, view: "full", yaw: 14, move: toy.move, at: stage.stillOf(toy.move) * m.loop, stand: true, dy: -0.06 }), 0, 0);
  const round = canvas(320, 320);
  wall(round.g, 320, 320, color);
  round.g.drawImage(stage.shot({ w: 320, h: 320, view: "head", yaw: 12, zoom: 1.12, dy: -0.02 }), 0, 0);
  let alone = trim(stage.shot({ w: 540, h: 720, view: "full", yaw: 8 }));
  let cut = await blob(alone, "image/webp", 0.9);
  if (cut.type !== "image/webp" || cut.size > 380_000) {
    const half = canvas(Math.round(alone.width * 0.7), Math.round(alone.height * 0.7));
    half.g.drawImage(alone, 0, 0, half.c.width, half.c.height);
    alone = half.c;
    cut = await blob(alone, "image/webp", 0.86);
  }
  return { full: await blob(full.c, "image/jpeg", 0.88), round: await blob(round.c, "image/jpeg", 0.88), cut };
}

/** Onto the account: what it wears, and its portraits, as the face everyone sees. */
export async function saveToy(stage: ToyStage, toy: Toy, color: string): Promise<SelfUser> {
  await stage.dress(toy);
  const p = await portraits(stage, toy, color);
  const body = { toy, full: await blobToB64(p.full), round: await blobToB64(p.round), mime: "image/jpeg", ...(p.cut.size <= 380_000 ? { cut: await blobToB64(p.cut), cutMime: p.cut.type } : {}) };
  return (await api<{ user: SelfUser }>("/me/toy", { method: "PUT", body })).user;
}
