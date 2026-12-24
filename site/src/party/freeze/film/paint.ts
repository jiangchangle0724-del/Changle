/**
 * 木头人蹦迪 · everything in the film that isn't the 3D (Dec 24): who's who under their feet, the word that
 * lands at the cut, 动了, who it was, and at the end a board with the winner burnt into it and where to
 * play it. The page does the same in HTML and CSS (freeze.css); here it's one picture at a time.
 *
 * Measured on a picture 1080 wide and 1920 tall, whatever size the film is made. 小红书, 抖音 and the rest lay
 * their own title, name and buttons over the top 220 and the bottom 450 of it, so what has to be read stays
 * between them (only the small heading is above: where nothing covers it, it says what this is).
 */
import QRCode from "qrcode";
import { recapLink } from "../../../games/recapPoster";
import type { Tag } from "../club/club";
import { poseLines, poseName } from "../poses";
import { songName } from "../songs";
import { boards, BURNT } from "../stripPoster";
import { PHONE, type Cast } from "./stage";
import type { Part, Script } from "./script";

export const W = 1080;
export const H = 1920;
/** where the caption stands, and where the board's top edge ends up */
const CAPTION_Y = 1440;
const BOARD_Y = 990;
const BOARD_H = H - BOARD_Y + 40;
/** the word at the cut: how long it's there, and its middle */
const SPLASH_S = 1.35;
const SPLASH_Y = 560;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const out3 = (u: number) => 1 - (1 - clamp(u)) ** 3;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Between the marks of an animation: [when, value], as in freeze.css's keyframes. */
const along = (u: number, marks: [number, number][]) => {
  for (let i = 1; i < marks.length; i++) if (u <= marks[i][0]) return mix(marks[i - 1][1], marks[i][1], out3((u - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0])));
  return marks[marks.length - 1][1];
};

/** The night at some strength (a canvas in an older Safari doesn't know color-mix). */
const veil = (hex: string, a: number) => {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0x0e0c22;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** Words cut to a width, with an ellipsis (a name can be an emoji that is several letters long: whole ones only). */
function fit(c: CanvasRenderingContext2D, text: string, width: number): string {
  if (c.measureText(text).width <= width) return text;
  const letters = "Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment) : Array.from(text);
  while (letters.length > 1 && c.measureText(letters.join("") + "…").width > width) letters.pop();
  return letters.join("") + "…";
}

export type Words = { zh: boolean; /** what the board says over the big name, the name itself (or more of them), and the line under it */ over: string; big: string[]; under: string };
export type Look = { display: string; body: string; night: string; text: string; danger: string; onDanger: string };

/** `real`: it's the camera's own film (there's no wall in it to say what to strike, so the caption does), and the rounds in which it saw somebody move. */
export async function makePainter(cv: HTMLCanvasElement, script: Script, cast: Cast[], words: Words, look: Look, real: Set<number> | null = null) {
  const c = cv.getContext("2d", { alpha: false })!;
  const k = cv.width / W;
  const { zh } = words;
  const { display, body, night } = look;
  const plates: HTMLCanvasElement[] = [];
  /** A canvas of its own for something that is drawn once and used in every picture. */
  const plate = (w: number, h: number) => {
    const p = document.createElement("canvas");
    p.width = Math.ceil(w * k);
    p.height = Math.ceil(h * k);
    plates.push(p);
    const g = p.getContext("2d")!;
    g.scale(k, k);
    return [p, g] as const;
  };
  const byId = new Map(cast.map((p) => [p.id, p]));

  /* ---- what it is, small, across the top, on a little shade ---- */
  const [head, hc] = plate(W, 250);
  const shade = hc.createLinearGradient(0, 0, 0, 250);
  shade.addColorStop(0, veil(night, 0.62));
  shade.addColorStop(1, veil(night, 0));
  hc.fillStyle = shade;
  hc.fillRect(0, 0, W, 250);
  hc.textBaseline = "middle";
  hc.fillStyle = look.text;
  hc.font = `900 38px ${display}`;
  hc.fillText(zh ? "木头人蹦迪" : "Freeze Dance", 56, 84);
  hc.textAlign = "right";
  hc.font = `800 36px ${body}`;
  hc.fillText("changle.ca", W - 56, 84);

  /* ---- big words cut out of boards: the grain runs through them, with a lit edge above and their own thickness below ---- */
  const carved = (text: string, wide: number, most: number) => {
    const probe = c;
    probe.font = `900 200px ${display}`;
    const size = Math.min(most, (200 * wide) / Math.max(1, probe.measureText(text).width));
    const w = wide + 120;
    const h = size * 1.5;
    const [p, g] = plate(w, h);
    const put = (style: string | CanvasPattern, dy: number, line = 0) => {
      g.font = `900 ${size}px ${display}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.lineJoin = "round";
      if (line) {
        g.strokeStyle = style;
        g.lineWidth = line;
        g.strokeText(text, w / 2, h * 0.46 + dy);
      } else {
        g.fillStyle = style;
        g.fillText(text, w / 2, h * 0.46 + dy);
      }
    };
    // its shadow on the room, then how thick it is, then the face
    g.save();
    g.shadowColor = "rgba(20, 6, 0, 0.7)";
    g.shadowBlur = 38 * k;
    g.shadowOffsetY = 22 * k;
    put("#3d1c07", 14, 18);
    g.restore();
    for (let d = 14; d > 0; d--) put(d > 9 ? "#3d1c07" : "#6a3712", d, 14);
    put("#5a2c0c", 0, 14);
    const [grain, gg] = plate(w, h);
    boards(gg, 0, 0, w, h, Math.max(120, size * 0.62), 1224);
    // (fresh from the plane: pale enough to stand out from the walls)
    const face = gg.createLinearGradient(0, h * 0.46 - size / 2, 0, h * 0.46 + size / 2);
    face.addColorStop(0, "rgba(255, 246, 226, 0.88)");
    face.addColorStop(1, "rgba(255, 222, 168, 0.72)");
    gg.fillStyle = face;
    gg.fillRect(0, 0, w, h);
    gg.globalCompositeOperation = "destination-in";
    gg.font = g.font;
    gg.textAlign = "center";
    gg.textBaseline = "middle";
    gg.fillText(text, w / 2, h * 0.46);
    g.drawImage(grain, 0, 0, w, h);
    return { p, w, h };
  };
  const splash = carved(zh ? "木头人！" : "Freeze!", 900, 250);
  const title = carved(zh ? "木头人蹦迪" : "Freeze Dance", 930, 250);

  /* ---- 动了 ---- */
  const word = zh ? "动了" : "Moved";
  c.font = `900 46px ${body}`;
  const mw = c.measureText(word).width + 52;
  const [moved, mc] = plate(mw, 72);
  mc.fillStyle = look.danger;
  mc.beginPath();
  mc.roundRect(0, 0, mw, 72, 36);
  mc.fill();
  mc.fillStyle = look.onDanger;
  mc.font = `900 46px ${body}`;
  mc.textAlign = "center";
  mc.textBaseline = "middle";
  mc.fillText(word, mw / 2, 38);

  /* ---- a line over the picture: names in their own colours, and what they did ---- */
  const caption = (bits: { text: string; color?: string }[]) => {
    const tall = 128;
    let size = 72;
    const wide = () => {
      c.font = `900 ${size}px ${display}`;
      return bits.reduce((n, b) => n + c.measureText(b.text).width, 0);
    };
    while (wide() > W - 150 && size > 34) size -= 2;
    const [p, g] = plate(W, tall);
    g.font = `900 ${size}px ${display}`;
    g.textBaseline = "middle";
    const w = Math.min(W - 60, wide() + 72);
    g.fillStyle = veil(night, 0.72);
    g.beginPath();
    g.roundRect((W - w) / 2, 8, w, tall - 16, (tall - 16) / 2);
    g.fill();
    let x = (W - wide()) / 2;
    for (const b of bits) {
      g.fillStyle = b.color ?? look.text;
      g.fillText(b.text, x, tall / 2 + 4);
      x += g.measureText(b.text).width;
    }
    return p;
  };
  const captions = new Map<Part, HTMLCanvasElement>();
  for (const p of script.parts) {
    // (what it is, for whoever has never seen it)
    if (p.k === "open") captions.set(p, caption([{ text: zh ? "音乐一停，谁动谁倒！" : "Music stops: move and you're down!" }]));
    else if (p.k === "dance") {
      const song = songName(p.take.song);
      const more = real && p.take.pose >= 0 ? (zh ? `，摆「${poseName(p.take.pose, true)}」` : `: ${poseName(p.take.pose, false)}`) : song ? `  ♪ ${zh ? song.zh : song.en}` : "";
      captions.set(p, caption([{ text: `${zh ? `第 ${p.take.round} 轮` : `Round ${p.take.round}`}${more}` }]));
    } else if (p.k === "freeze") {
      const who = p.take.moved.map((id) => byId.get(id)).filter((x): x is Cast => !!x);
      const some = who.slice(0, who.length > 3 ? 2 : 3);
      c.font = `900 72px ${display}`;
      const bits = some.flatMap((x, i) => [...(i ? [{ text: zh ? "、" : ", " }] : []), { text: fit(c, x.name, some.length > 1 ? 330 : 600), color: x.color }]);
      const seen = real?.has(p.take.round);
      captions.set(p, caption(!who.length && seen ? [{ text: zh ? "有人动了！" : "Somebody moved!" }] : who.length ? [...bits, { text: who.length > some.length ? (zh ? ` 等 ${who.length} 人动了！` : ` +${who.length - some.length} moved!`) : zh ? " 动了！" : " moved!" }] : [{ text: zh ? "没人动，全是好木头" : "Nobody moved. Good wood" }]));
    }
  }

  /* ---- the board at the end ---- */
  const [board, bc] = plate(W, BOARD_H);
  boards(bc, 0, 0, W, BOARD_H, 154, 20261224);
  const lamp = bc.createRadialGradient(W * 0.6, 190, 60, W * 0.5, 330, 1000);
  bc.fillStyle = "rgba(226, 134, 40, 0.2)";
  bc.fillRect(0, 0, W, BOARD_H);
  lamp.addColorStop(0, "rgba(255, 228, 176, 0.42)");
  lamp.addColorStop(0.55, "rgba(120, 58, 16, 0.1)");
  lamp.addColorStop(1, "rgba(34, 12, 2, 0.66)");
  bc.fillStyle = lamp;
  bc.fillRect(0, 0, W, BOARD_H);
  bc.fillStyle = "rgba(255, 236, 202, 0.75)";
  bc.fillRect(0, 0, W, 5);
  bc.fillStyle = "rgba(74, 35, 9, 0.55)";
  bc.fillRect(0, 5, W, 4);
  const burn = (text: string, x: number, y: number, size: number, wide: number, font: string, weight: number) => {
    bc.font = `${weight} ${size}px ${font}`;
    const w = bc.measureText(text).width;
    // (a little smaller for a long one; cut, when even that isn't enough)
    const s = Math.max(size * 0.5, Math.min(size, (size * wide) / w));
    bc.font = `${weight} ${s}px ${font}`;
    bc.save();
    bc.shadowColor = "rgba(255, 226, 180, 0.6)";
    bc.shadowOffsetY = 3 * k;
    bc.fillStyle = BURNT;
    bc.fillText(fit(bc, text, wide), x, y);
    bc.restore();
  };
  const Q = 356;
  const qr = await QRCode.toCanvas(recapLink("freeze-dance"), { margin: 2, scale: 8, errorCorrectionLevel: "M", color: { dark: night, light: "#fff8ec" } });
  bc.save();
  bc.shadowColor = "rgba(20, 6, 0, 0.55)";
  bc.shadowBlur = 24 * k;
  bc.shadowOffsetY = 8 * k;
  bc.fillStyle = "#fff8ec";
  bc.beginPath();
  bc.roundRect(56, 62, Q, Q, 22);
  bc.fill();
  bc.restore();
  bc.save();
  bc.beginPath();
  bc.roundRect(56, 62, Q, Q, 22);
  bc.clip();
  bc.imageSmoothingEnabled = false;
  bc.drawImage(qr, 56, 62, Q, Q);
  bc.restore();
  bc.textBaseline = "alphabetic";
  burn(words.over, 456, 112, 50, 540, body, 800);
  const names = words.big.length > 4 ? [...words.big.slice(0, 3), zh ? `等 ${words.big.length} 人` : `+${words.big.length - 3}`] : words.big;
  if (names.length === 1) burn(names[0], 452, 254, 144, 560, display, 900);
  else {
    // (two lines of them, as big as the longer one allows)
    const half = Math.ceil(names.length / 2);
    const lines = [names.slice(0, half), names.slice(half)].map((l) => l.join(zh ? "、" : ", "));
    bc.font = `900 76px ${display}`;
    const size = Math.min(76, (76 * 560) / Math.max(...lines.map((l) => bc.measureText(l).width)));
    lines.forEach((l, i) => burn(l, 454, 192 + i * 78, Math.max(42, size), 560, display, 900));
  }
  burn(words.under, 456, 322, 42, 540, body, 800);
  burn("changle.ca", 454, 410, 74, 540, display, 900);
  burn(zh ? "扫码，你也来当木头人" : "Scan it. Your turn to be wood", 58, 486, 46, 900, body, 800);
  // (under it an app has its own buttons; where there are none, a row of them striking poses)
  bc.save();
  bc.strokeStyle = bc.fillStyle = BURNT;
  bc.globalAlpha = 0.42;
  [6, 1, 9, 4, 7].forEach((pose, i) => {
    bc.save();
    bc.translate(70 + i * 196, 600);
    bc.scale(1.56, 1.56);
    poseLines(bc, pose);
    bc.restore();
  });
  bc.restore();

  /** something that comes in and goes: how much of it is there, and how far up from its place */
  const near = (t: number, from: number, to: number) => clamp(Math.min((t - from) / 0.22, (to - t) / 0.2));

  return {
    ctx: c,
    /** The 3D floor as it is at `t` (s), and everyone's name on it (`tags`: where they are). */
    floor(t: number, p: Part, floor: CanvasImageSource, tags: readonly Tag[]) {
      c.setTransform(k, 0, 0, k, 0, 0);
      c.globalAlpha = 1;
      // (it opens moving in on them, and the first beat throws it back)
      const zoom = p.k === "open" ? 1 + 0.07 * clamp((t - p.at) / (p.end - p.at)) ** 1.4 : p.k === "dance" && p.at < 3 ? 1 + 0.07 * (1 - out3((t - p.at) / 0.4)) : 1;
      const pivot = H * 0.52;
      c.drawImage(floor, (W * (1 - zoom)) / 2, pivot * (1 - zoom), W * zoom, H * zoom);
      const S = W / PHONE;
      const X = (x: number) => W / 2 + (x * S - W / 2) * zoom;
      const Y = (y: number) => pivot + (y * S - pivot) * zoom;

      /* who's who, under their feet */
      if (p.k === "dance" || p.k === "freeze") {
        const on = tags.filter((q) => !q.bench).sort((a, b) => a.y - b.y);
        const small = on.length > 8;
        const size = small ? 33 : 40;
        c.textBaseline = "middle";
        c.textAlign = "left";
        c.font = `800 ${size}px ${body}`;
        for (const q of on) {
          const g = byId.get(q.id);
          if (!g) continue;
          const pad = small ? 12 : 24;
          const dot = small ? 18 : 24;
          const name = fit(c, g.name, Math.max(132, q.px * S * 1.16) + 48 - pad * 2 - dot - 10);
          const w = c.measureText(name).width + pad * 2 + dot + 10;
          const h = size * 1.5;
          const x = X(q.x) - w / 2;
          const y = Y(q.y) - 10;
          c.globalAlpha = 0.74;
          c.fillStyle = night;
          c.beginPath();
          c.roundRect(x, y, w, h, h / 2);
          c.fill();
          c.globalAlpha = 1;
          c.fillStyle = g.color;
          c.beginPath();
          c.arc(x + pad + dot / 2, y + h / 2, dot / 2, 0, 7);
          c.fill();
          c.fillStyle = look.text;
          c.fillText(name, x + pad + dot + 10, y + h / 2 + 2);
        }
        if (p.k === "freeze" && t >= p.falls) {
          // 动了, stamped on whoever it was
          const u = out3((t - p.falls) / 0.26);
          for (const q of on) {
            if (!p.take.moved.includes(q.id)) continue;
            c.save();
            c.globalAlpha = u;
            c.translate(X(q.x), Y(q.head) - 6);
            c.rotate(((-14 + 10 * u) * Math.PI) / 180);
            c.scale(1.7 - 0.7 * u, 1.7 - 0.7 * u);
            c.drawImage(moved, -mw / 2, -36, mw, 72);
            c.restore();
          }
        }
      }
    },
    /** Everything that's written over the picture, whichever it is. */
    words(t: number, p: Part) {
      c.setTransform(k, 0, 0, k, 0, 0);
      c.globalAlpha = 1;
      c.drawImage(head, 0, 0, W, 250);

      /* the line under them */
      const line = captions.get(p);
      if (line && p.k !== "end") {
        // (the first one is there from the first picture)
        const from = p.k === "open" ? -1 : p.k === "dance" ? p.at + 0.12 : p.take.moved.length || real?.has(p.take.round) ? p.falls : p.at + 1;
        const a = near(t, from, p.end + (p.k === "freeze" ? 0.1 : 0));
        if (a > 0) {
          c.globalAlpha = a;
          c.drawImage(line, 0, CAPTION_Y - 64 + (1 - out3((t - from) / 0.3)) * 46, W, 128);
          c.globalAlpha = 1;
        }
      }

      /* the big words */
      const big = (w: ReturnType<typeof carved>, y: number, a: number, s: number, turn: number) => {
        if (a <= 0) return;
        c.save();
        c.globalAlpha = clamp(a);
        c.translate(W / 2, y);
        c.rotate((turn * Math.PI) / 180);
        c.scale(s, s);
        c.drawImage(w.p, -w.w / 2, -w.h * 0.46, w.w, w.h);
        c.restore();
      };
      // (there from the first picture: that's the one a chat shows before anybody presses play)
      if (p.k === "open") big(title, 430, 1, 1 + 0.03 * clamp((t - p.at) / 1.5), -3);
      if (p.k === "dance" && p.at < 3 && t - p.at < 0.3) big(title, 430, 1 - (t - p.at) / 0.22, 1.03 + (t - p.at) * 2.4, -3);
      if (p.k === "freeze" && t - p.at < SPLASH_S) {
        const u = (t - p.at) / SPLASH_S;
        big(
          splash,
          SPLASH_Y - 26 * clamp((u - 0.7) / 0.3) * 3,
          u < 0.11 ? u / 0.11 : u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1,
          along(u, [
            [0, 2.3],
            [0.11, 0.94],
            [0.17, 1.03],
            [0.22, 1],
            [1, 1.02],
          ]),
          u < 0.11 ? mix(-7, -3, u / 0.11) : -3,
        );
      }

      /* the board comes up from under the picture */
      if (p.k === "end" && t >= p.card) {
        const u = t - p.card;
        // (a little past its place, and back)
        const y = mix(H + 30, BOARD_Y, out3(u / 0.42)) - 16 * Math.sin(Math.PI * clamp((u - 0.26) / 0.34));
        const dark = c.createLinearGradient(0, y - 150, 0, y);
        dark.addColorStop(0, "rgba(20, 6, 0, 0)");
        dark.addColorStop(1, "rgba(20, 6, 0, 0.6)");
        c.fillStyle = dark;
        c.fillRect(0, y - 150, W, 150);
        c.drawImage(board, 0, y, W, BOARD_H);
      }
    },
    /** Its canvases given back (an iPhone counts them, and is slow to notice they're gone). */
    dispose() {
      for (const p of plates) p.width = p.height = 0;
    },
  };
}
