/**
 * 木头人蹦迪 · real people in the film (Dec 24): the camera's clips of the rounds (shoot.ts), read back a
 * picture at a time and laid on the upright picture: as large as everyone fits, over a soft copy of
 * itself, with red corners on whoever moved. From one part to the next it burns through, as the game's own
 * wood does.
 */
import { BlobSource, Input, MP4, VideoSampleSink, type VideoSample } from "mediabunny";
import type { Clip } from "./shoot";
import { H, W } from "./paint";
import { clipTime, type Part, type Script } from "./script";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** how much of the picture's height the wide ones have above them */
const HIGH = 0.4;
/** from one part to the next (s) */
const BURN_S = 0.55;

/** Where a clip's picture goes: all of it across, or larger, as long as everyone stays in. */
export function placed(clip: Pick<Clip, "w" | "h" | "around">) {
  const ratio = clip.w / clip.h;
  const a = clip.around ?? { x0: 0, x1: 1, y0: 0, y1: 1 };
  const most = H * ratio;
  const w = clamp((W * 0.95) / Math.max(0.05, a.x1 - a.x0), W, Math.max(W, most));
  const h = w / ratio;
  const mid = ((a.x0 + a.x1) / 2) * w;
  return { x: clamp(W / 2 - mid, W - w, 0), y: h >= H ? clamp(H / 2 - ((a.y0 + a.y1) / 2) * h, H - h, 0) : (H - h) * HIGH, w, h };
}

export type Footage = Awaited<ReturnType<typeof openFootage>>;

/** `cv`: the film's own canvas (its scale is what counts). `red`, `ink`: the colours of a mark on somebody who moved. */
export async function openFootage(script: Script, clips: Map<number, Clip>, cv: HTMLCanvasElement, fps: number, look: { body: string; red: string; ink: string; night: string; word: string }) {
  const k = cv.width / W;
  const open = new Map<number, { input: Input; sink: VideoSampleSink; clip: Clip; at: ReturnType<typeof placed> }>();
  for (const p of script.parts) {
    if (p.k === "end" || p.from === undefined || open.has(p.take.round)) continue;
    const clip = clips.get(p.take.round)!;
    const input = new Input({ source: new BlobSource(clip.blob), formats: [MP4] });
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("no footage");
    open.set(p.take.round, { input, sink: new VideoSampleSink(track), clip, at: placed(clip) });
  }
  const sheet = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return [c, c.getContext("2d", { alpha: false })!] as const;
  };
  // the picture as it is now, as it was when the last part ended, and the soft copy behind it (tiny: it blurs as it's blown up)
  const [now, ng] = sheet(cv.width, cv.height);
  const [was, wg] = sheet(cv.width, cv.height);
  const [soft, sg] = sheet(27, 48);
  const [softer, tg] = sheet(9, 16);
  let part: Part | null = null;
  let frames: AsyncGenerator<VideoSample | null, void, unknown> | null = null;
  let had = false;
  let ended = false;

  const lay = (g: CanvasRenderingContext2D, s: VideoSample, q: ReturnType<typeof placed>, clip: Clip) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (q.h < H - 1) {
      // over a soft, dim copy that fills the rest
      const cover = Math.max(27 / clip.w, 48 / clip.h);
      s.draw(sg, (27 - clip.w * cover) / 2, (48 - clip.h * cover) / 2, clip.w * cover, clip.h * cover);
      tg.drawImage(soft, 0, 0, 9, 16);
      g.imageSmoothingQuality = "high";
      g.drawImage(softer, 0, 0, cv.width, cv.height);
      g.globalAlpha = 0.5;
      g.fillStyle = look.night;
      g.fillRect(0, 0, cv.width, cv.height);
      g.globalAlpha = 1;
    }
    s.draw(g, q.x * k, q.y * k, q.w * k, q.h * k);
  };

  /** Red corners on whoever moved, and the word (camera.ts `boxes`). */
  const marks = (g: CanvasRenderingContext2D, clip: Clip, q: ReturnType<typeof placed>, since: number) => {
    for (const m of clip.movers) {
      const u = clamp((since - m.at) / 0.22);
      if (since < m.at) continue;
      const [x0, x1, y0, y1] = [q.x + m.box.x0 * q.w, q.x + m.box.x1 * q.w, q.y + m.box.y0 * q.h, q.y + m.box.y1 * q.h];
      const c = Math.min(x1 - x0, y1 - y0) * 0.26;
      const out = 40 * (1 - u) ** 2;
      g.setTransform(k, 0, 0, k, 0, 0);
      g.globalAlpha = u;
      g.lineCap = g.lineJoin = "round";
      g.lineWidth = 13;
      g.strokeStyle = look.red;
      for (const [x, y, dx, dy] of [
        [x0 - out, y0 - out, 1, 1],
        [x1 + out, y0 - out, -1, 1],
        [x0 - out, y1 + out, 1, -1],
        [x1 + out, y1 + out, -1, -1],
      ]) {
        g.beginPath();
        g.moveTo(x + dx * c, y);
        g.lineTo(x, y);
        g.lineTo(x, y + dy * c);
        g.stroke();
      }
      g.font = `900 50px ${look.body}`;
      g.textBaseline = "middle";
      g.textAlign = "center";
      const w = g.measureText(look.word).width + 56;
      const cx = clamp((x0 + x1) / 2, w / 2 + 16, W - w / 2 - 16);
      const cy = Math.max(200, y0 - 56);
      g.fillStyle = look.red;
      g.beginPath();
      g.roundRect(cx - w / 2, cy - 38, w, 76, 38);
      g.fill();
      g.fillStyle = look.ink;
      g.fillText(look.word, cx, cy + 3);
      g.globalAlpha = 1;
    }
  };

  /** What was there burns away from the middle, and `next` is under it. */
  const burn = (g: CanvasRenderingContext2D, next: () => void, u: number) => {
    next();
    if (u >= 1 || !had) return;
    const r = (0.04 + 1.1 * u ** 1.25) * Math.hypot(W, H) * 0.56;
    const [cx, cy] = [W / 2, H * 0.52];
    g.setTransform(k, 0, 0, k, 0, 0);
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.arc(cx, cy, r, 0, Math.PI * 2, true);
    g.clip("evenodd");
    g.drawImage(was, 0, 0, W, H);
    g.restore();
    // the edge of it glows
    const wide = 90;
    const ring = g.createRadialGradient(cx, cy, Math.max(0, r - wide), cx, cy, r + wide * 0.6);
    ring.addColorStop(0, "rgba(255, 170, 70, 0)");
    ring.addColorStop(0.55, "rgba(255, 190, 96, 0.55)");
    ring.addColorStop(0.66, "rgba(255, 240, 205, 0.95)");
    ring.addColorStop(0.78, "rgba(255, 140, 40, 0.5)");
    ring.addColorStop(1, "rgba(80, 26, 0, 0)");
    g.globalCompositeOperation = "lighter";
    g.fillStyle = ring;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  };

  const close = async () => {
    const f = frames;
    frames = null;
    await f?.return();
  };

  return {
    /**
     * The picture of the moment `t`, whole but for the words: the clip's, or at the end whatever `last` draws
     * (the winner on the floor; none: the hold it ended on stays, dimmed).
     */
    async show(g: CanvasRenderingContext2D, p: Part, t: number, last: (() => void) | null) {
      if (p !== part) {
        // (the hold goes on from the dance: nothing burns between those two)
        const on = part && p.k === "freeze" && part.k === "dance";
        if (part && !on) {
          wg.drawImage(now, 0, 0);
          had = true;
        }
        if (on) had = false;
        part = p;
        await close();
        const o = p.k === "end" || p.from === undefined ? null : open.get(p.take.round)!;
        if (o) {
          const [from, count] = [t, Math.ceil((p.end - t) * fps) + 1];
          frames = o.sink.samplesAtTimestamps(
            (function* () {
              for (let i = 0; i < count; i++) yield Math.min(clipTime(p, from + i / fps), o.clip.secs + 0.02);
            })(),
          );
        }
      }
      if (p.k === "end" && !last && !ended) {
        // (the picture they end on: the hold as it was, without the red round whoever moved, now that somebody has won)
        ended = true;
        const o = open.get(p.round);
        const s = await o?.sink.getSample(o.clip.secs + 0.02);
        if (o && s) {
          lay(ng, s, o.at, o.clip);
          s.close();
        }
      }
      if (frames && p.k !== "end") {
        const o = open.get(p.take.round)!;
        const next = await frames.next();
        const s = next.done ? null : next.value;
        if (s) {
          lay(ng, s, o.at, o.clip);
          s.close();
          if (p.k !== "dance") marks(ng, o.clip, o.at, p.k === "open" ? -1 : clipTime(p, t) - o.clip.cut);
        }
      }
      const paint = () => {
        g.setTransform(k, 0, 0, k, 0, 0);
        if (p.k === "end") {
          if (last) return last();
          // (up a little, as the board comes: their faces stay over it)
          const up = 240 * (1 - (1 - clamp((t - p.card) / 0.5)) ** 3);
          g.drawImage(now, 0, -up, W, H);
          g.globalAlpha = 0.45 * clamp((t - p.at) / 0.6);
          g.fillStyle = look.night;
          g.fillRect(0, 0, W, H);
          g.globalAlpha = 1;
          return;
        }
        // (it opens moving in on them, and the first beat throws it back)
        const zoom = p.k === "open" ? 1 + 0.08 * clamp((t - p.at) / (p.end - p.at)) ** 1.3 : p.k === "dance" ? 1 + 0.06 * (1 - clamp((t - p.at) / 0.4)) ** 3 : 1;
        g.drawImage(now, (W * (1 - zoom)) / 2, H * 0.5 * (1 - zoom), W * zoom, H * zoom);
      };
      burn(g, paint, p.k === "freeze" ? 1 : p.k === "end" && !last ? 1 : (t - p.at) / BURN_S);
    },
    async dispose() {
      await close().catch(() => undefined);
      for (const o of open.values()) o.input.dispose();
      for (const c of [now, was, soft, softer]) c.width = c.height = 0;
    },
  };
}
