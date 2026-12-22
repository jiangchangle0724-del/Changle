/**
 * 打碟 · 今晚这张唱片 (Dec 21): the night as a record of its own. Every song that played is a groove on
 * it, in the song's own colours (read off its picture, tint.ts), the first one outermost; so no two
 * nights look alike. Drawn on a canvas, the same on the TV (Poster.tsx, turning) and on the picture a
 * phone keeps (phone/PosterSave.tsx).
 */
import type { DjView, ReqView } from "../../shared/protocol";
import { markOf } from "./art";
import { tintOf } from "./tint";

export type Groove = { id: string; main: string; second: string };

/** A gel's own colour, for a song with no picture: read off the page's tokens. */
const gel = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#ff5fa2";

/** The songs that go on the record: the ones that played, each once, the first first (one played earlier too that was a new year's first is still that). */
export function albumOf(v: Pick<DjView, "deck">): ReqView[] {
  const on = new Map<string, ReqView>();
  for (const r of v.deck?.heard ?? []) {
    const k = r.yt ?? r.local ?? (r.song !== undefined ? String(r.song) : r.id);
    const was = on.get(k);
    if (!was) on.set(k, r);
    else if (r.first) on.set(k, { ...was, first: r.first });
  }
  return [...on.values()];
}

export async function groovesOf(songs: ReqView[]): Promise<Groove[]> {
  return Promise.all(
    songs.map(async (r) => {
      const t = r.yt ? await tintOf(r.yt) : null;
      if (t) return { id: r.id, main: t.main, second: t.second };
      const m = markOf(r.text ?? r.id);
      return { id: r.id, main: gel(m.gel), second: gel(m.second) };
    }),
  );
}

/** what the record is made of: the label's share of it, and the vinyl left bare at its rim */
const LABEL = 0.335;
const RIM = 0.965;

/** The record, round (`x`, `y`), `r` across its half; `label`: what goes on the middle, drawn inside its circle. */
export function drawAlbum(c: CanvasRenderingContext2D, x: number, y: number, r: number, grooves: Groove[], label?: (r: number) => void) {
  c.save();
  c.translate(x, y);
  const ring = (a: number, b: number, fill: string | CanvasGradient) => {
    c.beginPath();
    c.arc(0, 0, a * r, 0, Math.PI * 2);
    c.arc(0, 0, b * r, 0, Math.PI * 2, true);
    c.fillStyle = fill;
    c.fill();
  };
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fillStyle = "#0b0a13";
  c.fill();
  // (no songs asked for: the DJ's own pink and violet)
  const list = grooves.length ? grooves : [{ id: "dj", main: gel("--gel-pink"), second: gel("--gel-violet") }];
  const from = LABEL + 0.035;
  const wide = (RIM - from) / list.length;
  const gap = Math.min(0.011, wide * 0.16);
  list.forEach((g, i) => {
    const out = RIM - i * wide;
    const inn = out - wide + gap;
    const f = c.createRadialGradient(0, 0, inn * r, 0, 0, out * r);
    f.addColorStop(0, g.second);
    f.addColorStop(0.45, g.main);
    f.addColorStop(1, g.main);
    ring(out, inn, f);
  });
  // the needle's path over it all, fine and dark
  c.lineWidth = Math.max(0.6, r * 0.0016);
  c.strokeStyle = "rgba(8, 6, 16, 0.3)";
  for (let k = from; k < RIM; k += 0.0085) {
    c.beginPath();
    c.arc(0, 0, k * r, 0, Math.PI * 2);
    c.stroke();
  }
  // two lamps on it
  if (c.createConicGradient) {
    const s = c.createConicGradient(-0.5, 0, 0);
    for (const at of [0.08, 0.58]) {
      s.addColorStop(at - 0.07, "rgba(255,255,255,0)");
      s.addColorStop(at, "rgba(255,255,255,0.34)");
      s.addColorStop(at + 0.07, "rgba(255,255,255,0)");
    }
    for (const at of [0.33, 0.85]) {
      s.addColorStop(at - 0.08, "rgba(8,6,16,0)");
      s.addColorStop(at, "rgba(8,6,16,0.42)");
      s.addColorStop(at + 0.08, "rgba(8,6,16,0)");
    }
    ring(1, LABEL, s);
  }
  // the label
  c.beginPath();
  c.arc(0, 0, LABEL * r, 0, Math.PI * 2);
  c.fillStyle = "#0e0c22";
  c.fill();
  c.lineWidth = r * 0.012;
  c.strokeStyle = list[0].main;
  c.stroke();
  if (label) {
    c.save();
    c.beginPath();
    c.arc(0, 0, LABEL * r, 0, Math.PI * 2);
    c.clip();
    label(LABEL * r);
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, r * 0.017, 0, Math.PI * 2);
  c.fillStyle = "#f5f4fd";
  c.fill();
  c.restore();
}

export const DISPLAY = '"Unbounded Variable", "Unbounded", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
export const TEXT = '"Figtree Variable", "Figtree", "PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';

/** What the label says: the site, the night's date, how many songs. */
export function labelOf(date: string, line: string, color: string) {
  return (c: CanvasRenderingContext2D) => (r: number) => {
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = "#f5f4fd";
    c.font = `900 ${Math.round(r * 0.25)}px ${DISPLAY}`;
    c.fillText("changle.", 0, -r * 0.4);
    c.fillStyle = color;
    c.font = `900 ${Math.round(r * 0.27)}px ${DISPLAY}`;
    c.fillText(date, 0, r * 0.42);
    c.fillStyle = "#b6b4d0";
    c.font = `700 ${Math.round(r * 0.145)}px ${TEXT}`;
    c.fillText(line, 0, r * 0.66);
  };
}

/** Text cut to a width, with … */
export function fit(c: CanvasRenderingContext2D, text: string, wide: number): string {
  if (c.measureText(text).width <= wide) return text;
  const all = Array.from(text);
  while (all.length > 1 && c.measureText(`${all.join("")}…`).width > wide) all.pop();
  return `${all.join("").trimEnd()}…`;
}
