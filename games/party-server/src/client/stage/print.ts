// What's printed on a dancer's chest, drawn once: a word, a character or a shape, on a patch or not.
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import type { Print } from "./dress";

const done = new Map<string, Texture>();

export function printOf(p: Print | undefined): Texture | null {
  if (!p) return null;
  const key = `${p.mark}|${p.color}|${p.patch ?? ""}`;
  const had = done.get(key);
  if (had) return had;
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  g.translate(S / 2, S / 2);
  if (p.patch) {
    g.fillStyle = p.patch;
    g.beginPath();
    g.arc(0, 0, S * 0.40, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = p.color;
  const k = p.patch ? 0.62 : 1;
  if (p.mark === "heart") {
    const r = S * 0.30 * k;
    g.beginPath();
    g.moveTo(0, r * 1.05);
    g.bezierCurveTo(-r * 2.0, -r * 0.25, -r * 1.0, -r * 1.35, 0, -r * 0.45);
    g.bezierCurveTo(r * 1.0, -r * 1.35, r * 2.0, -r * 0.25, 0, r * 1.05);
    g.fill();
  } else if (p.mark === "star") {
    const r = S * 0.36 * k;
    g.lineJoin = "round";
    g.lineWidth = r * 0.22;
    g.strokeStyle = p.color;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * i) / 5 - Math.PI / 2;
      const q = i % 2 ? r * 0.42 : r * 0.88;
      g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else if (p.mark === "bolt") {
    const r = S * 0.36 * k;
    g.lineJoin = "round";
    g.lineWidth = r * 0.14;
    g.strokeStyle = p.color;
    g.beginPath();
    for (const [x, y] of [[0.18, -0.95], [-0.55, 0.12], [-0.05, 0.12], [-0.20, 0.95], [0.55, -0.18], [0.06, -0.18]] as const) g.lineTo(x * r, y * r);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (p.mark === "smile") {
    const r = S * 0.34 * k;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(s * r * 0.42, -r * 0.28, r * 0.15, r * 0.26, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.lineWidth = r * 0.17;
    g.lineCap = "round";
    g.strokeStyle = p.color;
    g.beginPath();
    g.arc(0, -r * 0.02, r * 0.74, 0.22 * Math.PI, 0.78 * Math.PI);
    g.stroke();
  } else {
    const n = [...p.mark].length;
    const size = S * (n === 1 ? 0.62 : n === 2 ? 0.44 : 0.36) * (p.patch ? 0.86 : 1);
    g.font = `900 ${size}px "Unbounded Variable", "PingFang SC", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    const m = g.measureText(p.mark);
    g.fillText(p.mark, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  done.set(key, t);
  return t;
}
