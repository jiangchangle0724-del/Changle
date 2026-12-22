import { TOY_SKINS, type Toy } from "../../shared/toy";
import { drawFace, FACE } from "./face";

export type FacePart = "eye" | "mouth" | "brow" | "cheek";
/** the bit of the face each shows: the middle of it (y up, in the toy's units) and how wide */
const CUT: Record<FacePart, { y: number; w: number }> = { eye: { y: 1.345, w: 0.74 }, mouth: { y: 1.17, w: 0.36 }, brow: { y: 1.41, w: 0.74 }, cheek: { y: 1.24, w: 0.98 } };
let pad: CanvasRenderingContext2D | null = null;

/** A close look at one part of a face, on its own skin. */
export function faceThumb(toy: Toy, part: FacePart, px: number): HTMLCanvasElement {
  if (!pad) {
    const c = document.createElement("canvas");
    c.width = c.height = 640;
    pad = c.getContext("2d", { willReadFrequently: false })!;
  }
  drawFace(pad, { toy: part === "cheek" ? toy : { ...toy, cheek: "none" }, mood: {}, blink: 0, lookX: 0, lookY: 0, open: 0 });
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const g = c.getContext("2d")!;
  const skin = TOY_SKINS[toy.skin];
  g.fillStyle = skin;
  g.fillRect(0, 0, px, px);
  const soft = g.createRadialGradient(px * 0.4, px * 0.3, 0, px * 0.5, px * 0.5, px * 0.75);
  soft.addColorStop(0, "rgba(255,255,255,.22)");
  soft.addColorStop(1, "rgba(120,30,60,.14)");
  g.fillStyle = soft;
  g.fillRect(0, 0, px, px);
  const { y, w } = CUT[part];
  const k = 640 / FACE.w;
  const side = w * k;
  g.imageSmoothingQuality = "high";
  g.drawImage(pad.canvas, 320 - side / 2, 320 - (y - FACE.y) * k - side / 2, side, side, 0, 0, px, px);
  return c;
}
