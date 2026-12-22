/**
 * 木头人蹦迪 · what the big screen behind the dancers says (Dec 21): a word, or the pose to strike and
 * its name, big enough to read from across the room. Drawn once on a canvas; lit while the music
 * plays, cut into the boards once everything is wood (room.ts). Red channel: the letters; green: a
 * soft light around them.
 */
import { poseLines } from "../poses";

export type Sign = {
  /** one big word (or two short lines) */
  word?: string;
  /** a line under it */
  sub?: string;
  /** a pose's pictogram over the word */
  pose?: number;
};

const SIZE = 512;

export const signKey = (s: Sign) => `${s.word ?? ""}|${s.sub ?? ""}|${s.pose ?? -1}`;

export function drawSign(c: HTMLCanvasElement, s: Sign, font: string) {
  c.width = c.height = SIZE;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, SIZE, SIZE);
  const ink = document.createElement("canvas");
  ink.width = ink.height = SIZE;
  const p = ink.getContext("2d")!;
  p.fillStyle = p.strokeStyle = "#f00";
  p.textAlign = "center";
  p.textBaseline = "middle";
  const text = (t: string, y: number, max: number, wide: number) => {
    let size = max;
    p.font = `900 ${size}px ${font}`;
    const w = p.measureText(t).width;
    if (w > wide) size = Math.floor((size * wide) / w);
    p.font = `900 ${size}px ${font}`;
    p.fillText(t, SIZE / 2, y);
  };
  const posed = s.pose != null && s.pose >= 0;
  if (posed) {
    const k = s.word ? 2.72 : 3.5;
    p.save();
    p.translate(SIZE / 2 - 50 * k, s.word ? 14 : 44);
    p.scale(k, k);
    poseLines(p, s.pose!);
    p.restore();
    if (s.word) text(s.word, 424, 116, 484);
  } else if (s.word) {
    const lines = s.word.split("\n");
    const each = lines.length > 1 ? 196 : 250;
    const mid = s.sub ? 218 : 256;
    lines.forEach((t, i) => text(t, mid + (i - (lines.length - 1) / 2) * each * 0.98, each, 478));
    if (s.sub) text(s.sub, 420, 78, 470);
  }
  // the light round the letters
  g.globalCompositeOperation = "lighter";
  g.filter = "blur(16px)";
  g.drawImage(tint(ink, "#0f0"), 0, 0);
  g.filter = "none";
  g.drawImage(ink, 0, 0);
}

function tint(src: HTMLCanvasElement, color: string) {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d")!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
