// The results' highlight (本场高光): the best eight beats a camera player danced, played back on the TV
// in slow motion as they really moved (the joints their phone sent, which the TV kept while the
// dance played), with the words they got popping over them as they did. Only when someone danced
// with their camera on; with reduced motion, their best moment stands still.

import { LAG_MS, type Clip } from "./clip";
import { drawLive } from "./crowd";

/** The replay's speed */
const SLOW = 0.7;

/** Plays a clip on a canvas, looping, until the canvas leaves the page. */
export function playClip(canvas: HTMLCanvasElement, clip: Clip, color: string, words: readonly string[], colors: readonly string[], reduced: boolean): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  const len = clip.to - clip.from;
  const started = performance.now();
  // (with reduced motion: the moment of its best beat, still)
  const still = clip.rated.reduce((a, b) => (b.r + (b.gold ? 1 : 0) > a.r + (a.gold ? 1 : 0) ? b : a)).at - LAG_MS;
  const draw = () => {
    if (!canvas.isConnected) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const at = reduced ? still : clip.from + (((performance.now() - started) * SLOW) % len);
    // the frames either side of now, mixed
    let k = clip.frames.findIndex((f) => f.at > at);
    if (k < 0) k = clip.frames.length - 1;
    const b = clip.frames[k]!;
    const a = clip.frames[Math.max(0, k - 1)]!;
    const t = b.at > a.at ? Math.min(1, Math.max(0, (at - a.at) / (b.at - a.at))) : 1;
    const j = a.p.map((v, i) => v + (b.p[i]! - v) * t);
    const scale = h / 2.6;
    const floorY = h * 0.92;
    // its beats: the last one danced lights the figure and has its word over it
    const beat = [...clip.rated].reverse().find((r) => r.at - LAG_MS <= at);
    const age = beat ? at - (beat.at - LAG_MS) : 1e9;
    const lit = !reduced && age < 300 ? 1 - age / 300 : 0;
    drawLive(g, j, w / 2, floorY, scale, color, 1, lit, 0, reduced);
    if (beat && age < 700 / SLOW) {
      g.save();
      g.globalAlpha = Math.min(1, 1.6 - age / (700 / SLOW));
      g.font = `900 ${Math.round(h * 0.11)}px system-ui, -apple-system, "PingFang SC", sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "bottom";
      const c = beat.gold ? "#ffd84a" : colors[beat.r]!;
      g.fillStyle = c;
      g.shadowColor = c;
      g.shadowBlur = reduced ? 4 : 18;
      // (over the head, inside the canvas)
      g.fillText(beat.gold ? words[5]! : words[beat.r]!, w / 2, Math.max(h * 0.13, floorY - 2.05 * scale));
      g.restore();
    }
    if (!reduced) requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
